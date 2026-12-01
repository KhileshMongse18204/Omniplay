import { useEffect, useState } from 'react';
import { useApi } from '../api';
import { listOps, RowActions, Section, urlOk, useGroup, type Obj } from '../settings-form';
import { Button, Card, Empty, ErrorNote, Field, Input, PageHeader, Select, Status, Table, Tabs, Td, Textarea, Toggle } from '../ui';

// Owner-only editor for the public /support page (the `support` settings group): payment details, amount
// tiles, the Top Donors wall and the page copy. One draft for the whole page, saved with one button.
// Donors pay the owner directly (UPI, crypto, payment link, bank), so donors are added here by hand.

type Currency = 'INR' | 'USD';
type MethodType = 'upi' | 'crypto' | 'link' | 'bank';
type Method = {
  type: MethodType; label: string; currency: Currency | 'any'; enabled: boolean;
  upiId: string; payeeName: string; network: string; address: string; url: string; details: string; note: string;
};
type Tier = { amount: number; emoji: string; note: string };
type Donor = { name: string; amount: number; currency: Currency; method: string; date: string; featured: boolean; verified: boolean; visible: boolean };
type Reason = { emoji: string; title: string; text: string };
type Faq = { q: string; a: string };
type Draft = { d: Obj; set: (path: string, value: unknown) => void };

const CURRENCIES: Currency[] = ['INR', 'USD'];
const SYMBOL: Record<Currency, string> = { INR: '₹', USD: '$' };
const MAX = { tiers: 6, methods: 12, donors: 500, reasons: 8, faq: 20, amount: 10_000_000 }; // = API limits
// Same patterns as apps/api/src/routes/admin/settings.ts, so mistakes show up before Save.
const UPI_RE = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/;
const ADDRESS_RE = /^[a-zA-Z0-9:._-]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TYPES: Record<MethodType, { name: string; label: string; currency: Currency | 'any'; needs: string }> = {
  upi: { name: 'UPI', label: 'UPI', currency: 'INR', needs: 'a UPI ID' },
  crypto: { name: 'Crypto wallet', label: 'USDT (TRC20)', currency: 'USD', needs: 'a wallet address' },
  link: { name: 'Payment link', label: 'PayPal', currency: 'USD', needs: 'a URL' },
  bank: { name: 'Bank transfer', label: 'Bank transfer', currency: 'INR', needs: 'bank details' },
};
const blankMethod = (type: MethodType): Method => ({
  type, label: TYPES[type].label, currency: TYPES[type].currency, enabled: true,
  upiId: '', payeeName: '', network: type === 'crypto' ? 'TRC20' : '', address: '', url: '', details: '', note: '',
});

function methodError(m: Method): string {
  if (m.type === 'upi' && m.upiId && !UPI_RE.test(m.upiId)) return 'The UPI ID should look like yourname@bank.';
  if (m.type === 'crypto' && m.address && !ADDRESS_RE.test(m.address)) return 'A wallet address can only contain letters, digits and : . _ -';
  if (m.type === 'link' && m.url && !urlOk(m.url)) return 'The URL must start with https://';
  return '';
}
/** Same rule as the API (methodReady): switched on and the payable field filled in. */
const ready = (m: Method) => m.enabled && !methodError(m) && !!(
  m.type === 'upi' ? m.upiId : m.type === 'crypto' ? m.address : m.type === 'link' ? m.url : m.details.trim());
const takes = (m: Method, c: Currency) => (m.currency === c || m.currency === 'any') && (m.type !== 'upi' || c === 'INR');
const amountOk = (n: number) => n >= 1 && n <= MAX.amount;

function problems(d: Obj): string[] {
  const out: string[] = [];
  (d.methods as Method[]).forEach((m, i) => { const e = methodError(m); if (e) out.push(`Payment method ${i + 1}: ${e}`); });
  if (d.contactEmail && !EMAIL_RE.test(d.contactEmail)) out.push('The contact email looks wrong.');
  for (const c of CURRENCIES) {
    (d.currencies[c].tiers as Tier[]).forEach((t, i) => { if (!amountOk(t.amount)) out.push(`${c} amount ${i + 1} must be between 1 and ${MAX.amount.toLocaleString()}.`); });
  }
  (d.donors as Donor[]).forEach((x, i) => { if (!amountOk(x.amount)) out.push(`Donor ${i + 1} (${x.name || 'Anonymous'}): enter the amount.`); });
  return out;
}

type TabId = 'methods' | 'amounts' | 'donors' | 'content';

