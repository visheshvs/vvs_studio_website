'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import type { Backup } from '@/lib/photobook/store';

export type SaveState = 'saving' | 'failed' | Backup | 'idle';

// The open photobook, with undo and saving shortly after each change.
export function useDraft(initial: Photobook) {
  const [state, setState] = useState<{ book: Photobook; past: Photobook[]; version: number }>({ book: initial, past: [], version: 0 });
  const [save, setSave] = useState<SaveState | 'offline'>('idle');
  const lastStep = useRef({ key: '', at: 0 });
  const queue = useRef(Promise.resolve());
  const saved = useRef(0);

  // `key` merges a run of small changes (typing, dragging) into one undo step.
  const change = useCallback((edit: (book: Photobook) => Photobook, key = '') => {
    const now = Date.now();
    const merge = key !== '' && lastStep.current.key === key && now - lastStep.current.at < 1000;
    lastStep.current = { key, at: now };
    setState((s) => ({ book: edit(s.book), past: merge ? s.past : [...s.past.slice(-99), s.book], version: s.version + 1 }));
  }, []);

  // Undo keeps the photo list, so an upload is never lost.
  const undo = useCallback(() => {
    lastStep.current = { key: '', at: 0 };
    setState((s) => (s.past.length ? { book: { ...s.past[s.past.length - 1], photos: s.book.photos }, past: s.past.slice(0, -1), version: s.version + 1 } : s));
  }, []);

  useEffect(() => {
    const { book, version } = state;
    if (version === 0) return;
    const timer = setTimeout(() => {
      setSave('saving');
      queue.current = queue.current.then(async () => {
        try {
          const res = await fetch(`/api/photobooks/${book.slug}`, { method: 'PUT', body: JSON.stringify(book) });
          if (!res.ok) throw new Error(await res.text());
          saved.current = version;
          setSave((await res.json()).backup);
        } catch {
          setSave('offline');
        }
      });
    }, 700);
    return () => clearTimeout(timer);
  }, [state]);

  // Leaving through an in-app link must not drop a change that is still waiting to save.
  const latest = useRef(state);
  latest.current = state;
  useEffect(
    () => () => {
      const { book, version } = latest.current;
      if (version === saved.current) return;
      queue.current = queue.current.then(() => fetch(`/api/photobooks/${book.slug}`, { method: 'PUT', body: JSON.stringify(book) }).then(() => undefined, () => undefined));
    },
    [],
  );

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current !== state.version) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.version]);

  return { book: state.book, change, undo, canUndo: state.past.length > 0, save };
}
