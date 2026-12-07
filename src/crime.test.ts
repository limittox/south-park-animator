import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrameSvg } from './render/FrameSvg';
import { parseScript } from './episode/parseScript';
import { normalizeEpisode, propId } from './episode/normalize';
import { audioCues, compileEpisode, sampleEpisode, type SceneFrame } from './episode/timeline';
import { HELD } from './character/parts/held';
import { VEHICLES } from './sets/vehicles';
import { keepPropsInTheirScenes } from './ai/director';
import { CAST_SYSTEM } from './ai/prompts';
import { KIT_PIECES } from './sets/kit';
import { SFX_IDS } from './episode/catalog';
import type { KitSet } from './episode/types';

const two = [{ name: 'Dad', look: { body: 'adult', held: 'none' } }, { name: 'Kid', look: { body: 'kid', held: 'none' } }];
const play = (scene: Record<string, unknown>) => {
  const ep = normalizeEpisode({ cast: two, scenes: [scene] }, '');
  ep.titleCard = false;
  const c = compileEpisode(ep, new Map());
  const sc = c.scenes[0];
  const frame = (t: number) => sampleEpisode(c, sc.start + t) as SceneFrame;
  return { c, sc, frame, who: (t: number, id: string) => frame(t).actors.find((a) => a.castId === id)! };
};
const draw = (frame: SceneFrame) => renderToStaticMarkup(createElement(FrameSvg, { frame, xmlns: 'http://www.w3.org/2000/svg' }));
const direct = (lines: string, heading = 'INT. KITCHEN - DAY') => parseScript(`${heading}\nDEX: Hi.\nPRIYA: Yo.\n${lines}`).scenes[0].beats.filter((b) => !b.text);

