import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrameSvg } from './render/FrameSvg';
import { parseScript } from './episode/parseScript';
import { normalizeEpisode } from './episode/normalize';
import { audioCues, compileEpisode, sampleEpisode, type SceneFrame } from './episode/timeline';

const two = [{ name: 'Dad', look: { body: 'adult', held: 'none' } }, { name: 'Kid', look: { body: 'kid', held: 'none' } }];
const standing = { blocking: [{ who: 'Dad', x: 500 }, { who: 'Kid', x: 1100 }] };
const play = (scene: Record<string, unknown>) => {
  const ep = normalizeEpisode({ cast: two, scenes: [{ ...standing, ...scene }] }, '');
  ep.titleCard = false;
  const c = compileEpisode(ep, new Map());
  const sc = c.scenes[0];
  return { c, sc, frame: (t: number) => sampleEpisode(c, sc.start + t) as SceneFrame };
};
const draw = (frame: SceneFrame, vertical = false) => renderToStaticMarkup(createElement(FrameSvg, { frame, vertical }));
const silent = (text: string) => parseScript(`INT. KITCHEN - DAY\nDEX: Hi.\nPRIYA: Yo.\n${text}`).scenes[0].beats.filter((b) => !b.text);

describe('crash zoom', () => {
  const zoomed = () => play({ beats: [{ who: 'Dad', duration: 2 }, { who: 'Kid', duration: 2, shot: { type: 'close', on: ['Kid'], crash: true } }] });

  it('slams in to the shot in a fraction of a second, goes a touch too far and settles', () => {
    const { sc, frame } = zoomed();
    const t0 = sc.beats[1].start;
    const wide = frame(t0 - 0.1).camera.w;
    const close = frame(t0 + 1).camera.w;
    expect(close).toBeLessThan(wide / 2);
    // Half-way through it has barely started: it accelerates all the way in.
    const half = frame(t0 + 0.09).camera.w;
    expect(half).toBeLessThan(wide);
    expect(half).toBeGreaterThan((wide + close) / 2);
    expect(frame(t0 + 0.27).camera.w).toBeLessThan(close);
    expect(frame(t0 + 0.4).camera.w).toBeCloseTo(close);
  });

  it('comes with a whoosh, unless the beat has a sound of its own', () => {
    const { c, sc } = zoomed();
    expect(audioCues(c).filter((q) => q.sfx === 'whoosh').map((q) => q.t)).toEqual([sc.start + sc.beats[1].start]);
    const loud = play({ beats: [{ who: 'Dad', duration: 2 }, { who: 'Kid', duration: 2, sfx: 'gasp', shot: { type: 'close', on: ['Kid'], crash: true } }] });
    expect(audioCues(loud.c).some((q) => q.sfx === 'whoosh')).toBe(false);
  });

  it('is read from a script, and never applies to a wide shot', () => {
    expect(silent('Crash zoom on Dex.')[0].shot).toEqual({ type: 'close', on: ['dex'], crash: true });
    expect(silent('The camera snap-zooms in on Priya.')[0].shot).toMatchObject({ on: ['priya'], crash: true });
    expect(silent('Zoom in on Dex.')[0].shot?.crash).toBeUndefined();
    const ep = normalizeEpisode({ cast: two, scenes: [{ ...standing, beats: [{ who: 'Dad', duration: 1, shot: { type: 'wide', crash: true } }] }] }, '');
    expect(ep.scenes[0].beats[0].shot).toEqual({ type: 'wide' });
  });
});

