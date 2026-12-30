// The Terminal on the 3D room's computer: what it answers to a line typed into it. Plain data in,
// plain data out, so `npm test` can check it. components/room3d/Terminal.tsx shows the answers and
// does what `act` asks for.

export type TermWorld = {
  places: { id: string; label: string }[]; // what `open` can open: the seven sections
  projects: string[];
  track: string | null;                     // the record on the player
  playing: boolean;
};
export type TermAct = { open?: string; light?: 'day' | 'evening'; music?: 'play' | 'pause'; clear?: true; leave?: true };
export type TermAnswer = { lines: string[]; act?: TermAct };

export const TERM_PROMPT = 'studio %';
export const TERM_HELLO = ['Studia Medio, the studio computer.', 'Type help and press Return.'];

const HELP = [
  'help            this list',
  'ls              what is in the studio',
  'open <name>     for example: open journal',
  'projects        the things built',
  'whoami          who you are here',
  'play, pause     the record player',
  'day, evening    the light in the room',
  'date            today',
  'echo <words>    says them back',
  'clear           a clean window',
  'exit            back to the room',
];

export function answer(line: string, world: TermWorld, now = new Date()): TermAnswer {
  const words = line.trim().split(/\s+/).filter(Boolean), command = (words[0] ?? '').toLowerCase(), rest = words.slice(1).join(' ');
  if (!command) return { lines: [] };
  const place = (name: string) => world.places.find((p) => p.id === name.toLowerCase() || p.label.toLowerCase() === name.toLowerCase());
  switch (command) {
    case 'help': case '?': return { lines: HELP };
    case 'ls': case 'dir': return { lines: [world.places.map((p) => p.id).join('   ')] };
    case 'pwd': return { lines: ['/studio'] };
    case 'whoami': return { lines: ['a guest in the studio. Stay as long as you like.'] };
    case 'date': return { lines: [now.toDateString()] };
    case 'echo': return { lines: [rest] };
    case 'projects': return { lines: world.projects };
    case 'clear': return { lines: [], act: { clear: true } };
    case 'exit': case 'quit': return { lines: ['Back to the room.'], act: { leave: true } };
    case 'day': case 'evening': return { lines: [command === 'day' ? 'Daylight.' : 'Evening light.'], act: { light: command } };
    case 'play':
      if (!world.track) return { lines: ['No record on the player.'] };
      return { lines: ['Playing ' + world.track + '.'], act: { music: 'play' } };
    case 'pause': case 'stop':
      return world.playing ? { lines: ['Paused.'], act: { music: 'pause' } } : { lines: ['Nothing is playing.'] };
    case 'open': case 'cd': case 'cat': {
      if (!rest) return { lines: [command + ' what? Try: ' + command + ' journal'] };
      const found = place(rest);
      return found ? { lines: ['Opening ' + found.label + '.'], act: { open: found.id } } : { lines: ['Nothing here is called ' + rest + '. Type ls to see what is.'] };
    }
    case 'sudo': return { lines: ['Nice try. It is my studio.'] };
    case 'rm': return { lines: ['Nothing is thrown away here. Look in the Bin.'] };
    case 'coffee': return { lines: ['There is a cup on the table, still warm.'] };
    case 'hello': case 'hi': return { lines: ['Hello.'] };
    default: return { lines: [command + ': not something this computer knows. Type help.'] };
  }
}
