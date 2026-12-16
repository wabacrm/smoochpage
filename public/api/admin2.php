<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/admin2.php';

$pdo = requireDbConnection();
$admin = requireAdminUser($pdo);
$action = sanitizeStringInput($_GET['action'] ?? '', 40);

$defaultSettings = [
    'announcement' => '',
    'maintenance_mode' => false,
    'pro_price_inr' => 49,
    'bundle_price_inr' => 149,
    'lifetime_price_inr' => 299,
    'support_email' => 'support@smoochpage.store',
    'meta_pixel_id' => '',
    'ga4_id' => '',
    'clarity_id' => '',
    'coupons' => [
        ['code' => 'LOVE20', 'type' => 'percent', 'value' => 20],
    ],
];

if ($action === 'dashboard') {
    requireHttpMethod(['GET']);
    $range = sanitizeStringInput($_GET['range'] ?? '30d', 16);
    jsonSuccess(admin2GetDashboard($pdo, $range));
}

if ($action === 'global_search') {
    requireHttpMethod(['GET']);
    $q = sanitizeStringInput($_GET['q'] ?? '', 80);
    jsonSuccess(admin2GlobalSearch($pdo, $q));
}

if ($action === 'customers') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListCustomers($pdo, $_GET));
}

if ($action === 'customer_detail') {
    requireHttpMethod(['GET']);
    $userId = sanitizeStringInput($_GET['id'] ?? '', 32);
    if ($userId === '') {
        jsonError(400, 'Customer ID is required', 'invalid_customer_id');
    }
    $detail = admin2GetCustomerDetail($pdo, $userId);
    if ($detail === null) {
        jsonError(404, 'Customer not found', 'customer_not_found');
    }
    jsonSuccess($detail);
}

if ($action === 'update_customer') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    try {
        $res = admin2UpdateCustomer($pdo, $admin, $body);
        jsonSuccess($res);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_customer_update');
    } catch (DomainException $e) {
        jsonError(400, $e->getMessage(), 'forbidden_role_change');
    } catch (RuntimeException $e) {
        jsonError(404, $e->getMessage(), 'customer_not_found');
    }
}

if ($action === 'templates') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListTemplatesWithStats($pdo, $_GET));
}

if ($action === 'update_template_meta') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    try {
        $res = admin2UpdateTemplateMeta($pdo, (string)$admin['id'], $body);
        jsonSuccess($res);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_template_update');
    } catch (RuntimeException $e) {
        jsonError(404, $e->getMessage(), 'template_not_found');
    }
}

if ($action === 'template_purchases') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListTemplatePurchases($pdo, $_GET));
}

if ($action === 'orders') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListOrders($pdo, $_GET));
}

if ($action === 'order_detail') {
    requireHttpMethod(['GET']);
    $orderId = sanitizeStringInput($_GET['order_id'] ?? '', 64);
    if ($orderId === '') {
        jsonError(400, 'Order ID is required', 'invalid_order_id');
    }
    $detail = admin2GetOrderDetail($pdo, $orderId);
    if ($detail === null) {
        jsonError(404, 'Order not found', 'order_not_found');
    }
    jsonSuccess($detail);
}

if ($action === 'payments') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListPayments($pdo, $_GET));
}

if ($action === 'subscriptions') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListSubscriptions($pdo, $_GET));
}

if ($action === 'coupons') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListCouponsWithStats($pdo, $_GET));
}

if ($action === 'save_coupon') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    try {
        $res = admin2SaveCoupon($pdo, (string)$admin['id'], $body, $defaultSettings);
        jsonSuccess($res);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_coupon');
    }
}

if ($action === 'reviews_feedback') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListReviewsAndFeedback($pdo, $_GET));
}

if ($action === 'bulk_moderate_reviews') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(16384);
    $ids = is_array($body['ids'] ?? null) ? $body['ids'] : [];
    $decision = strtolower(trim((string)($body['decision'] ?? '')));
    try {
        $res = admin2BulkModerateReviews($pdo, (string)$admin['id'], $ids, $decision);
        jsonSuccess($res);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_review_moderation');
    }
}

