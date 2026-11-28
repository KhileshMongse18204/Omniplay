import { useEffect, useState, type ReactNode } from 'react';
import { api, useApi } from '../api';
import { StoryPreview, VIEW_W, type PreviewData, type PreviewPoster } from '../StoryPreview';
import {
  autoPosterCrop, clampCrop, clampPZoom, coverCrop, ctaText, exportPoster, fitZoom, loadImage, PZOOM_MAX, PZOOM_MIN,
  releaseLabel, STORY_TYPES, upscale, type PosterCrop, type StoryType,
} from '../story';
import { Button, Card, Empty, ErrorNote, Field, Input, Modal, notify, PageHeader, Select, Status, Tabs, Textarea, Toggle, useAction, useDebounced } from '../ui';
import type { Cat } from './Links';

// Stories manager: new movies, games, series… on the directory's websites, shown full-screen on the home page.
// Stories are grouped into rings by top-level category; inside a ring they play in the order shown here.
// The editor has a live phone preview where a new poster is cropped by dragging and zooming.

type State = 'draft' | 'scheduled' | 'live' | 'expired';
type LinkStatus = 'active' | 'draft' | 'hidden' | 'broken';
type Availability = 'out_now' | 'coming_soon';
type Row = {
  id: number; linkId: number; categoryId: number | null; ringId: number; type: StoryType; title: string; description: string;
  availability: Availability; releaseDate: string | null; ctaLabel: string; ctaUrl: string; posterKey: string | null;
  duration: number; status: 'draft' | 'published'; startsAt: string | null; endsAt: string | null; sortOrder: number;
  updatedAt: string; state: State;
  linkTitle: string; linkUrl: string; linkImage: string | null; linkStatus: LinkStatus; linkCategoryId: number;
};
type ListRes = { items: Row[]; mediaUrl: string; uploads: boolean; autoFill: boolean };
type Site = { id: number; title: string; url: string; imageKey: string | null; categoryId: number; status: LinkStatus };

const STATE: Record<State, { label: string; tone: 'good' | 'warning' | 'neutral' | 'serious' }> = {
  live: { label: 'Live', tone: 'good' },
  scheduled: { label: 'Scheduled', tone: 'warning' },
  draft: { label: 'Draft', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'serious' },
};
const TYPES = Object.entries(STORY_TYPES) as [StoryType, (typeof STORY_TYPES)[StoryType]][];

