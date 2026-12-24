let refreshTimer,seconds=10
function scheduleRefresh(){
 clearInterval(refreshTimer)
 refreshTimer=setInterval(refresh,seconds*1000)
 ui.bind(document.getElementById('period'),()=>ui.t('Refresh every {0} seconds',seconds))
}
;(async()=>{
 const root=document.getElementById('settings')
 root.innerHTML=`<style>
 #settings{margin-bottom:18px}#settings article{padding:17px 21px}
 #settings form{margin:18px 0 0}#settings button{display:inline-block;width:auto;margin:0;padding:7px 15px;text-align:center}
 #settings .primary{background:#006e64;color:white;border-color:#006e64}
 #settings h3{font-size:14px;margin:16px 0 8px}#settings small{line-height:1.6}
 #settings label{font-size:13px;color:#43596b;align-content:start;display:grid;gap:7px}
 #settings input{font:16px Consolas;padding:10px;width:100%;min-width:0;border:1px solid #bccdd9;border-radius:7px;color:#142f46}
 #settings input:focus{outline:2px solid #008274}
 #settings .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:18px;background:#f4f8fa;padding:18px;border-radius:10px}
 #settings .row{gap:10px}#summary{flex:1;min-width:200px}#message{color:#006e64}#settings p{line-height:1.7;color:#596b7d}
 </style><article><div class=row><strong data-label>Simulation settings</strong><span id=summary></span><button id=toggle class=primary data-label>Edit settings</button></div>
 <form hidden><div class=row role=group data-aria aria-label="Simulation engine"><button type=button data-engine=ams_runner>AMS Runner</button><button type=button data-engine=virtuoso_bridge_lite>Virtuoso Bridge Lite</button></div><p id=engineHint></p><div id=amsFields><p data-label>Define sweep variables and ranges in the project configuration. These settings apply to new jobs only.</p><div id=groups></div><p id=tip data-label>All points in a batch share its resource limits. The server may impose lower limits.</p></div>
 <div class=row><button class=primary type=submit data-label>Save settings</button><button type=button id=undo data-label>Undo changes</button><button type=button id=reset data-label>Restore defaults</button><span id=message></span></div></form></article>`
 ui.labels(root)
 const el=s=>root.querySelector(s),form=el('form'),msg=el('#message')
 if(location.protocol==='file:'){
 ui.bind(el('#summary'),'Opening HTML directly is read-only. To edit, run node panel.mjs.')
 el('#toggle').onclick=()=>window.open('http://127.0.0.1:18766/')
 ui.bind(el('#toggle'),'Open local dashboard ↗')
 return
 }
 const groups=[
 ['Optimization and approval',[
 ['block','Rounds per approval','One batch counts as one round. Approve another block to continue after this limit.'],
 ['flat','Convergence patience','Stop after this many consecutive rounds below the minimum improvement set in the objective.'],
 ['hours','Hours per block','Includes queue and analysis time. Expiry stops new submissions. Submitted jobs may continue.']]],
 ['Compute resources',[
 ['parallel','Parallel simulations','Maximum number of points running at once. Additional points wait in the queue.'],
 ['cores','CPU cores','Logical CPU limit for the entire batch, subject to server quotas.'],
 ['memory','Memory limit (GiB)','Shared by all points. Exceeding this limit may terminate simulations.'],
 ['swap','Swap limit (GiB)','Additional disk-backed memory. Enter 0 to disable swap. Frequent swapping slows simulations.'],
 ['threads','Threads per point','Threads per Spectre point. Multiply by parallel simulations to estimate total demand.']]],
 ['Batches and timeouts',[
 ['points','Points per batch','Maximum combinations including queued points. Larger batches are rejected.'],
 ['timeout','Point timeout (seconds)','Base runtime limit. License waits may extend it. A final timeout terminates that point.']]]
 ]
 let saved,defaults
 const fields={}
 function message(text,bad=false){ui.bind(msg,text);msg.style.color=bad?'#ad361e':'#006e64'}
 let engine
 function choose(value){
 engine=value
 const ams=value==='ams_runner'
 for(const b of root.querySelectorAll('[data-engine]')){
 const selected=b.dataset.engine===value
 b.setAttribute('aria-pressed',String(selected))
 b.classList.toggle('primary',selected)
 }
 ui.bind(el('#engineHint'),ams?'Run Spectre sweeps and optimization. View results here.':'Use Bridge to run a Maestro session. View results in Virtuoso and manage resources, sweeps and concurrency in Maestro itself. Saving does not connect or launch a simulation.')
 el('#amsFields').hidden=!ams
 for(const f of Object.values(fields))f.disabled=!ams
 }
 for(const b of root.querySelectorAll('[data-engine]'))b.onclick=()=>{choose(b.dataset.engine);message('Save settings to apply')}
 function fill(s){choose(s.engine);for(const k in fields)fields[k].value=s[k]}
 function summary(){
 ui.bind(el('#summary'),()=>saved.engine==='virtuoso_bridge_lite'?ui.t('Selected Virtuoso Bridge Lite · Maestro'):
   ui.t('AMS Runner · {0} rounds per approval · {1} parallel · {2} cores / {3} GiB',saved.block,saved.parallel,saved.cores,saved.memory))
 seconds=10;scheduleRefresh()
 }
 try{
 const config=await (await fetch('/config')).json()
 if(config.error)throw Error(config.error)
 saved=config.current;defaults=config.defaults
 for(const [name,items] of groups){
 const h=document.createElement('h3'),grid=document.createElement('div')
 ui.bind(h,name);grid.className='fields';el('#groups').append(h,grid)
 for(const [key,label,help] of items){
 const wrap=document.createElement('label'),input=document.createElement('input'),note=document.createElement('small')
 wrap.append(ui.bind(document.createElement('span'),label));ui.bind(note,help);input.name=key;input.type='number'
 input.step=['hours','memory','swap'].includes(key)?'any':'1'
 input.min=input.step==='1'?'1':'0';input.required=true
 input.oninput=()=>message('Unsaved changes');wrap.append(input,note);grid.append(wrap);fields[key]=input
 }
 }
 fill(saved);summary()
 el('#toggle').onclick=()=>{form.hidden=!form.hidden;ui.bind(el('#toggle'),form.hidden?'Edit settings':'Hide settings')}
 el('#undo').onclick=()=>{fill(saved);message('Changes discarded')}
 el('#reset').onclick=()=>{fill(defaults);message('Defaults loaded. Save settings to apply.')}
 form.onsubmit=async e=>{
 e.preventDefault()
 try{
 const current={...saved,engine};if(engine==='ams_runner')for(const [k,v] of Object.entries(fields))current[k]=v.valueAsNumber
 const r=await fetch('/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({current,prior:saved})})
 const s=await r.json();if(!r.ok)throw Error(s.error)
 saved=s;summary();message('Settings saved for new jobs. No simulation started.')
 }catch(err){message(err.message,true)}
 }
 }catch(err){ui.bind(el('#summary'),err.message)}
})()
