'use client';

import { createContext } from 'react';

// How the 3D room talks to the home page around it. On the test page /room there is none.
export const HomeRoom = createContext<{
  onPages: () => void; // the visitor wants the Pages view
  onFail: () => void;  // the 3D room gave up
  pictureIn: boolean;  // the opening picture had already arrived when the room took the page over
} | null>(null);
