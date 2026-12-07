import type { ActionId, AmbienceId, BurstId, CrowdReaction, Facing, GestureId, MoodId, MusicId, ScreenEffect, SfxId, ShotType, Transition, Travel, Weather } from './types';

/** The animation vocabulary: shown in the editor and handed to the LLM, so every entry says what it looks like. */
export interface VocabEntry<T extends string> {
  id: T;
  label: string;
  desc: string;
}

export const MOOD_LIST: VocabEntry<MoodId>[] = [
  { id: 'happy', label: 'Content', desc: 'neutral-pleasant default face, small smile' },
  { id: 'joy', label: 'Overjoyed', desc: 'big grin, happy closed eyes' },
  { id: 'angry', label: 'Angry', desc: 'angry brows, frown' },
  { id: 'rage', label: 'Screaming', desc: 'angry eyes, mouth wide open shouting' },
  { id: 'sad', label: 'Sad', desc: 'droopy eyes, worried brows, frown' },
  { id: 'shock', label: 'Shocked', desc: 'wide eyes, raised brows, O mouth' },
  { id: 'smug', label: 'Smug', desc: 'shifty half-lidded eyes, smirk' },
  { id: 'evil', label: 'Evil', desc: 'narrowed eyes and a sly smirk' },
  { id: 'sick', label: 'Sick', desc: 'tired eyes, wavy queasy mouth' },
  { id: 'love', label: 'Lovestruck', desc: 'heart eyes, kissy mouth' },
  { id: 'deadpan', label: 'Deadpan', desc: 'sleepy eyes, flat mouth, unimpressed' },
  { id: 'crazy', label: 'Unhinged', desc: 'a wide stare and a manic grin' },
  { id: 'cry', label: 'Crying', desc: 'sobbing, tears running down the cheeks' },
  { id: 'nervous', label: 'Nervous', desc: 'wide eyes, worried brows, a wobbly mouth' },
];

export const GESTURE_LIST: VocabEntry<GestureId>[] = [
  { id: 'none', label: 'Arms down', desc: 'arms hang at the sides (the usual)' },
  { id: 'wave', label: 'Wave', desc: 'one arm up waving hello/bye' },
  { id: 'point', label: 'Point', desc: 'one arm straight out pointing (at whoever they look at)' },
  { id: 'armsUp', label: 'Arms up', desc: 'both arms raised: cheering, "hooray", or panic' },
  { id: 'shrug', label: 'Shrug', desc: 'both hands out: "I dunno", "whatever"' },
  { id: 'fists', label: 'Fists', desc: 'both fists raised and shaking: furious' },
  { id: 'facepalm', label: 'Facepalm', desc: 'hand over face: exasperated' },
  { id: 'hipHands', label: 'Hands on hips', desc: 'indignant, bossy, scolding' },
  { id: 'flail', label: 'Flail', desc: 'both arms flailing wildly: panic, hysterics' },
  { id: 'explain', label: 'Explain', desc: 'one hand out, bobbing while making a point' },
  { id: 'cross', label: 'Arms crossed', desc: 'arms folded: stubborn, unimpressed' },
  { id: 'thinking', label: 'Thinking', desc: 'hand to chin: pondering' },
  { id: 'grab', label: 'Reach', desc: 'one arm reaching out to grab or give something' },
  { id: 'coverEars', label: 'Cover ears', desc: 'both hands clamped over the ears' },
  { id: 'eat', label: 'Eat', desc: 'hand to mouth and back, chewing (bites whatever they hold)' },
  { id: 'drink', label: 'Drink', desc: 'hand at the mouth, tipping back whatever they hold' },
  { id: 'aim', label: 'Aim', desc: 'turns side on and holds their prop straight out at "lookAt": a gun on someone, a hold-up' },
  { id: 'cuffed', label: 'Handcuffed', desc: 'wrists together in front: under arrest (lasts the beat, so repeat it while they stay cuffed)' },
];

