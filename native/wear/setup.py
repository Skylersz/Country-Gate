"""User-scoped installation of the optional NVIDIA runtime inside Ubuntu 24.04."""
from pathlib import Path
import hashlib, json, os, shutil, subprocess, sys, time, urllib.request, zipfile
src=Path(__file__).resolve().parent
dest=Path.home()/'.local/share/countrygate/wear5'
def sha(path):
    with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
def fetch(url,name,digest,length):
    base=dest/('models' if name.endswith('.safetensors') else 'downloads')
    base.mkdir(parents=True,exist_ok=True)
    out=base/name
    if out.is_file() and out.stat().st_size==length and sha(out)==digest:return out
    part=out.with_suffix(out.suffix+'.part')
    for attempt in range(7):
        try:
            offset=part.stat().st_size if part.exists() else 0
            if offset>length:part.unlink();offset=0
            if offset<length:
                req=urllib.request.Request(url,headers={'Range':f'bytes={offset}-'} if offset else {})
                with urllib.request.urlopen(req,timeout=75) as response:
                    if not response.url.startswith('https://'):raise ValueError('Insecure redirect')
                    if offset and (response.status!=206 or not response.headers.get('Content-Range','').startswith('bytes '+str(offset)+'-')):
                        if response.status!=200: raise ValueError('Unexpected range response')
                        offset=0
                    with part.open('ab' if offset else 'wb') as f:
                        while chunk:=response.read(1024*1024):
                            f.write(chunk)
                            if f.tell()>length: raise ValueError('Unexpected file size')
                            if f.tell()%(128*1024*1024)<1048576:print(name,round(f.tell()*100/length),'%',flush=True)
            if part.stat().st_size==length:
                if sha(part)==digest:part.replace(out);return out
                part.unlink()
        except Exception as ex:print('Retrying',name,type(ex).__name__,flush=True)
        time.sleep(attempt+1)
    raise RuntimeError('Failed to verify '+name)
def install():
    dest.mkdir(parents=True,exist_ok=True)
    if shutil.disk_usage(dest).free<13*1024**3:raise Exception('Free 13 GB in WSL before setup.')
    if not Path('/usr/lib/wsl/lib/libcuda.so.1').exists():raise Exception('WSL cannot access NVIDIA CUDA.')
    for item in json.loads((src/'artifacts.json').read_text()):
        print('Verifying',item[1],flush=True)
        artifact=fetch(*item)
        if artifact.suffix=='.whl':
            with zipfile.ZipFile(artifact) as z:
                for member in z.namelist():
                    if member.startswith('nvidia/') and '/lib/' in member and '.so' in member:z.extract(member,dest)
            artifact.unlink()
    shutil.copytree(src/'presets',dest/'presets',dirs_exist_ok=True)
    shutil.copytree(src/'licenses',dest/'licenses',dirs_exist_ok=True)
    for name in ['LocAvatar-BUSL-1.1.txt','cg-live','run.sh']:
        temp=dest/(name+'.tmp')
        shutil.copyfile(src/name,temp)
        temp.chmod(0o700);temp.replace(dest/name)
    check=subprocess.run(['bash',str(dest/'run.sh'),'tee','512'],input=bytes(512*384*3),capture_output=True,timeout=125)
    if check.stdout[:4]!=b'CGOK':raise RuntimeError('GPU self-test failed. Close other GPU apps and try again.')
    print('WearAct is ready.',flush=True)
if __name__=='__main__':install()
