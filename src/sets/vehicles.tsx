import type { ReactNode } from 'react';
import type { VehicleType } from '../episode/types';
import { ink, starPath } from '../character/parts/common';
import { shade } from '../lib/color';
import { DISPLAY } from '../scenes/backgrounds';

/*
 * Cars, buses, boats and a helicopter that drive on and off with people inside. Drawn side-on facing right with the
 * ground at y = 0, in three layers: the glass, the passengers (clipped to the cabin), then the
 * body with its windows cut out, so heads show through the windows.
 */

export interface VehicleDef {
  id: VehicleType;
  name: string;
  /** One line for the LLM. */
  desc: string;
  defaultColor: string;
  /** Length, for driving on from off stage. */
  w: number;
  wheels: number[];
  wheelR: number;
  /** Passenger head positions, front seat (the driver) first. */
  slots: number[];
  /** Height of the passengers' heads. */
  headY: number;
  /** Where people get in and out. */
  door: number;
  /** The cabin, inside which passengers show. */
  cabin: string;
  /** Glass colour behind the passengers, or "none" for an open deck. */
  glass: string;
  /** Emergency lights that flash while it drives. */
  flash?: boolean;
  /** Sits in the water: it bobs, and throws up spray on the move. */
  floats?: boolean;
  /** Flies this high while it travels, and lands where it stops. */
  fly?: number;
  /** How fast its engine loop plays: slower for something big, faster for an outboard motor. 1 if left out. */
  pitch?: number;
  /** `lights` blinks: emergency lights, a boat's spray, a helicopter's rotor. */
  body(color: string, opts: { flip: boolean; lights: boolean }): ReactNode;
}

const f = (color: string) => ({ fill: color, ...ink });

/** The dark half-circle a wheel sits in. */
const WHEEL_ARCH = (x: number, r: number) => `M ${x - r} -46 A ${r} ${r} 0 0 1 ${x + r} -46 Z `;

/** Text that still reads when the vehicle is mirrored to face left. */
const label = (x: number, flip: boolean, children: ReactNode) => <g transform={flip ? `translate(${2 * x} 0) scale(-1 1)` : undefined}>{children}</g>;

const CAR_CABIN = 'M -300 -196 L -222 -326 Q -214 -334 -200 -334 L 130 -334 Q 146 -334 154 -322 L 262 -196 Z';
const CAR_WINDOWS = 'M -268 -206 L -206 -318 L -42 -318 L -42 -206 Z M -14 -206 L -14 -318 L 126 -318 L 226 -206 Z';

