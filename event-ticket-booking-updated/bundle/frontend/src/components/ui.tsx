import { ReactNode, useEffect } from 'react';

export const CATEGORY_COLORS: Record<string, string> = {
  concert: 'bg-[#FDE2E4] text-[#8A1C2B]', conference: 'bg-[#DCE9FB] text-[#17407A]',
  sports: 'bg-[#DDF2E3] text-[#1B5E35]', theatre: 'bg-[#EADDF7] text-[#522A82]',
};
export function CategoryChip({ category }: { category: string }) {
  const cls = CATEGORY_COLORS[category] ?? 'bg-line text-ink';
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>{category}</span>;
}

/** Accessible modal: closes on Escape and backdrop click. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:max-w-md sm:rounded-2xl">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-muted hover:bg-mist">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface Toast { id: number; kind: 'ok' | 'error'; text: string }
export function Toasts({ toasts }: { toasts: Toast[] }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`pointer-events-auto max-w-md rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg ${t.kind === 'ok' ? 'bg-ok' : 'bg-danger'}`}>{t.text}</div>
      ))}
    </div>
  );
}

export const ErrorText = ({ children }: { children?: ReactNode }) =>
  children ? <p role="alert" className="rounded-lg bg-[#FBE9E7] px-3 py-2 text-sm text-danger">{children}</p> : null;

export const Empty = ({ title, hint }: { title: string; hint: string }) => (
  <div className="rounded-2xl border-2 border-dashed border-line px-6 py-14 text-center">
    <p className="font-display text-lg font-bold">{title}</p>
    <p className="mt-1 text-sm text-muted">{hint}</p>
  </div>
);
