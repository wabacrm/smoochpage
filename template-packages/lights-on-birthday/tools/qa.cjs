// Browser QA matrix for the built template. Writes a JSON report with PASS/FAIL per check.
// Usage: node tools/qa.cjs <journey-tests.json> <outDir>
const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const cases = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).cases;
const out = process.argv[3];
fs.mkdirSync(out, { recursive: true });
const results = [];
const record = (id, pass, detail = '') => results.push({ id, status: pass ? 'PASS' : 'FAIL', detail });

const INSTRUMENT = () => {
  window.__media = { plays: [], pauses: 0, gestures: 0 };
  ['pointerdown', 'keydown', 'click'].forEach((t) => window.addEventListener(t, () => (window.__media.gestures += 1), true));
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.__media.plays.push({ src: this.src.split('/').pop(), gesturesSoFar: window.__media.gestures });
    return play.call(this);
  };
  const pause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function () {
    window.__media.pauses += 1;
    return pause.call(this);
  };
  window.__hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden });
};

// Advances one scene using only the primary controls (works by pointer or keyboard).
async function advance(page, scene, useKeyboard) {
  const press = async (testid) => {
    const loc = page.locator(`[data-testid=${testid}]`);
    await loc.waitFor({ state: 'visible', timeout: 8000 });
    if (useKeyboard) {
      await loc.focus();
      await page.keyboard.press('Enter');
    } else await loc.click();
  };
  switch (scene) {
    case 'gift': return press('open-gift');
    case 'darkroom': return press('lights-on');
    case 'banner': return press('banner-next');
    case 'cake': await press('cut-cake'); return press('cake-next');
    case 'wish': await press('blow-all'); await press('made-wish'); return press('wish-next');
    case 'memories': return press('memories-next');
    case 'letter': return press('letter-next');
    default: return undefined;
  }
}

