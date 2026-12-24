// Restricted Calculator-style expression grammar. No JS/SKILL execution.
const scale={T:1e12,G:1e9,M:1e6,meg:1e6,K:1e3,k:1e3,m:1e-3,u:1e-6,n:1e-9,p:1e-12,f:1e-15,a:1e-18,z:1e-21,y:1e-24}
const priority=new Map([['+',1],['-',1],['*',2],['/',2],['**',4],['^',4]])
const arity={
  vt:1,it:1,vf:1,if:1,vs:1,is:1,getdata:[1,3],v:[1,3],i:[1,3],var:1,
  abs:1,mag:1,real:1,imag:1,db20:1,db10:1,phase:1,phasedeg:1,phasedegunwrapped:1,
  sqrt:1,log10:1,ln:1,exp:1,sqr:1,pow:2,clip:3,value:2,cross:[2,3,4,5,6],
  average:1,avg:1,integ:[1,3],rms:1,deriv:1,xval:1,iinteg:1,ymin:1,ymax:1,peaktopeak:1,first:1,last:1
}
function need(ok,msg){if(!ok)throw Error(msg)}
function finite(n){need(Number.isFinite(n),'Expected finite real value');return n}

function parse(text){
  need(typeof text==='string'&&text.length<=2048,'Expected formula up to 2048 characters')
  const rx=/\s+|"(?:[^"\\]|\\.)*"|(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+|meg|[TGMKkmunpfazy])?|\??[a-zA-Z_]\w*|\*\*|[-+*/^(),]/gy
  const tokens=[]
  for(let i=0;i<text.length;){
    const m=rx.exec(text)
    need(m,'Invalid character at '+(i+1))
    if(m[0].trim())tokens.push({s:m[0],pos:i})
    i=rx.lastIndex
  }
  need(tokens.length<=512,'Formula too long')
  let at=0
  const peek=()=>tokens[at]?.s
  function close(){need(peek()===')','Expected )');at++}
  function expr(min=0,inCall=false){
    const t=tokens[at++]?.s
    need(t,'Missing operand')
    let node
    if(t==='('){node=expr();close()}
    else if(t==='+'||t==='-')node={op:t,args:[{val:0},expr(3,inCall)]}
    else if(t[0]==='"')node={val:JSON.parse(t)}
    else if(/^[.\d]/.test(t)){
      const suffix=t.match(/meg$|[a-zA-Z]$/)?.[0]
      node={val:finite(suffix?Number(t.slice(0,-suffix.length))*scale[suffix]:Number(t))}
    }else{
      need(/^[a-zA-Z_?]/.test(t),'Unexpected '+t)
      if(peek()!=='(')node={ref:t}
      else{
        const fn=t.toLowerCase(),args=[]
        need(Object.hasOwn(arity,fn),'Unsupported function '+t)
        at++
        while(peek()!==')'){
          if(args.length){
            if(peek()===',')at++
            else need(tokens[at]&&tokens[at].pos>tokens[at-1].pos+tokens[at-1].s.length,'Expected separator')
          }
          args.push(expr(0,arity[fn]!==1))
        }
        close()
        need([].concat(arity[fn]).includes(args.length),'Wrong argument count for '+t)
        node={fn,args}
      }
    }
    while(priority.get(peek())>=min){
      // Calculator uses whitespace before an attached sign for a negative argument.
      if(inCall&&['+','-'].includes(peek())&&tokens[at].pos>tokens[at-1].pos+tokens[at-1].s.length&&
        tokens[at+1]?.pos===tokens[at].pos+1)break
      const op=tokens[at++].s,p=priority.get(op)
      node={op,args:[node,expr(p+(p===4?0:1),inCall)]}
    }
    return node
  }
  const ast=expr()
  need(at===tokens.length,'Unexpected '+peek())
  return ast
}

export function compile(config){
  const m=config?.measurements
  need(m&&typeof m==='object'&&!Array.isArray(m)&&Object.keys(m).length>0&&Object.keys(m).length<=64,'Expected 1–64 measurements')
  const formulas=new Map()
  for(const [name,s] of Object.entries(m)){
    need(/^[A-Za-z_]\w{0,63}$/.test(name)&&!Object.hasOwn(Object.prototype,name),'Invalid metric '+name)
    try{formulas.set(name,parse(s))}catch(e){throw Error(name+': '+e.message)}
  }
  return formulas
}

