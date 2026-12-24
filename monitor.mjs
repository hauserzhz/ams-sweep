import fs from 'node:fs'
import {execFileSync,spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
process.chdir(import.meta.dirname)
for(const d of ['jobs','loops'])fs.mkdirSync(d,{recursive:true})
const ids=()=>fs.readdirSync('jobs').filter(i=>/^\d{13}$/.test(i)&&fs.existsSync('jobs/'+i+'/.batch_job.json')).sort().reverse()
function read(f){try{return JSON.parse(fs.readFileSync(f))}catch{return null}}
function write(f,x){let tmp=f+'.'+process.pid;fs.writeFileSync(tmp,x);fs.renameSync(tmp,f)}
function all(){
 return ids().map(id=>{
 const d='jobs/'+id+'/',s=read(d+'status.json')||{},job=read(d+'.batch_job.json'),w=read(d+'monitor.json')
 return {id,project:job.project,state:s.state||'pending',total:s.total,done:s.completed,ok:s.succeeded,failed:s.failed,points:s.points,params:read(d+'sweep_config.json')?.parameters,watch:w,waves:read(d+'waves.json')||[]}
 })
}
function publish(){write('batches.js','render('+JSON.stringify(all())+')')}
async function extract(id){
 const d='jobs/'+id+'/',index=read(d+'csv/psf_index.json'),out=[]
 for(const p of index?.points||[]){
 if(!/^\d+$/.test(p.point))continue
 const file=d+'csv/'+p.point+'_psf.csv'
 if(!fs.existsSync(file))continue
 const map=Object.create(null),step=Math.max(1,Math.ceil(fs.statSync(file).size/6000000))
 let last
 for await(const line of createInterface({input:fs.createReadStream(file),crlfDelay:Infinity})){
 const [,name,i,t,re,im]=line.split(',')
 if(!name||!t?.trim()||!re?.trim()||!Number.isFinite(+t)||!Number.isFinite(+re))continue
 const a=map[name]??=[]
 if(last&&last[0]!==name&&last[2]%step)map[last[0]].push(last[1])
 const xy=[+t,im?Math.hypot(+re,+im):+re]
 if(+i%step===0)a.push(xy)
 last=[name,xy,+i]
 }
 if(last&&last[2]%step)map[last[0]].push(last[1])
 write(d+p.point+'.js','wave('+JSON.stringify(id)+','+JSON.stringify(p.point)+','+JSON.stringify(map)+')')
 out.push({point:p.point,status:p.status,count:Object.keys(map).length,step})
 }
 write(d+'waves.json',JSON.stringify(out))
 return out
}
function launch(id){
 const log=fs.openSync('jobs/'+id+'/monitor.log','a')
 const child=spawn(process.execPath,['monitor.mjs','watch',id],{detached:true,windowsHide:true,stdio:['ignore',log,log]})
 child.unref();fs.closeSync(log)
}
const [cmd,id]=process.argv.slice(2)
if(cmd==='approvals'){
 const list=[]
 for(const id of fs.readdirSync('loops').filter(i=>/^\d{13}$/.test(i))){
 const d='loops/'+id+'/',s=read(d+'state.json')
 if(s?.stage!=='Awaiting approval'||fs.existsSync(d+'STOP'))continue
 const r=read(d+'request-'+s.limit+'.json')
 if(r&&!fs.existsSync(d+'approved-'+s.limit)&&!fs.existsSync(d+'notified-'+s.limit))list.push(r)
 }
 console.log(JSON.stringify(list))
}else if(cmd==='notified'&&/^\d{13}$/.test(id)&&/^\d+$/.test(process.argv[4])){
 write('loops/'+id+'/notified-'+process.argv[4],new Date().toISOString())
}else if(cmd==='build'){
 for(const i of ids())await extract(i)
 publish()
}else if(cmd==='pending'){
 console.log(JSON.stringify(all().filter(b=>b.watch?.notify&&!fs.existsSync('jobs/'+b.id+'/reported')).map(({id,state,ok,total,failed,watch,waves})=>({id,state,ok,total,failed,watch,files:waves.length}))))
}else if(cmd==='ack'&&ids().includes(id)){
 write('jobs/'+id+'/reported',new Date().toISOString())
}else if(cmd==='recover'){
 for(const b of all())if(b.watch&&!b.watch.notify&&Date.now()-b.watch.time>240000)launch(b.id)
}else if(ids().includes(id)){
 const d='jobs/'+id+'/'
 function mark(stage,notify=false){write(d+'monitor.json',JSON.stringify({stage,notify,time:Date.now(),pid:process.pid}));publish()}
 if(cmd==='launch'){mark('Waiting for monitor');launch(id)}
 if(cmd==='watch'){
 const timing={poll:2.5,normal:12}
 let failures=0
 const run=c=>execFileSync(process.execPath,['run.mjs',c,id],{windowsHide:true,timeout:205000,stdio:'inherit'})
 while(true){
 try{
 mark('Syncing')
 try{run('status')}catch(e){if(!['failed','partial'].includes(read(d+'status.json')?.state))throw e}
 const s=read(d+'status.json')
 if(['failed','partial'].includes(s.state)){mark('Simulation error',true);break}
 if(s.state==='completed'){
 mark('Fetching waveforms')
 run('fetch')
 const waves=await extract(id)
 mark(waves.length===s.total&&waves.every(p=>p.status==='success'&&p.count)?'Waveforms ready':'Incomplete parse',true)
 break
 }
 failures=0;mark('Monitoring')
 }catch(e){console.error(e.message);if(++failures>=5){mark('Sync failed. Check logs.',true);break}mark('Connection retry '+failures)}
 await new Promise(r=>setTimeout(r,failures?30000:read(d+'.batch_job.json')?.project.startsWith('loops/')?timing.poll*1000:timing.normal*1000))
 }
 }
}else throw Error('Invalid job')
