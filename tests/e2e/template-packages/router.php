<?php
// Local emulation of the production Apache/.htaccess behaviour for end-to-end tests.
$root = getenv('E2E_DOCROOT');
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$uri = rawurldecode($uri);
$csp = "default-src 'self'; script-src 'self' 'unsafe-inline' https://apis.google.com https://checkout.razorpay.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com https://api.razorpay.com; frame-src 'self' https://smoochpage.firebaseapp.com https://accounts.google.com https://api.razorpay.com https://checkout.razorpay.com; frame-ancestors 'self';";
$isRuntime = str_starts_with($uri, '/api/template-files.php');
if (!$isRuntime) {
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    header('Content-Security-Policy: ' . $csp);
}
if (preg_match('#^/api/(lib|logs|vendor|cards|orders|storage)(/|$)#i', $uri)) { http_response_code(403); exit('Forbidden'); }
if (preg_match('#^/api/[^/]*\.(sql|json|log|md|bak|env)$#i', $uri) || preg_match('#^/api/(config|db)\.php$#', $uri)) { http_response_code(403); exit('Forbidden'); }
if (preg_match('#^/uploads/.*\.(php\d?|phtml|phar|pl|py|cgi|sh|exe)$#i', $uri)) { http_response_code(403); exit('Forbidden'); }
if (preg_match('#^(/api/[A-Za-z0-9_-]+\.php)(/.*)?$#', $uri, $m)) {
    $script = $root . $m[1];
    if (!is_file($script)) { http_response_code(404); exit; }
    $_SERVER['SCRIPT_NAME'] = $m[1];
    $_SERVER['SCRIPT_FILENAME'] = $script;
    $_SERVER['PHP_SELF'] = $uri;
    if (isset($m[2])) $_SERVER['PATH_INFO'] = $m[2]; else unset($_SERVER['PATH_INFO']);
    chdir(dirname($script));
    require $script;
    return true;
}
$file = realpath($root . $uri);
if ($file && str_starts_with($file, realpath($root)) && is_file($file)) {
    $types = ['html' => 'text/html; charset=utf-8', 'js' => 'text/javascript', 'css' => 'text/css', 'webp' => 'image/webp', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'svg' => 'image/svg+xml', 'json' => 'application/json', 'ico' => 'image/x-icon', 'woff2' => 'font/woff2', 'mp4' => 'video/mp4', 'mp3' => 'audio/mpeg', 'txt' => 'text/plain', 'xml' => 'application/xml', 'webmanifest' => 'application/manifest+json'];
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
    header('Content-Length: ' . filesize($file));
    readfile($file);
    return true;
}
header('Content-Type: text/html; charset=utf-8');
readfile($root . '/index.html');
return true;
