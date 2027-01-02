'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Photobook } from '@/lib/photobook/model';
import type { Backup } from '@/lib/photobook/store';

export type SaveState = 'idle' | 'saving' | 'offline' | 'elsewhere' | Backup;

// The open photobook, with undo and saving shortly after each change.
export function useDraft(initial: Photobook) {
  const [state, setState] = useState<{ book: Photobook; past: Photobook[]; version: number }>({ book: initial, past: [], version: 0 });
  const [save, setSave] = useState<SaveState>('idle');
  const lastStep = useRef({ key: '', at: 0 });
  const queue = useRef(Promise.resolve());
  const saved = useRef(0);
  const base = useRef(initial.updatedAt); // the saved version this page builds on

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

  const latest = useRef(state);
  latest.current = state;

  // Saves what is on screen when its turn comes, one save at a time. `always` also saves when nothing is waiting.
  const saveNow = useCallback((always = true): Promise<boolean> => {
    const run = queue.current.then(async () => {
      const { book, version } = latest.current;
      if (!always && saved.current === version) return true;
      setSave('saving');
      try {
        const res = await fetch(`/api/photobooks/${book.slug}`, { method: 'PUT', body: JSON.stringify({ ...book, updatedAt: base.current }) });
        if (res.status === 409) {
          setSave('elsewhere');
          return false;
        }
        if (!res.ok) throw new Error(await res.text());
        const { backup, updatedAt } = await res.json();
        base.current = updatedAt;
        saved.current = version;
        setSave(backup);
        return true;
      } catch {
        setSave('offline');
        return false;
      }
    });
    queue.current = run.then(() => undefined);
    return run;
  }, []);

  useEffect(() => {
    if (state.version === saved.current) return;
    const timer = setTimeout(() => void saveNow(false), 700);
    return () => clearTimeout(timer);
  }, [state.version, saveNow]);

  // Leaving through an in-app link must not drop a change that is still waiting to save.
  useEffect(() => () => void saveNow(false), [saveNow]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saved.current !== state.version) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [state.version]);

  return { book: state.book, change, undo, canUndo: state.past.length > 0, save, saveNow };
}
