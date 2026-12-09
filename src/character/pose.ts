import type { BodyGeo } from '../types';
import type { GestureId } from '../episode/types';
import { armGeo, handPos, type ArmGeo, type Pt } from './geometry';

/** One arm, resolved: the arm curve plus where the hand sits. `over` draws it in front of the head (hand on face). */
export interface ArmState extends ArmGeo {
  hand: Pt;
  over: boolean;
  /** Degrees the prop in this hand tips over. */
  tilt?: number;
}

/** Index 0 is the viewer's left arm (side -1), index 1 the right (side 1). */
export type ArmsPose = [ArmState, ArmState];

export function restArm(g: BodyGeo, side: -1 | 1): ArmState {
  return { ...armGeo(g, side), hand: handPos(g, side), over: false };
}

export function restArms(g: BodyGeo): ArmsPose {
  return [restArm(g, -1), restArm(g, 1)];
}

const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerpPt = (a: Pt, b: Pt, k: number): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const TAU = Math.PI * 2;

type Bend = 'out' | 'down';

/** A posed arm is two stiff pieces, upper arm and forearm, with a round elbow; an arm at rest stays one soft curve. */
const CRISP = 0.5;

/**
 * An arm reaching from the shoulder to a hand target, bent at the elbow as far as it has to be to get there
 * (and never less than `bend` arm-lengths off the straight line).
 */
function reach(g: BodyGeo, side: -1 | 1, target: Pt, bend: number, dir: Bend, over = false): ArmState {
  const rest = armGeo(g, side);
  const s = rest.start;
  const len = dist(s, handPos(g, side));
  // Paper arms stretch a little, never a lot.
  let hand = target;
  const d = dist(s, hand);
  if (d > len * 1.25) hand = lerpPt(s, hand, (len * 1.25) / d);
  const vx = hand[0] - s[0];
  const vy = hand[1] - s[1];
  const vl = Math.hypot(vx, vy) || 1;
  // The arm strip ends a little short of the hand's centre, as at rest.
  const end: Pt = [hand[0] - (vx / vl) * 8, hand[1] - (vy / vl) * 8];
  const mid: Pt = [(s[0] + end[0]) / 2, (s[1] + end[1]) / 2];
  let nx = vy / vl;
  let ny = -vx / vl;
  const flipNormal = dir === 'out' ? Math.sign(nx) !== side && nx !== 0 : ny < 0;
  if (flipNormal) {
    nx = -nx;
    ny = -ny;
  }
  // Upper arm and forearm are each half the arm: the nearer the hand, the further out the elbow.
  const off = Math.max(Math.sqrt(Math.max(0, (len / 2) ** 2 - (vl / 2) ** 2)), bend * len * 0.5);
  return { side, start: s, ctrl: [mid[0] + nx * off, mid[1] + ny * off], end, hand, over, crisp: CRISP };
}

/** Kids' heads are wider than their reach: a hand raised beside the head stays outside it. */
function clearOfHead(g: BodyGeo, side: -1 | 1, [x, y]: Pt): Pt {
  if (g.isAdult || y >= g.headCy + g.headRy * 0.7) return [x, y];
  const edge = g.headCx + side * (g.headRx + g.handR + 6);
  return [side * (x - edge) < 0 ? edge : x, y];
}

/**
 * An arm posed joint by joint: the upper arm at `upper` degrees from the shoulder and the forearm at `fore`
 * degrees from the elbow (0° hangs straight down, 90° points out sideways, 180° straight up). Moving `fore`
 * alone swings the forearm while the upper arm holds still.
 */
