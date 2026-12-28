from pathlib import Path
import hashlib
dist = Path(__file__).resolve().parents[1] / "dist"
with (dist / "SHA256SUMS.txt").open("w", encoding="ascii", newline="\n") as manifest:
    for name in ("Browser-5.1.0.zip", "Mac-5.1.0.zip", "Setup-5.1.0.exe", "5.1.0.txt"):
        f = dist / ("CountryGate-" + name)
        print(hashlib.sha256(f.read_bytes()).hexdigest(), " " + f.name, file=manifest)
