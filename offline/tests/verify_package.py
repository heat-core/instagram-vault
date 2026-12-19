"""Compare each installed application file embedded in Setup with its portable ZIP twin."""
import argparse
import hashlib
import io
import subprocess
import tempfile
import zipfile
from pathlib import Path

EXPECTED = {"index.html", "core.js", "import.js", "ui.js", "style.css", "LICENSE", "START-HERE.md", "THIRD-PARTY.txt", "sample-export.zip"}

def main():
    p = argparse.ArgumentParser()
    p.add_argument("portable", type=Path)
    p.add_argument("setup", type=Path)
    p.add_argument("--sevenzip", default="7z")
    args = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp, zipfile.ZipFile(args.portable) as z:
        assert set(z.namelist()) == EXPECTED, "Unexpected portable contents"
        assert z.testzip() is None
        with zipfile.ZipFile(io.BytesIO(z.read("sample-export.zip"))) as sample:
            assert set(sample.namelist()) == {"your_instagram_activity/saved/saved_posts.json", "your_instagram_activity/likes/liked_posts.json", "your_instagram_activity/saved/saved_collections.json"}
        subprocess.run([args.sevenzip, "x", "-y", "-o"+tmp, str(args.setup.resolve())], capture_output=True, check=True)
        extracted = {f.relative_to(tmp).as_posix() for f in Path(tmp).rglob("*") if f.is_file()}
        assert extracted == EXPECTED | {"Uninstall.exe"}, extracted
        for name in sorted(EXPECTED):
            data = z.read(name)
            assert Path(tmp,name).read_bytes() == data, name
            print(hashlib.sha256(data).hexdigest(), name)
        print("OK: 9/9 offline payload files identical; Windows uninstaller present.")
        print("Packaging inspection is not OS installation or signing validation.")

if __name__ == "__main__":
    main()
