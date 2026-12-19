// Run against a local Vite server. Set BASE, CHROME and PW_CORE as needed.
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const assert = require('node:assert/strict');

async function check(browser, desktop) {
  const page = await browser.newPage({
    viewport: desktop ? {width:1280,height:860} : {width:390,height:844},
    hasTouch: !desktop,
  });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const click = name => page.getByRole('button',{name,exact:true}).click();
  await page.goto((process.env.BASE || 'http://127.0.0.1:5173') + '/demo/midnight-birthday-bash',{waitUntil:'domcontentloaded'});
  const root = page.locator('.mbd-root');
  await root.waitFor();
  if (desktop) await click('Desktop');
  await page.locator('.mbd-bow-board').waitFor();
  await page.waitForFunction(() => document.querySelector('.mbd-stage')?.getBoundingClientRect().height > 0);
  await page.locator('.mbd-bow-grip').click({trial:true});
  async function drag(dx,dy) {
    const {x,y,scale} = await page.locator('.mbd-bow-board').evaluate(svg=>{
      const matrix = svg.getScreenCTM();
      const {x,y}=new DOMPoint(98,280).matrixTransform(matrix);
      return {x,y,scale:matrix.a};
    });
    if (desktop) {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+dx*scale,y+dy*scale,{steps:8});
      await page.mouse.up();
    } else {
      const client = await page.context().newCDPSession(page);
      for (const [type,f] of [['touchStart',0],['touchMove',.5],['touchMove',1],['touchEnd',1]]) {
        await client.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx*scale*f,y:y+dy*scale*f}]});
      }
      await client.detach();
    }
  }

  await drag(0,0);
  await page.locator('.mbd-bow-board.retry').waitFor();
  await drag(100,0);
  await page.locator('.mbd-bow-board.retry').waitFor();
  const paused = () => root.locator('audio').evaluate(audio=>audio.paused);
  assert.equal(await paused(),true);
  await drag(desktop ? -43 : 110,desktop ? 68 : -180);
  await page.locator('.mbd-tree').waitFor();
  await page.waitForFunction(()=>document.querySelector('.mbd-root audio').currentTime > 1);
  await click('Sound');
  assert.equal(await paused(),true);
  await click('Muted');
  await page.waitForFunction(()=>!document.querySelector('.mbd-root audio').paused);
  await click('Enter the Midnight Bash');
  await page.locator('.mbd-cake').click();
  await click('Cut a slice');
  await click('Pop the balloons');
  await click('Pop balloon 1');
  await click('Walk down memory lane');
  await click('Open my letter');
  await page.locator('.mbd-env-shell').click();
  await click('Continue');
  await click('Spin the wheel');
  await click('One last surprise');
  await click('Open the door');
  assert.equal(await page.locator('.mbd-doors-wrap video').getAttribute('poster'),null);
  await page.waitForFunction(()=>document.querySelector('.mbd-root video').currentTime > 0);
  assert.equal(await paused(),true);
  await click('Grand Finale');
  await page.waitForFunction(()=>!document.querySelector('.mbd-root audio').paused);
  await page.locator('.mbd-cat-mascot').evaluate(img=>img.decode());
  assert.ok(await root.evaluate(el=>el.scrollWidth <= el.clientWidth));
  await click('Replay Surprise');
  await page.locator('.mbd-bow-board.aim').waitFor();
  assert.equal(await paused(),true);
  assert.equal(await root.locator('audio').evaluate(audio=>audio.currentTime),0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log((desktop?'Mouse':'Touch')+' journey passed');
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME});
  try {
    await check(browser,false);
    await check(browser,true);
  } finally {
    await browser.close();
  }
})();
