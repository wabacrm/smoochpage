// Captures the real product-page media from the built template:
//   gallery screenshots (900x1500, 9:15 like the product page phone frames) and two raw
//   demo recordings (builder + recipient) that tools/finish-media.sh turns into demo.mp4.
// Usage: node tools/capture.cjs <outDir>
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PW_CORE || 'playwright-core');

const BASE = process.env.BASE || 'http://127.0.0.1:4173/';
const out = process.argv[2];
fs.mkdirSync(path.join(out, 'gallery'), { recursive: true });
fs.mkdirSync(path.join(out, 'video'), { recursive: true });
const PHOTOS = path.join(__dirname, '../public/demo/photos');

async function recipientRun(page, { shot, pace = 1 }) {
  const wait = (ms) => page.waitForTimeout(ms * pace);
  await page.goto(BASE + '?mode=preview');
  await page.waitForSelector('[data-testid=template-ready]');
  await wait(2200);
  await shot('01-opening', 'gift');
  await page.click('[data-testid=open-gift]');
  await page.waitForSelector('[data-scene=darkroom]');
  await wait(1800);
  await page.click('[data-testid=lights-on]');
  await wait(800);
  await shot('03-lights-on', 'lights');
  await page.waitForSelector('[data-scene=banner]');
  await wait(2600);
  await shot('04-banner', 'banner');
  await page.click('[data-testid=banner-next]');
  await page.waitForSelector('[data-scene=cake]');
  await wait(1600);
  const box = await page.locator('[data-testid=cake-area]').boundingBox();
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height * 0.2);
  await page.mouse.down();
  for (let i = 1; i <= 14; i++) {
    await page.mouse.move(x + (i % 2), box.y + box.height * (0.2 + i * 0.045));
    await page.waitForTimeout(40);
  }
  await page.mouse.up();
  await wait(900);
  await shot('05-cake-cut', 'cake');
  await wait(900);
  await page.click('[data-testid=cake-next]');
  await page.waitForSelector('[data-scene=wish]');
  await wait(1200);
  for (let i = 0; i < 3; i++) {
    await page.locator('.flame').first().click({ force: true });
    await wait(450);
  }
  await page.waitForSelector('[data-testid=made-wish]');
  await wait(1400);
  await page.click('[data-testid=made-wish]');
  await wait(1700);
  await shot('06-wish', 'wish');
  await page.click('[data-testid=wish-next]');
  await page.waitForSelector('[data-scene=memories]');
  await wait(1400);
  await page.click('[data-testid=next-photo]');
  await wait(1100);
  await shot('07-memories', 'memories');
  await page.click('[data-testid=next-photo]');
  await wait(1000);
  await page.click('[data-testid=memories-next]');
  await page.waitForSelector('[data-scene=letter]');
  await wait(3600);
  await shot('08-letter', 'letter');
  await page.click('[data-testid=letter-next]');
  await page.waitForSelector('[data-scene=finale]');
  await wait(1200);
  await shot('09-finale', 'finale');
  await wait(2200);
}

async function builderRun(page, { shot, pace = 1 }) {
  const wait = (ms) => page.waitForTimeout(ms * pace);
  await page.goto(BASE + '?mode=builder');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('[data-testid=builder]');
  await wait(700);
  await page.type('#recipientName', 'Aarav', { delay: 70 * pace });
  await page.type('#senderName', 'Riya', { delay: 70 * pace });
  await wait(600);
  await page.click('[data-testid=continue]');
  await page.fill('#birthdayDate', '2026-09-28');
  await page.check('input[name=showAge]');
  await page.fill('#age', '25');
  await wait(800);
  await page.click('[data-testid=continue]');
  await wait(900);
  await page.click('[data-testid=continue]');
  await page.check('input[name=addPhotos][value=yes]');
  await wait(500);
  await page.click('[data-testid=continue]');
  const files = fs.readdirSync(PHOTOS).sort().map((f) => path.join(PHOTOS, f));
  await page.setInputFiles('[data-testid=photo-input]', files);
  const caps = ['that beach sunset', 'the picnic we planned for weeks', 'late night drives', 'top of the world'];
  for (let i = 0; i < caps.length; i++) await page.fill(`[aria-label="Caption for photo ${i + 1}"]`, caps[i]);
  await wait(900);
  await shot('02-builder-memories', 'builder');
  await page.click('[data-testid=continue]');
  await page.click('#letter');
  await page.type('#letter', 'Happy birthday, you wonderful human. Today is all yours.', { delay: 28 * pace });
  await wait(700);
  await page.click('[data-testid=continue]');
  await wait(1500);
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: true });
  const launch = async (opts) => {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    return { ctx, page, errors };
  };
  const shots = {};

  // 1) Gallery stills, 360x600 CSS px at DPR 2.5 = 900x1500
  {
    const { ctx, page, errors } = await launch({ viewport: { width: 360, height: 600 }, deviceScaleFactor: 2.5 });
    const shot = async (file) => {
      const p = path.join(out, 'gallery', `${file}.png`);
      await page.screenshot({ path: p });
      shots[file] = p;
    };
    await builderRun(page, { shot, pace: 0.4 });
    await recipientRun(page, { shot, pace: 1 });
    await ctx.close();
    if (errors.length) console.log('gallery errors', errors);
  }

  // 2) Demo video: CDP screencast frames (real rendering) at 720x1280, encoded later by ffmpeg
  for (const [name, fn] of [['builder', builderRun], ['recipient', recipientRun]]) {
    const { ctx, page, errors } = await launch({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 });
    const dir = path.join(out, 'video', name);
    fs.mkdirSync(dir, { recursive: true });
    const cdp = await ctx.newCDPSession(page);
    const frames = [];
    cdp.on('Page.screencastFrame', async (f) => {
      const file = path.join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
      fs.writeFileSync(file, Buffer.from(f.data, 'base64'));
      frames.push({ file, t: f.metadata.timestamp });
      cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
    });
    // Start on a neutral page so the recording begins at the first real frame of the template
    await page.goto('about:blank');
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 720, maxHeight: 1280, everyNthFrame: 1 });
    await fn(page, { shot: async () => {}, pace: name === 'builder' ? 0.55 : 1 });
    await cdp.send('Page.stopScreencast');
    await page.waitForTimeout(300);
    // ffconcat list with real per-frame durations (skip the about:blank lead-in)
    const real = frames.slice(2);
    const lines = ['ffconcat version 1.0'];
    real.forEach((fr, i) => {
      const dur = i + 1 < real.length ? Math.max(0.001, real[i + 1].t - fr.t) : 0.5;
      lines.push(`file '${path.basename(fr.file)}'`, `duration ${dur.toFixed(4)}`);
    });
    lines.push(`file '${path.basename(real[real.length - 1].file)}'`);
    fs.writeFileSync(path.join(dir, 'frames.ffconcat'), lines.join('\n') + '\n');
    await ctx.close();
    console.log(name, 'frames', real.length, 'seconds', (real[real.length - 1].t - real[0].t).toFixed(1));
    if (errors.length) console.log(name, 'errors', errors);
  }
  await browser.close();
  console.log(JSON.stringify({ shots: Object.keys(shots) }, null, 1));
})();
