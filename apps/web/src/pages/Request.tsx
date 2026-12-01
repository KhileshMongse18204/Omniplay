import { use, useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { load, sendSuggestion, type AboutRes } from '../api';
import { useBoot, useCategoryTree } from '../boot';
import { Icon } from '../components/Icon';
import { Check, ContactLinks, PageHero, PageWrap, usePage } from '../components/Page';

// "Suggest a website": the form posts to /v1/submissions and lands in the admin's Requests queue.
// Beside it: what we accept / never list (short version of Methodology) and how site owners reach us.

export default function Request() {
  usePage('Request a site');
  const boot = useBoot();
  const about = use(load<AboutRes>('/v1/about'));
  const canTalk = !!about.contactEmail || boot.social.some((l) => l.platform === 'discord' || l.platform === 'telegram');

  return (
    <PageWrap>
      <PageHero eyebrow="Request a site" icon="plus" title="Suggest a website">
        <p>Know a great site we're missing? Tell us about it. A person checks every suggestion, usually within {about.reviewTime}.</p>
        <p>Safe, working, family-friendly sites only.</p>
      </PageHero>

      <div className="mt-12 grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.35fr_1fr]">
        {about.requestsOpen ? <SuggestForm reviewTime={about.reviewTime} /> : (
          <div className="brut bg-surface p-6 md:p-8">
            <span className="text-4xl" aria-hidden="true">⏸️</span>
            <h2 className="display mt-3 text-3xl">Suggestions are paused</h2>
            <p className="mt-2 text-muted">We're not taking new suggestions right now. Please check back soon{canTalk ? ', or message us:' : '.'}</p>
            <ContactLinks email={about.contactEmail} className="mt-5" />
          </div>
        )}

        <div className="space-y-8">
          <aside aria-labelledby="standards-title" className="brut bg-surface p-5 md:p-6">
            <h2 id="standards-title" className="text-xl font-extrabold">What we look for</h2>
            <ul className="mt-4 space-y-2.5">
              {['Loads over HTTPS', 'Content that actually works', "Ads that don't get in the way", 'Works on phones'].map((x) => <Check key={x} ok>{x}</Check>)}
            </ul>
            <h2 className="mt-6 text-xl font-extrabold">What we never list</h2>
            <ul className="mt-4 space-y-2.5">
              {['Adult content', 'Malware, scams or fake downloads', 'Fake virus alerts and pop-up traps', 'Empty or ad-only pages'].map((x) => <Check key={x} ok={false}>{x}</Check>)}
            </ul>
            <Link href="/methodology" className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold underline">See the full checklist <Icon name="arrow" size={15} /></Link>
          </aside>

          {canTalk && (
            <aside aria-labelledby="owners-title" className="brut bg-surface p-5 md:p-6">
              <h2 id="owners-title" className="text-xl font-extrabold"><span aria-hidden="true">⚡</span> Run the site yourself?</h2>
              <p className="mt-2 text-[15px] text-muted">Site owners can also message us directly, for example when a site moves to a new domain.</p>
              <ContactLinks email={about.contactEmail} className="mt-4" />
            </aside>
          )}
        </div>
      </div>
    </PageWrap>
  );
}

const input = 'w-full border-[2.5px] border-line bg-bg px-3 py-2.5 text-base outline-none placeholder:text-muted/60 focus:border-accent';

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return (
    <label className="block">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-extrabold">{label}{required && <span aria-hidden="true" className="ml-0.5 text-[#ff5a5a]">*</span>}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
      <span className="mt-1.5 block">{children}</span>
    </label>
  );
}

/** https:// added when missing, scheme lower-cased (the API only accepts http(s)://). '' if it can't be a site. */
function cleanUrl(raw: string): string {
  const v = raw.trim();
  const withScheme = /^[a-z]+:\/\//i.test(v) ? v.replace(/^[a-z]+:\/\//i, (s) => s.toLowerCase()) : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') ? withScheme : '';
  } catch {
    return '';
  }
}

type Done = { listed: boolean; title: string; contact: boolean } | null;
const empty = { url: '', title: '', categoryId: '', note: '', contact: '', website: '' };

