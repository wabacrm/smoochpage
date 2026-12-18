import { execFileSync } from 'node:child_process';
// Domain migration regression suite: storefront at "/", classic studio at "/old/",
// legacy /mohit/* compatibility, route precedence, recipient links, server rewrites and SEO files.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { matchRoutes } from 'react-router';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const routesMod = await import('../src/routes.ts');
const { legacyMohitToRoot, RESERVED_ROOT_SEGMENTS, authPath, templatePath, createPath, analyticsPath, accountPath } = routesMod;

// Build the real route table from src/App.tsx and resolve it with React Router's own ranking.
const appSrc = read('src/App.tsx');
const routeTable = [...appSrc.matchAll(/<Route path="([^"]+)" element=\{<(\w+)/g)].map((m) => ({ path: m[1], id: m[2] }));
const resolve = (pathname) => {
  const matches = matchRoutes(routeTable.map((r) => ({ path: r.path, id: `${r.id}@${r.path}` })), pathname);
  return matches ? matches[matches.length - 1].route.id.split('@')[0] : null;
};

test('Route table: storefront at the root, classic studio at /old', () => {
  assert.equal(resolve('/'), 'MohitHomePage');
  assert.equal(resolve('/templates'), 'MohitTemplatesPage');
  assert.equal(resolve('/templates/loveflix'), 'MohitProductPage');
  assert.equal(resolve('/demo/loveflix'), 'MohitDemoPage');
  assert.equal(resolve('/create/loveflix'), 'MohitCreatePage');
  assert.equal(resolve('/auth'), 'MohitAuthPage');
  assert.equal(resolve('/start'), 'MohitAuthPage');
  assert.equal(resolve('/account'), 'MohitAccountPage');
  assert.equal(resolve('/analytics/abc12345'), 'MohitAnalyticsPage');
  assert.equal(resolve('/notifications'), 'MohitNotificationsPage');
  assert.equal(resolve('/old'), 'CreatorPage');
  assert.equal(resolve('/old/'), 'CreatorPage');
  assert.equal(resolve('/old/anything/else'), 'CreatorPage');
  assert.equal(resolve('/admin'), 'AdminPage');
  for (const [p, c] of [
    ['/about', 'AboutPage'],
    ['/pricing', 'PricingPage'],
    ['/privacy-policy', 'PrivacyPolicyPage'],
    ['/terms', 'TermsPage'],
    ['/refund-policy', 'RefundPolicyPage'],
    ['/contact', 'ContactPage'],
  ]) {
    assert.equal(resolve(p), c, p);
  }
  // "/" must NOT render the classic studio any more, and must not redirect to /old/
  assert.equal(routeTable.some((r) => r.path === '/' && r.id === 'CreatorPage'), false);
  assert.equal(/path="\/"\s+element=\{<Navigate/.test(appSrc), false);
});

test('Route precedence: static routes win over the recipient catch-all', () => {
  for (const p of ['/templates', '/account', '/auth', '/start', '/old', '/admin', '/notifications', '/create/x', '/demo/x', '/analytics/x']) {
    assert.notEqual(resolve(p), 'RecipientPage', `${p} must not be captured by /:templateParam/*`);
  }
});

test('Recipient links: every historical route family still renders RecipientPage', () => {
  const keys = ['sorry', 'miss', 'thanks', 'bday', 'love', 'cheer', 'loveos', 'bestie', 'membook', 'diwali', 'dinner'];
  for (const k of keys) {
    assert.equal(resolve(`/${k}/`), 'RecipientPage', k);
    assert.equal(resolve(`/${k}`), 'RecipientPage', k);
    assert.equal(resolve(`/${k}/extra/segments`), 'RecipientPage', k);
  }
  // Unknown first segments still fall through to the recipient catch-all (invalid-link state)
  assert.equal(resolve('/someunknownkey/'), 'RecipientPage');
  // URL format producers are unchanged: /{templateKey}/#c={id} and /{templateKey}/#m={payload}
  const codec = read('src/utils/codec.ts');
  assert.match(codec, /url: `\$\{origin\}\/\$\{payload\.k\}\/#c=\$\{data\.id\}`/);
  assert.match(codec, /return `\$\{origin\}\/\$\{payload\.k\}\/#m=\$\{encoded\}`;/);
  assert.match(read('src/mohit/pages/MohitAccountPage.tsx'), /\$\{window\.location\.origin\}\/\$\{g\.payload\.k\}\/#c=\$\{g\.id\}/);
});

test('Legacy /mohit/* mapping preserves path, query and hash without loops', () => {
  assert.equal(legacyMohitToRoot('/mohit'), '/');
  assert.equal(legacyMohitToRoot('/mohit/'), '/');
  assert.equal(legacyMohitToRoot('/mohit/templates'), '/templates');
  assert.equal(legacyMohitToRoot('/mohit/templates/loveflix'), '/templates/loveflix');
  assert.equal(legacyMohitToRoot('/mohit/create/loveflix'), '/create/loveflix');
  assert.equal(legacyMohitToRoot('/mohit/analytics/abc12345'), '/analytics/abc12345');
  assert.equal(legacyMohitToRoot('/mohit//evil.example'), '/', 'never produce a protocol-relative URL');
  assert.equal(legacyMohitToRoot('/mohitx'), null);
  assert.equal(legacyMohitToRoot('/templates'), null);
  // Applying the mapping to its own output is a no-op (no redirect loops)
  for (const p of ['/mohit', '/mohit/templates', '/mohit/account']) {
    const once = legacyMohitToRoot(p);
    assert.equal(legacyMohitToRoot(once), null);
  }
  // The client fallback appends search + hash verbatim
  assert.match(appSrc, /<Navigate to=\{`\$\{target\}\$\{search\}\$\{hash\}`\} replace \/>/);
  assert.equal(resolve('/mohit'), 'LegacyMohitRedirect');
  assert.equal(resolve('/mohit/templates/loveflix'), 'LegacyMohitRedirect');
});

test('Route helpers build root paths and encode parameters', () => {
  assert.equal(templatePath('loveflix'), '/templates/loveflix');
  assert.equal(createPath('a b'), '/create/a%20b');
  assert.equal(analyticsPath('abc12345'), '/analytics/abc12345');
  assert.equal(accountPath({ tab: 'payments', order: 'order_1' }), '/account?tab=payments&order=order_1');
  assert.equal(authPath({ next: '/create/x', back: '/old/' }), '/auth?next=%2Fcreate%2Fx&back=%2Fold%2F');
  assert.equal(authPath({ mode: 'start', next: '/create/x' }), '/start?next=%2Fcreate%2Fx');
});

test('No stale /mohit public paths remain in application source', () => {
  const allowed = new Set(['src/routes.ts', 'src/App.tsx', 'src/utils/analytics.ts', 'src/seo/policy.ts']);
  const walk = (dir) =>
    fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]
    );
  const offenders = [];
  for (const file of walk('src').filter((f) => /\.(ts|tsx)$/.test(f))) {
    if (allowed.has(file)) continue;
    const src = read(file);
    // Folder/import names like '../mohit.css' or 'src/mohit/...' are not public URLs
    const hits = [
      ...(src.match(/['"`]\/mohit(?![a-z0-9._-])/g) || []),
      ...(src.match(/smoochpage\.store\/mohit/g) || []),
    ];
    if (hits.length === 0) continue;
    offenders.push(`${file}: ${hits.join(', ')}`);
  }
  assert.deepEqual(offenders, []);
  for (const f of ['public/api/lib/mailer.php', 'public/api/admin.php', 'public/seo-sitemap.php']) {
    assert.equal(/smoochpage\.store\/mohit/.test(read(f)), false, f);
  }
  const mailer = read('public/api/lib/mailer.php');
  assert.match(mailer, /https:\/\/smoochpage\.store\/templates/);
  assert.match(mailer, /https:\/\/smoochpage\.store\/account\?tab=payments/);
});

test('Classic studio keeps sign-in inside /old and links to root account pages', () => {
  const creator = read('src/pages/CreatorPage.tsx');
  assert.match(creator, /<MohitAuthModal open/);
  assert.doesNotMatch(creator, /authPath\(/);
  assert.match(creator, /to=\{ROUTES\.account\}/);
  assert.match(read('src/components/ProUpgradeModal.tsx'), /authPath\(\{ next: window\.location\.pathname \+ window\.location\.search \}\)/);
});

test('Reserved route segments match the PHP guard and never collide with real template keys', () => {
  const php = read('public/api/lib/catalog.php');
  const block = php.match(/const RESERVED_TEMPLATE_KEYS = \[([\s\S]*?)\];/);
  assert.ok(block, 'RESERVED_TEMPLATE_KEYS missing in catalog.php');
  const phpList = [...block[1].matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(phpList, [...RESERVED_ROOT_SEGMENTS].sort());
  // Every explicit first segment in the router is reserved
  const firstSegments = new Set(
    routeTable
      .map((r) => r.path.split('/')[1])
      .filter((s) => s && !s.startsWith(':') && s !== '*')
  );
  const recipientKeys = new Set(['sorry', 'miss', 'thanks', 'bday', 'love', 'cheer', 'loveos', 'bestie', 'membook', 'diwali', 'dinner']);
  for (const seg of firstSegments) {
    if (recipientKeys.has(seg)) continue;
    assert.ok(RESERVED_ROOT_SEGMENTS.includes(seg), `route segment "${seg}" must be reserved`);
  }
  for (const k of recipientKeys) assert.equal(RESERVED_ROOT_SEGMENTS.includes(k), false, k);
});

test('.htaccess: legacy 301s before SPA fallback, deploy-state file denied, API and recipients untouched', () => {
  const ht = read('public/.htaccess');
  const idx = (s) => ht.indexOf(s);
  assert.ok(idx('RewriteRule ^mohit/?$ / [R=301,L]') > 0);
  assert.ok(idx('RewriteRule ^mohit/(.*)$ /$1 [R=301,L]') > 0);
  assert.ok(idx('RewriteRule ^mohit/(.*)$ /$1 [R=301,L]') < idx('RewriteRule ^ /seo-render.php [L]'));
  assert.ok(idx('RewriteRule ^mohit/?$ / [R=301,L]') > idx('RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]'));
  assert.match(ht, /<Files "\.ftp-deploy-sync-state\.json">[\s\S]*?Require all denied[\s\S]*?<\/Files>/);
  assert.match(ht, /RewriteRule \^\\\.ftp-deploy-sync-state\\\.json\$ - \[F,L\]/);
  assert.match(ht, /^Options -Indexes$/m);
  // Simulate the redirect patterns (Apache matches the path without the leading slash)
  const r1 = /^mohit\/?$/;
  const r2 = /^mohit\/(.*)$/;
  const redirect = (p) => {
    const rel = p.replace(/^\//, '');
    if (r1.test(rel)) return '/';
    const m = rel.match(r2);
    return m ? `/${m[1]}` : null;
  };
  assert.equal(redirect('/mohit'), '/');
  assert.equal(redirect('/mohit/'), '/');
  assert.equal(redirect('/mohit/templates'), '/templates');
  assert.equal(redirect('/mohit/templates/loveflix'), '/templates/loveflix');
  for (const p of ['/api/razorpay-webhook.php', '/api/card.php', '/love/', '/bday/', '/old/', '/templates', '/mohitx', '/assets/index.js']) {
    assert.equal(redirect(p), null, `${p} must not be redirected`);
  }
  // No physical /old or /mohit directories are shipped
  assert.equal(fs.existsSync(path.join(ROOT, 'public/old')), false);
  assert.equal(fs.existsSync(path.join(ROOT, 'public/mohit')), false);
});

test('robots.txt and sitemap.xml use root URLs and keep private routes out', () => {
  const robots = read('public/robots.txt');
  for (const r of ['/account', '/analytics', '/create', '/auth', '/start', '/notifications', '/admin', '/old', '/mohit']) {
    assert.match(robots, new RegExp(`^Disallow: ${r.replace('/', '\\/')}$`, 'm'), r);
  }
  assert.equal(/^Disallow: \/templates/m.test(robots), false);
  assert.ok(read('public/.htaccess').includes('RewriteRule ^sitemap\\.xml$ /seo-sitemap.php [L]'));
  const sitemap = execFileSync('php', ['-r', `
    require "public/api/lib/seo.php";
    echo seoBuildSitemapXml(seoLoadManifest("dist"), [["slug"=>"loveflix"]]);
  `], { cwd: ROOT, encoding:'utf8' });
  assert.match(sitemap, /<loc>https:\/\/smoochpage\.store\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/smoochpage\.store\/templates<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/smoochpage\.store\/templates\/loveflix<\/loc>/);
  for (const bad of ['/mohit', '/old', '/account', '/create', '/auth', '/analytics']) {
    assert.equal(sitemap.includes(`smoochpage.store${bad}`), false, bad);
  }
});
