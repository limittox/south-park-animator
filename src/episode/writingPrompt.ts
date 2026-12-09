/*
 * A prompt people paste into their own AI chat (ChatGPT, Claude, Gemini…) to write a script
 * in the shape this app reads best, then paste the result back. Everything it promises
 * (place names, action words, acting notes) is something the parser or the director understands.
 */

/** Places with hand-drawn sets, worded the way a script heading would name them. */
export const PROMPT_PLACES = [
  'bus stop',
  'classroom',
  'school cafeteria',
  'living room',
  'frozen pond',
  'town welcome sign',
  'main street',
  'campfire',
  'TV news studio',
  'photo studio',
  'outer space',
  'heaven',
  'hell',
];

export const PROMPT_EXAMPLE = `TITLE: The Lemonade Loophole

EXT. MAIN STREET - DAY
Gus, a bossy nine-year-old in a red beanie, sits behind a lemonade stand. Officer Plunkett, a jumpy cop with a huge mustache, looms over him.

OFFICER PLUNKETT: (nervous) Son, do you have a permit for that lemonade?
GUS: (smug) It's not lemonade, officer. It's artisanal citrus water.
OFFICER PLUNKETT: Oh. Well, that's completely different.
TILLY (O.S.): (yelling) Gus! Mom says you used all the sugar!
Gus jumps.
GUS: (shocked) Don't touch the water. I'll be right back.
Gus exits.`;

export interface PromptContext {
  /** Names of characters the user already designed in the Character Creator. */
  crew?: string[];
  /** The script so far, if there is one worth continuing. */
  draft?: string;
}

