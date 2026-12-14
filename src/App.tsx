import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { PageSkeleton } from './components/PageSkeleton';
import { initAuthListener } from './lib/auth';
import { initTracking } from './utils/analytics';

const TrackingGate: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    void initTracking(pathname);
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

export const App: React.FC = () => {
  useEffect(() => {
    initAuthListener();
  }, []);

  return (
    <BrowserRouter>
      <TrackingGate />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/" element={<CreatorPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/refund-policy" element={<RefundPolicyPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/mohit" element={<MohitHomePage />} />
          <Route path="/mohit/templates" element={<MohitTemplatesPage />} />
          <Route path="/mohit/templates/:slug" element={<MohitProductPage />} />
          <Route path="/mohit/demo/:slug" element={<MohitDemoPage />} />
          <Route path="/mohit/create/:slug" element={<MohitCreatePage />} />
          <Route path="/mohit/auth" element={<MohitAuthPage mode="auth" />} />
          <Route path="/mohit/start" element={<MohitAuthPage mode="start" />} />
          <Route path="/mohit/account" element={<MohitAccountPage />} />
          <Route path="/mohit/analytics/:id" element={<MohitAnalyticsPage />} />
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
