import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {load,remote,host,base} from './settings.mjs'
function exec(bin,args,input){
 return new Promise((resolve,reject)=>{
 const c=execFile(bin,args,{windowsHide:true,timeout:11000},(e,s)=>e&&!s.includes('"status": "error"')?reject(e):resolve(s))
 c.stdin.on('error',()=>{});c.stdin.end(input)
 })
}
const read=f=>{try{return JSON.parse(fs.readFileSync(f))}catch{return null}}
const ids=d=>fs.existsSync(d)?fs.readdirSync(d).filter(i=>/^\d{13}$/.test(i)):[]
async function bridge(){
 if(!process.env.AMS_BRIDGE_CLI)return {busy:false,status:'Not configured'}
 let busy=null
 try{busy=/virtuoso-bridge.exe/i.test(await exec('tasklist.exe',['/fi','IMAGENAME eq virtuoso-bridge.exe','/nh']))}catch{}
 try{
 const port=Number(fs.readFileSync(os.homedir()+'/.virtuoso-bridge/.env','utf8').match(/^VB_LOCAL_PORT=(\d+)/m)?.[1])
 if(port&&!await new Promise(resolve=>{
 const sock=net.connect(port,'127.0.0.1')
 const done=ok=>{sock.destroy();resolve(ok)}
 sock.once('connect',()=>done(true)).once('error',()=>done(false)).setTimeout(1000,()=>done(false))
 }))return {busy,status:'Local port disconnected'}
 }catch{}
 try{
 const s=await exec(process.env.AMS_BRIDGE_CLI,['eval','getVersion()'])
 const r=JSON.parse(s.slice(s.indexOf('{')))
 return {busy,status:r.status==='success'?'Connected':/refused/i.test(s)?'Connection refused':'No response'}
 }catch{return {busy,status:'Probe failed'}}
}
export function describe(remote,br,loops,local,cfg){
 const tasks=remote?.tasks||{},running=Object.keys(tasks)
 const active=loops.find(s=>s?.alive)
 const id=running[0]||local?.id||active?.history.at(-1)?.job
 const t=tasks[id],settings=read('jobs/'+id+'/settings.json')||cfg
 const params=t?.params?.length?t.params:Object.keys(read('jobs/'+id+'/sweep_config.json')?.parameters||{})
 const tools=[]
 if(t||active||local)tools.push('AMS Runner')
 if(br.busy)tools.push('Bridge Lite CLI')
 if(remote?.maestro)tools.push('Maestro')
 if(remote?.other)tools.push('Other Spectre')
 const n=remote?remote.maestro+remote.other+Object.values(tasks).reduce((s,x)=>s+x.procs,0):null
 return {time:Date.now(),tool:tools.join(' + ')||(remote&&br.busy!==null?'No jobs detected':'Partial status'),bridge:br.status,remote:!!remote,virtuoso:remote?.virtuoso,spectre:n,
 round:active?active.history.length+' / '+active.limit:'—',
 operation:t?(t.procs?'Simulating':'Starting or finishing')+(params.length?' · '+params.join(', '):''):active?.stage||local?.stage||(br.busy?'Bridge command active':n?'External simulation':remote?'Idle':'SSH Probe failed'),
 job:id,parallel:(t?(t.running??t.procs):remote?0:'—')+' / '+(t?.parallel||settings.parallel),
 cpu:remote?.cpu,mem:remote?.mem,total:remote?.total,cores:t?.coresUsed,memory:t?.memoryUsed,quota:settings.cores,limit:settings.memory}
}
async function sample(){
 const [r,b]=await Promise.all([!host||!base?null:exec('ssh',['-T','-o','BatchMode=yes','-o','ConnectTimeout=5',remote().host,'python3 - '+base],fs.readFileSync('telemetry.py')).then(s=>JSON.parse(s.trim().split('\n').at(-1))).catch(()=>null),bridge()])
 const loops=ids('loops').reverse().map(id=>{
 const s=read('loops/'+id+'/state.json')
 if(!s||!Array.isArray(s.history))return null
 try{const pid=Number(fs.readFileSync('loops/'+id+'/started-'+(s.limit-s.block),'utf8'));if(pid>0){process.kill(pid,0);s.alive=true}}catch{}
 return s
 })
 const local=ids('jobs').reverse().map(id=>({id,...read('jobs/'+id+'/monitor.json')})).find(m=>!m.notify&&Date.now()-m.time<240000&&m.pid)
 const summary=describe(r,b,loops,local,load())
 if(!host&&!base&&!local&&!loops.some(x=>x?.alive)&&!b.busy){
  summary.tool='Local viewer'
  summary.operation='No remote server configured'
 }
 return summary
}
let last,pending
export function live(){
 if(last&&Date.now()-last.time<4000)return last
 return pending??=sample().then(x=>last=x).finally(()=>pending=null)
}
