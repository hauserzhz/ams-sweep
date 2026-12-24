import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {compile,evaluate,wave} from '../calculator.mjs'
import {measureBatch,loadSpec} from '../measure.mjs'
import {measuredValue,objective} from '../optimizer.mjs'

const out=wave([0,1,4],[0,2,0])
const run=(measurements,signals={out},params={})=>evaluate(compile({measurements}),new Map(Object.entries(signals)),params)
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,actual+' vs '+expected)
test('nonuniform samples, measured endpoints, nested SKILL-style and comma expressions',()=>{
  const {values:v,errors}=run({
    gain:'avgV / VAR("supply")',avgV:'average(VT("/out"))',area:'integ(out)',
    partial:'integ(out 0.5 2.5)',rmsV:'rms(out)',pp:'peakToPeak(clip(out,0.5,2.5))',
    at:'value(getData("out" ?result "tran") 2.5)',x:'last(xval(out))',slope:'ymax(deriv(out))',integral:'last(iinteg(out))',p:'average(out*IT("/V1/PLUS"))',
    last:'ymax(clip(out 1 nil)) + ymin(out)',num:'-2**2 + 500m + 2^3^2'
  },{out,'V1:PLUS':out},{supply:'2k'})
  assert.deepEqual(Object.keys(errors),[])
  near(v.x,4);near(v.slope,2);near(v.integral,4)
  near(v.avgV,1);near(v.gain,.0005);near(v.area,4);near(v.partial,3)
  near(v.rmsV,Math.sqrt(2));near(v.pp,1);near(v.at,1);near(v.p,2);near(v.last,2);near(v.num,508.5)
})
test('cross interpolates, handles negative ordinal and an absent edge',()=>{
  const {values,errors}=run({
    rise:'cross(out 1 1 "rising" nil nil)',fall:'cross(out,1,-1,falling)',
    width:'fall-rise',missing:'cross(out 3 1 "either")',bad:'missing+1'
  })
  near(values.rise,.5);near(values.fall,2.5);near(values.width,2)
  assert.ok(errors.missing&&errors.bad)
})
test('AC complex division, phase unwrapping, dB and negative argument',()=>{
  const z=wave([1,3],[-1,-1],[1,-1],'ac')
  const {values,errors}=run({
    mag:'first(mag(VF("/z")))',gain:'last(dB20(ac_z/ac_z))',
    unwrap:'last(phaseDegUnwrapped(ac_z))',angle:'last(phase(ac_z))',
    x:'cross(imag(ac_z) -0.5 1 "falling" nil nil)'
  },{ac_z:z})
  assert.deepEqual(Object.keys(errors),[])
  near(values.mag,Math.SQRT2);near(values.gain,0);near(values.unwrap,225)
  near(values.angle,-135);near(values.x,2.5)
})
test('single metric failures do not contaminate other columns',()=>{
  const {values,errors}=run({a:'b',b:'a',zero:'1/0',oops:'average(nope)',raw:'out',
    bounds:'value(out 10)',axes:'integ(out * other)',ok:'ymax(out)'},{out,other:wave([0,2,4],[0,1,0])})
  assert.equal(Object.keys(errors).length,7)
  assert.equal(values.ok,2)
  for(const s of ['eval("1")','constructor("return 1")','process.exit()','out[0]','sqrt(3,4)','average(out','1;2'])
    assert.throws(()=>compile({measurements:{a:s}}))
  assert.throws(()=>wave([0,0],[0,1]))
})
function temp(t){
  fs.mkdirSync('jobs',{recursive:true})
  const dir=fs.mkdtempSync(path.resolve('jobs','ams-measure-'))
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
  return dir
}
test('SmartAnaSim PSF ASCII to full CSV and report, mixed AC and transient axes',async t=>{
  const dir=temp(t),raw=path.join(dir,'00','netlist.scs.raw')
  fs.mkdirSync(raw,{recursive:true})
  fs.writeFileSync(path.join(raw,'tran.tran'),'HEADER\nSWEEP\n"time" "s"\nTRACE\n"out" "V"\nVALUE\n"time" 0\n"out" 0\n"time" 1\n"out" 2\n"time" 4\n"out" 0\nEND\n')
  fs.writeFileSync(path.join(raw,'ac.ac'),'HEADER\nSWEEP\n"freq" "Hz"\nTRACE\n"vout" "V"\nVALUE\n"freq" 1000\n"vout" (1 0)\n"freq" 10000\n"vout" (0 -0.5)\nEND\n')
  execFileSync(process.platform==='win32'?'python':'python3',['vendor/sas/scripts/spectre/spectre_psf_parse.py','--work-dir',dir,'--format','csv','--out-dir',dir+'/csv'])
  const spec=loadSpec('examples/rc/measurements.json')
  spec.measurements.avg='average(out)'
  const result=await measureBatch(dir,spec)
  assert.equal(result.failed,0,JSON.stringify(result))
  near(measuredValue(result,'00','BW_Hz'),1000+9000*3/(20*Math.log10(2)))
  near(measuredValue(result,'00','avg'),1)
  assert.ok(fs.existsSync(dir+'/measurements.csv'))
  const before=fs.readFileSync(dir+'/results.json','utf8')
  const preview=await measureBatch(dir,{measurements:{broken:'ymax(fake)'}},{persist:false})
  assert.equal(preview.failed,1)
  assert.throws(()=>measuredValue(preview,'00','broken'))
  assert.equal(fs.readFileSync(dir+'/results.json','utf8'),before)
  assert.equal(objective({signal:'avg',reduce:'measurement',direction:'max',target:1,gain:.01}).signal,'avg')
})
test('recover sweep parameters beyond the HarnessAMS preview limit',async t=>{
  const dir=temp(t)
  fs.mkdirSync(dir+'/csv')
  fs.writeFileSync(dir+'/csv/psf_index.json',JSON.stringify({points:[{point:'500',status:'success'}]}))
  fs.writeFileSync(dir+'/sweep_config.json',JSON.stringify({parameters:{v:Array.from({length:501},(_,k)=>k)}}))
  fs.writeFileSync(dir+'/csv/500_psf.csv','point,signal,index,sweep_value,re,im\n500,x,0,0,1,\n500,x,2,1,2,\n')
  const report=await measureBatch(dir,{measurements:{s:'VAR("v")',gap:'average(x)'}})
  assert.equal(report.rows[0].values.s,500)
  assert.match(report.rows[0].errors.gap,/Missing/)
})