function bent(g: BodyGeo, side: -1 | 1, upper: number, fore: number, r = 1): ArmState {
  const s = armGeo(g, side).start;
  const half = (dist(s, handPos(g, side)) / 2) * r;
  const from = (p: Pt, deg: number): Pt => [p[0] + side * Math.sin((deg * Math.PI) / 180) * half, p[1] + Math.cos((deg * Math.PI) / 180) * half];
  const elbow = from(s, upper);
  const hand = clearOfHead(g, side, from(elbow, fore));
  const d = dist(elbow, hand) || 1;
  return { side, start: s, ctrl: elbow, end: lerpPt(hand, elbow, 8 / d), hand, over: false, crisp: CRISP };
}

/** Hand position from an angle at the shoulder: 0° hangs straight down, 90° points out sideways, 180° straight up. */
function swing(g: BodyGeo, side: -1 | 1, deg: number, r: number): Pt {
  const s = armGeo(g, side).start;
  const len = dist(s, handPos(g, side));
  const a = (deg * Math.PI) / 180;
  return clearOfHead(g, side, [s[0] + side * Math.sin(a) * len * r, s[1] + Math.cos(a) * len * r]);
}

/**
 * Arm pose for a gesture at time `t` seconds after it started. `lead` is the side that does
 * one-armed gestures (waving, pointing), normally the side the character is facing.
 */
export function poseArms(g: BodyGeo, gesture: GestureId, lead: -1 | 1, t: number, talk = 0): ArmsPose {
  // Side on, the face is out at the front of the head.
  const faceX = (front: number, side: -1 | 1) => g.headCx + (g.profile ? g.headRx * 0.62 : side * g.headRx * front);
  const mouth: Pt = [faceX(0.14, lead), g.headCy + g.headRy * (g.isAdult ? 0.52 : 0.74)];
  const arm = (side: -1 | 1): ArmState => {
    const isLead = side === lead;
    switch (gesture) {
      case 'wave':
        // The upper arm holds out to the side and the forearm does the waving.
        return isLead ? bent(g, side, 108, 166 + Math.sin(t * TAU * 2.4) * 26) : restArm(g, side);
      case 'point':
        return isLead ? reach(g, side, swing(g, side, 96, 1.12), 0.04, 'down') : restArm(g, side);
      case 'grab':
        return isLead ? reach(g, side, swing(g, side, 78, 1.15), 0.02, 'down') : restArm(g, side);
      case 'armsUp':
        return bent(g, side, 148, 168 + Math.sin(t * TAU * 6 + side) * 7, 1.05);
      case 'flail': {
        const phase = side === 1 ? 0 : Math.PI;
        // The forearm whips along a beat behind the upper arm.
        return bent(g, side, 122 + Math.sin(t * TAU * 4.5 + phase) * 20, 150 + Math.sin(t * TAU * 4.5 + phase - 1.3) * 46, 1.05);
      }
      case 'shrug':
        // Elbows in, forearms out to the sides, lifting a touch as it lands.
        return bent(g, side, 26, 104 + Math.max(0, 1 - t * 3) * -16, 0.92);
      case 'fists':
        // Elbows down, fists up beside the shoulders and shaking.
        return bent(g, side, 58, 168 + Math.sin(t * TAU * 8 + side) * 8, 0.95);
      // Hand-to-face gestures are drawn over the head, with the elbow kept out to the side so the arm reads as one gentle bend.
      case 'facepalm':
        return isLead ? reach(g, side, [faceX(0.1, side), g.headCy + g.headRy * 0.14], 0.14, 'out', true) : restArm(g, side);
      case 'thinking':
        return isLead ? reach(g, side, [faceX(0.3, side), g.headCy + g.headRy * 0.68], 0.12, 'out', true) : restArm(g, side);
      case 'hipHands':
        return reach(g, side, [g.cx + side * (g.hip + 4), g.torsoBottom - 26], 0.55, 'out');
      case 'explain': {
        if (!isLead) return restArm(g, side);
        // The elbow stays by the body; the forearm beats time with the voice.
        return bent(g, side, 24, 92 + Math.sin(t * TAU * 2.2) * 10 + talk * 16, 0.95);
      }
      case 'coverEars':
        return reach(g, side, [g.profile ? g.headCx : g.headCx + side * g.headRx * 0.96, g.headCy + g.headRy * 0.12], 0.3, 'out', true);
      // Food goes in with the prop hand: up to the mouth and back for a bite, up and tipped for a drink.
      case 'eat': {
        if (side !== 1) return restArm(g, side);
        const away = Math.floor(t * 4) % 2 ? 1 : 0;
        return reach(g, side, [mouth[0] + lead * away * 16, mouth[1] + away * 30], 0.16, 'out', true);
      }
      // Props sit above the hand, so a drink is held low and out to the side, tipped in toward the mouth.
      case 'drink':
        return side === 1 ? { ...reach(g, side, [mouth[0] + lead * g.headRx * 0.5, mouth[1] + g.headRy * 0.22], 0.16, 'out', true), tilt: lead * -62 } : restArm(g, side);
      // The prop hand does the aiming; the timeline turns them side on for it.
      case 'aim':
        return side === 1 ? aimArms(g, lead)[1] : restArm(g, side);
      case 'cuffed':
        return reach(g, side, [g.cx + side * 9, g.torsoBottom - (g.isAdult ? 44 : 24)], 0.3, 'down');
      case 'cross': {
        // Folded across the chest; on kids that's below the chin, the only bit of chest the head doesn't cover.
        const y = g.isAdult ? g.torsoTop + (g.torsoBottom - g.torsoTop) * 0.38 : g.torsoBottom - 32;
        return reach(g, side, [g.cx - side * g.shoulder * 0.4, y + (side === 1 ? 4 : -4)], 0.32, 'down');
      }
      default:
        return restArm(g, side);
    }
  };
  // Side on, both arms go the way they're facing.
  return [g.profile ? mirrorArm(arm(-1), g.cx) : arm(-1), arm(1)];
}

