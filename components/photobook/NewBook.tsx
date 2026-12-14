'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Shape } from '@/lib/photobook/model';
import ShapePicker from './ShapePicker';
import styles from './designer.module.css';

export default function NewBook() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [shape, setShape] = useState<Shape>({ w: 12, h: 9 });
  const [error, setError] = useState('');
  return (
    <form
      className={styles.newBook}
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await fetch('/api/photobooks', { method: 'POST', body: JSON.stringify({ title, shape }) });
        if (res.ok) router.push(`/designer/${(await res.json()).slug}`);
        else setError(await res.text());
      }}
    >
      <input placeholder="Title of a new photobook" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <ShapePicker value={shape} onChange={setShape} />
      <button type="submit">Create</button>
      {error && <span role="alert">{error}</span>}
    </form>
  );
}
