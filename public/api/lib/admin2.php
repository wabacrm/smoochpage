<?php
declare(strict_types=1);

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/audit.php';
require_once __DIR__ . '/coupons.php';
require_once __DIR__ . '/catalog.php';

/**
 * Escapes LIKE wildcards so user-supplied search strings cannot broaden matches.
 */
function admin2EscapeLike(string $term): string {
    return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term);
}

/**
 * Resolves a date-range preset into a start Unix timestamp (0 for 'all').
 *
 * @return array{range: string, start_ts: int, end_ts: int, bucket_days: int}
 */
function admin2ResolveDateRange(string $rawRange, ?int $now = null): array {
    $now = $now ?? time();
    $range = strtolower(trim($rawRange));
    if (!in_array($range, ['7d', '30d', '90d', 'all'], true)) {
        $range = '30d';
    }
    $daysMap = [
        '7d' => 7,
        '30d' => 30,
        '90d' => 90,
        'all' => 0,
    ];
    $days = $daysMap[$range];
    $startTs = $days > 0 ? ($now - ($days * 86400)) : 0;
    return [
        'range' => $range,
        'start_ts' => $startTs,
        'end_ts' => $now,
        'bucket_days' => $days > 0 ? $days : 30,
    ];
}

/**
 * Normalizes pagination parameters safely.
 *
 * @return array{page: int, limit: int, offset: int}
 */
function admin2PaginationParams(mixed $rawPage, mixed $rawLimit, int $defaultLimit = 20, int $maxLimit = 100): array {
    $page = max(1, (int)$rawPage);
    $limit = (int)$rawLimit;
    if ($limit <= 0) {
        $limit = $defaultLimit;
    }
    $limit = max(1, min($maxLimit, $limit));
    return [
        'page' => $page,
        'limit' => $limit,
        'offset' => ($page - 1) * $limit,
    ];
}

/**
 * Sanitizes a CSV cell against spreadsheet formula injection (CSV/Excel/Sheets).
 * Any value starting with =, +, -, @, tab, or CR is prefixed with a single quote.
 */
function admin2SanitizeCsvCell(mixed $value): string {
    if ($value === null) {
        return '';
    }
    if (is_bool($value)) {
        return $value ? 'true' : 'false';
    }
    $str = (string)$value;
    $str = str_replace(["\r\n", "\r", "\n"], ' ', $str);
    $trimmed = ltrim($str);
    if ($str !== '' && (
        in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)
        || ($trimmed !== '' && in_array($trimmed[0], ['=', '+', '-', '@'], true))
    )) {
        $str = "'" . $str;
    }
    return $str;
}

/**
 * Formats rows as RFC 4180 CSV with UTF-8 BOM and formula-injection protection.
 *
 * @param array<int, string> $headers
 * @param array<int, array<int, mixed>> $rows
 */
function admin2BuildCsv(array $headers, array $rows): string {
    $stream = fopen('php://temp', 'r+');
    if ($stream === false) {
        throw new RuntimeException('Unable to allocate CSV buffer');
    }
    fputcsv($stream, array_map('admin2SanitizeCsvCell', $headers), ',', '"', '\\');
    foreach ($rows as $row) {
        $safeRow = [];
        foreach ($row as $cell) {
            $safeRow[] = admin2SanitizeCsvCell($cell);
        }
        fputcsv($stream, $safeRow, ',', '"', '\\');
    }
    rewind($stream);
    $csv = stream_get_contents($stream);
    fclose($stream);
    return is_string($csv) ? $csv : '';
}

/**
 * Checks if a table exists in either MariaDB/MySQL or SQLite.
 */
function admin2TableExists(PDO $pdo, string $table): bool {
    static $cache = [];
    $key = spl_object_id($pdo) . ':' . $table;
    if (array_key_exists($key, $cache)) {
        return $cache[$key];
    }
    try {
        $driver = (string)$pdo->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            $stmt = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1");
            $stmt->execute([$table]);
            $cache[$key] = (bool)$stmt->fetchColumn();
        } else {
            $stmt = $pdo->prepare('SHOW TABLES LIKE ?');
            $stmt->execute([$table]);
            $cache[$key] = (bool)$stmt->fetchColumn();
        }
    } catch (Throwable $e) {
        $cache[$key] = false;
    }
    return $cache[$key];
}

/**
 * Returns comprehensive Admin 2.0 dashboard KPIs, time-series, and activity feeds.
 */
