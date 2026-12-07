import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FrameSvg, popChunks } from './render/FrameSvg';
import { wordTimes } from './episode/lipSync';
import { normalizeEpisode } from './episode/normalize';
import { compileEpisode, sampleEpisode, type ClipMap, type SceneFrame } from './episode/timeline';

const loud = (n: number) => new Float32Array(n).fill(1);

describe('when each word is said', () => {
  it('shares out the sound between the words, longer words taking more of it', () => {
    const words = wordTimes('I am extraordinarily late', loud(240), 4, 60);
    expect(words.map((w) => w.text)).toEqual(['I', 'am', 'extraordinarily', 'late']);
    const gaps = words.map((w, i) => (words[i + 1]?.t ?? 4) - w.t);
    expect(words[0].t).toBeCloseTo(0, 1);
    // "extraordinarily" takes longer to say than the other three put together.
    expect(gaps[2]).toBeGreaterThan(gaps[0] + gaps[1] + gaps[3]);
    expect(words.every((w, i) => !i || w.t >= words[i - 1].t)).toBe(true);
  });

  it('waits through a pause in the voice instead of running ahead of it', () => {
    // Sound for a second, silence for two, sound for a second.
    const env = loud(240);
    env.fill(0, 60, 180);
    const [one, two, three, four] = wordTimes('aaaa aaaa aaaa aaaa', env, 4, 60);
    expect(one.t).toBeLessThan(0.1);
    expect(two.t).toBeLessThan(1);
    // The second half of the line is said after the pause.
    expect(three.t).toBeGreaterThanOrEqual(3);
    expect(four.t).toBeGreaterThan(three.t);
  });

  it('starts at the first sound, and spreads the words evenly when there is none to go by', () => {
    const late = loud(120);
    late.fill(0, 0, 30);
    expect(wordTimes('hi there', late, 2, 60)[0].t).toBeCloseTo(0.5, 1);
    expect(wordTimes('aa aa', new Float32Array(120), 2, 60).map((w) => w.t)).toEqual([0, 1]);
    expect(wordTimes('   ', loud(60), 1, 60)).toEqual([]);
  });
});

describe('pop-up captions', () => {
  const timed = (text: string) => text.split(' ').map((w, i) => ({ text: w, t: i * 0.3 }));
  const texts = (text: string) => popChunks(timed(text)).map((c) => c.words.map((w) => w.text).join(' '));

  it('shows a few words at a time, fewer when they are long, and stops at the end of a sentence', () => {
    expect(texts('I can not feel my toes')).toEqual(['I can not', 'feel my toes']);
    expect(texts('Wow. That is the dumbest thing')).toEqual(['Wow.', 'That is the', 'dumbest thing']);
    expect(texts('extraordinarily complicated business')).toEqual(['extraordinarily', 'complicated', 'business']);
    expect(texts('Really? "No way!" Yes')).toEqual(['Really?', '"No way!"', 'Yes']);
  });

  it('has the first words up from the start of the line, and each later group when its first word is said', () => {
    const words = [{ text: 'One', t: 0.4 }, { text: 'two', t: 0.8 }, { text: 'three.', t: 1.2 }, { text: 'Four', t: 2 }];
    expect(popChunks(words).map((c) => c.t)).toEqual([0, 2]);
    expect(popChunks([])).toEqual([]);
  });

  const play = (subtitles: boolean | 'pop', at: number, vertical = false) => {
    const ep = normalizeEpisode({ cast: [{ name: 'Dad', look: { body: 'adult' } }], scenes: [{ blocking: [{ who: 'Dad', x: 800 }], beats: [{ id: 'b1', who: 'Dad', text: 'I can not feel my toes at all.' }] }] }, '');
    ep.titleCard = false;
    const clips: ClipMap = new Map([['b1', { duration: 4, env: loud(240) }]]);
    const c = compileEpisode(ep, clips);
    const sc = c.scenes[0];
    const frame = sampleEpisode(c, sc.start + sc.beats[0].start + at) as SceneFrame;
    return { frame, svg: renderToStaticMarkup(createElement(FrameSvg, { frame, subtitles, vertical })) };
  };

  it('times the words of every line when the episode is put together', () => {
    const { frame } = play('pop', 1);
    expect(frame.subtitle?.words?.map((w) => w.text)).toEqual(['I', 'can', 'not', 'feel', 'my', 'toes', 'at', 'all.']);
    expect(frame.subtitle?.at).toBeCloseTo(1);
  });

  it('draws the group being said in capitals, with the word being said lit up', () => {
    const early = play('pop', 0.2).svg;
    expect(early).toContain('>I</tspan>');
    expect(early).toContain('> CAN</tspan>');
    expect(early).not.toContain('TOES');
    // One word is lit, the rest are white.
    expect(early.match(/<tspan fill="#ffe14d"/g)).toHaveLength(1);
    const late = play('pop', 3.6).svg;
    expect(late).toContain('ALL.');
    expect(late).not.toContain('>I</tspan>');
  });

  it('keeps whole-line subtitles as they were, and draws nothing when captions are off', () => {
    const lines = play(true, 1).svg;
    expect(lines).toContain('Dad: ');
    expect(lines).not.toContain('<tspan');
    expect(play(false, 1).svg).not.toContain('feel');
  });

  it('sits along the bottom in landscape, and just above the head of whoever is talking on a phone', () => {
    expect(Number(/translate\(800 (\d+)\) rotate/.exec(play('pop', 1).svg)?.[1])).toBe(822);
    const { frame, svg } = play('pop', 1, true);
    const y = Number(/translate\(450 (\d+)\) rotate/.exec(svg)?.[1]);
    // The whole set fits the height of a phone frame in a wide shot: 1000 scene units to 1600.
    const dad = frame.actors[0];
    const feet = ((dad.y - 0) / 1000) * 1600;
    expect(y).toBeLessThan(feet - 600);
    expect(y).toBeGreaterThan(1600 * 0.16);
    // Hopping about doesn't shake it.
    expect(play('pop', 1.03, true).svg).toContain(`translate(450 ${y})`);
  });
});