function mirrorArm(a: ArmState, cx: number): ArmState {
  const m = (p: Pt): Pt => [2 * cx - p[0], p[1]];
  return { ...a, start: m(a.start), ctrl: m(a.ctrl), end: m(a.end), hand: m(a.hand) };
}

/** Walking side on: the arms swing against each other. `stride` runs -1 (near arm back) to 1. */
export function walkArms(g: BodyGeo, stride: number): ArmsPose {
  const arm = (side: -1 | 1): ArmState => reach(g, side, swing(g, side, stride * 24, 1), 0.06, 'down');
  return [arm(-1), arm(1)];
}

/** Running: both arms bent at the elbow, pumping in turn. */
export function runArms(g: BodyGeo, t: number): ArmsPose {
  const arm = (side: -1 | 1): ArmState => reach(g, side, swing(g, side, 48 + Math.sin(t * TAU * 3.4 + (side === 1 ? 0 : Math.PI)) * 30, 0.8), 0.36, 'down');
  return [arm(-1), arm(1)];
}

/** Dancing: four poses, one arm up, both out, the other arm up, both out. */
export function danceArms(g: BodyGeo, step: number): ArmsPose {
  const up = (side: -1 | 1) => reach(g, side, swing(g, side, 150, 1.05), 0.12, 'out');
  const out = (side: -1 | 1) => reach(g, side, swing(g, side, 84, 0.95), 0.2, 'down');
  const low = (side: -1 | 1) => reach(g, side, swing(g, side, 32, 0.9), 0.3, 'down');
  if (step === 0) return [up(-1), low(1)];
  return step === 2 ? [low(-1), up(1)] : [out(-1), out(1)];
}

/** Tiptoeing: both hands up in front, the leading one a little higher, bobbing with each step. */
export function sneakArms(g: BodyGeo, lead: -1 | 1, t: number): ArmsPose {
  const bob = Math.floor(t * 3) % 2 ? 7 : 0;
  // A kid's chest starts below the chin; anything higher is behind that big head.
  const chest = g.isAdult ? g.shoulderY + 24 : g.headCy + g.headRy + 8;
  const arm = (side: -1 | 1): ArmState => reach(g, side, [g.cx + lead * (g.shoulder + (side === lead ? 26 : -10)), chest + (side === lead ? 0 : 12) + bob], 0.42, 'down');
  return [arm(-1), arm(1)];
}