function carBody(color: string, flip: boolean, police: boolean, lights: boolean): ReactNode {
  const panel = police ? '#f4f4f4' : color;
  return (
    <g>
      <path d={`${CAR_CABIN} ${CAR_WINDOWS}`} fillRule="evenodd" {...f(color)} />
      <path d="M -206 -318 L -180 -318 L -236 -214 L -258 -214 Z M 26 -318 L 52 -318 L 8 -232 L -10 -232 Z" fill="#fff" opacity={0.55} />
      <rect x={-386} y={-204} width={772} height={158} rx={44} {...f(color)} />
      {police && <rect x={-250} y={-196} width={460} height={142} {...f(panel)} />}
      <path d="M -372 -188 L 372 -188" stroke={shade(police ? '#6b7078' : color, 0.3)} strokeWidth={6} strokeLinecap="round" />
      {police && <rect x={-250} y={-92} width={460} height={12} fill="#2e4fa8" />}
      <path d="M -28 -196 L -28 -56 M -250 -196 L -250 -60 M 210 -196 L 210 -60" stroke={shade(color, -0.35)} strokeWidth={4} />
      <rect x={-250} y={-66} width={460} height={10} fill={shade(police ? '#3d3d44' : color, -0.3)} />
      <path d="M 196 -214 q 8 -24 46 -20 q 8 12 -6 24 Z" fill={shade(color, -0.3)} />
      <circle cx={-316} cy={-140} r={13} fill={shade(color, -0.22)} />
      <circle cx={-316} cy={-140} r={6} fill={shade(color, -0.4)} />
      <path d="M -176 -334 L -216 -420" stroke="#3d3d44" strokeWidth={4} strokeLinecap="round" />
      <path d={WHEEL_ARCH(-230, 76) + WHEEL_ARCH(230, 76)} fill="#1f1f22" />
      <rect x={-6} y={-176} width={34} height={10} rx={4} fill={shade(police ? '#1f1f22' : color, -0.4)} />
      <rect x={-226} y={-176} width={34} height={10} rx={4} fill={shade(police ? '#1f1f22' : color, -0.4)} />
      <rect x={354} y={-178} width={30} height={30} rx={6} {...f('#fff6a8')} strokeWidth={2} />
      <rect x={-386} y={-176} width={20} height={30} rx={4} {...f('#d33b2c')} strokeWidth={2} />
      <rect x={-396} y={-86} width={70} height={22} rx={8} {...f('#9aa3ad')} strokeWidth={2} />
      <rect x={326} y={-86} width={70} height={22} rx={8} {...f('#9aa3ad')} strokeWidth={2} />
      {police &&
        label(
          -20,
          flip,
          <text x={-20} y={-112} textAnchor="middle" fontFamily={DISPLAY} fontSize={50} fill="#1f1f22">
            POLICE
          </text>,
        )}
      {police && (
        <g>
          <path d={starPath(286, -136, 34)} fill="#f2c230" />
          <circle cx={286} cy={-136} r={11} fill="#c9981a" />
          <rect x={382} y={-156} width={18} height={100} rx={7} fill="#3d3d44" />
          <rect x={176} y={-250} width={22} height={18} rx={6} fill="#c9c9c9" />
        </g>
      )}
      {police &&
        label(
          -318,
          flip,
          <text x={-318} y={-86} textAnchor="middle" fontFamily={DISPLAY} fontSize={34} fill="#f4f4f4">
            12
          </text>,
        )}
      {police && (
        <g>
          <rect x={-74} y={-366} width={148} height={34} rx={8} {...f('#3d3d44')} strokeWidth={2} />
          <rect x={-66} y={-360} width={62} height={22} rx={5} fill={lights ? '#ff4b3a' : '#a3241a'} />
          <rect x={4} y={-360} width={62} height={22} rx={5} fill={lights ? '#2f6bff' : '#1d3a8a'} />
        </g>
      )}
    </g>
  );
}

const BUS_CABIN = 'M -660 -440 Q -660 -470 -630 -470 L 420 -470 Q 450 -470 452 -440 L 452 -280 L -660 -280 Z';
const BUS_WINDOW_X = [-620, -470, -320, -170, -20, 130, 280];
const BUS_WINDOWS = BUS_WINDOW_X.map((x) => `M ${x} -300 L ${x} -430 L ${x + 130} -430 L ${x + 130} -300 Z`).join(' ');

