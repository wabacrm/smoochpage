<?php
// Copy to config.php on server or let GitHub Actions generate it from Secrets.
return [
    'razorpay_key_id' => getenv('RAZORPAY_KEY_ID') ?: '',
    'razorpay_key_secret' => getenv('RAZORPAY_KEY_SECRET') ?: '',
    'razorpay_webhook_secret' => getenv('RAZORPAY_WEBHOOK_SECRET') ?: '',
    'db_host' => getenv('DB_HOST') ?: 'localhost',
    'db_name' => getenv('DB_NAME') ?: '',
    'db_user' => getenv('DB_USER') ?: '',
    'db_pass' => getenv('DB_PASS') ?: '',
];
