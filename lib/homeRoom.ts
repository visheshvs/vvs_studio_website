'use client';

import { createContext } from 'react';

// How the 3D room talks to the home page around it. On the test page /room there is none.
export const HomeRoom = createContext<{
  onPlain: () => void; // the visitor wants the plain site
  onStill: () => void; // the visitor switches 3D off
  onFail: () => void;  // the 3D room gave up
} | null>(null);
