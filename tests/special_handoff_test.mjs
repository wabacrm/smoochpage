import test from 'node:test'
import assert from 'node:assert/strict'
import {chromeLink,fullPage,inApp,outcomeOf,pageFields,payLink,phoneOf,readPayLink} from '../src/special/handoff.ts'

test('Instagram’s and Facebook’s own browsers are recognised, and only Android’s get the full payment page',()=>{
  const android='Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36'
  const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0.0.0.0'
  assert.ok(fullPage(android+' Instagram 350.0.0.0.0 Android'))
  assert.ok(inApp(iphone)&&!fullPage(iphone))
  assert.ok(inApp(android+' [FB_IAB/FB4A;FBAV/480.0.0.0;]'))
  assert.ok(!inApp('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'))
  assert.ok(!inApp('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'))
})
test('phone numbers are tidied, optional, and never guessed',()=>{
  for(const s of ['9876543210','98765 43210','+91 98765-43210','09876543210','919876543210'])assert.equal(phoneOf(s),'+919876543210',s)
  assert.equal(phoneOf('  '),'')
  assert.equal(phoneOf('+44 7911 123456'),'+447911123456')
  for(const s of ['12345','5876543210','98765abcde','+91 12345','987654321012'])assert.equal(phoneOf(s),null,s)
})
test('the link to another browser keeps its key after the #',()=>{
  const id='abcdef123456',token='a'.repeat(40),link=payLink('https://smoochpage.store',id,token,'NEW.20')
  assert.equal(new URL(link).pathname+new URL(link).search,'/special/pay')
  assert.deepEqual(readPayLink(new URL(link).hash),{id,token,coupon:'NEW.20'})
  assert.deepEqual(readPayLink('#'+id+'.'+token),{id,token,coupon:''})
  for(const bad of ['','#c='+id,'#'+id+'.short'])assert.equal(readPayLink(bad),null)
  // Android reads everything before the last # as the address.
  const android=chromeLink(link),cut=android.lastIndexOf('#')
  assert.equal('https'+android.slice(6,cut),link)
  assert.equal(android.slice(cut),'#Intent;scheme=https;package=com.android.chrome;end')
})
test('Razorpay’s page gets the server’s order, and a way back',()=>{
  const bill={key_id:'k',amount:9900,currency:'INR',order_id:'order_1',label:'New Year 2027',email:'a@b.in'}
  const f=pageFields(bill,'Aarav','+919876543210','https://smoochpage.store','/special/create/new-year')
  assert.equal(f.callback_url,'https://smoochpage.store/api/special-return.php?page=%2Fspecial%2Fcreate%2Fnew-year')
  assert.equal(f.cancel_url,'https://smoochpage.store/special/create/new-year?payment=cancelled')
  assert.equal(f['prefill[contact]'],'+919876543210')
  assert.ok(!('prefill[contact]' in pageFields(bill,'Aarav','','https://smoochpage.store','/special/pay')))
  assert.equal(outcomeOf('?payment=failed'),'failed')
  assert.equal(outcomeOf('?payment=paid'),null)
})