describe('guns and fights', () => {
  it('shoots side on at the target, with a pistol, a flash on the muzzle and one gunshot', () => {
    const { c, sc, frame, who } = play({ blocking: [{ who: 'Dad', x: 400 }, { who: 'Kid', x: 1100 }], beats: [{ who: 'Dad', action: 'shoot', lookAt: 'Kid' }, { who: 'Kid', action: 'faint' }] });
    const [shot] = sc.beats;
    const fired = shot.start + 0.3;
    const dad = who(fired + 0.02, 'dad');
    expect(dad.view).toBe('side');
    expect(dad.flip).toBe(false);
    expect(dad.c.held).toBe('pistol');
    // The gun is out in front of him, and the flash is past the end of it, on the Kid's side.
    const flash = frame(fired + 0.02).bursts.find((b) => b.kind === 'muzzle')!;
    expect(flash.x).toBeGreaterThan(dad.x + 100);
    expect(flash.x).toBeLessThan(1100);
    expect(flash.y).toBeLessThan(dad.y - 150);
    expect(frame(fired + 0.3).bursts).toHaveLength(0);
    expect(audioCues(c).filter((q) => q.sfx === 'gunshot').map((q) => q.t)).toEqual([sc.start + fired]);
    expect(draw(frame(fired + 0.02))).toContain('#f7dd5a');
  });

  it('keeps the gun they already hold, faces left for a target on the left, and never doubles the bang', () => {
    const { c, sc, who } = play({ blocking: [{ who: 'Dad', x: 1100, hold: 'rifle' }, { who: 'Kid', x: 300 }], beats: [{ who: 'Dad', action: 'shoot', lookAt: 'Kid', sfx: 'gunshot' }] });
    const dad = who(sc.beats[0].start + 0.32, 'dad');
    expect(dad.c.held).toBe('rifle');
    expect(dad.flip).toBe(true);
    expect(audioCues(c).filter((q) => q.sfx === 'gunshot')).toHaveLength(1);
  });

  it('holds a gun on someone for the whole beat without firing', () => {
    const { c, sc, frame, who } = play({ blocking: [{ who: 'Dad', x: 400, hold: 'pistol' }, { who: 'Kid', x: 1100 }], beats: [{ who: 'Dad', gesture: 'aim', lookAt: 'Kid', duration: 2 }] });
    const t = sc.beats[0].start + 1;
    const dad = who(t, 'dad');
    expect(dad.view).toBe('side');
    // The prop hand is out at shoulder height, well clear of where it hangs.
    expect(dad.arms![1].hand[0]).toBeGreaterThan(dad.arms![0].hand[0] + 100);
    expect(frame(t).bursts).toHaveLength(0);
    expect(audioCues(c).some((q) => q.sfx === 'gunshot')).toBe(false);
  });

  it('runs up to someone to punch them, and the punch lands with a slap', () => {
    const { c, sc, who } = play({ blocking: [{ who: 'Dad', x: 300 }, { who: 'Kid', x: 1200 }], beats: [{ who: 'Dad', action: 'punch', lookAt: 'Kid' }] });
    const end = sc.beats[0].end;
    expect(Math.abs(who(end, 'dad').x - 1200)).toBeLessThan(260);
    const hit = audioCues(c).find((q) => q.sfx === 'slap')!;
    expect(hit.t).toBeGreaterThan(sc.start + sc.beats[0].start + 0.5);
    expect(who(hit.t - sc.start, 'dad').view).toBe('side');
  });

  it('reads guns, fights and arrests out of plain stage directions', () => {
    expect(direct('Dex pulls out a gun.')[0]).toMatchObject({ who: 'dex', hold: 'pistol' });
    expect(direct('Dex aims his gun at Priya.')[0]).toMatchObject({ gesture: 'aim', hold: 'pistol', lookAt: 'priya' });
    expect(direct('Dex shoots Priya.')[0]).toMatchObject({ action: 'shoot', lookAt: 'priya' });
    expect(direct('Dex fires his rifle at Priya.')[0]).toMatchObject({ action: 'shoot', hold: 'rifle', lookAt: 'priya' });
    expect(direct('Priya is shot.')[0]).toMatchObject({ who: 'priya', action: 'faint' });
    expect(direct('Dex punches Priya.')[0]).toMatchObject({ action: 'punch', lookAt: 'priya' });
    expect(direct('Priya puts her hands up.')[0]).toMatchObject({ who: 'priya', gesture: 'armsUp' });
    expect(direct('Dex handcuffs Priya.')[0]).toMatchObject({ who: 'dex', hold: 'handcuffs', lookAt: 'priya' });
    expect(direct('Priya is handcuffed.')[0]).toMatchObject({ who: 'priya', gesture: 'cuffed' });
    expect(direct('Dex grabs the duffel bag.')[0]).toMatchObject({ hold: 'duffel' });
    expect(direct('Sirens wail.')[0]).toMatchObject({ sfx: 'siren' });
    expect(direct('An alarm rings.')[0]).toMatchObject({ sfx: 'alarm' });
    // Pointing a finger is still pointing, and sacking someone isn't shooting them.
    expect(direct('Dex points at Priya.')[0]).toMatchObject({ gesture: 'point' });
    expect(direct('Dex fires Priya.')[0]?.action).toBeUndefined();
  });

  it('knows the new props by their everyday names, and draws every one', () => {
    expect(['gun', 'shotgun', 'bag of money', 'hard drive', 'cocaine', 'painkillers', 'cuffs', 'statue'].map(propId)).toEqual(['pistol', 'rifle', 'duffel', 'drive', 'brick', 'pills', 'handcuffs', 'statue']);
    for (const id of ['pistol', 'rifle', 'duffel', 'statue', 'drive', 'brick', 'pills', 'handcuffs']) expect(HELD.find((h) => h.id === id)?.render).toBeTypeOf('function');
  });

  it('lists every new sound', () => {
    for (const id of ['gunshot', 'siren', 'screech', 'helicopter', 'alarm']) expect(SFX_IDS).toContain(id);
  });
});

