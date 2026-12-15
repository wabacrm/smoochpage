import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Wave 3: catalog defaults contain zero seeded ratings, review counts, or likes', () => {
  const tsCatalog = read('src/mohit/data/catalog.ts');
  assert.equal(/\brating:\s*[1-9]/.test(tsCatalog), false, 'src/mohit/data/catalog.ts still has seeded rating');
  assert.equal(/\breviewCount:\s*[1-9]/.test(tsCatalog), false, 'src/mohit/data/catalog.ts still has seeded reviewCount');
  assert.equal(/\blikes:\s*[1-9]/.test(tsCatalog), false, 'src/mohit/data/catalog.ts still has seeded likes');

  const phpCatalog = read('public/api/lib/catalog.php');
  assert.equal(/'rating'\s*=>\s*[1-9]/.test(phpCatalog), false, 'catalog.php still has seeded rating');
  assert.equal(/'review_count'\s*=>\s*[1-9]/.test(phpCatalog), false, 'catalog.php still has seeded review_count');
  assert.equal(/'likes'\s*=>\s*[1-9]/.test(phpCatalog), false, 'catalog.php still has seeded likes');
  assert.equal(phpCatalog.includes('fetchApprovedReviewStats'), true);
});

test('Wave 3: account and analytics pages scope data strictly to the signed-in user', () => {
  const account = read('src/mohit/pages/MohitAccountPage.tsx');
  assert.equal(account.includes("localStorage.getItem('ptrexx_card_history_v1')"), false);
  assert.equal(account.includes('accountError'), true);
  assert.equal(account.includes('Keep your surprise live forever'), false);
  assert.equal(account.includes('Clear Cached Local Drafts'), true);
  assert.equal(account.includes('Delete All Local Gifts'), false);
  assert.equal(account.includes('await apiRequest(\'/api/account.php?action=update_name\''), true);

  const analytics = read('src/mohit/pages/MohitAnalyticsPage.tsx');
  assert.equal(analytics.includes('ptrexx_card_history_v1'), false);
  assert.equal(analytics.includes('list[0]'), false);
  assert.equal(analytics.includes("'13 Dec 2026'"), false);
  assert.equal(analytics.includes('Renew →'), false);
  assert.equal(analytics.includes('Published permanently'), true);
});

test('Wave 3: upload MIME allowlists match backend strictly across both creators', () => {
  for (const file of ['src/pages/CreatorPage.tsx', 'src/mohit/pages/MohitCreatePage.tsx']) {
    const src = read(file);
    assert.equal(src.includes('accept="image/jpeg,image/png,image/webp"'), true, `${file} missing strict accept`);
    assert.equal(src.includes("'image/jpeg', 'image/png', 'image/webp'"), true, `${file} missing strict MIME check`);
    assert.equal(src.includes('8 * 1024 * 1024'), true, `${file} missing 8 MB limit`);
  }
  const createPage = read('src/mohit/pages/MohitCreatePage.tsx');
  assert.equal(createPage.includes('template_purchase_required'), true);
});

test('Wave 3: admin panel surfaces real errors, confirms deletes, and deduplicates coupons', () => {
  const admin = read('src/pages/AdminPage.tsx');
  assert.equal(admin.includes('actionError'), true);
  assert.equal(admin.includes('busyAction'), true);
  assert.equal(admin.includes('catch {\n      // ignore\n    }'), false);
  assert.equal(admin.includes('already exists'), true);
  assert.equal(admin.includes('Deactivate card'), true);
  assert.equal(admin.includes('Permanently delete this review?'), true);
});

test('Wave 3: checkout modal and review select polish fixes are applied', () => {
  const modal = read('src/components/ProUpgradeModal.tsx');
  assert.equal(modal.includes('Receipt email (optional)'), true);
  assert.equal(modal.includes('Email for receipt (optional)'), false);
  assert.equal(modal.includes('amount_inr: basePrice'), true);

  const css = read('src/mohit/mohit.css');
  assert.match(css, /\.m-review-form \.m-crimson-btn[\s\S]*?flex:\s*none/);
  assert.equal(css.includes('background-image: url("data:image/svg+xml'), false);
  assert.match(css, /\.m-rform-grid select\.m-auth-input[\s\S]*?height:\s*42px/);
});
