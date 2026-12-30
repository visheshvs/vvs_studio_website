// The ways the Designer sorts releases for the top of a year.
import { inOrder, type Release } from './listeningLog.ts';

export type SortBy = 'rating' | 'artist' | 'title';
export const SORT_NAME: Record<SortBy, string> = { rating: 'Rating', artist: 'Artist', title: 'Title' };
// By name as people read them: capitals and accents make no difference, and 2 comes before 10.
const byName = (a: string, b: string) => a.localeCompare(b, 'en', { sensitivity: 'base', numeric: true });
// (By rating, the highest first and the ones not rated last.)
export const sortBy = (list: Release[], by: SortBy) => (by === 'rating' ? inOrder(list, 'rating')
  : [...list].sort((a, b) => (by === 'artist' ? byName(a.artist, b.artist) || byName(a.title, b.title) : byName(a.title, b.title) || byName(a.artist, b.artist))));
