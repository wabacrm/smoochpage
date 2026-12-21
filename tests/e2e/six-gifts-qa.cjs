// Consolidated Playwright E2E + screenshot + mobile mp4 capture for gifts 2–6
// Usage: PW_CORE=... CHROME=... BASE=http://127.0.0.1:4198 node tests/e2e/six-gifts-qa.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const { startRecording } = require('./_record_helper.cjs');

const BASE = process.env.BASE || 'http://127.0.0.1:4198';
const ROOT_OUT = '/Users/rexmedia/.gemini/antigravity/brain/95fa5461-6e9e-4df1-a9a1-b9456216cdb4/scratch/seven_gifts';

async function checkOverflow(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, `Horizontal overflow on ${label}`);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const pageErrors = [];

  try {
    // ------------------------------------------------------------------
    // 2. BESTIE WORLD (bestieworld)
    // ------------------------------------------------------------------
    {
      const out = path.join(ROOT_OUT, 'bestieworld');
      fs.mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`bestieworld: ${e.message}`));
      const rec = await startRecording(p, out, 'bestieworld-mobile.mp4');

      await p.goto(`${BASE}/demo/bestie-world-friendship`, { waitUntil: 'domcontentloaded' });
      await p.getByTestId('bw-welcome-stage').waitFor();
      await checkOverflow(p, 'bestieworld 390 gate');
      await p.screenshot({ path: path.join(out, 'mobile-01-ticket.png') });

      // Short drag (<115px) must NOT tie band
      const kb = await p.getByTestId('bw-thread-knob').boundingBox();
      await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
      await p.mouse.down();
      await p.mouse.move(kb.x + 40, kb.y + kb.height / 2, { steps: 4 });
      await p.mouse.up();
      await p.waitForTimeout(200);
      assert.equal(await p.getByTestId('bw-welcome-stage').isVisible(), true);

      // Full drag ties band & advances to ticket stubs
      await p.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2);
      await p.mouse.down();
      await p.mouse.move(kb.x + 170, kb.y + kb.height / 2, { steps: 8 });
      await p.mouse.up();
      await p.getByTestId('bw-memories-stage').waitFor({ timeout: 3000 });
      await p.getByTestId('bw-stub-0').click();
      await p.screenshot({ path: path.join(out, 'mobile-02-stubs.png') });
      await p.getByTestId('bw-to-quiz').click();

      // Stamp quiz: wrong guess offers Reveal answer without blocking
      await p.getByTestId('bw-quiz-stage').waitFor();
      await p.getByTestId('bw-opt-0').click();
      await p.getByTestId('bw-reveal-answer').click();
      await p.getByTestId('bw-next-q').click();
      await p.getByTestId('bw-next-q').click();
      await p.getByTestId('bw-next-q').click();

      // Thank-You Jar: twist lid, draw note, unfold note, replay
      await p.getByTestId('bw-jar-stage').waitFor();
      await p.getByTestId('bw-jar-lid').click();
      await p.getByTestId('bw-jar-btn').click();
      await p.getByTestId('bw-unfold-note').click();
      await p.screenshot({ path: path.join(out, 'mobile-03-jar.png') });
      const note1 = await p.getByTestId('bw-jar-note').textContent();
      await p.getByTestId('bw-jar-btn').click();
      await p.getByTestId('bw-unfold-note').click();
      const note2 = await p.getByTestId('bw-jar-note').textContent();
      assert.notEqual(note1, note2, 'jar draws without immediate repeat');

      await p.getByTestId('bw-to-hug').click();
      await p.getByTestId('bw-hug-stage').waitFor();
      await p.getByTestId('bw-send-hug').click();
      await p.screenshot({ path: path.join(out, 'mobile-04-hug.png') });
      await p.getByTestId('bw-replay').click();
      await p.getByTestId('bw-welcome-stage').waitFor();
      await rec.stop();
      await ctx.close();
      console.log('PASS: bestieworld');
    }

    // ------------------------------------------------------------------
    // 3. MUSEUM 3D (museum3d)
    // ------------------------------------------------------------------
    {
      const out = path.join(ROOT_OUT, 'museum3d');
      fs.mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`museum3d: ${e.message}`));
      const rec = await startRecording(p, out, 'museum3d-mobile.mp4');

      await p.goto(`${BASE}/demo/3d-museum`, { waitUntil: 'domcontentloaded' });
      await p.getByTestId('m3d-gate').waitFor();
      await checkOverflow(p, 'museum3d 390 gate');
      await p.screenshot({ path: path.join(out, 'mobile-01-ticket.png') });

      await p.getByTestId('m3d-enter-btn').click();
      await p.getByTestId('m3d-exhibit').waitFor();
      await p.getByTestId('m3d-reveal-floor').click();
      await p.screenshot({ path: path.join(out, 'mobile-02-floor1.png') });
      await p.getByTestId('m3d-floor-1').click();
      await p.getByTestId('m3d-reveal-floor').click();
      await p.getByTestId('m3d-dance-btn').click();
      await p.screenshot({ path: path.join(out, 'mobile-03-dance.png') });
      await p.getByTestId('m3d-letter-btn').click();
      await p.getByTestId('m3d-letter-view').waitFor();
      assert.match(await p.getByTestId('m3d-letter-view').textContent(), /2\/3/);
      await p.screenshot({ path: path.join(out, 'mobile-04-letter.png') });
      await p.getByTestId('m3d-replay').click();
      await p.getByTestId('m3d-gate').waitFor();
      await rec.stop();
      await ctx.close();
      console.log('PASS: museum3d');
    }

    // ------------------------------------------------------------------
    // 4. OUR LITTLE WORLD (ourlittleworld)
    // ------------------------------------------------------------------
    {
      const out = path.join(ROOT_OUT, 'ourlittleworld');
      fs.mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`ourlittleworld: ${e.message}`));
      const rec = await startRecording(p, out, 'ourlittleworld-mobile.mp4');

      await p.goto(`${BASE}/demo/our-little-world`, { waitUntil: 'domcontentloaded' });
      await p.getByTestId('olw-gate').waitFor();
      await checkOverflow(p, 'ourlittleworld 390 gate');
      await p.screenshot({ path: path.join(out, 'mobile-01-cassette.png') });

      await p.getByTestId('olw-enter-btn').click();
      await p.getByTestId('olw-moments-panel').waitFor();
      await p.getByTestId('olw-pull-tab').click();
      await p.screenshot({ path: path.join(out, 'mobile-02-moment.png') });
      await p.getByTestId('olw-room-chat').click();
      await p.getByTestId('olw-show-all-chats').click();
      await p.screenshot({ path: path.join(out, 'mobile-03-chats.png') });
      await p.getByTestId('olw-room-sideb').click();
      await p.getByTestId('olw-sideb-panel').waitFor();
      await p.screenshot({ path: path.join(out, 'mobile-04-sideb.png') });
      await p.getByTestId('olw-replay').click();
      await p.getByTestId('olw-gate').waitFor();
      await rec.stop();
      await ctx.close();
      console.log('PASS: ourlittleworld');
    }

    // ------------------------------------------------------------------
    // 5. SWEET PROPOSAL (dinner)
    // ------------------------------------------------------------------
    {
      const out = path.join(ROOT_OUT, 'dinner');
      fs.mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`dinner: ${e.message}`));
      const rec = await startRecording(p, out, 'dinner-mobile.mp4');

      await p.goto(`${BASE}/demo/sweet-proposal`, { waitUntil: 'domcontentloaded' });
      const frame = p.frameLocator('iframe');
      await frame.locator('body').waitFor({ timeout: 8000 });
      await p.waitForTimeout(800);
      await p.screenshot({ path: path.join(out, 'mobile-00-envelope.png') });
      await frame.locator('.wax-seal').click();
      await p.waitForTimeout(1400);
      await frame.getByTestId('dinner-experience').waitFor({ timeout: 8000 });
      await checkOverflow(p, 'dinner 390');
      await p.screenshot({ path: path.join(out, 'mobile-01-candles.png') });

      await frame.getByTestId('dinner-candle-0').click();
      await frame.getByTestId('dinner-candle-1').click();
      await frame.getByTestId('dinner-candle-2').click();
      await frame.getByTestId('dinner-flower-btn').waitFor();
      await p.screenshot({ path: path.join(out, 'mobile-02-lit.png') });
      await frame.getByTestId('dinner-flower-btn').click();
      await frame.getByTestId('dinner-open-note').click();
      await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(out, 'mobile-03-note.png') });
      await rec.stop();
      await ctx.close();
      console.log('PASS: dinner');
    }

    // ------------------------------------------------------------------
    // 6. MISSION MANANA (missionmanana)
    // ------------------------------------------------------------------
    {
      const out = path.join(ROOT_OUT, 'missionmanana');
      fs.mkdirSync(out, { recursive: true });
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`missionmanana: ${e.message}`));
      const rec = await startRecording(p, out, 'missionmanana-mobile.mp4');

      await p.goto(`${BASE}/demo/mission-manana-apology`, { waitUntil: 'domcontentloaded' });
      await p.getByTestId('mm-door-stage').waitFor();
      await checkOverflow(p, 'missionmanana 390 door');
      await p.screenshot({ path: path.join(out, 'mobile-01-door.png') });

      await p.getByTestId('mm-door-btn').click();
      await p.getByTestId('mm-door-btn').click();
      await p.getByTestId('mm-door-btn').click();
      await p.getByTestId('mm-enter-btn').click();
      await p.getByTestId('mm-clouds-stage').waitFor();
      await p.getByTestId('mm-cloud-0').click();
      await p.getByTestId('mm-cloud-1').click();
      await p.getByTestId('mm-cloud-2').click();
      await p.screenshot({ path: path.join(out, 'mobile-02-clouds.png') });
      await p.getByTestId('mm-to-promises').click();
      await p.getByTestId('mm-promise-0').click();
      await p.screenshot({ path: path.join(out, 'mobile-03-letter.png') });
      await p.getByTestId('mm-to-verdict').click();
      await p.getByTestId('mm-space-btn').click();
      await p.getByTestId('mm-outcome-stage').waitFor();
      assert.equal(await p.getByTestId('mm-outcome-stage').getAttribute('data-verdict'), 'space');
      assert.match(await p.getByTestId('mm-outcome-stage').textContent(), /Take all the time you need/i);
      await p.screenshot({ path: path.join(out, 'mobile-04-outcome-space.png') });
      await p.getByTestId('mm-replay').click();
      await p.getByTestId('mm-door-stage').waitFor();
      await rec.stop();
      await ctx.close();
      console.log('PASS: missionmanana');
    }

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    console.log('PASS: ALL 5 gifts E2E + recordings + screenshots complete!');
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
