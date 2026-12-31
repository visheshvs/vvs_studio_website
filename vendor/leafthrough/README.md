# LeafThrough, with hard covers

The source of [LeafThrough](https://github.com/dmtrbrl/leafthrough) 0.1.8 by Dmytro Barylo (MIT, see `LICENSE`),
taken from the source maps of the npm package, with what a hardcover photobook needs added:

- `covers.hard`: the first and the last sheet are stiff boards (`paper/board.ts`), with a thickness and an
  overhang, that turn flat while the pages between them bend.
- `covers.centred`: a closed book lies in the middle and slides aside as it opens.
- `paper.shine`: how much the light shines on the paper, so that photos keep their blacks.
- a book is seen from further away (`BOOK_DISTANCE` in `framing.ts`), so an upright cover stays in view.
- `covers.insideColor`: one page at a time, the colour inside the front board.
- `onTurn`: told when a sheet starts to turn and when it lands, for sounds.
- `motion.boardTime`: a hard cover turns more slowly than a page, and falls shut.
- `motion.cornerTilt`: a page turned by a key or a button peels off from its top corner.
- `motion.drift`: `false` keeps a book of single pages in its place as it is read.
- `motion.returnFrom`: a single page coming back can start from just out of sight, without a wait.

Everything else is unchanged. Only the browser class is kept: the React, Vue, Svelte and custom element
wrappers and `LeafThroughObject` are left out.