function SuggestForm({ reviewTime }: { reviewTime: string }) {
  const tree = useCategoryTree();
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState<Done>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (done) heading.current?.focus(); }, [done]); // screen readers hear the result

  const set = (k: keyof typeof empty) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const url = cleanUrl(form.url);
    if (!url) { setError('Please enter the full website address, like https://example.com'); return; }
    if (!form.title.trim()) { setError("Please enter the site's name."); return; }
    setBusy(true);
    setError('');
    try {
      const { listed } = await sendSuggestion({
        url, title: form.title.trim(), categoryId: form.categoryId ? Number(form.categoryId) : null,
        note: form.note.trim(), contact: form.contact.trim(), website: form.website,
      });
      setDone({ listed, title: form.title.trim(), contact: !!form.contact.trim() });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="brut bg-surface p-6 text-center md:p-10" role="status">
        <span className="text-5xl" aria-hidden="true">{done.listed ? '👍' : '🎉'}</span>
        <h2 ref={heading} tabIndex={-1} className="display mt-3 text-3xl outline-none">
          {done.listed ? "Good news: it's already listed" : "Thanks! We've got it"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-muted">
          {done.listed
            ? `${done.title} is already on OmniPlay.`
            : `A person will check the site, usually within ${reviewTime}.${done.contact ? " We'll let you know when it's live." : ''}`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {done.listed
            ? <Link href={`/search?q=${encodeURIComponent(done.title.slice(0, 60))}`} className="btn btn-accent"><Icon name="search" size={18} /> Find it</Link>
            : <button type="button" onClick={() => { setForm(empty); setDone(null); }} className="btn btn-accent"><Icon name="plus" size={18} /> Suggest another</button>}
          <Link href="/" className="btn">Browse sites</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="form-title" className="brut relative bg-surface p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-line/30 pb-4">
        <div>
          <h2 id="form-title" className="text-2xl font-extrabold">Your suggestion</h2>
          <p className="text-sm text-muted">Fields marked <span className="text-[#ff5a5a]">*</span> are required.</p>
        </div>
        <span className="label border-2 border-line px-2 py-1">Reviewed by a person</span>
      </div>

      <div className="mt-5 space-y-5">
        <Field label="Website address" hint="The site's main page" required>
          <input className={input} type="url" inputMode="url" autoComplete="url" required maxLength={500} placeholder="https://example.com"
            value={form.url} onChange={set('url')} onBlur={() => setForm((f) => (f.url.trim() && cleanUrl(f.url) ? { ...f, url: cleanUrl(f.url) } : f))} />
        </Field>
        <Field label="Site name" hint="As it should appear on its card" required>
          <input className={input} required maxLength={120} placeholder="e.g. Free Movie Hub" value={form.title} onChange={set('title')} />
        </Field>
        <Field label="Category" hint="Where it fits best">
          <select className={input} value={form.categoryId} onChange={set('categoryId')}>
            <option value="">Not sure</option>
            {tree.flatMap(({ top, children }) => [
              <option key={top.id} value={top.id}>{top.icon} {top.name}</option>,
              ...children.map((c) => <option key={c.id} value={c.id}>{'   '}{c.icon} {c.name}</option>),
            ])}
          </select>
        </Field>
        <Field label="Why should we add it?" hint="Optional">
          <textarea className={input} rows={4} maxLength={1000} value={form.note} onChange={set('note')}
            placeholder="What makes it good? Fast player, no aggressive pop-ups, huge library…" />
        </Field>
        <Field label="Your email or Discord" hint="Optional">
          <input className={input} maxLength={200} autoComplete="email" value={form.contact} onChange={set('contact')} placeholder="So we can tell you when it's live" />
        </Field>
        <p className="-mt-3 text-xs text-muted">Only used to tell you about this suggestion. Leave it empty to stay anonymous.</p>

        {/* Honeypot: invisible to people and skipped by keyboards; bots that fill every field get ignored. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label>Leave this empty<input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} /></label>
        </div>

        {error && <p role="alert" className="border-l-4 border-[#ff5a5a] bg-surface-2 px-3 py-2 text-sm font-bold">{error}</p>}
        <button type="submit" disabled={busy} className="btn btn-accent w-full justify-center py-4 text-lg disabled:opacity-60">
          {busy ? 'Sending…' : <>Send suggestion <Icon name="arrow" size={20} /></>}
        </button>
      </div>
    </form>
  );
}
