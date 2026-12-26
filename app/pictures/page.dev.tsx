import { redirect } from 'next/navigation';

// The room's pictures are part of the Designer now; the old address still leads there.
export default function OldPictures() { redirect('/designer/pictures'); }