export default function Support() {
  const { data, error } = useApi<Obj>('/settings');
  const [all, setAll] = useState<Obj | null>(null);
  useEffect(() => setAll(data), [data]);
  const { draft: d, set, save, busy } = useGroup(all, 'support', (v) => setAll((a) => ({ ...a, support: v })));
  const [tab, setTab] = useState<TabId>('methods');
  const dirty = !!all && !!d && JSON.stringify(d) !== JSON.stringify(all.support);
  const issues = d ? problems(d) : [];
  const site = String(all?.seo?.siteUrl ?? '').replace(/\/$/, '');

  // Reloading or closing the tab with unsaved edits asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <div>
      <PageHeader title="Support page" description="Donations page: payment details, amounts, the donors wall and FAQ. Visitors see saved changes within about a minute."
        actions={<>
          {dirty && <Status tone="warning">Unsaved changes</Status>}
          {site && <a className="text-xs text-accent" href={`${site}/support`} target="_blank" rel="noreferrer">View page ↗</a>}
          <Button variant="primary" disabled={!dirty || busy || issues.length > 0} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</Button>
        </>} />
      <ErrorNote>{error}</ErrorNote>
      {d && (
        <>
          <Overview d={d} set={set} />
          {issues.length > 0 && <div className="mb-4"><ErrorNote>{issues.map((x) => <span key={x} className="block">{x}</span>)}</ErrorNote></div>}
          <Tabs value={tab} onChange={setTab} tabs={[
            { id: 'methods', label: 'Payment methods' }, { id: 'amounts', label: 'Page & amounts' },
            { id: 'donors', label: `Donors (${d.donors.length})` }, { id: 'content', label: 'Why support & FAQ' },
          ]} />
          {tab === 'methods' && <MethodsTab d={d} set={set} />}
          {tab === 'amounts' && <AmountsTab d={d} set={set} />}
          {tab === 'donors' && <DonorsTab d={d} set={set} />}
          {tab === 'content' && <ContentTab d={d} set={set} />}
        </>
      )}
    </div>
  );
}

function Overview({ d, set }: Draft) {
  const methods: Method[] = d.methods;
  const shown = (d.donors as Donor[]).filter((x) => x.visible).length;
  return (
    <Card className="mb-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Toggle checked={d.enabled} onChange={(v) => set('enabled', v)} label="Support page is on (nav link, /support, hero Donate tile)" />
        {d.enabled && CURRENCIES.filter((c) => d.currencies[c].enabled).map((c) => {
          const n = methods.filter((m) => ready(m) && takes(m, c)).length;
          return (
            <Status key={c} tone={n ? 'good' : 'warning'}>
              {n ? `${n} ${c} payment method${n > 1 ? 's' : ''} live` : `No ${c} payment method yet: Donate is disabled for ${c}`}
            </Status>
          );
        })}
        <Status tone="neutral">{shown} donor{shown === 1 ? '' : 's'} on the wall</Status>
      </div>
    </Card>
  );
}

function MethodsTab({ d, set }: Draft) {
  const rows: Method[] = d.methods;
  const ops = listOps(rows, (next) => set('methods', next));
  return (
    <>
      <p className="mb-3 text-[13px] text-secondary">
        Donors pay you directly with these: nothing passes through OmniPlay. A method appears on the page once it's switched on and
        its main field is filled in. When several fit the chosen currency, donors pick one in the payment dialog (in this order).
      </p>
      {rows.length === 0 && <Card className="mb-4"><Empty>No payment methods yet. Add one below.</Empty></Card>}
      {rows.map((m, i) => <MethodCard key={i} m={m} i={i} count={rows.length} ops={ops} />)}
      <div className="flex flex-wrap gap-2">
        {(Object.keys(TYPES) as MethodType[]).map((t) => (
          <Button key={t} disabled={rows.length >= MAX.methods} onClick={() => ops.add(blankMethod(t))}>+ {TYPES[t].name}</Button>
        ))}
      </div>
    </>
  );
}