function busBody(color: string, flip: boolean): ReactNode {
  return (
    <g>
      <path d={`M -660 -60 L -660 -440 Q -660 -470 -630 -470 L 420 -470 Q 450 -470 452 -440 L 460 -256 L 620 -246 Q 660 -242 660 -206 L 660 -74 Q 660 -54 640 -54 L -640 -54 Q -660 -54 -660 -60 Z ${BUS_WINDOWS}`} fillRule="evenodd" {...f(color)} />
      {BUS_WINDOW_X.map((x) => (
        <path key={x} d={`M ${x + 12} -420 L ${x + 34} -420 L ${x + 14} -380 L ${x + 6} -380 Z`} fill="#fff" opacity={0.55} />
      ))}
      <path d="M -660 -266 L 456 -266 M -660 -200 L 660 -200 M -660 -150 L 660 -150" stroke="#1d1d1d" strokeWidth={8} />
      {label(
        -170,
        flip,
        <text x={-170} y={-214} textAnchor="middle" fontFamily={DISPLAY} fontSize={50} fill="#1d1d1d">
          SCHOOL BUS
        </text>,
      )}
      <rect x={-150} y={-484} width={130} height={16} rx={6} fill={shade(color, -0.22)} />
      <rect x={200} y={-484} width={130} height={16} rx={6} fill={shade(color, -0.22)} />
      <path d={WHEEL_ARCH(-400, 90) + WHEEL_ARCH(520, 90)} fill="#1f1f22" />
      <rect x={290} y={-262} width={110} height={196} rx={6} fill={color} stroke={shade(color, -0.35)} strokeWidth={5} />
      <path d="M 345 -262 L 345 -66" stroke={shade(color, -0.35)} strokeWidth={4} />
      <path d="M 300 -252 h 36 v 100 h -36 Z M 354 -252 h 36 v 100 h -36 Z M 300 -140 h 36 v 62 h -36 Z M 354 -140 h 36 v 62 h -36 Z" fill="#bfe6ff" />
      <path d="M 304 -246 h 12 l -10 30 h -2 Z M 358 -246 h 12 l -10 30 h -2 Z" fill="#fff" opacity={0.6} />
      <path d="M 520 -226 h 96 M 526 -212 h 90" stroke={shade(color, -0.35)} strokeWidth={6} strokeLinecap="round" />
      <path d="M 452 -384 L 520 -384 L 520 -340" fill="none" stroke="#2b2b2f" strokeWidth={8} strokeLinejoin="round" />
      <rect x={504} y={-344} width={32} height={58} rx={6} {...f('#2b2b2f')} strokeWidth={2} />
      <path d="M 202 -206 L 226 -230 L 258 -230 L 282 -206 L 282 -174 L 258 -150 L 226 -150 L 202 -174 Z" {...f('#d33b2c')} strokeWidth={2} />
      <path d="M 212 -202 L 230 -220 L 254 -220 L 272 -202 L 272 -178 L 254 -160 L 230 -160 L 212 -178 Z" fill="none" stroke="#fff" strokeWidth={3} />
      {label(
        242,
        flip,
        <text x={242} y={-182} textAnchor="middle" fontFamily={DISPLAY} fontSize={20} fill="#fff">
          STOP
        </text>,
      )}
      {label(
        -540,
        flip,
        <text x={-540} y={-92} textAnchor="middle" fontFamily={DISPLAY} fontSize={44} fill="#1d1d1d">
          07
        </text>,
      )}
      <circle cx={-640} cy={-180} r={13} {...f('#d33b2c')} strokeWidth={2} />
      <circle cx={-640} cy={-128} r={13} {...f('#f0a030')} strokeWidth={2} />
      <path d="M -672 -60 L -700 -60" stroke="#55555a" strokeWidth={12} strokeLinecap="round" />
      <circle cx={-604} cy={-450} r={8} {...f('#f0a030')} strokeWidth={2} />
      <circle cx={394} cy={-450} r={8} {...f('#f0a030')} strokeWidth={2} />
      <rect x={640} y={-196} width={20} height={26} rx={5} {...f('#f0a030')} strokeWidth={2} />
      <rect x={634} y={-232} width={26} height={30} rx={6} {...f('#fff6a8')} strokeWidth={2} />
      <circle cx={-640} cy={-450} r={10} {...f('#d33b2c')} strokeWidth={2} />
      <circle cx={430} cy={-450} r={10} {...f('#d33b2c')} strokeWidth={2} />
      <rect x={-672} y={-90} width={60} height={24} rx={6} {...f('#3d3d44')} strokeWidth={2} />
      <rect x={612} y={-90} width={60} height={24} rx={6} {...f('#3d3d44')} strokeWidth={2} />
    </g>
  );
}

const VAN_CABIN = 'M 150 -206 L 150 -384 L 306 -384 L 404 -206 Z';
const VAN_WINDOW = 'M 180 -222 L 180 -362 L 296 -362 L 372 -222 Z';

