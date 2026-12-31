<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/public/api/lib/admin2.php';

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL: {$label}\n");
    }
}

function createAdmin2TestDb(): PDO {
    $pdo = new PDO('sqlite::memory:');
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);

    $pdo->exec('
        CREATE TABLE users (
            id TEXT PRIMARY KEY,
            firebase_uid TEXT,
            auth_provider TEXT NOT NULL DEFAULT "email",
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT "",
            password_hash TEXT NOT NULL DEFAULT "",
            is_pro INTEGER NOT NULL DEFAULT 0,
            role TEXT NOT NULL DEFAULT "customer",
            created_at INTEGER NOT NULL,
            last_login INTEGER NOT NULL
        );
        CREATE TABLE templates (
            slug TEXT PRIMARY KEY,
            template_key TEXT NOT NULL,
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT "couple",
            category_label TEXT NOT NULL DEFAULT "Love Template",
            tagline TEXT NOT NULL DEFAULT "",
            price_inr INTEGER NOT NULL DEFAULT 49,
            mrp_inr INTEGER NOT NULL DEFAULT 0,
            discount_pct INTEGER NOT NULL DEFAULT 0,
            rating REAL NOT NULL DEFAULT 4.8,
            review_count INTEGER NOT NULL DEFAULT 0,
            likes_count INTEGER NOT NULL DEFAULT 0,
            badge TEXT NULL,
            is_dark_special INTEGER NOT NULL DEFAULT 0,
            coming_soon INTEGER NOT NULL DEFAULT 0,
            gradient TEXT NOT NULL DEFAULT "",
            accent TEXT NOT NULL DEFAULT "#E04D6D",
            emoji TEXT NOT NULL DEFAULT "💌",
            is_pro INTEGER NOT NULL DEFAULT 1,
            is_active INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NULL
        );
        CREATE TABLE coupons (
            code TEXT PRIMARY KEY,
            discount_type TEXT NOT NULL DEFAULT "percent",
            discount_value INTEGER NOT NULL,
            min_order_inr INTEGER NOT NULL DEFAULT 0,
            max_uses INTEGER NULL,
            used_count INTEGER NOT NULL DEFAULT 0,
            expires_at INTEGER NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE site_settings (
            setting_key TEXT PRIMARY KEY,
            setting_value TEXT NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE reviews (
            id TEXT PRIMARY KEY,
            slug TEXT NOT NULL,
            name TEXT NOT NULL,
            city TEXT NOT NULL DEFAULT "India",
            rating INTEGER NOT NULL DEFAULT 5,
            text TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT "pending",
            created_at INTEGER NOT NULL
        );
        CREATE TABLE feedbacks (
            id TEXT PRIMARY KEY,
            user_email TEXT NOT NULL DEFAULT "",
            score INTEGER NULL,
            heard_from TEXT NOT NULL DEFAULT "",
            created_at INTEGER NOT NULL
        );
        CREATE TABLE orders (
            order_id TEXT PRIMARY KEY,
            user_id TEXT NULL,
            user_email TEXT NOT NULL DEFAULT "",
            payment_id TEXT NULL,
            razorpay_signature TEXT NULL,
            plan TEXT NOT NULL,
            order_type TEXT NOT NULL DEFAULT "legacy_plan",
            template_slug TEXT NULL,
            original_amount_paise INTEGER NULL,
            subscription_id TEXT NULL,
            subscription_plan_code TEXT NULL,
            subscription_discount_paise INTEGER NOT NULL DEFAULT 0,
            coupon_code TEXT NULL,
            discount_paise INTEGER NOT NULL DEFAULT 0,
            discount_source TEXT NOT NULL DEFAULT "none",
            amount_paise INTEGER NOT NULL,
            currency TEXT NOT NULL DEFAULT "INR",
            receipt TEXT NOT NULL DEFAULT "",
            status TEXT NOT NULL DEFAULT "created",
            failure_reason TEXT NULL,
            created_at INTEGER NOT NULL,
            paid_at INTEGER NULL
        );
        CREATE TABLE purchases (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            order_id TEXT NOT NULL,
            plan TEXT NOT NULL,
            template_slug TEXT NULL,
            credits_total INTEGER NOT NULL DEFAULT 1,
            credits_remaining INTEGER NOT NULL DEFAULT 1,
            status TEXT NOT NULL DEFAULT "active",
            expires_at INTEGER NULL,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE cards (
            id TEXT PRIMARY KEY,
            user_id TEXT NULL,
            purchase_id TEXT NULL,
            entitlement_source TEXT NULL,
            user_email TEXT NOT NULL DEFAULT "",
            template_key TEXT NOT NULL,
            to_name TEXT NOT NULL,
            from_name TEXT NOT NULL,
            payload_json TEXT NOT NULL,
            passcode_hash TEXT NULL,
            opens_count INTEGER NOT NULL DEFAULT 0,
            visits_count INTEGER NOT NULL DEFAULT 0,
            responses_count INTEGER NOT NULL DEFAULT 0,
            is_active INTEGER NOT NULL DEFAULT 1,
            last_opened_at INTEGER NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NULL
        );
        CREATE TABLE coupon_redemptions (
            id TEXT PRIMARY KEY,
            coupon_code TEXT NOT NULL,
            order_id TEXT NOT NULL,
            user_id TEXT NULL,
            discount_paise INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE payment_webhook_logs (
            id TEXT PRIMARY KEY,
            event_id TEXT NULL,
            event_type TEXT NOT NULL,
            order_id TEXT NULL,
            payment_id TEXT NULL,
            signature_valid INTEGER NOT NULL DEFAULT 0,
            payload_json TEXT NOT NULL,
            processed_status TEXT NOT NULL DEFAULT "received",
            created_at INTEGER NOT NULL
        );
        CREATE TABLE email_logs (
            id TEXT PRIMARY KEY,
            user_id TEXT NULL,
            recipient_email TEXT NOT NULL,
            subject TEXT NOT NULL,
            template_type TEXT NOT NULL DEFAULT "transactional",
            status TEXT NOT NULL DEFAULT "queued",
            error_message TEXT NULL,
            created_at INTEGER NOT NULL
        );
        CREATE TABLE admin_audit_logs (
            id TEXT PRIMARY KEY,
            admin_user_id TEXT NULL,
            action TEXT NOT NULL,
            target_type TEXT NOT NULL DEFAULT "",
            target_id TEXT NOT NULL DEFAULT "",
            details_json TEXT NULL,
            ip_address TEXT NOT NULL DEFAULT "",
            created_at INTEGER NOT NULL
        );
        CREATE TABLE subscription_plans (
            plan_code TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            price_inr INTEGER NOT NULL,
            billing_interval TEXT NOT NULL DEFAULT "monthly",
            discount_percent INTEGER NOT NULL,
            monthly_redemption_limit INTEGER NOT NULL,
            monthly_discount_cap_inr INTEGER NULL DEFAULT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NULL
        );
        CREATE TABLE template_entitlements (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            template_slug TEXT NOT NULL,
            template_key TEXT NOT NULL,
            order_id TEXT NULL,
            source TEXT NOT NULL DEFAULT "purchase",
            status TEXT NOT NULL DEFAULT "active",
            granted_at INTEGER NOT NULL
        );
        CREATE TABLE subscriptions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            plan_code TEXT NOT NULL,
            order_id TEXT NOT NULL,
            payment_id TEXT NULL,
            status TEXT NOT NULL DEFAULT "active",
            discount_percent INTEGER NOT NULL,
            monthly_redemption_limit INTEGER NOT NULL,
            redemptions_used INTEGER NOT NULL DEFAULT 0,
            monthly_discount_cap_paise INTEGER NOT NULL DEFAULT 0,
            discount_used_paise INTEGER NOT NULL DEFAULT 0,
            cycle_start INTEGER NOT NULL,
            cycle_end INTEGER NOT NULL,
            cancelled_at INTEGER NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE TABLE payment_reconciliations (
            id TEXT PRIMARY KEY,
            order_id TEXT NOT NULL,
            payment_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            amount_paise INTEGER NOT NULL,
            currency TEXT NOT NULL DEFAULT "INR",
            reason TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT "reconciliation_required",
            refund_reference TEXT NOT NULL,
            provider_refund_id TEXT NULL,
            refunded_amount_paise INTEGER NULL,
            attempt_count INTEGER NOT NULL DEFAULT 0,
            lease_token TEXT NULL,
            lease_expires_at INTEGER NULL,
            last_error TEXT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            resolved_at INTEGER NULL
        );
    ');

    return $pdo;
}

// 1. Verify admin2.php enforces requireAdminUser before routing
$admin2Source = file_get_contents(dirname(__DIR__) . '/public/api/admin2.php');
assertTrue($admin2Source !== false && str_contains($admin2Source, '$admin = requireAdminUser($pdo);'), 'admin2.php calls requireAdminUser($pdo)');
assertTrue($admin2Source !== false && !str_contains($admin2Source, 'X-Admin-Pin'), 'admin2.php does not reference X-Admin-Pin');

$now = 1765780000;
$pdo = createAdmin2TestDb();

// Seed users (1 admin, 2 customers, including formula-injection-like name to test CSV safety)
$pdo->prepare('INSERT INTO users (id, name, email, phone, password_hash, is_pro, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['usr_admin1', 'Owner Admin', 'owner@smoochpage.store', '', 'secret_hash_should_never_leak', 1, 'admin', $now - 864000, $now - 60]);
$pdo->prepare('INSERT INTO users (id, name, email, phone, password_hash, is_pro, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['usr_cust1', '=HYPERLINK("http://evil.example","Click")', 'alice@example.com', '9999999999', 'hash2', 0, 'customer', $now - 7200, $now - 300]);
$pdo->prepare('INSERT INTO users (id, name, email, phone, password_hash, is_pro, role, created_at, last_login) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['usr_cust2', 'Bob 100%', 'bob@example.com', '', 'hash3', 0, 'customer', $now - 3600, $now - 100]);

// Seed templates (free bday + paid loveos)
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, mrp_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['birthday-special', 'bday', 'Birthday Special', 'birthday', 0, 49, 0, 1, 1, $now - 50000]);
$pdo->prepare('INSERT INTO templates (slug, template_key, title, category, price_inr, mrp_inr, is_pro, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['loveflix', 'loveos', 'LoveFlix', 'proposal', 149, 499, 1, 1, 2, $now - 50000]);

// Seed subscription plans with NULL cap
$pdo->prepare('INSERT INTO subscription_plans (plan_code, name, price_inr, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order, created_at) VALUES (?, ?, ?, ?, ?, NULL, 1, 1, ?)')
    ->execute(['creator_starter', 'Creator Starter', 99, 15, 5, $now - 50000]);

// Seed orders (1 paid, 1 refunded, 1 failed)
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, payment_id, razorpay_signature, plan, order_type, template_slug, amount_paise, status, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['ord_paid1', 'usr_cust1', 'alice@example.com', 'pay_1', 'sig_secret_1', 'loveflix', 'template', 'loveflix', 14900, 'paid', $now - 3600, $now - 3500]);
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, payment_id, razorpay_signature, plan, order_type, template_slug, amount_paise, status, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['ord_ref1', 'usr_cust2', 'bob@example.com', 'pay_2', 'sig_secret_2', 'loveflix', 'template', 'loveflix', 4900, 'refunded', $now - 7200, $now - 7100]);
$pdo->prepare('INSERT INTO orders (order_id, user_id, user_email, payment_id, razorpay_signature, plan, order_type, template_slug, amount_paise, status, failure_reason, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['ord_fail1', 'usr_cust2', 'bob@example.com', null, null, 'loveflix', 'template', 'loveflix', 14900, 'failed', 'Payment declined', $now - 1800]);

// Seed entitlement, subscription, card (with private payload_json & passcode_hash), review, coupon
$pdo->prepare('INSERT INTO template_entitlements (id, user_id, template_slug, template_key, order_id, source, status, granted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['ent_1', 'usr_cust1', 'loveflix', 'loveos', 'ord_paid1', 'purchase', 'active', $now - 3500]);
$pdo->prepare('INSERT INTO subscriptions (id, user_id, plan_code, order_id, status, discount_percent, monthly_redemption_limit, redemptions_used, monthly_discount_cap_paise, discount_used_paise, cycle_start, cycle_end, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['sub_1', 'usr_cust1', 'creator_starter', 'ord_paid1', 'active', 15, 5, 1, 10000, 2235, $now - 86400, $now + 86400 * 29, $now - 86400, $now - 86400]);
$pdo->prepare('INSERT INTO cards (id, user_id, entitlement_source, user_email, template_key, to_name, from_name, payload_json, passcode_hash, opens_count, visits_count, responses_count, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['cardabc1', 'usr_cust1', 'template_purchase', 'alice@example.com', 'loveos', 'Priya', 'Alice', '{"secret_note":"DO NOT EXPOSE"}', '$2y$10$secrethash', 4, 5, 1, 1, $now - 2000]);
$pdo->prepare('INSERT INTO reviews (id, slug, name, city, rating, text, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    ->execute(['rev_1', 'loveflix', 'Alice', 'Mumbai', 5, 'Amazing!', 'pending', $now - 1000]);

// bouquet_orders exists but is empty for the first dashboard assertions
$pdo->exec('CREATE TABLE bouquet_orders (order_id TEXT PRIMARY KEY, bouquet_id TEXT NOT NULL, user_id TEXT NOT NULL, amount_paise INTEGER NOT NULL, currency TEXT NOT NULL, status TEXT NOT NULL, payment_id TEXT, razorpay_signature TEXT, failure_reason TEXT, refund_id TEXT, refunded_at INTEGER, created_at INTEGER NOT NULL, paid_at INTEGER)');

// 2. Dashboard KPIs
$dash = admin2GetDashboard($pdo, '30d', $now);
assertTrue($dash['kpis']['total_users'] === 3, 'dashboard counts 3 users');
assertTrue($dash['kpis']['gross_revenue_inr'] === 198.0, 'dashboard gross revenue counts refunded money too');
assertTrue($dash['kpis']['refunded_inr'] === 49.0, 'dashboard refunded revenue is 49');
assertTrue($dash['kpis']['net_revenue_inr'] === 149.0, 'a refund is taken off once');
assertTrue($dash['kpis']['active_subscriptions'] === 1, 'dashboard active subscriptions is 1');
assertTrue($dash['kpis']['pending_reviews'] === 1, 'dashboard pending reviews is 1');

// 2b. 3D Bouquet orders count toward revenue
$bqIns = $pdo->prepare('INSERT INTO bouquet_orders (order_id, bouquet_id, user_id, amount_paise, currency, status, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
$bqIns->execute(['order_bq1', 'bq_1', 'usr_cust1', 5500, 'INR', 'paid', $now - 500, $now - 400]);
$bqIns->execute(['order_bq2', 'bq_2', 'usr_cust1', 900, 'INR', 'created', $now - 300, null]);
$dashBq = admin2GetDashboard($pdo, '30d', $now);
assertTrue($dashBq['kpis']['gross_revenue_inr'] === 253.0, 'paid bouquet order adds 55 to gross revenue');
assertTrue($dashBq['kpis']['net_revenue_inr'] === 204.0, 'paid bouquet order adds 55 to net revenue');
assertTrue($dashBq['charts']['revenue_by_type_inr']['bouquet'] === 55.0, 'bouquet revenue reported by type');
assertTrue($dashBq['kpis']['window_gross_revenue_inr'] >= 55.0, 'bouquet revenue in window revenue');

// 3. Global Search LIKE escaping & privacy
$searchWildcard = admin2GlobalSearch($pdo, '100%');
assertTrue(count($searchWildcard['customers']) === 1 && $searchWildcard['customers'][0]['id'] === 'usr_cust2', 'global search escapes % wildcard');
$searchCard = admin2GlobalSearch($pdo, 'cardabc1');
assertTrue(count($searchCard['cards']) === 1, 'global search finds card metadata');
assertTrue(!array_key_exists('payload_json', $searchCard['cards'][0]) && !array_key_exists('passcode_hash', $searchCard['cards'][0]), 'global search never exposes card payload_json or passcode_hash');

// 4. Customer detail & self/last-admin demotion guards
$custDetail = admin2GetCustomerDetail($pdo, 'usr_cust1');
assertTrue($custDetail !== null && !array_key_exists('password_hash', $custDetail['customer']), 'customer detail hides password_hash');
assertTrue(count($custDetail['entitlements']) === 1, 'customer detail includes template entitlements');

$selfDemoteBlocked = false;
try {
    admin2UpdateCustomer($pdo, ['id' => 'usr_admin1'], ['id' => 'usr_admin1', 'role' => 'customer']);
} catch (DomainException $e) {
    $selfDemoteBlocked = true;
}
assertTrue($selfDemoteBlocked, 'admin cannot demote self');

// 5. Order detail hides razorpay_signature
$ordDetail = admin2GetOrderDetail($pdo, 'ord_paid1');
assertTrue($ordDetail !== null && !array_key_exists('razorpay_signature', $ordDetail['order']), 'order detail hides razorpay_signature');

// 6. Template canonical free guard & metadata update
$freePriceBlocked = false;
try {
    admin2UpdateTemplateMeta($pdo, 'usr_admin1', ['slug' => 'birthday-special', 'title' => 'Birthday Special', 'price_inr' => 49]);
} catch (InvalidArgumentException $e) {
    $freePriceBlocked = true;
}
assertTrue($freePriceBlocked, 'canonical free template cannot be given non-zero price');

$tplRes = admin2UpdateTemplateMeta($pdo, 'usr_admin1', ['slug' => 'loveflix', 'title' => 'LoveFlix Deluxe', 'price_inr' => 149, 'is_active' => true]);
assertTrue($tplRes['slug'] === 'loveflix', 'paid template metadata update succeeds');

// 7. Subscriptions preserve NULL monthly_discount_cap_inr
$subs = admin2ListSubscriptions($pdo, []);
assertTrue($subs['plans'][0]['monthly_discount_cap_inr'] === null, 'subscription plan preserves NULL monthly_discount_cap_inr');

// 8. Coupons save & sync to site_settings
$cRes = admin2SaveCoupon($pdo, 'usr_admin1', ['code' => 'valentine25', 'discount_type' => 'percent', 'discount_value' => 25, 'is_active' => true]);
assertTrue($cRes['code'] === 'VALENTINE25' && $cRes['is_active'] === true, 'coupon normalized and saved');
$settingsRow = $pdo->query("SELECT setting_value FROM site_settings WHERE setting_key = 'config'")->fetchColumn();
assertTrue(is_string($settingsRow) && str_contains($settingsRow, 'VALENTINE25'), 'coupon synced to site_settings');

// 9. Bulk review moderation
$modRes = admin2BulkModerateReviews($pdo, 'usr_admin1', ['rev_1'], 'approved');
assertTrue($modRes['affected'] === 1, 'bulk review moderation updates 1 row');

// 10. Cards metadata never exposes payload_json or passcode_hash
$cardsMeta = admin2ListCardsMetadata($pdo, []);
assertTrue(count($cardsMeta['cards']) === 1 && $cardsMeta['cards'][0]['has_passcode'] === true, 'card metadata reports has_passcode=true');
assertTrue(!array_key_exists('payload_json', $cardsMeta['cards'][0]) && !array_key_exists('passcode_hash', $cardsMeta['cards'][0]), 'card metadata never exposes payload_json or passcode_hash');

// 11. CSV formula injection protection
assertTrue(admin2SanitizeCsvCell('=CMD()') === "'=CMD()", 'CSV prefixes = with single quote');
assertTrue(admin2SanitizeCsvCell('+123') === "'+123", 'CSV prefixes + with single quote');
assertTrue(admin2SanitizeCsvCell('-123') === "'-123", 'CSV prefixes - with single quote');
assertTrue(admin2SanitizeCsvCell('@SUM(A1)') === "'@SUM(A1)", 'CSV prefixes @ with single quote');

$csvExport = admin2BuildExportDataset($pdo, 'customers');
assertTrue(str_contains($csvExport['csv'], "'=HYPERLINK("), 'customers CSV export sanitizes formula-prefixed customer names');

// 12. Security status hides secrets
$sec = admin2ListAuditAndSecurity($pdo, [], [
    'firebase_project_id' => 'smoochpage',
    'razorpay_key_id' => 'rzp_test_123',
    'razorpay_key_secret' => 'SUPER_SECRET_SHOULD_NOT_APPEAR',
    'razorpay_webhook_secret' => 'WEBHOOK_SECRET',
    'smtp_host' => 'smtp.hostinger.com',
    'smtp_user' => 'noreply@smoochpage.store',
]);
$secJson = json_encode($sec);
assertTrue($sec['security_status']['razorpay_mode'] === 'test', 'security status reports test mode');
assertTrue(is_string($secJson) && !str_contains($secJson, 'SUPER_SECRET_SHOULD_NOT_APPEAR') && !str_contains($secJson, 'WEBHOOK_SECRET'), 'security status never exposes secrets');

echo "Admin2 PHP tests: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
