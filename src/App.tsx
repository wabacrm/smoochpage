import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { initTracking } from './utils/analytics';
import { AdminPage } from './pages/AdminPage';
import { CreatorPage } from './pages/CreatorPage';
import {
  AboutPage,
  ContactPage,
  PricingPage,
  PrivacyPolicyPage,
  RefundPolicyPage,
  TermsPage,
} from './pages/LegalPages';
import { RecipientPage } from './pages/RecipientPage';
import { MohitAccountPage } from './mohit/pages/MohitAccountPage';
import { MohitAuthPage } from './mohit/pages/MohitAuthPage';
import { MohitHomePage } from './mohit/pages/MohitHomePage';
import { MohitProductPage } from './mohit/pages/MohitProductPage';
import { MohitTemplatesPage } from './mohit/pages/MohitTemplatesPage';

export const App: React.FC = () => {
  useEffect(() => {
    initTracking();
  }, []);

  return (
    <BrowserRouter>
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
        <Route path="/mohit/auth" element={<MohitAuthPage mode="auth" />} />
        <Route path="/mohit/start" element={<MohitAuthPage mode="start" />} />
        <Route path="/mohit/account" element={<MohitAccountPage />} />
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
    </BrowserRouter>
  );
};

export default App;