export function scriptWritingPrompt({ crew = [], draft = '' }: PromptContext = {}): string {
  const hasDraft = !!draft.trim();
  const start = hasDraft
    ? 'Read my draft at the end of this message, tell me in a few sentences what works and what could be funnier, then ask what I want to change.'
    : "Ask me what the episode is about, who's in it and roughly how long it should be. Then pitch the premise in a few sentences before writing anything.";
  const sections = [
    `You're helping me write a script for Paper Town Studios, an app that turns a script into a cartoon made of flat construction-paper cut-outs: crude, satirical comedy about smart-mouthed nine-year-old kids and clueless grown-ups in a small, snowy mountain town. The app's AI director designs the characters, builds the sets, voices every line with text-to-speech and animates it, so the script is all it gets.`,

    `HOW WE'LL WORK
1. ${start}
2. Write the script in the format below, and revise it with me as often as I like.
3. When I say it's done, reply with only the final script inside one plain-text code block, so I can paste it straight into the app.`,

    `FORMAT (the app reads it line by line, so follow it exactly)
- The first line is the title: TITLE: <episode title>
- Every scene starts with a heading: INT. or EXT., the place, then the time of day (DAY, MORNING, DUSK or NIGHT), like "EXT. BUS STOP - MORNING" or "INT. GROCERY STORE - NIGHT".
- These places have hand-drawn sets, so use these names when they fit: ${PROMPT_PLACES.join(', ')}. Any other place is built from paper set pieces (a store, a hospital, a police station, a school hallway, a kitchen, a bedroom, a street of houses, a beach, a marina, a motel, a prison cell, a bank vault, a nightclub, a penthouse, an airport…), so just name it plainly. A story set somewhere hot should say so in a heading, like "EXT. MIAMI BEACH - DAY": then the streets get palm trees instead of snow.
- Under each heading, one line of stage direction says who is there and what the place looks like. The first time a character appears, describe them in a few words (age, look, personality), like "Mr. Hargrove, a tired teacher in a sweater vest, stands at the chalkboard."
- Dialogue is one line per speech: NAME: what they say
- Acting notes go in brackets right after the colon: BENNY: (whispering) Psst. Over here.
- A voice from off screen: PRIYA (O.S.): Dex! Dinner!
- Spell every name exactly the same way every time.
- Stage directions go on their own line, in the present tense, one action per sentence, naming who does it. The app animates these words: enters, walks in, arrives, leaves, exits, storms off, runs in, runs off, faints, collapses, jumps, bounces up and down, dances, shakes, trembles, spins, waves, points, shrugs, looks at, glances at, sneaks in, tiptoes, creeps, walks up to, hugs, cries, sweats, vomits, covers his ears, crosses her arms, puts her hands on her hips, turns his back, turns around, turns to (a name), faces the window, looks out the window, walks away, walks out the door. People can sit (on the couch, at the table, at their desks, on a bench, on the floor), lie down (on the couch, on the bed, on the floor) and stand up. They can pick up, eat, drink, read or hold a prop (a phone, money, a gift, a letter, a soda, a snowball, a book, a TV remote, a pistol, a rifle, a duffel bag, a statue, a hard drive, a package, a pill bottle, handcuffs…), hand it to someone ("Gus hands the money to Tilly.") or throw it ("Gus throws a snowball at Tilly."). Several people can act at once: "Gus and Tilly dance." Crime stories work too: "Gus pulls out a gun.", "Gus aims his gun at Tilly.", "Gus shoots Tilly.", "Tilly is shot." (she falls), "Gus punches Tilly.", "Tilly puts her hands up.", "The officer handcuffs Gus.", "Gus is handcuffed." They can drive up in a car, a police car, an ambulance or a truck, get in, get out and drive off, and the school bus can pull up. A speedboat sails up at a marina, and a helicopter flies in, lands and takes off. For a chase, give it a scene of its own and say who is driving: "Gus and Tilly speed down the highway in a car.", "The officer chases them in a police car.", then "The car pulls over." to end it. On foot it is "The officer chases Gus." The scenery streams past while they drive or run. A car can crash through a wall: "Mom's car crashes through the wall." These make sounds: explodes, farts, slaps, crashes, doorbell rings, gunshots, sirens wail, tyres screech, an alarm rings. Things can catch fire, smoke and explode. A prop can go by on its own: "A newspaper blows past." People can turn into animals (a bat, a frog, a pig, a dog, a cat): "Gus turns into a frog." A held sign can say anything short: "Gus holds a sign that reads \"NO HOMEWORK\"." Someone can have a pet that follows them through the whole episode: "Gus walks his dog.", "Tilly has a pet pig."
- Crowds work: mention a crowd, an audience, the students or the townspeople, or a long line of townspeople, and they fill the background. "The crowd cheers.", "The crowd gasps.", "The crowd boos." and "The crowd panics." make them react.
- Someone can be on a screen instead of on stage: "Tilly appears on the TV." or "Tilly shows up on the call." Several people on a screen make a video call, and "Tilly leaves the call." takes her off.
- For a phone call, put SPLIT SCREEN on its own line under the heading, naming the other person and their place: "SPLIT SCREEN: Gus and Tilly at the bus stop." Tilly is then on the other half of the screen, at the bus stop, and both hold phones. "It starts snowing." makes it snow from that moment, and "It stops snowing." ends it. A caption reads "Three hours later." puts words on screen.
- Scenes change with a hard cut. For something softer, put FADE OUT. or DISSOLVE TO: on its own line between two scenes.
- Leave ordinary camera work to the app, but when a joke needs a particular shot, a stage direction can ask for it: "Close on Gus.", "Zoom in on Gus.", "Crash zoom on Gus." (a sudden zoom for a punchline or a shock), "The camera pans to Tilly.", "The camera follows Gus.", "The camera pulls back."
- A news report can have a headline across the screen: "The news banner reads \"ALIENS LAND IN TOWN\"."
- An animal can be a character of its own: start a sentence with it and say what it does ("A large alligator follows them.", "The alligator gets in the car."). The app has an alligator, dog, cat, pig, guinea pig, turtle, hen, hamster, bat and frog, and a ghost, robot and alien. An animal has no lines.
- A montage is a run of quick moments under one piece of music. Write MONTAGE on its own line (or "MONTAGE - sad music"), then one moment per line, naming the place in each, then END MONTAGE:
MONTAGE
- Gus counts money at the bank.
- Tilly dances in the nightclub.
- Gus and Tilly wave on the beach.
END MONTAGE
- Acting notes also set the character's face: angry, yelling, screaming, sad, crying (with tears), shocked, scared, nervous, excited, happy, sarcastic, smug, evil, scheming, deadpan, bored, sick, dreamy, in love, hysterical. A line in ALL CAPS with an exclamation mark is screamed.`,

    `WRITING TIPS
- A text-to-speech voice reads every line aloud, so write words exactly as they're spoken: no emoji, no markdown, no *asterisk actions*, no sound effects inside dialogue.
- Keep speeches short, one or two sentences. Quick back-and-forth plays best.
- Five or six characters per scene at most; they all share one small stage.
- Two to five scenes. About 15 lines of dialogue make 30 to 60 seconds of cartoon.
- The main characters are usually nine-year-old kids. Grown-ups are teachers, parents, cashiers, cops, news anchors and the like.
- Comedy that works here: a dumb idea taken completely seriously, escalating absurdity, deadpan reactions, a twist at the end, and an over-earnest lesson that misses the point.
- Every character must be original. Don't use characters, names or catchphrases from any existing TV show.
- Music is optional and the app adds background sound by itself. To ask for music, put a cue on its own line: "Tense music plays.", "Sneaky music plays.", "Chase music plays.", "Upbeat music plays.", "Sad piano plays." or "The music stops."`,

    crew.length ? `MY CHARACTERS\nI've already designed these characters. Use them when they fit, spelled exactly like this: ${crew.join(', ')}.` : '',

    `EXAMPLE OF THE FORMAT\n${PROMPT_EXAMPLE}`,

    hasDraft ? `MY DRAFT\n${draft.trim()}` : '',
  ];
  return sections.filter(Boolean).join('\n\n');
}
