import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

// 1. Load backend canonical defaults via PHP
const phpOut = execSync(
  `php -r 'require "${root}/public/api/lib/catalog.php"; echo json_encode(getCanonicalTemplateCatalogDefaults());'`,
  { encoding: 'utf8' }
);
const backendTemplates = JSON.parse(phpOut);
assert.equal(backendTemplates.length, 22, 'Backend must expose all 22 templates');

// 2. Parse frontend MOHIT_PRODUCTS slugs, templateKeys, prices
const catalogTs = fs.readFileSync(path.join(root, 'src/mohit/data/catalog.ts'), 'utf8');
const productMatches = [...catalogTs.matchAll(/slug:\s*'([^']+)'[\s\S]*?templateKey:\s*'([^']+)'[\s\S]*?price:\s*(\d+)/g)];
assert.equal(productMatches.length, 22, 'Frontend MOHIT_PRODUCTS must contain all 22 templates');

for (const [, slug, templateKey, priceStr] of productMatches) {
  const price = Number(priceStr);
  const match = backendTemplates.find((t) => t.slug === slug && t.template_key === templateKey);
  assert.ok(match, `Backend catalog must contain slug=${slug} template_key=${templateKey}`);
  assert.equal(match.price_inr, price, `Price mismatch for ${slug}: frontend=${price} backend=${match.price_inr}`);
  assert.equal(match.is_pro, price > 0, `is_pro mismatch for ${slug}`);
}

// 3. Parse src/data/templates.ts keys
const templatesTs = fs.readFileSync(path.join(root, 'src/data/templates.ts'), 'utf8');
const keyMatches = [...templatesTs.matchAll(/key:\s*'([^']+)'/g)].map((m) => m[1]);
for (const bt of backendTemplates) {
  assert.ok(keyMatches.includes(bt.template_key), `templates.ts missing key ${bt.template_key}`);
}

// 4. Verify PrivacyPolicyPage alignment
const legalTs = fs.readFileSync(path.join(root, 'src/pages/LegalPages.tsx'), 'utf8');
assert.ok(legalTs.includes('Firebase Authentication'), 'PrivacyPolicy must mention Firebase Authentication');
assert.ok(legalTs.includes('MySQL database'), 'PrivacyPolicy must mention MySQL database');
assert.ok(legalTs.includes('Razorpay'), 'PrivacyPolicy must mention Razorpay');
assert.ok(legalTs.includes('SMTP'), 'PrivacyPolicy must mention SMTP');
assert.ok(!legalTs.toLowerCase().includes('end-to-end encrypted'), 'PrivacyPolicy must not claim end-to-end encryption');

console.log('PASS: Module 1 catalog parity (11/11 templates) and Privacy Policy alignment verified.');
