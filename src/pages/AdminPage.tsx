import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  CreditCard,
  FileSpreadsheet,
  Heart,
  Layers,
  Package,
  Lock,
  LogOut,
  Mail,
  Menu,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Users,
  X,
} from 'lucide-react';
import '../admin/admin.css';
import { ApiError, apiRequest, getFreshIdToken } from '../lib/api';
import { logout, useAuth } from '../lib/auth';
import { ROUTES, authPath } from '../routes';
import type {
  AdminConfig,
  AdminReviewRow,
  AdminSection,
  AuditLogRow,
  CardMetaRow,
  CouponRedemptionRow,
  CouponRow,
  CustomerDetailResponse,
  CustomerRow,
  DashboardResponse,
  DateRangePreset,
  EmailLogRow,
  FeedbackRow,
  GlobalSearchResults,
  OrderDetailResponse,
  OrderRow,
  PaginationMeta,
  ReconciliationRow,
  SecurityStatus,
  SubscriptionPlanRow,
  SubscriptionRow,
  TemplatePurchaseRow,
  TemplateRow,
  WebhookLogRow,
} from '../admin/types';
import {
  ConfirmActionModal,
  CouponEditorModal,
  CustomerDetailDrawer,
  OrderDetailModal,
  TemplateEditorModal,
} from '../admin/components/AdminDrawers';
import {
  CardsSection,
  CouponsSection,
  CustomersSection,
  OrdersSection,
  OverviewSection,
  PaymentsSection,
  PurchasesSection,
  ReportsSection,
  ReviewsSection,
  SecuritySection,
  SettingsSection,
  SubscriptionsSection,
  TemplatesSection,
} from '../admin/components/AdminSections';
import { EmailAutomationCenter } from '../admin/components/EmailAutomationCenter';
import { TemplatePackagesSection } from '../admin/components/TemplatePackagesSection';
import { BouquetAdminSection } from '../admin/components/BouquetAdminSection';

const DEFAULT_CONFIG: AdminConfig = {
  announcement: '',
  maintenanceMode: false,
  proPriceInr: 49,
  bundlePriceInr: 149,
  lifetimePriceInr: 299,
  supportEmail: 'support@smoochpage.store',
  metaPixelId: '',
  ga4Id: '',
  clarityId: '',
  coupons: [{ code: 'LOVE20', type: 'percent', value: 20 }],
};

const EMPTY_PAGE: PaginationMeta = { page: 1, limit: 20, total: 0, total_pages: 1 };

const NAV_GROUPS: {
  label: string;
  items: { id: AdminSection; title: string; icon: React.ReactNode }[];
}[] = [
  {
    label: 'Core',
    items: [
      { id: 'overview', title: 'Dashboard', icon: <BarChart3 size={16} /> },
      { id: 'customers', title: 'Customers', icon: <Users size={16} /> },
      { id: 'orders', title: 'Orders', icon: <ShoppingBag size={16} /> },
      { id: 'payments', title: 'Payments & Webhooks', icon: <CreditCard size={16} /> },
    ],
  },
  {
    label: 'Catalog & Monetisation',
    items: [
      { id: 'templates', title: 'Templates', icon: <Layers size={16} /> },
      { id: 'packages', title: 'Template Packages', icon: <Package size={16} /> },
      { id: 'bouquets', title: '3D Bouquets', icon: <Sparkles size={16} /> },
      { id: 'purchases', title: 'Template Ownership', icon: <Sparkles size={16} /> },
      { id: 'subscriptions', title: 'Subscriptions', icon: <Activity size={16} /> },
      { id: 'coupons', title: 'Coupons', icon: <Tag size={16} /> },
    ],
  },
  {
    label: 'Engagement & Safety',
    items: [
      { id: 'reviews', title: 'Reviews & Feedback', icon: <Star size={16} /> },
      { id: 'cards', title: 'Published Cards', icon: <Heart size={16} /> },
      { id: 'reports', title: 'Reports & Exports', icon: <FileSpreadsheet size={16} /> },
      { id: 'email', title: 'Email & Automation', icon: <Mail size={16} /> },
      { id: 'security', title: 'Security & Audit', icon: <ShieldCheck size={16} /> },
      { id: 'settings', title: 'Settings & Tracking', icon: <Settings size={16} /> },
    ],
  },
];