describe('boats, helicopters and vans', () => {
  it('flies a helicopter in high and lands it where it stops', () => {
    const { sc, frame } = play({ set: { kind: 'kit', place: 'exterior', ground: 'grass', pieces: [] }, vehicles: [{ id: 'chopper', type: 'helicopter', x: 800, offstage: true }], blocking: [{ who: 'Dad', in: 'chopper' }, { who: 'Kid', x: 300 }], beats: [{ moves: [{ who: 'chopper', kind: 'enter', x: 900 }] }, { who: 'Kid', duration: 3 }] });
    const [fly, wait] = sc.beats;
    const mid = frame((fly.start + fly.end) / 2).vehicles[0];
    expect(mid.bounce).toBeLessThan(-300);
    const landed = frame(wait.start + 2).vehicles[0];
    expect(landed.bounce).toBeCloseTo(0);
    expect(landed.lights).toBe(false);
    // The pilot goes up and down with it.
    const pilot = (t: number) => frame(t).actors.find((a) => a.castId === 'dad')!;
    expect(pilot((fly.start + fly.end) / 2).y).toBeLessThan(pilot(wait.start + 2).y - 300);
    expect(draw(frame(wait.start + 2))).toContain('<svg');
  });

  it('bobs a boat on the water without wheels, and draws the van family', () => {
    const { sc, frame } = play({ set: { kind: 'kit', place: 'exterior', ground: 'dock', backdrop: 'ocean', warm: true, pieces: [] }, vehicles: [{ id: 'b', type: 'boat', x: 800 }, { id: 'a', type: 'ambulance', x: 300 }, { id: 't', type: 'truck', x: 1300 }], blocking: [{ who: 'Dad', in: 'b' }, { who: 'Kid', x: 300 }], beats: [{ who: 'Kid', duration: 3 }] });
    const t = sc.beats[0].start;
    const bob = [0.1, 0.5, 0.9, 1.3].map((dt) => frame(t + dt).vehicles.find((v) => v.type === 'boat')!.bounce);
    expect(new Set(bob.map((b) => b.toFixed(1))).size).toBeGreaterThan(1);
    expect(VEHICLES.find((v) => v.id === 'boat')!.wheels).toEqual([]);
    const svg = draw(frame(t + 0.5));
    expect(svg).toContain('AMBULANCE');
    // The sea, and the boards of the dock.
    expect(svg).toContain('#3aa0d8');
    expect(svg).toContain('#b88a55');
  });

  it('reads the new vehicles from a script', () => {
    const ep = parseScript('EXT. MARINA - DAY\nDEX: Hi.\nA speedboat sails up.\nA helicopter flies in.\nAn ambulance pulls up.\nThe helicopter takes off.');
    const sc = ep.scenes[0];
    expect(sc.vehicles?.map((v) => v.type)).toEqual(['boat', 'helicopter', 'ambulance']);
    const silent = sc.beats.filter((b) => !b.text);
    expect(silent.map((b) => b.sfx)).toEqual([undefined, undefined, 'siren', undefined]);
    expect(silent[3].moves?.[0]).toMatchObject({ kind: 'exit' });
  });
});

describe('hot places', () => {
  const setOf = (heading: string, title = '') => parseScript(`${title ? `TITLE: ${title}\n` : ''}${heading}\nDEX: Hi.`).scenes[0].set as KitSet;

  it('builds the crime-story places from the kit', () => {
    const types = (heading: string) => setOf(heading).pieces.map((p) => p.type);
    expect(setOf('EXT. BEACH - DAY')).toMatchObject({ kind: 'kit', warm: true, ground: 'sand', backdrop: 'ocean' });
    expect(types('EXT. BEACH - DAY')).toContain('palm');
    expect(setOf('EXT. MARINA - DAY')).toMatchObject({ ground: 'dock' });
    expect(types('EXT. STARLET MOTEL - NIGHT')).toContain('motel');
    expect(types('INT. PRISON CELL - DAY')).toContain('cell-bars');
    expect(types('INT. BANK VAULT - DAY')).toContain('vault-door');
    expect(types('INT. NIGHTCLUB - NIGHT')).toContain('disco-ball');
    expect(types('EXT. AIRPORT - DAY')).toContain('plane');
    expect(setOf('INT. PENTHOUSE - NIGHT')).toMatchObject({ place: 'interior', time: 'night' });
    for (const id of ['palm', 'motel', 'plane', 'cell-bars', 'vault-door', 'disco-ball']) expect(KIT_PIECES.some((p) => p.id === id)).toBe(true);
  });

  it('gives a story set somewhere hot palm-tree streets instead of the snowy presets', () => {
    expect(parseScript('EXT. MAIN STREET - DAY\nDEX: Hi.').scenes[0].set).toMatchObject({ kind: 'preset', preset: 'mainstreet' });
    const street = setOf('EXT. STREET - DAY', 'Vice City Nights');
    expect(street).toMatchObject({ kind: 'kit', warm: true, ground: 'road' });
    expect(street.pieces.map((p) => p.type)).toContain('palm');
    // Indoor presets are still fine.
    expect(parseScript('TITLE: Vice City Nights\nINT. LIVING ROOM - DAY\nDEX: Hi.').scenes[0].set).toMatchObject({ kind: 'preset', preset: 'livingroom' });
  });

  it("doesn't let one script's furniture leak into the next", () => {
    const first = parseScript('INT. BANK - DAY\nDEX: Hi.\nDex sits on a chair.').scenes[0].set as KitSet;
    expect(first.pieces.some((p) => p.type === 'chair')).toBe(true);
    expect(setOf('INT. BANK - DAY').pieces.some((p) => p.type === 'chair')).toBe(false);
  });

  it('draws a warm road without snow, and every new piece without falling over', () => {
    const scene = (warm: boolean) => ({ set: { kind: 'kit', place: 'exterior', ground: 'road', backdrop: 'ocean', ...(warm ? { warm } : {}), pieces: [{ type: 'palm', x: 200 }, { type: 'motel', x: 800 }, { type: 'plane', x: 1300 }] }, blocking: [{ who: 'Dad', x: 500 }], beats: [{ who: 'Dad', duration: 1 }] });
    const warm = draw(play(scene(true)).frame(0.5));
    const cold = draw(play(scene(false)).frame(0.5));
    expect(warm).toContain('MOTEL');
    expect(cold.length).toBeGreaterThan(warm.length);
    const indoors = draw(play({ set: { kind: 'kit', place: 'interior', time: 'night', pieces: [{ type: 'cell-bars', x: 300 }, { type: 'vault-door', x: 800 }, { type: 'disco-ball', x: 1300 }] }, blocking: [{ who: 'Dad', x: 500, hold: 'handcuffs' }], beats: [{ who: 'Dad', gesture: 'cuffed', duration: 1 }] }).frame(0.5));
    expect(indoors).toContain('<svg');
  });
});