function admin2GetDashboard(PDO $pdo, string $rawRange = '30d', ?int $now = null): array {
    $now = $now ?? time();
    $window = admin2ResolveDateRange($rawRange, $now);
    $startTs = $window['start_ts'];

    $totalUsers = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    $newUsersStmt = $pdo->prepare('SELECT COUNT(*) FROM users WHERE created_at >= ?');
    $newUsersStmt->execute([$startTs]);
    $newUsersWindow = (int)$newUsersStmt->fetchColumn();

    $totalCards = (int)$pdo->query('SELECT COUNT(*) FROM cards WHERE is_active = 1')->fetchColumn();
    $pendingReviews = (int)$pdo->query("SELECT COUNT(*) FROM reviews WHERE status = 'pending'")->fetchColumn();
    $approvedReviews = (int)$pdo->query("SELECT COUNT(*) FROM reviews WHERE status = 'approved'")->fetchColumn();

    $activeSubs = 0;
    $expiredSubs = 0;
    $subPlanCounts = [];
    if (admin2TableExists($pdo, 'subscriptions')) {
        $subRows = $pdo->query('SELECT plan_code, status, cycle_end FROM subscriptions')->fetchAll();
        foreach ($subRows as $sub) {
            $st = (string)($sub['status'] ?? '');
            $cycleEnd = (int)($sub['cycle_end'] ?? 0);
            if ($st === 'active' && ($cycleEnd === 0 || $cycleEnd >= $now)) {
                $activeSubs++;
            } elseif ($st === 'expired' || ($st === 'active' && $cycleEnd > 0 && $cycleEnd < $now)) {
                $expiredSubs++;
            }
            $code = (string)($sub['plan_code'] ?? 'unknown');
            $subPlanCounts[$code] = ($subPlanCounts[$code] ?? 0) + 1;
        }
    }

    $entitlementsCount = 0;
    if (admin2TableExists($pdo, 'template_entitlements')) {
        $entitlementsCount = (int)$pdo->query("SELECT COUNT(*) FROM template_entitlements WHERE status = 'active'")->fetchColumn();
    }

    $pendingReconciliations = 0;
    if (admin2TableExists($pdo, 'payment_reconciliations')) {
        $pendingReconciliations = (int)$pdo->query(
            "SELECT COUNT(*) FROM payment_reconciliations WHERE status IN ('reconciliation_required', 'refund_pending', 'refund_processing', 'refund_failed')"
        )->fetchColumn();
    }

    $orderRows = $pdo->query(
        'SELECT order_id, order_type, plan, template_slug, amount_paise, discount_paise, subscription_discount_paise, status, created_at, paid_at
         FROM orders ORDER BY created_at ASC'
    )->fetchAll();

    // 3D Bouquet Studio orders are kept in bouquet_orders. Count them in every revenue figure.
    $bouquetOrderRows = [];
    if (admin2TableExists($pdo, 'bouquet_orders')) {
        $bouquetOrderRows = $pdo->query(
            "SELECT order_id, 'bouquet' AS order_type, NULL AS plan, '3d-bouquet' AS template_slug, amount_paise,
                    0 AS discount_paise, 0 AS subscription_discount_paise, status, created_at, paid_at
             FROM bouquet_orders ORDER BY created_at ASC"
        )->fetchAll();
        $orderRows = array_merge($orderRows, $bouquetOrderRows);
    }

    // Special gifts keep their own orders too. They count as template sales, under each gift's name.
    $specialOrderRows = [];
    if (admin2TableExists($pdo, 'special_orders')) {
        $specialOrderRows = $pdo->query(
            "SELECT order_id, 'template' AS order_type, NULL AS plan, product AS template_slug, amount_paise,
                    0 AS discount_paise, 0 AS subscription_discount_paise, status, created_at, paid_at
             FROM special_orders ORDER BY created_at ASC"
        )->fetchAll();
        $orderRows = array_merge($orderRows, $specialOrderRows);
    }

    $grossPaidPaiseAll = 0;
    $refundedPaiseAll = 0;
    $paidOrdersAll = 0;
    $failedOrdersAll = 0;
    $windowGrossPaise = 0;
    $windowRefundedPaise = 0;
    $windowOrdersCount = 0;
    $windowPaidCount = 0;
    $windowFailedCount = 0;
    $statusCounts = [
        'created' => 0,
        'paid' => 0,
        'failed' => 0,
        'refunded' => 0,
        'reconciliation_required' => 0,
    ];
    $revenueByType = [
        'template' => 0,
        'subscription' => 0,
        'legacy_plan' => 0,
        'bouquet' => 0,
    ];

    $days = $window['range'] === 'all' ? 30 : $window['bucket_days'];
    $series = [];
    for ($i = $days - 1; $i >= 0; $i--) {
        $dayKey = gmdate('Y-m-d', $now - ($i * 86400));
        $series[$dayKey] = [
            'date' => $dayKey,
            'label' => gmdate('M j', $now - ($i * 86400)),
            'revenue_inr' => 0.0,
            'orders_paid' => 0,
            'orders_total' => 0,
        ];
    }

    foreach ($orderRows as $ord) {
        $st = (string)($ord['status'] ?? 'created');
        $amt = (int)($ord['amount_paise'] ?? 0);
        $ts = (int)($ord['created_at'] ?? 0);
        $paidTs = (int)($ord['paid_at'] ?? $ts);
        $type = (string)($ord['order_type'] ?? 'legacy_plan');

        if ($st === 'paid') {
            $grossPaidPaiseAll += $amt;
            $paidOrdersAll++;
        } elseif ($st === 'refunded') {
            $refundedPaiseAll += $amt;
        } elseif ($st === 'failed') {
            $failedOrdersAll++;
        }

        if ($ts >= $startTs) {
            $windowOrdersCount++;
            $statusCounts[$st] = ($statusCounts[$st] ?? 0) + 1;
            if ($st === 'paid') {
                $windowGrossPaise += $amt;
                $windowPaidCount++;
                $revenueByType[$type] = ($revenueByType[$type] ?? 0) + $amt;
            } elseif ($st === 'refunded') {
                $windowRefundedPaise += $amt;
            } elseif ($st === 'failed') {
                $windowFailedCount++;
            }

            $bucketDay = gmdate('Y-m-d', $st === 'paid' && $paidTs > 0 ? $paidTs : $ts);
            if (isset($series[$bucketDay])) {
                $series[$bucketDay]['orders_total']++;
                if ($st === 'paid') {
                    $series[$bucketDay]['orders_paid']++;
                    $series[$bucketDay]['revenue_inr'] = round($series[$bucketDay]['revenue_inr'] + ($amt / 100), 2);
                }
            }
        }
    }

    $topTemplatesStmt = $pdo->prepare(
        "SELECT COALESCE(template_slug, plan) AS slug, COUNT(*) AS orders_count, COALESCE(SUM(amount_paise), 0) AS revenue_paise
         FROM orders
         WHERE status = 'paid' AND created_at >= ?
         GROUP BY COALESCE(template_slug, plan)
         ORDER BY revenue_paise DESC, orders_count DESC
         LIMIT 6"
    );
    $topTemplatesStmt->execute([$startTs]);
    $topTemplates = [];
    foreach ($topTemplatesStmt->fetchAll() as $row) {
        $topTemplates[] = [
            'slug' => (string)$row['slug'],
            'orders_count' => (int)$row['orders_count'],
            'revenue_inr' => round(((int)$row['revenue_paise']) / 100, 2),
        ];
    }

    $bqPaidWindow = 0;
    $bqPaidCount = 0;
    foreach ($bouquetOrderRows as $bq) {
        if ((string)$bq['status'] === 'paid' && (int)$bq['created_at'] >= $startTs) {
            $bqPaidWindow += (int)$bq['amount_paise'];
            $bqPaidCount++;
        }
    }
    if ($bqPaidCount > 0) {
        $topTemplates[] = ['slug' => '3d-bouquet', 'orders_count' => $bqPaidCount, 'revenue_inr' => round($bqPaidWindow / 100, 2)];
    }
    $specialSales = [];
    foreach ($specialOrderRows as $sp) {
        if ((string)$sp['status'] === 'paid' && (int)$sp['created_at'] >= $startTs) {
            $slug = (string)$sp['template_slug'];
            $specialSales[$slug] ??= ['slug' => $slug, 'orders_count' => 0, 'revenue_inr' => 0];
            $specialSales[$slug]['orders_count']++;
            $specialSales[$slug]['revenue_inr'] = round($specialSales[$slug]['revenue_inr'] + (int)$sp['amount_paise'] / 100, 2);
        }
    }
    if ($bqPaidCount > 0 || $specialSales) {
        array_push($topTemplates, ...array_values($specialSales));
        usort($topTemplates, static fn(array $a, array $b): int => $b['revenue_inr'] <=> $a['revenue_inr']);
        $topTemplates = array_slice($topTemplates, 0, 6);
    }

    $recentOrders = $pdo->query(
        'SELECT order_id, payment_id, user_email, plan, order_type, template_slug, amount_paise, status, created_at
         FROM orders ORDER BY created_at DESC LIMIT 8'
    )->fetchAll();
    foreach ($recentOrders as &$ro) {
        $ro['amount_paise'] = (int)$ro['amount_paise'];
        $ro['amount_inr'] = round($ro['amount_paise'] / 100, 2);
        $ro['created_at'] = (int)$ro['created_at'];
    }

    $recentAudits = $pdo->query(
        'SELECT a.id, a.admin_user_id, u.email AS admin_email, a.action, a.target_type, a.target_id, a.ip_address, a.created_at
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_user_id
         ORDER BY a.created_at DESC LIMIT 8'
    )->fetchAll();

    // Partner commissions are reported SEPARATELY as an expense so underlying store revenue is never double-counted.
    $partnerExpense = [
        'commission_expense_paise' => 0,
        'commission_pending_paise' => 0,
        'commission_paid_paise' => 0,
        'missing_fee_count' => 0,
    ];
    try {
        require_once __DIR__ . '/referrals.php';
        $partnerExpense = referralGetAdminExpenseSummary($pdo, $startTs);
    } catch (Throwable $e) {
        // Keep admin dashboard resilient if referral migration has not run yet
    }

    return [
        'range' => $window['range'],
        'kpis' => [
            'total_users' => $totalUsers,
            'new_users_window' => $newUsersWindow,
            'total_cards' => $totalCards,
            'total_orders' => count($orderRows),
            'paid_orders' => $paidOrdersAll,
            'failed_orders' => $failedOrdersAll,
            'gross_revenue_inr' => round($grossPaidPaiseAll / 100, 2),
            'refunded_inr' => round($refundedPaiseAll / 100, 2),
            'net_revenue_inr' => round(max(0, $grossPaidPaiseAll - $refundedPaiseAll) / 100, 2),
            'window_orders' => $windowOrdersCount,
            'window_paid_orders' => $windowPaidCount,
            'window_failed_orders' => $windowFailedCount,
            'window_gross_revenue_inr' => round($windowGrossPaise / 100, 2),
            'window_refunded_inr' => round($windowRefundedPaise / 100, 2),
            'active_subscriptions' => $activeSubs,
            'expired_subscriptions' => $expiredSubs,
            'template_entitlements' => $entitlementsCount,
            'pending_reviews' => $pendingReviews,
            'approved_reviews' => $approvedReviews,
            'pending_reconciliations' => $pendingReconciliations,
            'partner_commission_expense_inr' => round($partnerExpense['commission_expense_paise'] / 100, 2),
            'partner_commission_pending_inr' => round($partnerExpense['commission_pending_paise'] / 100, 2),
            'partner_commission_paid_inr' => round($partnerExpense['commission_paid_paise'] / 100, 2),
            'partner_missing_fees_count' => $partnerExpense['missing_fee_count'],
        ],
        'charts' => [
            'revenue_series' => array_values($series),
            'order_status' => $statusCounts,
            'revenue_by_type_inr' => [
                'template' => round($revenueByType['template'] / 100, 2),
                'subscription' => round($revenueByType['subscription'] / 100, 2),
                'legacy_plan' => round($revenueByType['legacy_plan'] / 100, 2),
                'bouquet' => round($revenueByType['bouquet'] / 100, 2),
            ],
            'top_templates' => $topTemplates,
            'subscriptions_by_plan' => $subPlanCounts,
        ],
        'recent_orders' => $recentOrders,
        'recent_audits' => $recentAudits,
    ];
}

