import type { CharacterState } from '../types';

/*
 * An episode is plain JSON: the LLM writes it, the editor changes it, the timeline compiler
 * turns it into frames. Scene coordinates are the photo booth's: 1600 × 1000, y down.
 */

export interface Episode {
  id: string;
  title: string;
  /** The script exactly as pasted. */
  script: string;
  cast: CastMember[];
  scenes: Scene[];
  /** Show a title card before the first scene. */
  titleCard: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CastMember {
  /** Stable slug, e.g. "mr-garrison". Beats refer to cast by this id. */
  id: string;
  /** Name as written in the script. */
  name: string;
  /** Other spellings the script uses ("MOM", "Mrs. Tucker"). */
  aliases: string[];
  /** One line about who they are, for the LLM and the cast panel. */
  bio: string;
  look: CharacterState;
  voice: VoiceSpec;
  /** An animal rather than a person: a creature id (the sidekick list). They are drawn as it in every scene, and move like anyone else. */
  creature?: string;
}

export interface VoiceSpec {
  /** Voice id for the speech model (e.g. "Puck" for Gemini TTS). */
  voice: string;
  /** Pitch shift in semitones, applied after synthesis. Kids sit around +4, like the show's sped-up voices. */
  pitch: number;
  /** Speaking speed multiplier, applied after synthesis without changing pitch. */
  tempo: number;
  /** Standing acting direction, e.g. "a whiny, nasal nine-year-old boy". */
  style: string;
}

export type MoodId =
  | 'happy'
  | 'joy'
  | 'angry'
  | 'rage'
  | 'sad'
  | 'shock'
  | 'smug'
  | 'evil'
  | 'sick'
  | 'love'
  | 'deadpan'
  | 'crazy'
  | 'cry'
  | 'nervous';

export type GestureId =
  | 'none'
  | 'wave'
  | 'point'
  | 'armsUp'
  | 'shrug'
  | 'fists'
  | 'facepalm'
  | 'hipHands'
  | 'flail'
  | 'explain'
  | 'cross'
  | 'thinking'
  | 'grab'
  | 'coverEars'
  | 'eat'
  | 'drink'
  | 'aim'
  | 'cuffed';

/** One-shot body actions. Entrances and exits are moves, not actions. */
export type ActionId = 'jump' | 'shake' | 'faint' | 'spin' | 'bounce' | 'dance' | 'vomit' | 'throw' | 'shoot' | 'punch';

export type ShotType = 'wide' | 'medium' | 'close';

export interface Shot {
  type: ShotType;
  /** Cast ids to frame. Empty = everyone on stage (medium) or the speaker (close). */
  on?: string[];
  /** Slow push-in over the beat. */
  push?: boolean;
  /** Glide here from the previous shot instead of cutting. */
  pan?: boolean;
  /** Crash zoom: slam in to this shot in a fraction of a second, with a whoosh. For punchlines and shocks. */
  crash?: boolean;
  /** Keep the framing on them as they move. */
  follow?: boolean;
}

/** Which way someone can be told to face (or a cast id, to face them). */
export type Facing = 'front' | 'away' | 'left' | 'right';

export type MoveKind = 'walk' | 'enter' | 'exit' | 'appear' | 'vanish' | 'sit' | 'lie' | 'stand' | 'approach' | 'getIn' | 'getOut' | 'crash' | 'joinScreen' | 'leaveScreen';

export interface Move {
  /** Cast id, or a vehicle id: vehicles drive with walk / enter / exit / appear / vanish / crash. */
  who: string;
  kind: MoveKind;
  /** Target x for walk / enter / appear, the spot to sit near for sit; ignored otherwise. */
  x?: number;
  /** Side of the screen for enter / exit. An exit "back" walks away from the camera: through a door, or off into the distance outdoors. */
  side?: 'left' | 'right' | 'back';
  /** Run instead of walk (walk / enter / exit / sit / approach). */
  run?: boolean;
  /** Creep along, crouched, instead of walking. Without an x, a walk heads across the stage. */
  sneak?: boolean;
  /** sit / lie: a seat id or type ("couch", "bench", "chair-2"), or "floor". getIn: the vehicle id. approach: the cast id to walk up to. crash: "wall" to burst through the back of the set. */
  on?: string;
}

export type SfxId =
  | 'pop'
  | 'boing'
  | 'crash'
  | 'thud'
  | 'whoosh'
  | 'ding'
  | 'buzzer'
  | 'fart'
  | 'gasp'
  | 'slap'
  | 'explosion'
  | 'sting'
  | 'doorbell'
  | 'cheer'
  | 'vomit'
  | 'gunshot'
  | 'siren'
  | 'screech'
  | 'helicopter'
  | 'alarm'
  | 'door';

export type ScreenEffect = 'shake' | 'flash';

/** Travelling: the scenery streams past while everyone drives or runs on the spot. The way they're heading, or "none" to stop. */
export type Travel = 'none' | 'right' | 'left';

/** Music that loops under a scene. */
export type MusicId = 'none' | 'upbeat' | 'tense' | 'sneaky' | 'chase' | 'sad';

/** The sound of a place, looping under a scene. */
export type AmbienceId = 'none' | 'wind' | 'waves' | 'city' | 'crowd' | 'club';

export type BurstId = 'smoke' | 'fire' | 'explosion' | 'poof' | 'debris' | 'muzzle';

/** How a crowd of extras takes something. */
export type CrowdReaction = 'cheer' | 'gasp' | 'boo' | 'panic';

/** How a scene takes over from the one before it. */
export type Transition = 'cut' | 'fade' | 'dissolve';

export interface Beat {
  id: string;
  /** Cast id of the speaker (lines) or the main subject (actions). */
  who?: string;
  /** Dialogue. A beat with text is a line. */
  text?: string;
  /** Acting direction for this line only ("yelling", "whispering", "sarcastic"). */
  delivery?: string;
  /** Face of `who` from this beat on. */
  mood?: MoodId;
  /** Faces of other cast from this beat on. */
  reactions?: Record<string, MoodId>;
  /** Arm pose of `who` during the beat. */
  gesture?: GestureId;
  /** One-shot body action of `who` at the start of the beat. "throw" sends their prop at `lookAt`; "shoot" and "punch" are aimed at `lookAt`. */
  action?: ActionId;
  /** Cast ids who do the same gesture, action and hold at the same time. */
  also?: string[];
  /** Movements that start with this beat (can run while someone talks). */
  moves?: Move[];
  /** Prop `who` holds from this beat on (a held item id; "none" puts it away). */
  hold?: string;
  /** Cast id `who` hands their prop to during this beat. */
  give?: string;
  /** Cast id `who` walks up to and hugs. */
  hug?: string;
  /** `who` turns into this: another cast id, or a creature (a sidekick id: "bat", "frog", "pig"...). */
  becomes?: string;
  /** How the scene's crowd reacts. */
  crowd?: CrowdReaction;
  /** Smoke, fire or an explosion: on someone or something (a cast or vehicle id, `who` by default), or at x. `stay` keeps it going until the scene ends. */
  burst?: { kind: BurstId; at?: string; x?: number; stay?: boolean };
  /** A prop going by on its own: blown across, rolling along the ground, or falling at x. */
  drift?: { item: string; style?: 'blow' | 'roll' | 'fall'; from?: 'left' | 'right'; x?: number };
  /** Cast id `who` looks at; defaults to the nearest other character. On a silent beat only their eyes move: a side-eye. */
  lookAt?: string;
  /** Which way `who` (and `also`) face from this beat on: "front", "away" (back to the camera), "left", "right" or a cast id (side on, toward them). Walking anywhere resets it. */
  face?: string;
  /** Camera cut at the start of the beat. Leave out to keep the previous shot. */
  shot?: Shot;
  sfx?: SfxId;
  effect?: ScreenEffect;
  /** On-screen text (a sign, a time jump: "Three hours later..."). */
  caption?: string;
  /** The weather from this beat on: it builds up, or "none" dies away. The scene's own `weather` is how it opens. */
  weather?: Weather;
  /** The music from this beat on; "none" stops it. The scene's own `music` is how it opens. */
  music?: MusicId;
  /** A news banner across the screen from this beat on ("LABEL: headline", or just the headline under BREAKING NEWS); "none" takes it down. */
  banner?: string;
  /** Start travelling from this beat on (a chase, a drive), or stop with "none". The scene's own `travel` is how it opens. */
  travel?: Travel;
  /** Seconds. Lines are timed by their audio; this is for silent beats. */
  duration?: number;
  /** Extra silence after the beat, in seconds. */
  pauseAfter?: number;
}

/** Where a character stands when the scene starts. */
export interface Blocking {
  who: string;
  /** Feet position, 0..1600. */
  x: number;
  /** 0 = front, 1 = far back (smaller, higher). */
  depth: number;
  mood: MoodId;
  /** Off stage at the start (enters later). */
  offstage?: boolean;
  /** Mirror the whole character (held item swaps hands). */
  flip?: boolean;
  /** Seated when the scene starts: a seat id or type, or "floor". */
  sit?: string;
  /** Lying down when the scene starts: a seat id or type, or "floor". */
  lie?: string;
  /** Riding in this vehicle when the scene starts. */
  in?: string;
  /** Prop in hand when the scene starts, instead of the one in their look. */
  hold?: string;
  /** On the set's TV or the video call instead of on stage. */
  screen?: boolean;
  /** Which way they face when the scene starts, as for a beat's `face`. */
  face?: string;
}

export type VehicleType = 'car' | 'police' | 'bus' | 'ambulance' | 'truck' | 'boat' | 'helicopter';

/** A car, bus, boat or helicopter. It drives with moves (who = its id) and people get in and out of it. */
export interface Vehicle {
  id: string;
  type: VehicleType;
  /** Body colour; each type has its own default. */
  color?: string;
  /** Centre x when the scene starts. */
  x: number;
  /** Off stage at the start (drives in later). */
  offstage?: boolean;
  /** Faces left. Vehicles turn to face the way they drive. */
  flip?: boolean;
  /** "back" parks behind the front row of characters; "front" drives along the very front, in front of everyone. */
  lane?: 'back' | 'front';
}

export type Weather = 'none' | 'snow' | 'confetti' | 'hearts' | 'cheesy' | 'rain';

export interface Scene {
  id: string;
  title: string;
  /** Scene heading / description from the script. */
  description: string;
  set: SetSpec;
  weather: Weather;
  /** Music playing as the scene opens. It carries on from the last scene if that had the same. */
  music?: MusicId;
  /** The sound of the place, for the whole scene. */
  ambience?: AmbienceId;
  /** A news banner across the screen as the scene opens. */
  banner?: string;
  /** Already travelling as the scene opens: the scenery of a built outdoor set streams past. */
  travel?: Exclude<Travel, 'none'>;
  blocking: Blocking[];
  beats: Beat[];
  vehicles?: Vehicle[];
  /** Seconds of establishing wide shot before the first beat. */
  hold: number;
  /** Play the scene-change guitar sting over the hold. */
  sting: boolean;
  /** How this scene takes over from the last one. Leave out for a hard cut. */
  transition?: Transition;
  /** Extras behind the cast. */
  crowd?: Crowd;
  /** A phone call: the screen splits, with these people in a second set on the right. */
  split?: { set: SetSpec; who: string[]; weather?: Weather };
  /** A video file the user put on the set's TV: it loops, silently, for the whole scene. `id` is its key in the media store. */
  screenVideo?: { id: string; name: string };
}

export interface Crowd {
  count: number;
  /** "group" fills the rows behind the cast; "line" queues across the stage. */
  layout: 'group' | 'line';
  /** All kids (a class), rather than a mix. */
  kids?: boolean;
  mood?: MoodId;
}

/* ---------------------------------------------------------------- sets */

/** A scene's background: one of the photo booth's hand-drawn places, or a set built from the paper kit. */
export type SetSpec = { kind: 'preset'; preset: string; townName?: string; time?: TimeOfDay } | KitSet;

export type TimeOfDay = 'day' | 'dusk' | 'night';

export interface KitSet {
  kind: 'kit';
  place: 'interior' | 'exterior';
  time: TimeOfDay;
  /** Interior wall colour. */
  wall: string;
  wallStyle: 'plain' | 'stripes' | 'panels' | 'brick' | 'tiles' | 'wainscot';
  /** Second wall colour (stripes, wainscot, tile grout). */
  wallAccent: string;
  /** Interior floor colour. */
  floor: string;
  floorStyle: 'plain' | 'boards' | 'tiles' | 'carpet' | 'checker';
  /** Exterior ground. */
  ground: 'snow' | 'grass' | 'road' | 'sidewalk' | 'dirt' | 'sand' | 'water' | 'dock';
  /** Exterior far layer. */
  backdrop: 'mountains' | 'town' | 'forest' | 'city' | 'ocean' | 'none';
  /** A hot place: no snow on the roads, roofs or trees. */
  warm?: boolean;
  /** Optional sky colour override (exterior). */
  sky?: string;
  pieces: KitPiece[];
}

export interface KitPiece {
  /** Instance id (unique within the set). */
  id: string;
  /** Kit catalog id: "door", "window", "pine", ... */
  type: string;
  /** Centre x of the piece's base, 0..1600. */
  x: number;
  /** Base y (where it stands). Defaults to the piece's natural spot: floor line, wall height or ground. */
  y?: number;
  scale?: number;
  color?: string;
  color2?: string;
  /** Text for signs, shop names, posters, chalkboards. */
  text?: string;
  flip?: boolean;
  /** Draw in front of the characters (desks people stand behind). */
  front?: boolean;
}
