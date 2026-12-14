<?php
declare(strict_types=1);

/**
 * Private error logger & consistent JSON response / input validation helpers.
 * Never exposes DB credentials, SQL queries, file paths, or stack traces to clients.
 */

function logApiError(string $context, ?Throwable $e = null, array $meta = []): void {
    $logDir = dirname(__DIR__) . '/logs';
    if (!is_dir($logDir)) {
        @mkdir($logDir, 0750, true);
    }

    $entry = [
        'ts' => gmdate('c'),
        'context' => $context,
        'uri' => $_SERVER['REQUEST_URI'] ?? '',
        'method' => $_SERVER['REQUEST_METHOD'] ?? '',
        'ip' => $_SERVER['REMOTE_ADDR'] ?? '',
        'meta' => $meta,
    ];
    if ($e !== null) {
        $entry['error'] = $e->getMessage();
        $entry['code'] = $e->getCode();
        $entry['file'] = basename($e->getFile()) . ':' . $e->getLine();
    }

    $line = json_encode($entry, JSON_UNESCAPED_SLASHES) . PHP_EOL;
    $logFile = $logDir . '/api-error.log';
    if (@file_put_contents($logFile, $line, FILE_APPEND | LOCK_EX) === false) {
        error_log('[SmoochPage API] ' . $line);
    }
}

function jsonResponse(int $statusCode, array $payload): void {
    if (!headers_sent()) {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jsonSuccess(array $data = [], int $statusCode = 200): void {
    jsonResponse($statusCode, array_merge(['ok' => true], $data));
}

function jsonError(int $statusCode, string $message, string $code = 'api_error'): void {
    jsonResponse($statusCode, [
        'ok' => false,
        'error' => $message,
        'code' => $code,
    ]);
}

function requireHttpMethod(array $allowedMethods): string {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if (!in_array($method, $allowedMethods, true)) {
        header('Allow: ' . implode(', ', $allowedMethods));
        jsonError(405, 'Method not allowed', 'method_not_allowed');
    }
    return $method;
}

function readJsonBody(int $maxBytes = 2097152): array {
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > $maxBytes) {
        jsonError(413, 'Request payload too large', 'payload_too_large');
    }
    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
        jsonError(400, 'Invalid JSON request body', 'invalid_json');
    }
    return $decoded;
}

function sanitizeStringInput(mixed $value, int $maxLength = 255): string {
    if (!is_string($value) && !is_numeric($value)) {
        return '';
    }
    $clean = trim((string)$value);
    $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $clean) ?? '';
    return mb_substr($clean, 0, $maxLength, 'UTF-8');
}
