import React, { Component, Suspense, lazy, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { legacyMohitToRoot } from './routes';
import { installTouchFeedback } from './creative/haptics';
import { PageSkeleton } from './components/PageSkeleton';
import { RouteProgressBar } from './components/RouteProgressBar';
import { initAuthListener } from './lib/auth';
import { RouteHead } from './seo/RouteHead';
import { applyRouteTrackingGate, countPrivatePageVisit, initTracking } from './utils/analytics';

const TrackingGate: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    applyRouteTrackingGate(pathname);
    void initTracking(pathname);
    void countPrivatePageVisit(pathname);
  }, [pathname]);
  return null;
};

const CHUNK_RELOAD_KEY = 'sp_chunk_reload_at';

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    msg
  );
}

function tryAutoReloadOnStaleChunk(): boolean {
  try {
    const pathKey = `${CHUNK_RELOAD_KEY}:${window.location.pathname}`;
    const last = Number(sessionStorage.getItem(pathKey) || '0');
    const now = Date.now();
    // Allow one automatic reload per 5 seconds per path to recover from stale chunks or mobile bfcache
    if (now - last > 5_000) {
      sessionStorage.setItem(pathKey, String(now));
      window.location.reload();
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function lazyWithRetry<T extends React.ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      // Retry once after a brief pause for transient mobile network / fast back-forward aborts
      if (isChunkLoadError(firstErr)) {
        await new Promise((r) => setTimeout(r, 250));
        try {
          return await importer();
        } catch (err) {
          if (isChunkLoadError(err) && tryAutoReloadOnStaleChunk()) {
            return new Promise<{ default: T }>(() => {});
          }
          throw err;
        }
      }
      throw firstErr;
    }
  });
}

class RouteErrorBoundary extends Component<
  { children: ReactNode; resetKey?: string },
  { hasError: boolean; isChunkError: boolean }
> {
  state = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, isChunkError: isChunkLoadError(error) };
  }

  componentDidUpdate(prevProps: { resetKey?: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, isChunkError: false });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Route render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: '#FFFFFF',
            fontFamily: "'Poppins', -apple-system, sans-serif",
            textAlign: 'center',
          }}
        >
          <div style={{ maxWidth: 360 }}>
            <h1 style={{ fontSize: 20, margin: '0 0 8px', color: '#1A0A0F' }}>
              {this.state.isChunkError ? 'New update available' : 'Something went wrong'}
            </h1>
            <p style={{ fontSize: 13.5, color: '#6B555D', margin: '0 0 18px', lineHeight: 1.5 }}>
              {this.state.isChunkError
                ? 'We just updated SmoochPage. Tap below to load the latest version.'
                : 'This page hit an unexpected error. Reloading usually fixes it.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                height: 42,
                padding: '0 22px',
                borderRadius: 9999,
                border: 'none',
                background: '#C8385A',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const AdminPage = lazyWithRetry(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const CreatorPage = lazyWithRetry(() => import('./pages/CreatorPage').then((m) => ({ default: m.CreatorPage })));
const AboutPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.ContactPage })));
const PricingPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.PricingPage })));
const PrivacyPolicyPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const RefundPolicyPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.RefundPolicyPage })));
const TermsPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const NotFoundPage = lazyWithRetry(() => import('./pages/LegalPages').then((m) => ({ default: m.NotFoundPage })));
const RecipientPage = lazyWithRetry(() => import('./pages/RecipientPage').then((m) => ({ default: m.RecipientPage })));
const MohitAccountPage = lazyWithRetry(() => import('./mohit/pages/MohitAccountPage').then((m) => ({ default: m.MohitAccountPage })));
const MohitAnalyticsPage = lazyWithRetry(() => import('./mohit/pages/MohitAnalyticsPage').then((m) => ({ default: m.MohitAnalyticsPage })));
const MohitAuthPage = lazyWithRetry(() => import('./mohit/pages/MohitAuthPage').then((m) => ({ default: m.MohitAuthPage })));
const MohitCreatePage = lazyWithRetry(() => import('./mohit/pages/MohitCreatePage').then((m) => ({ default: m.MohitCreatePage })));
const MohitDemoPage = lazyWithRetry(() => import('./mohit/pages/MohitDemoPage').then((m) => ({ default: m.MohitDemoPage })));
const MohitHomePage = lazyWithRetry(() => import('./v2/pages/HomePage').then((m) => ({ default: m.HomePage })));
const MohitProductPage = lazyWithRetry(() => import('./mohit/pages/MohitProductPage').then((m) => ({ default: m.MohitProductPage })));
const MohitTemplatesPage = lazyWithRetry(() => import('./mohit/pages/MohitTemplatesPage').then((m) => ({ default: m.MohitTemplatesPage })));
const MohitNotificationsPage = lazyWithRetry(() => import('./mohit/pages/MohitNotificationsPage').then((m) => ({ default: m.MohitNotificationsPage })));
const BouquetLandingPage = lazyWithRetry(() => import('./bouquet/pages/BouquetLandingPage').then((m) => ({ default: m.BouquetLandingPage })));
const BouquetCreatePage = lazyWithRetry(() => import('./bouquet/pages/BouquetCreatePage').then((m) => ({ default: m.BouquetCreatePage })));
const BouquetPreviewPage = lazyWithRetry(() => import('./bouquet/pages/BouquetSecondaryPages').then((m) => ({ default: m.BouquetPreviewPage })));
const BouquetCheckoutPage = lazyWithRetry(() => import('./bouquet/pages/BouquetSecondaryPages').then((m) => ({ default: m.BouquetCheckoutPage })));
const BouquetRecipientPage = lazyWithRetry(() => import('./bouquet/pages/BouquetSecondaryPages').then((m) => ({ default: m.BouquetRecipientPage })));
const ClaimGiftPage = lazyWithRetry(() => import('./pages/ClaimGiftPage').then((m) => ({ default: m.ClaimGiftPage })));
const PartnerDashboardPage = lazyWithRetry(() => import('./partner/PartnerDashboardPage').then((m) => ({ default: m.PartnerDashboardPage })));