export const AdminPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading, error: authError } = useAuth();

  const [adminAuthorized, setAdminAuthorized] = useState(false);
  const [adminError, setAdminError] = useState<{ status: number; message: string } | null>(null);
  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [range, setRange] = useState<DateRangePreset>('30d');

  const [toast, setToast] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Global search
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GlobalSearchResults | null>(null);

  // Dashboard & settings
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loadingDashboard, setLoadingDashboard] = useState(false);
  const [config, setConfig] = useState<AdminConfig>(DEFAULT_CONFIG);
  const [savingSettings, setSavingSettings] = useState(false);

  // Customers
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [customersPage, setCustomersPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [customersFilter, setCustomersFilter] = useState({ q: '', role: 'all', pro: 'all', page: 1 });
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [customerDrawerId, setCustomerDrawerId] = useState<string | null>(null);
  const [customerDetail, setCustomerDetail] = useState<CustomerDetailResponse | null>(null);
  const [loadingCustomerDetail, setLoadingCustomerDetail] = useState(false);

  // Templates & purchases
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [templatesFilter, setTemplatesFilter] = useState({ q: '', status: 'all' });
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<TemplateRow | null>(null);

  const [purchases, setPurchases] = useState<TemplatePurchaseRow[]>([]);
  const [purchasesPage, setPurchasesPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [purchasesFilter, setPurchasesFilter] = useState({ q: '', status: 'all', page: 1 });
  const [loadingPurchases, setLoadingPurchases] = useState(false);

  // Orders & payments
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [ordersPage, setOrdersPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [ordersFilter, setOrdersFilter] = useState({ q: '', status: 'all', order_type: 'all', page: 1 });
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [orderModalId, setOrderModalId] = useState<string | null>(null);
  const [orderDetail, setOrderDetail] = useState<OrderDetailResponse | null>(null);
  const [loadingOrderDetail, setLoadingOrderDetail] = useState(false);

  const [paymentSummary, setPaymentSummary] = useState<{
    paid_count: number;
    failed_count: number;
    refunded_count: number;
    reconciliation_count: number;
    invalid_webhooks: number;
  } | null>(null);
  const [webhooks, setWebhooks] = useState<WebhookLogRow[]>([]);
  const [reconciliations, setReconciliations] = useState<ReconciliationRow[]>([]);
  const [paymentsPage, setPaymentsPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [paymentsFilter, setPaymentsFilter] = useState({ q: '', page: 1 });
  const [loadingPayments, setLoadingPayments] = useState(false);

  // Subscriptions
  const [subPlans, setSubPlans] = useState<SubscriptionPlanRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [subsPage, setSubsPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [subsFilter, setSubsFilter] = useState({ q: '', status: 'all', page: 1 });
  const [loadingSubs, setLoadingSubs] = useState(false);

  // Coupons
  const [coupons, setCoupons] = useState<CouponRow[]>([]);
  const [couponRedemptions, setCouponRedemptions] = useState<CouponRedemptionRow[]>([]);
  const [loadingCoupons, setLoadingCoupons] = useState(false);
  const [couponModal, setCouponModal] = useState<{ open: boolean; coupon: CouponRow | null }>({ open: false, coupon: null });

  // Reviews & Feedback
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRow[]>([]);
  const [reviewsPage, setReviewsPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [reviewsFilter, setReviewsFilter] = useState({ q: '', status: 'all', page: 1 });
  const [selectedReviewIds, setSelectedReviewIds] = useState<string[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);

  // Cards
  const [cards, setCards] = useState<CardMetaRow[]>([]);
  const [cardsPage, setCardsPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [cardsFilter, setCardsFilter] = useState({ q: '', status: 'all', page: 1 });
  const [loadingCards, setLoadingCards] = useState(false);

  // Email & Security
  const [emailLogs, setEmailLogs] = useState<EmailLogRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [auditPage, setAuditPage] = useState<PaginationMeta>(EMPTY_PAGE);
  const [auditFilter, setAuditFilter] = useState({ q: '', page: 1 });
  const [securityStatus, setSecurityStatus] = useState<SecurityStatus | null>(null);
  const [loadingSecurity, setLoadingSecurity] = useState(false);

  // Confirm modal
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const loadDashboardAndSettings = useCallback(async () => {
    setLoadingDashboard(true);
    setAdminError(null);
    try {
      const [dash, legacyStats] = await Promise.all([
        apiRequest<DashboardResponse>(`/api/admin2.php?action=dashboard&range=${range}`, { auth: true }),
        apiRequest<{ settings?: Record<string, unknown> }>('/api/admin.php?action=stats', { auth: true }),
      ]);
      setAdminAuthorized(true);
      setDashboard(dash);
      if (legacyStats.settings) {
        const s = legacyStats.settings;
        setConfig({
          announcement: String(s.announcement || ''),
          maintenanceMode: Boolean(s.maintenance_mode),
          proPriceInr: Number(s.pro_price_inr) || 49,
          bundlePriceInr: Number(s.bundle_price_inr) || 149,
          lifetimePriceInr: Number(s.lifetime_price_inr) || 299,
          supportEmail: String(s.support_email || 'support@smoochpage.store'),
          metaPixelId: String(s.meta_pixel_id || ''),
          ga4Id: String(s.ga4_id || ''),
          clarityId: String(s.clarity_id || ''),
          coupons: Array.isArray(s.coupons) ? (s.coupons as AdminConfig['coupons']) : [],
        });
      }
    } catch (err) {
      setAdminAuthorized(false);
      if (err instanceof ApiError) {
        setAdminError({ status: err.status, message: err.message });
      } else {
        setAdminError({ status: 500, message: err instanceof Error ? err.message : 'Unable to verify admin access' });
      }
    } finally {
      setLoadingDashboard(false);
    }
  }, [range]);

  useEffect(() => {
    if (!authLoading && user && user.role === 'admin') {
      void loadDashboardAndSettings();
    } else if (!authLoading && (!user || user.role !== 'admin')) {
      setAdminAuthorized(false);
    }
  }, [authLoading, user, loadDashboardAndSettings]);

  // Section-specific data loaders
  const loadCustomers = useCallback(async () => {
    setLoadingCustomers(true);
    try {
      const qs = new URLSearchParams({
        action: 'customers',
        page: String(customersFilter.page),
        q: customersFilter.q,
        role: customersFilter.role,
        pro: customersFilter.pro,
      });
      const res = await apiRequest<{ customers: CustomerRow[]; pagination: PaginationMeta }>(`/api/admin2.php?${qs}`, { auth: true });
      setCustomers(res.customers);
      setCustomersPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load customers');
    } finally {
      setLoadingCustomers(false);
    }
  }, [customersFilter]);

  const loadTemplates = useCallback(async () => {
    setLoadingTemplates(true);
    try {
      const qs = new URLSearchParams({ action: 'templates', q: templatesFilter.q, status: templatesFilter.status });
      const res = await apiRequest<{ templates: TemplateRow[] }>(`/api/admin2.php?${qs}`, { auth: true });
      setTemplates(res.templates);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load templates');
    } finally {
      setLoadingTemplates(false);
    }
  }, [templatesFilter]);

  const loadPurchases = useCallback(async () => {
    setLoadingPurchases(true);
    try {
      const qs = new URLSearchParams({
        action: 'template_purchases',
        page: String(purchasesFilter.page),
        q: purchasesFilter.q,
        status: purchasesFilter.status,
      });
      const res = await apiRequest<{ purchases: TemplatePurchaseRow[]; pagination: PaginationMeta }>(`/api/admin2.php?${qs}`, { auth: true });
      setPurchases(res.purchases);
      setPurchasesPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load template purchases');
    } finally {
      setLoadingPurchases(false);
    }
  }, [purchasesFilter]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const qs = new URLSearchParams({
        action: 'orders',
        page: String(ordersFilter.page),
        q: ordersFilter.q,
        status: ordersFilter.status,
        order_type: ordersFilter.order_type,
      });
      const res = await apiRequest<{ orders: OrderRow[]; pagination: PaginationMeta }>(`/api/admin2.php?${qs}`, { auth: true });
      setOrders(res.orders);
      setOrdersPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load orders');
    } finally {
      setLoadingOrders(false);
    }
  }, [ordersFilter]);

  const loadPayments = useCallback(async () => {
    setLoadingPayments(true);
    try {
      const qs = new URLSearchParams({ action: 'payments', page: String(paymentsFilter.page), q: paymentsFilter.q });
      const res = await apiRequest<{
        summary: typeof paymentSummary;
        webhooks: WebhookLogRow[];
        reconciliations: ReconciliationRow[];
        pagination: PaginationMeta;
      }>(`/api/admin2.php?${qs}`, { auth: true });
      setPaymentSummary(res.summary);
      setWebhooks(res.webhooks);
      setReconciliations(res.reconciliations);
      setPaymentsPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load payments');
    } finally {
      setLoadingPayments(false);
    }
  }, [paymentsFilter]);

  const loadSubscriptions = useCallback(async () => {
    setLoadingSubs(true);
    try {
      const qs = new URLSearchParams({
        action: 'subscriptions',
        page: String(subsFilter.page),
        q: subsFilter.q,
        status: subsFilter.status,
      });
      const res = await apiRequest<{
        plans: SubscriptionPlanRow[];
        subscriptions: SubscriptionRow[];
        pagination: PaginationMeta;
      }>(`/api/admin2.php?${qs}`, { auth: true });
      setSubPlans(res.plans);
      setSubscriptions(res.subscriptions);
      setSubsPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load subscriptions');
    } finally {
      setLoadingSubs(false);
    }
  }, [subsFilter]);

  const loadCoupons = useCallback(async () => {
    setLoadingCoupons(true);
    try {
      const res = await apiRequest<{ coupons: CouponRow[]; redemptions: CouponRedemptionRow[] }>('/api/admin2.php?action=coupons', { auth: true });
      setCoupons(res.coupons);
      setCouponRedemptions(res.redemptions);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load coupons');
    } finally {
      setLoadingCoupons(false);
    }
  }, []);

  const loadReviews = useCallback(async () => {
    setLoadingReviews(true);
    try {
      const qs = new URLSearchParams({
        action: 'reviews_feedback',
        page: String(reviewsFilter.page),
        q: reviewsFilter.q,
        status: reviewsFilter.status,
      });
      const res = await apiRequest<{
        reviews: AdminReviewRow[];
        feedbacks: FeedbackRow[];
        pagination: PaginationMeta;
      }>(`/api/admin2.php?${qs}`, { auth: true });
      setReviews(res.reviews);
      setFeedbacks(res.feedbacks);
      setReviewsPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load reviews');
    } finally {
      setLoadingReviews(false);
    }
  }, [reviewsFilter]);

  const loadCards = useCallback(async () => {
    setLoadingCards(true);
    try {
      const qs = new URLSearchParams({
        action: 'cards',
        page: String(cardsFilter.page),
        q: cardsFilter.q,
        status: cardsFilter.status,
      });
      const res = await apiRequest<{ cards: CardMetaRow[]; pagination: PaginationMeta }>(`/api/admin2.php?${qs}`, { auth: true });
      setCards(res.cards);
      setCardsPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load cards');
    } finally {
      setLoadingCards(false);
    }
  }, [cardsFilter]);

  const loadAuditAndSecurity = useCallback(async () => {
    setLoadingSecurity(true);
    try {
      const qs = new URLSearchParams({
        action: 'audit_security',
        page: String(auditFilter.page),
        q: auditFilter.q,
      });
      const res = await apiRequest<{
        audit_logs: AuditLogRow[];
        email_logs: EmailLogRow[];
        security_status: SecurityStatus;
        pagination: PaginationMeta;
      }>(`/api/admin2.php?${qs}`, { auth: true });
      setAuditLogs(res.audit_logs);
      setEmailLogs(res.email_logs);
      setSecurityStatus(res.security_status);
      setAuditPage(res.pagination);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load security & logs');
    } finally {
      setLoadingSecurity(false);
    }
  }, [auditFilter]);

  useEffect(() => {
    if (!adminAuthorized) return;
    if (activeSection === 'customers') void loadCustomers();
    if (activeSection === 'templates') void loadTemplates();
    if (activeSection === 'purchases') void loadPurchases();
    if (activeSection === 'orders') void loadOrders();
    if (activeSection === 'payments') void loadPayments();
    if (activeSection === 'subscriptions') void loadSubscriptions();
    if (activeSection === 'coupons') void loadCoupons();
    if (activeSection === 'reviews') void loadReviews();
    if (activeSection === 'cards') void loadCards();
    if (activeSection === 'email' || activeSection === 'security') void loadAuditAndSecurity();
  }, [
    adminAuthorized,
    activeSection,
    loadCustomers,
    loadTemplates,
    loadPurchases,
    loadOrders,
    loadPayments,
    loadSubscriptions,
    loadCoupons,
    loadReviews,
    loadCards,
    loadAuditAndSecurity,
  ]);

  // Header Refresh: reload the dashboard AND the section on screen, with visible progress.
  const [refreshing, setRefreshing] = useState(false);
  const [sectionKey, setSectionKey] = useState(0);
  const refreshAll = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const sectionLoaders: Partial<Record<AdminSection, () => Promise<void>>> = {
        customers: loadCustomers,
        templates: loadTemplates,
        purchases: loadPurchases,
        orders: loadOrders,
        payments: loadPayments,
        subscriptions: loadSubscriptions,
        coupons: loadCoupons,
        reviews: loadReviews,
        cards: loadCards,
        email: loadAuditAndSecurity,
        security: loadAuditAndSecurity,
      };
      const loader = sectionLoaders[activeSection];
      await Promise.all([loadDashboardAndSettings(), loader ? loader() : Promise.resolve()]);
      // Sections that load their own data (3D bouquets, packages) re-fetch on remount.
      setSectionKey((k) => k + 1);
      showToast('Data refreshed');
    } finally {
      setRefreshing(false);
    }
  }, [
    refreshing,
    activeSection,
    loadDashboardAndSettings,
    loadCustomers,
    loadTemplates,
    loadPurchases,
    loadOrders,
    loadPayments,
    loadSubscriptions,
    loadCoupons,
    loadReviews,
    loadCards,
    loadAuditAndSecurity,
    showToast,
  ]);

  // Light haptic tick on admin buttons (phones that support it); no-op elsewhere.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest('.adm2-btn, .adm2-nav-item, button')) return;
      const nav = navigator as Navigator & { vibrate?: (p: number) => boolean };
      if (e.pointerType === 'touch' && typeof nav.vibrate === 'function') nav.vibrate(8);
    };
    document.addEventListener('pointerdown', onDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  // Global search debounce
  useEffect(() => {
    if (!adminAuthorized || globalQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<GlobalSearchResults>(
          `/api/admin2.php?action=global_search&q=${encodeURIComponent(globalQuery.trim())}`,
          { auth: true }
        );
        setSearchResults(res);
      } catch {
        setSearchResults(null);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [adminAuthorized, globalQuery]);

  const openCustomerDrawer = async (id: string) => {
    setCustomerDrawerId(id);
    setCustomerDetail(null);
    setLoadingCustomerDetail(true);
    try {
      const detail = await apiRequest<CustomerDetailResponse>(
        `/api/admin2.php?action=customer_detail&id=${encodeURIComponent(id)}`,
        { auth: true }
      );
      setCustomerDetail(detail);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load customer detail');
      setCustomerDrawerId(null);
    } finally {
      setLoadingCustomerDetail(false);
    }
  };

  const openOrderModal = async (orderId: string) => {
    setOrderModalId(orderId);
    setOrderDetail(null);
    setLoadingOrderDetail(true);
    try {
      const detail = await apiRequest<OrderDetailResponse>(
        `/api/admin2.php?action=order_detail&order_id=${encodeURIComponent(orderId)}`,
        { auth: true }
      );
      setOrderDetail(detail);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Failed to load order detail');
      setOrderModalId(null);
    } finally {
      setLoadingOrderDetail(false);
    }
  };

  const handleExportCsv = async (dataset: 'orders' | 'customers' | 'template_sales' | 'coupons' | 'audit_logs') => {
    const token = await getFreshIdToken(false);
    if (!token) throw new Error('Authentication required');
    const res = await fetch(
      `/api/admin2.php?action=export_csv&dataset=${encodeURIComponent(dataset)}&range=${encodeURIComponent(range)}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error('CSV export failed');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `smoochpage-${dataset}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${dataset} CSV`);
  };

  // Unauthorized / Loading Gate
  if (authLoading || (user && user.role === 'admin' && !adminAuthorized && loadingDashboard && !adminError)) {
    return (
      <div className="adm2-gate">
        <div className="adm2-gate-card">
          <div className="adm2-gate-icon"><Lock size={22} /></div>
          <h1>Verifying Admin Session…</h1>
          <p>Checking Firebase identity and MySQL administrator privileges.</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="adm2-gate">
        <div className="adm2-gate-card">
          <div className="adm2-gate-icon"><Lock size={22} /></div>
          <h1>SmoochPage Admin 2.0</h1>
          <p>Sign in with your administrator Firebase account to access the control plane.</p>
          {authError && <div className="adm2-banner adm2-banner-error" style={{ marginBottom: 14 }}>{authError}</div>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Link to={authPath({ next: '/admin' })} className="adm2-btn adm2-btn-primary">Sign In as Admin</Link>
            <Link to={ROUTES.home} className="adm2-btn"><ArrowLeft size={14} /> Back to Storefront</Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin' || !adminAuthorized) {
    return (
      <div className="adm2-gate">
        <div className="adm2-gate-card">
          <div className="adm2-gate-icon" style={{ background: '#fef2f2', color: '#dc2626' }}>
            <ShieldAlert size={22} />
          </div>
          <h1>Administrator Access Required</h1>
          <p>
            Signed in as <strong>{user.email}</strong> (role: <code>{user.role}</code>).
            {adminError ? ` ${adminError.message}` : ' Only MySQL-authorized administrators can open Admin 2.0.'}
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to={ROUTES.account} className="adm2-btn">My Account</Link>
            <button type="button" className="adm2-btn adm2-btn-danger" onClick={() => { void logout(); navigate(ROUTES.home); }}>
              <LogOut size={14} /> Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const pendingReviewsBadge = dashboard?.kpis.pending_reviews ?? 0;

  return (
    <div className="adm2-shell">
      <aside className={`adm2-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
        <div className="adm2-brand">
          <div className="adm2-brand-title">
            <span>SmoochPage</span>
            <span className="adm2-brand-badge">ADMIN 2.0</span>
          </div>
          <button
            type="button"
            className="adm2-btn adm2-btn-sm adm2-mobile-only"
            style={{ background: 'transparent', color: '#fff', borderColor: '#334155' }}
            onClick={() => setSidebarOpen(false)}
          >
            <X size={15} />
          </button>
        </div>

        <nav className="adm2-nav" aria-label="Admin Navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="adm2-nav-group">
              <div className="adm2-nav-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`adm2-nav-btn ${activeSection === item.id ? 'is-active' : ''}`}
                  onClick={() => {
                    setActiveSection(item.id);
                    setSidebarOpen(false);
                  }}
                >
                  <span className="adm2-nav-btn-left">
                    {item.icon}
                    <span>{item.title}</span>
                  </span>
                  {item.id === 'reviews' && pendingReviewsBadge > 0 && (
                    <span className="adm2-nav-pill">{pendingReviewsBadge}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="adm2-sidebar-foot">
          <div style={{ color: '#f8fafc', fontWeight: 600 }}>{user.name}</div>
          <div style={{ color: '#94a3b8', fontSize: 11 }}>{user.email}</div>
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            <Link to={ROUTES.home} className="adm2-btn adm2-btn-sm" style={{ flex: 1 }}>Storefront</Link>
            <button type="button" className="adm2-btn adm2-btn-sm adm2-btn-danger" onClick={() => { void logout(); navigate(ROUTES.home); }}>
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      <div className="adm2-main">
        <header className="adm2-topbar">
          <div className="adm2-topbar-left">
            <button
              type="button"
              className="adm2-btn adm2-btn-sm adm2-mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={16} />
            </button>
            <div>
              <h1 className="adm2-topbar-title">
                {NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeSection)?.title || 'Dashboard'}
              </h1>
              <div className="adm2-topbar-sub">Authoritative MySQL + Firebase Admin Control Plane</div>
            </div>
          </div>

          <div className="adm2-topbar-right">
            <div className="adm2-search-wrap">
              <Search size={14} className="adm2-search-icon" />
              <input
                className="adm2-search-input"
                placeholder="Search users, orders, templates, cards…"
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
              />
              {searchResults && globalQuery.trim().length >= 2 && (
                <div className="adm2-search-dropdown">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 11, color: '#64748b' }}>
                    <span>Search results for “{searchResults.query}”</span>
                    <button type="button" onClick={() => setGlobalQuery('')} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>Clear</button>
                  </div>
                  {searchResults.customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="adm2-btn adm2-btn-sm"
                      style={{ width: '100%', justifyContent: 'space-between', marginBottom: 4 }}
                      onClick={() => { setGlobalQuery(''); void openCustomerDrawer(c.id); }}
                    >
                      <span>User: {c.email}</span>
                      <span className="adm2-mono">{c.role}</span>
                    </button>
                  ))}
                  {searchResults.orders.map((o) => (
                    <button
                      key={o.order_id}
                      type="button"
                      className="adm2-btn adm2-btn-sm"
                      style={{ width: '100%', justifyContent: 'space-between', marginBottom: 4 }}
                      onClick={() => { setGlobalQuery(''); void openOrderModal(o.order_id); }}
                    >
                      <span className="adm2-mono">{o.order_id}</span>
                      <span>{o.status}</span>
                    </button>
                  ))}
                  {searchResults.customers.length === 0 && searchResults.orders.length === 0 && searchResults.templates.length === 0 && searchResults.cards.length === 0 && (
                    <div style={{ fontSize: 12, color: '#64748b', padding: 8 }}>No matches found.</div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              className="adm2-btn adm2-btn-sm"
              onClick={() => void refreshAll()}
              disabled={refreshing}
              aria-busy={refreshing}
            >
              <RefreshCw size={14} className={refreshing ? 'adm2-spin' : undefined} /> {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </header>

        {(refreshing || loadingDashboard) && <div className="adm2-topbar-progress" role="progressbar" aria-label="Loading" />}
        <main className="adm2-content" key={`sec-${activeSection}`}>
          {actionError && (
            <div className="adm2-banner adm2-banner-error">
              <span>{actionError}</span>
              <button type="button" className="adm2-btn adm2-btn-sm" onClick={() => setActionError(null)}>Dismiss</button>
            </div>
          )}

          {activeSection === 'overview' && (
            <OverviewSection
              data={dashboard}
              loading={loadingDashboard}
              range={range}
              onRangeChange={setRange}
              onInspectOrder={(id) => void openOrderModal(id)}
              onNavigateSection={(sec) => setActiveSection(sec)}
            />
          )}

          {activeSection === 'customers' && (
            <CustomersSection
              rows={customers}
              pagination={customersPage}
              loading={loadingCustomers}
              q={customersFilter.q}
              role={customersFilter.role}
              pro={customersFilter.pro}
              currentAdminId={user.id}
              onFilterChange={(next) => setCustomersFilter((prev) => ({ ...prev, ...next }))}
              onInspect={(id) => void openCustomerDrawer(id)}
              onDelete={(c) => {
                setConfirmState({
                  title: 'Delete Customer Account',
                  description: `Permanently delete ${c.email}? This action is audit-logged and irreversible.`,
                  confirmLabel: 'Delete Account',
                  danger: true,
                  onConfirm: async () => {
                    await apiRequest('/api/users.php?action=delete', { method: 'POST', body: { id: c.id }, auth: true });
                    showToast(`Deleted user ${c.email}`);
                    await loadCustomers();
                  },
                });
              }}
            />
          )}

          {activeSection === 'templates' && (
            <TemplatesSection
              rows={templates}
              loading={loadingTemplates}
              q={templatesFilter.q}
              status={templatesFilter.status}
              onFilterChange={(next) => setTemplatesFilter((prev) => ({ ...prev, ...next }))}
              onEdit={(tpl) => setEditingTemplate(tpl)}
            />
          )}

          {activeSection === 'packages' && <TemplatePackagesSection key={`pk-${sectionKey}`} />}

          {activeSection === 'bouquets' && <BouquetAdminSection key={`bq-${sectionKey}`} />}

          {activeSection === 'purchases' && (
            <PurchasesSection
              rows={purchases}
              pagination={purchasesPage}
              loading={loadingPurchases}
              q={purchasesFilter.q}
              status={purchasesFilter.status}
              onFilterChange={(next) => setPurchasesFilter((prev) => ({ ...prev, ...next }))}
              onInspectOrder={(orderId) => void openOrderModal(orderId)}
            />
          )}

          {activeSection === 'orders' && (
            <OrdersSection
              rows={orders}
              pagination={ordersPage}
              loading={loadingOrders}
              q={ordersFilter.q}
              status={ordersFilter.status}
              orderType={ordersFilter.order_type}
              onFilterChange={(next) => setOrdersFilter((prev) => ({ ...prev, ...next }))}
              onInspectOrder={(orderId) => void openOrderModal(orderId)}
            />
          )}

          {activeSection === 'payments' && (
            <PaymentsSection
              summary={paymentSummary}
              webhooks={webhooks}
              reconciliations={reconciliations}
              pagination={paymentsPage}
              loading={loadingPayments}
              q={paymentsFilter.q}
              onFilterChange={(next) => setPaymentsFilter((prev) => ({ ...prev, ...next }))}
              onRetryReconciliation={(recId) => {
                setConfirmState({
                  title: 'Retry Razorpay Reconciliation Refund',
                  description: `Trigger automated Razorpay refund reconciliation for ${recId}?`,
                  confirmLabel: 'Retry Refund',
                  onConfirm: async () => {
                    await apiRequest('/api/admin.php?action=retry_reconciliation', { method: 'POST', body: { id: recId }, auth: true });
                    showToast('Reconciliation retry executed');
                    await loadPayments();
                  },
                });
              }}
            />
          )}

          {activeSection === 'subscriptions' && (
            <SubscriptionsSection
              plans={subPlans}
              rows={subscriptions}
              pagination={subsPage}
              loading={loadingSubs}
              q={subsFilter.q}
              status={subsFilter.status}
              onFilterChange={(next) => setSubsFilter((prev) => ({ ...prev, ...next }))}
            />
          )}

          {activeSection === 'coupons' && (
            <CouponsSection
              coupons={coupons}
              redemptions={couponRedemptions}
              loading={loadingCoupons}
              onCreate={() => setCouponModal({ open: true, coupon: null })}
              onEdit={(c) => setCouponModal({ open: true, coupon: c })}
              onDeactivate={(c) => {
                setConfirmState({
                  title: `Deactivate Coupon ${c.code}`,
                  description: `Deactivating ${c.code} removes it from active checkout validation and site settings.`,
                  confirmLabel: 'Deactivate',
                  danger: true,
                  onConfirm: async () => {
                    await apiRequest('/api/admin.php?action=delete_coupon', { method: 'POST', body: { code: c.code }, auth: true });
                    showToast(`Deactivated coupon ${c.code}`);
                    await loadCoupons();
                  },
                });
              }}
            />
          )}

          {activeSection === 'reviews' && (
            <ReviewsSection
              reviews={reviews}
              feedbacks={feedbacks}
              pagination={reviewsPage}
              loading={loadingReviews}
              q={reviewsFilter.q}
              status={reviewsFilter.status}
              selectedIds={selectedReviewIds}
              onToggleSelect={(id) =>
                setSelectedReviewIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
              }
              onFilterChange={(next) => setReviewsFilter((prev) => ({ ...prev, ...next }))}
              onBulkModerate={(decision) => {
                setConfirmState({
                  title: `Bulk ${decision === 'delete' ? 'Delete' : 'Moderate'} Reviews`,
                  description: decision === 'delete'
                    ? `Permanently delete this review? (${selectedReviewIds.length} selected)`
                    : `Apply "${decision}" to ${selectedReviewIds.length} selected review(s)?`,
                  confirmLabel: 'Apply',
                  danger: decision === 'delete',
                  onConfirm: async () => {
                    setBusyAction(`bulk_moderate_${decision}`);
                    try {
                      await apiRequest('/api/admin2.php?action=bulk_moderate_reviews', {
                        method: 'POST',
                        body: { ids: selectedReviewIds, decision },
                        auth: true,
                      });
                      setSelectedReviewIds([]);
                      showToast(`Updated reviews (${decision})`);
                      await loadReviews();
                    } finally {
                      setBusyAction(null);
                    }
                  },
                });
              }}
            />
          )}

          {activeSection === 'cards' && (
            <CardsSection
              rows={cards}
              pagination={cardsPage}
              loading={loadingCards}
              q={cardsFilter.q}
              status={cardsFilter.status}
              onFilterChange={(next) => setCardsFilter((prev) => ({ ...prev, ...next }))}
              onToggleCard={(card) => {
                setConfirmState({
                  title: `${card.is_active ? 'Deactivate card' : 'Reactivate card'} ${card.id}`,
                  description: `${card.is_active ? 'Deactivating' : 'Reactivating'} this card changes recipient link availability immediately.`,
                  confirmLabel: card.is_active ? 'Deactivate' : 'Reactivate',
                  danger: card.is_active,
                  onConfirm: async () => {
                    await apiRequest('/api/admin2.php?action=toggle_card_status', {
                      method: 'POST',
                      body: { id: card.id, is_active: !card.is_active },
                      auth: true,
                    });
                    showToast(`Card ${card.id} updated`);
                    await loadCards();
                  },
                });
              }}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsSection
              range={range}
              onRangeChange={setRange}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeSection === 'email' && (
            <EmailAutomationCenter
              emailLogs={emailLogs}
              onSendManualEmail={async (payload) => {
                await apiRequest('/api/admin.php?action=send_email', { method: 'POST', body: payload, auth: true });
                showToast(`Email sent to ${payload.to}`);
                await loadAuditAndSecurity();
              }}
              onToast={showToast}
            />
          )}

          {activeSection === 'security' && (
            <SecuritySection
              security={securityStatus}
              auditLogs={auditLogs}
              pagination={auditPage}
              loading={loadingSecurity}
              q={auditFilter.q}
              onFilterChange={(next) => setAuditFilter((prev) => ({ ...prev, ...next }))}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsSection
              config={config}
              saving={savingSettings}
              onChange={setConfig}
              onSave={async () => {
                setSavingSettings(true);
                try {
                  await apiRequest('/api/admin.php?action=save_settings', {
                    method: 'POST',
                    body: {
                      announcement: config.announcement,
                      maintenance_mode: config.maintenanceMode,
                      pro_price_inr: config.proPriceInr,
                      bundle_price_inr: config.bundlePriceInr,
                      lifetime_price_inr: config.lifetimePriceInr,
                      support_email: config.supportEmail,
                      meta_pixel_id: config.metaPixelId,
                      ga4_id: config.ga4Id,
                      clarity_id: config.clarityId,
                      coupons: config.coupons,
                    },
                    auth: true,
                  });
                  showToast('Site settings saved');
                } finally {
                  setSavingSettings(false);
                }
              }}
            />
          )}
        </main>
      </div>

      {customerDrawerId && (
        <CustomerDetailDrawer
          detail={customerDetail}
          loading={loadingCustomerDetail}
          currentAdminId={user.id}
          onClose={() => setCustomerDrawerId(null)}
          onUpdateCustomer={async (payload) => {
            await apiRequest('/api/admin2.php?action=update_customer', { method: 'POST', body: payload, auth: true });
            showToast('Customer updated');
            await openCustomerDrawer(payload.id);
            await loadCustomers();
          }}
        />
      )}

      {orderModalId && (
        <OrderDetailModal
          detail={orderDetail}
          loading={loadingOrderDetail}
          onClose={() => setOrderModalId(null)}
          onRetryReconciliation={async (recId) => {
            await apiRequest('/api/admin.php?action=retry_reconciliation', { method: 'POST', body: { id: recId }, auth: true });
            showToast('Reconciliation retry executed');
            await openOrderModal(orderModalId);
          }}
        />
      )}

      {editingTemplate && (
        <TemplateEditorModal
          template={editingTemplate}
          onClose={() => setEditingTemplate(null)}
          onSave={async (payload) => {
            await apiRequest('/api/admin2.php?action=update_template_meta', { method: 'POST', body: payload, auth: true });
            setEditingTemplate(null);
            showToast(`Updated template ${payload.slug}`);
            await loadTemplates();
          }}
        />
      )}

      {couponModal.open && (
        <CouponEditorModal
          coupon={couponModal.coupon}
          onClose={() => setCouponModal({ open: false, coupon: null })}
          onSave={async (payload) => {
            if (!couponModal.coupon && coupons.some((c) => c.code.toUpperCase() === payload.code.toUpperCase())) {
              setActionError(`Coupon ${payload.code} already exists.`);
              setCouponModal({ open: false, coupon: null });
              return;
            }
            setBusyAction('save_coupon');
            try {
              await apiRequest('/api/admin2.php?action=save_coupon', { method: 'POST', body: payload, auth: true });
              setCouponModal({ open: false, coupon: null });
              showToast(`Saved coupon ${payload.code}`);
              await loadCoupons();
            } finally {
              setBusyAction(null);
            }
          }}
        />
      )}

      {confirmState && (
        <ConfirmActionModal
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          danger={confirmState.danger}
          busy={confirmBusy || busyAction !== null}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            setConfirmBusy(true);
            try {
              await confirmState.onConfirm();
              setConfirmState(null);
            } catch (e) {
              setActionError(e instanceof Error ? e.message : 'Action failed');
              setConfirmState(null);
            } finally {
              setConfirmBusy(false);
            }
          }}
        />
      )}

      {toast && (
        <div className="adm2-toast" role="status">
          <CheckCircle2 size={16} color="#34d399" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};
