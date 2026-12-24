import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {compile} from './calculator.mjs'
const execute=promisify(execFile)
let measuring=false
import http from 'node:http'
import {live} from './telemetry.mjs'
import fs from 'node:fs'
import {defaults,load,validate} from './settings.mjs'
process.chdir(import.meta.dirname)
for(const [f,data] of [['batches.js','render([])'],['loop-state.js','']])if(!fs.existsSync(f))fs.writeFileSync(f,data,{flag:'wx'})
console.log('http://127.0.0.1:18766/')
const host='127.0.0.1',port=18766
http.createServer(async(req,res)=>{
 const send=(status,text,type='application/json')=>{
 res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'})
 res.end(text)}
 if(req.headers.host!==host+':'+port)return send(403,'{}')
 const file=req.url.split('?')[0].slice(1)||'dashboard.html'
 try{
 if(file==='live'&&req.method==='GET')return send(200,JSON.stringify(await live()))
 const preview=file.match(/^preview\/(\d{13})$/)
 if(preview){
  if(req.method!=='POST'||req.headers.origin!=='http://'+host+':'+port||req.headers['content-type']!=='application/json')return send(403,'{}')
  if(measuring)throw Error('Another calculation is running. Try again shortly.')
  let body=''
  req.setEncoding('utf8')
  for await(const chunk of req){body+=chunk;if(body.length>24000)throw Error('Expressions too long')}
  const {measurements}=JSON.parse(body)
  compile({measurements})
  measuring=true
  try{
   const {stdout}=await execute(process.execPath,['preview.mjs',preview[1]],{
    env:{...process.env,AMS_PREVIEW:JSON.stringify(measurements)},windowsHide:true,timeout:120000,maxBuffer:16*1024*1024
   })
   return send(200,stdout)
  }catch{throw Error('Calculation failed or timed out. Run the CLI to inspect the data.')}
  finally{measuring=false}
 }
 if(file==='config'){
 if(req.method==='GET')return send(200,JSON.stringify({defaults,current:load()}))
 if(req.method!=='POST'||req.headers.origin!=='http://'+host+':'+port||req.headers['content-type']!=='application/json')return send(403,'{}')
 let body=''
 for await(const chunk of req){body+=chunk;if(body.length>50000)throw Error('Configuration too large')}
 const {current,prior}=JSON.parse(body)
 if(JSON.stringify(load())!==JSON.stringify(prior))throw Error('Settings changed in another window. Reload the page.')
 const s=validate(current)
 fs.writeFileSync('settings.json.tmp',JSON.stringify(s,null,2))
 fs.renameSync('settings.json.tmp','settings.json')
 return send(200,JSON.stringify(s))
 }
 if(req.method!=='GET'||!/^((dashboard\.html|i18n\.js|panel\.js|measure-ui\.js|live\.js|batches\.js|loop-state\.js)|jobs\/\d{13}\/(\d+\.js|status\.json|results\.json|measurements\.json|csv\/\d+_psf\.csv))$/.test(file)||!fs.existsSync(file))return send(404,'{}')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('Content-Type',({'html':'text/html','js':'text/javascript','json':'application/json','csv':'text/csv'})[file.split('.').pop()]+'; charset=utf-8')
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
 }catch(e){send(400,JSON.stringify({error:e.message}))}
}).listen(port,host)