if ($action === 'cards') {
    requireHttpMethod(['GET']);
    jsonSuccess(admin2ListCardsMetadata($pdo, $_GET));
}

if ($action === 'toggle_card_status') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(8192);
    $id = preg_replace('/[^a-z0-9]/', '', strtolower((string)($body['id'] ?? '')));
    if (preg_match('/^[a-z0-9]{5,16}$/', $id) !== 1) {
        jsonError(400, 'Invalid card ID', 'invalid_card_id');
    }
    $isActive = (int)(bool)($body['is_active'] ?? false);
    $pdo->prepare('UPDATE cards SET is_active = ?, updated_at = ? WHERE id = ?')->execute([$isActive, time(), $id]);
    recordAdminAuditLog($pdo, (string)$admin['id'], $isActive ? 'reactivate_card' : 'deactivate_card', 'card', $id);
    jsonSuccess(['id' => $id, 'is_active' => (bool)$isActive]);
}

if ($action === 'reports') {
    requireHttpMethod(['GET']);
    $range = sanitizeStringInput($_GET['range'] ?? '30d', 16);
    jsonSuccess(admin2GetReports($pdo, $range));
}

if ($action === 'export_csv') {
    requireHttpMethod(['GET']);
    $dataset = strtolower(trim((string)($_GET['dataset'] ?? 'orders')));
    try {
        $export = admin2BuildExportDataset($pdo, $dataset, $_GET);
    } catch (InvalidArgumentException $e) {
        jsonError(400, $e->getMessage(), 'invalid_export_dataset');
    }
    recordAdminAuditLog($pdo, (string)$admin['id'], 'export_csv', $dataset, '', [
        'row_count' => $export['row_count'],
        'range' => sanitizeStringInput($_GET['range'] ?? 'all', 16),
    ]);

    if (!headers_sent()) {
        http_response_code(200);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $export['filename'] . '"');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }
    echo "\xEF\xBB\xBF" . $export['csv'];
    exit;
}

if ($action === 'audit_security') {
    requireHttpMethod(['GET']);
    $cfg = loadAppConfig();
    jsonSuccess(admin2ListAuditAndSecurity($pdo, $_GET, $cfg));
}

if ($action === 'bouquets') {
    requireHttpMethod(['GET']);
    $q = trim((string)($_GET['q'] ?? ''));
    $status = trim((string)($_GET['status'] ?? 'all'));
    $where = [];
    $params = [];
    if ($status !== '' && $status !== 'all') {
        $where[] = 'payment_status = ?';
        $params[] = $status;
    }
    if ($q !== '') {
        $like = '%' . $q . '%';
        $where[] = '(id LIKE ? OR recipient_slug LIKE ? OR sender_name LIKE ? OR recipient_name LIKE ? OR razorpay_order_id LIKE ? OR razorpay_payment_id LIKE ?)';
        array_push($params, $like, $like, $like, $like, $like, $like);
    }
    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
    $rowsStmt = $pdo->prepare(
        "SELECT id, user_id, recipient_slug, sender_name, recipient_name, piece_count, price_paise, custom_url_paise,
                pin_enabled, audio_url, razorpay_order_id, razorpay_payment_id, payment_status, is_published,
                published_at, reconciliation_note, created_at, updated_at
         FROM bouquet_creations {$whereSql} ORDER BY updated_at DESC LIMIT 50"
    );
    $rowsStmt->execute($params);
    $rows = $rowsStmt->fetchAll(PDO::FETCH_ASSOC);

    $stats = $pdo->query(
        "SELECT
            COUNT(*) AS total_count,
            SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) AS published_count,
            SUM(CASE WHEN payment_status = 'paid' THEN price_paise ELSE 0 END) AS paid_revenue_paise,
            SUM(CASE WHEN payment_status IN ('draft','pending') THEN 1 ELSE 0 END) AS draft_count
         FROM bouquet_creations"
    )->fetch(PDO::FETCH_ASSOC) ?: [];

    jsonSuccess([
        'bouquets' => $rows,
        'summary' => [
            'total_count' => (int)($stats['total_count'] ?? 0),
            'published_count' => (int)($stats['published_count'] ?? 0),
            'paid_revenue_paise' => (int)($stats['paid_revenue_paise'] ?? 0),
            'draft_count' => (int)($stats['draft_count'] ?? 0),
        ],
    ]);
}

