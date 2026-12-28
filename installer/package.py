from pathlib import Path
import json, zipfile, struct, shutil, subprocess, os
root=Path(__file__).resolve().parents[1]
r=out=root/'dist'
full=root/'extension'
portable=r/'portable'
def add_notices(z,prefix):
    for f in ['LICENSE','THIRD_PARTY.md','Getting started.txt']:
        z.writestr(prefix+'/'+f,(root/f).read_bytes())
def sources(folder):
    for f in sorted(folder.rglob('*')):
        if f.is_file() and '__pycache__' not in f.parts and f.suffix not in ['.pyc','.log','.tmp']:
            yield f.relative_to(folder).as_posix(),f.read_bytes()
def files(z,folder,prefix):
    for name,data in sources(folder):
        z.writestr(prefix+'/'+name,data)
def desktop(z):
    for name,data in sources(portable):
        if name=='manifest.json':
            manifest=json.loads(data)
            manifest['permissions'].append('nativeMessaging')
            manifest['background']={'service_worker':'src/bridge.js'}
            data=json.dumps(manifest,indent=2).encode()
        z.writestr('desktop/'+name,data)
    bridge=(full/'src/bridge.js').read_text('utf8').split("  if (!['captions'")[0]
    z.writestr('desktop/src/bridge.js',bridge+'  port.disconnect();\n});\n')
def relay(z):
    directory=r/'relay-deps'
    directory.mkdir(exist_ok=True)
    for name in ('package.json','package-lock.json'):
        shutil.copyfile(root/'native/relay'/name,directory/name)
    subprocess.run(['npm.cmd' if os.name=='nt' else 'npm','ci','--ignore-scripts','--no-audit','--no-fund'],cwd=directory,check=True)
    for name in ('host.cjs','known_hosts'):
        z.writestr('relay/'+name,(root/'native/relay'/name).read_bytes())
    files(z,directory/'node_modules/ws','relay/node_modules/ws')
def speech(z):
    for name,data in sources(full):
        if name=='src/wear.js':continue
        if name in ('src/studio.js','src/camera.js'):data=(portable/name).read_bytes()
        if name=='src/bridge.js':
            data=data.replace(b"!['captions','wearact'].includes(port.name)",b"port.name!=='captions'")
        if name=='manifest.json':
            manifest=json.loads(data)
            for script in manifest['content_scripts']:
                if 'src/wear.js' in script['js']:script['js'].remove('src/wear.js')
            data=json.dumps(manifest,indent=2).encode()
        z.writestr('speech/'+name,data)
def archive(name):return zipfile.ZipFile(name,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=5)
with archive(r/'payload.zip') as z:
    files(z,portable,'portable')
    files(z,full,'full')
    speech(z)
    desktop(z)
    relay(z)
    files(z,root/'native/wear','wear')
    files(z,root/'native/captions','captions')
    for edition in ['portable','desktop','speech','full']:add_notices(z,edition)
imgs=[(size,(full/f'icons/countrygate-{size}.png').read_bytes()) for size in (16,32,48,128)]
ico=struct.pack('<HHH',0,1,len(imgs))
data=b''
for size,img in imgs:
    ico+=struct.pack('<BBBBHHII',size,size,0,0,1,32,len(img),6+16*len(imgs)+len(data))
    data+=img
(r/'cg.ico').write_bytes(ico+data)
for kind in ['Mac','Browser']:
    with archive(out/f'CountryGate-{kind}-5.2.0.zip') as z:
        files(z,portable,'CountryGate/extension')
        add_notices(z,'CountryGate')
shutil.copyfile(root/'Getting started.txt',out/'CountryGate-5.2.0.txt')
print('Packed', (r/'payload.zip').stat().st_size)
