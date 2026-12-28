"""Self-test the actual Windows launcher and native messaging stream with silence."""
import base64
import json
from pathlib import Path
import struct
import subprocess
import sys

folder = Path(__file__).resolve().parent

def packet(body):
    data = json.dumps(body).encode("ascii")
    return struct.pack("<I", len(data)) + data

def check():
    pcm=base64.b64encode(bytes(32000)).decode("ascii")
    requests=packet(dict(pcm=pcm, mode="auto", target="original", final=True))
    result = subprocess.run(["cmd.exe","/d","/c","host.cmd"],cwd=folder,
                            input=requests, stdout=subprocess.PIPE, timeout=240)
    result.check_returncode()
    stream=result.stdout
    messages=[]
    while stream:
        size,=struct.unpack("<I",stream[:4])
        messages.append(json.loads(stream[4:4+size]))
        stream=stream[4+size:]
    if not messages or not messages[0].get("ready"):
        raise RuntimeError("Could not load Faster-Whisper on CUDA")
    if len(messages)!=2 or messages[1].get("text")!="":
        raise RuntimeError("Unexpected reply to silence")
    print("PASS  Native host, CUDA model startup and silence handling",flush=True)
    sys.path.insert(0,str(folder))
    from host import Engine
    translator=Engine.__new__(Engine)
    translator.translator=None
    translated=translator.spanish("How are you today?")
    if not translated.strip() or translated=="How are you today?":
        raise RuntimeError("Spanish translation test failed")
    print("  PASS  Spanish translation",flush=True)

if __name__=="__main__":
    check()