async function walkRecipient(page, payload, { useKeyboard = false, shotsDir = null } = {}) {
  await page.route('**/demo/demo-payload.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(payload) }));
  await page.goto(BASE + '?mode=preview');
  await page.waitForSelector('[data-testid=template-ready]');
  const visited = [];
  const overflow = [];
  for (let i = 0; i < 12; i++) {
    const scene = await page.getAttribute('[data-testid=template-ready]', 'data-scene');
    if (visited[visited.length - 1] !== scene) visited.push(scene);
    await page.waitForTimeout(350);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 1) overflow.push(`${scene}:${ov}`);
    if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `${scene}.png`) });
    if (scene === 'finale') break;
    await advance(page, scene, useKeyboard);
    await page.waitForFunction((s) => document.querySelector('[data-testid=template-ready]').dataset.scene !== s, scene, { timeout: 8000 });
  }
  return { visited, overflow };
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const fresh = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, ...opts });
    await ctx.addInitScript(INSTRUMENT);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/favicon/.test(m.text()) && errors.push(m.text()));
    return { ctx, page, errors };
  };

  // 1. Journey branches in the real UI
  for (const c of cases) {
    const { ctx, page, errors } = await fresh();
    const { visited, overflow } = await walkRecipient(page, c.payload);
    record(`journey:${c.id}`, JSON.stringify(visited) === JSON.stringify(c.expectedRecipientPath) && !errors.length, `visited ${visited.join(' > ')}${errors.length ? ' errors ' + errors.join('; ') : ''}`);
    record(`overflow:375:${c.id}`, overflow.length === 0, overflow.join(', ') || 'none');
    await ctx.close();
  }

  // 2. Viewports
  for (const [w, h] of [[320, 640], [768, 1024], [1280, 800]]) {
    const { ctx, page, errors } = await fresh({ viewport: { width: w, height: h } });
    const shots = path.join(out, `recipient-${w}`);
    fs.mkdirSync(shots, { recursive: true });
    const { visited, overflow } = await walkRecipient(page, cases[0].payload, { shotsDir: w === 1280 ? shots : null });
    record(`viewport:${w}x${h}`, visited.length === 8 && overflow.length === 0 && !errors.length, `scenes ${visited.length}, overflow ${overflow.join(',') || 'none'}`);
    await ctx.close();
    if (w !== 1280) fs.rmSync(shots, { recursive: true, force: true });
  }

  // 3. Keyboard only
  {
    const { ctx, page, errors } = await fresh();
    const { visited } = await walkRecipient(page, cases[0].payload, { useKeyboard: true });
    record('a11y:keyboard-only-recipient', visited.length === 8 && !errors.length, visited.join(' > '));
    await ctx.close();
  }

  // 4. Reduced motion
  {
    const { ctx, page, errors } = await fresh({ reducedMotion: 'reduce' });
    const { visited } = await walkRecipient(page, cases[0].payload);
    const confettiDrawn = await page.evaluate(() => {
      const c = document.querySelector('.confetti');
      return c ? c.width > 0 : false;
    });
    record('motion:reduced-motion-complete', visited.length === 8 && !errors.length, `scenes ${visited.length}; confetti canvas sized=${confettiDrawn} (draw loop skipped)`);
    await ctx.close();
  }

  // 5. Audio gesture policy, mute persistence, hidden-tab pause
  {
    const { ctx, page } = await fresh();
    await page.goto(BASE + '?mode=preview');
    await page.waitForSelector('[data-testid=template-ready]');
    await page.waitForTimeout(1200);
    const before = await page.evaluate(() => window.__media.plays.length);
    record('audio:no-sound-before-gesture', before === 0, `play() calls before first tap: ${before}`);
    await page.click('[data-testid=open-gift]');
    await page.waitForTimeout(600);
    const plays = await page.evaluate(() => window.__media.plays);
    record('audio:starts-inside-gesture', plays.length > 0 && plays.every((p) => p.gesturesSoFar > 0), JSON.stringify(plays.slice(0, 3)));
    const pausesBefore = await page.evaluate(() => window.__media.pauses);
    await page.evaluate(() => {
      window.__hidden = true;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    const pausesAfter = await page.evaluate(() => window.__media.pauses);
    record('audio:pause-when-hidden', pausesAfter > pausesBefore, `pause() calls ${pausesBefore} -> ${pausesAfter}`);
    await page.evaluate(() => {
      window.__hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await page.click('[aria-label="Sound settings"]');
    await page.uncheck('.sound-panel input[type=checkbox] >> nth=0');
    await page.reload();
    await page.waitForSelector('[data-testid=template-ready]');
    const prefs = await page.evaluate(() => JSON.parse(localStorage.getItem('lob_sound_prefs_v1') || '{}'));
    record('audio:mute-preference-persists', prefs.music === false && prefs.sfx === true, JSON.stringify(prefs));
    await page.evaluate(() => localStorage.removeItem('lob_sound_prefs_v1'));
    await ctx.close();
  }

  // 6. Audio files blocked/missing: experience still completes silently
  {
    const { ctx, page, errors } = await fresh();
    await page.route('**/media/audio/**', (r) => r.abort());
    const { visited } = await walkRecipient(page, cases[0].payload);
    const uncaught = errors.filter((e) => !/Failed to load resource|ERR_FAILED|NotSupportedError|no supported source/i.test(e));
    record('audio:missing-files-fallback', visited.length === 8 && uncaught.length === 0, `scenes ${visited.length}; uncaught ${uncaught.length}`);
    await ctx.close();
  }

  // 7. Builder: validation, branch, autosave/resume, reset, desktop + mobile evidence
  for (const [w, h, label] of [[375, 812, 'mobile'], [1280, 800, 'desktop']]) {
    const { ctx, page, errors } = await fresh({ viewport: { width: w, height: h } });
    await page.goto(BASE + '?mode=builder');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.click('[data-testid=continue]');
    const errCount = await page.locator('.error').count();
    record(`builder:${label}:required-validation`, errCount === 2, `${errCount} inline errors`);
    await page.fill('#recipientName', 'Aarav');
    await page.fill('#senderName', 'Riya');
    await page.click('[data-testid=continue]');
    await page.check('input[name=showAge]');
    await page.fill('#age', '0');
    await page.click('[data-testid=continue]');
    record(`builder:${label}:age-range`, (await page.locator('#age-error').count()) === 1, 'age 0 rejected');
    await page.fill('#age', '25');
    await page.click('[data-testid=continue]');
    await page.check('input[name=surpriseStart][value=straight]');
    await page.click('[data-testid=continue]');
    await page.check('input[name=addPhotos][value=no]');
    await page.click('[data-testid=continue]');
    const screen = await page.getAttribute('[data-testid=builder]', 'data-screen');
    record(`builder:${label}:skip-photos-branch`, screen === 'letter', `landed on ${screen}`);
    await page.fill('#letter', 'Happy birthday! Today is all yours, enjoy every minute.');
    await page.click('[data-testid=continue]');
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(out, `${label}-builder-review.png`) });
    await page.reload();
    await page.waitForSelector('[data-testid=builder]');
    const resumed = await page.getAttribute('[data-testid=builder]', 'data-screen');
    const name = await page.evaluate(() => JSON.parse(localStorage.getItem('smooch_tpl_draft_lights-on-birthday_v1')).payload.recipientName);
    record(`builder:${label}:autosave-resume`, resumed === 'review' && name === 'Aarav', `resumed on ${resumed} with ${name}`);
    await page.click('[data-testid=preview-experience]');
    const startScene = await page.getAttribute('[data-testid=template-ready]', 'data-scene');
    record(`builder:${label}:preview-uses-draft`, startScene === 'gift', `preview opened at ${startScene}`);
    await page.click('[aria-label="Close preview"]');
    page.once('dialog', (d) => d.accept());
    await page.click('.reset');
    const cleared = await page.inputValue('#recipientName');
    record(`builder:${label}:reset-confirmed`, cleared === '', 'fields cleared after confirm');
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    record(`builder:${label}:no-overflow`, ov <= 1 && !errors.length, `overflow ${ov}; errors ${errors.length}`);
    await ctx.close();
  }

  // 8. Upload validation (wrong type, too many)
  {
    const { ctx, page } = await fresh();
    await page.goto(BASE + '?mode=builder');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.fill('#recipientName', 'A');
    await page.fill('#senderName', 'B');
    for (let i = 0; i < 3; i++) await page.click('[data-testid=continue]');
    await page.check('input[name=addPhotos][value=yes]');
    await page.click('[data-testid=continue]');
    await page.click('[data-testid=continue]');
    record('upload:min-one-photo', (await page.locator('.error').count()) >= 1, 'continue blocked with no photos');
    await page.setInputFiles('[data-testid=photo-input]', { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
    const typeMsg = await page.locator('.error').first().textContent();
    record('upload:rejects-wrong-type', /JPG, PNG or WebP/.test(typeMsg), typeMsg);
    const img = fs.readFileSync(path.join(__dirname, '../public/demo/photos/01-sunset.webp'));
    const files = Array.from({ length: 8 }, (_, i) => ({ name: `p${i}.webp`, mimeType: 'image/webp', buffer: img }));
    await page.setInputFiles('[data-testid=photo-input]', files);
    const count = await page.locator('.photo-list li').count();
    record('upload:caps-at-six', count === 6, `${count} photos kept`);
    await page.click('[aria-label="Remove photo 1"]');
    record('upload:remove', (await page.locator('.photo-list li').count()) === 5, 'removed one');
    await ctx.close();
  }

  // 9. Network: no third-party requests
  {
    const { ctx, page } = await fresh();
    const hosts = new Set();
    page.on('request', (r) => hosts.add(new URL(r.url()).host));
    await walkRecipient(page, cases[0].payload);
    const external = [...hosts].filter((h) => h && h !== new URL(BASE).host);
    record('privacy:no-third-party-requests', external.length === 0, external.join(', ') || 'only same-origin');
    await ctx.close();
  }

  await browser.close();
  const pass = results.filter((r) => r.status === 'PASS').length;
  fs.writeFileSync(path.join(out, 'qa-results.json'), JSON.stringify({ generatedAt: new Date().toISOString(), browser: 'Google Chrome (headless) via playwright-core', pass, fail: results.length - pass, results }, null, 2) + '\n');
  console.log(`QA: ${pass}/${results.length} PASS`);
  results.filter((r) => r.status === 'FAIL').forEach((r) => console.log('FAIL', r.id, r.detail));
})();
