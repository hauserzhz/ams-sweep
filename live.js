;(()=>{
 const box=document.getElementById('live')
 if(location.protocol==='file:'){
 box.innerHTML='<a href="http://127.0.0.1:18766/" data-label>Open live dashboard ↗</a>  <span data-label>Offline view shows history only. Run node panel.mjs.</span>'
 ui.labels(box)
 return
 }
 box.innerHTML=`<style>
 #live{background:#12293d;color:#f4fcff;border:none}
 #live .head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
 #live .head strong{color:#63e4c6}
 #live button{width:auto;padding:2px 12px;margin:0;background:transparent;border-color:#456177}
 #live section{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border-color:#375267;gap:18px}
 #live small{color:#adc4d5;font-size:13px}
 #live b{font-size:18px;overflow-wrap:anywhere}
 #live .ok{color:#65e1bd}#live .warn{color:#ffcb83}
 #live footer{line-height:1.8;overflow-wrap:anywhere}
 @media(max-width:900px){#live section{grid-template-columns:1fr 1fr}}
 </style><div class=head><strong data-label>Live status</strong><small id=sample data-label>Sampling...</small><button style="margin-left:auto" data-label>Refresh</button></div><section></section><footer></footer>`
 ui.labels(box)
 const grid=box.querySelector('section'),stamp=box.querySelector('#sample'),btn=box.querySelector('button'),note=box.querySelector('footer')
 function metric(label,value,cls=''){
 const cell=document.createElement('div'),n=document.createElement('small'),v=document.createElement('b')
 ui.bind(n,label);ui.bind(v,value);v.className=cls;cell.append(n,v);grid.append(cell)
 }
 let timer
 async function update(){
 if(btn.disabled)return
 clearTimeout(timer);btn.disabled=true
 try{
 const r=await fetch('/live',{cache:'no-store',signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error()
 const x=await r.json()
 grid.replaceChildren()
 ui.bind(stamp,()=> 'Linux '+new Date(x.time).toLocaleTimeString('en-GB')+' / '+(x.remote?ui.t('SSH online · Virtuoso {0} processes',x.virtuoso):ui.t('SSH unavailable or not configured')))
 metric('Active tool',x.tool)
 metric('Virtuoso Bridge Lite',x.bridge,x.bridge==='Connected'?'ok':'warn')
 metric('Spectre processes',x.spectre===null?'—':x.spectre?()=>ui.t('{0} running',x.spectre):'Idle',x.spectre?'ok':'')
 metric('Round / block limit',x.round)
 metric('AMS concurrent points / limit',x.parallel)
 metric('VM CPU',x.remote?x.cpu+'%':'—')
 metric('VM memory',x.remote?x.mem+' / '+x.total+' GiB':'—')
 metric('AMS batch memory / limit',(x.memory??'—')+' / '+x.limit+' GiB')
 ui.bind(note,()=>ui.t('Activity')+'  '+ui.status(x.operation)+(x.job?' · '+ui.t('Batch')+' '+x.job:'')+' · AMS CPU '+(x.cores??'—')+' / '+x.quota+' '+ui.t('cores'))
 ui.bind(note,'Status reflects processes at sample time. Bridge connection checks are excluded. Short commands may finish between samples.','title')
 }catch{grid.replaceChildren();ui.bind(stamp,'Update failed. Check the local server.');ui.bind(note,'No live data')}
 finally{btn.disabled=false;timer=setTimeout(update,10000)}
 }
 btn.onclick=update;update()
})()
