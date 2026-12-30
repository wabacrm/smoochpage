import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {build} from 'vite'
import {defaults,splitLetter} from '../src/special/khat/model.ts'
import {createSound} from '../src/utils/sfx.ts'
import {haptic} from '../src/utils/haptics.ts'

function save(data){
  return JSON.parse(execFileSync('php',['-r',`
    require 'public/api/lib/card_payload.php';
    $value=json_decode(stream_get_contents(STDIN),true);
    echo json_encode(sanitizeCardPayloadWithCallback($value,function($status,$message,$code){
      exit(json_encode(['error'=>$code]));
    }));
  `],{input:JSON.stringify(data)}))
}
test('preserves the handwriting and custom digits',()=>{
  const thanks={...defaults,pin:'0012',letter:'A'.repeat(900)}
  assert.deepEqual(save({k:'thanks',thanks}).thanks,thanks)
  assert.deepEqual(splitLetter('one\n\ntwo'),['one','two'])
  assert.equal(splitLetter(thanks.letter).join(''),thanks.letter)
})
test('keeps the promised year and heading, and repairs a bad year',()=>{
  const clean=save({k:'thanks',thanks:{...defaults,year:2031,title:'Before I forget'}}).thanks
  assert.equal(clean.year,2031)
  assert.equal(clean.title,'Before I forget')
  assert.equal(save({k:'thanks',thanks:{...defaults,year:'<b>'}}).thanks.year,new Date().getUTCFullYear()+1)
})
test('rejects invalid photos and codes',()=>{
  assert.equal(save({k:'thanks',thanks:{...defaults,pin:'12'}}).error,'invalid_khat_pin')
  assert.equal(save({k:'thanks',thanks:{...defaults,photos:['blob:local']}}).error,'invalid_khat_photo')
})
test('legacy cards retain their original shape',()=>{
  assert.equal(save({k:'thanks'}).thanks,undefined)
  assert.equal(save({k:'sorry',thanks:defaults}).thanks,undefined)
})
test('feedback degrades without browser APIs',()=>{
  const engine=createSound()
  assert.equal(engine.toggle(),false)
  engine.play('paper')
  engine.close()
  haptic('wax')
})
// Compile the actual TSX without starting a server or touching the production build.
const result=await build({configFile:false,logLevel:'error',oxc:{jsx:{runtime:'automatic'}},
  build:{ssr:true,write:false,minify:false,rolldownOptions:{input:'src/special/khat/Pages.tsx'}}})
const {code}=result.output.find(o=>o.isEntry)
const {Pages}=await import('data:text/javascript;base64,'+Buffer.from(
  code.replace(/(["'])react(\/jsx-runtime)?\1/g,(_,q,sub)=>q+import.meta.resolve('react'+(sub||''))+q)
).toString('base64'))
const labels=['Dear Chiku','favourite thing','A few moments I kept','Lemon ink','For '+defaults.year,'MY FAVOURITE','Will you still','Open final note']
labels.forEach((label,i)=>test('sheet '+(i+1),()=>{
  const html=renderToStaticMarkup(createElement(Pages,{data:defaults,page:i+1}))
  assert.ok(html.includes(label))
  assert.equal(html.includes('Next page'),i<6)
  if(i===3)assert.equal(html.match(/aria-expanded/g).length,6)
  if(i===4)for(const wish of defaults.wishes)assert.ok(html.includes(wish))
}))
