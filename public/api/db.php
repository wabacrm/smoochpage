<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';

/**
 * Legacy compatibility wrapper.
 * Strictly requires MySQL via PDO (no silent JSON fallback).
 */
function getDbConnection(): PDO {
    return requireDbConnection();
}
