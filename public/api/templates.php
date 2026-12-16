<?php
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';
require_once __DIR__ . '/lib/catalog.php';
require_once __DIR__ . '/lib/payments.php';
require_once __DIR__ . '/lib/template_packages.php';

requireHttpMethod(['GET']);

$pdo = requireDbConnection();
$slug = sanitizeStringInput($_GET['slug'] ?? '', 64);

$catalogResult = listPublicTemplates($pdo);
$templates = $catalogResult['templates'];
$source = $catalogResult['source'];

// Imported template packages contribute their validated listing assets (thumbnail, gallery, demo, sections).
$packageListings = tplActiveListingsBySlug($pdo);
foreach ($templates as $idx => $tpl) {
    if (isset($packageListings[$tpl['slug']])) {
        $templates[$idx]['package'] = $packageListings[$tpl['slug']];
    }
}

if ($slug !== '') {
    $matched = null;
    foreach ($templates as $tpl) {
        if ($tpl['slug'] === $slug || $tpl['template_key'] === $slug) {
            $matched = $tpl;
            break;
        }
    }
    if ($matched === null) {
        jsonError(404, 'Template not found', 'template_not_found');
    }
    jsonSuccess([
        'template' => $matched,
        'source' => $source,
    ]);
}

$planCatalog = getPlanCatalog($pdo);
$plans = [];
foreach ($planCatalog as $planId => $planInfo) {
    $plans[] = [
        'id' => $planId,
        'name' => $planInfo['label'],
        'price_inr' => (int)round($planInfo['amount_paise'] / 100),
        'amount_paise' => $planInfo['amount_paise'],
        'credits' => $planInfo['credits'],
    ];
}

$subscriptionPlans = array_values(getSubscriptionPlans($pdo));

jsonSuccess([
    'templates' => $templates,
    'subscription_plans' => $subscriptionPlans,
    'plans' => $plans,
    'total' => count($templates),
    'source' => $source,
]);
