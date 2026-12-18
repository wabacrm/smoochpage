// Run against local Vite with VITE_E2E_AUTH=1. All backends are intercepted.
// PW_CORE and CHROME may point to local Playwright and Chromium installations.
const {chromium} = require(process.env.PW_CORE || 'playwright-core');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:5273';
const slugs = [...fs.readFileSync('src/mohit/data/catalog.ts','utf8').matchAll(/slug: '([a-z0-9-]+)'/g)].map(m=>m[1]);
const prefix = '/api/template-files.php/tpk_0123456789abcdef/dist/';
const pkg = {slug:'lights-on-birthday',title:'Lights-On Birthday',template_key:'lightsonbirthday',price_inr:49,
 package:{template_id:'lights-on-birthday', entry:prefix+'index.html',thumbnail:{url:prefix+'thumb.webp'}}};
const assetDir = process.env.PACKAGE_DIST || 'template-packages/lights-on-birthday/dist';
const media = '/uploads/tplmedia/0123456789abcdef/tm_0123456789abcdef.webp';
const fakeLogin = `
 emit({ loading:true });
 await new Promise(resolve => setTimeout(resolve,100));
 if (!window.retried) {
   window.retried = true;
   emit({loading:false,user:null});
   throw new Error('Fixture retry');
 }
 const fixture = {id:'fixture',email:'fixture@example.com',name:'Fixture'};
 sessionStorage.setItem('smooch_e2e_token','fixture');
 emit({initialized:true, loading:false,user:fixture});
 return fixture;
`;
const errors=[];
async function run(browser,width) {
 const p=await browser.newPage({viewport:{width,height:width<500?812:900}});
 p.setDefaultTimeout(6500);
 const calls=[],events=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async route=>{
   const req=route.request(), u=new URL(req.url()), path=u.pathname;
   if(u.origin!==base) return route.abort();
   if(path==='/src/lib/auth.ts'){
     const response=await route.fetch();
     const body=(await response.text()).replace('function initAuthListener() {', 'function initAuthListener() { if(!state.initialized) emit({initialized:true,loading:false}); return;')
       .replace(/function loginWith(Email|Google)\([^)]*\) \{/g, m=>m+fakeLogin);
     return route.fulfill({response,body});
   }
   if(path.startsWith(prefix)){
     const file=path.slice(prefix.length);
     assert.match(file,/^[a-zA-Z0-9_./-]+$/);
     assert(!file.includes('..'));
     return route.fulfill({path:assetDir+'/'+file,headers:{'Access-Control-Allow-Origin':'*'}});
   }
   if(!path.startsWith('/api/')) return route.continue();
   if(path==='/api/funnel.php'){
     const msg=req.postDataJSON();
     assert.deepEqual(Object.keys(msg),['event']);
     assert(!req.headers().referer && !req.headers().authorization);
     events.push(msg.event);
   } else if(req.method()==='POST') calls.push(req);
   if(path==='/api/card.php' && req.method()==='GET') return route.fulfill({json:{ok:true,card:{
     k:'myhero',i:'abc12345',t:'Sample Guest',f:'Example Sender',myhero:{theme:'gold',awardLine:'A personalized award',musicTrack:'silent'}
   }}});
   if(path==='/api/templates.php')return route.fulfill({json:{ok:true,templates:p.url().includes(pkg.slug)?[pkg]:[]}});
   return route.fulfill({json:{ok:true,id:'1234abcd',url:media,reviews:[]}});
 });
 async function go(path){
   await p.goto(base+path,{waitUntil:'domcontentloaded'});
   await p.waitForFunction(()=>document.body.innerText.trim().length>25 && !document.querySelector('.m-skeleton-page'));
 }
 async function login(){
   const modal=p.getByRole('dialog',{name:'Sign in'});
   await modal.waitFor();
   assert.equal(calls.length,0);
   await modal.locator('input[type=email]').fill('fixture@example.com');
   await modal.locator('input[type=password]').fill('Secret1234!');
   await modal.locator('[type=submit]').click();
   await modal.getByText('Fixture retry').waitFor();
   await modal.locator('.m-google-btn').click();
   await modal.waitFor({state:'hidden'});
   assert.equal(calls.length,0);
 }
 try {
 if (!process.env.SKIP_MATRIX) {
   for (const slug of slugs) {
     await go('/create/'+slug);
     await p.waitForFunction(()=>document.querySelector('input,textarea,.sp-device'));
     if(await p.getByPlaceholder('e.g. Aditi').count()){
       await p.getByPlaceholder('e.g. Aditi').fill('Sample Guest');
       await p.getByRole('button',{name:'Preview free'}).click();
       await p.frameLocator('iframe[title="Draft Gift Preview"]').locator('body').waitFor();
       assert.equal(await p.locator('iframe[title="Draft Gift Preview"]').evaluate(el=>el.giftPreview.t),'Sample Guest');
     } else {
       await p.locator('.sp-viewport').first().waitFor({state:'attached'});
     }
     const result=await p.evaluate(()=>[location.pathname,!!document.querySelector('[role=dialog]'),document.documentElement.scrollWidth-innerWidth]);
     assert.equal(result[0],'/create/'+slug);
     assert.equal(result[1],false);
     if(result[2]>1) errors.push(slug+' overflow '+result[2]+' at '+width);
   }
   console.log(width,slugs.length,'guest editors',errors);
 }
 await go('/old/');
 await p.locator('#toInput').fill('Classic Guest');
 await p.getByRole('button',{name:'Preview free'}).click();
 const classic=p.locator('iframe[title="Card Live Preview"]');
 await classic.waitFor();
 assert.equal(await classic.evaluate(el=>el.giftPreview.t),'Classic Guest');
 await p.goto(base+'/create/midnight-birthday-bash?edit=abc12345');
 await p.getByRole('dialog',{name:'Sign in'}).waitFor();
 assert.equal(await p.locator('.mbd-builder').count(),0);
 await go('/myhero/#c=abc12345');
 calls.length=0;
 await p.getByText('A personalized award',{exact:true}).waitFor();
 console.log(width,'classic preview, edit gate, recipient passed');
 events.length=0; calls.length=0;
 await go('/templates/birthday-special');
 await p.locator('button').filter({hasText:'Start free'}).first().click();
 await p.waitForURL('**/create/birthday-special');
 const name=p.getByPlaceholder('e.g. Aditi');
 await name.fill('Sample Guest');
 const photo=await p.screenshot({clip:{x:1,y:1,width:40,height:40}});
 await p.locator('input[type=file]').first().setInputFiles({name:'face.png',mimeType:'image/png',buffer:photo});
 await p.locator('.m-uploaded-preview-img').waitFor();
 await p.getByPlaceholder('e.g. Rohan').fill('Example Sender');
 await p.getByRole('button',{name:'Preview free'}).click();
 await p.frameLocator('iframe[title="Draft Gift Preview"]').locator('body').waitFor();
 await p.getByText('Share this',{exact:true}).click();
 await p.getByRole('dialog',{name:'Sign in'}).getByLabel('Close').click();
 assert.equal(calls.length,0);
 await p.getByText('Share this',{exact:true}).click();
 await login();
 await p.getByText('← Edit').click();
 assert.equal(await name.inputValue(),'Sample Guest');
 await p.getByRole('button',{name:'Preview free'}).click();
 await p.getByText('Share this',{exact:true}).click();
 await p.waitForFunction(()=>document.body.innerText.includes('#c='));
 assert.equal(calls[0].postDataJSON().t,'Sample Guest');
 assert.match(calls[0].postDataJSON().p,/^data:image/);
 for(const event of ['view_item','create_started','personalization_started','preview_started','login_prompt','login_completed','published']) assert(events.includes(event),event);
 console.log(width,'free publish after retry passed');
 calls.length=0;
 await p.evaluate(()=>sessionStorage.removeItem('smooch_e2e_token'));
 await go('/demo/midnight-birthday-bash');
 await p.getByText('Try free',{exact:true}).click();
 await p.getByPlaceholder('Recipient name').fill('Sample Guest');
 await p.getByPlaceholder('Your name').fill('Example Sender');
 await p.locator('.mbd-builder header button').last().click();
 await login();
 assert(await p.evaluate(()=>Object.keys(sessionStorage).some(k=>k.startsWith('smooch_tpl_draft_fixture:')&&sessionStorage[k].includes('Sample Guest'))));
 assert.equal(await p.getByPlaceholder('Recipient name').inputValue(),'Sample Guest');
 await p.locator('.mbd-builder header button').last().click();
 await p.waitForTimeout(300);
 assert.equal(calls.length,0);
 assert.match(await p.locator('body').innerText(),/Pay ₹.*securely/);
 console.log(width,'paid editor and checkout passed');
 if(!fs.existsSync(assetDir+'/index.html'))throw new Error('Set PACKAGE_DIST for package acceptance');
 await p.evaluate(()=>sessionStorage.removeItem('smooch_e2e_token'));
 await go('/create/'+pkg.slug);
 const f=p.frameLocator('iframe[title^="Create"]');
 await f.locator('#recipientName').fill('Sample Guest');
 await f.locator('#senderName').fill('Example Sender');
 // Playwright's frame click offsets do not account for the device viewport transform.
 const click=async locator=>{
   await locator.scrollIntoViewIfNeeded();
   const point=await locator.evaluate(el=>{
     const r=el.getBoundingClientRect();
     return [(r.x+r.width/2)/innerWidth,(r.y+r.height/2)/innerHeight];
   });
   const rect=await p.locator('iframe[title^="Create"]').boundingBox();
   await p.mouse.click(rect.x+point[0]*rect.width,rect.y+point[1]*rect.height);
   await p.waitForTimeout(120);
 };
 const next=()=>click(f.getByTestId('continue'));
 await next();
 if(await f.locator('#age').count()) await f.locator('#age').fill('22');
 await next(); await next();
 await click(f.getByText('Yes, add photos')); await next();
 const png=await p.screenshot({clip:{x:1,y:1,width:32,height:32}});
 await f.getByTestId('photo-input').setInputFiles({name:'guest.png',mimeType:'image/png',buffer:png});
 await f.locator('img[src^="data:"]').waitFor();
 await next();
 await f.locator('#letter').fill('This is a private birthday letter for the test.');
 await next();
 await click(f.getByTestId('preview-experience'));
 await click(f.getByLabel('Close preview'));
 await f.getByTestId('finish').press('Enter');
 await login();
 await f.getByTestId('finish').press('Enter');
 await p.getByTestId('package-published').waitFor();
 assert.deepEqual(calls.map(r=>new URL(r.url()).pathname),['/api/template-media.php','/api/card.php']);
 assert.equal(calls[1].postDataJSON().d.photos[0].src,media);
 assert(calls.every(r=>r.headers().authorization==='Bearer fixture'));
 console.log(width,'package photo, preview, login, publish passed');
 } catch(e) {
 console.error(p.url(),(await p.locator('body').innerText()).slice(0,220),errors.slice(0,4));
 if(p.frames()[1]) console.log((await p.frames()[1].locator('body').innerText()).slice(0,250));
 throw e;
 } finally { await p.close(); }
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,args:['--enable-unsafe-swiftshader']});
 try {for (const w of [375,1280]) await run(browser,w); assert.deepEqual(errors,[]);}
 finally {await browser.close();}
})().then(() => {
  console.log('All browser checks passed');
  process.exit(0);
}, e => {
  console.error(e);
  process.exit(1);
});
