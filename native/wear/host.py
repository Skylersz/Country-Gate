"""Local-only native messaging transport for CountryGate WearAct."""
import base64, contextlib, json, os, struct, subprocess, sys, threading, time
from pathlib import Path
from fractions import Fraction
import av
import numpy as np

HERE = Path(__file__).resolve().parent
def unpack(data):
    if not isinstance(data,str) or len(data)>600000: raise ValueError('size')
    return base64.b64decode(data,validate=True)
def decode(data,codec='mjpeg'):
    ctx=av.CodecContext.create(codec,'r')
    ctx.thread_count=1
    return ctx.decode(av.Packet(data))[0]

def record(text):
    # Stage timings and failure types only. Never log video, photos, or messages.
    with contextlib.suppress(Exception):
        log=HERE/'startup.log'
        if log.exists() and log.stat().st_size>65536:log.replace(HERE/'startup.prev.log')
        with log.open('a',encoding='ascii') as out:
            print(time.strftime('%H:%M:%S'),os.getpid(),text,file=out)

class Engine:
    def __init__(self):
        self.proc=None
        self.started=False
        self.stage='garment'
        self.first=True
        self.begin=time.monotonic()
        self.fault=''
    def diagnostic(self,stream):
        try:
            for line in stream:
                msg=line.lower()
                if b'out of memory' in msg or b'cudamalloc' in msg:self.fault='memory'
                elif b'no such file' in msg:self.fault='setup'
                elif b'cuda' in msg and not self.fault:self.fault='cuda'
        finally:stream.close()
    def failure(self,exc):
        code=None
        if self.proc:
            with contextlib.suppress(Exception):code=self.proc.wait(timeout=.3)
        record(f'failed {self.stage} {type(exc).__name__} rc={code} {self.fault}')
        if code==73:return 'Another try-on is active. Stop it in the other tab, then try again.'
        if self.fault=='memory':return 'GPU memory is full. Close other GPU apps or use Fast 512.'
        if self.fault=='setup':return 'WearAct files missing. Check the local WSL installation.'
        if self.stage=='garment':return 'Unable to read the clothing image. Try a different photo.'
        if self.stage=='startup':return 'GPU startup failed. Retry Fast 512. If it repeats, check the local startup log.'
        return 'WearAct stopped while processing video. Restart try-on or switch to Fast 512.'
    def close(self):
        proc,self.proc=self.proc,None
        if proc:
            with contextlib.suppress(Exception): proc.stdin.close()
            try: proc.wait(timeout=2)
            except subprocess.TimeoutExpired: proc.kill()
            proc.stdout.close()
    def start(self,m):
        kind=m['kind']
        width=m['width']
        if kind not in ('jacket','tee') or width not in (512,640) or type(width)!=int: raise ValueError()
        self.w,self.h=width,width*3//4
        if m.get('image'):
            ref=decode(unpack(m['image']))
            if (ref.width,ref.height)!=(width,self.h): raise ValueError()
            img=ref.to_ndarray(format='rgb24')
        else:
            ref=decode((HERE/(kind+'.png')).read_bytes(),'png')
            r=min(width/ref.width,self.h/ref.height)
            a,b=round(ref.width*r),round(ref.height*r)
            x,y=(width-a)//2,(self.h-b)//2
            img=np.zeros((self.h,width,3),dtype=np.uint8)
            img[y:y+b,x:x+a]=ref.reformat(width=a,height=b,format='rgb24').to_ndarray()
        self.enc=av.CodecContext.create('mjpeg','w')
        self.enc.width=width
        self.enc.height=self.h
        self.enc.pix_fmt='yuvj420p'
        self.enc.time_base=Fraction(1,24)
        self.enc.thread_count=1
        self.enc.qmin=2
        self.enc.qmax=4
        self.stage='startup'
        record(f'start {width}')
        self.proc=subprocess.Popen([os.path.join(os.environ['SYSTEMROOT'],'System32','wsl.exe'),'-d','Ubuntu-24.04','--cd','~','-e','bash','.local/share/countrygate/wear5/run.sh',kind,str(width)],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW)
        threading.Thread(target=self.diagnostic,args=(self.proc.stderr,),daemon=True).start()
        self.proc.stdin.write(img.tobytes())
        self.proc.stdin.flush()
        if self.proc.stdout.read(4)!=b'CGOK': raise RuntimeError('Unavailable')
        self.stage='video'
        record(f'ready {time.monotonic()-self.begin:.2f}s')
        self.started=True
        self.fresh=True
        return {'ready':True}
    def handle(self,m):
        if not self.started:return self.start(m)
        frames=m['batch']
        n=len(frames)
        if n not in (5,8) or (self.fresh and n!=5):raise ValueError()
        self.fresh=False
        w,h=self.w,self.h
        start=time.perf_counter()
        self.proc.stdin.write(bytes([n]))
        for data in frames:
            f=decode(unpack(data))
            if (f.width,f.height)!=(w,h): raise ValueError()
            self.proc.stdin.write(f.to_ndarray(format='rgb24').tobytes())
        self.proc.stdin.flush()
        batch=[]
        for _ in range(n):
            buf=self.proc.stdout.read(w*h*3)
            array=np.frombuffer(buf,dtype=np.uint8).reshape(h,w,3)
            f=av.VideoFrame.from_ndarray(array,format='rgb24')
            packet=self.enc.encode(f)[0]
            batch.append(base64.b64encode(bytes(packet)).decode('ascii'))
        if self.first:
            self.first=False
            record(f'first {time.monotonic()-self.begin:.2f}s')
        return {'frames':batch,'ms':round((time.perf_counter()-start)*1000)}
class BrowserClosed(Exception): pass

def send(m):
    blob=json.dumps(m,separators=(',',':')).encode()
    if len(blob)>1048500:raise ValueError()
    try:
        sys.stdout.buffer.write(struct.pack('<I',len(blob))+blob)
        sys.stdout.buffer.flush()
    except BrokenPipeError as exc:
        raise BrowserClosed() from exc

def main():
    engine=Engine()
    try:
        while header:=sys.stdin.buffer.read(4):
            n=struct.unpack('<I',header)[0]
            if n>5000000:raise ValueError()
            msg=json.loads(sys.stdin.buffer.read(n))
            res=engine.handle(msg)
            for data in res.pop('frames',[]):send({'frame':data})
            send(res)
    except BrowserClosed:
        record('browser closed')
    except Exception as exc:
        with contextlib.suppress(Exception):send({'error':engine.failure(exc)})
    finally:engine.close()
if __name__=='__main__':main()
