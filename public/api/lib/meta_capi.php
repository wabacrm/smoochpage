<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

const META_CAPI_GRAPH_VERSION = 'v21.0';

function metaCapiHash(?string $value): ?string {
    $clean = strtolower(trim((string)$value));
    if ($clean === '') {
        return null;
    }
    return hash('sha256', $clean);
}

function metaCapiHashPhone(?string $phone): ?string {
    $digits = preg_replace('/\D+/', '', (string)$phone);
    if (!is_string($digits) || strlen($digits) < 7) {
        return null;
    }
    return hash('sha256', $digits);
}

function metaCapiResolveConfig(?PDO $pdo = null, array $cfg = []): array {
    $appCfg = !empty($cfg) ? $cfg : (function_exists('loadAppConfig') ? loadAppConfig() : []);
    $pixelId = trim((string)($appCfg['meta_pixel_id'] ?? ''));
    $token = trim((string)($appCfg['meta_capi_token'] ?? ''));
    $testCode = trim((string)($appCfg['meta_capi_test_event_code'] ?? ''));

    if ($pixelId === '' && $pdo instanceof PDO) {
        try {
            $stmt = $pdo->prepare("SELECT setting_value FROM site_settings WHERE setting_key = 'config' LIMIT 1");
            if ($stmt && $stmt->execute()) {
                $raw = $stmt->fetchColumn();
                $decoded = is_string($raw) ? json_decode($raw, true) : null;
                if (is_array($decoded) && !empty($decoded['meta_pixel_id'])) {
                    $candidate = trim((string)$decoded['meta_pixel_id']);
                    if (preg_match('/^\d{10,20}$/', $candidate) === 1) {
                        $pixelId = $candidate;
                    }
                }
            }
        } catch (Throwable $e) {
            // Ignore if site_settings unavailable
        }
    }

    return [
        'pixel_id' => $pixelId,
        'access_token' => $token,
        'test_event_code' => $testCode,
        'enabled' => $pixelId !== '' && $token !== '',
    ];
}

function metaCapiBuildPurchasePayload(array $event, array $resolvedCfg): array {
    $orderId = trim((string)($event['order_id'] ?? ''));
    $value = round(max(0.0, (float)($event['value'] ?? 0)), 2);
    $currency = strtoupper(trim((string)($event['currency'] ?? 'INR')) ?: 'INR');
    $contentName = trim((string)($event['content_name'] ?? 'SmoochPage Digital Gift'));
    $eventTime = (int)($event['event_time'] ?? time());

    $userData = [];
    if ($em = metaCapiHash($event['email'] ?? null)) {
        $userData['em'] = [$em];
    }
    if ($ph = metaCapiHashPhone($event['phone'] ?? null)) {
        $userData['ph'] = [$ph];
    }
    if ($ext = metaCapiHash($event['user_id'] ?? null)) {
        $userData['external_id'] = [$ext];
    }
    if (!empty($event['client_ip_address'])) {
        $userData['client_ip_address'] = (string)$event['client_ip_address'];
    }
    if (!empty($event['client_user_agent'])) {
        $userData['client_user_agent'] = (string)$event['client_user_agent'];
    }
    if (!empty($event['fbp'])) {
        $userData['fbp'] = (string)$event['fbp'];
    }
    if (!empty($event['fbc'])) {
        $userData['fbc'] = (string)$event['fbc'];
    }

    $payload = [
        'data' => [
            [
                'event_name' => 'Purchase',
                'event_time' => $eventTime,
                'event_id' => $orderId,
                'action_source' => 'website',
                'event_source_url' => 'https://smoochpage.store/purchase-confirmed',
                'user_data' => $userData,
                'custom_data' => [
                    'currency' => $currency,
                    'value' => $value,
                    'order_id' => $orderId,
                    'content_type' => 'product',
                    'content_name' => $contentName,
                ],
            ],
        ],
    ];

    if (!empty($resolvedCfg['test_event_code'])) {
        $payload['test_event_code'] = (string)$resolvedCfg['test_event_code'];
    }

    return $payload;
}

function metaCapiHasSentOrder(string $orderId, string $storageDir): bool {
    $file = rtrim($storageDir, '/') . '/meta-capi-sent.json';
    if (!is_file($file)) {
        return false;
    }
    $raw = @file_get_contents($file);
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($decoded) && isset($decoded[$orderId]);
}

