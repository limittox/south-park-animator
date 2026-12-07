import { describe, expect, it } from 'vitest';
import { bedSamples } from './audio/beds';
import { parseScript } from './episode/parseScript';
import { normalizeEpisode } from './episode/normalize';
import { audioCues, compileEpisode } from './episode/timeline';
import { AMBIENCE_IDS, MUSIC_IDS } from './episode/catalog';

const two = [{ name: 'Dad', look: { body: 'adult', held: 'none' } }, { name: 'Kid', look: { body: 'kid', held: 'none' } }];
const talk = { blocking: [{ who: 'Dad', x: 500 }, { who: 'Kid', x: 1100 }], beats: [{ who: 'Dad', duration: 2 }] };
const cuesOf = (scenes: unknown[], soundtrack = true) => {
  const ep = normalizeEpisode({ cast: two, scenes }, '');
  ep.titleCard = false;
  const c = compileEpisode(ep, new Map());
  return { c, cues: audioCues(c, soundtrack) };
};
const beds = (cues: ReturnType<typeof audioCues>, kind: string) => cues.filter((q) => q.kind === 'bed' && q.beatId === kind);

describe('music and ambience loops', () => {
  const SR = 8000;
  const loops = [...MUSIC_IDS, ...AMBIENCE_IDS, 'engine', 'rotor'].filter((id) => id !== 'none');

  it('makes a loop for every kind of music, ambience and engine, at a level that sits under the voices', () => {
    for (const id of loops) {
      const s = bedSamples(id, SR)!;
      expect(s, id).not.toBeNull();
      let peak = 0;
      let power = 0;
      for (const v of s) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
        power += v * v;
      }
      // About as loud as each other, and never clipping.
      expect(peak, id).toBeLessThanOrEqual(0.9001);
      expect(Math.sqrt(power / s.length), id).toBeGreaterThan(0.05);
      expect(Math.sqrt(power / s.length), id).toBeLessThan(0.125);
      // Not a click in a sea of silence: there's sound all the way through.
      const quarter = Math.floor(s.length / 4);
      for (let q = 0; q < 4; q++) expect(s.slice(q * quarter, (q + 1) * quarter).some((v) => Math.abs(v) > 0.02), `${id} quarter ${q}`).toBe(true);
    }
    expect(bedSamples('none', SR)).toBeNull();
    expect(bedSamples('kazoo', SR)).toBeNull();
  });

  it('is as long as its bars, and the same every time', () => {
    // Sixteen beats at 132 a minute.
    expect(bedSamples('upbeat', SR)!.length).toBe(Math.round((60 / 132) * 16 * SR));
    expect(bedSamples('sad', SR)!.length).toBe(Math.round((60 / 66) * 16 * SR));
    expect(bedSamples('wind', SR)!.length).toBe(8 * SR);
    expect(bedSamples('upbeat', SR)).toBe(bedSamples('upbeat', SR));
  });

  it('joins the end of a background sound to its start without a click', () => {
    for (const id of ['wind', 'waves', 'city', 'crowd', 'engine', 'rotor']) {
      const s = bedSamples(id, SR)!;
      const step = (i: number) => Math.abs(s[(i + 1) % s.length] - s[i]);
      let usual = 0;
      for (let i = 0; i < s.length - 1; i++) usual = Math.max(usual, step(i));
      // The jump from the last sample back to the first is no bigger than the jumps inside the loop.
      expect(step(s.length - 1), id).toBeLessThanOrEqual(usual);
    }
  });

  it('carries a note that is still ringing at the end of the tune round to its start', () => {
    // The piano is still sounding at the very end of the sad tune, so the loop doesn't fall silent before it comes round.
    const s = bedSamples('sad', SR)!;
    expect(s.slice(-SR / 10).some((v) => Math.abs(v) > 0.02)).toBe(true);
  });
});

