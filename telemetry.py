import os, json, time, re
from pathlib import Path
import sys
base=Path(sys.argv[1])
def cpu():
    a=list(map(int,Path('/proc/stat').read_text().splitlines()[0].split()[1:9]))
    return sum(a),a[3]+a[4]
def read(path):
    try:return json.loads(path.read_text())
    except Exception:return {}
def scope(path):
    try:
        d=Path('/sys/fs/cgroup'+(path/'cgroup').read_text().split('::')[1].strip())
        if not d.name.endswith('.scope'):return None
        return d
    except Exception:return None
def usage(d):
    try:return int((d/'cpu.stat').read_text().split('usage_usec ')[1].split()[0])
    except Exception:return None
a,b=cpu()
tasks={}
other=virtuoso=maestro=0
for p in Path('/proc').iterdir():
    if not p.name.isdigit():continue
    try:
        if p.stat().st_uid!=os.getuid():continue
        name=(p/'comm').read_text().strip()
        if name=='virtuoso':virtuoso+=1
        sim=bool(re.fullmatch('spectre(?:64|\\.exe|\\.s)?',name))
        if not sim and not name.startswith('python'):continue
        args=(p/'cmdline').read_bytes().replace(b'\0',b' ').decode(errors='replace')
        if not sim and 'spectre_sweep_worker.py' not in args:continue
        loc=os.readlink(p/'cwd')+' '+args
        m=re.search(re.escape(str(base))+r'/(\d{13})(?:/|\s)',loc)
        if not m:
            if sim:
                if '/maestro/results/maestro/' in loc:maestro+=1
                else:other+=1
            continue
        key=m.group(1)
        t=tasks.setdefault(key,dict(procs=0))
        if sim:t['procs']+=1
        d=scope(p)
        if d and 'cg' not in t:
            t.update(cg=d,start=usage(d),ts=time.monotonic())
    except OSError:continue
time.sleep(.45)
c,e=cpu()
mem={l.split(':')[0]:int(l.split()[1])/1048576 for l in Path('/proc/meminfo').read_text().splitlines() if ':' in l}
for key,t in tasks.items():
    d=t.pop('cg',None)
    if d:
        u=usage(d)
        start=t.pop('start')
        span=time.monotonic()-t.pop('ts')
        if u!=None and start!=None:t['coresUsed']=round((u-start)/1e6/span,2)
        try:t['memoryUsed']=round(int((d/'memory.current').read_text())/2**30,3)
        except OSError:pass
    root=base/key
    cfg=read(root/'sweep_config.json')
    progress=read(root/'sweep_progress.json')
    t.update(running=progress.get('running'),parallel=cfg.get('max_parallel'),params=[k for k,v in cfg.get('parameters',{}).items() if isinstance(v,list) and len(v)>1])
print(json.dumps(dict(cpu=round(100*(1-(e-b)/max(1,c-a)),1),mem=round(mem['MemTotal']-mem['MemAvailable'],1),total=round(mem['MemTotal'],1),other=other,maestro=maestro,virtuoso=virtuoso,tasks=tasks)))
