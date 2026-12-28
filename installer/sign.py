"""Publish a signed index after building. Requires the publisher's Windows CNG key."""
from pathlib import Path
from zipfile import ZipFile
import hashlib, json, subprocess
root = Path(__file__).resolve().parents[1]
version = json.loads((root/'extension/manifest.json').read_bytes())['version']
editions = {}
with ZipFile(root/'dist/payload.zip') as payload:
    for edition in ('full','portable','speech','desktop'):
        files = editions[edition] = {}
        for name in sorted(payload.namelist()):
            if not name.startswith(edition+'/'): continue
            relative = name.split('/',1)[1]
            src = root/'extension'/relative
            if not src.is_file(): continue
            data = payload.read(name)
            base = 'extension'
            if data != src.read_bytes():
                base = 'updates/'+edition
                dest = root/base/relative
                dest.parent.mkdir(parents=True,exist_ok=True)
                dest.write_bytes(data)
            files[relative] = dict(base=base,sha=hashlib.sha256(data).hexdigest())
        assert 'manifest.json' in files
text=json.dumps(dict(version=version,editions=editions),separators=(',',':'))
sign=r"""
$key=[Security.Cryptography.CngKey]::Open('CountryGateRelease-v1')
$signer=[Security.Cryptography.ECDsaCng]::new($key)
$signer.HashAlgorithm=[Security.Cryptography.CngAlgorithm]::Sha256
[Convert]::ToBase64String($signer.SignData([Text.Encoding]::UTF8.GetBytes([Console]::In.ReadToEnd())))
$signer.Dispose()
$key.Dispose()
"""
sig=subprocess.check_output(['powershell','-NoProfile','-NonInteractive','-Command',sign],input=text.encode()).decode().strip()
assert len(sig)==88
(root/'updates/latest.json').write_bytes(json.dumps(dict(payload=text,signature=sig)).encode())
