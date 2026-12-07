import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrameSvg } from './render/FrameSvg';
import { parseScript } from './episode/parseScript';
import { normalizeEpisode } from './episode/normalize';
import { audioCues, compileEpisode, sampleEpisode, scrollAt, type SceneFrame } from './episode/timeline';
import type { KitSet } from './episode/types';

const two = [{ name: 'Dad', look: { body: 'adult', held: 'none' } }, { name: 'Kid', look: { body: 'kid', held: 'none' } }];
const road = { kind: 'kit', place: 'exterior', warm: true, ground: 'road', backdrop: 'city', pieces: [{ type: 'palm', x: 300 }, { type: 'sun-moon', x: 1300, y: 170 }] };
const play = (scene: Record<string, unknown>) => {
  const ep = normalizeEpisode({ cast: two, scenes: [{ set: road, ...scene }] }, '');
  ep.titleCard = false;
  const c = compileEpisode(ep, new Map());
  const sc = c.scenes[0];
  const frame = (t: number) => sampleEpisode(c, sc.start + t) as SceneFrame;
  return { c, sc, frame, who: (t: number, id: string) => frame(t).actors.find((a) => a.castId === id)! };
};
const standing = { blocking: [{ who: 'Dad', x: 500 }, { who: 'Kid', x: 1000 }] };

describe('how far the scenery has gone by', () => {
  it('is already at full speed in a scene that opens on the move', () => {
    const { sc, frame } = play({ ...standing, travel: 'right', beats: [{ who: 'Dad', duration: 4 }] });
    expect(scrollAt(sc, 0)).toBe(0);
    // On foot it goes by at a run.
    expect(scrollAt(sc, 2)).toBeCloseTo(880 * 2);
    expect(frame(2).scroll).toBeCloseTo(880 * 2);
  });

  it('eases up to speed from a beat, and eases to a stop', () => {
    const { sc } = play({ ...standing, beats: [{ who: 'Dad', duration: 2 }, { who: 'Dad', duration: 3, travel: 'right' }, { who: 'Dad', duration: 3, travel: 'none' }, { who: 'Dad', duration: 2 }] });
    const [, go, stop] = sc.beats;
    expect(scrollAt(sc, go.start)).toBe(0);
    // Half-way up the ramp it has covered a quarter of what full speed would have by the end of it.
    expect(scrollAt(sc, go.start + 0.3)).toBeCloseTo((880 * 0.3 * 0.3) / (2 * 0.6));
    expect(scrollAt(sc, go.start + 0.6)).toBeCloseTo((880 * 0.6) / 2);
    expect(scrollAt(sc, go.start + 1.6)).toBeCloseTo((880 * 0.6) / 2 + 880);
    const stopped = scrollAt(sc, stop.start + 0.6);
    expect(stopped).toBeGreaterThan(scrollAt(sc, stop.start));
    expect(scrollAt(sc, stop.start + 2)).toBeCloseTo(stopped);
  });

  it('goes the other way heading left, faster with a vehicle about, and not at all on a set that cannot stream past', () => {
    expect(scrollAt(play({ ...standing, travel: 'left', beats: [{ who: 'Dad', duration: 2 }] }).sc, 1)).toBeCloseTo(-880);
    expect(scrollAt(play({ travel: 'right', vehicles: [{ id: 'car', type: 'car', x: 800 }], blocking: [{ who: 'Dad', in: 'car' }], beats: [{ who: 'Dad', duration: 2 }] }).sc, 1)).toBeCloseTo(1500);
    for (const set of [{ kind: 'preset', preset: 'mainstreet' }, { kind: 'kit', place: 'interior', pieces: [] }]) {
      const { sc, who } = play({ ...standing, set, travel: 'right', beats: [{ who: 'Dad', duration: 2, travel: 'right' }] });
      expect(scrollAt(sc, 1.5)).toBe(0);
      // And nobody runs on the spot in front of scenery that isn't moving.
      expect(who(1.5, 'dad').view).toBeUndefined();
    }
  });
});

