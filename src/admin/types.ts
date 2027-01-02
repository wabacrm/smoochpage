export type AdminSection =
  | 'overview'
  | 'customers'
  | 'templates'
  | 'packages'
  | 'bouquets'
  | 'partners'
  | 'purchases'
  | 'orders'
  | 'payments'
  | 'subscriptions'
  | 'coupons'
  | 'reviews'
  | 'cards'
  | 'reports'
  | 'email'
  | 'security'
  | 'settings';

export type DateRangePreset = '7d' | '30d' | '90d' | 'all';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface DashboardKpis {
  total_users: number;
  new_users_window: number;
  total_cards: number;
  total_orders: number;
  paid_orders: number;
  failed_orders: number;
  gross_revenue_inr: number;
  refunded_inr: number;
  net_revenue_inr: number;
  window_orders: number;
  window_paid_orders: number;
  window_failed_orders: number;
  window_gross_revenue_inr: number;
  window_refunded_inr: number;
  active_subscriptions: number;
  expired_subscriptions: number;
  template_entitlements: number;
  pending_reviews: number;
  approved_reviews: number;
  pending_reconciliations: number;
  partner_commission_expense_inr?: number;
  partner_commission_pending_inr?: number;
  partner_commission_paid_inr?: number;
  partner_missing_fees_count?: number;
}

export interface RevenueSeriesPoint {
  date: string;
  label: string;
  revenue_inr: number;
  orders_paid: number;
  orders_total: number;
}

export interface DashboardResponse {
  range: DateRangePreset;
  kpis: DashboardKpis;
  charts: {
    revenue_series: RevenueSeriesPoint[];
    order_status: Record<string, number>;
    revenue_by_type_inr: Record<string, number>;
    top_templates: { slug: string; orders_count: number; revenue_inr: number }[];
    subscriptions_by_plan: Record<string, number>;
  };
  recent_orders: OrderRow[];
  recent_audits: AuditLogRow[];
}

export interface CustomerRow {
  id: string;
  auth_provider?: string;
  name: string;
  email: string;
  phone?: string;
  is_pro: boolean;
  role: 'customer' | 'admin' | string;
  created_at: number;
  last_login: number;
  paid_orders_count?: number;
  total_spent_inr?: number;
  cards_count?: number;
}

export interface CustomerDetailResponse {
  customer: CustomerRow & { firebase_uid?: string | null };
  orders: OrderRow[];
  entitlements: TemplatePurchaseRow[];
  subscriptions: SubscriptionRow[];
  cards: CardMetaRow[];
  coupon_redemptions: { id: string; coupon_code: string; order_id: string; discount_paise: number; created_at: number }[];
}

export interface TemplateRow {
  slug: string;
  template_key: string;
  title: string;
  category: string;
  category_label?: string;
  tagline?: string;
  price_inr: number;
  mrp_inr?: number;
  discount_pct?: number;
  rating?: number;
  badge?: string | null;
  emoji?: string;
  is_pro: boolean;
  is_active: boolean;
  coming_soon?: boolean;
  sort_order: number;
  approved_reviews_count?: number;
  paid_orders_count?: number;
  revenue_inr?: number;
  /** Sold outside the templates table, so there is nothing to edit here. */
  read_only?: boolean;
  price_varies?: boolean;
}

export interface TemplatePurchaseRow {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  template_slug: string;
  template_key: string;
  template_title?: string;
  order_id: string | null;
  payment_id?: string | null;
  amount_inr?: number | null;
  order_status?: string | null;
  source: string;
  status: string;
  granted_at: number;
}

export interface OrderRow {
  order_id: string;
  user_id?: string | null;
  user_email: string;
  payment_id?: string | null;
  plan: string;
  order_type?: string;
  template_slug?: string | null;
  original_amount_paise?: number | null;
  subscription_plan_code?: string | null;
  subscription_discount_paise?: number;
  coupon_code?: string | null;
  discount_paise?: number;
  discount_source?: string;
  amount_paise: number;
  amount_inr?: number;
  currency?: string;
  receipt?: string;
  status: string;
  failure_reason?: string | null;
  created_at: number;
  paid_at?: number | null;
}

