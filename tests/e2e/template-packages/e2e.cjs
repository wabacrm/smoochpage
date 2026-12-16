// End-to-end acceptance run of the template package platform against a local copy of the site
// (PHP built-in server + SQLite + test sign-in). Usage: node e2e.cjs <E dir>
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require(process.env.PW_CORE);

const E = process.argv[2];
const B = 'http://127.0.0.1:8090';
const PKG = process.env.PKG_WORK; // prepared by run.sh: 1.0.1, a re-versioned 1.0.2, and legacy-1.0.0.zip
const PHOTOS = path.join(__dirname, '../../../template-packages/lights-on-birthday/public/demo/photos');
const tokens = JSON.parse(fs.readFileSync(path.join(E, 'tokens.json'), 'utf8'));
const SHOTS = path.join(E, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail: String(detail).slice(0, 300) });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail && !ok ? ' :: ' + detail : ''}`);
}
const sql = (q) => execFileSync('sqlite3', [path.join(E, 'db.sqlite'), q]).toString().trim();
const api = async (url, opts = {}, token = tokens.admin) => {
  const res = await fetch(B + url, { ...opts, headers: { ...(opts.headers || {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  let body = null;
  try { body = await res.json(); } catch { body = null; }
  return { status: res.status, body };
};
const uploadZip = async (file, token = tokens.admin) => {
  const fd = new FormData();
  fd.append('package', new Blob([fs.readFileSync(file)], { type: 'application/zip' }), path.basename(file));
  return api('/api/template-packages.php?action=upload', { method: 'POST', body: fd }, token);
};

async function newPage(browser, role, opts = {}) {
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, deviceScaleFactor: 1, reducedMotion: opts.reducedMotion || 'no-preference', isMobile: opts.isMobile || false, hasTouch: opts.isMobile || false });
  if (role) await ctx.addInitScript((t) => { try { sessionStorage.setItem('smooch_e2e_token', t); } catch { /* sandboxed frame */ } }, tokens[role]);
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  return page;
}
const runtimeFrame = (page) => page.frames().find((f) => f.url().includes('/api/template-files.php/'));
async function next(f, screen) {
  // Keyboard activation of the primary button (also exercises keyboard access in the sandboxed builder).
  await f.press('[data-testid=continue]', 'Enter');
  try {
    await f.waitForSelector(`[data-testid=builder][data-screen=${screen}]`, { timeout: 8000 });
  } catch (e) {
    const errs = await f.$$eval('.error, [role=alert]', (els) => els.map((x) => x.textContent)).catch(() => []);
    const cur = await f.getAttribute('[data-testid=builder]', 'data-screen').catch(() => '?');
    throw new Error(`stuck on ${cur} expecting ${screen}: ${JSON.stringify(errs)}`);
  }
}
async function waitRuntime(page, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const f = runtimeFrame(page);
    if (f) return f;
    await page.waitForTimeout(150);
  }
  throw new Error('runtime frame not found');
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  try {
    // ---------- Admin import (API + UI) ----------
    const unauth = await uploadZip(path.join(PKG, 'lights-on-birthday-1.0.1.zip'), tokens.customer);
    check('unauthorized import (customer) is refused', unauth.status === 403, unauth.status);
    const anon = await uploadZip(path.join(PKG, 'lights-on-birthday-1.0.1.zip'), null);
    check('anonymous import is refused', anon.status === 401, anon.status);
    // Regression (production incident 2026-12-16): the legacy 1.0.0 builder keeps photos as blob: previews.
    const legacy = await uploadZip(path.join(PKG, 'legacy-1.0.0.zip'));
    check('legacy 1.0.0 (no host upload/autosave) is refused by the host_bridge gate', legacy.status === 422 && legacy.body?.report?.checks?.host_bridge === 'FAIL', JSON.stringify(legacy.body?.report?.checks || legacy.body));

    const admin = await newPage(browser, 'admin');
    await admin.goto(B + '/admin');
    await admin.getByRole('button', { name: /Template Packages/ }).first().click();
    await admin.waitForSelector('[data-testid=template-packages-section]');
    await admin.setInputFiles('[data-testid=package-upload-input]', path.join(PKG, 'lights-on-birthday-1.0.1.zip'));
    await admin.click('[data-testid=package-upload-btn]');
    await admin.waitForSelector('[data-testid=package-detail]', { timeout: 60000 });
    const report = await admin.textContent('[data-testid=package-report]');
    check('1.0.1 import succeeds into a draft with all gates passing', /All validation gates passed/.test(report) && !/FAIL/.test(report), report.slice(0, 200));
    const st1 = sql("SELECT status FROM template_packages WHERE version='1.0.1'");
    check('imported package is in validated (draft) state, not active', st1 === 'validated', st1);
    check('catalogue row created inactive', sql("SELECT is_active||'/'||price_inr FROM templates WHERE slug='lights-on-birthday'") === '0/0');
    await admin.screenshot({ path: path.join(SHOTS, 'admin-01-import-report.png'), fullPage: false });

    // Assets inspector
    await admin.getByRole('tab', { name: 'Assets & audio' }).click();
    await admin.waitForSelector('[data-testid=package-assets]');
    const assetInfo = await admin.evaluate(async () => {
      const imgs = [...document.querySelectorAll('[data-testid=package-assets] img')];
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => { i.onload = r; i.onerror = r; }))));
      const v = document.querySelector('[data-testid=package-asset-video]');
      await new Promise((r) => { if (v.readyState >= 1) r(); else { v.onloadedmetadata = r; v.onerror = r; v.load(); } });
      const audios = [...document.querySelectorAll('[data-testid=package-assets] audio')].map((a) => a.src);
      const heads = await Promise.all(audios.map((u) => fetch(u, { method: 'GET', headers: { Range: 'bytes=0-15' } }).then((r) => `${r.status}|${r.headers.get('content-type')}`)));
      return { imgs: imgs.map((i) => [i.naturalWidth, i.naturalHeight]), video: v.duration, poster: v.getAttribute('poster'), audios: audios.length, heads };
    });
    check('thumbnail is 1500x900', assetInfo.imgs[0] && assetInfo.imgs[0][0] === 1500 && assetInfo.imgs[0][1] === 900, JSON.stringify(assetInfo.imgs[0]));
    const gallery = assetInfo.imgs.slice(1);
    check('9 gallery screenshots load at 900x1500', gallery.length === 9 && gallery.every(([w, h]) => w === 900 && h === 1500), JSON.stringify(gallery));
    check('demo video loads with 38.5 s duration', Math.abs(assetInfo.video - 38.5) < 0.6, assetInfo.video);
    check('demo poster set', Boolean(assetInfo.poster));
    check('music and all 8 SFX resolve (10 audio files, audio/mpeg)', assetInfo.audios === 10 && assetInfo.heads.every((h) => /^(200|206)\|audio\/mpeg/.test(h)), JSON.stringify(assetInfo.heads));
    await admin.screenshot({ path: path.join(SHOTS, 'admin-02-assets.png'), fullPage: true });

    // Product page preview
    await admin.getByRole('tab', { name: 'Product page' }).click();
    await admin.waitForSelector('[data-testid=package-product-preview] [data-testid=package-gallery]');
    check('admin product-page preview renders thumbnail, details and gallery', (await admin.locator('[data-testid=package-product-preview] [data-testid=package-gallery] img').count()) === 9);

    // Upgrade path: 1.0.2 import, failed 1.0.3 import
    const up = await uploadZip(path.join(PKG, 'lights-on-birthday-1.0.2.zip'));
    check('1.0.2 imports as a new draft version', up.status === 201 && up.body?.status === 'validated', JSON.stringify(up.body?.error || up.status));
    const id101 = up.body.package_id;
    const id100 = sql("SELECT id FROM template_packages WHERE version='1.0.1'");
    const dup = await uploadZip(path.join(PKG, 'lights-on-birthday-1.0.2.zip'));
    check('re-uploading the same ZIP is idempotent', dup.status === 200 && dup.body?.duplicate === true && dup.body?.package_id === id101);

    // Approve + price + activate 1.0.1 first (so the later 1.0.2 activation is a real upgrade)
    await api('/api/template-packages.php?action=approve', { method: 'POST', body: JSON.stringify({ id: id100 }), headers: { 'Content-Type': 'application/json' } });
    const early = await api('/api/template-packages.php?action=activate', { method: 'POST', body: JSON.stringify({ id: id100 }), headers: { 'Content-Type': 'application/json' } });
    check('activation is refused until admin sets price and MRP', early.status === 409, JSON.stringify(early.body));
    const badPrice = await api('/api/template-packages.php?action=set_pricing', { method: 'POST', body: JSON.stringify({ slug: 'lights-on-birthday', price_inr: 99, mrp_inr: 10 }), headers: { 'Content-Type': 'application/json' } });
    check('MRP lower than price is refused', badPrice.status === 409);

    // UI: set price and activate 1.0.1
    await admin.reload();
    await admin.getByRole('button', { name: /Template Packages/ }).first().click();
    await admin.locator('tr', { hasText: '1.0.1' }).getByRole('button', { name: 'Review' }).click();
    await admin.waitForSelector('[data-testid=package-price]');
    await admin.fill('[data-testid=package-price]', '99');
    await admin.fill('[data-testid=package-mrp]', '199');
    await admin.click('[data-testid=package-save-price]');
    await admin.waitForTimeout(600);
    admin.once('dialog', (d) => d.accept());
    await admin.click('[data-testid=package-activate]');
    await admin.waitForTimeout(1200);
    check('admin activation publishes 1.0.1 at ₹99 / MRP ₹199', sql("SELECT is_active||'/'||price_inr||'/'||mrp_inr FROM templates WHERE slug='lights-on-birthday'") === '1/99/199' && sql(`SELECT status FROM template_packages WHERE id='${id100}'`) === 'active');

    // Failed upgrade leaves live version untouched
    const tmp = path.join(E, 'bad-1.0.3.zip');
    execFileSync('python3', ['-I', '-c', `
