'use client';

import { useState } from 'react';
import { SHAPE_GROUPS, shapeName, type Shape } from '@/lib/photobook/model';

const key = (s: Shape) => `${s.w}x${s.h}`;

export default function ShapePicker({ value, onChange }: { value: Shape; onChange: (shape: Shape) => void }) {
  const listed = SHAPE_GROUPS.some((g) => g.shapes.some((s) => key(s) === key(value)));
  const [custom, setCustom] = useState<{ w: string; h: string } | null>(null);
  const apply = () => {
    const w = Number(custom?.w);
    const h = Number(custom?.h);
    if (w >= 2 && w <= 40 && h >= 2 && h <= 40) {
      onChange({ w, h });
      setCustom(null);
    }
  };
  return (
    <>
      <select
        aria-label="Page shape"
        value={custom ? 'custom' : key(value)}
        onChange={(e) => {
          if (e.target.value === 'custom') return setCustom({ w: String(value.w), h: String(value.h) });
          setCustom(null);
          const [w, h] = e.target.value.split('x').map(Number);
          onChange({ w, h });
        }}
      >
        {!listed && <option value={key(value)}>Custom {shapeName(value)}</option>}
        {SHAPE_GROUPS.map((g) => (
          <optgroup key={g.group} label={g.group}>
            {g.shapes.map((s) => (
              <option key={key(s)} value={key(s)}>{shapeName(s)}</option>
            ))}
          </optgroup>
        ))}
        <option value="custom">Custom…</option>
      </select>
      {custom && (
        <span>
          <input aria-label="Width in inches" type="number" step="0.25" value={custom.w} onChange={(e) => setCustom({ ...custom, w: e.target.value })} style={{ width: 70 }} />
          {' × '}
          <input aria-label="Height in inches" type="number" step="0.25" value={custom.h} onChange={(e) => setCustom({ ...custom, h: e.target.value })} style={{ width: 70 }} />
          {' in '}
          <button type="button" onClick={apply}>Set</button>
        </span>
      )}
    </>
  );
}
