import { Fragment, type CSSProperties } from 'react';

// A title in single letters, so that they can come up one after another. The words stay whole.
export default function Letters({ text }: { text: string }) {
  let k = 0;
  return (
    <span data-letters aria-hidden="true">
      {text.split(' ').map((word, i) => (
        <Fragment key={i}>{i > 0 && ' '}<span>{[...word].map((c, j) => <i key={j} style={{ '--k': k++ } as CSSProperties}>{c}</i>)}</span></Fragment>
      ))}
    </span>
  );
}
