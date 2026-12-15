import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { legacyMohitToRoot } from './routes';
import { PageSkeleton } from './components/PageSkeleton';
import { RouteProgressBar } from './components/RouteProgressBar';
import { initAuthListener } from './lib/auth';
import { applyRouteTrackingGate, initTracking, isPrivateOrRecipientPath } from './utils/analytics';

const TrackingGate: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    applyRouteTrackingGate(pathname);
    void initTracking(pathname);
  }, [pathname]);
  return null;
};

const SITE_ORIGIN = 'https://smoochpage.store';

function upsertHeadTag(selector: string, create: () => HTMLElement): HTMLElement {
  let el = document.head.querySelector(selector) as HTMLElement | null;
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  return el;
}

/** Keeps the canonical URL and robots directive in step with the current route. */
const RouteHead: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    const isPrivate = isPrivateOrRecipientPath(pathname);
    const robots = upsertHeadTag('meta[name="robots"]', () => {
      const m = document.createElement('meta');
      m.setAttribute('name', 'robots');
      return m;
    });
    robots.setAttribute('content', isPrivate ? 'noindex, nofollow' : 'index, follow');
    const canonical = upsertHeadTag('link[rel="canonical"]', () => {
      const l = document.createElement('link');
      l.setAttribute('rel', 'canonical');
      return l;
    });
    const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : '/';
    canonical.setAttribute('href', `${SITE_ORIGIN}${isPrivate ? '/' : cleanPath}`);
  }, [pathname]);
  return null;
};

const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));
const CreatorPage = lazy(() => import('./pages/CreatorPage').then((m) => ({ default: m.CreatorPage })));
const AboutPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.ContactPage })));
const PricingPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PricingPage })));
const PrivacyPolicyPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.PrivacyPolicyPage })));
const RefundPolicyPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.RefundPolicyPage })));
const TermsPage = lazy(() => import('./pages/LegalPages').then((m) => ({ default: m.TermsPage })));
const RecipientPage = lazy(() => import('./pages/RecipientPage').then((m) => ({ default: m.RecipientPage })));
const MohitAccountPage = lazy(() => import('./mohit/pages/MohitAccountPage').then((m) => ({ default: m.MohitAccountPage })));
const MohitAnalyticsPage = lazy(() => import('./mohit/pages/MohitAnalyticsPage').then((m) => ({ default: m.MohitAnalyticsPage })));
const MohitAuthPage = lazy(() => import('./mohit/pages/MohitAuthPage').then((m) => ({ default: m.MohitAuthPage })));
const MohitCreatePage = lazy(() => import('./mohit/pages/MohitCreatePage').then((m) => ({ default: m.MohitCreatePage })));
const MohitDemoPage = lazy(() => import('./mohit/pages/MohitDemoPage').then((m) => ({ default: m.MohitDemoPage })));
const MohitHomePage = lazy(() => import('./mohit/pages/MohitHomePage').then((m) => ({ default: m.MohitHomePage })));
const MohitProductPage = lazy(() => import('./mohit/pages/MohitProductPage').then((m) => ({ default: m.MohitProductPage })));
const MohitTemplatesPage = lazy(() => import('./mohit/pages/MohitTemplatesPage').then((m) => ({ default: m.MohitTemplatesPage })));
const MohitNotificationsPage = lazy(() => import('./mohit/pages/MohitNotificationsPage').then((m) => ({ default: m.MohitNotificationsPage })));

/**
 * Client-side fallback for legacy /mohit/* URLs (the server issues a 301 via .htaccess first).
 * Preserves the remaining path, query string and hash.
 */
const LegacyMohitRedirect: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  const target = legacyMohitToRoot(pathname) ?? '/';
  return <Navigate to={`${target}${search}${hash}`} replace />;
};

export const App: React.FC = () => {
  useEffect(() => {
    initAuthListener();
  }, []);

  return (
    <BrowserRouter>
      <RouteProgressBar />
      <TrackingGate />
      <RouteHead />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          {/* Storefront (primary experience) at the domain root */}
          <Route path="/" element={<MohitHomePage />} />
          <Route path="/templates" element={<MohitTemplatesPage />} />
          <Route path="/templates/:slug" element={<MohitProductPage />} />
          <Route path="/demo/:slug" element={<MohitDemoPage />} />
          <Route path="/create/:slug" element={<MohitCreatePage />} />
          <Route path="/auth" element={<MohitAuthPage mode="auth" />} />
          <Route path="/start" element={<MohitAuthPage mode="start" />} />
          <Route path="/account" element={<MohitAccountPage />} />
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default App;
