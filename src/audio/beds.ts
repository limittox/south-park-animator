import type { AmbienceId, MusicId } from '../episode/types';

/*
 * Music and ambience: loops that run under a scene. Like the sound effects, every one is made here
 * from scratch, so nothing is copied and nothing needs downloading. Each loop is plain samples
 * (so it can be tested without a sound card), written so its end runs into its start without a seam.
 */

type Buf = Float32Array;

const midi = (m: number) => 440 * 2 ** ((m - 69) / 12);

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647 - 0.5;
  };
}

/* ------------------------------------------------------------ instruments */
/* Every note is added into the loop and wraps round its end, so a note still ringing at the end carries on at the start. */

/** A plucked string (Karplus-Strong): banjo and guitar up high, upright bass down low. `damp` near 1 rings on; lower is pizzicato. */
function pluck(out: Buf, sr: number, t: number, note: number, vol: number, damp = 0.996, rnd = seeded(note * 131 + 7)): void {
  const period = Math.max(2, Math.round(sr / midi(note)));
  const line = new Float32Array(period);
  for (let k = 0; k < period; k++) line[k] = rnd() * 2;
  const n = Math.round(sr * Math.min(2.2, 0.25 + Math.log(0.002) / Math.log(damp) / midi(note) * 2));
  let at = Math.round(t * sr);
  let idx = 0;
  for (let i = 0; i < n; i++) {
    const next = (idx + 1) % period;
    const v = line[idx];
    line[idx] = damp * 0.5 * (line[idx] + line[next]);
    // Low strings are still ringing when their time is up: ease them out instead of cutting them off.
    out[at++ % out.length] += v * vol * Math.min(1, (n - i) / (n * 0.3));
    idx = next;
  }
}

/** A soft piano-like note: a few harmonics with a quick attack and a long decay. */
function piano(out: Buf, sr: number, t: number, note: number, vol: number, ring = 1.3): void {
  const f = midi(note);
  const n = Math.round(sr * ring * 3);
  let at = Math.round(t * sr);
  for (let i = 0; i < n; i++) {
    const x = i / sr;
    const env = Math.min(1, x / 0.006) * Math.exp(-x / ring);
    const w = 2 * Math.PI * f * x;
    out[at++ % out.length] += (Math.sin(w) + 0.42 * Math.sin(2 * w) * Math.exp(-x * 2.5) + 0.18 * Math.sin(3 * w) * Math.exp(-x * 5)) * env * vol;
  }
}

/** A held low note with a slow swell: the drone under a tense scene. Fits the loop exactly, so it never restarts. */
function drone(out: Buf, sr: number, note: number, vol: number): void {
  const f = Math.round(midi(note) * (out.length / sr)) / (out.length / sr);
  for (let i = 0; i < out.length; i++) {
    const x = i / sr;
    const w = 2 * Math.PI * f * x;
    const swell = 0.75 + 0.25 * Math.sin((2 * Math.PI * i) / out.length);
    out[i] += (Math.sin(w) + 0.35 * Math.sin(2 * w) + 0.15 * Math.sin(3 * w)) * vol * swell;
  }
}

function kick(out: Buf, sr: number, t: number, vol: number, from = 120, to = 44): void {
  const n = Math.round(sr * 0.22);
  let at = Math.round(t * sr);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n;
    phase += (2 * Math.PI * (from * (to / from) ** k)) / sr;
    out[at++ % out.length] += Math.sin(phase) * (1 - k) ** 2 * vol;
  }
}

/** A short hiss: a hi-hat, a brush, a finger snap. */
function tick(out: Buf, sr: number, t: number, vol: number, len = 0.04, rnd = seeded(Math.round(t * 1000) + 3)): void {
  const n = Math.round(sr * len);
  let at = Math.round(t * sr);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const x = rnd() * 2;
    // High-passed: what's left after taking the last sample away.
    out[at++ % out.length] += (x - last) * (1 - i / n) ** 2 * vol;
    last = x;
  }
}

/* ------------------------------------------------------------ the music */

interface Tune {
  bpm: number;
  /** Length in beats. */
  beats: number;
  write(out: Buf, sr: number, beat: (b: number) => number): void;
}