describe('what plays when', () => {
  it('runs music and ambience under a scene, and on into the next one when it has the same', () => {
    const { c, cues } = cuesOf([{ ...talk, music: 'tense', ambience: 'city' }, { ...talk, music: 'tense', ambience: 'city' }, { ...talk, ambience: 'waves' }]);
    const [s1, , s3] = c.scenes;
    expect(beds(cues, 'music')).toEqual([{ t: s1.start, kind: 'bed', beatId: 'music', bed: 'tense', until: s3.start }]);
    expect(beds(cues, 'ambience').map((q) => [q.bed, q.t, q.until])).toEqual([['city', s1.start, s3.start], ['waves', s3.start, c.duration]]);
  });

  it('changes the music on a beat, and stops it on "none"', () => {
    const { c, cues } = cuesOf([{ ...talk, beats: [{ who: 'Dad', duration: 2 }, { who: 'Dad', duration: 2, music: 'sad' }, { who: 'Dad', duration: 2, music: 'none' }, { who: 'Dad', duration: 2 }] }]);
    const sc = c.scenes[0];
    expect(beds(cues, 'music').map((q) => [q.bed, q.t, q.until])).toEqual([['sad', sc.start + sc.beats[1].start, sc.start + sc.beats[2].start]]);
  });

  it('leaves the music and ambience out when the soundtrack is off, but keeps engines and footsteps', () => {
    const scene = { ...talk, music: 'chase', ambience: 'city', vehicles: [{ id: 'car', type: 'bus', x: 800, offstage: true }], beats: [{ moves: [{ who: 'car', kind: 'enter', x: 800 }] }, { moves: [{ who: 'Kid', kind: 'walk', x: 300 }] }] };
    const off = cuesOf([scene], false).cues;
    expect(beds(off, 'music')).toEqual([]);
    expect(beds(off, 'ambience')).toEqual([]);
    expect(beds(off, 'motor')).toHaveLength(1);
    expect(off.some((q) => q.sfx === 'step')).toBe(true);
    expect(beds(cuesOf([scene]).cues, 'music')).toHaveLength(1);
  });

  it('gives a driving vehicle an engine for as long as it drives, lower for a bus, and a helicopter its blades from take-off to landing', () => {
    const scene = (type: string) => ({ ...talk, vehicles: [{ id: 'v', type, x: 800, offstage: true }], beats: [{ who: 'Dad', duration: 2 }, { moves: [{ who: 'v', kind: 'enter', x: 800 }] }, { who: 'Dad', duration: 3 }] });
    const drive = (type: string) => {
      const { c, cues } = cuesOf([scene(type)]);
      const sc = c.scenes[0];
      const m = sc.vehicles[0].moves[0];
      return { bed: beds(cues, 'motor')[0], from: sc.start + m.t0, to: sc.start + m.t1 };
    };
    const bus = drive('bus');
    expect(bus.bed).toMatchObject({ bed: 'engine', t: bus.from, until: bus.to });
    expect(bus.bed.rate).toBeLessThan(1);
    expect(drive('boat').bed.rate).toBeGreaterThan(1);
    const heli = drive('helicopter');
    expect(heli.bed).toMatchObject({ bed: 'rotor', t: heli.from - 1, until: heli.to + 1 });
  });

  it('takes a footstep on every hop of a walk, more of them at a run, and none on tiptoe', () => {
    const steps = (move: Record<string, unknown>) => cuesOf([{ ...talk, beats: [{ moves: [{ who: 'Kid', kind: 'walk', x: 300, ...move }] }] }]).cues.filter((q) => q.sfx === 'step');
    const walked = steps({});
    expect(walked.length).toBeGreaterThan(2);
    expect(walked.every((q) => q.beatId === 'kid')).toBe(true);
    // Running covers the ground in fewer, quicker hops.
    const gap = (list: typeof walked) => list[1].t - list[0].t;
    expect(gap(steps({ run: true }))).toBeLessThan(gap(walked));
    expect(steps({ sneak: true })).toEqual([]);
    // Standing still makes none.
    expect(cuesOf([talk]).cues.filter((q) => q.sfx === 'step')).toEqual([]);
  });

  it('shuts the door behind someone who leaves through it', () => {
    const room = { kind: 'kit', place: 'interior', pieces: [{ type: 'door', x: 300 }] };
    const leave = (set: unknown) => cuesOf([{ ...talk, set, beats: [{ moves: [{ who: 'Kid', kind: 'exit', side: 'back' }] }] }]);
    const { c, cues } = leave(room);
    const door = cues.filter((q) => q.sfx === 'door');
    expect(door).toHaveLength(1);
    const exit = c.scenes[0].tracks.find((tr) => tr.castId === 'kid')!.moves.at(-1)!;
    expect(door[0].t).toBeCloseTo(c.scenes[0].start + exit.t1);
    // Walking off into the distance outdoors, there's no door to shut.
    expect(leave({ kind: 'kit', place: 'exterior', pieces: [] }).cues.some((q) => q.sfx === 'door')).toBe(false);
  });
});

