import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrameSvg } from './render/FrameSvg';
import { parseScript } from './episode/parseScript';
import { normalizeEpisode } from './episode/normalize';
import { cameraFor, compileEpisode, sampleEpisode, type SceneFrame } from './episode/timeline';

const staged = () => {
  const ep = normalizeEpisode(
    {
      cast: [{ name: 'Jason', look: { body: 'buff' } }, { name: 'Lori', look: { body: 'adult' } }, { name: 'Alligator', creature: 'gator' }],
      scenes: [
        {
          set: { kind: 'kit', place: 'exterior', time: 'day', ground: 'road', pieces: [] },
          vehicles: [{ id: 'car', type: 'car', x: 1050 }],
          blocking: [{ who: 'Jason', x: 1000, in: 'car' }, { who: 'Lori', x: 600 }, { who: 'Alligator', x: 300, offstage: true }],
          beats: [{ who: 'Alligator', moves: [{ who: 'Alligator', kind: 'enter', x: 350, side: 'left' }] }, { who: 'Lori', text: 'I cannot reach the door.' }, { who: 'Alligator', moves: [{ who: 'Alligator', kind: 'getIn', on: 'car' }] }, { who: 'Jason', duration: 1 }],
        },
        { blocking: [{ who: 'Alligator', x: 800 }], beats: [{ who: 'Alligator', duration: 1 }] },
      ],
    },
    '',
  );
  ep.titleCard = false;
  const c = compileEpisode(ep, new Map());
  const frame = (scene: number, t: number) => sampleEpisode(c, c.scenes[scene].start + t) as SceneFrame;
  const gator = (scene: number, t: number) => frame(scene, t).actors.find((a) => a.castId === 'alligator')!;
  return { ep, c, frame, gator };
};
/** How the alligator's drawing is placed: where, and whether it's turned to face right. */
const placed = (f: SceneFrame) => {
  const m = /<g class="sp-char" transform="translate\((-?[\d.]+) (-?[\d.]+)\) scale\((-?[\d.]+) ([\d.]+)\) translate\(-?[\d.]+ -480\)">/.exec(renderToStaticMarkup(createElement(FrameSvg, { frame: f })))!;
  return { x: Number(m[1]), y: Number(m[2]), right: Number(m[3]) < 0, size: Number(m[4]) };
};

describe('animals in the cast', () => {
  it('is that animal in every scene, from the first frame, with no puff of smoke', () => {
    const { ep, c, gator } = staged();
    expect(ep.cast.map((m) => m.creature)).toEqual([undefined, undefined, 'alligator']);
    expect(gator(1, 0).form).toBe('alligator');
    expect(gator(0, c.scenes[0].beats[0].start + 0.6).form).toBe('alligator');
    expect(c.scenes.flatMap((s) => s.bursts ?? [])).toEqual([]);
  });

  it('faces the way it is going, and is a good deal bigger than a person-sized pet', () => {
    const { c, frame } = staged();
    const walking = frame(0, c.scenes[0].beats[0].start + 0.6);
    const drawn = placed(walking);
    expect(drawn.right).toBe(true);
    // Lori is drawn at 1.15: the alligator's drawing is scaled up well past that.
    expect(drawn.size).toBeGreaterThan(2.5);
  });

  it('shows its face in the car window once it gets in, and rides off with the car', () => {
    const { c, frame, gator } = staged();
    const t = c.scenes[0].beats[3].start + 0.5;
    const a = gator(0, t);
    expect(a.riding).toBe('car');
    const car = frame(0, t).vehicles[0];
    const drawn = placed(frame(0, t));
    // The drawing's face is 78 units ahead of its feet, so the feet sit behind the window it looks out of.
    expect(drawn.right).toBe(true);
    expect(drawn.x).toBeLessThan(a.x);
    expect(Math.abs(drawn.x + 78 * drawn.size - a.x)).toBeLessThan(1);
    expect(drawn.y).toBeLessThan(car.y);
  });

  it('gets a close-up of the animal, not of the air where a head would be', () => {
    const { frame, gator } = staged();
    const a = gator(1, 0.5);
    const cam = cameraFor({ type: 'close', on: ['alligator'] }, frame(1, 0.5).actors, undefined);
    expect(cam.y + cam.h / 2).toBeGreaterThan(a.y - 200);
    expect(cam.x + cam.w / 2).toBeCloseTo(a.x, 0);
  });
});

describe('animals in a script', () => {
  const script = `TITLE: Escort

EXT. SWAMP - DAY
Jason stands beside Lori. A large alligator follows them.

JASON: WE'RE BEING CHASED BY AN ALLIGATOR!
LORI: I'm following you, Jason.

EXT. SWAMP DOCK - DAY
Jason stands beside a wooden dock. The alligator walks past Lori.

JASON: THE ALLIGATOR IS MAKING BETTER PROGRESS THAN YOU!
LORI: Thanks for waiting.

EXT. SWAMP ROAD - DAY
Jason sits inside a car. Lori stands beside the passenger door.

JASON: GET IN!
LORI: I can't reach the door.

The alligator gets in the car.
Jason looks at the alligator.
Jason drives off.`;

  it('puts an animal that does something in the cast, and in every scene that mentions it', () => {
    const ep = parseScript(script);
    expect(ep.cast.map((m) => [m.id, m.creature])).toEqual([['jason', undefined], ['lori', undefined], ['alligator', 'alligator']]);
    for (const s of ep.scenes) expect(s.blocking.map((b) => b.who)).toContain('alligator');
    expect(ep.scenes[1].beats.flatMap((b) => b.moves ?? [])).toContainEqual({ who: 'alligator', kind: 'approach', on: 'lori' });
    expect(ep.scenes[2].beats.find((b) => b.lookAt)).toMatchObject({ who: 'jason', lookAt: 'alligator' });
  });

  it('starts someone in a parked car, lets the animal get in, and drives it away', () => {
    const road = parseScript(script).scenes[2];
    expect(road.vehicles).toMatchObject([{ type: 'car' }]);
    const car = road.vehicles![0].id;
    expect(road.blocking.find((b) => b.who === 'jason')).toMatchObject({ in: car });
    const moves = road.beats.flatMap((b) => b.moves ?? []);
    expect(moves).toEqual([{ who: 'alligator', kind: 'getIn', on: car }, { who: car, kind: 'exit' }]);
  });

  it('leaves pets, dinner, talking characters and animals only spoken of alone', () => {
    const cast = (text: string) => parseScript(`INT. KITCHEN - DAY\nDEX: Hi.\nPRIYA: Yo.\n${text}`).cast.map((m) => [m.id, m.creature]);
    const people = [['dex', undefined], ['priya', undefined]];
    // A pet goes around with its owner.
    expect(cast('Dex walks his dog.\nThe dog barks.')).toEqual(people);
    // A chicken on the table is a prop.
    expect(cast('The chicken sits on the table.')).toEqual(people);
    // Somebody shouting about an alligator hasn't brought one.
    expect(cast('DEX: THE ALLIGATOR IS COMING!')).toEqual(people);
    // A character called Robot who talks is a person in a costume, as before.
    expect(parseScript('INT. LAB - DAY\nROBOT: Beep.\nThe robot waves.').cast.map((m) => m.creature)).toEqual([undefined]);
    // A frog that hops in on its own is in the cast.
    expect(cast('A small frog hops in.')).toEqual([...people, ['frog', 'frog']]);
  });
});