export const ACTION_LIST: VocabEntry<ActionId>[] = [
  { id: 'jump', label: 'Jump', desc: 'hops straight up once (excitement, surprise)' },
  { id: 'shake', label: 'Tremble', desc: 'shivers in place (fear, cold, fury)' },
  { id: 'faint', label: 'Faint / fall', desc: 'topples over flat and stays down until their next action or move (for good if there is none)' },
  { id: 'spin', label: 'Spin', desc: 'spins around once' },
  { id: 'bounce', label: 'Bounce', desc: 'bounces up and down a few times (giddy)' },
  { id: 'dance', label: 'Dance', desc: 'dances from side to side, arms going, for the whole beat' },
  { id: 'vomit', label: 'Vomit', desc: 'leans over and throws up, with the sound' },
  { id: 'throw', label: 'Throw', desc: 'winds up and throws whatever they hold at "lookAt", or out of shot' },
  { id: 'shoot', label: 'Shoot', desc: 'aims their gun at "lookAt" and fires: muzzle flash, recoil and a gunshot (they pull a pistol if they hold no gun)' },
  { id: 'punch', label: 'Punch', desc: 'walks up to "lookAt" and punches them, with a thud' },
];

export const SHOT_LIST: VocabEntry<ShotType>[] = [
  { id: 'wide', label: 'Wide', desc: 'whole set, everyone visible (the show\'s default)' },
  { id: 'medium', label: 'Medium', desc: 'frames the listed characters (two-shots, small groups)' },
  { id: 'close', label: 'Close-up', desc: 'head and shoulders of one character, for punchlines and reactions' },
];

export const SFX_LIST: VocabEntry<SfxId>[] = [
  { id: 'pop', label: 'Pop', desc: 'small comedic pop' },
  { id: 'boing', label: 'Boing', desc: 'springy cartoon boing' },
  { id: 'crash', label: 'Crash', desc: 'glass/metal crash' },
  { id: 'thud', label: 'Thud', desc: 'heavy body hitting the floor' },
  { id: 'whoosh', label: 'Whoosh', desc: 'fast movement' },
  { id: 'ding', label: 'Ding', desc: 'bell ding / idea' },
  { id: 'buzzer', label: 'Buzzer', desc: 'wrong-answer buzzer' },
  { id: 'fart', label: 'Fart', desc: 'a fart' },
  { id: 'gasp', label: 'Gasp', desc: 'crowd gasp' },
  { id: 'slap', label: 'Slap', desc: 'a slap' },
  { id: 'explosion', label: 'Explosion', desc: 'big explosion' },
  { id: 'sting', label: 'Guitar sting', desc: 'short acoustic guitar riff (scene changes)' },
  { id: 'doorbell', label: 'Doorbell', desc: 'ding-dong' },
  { id: 'cheer', label: 'Cheer', desc: 'small crowd cheering' },
  { id: 'vomit', label: 'Vomit', desc: 'gross retching' },
  { id: 'gunshot', label: 'Gunshot', desc: 'a single gunshot (the "shoot" action plays its own)' },
  { id: 'siren', label: 'Siren', desc: 'police siren wailing' },
  { id: 'screech', label: 'Tyre screech', desc: 'tyres screeching' },
  { id: 'helicopter', label: 'Helicopter', desc: 'helicopter blades chopping' },
  { id: 'alarm', label: 'Alarm', desc: 'a bank or burglar alarm ringing' },
  { id: 'door', label: 'Door', desc: 'a door shutting (people leaving through a door make it themselves)' },
];

export const MUSIC_LIST: VocabEntry<MusicId>[] = [
  { id: 'none', label: 'No music', desc: 'silence under the voices (the usual)' },
  { id: 'upbeat', label: 'Upbeat', desc: 'a jaunty banjo tune: a good day in town, a plan coming together' },
  { id: 'tense', label: 'Tense', desc: 'a low drone and a heartbeat: stand-offs, threats, something about to go wrong' },
  { id: 'sneaky', label: 'Sneaky', desc: 'tiptoeing plucked strings: creeping about, schemes' },
  { id: 'chase', label: 'Chase', desc: 'fast and driving: chases, escapes, panic' },
  { id: 'sad', label: 'Sad piano', desc: 'slow piano: tears, goodbyes, and the earnest lesson at the end' },
];

export const AMBIENCE_LIST: VocabEntry<AmbienceId>[] = [
  { id: 'none', label: 'Quiet', desc: 'no background sound (most rooms)' },
  { id: 'wind', label: 'Wind', desc: 'wind over snow: outdoors in the mountain town' },
  { id: 'waves', label: 'Waves', desc: 'waves rolling in: beaches, docks, boats' },
  { id: 'city', label: 'City', desc: 'a rumble of traffic with a far-off horn: city streets' },
  { id: 'crowd', label: 'Crowd', desc: 'a room full of people talking: cafeterias, rallies, audiences' },
  { id: 'club', label: 'Club', desc: 'dance music thumping through a wall: nightclubs, parties' },
];

