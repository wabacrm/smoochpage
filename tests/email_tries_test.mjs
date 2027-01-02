// The admin email list shows one line per email, however many tries it took.
import assert from 'node:assert/strict'
import {groupTries} from '../src/admin/emailTries.ts'
const row=(id,at,status,more={})=>({id,recipient_email:'a@example.com',subject:'Welcome',template_type:'welcome_user',status,created_at:at,...more})
const read=logs=>groupTries(logs).map(g=>`${g.last.id}:${g.last.status}:${g.tries}`)
assert.deepEqual(read([row('c',900,'failed'),row('b',600,'failed'),row('a',500,'failed')]),['c:failed:3'])
assert.deepEqual(read([row('c',900,'sent'),row('b',600,'failed')]),['c:sent:2'],'tries before it went out belong to it')
assert.deepEqual(read([row('b',900,'sent'),row('a',600,'sent')]),['b:sent:1','a:sent:1'],'two that were both sent are never hidden as one')
assert.deepEqual(read([row('b',900,'failed'),row('x',700,'failed',{recipient_email:'b@example.com'}),row('a',600,'failed')]),['b:failed:2','x:failed:1'])
assert.deepEqual(read([row('b',9000,'failed'),row('a',600,'failed')]),['b:failed:1','a:failed:1'],'hours apart is another email')
console.log('Email tries: all passed')