/**
 * Client-side fallback for legacy /mohit/* URLs (the server issues a 301 via .htaccess first).
 * Preserves the remaining path, query string and hash.
 */
const LegacyMohitRedirect: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  const target = legacyMohitToRoot(pathname) ?? '/';
  return <Navigate to={`${target}${search}${hash}`} replace />;
};

function RouteSkeleton() {
  const { pathname } = useLocation();
  const [, section, slug] = pathname.split('/');
  const variant = section === 'templates' ? (slug ? 'product' : 'catalog')
    : section === 'auth' || section === 'start' ? 'auth'
    : section === 'account' || section === 'create' || section === 'demo' ? section
    : section ? 'generic' : 'home';
  return <PageSkeleton variant={variant} />;
}

const RoutedBoundary: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { pathname, search } = useLocation();
  return <RouteErrorBoundary resetKey={`${pathname}${search}`}>{children}</RouteErrorBoundary>;
};

const WorldBuilder = lazy(()=>import('./special/WorldBuilder'))
const GiftShelf=lazy(()=>import('./special/Shelf'))
const ArtStudio=lazy(()=>import('./special/ascii/Studio'))
const BirthdayIsland=lazy(()=>import('./special/island/Island'))
const RoofRoute=lazy(()=>import('./special/RoofDemo'))
const NewYearStory=lazy(()=>import('./special/newyear/NewYear'))
const NewYearBuilder=lazy(()=>import('./special/newyear/Builder'))
const GiftPayment=lazy(()=>import('./special/Pay'))
const Khat = lazy(() => import('./special/khat/Khat'))
const KhatBuilder = lazy(() => import('./special/khat/Builder'))