/**
 * Global search across customers, orders, templates, coupons, and card metadata.
 * Never returns card payload_json, passcode_hash, or secrets.
 */
function admin2GlobalSearch(PDO $pdo, string $rawQuery): array {
    $q = sanitizeStringInput($rawQuery, 80);
    if (mb_strlen($q, 'UTF-8') < 2) {
        return [
            'query' => $q,
            'customers' => [],
            'orders' => [],
            'templates' => [],
            'coupons' => [],
            'cards' => [],
        ];
    }

    $like = '%' . admin2EscapeLike($q) . '%';

    $uStmt = $pdo->prepare(
        "SELECT id, name, email, role, is_pro, created_at
         FROM users
         WHERE id LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\'
         ORDER BY created_at DESC LIMIT 6"
    );
    $uStmt->execute([$like, $like, $like]);
    $customers = $uStmt->fetchAll();
    foreach ($customers as &$u) {
        $u['is_pro'] = (bool)$u['is_pro'];
    }

    $oStmt = $pdo->prepare(
        "SELECT order_id, payment_id, user_email, plan, order_type, template_slug, amount_paise, status, created_at
         FROM orders
         WHERE order_id LIKE ? ESCAPE '\\' OR payment_id LIKE ? ESCAPE '\\' OR user_email LIKE ? ESCAPE '\\' OR template_slug LIKE ? ESCAPE '\\'
         ORDER BY created_at DESC LIMIT 6"
    );
    $oStmt->execute([$like, $like, $like, $like]);
    $orders = $oStmt->fetchAll();
    foreach ($orders as &$o) {
        $o['amount_paise'] = (int)$o['amount_paise'];
        $o['amount_inr'] = round($o['amount_paise'] / 100, 2);
    }

    $tStmt = $pdo->prepare(
        "SELECT slug, template_key, title, category, price_inr, is_pro, is_active
         FROM templates
         WHERE slug LIKE ? ESCAPE '\\' OR template_key LIKE ? ESCAPE '\\' OR title LIKE ? ESCAPE '\\'
         ORDER BY sort_order ASC LIMIT 6"
    );
    $tStmt->execute([$like, $like, $like]);
    $templates = $tStmt->fetchAll();

    $cStmt = $pdo->prepare(
        "SELECT code, discount_type, discount_value, used_count, is_active
         FROM coupons
         WHERE code LIKE ? ESCAPE '\\'
         ORDER BY created_at DESC LIMIT 6"
    );
    $cStmt->execute([$like]);
    $coupons = $cStmt->fetchAll();

    $cardStmt = $pdo->prepare(
        "SELECT id, template_key, to_name, from_name, user_email, is_active, created_at
         FROM cards
         WHERE id LIKE ? ESCAPE '\\' OR to_name LIKE ? ESCAPE '\\' OR from_name LIKE ? ESCAPE '\\' OR user_email LIKE ? ESCAPE '\\'
         ORDER BY created_at DESC LIMIT 6"
    );
    $cardStmt->execute([$like, $like, $like, $like]);
    $cards = $cardStmt->fetchAll();

    return [
        'query' => $q,
        'customers' => $customers,
        'orders' => $orders,
        'templates' => $templates,
        'coupons' => $coupons,
        'cards' => $cards,
    ];
}

/**
 * Paginated, searchable, filterable customer list.
 */
