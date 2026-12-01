import { useState } from 'react';
import { useLocation } from 'wouter';
import { api, useApi } from '../api';
import { ago, Button, Card, Empty, ErrorNote, linkTone, PageHeader, Status, Tabs, useAction } from '../ui';

// Sites suggested by visitors on the public "Request a site" page. "Add as link" opens the link editor
// prefilled (Links page), and saving it marks the suggestion as added. Same-site duplicates are flagged.

type Sub = {
  id: number; url: string; title: string; note: string; contact: string; status: View;
  categoryId: number | null; categoryName: string | null; categoryIcon: string | null;
  createdAt: string; reviewedAt: string | null; reviewer: string | null;
  existing: keyof typeof linkTone | null; // status of a link already in the directory for the same site
};
type View = 'pending' | 'added' | 'rejected';

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

export default function Requests() {
  const [view, setView] = useState<View>('pending');
  const { data, error, loading, reload } = useApi<Sub[]>(`/submissions?status=${view}`);
  const { busy, run } = useAction();
  const [, navigate] = useLocation();

  const setStatus = (id: number, status: View, msg: string) =>
    run(() => api(`/submissions/${id}`, { method: 'PATCH', json: { status } }), msg).then((ok) => ok && reload());
  const remove = (s: Sub) => confirm(`Delete the suggestion “${s.title}” for good?`)
    && run(() => api(`/submissions/${s.id}`, { method: 'DELETE' }), 'Suggestion deleted').then((ok) => ok && reload());
  const addAsLink = (s: Sub) => navigate(`/links?${new URLSearchParams({
    new: '1', url: s.url, title: s.title, request: String(s.id), ...(s.categoryId ? { category: String(s.categoryId) } : {}),
  })}`);

  return (
    <div>
      <PageHeader title="Requests" description="Websites suggested by visitors on the Request a site page. Check each one against the public Methodology checklist before adding it." />
      <Tabs value={view} onChange={setView} tabs={[{ id: 'pending', label: 'Pending' }, { id: 'added', label: 'Added' }, { id: 'rejected', label: 'Rejected' }]} />
      <ErrorNote>{error}</ErrorNote>
      {data && data.length === 0 ? (
        <Card><Empty>{view === 'pending' ? 'No suggestions waiting. 🎉' : 'Nothing here yet.'}</Empty></Card>
      ) : (
        <div className={`space-y-3 ${loading ? 'opacity-60' : ''}`}>
          {data?.map((s) => (
            <Card key={s.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {s.title}
                    {s.categoryName ? <Status tone="neutral">{s.categoryIcon} {s.categoryName}</Status> : <Status tone="neutral">No category picked</Status>}
                    {s.existing && <Status tone={s.existing === 'active' ? 'warning' : linkTone[s.existing]}>Already in directory ({s.existing})</Status>}
                  </p>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-muted hover:text-accent">{s.url} ↗</a>
                  {s.note && <p className="mt-2 border-l-2 border-line pl-2 text-[13px] text-secondary">“{s.note}”</p>}
                  <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
                    <span>Suggested {ago(s.createdAt)}</span>
                    {s.contact && <span>Contact: {isEmail(s.contact) ? <a className="text-accent" href={`mailto:${s.contact}`}>{s.contact}</a> : s.contact}</span>}
                    {s.reviewedAt && <span>{view === 'added' ? 'Added' : 'Reviewed'} {ago(s.reviewedAt)}{s.reviewer ? ` by ${s.reviewer}` : ''}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {view === 'pending' ? (
                    <>
                      <Button variant="primary" disabled={busy} onClick={() => addAsLink(s)}>Add as link</Button>
                      <Button disabled={busy} onClick={() => setStatus(s.id, 'added', 'Marked as added')}>Mark added</Button>
                      <Button variant="danger" disabled={busy} onClick={() => setStatus(s.id, 'rejected', 'Rejected')}>Reject</Button>
                    </>
                  ) : (
                    <>
                      <Button disabled={busy} onClick={() => setStatus(s.id, 'pending', 'Moved back to pending')}>Back to pending</Button>
                      <Button variant="danger" disabled={busy} onClick={() => remove(s)}>Delete</Button>
                    </>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
