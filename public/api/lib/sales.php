<?php
declare(strict_types=1);

require_once __DIR__ . '/special_gifts.php';

/*
 * Every sale in one list, whichever checkout took it. All admin totals, lists, searches and exports read this.
 *
 * Each checkout keeps its own table. A new checkout table needs one entry in salesSources();
 * tests/sales_test.php fails when an *_orders table is missing here. A new product in an existing checkout needs nothing.
 */

const SALES_COLUMNS = ['source', 'order_id', 'user_id', 'user_email', 'payment_id', 'plan', 'order_type', 'template_slug',
    'original_amount_paise', 'subscription_plan_code', 'subscription_discount_paise', 'coupon_code', 'discount_paise', 'discount_source',
    'amount_paise', 'currency', 'receipt', 'status', 'failure_reason', 'created_at', 'paid_at'];

/** Whether a table exists. A database error is thrown, because treating it as "no table" hides real sales. */
function salesTableExists(PDO $pdo, string $table): bool {
    $stmt = $pdo->prepare($pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
        ? "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1"
        : 'SELECT 1 FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ? LIMIT 1');
    $stmt->execute([$table]);
    return (bool)$stmt->fetchColumn();
}

/** @return array<string, array<string, string>> table => how to fill the columns that differ from the defaults */
function salesSources(PDO $pdo): array {
    $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    $json = static fn(string $path): string => $sqlite ? "json_extract(s.buyer_json, '$path')" : "JSON_UNQUOTE(JSON_EXTRACT(s.buyer_json, '$path'))";
    $book = "CASE WHEN s.vol = 2 THEN 'dil-se-book-vol-2' ELSE 'dil-se-book-vol-1' END";
    // Made by the first special gift checkout after coupons arrived there.
    $coupon = static fn(string $column): string => "(SELECT c.$column FROM special_order_coupons c WHERE c.order_id = s.order_id)";
    $coupons = !salesTableExists($pdo, 'special_order_coupons') ? [] : [
        'coupon_code' => $coupon('coupon_code'), 'discount_paise' => "COALESCE({$coupon('discount_paise')}, 0)",
        'original_amount_paise' => "s.amount_paise + COALESCE({$coupon('discount_paise')}, 0)", 'discount_source' => "CASE WHEN {$coupon('coupon_code')} IS NULL THEN 'none' ELSE 'coupon' END",
    ];
    $own = array_combine(SALES_COLUMNS, array_map(static fn(string $c): string => "s.$c", SALES_COLUMNS));
    return [
        'orders' => ['source' => "'orders'"] + $own,
        'special_orders' => [
            'user_email' => 's.email', 'payment_id' => 's.payment_id', 'order_type' => "'special_gift'", 'plan' => "'special_gift'",
            'template_slug' => 's.product', 'status' => 's.status', 'failure_reason' => 's.note', 'paid_at' => 's.paid_at',
        ] + $coupons,
        'bouquet_orders' => [
            'user_id' => 's.user_id', 'user_email' => "COALESCE((SELECT u.email FROM users u WHERE u.id = s.user_id), '')", 'payment_id' => 's.payment_id',
            'order_type' => "'bouquet'", 'plan' => "'bouquet'", 'template_slug' => "'3d-bouquet'",
            // The status column has no value for "paid, but not deliverable", so that is kept in failure_reason.
            'status' => "CASE WHEN s.status IN ('created', 'failed') AND s.failure_reason LIKE 'needs_review:%' THEN 'reconciliation_required' ELSE s.status END",
            'failure_reason' => 's.failure_reason', 'paid_at' => 's.paid_at',
        ],
        'dil_se_book_payments' => [
            'user_email' => 's.email', 'payment_id' => 's.payment_id', 'order_type' => "'dil_se_book'", 'plan' => "'dil_se_book'", 'template_slug' => $book,
            'coupon_code' => "NULLIF(s.coupon_code, '')", 'status' => 's.status', 'failure_reason' => 's.note', 'paid_at' => 's.paid_at',
        ],
        // Books ordered before dil_se_book_payments existed. Nothing recorded when they were paid, so the last change stands in.
        'dil_se_book_orders' => [
            'user_email' => "COALESCE({$json('$.email')}, '')", 'payment_id' => 's.payment_id', 'order_type' => "'dil_se_book'", 'plan' => "'dil_se_book'", 'template_slug' => $book,
            'coupon_code' => "NULLIF(s.coupon_code, '')", 'status' => "CASE WHEN s.payment_status IN ('paid', 'refunded', 'failed') THEN s.payment_status ELSE 'created' END",
            'paid_at' => "CASE WHEN s.payment_status = 'paid' THEN s.updated_at END",
        ],
    ];
}

