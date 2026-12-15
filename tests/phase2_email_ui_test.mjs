import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const center = fs.readFileSync(path.join(root, 'src/admin/components/EmailAutomationCenter.tsx'), 'utf8');
const adminPage = fs.readFileSync(path.join(root, 'src/pages/AdminPage.tsx'), 'utf8');

assert.ok(adminPage.includes('EmailAutomationCenter'), 'AdminPage renders EmailAutomationCenter');
assert.ok(adminPage.includes("title: 'Email & Automation'"), 'AdminPage nav includes Email & Automation');

for (const action of [
  'action=overview',
  "action: 'queue'",
  'action=templates',
  'action=rules',
  'action=abandoned_carts',
  'action=campaigns',
  'action=subscribers',
  'action=save_template',
  'action=preview_template',
  'action=send_test_template',
  'action=launch_campaign',
]) {
  assert.ok(center.includes(action), `EmailAutomationCenter wires ${action}`);
}

assert.ok(center.includes('sandbox=""'), 'Template preview uses sandboxed iframe');
assert.ok(center.includes('confirm_launch: true'), 'Campaign launch requires explicit confirmation');
assert.ok(!center.includes('smtp_pass'), 'UI never references SMTP password');

console.log('Phase 2 Email Automation UI tests: PASSED');