// Vectors retain their independent variable and optional imaginary part.
export function wave(x,r,i=null,domain=''){
  need(x.length&&x.length===r.length&&(!i||i.length===x.length),'Invalid waveform length')
  for(let k=0;k<x.length;k++){
    finite(x[k]);finite(r[k]);if(i)finite(i[k])
    need(!k||x[k]>x[k-1],'Axis must be strictly increasing')
  }
  return {x,r,i,domain}
}
const vec=v=>v?.x!==undefined
function realWave(a){need(vec(a)&&!a.i,'Expected real waveform');return a}
function binary(op,a,b){
  if(!vec(a))finite(a)
  if(!vec(b))finite(b)
  const w=vec(a)?a:b
  if(vec(a)&&vec(b))need(a.domain===b.domain&&a.x.length===b.x.length&&
    (a.x===b.x||a.x.every((v,k)=>v===b.x[k])),'Axes differ, align waveforms first')
  const n=vec(w)?w.x.length:1
  const r=new Float64Array(n),i=a.i||b.i?new Float64Array(n):null
  for(let k=0;k<n;k++){
    const u=a.r?.[k]??a,v=a.i?.[k]??0,s=b.r?.[k]??b,t=b.i?.[k]??0
    switch(op){
      case '+': r[k]=u+s;if(i)i[k]=v+t;break
      case '-': r[k]=u-s;if(i)i[k]=v-t;break
      case '*': r[k]=u*s-v*t;if(i)i[k]=u*t+v*s;break
      case '/': {
        const d=s*s+t*t
        need(d!==0,'Division by zero')
        r[k]=i?(u*s+v*t)/d:u/s
        if(i)i[k]=(v*s-u*t)/d
        break
      }
      default:need(!i,'Real powers only');r[k]=u**s
    }
    finite(r[k]);if(i)finite(i[k])
  }
  return vec(w)?{x:w.x,r,i,domain:w.domain}:r[0]
}
function transform(fn,w){
  let correction=0,previous
  const convert=(r,i=0)=>{
    switch(fn){
      case 'imag':return i
      case 'real':return r
      case 'abs':case 'mag':return Math.hypot(r,i)
      case 'db20':case 'db10':return (fn==='db20'?20:10)*Math.log10(Math.hypot(r,i))
      case 'phase':case 'phasedeg':case 'phasedegunwrapped':{
        need(r!==0||i!==0,'Phase undefined at zero')
        const y=Math.atan2(i,r)*180/Math.PI
        if(fn==='phasedegunwrapped'){
          if(y-previous>180)correction-=360
          if(y-previous< -180)correction+=360
          previous=y
        }
        return y+correction
      }
      default:need(!w.i,'Expected real input')
        return ({ln:Math.log,exp:Math.exp,log10:Math.log10,sqrt:Math.sqrt})[fn](r)
    }
  }
  if(!vec(w))return finite(convert(finite(w)))
  return {...w,r:Float64Array.from(w.r,(y,k)=>finite(convert(y,w.i?.[k]))),i:null}
}
function sample(w,t){
  finite(t)
  const {x,r}=w
  // Engineering suffix multiplication can round an endpoint by one ULP.
  for(const edge of [x[0],x.at(-1)])if(Math.abs(t-edge)<=Math.abs(edge)*Number.EPSILON*2)t=edge
  need(t>=x[0]&&t<=x.at(-1),'Outside waveform at '+t)
  let a=0,b=x.length-1
  while(b-a>1){const m=(a+b)>>1;if(x[m]<=t)a=m;else b=m}
  if(t===x[a])return r[a]
  if(t===x[b])return r[b]
  return r[a]+(r[b]-r[a])*((t-x[a])/(x[b]-x[a]))
}
function clip(w,start,end){
  need(vec(w),'Expected waveform')
  const a=start??w.x[0],b=end??w.x.at(-1)
  need(a<b,'Invalid clip interval')
  let l=0,h=w.x.length
  while(l<h&&w.x[l]<=a)l++
  while(h>l&&w.x[h-1]>=b)h--
  const trim=r=>[sample({x:w.x,r},a),...r.slice(l,h),sample({x:w.x,r},b)]
  return {domain:w.domain,x:[a,...w.x.slice(l,h),b],r:trim(w.r),i:w.i?trim(w.i):null}
}
function cross(w,level,num=1,edge='either',multi=null,axis=null){
  finite(level)
  need(Number.isInteger(num)&&num!==0&&['either','rising','falling'].includes(edge)&&multi===null&&
    (axis===null||axis==='time'),'Expected single cross, nonzero index and rising/falling/either')
  const {x,r}=realWave(w)
  for(let k=num>0?1:r.length-1;k>0&&k<r.length;k+=num>0?1:-1){
    const a=r[k-1],b=r[k]
    if((edge!=='falling'&&a<level&&b>=level)||(edge!=='rising'&&a>level&&b<=level)){
      if((num+=num>0?-1:1)===0)return x[k-1]+(x[k]-x[k-1])*((level-a)/(b-a))
    }
  }
  throw Error('No matching crossing')
}
function reduce(fn,w){
  const {x,r}=realWave(w)
  if(fn==='first')return r[0]
  if(fn==='last')return r.at(-1)
  if(['ymin','ymax','peaktopeak'].includes(fn)){
    let lo=Infinity,hi=-Infinity
    for(const y of r){lo=Math.min(lo,y);hi=Math.max(hi,y)}
    return fn==='ymin'?lo:fn==='ymax'?hi:hi-lo
  }
  need(x.length>=2,'Need at least two samples')
  const f=fn==='rms'?v=>v*v:v=>v
  let area=0,compensation=0
  for(let k=1;k<x.length;k++){
    const increment=(x[k]-x[k-1])*(f(r[k-1])+f(r[k]))/2-compensation
    const sum=area+increment
    compensation=(sum-area)-increment
    area=sum
  }
  const avg=area/(x.at(-1)-x[0])
  return finite(fn==='integ'?area:fn==='rms'?Math.sqrt(avg):avg)
}

