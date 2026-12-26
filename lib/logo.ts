// The VVS mark, drawn from public/images/studio/VVS_Logo_pos.png so it stays sharp at any size and
// takes the colour of the words beside it. In a square of 1080; the mark itself fills LOGO_BOX.
// Its two halves, upper and lower: the sign of waiting lights them in turn (room3d/Mark.tsx).
export const LOGO_HALVES = ['M648 110 971 432 863 540 648 325 432 540 325 432z', 'M217 540 432 755 648 540 755 648 432 971 110 648z'];
export const LOGO = LOGO_HALVES.join('');
export const LOGO_BOX = '110 110 861 861';