describe('props stay in the scenes that use them', () => {
  // What the AI path builds: the cast designer read the same script and put the scene's prop in the look too.
  const designed = (looks: Record<string, string>, scenes: unknown[]) => keepPropsInTheirScenes(normalizeEpisode({ cast: Object.entries(looks).map(([name, held]) => ({ name, look: { held } })), scenes }, ''));
  const held = (ep: ReturnType<typeof designed>) => ep.cast.map((m) => m.look.held);
  const talk = { blocking: [{ who: 'Lu', x: 500 }, { who: 'Rex', x: 1100 }], beats: [{ who: 'Lu', text: 'Hi.' }] };

  it('takes a prop out of a look when a scene hands it to them, so they are empty-handed everywhere else', () => {
    const ep = designed({ Lu: 'rifle', Rex: 'cane' }, [{ ...talk, beats: [{ who: 'Lu', hold: 'rifle' }, { who: 'Lu', text: 'Hands up.' }] }, talk]);
    // Rex's cane is in no scene's directions: it's part of who he is, and stays.
    expect(held(ep)).toEqual(['none', 'cane']);
    ep.titleCard = false;
    const c = compileEpisode(ep, new Map());
    const holding = (scene: number) => (sampleEpisode(c, c.scenes[scene].start + c.scenes[scene].duration - 0.2) as SceneFrame).actors.find((a) => a.castId === 'lu')!.c.held;
    expect(holding(0)).toBe('rifle');
    expect(holding(1)).toBe('none');
  });

  it('counts a prop they start a scene with, one they hold together with someone, and a gun they only fire', () => {
    expect(held(designed({ Lu: 'phone', Rex: 'none' }, [{ ...talk, blocking: [{ who: 'Lu', x: 500, hold: 'phone' }, { who: 'Rex', x: 1100 }] }]))).toEqual(['none', 'none']);
    expect(held(designed({ Lu: 'cash', Rex: 'cash' }, [{ ...talk, beats: [{ who: 'Lu', also: ['Rex'], hold: 'cash' }] }]))).toEqual(['none', 'none']);
    expect(held(designed({ Lu: 'pistol', Rex: 'pistol' }, [{ ...talk, beats: [{ who: 'Lu', action: 'shoot', lookAt: 'Rex' }] }]))).toEqual(['none', 'pistol']);
  });

  it('tells the cast designer to leave scene props out of the look', () => {
    expect(CAST_SYSTEM).toContain('"held" is what they carry in EVERY scene');
  });
});

describe('emergency lights', () => {
  it('flash on a police car and an ambulance while they drive, and on nothing else', () => {
    const lit = (type: string) => {
      const { sc, frame } = play({ vehicles: [{ id: 'v', type, x: 800, offstage: true }], blocking: [{ who: 'Dad', in: 'v' }, { who: 'Kid', x: 300 }], beats: [{ moves: [{ who: 'v', kind: 'enter', x: 800 }] }] });
      const { t0, t1 } = sc.vehicles[0].moves[0];
      return Array.from({ length: 12 }, (_, i) => frame(t0 + ((t1 - t0) * (i + 0.5)) / 12).vehicles[0].lights);
    };
    expect(new Set(lit('police')).size).toBe(2);
    expect(new Set(lit('ambulance')).size).toBe(2);
    expect(lit('car').some(Boolean)).toBe(false);
  });
});