const TUNES: Record<Exclude<MusicId, 'none'>, Tune> = {
  // A banjo roll over a walking bass, in G: the town on a good day.
  upbeat: {
    bpm: 132,
    beats: 16,
    write(out, sr, beat) {
      const bars = [
        { bass: [43, 50], roll: [55, 59, 62] },
        { bass: [48, 43], roll: [55, 60, 64] },
        { bass: [50, 45], roll: [57, 62, 66] },
        { bass: [43, 50], roll: [55, 59, 62] },
      ];
      bars.forEach(({ bass, roll }, bar) => {
        const b0 = bar * 4;
        pluck(out, sr, beat(b0), bass[0], 0.5, 0.997);
        pluck(out, sr, beat(b0 + 2), bass[1], 0.42, 0.997);
        [0, 1, 2, 0, 1, 2, 0, 1].forEach((n, i) => pluck(out, sr, beat(b0 + i / 2), roll[n] + 12, i % 2 ? 0.2 : 0.27, 0.992));
        tick(out, sr, beat(b0 + 1), 0.12);
        tick(out, sr, beat(b0 + 3), 0.12);
      });
    },
  },
  // Driving eighths in E minor with a kick on every beat.
  chase: {
    bpm: 168,
    beats: 16,
    write(out, sr, beat) {
      [40, 43, 45, 47].forEach((root, bar) => {
        const b0 = bar * 4;
        const riff = [root + 24, root + 27, root + 31, root + 27];
        for (let i = 0; i < 8; i++) {
          pluck(out, sr, beat(b0 + i / 2), root, 0.4, 0.99);
          pluck(out, sr, beat(b0 + i / 2), riff[i % 4], 0.2, 0.99);
          if (i % 2) tick(out, sr, beat(b0 + i / 2), 0.11);
        }
        for (let b = 0; b < 4; b++) kick(out, sr, beat(b0 + b), 0.6);
      });
    },
  },
  // A low drone, a heartbeat, and a figure that keeps leaning on the wrong note.
  tense: {
    bpm: 96,
    beats: 16,
    write(out, sr, beat) {
      drone(out, sr, 33, 0.22);
      for (let bar = 0; bar < 4; bar++) {
        const b0 = bar * 4;
        kick(out, sr, beat(b0), 0.5, 90, 40);
        kick(out, sr, beat(b0 + 0.5), 0.34, 90, 40);
        const lean = bar % 2 ? 46 : 48;
        [45, 45, lean, 45, 45, 45, lean, 45].forEach((n, i) => pluck(out, sr, beat(b0 + i / 2), n, i % 2 ? 0.2 : 0.28, 0.985));
      }
      piano(out, sr, beat(6), 76, 0.12, 1.8);
      piano(out, sr, beat(14), 77, 0.12, 1.8);
    },
  },
  // Pizzicato on tiptoe, creeping up and back down, with an answering plink.
  sneaky: {
    bpm: 100,
    beats: 16,
    write(out, sr, beat) {
      const walk = [48, 51, 53, 54, 55, 54, 53, 51, 48, 51, 53, 54, 55, 58, 55, -1];
      walk.forEach((n, b) => {
        if (n < 0) return;
        pluck(out, sr, beat(b), n, 0.42, 0.975);
        pluck(out, sr, beat(b + 0.5), b % 2 ? 67 : 63, 0.14, 0.965);
        if (b % 2) tick(out, sr, beat(b), 0.07, 0.02);
      });
    },
  },
  // Slow piano: a bass note and a rising figure over Am, F, C, G. The music under the lesson at the end.
  sad: {
    bpm: 66,
    beats: 16,
    write(out, sr, beat) {
      const bars = [
        { bass: 45, notes: [57, 60, 64, 60] },
        { bass: 41, notes: [57, 60, 65, 60] },
        { bass: 48, notes: [55, 60, 64, 60] },
        { bass: 43, notes: [55, 59, 62, 59] },
      ];
      bars.forEach(({ bass, notes }, bar) => {
        const b0 = bar * 4;
        piano(out, sr, beat(b0), bass, 0.3, 2.2);
        notes.forEach((n, i) => piano(out, sr, beat(b0 + i), n, i === 2 ? 0.26 : 0.2, 1.4));
      });
      piano(out, sr, beat(2), 76, 0.14, 1.8);
      piano(out, sr, beat(10), 72, 0.14, 1.8);
    },
  },
};

/* ------------------------------------------------------------ ambience */