describe('music and ambience from a script', () => {
  const scene = (text: string) => parseScript(text).scenes[0];
  const silent = (text: string) => scene(`INT. KITCHEN - DAY\nDEX: Hi.\nPRIYA: Yo.\n${text}`).beats.filter((b) => !b.text);

  it('reads music cues, and tells a cue from someone dancing to the music', () => {
    expect(silent('Tense music plays.')[0]).toMatchObject({ music: 'tense' });
    expect(silent('Sad piano plays.')[0]).toMatchObject({ music: 'sad' });
    expect(silent('Upbeat banjo music starts.')[0]).toMatchObject({ music: 'upbeat' });
    expect(silent('Chase music kicks in.')[0]).toMatchObject({ music: 'chase' });
    expect(silent('Tense music plays.\nThe music stops.')[1]).toMatchObject({ music: 'none' });
    expect(silent('Dramatic music fades in.')[0]).toMatchObject({ music: 'tense' });
    expect(silent('Dex dances to the music.')[0].music).toBeUndefined();
    // Before anyone has done anything, it's how the scene opens.
    expect(scene('INT. KITCHEN - DAY\nSneaky music plays.\nDEX: Hi.')).toMatchObject({ music: 'sneaky' });
  });

  it('gives each place its sound', () => {
    const ambience = (heading: string) => scene(`${heading}\nDEX: Hi.`).ambience;
    expect(ambience('EXT. MARINA - DAY')).toBe('waves');
    expect(ambience('INT. NIGHTCLUB - NIGHT')).toBe('club');
    expect(ambience('EXT. BUS STOP - DAY')).toBe('wind');
    expect(ambience('EXT. MIAMI STREET - DAY')).toBe('city');
    expect(ambience('INT. KITCHEN - DAY')).toBeUndefined();
    expect(scene('INT. GYM - DAY\nA crowd fills the room.\nDEX: Hi.').ambience).toBe('crowd');
  });

  it('starts music where a scene turns, when the script asks for none', () => {
    expect(silent('Dex pulls out a gun.')[0]).toMatchObject({ hold: 'pistol', music: 'tense' });
    expect(silent('Dex sneaks in.')[0]).toMatchObject({ music: 'sneaky' });
    expect(silent('Dex bursts into tears.')[0]).toMatchObject({ mood: 'cry', music: 'sad' });
    // Only the first turn scores the scene, and never over music the script asked for.
    const both = silent('Dex sneaks in.\nDex pulls out a gun.');
    expect(both.map((b) => b.music)).toEqual(['sneaky', undefined]);
    expect(silent('Upbeat music plays.\nDex pulls out a gun.').map((b) => b.music)).toEqual(['upbeat', undefined]);
    expect(silent('Dex waves.')[0].music).toBeUndefined();
  });

  it('keeps music and ambience through the episode data, dropping what it does not know', () => {
    const ep = normalizeEpisode({ cast: two, scenes: [{ ...talk, music: 'polka', ambience: 'waves', beats: [{ who: 'Dad', music: 'sad' }, { who: 'Dad', music: 'kazoo', duration: 1 }] }] }, '');
    expect(ep.scenes[0].music).toBeUndefined();
    expect(ep.scenes[0].ambience).toBe('waves');
    expect(ep.scenes[0].beats.map((b) => b.music)).toEqual(['sad', undefined]);
  });
});