function MethodCard({ m, i, count, ops }: { m: Method; i: number; count: number; ops: ReturnType<typeof listOps<Method>> }) {
  const err = methodError(m);
  const edit = (patch: Partial<Method>) => ops.edit(i, patch);
  const changeType = (type: MethodType) => edit({
    type,
    label: !m.label || m.label === TYPES[m.type].label ? TYPES[type].label : m.label,
    currency: type === 'upi' ? 'INR' : m.currency,
    network: type === 'crypto' && !m.network ? 'TRC20' : m.network,
  });
  const status = !m.enabled ? <Status tone="neutral">Off</Status>
    : err ? <Status tone="critical">Needs a fix</Status>
    : ready(m) ? <Status tone="good">Live</Status>
    : <Status tone="warning">Hidden until {TYPES[m.type].needs} is filled in</Status>;
  const n = `payment method ${i + 1}`;

  return (
    <Card className="mb-4" title={<span className="flex flex-wrap items-center gap-2">{i + 1}. {m.label || TYPES[m.type].name} {status}</span>}
      actions={<RowActions i={i} count={count} name={n} ops={ops} />}>
      <div className="grid gap-3 md:grid-cols-4">
        <Field label="Type">
          <Select value={m.type} onChange={(e) => changeType(e.target.value as MethodType)}>
            {(Object.keys(TYPES) as MethodType[]).map((t) => <option key={t} value={t}>{TYPES[t].name}</option>)}
          </Select>
        </Field>
        <Field label="Name on the page"><Input value={m.label} maxLength={40} onChange={(e) => edit({ label: e.target.value })} placeholder={TYPES[m.type].label} /></Field>
        <Field label="Currency" hint={m.type === 'upi' ? 'UPI only takes rupees.' : undefined}>
          <Select value={m.currency} disabled={m.type === 'upi'} onChange={(e) => edit({ currency: e.target.value as Method['currency'] })}>
            <option value="INR">INR (₹)</option>
            <option value="USD">USD ($)</option>
            <option value="any">Both</option>
          </Select>
        </Field>
        <div className="self-end pb-1.5"><Toggle checked={m.enabled} onChange={(v) => edit({ enabled: v })} label="Show on the page" /></div>

        {m.type === 'upi' && (
          <>
            <Field label="UPI ID" className="md:col-span-2" hint="Donors' apps pay this ID; the QR code and app button are generated from it, with the amount filled in.">
              <Input className="font-mono" value={m.upiId} maxLength={100} placeholder="yourname@okaxis" aria-invalid={!!err}
                onChange={(e) => edit({ upiId: e.target.value.trim() })} />
            </Field>
            <Field label="Payee name" className="md:col-span-2" hint="Shown in the donor's UPI app.">
              <Input value={m.payeeName} maxLength={60} onChange={(e) => edit({ payeeName: e.target.value })} />
            </Field>
          </>
        )}
        {m.type === 'crypto' && (
          <>
            <Field label="Network"><Input value={m.network} maxLength={40} placeholder="TRC20, ERC20, Bitcoin…" onChange={(e) => edit({ network: e.target.value })} /></Field>
            <Field label="Wallet address" className="md:col-span-3" hint="Double-check it: crypto sent to a wrong address can't be recovered.">
              <Input className="font-mono" value={m.address} maxLength={200} aria-invalid={!!err} onChange={(e) => edit({ address: e.target.value.trim() })} />
            </Field>
          </>
        )}
        {m.type === 'link' && (
          <Field label="Payment URL" className="md:col-span-4" hint={<>PayPal.me, Ko-fi, Buy Me a Coffee, Patreon… Put <code className="font-mono">{'{amount}'}</code> where the amount goes to pre-fill it, e.g. https://paypal.me/yourname/{'{amount}'}USD</>}>
            <Input value={m.url} maxLength={500} placeholder="https://ko-fi.com/yourname" aria-invalid={!!err} onChange={(e) => edit({ url: e.target.value.trim() })} />
          </Field>
        )}
        {m.type === 'bank' && (
          <Field label="Bank details" className="md:col-span-4" hint="Account name, number, IFSC / SWIFT… Shown exactly as typed, with a Copy button.">
            <Textarea rows={4} className="font-mono text-xs" value={m.details} maxLength={1000} onChange={(e) => edit({ details: e.target.value })} />
          </Field>
        )}
        <Field label="Note for donors (optional)" className="md:col-span-4">
          <Input value={m.note} maxLength={200} placeholder={m.type === 'crypto' ? 'e.g. Send only USDT on the TRON network.' : ''} onChange={(e) => edit({ note: e.target.value })} />
        </Field>
      </div>
      {err && <p className="mt-2 text-xs text-critical-text">{err}</p>}
    </Card>
  );
}

function AmountsTab({ d, set }: Draft) {
  return (
    <>
      <Section title="Page text">
        <Field label="Headline" className="md:col-span-2" hint="The last word gets the highlight block."><Input value={d.title} maxLength={80} onChange={(e) => set('title', e.target.value)} /></Field>
        <Field label="Intro" className="md:col-span-2"><Textarea rows={3} maxLength={500} value={d.intro} onChange={(e) => set('intro', e.target.value)} /></Field>
        <Field label="Thank-you message" className="md:col-span-2" hint="Shown under the payment details. Tell donors how to get listed.">
          <Textarea rows={2} maxLength={500} value={d.thanks} onChange={(e) => set('thanks', e.target.value)} />
        </Field>
        <Field label="Contact email (optional)" hint="Adds an Email card, and is the 'ask us' link when there's no Discord or Telegram link.">
          <Input type="email" value={d.contactEmail} maxLength={200} onChange={(e) => set('contactEmail', e.target.value.trim())} placeholder="support@example.com" />
        </Field>
        <Field label="Currency selected first">
          <Select value={d.defaultCurrency} onChange={(e) => set('defaultCurrency', e.target.value)}>
            {CURRENCIES.map((c) => <option key={c} value={c}>{SYMBOL[c]} {c}</option>)}
          </Select>
        </Field>
      </Section>
      {CURRENCIES.map((c) => <CurrencyCard key={c} code={c} cfg={d.currencies[c]} set={(path, v) => set(`currencies.${c}.${path}`, v)} />)}
    </>
  );
}

function CurrencyCard({ code, cfg, set }: { code: Currency; cfg: Obj; set: (path: string, value: unknown) => void }) {
  const tiers: Tier[] = cfg.tiers;
  const ops = listOps(tiers, (next) => set('tiers', next));
  const next = tiers.length ? tiers[tiers.length - 1].amount * 2 : code === 'INR' ? 100 : 5;
  return (
    <Card title={`${SYMBOL[code]} ${code} amounts`} className="mb-4" actions={<Toggle checked={cfg.enabled} onChange={(v) => set('enabled', v)} label={`Offer ${code}`} />}>
      {!cfg.enabled ? <p className="text-[13px] text-muted">Visitors won't see a {code} option.</p> : (
        <>
          {tiers.length ? (
            <Table head={['Emoji', `Amount (${code})`, 'Caption', '']}>
              {tiers.map((t, i) => (
                <tr key={i}>
                  <Td><Input className="w-16 text-center" value={t.emoji} maxLength={16} aria-label={`${code} amount ${i + 1} emoji`} onChange={(e) => ops.edit(i, { emoji: e.target.value })} /></Td>
                  <Td>
                    <Input type="number" min={1} max={MAX.amount} className="w-32" value={t.amount || ''} aria-label={`${code} amount ${i + 1}`} aria-invalid={!amountOk(t.amount)}
                      onChange={(e) => ops.edit(i, { amount: Number(e.target.value) })} />
                  </Td>
                  <Td className="w-full"><Input value={t.note} maxLength={60} aria-label={`${code} amount ${i + 1} caption`} placeholder="A coffee for the team" onChange={(e) => ops.edit(i, { note: e.target.value })} /></Td>
                  <Td><RowActions i={i} count={tiers.length} name={`${code} amount ${i + 1}`} ops={ops} /></Td>
                </tr>
              ))}
            </Table>
          ) : <Empty>No preset amounts{cfg.custom ? ': visitors type their own.' : '.'}</Empty>}
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-3">
            <Button disabled={tiers.length >= MAX.tiers} onClick={() => ops.add({ amount: Math.min(next, MAX.amount), emoji: '💖', note: '' })}>+ Add amount</Button>
            <Toggle checked={cfg.custom} onChange={(v) => set('custom', v)} label="Also offer a “Custom” amount tile" />
            <span className="text-xs text-muted">The third tile starts selected.</span>
          </div>
        </>
      )}
    </Card>
  );
}

