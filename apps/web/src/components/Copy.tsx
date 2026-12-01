import { useState } from 'react';
import { Icon } from './Icon';

// Copy-to-clipboard with inline "Copied" feedback (a toast would sit under an open <dialog>'s backdrop).

export function useCopy(value: string) {
  const [done, setDone] = useState(false);
  const copy = () => navigator.clipboard?.writeText(value).then(() => {
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  }, () => undefined);
  return { done, copy };
}

export function CopyButton({ value, label, className = 'btn px-3 py-1.5 text-sm' }: { value: string; label: string; className?: string }) {
  const { done, copy } = useCopy(value);
  return (
    <button type="button" onClick={copy} className={className}>
      <Icon name={done ? 'check' : 'copy'} size={15} /> <span aria-live="polite">{done ? 'Copied' : label}</span>
    </button>
  );
}

/** A value in a box with a Copy button on its right (UPI ID, wallet address, email…). */
export function CopyField({ label, value, multiline = false }: { label: string; value: string; multiline?: boolean }) {
  const { done, copy } = useCopy(value);
  return (
    <div>
      <p className="label mb-1 text-muted">{label}</p>
      <div className="flex items-stretch border-2 border-line">
        <code className={`min-w-0 flex-1 break-all bg-bg px-3 py-2 font-mono text-sm ${multiline ? 'whitespace-pre-wrap' : ''}`}>{value}</code>
        <button type="button" onClick={copy} aria-label={`Copy ${label}`}
          className="flex shrink-0 items-center gap-1.5 border-l-2 border-line bg-surface px-3 text-sm font-extrabold hover:bg-surface-2">
          <Icon name={done ? 'check' : 'copy'} size={15} /> <span aria-live="polite">{done ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
}
