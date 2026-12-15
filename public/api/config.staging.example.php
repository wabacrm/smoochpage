<?php
declare(strict_types=1);

/**
 * Isolated Staging Configuration Template for SmoochPage.
 * Copy outside webroot on staging host (e.g. /home/<USER>/smoochpage-staging-config.php)
 * and point SMOOCHPAGE_CONFIG_PATH to it. Never commit real credentials.
 */
return [
    'app_env' => 'staging',
    'db_host' => getenv('STAGING_DB_HOST') ?: 'localhost',
    'db_port' => (int)(getenv('STAGING_DB_PORT') ?: 3306),
    'db_name' => 'u633762037_test',
    'db_user' => getenv('STAGING_DB_USER') ?: '',
    'db_pass' => getenv('STAGING_DB_PASS') ?: '',
    'firebase_project_id' => getenv('FIREBASE_PROJECT_ID') ?: 'smoochpage',
    'razorpay_key_id' => getenv('RAZORPAY_TEST_KEY_ID') ?: '',
    'razorpay_key_secret' => getenv('RAZORPAY_TEST_KEY_SECRET') ?: '',
    'razorpay_webhook_secret' => getenv('RAZORPAY_TEST_WEBHOOK_SECRET') ?: '',
    'email_dry_run' => true,
    'smtp_host' => '',
    'smtp_port' => 465,
    'smtp_user' => '',
    'smtp_pass' => '',
    'cron_secret' => getenv('STAGING_CRON_SECRET') ?: '',
    'allowed_origins' => [
        'https://staging.smoochpage.store',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ],
];