const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** ISO instant → the value a datetime-local input wants (local time, minutes). */
function toLocal(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
function scheduleText(r: Row): string {
  const now = new Date();
  const parts = [];
  if (r.startsAt && new Date(r.startsAt) > now) parts.push(`Starts ${when(r.startsAt)}`);
  if (r.endsAt) parts.push(`${new Date(r.endsAt) > now ? 'Ends' : 'Ended'} ${when(r.endsAt)}`);
  return parts.join(' · ') || 'No end date';
}

export default function Stories() {
  const list = useApi<ListRes>('/stories');
  const cats = useApi<Cat[]>('/categories');
  const [tab, setTab] = useState<'all' | State>('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  useEffect(() => setSelected(new Set()), [list.data]);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);
  const { busy, run } = useAction();

  const items = list.data?.items ?? [];
  const tops = (cats.data ?? []).filter((c) => !c.parentId);
  const term = q.trim().toLowerCase();
  const filtering = tab !== 'all' || !!term;
  const shown = items.filter((r) => (tab === 'all' || r.state === tab) && (!term || `${r.title} ${r.linkTitle}`.toLowerCase().includes(term)));
  // One card per ring, in menu order. `all` keeps the ring's full order for the move buttons.
  const groups = tops
    .map((cat) => ({ cat, rows: shown.filter((r) => r.ringId === cat.id), all: items.filter((r) => r.ringId === cat.id) }))
    .filter((g) => g.rows.length > 0);

  const act = (fn: () => Promise<unknown>, ok?: string) => run(fn, ok).then((done) => { if (done) list.reload(); });
  const bulk = (action: 'publish' | 'unpublish' | 'delete', ok: string) => act(() => api('/stories/bulk', { json: { ids: [...selected], action } }), ok);
  const move = (all: Row[], i: number, dir: -1 | 1) => {
    const ids = all.map((r) => r.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    void act(() => api('/stories/reorder', { json: { ids } }));
  };
  // After a poster upload, wait for the worker's job, then refresh so the new poster shows in the list.
  const [processing, setProcessing] = useState(0);
  const watchPoster = (jobId: string) => {
    setProcessing((k) => k + 1);
    void (async () => {
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const job = await api<{ state: string; error: string | null }>(`/jobs/${jobId}`).catch(() => null);
        if (job?.state === 'failed') { notify(`A poster could not be processed: ${job.error ?? 'unknown error'}`, 'critical'); break; }
        if (!job || job.state === 'completed') break;
      }
      setProcessing((k) => k - 1);
      list.reload();
    })();
  };
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const n = (s: State) => items.filter((r) => r.state === s).length;

  return (
    <div>
      <PageHeader title="Stories"
        description="New movies, games and more on your websites, shown full-screen on the home page. Changes are live within about 2 minutes."
        actions={<Button variant="primary" onClick={() => setEditing('new')}>New story</Button>} />

      {list.data && (
        <Card className="mb-4">
          <Toggle checked={list.data.autoFill} disabled={busy} label="Auto stories: categories without stories show their top sites"
            onChange={(v) => act(() => api('/stories/options', { method: 'PUT', json: { autoFill: v } }), v ? 'Auto stories turned on' : 'Auto stories turned off')} />
          <p className="mt-1 pl-11 text-xs text-muted">Turn this off to show only the stories you add here.</p>
        </Card>
      )}

      <Tabs value={tab} onChange={setTab} tabs={[
        { id: 'all', label: `All (${items.length})` },
        { id: 'live', label: `Live (${n('live')})` },
        { id: 'scheduled', label: `Scheduled (${n('scheduled')})` },
        { id: 'draft', label: `Drafts (${n('draft')})` },
        { id: 'expired', label: `Expired (${n('expired')})` },
      ]} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Input type="search" placeholder="Search stories or websites…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search stories" className="max-w-sm" />
        {filtering && items.length > 0 && <span className="text-xs text-muted">Clear the filters to change the order.</span>}
        {processing > 0 && <span className="text-xs text-secondary">Processing {processing === 1 ? 'a poster' : `${processing} posters`}… (needs the worker running)</span>}
      </div>

      {selected.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-[13px]">
          <b>{selected.size} selected</b>
          <Button disabled={busy} onClick={() => bulk('publish', 'Published')}>Publish</Button>
          <Button disabled={busy} onClick={() => bulk('unpublish', 'Moved to drafts')}>Unpublish</Button>
          <Button variant="danger" disabled={busy} onClick={() => confirm(`Delete ${selected.size} stories? This can't be undone.`) && bulk('delete', 'Deleted')}>Delete</Button>
          <Button variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>
        </div>
      )}

      <ErrorNote>{list.error ?? cats.error}</ErrorNote>
      {list.data && cats.data && (items.length === 0 ? (
        <Card>
          <Empty>
            No stories yet. Announce a new movie, game or series on one of your websites.
            <span className="mt-3 block"><Button variant="primary" onClick={() => setEditing('new')}>Create the first story</Button></span>
          </Empty>
        </Card>
      ) : groups.length === 0 ? <Card><Empty>No stories match these filters.</Empty></Card> : (
        <div className="space-y-4">
          {groups.map(({ cat, rows, all }) => (
            <Card key={cat.id} pad={false}
              title={<span className="flex items-center gap-2"><span aria-hidden="true">{cat.icon}</span>{cat.name}<span className="size-2.5 rounded-full" style={{ background: cat.color }} aria-hidden="true" /></span>}
              actions={<span className="text-xs text-muted">{all.filter((r) => r.state === 'live').length} live · plays top to bottom</span>}>
              <ul className={`divide-y divide-line transition-opacity ${list.loading ? 'opacity-60' : ''}`}>
                {rows.map((r) => {
                  const i = all.indexOf(r);
                  const type = STORY_TYPES[r.type];
                  const release = releaseLabel({ releaseDate: r.releaseDate, comingSoon: r.availability === 'coming_soon' });
                  return (
                    <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-page/60 md:flex-nowrap">
                      <input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                      <Thumb row={r} mediaUrl={list.data!.mediaUrl} color={cat.color} />
                      <div className="min-w-0 flex-1 basis-56">
                        <p className="truncate font-medium">{r.title}</p>
                        <p className="mt-0.5 text-xs text-secondary">
                          {type.icon} {type.label} · <span className={release.soon ? 'font-medium text-accent' : ''}>{release.text}{release.sub ? ` (${release.sub})` : ''}</span> · on {r.linkTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">{scheduleText(r)} · {r.duration}s{r.posterKey ? '' : ' · no poster'}</p>
                        {r.linkStatus !== 'active' && <p className="mt-1"><Status tone="warning">The website is {r.linkStatus}, so this story is hidden</Status></p>}
                      </div>
                      <div className="w-24 shrink-0 md:text-right"><Status tone={STATE[r.state].tone}>{STATE[r.state].label}</Status></div>
                      {!filtering && (
                        <div className="flex shrink-0 flex-col">
                          <Button variant="ghost" className="px-1.5 py-0 text-xs" aria-label={`Move ${r.title} up`} disabled={busy || i === 0} onClick={() => move(all, i, -1)}>▲</Button>
                          <Button variant="ghost" className="px-1.5 py-0 text-xs" aria-label={`Move ${r.title} down`} disabled={busy || i === all.length - 1} onClick={() => move(all, i, 1)}>▼</Button>
                        </div>
                      )}
                      <div className="flex shrink-0 flex-wrap">
                        <Button variant="ghost" onClick={() => setEditing(r)}>Edit</Button>
                        <Button variant="ghost" disabled={busy} className="min-w-[88px]"
                          onClick={() => act(() => api(`/stories/${r.id}`, { method: 'PATCH', json: { status: r.status === 'published' ? 'draft' : 'published' } }), r.status === 'published' ? 'Moved to drafts' : 'Published')}>
                          {r.status === 'published' ? 'Unpublish' : 'Publish'}
                        </Button>
                        <Button variant="ghost" disabled={busy} onClick={() => act(() => api(`/stories/${r.id}/duplicate`, { method: 'POST' }), 'Duplicated as a draft')}>Duplicate</Button>
                        <Button variant="ghost" className="text-critical-text" disabled={busy}
                          onClick={() => confirm(`Delete “${r.title}”?`) && act(() => api(`/stories/${r.id}`, { method: 'DELETE' }), 'Deleted')}>Delete</Button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      ))}

      {editing && cats.data && list.data && (
        <StoryEditor story={editing === 'new' ? null : editing} cats={cats.data} uploads={list.data.uploads} mediaUrl={list.data.mediaUrl}
          onClose={() => setEditing(null)} onSaved={(close) => { if (close) setEditing(null); list.reload(); }} onPoster={watchPoster} />
      )}
    </div>
  );
}

function Thumb({ row, mediaUrl, color }: { row: Row; mediaUrl: string; color: string }) {
  if (row.posterKey && mediaUrl) {
    return <img src={`${mediaUrl}/${row.posterKey}-360.webp`} alt="" loading="lazy" className="h-20 w-[45px] shrink-0 rounded border border-line bg-black object-cover" />;
  }
  return (
    <span aria-hidden="true" className="grid h-20 w-[45px] shrink-0 place-items-center rounded border border-line text-lg"
      style={{ backgroundColor: color, backgroundImage: 'radial-gradient(rgb(0 0 0 / .25) 1px, transparent 1.6px)', backgroundSize: '6px 6px' }}>
      {STORY_TYPES[row.type].icon}
    </span>
  );
}

/** Segmented single choice (radio group). */
function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap overflow-hidden rounded-md border border-line">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={`border-r border-line px-3 py-1.5 text-[13px] last:border-r-0 ${value === o.id ? 'bg-ink text-white' : 'bg-surface hover:bg-page'}`}>{o.label}</button>
      ))}
    </div>
  );
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="space-y-3 border-t border-line pt-3 first:border-t-0 first:pt-0">
    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{title}</h3>
    {children}
  </section>
);

type EditorProps = {
  story: Row | null; cats: Cat[]; uploads: boolean; mediaUrl: string;
  onClose: () => void; onSaved: (close: boolean) => void; onPoster: (jobId: string) => void;
};

function StoryEditor({ story, cats, uploads, mediaUrl, onClose, onSaved, onPoster }: EditorProps) {
  const tops = cats.filter((c) => !c.parentId);
  const [site, setSite] = useState<Site | null>(story && {
    id: story.linkId, title: story.linkTitle, url: story.linkUrl, imageKey: story.linkImage, categoryId: story.linkCategoryId, status: story.linkStatus,
  });
  const [form, setForm] = useState({
    categoryId: story?.categoryId ?? null as number | null,
    type: story?.type ?? ('movie' as StoryType),
    title: story?.title ?? '',
    description: story?.description ?? '',
    availability: story?.availability ?? ('out_now' as Availability),
    releaseDate: story?.releaseDate ?? '',
    ctaLabel: story?.ctaLabel ?? '',
    ctaUrl: story?.ctaUrl ?? '',
    duration: story?.duration ?? 7,
    status: story?.status ?? ('published' as 'draft' | 'published'),
    startsAt: toLocal(story?.startsAt),
    endsAt: toLocal(story?.endsAt),
  });
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  // A newly picked poster being cropped in the preview; it's uploaded (as the cropped 1080×1920 JPEG) on Save.
  const [poster, setPoster] = useState<{ img: HTMLImageElement; crop: PosterCrop } | null>(null);
  const [removePoster, setRemovePoster] = useState(false);
  const [hideText, setHideText] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) return setError('That file is not an image. Use a JPG, PNG, WebP or AVIF.');
    if (file.size > 25 * 1024 * 1024) return setError('That image is over 25 MB. Use a smaller file.');
    try {
      const img = await loadImage(file);
      setPoster({ img, crop: autoPosterCrop(img) });
      setRemovePoster(false);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  /** Crop changes as updaters, so quick drags/wheel ticks between renders never work from a stale crop. */
  const crop = (next: PosterCrop | ((c: PosterCrop) => PosterCrop)) =>
    setPoster((p) => (p ? { ...p, crop: clampCrop(p.img, typeof next === 'function' ? next(p.crop) : next) } : p));
  // Paste a poster straight from the clipboard (e.g. "Copy image" on a trailer page).
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) { e.preventDefault(); void pick(file); }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const siteCat = site ? cats.find((c) => c.id === site.categoryId) : undefined;
  const siteRing = siteCat?.parentId ? cats.find((c) => c.id === siteCat.parentId) : siteCat;
  const ring = form.categoryId ? tops.find((t) => t.id === form.categoryId) : siteRing;
  const today = toLocal(new Date().toISOString()).slice(0, 10);
  const futureOutNow = form.availability === 'out_now' && !!form.releaseDate && form.releaseDate > today;

  const data: PreviewData = {
    type: form.type, title: form.title, description: form.description,
    releaseDate: form.releaseDate || null, comingSoon: form.availability === 'coming_soon',
    cta: ctaText({ cta: form.ctaLabel.trim(), type: form.type, siteTitle: site?.title ?? 'the site' }),
    siteTitle: site?.title ?? '', siteHost: site ? hostOf(site.url) : '',
    siteLogo: site?.imageKey && mediaUrl ? `${mediaUrl}/${site.imageKey}-256.webp` : null,
    ringName: ring?.name ?? 'Category', ringIcon: ring?.icon ?? '✨', ringColor: ring?.color ?? '#b6ff3b', duration: form.duration,
  };
  const preview: PreviewPoster = poster ? { kind: 'edit', img: poster.img, crop: poster.crop, onCrop: crop }
    : story?.posterKey && !removePoster && mediaUrl ? { kind: 'url', url: `${mediaUrl}/${story.posterKey}-720.webp` } : null;

  const endIn = (days: number) => {
    const base = form.startsAt ? new Date(form.startsAt) : new Date();
    base.setDate(base.getDate() + days);
    set('endsAt', toLocal(base.toISOString()));
  };

  const save = async (another: boolean) => {
    setError('');
    if (!site) return setError('Pick the website this story is about.');
    if (!form.title.trim()) return setError('Give the story a title.');
    if (form.ctaUrl.trim() && !/^https?:\/\//i.test(form.ctaUrl.trim())) return setError('The button link must start with http:// or https://');
    const iso = (v: string) => (v ? new Date(v).toISOString() : null);
    const body = {
      linkId: site.id, categoryId: form.categoryId, type: form.type, title: form.title, description: form.description,
      availability: form.availability, releaseDate: form.releaseDate || null, ctaLabel: form.ctaLabel, ctaUrl: form.ctaUrl,
      duration: form.duration, status: form.status, startsAt: iso(form.startsAt), endsAt: iso(form.endsAt),
    };
    setSaving(true);
    try {
      const id = story ? story.id : (await api<{ id: number }>('/stories', { json: body })).id;
      if (story) await api(`/stories/${id}`, { method: 'PATCH', json: body });
      // Raw bytes, not multipart: the cropped poster goes to storage and the worker encodes the variants.
      if (poster) onPoster((await api<{ jobId: string }>(`/stories/${id}/poster`, { method: 'PUT', body: await exportPoster(poster.img, poster.crop), type: 'image/jpeg' })).jobId);
      else if (removePoster && story?.posterKey) await api(`/stories/${id}/poster`, { method: 'DELETE' });
      notify(poster ? 'Saved. The poster is processing and appears in a few seconds' : 'Saved');
      if (another) {
        // Same website, type and settings; a fresh title, text and poster.
        setForm((f) => ({ ...f, title: '', description: '', releaseDate: '', ctaLabel: '', ctaUrl: '' }));
        setPoster(null);
        setFileKey((k) => k + 1);
      }
      onSaved(!another);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const soft = poster && upscale(poster.img, poster.crop) > 1.6;
  const covers = !poster || poster.crop.zoom >= 1;

  return (
    <Modal title={story ? `Edit “${story.title}”` : 'New story'} onClose={onClose} xl
      footer={(
        <>
          <Button onClick={onClose}>Cancel</Button>
          {!story && <Button disabled={saving} onClick={() => save(true)}>Save & add another</Button>}
          <Button variant="primary" disabled={saving} onClick={() => save(false)}>
            {saving ? 'Saving…' : form.status === 'published' ? (story ? 'Save' : 'Publish') : 'Save draft'}
          </Button>
        </>
      )}>
      <div className="grid gap-6 md:grid-cols-[auto_1fr]">
        {/* Left: the live preview and the poster tools under it. */}
        <div className="space-y-3 md:sticky md:top-0 md:self-start" style={{ width: VIEW_W }}>
          <div onDragOver={(e) => { e.preventDefault(); setDragOver(true); }} onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); void pick(e.dataTransfer.files[0]); }}
            className={`rounded-[18px] p-[5px] ${dragOver ? 'bg-accent/30 outline-2 outline-dashed outline-accent' : ''}`}>
            <StoryPreview data={data} poster={preview} hideText={hideText} />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Toggle checked={hideText} onChange={setHideText} label="Hide text" />
            <span className="text-xs text-muted">{form.duration}s on screen</span>
          </div>

          <div className="rounded-md border border-line bg-page p-3">
            <span className="mb-1.5 block text-xs font-medium text-secondary">Poster</span>
            {!uploads ? <p className="text-xs text-muted">Uploads need Cloudflare R2 (set the R2_* variables). Stories show the website's logo meanwhile.</p> : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center rounded-md border border-line bg-surface px-3 py-1.5 text-[13px] font-medium hover:bg-[#f1f1ee]">
                    {preview ? 'Replace image' : 'Upload image'}
                    <input key={fileKey} type="file" accept="image/png,image/jpeg,image/webp,image/avif" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
                  </label>
                  {poster && <Button variant="ghost" onClick={() => { setPoster(null); setFileKey((k) => k + 1); }}>Discard</Button>}
                  {!poster && story?.posterKey && !removePoster && <Button variant="ghost" onClick={() => setRemovePoster(true)}>Remove poster</Button>}
                  {removePoster && <Button variant="ghost" onClick={() => setRemovePoster(false)}>Undo remove</Button>}
                </div>
                {!poster && <p className="text-xs text-muted">Or drop an image on the phone, or paste one (Ctrl+V). Tall 9:16 art looks best; wide images work too.</p>}
                {poster && (
                  <>
                    <p className="text-xs text-muted">Drag the image in the phone to move it, and scroll to zoom.</p>
                    <label className="block">
                      <span className="mb-1 flex justify-between text-xs font-medium text-secondary"><span>Zoom</span><span className="font-mono">{Math.round(poster.crop.zoom * 100)}%</span></span>
                      <input type="range" min={PZOOM_MIN * 100} max={PZOOM_MAX * 100} step={1} value={Math.round(poster.crop.zoom * 100)}
                        onChange={(e) => crop({ ...poster.crop, zoom: clampPZoom(Number(e.target.value) / 100) })} className="w-full accent-accent" />
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      <Button onClick={() => crop(coverCrop(poster.crop.bg))} title="Fill the whole screen (edges may be cropped)">Fill screen</Button>
                      <Button onClick={() => crop({ ...poster.crop, zoom: fitZoom(poster.img), dx: 0, dy: 0 })} title="Show the whole image">Whole image</Button>
                      <Button onClick={() => crop({ ...poster.crop, dx: 0, dy: 0 })}>Centre</Button>
                    </div>
                    {!covers && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-secondary">Background</span>
                        {[{ v: 'blur', label: 'Blurred image', bg: 'linear-gradient(135deg,#8a8a8a,#d8d8d8)' }, { v: '#000000', label: 'Black', bg: '#000' }, { v: '#ffffff', label: 'White', bg: '#fff' }].map((b) => (
                          <button key={b.v} type="button" title={b.label} aria-label={b.label} aria-pressed={poster.crop.bg === b.v} onClick={() => crop({ ...poster.crop, bg: b.v })}
                            className={`size-7 rounded-md border ${poster.crop.bg === b.v ? 'border-accent ring-2 ring-accent/40' : 'border-line'}`} style={{ background: b.bg }} />
                        ))}
                        <input type="color" aria-label="Custom background colour" value={poster.crop.bg.startsWith('#') ? poster.crop.bg : '#000000'}
                          onChange={(e) => crop({ ...poster.crop, bg: e.target.value })} className="h-7 w-9 rounded-md border border-line bg-surface" />
                      </div>
                    )}
                    {soft && <p className="text-xs text-[#8a5a00]">This image is small for a full-screen story, so it may look soft. A larger image (1080×1920 or more) will be sharper.</p>}
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: the story itself. */}
        <div className="min-w-0 space-y-4">
          <Section title="Website">
            <SitePicker site={site} mediaUrl={mediaUrl} onPick={setSite} />
          </Section>

          <Section title="Release">
            <div role="radiogroup" aria-label="Type" className="flex flex-wrap gap-1.5">
              {TYPES.map(([id, t]) => (
                <button key={id} type="button" role="radio" aria-checked={form.type === id} onClick={() => set('type', id)}
                  className={`rounded-full border px-3 py-1 text-[13px] ${form.type === id ? 'border-ink bg-ink text-white' : 'border-line bg-surface hover:bg-page'}`}>
                  <span aria-hidden="true">{t.icon}</span> {t.label}
                </button>
              ))}
            </div>
            <Field label={`Title (${form.title.length}/120)`}>
              <Input value={form.title} maxLength={120} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Night Harbor: Season 2" autoFocus={!!story} />
            </Field>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <span className="mb-1 block text-xs font-medium text-secondary">Availability</span>
                <Choice label="Availability" value={form.availability} onChange={(v) => set('availability', v)}
                  options={[{ id: 'out_now', label: 'Out now' }, { id: 'coming_soon', label: 'Coming soon' }]} />
              </div>
              <Field label={form.availability === 'coming_soon' ? 'Release date (optional)' : 'Released on (optional)'} className="w-44">
                <Input type="date" value={form.releaseDate} onChange={(e) => set('releaseDate', e.target.value)} />
              </Field>
              {form.releaseDate && <Button variant="ghost" onClick={() => set('releaseDate', '')}>Clear date</Button>}
            </div>
            <p className="text-xs text-muted">
              {futureOutNow ? 'This date is in the future, so the story shows “Coming …” until then.'
                : form.availability === 'coming_soon' ? 'With a date, the badge counts down (“in 5 days”) and switches to “Out now” on the day, by itself.'
                  : 'The badge reads “Out now”.'}
            </p>
            <Field label={`Short description (${form.description.length}/280)`}>
              <Textarea rows={3} maxLength={280} value={form.description} onChange={(e) => set('description', e.target.value)}
                placeholder="One or two lines: what it is and why it's worth a look." />
            </Field>
          </Section>

          <Section title="Button">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Button text" hint="Leave empty for the automatic text.">
                <Input value={form.ctaLabel} maxLength={40} onChange={(e) => set('ctaLabel', e.target.value)}
                  placeholder={ctaText({ cta: '', type: form.type, siteTitle: site?.title ?? 'the site' })} />
              </Field>
              <Field label="Button link" hint="A direct page for this release. Empty = the website's home page.">
                <Input type="url" value={form.ctaUrl} onChange={(e) => set('ctaUrl', e.target.value)} placeholder={site?.url ?? 'https://'} />
              </Field>
            </div>
          </Section>

          <Section title="Publishing">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <span className="mb-1 block text-xs font-medium text-secondary">Status</span>
                <Choice label="Status" value={form.status} onChange={(v) => set('status', v)}
                  options={[{ id: 'published', label: 'Published' }, { id: 'draft', label: 'Draft' }]} />
              </div>
              <Field label="Show in ring" className="min-w-48 flex-1">
                <Select value={form.categoryId ?? ''} onChange={(e) => set('categoryId', e.target.value ? Number(e.target.value) : null)}>
                  <option value="">{siteRing ? `${siteRing.icon} ${siteRing.name} (the website's category)` : "The website's category"}</option>
                  {tops.filter((t) => t.id !== siteRing?.id).map((t) => <option key={t.id} value={t.id}>{t.icon} {t.name}</option>)}
                </Select>
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Start (optional)" hint="Empty = as soon as it's published.">
                <Input type="datetime-local" value={form.startsAt} onChange={(e) => set('startsAt', e.target.value)} />
              </Field>
              <Field label="End (optional)" hint="It leaves the site at this time. Empty = never.">
                <Input type="datetime-local" value={form.endsAt} onChange={(e) => set('endsAt', e.target.value)} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-secondary">
              End after:
              <Button className="px-2 py-0.5 text-xs" onClick={() => endIn(7)}>1 week</Button>
              <Button className="px-2 py-0.5 text-xs" onClick={() => endIn(14)}>2 weeks</Button>
              <Button className="px-2 py-0.5 text-xs" onClick={() => endIn(30)}>1 month</Button>
              <Button className="px-2 py-0.5 text-xs" onClick={() => set('endsAt', '')}>No end</Button>
            </div>
            <label className="block max-w-sm">
              <span className="mb-1 flex justify-between text-xs font-medium text-secondary"><span>Time on screen</span><span className="font-mono">{form.duration} s</span></span>
              <input type="range" min={3} max={20} step={1} value={form.duration} onChange={(e) => set('duration', Number(e.target.value))} className="w-full accent-accent" />
            </label>
          </Section>

          {error && <ErrorNote>{error}</ErrorNote>}
        </div>
      </div>
    </Modal>
  );
}

/** Search the directory and pick the website a story belongs to. */
function SitePicker({ site, mediaUrl, onPick }: { site: Site | null; mediaUrl: string; onPick: (s: Site) => void }) {
  const [open, setOpen] = useState(!site);
  const [q, setQ] = useState('');
  const term = useDebounced(q.trim(), 250);
  const res = useApi<{ items: Site[] }>(open ? `/links?sort=popular&page=1${term ? `&q=${encodeURIComponent(term)}` : ''}` : null);
  const logo = (s: Site, cls: string) => s.imageKey && mediaUrl
    ? <img src={`${mediaUrl}/${s.imageKey}-128.webp`} alt="" className={`${cls} shrink-0 rounded border border-line bg-white object-contain`} />
    : <span className={`${cls} grid shrink-0 place-items-center rounded border border-line bg-page text-[10px] text-muted`}>—</span>;

  if (site && !open) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-line p-2">
        {logo(site, 'size-10')}
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{site.title}</p>
          <p className="truncate text-xs text-muted">{hostOf(site.url)}</p>
          {site.status !== 'active' && <p className="mt-1"><Status tone="warning">This website is {site.status}: its stories stay hidden until it's active</Status></p>}
        </div>
        <Button variant="ghost" onClick={() => setOpen(true)}>Change</Button>
      </div>
    );
  }
  const items = res.data?.items.slice(0, 8) ?? [];
  return (
    <div>
      <div className="flex gap-2">
        <Input type="search" autoFocus placeholder="Search your websites by name or domain…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search websites" />
        {site && <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>}
      </div>
      <ul className={`mt-1.5 max-h-60 divide-y divide-line overflow-auto rounded-md border border-line transition-opacity ${res.loading ? 'opacity-60' : ''}`}>
        {items.map((s) => (
          <li key={s.id}>
            <button type="button" onClick={() => { onPick(s); setOpen(false); }} className="flex w-full items-center gap-2.5 px-2.5 py-1.5 text-left hover:bg-page">
              {logo(s, 'size-8')}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium">{s.title}</span>
                <span className="block truncate text-xs text-muted">{hostOf(s.url)}</span>
              </span>
              {s.status !== 'active' && <Status tone="neutral">{s.status}</Status>}
            </button>
          </li>
        ))}
        {res.data && items.length === 0 && <li className="px-3 py-2 text-xs text-muted">No websites match “{term}”.</li>}
        {res.error && <li className="px-3 py-2 text-xs text-critical-text">{res.error}</li>}
      </ul>
    </div>
  );
}