/** A boxy van: an ambulance with a light bar, or a plain transport truck. */
function vanBody(color: string, flip: boolean, ambulance: boolean, lights: boolean): ReactNode {
  const line = shade(color, -0.3);
  return (
    <g>
      <path d={`M -430 -62 L -430 -400 Q -430 -424 -406 -424 L 300 -424 Q 322 -424 334 -404 L 426 -238 Q 438 -216 438 -188 L 438 -78 Q 438 -56 416 -56 L -410 -56 Q -430 -56 -430 -62 Z ${VAN_WINDOW}`} fillRule="evenodd" {...f(color)} />
      <path d="M 196 -362 L 222 -362 L 204 -300 L 188 -300 Z" fill="#fff" opacity={0.55} />
      <path d="M 140 -420 L 140 -60 M -420 -150 L 436 -150" stroke={line} strokeWidth={4} />
      {ambulance ? (
        <g>
          <rect x={-428} y={-216} width={864} height={30} fill="#d33b2c" />
          <path d="M -170 -390 h 60 v 50 h 50 v 60 h -50 v 50 h -60 v -50 h -50 v -60 h 50 Z" {...f('#d33b2c')} strokeWidth={2} />
          {label(
            -140,
            flip,
            <text x={-140} y={-92} textAnchor="middle" fontFamily={DISPLAY} fontSize={46} fill="#d33b2c">
              AMBULANCE
            </text>,
          )}
          <rect x={150} y={-456} width={130} height={34} rx={8} {...f('#3d3d44')} strokeWidth={2} />
          <rect x={158} y={-450} width={54} height={22} rx={5} fill={lights ? '#ff4b3a' : '#a3241a'} />
          <rect x={218} y={-450} width={54} height={22} rx={5} fill={lights ? '#ffffff' : '#9aa3ad'} />
        </g>
      ) : (
        <g>
          <path d="M -330 -410 L -330 -160 M -230 -410 L -230 -160 M -130 -410 L -130 -160 M -30 -410 L -30 -160 M 60 -410 L 60 -160" stroke={line} strokeWidth={3} />
          <rect x={-396} y={-140} width={500} height={14} fill={line} />
        </g>
      )}
      <path d={WHEEL_ARCH(-250, 82) + WHEEL_ARCH(280, 82)} fill="#1f1f22" />
      <rect x={196} y={-196} width={38} height={10} rx={4} fill={line} />
      <rect x={408} y={-186} width={30} height={32} rx={6} {...f('#fff6a8')} strokeWidth={2} />
      <rect x={-430} y={-190} width={18} height={34} rx={4} {...f('#d33b2c')} strokeWidth={2} />
      <rect x={-444} y={-92} width={70} height={24} rx={8} {...f('#9aa3ad')} strokeWidth={2} />
      <rect x={378} y={-92} width={70} height={24} rx={8} {...f('#9aa3ad')} strokeWidth={2} />
    </g>
  );
}

/** The open deck people stand in: the hull hides them from the waist down. */
const BOAT_DECK = 'M -330 -420 L 210 -420 L 210 -132 L -330 -132 Z';

function boatBody(color: string, spray: boolean): ReactNode {
  return (
    <g>
      <rect x={-422} y={-170} width={50} height={96} rx={8} {...f('#3d3d44')} />
      <rect x={-414} y={-78} width={16} height={56} {...f('#55555a')} strokeWidth={2} />
      <path d="M -372 -134 L 300 -134 Q 380 -138 412 -178 L 380 -74 Q 366 -24 310 -24 L -330 -24 Q -366 -24 -368 -60 Z" {...f(color)} />
      <path d="M -370 -100 L 394 -100 L 386 -76 L -369 -76 Z" fill={accentOf(color)} />
      <path d="M 60 -134 L 96 -212 L 126 -212 L 170 -134 Z" fill="#bfe6ff" opacity={0.7} stroke="#1d1d1d" strokeWidth={3} strokeLinejoin="round" />
      <path d="M -330 -134 L -330 -158 L -180 -158 L -180 -134" fill="none" stroke="#1d1d1d" strokeWidth={5} strokeLinejoin="round" />
      <path className="nat" d="M -400 -18 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 q 25 -22 50 0 L 400 6 L -400 6 Z" fill="#ffffff" opacity={0.9} />
      {spray && <path className="nat" d="M 372 -40 q 40 -70 96 -58 q -34 18 -40 58 Z M -420 -30 q -60 -50 -110 -30 q 44 6 62 36 Z" fill="#ffffff" />}
    </g>
  );
}

