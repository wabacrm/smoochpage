// Walks the recipient experience and the builder in headless Chrome and saves screenshots.
// Usage: node tools/walk.cjs <outDir> [width] [height] [dpr]
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const out = process.argv[2];
const W = Number(process.argv[3] || 390);
const H = Number(process.argv[4] || 700);
const DPR = Number(process.argv[5] || 2);
fs.mkdirSync(out, { recursive: true });

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (name) => {
    await page.screenshot({ path: path.join(out, `${name}.png`) });
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 1) errors.push(`overflow ${ov}px at ${name}`);
  };
  const wait = (ms) => page.waitForTimeout(ms);

  await page.goto(BASE + '?mode=preview');
  await page.waitForSelector('[data-testid=template-ready]');
  await wait(1800);
  await shot('01-gift');
  await page.click('[data-testid=open-gift]');
  await page.waitForSelector('[data-scene=darkroom]');
  await wait(900);
  await shot('02-darkroom');
  await page.click('[data-testid=lights-on]');
  await wait(700);
  await shot('03-lights-on');
  await page.waitForSelector('[data-scene=banner]');
  await wait(1800);
  await shot('04-banner');
  await page.click('[data-testid=banner-next]');
  await page.waitForSelector('[data-scene=cake]');
  await wait(800);
  await shot('05-cake');
  // real swipe gesture down through the cake
  const box = await page.locator('[data-testid=cake-area]').boundingBox();
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height * 0.2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x + (i % 2), box.y + box.height * (0.2 + i * 0.05));
    await wait(16);
  }
  await page.mouse.up();
  await wait(700);
  await shot('06-cake-cut');
  await page.click('[data-testid=cake-next]');
  await page.waitForSelector('[data-scene=wish]');
  await wait(700);
  await shot('07-candles');
  await page.locator('.flame').first().click({ force: true });
  await wait(300);
  await page.click('[data-testid=blow-all]');
  await page.waitForSelector('[data-testid=made-wish]');
  await wait(500);
  await shot('08-close-eyes');
  await page.click('[data-testid=made-wish]');
  await wait(1200);
  await shot('09-wish-sent');
  await page.click('[data-testid=wish-next]');
  await page.waitForSelector('[data-scene=memories]');
  await wait(900);
  await shot('10-memories');
  await page.click('[data-testid=next-photo]');
  await wait(700);
  await shot('11-memories-2');
  await page.click('[data-testid=memories-next]');
  await page.waitForSelector('[data-scene=letter]');
  await wait(2600);
  await shot('12-letter');
  await page.click('[data-testid=letter-next]');
  await page.waitForSelector('[data-scene=finale]');
  await wait(900);
  await shot('13-finale');

  // Builder
  await page.goto(BASE + '?mode=builder');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('[data-testid=builder]');
  await wait(400);
  await page.click('[data-testid=continue]');
  await wait(300);
  await shot('20-builder-errors');
  await page.fill('#recipientName', 'Aarav');
  await page.fill('#senderName', 'Riya');
  await wait(1100);
  await shot('21-builder-names');
  await page.click('[data-testid=continue]');
  await page.fill('#birthdayDate', '2026-09-28');
  await page.check('input[name=showAge]');
  await page.fill('#age', '25');
  await shot('22-builder-birthday');
  await page.click('[data-testid=continue]');
  await wait(300);
  await shot('23-builder-style');
  await page.click('[data-testid=continue]');
  await page.check('input[name=addPhotos][value=yes]');
  await page.click('[data-testid=continue]');
  const photos = fs.readdirSync(path.join(__dirname, '../public/demo/photos')).map((f) => path.join(__dirname, '../public/demo/photos', f));
  await page.setInputFiles('[data-testid=photo-input]', photos.slice(0, 3));
  await wait(400);
  const caps = ['that beach sunset', 'the picnic we planned for weeks', 'late night drives'];
  for (let i = 0; i < 3; i++) await page.fill(`[aria-label="Caption for photo ${i + 1}"]`, caps[i]);
  await shot('24-builder-photos');
  await page.click('[data-testid=continue]');
  await page.fill('#letter', 'Happy birthday, you wonderful human.\nThank you for every late-night talk and every terrible joke.\nToday is all yours.');
  await page.click('.more summary');
  await wait(300);
  await shot('25-builder-letter');
  await page.click('[data-testid=continue]');
  await wait(400);
  await shot('26-builder-review');
  // autosave + resume
  await wait(1200);
  await page.reload();
  await page.waitForSelector('[data-testid=builder]');
  const resumed = await page.locator('.notice').textContent().catch(() => '');
  const screen = await page.getAttribute('[data-testid=builder]', 'data-screen');
  await shot('27-builder-resumed');
  console.log(JSON.stringify({ errors, resumed, resumedScreen: screen }, null, 1));
  await browser.close();
})();
