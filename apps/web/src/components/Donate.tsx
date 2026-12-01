import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { encode } from 'uqr';
import type { Currency, PaymentMethod } from '../api';
import { CopyField } from './Copy';
import { Icon } from './Icon';

// "Donate ₹500 now" dialog. Payment goes straight from the donor to the owner: a UPI QR / deep link with the
// amount pre-filled, a crypto wallet address, an external payment link or bank details. Nothing about the
// payment passes through OmniPlay, so there is nothing to secure or reconcile on our side.

export const money = (amount: number, currency: Currency) =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);

/** Methods that can take this currency. UPI only moves rupees, whatever its currency setting says. */
export const methodsFor = (methods: PaymentMethod[], currency: Currency) =>
  methods.filter((m) => (m.currency === currency || m.currency === 'any') && (m.type !== 'upi' || currency === 'INR'));

// Standard UPI intent (NPCI): every UPI app on Android handles it, and scanning its QR works in any app.
// `pa` is validated server-side to [a-zA-Z0-9._-]@[a-zA-Z0-9.-], so it needs no escaping (some apps reject %40).
const upiLink = (m: PaymentMethod, amount: number) =>
  `upi://pay?pa=${m.upiId}&pn=${encodeURIComponent(m.payeeName || m.label)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent('Donation')}`;

const payUrl = (m: PaymentMethod, amount: number) => m.url.replaceAll('{amount}', String(amount));

/** QR code as one SVG path (horizontal runs of dark modules). Always black on white so every scanner reads it. */
export function Qr({ text, label, size = 200 }: { text: string; label: string; size?: number }) {
  const { d, n } = useMemo(() => {
    const qr = encode(text, { ecc: 'M', border: 2 });
    let path = '';
    qr.data.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!row[x]) continue;
        let w = 1;
        while (row[x + w]) w++;
        path += `M${x} ${y}h${w}v1h-${w}z`;
        x += w - 1;
      }
    });
    return { d: path, n: qr.size };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} role="img" aria-label={label} shapeRendering="crispEdges" className="border-[2.5px] border-line">
      <rect width={n} height={n} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

const Note = ({ children }: { children: ReactNode }) => <p className="border-l-4 border-accent bg-surface-2 px-3 py-2 text-sm">{children}</p>;

function MethodPanel({ m, amount, currency }: { m: PaymentMethod; amount: number; currency: Currency }) {
  const label = money(amount, currency);
  // Deep links only help where a payment app is installed: phones and tablets.
  const touch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

  if (m.type === 'upi') {
    const link = upiLink(m, amount);
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2">
          <Qr text={link} label={`UPI QR code to pay ${label}`} />
          <p className="label text-muted">Scan with any UPI app · amount pre-filled</p>
        </div>
        {touch && <a href={link} className="btn btn-accent w-full justify-center">Pay {label} in a UPI app</a>}
        <CopyField label="UPI ID" value={m.upiId} />
        {m.payeeName && <p className="text-sm text-muted">The app will show the payee as <b className="text-ink">{m.payeeName}</b>.</p>}
        {m.note && <Note>{m.note}</Note>}
      </div>
    );
  }
  if (m.type === 'crypto') {
    return (
      <div className="space-y-4">
        <div className="flex flex-col items-center gap-2">
          <Qr text={m.address} label={`${m.label} wallet address QR code`} />
          {m.network && <p className="label border-2 border-line px-2 py-0.5">Network: {m.network}</p>}
        </div>
        <p className="text-sm">Send <b>{label}</b> worth of <b>{m.label}</b> to:</p>
        <CopyField label="Wallet address" value={m.address} />
        {m.note && <Note>{m.note}</Note>}
      </div>
    );
  }
  if (m.type === 'link') {
    return (
      <div className="space-y-4">
        <a href={payUrl(m, amount)} target="_blank" rel="noopener noreferrer" className="btn btn-accent w-full justify-center py-4">
          Continue to {m.label} <Icon name="external" size={16} />
        </a>
        {!m.url.includes('{amount}') && <p className="text-center text-sm text-muted">Enter <b className="text-ink">{label}</b> on the next page.</p>}
        {m.note && <Note>{m.note}</Note>}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm">Transfer <b>{label}</b> to this account:</p>
      <CopyField label="Bank details" value={m.details} multiline />
      {m.note && <Note>{m.note}</Note>}
    </div>
  );
}

export function DonateDialog({ amount, currency, methods, thanks, help, onClose }: {
  amount: number; currency: Currency; methods: PaymentMethod[]; thanks: string; help: ReactNode; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState(0);
  useEffect(() => { ref.current?.showModal(); }, []);
  const m = methods[tab];

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="donate-title"
      className="brut m-auto max-h-[92dvh] w-[min(94vw,460px)] overflow-y-auto bg-surface p-0 text-ink backdrop:bg-black/70">
      <div className="space-y-5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="label text-muted">You're donating</p>
            <h2 id="donate-title" className="display text-4xl">{money(amount, currency)}</h2>
          </div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="btn p-2"><Icon name="close" size={16} /></button>
        </div>
        {methods.length > 1 && (
          <div role="tablist" aria-label="Payment method" className="flex flex-wrap gap-2">
            {methods.map((x, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)}
                className={`border-2 border-line px-3 py-1.5 text-sm font-extrabold ${i === tab ? 'bg-accent text-accent-ink' : 'bg-surface hover:bg-surface-2'}`}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        <div role={methods.length > 1 ? 'tabpanel' : undefined}>{m && <MethodPanel key={tab} m={m} amount={amount} currency={currency} />}</div>
        <div className="space-y-3 border-t-2 border-line/30 pt-4">
          <p className="text-sm text-muted">{thanks}</p>
          {help}
        </div>
      </div>
    </dialog>
  );
}
