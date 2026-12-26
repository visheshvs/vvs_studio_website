// Every picture in the 3D room, one line each. `draw` names a drawing that scene/room.js makes
// itself. To show a real image instead, put the file in public/images/room/ and change that one
// line to `{ src: '/images/room/name.jpg' }`. The image is cropped to fill its surface; until it
// has loaded the drawing is shown, and if it cannot be loaded the drawing stays and the
// browser's console says which picture failed.
import type { PictureChoice } from './scene/room.js';

export const pictures: Record<string, PictureChoice> = {
  wallpaper: { draw: 'folds' },       // the monitor's desktop (its drawing is lib/roomWallpaper.ts)
  deskPhoto: { draw: 'doorway' },     // the small frame on the wall above the desk
  shelfPrint: { draw: 'dunes' },      // the large print leaning in the middle of the white shelf
  shelfSmall: { draw: 'bridge' },     // the smaller print standing in front of it
  shelfPhoto: { draw: 'pool' },       // the little frame beside the clock
  gallery1: { draw: 'cutouts' },      // gallery wall, bottom row, nearest the corner
  gallery2: { draw: 'figure' },       // bottom row, middle
  gallery3: { draw: 'blocks' },       // bottom row, nearest the projector
  gallery4: { draw: 'sunset' },       // top row, nearest the corner
  gallery5: { draw: 'weave' },        // top row, middle
  gallery6: { draw: 'lino' },         // top row, nearest the projector
};

// The record on the turntable wears the artwork of what is on it (lib/nowPlaying.ts). Without any it
// is a black record with a paper label.
export const recordPicture = (art?: string): Record<string, PictureChoice> => (art ? { record: { src: art } } : {});
