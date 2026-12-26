// Reads what an MP3 says about itself (its ID3v2 tag): title, artist, album, number and artwork.
// Shops such as Bandcamp write them into every file, so nothing has to be typed again. A tag it
// cannot read is no tag. Plain functions, so `npm test` can check them.
export type Tags = { title?: string; artist?: string; album?: string; number?: number; art?: { data: Uint8Array; extension: 'jpg' | 'png' } };

const latin = new TextDecoder('latin1');
const CODES = ['latin1', 'utf-16', 'utf-16be', 'utf-8'];
const long = (b: Uint8Array, i: number) => b[i] * 0x1000000 + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
const short = (b: Uint8Array, i: number) => (b[i] << 21) + (b[i + 1] << 14) + (b[i + 2] << 7) + b[i + 3]; // seven bits to a byte
const unsync = (b: Uint8Array) => b.filter((v, i) => !(v === 0 && b[i - 1] === 0xff));

function words(b: Uint8Array): string {
  // (A mark at the front says which way round the letters of the second kind are.)
  const code = b[0] === 1 && b[1] === 0xfe && b[2] === 0xff ? 'utf-16be' : CODES[b[0]] ?? 'latin1';
  return new TextDecoder(code).decode(b.subarray(1)).split('\0')[0].trim();
}

export function imageKind(b: Uint8Array): 'jpg' | 'png' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  return b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 ? 'png' : null;
}

function picture(b: Uint8Array): Tags['art'] {
  let i = b.indexOf(0, 1) + 2; // the kind of file, then what it shows
  if (b[0] === 1 || b[0] === 2) { while (i + 1 < b.length && (b[i] || b[i + 1])) i += 2; i += 2; } else i = b.indexOf(0, i) + 1;
  const data = b.slice(i), extension = imageKind(data);
  return extension ? { data, extension } : undefined;
}

export function readTags(file: Uint8Array): Tags {
  const tags: Tags = {}, version = file[3];
  if (latin.decode(file.subarray(0, 3)) !== 'ID3' || (version !== 3 && version !== 4)) return tags;
  let body = file.subarray(10, 10 + short(file, 6));
  if (version === 3 && file[5] & 0x80) body = unsync(body);
  let at = file[5] & 0x40 ? (version === 4 ? short(body, 0) : long(body, 0) + 4) : 0;
  while (at + 10 < body.length && body[at]) {
    const id = latin.decode(body.subarray(at, at + 4)), size = version === 4 ? short(body, at + 4) : long(body, at + 4), how = body[at + 9];
    let b = body.subarray(at + 10, at + 10 + size);
    at += 10 + size;
    if (version === 4 && how & 1) b = b.subarray(4);
    if (version === 4 && how & 2) b = unsync(b);
    if (id === 'TIT2') tags.title = words(b);
    else if (id === 'TPE1') tags.artist = words(b);
    else if (id === 'TALB') tags.album = words(b);
    else if (id === 'TRCK') tags.number = parseInt(words(b), 10) || undefined;
    else if (id === 'APIC') tags.art ??= picture(b);
  }
  return tags;
}
