import {loadSpec} from './measure.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {runPreCheck,DEFAULT_CHECK_PARAMS} from './vendor/sas/src/precheck.js'

export function check(ok,why){if(!ok)throw Error(why)}
export function plan(parameters,mode='cross_product',limit=256){
 check(parameters && typeof parameters==='object'&&!Array.isArray(parameters),'Expected parameters object')
 const keys=Object.keys(parameters)
 check(keys.length && ['cross_product','zip'].includes(mode),'Empty parameters or invalid sweep_mode')
 let count=1
 for(const k of keys){
  const arr=parameters[k]
  check(/^[A-Za-z_]\w*$/.test(k)&&!Object.hasOwn(Object.prototype,k),'Invalid name: '+k)
  check(Array.isArray(arr)&&arr.length,'Empty values: '+k)
  for(const x of arr)check(Number.isFinite(x)||(typeof x==='string'&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+|[TGMKkmunpfazy])?$/.test(x)),'Expected numeric Spectre literal for '+k)
  if(mode==='zip'){
   count=arr.length
   check(count===parameters[keys[0]].length,'zip requires equal lengths')
  }else count*=arr.length
  check(count<=limit,'Sweep exceeds point budget '+limit)
 }
 return {keys,count,mode}
}
export function* combinations(params,mode,limit){
 const spec=plan(params,mode,limit)
 for(let i=0;i<spec.count;i++){
  let j=i
  const row={}
  for(const k of [...spec.keys].reverse()){
   const a=params[k]
   row[k]=a[mode==='zip'?i:j%a.length]
   j=Math.floor(j/a.length)
  }
  yield row
 }
}
export async function prepare(project,settings){
 const parametersFile=path.join(project,'sweep_config.json')
 const src=JSON.parse(fs.readFileSync(parametersFile,'utf8').replace(/^\uFEFF/,''))
 const {keys,count,mode}=plan(src.parameters,src.sweep_mode,settings.points)
 const template=fs.readFileSync(path.join(project,'template.scs'),'utf8').replace(/^\uFEFF/,'').replaceAll('\r\n','\n')
 const tokens=new Set([...template.matchAll(/@@(\w+)@@/g)].map(x=>x[1]))
 check(tokens.size===keys.length&&keys.every(k=>tokens.has(k))&&!template.replace(/@@\w+@@/g,'').includes('@@'),'Template placeholders and parameters differ')
 const config={parameters:src.parameters,sweep_mode:mode,netlist_template:'template.scs',output_format:'psfascii',max_parallel:settings.parallel,timeout_per_point:settings.timeout,spectre_cmd:'spectre',spectre_args:['++aps','+mt='+settings.threads]}
 const file=path.join(project,'measurements.json')
 const spec=fs.existsSync(file)?loadSpec(file):null
 return {template,config,count,spec}
}
export async function materialize(dir,project,settings){
 const result=await prepare(project,settings)
 fs.mkdirSync(dir,{recursive:true})
 for(const [f,text] of [['template.scs',result.template],['sweep_config.json',JSON.stringify(result.config,null,2)],['settings.json',JSON.stringify(settings,null,2)]])
  fs.writeFileSync(path.join(dir,f),text,{flag:'wx'})
 if(result.spec)fs.writeFileSync(path.join(dir,'measurements.json'),JSON.stringify(result.spec,null,2),{flag:'wx'})
 const pc=await runPreCheck(path.resolve(dir),DEFAULT_CHECK_PARAMS)
 check(pc.ok,pc.errors.join('\n'))
 return {...result,warnings:pc.warnings}
}
