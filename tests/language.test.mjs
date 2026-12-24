import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

function dashboard(language,stored,blockStorage=false){
  const buttons=['en','zh-CN'].map(locale=>({
    dataset:{locale},setAttribute(k,v){this[k]=v}
  }))
  const nodes=[]
  const document={
    documentElement:{},
    querySelectorAll:q=>q==='[data-locale]'?buttons:nodes,
    dispatchEvent(){}
  }
  const storage=new Map([['ams-sweep.language',stored]])
  const localStorage={
    getItem:k=>{if(blockStorage)throw Error();return storage.get(k)},
    setItem:(k,v)=>{if(blockStorage)throw Error();storage.set(k,v)}
  }
  const ui=vm.runInNewContext(fs.readFileSync('i18n.js','utf8')+'\nui',{document,Event,navigator:{language},localStorage})
  ui.init()
  return {buttons,ui,document,storage,nodes}
}

test('locale selection respects browser language, explicit choice and blocked storage',()=>{
  const {buttons,ui,storage,document}=dashboard('zh-TW')
  assert.equal(document.documentElement.lang,'zh-CN')
  assert.equal(ui.t('Time (ns)'),'时间 (ns)')
  buttons[0].onclick()
  assert.equal(buttons[0]['aria-pressed'],'true')
  assert.equal(buttons[1]['aria-pressed'],'false')
  assert.equal(dashboard('zh-CN',storage.get('ams-sweep.language')).document.documentElement.lang,'en')
  const blocked=dashboard('fr-FR',undefined,true)
  assert.equal(blocked.document.documentElement.lang,'en')
  blocked.buttons[1].onclick()
  assert.equal(blocked.document.documentElement.lang,'zh-CN')
})

test('translated labels and diagnostics retain values across switches',()=>{
  const {buttons,ui,nodes}=dashboard('en')
  const node={setAttribute(){},value:'cross(VT("/SW") 0.8 1 "rising")'}
  nodes.push(node)
  ui.bind(node,()=>ui.t('{0} points · {1} to review',6,2))
  ui.bind(node,'Gain: Missing signal ac_vout','title')
  buttons[1].onclick()
  assert.equal(node.textContent,'6 个点 · 2 个点需检查')
  assert.equal(node.title,'Gain: 缺少信号 ac_vout')
  buttons[0].onclick()
  assert.equal(node.textContent,'6 points · 2 to review')
  assert.equal(node.title,'Gain: Missing signal ac_vout')
  assert.equal(node.value,'cross(VT("/SW") 0.8 1 "rising")')
})

test('all static labels in the dashboard have a Chinese translation',()=>{
  const {ui}=dashboard('zh')
  for(const file of ['dashboard.html','panel.js','live.js']){
    const src=fs.readFileSync(file,'utf8')
    for(const [,label] of src.matchAll(/data-label>([^<]+)</g))
      assert.notEqual(ui.t(label),label,file+' missing '+label)
  }
})