/** Noise through a low-pass that can move: `cut(i)` is the cut-off in Hz at sample i. */
function hush(n: number, sr: number, seed: number, cut: (i: number) => number): Buf {
  const out = new Float32Array(n);
  const rnd = seeded(seed);
  let y = 0;
  for (let i = 0; i < n; i++) {
    y += (1 - Math.exp((-2 * Math.PI * cut(i)) / sr)) * (rnd() * 2 - y);
    out[i] = y;
  }
  return out;
}

/** Joins the end of a stretch of noise to its start: the extra `fade` samples past the end are faded in over the start. */
function seamless(gen: Buf, n: number): Buf {
  const fade = gen.length - n;
  const out = gen.slice(0, n);
  for (let i = 0; i < fade; i++) out[i] = gen[i] * (i / fade) + gen[n + i] * (1 - i / fade);
  return out;
}

/** Swells that come round a whole number of times per loop, so they join up too. */
const turn = (i: number, n: number, times: number, phase = 0) => Math.sin((2 * Math.PI * times * i) / n + phase);

const AMBIENCE: Record<Exclude<AmbienceId, 'none'>, { seconds: number; write(n: number, sr: number): Buf }> = {
  // Gusts over snow: the pitch of the hiss rises and falls with them.
  wind: {
    seconds: 8,
    write(n, sr) {
      const m = n + Math.round(sr * 0.25);
      const gust = (i: number) => 0.55 + 0.3 * turn(i, n, 1) + 0.15 * turn(i, n, 3, 1.3);
      const a = hush(m, sr, 11, (i) => 260 + 520 * gust(i));
      return seamless(a.map((v, i) => v * (0.35 + 0.65 * gust(i)) * 3), n);
    },
  },
  // Two waves rolling in and drawing back.
  waves: {
    seconds: 8,
    write(n, sr) {
      const m = n + Math.round(sr * 0.25);
      const swell = (i: number) => (0.5 - 0.5 * Math.cos((2 * Math.PI * 2 * i) / n)) ** 1.6;
      const low = hush(m, sr, 23, (i) => 500 + 1500 * swell(i));
      const foam = hush(m, sr, 29, () => 6000);
      return seamless(low.map((v, i) => v * (0.25 + 0.75 * swell(i)) * 2.4 + (foam[i] - low[i]) * swell(i) ** 2 * 0.25), n);
    },
  },
  // A low rumble of traffic, with one far-off horn.
  city: {
    seconds: 8,
    write(n, sr) {
      const m = n + Math.round(sr * 0.25);
      const rumble = hush(m, sr, 37, (i) => 150 + 40 * turn(i, n, 2));
      const hum = hush(m, sr, 41, () => 700);
      const out = seamless(rumble.map((v, i) => v * 5 + (hum[i] - rumble[i]) * 0.5 * (0.7 + 0.3 * turn(i, n, 5, 0.8))), n);
      const from = Math.round(sr * 5.2);
      const len = Math.round(sr * 0.4);
      for (let i = 0; i < len; i++) {
        const x = i / sr;
        const env = Math.min(1, i / (sr * 0.02), (len - i) / (sr * 0.08));
        out[from + i] += (Math.sin(2 * Math.PI * 415 * x) + Math.sin(2 * Math.PI * 523 * x)) * env * 0.035;
      }
      return out;
    },
  },
  // A room full of people talking: bands of murmur that each come and go.
  crowd: {
    seconds: 8,
    write(n, sr) {
      const m = n + Math.round(sr * 0.25);
      const out = new Float32Array(m);
      [320, 480, 650, 850, 1100, 1400].forEach((fc, k) => {
        const top = hush(m, sr, 53 + k, () => fc * 1.35);
        const bottom = hush(m, sr, 53 + k, () => fc * 0.75);
        for (let i = 0; i < m; i++) out[i] += (top[i] - bottom[i]) * (0.5 + 0.5 * turn(i, n, 17 + k * 7, k)) * (0.6 + 0.4 * turn(i, n, 2 + k, k * 2)) * 2.4;
      });
      return seamless(out, n);
    },
  },
  // Dance music through a wall: only the thump gets through.
  club: {
    seconds: (60 / 124) * 16,
    write(n, sr) {
      const out = new Float32Array(n);
      const beat = n / sr / 16;
      for (let b = 0; b < 16; b++) {
        kick(out, sr, b * beat, 0.8, 95, 42);
        const bass = [33, 33, 36, 31][Math.floor(b / 4)];
        const from = Math.round((b + 0.5) * beat * sr);
        const len = Math.round(beat * 0.4 * sr);
        for (let i = 0; i < len; i++) out[(from + i) % n] += Math.sin((2 * Math.PI * midi(bass) * i) / sr) * Math.min(1, i / 200, (len - i) / 400) * 0.35;
      }
      return out;
    },
  },
};

