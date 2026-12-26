// Where the things on top of the 3D room's record console stand, as plain numbers, so a test
// can prove that none of them runs into another. scene/room.js reads this to place them.
// Everything is in metres. `along` runs down the console from its far end (the corner of the
// room) towards the visitor; `across` runs from the wall out into the room.

export type TopName = 'speakerFar' | 'turntable' | 'deck' | 'speakerNear';

// One thing on the console top. `width` and `depth` are its own size before it is turned;
// `turn` is how far it is turned from square to the console (radians); `from`, `to` and
// `reach` are the room it takes once turned: along the console, and across it.
export type TopItem = {
  name: TopName;
  width: number; depth: number; turn: number;
  centre: number; from: number; to: number;
  across: number; reach: number;
};

export const CONSOLE_DEPTH = 0.4;      // from the wall to the console's front edge
export const SPEAKER = { width: 0.16, depth: 0.19, turn: 0.12 };
export const TURNTABLE = { width: 0.43, depth: 0.35 };
export const DECK = { width: 0.46, depth: 0.28 };
const END = 0.012;                     // kept clear at each end of the top

// The room a box takes along one direction once it has been turned.
export const turnedSpan = (width: number, depth: number, turn: number) =>
  width * Math.abs(Math.cos(turn)) + depth * Math.abs(Math.sin(turn));

// The four things on a console top `length` long, far end first: a speaker, the turntable, the
// DJ deck, the other speaker. The gaps between them are equal. The speakers are turned in a
// little towards the middle of the room and stand a little nearer the wall.
export function consoleTop(length: number, depth = CONSOLE_DEPTH): TopItem[] {
  const parts: { name: TopName; width: number; depth: number; turn: number; across: number }[] = [
    { name: 'speakerFar', ...SPEAKER, across: depth / 2 - 0.02 },
    { name: 'turntable', ...TURNTABLE, turn: 0, across: depth / 2 },
    { name: 'deck', ...DECK, turn: 0, across: depth / 2 + 0.02 },
    { name: 'speakerNear', ...SPEAKER, turn: -SPEAKER.turn, across: depth / 2 - 0.02 },
  ];
  const spans = parts.map((part) => turnedSpan(part.width, part.depth, part.turn));
  const gap = (length - END * 2 - spans.reduce((sum, span) => sum + span, 0)) / (parts.length - 1);
  let at = END;
  return parts.map((part, i) => {
    const from = at, to = at + spans[i];
    at = to + gap;
    return { ...part, centre: (from + to) / 2, from, to, reach: turnedSpan(part.depth, part.width, part.turn) };
  });
}

// Every pair of things that stand closer along the console than `gap`. Empty when all is well.
export function overlaps(items: TopItem[], gap = 0): [TopName, TopName][] {
  const found: [TopName, TopName][] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (items[i].from < items[j].to + gap && items[j].from < items[i].to + gap) found.push([items[i].name, items[j].name]);
    }
  }
  return found;
}

// True when every thing stands wholly on a top `length` long and `depth` deep.
export function fitsOnTop(items: TopItem[], length: number, depth = CONSOLE_DEPTH): boolean {
  return items.every((item) => item.from >= 0 && item.to <= length && item.across - item.reach / 2 >= 0 && item.across + item.reach / 2 <= depth);
}
