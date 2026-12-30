"""Fetch pinned, public model artifacts. Python 3.10+ and requests. Runtime does not call this."""
import sys, os, hashlib, time, threading, concurrent.futures as cf
from pathlib import Path
import requests
ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / ".build" / "portable" / "models"
MODELS.mkdir(exist_ok=True, parents=True)
FILES = {
    'llm': ('unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/Qwen3.5-4B-Q4_K_M.gguf',2740937888,'00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4'),
    'bge': ('Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/onnx/model_quantized.onnx',24010842,'15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc'),
    'vocab': ('Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/vocab.txt',109540,'45bbac6b341c319adc98a532532882e91a9cefc0329aa57bac9ae761c27b291c'),
}
def good(f, n, digest):
    if not f.is_file() or f.stat().st_size != n: return False
    h=hashlib.sha256()
    with f.open("rb") as src:
        while b:=src.read(1024*1024): h.update(b)
    return h.hexdigest()==digest
def get(which):
    url, total, expected = FILES[which]
    target = MODELS / url.split('/')[-1]
    if good(target,total,expected):
        print("Verified",target.name,flush=True)
        return
    cache = ROOT / '.build' / ('parts-'+which)
    cache.mkdir(parents=True, exist_ok=True)
    step=8*1024*1024 if total > 100*1024*1024 else 3*1024*1024
    items=[(i,min(total-1,i+step-1),cache / ('%012d'%i)) for i in range(0,total,step)]
    tls=threading.local()
    def fetch(item):
        if not hasattr(tls,'s'):
            tls.s = requests.Session()
        start,end,name=item
        n=end-start+1
        if name.is_file() and name.stat().st_size==n: return n
        for trial in range(9):
            try:
                host = "https://huggingface.co/"
                headers = {'Range':f'bytes={start}-{end}','Accept-Encoding':'identity'}
                with tls.s.get(host+url,headers=headers,stream=True,timeout=(18,75)) as r:
                    if not ((r.status_code==206 and r.headers.get('Content-Range','').lower()==f'bytes {start}-{end}/{total}') or (r.status_code==200 and n==total)):
                        raise ValueError(str(r.status_code)+' '+r.headers.get('Content-Range',''))
                    with name.open('wb') as out:
                        for b in r.iter_content(128*1024):
                            if out.tell()+len(b)>n: raise ValueError('Oversize')
                            out.write(b)
                        if out.tell()!=n: raise ValueError('Short read')
                return n
            except Exception as e:
                print(which,start,trial,type(e).__name__,str(e)[:75] if isinstance(e,ValueError) else '',flush=True)
                time.sleep(min(2+trial*2,15))
        raise RuntimeError('Too many attempts '+str(start))
    with cf.ThreadPoolExecutor(max_workers=int(os.getenv('MODEL_JOBS','6'))) as work:
        jobs=[work.submit(fetch,i) for i in items]
        count=0
        for j in cf.as_completed(jobs):
            count+=j.result()
            print(which,round(100*count/total,2),'%',count,flush=True)
    tmp=target.with_suffix(target.suffix+'.part')
    with tmp.open('wb') as out:
        for _,_,p in items: out.write(p.read_bytes())
    if not good(tmp,total,expected): raise RuntimeError('Hash mismatch '+which)
    tmp.replace(target)
    print('Verified',target.name,flush=True)
    for _,_,p in items: p.unlink()
    cache.rmdir()
if __name__=='__main__':
    for key in sys.argv[1:] or FILES: get(key)