export function evaluate(formulas,waves,params={}){
  const values=Object.create(null),errors=Object.create(null),active=new Set()
  function signal(name,prefix=''){
    need(typeof name==='string','Expected quoted signal')
    const key=name.replace(/^\//,'')
    for(const k of [prefix+name,prefix+key,prefix+key.replaceAll('/','.'),prefix+key.replace(/\/([^/]+)$/,':$1').replaceAll('/','.')]){
      if(waves.has(k)){
        const w=waves.get(k)
        if(w instanceof Error)throw w
        return w
      }
    }
    throw Error('Missing signal '+prefix+name)
  }
  function run(node){
    if('val' in node)return node.val
    if(node.ref)return formulas.has(node.ref)?metric(node.ref):signal(node.ref)
    const {fn,args}=node
    if(node.op)return binary(node.op,run(args[0]),run(args[1]))
    const [a,b,c,d,e,f]=args.map((v,j)=>{
      if(v.ref==='nil')return null
      if(v.ref==='?result'||(fn==='cross'&&j===3&&v.ref))return v.ref
      return run(v)
    })
    switch(fn){
      case 'vt':case 'it':return signal(a)
      case 'vf':case 'if':return signal(a,'ac_')
      case 'vs':case 'is':return signal(a,'dc_')
      case 'getdata':case 'v':case 'i':{
        if(args.length===1)return signal(a)
        need(b==='?result'&&['tran','dc','ac'].includes(c),'Expected ?result "tran", "dc" or "ac"')
        return signal(a,c==='tran'?'':c+'_')
      }
      case 'var':{
        need(Object.hasOwn(params,a),'Missing parameter '+a)
        const n=parse(String(params[a]))
        need(typeof n.val==='number'||(n.op&&n.args[0].val===0&&typeof n.args[1].val==='number'),'Expected numeric parameter')
        return run(n)
      }
      case 'clip':return clip(a,b,c)
      case 'xval':
        need(vec(a),'Expected waveform')
        return {...a,i:null,r:a.x}
      case 'deriv':case 'iinteg':{
        const {x,r}=realWave(a)
        need(x.length>=2,'Need at least two samples')
        const y=new Float64Array(x.length)
        for(let k=1;k<x.length;k++){
          const dx=x[k]-x[k-1],slope=(r[k]-r[k-1])/dx
          if(fn==='iinteg')y[k]=finite(y[k-1]+dx*(r[k-1]+r[k])/2)
          else{
            y[k]=finite(slope)
            if(k===1)y[0]=slope
            else{
              const prev=x[k-1]-x[k-2]
              y[k-1]=finite((y[k-1]*dx+slope*prev)/(dx+prev))
            }
          }
        }
        return {...a,r:y}
      }
      case 'value':return sample(realWave(a),b)
      case 'cross':return cross(a,b,c,d,e,f)
      case 'pow':return binary('^',a,b)
      case 'sqr':return binary('*',a,a)
      case 'integ':if(args.length===3)return reduce(fn,clip(a,b,c))
        return reduce(fn,a)
      case 'average':case 'avg':case 'rms':case 'ymin':case 'ymax':case 'peaktopeak':case 'first':case 'last':
        return reduce(fn,a)
      default:return transform(fn,a)
    }
  }
  function metric(name){
    if(Object.hasOwn(values,name))return values[name]
    if(errors[name])throw Error('Failed dependency '+name)
    need(!active.has(name),'Circular reference '+name)
    active.add(name)
    try{return values[name]=finite(run(formulas.get(name)))}
    catch(err){errors[name]=err.message;throw err}
    finally{active.delete(name)}
  }
  for(const name of formulas.keys())try{metric(name)}catch{/* per-metric diagnostics above */}
  return {values,errors}
}
