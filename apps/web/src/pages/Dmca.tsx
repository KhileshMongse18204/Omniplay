import { use } from 'react';
import { Link } from 'wouter';
import { load, type AboutRes } from '../api';
import { CopyButton } from '../components/Copy';
import { Icon } from '../components/Icon';
import { ContactLinks, PageHero, PageWrap, Panel, Section, Steps, usePage } from '../components/Page';

// DMCA & copyright policy for a link directory (17 U.S.C. § 512(d)): what OmniPlay is and isn't, how to send
// a takedown notice (the six § 512(c)(3) elements), a ready-to-fill template and where to send it.
// The address and turnaround come from admin Settings → About & DMCA. Plain language on purpose.

const UPDATED = '1 December 2026';

const GOOD_FAITH = 'I have a good faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.';
const PERJURY = 'The information in this notification is accurate, and under penalty of perjury, I am the owner, or authorized to act on behalf of the owner, of an exclusive right that is allegedly infringed.';

function template(email: string, origin: string) {
  const subject = 'DMCA takedown notice: [name of the copyrighted work]';
  const body = `Hello OmniPlay team,

I am writing to notify you of links on OmniPlay that point to material infringing my copyright, under 17 U.S.C. § 512(d).

1. Copyrighted work: [title and description of the original work, or a link to an official page for it]
2. Listing on OmniPlay: [name of the listing] on [OmniPlay page, e.g. ${origin}/c/example]
3. My contact information:
   Full legal name: [your name]
   Company (if any): [company]
   Postal address: [address]
   Phone: [phone]
   Email: [email]

Statements:
- ${GOOD_FAITH}
- ${PERJURY}

Signature: [type your full legal name]
Date: [date]`;
  const full = `${email ? `To: ${email}\n` : ''}Subject: ${subject}\n\n${body}`;
  const mailto = email ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` : '';
  return { full, mailto };
}

export default function Dmca() {
  usePage('DMCA & copyright policy');
  const about = use(load<AboutRes>('/v1/about'));
  const email = about.dmcaEmail; // falls back to the general contact email server-side
  const origin = location.origin;
  const t = template(email, origin);
  const sendTo = email ? <b className="text-ink">{email}</b> : 'our takedown address (below)';

  return (
    <PageWrap>
      <PageHero eyebrow="17 U.S.C. § 512(d)" icon="doc" title="DMCA & copyright policy">
        <p>
          OmniPlay is a directory of links. We don't host any media. If a link on OmniPlay points to material that infringes your
          copyright, this page explains how to ask us to remove it.
        </p>
      </PageHero>

      <ul className="mt-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['🔎', 'Link directory', 'What OmniPlay is'],
          ['🚫', 'No files hosted', 'No media on our servers'],
          ['⚖️', '§ 512(d)', 'The law this follows'],
          ['⏱️', `Within ${about.dmcaTime}`, 'Links removed after a complete notice'],
        ].map(([emoji, title, label]) => (
          <li key={label} className="brut bg-surface p-4">
            <span className="text-2xl" aria-hidden="true">{emoji}</span>
            <p className="mt-2 font-extrabold leading-tight">{title}</p>
            <p className="label mt-1 text-[10px] text-muted">{label}</p>
          </li>
        ))}
      </ul>

      <div className="mt-16 grid grid-cols-1 gap-6">
        <Panel icon="shield" eyebrow="The short version" title="We don't host files">
          <p>
            OmniPlay is an independent, human-curated directory of websites. <b>We do not host, store, upload, stream or cache video,
            music, games, books or any other media files</b>, and none are kept on servers we control.
          </p>
          <p>
            Each listing on OmniPlay is only the site's name, a short description, its logo, a few tags and a link. Clicking a
            listing takes you to a third-party website that we don't own or run.
          </p>
          <div className="border-2 border-line/40 bg-surface-2 p-4 text-sm">
            <p className="font-extrabold text-ink">Information location tools (17 U.S.C. § 512(d))</p>
            <p className="mt-1">
              Section 512(d) of the U.S. Digital Millennium Copyright Act covers services that point people to material online,
              like search engines and directories. This page sets out how we handle notices under that section.
            </p>
          </div>
        </Panel>

        <Panel icon="external" eyebrow="Third-party websites" title="Linked sites are run by others">
          <p>
            We don't control, and aren't responsible for, the content, privacy practices or availability of the websites we link to.
            Each one runs under its own terms and is hosted by its own providers.
          </p>
          <p>
            <b>Removing a link from OmniPlay doesn't remove the material from the internet.</b> To get the files themselves taken down,
            also contact the website's host or domain registrar.
          </p>
        </Panel>
      </div>

      <Section title="How to get a link removed" sub="Four steps. Complete notices are handled fastest.">
        <Steps items={[
          { title: 'Find the listing', text: "Note the site's name on OmniPlay and the page where you saw it, for example a category page." },
          { title: "Check you're authorised", text: 'You must own the copyright, or be authorised to act for the owner.' },
          { title: 'Send a notice', text: <>Email a notice with all six items below to {sendTo}. Use the template to save time.</> },
          { title: 'We remove the link', text: `Once we have a complete notice, we remove the link within ${about.dmcaTime}.` },
        ]} />
      </Section>

      <Section id="requirements" title="What your notice must include"
        sub="Under 17 U.S.C. § 512(c)(3), a notice needs all six of these. Missing items slow things down.">
        <ol className="mt-6 max-w-4xl space-y-3">
          {[
            { title: 'The copyrighted work', text: 'The title and a description of your original work, or a link to an official page for it.' },
            { title: 'The listing on OmniPlay', text: <>The name of the listing and the OmniPlay page where it appears (for example <code className="break-all font-mono text-ink">{origin}/c/example</code>), so we can find it.</> },
            { title: 'Your contact details', text: 'Your full legal name, company (if any), postal address, phone number and email.' },
            { title: 'A good-faith statement', quote: GOOD_FAITH },
            { title: 'An accuracy statement, under penalty of perjury', quote: PERJURY },
            { title: 'Your signature', text: 'A physical or electronic signature of the copyright owner or authorised agent. Typing your full legal name is fine.' },
          ].map((r, i) => (
            <li key={r.title} className="flex gap-4 border-[2.5px] border-line bg-surface p-4">
              <span className="display grid size-9 shrink-0 place-items-center border-2 border-line bg-surface-2 text-lg" aria-hidden="true">{i + 1}</span>
              <div className="min-w-0">
                <h3 className="font-extrabold">{r.title}</h3>
                {r.text && <p className="mt-1 text-[15px] text-muted">{r.text}</p>}
                {r.quote && <blockquote className="mt-2 border-l-4 border-accent bg-surface-2 px-3 py-2 text-[15px] italic">“{r.quote}”</blockquote>}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="template" title="Notice template" sub="Copy it into an email, fill in the [brackets] and send it.">
        <div className="brut mt-6 max-w-4xl bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[2.5px] border-line p-3">
            <span className="label flex items-center gap-2"><Icon name="doc" size={14} /> Takedown notice</span>
            <div className="flex flex-wrap gap-2">
              <CopyButton value={t.full} label="Copy template" />
              {t.mailto && <a href={t.mailto} className="btn btn-accent px-3 py-1.5 text-sm"><Icon name="mail" size={15} /> Open in email app</a>}
            </div>
          </div>
          <pre className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-[13px] leading-relaxed">{t.full}</pre>
        </div>
      </Section>

      <section aria-labelledby="send-title" className="brut mt-20 bg-surface-2 p-6 text-center md:p-12">
        <span className="mx-auto grid size-14 place-items-center border-[2.5px] border-line bg-accent text-accent-ink"><Icon name="mail" size={26} /></span>
        <h2 id="send-title" className="display mt-4 text-3xl md:text-4xl">Where to send notices</h2>
        {email ? (
          <>
            <p className="mt-2 text-muted">Send DMCA notices and link removal requests to:</p>
            <p className="mx-auto mt-4 max-w-full break-all border-[2.5px] border-line bg-surface px-4 py-3 font-mono text-lg font-bold sm:inline-block">{email}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <CopyButton value={email} label="Copy email address" className="btn" />
              <a href={`mailto:${email}?subject=${encodeURIComponent('DMCA takedown notice')}`} className="btn btn-accent"><Icon name="mail" size={18} /> Open email app</a>
            </div>
            <p className="mt-5 text-sm text-muted">Complete notices are handled within {about.dmcaTime}.</p>
          </>
        ) : (
          <>
            <p className="mx-auto mt-2 max-w-md text-muted">Our takedown email address isn't published yet. Please contact us here in the meantime:</p>
            <ContactLinks className="mt-5 justify-center" />
          </>
        )}
      </section>

      <div className="mt-10 grid max-w-4xl grid-cols-1 gap-6">
        <Panel icon="info" eyebrow="Mistakes happen" title="Link removed by mistake?">
          <p>
            If you believe a link was removed because of a mistake or misidentification, {email ? <>email us at <b>{email}</b></> : 'contact us'} with
            the details and we'll take another look.
          </p>
        </Panel>
        <div className="border-[2.5px] border-[#ff5a5a] bg-surface p-5">
          <p className="flex items-center gap-2 font-extrabold"><span aria-hidden="true">⚠️</span> False claims (17 U.S.C. § 512(f))</p>
          <p className="mt-2 text-[15px] text-muted">
            Anyone who knowingly and materially misrepresents that material or activity is infringing may be liable for damages,
            including costs and attorneys' fees. If you're not sure whether something infringes your copyright, consider getting
            legal advice before sending a notice.
          </p>
        </div>
      </div>

      <p className="mt-10 text-sm text-muted">
        Last updated {UPDATED}. We may update this policy; the date shows the latest version.{' '}
        Questions about something else? See <Link href="/about" className="underline">About us</Link>.
      </p>
    </PageWrap>
  );
}