/** A subquery holding every order from every checkout, to put after FROM. */
function salesSql(PDO $pdo): string {
    static $built = null;
    $built ??= new WeakMap();
    if (isset($built[$pdo])) {
        return $built[$pdo];
    }
    $defaults = array_merge(array_fill_keys(SALES_COLUMNS, 'NULL'), [
        'order_id' => 's.order_id', 'amount_paise' => 's.amount_paise', 'original_amount_paise' => 's.amount_paise', 'created_at' => 's.created_at',
        'subscription_discount_paise' => '0', 'discount_paise' => '0', 'discount_source' => "'none'", 'currency' => "'INR'", 'receipt' => "''",
    ]);
    $parts = [];
    $booksHavePayments = salesTableExists($pdo, 'dil_se_book_payments');
    foreach (salesSources($pdo) as $table => $fill) {
        if (!salesTableExists($pdo, $table)) {
            continue;
        }
        $columns = array_merge($defaults, ['source' => "'$table'"], $fill);
        $sql = 'SELECT ' . implode(', ', array_map(static fn(string $c): string => "{$columns[$c]} AS $c", SALES_COLUMNS)) . " FROM $table s";
        if ($table === 'dil_se_book_orders') {
            $sql .= " WHERE s.order_id IS NOT NULL AND s.order_id <> ''"
                . ($booksHavePayments ? ' AND NOT EXISTS (SELECT 1 FROM dil_se_book_payments p WHERE p.order_id = s.order_id)' : '');
        }
        $parts[] = $sql;
    }
    return $built[$pdo] = '(' . implode(' UNION ALL ', $parts) . ')';
}

/** Products sold outside the templates table, so the template board can list them before their first sale. */
function salesExtraProducts(): array {
    $products = [];
    foreach (SPECIAL_GIFTS as $slug => $gift) {
        $products[$slug] = ['title' => $gift['name'], 'price_inr' => intdiv($gift['paise'], 100), 'category' => 'special', 'emoji' => '🎁'];
    }
    return $products + [
        '3d-bouquet' => ['title' => '3D Bouquet Studio', 'price_inr' => null, 'category' => 'bouquet', 'emoji' => '💐'],
        'dil-se-book-vol-1' => ['title' => 'Dil Se Book', 'price_inr' => 149, 'category' => 'book', 'emoji' => '📖'],
        'dil-se-book-vol-2' => ['title' => 'Dil Se Book Vol. 2', 'price_inr' => 179, 'category' => 'book', 'emoji' => '📖'],
    ];
}

/** Paid orders and money per customer. Checkouts without an account are matched by email. */
function salesByCustomer(PDO $pdo, array $users): array {
    $out = $byEmail = [];
    foreach ($users as $u) {
        $out[$u['id']] = ['orders' => 0, 'paise' => 0];
        $byEmail[strtolower((string)$u['email'])] = $u['id'];
    }
    $rows = $pdo->query('SELECT o.user_id, o.user_email, COUNT(*) AS n, SUM(o.amount_paise) AS paise FROM ' . salesSql($pdo) . " o WHERE o.status = 'paid' GROUP BY o.user_id, o.user_email");
    foreach ($rows as $r) {
        $id = (string)($r['user_id'] ?? '') !== '' ? $r['user_id'] : ($byEmail[strtolower((string)$r['user_email'])] ?? '');
        if (isset($out[$id])) {
            $out[$id]['orders'] += (int)$r['n'];
            $out[$id]['paise'] += (int)$r['paise'];
        }
    }
    return $out;
}
