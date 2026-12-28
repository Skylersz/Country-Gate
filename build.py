"""Build offline browser packages and, on Windows, the desktop installer."""
from pathlib import Path
import os, subprocess, sys
root = Path(__file__).resolve().parent
def run(*argv):
    subprocess.run(argv, cwd=root, check=True)

run("node", "installer/portable.cjs")
run(sys.executable, "-B", "installer/package.py")
if os.name == "nt":
    csc = Path(os.environ["WINDIR"]) / "Microsoft.NET/Framework64/v4.0.30319/csc.exe"
    run(csc, "/nologo", "/codepage:65001", "/target:winexe", "/platform:anycpu",
        "/optimize+", "/reference:System.IO.Compression.dll",
        "/reference:System.IO.Compression.FileSystem.dll", "/reference:System.Web.Extensions.dll",
        "/reference:System.Windows.Forms.dll", "/reference:System.Drawing.dll",
        r"/resource:dist\payload.zip,payload", r"/win32icon:dist\cg.ico",
        r"/out:dist\CountryGate-Setup-5.1.0.exe", r"installer\Setup.cs")
    run(sys.executable, "-B", "installer/checksums.py")