describe('news banners', () => {
  it('is up for the scene, or from a beat, until "none" takes it down', () => {
    const whole = play({ banner: 'Aliens land in town', beats: [{ who: 'Dad', duration: 2 }] });
    expect(whole.frame(1).banner).toEqual({ text: 'Aliens land in town', age: 1 });
    const { sc, frame } = play({ beats: [{ who: 'Dad', duration: 2 }, { who: 'Dad', duration: 2, banner: 'LIVE: Town hall' }, { who: 'Dad', duration: 2, banner: 'none' }] });
    expect(frame(1).banner).toBeNull();
    expect(frame(sc.beats[1].start + 0.5).banner).toMatchObject({ text: 'LIVE: Town hall' });
    expect(frame(sc.beats[1].start + 0.5).banner!.age).toBeCloseTo(0.5);
    expect(frame(sc.beats[2].start + 0.5).banner).toBeNull();
  });

  it('draws the headline in capitals under BREAKING NEWS, or under a label of its own', () => {
    const svg = draw(play({ banner: 'Aliens land in town', beats: [{ who: 'Dad', duration: 2 }] }).frame(1));
    expect(svg).toContain('BREAKING NEWS');
    expect(svg).toContain('ALIENS LAND IN TOWN');
    const live = draw(play({ banner: 'Live: Town hall meeting', beats: [{ who: 'Dad', duration: 2 }] }).frame(1));
    expect(live).toContain('>LIVE<');
    expect(live).toContain('TOWN HALL MEETING');
    expect(live).not.toContain('BREAKING NEWS');
    expect(draw(play({ beats: [{ who: 'Dad', duration: 2 }] }).frame(1))).not.toContain('BREAKING NEWS');
  });

  it('slides in, sits on the lower third in landscape and across the top on a phone', () => {
    const { sc, frame } = play({ beats: [{ who: 'Dad', duration: 1 }, { who: 'Dad', duration: 3, banner: 'Hello' }] });
    const at = (t: number, vertical = false) => /<g transform="translate\((-?[\d.]+) (\d+)\)"><rect width="\d+" height="\d+" fill="#f4f4f4"/.exec(draw(frame(t), vertical))!;
    const t0 = sc.beats[1].start;
    expect(Number(at(t0 + 0.1)[1])).toBeLessThan(0);
    const settled = at(t0 + 1);
    expect(Number(settled[1])).toBe(0);
    expect(Number(settled[2])).toBe(900 - 210);
    expect(Number(at(t0 + 1, true)[2])).toBe(Math.round(1600 * 0.115));
  });

  it('is read from a script as a headline, while any other banner stays a caption', () => {
    expect(silent('The news banner reads "Priya wins lottery".')[0]).toMatchObject({ banner: 'Priya wins lottery' });
    expect(silent('The news banner reads "Priya wins lottery".')[0].caption).toBeUndefined();
    // The Priya in the headline isn't doing anything on stage.
    expect(silent('The news banner reads "Priya wins lottery".')[0].who).toBeUndefined();
    expect(silent('The news banner reads "A".\nThe news banner disappears.')[1]).toMatchObject({ banner: 'none' });
    expect(silent('A banner reads "HAPPY BIRTHDAY".')[0]).toMatchObject({ caption: 'HAPPY BIRTHDAY' });
    expect(parseScript('INT. NEWS STUDIO - DAY\nBreaking news: "Aliens land".\nDEX: Hi.').scenes[0].banner).toBe('Aliens land');
  });
});

describe('tinny voices', () => {
  const lines = (scene: Record<string, unknown>) => audioCues(play(scene).c).filter((q) => q.kind === 'line');

  it('thins the voice of anyone on a screen, and nobody else', () => {
    const [dad, kid] = lines({ blocking: [{ who: 'Dad', x: 500 }, { who: 'Kid', x: 800, screen: true }], beats: [{ who: 'Dad', text: 'Hello?' }, { who: 'Kid', text: 'Hi Dad.' }] });
    expect(dad.tinny).toBeUndefined();
    expect(kid.tinny).toBe(true);
  });

  it('follows people on to a screen and off it again', () => {
    const cues = lines({ beats: [{ who: 'Kid', text: 'Here.' }, { moves: [{ who: 'Kid', kind: 'joinScreen' }] }, { who: 'Kid', text: 'On the telly.' }, { moves: [{ who: 'Kid', kind: 'leaveScreen' }] }, { who: 'Kid', text: 'Back.' }] });
    expect(cues.map((q) => !!q.tinny)).toEqual([false, true, false]);
  });

  it('thins the far end of a split-screen phone call', () => {
    const [dad, kid] = lines({ split: { set: { kind: 'preset', preset: 'busstop' }, who: ['Kid'] }, beats: [{ who: 'Dad', text: 'Hello?' }, { who: 'Kid', text: 'Hi Dad.' }] });
    expect(dad.tinny).toBeUndefined();
    expect(kid.tinny).toBe(true);
  });
});

