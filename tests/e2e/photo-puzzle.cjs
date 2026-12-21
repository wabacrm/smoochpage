// Event-level Playwright E2E test for Photo Puzzle (photopuzzle)
// Usage: PW_CORE=... CHROME=... BASE=http://127.0.0.1:4198 node tests/e2e/photo-puzzle.cjs
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const { startRecording } = require('./_record_helper.cjs');

const BASE = process.env.BASE || 'http://127.0.0.1:4198';
const OUT_DIR = process.env.OUT_DIR || '/Users/rexmedia/.gemini/antigravity/brain/95fa5461-6e9e-4df1-a9a1-b9456216cdb4/scratch/seven_gifts/photopuzzle';
fs.mkdirSync(OUT_DIR, { recursive: true });

async function readTiles(page) {
  return page.locator('[data-testid^="pp-tile-"]').evaluateAll((els) =>
    els.map((el) => ({
      idx: Number(el.getAttribute('data-testid').replace('pp-tile-', '')),
      tileId: Number(el.getAttribute('data-tile-id')),
      correct: el.getAttribute('data-correct') === 'true',
    }))
  );
}

async function solveToOneMoveLeft(page) {
  // Use the Place one (hint) button until exactly 2 tiles remain out of place
  for (let i = 0; i < 30; i++) {
    const tiles = await readTiles(page);
    const wrong = tiles.filter((t) => !t.correct);
    if (wrong.length === 2) return wrong;
    if (wrong.length === 0) return [];
    await page.getByTestId('pp-hint-btn').click();
    await page.waitForTimeout(40);
  }
  return (await readTiles(page)).filter((t) => !t.correct);
}

