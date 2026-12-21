<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/auth.php';
require_once __DIR__ . '/lib/audit.php';
require_once __DIR__ . '/lib/referrals.php';

header('Cache-Control: private, no-store, no-cache, must-revalidate');

$claims = verifyFirebaseToken();
$pdo = requireDbConnection();
try {
    $admin = syncFirebaseUserToDb($pdo, $claims);
} catch (AuthVerificationException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
}
if (($admin['role'] ?? 'customer') !== 'admin') {
    jsonError(403, 'Administrator access required', 'forbidden');
}
$adminId = (string)$admin['id'];

if (!referralTablesExist($pdo)) {
    jsonError(503, 'Instagram Partner Referral migration has not been applied yet.', 'referrals_not_initialized');
}

$action = sanitizeStringInput($_GET['action'] ?? 'overview', 48);

try {
    if ($action === 'overview') {
        requireHttpMethod(['GET']);
        $policy = referralGetPolicy($pdo);
        $expense = referralGetAdminExpenseSummary($pdo);
        $partnersCount = (int)$pdo->query('SELECT COUNT(*) FROM referral_partners')->fetchColumn();
        $activePartners = (int)$pdo->query("SELECT COUNT(*) FROM referral_partners WHERE status = 'active'")->fetchColumn();
        $campaignsCount = (int)$pdo->query('SELECT COUNT(*) FROM referral_campaigns')->fetchColumn();
        $openOps = (int)$pdo->query("SELECT COUNT(*) FROM referral_ops_queue WHERE status = 'open'")->fetchColumn();
        $openBatches = (int)$pdo->query("SELECT COUNT(*) FROM referral_payout_batches WHERE status IN ('prepared','approved','failed')")->fetchColumn();
        $unsettledOrders = (int)$pdo->query("SELECT COUNT(*) FROM referral_order_attributions WHERE is_eligible = 1 AND is_test_order = 0 AND paid_at IS NOT NULL AND settlement_status <> 'settled'")->fetchColumn();
        jsonSuccess([
            'tracking_enabled' => referralTrackingEnabled(),
            'payouts_config_enabled' => referralPayoutsConfigEnabled(),
            'policy' => $policy,
            'policy_summary' => REFERRAL_POLICY_SUMMARY,
            'next_payout' => referralComputeNextPayoutInfo($policy),
            'counts' => [
                'partners' => $partnersCount,
                'active_partners' => $activePartners,
                'campaigns' => $campaignsCount,
                'open_ops' => $openOps,
                'open_batches' => $openBatches,
                'missing_fees' => $expense['missing_fee_count'],
                'unsettled_orders' => $unsettledOrders,
            ],
            'expense' => $expense,
        ]);
    }

    if ($action === 'destinations') {
        requireHttpMethod(['GET']);
        jsonSuccess(['destinations' => referralListApprovedDestinations($pdo)]);
    }

    if ($action === 'partners') {
        requireHttpMethod(['GET']);
        $rows = $pdo->query('SELECT * FROM referral_partners ORDER BY created_at DESC LIMIT 200')->fetchAll(PDO::FETCH_ASSOC);
        $partners = [];
        foreach ($rows as $row) {
            $pid = (string)$row['id'];
            $dto = referralPublicPartnerDto($row);
            $cStmt = $pdo->prepare('SELECT COUNT(*) FROM referral_campaigns WHERE partner_id = ?');
            $cStmt->execute([$pid]);
            $dto['campaigns_count'] = (int)$cStmt->fetchColumn();

            $lStmt = $pdo->prepare(
                "SELECT
                    COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status IN ('awaiting_settlement','pending_hold','held_dispute','held_admin','available','reserved_payout') THEN amount_paise ELSE 0 END), 0) AS unpaid_paise,
                    COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status = 'available' THEN amount_paise ELSE 0 END), 0) AS available_paise,
                    COALESCE(SUM(CASE WHEN is_estimate = 0 AND is_test = 0 AND status = 'paid' THEN amount_paise ELSE 0 END), 0) AS paid_paise
                 FROM referral_commission_ledger WHERE partner_id = ?"
            );
            $lStmt->execute([$pid]);
            $lr = $lStmt->fetch(PDO::FETCH_ASSOC) ?: [];
            $dto['unpaid_paise'] = (int)($lr['unpaid_paise'] ?? 0);
            $dto['available_paise'] = (int)($lr['available_paise'] ?? 0);
            $dto['paid_paise'] = (int)($lr['paid_paise'] ?? 0);
            $partners[] = $dto;
        }
        jsonSuccess(['partners' => $partners]);
    }

    if ($action === 'create_partner') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(16384);
        $created = referralCreatePartner($pdo, $adminId, $body);
        $inviteEmailResult = null;
        if (($created['status'] ?? '') === 'invited' && !empty($created['invite_email'])) {
            $inv = referralIssuePartnerInvite($pdo, (string)$created['id']);
            $inviteEmailResult = referralSendPartnerInviteEmail($pdo, $created, $inv['invite_url']);
            $created['invite_sent_at'] = $inv['sent_at'];
            $created['invite_expires_at'] = $inv['expires_at'];
            $created['invite_url'] = $inv['invite_url'];
        }
        jsonSuccess(['partner' => $created, 'invite_email' => $inviteEmailResult], 201);
    }

    if ($action === 'resend_invite') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(4096);
        $partnerId = sanitizeStringInput($body['id'] ?? '', 32);
        if ($partnerId === '') {
            jsonError(400, 'Partner ID is required.', 'missing_partner_id');
        }
        $pStmt = $pdo->prepare('SELECT * FROM referral_partners WHERE id = ? LIMIT 1');
        $pStmt->execute([$partnerId]);
        $row = $pStmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            jsonError(404, 'Partner not found.', 'partner_not_found');
        }
        if ((string)$row['status'] !== 'invited') {
            jsonError(409, 'Partner has already accepted their invitation.', 'already_accepted');
        }
        $dto = referralPublicPartnerDto($row);
        if (empty($dto['invite_email'])) {
            jsonError(400, 'Partner has no invite email configured.', 'missing_email');
        }
        $inv = referralIssuePartnerInvite($pdo, $partnerId);
        $emailRes = referralSendPartnerInviteEmail($pdo, $dto, $inv['invite_url']);
        recordAdminAuditLog($pdo, $adminId, 'referral_invite_resent', 'referral_partner', $partnerId, [
            'invite_email' => $dto['invite_email'],
            'email_ok' => !empty($emailRes['ok']),
        ]);
        jsonSuccess(['ok' => true, 'invite_sent_at' => $inv['sent_at'], 'invite_url' => $inv['invite_url'], 'invite_email' => $emailRes]);
    }

    if ($action === 'update_partner') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(16384);
        $partnerId = sanitizeStringInput($body['id'] ?? '', 32);
        if ($partnerId === '') {
            jsonError(400, 'Partner ID is required.', 'missing_partner_id');
        }
        $updated = referralUpdatePartnerAdmin($pdo, $adminId, $partnerId, $body);
        jsonSuccess(['partner' => $updated]);
    }

    if ($action === 'partner_history') {
        requireHttpMethod(['GET']);
        $entityType = sanitizeStringInput($_GET['entity_type'] ?? 'partner', 16);
        $entityId = sanitizeStringInput($_GET['entity_id'] ?? '', 32);
        $stmt = $pdo->prepare(
            'SELECT h.*, u.email AS changed_by_email
             FROM referral_policy_history h
             LEFT JOIN users u ON u.id = h.changed_by
             WHERE h.entity_type = ? AND h.entity_id = ?
             ORDER BY h.version DESC LIMIT 50'
        );
        $stmt->execute([$entityType, $entityId]);
        jsonSuccess(['history' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($action === 'campaigns') {
        requireHttpMethod(['GET']);
        $partnerId = sanitizeStringInput($_GET['partner_id'] ?? '', 32);
        $sql = 'SELECT rc.*, rp.slug AS partner_slug, rp.instagram_handle, rp.display_name AS partner_name
                FROM referral_campaigns rc
                JOIN referral_partners rp ON rp.id = rc.partner_id';
        $params = [];
        if ($partnerId !== '') {
            $sql .= ' WHERE rc.partner_id = ?';
            $params[] = $partnerId;
        }
        $sql .= ' ORDER BY rc.created_at DESC LIMIT 200';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        jsonSuccess(['campaigns' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($action === 'orders') {
        requireHttpMethod(['GET']);
        $feeStatus = sanitizeStringInput($_GET['fee_status'] ?? '', 32);
        $partnerId = sanitizeStringInput($_GET['partner_id'] ?? '', 32);
        $where = [];
        $params = [];
        if ($feeStatus !== '' && in_array($feeStatus, ['awaiting_reconciliation', 'reconciled', 'not_applicable'], true)) {
            $where[] = 'roa.fee_status = ?';
            $params[] = $feeStatus;
        }
        if ($partnerId !== '') {
            $where[] = 'roa.partner_id = ?';
            $params[] = $partnerId;
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $stmt = $pdo->prepare(
            "SELECT roa.*, rp.slug AS partner_slug, rp.instagram_handle, rc.name AS campaign_name, rc.slug AS campaign_slug
             FROM referral_order_attributions roa
             JOIN referral_partners rp ON rp.id = roa.partner_id
             LEFT JOIN referral_campaigns rc ON rc.id = roa.campaign_id
             {$whereSql}
             ORDER BY roa.order_created_at DESC LIMIT 200"
        );
        $stmt->execute($params);
        $ordersOut = array_map(static function (array $o): array {
            $o['batch_block_reason'] = referralComputeOrderBatchBlockReason($o);
            return $o;
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
        jsonSuccess(['orders' => $ordersOut]);
    }

    if ($action === 'order_detail') {
        requireHttpMethod(['GET']);
        $source = sanitizeStringInput($_GET['order_source'] ?? '', 16);
        $orderId = sanitizeStringInput($_GET['order_id'] ?? '', 64);
        $stmt = $pdo->prepare(
            'SELECT roa.*, rp.slug AS partner_slug, rp.instagram_handle, rc.name AS campaign_name
             FROM referral_order_attributions roa
             JOIN referral_partners rp ON rp.id = roa.partner_id
             LEFT JOIN referral_campaigns rc ON rc.id = roa.campaign_id
             WHERE roa.order_source = ? AND roa.order_id = ? LIMIT 1'
        );
        $stmt->execute([$source, $orderId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$order) {
            jsonError(404, 'Attributed order not found.', 'order_not_found');
        }
        $lStmt = $pdo->prepare('SELECT * FROM referral_commission_ledger WHERE order_source = ? AND order_id = ? ORDER BY created_at ASC');
        $lStmt->execute([$source, $orderId]);
        $rStmt = $pdo->prepare('SELECT * FROM referral_refund_events WHERE order_source = ? AND order_id = ? ORDER BY created_at ASC');
        $rStmt->execute([$source, $orderId]);
        jsonSuccess([
            'order' => $order,
            'ledger' => $lStmt->fetchAll(PDO::FETCH_ASSOC),
            'refund_events' => $rStmt->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    if ($action === 'reconcile_fee') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $source = sanitizeStringInput($body['order_source'] ?? '', 16);
        $orderId = sanitizeStringInput($body['order_id'] ?? '', 64);
        if (!in_array($source, ['template', 'bouquet'], true) || $orderId === '') {
            jsonError(400, 'Compound order_source and order_id are required.', 'invalid_order_ref');
        }
        if (!isset($body['gateway_fee_paise']) || !is_numeric($body['gateway_fee_paise'])) {
            jsonError(400, 'Actual gateway_fee_paise (tax-inclusive) is required.', 'invalid_fee');
        }
        $feePaise = (int)$body['gateway_fee_paise'];
        $taxPaise = isset($body['gateway_tax_paise']) && $body['gateway_tax_paise'] !== '' && $body['gateway_tax_paise'] !== null
            ? (int)$body['gateway_tax_paise']
            : null;
        $settlementId = isset($body['settlement_id']) ? sanitizeStringInput((string)$body['settlement_id'], 64) : null;
        $reason = (string)($body['reason'] ?? '');
        $res = referralReconcileOrderFee(
            $pdo,
            $source,
            $orderId,
            $feePaise,
            $taxPaise,
            'admin_manual',
            $settlementId !== '' ? $settlementId : null,
            $adminId,
            $reason
        );
        jsonSuccess($res);
    }

    if ($action === 'ops_queue') {
        requireHttpMethod(['GET']);
        $type = sanitizeStringInput($_GET['queue_type'] ?? '', 32);
        $status = sanitizeStringInput($_GET['status'] ?? 'open', 16);
        $where = [];
        $params = [];
        if ($type !== '') {
            $where[] = 'queue_type = ?';
            $params[] = $type;
        }
        if ($status !== '' && $status !== 'all') {
            $where[] = 'status = ?';
            $params[] = $status;
        }
        $whereSql = $where ? ' WHERE ' . implode(' AND ', $where) : '';
        $stmt = $pdo->prepare("SELECT * FROM referral_ops_queue{$whereSql} ORDER BY created_at DESC LIMIT 200");
        $stmt->execute($params);
        jsonSuccess(['items' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
    }

    if ($action === 'resolve_ops') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $id = sanitizeStringInput($body['id'] ?? '', 32);
        $decision = sanitizeStringInput($body['status'] ?? 'resolved', 16);
        $note = trim((string)($body['note'] ?? ''));
        if ($id === '' || !in_array($decision, ['resolved', 'dismissed'], true) || strlen($note) < 3) {
            jsonError(400, 'Queue ID, valid decision, and resolution note are required.', 'invalid_ops_update');
        }
        $pdo->prepare('UPDATE referral_ops_queue SET status = ?, resolved_by = ?, resolution_note = ?, resolved_at = ? WHERE id = ?')
            ->execute([$decision, $adminId, mb_substr($note, 0, 255), time(), $id]);
        recordAdminAuditLog($pdo, $adminId, 'referral_ops_resolved', 'referral_ops', $id, ['status' => $decision, 'note' => $note]);
        jsonSuccess(['ok' => true, 'id' => $id, 'status' => $decision]);
    }

    if ($action === 'policy') {
        requireHttpMethod(['GET']);
        $hist = $pdo->query(
            "SELECT h.*, u.email AS changed_by_email FROM referral_policy_history h
             LEFT JOIN users u ON u.id = h.changed_by
             WHERE h.entity_type = 'policy' AND h.entity_id = 'global'
             ORDER BY h.version DESC LIMIT 30"
        )->fetchAll(PDO::FETCH_ASSOC);
        jsonSuccess(['policy' => referralGetPolicy($pdo), 'history' => $hist]);
    }

    if ($action === 'update_policy') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $updated = referralUpdatePolicy($pdo, $adminId, $body);
        jsonSuccess(['policy' => $updated]);
    }

    if ($action === 'payout_batches') {
        requireHttpMethod(['GET']);
        $batches = $pdo->query('SELECT * FROM referral_payout_batches ORDER BY created_at DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC);
        $itemsStmt = $pdo->prepare(
            'SELECT rpi.*, rp.instagram_handle, rp.display_name, rp.slug AS partner_slug
             FROM referral_payout_items rpi
             JOIN referral_partners rp ON rp.id = rpi.partner_id
             WHERE rpi.batch_id = ?
             ORDER BY rpi.net_payout_paise DESC'
        );
        foreach ($batches as &$b) {
            $itemsStmt->execute([(string)$b['id']]);
            $b['items'] = $itemsStmt->fetchAll(PDO::FETCH_ASSOC);
        }
        unset($b);
        jsonSuccess(['batches' => $batches]);
    }

    if ($action === 'prepare_payout_batch') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $batch = referralPreparePayoutBatch($pdo, $adminId, $body);
        jsonSuccess(['batch' => $batch], 201);
    }

    if ($action === 'payout_transition') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(8192);
        $batchId = sanitizeStringInput($body['id'] ?? '', 32);
        $txAction = sanitizeStringInput($body['transition'] ?? '', 24);
        if ($batchId === '') {
            jsonError(400, 'Batch ID is required.', 'missing_batch_id');
        }
        $res = referralTransitionPayoutBatch($pdo, $adminId, $batchId, $txAction, $body);
        jsonSuccess($res);
    }

    if ($action === 'export_payout_csv') {
        requireHttpMethod(['GET']);
        $batchId = sanitizeStringInput($_GET['id'] ?? '', 32);
        $bStmt = $pdo->prepare('SELECT * FROM referral_payout_batches WHERE id = ? LIMIT 1');
        $bStmt->execute([$batchId]);
        $batch = $bStmt->fetch(PDO::FETCH_ASSOC);
        if (!$batch) {
            jsonError(404, 'Payout batch not found.', 'batch_not_found');
        }
        $iStmt = $pdo->prepare(
            'SELECT rpi.*, rp.display_name, rp.instagram_handle, rp.slug, rp.payout_method
             FROM referral_payout_items rpi
             JOIN referral_partners rp ON rp.id = rpi.partner_id
             WHERE rpi.batch_id = ? ORDER BY rp.display_name ASC'
        );
        $iStmt->execute([$batchId]);
        $rows = [];
        foreach ($iStmt->fetchAll(PDO::FETCH_ASSOC) as $it) {
            $rows[] = [
                $batchId,
                (string)$batch['status'],
                !empty($batch['is_test_batch']) ? 'yes' : 'no',
                (string)$it['display_name'],
                '@' . (string)$it['instagram_handle'],
                (string)$it['payout_method'],
                (string)$it['payout_method_masked'],
                gmdate('Y-m-d', (int)$it['period_start']),
                gmdate('Y-m-d', (int)$it['period_end']),
                number_format(((int)$it['gross_earnings_paise']) / 100, 2, '.', ''),
                number_format(((int)$it['adjustments_paise']) / 100, 2, '.', ''),
                number_format(((int)$it['net_payout_paise']) / 100, 2, '.', ''),
                (int)$it['entries_count'],
                (string)($it['payout_reference'] ?? ''),
            ];
        }
        $csv = referralBuildCsv([
            'Batch ID', 'Batch Status', 'Test Batch', 'Partner Name', 'Instagram',
            'Payout Method', 'Masked Account', 'Period Start (UTC)', 'Period End (UTC)',
            'Gross Earnings (INR)', 'Adjustments (INR)', 'Net Payout (INR)', 'Entries', 'Payment Reference',
        ], $rows);
        recordAdminAuditLog($pdo, $adminId, 'referral_payout_exported', 'referral_payout_batch', $batchId, ['rows' => count($rows)]);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="smoochpage-payout-' . preg_replace('/[^a-zA-Z0-9_-]/', '', $batchId) . '.csv"');
        header('X-Content-Type-Options: nosniff');
        echo $csv;
        exit;
    }

    if ($action === 'confirm_settlement') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(16384);
        $settledRaw = $body['settled_at'] ?? null;
        $settledAt = is_int($settledRaw) ? $settledRaw : (is_numeric($settledRaw) ? (int)$settledRaw : (is_string($settledRaw) && $settledRaw !== '' ? (int)strtotime($settledRaw) : 0));
        $res = referralConfirmOrderSettlement($pdo, [
            'order_source' => sanitizeStringInput((string)($body['order_source'] ?? ''), 16),
            'order_id' => sanitizeStringInput((string)($body['order_id'] ?? ''), 64),
            'payment_id' => sanitizeStringInput((string)($body['payment_id'] ?? ''), 64),
            'settlement_id' => sanitizeStringInput((string)($body['settlement_id'] ?? ''), 64),
            'settlement_utr' => isset($body['settlement_utr']) ? sanitizeStringInput((string)$body['settlement_utr'], 64) : null,
            'settled_at' => $settledAt,
            'fee_paise' => isset($body['fee_paise']) && $body['fee_paise'] !== '' && $body['fee_paise'] !== null ? (int)$body['fee_paise'] : null,
            'tax_paise' => isset($body['tax_paise']) && $body['tax_paise'] !== '' && $body['tax_paise'] !== null ? (int)$body['tax_paise'] : null,
            'fee_includes_tax' => !array_key_exists('fee_includes_tax', $body) || (bool)$body['fee_includes_tax'],
            'source' => 'admin_settlement_report',
            'admin_user_id' => $adminId,
            'note' => (string)($body['reason'] ?? $body['note'] ?? ''),
        ]);
        jsonSuccess($res);
    }

    if ($action === 'import_settlement_report') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(131072);
        $rows = is_array($body['rows'] ?? null) ? $body['rows'] : [];
        $note = sanitizeStringInput((string)($body['note'] ?? 'Admin settlement report import'), 200);
        if (empty($rows)) {
            jsonError(400, 'Settlement report rows array is required.', 'empty_report');
        }
        $summary = referralImportSettlementReportRows($pdo, $rows, 'admin_settlement_report', $adminId, $note);
        recordAdminAuditLog($pdo, $adminId, 'referral_settlement_import', 'referral_settlement', 'bulk', $summary);
        jsonSuccess(['summary' => $summary]);
    }

    if ($action === 'sync_razorpay_settlements') {
        requireHttpMethod(['POST']);
        $body = readJsonBody(4096);
        $cfg = loadAppConfig();
        $tz = new DateTimeZone('Asia/Kolkata');
        $nowDt = (new DateTimeImmutable('now', $tz));
        $year = isset($body['year']) ? (int)$body['year'] : (int)$nowDt->format('Y');
        $month = isset($body['month']) ? (int)$body['month'] : (int)$nowDt->format('n');
        $day = isset($body['day']) && $body['day'] !== '' && $body['day'] !== null ? (int)$body['day'] : null;
        $recon = referralFetchRazorpaySettlementRecon($cfg, $year, $month, $day);
        if (empty($recon['ok'])) {
            jsonError(502, 'Razorpay Settlement Recon API unavailable. Use manual settlement report upload/confirmation.', (string)($recon['error'] ?? 'recon_unavailable'));
        }
        $summary = referralImportSettlementReportRows($pdo, $recon['items'], 'razorpay_recon_api', $adminId, "Razorpay Recon {$year}-{$month}" . ($day ? "-{$day}" : ''));
        recordAdminAuditLog($pdo, $adminId, 'referral_settlement_api_sync', 'referral_settlement', "{$year}-{$month}", $summary);
        jsonSuccess(['summary' => $summary, 'fetched' => count($recon['items'])]);
    }

    if ($action === 'run_maintenance') {
        requireHttpMethod(['POST']);
        $res = referralRunMaintenanceJob($pdo, 'referral_reconcile', 60);
        recordAdminAuditLog($pdo, $adminId, 'referral_maintenance_run', 'referral_job', 'referral_reconcile', $res);
        jsonSuccess($res);
    }

    jsonError(400, 'Unknown referral admin action.', 'unknown_action');
} catch (ReferralException $e) {
    jsonError($e->httpStatus, $e->getMessage(), $e->errorCode);
} catch (Throwable $e) {
    logApiError('referral_admin_error', $e, ['action' => $action]);
    jsonError(500, 'Unable to process referral admin action.', 'referral_admin_error');
}