describe('montages', () => {
  const script = `TITLE: Miami Money

INT. MOTEL ROOM - DAY
JAY: We are rich.
LU: Let us spend it.

MONTAGE
- Jay holds a wad of cash at the bank.
- Lu dances in the nightclub.
- Jay and Lu wave on the beach.
END MONTAGE

JAY: We are broke.`;

  it('turns each line into a quick scene of its own, in the place it names, with one piece of music through them all', () => {
    const ep = parseScript(script);
    expect(ep.scenes).toHaveLength(5);
    const [, bank, club, beach, after] = ep.scenes;
    for (const s of [bank, club, beach]) expect(s).toMatchObject({ music: 'upbeat', sting: false, hold: 0.3 });
    expect((bank.set as { pieces: { type: string }[] }).pieces.map((p) => p.type)).toContain('vault-door');
    expect((club.set as { pieces: { type: string }[] }).pieces.map((p) => p.type)).toContain('disco-ball');
    expect(beach.set).toMatchObject({ ground: 'sand' });
    expect(bank.beats[0]).toMatchObject({ who: 'jay', hold: 'cash', pauseAfter: 1.3 });
    expect(club.beats[0]).toMatchObject({ who: 'lu', action: 'dance' });
    expect(beach.beats[0]).toMatchObject({ who: 'jay', also: ['lu'], gesture: 'wave' });
    // What comes after END MONTAGE is an ordinary scene again, without the montage's music.
    expect(after.beats[0]).toMatchObject({ who: 'jay', text: 'We are broke.' });
    expect(after.music).toBeUndefined();
  });

  it('plays the music straight through, with no guitar sting between the moments', () => {
    const ep = parseScript(script);
    ep.titleCard = false;
    const c = compileEpisode(ep, new Map());
    const cues = audioCues(c);
    const music = cues.filter((q) => q.kind === 'bed' && q.beatId === 'music');
    expect(music).toHaveLength(1);
    expect(music[0]).toMatchObject({ bed: 'upbeat', t: c.scenes[1].start, until: c.scenes[4].start });
    const stings = cues.filter((q) => q.sfx === 'sting').map((q) => q.t);
    for (const sc of c.scenes.slice(1, 4)) expect(stings).not.toContain(sc.start);
    // Each moment is over in a few seconds.
    for (const sc of c.scenes.slice(1, 4)) expect(sc.duration).toBeLessThan(6);
  });

  it('takes its music from the heading, and ends at the next scene heading too', () => {
    const ep = parseScript('MONTAGE - sad music\n- Dex cries in the kitchen.\n\nINT. BEDROOM - DAY\nDEX: Hi.');
    expect(ep.scenes).toHaveLength(2);
    expect(ep.scenes[0]).toMatchObject({ music: 'sad', sting: false });
    expect(ep.scenes[1].music).toBeUndefined();
    expect(ep.scenes[1].sting).toBe(true);
  });
});

describe('touches that stay out of each other\'s way', () => {
  it('does not take a crash zoom for something crashing', () => {
    const [beat] = silent('Crash zoom on Dex.');
    expect(beat.sfx).toBeUndefined();
    expect(beat.effect).toBeUndefined();
    // A real crash still makes its noise.
    expect(silent('A vase crashes to the floor.')[0]).toMatchObject({ sfx: 'crash' });
  });

  it('picks the story up where it left off after a montage', () => {
    const ep = parseScript('INT. NEWS STUDIO - DAY\nDEX: Hi.\n\nMONTAGE\n- Dex dances in the nightclub.\nEND MONTAGE\n\nDEX: Back to you.');
    expect(ep.scenes).toHaveLength(3);
    expect(ep.scenes[2].set).toEqual(ep.scenes[0].set);
    expect(ep.scenes[2].title).toBe(ep.scenes[0].title);
    expect(ep.scenes[2].music).toBeUndefined();
  });
});
