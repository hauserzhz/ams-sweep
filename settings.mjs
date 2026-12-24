import fs from 'node:fs'
export const defaults={engine:'ams_runner',block:10,flat:5,hours:2,parallel:2,cores:4,memory:8,swap:1,threads:1,points:256,timeout:600}
export function validate(s){
 const out={}
 for(const key of Object.keys(defaults)){
  const v=s[key]
  if(key==='engine'){
   if(!['ams_runner','virtuoso_bridge_lite'].includes(v))throw Error('Invalid engine')
  }else if(!Number.isFinite(v)||v<0||(v===0&&key!=='swap')||
    (!['hours','memory','swap'].includes(key)&&!Number.isSafeInteger(v)))throw Error('Invalid '+key)
  out[key]=v
 }
 if(out.points>2000||out.threads>out.cores)throw Error('Check points (max 2000) / threads <= cores')
 return out
}
export function load(){
 const f=new URL('./settings.json',import.meta.url)
 return fs.existsSync(f)?validate(JSON.parse(fs.readFileSync(f))):{...defaults}
}
export const host=process.env.AMS_HOST||''
export const base=process.env.AMS_ROOT||''
export function remote(){
 if(!/^[A-Za-z0-9_][A-Za-z0-9_.@-]*$/.test(host)||!/^\/[a-zA-Z0-9_.\/-]+$/.test(base)||base.split('/').slice(1).some(x=>['','.','..'].includes(x)))throw Error('Set AMS_HOST and AMS_ROOT (absolute Linux path without spaces or trailing slash)')
 return {host,base}
}