export interface OrderDetailResponse {
  order: OrderRow;
  customer: { id: string; name: string; email: string; role: string; is_pro: number | boolean } | null;
  entitlements: { id: string; template_slug: string; template_key: string; source: string; status: string; granted_at: number }[];
  webhooks: WebhookLogRow[];
  reconciliation: ReconciliationRow | null;
}

export interface WebhookLogRow {
  id: string;
  event_id: string | null;
  event_type: string;
  order_id: string | null;
  payment_id: string | null;
  signature_valid: boolean;
  processed_status: string;
  created_at: number;
}

export interface ReconciliationRow {
  id: string;
  order_id: string;
  payment_id: string;
  user_id: string;
  amount_paise: number;
  currency: string;
  reason: string;
  status: string;
  refund_reference: string;
  provider_refund_id?: string | null;
  refunded_amount_paise?: number | null;
  attempt_count: number;
  last_error?: string | null;
  created_at: number;
  updated_at: number;
  resolved_at?: number | null;
}

export interface SubscriptionPlanRow {
  plan_code: string;
  name: string;
  price_inr: number;
  billing_interval: string;
  discount_percent: number;
  monthly_redemption_limit: number;
  monthly_discount_cap_inr: number | null;
  is_active: boolean;
  sort_order: number;
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  plan_code: string;
  plan_name?: string;
  order_id: string;
  payment_id?: string | null;
  status: string;
  discount_percent: number;
  monthly_redemption_limit: number;
  redemptions_used: number;
  monthly_discount_cap_paise: number;
  discount_used_paise: number;
  cycle_start: number;
  cycle_end: number;
  cancelled_at?: number | null;
  created_at: number;
}

export interface CouponRow {
  code: string;
  discount_type: 'percent' | 'flat';
  discount_value: number;
  min_order_inr: number;
  max_uses: number | null;
  used_count: number;
  expires_at: number | null;
  is_active: boolean;
  created_at: number;
}

export interface CouponRedemptionRow {
  id: string;
  coupon_code: string;
  order_id: string;
  user_id: string | null;
  user_email?: string | null;
  discount_paise: number;
  created_at: number;
}

export interface AdminReviewRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  rating: number;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: number;
}

export interface FeedbackRow {
  id: string;
  user_email: string;
  score: number | null;
  heard_from: string;
  created_at: number;
}

export interface CardMetaRow {
  id: string;
  user_id?: string | null;
  user_email: string;
  template_key: string;
  to_name: string;
  from_name: string;
  entitlement_source?: string | null;
  opens_count: number;
  visits_count: number;
  responses_count: number;
  is_active: boolean;
  has_passcode?: boolean;
  last_opened_at?: number | null;
  created_at: number;
}

export interface EmailLogRow {
  id: string;
  recipient_email: string;
  subject: string;
  template_type: string;
  status: string;
  error_message?: string | null;
  sender?: string | null;
  created_at: number;
}

export interface AuditLogRow {
  id: string;
  admin_user_id: string | null;
  admin_email?: string | null;
  action: string;
  target_type: string;
  target_id: string;
  details_json?: string | null;
  ip_address: string;
  created_at: number;
}

export interface SecurityStatus {
  firebase_project_configured: boolean;
  razorpay_mode: 'test' | 'live' | 'unconfigured' | string;
  razorpay_webhook_configured: boolean;
  smtp_configured: boolean;
  admin_users_count: number;
  unconfigured_subscription_caps: number;
  coupon_subscription_stacking_enabled: boolean;
}

export interface GlobalSearchResults {
  query: string;
  customers: CustomerRow[];
  orders: OrderRow[];
  templates: TemplateRow[];
  coupons: CouponRow[];
  cards: CardMetaRow[];
}

export interface AdminConfig {
  announcement: string;
  maintenanceMode: boolean;
  proPriceInr: number;
  bundlePriceInr: number;
  lifetimePriceInr: number;
  supportEmail: string;
  metaPixelId: string;
  ga4Id: string;
  clarityId: string;
  coupons: { code: string; type: 'percent' | 'flat'; value: number }[];
}
