"""Write a tiny, deterministic ZIP with invented bookmarks, no real media or accounts."""
import io
import json
import sys
import zipfile
from pathlib import Path


def sample_files():
    p = "https://www.instagram.com/p/VAULT_DEMO_A/"
    r = "https://www.instagram.com/reel/VAULT_DEMO_B/"
    return {
        "your_instagram_activity/saved/saved_posts.json": {"saved_saved_media": [
            {"title": "Demo Studio", "string_map_data": {"Saved on": {"href": p, "timestamp": 1704153600}}},
            {"title": "Demo Gallery", "string_map_data": {"Saved on": {"href": r, "timestamp": 1704240000}}}]},
        "your_instagram_activity/likes/liked_posts.json": {"likes_media_likes": [
            {"title": "Demo Studio", "string_list_data": [{"href": p, "timestamp": 1704326400}]}]},
        "your_instagram_activity/saved/saved_collections.json": [
            {"label_values": [{"label": "Name", "value": "مطالعهٔ نور"},
                {"title": "Media", "dict": [{"dict": [{"label": "URL", "value": p}]}]}]}],
    }


def make(path, files=None, method=zipfile.ZIP_DEFLATED):
    with zipfile.ZipFile(path, "w") as z:
        for name, obj in (sample_files() if files is None else files).items():
            entry = zipfile.ZipInfo(name, (2020, 1, 1, 0, 0, 0))
            entry.compress_type = method
            z.writestr(entry, json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode("utf-8"))


if __name__ == "__main__":
    make(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).with_name("sample-export.zip"))