if ($action === 'bouquet_action') {
    requireHttpMethod(['POST']);
    require_once __DIR__ . '/lib/bouquet_payments.php';
    $body = readJsonBody(4096);
    $bouquetId = sanitizeStringInput($body['bouquet_id'] ?? '', 32);
    $op = sanitizeStringInput($body['op'] ?? '', 32);

    if ($bouquetId === '' || !in_array($op, ['toggle_publish', 'delete_audio', 'mark_refunded'], true)) {
        jsonError(400, 'Invalid bouquet_id or op', 'invalid_request');
    }

    $stmt = $pdo->prepare('SELECT * FROM bouquet_creations WHERE id = ? LIMIT 1');
    $stmt->execute([$bouquetId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        jsonError(404, 'Bouquet not found', 'not_found');
    }

    $now = time();
    if ($op === 'toggle_publish') {
        $nextPub = (int)$row['is_published'] === 1 ? 0 : 1;
        if ($nextPub === 1 && (string)$row['payment_status'] !== 'paid') {
            jsonError(409, 'Only paid bouquets can be published', 'unpaid_bouquet');
        }
        $slug = trim((string)($row['recipient_slug'] ?? ''));
        if ($nextPub === 1 && $slug === '') {
            $cfgArr = json_decode((string)$row['bouquet_json'], true);
            $slug = bouquetGenerateUniqueSlug($pdo, is_array($cfgArr) ? $cfgArr : [], $bouquetId);
        }
        $pdo->prepare('UPDATE bouquet_creations SET is_published = ?, recipient_slug = ?, published_at = CASE WHEN ? = 1 THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?')
            ->execute([$nextPub, $slug !== '' ? $slug : null, $nextPub, $now, $now, $bouquetId]);
    } elseif ($op === 'delete_audio') {
        $rel = (string)($row['audio_url'] ?? '');
        if (preg_match('#^[a-f0-9]{16}/aud_[a-f0-9]{16}\.(mp3|wav|ogg)$#', $rel) === 1) {
            $storageRoot = realpath(__DIR__ . '/storage/bouquet_audio');
            if ($storageRoot) {
                $candidate = $storageRoot . '/' . $rel;
                if (is_file($candidate)) {
                    @unlink($candidate);
                }
            }
        }
        $pdo->prepare('UPDATE bouquet_creations SET audio_url = NULL, audio_mime = NULL, audio_bytes = 0, updated_at = ? WHERE id = ?')
            ->execute([$now, $bouquetId]);
    } elseif ($op === 'mark_refunded') {
        $pdo->prepare("UPDATE bouquet_creations SET payment_status = 'refunded', is_published = 0, reconciliation_note = 'admin_marked_refunded', updated_at = ? WHERE id = ?")
            ->execute([$now, $bouquetId]);
        $pdo->prepare("UPDATE bouquet_orders SET status = 'refunded', refunded_at = COALESCE(refunded_at, ?) WHERE bouquet_id = ?")
            ->execute([$now, $bouquetId]);
    }

    recordAdminAuditLog($pdo, (string)$admin['id'], 'bouquet_' . $op, 'bouquet_creations', $bouquetId, [
        'previous_status' => $row['payment_status'],
        'previous_published' => (int)$row['is_published'],
    ]);

    jsonSuccess(['bouquet_id' => $bouquetId, 'op' => $op]);
}

jsonError(400, 'Unknown admin2 action', 'unknown_action');