/** The stripe along the hull: blue on a white boat, a darker shade of any other. */
const accentOf = (color: string) => (color.toLowerCase() === '#f4f4f4' ? '#2e6fd8' : shade(color, -0.3));

const HELI_CABIN = 'M 30 -300 Q 250 -312 290 -176 L 290 -100 L 30 -100 Z';
const HELI_WINDOW = 'M 66 -266 Q 214 -272 250 -170 L 250 -142 L 66 -142 Z';

function helicopterBody(color: string, blade: boolean): ReactNode {
  const dark = shade(color, -0.3);
  return (
    <g>
      <path d="M -60 -230 L -400 -262 L -400 -232 L -60 -150 Z" {...f(color)} />
      <path d="M -372 -258 L -412 -340 L -372 -340 L -330 -254 Z" {...f(dark)} />
      <circle cx={-400} cy={-250} r={blade ? 46 : 40} fill="#c9d3dc" opacity={0.55} />
      <circle cx={-400} cy={-250} r={9} {...f('#3d3d44')} strokeWidth={2} />
      <path d={`M -100 -190 Q -100 -306 40 -306 L 150 -306 Q 290 -300 304 -170 Q 306 -84 220 -80 L -20 -80 Q -100 -90 -100 -190 Z ${HELI_WINDOW}`} fillRule="evenodd" {...f(color)} />
      <path d="M 84 -260 L 110 -260 L 92 -206 L 76 -206 Z" fill="#fff" opacity={0.55} />
      <path d="M 40 -300 L 40 -84 M -96 -176 L 40 -176" stroke={dark} strokeWidth={4} />
      <rect x={-70} y={-160} width={90} height={12} fill={dark} />
      <path d="M 0 -80 L -16 -14 M 180 -80 L 196 -14" stroke="#1d1d1d" strokeWidth={8} strokeLinecap="round" />
      <path d="M -90 -10 L 260 -10 Q 290 -10 296 -34" fill="none" stroke="#1d1d1d" strokeWidth={10} strokeLinecap="round" />
      <rect x={76} y={-342} width={28} height={40} rx={4} {...f('#3d3d44')} strokeWidth={2} />
      {blade ? <rect x={-360} y={-354} width={900} height={12} rx={6} {...f('#3d3d44')} strokeWidth={2} /> : <ellipse cx={90} cy={-348} rx={330} ry={9} fill="#3d3d44" opacity={0.6} />}
    </g>
  );
}

