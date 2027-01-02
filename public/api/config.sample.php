<?php
// Recommended: Place a copy outside public_html as ../smoochpage-config.php
// (or let GitHub Actions generate public_html/api/config.php from Secrets).
return [
    'app_env' => getenv('APP_ENV') ?: 'production',
    'db_host' => getenv('DB_HOST') ?: 'localhost',
    'db_port' => (int)(getenv('DB_PORT') ?: 3306),
    'db_name' => getenv('DB_NAME') ?: '',
    'db_user' => getenv('DB_USER') ?: '',
    'db_pass' => getenv('DB_PASS') ?: '',
    'razorpay_key_id' => getenv('RAZORPAY_KEY_ID') ?: '',
    'razorpay_key_secret' => getenv('RAZORPAY_KEY_SECRET') ?: '',
    'razorpay_webhook_secret' => getenv('RAZORPAY_WEBHOOK_SECRET') ?: '',
    'firebase_project_id' => getenv('FIREBASE_PROJECT_ID') ?: '',
    'smtp_host' => getenv('SMTP_HOST') ?: '',
    'smtp_port' => (int)(getenv('SMTP_PORT') ?: 465),
    'smtp_user' => getenv('SMTP_USER') ?: '',
    'smtp_pass' => getenv('SMTP_PASS') ?: '',
    'brevo_smtp_login' => getenv('BREVO_SMTP_LOGIN') ?: '',
    'brevo_smtp_key' => getenv('BREVO_SMTP_KEY') ?: '',
    'gmail_user' => getenv('GMAIL_USER') ?: '',
    'gmail_app_password' => getenv('GMAIL_APP_PASSWORD') ?: '',
    // Fail-closed feature flags for Instagram Partner Referral System
    'partner_referrals_enabled' => getenv('PARTNER_REFERRALS_ENABLED') === '1' || getenv('PARTNER_REFERRALS_ENABLED') === 'true',
    'partner_payouts_enabled' => getenv('PARTNER_PAYOUTS_ENABLED') === '1' || getenv('PARTNER_PAYOUTS_ENABLED') === 'true',
    'partner_payout_anchor_ist' => getenv('PARTNER_PAYOUT_ANCHOR_IST') ?: '2026-12-22 09:00:00',
];
