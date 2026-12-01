import { useEffect, useState, type ReactNode } from 'react';
import { api } from './api';
import { Button, Card, useAction } from './ui';

// Shared by the Settings and Support pages: a local draft of one settings group that PATCHes only that
// group, plus helpers for the editable lists inside a group (social links, tiers, donors, FAQ…).

export type Obj = Record<string, any>; // settings JSON; the API validates every field

export function setIn(obj: Obj, path: string[], value: unknown): Obj {
  const [k, ...rest] = path;
  return { ...obj, [k]: rest.length ? setIn(obj[k] ?? {}, rest, value) : value };
}

export function useGroup(all: Obj | null, group: string, onSaved: (v: Obj) => void) {
  const [draft, setDraft] = useState<Obj | null>(null);
  useEffect(() => { if (all) setDraft(all[group]); }, [all, group]);
  const { busy, run } = useAction();
  const set = (path: string, value: unknown) => setDraft((d) => setIn(d ?? {}, path.split('.'), value));
  const save = () => run(async () => onSaved(await api<Obj>(`/settings/${group}`, { method: 'PATCH', json: draft })), 'Settings saved');
  return { draft, set, save, busy };
}

export function Section({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <Card title={title} className="mb-4">
      <div className="grid gap-3 md:grid-cols-2">{children}</div>
      {footer && <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">{footer}</div>}
    </Card>
  );
}

/** Same rule as the API: public links must be http(s). */
export const urlOk = (u: string) => /^https?:\/\/\S+$/.test(u);

/** Edit / reorder / remove / add for a list kept in a settings draft. List order is display order. */
export function listOps<T>(rows: T[], update: (next: T[]) => void) {
  return {
    edit: (i: number, patch: Partial<T>) => update(rows.map((r, j) => (j === i ? { ...r, ...patch } : r))),
    move: (i: number, by: -1 | 1) => {
      const next = [...rows];
      [next[i], next[i + by]] = [next[i + by], next[i]];
      update(next);
    },
    remove: (i: number) => update(rows.filter((_, j) => j !== i)),
    add: (row: T, atStart = false) => update(atStart ? [row, ...rows] : [...rows, row]),
  };
}

export function RowActions({ i, count, name, ops }: {
  i: number; count: number; name: string; ops: { move: (i: number, by: -1 | 1) => void; remove: (i: number) => void };
}) {
  return (
    <span className="inline-flex whitespace-nowrap">
      <Button variant="ghost" className="px-2" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => ops.move(i, -1)}>↑</Button>
      <Button variant="ghost" className="px-2" aria-label={`Move ${name} down`} disabled={i === count - 1} onClick={() => ops.move(i, 1)}>↓</Button>
      <Button variant="ghost" className="px-2" aria-label={`Remove ${name}`} onClick={() => ops.remove(i)}>✕</Button>
    </span>
  );
}