export const VEHICLES: VehicleDef[] = [
  {
    id: 'car',
    name: 'Car',
    desc: 'family car with two windows: a driver and one passenger show through them (up to 4 ride).',
    defaultColor: '#3b6fd8',
    w: 780,
    wheels: [-230, 230],
    wheelR: 52,
    slots: [100, -150, -76, 24],
    headY: -262,
    door: 40,
    cabin: CAR_CABIN,
    glass: '#bfe6ff',
    body: (color, { flip }) => carBody(color, flip, false, false),
  },
  {
    id: 'police',
    name: 'Police Car',
    desc: 'black-and-white police car with a light bar that flashes while it drives.',
    defaultColor: '#1f1f22',
    w: 780,
    wheels: [-230, 230],
    wheelR: 52,
    slots: [100, -150, -76, 24],
    headY: -262,
    door: 40,
    cabin: CAR_CABIN,
    glass: '#bfe6ff',
    flash: true,
    body: (color, { flip, lights }) => carBody(color, flip, true, lights),
  },
  {
    id: 'bus',
    name: 'School Bus',
    desc: 'long yellow school bus with a row of windows; the driver plus up to 6 kids show.',
    defaultColor: '#f2b705',
    w: 1320,
    wheels: [-400, 520],
    wheelR: 62,
    slots: [345, 195, 45, -105, -255, -405, -555],
    headY: -362,
    door: 420,
    cabin: BUS_CABIN,
    glass: '#bfe6ff',
    pitch: 0.72,
    body: (color, { flip }) => busBody(color, flip),
  },
  {
    id: 'ambulance',
    name: 'Ambulance',
    desc: 'white ambulance with a red cross and a light bar that flashes while it drives; only the driver shows.',
    defaultColor: '#f4f4f4',
    w: 880,
    wheels: [-250, 280],
    wheelR: 56,
    slots: [264, -80, -200, 40],
    headY: -284,
    door: 220,
    cabin: VAN_CABIN,
    glass: '#bfe6ff',
    flash: true,
    pitch: 0.9,
    body: (color, { flip, lights }) => vanBody(color, flip, true, lights),
  },
  {
    id: 'truck',
    name: 'Truck',
    desc: 'box truck or prison transport van; only the driver shows, everyone else rides hidden in the back.',
    defaultColor: '#7a8794',
    w: 880,
    wheels: [-250, 280],
    wheelR: 56,
    slots: [264, -80, -200, 40],
    headY: -284,
    door: 220,
    cabin: VAN_CABIN,
    glass: '#bfe6ff',
    pitch: 0.8,
    body: (color, { flip }) => vanBody(color, flip, false, false),
  },
  {
    id: 'boat',
    name: 'Speedboat',
    desc: 'open speedboat that bobs on the water; up to 4 stand in it. Use it on "water" or "dock" ground.',
    defaultColor: '#f4f4f4',
    w: 840,
    wheels: [],
    wheelR: 52,
    slots: [20, -110, -230, 140],
    headY: -262,
    door: -60,
    cabin: BOAT_DECK,
    glass: 'none',
    floats: true,
    pitch: 1.45,
    body: (color, { lights }) => boatBody(color, lights),
  },
  {
    id: 'helicopter',
    name: 'Helicopter',
    desc: 'helicopter: it flies in high and lands where it stops, and takes off again to leave; the pilot and one passenger show.',
    defaultColor: '#3d4a5c',
    w: 900,
    wheels: [],
    wheelR: 52,
    slots: [190, 116],
    headY: -200,
    door: 60,
    cabin: HELI_CABIN,
    glass: '#bfe6ff',
    fly: 380,
    body: (color, { lights }) => helicopterBody(color, lights),
  },
];

const BY_TYPE = new Map(VEHICLES.map((v) => [v.id, v]));

export function getVehicleDef(type: string): VehicleDef {
  return BY_TYPE.get(type as VehicleType) ?? VEHICLES[0];
}

/** A wheel; `spin` (degrees) turns the hub marks as it rolls. */
export function wheel(x: number, r: number, spin: number): ReactNode {
  return (
    <g key={x} transform={`rotate(${spin.toFixed(1)} ${x} ${-r})`}>
      <circle cx={x} cy={-r} r={r} {...f('#2b2b2f')} />
      <circle cx={x} cy={-r} r={r * 0.72} fill="none" stroke="#45454a" strokeWidth={3} />
      <circle cx={x} cy={-r} r={r * 0.44} {...f('#c9c9c9')} strokeWidth={2} />
      <path d={`M ${x} ${-r} L ${x} ${-r - r * 0.4} M ${x} ${-r} L ${x + r * 0.35} ${-r + r * 0.2} M ${x} ${-r} L ${x - r * 0.35} ${-r + r * 0.2}`} stroke="#7a7a80" strokeWidth={4} />
      <circle cx={x} cy={-r} r={r * 0.13} fill="#7a7a80" />
    </g>
  );
}

export function vehicleCatalogForPrompt(): string {
  return VEHICLES.map((v) => `  ${v.id}: ${v.desc}`).join('\n');
}