function metaCapiMarkSentOrder(string $orderId, string $storageDir): void {
    if (!is_dir($storageDir)) {
        @mkdir($storageDir, 0755, true);
    }
    $file = rtrim($storageDir, '/') . '/meta-capi-sent.json';
    $raw = is_file($file) ? @file_get_contents($file) : false;
    $decoded = is_string($raw) ? json_decode($raw, true) : null;
    $map = is_array($decoded) ? $decoded : [];
    $map[$orderId] = time();
    if (count($map) > 500) {
        asort($map);
        $map = array_slice($map, -300, null, true);
    }
    @file_put_contents($file, json_encode($map, JSON_UNESCAPED_SLASHES));
}

function metaCapiDispatchHttp(string $endpoint, string $accessToken, array $payload, ?callable $transport = null): array {
    $body = json_encode($payload, JSON_UNESCAPED_SLASHES);
    if (!is_string($body)) {
        return ['sent' => false, 'status' => 0, 'attempts' => 0];
    }

    $url = $endpoint . '?access_token=' . rawurlencode($accessToken);
    $attempts = 0;
    $maxAttempts = 3;
    $status = 0;

    while ($attempts < $maxAttempts) {
        $attempts++;
        if ($transport !== null) {
            $status = (int)$transport($endpoint, $body, $accessToken);
        } elseif (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST => true,
                CURLOPT_CONNECTTIMEOUT => 2,
                CURLOPT_TIMEOUT => 3,
                CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
                CURLOPT_POSTFIELDS => $body,
            ]);
            @curl_exec($ch);
            $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
            @curl_close($ch);
        } else {
            break;
        }

        if ($status >= 200 && $status < 300) {
            return ['sent' => true, 'status' => $status, 'attempts' => $attempts];
        }
        if ($status !== 0 && $status !== 429 && $status < 500) {
            break;
        }
        if ($attempts < $maxAttempts && $transport === null) {
            usleep(150000 * $attempts);
        }
    }

    return ['sent' => false, 'status' => $status, 'attempts' => $attempts];
}

/**
 * Send a deduplicated Purchase event to Meta Conversions API off the critical path.
 */
function metaCapiSendPurchase(
    ?PDO $pdo,
    array $event,
    array $cfg = [],
    ?callable $transport = null,
    ?string $storageDir = null
): array {
    $orderId = trim((string)($event['order_id'] ?? ''));
    if ($orderId === '') {
        return ['queued' => false, 'reason' => 'missing_order_id'];
    }

    $resolved = metaCapiResolveConfig($pdo, $cfg);
    if (empty($resolved['enabled'])) {
        return ['queued' => false, 'reason' => 'not_configured'];
    }

    $dir = $storageDir !== null && $storageDir !== '' ? rtrim($storageDir, '/') : (__DIR__ . '/../storage');
    if (metaCapiHasSentOrder($orderId, $dir)) {
        return ['queued' => false, 'reason' => 'already_sent'];
    }
    metaCapiMarkSentOrder($orderId, $dir);

    if (empty($event['client_ip_address']) && !empty($_SERVER['REMOTE_ADDR'])) {
        $event['client_ip_address'] = (string)$_SERVER['REMOTE_ADDR'];
    }
    if (empty($event['client_user_agent']) && !empty($_SERVER['HTTP_USER_AGENT'])) {
        $event['client_user_agent'] = (string)$_SERVER['HTTP_USER_AGENT'];
    }
    if (empty($event['fbp']) && !empty($_COOKIE['_fbp'])) {
        $event['fbp'] = (string)$_COOKIE['_fbp'];
    }
    if (empty($event['fbc']) && !empty($_COOKIE['_fbc'])) {
        $event['fbc'] = (string)$_COOKIE['_fbc'];
    }

    $payload = metaCapiBuildPurchasePayload($event, $resolved);
    $endpoint = 'https://graph.facebook.com/' . META_CAPI_GRAPH_VERSION . '/' . rawurlencode($resolved['pixel_id']) . '/events';
    $token = $resolved['access_token'];

    if ($transport !== null) {
        $res = metaCapiDispatchHttp($endpoint, $token, $payload, $transport);
        return ['queued' => true, 'dispatched' => $res];
    }

    register_shutdown_function(static function () use ($endpoint, $token, $payload): void {
        if (function_exists('fastcgi_finish_request')) {
            @fastcgi_finish_request();
        }
        metaCapiDispatchHttp($endpoint, $token, $payload);
    });

    return ['queued' => true, 'event_id' => $orderId];
}
