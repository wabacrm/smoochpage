import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BOARDEXAM_DEFAULT_DATA,
  BOARDEXAM_MANIFEST,
  validateBoardExamStep,
} from '../src/templates/boardexam/manifest.ts';

const ROOT = process.cwd();

test('TPL-009 manifest, defaults, and step validation work', () => {
  assert.equal(BOARDEXAM_MANIFEST.slug, 'girlfriend-board-exam');
  assert.equal(BOARDEXAM_MANIFEST.templateKey, 'boardexam');
  assert.equal(BOARDEXAM_DEFAULT_DATA.questions.length, 5);
  assert.equal(validateBoardExamStep(1, BOARDEXAM_DEFAULT_DATA), null);
  assert.equal(validateBoardExamStep(2, BOARDEXAM_DEFAULT_DATA), null);
  assert.equal(validateBoardExamStep(3, BOARDEXAM_DEFAULT_DATA), null);

  const badDraft = { ...BOARDEXAM_DEFAULT_DATA, recipientName: '' };
  assert.notEqual(validateBoardExamStep(1, badDraft), null);
});

test('TPL-009 is wired into registry, Create, Demo, and Recipient pages', () => {
  const reg = fs.readFileSync(path.join(ROOT, 'src/templates/registry.ts'), 'utf8');
  assert.equal(reg.includes('BOARDEXAM_MANIFEST'), true);

  const createPage = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitCreatePage.tsx'), 'utf8');
  assert.equal(createPage.includes('getRegisteredTemplate'), true);

  const demoPage = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitDemoPage.tsx'), 'utf8');
  assert.equal(demoPage.includes('TemplateLivePreview'), true);

  const productPage = fs.readFileSync(path.join(ROOT, 'src/mohit/pages/MohitProductPage.tsx'), 'utf8');
  assert.equal(productPage.includes('TemplateLivePreview'), true);

  const livePrev = fs.readFileSync(path.join(ROOT, 'src/mohit/components/TemplateLivePreview.tsx'), 'utf8');
  assert.equal(livePrev.includes('getRegisteredTemplate'), true);
  assert.equal(livePrev.includes('BOARDEXAM_DEFAULT_DATA'), true);
  assert.equal(livePrev.includes('STARLIGHT_DEFAULT_DATA'), true);

  const recPage = fs.readFileSync(path.join(ROOT, 'src/pages/RecipientPage.tsx'), 'utf8');
  assert.equal(recPage.includes("'boardexam'"), true);
  assert.equal(recPage.includes('payload.boardexam'), true);
});
