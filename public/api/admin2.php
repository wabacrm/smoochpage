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

jsonError(400, 'Unknown admin2 action', 'unknown_action');
