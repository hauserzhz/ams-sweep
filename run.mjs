#!/usr/bin/env node
import fs from 'node:fs'
import {measureBatch,loadSpec} from './measure.mjs'
import os from 'node:os'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import * as ha from './vendor/ha/src/core/batch.js'
import {materialize,combinations,check} from './sweep.mjs'
import {load,validate,remote,host,base} from './settings.mjs'
const [cmd,arg,...args]=process.argv.slice(2)
const project=path.resolve(arg||'.')
const caller=process.cwd()
process.chdir(import.meta.dirname)
const exec=(bin,...a)=>execFileSync(bin,a,{encoding:'utf8',timeout:180000,windowsHide:true,maxBuffer:8e6})
const opts=['-o','BatchMode=yes','-o','ConnectTimeout=8']
const ssh=c=>exec('ssh',...opts,remote().host,c)
const copy=(...a)=>exec('scp',...opts,'-q',...a)
const save=(f,v)=>fs.writeFileSync(f,JSON.stringify(v,null,2))
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'))
const monitor=(...a)=>exec(process.execPath,'monitor.mjs',...a)
async function automatic(dir){
 if(!fs.existsSync(dir+'/measurements.json'))return
 const report=await measureBatch(dir,loadSpec(dir+'/measurements.json'))
 console.log('Measurements:',report.rows.length,'points,',report.failed,'with issues')
}
async function demo(dir,config){
 const csv=dir+'/csv'
 fs.mkdirSync(csv)
 const points=[]
 for(const params of combinations(config.parameters,config.sweep_mode,load().points)){
  const {supply,rtop,rbot}=params
  check([supply,rtop,rbot].every(Number.isFinite)&&rtop>0&&rbot>0,'Use examples/divider for the analytic demo')
  const id=String(points.length).padStart(2,'0')
  const v=supply*rbot/(rtop+rbot)
  const rows=Array.from({length:101},(_,i)=>[id,'vout',i,i*1e-8,v,''].join(','))
  fs.writeFileSync(csv+'/'+id+'_psf.csv','point,signal,index,sweep_value,re,im\n'+rows.join('\n')+'\n')
  points.push({point_name:id,params,status:'success',vout:v})
 }
 save(csv+'/psf_index.json',{points:points.map(p=>({point:p.point_name,status:'success'}))})
 save(dir+'/status.json',{state:'completed',total:points.length,completed:points.length,succeeded:points.length,failed:0,points})
 ha.writeJob(dir,{project:'DEMO · analytic divider',engine:'demo'})
 await automatic(dir)
 monitor('build')
}
async function main(){
 if(!cmd||['help','--help'].includes(cmd)){
  console.log('node run.mjs check|plan|submit DIR | demo examples/divider | measure ID [measurements.json] | deploy | doctor | status|wait|fetch ID | maestro SESSION LIB CELL')
  return
 }
 if(cmd==='measure'){
  check(/^\d{13}$/.test(arg)&&args.length<=1,'measure ID [measurements.json]')
  const dir='jobs/'+arg
  const spec=loadSpec(args.length?path.resolve(caller,args[0]):dir+'/measurements.json')
  const report=await measureBatch(dir,spec)
  console.log(JSON.stringify(report,null,2))
  if(report.failed)process.exitCode=1
  return
 }
 if(cmd==='doctor'){
  console.log(ssh('set -e; hostname; python3 -V; for x in spectre systemd-run taskset flock; do command -v "$x"; done; systemd-run --user --scope --quiet true; test -f '+remote().base+'/scripts/spectre/spectre_sweep_worker.py'))
  return
 }
 if(cmd==='deploy'){
  remote()
  ssh('set -e; umask 077; mkdir -p '+base+'; test ! -e '+base+'/scripts && test ! -e '+base+'/assets')
  const staging=fs.mkdtempSync(path.join(os.tmpdir(),'ams-deploy-'))
  try{
   for(const f of ['scripts/common/common_sweep_engine.py','scripts/common/common_workspace.py','scripts/spectre/spectre_sweep_worker.py','scripts/spectre/spectre_psf_parse.py','assets/numfallback.py','LICENSE']){
    fs.mkdirSync(path.dirname(staging+'/'+f),{recursive:true})
    fs.copyFileSync('vendor/sas/'+f,staging+'/'+f)
   }
   copy('-r',staging+'/scripts',staging+'/assets',staging+'/LICENSE',host+':'+base+'/')
  }finally{fs.rmSync(staging,{recursive:true,force:true})}
  console.log('Worker uploaded. Run doctor.')
  return
 }
 if(cmd==='maestro'){
  check(load().engine==='virtuoso_bridge_lite'&&args.length===2&&arg,'Select Virtuoso Bridge Lite and specify session, library, cell')
  execFileSync(process.env.AMS_BRIDGE_PYTHON||'python',['maestro-run.py',arg,...args],{stdio:'inherit'})
  return
 }
 if(['check','plan','submit','demo'].includes(cmd)){
  check(arg,'Project directory required')
  const rel=path.relative(process.cwd(),project).split(path.sep).join('/')
  const loop=/^loops\/\d{13}\/r\d+$/.test(rel)
  const settings=loop?validate(read(project+'/settings.json')):load()
  if(cmd==='submit'){
   check(settings.engine==='ams_runner','Select AMS Runner')
   remote()
  }
  const preview=['plan','check'].includes(cmd)
  const id=String(Date.now()),dir=preview?fs.mkdtempSync(path.join(os.tmpdir(),'ams-check-')):'jobs/'+id
  if(!preview){fs.mkdirSync('jobs',{recursive:true});fs.mkdirSync(dir)}
  let result
  try{result=await materialize(dir,project,settings)}
  finally{if(preview)fs.rmSync(dir,{recursive:true,force:true})}
  const {count,config,warnings}=result
  if(preview){
   console.log(JSON.stringify({count,warnings,...(cmd==='plan'?{points:[...combinations(config.parameters,config.sweep_mode,settings.points)]}:{})},null,2))
   return
  }
  console.log(id,count,'points',warnings)
  if(cmd==='demo'){
   check(fs.readFileSync('examples/divider/template.scs','utf8').replaceAll('\r','')===result.template,'Analytic demo only supports the bundled divider')
   await demo(dir,config);return}
  const remoteDir=base+'/'+id
  fs.copyFileSync('queue.sh',dir+'/queue.sh')
  ha.writeJob(dir,{remoteDir,scheduler:'ssh',host,project:loop?rel:path.basename(project),engine:settings.engine})
  if(loop)fs.writeFileSync(project+'/job',id,{flag:'wx'})
  ssh('umask 077; mkdir '+remoteDir)
  copy(...['template.scs','sweep_config.json','settings.json','queue.sh'].map(f=>dir+'/'+f),host+':'+remoteDir+'/')
  console.log(ssh(ha.buildSshCommand({remoteDir,python:'/bin/bash',workerPath:remoteDir+'/queue.sh',workerArgs:[base+'/scripts/spectre/spectre_sweep_worker.py']})))
  monitor('launch',id)
  return
 }
 check(['status','wait','fetch'].includes(cmd)&&/^\d{13}$/.test(arg),'Unknown command or invalid ID')
 const dir='jobs/'+arg,job=ha.readJob(dir),remoteDir=base+'/'+arg
 if(job?.engine==='demo'){console.log(JSON.stringify(read(dir+'/status.json')));return}
 remote()
 check(job?.remoteDir===remoteDir&&job.host===host,'Unknown job or different server')
 let p
 do{
  p=ha.parsePollOutput(ssh(ha.pollCommand({remoteDir,scheduler:'ssh'})))
  save(dir+'/status.json',p)
  console.log(arg,p.state,p.completed,p.total,p.failed,p.errlog_tail||'')
  if(ha.TERMINAL_POLL_STATES.has(p.state)||cmd!=='wait')break
  await new Promise(r=>setTimeout(r,10000))
 }while(true)
 if(cmd==='fetch'){
  check(p.state==='completed'&&!p.failed,'Not completed')
  console.log(ssh('cd '+remoteDir+' && python3 ../scripts/spectre/spectre_psf_parse.py --work-dir . --out-dir csv --format csv'))
  copy('-r',host+':'+remoteDir+'/csv',dir+'/')
  await automatic(dir)
 }
 if(p.state==='failed'||p.state==='partial')process.exitCode=1
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
