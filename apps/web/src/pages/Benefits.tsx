import { use } from 'react';
import { Link } from 'wouter';
import { load, type AboutRes } from '../api';
import { useBoot } from '../boot';
import { Icon } from '../components/Icon';
import { BeatingHeart, Magnetic, sparkle } from '../components/Love';
import { ContactLinks, Cta, Faq, FeatureGrid, PageHero, PageWrap, Section, Steps, usePage } from '../components/Page';

// Benefits for the three kinds of people who use OmniPlay: visitors, supporters and site owners.
// Only things the site really does: no visitor numbers, no SEO promises (card links are rel="nofollow"),
// no paid placement (order = staff picks, then what visitors open).

export default function Benefits() {
  usePage('Benefits');
  const boot = useBoot();
  const about = use(load<AboutRes>('/v1/about'));
  const lc = about.linkCheck;
  const support = boot.site.support;

  return (
    <PageWrap>
      <PageHero eyebrow="Benefits" icon="gift" title="What you get with OmniPlay"
        actions={<>
          <Link href="/" className="btn btn-accent">Browse sites <Icon name="arrow" size={18} /></Link>
          {support && <Magnetic reach={12}><Link href="/support" className="btn btn-love shine" {...sparkle}><BeatingHeart inherit /> Support us</Link></Magnetic>}
          <Link href="/request" className="btn"><Icon name="plus" size={18} /> Suggest your site</Link>
        </>}>
        <p>OmniPlay is free for everyone. Here's what that gets you, whether you're here to browse, to help, or because you run a site.</p>
      </PageHero>

      <Section id="everyone" title="For everyone" sub="No sign-up, no subscription. These come with every visit.">
        <FeatureGrid items={[
          { emoji: '🆓', title: 'Free, with no sign-up', text: 'Open OmniPlay and start browsing. There is no account to create.' },
          { emoji: '✅', title: 'Sites that work', text: `Every site is checked by a person before it's listed${lc.enabled ? `, then re-checked automatically every ${lc.recheckHours} hours` : ''}.` },
          { emoji: '🧹', title: 'Dead links cleaned up', text: "Sites that stop loading are hidden automatically, and come back when they're fixed." },
          { emoji: '🗂️', title: 'Sorted by mood', text: 'Categories and tags take you straight to the kind of site you want.' },
          { emoji: '🎬', title: 'New releases in Stories', text: 'Tap a story ring on the home page to see new movies, games and more.' },
          { emoji: '🚩', title: 'Report problems in one tap', text: 'The flag on every card sends a report straight to our moderators.' },
        ]} />
      </Section>

      {support && (
        <Section id="supporters" title="For supporters"
          sub="There are no paid plans. Any amount helps, and nothing on OmniPlay is locked behind a donation.">
          <FeatureGrid items={[
            { emoji: '👑', title: 'Your name on the wall', text: 'Verified donors are thanked by name on the Top Donors wall.', foot: <Link href="/support" className="text-sm font-extrabold underline">See the wall →</Link> },
            { emoji: '🕶️', title: 'Or stay anonymous', text: 'Prefer privacy? Ask to be listed as "Anonymous" when you send us your transaction ID.' },
            { emoji: '🌍', title: 'Keep it free for everyone', text: 'Donations pay for servers and the link checker, so OmniPlay stays free and open to all.' },
          ]} />
          <div className="mt-6">
            <Magnetic reach={12}><Link href="/support" className="btn btn-love shine" {...sparkle}><BeatingHeart inherit /> Choose an amount</Link></Magnetic>
          </div>
        </Section>
      )}

      <Section id="site-owners" title="For site owners" sub="Run a site you think belongs here? Suggesting it is free.">
        <FeatureGrid items={[
          { emoji: '📝', title: 'Free to suggest', text: <>Send your site through the <Link href="/request" className="font-bold text-ink underline">Request a site</Link> form. It costs nothing.</> },
          { emoji: '🪪', title: 'A proper listing', text: 'Your site gets a card with its logo, a short description and tags, in the right category.' },
          { emoji: '🆕', title: 'A "New" badge', text: 'New listings carry a New badge for their first 14 days, so visitors notice them.' },
          { emoji: '🩺', title: 'Downtime handled for you', text: "If your site goes down, it's hidden automatically and restored as soon as it's back up." },
          { emoji: '🔄', title: 'Moved to a new domain?', text: "Tell us and we'll update your link, so visitors keep finding you." },
          { emoji: '⚖️', title: 'Same checks for everyone', text: 'Every suggestion goes through the same checks. Sites are ordered by staff picks and by how often visitors open them.' },
        ]} />
      </Section>

      <Section title="How to get your site listed" sub="Four simple steps.">
        <Steps items={[
          { title: 'Check the standards', text: <>Make sure your site meets <Link href="/methodology" className="font-bold text-ink underline">our checklist</Link>: safe, working, bearable ads, works on phones.</> },
          { title: 'Send it in', text: <>Fill in the <Link href="/request" className="font-bold text-ink underline">Request a site</Link> form. It takes a minute.</> },
          { title: 'We review it', text: `A person checks your site, usually within ${about.reviewTime}.` },
          { title: 'It goes live', text: 'Approved sites appear in their category with a New badge.' },
        ]} />
      </Section>

      <Section title="Frequently asked questions">
        <Faq items={[
          { q: 'Is it free to get my site listed?', a: 'Yes. Suggesting a site costs nothing.' },
          { q: 'Can I pay to be ranked higher?', a: 'There\'s no paid placement option. Sites are ordered by staff picks (the "Suggested" badge) and by how often visitors open them.' },
          { q: 'How long does a review take?', a: `We aim to review suggestions within ${about.reviewTime}. Sites that fail a check aren't listed.` },
          { q: 'My site moved to a new domain. What now?', a: <>Message us, or send the new address through the <Link href="/request">Request a site</Link> form with a note, and we'll update the link.</> },
          ...(support ? [
            { q: 'What do I get for donating?', a: <>Our thanks, and your name on the Top Donors wall once we've verified the payment. Donations don't change how sites are ranked. <Link href="/support">Support us</Link>.</> },
            { q: 'Can I donate anonymously?', a: 'Yes. Tell us when you send your transaction ID, and you\'ll be listed as "Anonymous".' },
          ] : []),
        ]} />
      </Section>

      <Cta emoji="🚀" title="Ready to get started?" actions={<>
        <Link href="/request" className="btn btn-accent"><Icon name="plus" size={18} /> Suggest your site</Link>
        {support && <Magnetic reach={12}><Link href="/support" className="btn btn-love shine" {...sparkle}><BeatingHeart inherit /> Support us</Link></Magnetic>}
        <ContactLinks />
      </>}>
        Suggest a site, back the project, or ask us anything.
      </Cta>
    </PageWrap>
  );
}