export const EFFECT_LIST: VocabEntry<ScreenEffect>[] = [
  { id: 'shake', label: 'Screen shake', desc: 'camera shakes (impacts, explosions, rage)' },
  { id: 'flash', label: 'Flash', desc: 'white flash (explosions, revelations)' },
];

export const BURST_LIST: VocabEntry<BurstId>[] = [
  { id: 'smoke', label: 'Smoke', desc: 'grey puffs rising for a few seconds' },
  { id: 'fire', label: 'Fire', desc: 'flickering paper flames' },
  { id: 'explosion', label: 'Explosion', desc: 'a fireball, then smoke' },
  { id: 'poof', label: 'Poof', desc: 'a small white cloud, for things appearing and vanishing' },
  { id: 'debris', label: 'Debris', desc: 'bits of wreckage flying out and falling' },
  { id: 'muzzle', label: 'Muzzle flash', desc: 'a quick flash at the end of a gun (the "shoot" action adds its own)' },
];

export const CROWD_LIST: VocabEntry<CrowdReaction>[] = [
  { id: 'cheer', label: 'Cheer', desc: 'arms up, overjoyed, bobbing' },
  { id: 'gasp', label: 'Gasp', desc: 'shocked faces' },
  { id: 'boo', label: 'Boo', desc: 'angry, shaking their fists' },
  { id: 'panic', label: 'Panic', desc: 'shocked, flailing and bobbing' },
];

export const FACE_LIST: VocabEntry<Facing>[] = [
  { id: 'front', label: 'The camera', desc: 'facing the camera (the usual)' },
  { id: 'away', label: 'Away', desc: 'back to the camera' },
  { id: 'left', label: 'Left', desc: 'side on, facing left' },
  { id: 'right', label: 'Right', desc: 'side on, facing right' },
];

export const TRANSITION_LIST: VocabEntry<Transition>[] = [
  { id: 'cut', label: 'Hard cut', desc: 'straight to the new scene (the usual)' },
  { id: 'fade', label: 'Fade through black', desc: 'the last scene fades to black, then this one fades up (act breaks, big time jumps)' },
  { id: 'dissolve', label: 'Dissolve', desc: 'the last scene melts into this one (time passing, flashbacks, daydreams)' },
];

export const TRAVEL_LIST: VocabEntry<Travel>[] = [
  { id: 'none', label: 'Staying put', desc: 'the scenery stands still (the usual), or stops' },
  { id: 'right', label: 'Heading right', desc: 'the scenery streams past to the left: vehicles drive on the spot and anyone on foot runs' },
  { id: 'left', label: 'Heading left', desc: 'the same, the other way' },
];

export const WEATHER_LIST: VocabEntry<Weather>[] = [
  { id: 'none', label: 'Clear', desc: 'nothing falling' },
  { id: 'snow', label: 'Snow', desc: 'gentle snowfall (the town\'s default outdoors)' },
  { id: 'rain', label: 'Rain', desc: 'rain' },
  { id: 'confetti', label: 'Confetti', desc: 'party confetti' },
  { id: 'hearts', label: 'Hearts', desc: 'floating hearts' },
  { id: 'cheesy', label: 'Snack storm', desc: 'cheesy snacks raining down' },
];

export const MOOD_IDS = MOOD_LIST.map((m) => m.id);
export const GESTURE_IDS = GESTURE_LIST.map((m) => m.id);
export const ACTION_IDS = ACTION_LIST.map((m) => m.id);
export const SHOT_IDS = SHOT_LIST.map((m) => m.id);
export const SFX_IDS = SFX_LIST.map((m) => m.id);
export const EFFECT_IDS = EFFECT_LIST.map((m) => m.id);
export const MUSIC_IDS = MUSIC_LIST.map((m) => m.id);
export const TRAVEL_IDS = TRAVEL_LIST.map((m) => m.id);
export const AMBIENCE_IDS = AMBIENCE_LIST.map((m) => m.id);
export const TRANSITION_IDS = TRANSITION_LIST.map((m) => m.id);
export const FACE_IDS = FACE_LIST.map((m) => m.id);
export const BURST_IDS = BURST_LIST.map((m) => m.id);
export const CROWD_IDS = CROWD_LIST.map((m) => m.id);
export const WEATHER_IDS = WEATHER_LIST.map((m) => m.id);

/** Feet stay inside this band so nobody is cut in half by the frame. */
export const STAGE_MIN_X = 140;
export const STAGE_MAX_X = 1460;
