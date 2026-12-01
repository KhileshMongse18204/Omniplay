import { lazy, Suspense, useEffect } from 'react';
import { Route, Switch, useLocation } from 'wouter';
import { trackView } from './api';
import { useBoot } from './boot';
import { AboutNav, isAboutPath } from './components/AboutNav';
import { BottomTabs, ErrorBoundary, Footer, Maintenance, NotFound, PageLoader, Splash, TopNav } from './components/Chrome';
import ClickSpark from './components/ClickSpark';
import { LOVE_SPARKS, SPARK_TRIGGER } from './components/Love';
import { Overlays } from './components/Overlays';
import { useKonami } from './easter';
import Home from './pages/Home';
import { injectScripts } from './scripts';

// Route-level code splitting: the home directory ships in the main bundle; Search and Support (with its QR
// encoder) download on first visit.
const Search = lazy(() => import('./pages/Search'));
const Support = lazy(() => import('./pages/Support'));
const About = lazy(() => import('./pages/About'));
const Benefits = lazy(() => import('./pages/Benefits'));
const Methodology = lazy(() => import('./pages/Methodology'));
const RequestSite = lazy(() => import('./pages/Request'));
const Dmca = lazy(() => import('./pages/Dmca'));

export function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Splash />}>
        <Shell />
      </Suspense>
    </ErrorBoundary>
  );
}

function Shell() {
  const boot = useBoot();
  const [location] = useLocation();
  useKonami();

  useEffect(() => { trackView(); }, [location]); // one pageview beacon per route

  useEffect(() => {
    // shortcut: meta tags are set client-side (Google renders JS, but social crawlers see index.html's
    // defaults); upgrade to build-time injection via a Pages deploy hook if share previews matter.
    document.title = boot.site.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', boot.site.description);
    injectScripts(boot.site.headScripts, boot.site.bodyScripts);
  }, [boot]);

  if (boot.site.maintenance.enabled) return <Maintenance message={boot.site.maintenance.message} />;

  // One <ClickSpark> around the whole app (it outlives route changes): only Support call-outs marked with
  // `sparkle` burst, in a viewport-fixed layer, so the sparks stay visible while their click navigates away.
  return (
    <ClickSpark fixed trigger={SPARK_TRIGGER} sparkColor={LOVE_SPARKS} shape="star" sparkCount={10} sparkSize={13}
      sparkRadius={44} duration={650} easing="spring" randomness={0.35} glow={0.6} ring>
      <a href="#main" className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:bg-accent focus:p-3 focus:text-accent-ink">
        Skip to content
      </a>
      <TopNav />
      {/* Outside <main>'s Suspense: the sub-navbar stays put while the next About page loads. */}
      {isAboutPath(location) && <AboutNav />}
      <main id="main">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/c/:slug" component={Home} />
          <Route path="/search"><Suspense fallback={<PageLoader />}><Search /></Suspense></Route>
          <Route path="/support"><Suspense fallback={<PageLoader />}><Support /></Suspense></Route>
          <Route path="/about"><Suspense fallback={<PageLoader />}><About /></Suspense></Route>
          <Route path="/benefits"><Suspense fallback={<PageLoader />}><Benefits /></Suspense></Route>
          <Route path="/methodology"><Suspense fallback={<PageLoader />}><Methodology /></Suspense></Route>
          <Route path="/request"><Suspense fallback={<PageLoader />}><RequestSite /></Suspense></Route>
          <Route path="/dmca"><Suspense fallback={<PageLoader />}><Dmca /></Suspense></Route>
          <Route component={NotFound} />
        </Switch>
      </main>
      <Footer />
      <BottomTabs />
      <Overlays />
    </ClickSpark>
  );
}