export const App: React.FC = () => {
  useEffect(() => {
    initAuthListener();
    const removeFeedback = installTouchFeedback();
    const onPreloadError = (e: Event) => {
      e.preventDefault();
      tryAutoReloadOnStaleChunk();
    };
    window.addEventListener('vite:preloadError', onPreloadError);
    return () => {
      removeFeedback();
      window.removeEventListener('vite:preloadError', onPreloadError);
    };
  }, []);

  return (
    <BrowserRouter>
      <RouteProgressBar />
      <TrackingGate />
      <RouteHead />
      <RoutedBoundary>
        <Suspense fallback={<RouteSkeleton />}>
        <Routes>
          {/* Storefront (primary experience) at the domain root */}
          <Route path="/" element={<MohitHomePage />} />
          <Route path="/newyear" element={<Navigate to="/special/new-year" replace />} />
          <Route path="/new-year-2027" element={<Navigate to="/special/new-year" replace />} />
          <Route path="/templates" element={<MohitTemplatesPage />} />
          <Route path="/templates/:slug" element={<MohitProductPage />} />
          <Route path="/demo/:slug" element={<MohitDemoPage />} />
          <Route path="/special/new-year" element={<NewYearStory/>} />
          <Route path="/special/create/new-year" element={<NewYearBuilder/>} />
          <Route path="/special/pay" element={<GiftPayment/>} />
          <Route path="/special/thank-you" element={<Khat />} />
          <Route path="/special" element={<GiftShelf/>} />
          <Route path="/special/art" element={<GiftShelf ascii/>} />
          <Route path="/special/rose-for-her" element={<ArtStudio key="rose-for-her" mode={0}/>} />
          <Route path="/special/your-eyes" element={<ArtStudio key="your-eyes" mode={1}/>} />
          <Route path="/special/love-photo" element={<ArtStudio key="love-photo" mode={2}/>} />
          <Route path="/special/best-friend" element={<ArtStudio key="best-friend" mode={3}/>} />
          <Route path="/special/photo-mosaic" element={<ArtStudio key="photo-mosaic" mode={4}/>} />
          <Route path="/special/love-video" element={<ArtStudio key="love-video" mode={5}/>} />
          <Route path="/special/island" element={<BirthdayIsland/>} />
          <Route path="/special/sorry" element={<RoofRoute/>} />
          <Route path="/special/create/island" element={<WorldBuilder kind="bday"/>} />
          <Route path="/special/create/sorry" element={<WorldBuilder kind="sorry" />} />
          <Route path="/special/create/thank-you" element={<KhatBuilder />} />
          <Route path="/create/:slug" element={<MohitCreatePage />} />
          {/* Independent 3D Bouquet Studio */}
          <Route path="/bouquet" element={<BouquetLandingPage />} />
          <Route path="/bouquet/create" element={<BouquetCreatePage />} />
          <Route path="/bouquet/preview/:id" element={<BouquetPreviewPage />} />
          <Route path="/bouquet/checkout/:id" element={<BouquetCheckoutPage />} />
          <Route path="/b/:slug" element={<BouquetRecipientPage />} />
          <Route path="/auth" element={<MohitAuthPage mode="auth" />} />
          <Route path="/start" element={<MohitAuthPage mode="start" />} />
          <Route path="/account" element={<MohitAccountPage />} />
          <Route path="/claim" element={<ClaimGiftPage />} />
          <Route path="/partner" element={<PartnerDashboardPage />} />
          <Route path="/analytics/:id" element={<MohitAnalyticsPage />} />
          <Route path="/notifications" element={<MohitNotificationsPage />} />
          {/* Classic studio, preserved at /old/ */}
          <Route path="/old" element={<CreatorPage />} />
          <Route path="/old/*" element={<CreatorPage />} />
          {/* Shared business, legal and admin pages */}
          <Route path="/about" element={<AboutPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/admin" element={<AdminPage />} />
          {/* Legacy storefront prefix (permanent compatibility) */}
          <Route path="/mohit" element={<LegacyMohitRedirect />} />
          <Route path="/mohit/*" element={<LegacyMohitRedirect />} />
          {/* Recipient links (unchanged URL format) */}
          <Route path="/sorry/*" element={<RecipientPage forcedTemplate="sorry" />} />
          <Route path="/miss/*" element={<RecipientPage forcedTemplate="miss" />} />
          <Route path="/thanks/*" element={<RecipientPage forcedTemplate="thanks" />} />
          <Route path="/bday/*" element={<RecipientPage forcedTemplate="bday" />} />
          <Route path="/love/*" element={<RecipientPage forcedTemplate="love" />} />
          <Route path="/cheer/*" element={<RecipientPage forcedTemplate="cheer" />} />
          <Route path="/loveos/*" element={<RecipientPage forcedTemplate="loveos" />} />
          <Route path="/bestie/*" element={<RecipientPage forcedTemplate="bestie" />} />
          <Route path="/membook/*" element={<RecipientPage forcedTemplate="membook" />} />
          <Route path="/diwali/*" element={<RecipientPage forcedTemplate="diwali" />} />
          <Route path="/dinner/*" element={<RecipientPage forcedTemplate="dinner" />} />
          <Route path="/:templateParam/*" element={<RecipientPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </Suspense>
      </RoutedBoundary>
    </BrowserRouter>
  );
};

export default App;
