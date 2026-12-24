import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {plan,combinations,prepare} from '../sweep.mjs'
import {defaults,validate} from '../settings.mjs'
import {approval,stopReason,metric} from '../optimizer.mjs'
const cli=(...args)=>JSON.parse(execFileSync(process.execPath,['run.mjs',...args],{encoding:'utf8'}))
test('CLI precheck and plan for every example',()=>{
 for(const [name,n] of [['rc',6],['divider',6],['rc-paired',3]]){
  const dir='examples/'+name
  assert.equal(cli('check',dir).count,n)
  assert.equal(cli('plan',dir).points.length,n)
 }
})
test('ordered grid / paired values',()=>{
 const x={a:[1,2],b:['5n','6n']}
 assert.deepEqual([...combinations(x,'cross_product')],[{a:1,b:'5n'},{a:1,b:'6n'},{a:2,b:'5n'},{a:2,b:'6n'}])
 assert.deepEqual([...combinations(x,'zip')],[{a:1,b:'5n'},{a:2,b:'6n'}])
 assert.throws(()=>plan(x,'cross_product',3))
 assert.throws(()=>plan({...x,a:[1]},'zip'))
 assert.throws(()=>plan({v:['1\ninclude "other"']}))
 assert.throws(()=>validate({...defaults,engine:'unknown'}))
})
test('module-independent metrics and parameter mismatch',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ams-case-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 fs.writeFileSync(dir+'/template.scs','parameters w=@@w@@')
 fs.writeFileSync(dir+'/sweep_config.json',JSON.stringify({parameters:{r:[2]}}))
 await assert.rejects(prepare(dir,defaults),/placeholders/)
 const f=dir+'/a.csv'
 fs.writeFileSync(f,'point,signal,index,sweep_value,re,im\n00,gain,0,1,3,4\n00,gain,1,2,1,\n')
 assert.equal(await metric(f,{signal:'gain',reduce:'mean'}),3)
 await assert.rejects(metric(f,{signal:'unknown',reduce:'max'}))
})
test('stop and approval gates',()=>{
 const o={direction:'min',target:1,gain:0.1}
 const h=[{value:3},{value:2.99},{value:2.95}]
 assert.match(stopReason(h,o,2,5),/Insufficient/)
 assert.match(stopReason([{value:.9}],o,2,5),/Target/)
 const s={stage:'Awaiting approval',history:h,limit:3}
 assert.equal(approval(s,3,3),6)
 assert.throws(()=>approval(s,6,3))
})
test('UI script parses',()=>{
 new Function(fs.readFileSync('dashboard.html','utf8').split('<script>')[1].split('</script>')[0])
})