import zipfile,sys
src=zipfile.ZipFile(sys.argv[1]); dst=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
for i in src.infolist():
    data=src.read(i.filename)
    if i.filename=='manifest.json': data=data.replace(b'"version": "1.0.2"', b'"version": "1.0.3"')
    if i.filename=='dist/index.html': data=data+b'<!-- tampered -->'
    dst.writestr(i.filename,data)
dst.close()`, path.join(PKG, 'lights-on-birthday-1.0.2.zip'), tmp]);
    const bad = await uploadZip(tmp);
    check('failed upgrade (tampered 1.0.3) is rejected', bad.status === 422 && bad.body?.status === 'rejected', JSON.stringify(bad.body?.report?.errors?.slice(0, 2)));
    check('failed upgrade leaves the published version active', sql("SELECT version FROM template_packages WHERE status='active'") === '1.0.1');

    // Admin creator-journey preview for 1.0.2 (current draft → recipient preview)
    await admin.reload();
    await admin.getByRole('button', { name: /Template Packages/ }).first().click();
    await admin.locator('tr', { hasText: '1.0.2' }).getByRole('button', { name: 'Review' }).click();
    await admin.waitForSelector('[data-testid=package-detail]');
    await admin.getByRole('tab', { name: 'Creator journey' }).click();
    let f = await waitRuntime(admin);
    await f.waitForSelector('[data-testid=builder]', { timeout: 15000 });
    await f.fill('#recipientName', 'Meera');
    await f.fill('#senderName', 'Kabir');
    await next(f, 'birthday');
    await next(f, 'style');
    await next(f, 'photosChoice');
    await f.check('input[name=addPhotos][value=no]');
    await next(f, 'letter');
    await f.fill('#letter', 'Happy birthday Meera, this preview checks the admin creator flow.');
    await next(f, 'review');
    await f.waitForSelector('[data-testid=finish]');
    await f.click('[data-testid=finish]');
    await admin.waitForSelector('[data-testid=package-frame-recipient]', { timeout: 10000 });
    await admin.waitForTimeout(800);
    f = await waitRuntime(admin);
    await f.waitForSelector('[data-testid=template-ready]', { timeout: 15000 });
    const recipText = await f.textContent('body');
    check('admin recipient preview uses the current creator draft', /Meera/.test(recipText), recipText.slice(0, 120));
    await admin.screenshot({ path: path.join(SHOTS, 'admin-03-recipient-from-draft.png') });

    // Approve + activate 1.0.2 (upgrade)
    await api('/api/template-packages.php?action=approve', { method: 'POST', body: JSON.stringify({ id: id101 }), headers: { 'Content-Type': 'application/json' } });
    const act = await api('/api/template-packages.php?action=activate', { method: 'POST', body: JSON.stringify({ id: id101 }), headers: { 'Content-Type': 'application/json' } });
    check('1.0.2 activation retires 1.0.1', act.status === 200 && sql(`SELECT status FROM template_packages WHERE id='${id100}'`) === 'retired');

    // ---------- Customer: product page ----------
    const cust = await newPage(browser, 'customer');
    await cust.goto(B + '/templates/lights-on-birthday');
    await cust.waitForSelector('[data-testid=package-thumbnail]', { timeout: 15000 });
    const pp = await cust.evaluate(async () => {
      const imgs = [...document.querySelectorAll('[data-testid=package-gallery] img')];
      await Promise.all(imgs.map((i) => { i.loading = 'eager'; return i.complete && i.naturalWidth ? null : new Promise((r) => { i.onload = r; i.onerror = r; }); }));
      const v = document.querySelector('[data-testid=package-demo-video]');
      return {
        gallery: imgs.map((i) => ({ w: i.naturalWidth, alt: i.alt })),
        captions: [...document.querySelectorAll('[data-testid=package-gallery] .m-shot-meta')].length,
        poster: v?.getAttribute('poster') || '',
        videoSrc: v?.querySelector('source')?.getAttribute('src') || '',
        faq: document.querySelectorAll('[data-testid=package-faq] details').length,
        reviews: document.querySelector('#reviews')?.textContent || '',
        price: document.body.textContent.includes('₹99'),
      };
    });
    check('product page shows 9 real screenshots with alt text and captions', pp.gallery.length === 9 && pp.gallery.every((g) => g.w > 0 && g.alt.length > 5) && pp.captions === 9, JSON.stringify(pp.gallery.slice(0, 2)));
    check('product page demo video + poster come from the package', /template-files\.php\/tpk_/.test(pp.videoSrc) && /demo-poster\.webp/.test(pp.poster));
    check('product page renders package FAQ and sections', pp.faq >= 3, pp.faq);
    check('reviews stay native (no approved reviews → empty state, no fabricated ratings)', /No approved/.test(pp.reviews), pp.reviews.slice(0, 120));
    check('product page shows admin price ₹99', pp.price);
    await cust.screenshot({ path: path.join(SHOTS, 'cust-01-product.png'), fullPage: true });
    await cust.click('[data-testid=package-live-demo]');
    f = await waitRuntime(cust);
    await f.waitForSelector('[data-testid=template-ready]', { timeout: 15000 });
    check('live demo runs with synthetic sample data', /Aarav|sample/i.test(await f.textContent('body')));

    // Sandbox isolation checks from inside the package frame
    const iso = await f.evaluate(async () => {
      const out = { origin: self.origin };
      try { out.cookie = document.cookie; } catch { out.cookie = 'blocked'; }
      try { localStorage.setItem('x', '1'); out.ls = 'allowed'; } catch { out.ls = 'blocked'; }
      try { out.parentDoc = Boolean(parent.document); } catch { out.parentDoc = 'blocked'; }
      try { await fetch('/api/account.php?action=me', { credentials: 'include' }); out.api = 'reachable'; } catch { out.api = 'blocked'; }
      try { await fetch('https://example.com/'); out.ext = 'reachable'; } catch { out.ext = 'blocked'; }
      return out;
    });
    check('package runs in an opaque origin', iso.origin === 'null', iso.origin);
    check('package cannot read cookies, storage or the parent page', iso.cookie === 'blocked' && iso.ls === 'blocked' && iso.parentDoc === 'blocked', JSON.stringify(iso));
    check('package cannot call SmoochPage APIs or external hosts (CSP)', iso.api === 'blocked' && iso.ext === 'blocked', JSON.stringify(iso));

    // ---------- Customer: create, upload, autosave, resume, checkout, publish ----------
    await cust.goto(B + '/create/lights-on-birthday');
    f = await waitRuntime(cust);
    await f.waitForSelector('[data-testid=builder]', { timeout: 15000 });
    await f.click('[data-testid=continue]');
    check('builder validation blocks empty required fields', (await f.locator('.error, [role=alert]').count()) > 0);
    await f.fill('#recipientName', 'Aarav');
    await f.fill('#senderName', 'Riya');
    await next(f, 'birthday');
    await f.fill('#birthdayDate', '2026-09-28');
    await f.check('input[name=showAge]');
    await f.fill('#age', '25');
    await next(f, 'style');
    await f.check('input[name=surpriseStart][value=lights]').catch(() => undefined);
    await next(f, 'photosChoice');
    await f.check('input[name=addPhotos][value=yes]');
    await next(f, 'photos');
    const photoFiles = fs.readdirSync(PHOTOS).slice(0, 2).map((x) => path.join(PHOTOS, x));
    await f.setInputFiles('[data-testid=photo-input]', photoFiles);
    await f.waitForFunction(() => document.querySelectorAll('.photo-list img').length === 2 && !document.querySelector('[data-testid=photo-uploading]'), null, { timeout: 20000 });
    const srcs = await f.$$eval('.photo-list img', (els) => els.map((e) => e.getAttribute('src')));
    check('photo uploads go through host storage (host media URLs)', srcs.every((s) => /^\/uploads\/tplmedia\/[a-f0-9]{16}\/tm_[a-f0-9]{16}\.webp$/.test(s)), JSON.stringify(srcs));
    check('uploads recorded with ownership', Number(sql("SELECT COUNT(*) FROM template_media WHERE user_id='usr_cust_e2e' AND card_id IS NULL")) === 2);
    await f.fill('[aria-label="Caption for photo 1"]', 'that beach sunset');
    await cust.waitForTimeout(2200);
    const draftRow = sql("SELECT payload_json FROM template_drafts WHERE user_id='usr_cust_e2e'");
    check('autosave persists the draft on the server', /Aarav/.test(draftRow) && /tplmedia/.test(draftRow) && /beach sunset/.test(draftRow), draftRow.slice(0, 160));

    // Resume after reload
    await cust.reload();
    f = await waitRuntime(cust);
    await f.waitForSelector('[data-testid=builder]', { timeout: 15000 });
    check('draft resumes after reload', (await f.inputValue('#recipientName')) === 'Aarav');
    await next(f, 'birthday');
    await next(f, 'style');
    await next(f, 'photosChoice');
    await next(f, 'photos');
    check('resumed draft keeps host photos', (await f.locator('.photo-list img').count()) === 2);
    await next(f, 'letter');
    await f.fill('#letter', 'Happy birthday, you wonderful human. Today is all yours, every candle of it.');
    await next(f, 'review');
    await f.waitForSelector('[data-testid=finish]');

    // Protocol spoofing while on the create page (no network effect expected)
    const cardRequests = [];
    cust.on('request', (r) => { if (r.url().includes('/api/card.php') || r.url().includes('/api/template-media.php')) cardRequests.push(r.url()); });
    await cust.evaluate(() => {
      // Same window, wrong source; forged envelope.
      window.postMessage({ protocol: 'smoochpage-template/3.0', templateId: 'lights-on-birthday', type: 'publish-request', payload: { recipientName: 'x' } }, '*');
    });
    await f.evaluate(() => {
      const send = (m) => parent.postMessage(m, '*');
      send({ protocol: 'smoochpage-template/3.0', templateId: 'other-template', type: 'publish-request', payload: {} });
      send({ protocol: 'smoochpage-template/2.0', templateId: 'lights-on-birthday', type: 'publish-request', payload: {} });
      send({ protocol: 'smoochpage-template/3.0', templateId: 'lights-on-birthday', type: 'grant-entitlement', payload: {} });
      send({ protocol: 'smoochpage-template/3.0', templateId: 'lights-on-birthday', type: 'publish-request', payload: { big: 'x'.repeat(300000) } });
      send({ protocol: 'smoochpage-template/3.0', templateId: 'lights-on-birthday', type: 'media-upload-request', requestId: 'r1', file: new Blob(['<script>'], { type: 'text/html' }) });
      send({ protocol: 'smoochpage-template/3.0', templateId: 'lights-on-birthday', type: 'media-delete-request', requestId: 'r2', url: '/api/card.php' });
    });
    await cust.waitForTimeout(1200);
    check('spoofed/invalid protocol messages are ignored (no API calls)', cardRequests.length === 0, JSON.stringify(cardRequests));

    // Publish → 402 → existing checkout modal
    await f.click('[data-testid=finish]');
    await cust.waitForSelector('text=/Unlock|Checkout|Pay|Own/i', { timeout: 10000 }).catch(() => undefined);
    const modalVisible = await cust.locator('[role=dialog]').count();
    check('publishing without ownership opens the existing checkout (402)', modalVisible > 0 && cardRequests.some((u) => u.includes('/api/card.php')));
    await cust.screenshot({ path: path.join(SHOTS, 'cust-02-checkout.png') });
    check('no card created without ownership', Number(sql("SELECT COUNT(*) FROM cards")) === 0);
    await cust.keyboard.press('Escape');
    await cust.locator('[role=dialog] button[aria-label*=lose], [role=dialog] button:has-text("Close")').first().click().catch(() => undefined);

    // Simulate a verified template purchase through the existing entitlement table (no real payment in QA).
    sql(`INSERT INTO template_entitlements (id, user_id, template_slug, template_key, order_id, source, status, granted_at) VALUES ('ent_e2e','usr_cust_e2e','lights-on-birthday','lightsonbirthday','order_e2e','purchase','active',${Math.floor(Date.now() / 1000)})`);
    f = await waitRuntime(cust);
    await f.click('[data-testid=finish]');
    await cust.waitForSelector('[data-testid=package-published]', { timeout: 15000 });
    const shareUrl = await cust.inputValue('[aria-label="Share link"]');
    check('owner can publish; share link issued by host', /\/lightsonbirthday\/#c=[a-f0-9]{8}$/.test(shareUrl), shareUrl);
    const cardRow = sql("SELECT template_key||'|'||to_name||'|'||from_name||'|'||entitlement_source FROM cards LIMIT 1");
    check('card stored through existing cards table with ownership source', /^lightsonbirthday\|Aarav\|Riya\|/.test(cardRow), cardRow);
    check('published photos attached to the card (kept by retention)', Number(sql("SELECT COUNT(*) FROM template_media WHERE card_id IS NOT NULL")) === 2);
    check('draft cleared after publish', Number(sql("SELECT COUNT(*) FROM template_drafts WHERE user_id='usr_cust_e2e'")) === 0);
    await cust.screenshot({ path: path.join(SHOTS, 'cust-03-published.png') });

    // Server-side payload validation through the real endpoint (bypassing the package)
    const stolenUrl = sql("SELECT url FROM template_media LIMIT 1");
    const forged = await api('/api/card.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: 'lightsonbirthday', d: { recipientName: 'X', senderName: 'Y', surpriseStart: 'lights', palette: 'blush', addPhotos: 'yes', photos: [{ src: stolenUrl }], letter: 'Happy birthday from someone else entirely', price: 0 } }) }, tokens.other);
    check("server rejects another customer's photo / unowned template", forged.status === 400 || forged.status === 402, JSON.stringify(forged.body));
    const badPayload = await api('/api/card.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: 'lightsonbirthday', d: { recipientName: 'X', senderName: 'Y', surpriseStart: 'evil', palette: 'blush', addPhotos: 'no', letter: 'short' } }) }, tokens.customer);
    check('server validates publish payload against the manifest', badPayload.status === 400, JSON.stringify(badPayload.body));
    const draftBad = await api('/api/template-drafts.php?action=save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ template_id: 'lights-on-birthday', payload: 'not-an-object' }) }, tokens.customer);
    check('server validates draft requests', draftBad.status === 400, JSON.stringify(draftBad.body));

    // ---------- Recipient ----------
    const recipient = await newPage(browser, null, { viewport: { width: 390, height: 780 } });
    await recipient.goto(shareUrl);
    f = await waitRuntime(recipient);
    await f.waitForSelector('[data-testid=template-ready]', { timeout: 15000 });
    const scenes = [];
    const scene = async () => (await f.getAttribute('[data-scene]', 'data-scene').catch(() => null));
    scenes.push(await scene());
    check('recipient receives the published payload', /Aarav/.test(await f.textContent('body')));
    await f.click('[data-testid=open-gift]');
    await f.waitForSelector('[data-scene=darkroom]'); scenes.push('darkroom');
    await f.click('[data-testid=lights-on]');
    await f.waitForSelector('[data-scene=banner]', { timeout: 10000 }); scenes.push('banner');
    check('banner shows date and age from payload', /25/.test(await f.textContent('[data-scene=banner]')));
    await f.click('[data-testid=banner-next]');
    await f.waitForSelector('[data-scene=cake]'); scenes.push('cake');
    const box = await f.locator('[data-testid=cake-area]').boundingBox();
    await recipient.mouse.move(box.x + box.width / 2, box.y + box.height * 0.2);
    await recipient.mouse.down();
    for (let i = 1; i <= 12; i++) { await recipient.mouse.move(box.x + box.width / 2 + (i % 2), box.y + box.height * (0.2 + i * 0.05)); await recipient.waitForTimeout(16); }
    await recipient.mouse.up();
    await recipient.waitForTimeout(600);
    await f.click('[data-testid=cake-next]');
    await f.waitForSelector('[data-scene=wish]'); scenes.push('wish');
    await f.click('[data-testid=blow-all]');
    await f.click('[data-testid=made-wish]');
    await recipient.waitForTimeout(1200);
    await f.click('[data-testid=wish-next]');
    await f.waitForSelector('[data-scene=memories]'); scenes.push('memories');
    const memImg = await f.$eval('[data-scene=memories] img', (i) => ({ src: i.getAttribute('src'), w: i.naturalWidth }));
    check('memories scene shows the host-stored photo', /\/uploads\/tplmedia\//.test(memImg.src) && memImg.w > 0, JSON.stringify(memImg));
    await f.click('[data-testid=memories-next]');
    await f.waitForSelector('[data-scene=letter]'); scenes.push('letter');
    await recipient.waitForTimeout(2600);
    await f.click('[data-testid=letter-next]');
    await f.waitForSelector('[data-scene=finale]'); scenes.push('finale');
    check('all 8 recipient scenes play in order', JSON.stringify(scenes) === JSON.stringify(['gift', 'darkroom', 'banner', 'cake', 'wish', 'memories', 'letter', 'finale']), JSON.stringify(scenes));
    const ov = await f.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check('no horizontal overflow on 390px mobile', ov <= 1, ov);
    await recipient.screenshot({ path: path.join(SHOTS, 'recip-01-finale-mobile.png') });

    // Conditional omission: straight-to-party + no photos card
    const card2 = await api('/api/card.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: 'lightsonbirthday', d: { recipientName: 'Zoya', senderName: 'Dev', surpriseStart: 'straight', palette: 'lavender', addPhotos: 'no', letter: 'Happy birthday Zoya, may this year be your best one yet.' } }) }, tokens.customer);
    check('second card (no photos, straight) publishes', (card2.status === 200 || card2.status === 201) && Boolean(card2.body?.id), JSON.stringify(card2.body));
    const r2 = await newPage(browser, null, { viewport: { width: 375, height: 760 }, reducedMotion: 'reduce', isMobile: true });
    await r2.goto(`${B}/lightsonbirthday/#c=${card2.body.id}`);
    f = await waitRuntime(r2);
    await f.waitForSelector('[data-testid=template-ready]', { timeout: 15000 });
    check('reduced motion is honoured inside the sandbox', await f.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
    // Keyboard: focus the gift button and press Enter
    await f.focus('[data-testid=open-gift]');
    await r2.keyboard.press('Enter');
    await f.waitForSelector('[data-scene=banner]', { timeout: 8000 });
    check('darkroom scene omitted for "straight to the party"; keyboard activation works', (await f.locator('[data-scene=darkroom]').count()) === 0);
    await f.click('[data-testid=banner-next]');
    await f.waitForSelector('[data-scene=cake]');
    await f.click('[data-testid=cake-next]').catch(async () => {
      // keyboard/tap alternative to swiping
      const cut = f.locator('button:has-text("Cut")');
      if (await cut.count()) await cut.first().click();
      await f.click('[data-testid=cake-next]');
    });
    await f.waitForSelector('[data-scene=wish]');
    await f.click('[data-testid=blow-all]');
    await f.click('[data-testid=made-wish]');
    await r2.waitForTimeout(800);
    await f.click('[data-testid=wish-next]');
    await f.waitForSelector('[data-scene=letter]', { timeout: 8000 });
    check('memories scene omitted when no photos', (await f.locator('[data-scene=memories]').count()) === 0);
    await r2.screenshot({ path: path.join(SHOTS, 'recip-02-reduced-motion.png') });

    // Package-owned image (verified asset of the pinned package version) + forged references
    const pkgPhoto = 'demo/photos/01-sunset.webp';
    const card3 = await api('/api/card.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: 'lightsonbirthday', d: { recipientName: 'Ishaan', senderName: 'Tara', surpriseStart: 'straight', palette: 'blush', addPhotos: 'yes', photos: [{ src: pkgPhoto, caption: 'sample sunset' }], letter: 'Happy birthday Ishaan, here is to the best year yet for you.' } }) }, tokens.customer);
    check('card with a package-owned image publishes', (card3.status === 200 || card3.status === 201) && Boolean(card3.body?.id), JSON.stringify(card3.body));
    for (const [why, src] of [['traversal', '../listing/thumbnail.webp'], ['missing asset', 'demo/photos/nope.webp'], ['absolute path', '/etc/passwd'], ['external', 'https://evil.example/x.webp'], ['non-image asset', 'demo/demo-payload.json']]) {
      const forgedPkg = await api('/api/card.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ k: 'lightsonbirthday', d: { recipientName: 'X', senderName: 'Y', surpriseStart: 'straight', palette: 'blush', addPhotos: 'yes', photos: [{ src, caption: '' }], letter: 'Happy birthday, this should never be stored by the server.' } }) }, tokens.customer);
      check(`forged package image reference rejected (${why})`, forgedPkg.status === 400, JSON.stringify(forgedPkg.body));
    }
    const draftPkg = await api('/api/template-drafts.php?action=save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ template_id: 'lights-on-birthday', payload: { recipientName: 'Ishaan', addPhotos: 'yes', photos: [{ src: pkgPhoto, caption: 'x' }] } }) }, tokens.customer);
    const draftBack = await api('/api/template-drafts.php?action=get&template_id=lights-on-birthday', {}, tokens.customer);
    check('draft with a package-owned image saves and resumes unchanged', draftPkg.status === 200 && draftBack.body?.draft?.payload?.photos?.[0]?.src === pkgPhoto, JSON.stringify(draftBack.body).slice(0, 200));
    await api('/api/template-drafts.php?action=delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ template_id: 'lights-on-birthday' }) }, tokens.customer);
    const r4 = await newPage(browser, null, { viewport: { width: 390, height: 780 }, reducedMotion: 'reduce' });
    await r4.goto(`${B}/lightsonbirthday/#c=${card3.body.id}`);
    f = await waitRuntime(r4);
    await f.waitForSelector('[data-testid=template-ready]', { timeout: 15000 });
    await f.click('[data-testid=open-gift]');
    await f.waitForSelector('[data-scene=banner]', { timeout: 8000 });
    await f.click('[data-testid=banner-next]');
    await f.waitForSelector('[data-scene=cake]');
    await f.click('[data-testid=cake-next]').catch(async () => {
      const cut = f.locator('button:has-text("Cut")');
      if (await cut.count()) await cut.first().click();
      await f.click('[data-testid=cake-next]');
    });
    await f.waitForSelector('[data-scene=wish]');
    await f.click('[data-testid=blow-all]');
    await f.click('[data-testid=made-wish]');
    await r4.waitForTimeout(800);
    await f.click('[data-testid=wish-next]');
    await f.waitForSelector('[data-scene=memories]', { timeout: 8000 });
    const pkgImg = await f.$eval('[data-scene=memories] img', async (i) => { if (!i.complete) await new Promise((r) => { i.onload = r; i.onerror = r; }); return { src: i.getAttribute('src'), w: i.naturalWidth }; });
    check('recipient renders the package-owned image from the pinned package version', pkgImg.src === pkgPhoto && pkgImg.w > 0, JSON.stringify(pkgImg));

    // ---------- Kill switch, rollback, retired versions ----------
    const dis = await api('/api/template-packages.php?action=disable', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id101 }) });
    check('disable works', dis.status === 200 && sql("SELECT is_active FROM templates WHERE slug='lights-on-birthday'") === '0');
    const r3 = await newPage(browser, null);
    await r3.goto(shareUrl);
    await r3.waitForSelector('text=resting', { timeout: 10000 }).catch(() => undefined);
    check('disabled version stops rendering (kill switch)', /resting/.test(await r3.textContent('body')));
    const runtimeGone = await fetch(`${B}/api/template-files.php/${id101}/dist/index.html`);
    check('disabled version files are no longer served', runtimeGone.status === 410, runtimeGone.status);
    const rb = await api('/api/template-packages.php?action=rollback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id100 }) });
    check('rollback re-activates 1.0.1', rb.status === 200 && sql("SELECT version FROM template_packages WHERE status='active'") === '1.0.1');
    const pub = await api('/api/templates.php', {}, null);
    const t = (pub.body?.templates || []).find((x) => x.slug === 'lights-on-birthday');
    check('catalogue lists the rolled-back version', t && t.package && t.package.version === '1.0.1');
    const audit = sql("SELECT group_concat(action, ',') FROM template_package_events");
    check('audit log records the full lifecycle', ['imported', 'import_rejected', 'approved', 'pricing_set', 'activated', 'disabled', 'rolled_back'].every((a) => audit.includes(a)), audit);

    // Headers on the runtime document
    const head = await fetch(`${B}/api/template-files.php/${id100}/dist/index.html`);
    const csp = head.headers.get('content-security-policy') || '';
    check('runtime HTML served with sandbox CSP and frame-ancestors, without site X-Frame-Options', /sandbox allow-scripts/.test(csp) && /frame-ancestors/.test(csp) && !head.headers.get('x-frame-options'), csp.slice(0, 120));
    const leak = await fetch(`${B}/api/template-files.php/${id100}/../../lib/config.php`);
    check('runtime path traversal refused', leak.status === 404 || leak.status === 403, leak.status);
    const storage = await fetch(`${B}/api/storage/templates/x`);
    check('api/storage denied over HTTP', storage.status === 403, storage.status);

    const allErrors = [...admin.errors, ...cust.errors, ...recipient.errors, ...r2.errors].filter((e) => !/Failed to load resource|focus-without-user-activation|favicon|Content Security Policy|ERR_|net::|Refused to connect|example\.com|account\.php/i.test(e));
    check('no unexpected console errors', allErrors.length === 0, JSON.stringify(allErrors.slice(0, 5)));
  } catch (err) {
    for (const p of browser.contexts().flatMap((c) => c.pages())) await p.screenshot({ path: path.join(SHOTS, `crash-${Date.now()}.png`) }).catch(() => undefined);
    check('E2E run completed without crashing', false, err.stack || err.message);
  } finally {
    await browser.close();
    const passed = results.filter((r) => r.ok).length;
    fs.writeFileSync(path.join(E, 'e2e-results.json'), JSON.stringify({ passed, failed: results.length - passed, results }, null, 2));
    console.log(`E2E: ${passed}/${results.length} passed`);
  }
})();
