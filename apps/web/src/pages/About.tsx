import { use } from 'react';
import { Link } from 'wouter';
import { load, type AboutRes } from '../api';
import { topLevel, useBoot, vars } from '../boot';
import { Icon } from '../components/Icon';
import { ContactLinks, Cta, Facts, Faq, FeatureGrid, PageHero, PageWrap, Panel, Section, Steps, usePage } from '../components/Page';

// About us: what OmniPlay is, the live numbers, the categories, how a site gets listed, and an FAQ.
// Every number on this page comes from the API (bootstrap + /v1/about), never from the copy.

export default function About() {
  usePage('About us');
  const boot = useBoot();
  const about = use(load<AboutRes>('/v1/about'));
  const lc = about.linkCheck;
  const tops = topLevel(boot);

  return (
    <PageWrap>
      <PageHero eyebrow="About OmniPlay" icon="info" title="A hand-checked guide to the fun side of the web"
        actions={<>
          <Link href="/" className="btn btn-accent">Browse sites <Icon name="arrow" size={18} /></Link>
          <Link href="/methodology" className="btn">How we check sites</Link>
        </>}>
        <p>
          OmniPlay is a free directory of websites to watch, listen, play and read. We find good sites, check that they work,
          sort them by what you're in the mood for, and keep checking them.
        </p>
        <p>The result: less time on dead links, copycat sites and pop-up traps.</p>
      </PageHero>

      <Facts items={[
        { value: boot.stats.links, label: 'sites listed' },
        { value: tops.length, label: 'categories' },
        ...(lc.enabled ? [{ value: `${lc.recheckHours}h`, label: 'between automatic link checks' }] : []),
        { value: 0, label: 'accounts needed' },
      ]} />

      <Section title="Why OmniPlay exists">
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <Panel icon="flag" eyebrow="The problem" title="Finding a site that works takes ages">
            <p>
              Search results for free movies, music or games are full of copycat sites, fake download buttons and links that died
              months ago. Some of them are actively dangerous.
            </p>
          </Panel>
          <Panel icon="shield" eyebrow="Our answer" title="A short list of sites a person has checked">
            <p>
              Every site here was opened and checked by a person before it was listed. Then an automatic link checker keeps
              watching it, so sites that stop working disappear on their own.
            </p>
          </Panel>
        </div>
      </Section>

      {tops.length > 0 && (
        <Section title="Browse by category" sub="Pick what you're in the mood for.">
          <ul className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {tops.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.slug}`} className="brut brut-hover flex h-full flex-col bg-surface p-5" style={vars({ '--c': c.color })}>
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-12 place-items-center border-2 border-line text-2xl" style={{ backgroundColor: c.color }} aria-hidden="true">{c.icon}</span>
                    <span className="label border-2 border-line/50 px-1.5 py-0.5 text-[10px] text-muted">{c.count} sites</span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold">{c.name}</h3>
                  {c.description && <p className="mt-1 flex-1 text-[15px] text-muted">{c.description}</p>}
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-extrabold">Explore <Icon name="arrow" size={15} /></span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="How a site gets listed" sub="Four steps, the same for every site.">
        <Steps items={[
          { title: 'Found or suggested', text: <>Our team finds it, or someone suggests it through the <Link href="/request" className="font-bold text-ink underline">Request a site</Link> form.</> },
          { title: 'Checked by a person', text: 'Is it safe? Does it work? Are the ads bearable? Does it work on a phone?' },
          { title: 'Sorted and tagged', text: 'It goes into the right category with a logo, a short description and tags.' },
          { title: 'Watched automatically', text: lc.enabled ? `A link checker re-checks it every ${lc.recheckHours} hours and hides it if it stops working.` : 'We keep checking it, and hide it if it stops working.' },
        ]} />
        <Link href="/methodology" className="mt-5 inline-flex items-center gap-1.5 font-extrabold underline">Read the full checklist <Icon name="arrow" size={16} /></Link>
      </Section>

      <Section title="What makes OmniPlay different">
        <FeatureGrid items={[
          { emoji: '🙅', title: 'No accounts, ever', text: 'Nothing to sign up for. Open the site and start browsing.' },
          { emoji: '👀', title: 'Checked by people', text: "Every site is opened and checked by a person before it's listed." },
          { emoji: '🔁', title: 'Automatic link checks', text: lc.enabled ? `Every site is re-checked every ${lc.recheckHours} hours. Broken ones are hidden until they're back.` : "Sites that stop working are hidden until they're back." },
          { emoji: '🚩', title: 'One-tap reports', text: "Spot a dead or shady link? Tap the flag on its card and a moderator takes a look." },
          { emoji: '📦', title: 'We host nothing', text: 'OmniPlay is only a directory. Every video, song or game lives on the site we link to.' },
          { emoji: '🎨', title: 'Make it yours', text: 'Pick your own colour theme with the palette button at the top of the page.' },
        ]} />
      </Section>

      <Section title="Frequently asked questions">
        <Faq items={[
          { q: 'What is OmniPlay?', a: 'A free, hand-checked directory of websites for watching, listening, playing and reading, sorted by what you feel like doing.' },
          {
            q: 'Is OmniPlay free?',
            a: <>Yes. There's nothing to pay and no account to create.{boot.site.support && <> If you'd like to help with server costs, you can <Link href="/support">support us</Link>, but it's completely optional.</>}</>,
          },
          { q: 'Does OmniPlay host movies, music or games?', a: <>No. We only link to other websites. We don't host, upload or stream any media. See our <Link href="/dmca">DMCA policy</Link>.</> },
          { q: 'How do you choose sites?', a: <>We look for sites that are safe, actually work, don't bury you in pop-ups and work on phones. Read <Link href="/methodology">how we check sites</Link>.</> },
          { q: 'How do I suggest a site?', a: <>Use the <Link href="/request">Request a site</Link> form. A person reviews every suggestion.</> },
          { q: 'I found a broken link. What do I do?', a: "Tap the flag on the site's card and choose what's wrong. It takes a few seconds and needs no account." },
        ]} />
      </Section>

      <Cta emoji="💬" title="Questions or feedback?" actions={<>
        <Link href="/request" className="btn btn-accent"><Icon name="plus" size={18} /> Suggest a site</Link>
        <ContactLinks email={about.contactEmail} />
      </>}>
        Suggest a site, report a problem or just say hi.
      </Cta>
    </PageWrap>
  );
}