async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const consoleErrors = [];
  const pageErrors = [];

  try {
    // 1. Mobile Recording + Full Playthrough (Drag Sleeve, Miss, Drag Swap, Peek, Shuffle, Win, Flip, Respectful Choices, Replay)
    const recCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const page = await recCtx.newPage();
    const recorder = await startRecording(page, OUT_DIR, 'photopuzzle-mobile.mp4');
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto(`${BASE}/demo/photo-puzzle`, { waitUntil: 'networkidle' });
    await page.getByTestId('photopuzzle-experience').waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-01-sleeve-rest.png') });

    // Short upward drag on sleeve (< 52px threshold) MUST settle back without advancing
    const sleeveBox = await page.getByTestId('pp-sleeve-pull').boundingBox();
    assert.ok(sleeveBox, 'sleeve pull exists');
    await page.mouse.move(sleeveBox.x + sleeveBox.width / 2, sleeveBox.y + sleeveBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(sleeveBox.x + sleeveBox.width / 2, sleeveBox.y + sleeveBox.height / 2 - 24, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    assert.equal(await page.getByTestId('pp-gate-view').isVisible(), true, 'short sleeve pull stays on gate');

    // Full upward drag on sleeve (> 52px threshold) extracts photo & starts puzzle
    await page.mouse.move(sleeveBox.x + sleeveBox.width / 2, sleeveBox.y + sleeveBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(sleeveBox.x + sleeveBox.width / 2, sleeveBox.y + sleeveBox.height / 2 - 90, { steps: 8 });
    await page.mouse.up();
    await page.getByTestId('pp-puzzle-board').waitFor({ timeout: 3000 });
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-02-board.png') });

    // Dropping a tile outside the board changes nothing (0 moves)
    const t0Box = await page.getByTestId('pp-tile-0').boundingBox();
    await page.mouse.move(t0Box.x + t0Box.width / 2, t0Box.y + t0Box.height / 2);
    await page.mouse.down();
    await page.mouse.move(t0Box.x - 40, t0Box.y - 40, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.match(await page.getByTestId('pp-moves').textContent(), /Moves:\s*0/);

    // Hold-to-peek reveals overlay and never increments moves
    const holdBtn = page.getByTestId('pp-hold-peek-btn');
    const hBox = await holdBtn.boundingBox();
    await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
    await page.mouse.down();
    await page.getByTestId('pp-peek-overlay').waitFor();
    await page.waitForTimeout(250);
    // Shuffle during a peek cancels peek and resets moves
    await page.getByTestId('pp-shuffle-btn').click({ force: true });
    await page.mouse.up();
    await page.waitForTimeout(150);
    assert.equal(await page.getByTestId('pp-peek-overlay').count(), 0, 'shuffle cancels peek');
    assert.match(await page.getByTestId('pp-moves').textContent(), /Moves:\s*0/);

    // Solve to 1 move left, then perform FINAL SWAP by real drag-to-swap!
    const lastPair = await solveToOneMoveLeft(page);
    assert.equal(lastPair.length, 2, 'positioned one move short of winning');
    const [a, b] = lastPair;
    const boxA = await page.getByTestId(`pp-tile-${a.idx}`).boundingBox();
    const boxB = await page.getByTestId(`pp-tile-${b.idx}`).boundingBox();
    await page.mouse.move(boxA.x + boxA.width / 2, boxA.y + boxA.height / 2);
    await page.mouse.down();
    await page.mouse.move(boxB.x + boxB.width / 2, boxB.y + boxB.height / 2, { steps: 10 });
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-03-mid-drag.png') });
    await page.mouse.up();

    // Verify completion reveal appears automatically
    await page.getByTestId('pp-story-reveal').waitFor({ timeout: 3000 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-04-reveal-front.png') });

    // Flip the print over to read storyNote
    await page.getByTestId('pp-flip-print').click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, 'mobile-05-reveal-back.png') });

    // Continue to question & verify NO choice is respected (not trapped!)
    await page.getByTestId('pp-to-question').click();
    await page.getByTestId('pp-question-view').waitFor();
    await page.getByTestId('pp-no-btn').click();
    await page.getByTestId('pp-finale-view').waitFor();
    assert.equal(await page.getByTestId('pp-finale-view').getAttribute('data-choice'), 'no');
    assert.match(await page.getByTestId('pp-finale-view').textContent(), /No rush at all/i);

    // Replay resets cleanly back to gate
    await page.getByTestId('pp-replay-btn').click();
    await page.getByTestId('pp-gate-view').waitFor();
    await page.waitForTimeout(250);
    await recorder.stop();
    await recCtx.close();

    // 2. Multi-viewport overflow & desktop screenshots + YES choice check
    const viewports = [
      { name: '320x568', width: 320, height: 568 },
      { name: '375x667', width: 375, height: 667 },
      { name: '390x844', width: 390, height: 844 },
      { name: '768x1024', width: 768, height: 1024 },
      { name: '1280x800', width: 1280, height: 800 },
      { name: '1440x900', width: 1440, height: 900 },
      { name: 'landscape-844x390', width: 844, height: 390 },
    ];
    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => pageErrors.push(`${vp.name}: ${e.message}`));
      await p.goto(`${BASE}/demo/photo-puzzle`, { waitUntil: 'networkidle' });
      await p.getByTestId('photopuzzle-experience').waitFor();
      const overflowGate = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflowGate, false, `Horizontal overflow on gate at ${vp.name}`);
      if (vp.name === '1280x800') {
        await p.screenshot({ path: path.join(OUT_DIR, 'desktop-01-gate.png') });
      }
      await p.getByTestId('pp-open-gate').click();
      await p.getByTestId('pp-puzzle-board').waitFor({ timeout: 3000 });
      const overflowBoard = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflowBoard, false, `Horizontal overflow on board at ${vp.name}`);
      if (vp.name === '1280x800') {
        await p.screenshot({ path: path.join(OUT_DIR, 'desktop-02-board.png') });
        // Solve via hint button to verify YES path on desktop
        await solveToOneMoveLeft(p);
        const last = (await readTiles(p)).filter((t) => !t.correct);
        if (last.length === 2) {
          await p.getByTestId(`pp-tile-${last[0].idx}`).click();
          await p.getByTestId(`pp-tile-${last[1].idx}`).click();
        }
        await p.getByTestId('pp-story-reveal').waitFor({ timeout: 3000 });
        await p.getByTestId('pp-to-question').click();
        await p.getByTestId('pp-yes-btn').click();
        await p.getByTestId('pp-finale-view').waitFor();
        assert.equal(await p.getByTestId('pp-finale-view').getAttribute('data-choice'), 'yes');
        await p.screenshot({ path: path.join(OUT_DIR, 'desktop-03-finale.png') });
      }
      await ctx.close();
    }

    // 3. Synthetic Anonymous Recipient Payload Survival Test (via local mocked /api/card.php) + Broken Image Recovery
    const recipCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const rp = await recipCtx.newPage();
    await rp.route('**/api/card.php*', (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          card: {
            id: 'synpp01',
            k: 'photopuzzle',
            t: 'KiranQA',
            f: 'DevQA',
            m: 'UNIQUE_SENTENCE_RAINY_CHAI_771',
            i: 'synpp01',
            oc: 'Memory',
            th: 'midnight',
            lg: 'english',
            photopuzzle: {
              theme: 'rose',
              gridSize: 9,
              photoUrl: 'https://invalid.local/nonexistent-photo.jpg',
              placeDate: 'Shimla Ridge · 12 Dec',
              introLine: 'Hold on to this tiny winter note.',
              storyNote: 'UNIQUE_SENTENCE_RAINY_CHAI_771',
              question: 'Still up for tea next Sunday?',
              yesLabel: 'Count me in',
              noLabel: 'Next week instead',
              finalReply: 'Saved the table in spirit.',
              musicTrack: 'silent',
            },
          },
        }),
      });
    });
    await rp.route('https://invalid.local/**', (route) => route.abort('failed'));
    await rp.goto(`${BASE}/photopuzzle/#c=synpp01`, { waitUntil: 'domcontentloaded' });
    await rp.getByTestId('photopuzzle-experience').waitFor({ timeout: 5000 });
    assert.match(await rp.getByTestId('pp-gate-view').textContent(), /KIRANQA/);
    assert.doesNotMatch(await rp.getByTestId('pp-gate-view').textContent(), /Aarav|Meera/);
    await rp.getByTestId('pp-open-gate').click();
    await rp.getByTestId('pp-media-error').waitFor({ timeout: 5000 });
    await rp.getByTestId('pp-skip-to-story').click();
    await rp.getByTestId('pp-flip-print').click();
    assert.match(await rp.getByTestId('pp-story-back').textContent(), /UNIQUE_SENTENCE_RAINY_CHAI_771/);
    assert.match(await rp.getByTestId('pp-story-back').textContent(), /DevQA/);
    await recipCtx.close();

    assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`);
    console.log('PASS: Photo Puzzle E2E complete! Video & screenshots saved to:', OUT_DIR);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
