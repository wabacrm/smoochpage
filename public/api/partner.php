<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/referrals.php';

header('Cache-Control: private, no-store, no-cache, must-revalidate');

$claims = verifyFirebaseToken();
$pdo = requireDbConnection();
try {
    $user = syncFirebaseUserToDb($pdo, $claims);
} catch (AuthVerificationException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}

if (!referralTablesExist($pdo)) {
    jsonError(503, 'Partner referral system is not initialized yet.', 'referrals_not_initialized');
}

$action = sanitizeStringInput($_GET['action'] ?? 'dashboard', 40);
$inviteToken = sanitizeStringInput((string)($_GET['invite'] ?? ''), 80);

$partner = referralGetPartnerByUser($pdo, $user);

// Explicit invitation acceptance endpoint (works BEFORE partner is linked!)
if ($action === 'accept_invite') {
    requireHttpMethod(['POST']);
    $body = readJsonBody(4096);
    $tok = sanitizeStringInput((string)($body['invite'] ?? $inviteToken), 80);
    try {
        $accepted = referralAcceptPartnerInvite($pdo, $user, $tok !== '' ? $tok : null);
        jsonSuccess(['accepted' => true, 'partner' => $accepted]);
    } catch (ReferralException $e) {
        jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
    }
}

if (!$partner) {
    $pending = referralFindPendingInvite($pdo, $user, $inviteToken !== '' ? $inviteToken : null);
    if ($pending) {
        $invitedEmail = strtolower(trim((string)($pending['invite_email'] ?? '')));
        $userEmail = strtolower(trim((string)($user['email'] ?? '')));
        $emailMatches = ($invitedEmail === '' || $invitedEmail === $userEmail);
        $expired = !empty($pending['invite_expires_at']) && time() > (int)$pending['invite_expires_at'];
        jsonResponse(200, [
            'ok' => true,
            'state' => 'invite_pending',
            'invite' => [
                'display_name' => (string)$pending['display_name'],
                'instagram_handle' => (string)$pending['instagram_handle'],
                'bio_url' => 'https://smoochpage.store/r/' . (string)$pending['slug'],
                'invite_email' => $invitedEmail,
                'signed_in_email' => $userEmail,
                'email_matches' => $emailMatches,
                'expired' => $expired,
                'commission_percent' => round(((int)$pending['commission_bps']) / 100, 2),
                'summary' => REFERRAL_POLICY_SUMMARY,
            ],
        ]);
    }
    jsonError(
        403,
        'No partner invitation or account found for ' . (string)($user['email'] ?? 'this account') . '. Please sign in with your invited email.',
        'not_a_partner'
    );
}
if ((string)$partner['status'] === 'suspended') {
    jsonError(403, 'This partner account is currently suspended. Please contact SmoochPage support.', 'partner_suspended');
}

try {
    if ($action === 'dashboard') {
        requireHttpMethod(['GET']);
        $dash = referralGetPartnerDashboard($pdo, $partner, [
            'from' => $_GET['from'] ?? null,
            'to' => $_GET['to'] ?? null,
            'include_test' => !empty($_GET['include_test']),
        ]);
        jsonSuccess($dash);
    }

    if ($action === 'destinations') {
        requireHttpMethod(['GET']);
        jsonSuccess(['destinations' => referralListApprovedDestinations($pdo)]);
    }

    if ($action === 'create_campaign') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        // Never accept client-supplied partner_id, commission_bps, or status overrides!
        $created = referralCreateCampaign($pdo, $partner, [
            'name' => $body['name'] ?? '',
            'slug' => $body['slug'] ?? '',
            'channel' => $body['channel'] ?? 'reel',
            'destination_path' => $body['destination_path'] ?? '',
        ]);
        jsonSuccess(['campaign' => $created], 201);
    }

    if ($action === 'update_campaign') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $campaignId = sanitizeStringInput($body['id'] ?? '', 32);
        if ($campaignId === '') {
            jsonError(400, 'Campaign ID is required.', 'missing_campaign_id');
        }
        $patch = [];
        if (array_key_exists('name', $body)) $patch['name'] = $body['name'];
        if (array_key_exists('destination_path', $body)) $patch['destination_path'] = $body['destination_path'];
        if (array_key_exists('status', $body)) $patch['status'] = $body['status'];
        $updated = referralUpdateCampaign($pdo, $partner, $campaignId, $patch);
        jsonSuccess(['campaign' => $updated]);
    }

    if ($action === 'export_csv') {
        requireHttpMethod(['GET']);
        $csv = referralExportPartnerCsv($pdo, $partner, [
            'from' => $_GET['from'] ?? null,
            'to' => $_GET['to'] ?? null,
            'include_test' => !empty($_GET['include_test']),
        ]);
        $filename = 'smoochpage-partner-' . preg_replace('/[^a-z0-9-]/', '', (string)$partner['slug']) . '-' . gmdate('Y-m-d') . '.csv';
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('X-Content-Type-Options: nosniff');
        echo $csv;
        exit;
    }

    jsonError(400, 'Unknown partner action.', 'unknown_action');
} catch (ReferralException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
} catch (Throwable $e) {
    logApiError('partner_api_error', $e, ['action' => $action, 'partner_id' => $partner['id'] ?? '']);
    jsonError(500, 'Unable to process partner request right now.', 'partner_api_error');
}