describe('going nowhere fast', () => {
  it('runs everyone on foot on the spot, side on, the way they are heading, with footsteps', () => {
    const { c, who } = play({ ...standing, travel: 'right', beats: [{ who: 'Dad', duration: 3 }] });
    const at = (t: number) => who(t, 'dad');
    expect(at(1).view).toBe('side');
    expect(at(1).flip).toBe(false);
    expect(at(0.5).x).toBe(at(2.5).x);
    // Hopping along like a run.
    expect(new Set([1, 1.05, 1.1, 1.15, 1.2].map((t) => at(t).lift.toFixed(1))).size).toBeGreaterThan(1);
    expect(audioCues(c).filter((q) => q.sfx === 'step' && q.beatId === 'dad').length).toBeGreaterThan(4);
    expect(play({ ...standing, travel: 'left', beats: [{ who: 'Dad', duration: 3 }] }).who(1, 'dad').flip).toBe(true);
  });

  it('leaves anyone sitting down or riding out of the running', () => {
    const { who } = play({ travel: 'right', set: { ...road, pieces: [{ type: 'bench', x: 500 }] }, vehicles: [{ id: 'car', type: 'car', x: 1100 }], blocking: [{ who: 'Dad', x: 500, sit: 'bench' }, { who: 'Kid', in: 'car' }], beats: [{ who: 'Dad', duration: 3 }] });
    expect(who(1, 'dad').view).toBeUndefined();
    expect(who(1, 'kid').riding).toBe('car');
    expect(who(1, 'kid').stride).toBeUndefined();
  });

  it('drives a vehicle on the spot: wheels turning, juddering, engine running, a helicopter in the air', () => {
    const { c, sc, frame } = play({ travel: 'right', vehicles: [{ id: 'cop', type: 'police', x: 500 }, { id: 'heli', type: 'helicopter', x: 1150 }], blocking: [{ who: 'Dad', in: 'cop' }, { who: 'Kid', in: 'heli' }], beats: [{ who: 'Dad', duration: 4 }] });
    const car = (t: number) => frame(t).vehicles.find((v) => v.id === 'cop')!;
    expect(car(1).x).toBe(500);
    expect(car(3).x).toBe(500);
    // The wheels have turned for the road that has gone by.
    expect(car(2).spin - car(1).spin).toBeCloseTo(((1500 / 52) * 180) / Math.PI, 0);
    expect(new Set([1, 1.1, 1.2, 1.3, 1.4, 1.5].map((t) => car(t).bounce)).size).toBeGreaterThan(1);
    expect([1, 1.1, 1.2, 1.3].some((t) => car(t).lights)).toBe(true);
    expect(frame(2).vehicles.find((v) => v.id === 'heli')!.bounce).toBeLessThan(-300);
    const motors = audioCues(c).filter((q) => q.kind === 'bed' && q.beatId === 'motor');
    expect(motors.map((q) => q.bed).sort()).toEqual(['engine', 'rotor']);
    expect(motors.every((q) => q.until! - q.t > sc.duration - 1.5)).toBe(true);
  });

  it('still makes its own moves in the middle of a chase, so a pursuer can close the gap', () => {
    const { sc, frame } = play({ travel: 'right', vehicles: [{ id: 'lead', type: 'car', x: 1100 }, { id: 'cop', type: 'police', x: 300 }], blocking: [{ who: 'Dad', in: 'lead' }, { who: 'Kid', in: 'cop' }], beats: [{ who: 'Dad', duration: 2 }, { moves: [{ who: 'cop', kind: 'walk', x: 600 }] }, { who: 'Dad', duration: 2 }] });
    const cop = (t: number) => frame(t).vehicles.find((v) => v.id === 'cop')!;
    expect(cop(1).x).toBe(300);
    expect(cop(sc.beats[2].start + 1).x).toBe(600);
    // The scenery never stops for it.
    expect(frame(sc.beats[2].start + 1).scroll).toBeGreaterThan(frame(sc.beats[1].start).scroll);
  });
});

describe('drawing the scenery streaming past', () => {
  const draw = (frame: SceneFrame) => renderToStaticMarkup(createElement(FrameSvg, { frame }));
  const count = (text: string, part: string) => text.split(part).length - 1;

  it('moves the ground and what stands on it together, the backdrop slowly, and the sky not at all', () => {
    const { frame } = play({ ...standing, travel: 'right', beats: [{ who: 'Dad', duration: 4 }] });
    const still = draw(play({ ...standing, beats: [{ who: 'Dad', duration: 4 }] }).frame(1));
    const moving = draw(frame(1));
    // 880 gone by: the ground has shifted by that, the backdrop by three tenths of it.
    expect(moving).toContain('translate(-880.0 0)');
    expect(moving).toContain('translate(720.0 0)');
    expect(moving).toContain('translate(-264.0 0)');
    expect(still).not.toContain('translate(-880.0 0)');
    // Everything on the ground is drawn twice, so it comes round again as it leaves. There's still one sun.
    const palm = 'M -14 0 Q -36 -150 6 -302';
    expect(count(still, palm)).toBe(1);
    expect(count(moving, palm)).toBe(2);
    const sun = /fill="#(?:fff6a8|ffd84a|f7dd5a|ffe58a)"/;
    expect(sun.test(still)).toBe(sun.test(moving));
  });

  it('wraps round after a whole set has gone by', () => {
    const { frame } = play({ ...standing, travel: 'right', beats: [{ who: 'Dad', duration: 4 }] });
    // 3.2 seconds at a run is 2816, which is 1216 into the second time round.
    expect(draw(frame(3.2))).toContain('translate(-1216.0 0)');
  });
});

