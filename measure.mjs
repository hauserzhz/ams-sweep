import fs from 'node:fs'
import path from 'node:path'
import {createInterface} from 'node:readline'
import {compile,evaluate,wave} from './calculator.mjs'

const json=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
export function loadSpec(file){
  const spec=json(file)
  compile(spec)
  return {measurements:spec.measurements}
}

// Only retain referenced signals, even when the netlist saves all currents.
function wantedSignals(formulas){
  const names=new Set(['time','ac_freq','ac_frequency','freq'])
  function visit(node){
    const name=node.ref??node.val
    if(typeof name==='string'){
      const key=name.replace(/^\//,'')
      for(const s of [name,key,key.replaceAll('/','.'),key.replace(/\/([^/]+)$/,':$1').replaceAll('/','.')])
        for(const prefix of ['','ac_','dc_'])names.add(prefix+s)
    }
    node.args?.forEach(visit)
  }
  for(const node of formulas.values())visit(node)
  return names
}
export async function readWaves(file,formulas){
  const wanted=wantedSignals(formulas),raw=new Map(),out=new Map()
  const input=fs.createReadStream(file)
  const lines=createInterface({input,crlfDelay:Infinity})
  let header=true
  for await(const line of lines){
    if(header){
      if(line!=='point,signal,index,sweep_value,re,im')throw Error('Invalid PSF CSV header')
      header=false
      continue
    }
    if(!line)continue
    const parts=line.split(',')
    if(parts.length!==6){
      input.destroy()
      throw Error('Malformed PSF CSV row')
    }
    const [,name,k,t,r,i]=parts
    if(!wanted.has(name))continue
    if(!raw.has(name))raw.set(name,{x:[],r:[],i:i!==''?[]:null})
    const a=raw.get(name)
    if(!k.trim()||+k!==a.x.length||!r.trim()||!!a.i!==(i!==''))a.invalid=true
    a.x.push(t.trim()?+t:NaN)
    a.r.push(+r)
    a.i?.push(+i)
  }
  for(const [name,a] of raw){
    try{
      const domain=name.startsWith('ac_')?'ac':name.startsWith('dc_')?'dc':'tran'
      // The upstream long CSV may reuse the time column for AC in a mixed run.
      const axis=domain==='ac'?(raw.get('ac_freq')??raw.get('ac_frequency')??raw.get('freq')):
        domain==='tran'?raw.get('time'):null
      if(a.invalid||axis?.invalid)throw Error('Missing or inconsistent sample')
      if(domain==='dc'&&raw.has('time'))throw Error('Use a separate DC sweep')
      if(domain==='ac'&&raw.has('time')&&!axis)throw Error('Missing AC axis')
      out.set(name,wave(axis?.r??a.x,a.r,a.i,domain))
    }catch(e){out.set(name,Error(name+': '+e.message))}
  }
  return out
}

export async function measureBatch(dir,spec,{persist=true}={}){
  const formulas=compile(spec)
  const index=json(path.join(dir,'csv/psf_index.json'))
  const status=fs.existsSync(path.join(dir,'status.json'))?json(path.join(dir,'status.json')):{}
  const params=new Map(status.points?.map(p=>[p.point_name,p.params]))
  // HarnessAMS limits its progress preview to 500 points.
  const configFile=path.join(dir,'sweep_config.json')
  if(fs.existsSync(configFile)&&index.points.some(p=>!params.get(p.point))){
    const {combinations}=await import('./sweep.mjs')
    const config=json(configFile)
    let i=0
    for(const row of combinations(config.parameters,config.sweep_mode,2000)){
      const name=String(i++).padStart(2,'0')
      if(!params.get(name))params.set(name,row)
    }
  }
  const rows=[]
  for(const p of index.points){
    const point=p.point
    if(!/^\d+$/.test(point))throw Error('Bad point ID')
    const row={point,params:params.get(point)??{},status:p.status}
    try{
      if(!['success','partial'].includes(p.status))throw Error(p.errors?.join('; ')||'PSF parse failed')
      const waves=await readWaves(path.join(dir,'csv',point+'_psf.csv'),formulas)
      Object.assign(row,evaluate(formulas,waves,row.params))
    }catch(e){
      row.values={}
      row.errors=Object.fromEntries([...formulas.keys()].map(k=>[k,e.message]))
    }
    rows.push(row)
  }
  if(!rows.length)throw Error('Empty PSF index')
  const failed=rows.filter(r=>Object.keys(r.errors).length||r.status!=='success').length
  const report={measurements:spec.measurements,rows,failed}
  if(persist){
    const cols=[...formulas.keys()],keys=[...new Set(rows.flatMap(r=>Object.keys(r.params)))]
    const lines=[['point','status',...keys.map(k=>'param_'+k),...cols,'errors']]
    for(const r of rows)lines.push([r.point,r.status,...keys.map(k=>r.params[k]),...cols.map(k=>r.values[k]),JSON.stringify(r.errors)])
    const csv=lines.map(line=>line.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\n')+'\n'
    for(const [file,content] of [['measurements.csv',csv],['results.json',JSON.stringify(report,null,2)]]){
      const dest=path.join(dir,file)
      fs.writeFileSync(dest+'.'+process.pid,content)
      fs.renameSync(dest+'.'+process.pid,dest)
    }
  }
  return report
}
