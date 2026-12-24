// Measurements are computed from complete local CSV files, independently of plot zoom.
let measurementVersion=0
function downloadResult(name,data,type){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([data],{type}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),10000)
}
function editorSpec(){
  const measurements=Object.create(null)
  for(const line of $('formulas').value.split('\n')){
    if(!line.trim())continue
    const match=line.match(/^\s*([A-Za-z_]\w*)\s*=\s*(.+)$/)
    if(!match)throw Error('Expected Name = expression')
    if(Object.hasOwn(measurements,match[1]))throw Error('Duplicate metric '+match[1])
    measurements[match[1]]=match[2].trim()
  }
  if(!Object.keys(measurements).length)throw Error('Enter at least one metric')
  return {measurements}
}
async function showMeasurements(j){
  const version=++measurementVersion
  const enabled=j.waves.length>0&&location.protocol==='http:'
  $('measure').hidden=!enabled
  if(!enabled)return
  const state=$('measureState'),box=$('resultBox'),edit=$('formulas'),calc=$('recalc')
  function message(text,error=false){
    ui.bind(state,text)
    state.className=error?'bad':''
  }
  box.replaceChildren()
  $('rowHint').hidden=$('resultSave').hidden=true
  $('formulaBox').open=false
  edit.value=''
  edit.disabled=calc.disabled=true
  message('Loading...')
  function display(report,preview){
    const rows=[...report.rows],cols=Object.keys(report.measurements)
    const params=[...new Set(rows.flatMap(r=>Object.keys(r.params)))]
    const headers=['Point',...cols,...params.map(k=>'Parameter '+k),'PSF']
    const data=r=>[r.point,...cols.map(k=>r.values[k]),...params.map(k=>r.params[k]),r.status]
    const counts=()=>rows.length===1?ui.t('1 point · {0} to review',report.failed):ui.t('{0} points · {1} to review',rows.length,report.failed)
    message(()=>ui.t(preview?'Preview':'Saved results')+' · '+counts(),!!report.failed)
    $('rowHint').hidden=$('resultSave').hidden=false
    $('resultSave').onclick=()=>{
      const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"'
      const lines=[[...headers,'errors'],...rows.map(r=>[...data(r),JSON.stringify(r.errors)])]
      downloadResult('measurements-'+j.id+'.csv','\uFEFF'+lines.map(a=>a.map(quote).join(',')).join('\n'),'text/csv')
    }
    let column=-1,dir=1
    function paint(){
      const t=el('table',''),head=t.insertRow()
      headers.forEach((h,i)=>{
        const th=translated('th',()=>{
          const label=i===0?ui.t('Point'):i>cols.length&&i<headers.length-1?ui.t('Parameter')+' '+params[i-cols.length-1]:h
          return label+(column===i?(dir===1?' ↑':' ↓'):'')
        })
        th.onclick=()=>{
          dir=column===i?-dir:1;column=i
          const entries=rows.map(r=>[data(r)[i],r])
          entries.sort(([a],[b])=>a==null?+(b!=null):b==null?-1:dir*(typeof a==='number'&&typeof b==='number'?a-b:String(a).localeCompare(String(b),undefined,{numeric:true})))
          rows.splice(0,rows.length,...entries.map(x=>x[1]))
          paint()
        }
        head.append(th)
      })
      for(const r of rows){
        const tr=t.insertRow()
        tr.onclick=()=>{if(j.waves.some(w=>w.point===r.point)){$('pt').value=r.point;load()}}
        data(r).forEach((v,i)=>{
          const err=i>0&&i<=cols.length?r.errors[cols[i-1]]:null
          const td=tr.insertCell()
          if(err||i===headers.length-1)ui.bind(td,err||String(v??'—'))
          else td.textContent=typeof v==='number'?Number(v.toPrecision(7)):v??'—'
          if(err||i===headers.length-1&&v!=='success')td.className='bad'
          if(err)ui.bind(td,err,'title');else if(i!==headers.length-1)td.title=String(v??'')
        })
      }
      box.replaceChildren(t)
    }
    paint()
  }
  async function get(name){
    const response=await fetch('jobs/'+j.id+'/'+name+'.json')
    if(response.status===404)return null
    if(!response.ok)throw Error('Cannot read '+name)
    return response.json()
  }
  try{
    const report=await get('results')
    const spec=report||await get('measurements')
    if(version!==measurementVersion)return
    edit.value=spec?Object.entries(spec.measurements).map(([n,s])=>n+' = '+s).join('\n'):''
    edit.placeholder='Vavg = average(VT("/vout"))\nVpp = peakToPeak(vout)'
    if(report)display(report,false)
    else{message('No measurements yet');$('formulaBox').open=true}
  }catch(e){if(version===measurementVersion)message(e.message,true)}
  if(version!==measurementVersion)return
  edit.disabled=calc.disabled=false
  edit.oninput=()=>message('Edited · showing previous results')
  $('resetSpec').onclick=()=>showMeasurements(j)
  $('specSave').onclick=()=>{
    try{downloadResult('measurements.json',JSON.stringify(editorSpec(),null,2),'application/json')}
    catch(e){message(e.message,true)}
  }
  calc.onclick=async()=>{
    try{
      const body=JSON.stringify(editorSpec())
      edit.disabled=calc.disabled=true
      message('Computing from full data...')
      const response=await fetch('/preview/'+j.id,{method:'POST',headers:{'Content-Type':'application/json'},body})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||'Calculation failed')
      if(version===measurementVersion)display(result,true)
    }catch(e){if(version===measurementVersion)message(e.message+' · results unchanged',true)}
    finally{if(version===measurementVersion)edit.disabled=calc.disabled=false}
  }
}
