import fs from 'node:fs'
import {check} from './sweep.mjs'
import {createInterface} from 'node:readline'
export function objective(o){
 check(['max','min'].includes(o?.direction)&&Number.isFinite(o.target)&&Number.isFinite(o.gain)&&o.gain>0,'Set direction, target and positive gain in objective.json')
 check(['first','last','min','max','mean','custom','measurement'].includes(o.reduce)&&
 (o.reduce==='custom'||typeof o.signal==='string'),'Choose a reduction and signal')
 return o
}
export async function metric(csv,o){
 let n=0,v
 for await(const line of createInterface({input:fs.createReadStream(csv)})){
  const [,name,,,re,im]=line.split(',')
  if(name!==o.signal)continue
  const x=im?Math.hypot(+re,+im):+re
  check(re?.trim()&&Number.isFinite(x),'Invalid sample')
  n++
  if(n===1||o.reduce==='last')v=x
  else if(o.reduce==='mean')v+=(x-v)/n
  else if(o.reduce==='min')v=Math.min(x,v)
  else if(o.reduce==='max')v=Math.max(x,v)
 }
 check(n>0,'Missing signal '+o.signal)
 return v
}
export function measuredValue(report,point,signal){
 const row=report.rows.find(r=>r.point===point)
 check(row?.status==='success'&&Number.isFinite(row?.values[signal]),row?.errors[signal]||'Missing or incomplete measurement')
 return row.values[signal]
}
export function stopReason(history,o,flat,count){
 const sign=o.direction==='max'?1:-1
 let best=-Infinity,streak=0
 for(const h of history){
  check(Number.isFinite(h.value),'Invalid metric')
  const score=h.value*sign
  if(score>=sign*o.target)return 'Target reached'
  streak=score-best<o.gain-1e-12?streak+1:0
  best=Math.max(best,score)
  if(streak>=flat)return 'Insufficient improvement'
 }
 return history.length>=count?'No candidates left':''
}
export function approval(s,from,block){
 check(s.stage==='Awaiting approval'&&s.limit===from&&from>0&&from%block===0&&s.history.length===from,'Wrong approval boundary')
 return from+block
}