/** Both arms out toward the person they're holding. */
export function hugArms(g: BodyGeo, toward: -1 | 1): ArmsPose {
  const arm = (side: -1 | 1): ArmState => {
    const len = dist(armGeo(g, side).start, handPos(g, side));
    return reach(g, side, [g.cx + toward * (g.shoulder + len * 0.8), g.shoulderY + (side === toward ? 10 : -12)], 0.1, 'down');
  };
  return [arm(-1), arm(1)];
}

/** A throw with the prop hand (side 1): straight up and back, then flung out toward `toward`. `t` runs from the wind-up. */
export function throwArms(g: BodyGeo, toward: -1 | 1, t: number, release: number): ArmsPose {
  const len = dist(armGeo(g, 1).start, handPos(g, 1));
  if (t < release) return [restArm(g, -1), reach(g, 1, swing(g, 1, 172, 1.05), 0.14, 'out')];
  return [restArm(g, -1), reach(g, 1, [g.cx + toward * (g.shoulder + len * 0.9), g.shoulderY - 8], 0.05, 'down')];
}

/** Their prop held straight out at someone; `kick` (0..1) is a gun's recoil jerking it up. Kids aim under their big heads. */
export function aimArms(g: BodyGeo, toward: -1 | 1, kick = 0): ArmsPose {
  const len = dist(armGeo(g, 1).start, handPos(g, 1));
  const y = g.shoulderY + (g.isAdult ? 8 : len * 0.42) - kick * 24;
  return [restArm(g, -1), { ...reach(g, 1, [g.cx + toward * (g.shoulder + len * 0.95), y], 0.04, 'down', true), tilt: -kick * 14 }];
}

/** Handing something over: the prop hand (side 1) reaches out toward `toward`, across the body if need be. */
export function handOverArms(g: BodyGeo, toward: -1 | 1): ArmsPose {
  const s = armGeo(g, 1).start;
  const len = dist(s, handPos(g, 1));
  const target: Pt = [g.cx + toward * (g.shoulder + len * 0.75), g.shoulderY + len * 0.5];
  return [restArm(g, -1), reach(g, 1, target, toward === 1 ? 0.06 : 0.16, 'down')];
}

const smooth = (k: number) => k * k * (3 - 2 * k);

/** Part-way from one arm pose to another. The elbow sets off first and the forearm follows it through. */
function lerpArm(a: ArmState, b: ArmState, k: number): ArmState {
  const lead = smooth(Math.min(1, k / 0.7));
  const lag = smooth(Math.max(0, (k - 0.3) / 0.7));
  return {
    side: b.side,
    start: lerpPt(a.start, b.start, k),
    ctrl: lerpPt(a.ctrl, b.ctrl, lead),
    end: lerpPt(a.end, b.end, lag),
    hand: lerpPt(a.hand, b.hand, lag),
    over: k < 0.5 ? a.over : b.over,
    tilt: (b.tilt ?? 0) * k,
    crisp: lerp(a.crisp ?? 0, b.crisp ?? 0, lead),
  };
}

export function lerpArms(a: ArmsPose, b: ArmsPose, k: number): ArmsPose {
  if (k >= 1) return b;
  if (k <= 0) return a;
  return [lerpArm(a[0], b[0], k), lerpArm(a[1], b[1], k)];
}

/** True when the arm sits where it does at rest (so the elbow crease line still fits). */
export function isRest(g: BodyGeo, a: ArmState): boolean {
  const r = handPos(g, a.side);
  return Math.abs(a.hand[0] - r[0]) < 1 && Math.abs(a.hand[1] - r[1]) < 1;
}
