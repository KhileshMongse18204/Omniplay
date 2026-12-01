import { use, type ReactNode } from 'react';
import { Link } from 'wouter';
import { load, type AboutRes } from '../api';
import { Icon } from '../components/Icon';
import { Check, ContactLinks, Cta, FeatureGrid, PageHero, PageWrap, Section, usePage } from '../components/Page';

// How sites are checked: four manual checks before listing, then the automatic link checker (described with
// the live schedule from Settings → Automation), plus what the card badges mean (same rules as the code:
// New = added in the last 14 days, Hot = top-10 fastest-growing over 3 days, Suggested = staff pick).

type Stage = { emoji: string; title: string; tag: string; text: ReactNode; pass: string[]; fail: string[] };

export default function Methodology() {
  usePage('Methodology');
  const about = use(load<AboutRes>('/v1/about'));
  const lc = about.linkCheck;

  const stages: Stage[] = [
    {
      emoji: '🔒', title: 'Safe to open', tag: 'Security',
      text: "We open the site and make sure it isn't trying to harm you or steal anything.",
      pass: ['Loads over HTTPS', 'No browser or antivirus warnings'],
      fail: ['Phishing or copycat sites', 'Malware and forced downloads'],
    },
    {
      emoji: '🛡️', title: "Ads that don't get in the way", tag: 'Ads',
      text: 'Many free sites show ads, and that is fine. Tricks are not.',
      pass: ['Regular banner ads', 'Pop-ups you can close'],
      fail: ['Fake "virus" or "update" alerts', 'Back-button hijacking', 'Endless redirect chains'],
    },
    {
      emoji: '🎬', title: 'It actually works', tag: 'Content',
      text: 'The site does what its card says it does.',
      pass: ['Videos play, pages load, games start', 'Matches its description'],
      fail: ['Empty or placeholder pages', 'Bait-and-switch content'],
    },
    {
      emoji: '📱', title: 'Works on your device', tag: 'Phone & desktop',
      text: 'We try it on a phone and on a computer.',
      pass: ['Usable on a phone screen', 'Works in common browsers'],
      fail: ['Broken mobile layouts', 'Buttons that open ads when tapped'],
    },
    {
      emoji: '🔁', title: "Watched after it's listed", tag: 'Automatic',
      text: lc.enabled ? (
        <>
          Our link checker revisits every listed site <b className="text-ink">every {lc.recheckHours} hours</b>. If a site fails{' '}
          <b className="text-ink">{lc.failureThreshold} checks in a row</b>, it's marked broken and hidden from the directory. When it loads
          again, it's restored automatically.
        </>
      ) : "We keep re-checking listed sites. One that stops working is hidden until it's fixed.",
      pass: ['Answers when we check it'],
      fail: lc.enabled ? [`Down for ${lc.failureThreshold} checks in a row`] : ['Stops loading'],
    },
  ];

  return (
    <PageWrap>
      <PageHero eyebrow="Methodology" icon="shield" title="How we check every site"
        actions={<>
          <span className="label inline-flex items-center gap-1.5 border-2 border-line bg-surface px-2.5 py-1.5"><Icon name="check" size={14} /> Checked by a person</span>
          {lc.enabled && <span className="label inline-flex items-center gap-1.5 border-2 border-line bg-surface px-2.5 py-1.5">↻ Re-checked every {lc.recheckHours}h</span>}
          <span className="label inline-flex items-center gap-1.5 border-2 border-line bg-surface px-2.5 py-1.5"><Icon name="flag" size={14} /> Reports reviewed</span>
        </>}>
        <p>
          Every site goes through the same checks before it's listed. After that, an automatic link checker keeps an eye on it
          for as long as it stays.
        </p>
      </PageHero>

      <Section title="The five checks" sub="A site has to pass all five. Here is what we look for at each step.">
        <ol className="mt-8 max-w-4xl">
          {stages.map((s, i) => (
            <li key={s.title} className="relative pb-8 pl-14 last:pb-0 md:pl-20">
              {i < stages.length - 1 && <span aria-hidden="true" className="absolute bottom-0 left-[18px] top-12 w-[3px] bg-line/40 md:left-[26px] md:top-16" />}
              <span aria-hidden="true" className="display absolute left-0 top-0 grid size-10 place-items-center border-[2.5px] border-line bg-accent text-xl text-accent-ink md:size-14 md:text-2xl">
                {i + 1}
              </span>
              <article className="brut bg-surface p-5 md:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="label text-muted">Check {i + 1} of {stages.length}</span>
                  <span className="label border-2 border-line/50 px-1.5 py-0.5 text-[9px] text-muted">{s.tag}</span>
                </div>
                <h3 className="mt-1 text-xl font-extrabold md:text-2xl"><span aria-hidden="true">{s.emoji}</span> {s.title}</h3>
                <p className="mt-2 text-muted">{s.text}</p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="border-2 border-line/40 p-3">
                    <p className="label text-[10px]">Passes</p>
                    <ul className="mt-2 space-y-1.5 text-sm">{s.pass.map((x) => <Check key={x} ok>{x}</Check>)}</ul>
                  </div>
                  <div className="border-2 border-line/40 p-3">
                    <p className="label text-[10px]">Rejected</p>
                    <ul className="mt-2 space-y-1.5 text-sm">{s.fail.map((x) => <Check key={x} ok={false}>{x}</Check>)}</ul>
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ol>
        <p className="mt-6 inline-flex max-w-4xl items-center gap-3 border-[2.5px] border-line bg-accent px-4 py-3 font-extrabold text-accent-ink">
          <Icon name="check" size={20} /> All checks passed: the site goes live in its category.
        </p>
      </Section>

      <Section title="Never listed" sub="Some sites are turned down whatever else they get right.">
        <FeatureGrid cols={4} items={[
          { emoji: '🔞', title: 'Adult content', text: 'OmniPlay is for everyone, so no adult sites.' },
          { emoji: '🦠', title: 'Malware or scams', text: 'Fake downloads, phishing and anything that tries to infect your device.' },
          { emoji: '🎣', title: 'Pop-up traps', text: 'Fake alerts, back-button hijacks and endless redirects.' },
          { emoji: '🕳️', title: 'Empty pages', text: 'Sites that only exist to show ads, or that have nothing on them.' },
        ]} />
      </Section>

      <Section title="What the badges on cards mean" sub="Small labels on a site's card tell you something about it at a glance.">
        <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { badge: <Badge className="bg-accent text-accent-ink">Suggested</Badge>, text: 'A staff pick: a site our team especially recommends.' },
            { badge: <Badge className="bg-[#ff5a1f] text-black"><Icon name="fire" size={11} filled /> Hot</Badge>, text: 'One of the 10 fastest-growing sites: opened much more in the last 3 days than the 3 before.' },
            { badge: <Badge className="bg-surface text-ink">New</Badge>, text: 'Added to OmniPlay in the last 14 days.' },
          ].map((b, i) => (
            <li key={i} className="border-[2.5px] border-line bg-surface p-5">
              {b.badge}
              <p className="mt-3 text-[15px] text-muted">{b.text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm text-muted">
          Sites are ordered with staff picks first, then by how often visitors opened them in the last 30 days.
        </p>
      </Section>

      <Cta emoji="🚨" title="Spotted a dead link or a nasty pop-up?" actions={<>
        <Link href="/" className="btn btn-accent">Browse sites <Icon name="arrow" size={18} /></Link>
        <ContactLinks email={about.contactEmail} />
      </>}>
        Tap the flag on the site's card and choose what's wrong. A moderator checks every report.
      </Cta>
    </PageWrap>
  );
}

/** Same look as the badges on site cards (LinkCard). */
const Badge = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className={`label inline-flex items-center gap-1 border-2 border-black px-1.5 py-0.5 text-[9.5px] ${className}`}>{children}</span>
);
