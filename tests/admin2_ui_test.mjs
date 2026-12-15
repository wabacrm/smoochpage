import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

const files = [
  'src/pages/AdminPage.tsx',
  'src/admin/types.ts',
  'src/admin/admin.css',
  'src/admin/components/AdminCharts.tsx',
  'src/admin/components/AdminDrawers.tsx',
  'src/admin/components/AdminSections.tsx',
];

for (const f of files) {
  assert.ok(fs.existsSync(path.join(root, f)), `Expected Admin 2.0 file to exist: ${f}`);
}

const adminPage = read('src/pages/AdminPage.tsx');
const sections = read('src/admin/components/AdminSections.tsx');
const drawers = read('src/admin/components/AdminDrawers.tsx');

// Security checks: no X-Admin-Pin or localStorage admin auth bypass
for (const content of [adminPage, sections, drawers]) {
  assert.ok(!content.includes('X-Admin-Pin'), 'Frontend must not reference X-Admin-Pin');
  assert.ok(!content.includes('smooch_admin_pin'), 'Frontend must not store admin PIN in localStorage');
}

// Verify Firebase + MySQL role gate
assert.ok(adminPage.includes("user.role !== 'admin'"), 'AdminPage must enforce MySQL role === admin');
assert.ok(adminPage.includes('/api/admin2.php?action=dashboard'), 'AdminPage must load Admin 2.0 dashboard');

// Verify all 14 navigation sections exist
const expectedSections = [
  'overview',
  'customers',
  'orders',
  'payments',
  'templates',
  'purchases',
  'subscriptions',
  'coupons',
  'reviews',
  'cards',
  'reports',
  'email',
  'security',
  'settings',
];
for (const sec of expectedSections) {
  assert.ok(adminPage.includes(`id: '${sec}'`), `Navigation must include section ${sec}`);
}

// Verify confirmation modal, CSV export, and global search
assert.ok(adminPage.includes('ConfirmActionModal'), 'Sensitive actions must use ConfirmActionModal');
assert.ok(adminPage.includes('action=export_csv'), 'AdminPage must wire authenticated CSV export');
assert.ok(adminPage.includes('action=global_search'), 'AdminPage must wire global search');

console.log('Admin2 UI structure & security tests: PASSED');
