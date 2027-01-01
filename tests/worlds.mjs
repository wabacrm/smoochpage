import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {anger,phases} from '../src/special/rooftop/phases.ts'
import {newGift} from '../src/special/gifts.ts'
test('all eleven rooftop transitions',()=>{
  assert.deepEqual(phases.map((p,i)=>anger(i,p.count)),[100,92,77,65,49,42,32,23,5,0,0])
  assert.deepEqual([0,1,2,3].map(n=>anger(9,n)),[5,3,1,0])
})
for(const kind of ['sorry','bday'])test(kind+' gift survives PHP roundtrip',()=>{
  const data=newGift(kind)
  const clean=JSON.parse(execFileSync('php',['-r',`
    require 'public/api/lib/card_payload.php';
    echo json_encode(sanitizeCardPayloadWithCallback(json_decode(stream_get_contents(STDIN),true),'jsonError'));
  `],{input:JSON.stringify({k:kind,[kind]:data})}))
  assert.deepEqual(clean[kind],data)
})
import {activities,guests,locationFor,nextStop,reach} from '../src/special/island/activities.ts'
test('all guided island stops reachable with and without road trip',()=>{
  assert.equal(activities.length,23)
  for(const road of [true,false]){
    const done=[]
    for(let i=0;i<(road?23:22);i++){
      const next=nextStop(done,road)
      assert.ok(next>=0&&!done.includes(next))
      // The walkable ground is a circle around the cake; every stop and every guest must sit inside it.
      for(const [x,z] of [locationFor(next),...guests])assert.ok(Math.hypot(x,z)<reach-1)
      done.push(next)
    }
    assert.equal(nextStop(done,road),-1)
    assert.equal(done.includes(21),road)
  }
})
import {modes} from '../src/special/ascii/engine.ts'
import {resolveClientSeoMeta} from '../src/seo/policy.ts'
import {isPrivateOrRecipientPath} from '../src/utils/analytics.ts'
import {existsSync,readFileSync} from 'node:fs'
test('all gallery, recipient, creator and art routes resolve without analytics',()=>{
  const routes=['/special','/special/art','/special/thank-you','/special/create/thank-you','/special/sorry','/special/create/sorry','/special/island','/special/create/island','/special/new-year','/special/create/new-year','/special/pay',...modes.map(([slug])=>'/special/'+slug)]
  assert.equal(routes.length,17)
  for(const route of routes){
    assert.ok(isPrivateOrRecipientPath(route),route)
    assert.ok(!resolveClientSeoMeta(route,[]).title.includes('Not Found'),route)
  }
  const response=execFileSync('php',['-r',`
    require 'public/api/lib/seo.php';
    $m=seoLoadManifest(getcwd().'/dist');
    foreach(json_decode(stream_get_contents(STDIN),true) as $p){
      if(seoResolvePagePayload($p,$m,[])['status']!==200)echo $p;
    }
  `],{input:JSON.stringify(routes)})
  assert.equal(String(response),'')
})
test('every new local asset is included in the production build',()=>{
  for(const path of ['terrace.webp','khat.webp','birthday.webp','portrait.webp','moonlit.mp3','terrace.mp3','island.mp3'])
    assert.ok(existsSync('dist/assets/gift-scenes/'+path),path)
})
test('special pages load one stylesheet, so the build cannot reorder their styles',()=>{
  const files=execFileSync('grep',['-rhE',"^import .*\\.css'",'src/special','--include=*.tsx'],{encoding:'utf8'}).trim().split('\n')
  assert.ok(files.length>5)
  for(const line of files)assert.match(line,/\/all\.css'$/)
})

test('the New Year gift on /special costs what the catalogue charges',()=>{
  const read=f=>readFileSync(f,'utf8'),near=(text,key,re)=>Number(text.slice(text.indexOf(key)).match(re)[1])
  const shelf=near(read('src/special/Shelf.tsx'),"'/create/new-year-2027-3d'",/',(\d+)\]/)
  assert.equal(shelf,near(read('public/api/lib/catalog.php'),"'template_key' => 'newyear3d'",/'price_inr' => (\d+)/))
  assert.equal(shelf,near(read('src/mohit/data/catalog.ts'),"templateKey: 'newyear3d'",/price: (\d+)/))
})