function admin2ListCustomers(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $role = strtolower(trim((string)($params['role'] ?? 'all')));
    $proFilter = strtolower(trim((string)($params['pro'] ?? 'all')));

    $where = [];
    $args = [];

    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(u.id LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.phone LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    if (in_array($role, ['customer', 'admin'], true)) {
        $where[] = 'u.role = ?';
        $args[] = $role;
    }
    if ($proFilter === 'pro') {
        $where[] = 'u.is_pro = 1';
    } elseif ($proFilter === 'free') {
        $where[] = 'u.is_pro = 0';
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM users u {$whereSql}");
    $countStmt->execute($args);
    $total = (int)$countStmt->fetchColumn();

    $sql = "SELECT u.id, u.auth_provider, u.name, u.email, u.phone, u.is_pro, u.role, u.created_at, u.last_login,
                   (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS paid_orders_count,
                   (SELECT COALESCE(SUM(o.amount_paise), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS total_spent_paise,
                   (SELECT COUNT(*) FROM cards c WHERE c.user_id = u.id AND c.is_active = 1) AS cards_count
            FROM users u
            {$whereSql}
            ORDER BY u.created_at DESC
            LIMIT {$pg['limit']} OFFSET {$pg['offset']}";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($args);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['is_pro'] = (bool)$r['is_pro'];
        $r['paid_orders_count'] = (int)$r['paid_orders_count'];
        $r['total_spent_inr'] = round(((int)$r['total_spent_paise']) / 100, 2);
        $r['cards_count'] = (int)$r['cards_count'];
        unset($r['total_spent_paise']);
    }

    return [
        'customers' => $rows,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Full customer detail view (never exposes password_hash, tokens, or card payload_json).
 */
function admin2GetCustomerDetail(PDO $pdo, string $userId): ?array {
    $stmt = $pdo->prepare(
        'SELECT id, firebase_uid, auth_provider, name, email, phone, is_pro, role, created_at, last_login
         FROM users WHERE id = ? LIMIT 1'
    );
    $stmt->execute([$userId]);
    $user = $stmt->fetch();
    if (!$user) {
        return null;
    }
    $user['is_pro'] = (bool)$user['is_pro'];

    $ordersStmt = $pdo->prepare(
        'SELECT order_id, payment_id, plan, order_type, template_slug, amount_paise, discount_paise, status, created_at, paid_at
         FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50'
    );
    $ordersStmt->execute([$userId]);
    $orders = $ordersStmt->fetchAll();
    foreach ($orders as &$o) {
        $o['amount_paise'] = (int)$o['amount_paise'];
        $o['amount_inr'] = round($o['amount_paise'] / 100, 2);
    }

    $entitlements = [];
    if (admin2TableExists($pdo, 'template_entitlements')) {
        $eStmt = $pdo->prepare(
            'SELECT id, template_slug, template_key, order_id, source, status, granted_at
             FROM template_entitlements WHERE user_id = ? ORDER BY granted_at DESC LIMIT 50'
        );
        $eStmt->execute([$userId]);
        $entitlements = $eStmt->fetchAll();
    }

    $subscriptions = [];
    if (admin2TableExists($pdo, 'subscriptions')) {
        $sStmt = $pdo->prepare(
            'SELECT id, plan_code, order_id, status, discount_percent, monthly_redemption_limit, redemptions_used, monthly_discount_cap_paise, discount_used_paise, cycle_start, cycle_end, created_at
             FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 20'
        );
        $sStmt->execute([$userId]);
        $subscriptions = $sStmt->fetchAll();
    }

    $cardsStmt = $pdo->prepare(
        'SELECT id, template_key, to_name, from_name, entitlement_source, opens_count, visits_count, responses_count, is_active, created_at
         FROM cards WHERE user_id = ? ORDER BY created_at DESC LIMIT 30'
    );
    $cardsStmt->execute([$userId]);
    $cards = $cardsStmt->fetchAll();

    $redemptions = [];
    if (admin2TableExists($pdo, 'coupon_redemptions')) {
        $rStmt = $pdo->prepare(
            'SELECT id, coupon_code, order_id, discount_paise, created_at
             FROM coupon_redemptions WHERE user_id = ? ORDER BY created_at DESC LIMIT 30'
        );
        $rStmt->execute([$userId]);
        $redemptions = $rStmt->fetchAll();
    }

    return [
        'customer' => $user,
        'orders' => $orders,
        'entitlements' => $entitlements,
        'subscriptions' => $subscriptions,
        'cards' => $cards,
        'coupon_redemptions' => $redemptions,
    ];
}

/**
 * Paginated, searchable, filterable orders list.
 */
function admin2ListOrders(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));
    $orderType = strtolower(trim((string)($params['order_type'] ?? 'all')));
    $range = admin2ResolveDateRange((string)($params['range'] ?? 'all'));

    $where = [];
    $args = [];

    if ($range['start_ts'] > 0) {
        $where[] = 'o.created_at >= ?';
        $args[] = $range['start_ts'];
    }
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(o.order_id LIKE ? ESCAPE '\\' OR o.payment_id LIKE ? ESCAPE '\\' OR o.user_email LIKE ? ESCAPE '\\' OR o.template_slug LIKE ? ESCAPE '\\' OR o.plan LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like, $like);
    }
    if (in_array($status, ['created', 'paid', 'failed', 'refunded', 'reconciliation_required'], true)) {
        $where[] = 'o.status = ?';
        $args[] = $status;
    }
    if (in_array($orderType, ['template', 'subscription', 'legacy_plan'], true)) {
        $where[] = 'o.order_type = ?';
        $args[] = $orderType;
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $countStmt = $pdo->prepare("SELECT COUNT(*) FROM orders o {$whereSql}");
    $countStmt->execute($args);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT o.order_id, o.user_id, o.user_email, o.payment_id, o.plan, o.order_type, o.template_slug,
                o.original_amount_paise, o.subscription_plan_code, o.subscription_discount_paise,
                o.coupon_code, o.discount_paise, o.discount_source, o.amount_paise, o.currency,
                o.receipt, o.status, o.failure_reason, o.created_at, o.paid_at
         FROM orders o
         {$whereSql}
         ORDER BY o.created_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $stmt->execute($args);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['amount_paise'] = (int)$r['amount_paise'];
        $r['amount_inr'] = round($r['amount_paise'] / 100, 2);
        $r['discount_paise'] = (int)$r['discount_paise'];
        $r['subscription_discount_paise'] = (int)$r['subscription_discount_paise'];
    }

    return [
        'orders' => $rows,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Detailed order & Razorpay payment/webhook/reconciliation inspector.
 */
function admin2GetOrderDetail(PDO $pdo, string $orderId): ?array {
    $stmt = $pdo->prepare('SELECT * FROM orders WHERE order_id = ? LIMIT 1');
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();
    if (!$order) {
        return null;
    }
    unset($order['razorpay_signature']);
    $order['amount_paise'] = (int)$order['amount_paise'];
    $order['amount_inr'] = round($order['amount_paise'] / 100, 2);

    $user = null;
    if (!empty($order['user_id'])) {
        $uStmt = $pdo->prepare('SELECT id, name, email, role, is_pro FROM users WHERE id = ? LIMIT 1');
        $uStmt->execute([$order['user_id']]);
        $user = $uStmt->fetch() ?: null;
    }

    $entitlements = [];
    if (admin2TableExists($pdo, 'template_entitlements')) {
        $eStmt = $pdo->prepare('SELECT id, template_slug, template_key, source, status, granted_at FROM template_entitlements WHERE order_id = ?');
        $eStmt->execute([$orderId]);
        $entitlements = $eStmt->fetchAll();
    }

    $webhooks = [];
    if (admin2TableExists($pdo, 'payment_webhook_logs')) {
        $wStmt = $pdo->prepare(
            'SELECT id, event_id, event_type, payment_id, signature_valid, processed_status, created_at
             FROM payment_webhook_logs WHERE order_id = ? ORDER BY created_at DESC LIMIT 20'
        );
        $wStmt->execute([$orderId]);
        $webhooks = $wStmt->fetchAll();
    }

    $reconciliation = null;
    if (admin2TableExists($pdo, 'payment_reconciliations')) {
        $rStmt = $pdo->prepare(
            'SELECT id, order_id, payment_id, amount_paise, currency, reason, status, refund_reference, provider_refund_id, refunded_amount_paise, attempt_count, last_error, created_at, updated_at, resolved_at
             FROM payment_reconciliations WHERE order_id = ? LIMIT 1'
        );
        $rStmt->execute([$orderId]);
        $reconciliation = $rStmt->fetch() ?: null;
    }

    return [
        'order' => $order,
        'customer' => $user,
        'entitlements' => $entitlements,
        'webhooks' => $webhooks,
        'reconciliation' => $reconciliation,
    ];
}

/**
 * Lists templates with sales and approved-review metrics.
 */
function admin2ListTemplatesWithStats(PDO $pdo, array $params): array {
    $q = sanitizeStringInput($params['q'] ?? '', 80);
    $category = strtolower(trim((string)($params['category'] ?? 'all')));
    $status = strtolower(trim((string)($params['status'] ?? 'all')));

    $where = [];
    $args = [];
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(t.slug LIKE ? ESCAPE '\\' OR t.template_key LIKE ? ESCAPE '\\' OR t.title LIKE ? ESCAPE '\\' OR t.tagline LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    if ($category !== '' && $category !== 'all') {
        $where[] = 't.category = ?';
        $args[] = $category;
    }
    if ($status === 'active') {
        $where[] = 't.is_active = 1';
    } elseif ($status === 'inactive') {
        $where[] = 't.is_active = 0';
    } elseif ($status === 'free') {
        $where[] = 't.price_inr = 0';
    } elseif ($status === 'paid') {
        $where[] = 't.price_inr > 0';
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $stmt = $pdo->prepare(
        "SELECT t.slug, t.template_key, t.title, t.category, t.category_label, t.tagline,
                t.price_inr, t.mrp_inr, t.discount_pct, t.rating, t.review_count, t.likes_count,
                t.badge, t.is_dark_special, t.coming_soon, t.accent, t.emoji,
                t.is_pro, t.is_active, t.sort_order, t.created_at, t.updated_at,
                (SELECT COUNT(*) FROM reviews r WHERE r.slug = t.slug AND r.status = 'approved') AS approved_reviews_count,
                (SELECT COUNT(*) FROM orders o WHERE o.template_slug = t.slug AND o.status = 'paid') AS paid_orders_count,
                (SELECT COALESCE(SUM(o.amount_paise), 0) FROM orders o WHERE o.template_slug = t.slug AND o.status = 'paid') AS revenue_paise
         FROM templates t
         {$whereSql}
         ORDER BY t.sort_order ASC, t.created_at DESC
         LIMIT 100"
    );
    $stmt->execute($args);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['price_inr'] = (int)$r['price_inr'];
        $r['mrp_inr'] = (int)($r['mrp_inr'] ?? 0);
        $r['is_pro'] = (bool)$r['is_pro'];
        $r['is_active'] = (bool)$r['is_active'];
        $r['coming_soon'] = (bool)($r['coming_soon'] ?? 0);
        $r['approved_reviews_count'] = (int)$r['approved_reviews_count'];
        $r['paid_orders_count'] = (int)$r['paid_orders_count'];
        $r['revenue_inr'] = round(((int)$r['revenue_paise']) / 100, 2);
        unset($r['revenue_paise']);
    }

    return ['templates' => $rows];
}

/**
 * Updates editable template catalog metadata safely (portable SELECT + UPDATE).
 * Preserves canonical template_key and prevents invalid price/pro drift.
 */
function admin2UpdateTemplateMeta(PDO $pdo, string $adminUserId, array $body): array {
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($body['slug'] ?? '')));
    if ($slug === '') {
        throw new InvalidArgumentException('Template slug is required');
    }

    $stmt = $pdo->prepare('SELECT slug, template_key, price_inr, is_pro FROM templates WHERE slug = ? LIMIT 1');
    $stmt->execute([$slug]);
    $existing = $stmt->fetch();
    if (!$existing) {
        throw new RuntimeException('Template not found');
    }

    $title = sanitizeStringInput($body['title'] ?? '', 120);
    $tagline = sanitizeStringInput($body['tagline'] ?? '', 255);
    $category = sanitizeStringInput($body['category'] ?? 'couple', 64) ?: 'couple';
    $categoryLabel = sanitizeStringInput($body['category_label'] ?? 'Love Template', 80) ?: 'Love Template';
    $badgeRaw = sanitizeStringInput($body['badge'] ?? '', 40);
    $badge = $badgeRaw !== '' ? $badgeRaw : null;
    $sortOrder = max(-100, min(1000, (int)($body['sort_order'] ?? 0)));
    $isActive = (int)(bool)($body['is_active'] ?? true);
    $comingSoon = (int)(bool)($body['coming_soon'] ?? false);
    $priceInr = array_key_exists('price_inr', $body)
        ? max(0, min(100000, (int)$body['price_inr']))
        : (int)$existing['price_inr'];
    $mrpInr = array_key_exists('mrp_inr', $body)
        ? max($priceInr, min(200000, (int)$body['mrp_inr']))
        : $priceInr;
    $isPro = $priceInr > 0 ? 1 : 0;
    $discountPct = $mrpInr > 0 && $mrpInr > $priceInr
        ? (int)round((($mrpInr - $priceInr) / $mrpInr) * 100)
        : 0;

    if ($title === '') {
        throw new InvalidArgumentException('Template title is required');
    }

    // Preserve the 4 canonical free templates as free unless explicitly changed via dedicated migration
    $freeCanonicalKeys = ['bday', 'sorry', 'thanks', 'cheer'];
    if (in_array((string)$existing['template_key'], $freeCanonicalKeys, true) && $priceInr > 0) {
        throw new InvalidArgumentException('Canonical free templates must remain free (₹0)');
    }

    $now = time();
    $upd = $pdo->prepare(
        'UPDATE templates
         SET title = ?, tagline = ?, category = ?, category_label = ?, badge = ?,
             price_inr = ?, mrp_inr = ?, discount_pct = ?, is_pro = ?,
             is_active = ?, coming_soon = ?, sort_order = ?, updated_at = ?
         WHERE slug = ?'
    );
    $upd->execute([
        $title,
        $tagline,
        $category,
        $categoryLabel,
        $badge,
        $priceInr,
        $mrpInr,
        $discountPct,
        $isPro,
        $isActive,
        $comingSoon,
        $sortOrder,
        $now,
        $slug,
    ]);

    recordAdminAuditLog($pdo, $adminUserId, 'update_template_meta', 'template', $slug, [
        'price_inr' => $priceInr,
        'is_active' => $isActive,
        'sort_order' => $sortOrder,
    ]);

    return ['slug' => $slug, 'price_inr' => $priceInr, 'is_active' => (bool)$isActive];
}

/**
 * Lists permanent template entitlements joined with user, template, and order info.
 */
function admin2ListTemplatePurchases(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    if (!admin2TableExists($pdo, 'template_entitlements')) {
        return ['purchases' => [], 'pagination' => ['page' => 1, 'limit' => $pg['limit'], 'total' => 0, 'total_pages' => 1]];
    }

    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));
    $source = strtolower(trim((string)($params['source'] ?? 'all')));

    $where = [];
    $args = [];
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(te.template_slug LIKE ? ESCAPE '\\' OR te.order_id LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    if (in_array($status, ['active', 'refunded', 'revoked'], true)) {
        $where[] = 'te.status = ?';
        $args[] = $status;
    }
    if (in_array($source, ['purchase', 'legacy_pro', 'admin_grant'], true)) {
        $where[] = 'te.source = ?';
        $args[] = $source;
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $countStmt = $pdo->prepare(
        "SELECT COUNT(*) FROM template_entitlements te LEFT JOIN users u ON u.id = te.user_id {$whereSql}"
    );
    $countStmt->execute($args);
    $total = (int)$countStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT te.id, te.user_id, u.name AS user_name, u.email AS user_email,
                te.template_slug, te.template_key, t.title AS template_title,
                te.order_id, o.payment_id, o.amount_paise, o.status AS order_status,
                te.source, te.status, te.granted_at
         FROM template_entitlements te
         LEFT JOIN users u ON u.id = te.user_id
         LEFT JOIN templates t ON t.slug = te.template_slug
         LEFT JOIN orders o ON o.order_id = te.order_id
         {$whereSql}
         ORDER BY te.granted_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $stmt->execute($args);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['amount_inr'] = $r['amount_paise'] !== null ? round(((int)$r['amount_paise']) / 100, 2) : null;
    }

    return [
        'purchases' => $rows,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Lists Razorpay webhook logs and payment reconciliations.
 */
function admin2ListPayments(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $eventType = sanitizeStringInput($params['event_type'] ?? 'all', 64);

    $webhooks = [];
    $totalWebhooks = 0;
    if (admin2TableExists($pdo, 'payment_webhook_logs')) {
        $where = [];
        $args = [];
        if ($q !== '') {
            $like = '%' . admin2EscapeLike($q) . '%';
            $where[] = "(order_id LIKE ? ESCAPE '\\' OR payment_id LIKE ? ESCAPE '\\' OR event_id LIKE ? ESCAPE '\\' OR event_type LIKE ? ESCAPE '\\')";
            array_push($args, $like, $like, $like, $like);
        }
        if ($eventType !== '' && $eventType !== 'all') {
            $where[] = 'event_type = ?';
            $args[] = $eventType;
        }
        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $cStmt = $pdo->prepare("SELECT COUNT(*) FROM payment_webhook_logs {$whereSql}");
        $cStmt->execute($args);
        $totalWebhooks = (int)$cStmt->fetchColumn();

        $wStmt = $pdo->prepare(
            "SELECT id, event_id, event_type, order_id, payment_id, signature_valid, processed_status, created_at
             FROM payment_webhook_logs
             {$whereSql}
             ORDER BY created_at DESC
             LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
        );
        $wStmt->execute($args);
        $webhooks = $wStmt->fetchAll();
        foreach ($webhooks as &$w) {
            $w['signature_valid'] = (bool)$w['signature_valid'];
        }
    }

    $reconciliations = [];
    if (admin2TableExists($pdo, 'payment_reconciliations')) {
        $reconciliations = $pdo->query(
            'SELECT id, order_id, payment_id, user_id, amount_paise, currency, reason, status, refund_reference, provider_refund_id, refunded_amount_paise, attempt_count, last_error, created_at, updated_at, resolved_at
             FROM payment_reconciliations ORDER BY updated_at DESC LIMIT 50'
        )->fetchAll();
    }

    $summary = [
        'paid_count' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'paid'")->fetchColumn(),
        'failed_count' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'failed'")->fetchColumn(),
        'refunded_count' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'refunded'")->fetchColumn(),
        'reconciliation_count' => (int)$pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'reconciliation_required'")->fetchColumn(),
        'invalid_webhooks' => admin2TableExists($pdo, 'payment_webhook_logs')
            ? (int)$pdo->query('SELECT COUNT(*) FROM payment_webhook_logs WHERE signature_valid = 0')->fetchColumn()
            : 0,
    ];

    return [
        'summary' => $summary,
        'webhooks' => $webhooks,
        'reconciliations' => $reconciliations,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $totalWebhooks,
            'total_pages' => max(1, (int)ceil($totalWebhooks / $pg['limit'])),
        ],
    ];
}

/**
 * Lists subscription plans (preserving NULL caps) and paginated customer subscriptions.
 */
function admin2ListSubscriptions(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));
    $planCode = strtolower(trim((string)($params['plan_code'] ?? 'all')));

    $plans = [];
    if (admin2TableExists($pdo, 'subscription_plans')) {
        $plans = $pdo->query(
            'SELECT plan_code, name, price_inr, billing_interval, discount_percent, monthly_redemption_limit, monthly_discount_cap_inr, is_active, sort_order
             FROM subscription_plans ORDER BY sort_order ASC'
        )->fetchAll();
        foreach ($plans as &$p) {
            $p['price_inr'] = (int)$p['price_inr'];
            $p['discount_percent'] = (int)$p['discount_percent'];
            $p['monthly_redemption_limit'] = (int)$p['monthly_redemption_limit'];
            $p['monthly_discount_cap_inr'] = $p['monthly_discount_cap_inr'] === null ? null : (int)$p['monthly_discount_cap_inr'];
            $p['is_active'] = (bool)$p['is_active'];
        }
    }

    $subscriptions = [];
    $total = 0;
    if (admin2TableExists($pdo, 'subscriptions')) {
        $where = [];
        $args = [];
        if ($q !== '') {
            $like = '%' . admin2EscapeLike($q) . '%';
            $where[] = "(s.order_id LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\' OR s.plan_code LIKE ? ESCAPE '\\')";
            array_push($args, $like, $like, $like, $like);
        }
        if (in_array($status, ['active', 'cancelled', 'expired', 'refunded'], true)) {
            $where[] = 's.status = ?';
            $args[] = $status;
        }
        if ($planCode !== '' && $planCode !== 'all') {
            $where[] = 's.plan_code = ?';
            $args[] = $planCode;
        }
        $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

        $cStmt = $pdo->prepare("SELECT COUNT(*) FROM subscriptions s LEFT JOIN users u ON u.id = s.user_id {$whereSql}");
        $cStmt->execute($args);
        $total = (int)$cStmt->fetchColumn();

        $sStmt = $pdo->prepare(
            "SELECT s.id, s.user_id, u.name AS user_name, u.email AS user_email,
                    s.plan_code, sp.name AS plan_name, s.order_id, s.payment_id, s.status,
                    s.discount_percent, s.monthly_redemption_limit, s.redemptions_used,
                    s.monthly_discount_cap_paise, s.discount_used_paise,
                    s.cycle_start, s.cycle_end, s.cancelled_at, s.created_at
             FROM subscriptions s
             LEFT JOIN users u ON u.id = s.user_id
             LEFT JOIN subscription_plans sp ON sp.plan_code = s.plan_code
             {$whereSql}
             ORDER BY s.created_at DESC
             LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
        );
        $sStmt->execute($args);
        $subscriptions = $sStmt->fetchAll();
    }

    return [
        'plans' => $plans,
        'subscriptions' => $subscriptions,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Lists coupons with redemption totals and recent redemption records.
 */
function admin2ListCouponsWithStats(PDO $pdo, array $params): array {
    $q = sanitizeStringInput($params['q'] ?? '', 64);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));

    $where = [];
    $args = [];
    if ($q !== '') {
        $like = '%' . admin2EscapeLike(strtoupper($q)) . '%';
        $where[] = "c.code LIKE ? ESCAPE '\\'";
        $args[] = $like;
    }
    if ($status === 'active') {
        $where[] = 'c.is_active = 1';
    } elseif ($status === 'inactive') {
        $where[] = 'c.is_active = 0';
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $stmt = $pdo->prepare(
        "SELECT c.code, c.discount_type, c.discount_value, c.min_order_inr, c.max_uses, c.used_count, c.expires_at, c.is_active, c.created_at
         FROM coupons c
         {$whereSql}
         ORDER BY c.created_at DESC
         LIMIT 200"
    );
    $stmt->execute($args);
    $coupons = $stmt->fetchAll();
    foreach ($coupons as &$c) {
        $c['discount_value'] = (int)$c['discount_value'];
        $c['min_order_inr'] = (int)$c['min_order_inr'];
        $c['max_uses'] = $c['max_uses'] === null ? null : (int)$c['max_uses'];
        $c['used_count'] = (int)$c['used_count'];
        $c['expires_at'] = $c['expires_at'] === null ? null : (int)$c['expires_at'];
        $c['is_active'] = (bool)$c['is_active'];
    }

    $redemptions = [];
    if (admin2TableExists($pdo, 'coupon_redemptions')) {
        $redemptions = $pdo->query(
            'SELECT r.id, r.coupon_code, r.order_id, r.user_id, u.email AS user_email, r.discount_paise, r.created_at
             FROM coupon_redemptions r
             LEFT JOIN users u ON u.id = r.user_id
             ORDER BY r.created_at DESC LIMIT 40'
        )->fetchAll();
    }

    return [
        'coupons' => $coupons,
        'redemptions' => $redemptions,
    ];
}

/**
 * Creates or updates a coupon in `coupons` and syncs active entries to `site_settings`.
 */
function admin2SaveCoupon(PDO $pdo, string $adminUserId, array $body, array $defaultSettings = []): array {
    $code = normalizeCouponCode((string)($body['code'] ?? ''));
    if ($code === '' || strlen($code) < 2) {
        throw new InvalidArgumentException('Coupon code must be at least 2 characters');
    }

    $type = ($body['discount_type'] ?? $body['type'] ?? 'percent') === 'flat' ? 'flat' : 'percent';
    $val = max(1, min($type === 'percent' ? 95 : 5000, (int)($body['discount_value'] ?? $body['value'] ?? 10)));
    $minOrder = max(0, min(100000, (int)($body['min_order_inr'] ?? 0)));
    $maxUsesRaw = $body['max_uses'] ?? null;
    $maxUses = ($maxUsesRaw === null || $maxUsesRaw === '') ? null : max(1, min(1000000, (int)$maxUsesRaw));
    $expiresRaw = $body['expires_at'] ?? null;
    $expiresAt = ($expiresRaw === null || $expiresRaw === '') ? null : max(1, (int)$expiresRaw);
    $isActive = (int)(bool)($body['is_active'] ?? true);

    $pdo->beginTransaction();
    try {
        $check = $pdo->prepare('SELECT code FROM coupons WHERE code = ? LIMIT 1');
        $check->execute([$code]);
        $exists = (bool)$check->fetchColumn();
        $now = time();

        if ($exists) {
            $pdo->prepare(
                'UPDATE coupons SET discount_type = ?, discount_value = ?, min_order_inr = ?, max_uses = ?, expires_at = ?, is_active = ? WHERE code = ?'
            )->execute([$type, $val, $minOrder, $maxUses, $expiresAt, $isActive, $code]);
        } else {
            $pdo->prepare(
                'INSERT INTO coupons (code, discount_type, discount_value, min_order_inr, max_uses, used_count, expires_at, is_active, created_at)
                 VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)'
            )->execute([$code, $type, $val, $minOrder, $maxUses, $expiresAt, $isActive, $now]);
        }

        // Sync site_settings.config.coupons with active coupons
        $sStmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1");
        $sStmt->execute();
        $row = $sStmt->fetch();
        $decoded = ($row && !empty($row['setting_value'])) ? json_decode((string)$row['setting_value'], true) : null;
        $config = is_array($decoded) ? array_merge($defaultSettings, $decoded) : $defaultSettings;
        unset($config['admin_pin']);

        $activeRows = $pdo->query(
            'SELECT code, discount_type AS type, discount_value AS value FROM coupons WHERE is_active = 1 ORDER BY created_at DESC LIMIT 50'
        )->fetchAll();
        $config['coupons'] = sanitizeConfigCoupons($activeRows);

        $json = json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $hasSettings = is_array($row);
        if ($hasSettings) {
            $pdo->prepare("UPDATE site_settings SET setting_value = ?, updated_at = ? WHERE setting_key = 'config'")
                ->execute([$json, $now]);
        } else {
            $pdo->prepare("INSERT INTO site_settings (setting_key, setting_value, updated_at) VALUES ('config', ?, ?)")
                ->execute([$json, $now]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    recordAdminAuditLog($pdo, $adminUserId, 'save_coupon', 'coupon', $code, [
        'discount_type' => $type,
        'discount_value' => $val,
        'min_order_inr' => $minOrder,
        'max_uses' => $maxUses,
        'is_active' => $isActive,
    ]);

    return ['code' => $code, 'is_active' => (bool)$isActive];
}

/**
 * Lists reviews (paginated & filterable) and feedback entries.
 */
function admin2ListReviewsAndFeedback(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));
    $slug = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($params['slug'] ?? '')));
    $q = sanitizeStringInput($params['q'] ?? '', 80);

    $where = [];
    $args = [];
    if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
        $where[] = 'status = ?';
        $args[] = $status;
    }
    if ($slug !== '' && $slug !== 'all') {
        $where[] = 'slug = ?';
        $args[] = $slug;
    }
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(name LIKE ? ESCAPE '\\' OR city LIKE ? ESCAPE '\\' OR text LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $cStmt = $pdo->prepare("SELECT COUNT(*) FROM reviews {$whereSql}");
    $cStmt->execute($args);
    $total = (int)$cStmt->fetchColumn();

    $rStmt = $pdo->prepare(
        "SELECT id, slug, name, city, rating, text, status, created_at
         FROM reviews
         {$whereSql}
         ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $rStmt->execute($args);
    $reviews = $rStmt->fetchAll();

    $feedbacks = $pdo->query(
        'SELECT id, user_email, score, heard_from, created_at FROM feedbacks ORDER BY created_at DESC LIMIT 60'
    )->fetchAll();

    return [
        'reviews' => $reviews,
        'feedbacks' => $feedbacks,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Bulk moderates reviews inside a single transaction with audit logging.
 */
function admin2BulkModerateReviews(PDO $pdo, string $adminUserId, array $rawIds, string $decision): array {
    if (!in_array($decision, ['approved', 'rejected', 'delete'], true)) {
        throw new InvalidArgumentException('Invalid review moderation action');
    }
    $ids = [];
    foreach (array_slice($rawIds, 0, 50) as $id) {
        $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', (string)$id);
        if ($clean !== '') {
            $ids[] = $clean;
        }
    }
    $ids = array_values(array_unique($ids));
    if (empty($ids)) {
        throw new InvalidArgumentException('At least one valid review ID is required');
    }

    $placeholders = implode(', ', array_fill(0, count($ids), '?'));
    $pdo->beginTransaction();
    try {
        if ($decision === 'delete') {
            $stmt = $pdo->prepare("DELETE FROM reviews WHERE id IN ({$placeholders})");
            $stmt->execute($ids);
        } else {
            $stmt = $pdo->prepare("UPDATE reviews SET status = ? WHERE id IN ({$placeholders})");
            $stmt->execute(array_merge([$decision], $ids));
        }
        $affected = $stmt->rowCount();
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    recordAdminAuditLog($pdo, $adminUserId, 'bulk_moderate_reviews', 'review', implode(',', array_slice($ids, 0, 5)), [
        'decision' => $decision,
        'requested_count' => count($ids),
        'affected_count' => $affected,
    ]);

    return ['affected' => $affected, 'decision' => $decision];
}

/**
 * Lists card metadata safely (NEVER selects payload_json or passcode_hash).
 */
function admin2ListCardsMetadata(PDO $pdo, array $params): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 20);
    $q = sanitizeStringInput($params['q'] ?? '', 100);
    $status = strtolower(trim((string)($params['status'] ?? 'all')));
    $templateKey = preg_replace('/[^a-z0-9_-]/', '', strtolower((string)($params['template_key'] ?? '')));

    $where = [];
    $args = [];
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(c.id LIKE ? ESCAPE '\\' OR c.to_name LIKE ? ESCAPE '\\' OR c.from_name LIKE ? ESCAPE '\\' OR c.user_email LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    if ($status === 'active') {
        $where[] = 'c.is_active = 1';
    } elseif ($status === 'inactive') {
        $where[] = 'c.is_active = 0';
    }
    if ($templateKey !== '' && $templateKey !== 'all') {
        $where[] = 'c.template_key = ?';
        $args[] = $templateKey;
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $cStmt = $pdo->prepare("SELECT COUNT(*) FROM cards c {$whereSql}");
    $cStmt->execute($args);
    $total = (int)$cStmt->fetchColumn();

    $stmt = $pdo->prepare(
        "SELECT c.id, c.user_id, c.user_email, c.template_key, c.to_name, c.from_name,
                c.entitlement_source, c.opens_count, c.visits_count, c.responses_count,
                c.is_active,
                CASE WHEN c.passcode_hash IS NOT NULL AND c.passcode_hash != '' THEN 1 ELSE 0 END AS has_passcode,
                c.last_opened_at, c.created_at, c.updated_at
         FROM cards c
         {$whereSql}
         ORDER BY c.created_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $stmt->execute($args);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['is_active'] = (bool)$r['is_active'];
        $r['has_passcode'] = (bool)$r['has_passcode'];
        $r['opens_count'] = (int)$r['opens_count'];
        $r['visits_count'] = (int)$r['visits_count'];
        $r['responses_count'] = (int)$r['responses_count'];
    }

    return [
        'cards' => $rows,
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Generates analytical summary reports for a date window.
 */
function admin2GetReports(PDO $pdo, string $rawRange = '30d', ?int $now = null): array {
    $dashboard = admin2GetDashboard($pdo, $rawRange, $now);
    $window = admin2ResolveDateRange($rawRange, $now);

    $couponUsage = [];
    if (admin2TableExists($pdo, 'coupon_redemptions')) {
        $cStmt = $pdo->prepare(
            'SELECT coupon_code, COUNT(*) AS redemptions, COALESCE(SUM(discount_paise), 0) AS total_discount_paise
             FROM coupon_redemptions
             WHERE created_at >= ?
             GROUP BY coupon_code
             ORDER BY redemptions DESC LIMIT 15'
        );
        $cStmt->execute([$window['start_ts']]);
        foreach ($cStmt->fetchAll() as $row) {
            $couponUsage[] = [
                'coupon_code' => (string)$row['coupon_code'],
                'redemptions' => (int)$row['redemptions'],
                'discount_inr' => round(((int)$row['total_discount_paise']) / 100, 2),
            ];
        }
    }

    return [
        'range' => $dashboard['range'],
        'kpis' => $dashboard['kpis'],
        'charts' => $dashboard['charts'],
        'coupon_usage' => $couponUsage,
    ];
}

/**
 * Builds CSV headers + sanitized rows for supported export datasets.
 *
 * @return array{filename: string, csv: string, row_count: int}
 */
function admin2BuildExportDataset(PDO $pdo, string $dataset, array $params = []): array {
    $range = admin2ResolveDateRange((string)($params['range'] ?? 'all'));
    $startTs = $range['start_ts'];
    $dateTag = gmdate('Y-m-d');

    if ($dataset === 'orders') {
        $stmt = $pdo->prepare(
            'SELECT order_id, user_email, payment_id, order_type, plan, template_slug, coupon_code, discount_paise, amount_paise, currency, status, created_at, paid_at
             FROM orders WHERE created_at >= ? ORDER BY created_at DESC LIMIT 5000'
        );
        $stmt->execute([$startTs]);
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[] = [
                $r['order_id'],
                $r['user_email'],
                $r['payment_id'] ?? '',
                $r['order_type'],
                $r['plan'],
                $r['template_slug'] ?? '',
                $r['coupon_code'] ?? '',
                round(((int)$r['discount_paise']) / 100, 2),
                round(((int)$r['amount_paise']) / 100, 2),
                $r['currency'],
                $r['status'],
                gmdate('c', (int)$r['created_at']),
                $r['paid_at'] ? gmdate('c', (int)$r['paid_at']) : '',
            ];
        }
        return [
            'filename' => "smoochpage-orders-{$dateTag}.csv",
            'csv' => admin2BuildCsv(
                ['Order ID', 'Customer Email', 'Payment ID', 'Order Type', 'Plan', 'Template Slug', 'Coupon Code', 'Discount (INR)', 'Amount (INR)', 'Currency', 'Status', 'Created At (UTC)', 'Paid At (UTC)'],
                $rows
            ),
            'row_count' => count($rows),
        ];
    }

    if ($dataset === 'customers') {
        $stmt = $pdo->query(
            "SELECT u.id, u.name, u.email, u.phone, u.role, u.is_pro, u.auth_provider, u.created_at, u.last_login,
                    (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS paid_orders,
                    (SELECT COALESCE(SUM(o.amount_paise), 0) FROM orders o WHERE o.user_id = u.id AND o.status = 'paid') AS spent_paise
             FROM users u ORDER BY u.created_at DESC LIMIT 5000"
        );
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[] = [
                $r['id'],
                $r['name'],
                $r['email'],
                $r['phone'],
                $r['role'],
                ((int)$r['is_pro']) === 1 ? 'yes' : 'no',
                $r['auth_provider'],
                (int)$r['paid_orders'],
                round(((int)$r['spent_paise']) / 100, 2),
                gmdate('c', (int)$r['created_at']),
                gmdate('c', (int)$r['last_login']),
            ];
        }
        return [
            'filename' => "smoochpage-customers-{$dateTag}.csv",
            'csv' => admin2BuildCsv(
                ['User ID', 'Name', 'Email', 'Phone', 'Role', 'Legacy Pro', 'Auth Provider', 'Paid Orders', 'Total Spent (INR)', 'Created At (UTC)', 'Last Login (UTC)'],
                $rows
            ),
            'row_count' => count($rows),
        ];
    }

    if ($dataset === 'template_sales') {
        $stmt = $pdo->prepare(
            "SELECT COALESCE(template_slug, plan) AS template_slug, COUNT(*) AS paid_orders, COALESCE(SUM(amount_paise), 0) AS revenue_paise
             FROM orders WHERE status = 'paid' AND created_at >= ?
             GROUP BY COALESCE(template_slug, plan)
             ORDER BY revenue_paise DESC"
        );
        $stmt->execute([$startTs]);
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[] = [
                $r['template_slug'],
                (int)$r['paid_orders'],
                round(((int)$r['revenue_paise']) / 100, 2),
            ];
        }
        return [
            'filename' => "smoochpage-template-sales-{$dateTag}.csv",
            'csv' => admin2BuildCsv(['Template / Plan', 'Paid Orders', 'Gross Revenue (INR)'], $rows),
            'row_count' => count($rows),
        ];
    }

    if ($dataset === 'coupons') {
        $stmt = $pdo->query(
            'SELECT code, discount_type, discount_value, min_order_inr, max_uses, used_count, is_active, created_at
             FROM coupons ORDER BY created_at DESC LIMIT 1000'
        );
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[] = [
                $r['code'],
                $r['discount_type'],
                (int)$r['discount_value'],
                (int)$r['min_order_inr'],
                $r['max_uses'] === null ? 'unlimited' : (int)$r['max_uses'],
                (int)$r['used_count'],
                ((int)$r['is_active']) === 1 ? 'active' : 'inactive',
                gmdate('c', (int)$r['created_at']),
            ];
        }
        return [
            'filename' => "smoochpage-coupons-{$dateTag}.csv",
            'csv' => admin2BuildCsv(['Code', 'Type', 'Value', 'Min Order (INR)', 'Max Uses', 'Used Count', 'Status', 'Created At (UTC)'], $rows),
            'row_count' => count($rows),
        ];
    }

    if ($dataset === 'audit_logs') {
        $stmt = $pdo->prepare(
            'SELECT a.id, a.admin_user_id, u.email AS admin_email, a.action, a.target_type, a.target_id, a.ip_address, a.created_at
             FROM admin_audit_logs a
             LEFT JOIN users u ON u.id = a.admin_user_id
             WHERE a.created_at >= ?
             ORDER BY a.created_at DESC LIMIT 5000'
        );
        $stmt->execute([$startTs]);
        $rows = [];
        foreach ($stmt->fetchAll() as $r) {
            $rows[] = [
                $r['id'],
                $r['admin_email'] ?? $r['admin_user_id'] ?? '',
                $r['action'],
                $r['target_type'],
                $r['target_id'],
                $r['ip_address'],
                gmdate('c', (int)$r['created_at']),
            ];
        }
        return [
            'filename' => "smoochpage-audit-logs-{$dateTag}.csv",
            'csv' => admin2BuildCsv(['Log ID', 'Admin', 'Action', 'Target Type', 'Target ID', 'IP Address', 'Created At (UTC)'], $rows),
            'row_count' => count($rows),
        ];
    }

    throw new InvalidArgumentException('Unsupported export dataset');
}

/**
 * Lists paginated audit logs, email logs, and non-secret security status.
 */
function admin2ListAuditAndSecurity(PDO $pdo, array $params, array $cfg = []): array {
    $pg = admin2PaginationParams($params['page'] ?? 1, $params['limit'] ?? 25);
    $q = sanitizeStringInput($params['q'] ?? '', 80);

    $where = [];
    $args = [];
    if ($q !== '') {
        $like = '%' . admin2EscapeLike($q) . '%';
        $where[] = "(a.action LIKE ? ESCAPE '\\' OR a.target_type LIKE ? ESCAPE '\\' OR a.target_id LIKE ? ESCAPE '\\' OR u.email LIKE ? ESCAPE '\\')";
        array_push($args, $like, $like, $like, $like);
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $cStmt = $pdo->prepare("SELECT COUNT(*) FROM admin_audit_logs a LEFT JOIN users u ON u.id = a.admin_user_id {$whereSql}");
    $cStmt->execute($args);
    $total = (int)$cStmt->fetchColumn();

    $aStmt = $pdo->prepare(
        "SELECT a.id, a.admin_user_id, u.email AS admin_email, a.action, a.target_type, a.target_id, a.details_json, a.ip_address, a.created_at
         FROM admin_audit_logs a
         LEFT JOIN users u ON u.id = a.admin_user_id
         {$whereSql}
         ORDER BY a.created_at DESC
         LIMIT {$pg['limit']} OFFSET {$pg['offset']}"
    );
    $aStmt->execute($args);
    $auditLogs = $aStmt->fetchAll();

    $emailLogs = $pdo->query(
        'SELECT id, recipient_email, subject, template_type, status, error_message, created_at FROM email_logs ORDER BY created_at DESC LIMIT 40'
    )->fetchAll();

    $rzpKey = (string)($cfg['razorpay_key_id'] ?? '');
    $rzpMode = str_starts_with($rzpKey, 'rzp_live_') ? 'live' : (str_starts_with($rzpKey, 'rzp_test_') ? 'test' : 'unconfigured');

    $unconfiguredCaps = 0;
    if (admin2TableExists($pdo, 'subscription_plans')) {
        $unconfiguredCaps = (int)$pdo->query('SELECT COUNT(*) FROM subscription_plans WHERE monthly_discount_cap_inr IS NULL')->fetchColumn();
    }

    return [
        'audit_logs' => $auditLogs,
        'email_logs' => $emailLogs,
        'security_status' => [
            'firebase_project_configured' => !empty($cfg['firebase_project_id']),
            'razorpay_mode' => $rzpMode,
            'razorpay_webhook_configured' => !empty($cfg['razorpay_webhook_secret']),
            'smtp_configured' => !empty($cfg['smtp_host']) && !empty($cfg['smtp_user']),
            'admin_users_count' => (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn(),
            'unconfigured_subscription_caps' => $unconfiguredCaps,
            'coupon_subscription_stacking_enabled' => !empty($cfg['allow_coupon_subscription_stacking']),
        ],
        'pagination' => [
            'page' => $pg['page'],
            'limit' => $pg['limit'],
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $pg['limit'])),
        ],
    ];
}

/**
 * Safely updates customer name or role with self-demotion and last-admin protection.
 */
function admin2UpdateCustomer(PDO $pdo, array $admin, array $body): array {
    $userId = sanitizeStringInput($body['id'] ?? '', 32);
    if ($userId === '') {
        throw new InvalidArgumentException('Customer ID is required');
    }

    $stmt = $pdo->prepare('SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$userId]);
    $target = $stmt->fetch();
    if (!$target) {
        throw new RuntimeException('Customer not found');
    }

    $name = array_key_exists('name', $body)
        ? sanitizeStringInput($body['name'], 120)
        : (string)$target['name'];
    if ($name === '') {
        throw new InvalidArgumentException('Customer name cannot be empty');
    }

    $newRole = array_key_exists('role', $body)
        ? strtolower(trim((string)$body['role']))
        : (string)$target['role'];
    if (!in_array($newRole, ['customer', 'admin'], true)) {
        throw new InvalidArgumentException('Invalid role');
    }

    if ($userId === (string)$admin['id'] && $newRole !== 'admin') {
        throw new DomainException('You cannot demote your own administrator account.');
    }
    if ((string)$target['role'] === 'admin' && $newRole !== 'admin') {
        $adminCount = (int)$pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
        if ($adminCount <= 1) {
            throw new DomainException('Cannot demote the last remaining administrator.');
        }
    }

    $pdo->prepare('UPDATE users SET name = ?, role = ? WHERE id = ?')->execute([$name, $newRole, $userId]);
    recordAdminAuditLog($pdo, (string)$admin['id'], 'update_customer', 'user', $userId, [
        'previous_role' => $target['role'],
        'new_role' => $newRole,
        'name_changed' => $name !== (string)$target['name'],
    ]);

    return ['id' => $userId, 'name' => $name, 'role' => $newRole];
}