describe('chases from a script', () => {
  const sceneOf = (text: string) => parseScript(text).scenes[0];

  it('puts the car on the road with its riders, the pursuer behind, and sets them off', () => {
    const sc = sceneOf('EXT. MIAMI HIGHWAY - DAY\nJay and Lu speed down the highway in a car.\nJAY: Faster.\nRex chases them in a police car.\nLU: He is gaining.\nThe car pulls over.\nREX: Got you.');
    expect(sc.travel).toBe('right');
    expect(sc.vehicles).toMatchObject([{ type: 'car', x: 1120 }, { type: 'police', x: 330 }]);
    expect(sc.vehicles!.every((v) => !v.offstage)).toBe(true);
    const inside = Object.fromEntries(sc.blocking.map((b) => [b.who, b.in]));
    expect(inside).toMatchObject({ jay: sc.vehicles![0].id, lu: sc.vehicles![0].id, rex: sc.vehicles![1].id });
    // The scene opens on the move, the pursuer joining in changes nothing, and pulling over stops it.
    expect(sc.beats.filter((b) => b.travel).map((b) => b.travel)).toEqual(['none']);
    expect(sc.beats.filter((b) => !b.text && !b.travel)).toEqual([]);
    expect(sc.music).toBe('chase');
    expect(sc.set).toMatchObject({ kind: 'kit', place: 'exterior' });
  });

  it('starts a chase part-way through a scene, on foot too, with the chase music', () => {
    const sc = sceneOf('EXT. MIAMI BEACH - DAY\nJAY: Hi.\nREX: Freeze.\nRex chases Jay.\nJAY: No.');
    expect(sc.travel).toBeUndefined();
    const chase = sc.beats.find((b) => b.travel)!;
    // Jay, who is being chased, stands on the left, so that is the way they run.
    expect(chase).toMatchObject({ travel: 'left', music: 'chase' });
    expect(sc.vehicles ?? []).toEqual([]);
  });

  it('gives a chase through a hand-drawn place a road of its own, snowy or hot', () => {
    const snowy = sceneOf('EXT. MAIN STREET - DAY\nDEX: Hi.\nPRIYA: Yo.\nPriya chases Dex.').set as KitSet;
    expect(snowy).toMatchObject({ kind: 'kit', place: 'exterior', ground: 'road' });
    expect(snowy.warm).toBeUndefined();
    expect(snowy.pieces.map((p) => p.type)).toContain('pine');
    const hot = sceneOf('TITLE: Miami Nights\nINT. KITCHEN - DAY\nDEX: Hi.\nPRIYA: Yo.\nPriya chases Dex.').set as KitSet;
    expect(hot).toMatchObject({ kind: 'kit', place: 'exterior', ground: 'road', warm: true });
    // Without a chase the kitchen stays a kitchen.
    expect(sceneOf('INT. KITCHEN - DAY\nDEX: Hi.').set).toMatchObject({ place: 'interior' });
  });

  it('tells a drive from an arrival, a getaway and a crash', () => {
    const moves = (line: string) => sceneOf(`EXT. MIAMI STREET - DAY\nDEX: Hi.\n${line}`).beats.filter((b) => !b.text)[0];
    expect(moves('A car pulls up.')).toMatchObject({ moves: [{ kind: 'enter' }] });
    expect(moves('A car pulls up.').travel).toBeUndefined();
    expect(moves('A car races along the coast.')).toMatchObject({ travel: 'right' });
    expect(moves('A car drives through the wall.')).toMatchObject({ moves: [{ kind: 'crash' }] });
  });

  it('keeps travelling through the episode data, dropping what it does not know', () => {
    const ep = normalizeEpisode({ cast: two, scenes: [{ set: road, travel: 'up', blocking: [{ who: 'Dad', x: 500 }], beats: [{ who: 'Dad', travel: 'left' }, { who: 'Dad', travel: 'sideways', duration: 1 }] }] }, '');
    expect(ep.scenes[0].travel).toBeUndefined();
    expect(ep.scenes[0].beats.map((b) => b.travel)).toEqual(['left', undefined]);
  });
});

describe('who is in front', () => {
  const chase = (text: string) => {
    const sc = parseScript(`EXT. MIAMI BEACH - DAY\nJAY: Hi.\nREX: Freeze.\n${text}`).scenes[0];
    const x = (who: string) => sc.blocking.find((b) => b.who === who)!.x;
    return { travel: sc.beats.find((b) => b.travel)?.travel, jay: x('jay'), rex: x('rex') };
  };

  it('heads a chase on foot toward the side the one being chased is on, so they are the one out in front', () => {
    // Jay stands on the left and Rex on the right.
    const rexAfterJay = chase('Rex chases Jay.');
    expect(rexAfterJay.jay).toBeLessThan(rexAfterJay.rex);
    expect(rexAfterJay.travel).toBe('left');
    expect(chase('Jay chases Rex.').travel).toBe('right');
  });

  it('does the same for a chase that opens the scene', () => {
    const sc = parseScript('EXT. MIAMI BEACH - DAY\nRex chases Jay.\nJAY: No.\nREX: Yes.').scenes[0];
    const x = (who: string) => sc.blocking.find((b) => b.who === who)!.x;
    expect(sc.beats.find((b) => b.travel)?.travel).toBe(x('rex') > x('jay') ? 'left' : 'right');
    expect(sc.travel).toBeUndefined();
  });
});
