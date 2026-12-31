import './support/ts-resolve.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const { stage } = await import('../src/utils/funnel.ts');
import fs from 'node:fs';

test('First-party stages never include draft data and respect privacy signals and recipient routes', () => {
  const original = ['window','navigator','fetch'].map(k => [k,Object.getOwnPropertyDescriptor(globalThis,k)]);
  const calls=[];
  try {
    const frame = {location:{pathname:'/create/abc',hash:'#private',search:'?edit=secret'}};
    globalThis.window=frame;
    frame.top=frame;
    const privacy={};
    Object.defineProperty(globalThis,'navigator',{configurable:true,value:privacy});
    globalThis.fetch=(url, options)=>{calls.push([url,options]);return Promise.resolve();};
    stage('preview_started');
    assert.equal(calls[0][0],'/api/funnel.php');
    assert.equal(calls[0][1].referrerPolicy,'no-referrer');
    assert.equal(calls[0][1].credentials,'omit');
    assert.deepEqual(JSON.parse(calls[0][1].body),{event:'preview_started'});
    globalThis.fetch=()=>{throw new Error('blocked by privacy extension');};
    assert.doesNotThrow(()=>stage('begin_checkout'));
    globalThis.fetch=()=>{calls.push('unexpected');return Promise.resolve();};
    privacy.doNotTrack='1';stage('published');
    privacy.doNotTrack='0';privacy.globalPrivacyControl=true;stage('published');
    privacy.globalPrivacyControl=false;
    frame.top={};stage('login_completed');
    frame.top=frame;
    for (const pathname of ['/bday/', '/account', '/admin','/auth','/love/','/create/abc/private']){
      frame.location.pathname=pathname;
      stage('published');
    }
    assert.equal(calls.length,1);
  } finally {
    for(const [key,descriptor] of original){
      if(descriptor) Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  }
});

test('Each registered creator gates publishing before sending a card with inline authentication or guest payment',()=>{
  const builders=fs.readdirSync('src/templates',{recursive:true}).filter(f=>f.endsWith('Builder.tsx'));
  assert.ok(builders.length>=21);
  for (const file of builders){
    const code=fs.readFileSync('src/templates/'+file,'utf8');
    if(file==='midnightbday/MidnightBdayBuilder.tsx'){
      assert.match(code,/guest-template-checkout\.php\?action=create_order/);
      assert.match(code,/guest-template-checkout\.php\?action=verify_payment/);
      assert.ok(code.includes('!vData?.verified'));
      continue;
    }
    const gate=code.indexOf('if (!user)');
    assert.ok(gate>=0 && gate < code.indexOf('saveCardAndBuildShareUrl('),file);
    if(file==='newyear3d/NewYear3DBuilder.tsx'){
      assert.match(code,/if \(!user\)\s*\{\s*setGuestCard\(payload\);\s*return;/);
      assert.match(code,/<GuestCheckout card=\{guestCard\} price=\{priceInr\}/);
      const checkout=fs.readFileSync('src/templates/newyear3d/GuestCheckout.tsx','utf8');
      assert.ok(checkout.includes("request<Order>('create_order'"));
      assert.ok(checkout.includes("('verify_payment', receipt)"));
      assert.ok(checkout.indexOf('!result.verified')>0 && checkout.indexOf('!result.verified')<checkout.indexOf('onPublished(location.origin'));
    } else assert.match(code,/<MohitAuthModal/,file);
    assert.doesNotMatch(code,/navigate\(authPath/,file);
  }
});

test('Each registered template keeps only its own structured data on server open and unlock', async () => {
  const { fetchCardFromServer, unlockCardOnServer, decodePayload } = await import('../src/utils/codec.ts');
  const original = globalThis.fetch;
  try {
    const builders = fs.readdirSync('src/templates',{recursive:true}).filter(f=>f.endsWith('Builder.tsx'));
    for (const file of builders) {
      const key=file.split('/')[0];
      const block={title:'Fixture',photos:[{caption:'Guest'}]};
      const card={k:key,t:'Example',f:'Sender',m:'Sample',pc:'1234',[key]:block,extra:{private:true}};
      let locked=false;
      globalThis.fetch=async()=>Response.json({ok:true,card,locked,unlocked:!locked});
      const opened=await fetchCardFromServer('abc12345',key);
      assert.deepEqual(opened[key],block,key);
      assert.equal(opened.extra,undefined);
      assert.equal(opened.pc,undefined);
      locked=true;
      assert.equal((await fetchCardFromServer('abc12345',key))[key],undefined);
      locked=false;
      assert.deepEqual((await unlockCardOnServer('abc12345','1234',key)).card[key],block);
      assert.equal(decodePayload('#m='+Buffer.from(JSON.stringify(card)).toString('base64'),key)[key],undefined);
    }
  } finally { globalThis.fetch=original; }
});