/* ------------------------------------------------------------ engines */

const MOTORS: Record<string, { seconds: number; write(n: number, sr: number): Buf }> = {
  // An idling engine: a low buzz with a lumpy beat to it. Played faster or slower for different vehicles.
  engine: {
    seconds: 2,
    write(n, sr) {
      const m = n + Math.round(sr * 0.1);
      const air = hush(m, sr, 61, () => 420);
      const out = seamless(air.map((v) => v * 1.6), n);
      for (let i = 0; i < n; i++) {
        const x = i / sr;
        const saw = ((x * 55) % 1) * 2 - 1;
        out[i] += (saw * 0.5 + Math.sin(2 * Math.PI * 27.5 * x) * 0.6) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 9 * x));
      }
      return out;
    },
  },
  // Helicopter blades: a rush of air chopped thirteen times a second.
  rotor: {
    seconds: 2,
    write(n, sr) {
      const m = n + Math.round(sr * 0.1);
      const air = hush(m, sr, 67, () => 600);
      return seamless(air.map((v, i) => v * 4 * (0.25 + 0.75 * Math.max(0, turn(i, n, 26)) ** 2)), n);
    },
  },
};

/* ------------------------------------------------------------ the loops */

/** How loud each kind of loop plays under the voices. */
export const BED_GAIN = { music: 0.26, ambience: 0.2, motor: 0.3 };

const cache = new Map<string, Buf>();

/** The average level every loop is brought to. */
const LOUDNESS = 0.12;

/** One loop of music, ambience or engine noise, as samples. Null for an id nobody has written. */
export function bedSamples(id: string, sampleRate: number): Buf | null {
  const key = `${id}@${sampleRate}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let out: Buf;
  const tune = TUNES[id as keyof typeof TUNES];
  const air = AMBIENCE[id as keyof typeof AMBIENCE] ?? MOTORS[id];
  if (tune) {
    const beat = 60 / tune.bpm;
    out = new Float32Array(Math.round(beat * tune.beats * sampleRate));
    tune.write(out, sampleRate, (b) => b * beat);
  } else if (air) out = air.write(Math.round(air.seconds * sampleRate), sampleRate);
  else return null;
  // Every loop comes out about as loud as the next, whatever it's made of, without clipping.
  let peak = 0;
  let power = 0;
  for (const v of out) {
    peak = Math.max(peak, Math.abs(v));
    power += v * v;
  }
  const level = peak > 0 ? Math.min(LOUDNESS / Math.sqrt(power / out.length), 0.9 / peak) : 0;
  for (let i = 0; i < out.length; i++) out[i] *= level;
  cache.set(key, out);
  return out;
}

const buffers = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

/**
 * Plays a loop from `when` until `until` (context time), starting `offset` seconds into it, fading in and out.
 * The same code runs live and in the offline mix for export.
 */
export function playBed(ctx: BaseAudioContext, dest: AudioNode, id: string, when: number, until: number, gain: number, offset = 0, rate = 1): AudioBufferSourceNode | null {
  const samples = bedSamples(id, ctx.sampleRate);
  if (!samples || until <= when) return null;
  let made = buffers.get(ctx);
  if (!made) buffers.set(ctx, (made = new Map()));
  let buffer = made.get(id);
  if (!buffer) {
    buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.getChannelData(0).set(samples);
    made.set(id, buffer);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  src.playbackRate.value = rate;
  const g = ctx.createGain();
  const fade = Math.min(0.5, (until - when) / 3);
  g.gain.setValueAtTime(0, when);
  g.gain.linearRampToValueAtTime(gain, when + fade);
  g.gain.setValueAtTime(gain, until - fade);
  g.gain.linearRampToValueAtTime(0, until);
  src.connect(g).connect(dest);
  src.start(when, (offset * rate) % buffer.duration);
  src.stop(until + 0.05);
  return src;
}
