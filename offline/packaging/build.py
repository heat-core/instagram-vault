"""Build offline-only portable ZIP, optionally a per-user NSIS Windows setup; no network."""
import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
OFF = ROOT / "offline"
NAME = "Instagram-Vault-Offline-1.0.0-beta.1"
sys.path.insert(0, str(OFF / "fixtures"))
from make_sample import make


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--out", required=True, type=Path)
    p.add_argument("--makensis", help="optional executable name or path")
    args = p.parse_args()
    out = args.out.resolve()
    out.mkdir(parents=True, exist_ok=True)
    files = [*(OFF / "app" / name for name in ("index.html", "core.js", "import.js", "ui.js", "style.css")),
             OFF / "START-HERE.md", OFF / "THIRD-PARTY.txt", ROOT / "LICENSE"]
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp)
        for path in files:
            shutil.copyfile(path, stage / path.name)
        make(stage / "sample-export.zip")
        portable = out / (NAME + "-Portable.zip")
        with zipfile.ZipFile(portable, "w") as z:
            for path in sorted(stage.iterdir()):
                entry = zipfile.ZipInfo(path.name, (2026, 1, 1, 0, 0, 0))
                entry.compress_type = zipfile.ZIP_DEFLATED
                entry.external_attr = 0o100644 << 16
                z.writestr(entry, path.read_bytes())
        paths = [portable]
        if args.makensis:
            setup = out / (NAME + "-Setup.exe")
            flag = "/" if os.name == "nt" else "-"
            subprocess.run([args.makensis, flag + "V2", flag + "DAPP_DIR=" + str(stage), flag + "DOUTPUT=" + str(setup),
                            str(OFF / "packaging/windows.nsi")], check=True)
            paths.append(setup)
        checks = "".join(hashlib.sha256(p.read_bytes()).hexdigest() + "  " + p.name + "\n" for p in paths)
        (out / "SHA256SUMS.txt").write_text(checks, encoding="ascii")
        sys.stdout.write(checks)


if __name__ == "__main__":
    main()