function DonorsTab({ d, set }: Draft) {
  const rows: Donor[] = d.donors;
  const ops = listOps(rows, (next) => set('donors', next));
  const suggestions = [...new Set([...(d.methods as Method[]).map((m) => m.label), 'UPI', 'Crypto', 'PayPal', 'Bank transfer'].filter(Boolean))];
  const add = () => ops.add({
    name: '', amount: 0, currency: d.defaultCurrency, method: suggestions[0] ?? '', date: new Date().toISOString().slice(0, 10),
    featured: false, verified: true, visible: true,
  }, true);

  return (
    <Card title="Top donors (Hall of Fame)" actions={<Button variant="primary" disabled={rows.length >= MAX.donors} onClick={add}>+ Add donor</Button>}>
      <p className="mb-3 text-[13px] text-secondary">
        Shown on the page in this order; new donors go to the top. Leave the name empty to show “Anonymous”. Add someone only after
        you've confirmed their payment arrived (match the transaction ID they send you).
      </p>
      {rows.length === 0 ? <Empty>No donors yet.</Empty> : (
        <Table head={['Name', 'Amount', 'Currency', 'Paid with', 'Date', 'Badges', 'Visible', '']}>
          {rows.map((x, i) => {
            const n = `donor ${i + 1}`;
            return (
              <tr key={i}>
                <Td><Input className="min-w-[150px]" value={x.name} maxLength={60} placeholder="Anonymous" aria-label={`${n} name`} onChange={(e) => ops.edit(i, { name: e.target.value })} /></Td>
                <Td>
                  <Input type="number" min={1} max={MAX.amount} className="w-28" value={x.amount || ''} aria-label={`${n} amount`} aria-invalid={!amountOk(x.amount)}
                    onChange={(e) => ops.edit(i, { amount: Number(e.target.value) })} />
                </Td>
                <Td>
                  <Select className="w-24" value={x.currency} aria-label={`${n} currency`} onChange={(e) => ops.edit(i, { currency: e.target.value as Currency })}>
                    {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </Select>
                </Td>
                <Td><Input className="min-w-[130px]" list="donor-methods" value={x.method} maxLength={40} aria-label={`${n} payment method`} onChange={(e) => ops.edit(i, { method: e.target.value })} /></Td>
                <Td><Input type="date" className="w-40" value={x.date} aria-label={`${n} date`} onChange={(e) => ops.edit(i, { date: e.target.value })} /></Td>
                <Td>
                  <div className="flex flex-col gap-1">
                    <Toggle checked={x.featured} onChange={(v) => ops.edit(i, { featured: v })} label="Featured" />
                    <Toggle checked={x.verified} onChange={(v) => ops.edit(i, { verified: v })} label="Verified" />
                  </div>
                </Td>
                <Td><Toggle checked={x.visible} onChange={(v) => ops.edit(i, { visible: v })} label="Show" /></Td>
                <Td><RowActions i={i} count={rows.length} name={n} ops={ops} /></Td>
              </tr>
            );
          })}
        </Table>
      )}
      <datalist id="donor-methods">{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
    </Card>
  );
}

function ContentTab({ d, set }: Draft) {
  const reasons: Reason[] = d.reasons;
  const rops = listOps(reasons, (next) => set('reasons', next));
  const faq: Faq[] = d.faq;
  const fops = listOps(faq, (next) => set('faq', next));
  return (
    <>
      <Card title="“Why support?” cards" className="mb-4">
        {reasons.length ? (
          <Table head={['Emoji', 'Title', 'Text', '']}>
            {reasons.map((r, i) => (
              <tr key={i}>
                <Td><Input className="w-16 text-center" value={r.emoji} maxLength={16} aria-label={`Card ${i + 1} emoji`} onChange={(e) => rops.edit(i, { emoji: e.target.value })} /></Td>
                <Td><Input className="min-w-[180px]" value={r.title} maxLength={60} aria-label={`Card ${i + 1} title`} onChange={(e) => rops.edit(i, { title: e.target.value })} /></Td>
                <Td className="w-full"><Input className="min-w-[260px]" value={r.text} maxLength={200} aria-label={`Card ${i + 1} text`} onChange={(e) => rops.edit(i, { text: e.target.value })} /></Td>
                <Td><RowActions i={i} count={reasons.length} name={`card ${i + 1}`} ops={rops} /></Td>
              </tr>
            ))}
          </Table>
        ) : <Empty>No cards: the section is hidden.</Empty>}
        <Button className="mt-3" disabled={reasons.length >= MAX.reasons} onClick={() => rops.add({ emoji: '✨', title: '', text: '' })}>+ Add card</Button>
      </Card>
      <Card title="Frequently asked questions">
        {faq.length === 0 && <Empty>No questions: the FAQ section is hidden.</Empty>}
        {faq.map((f, i) => (
          <div key={i} className="mb-3 flex gap-2 border-b border-line pb-3">
            <div className="flex-1 space-y-2">
              <Input value={f.q} maxLength={150} placeholder="Question" aria-label={`Question ${i + 1}`} onChange={(e) => fops.edit(i, { q: e.target.value })} />
              <Textarea rows={2} value={f.a} maxLength={1000} placeholder="Answer" aria-label={`Answer ${i + 1}`} onChange={(e) => fops.edit(i, { a: e.target.value })} />
            </div>
            <RowActions i={i} count={faq.length} name={`question ${i + 1}`} ops={fops} />
          </div>
        ))}
        <Button disabled={faq.length >= MAX.faq} onClick={() => fops.add({ q: '', a: '' })}>+ Add question</Button>
        <p className="mt-2 text-xs text-muted">Questions left empty aren't shown.</p>
      </Card>
    </>
  );
}
