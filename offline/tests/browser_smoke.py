"""Functional checks against the extracted release ZIP, in a fresh offline browser.
Usage: VAULT_PORTABLE=...zip [VAULT_CHROME=...chromium] python offline/tests/browser_smoke.py
Test tool only: pip install playwright; playwright install chromium
"""
import io
import json
import os
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

if os.getenv("VAULT_PYTHON_TEST_DEPS"):
    deps = Path(os.environ["VAULT_PYTHON_TEST_DEPS"]).resolve(strict=True)
    module_file = deps / "playwright" / "sync_api" / "__init__.py"
    # Open explicitly so a moved wheel ACL failure cannot look like an app regression.
    with module_file.open("rb"):
        pass
    sys.path.insert(0, str(deps))
from playwright.sync_api import sync_playwright, expect

OFF = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(OFF / "fixtures"))
from make_sample import make, sample_files

def as_zip(files=None, method=zipfile.ZIP_DEFLATED):
    buf = io.BytesIO()
    make(buf, files, method=method)
    return buf.getvalue()

class UserFlow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        installed = os.getenv("VAULT_INSTALLED_ENTRY")
        if installed:
            cls.entry = Path(installed).resolve(strict=True)
            if cls.entry.name != "index.html":
                raise AssertionError("Installed entry point must be index.html")
            cls.package = cls.entry.parent
        else:
            cls.package = Path(cls.tmp.name, "app")
            with zipfile.ZipFile(os.environ["VAULT_PORTABLE"]) as z:
                expected = {"index.html", "core.js", "import.js", "ui.js", "style.css", "LICENSE", "START-HERE.md", "THIRD-PARTY.txt", "sample-export.zip"}
                if set(z.namelist()) != expected:
                    raise AssertionError("Unexpected portable payload")
                z.extractall(cls.package)
            cls.entry = cls.package / "index.html"
        cls.pw = sync_playwright().start()
        cls.launch = {"headless": True}
        if installed and os.name == "nt":
            cls.launch["chromium_sandbox"] = True
        if os.getenv("VAULT_CHROME"):
            cls.launch["executable_path"] = os.environ["VAULT_CHROME"]
        cls.browser = cls.pw.chromium.launch(**cls.launch)
        print("Browser:", cls.browser.version, flush=True)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.tmp.cleanup()

    def setUp(self):
        self.ctx = self.browser.new_context(offline=True, locale="en-US", accept_downloads=True)
        self.external = []
        self.errors = []
        self.ctx.on("request", lambda r: self.external.append(r.url) if r.url.startswith(("http:", "https:", "ws:", "wss:")) else None)
        self.page = self.ctx.new_page()
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))
        self.page.on("dialog", lambda d: d.accept())
        self.page.goto(self.entry.as_uri())
        self.page.locator("#choose:enabled").wait_for(timeout=12000)
        self.assertEqual(self.page.locator("#total").inner_text(), "0 posts")
    def tearDown(self):
        self.ctx.close()
        self.assertEqual(self.external, [], "Outbound request from offline user flow")
        self.assertEqual(self.errors, [], "Browser error")
    def select(self, files):
        self.page.locator("#files").set_input_files(files)
        expect(self.page.locator("#choose")).to_be_enabled()
    def upload(self, name, data, mime="application/json"):
        self.select({"name": name, "mimeType": mime, "buffer": data})
    def sample(self):
        self.select(self.package / "sample-export.zip")
        expect(self.page.locator("#total")).to_have_text("2 posts")
    def rows(self): return self.page.locator("#items [role=listitem]").count()
    def test_01_sample_zip_search_filter_read(self):
        self.sample()
        self.assertEqual(self.rows(), 2)
        self.assertIn("1 duplicates/overlap", self.page.locator("#msg").inner_text())
        self.page.locator("#query").fill("مطالعه")
        self.assertEqual(self.rows(), 1)
        self.assertIn("Demo Studio", self.page.locator("#items").inner_text())
        self.page.locator("#query").fill("")
        self.page.select_option("#group", "liked")
        self.assertEqual(self.rows(), 1)
        self.assertIn("Saved", self.page.locator("#items .chips").inner_text())
        self.assertIn("Liked", self.page.locator("#items .chips").inner_text())
    def test_02_duplicate_restore_and_filtered_csv(self):
        self.sample()
        self.sample()
        self.assertIn("0 new", self.page.locator("#msg").inner_text())
        with self.page.expect_download() as d: self.page.locator("#backup").click()
        backup = json.loads(d.value.path().read_bytes())
        self.assertEqual(len(backup["records"]), 2)
        if os.getenv("VAULT_BACKUP_EVIDENCE"):
            evidence = Path(os.environ["VAULT_BACKUP_EVIDENCE"])
            evidence.parent.mkdir(parents=True, exist_ok=True)
            d.value.save_as(evidence)
            self.assertEqual(json.loads(evidence.read_bytes()), backup)
        self.page.select_option("#group", "liked")
        with self.page.expect_download() as dl: self.page.locator("#csv").click()
        import csv
        lines = list(csv.reader(io.StringIO(dl.value.path().read_text(encoding="utf-8-sig"))))
        self.assertEqual(len(lines), 2)
        self.assertEqual(lines[1][1], "Demo Studio")
        self.page.locator("#clear").click()
        expect(self.page.locator("#total")).to_have_text("0 posts")
        self.assertEqual(self.rows(), 0)
        self.upload("Instagram-Vault-library.json", json.dumps(backup).encode())
        self.assertEqual(self.rows(), 2)
    def test_03_non_persistent_until_saved_then_clear(self):
        self.sample()
        self.page.reload(); self.page.locator("#choose:enabled").wait_for()
        self.assertEqual(self.rows(), 0)
        self.sample()
        self.page.locator("#save").click()
        expect(self.page.locator("#msg")).to_contain_text("snapshot")
        self.page.reload(); self.page.locator("#clear:enabled").wait_for()
        self.assertEqual(self.rows(), 2)
        self.page.locator("#clear").click(); expect(self.page.locator("#total")).to_have_text("0 posts")
        self.page.reload(); self.page.locator("#choose:enabled").wait_for()
        self.assertEqual(self.rows(), 0)
    def test_04_stored_zip_ignores_unrelated_members_and_counts_missing_fields(self):
        docs=sample_files()
        docs["messages/inbox/unrelated.json"] = {"unrelated": []}
        docs["your_instagram_activity/saved/saved_posts.json"]["saved_saved_media"].append({"title":"Unknown entry"})
        self.upload("sample.zip", as_zip(docs,zipfile.ZIP_STORED), "application/zip")
        self.assertEqual(self.rows(), 2); self.assertIn("1 skipped", self.page.locator("#msg").inner_text())
    def test_05_bad_json_zip_and_unsupported_inputs_leave_library_unchanged(self):
        self.sample()
        for name, data in [("saved_posts.json",b"truncated"),("broken.zip",b"not a zip"),("archive.zip",as_zip({"messages/inbox.json":[]})),("unrelated.json",b"[]")]:
            self.upload(name,data)
            self.assertEqual(self.rows(), 2)
            self.assertEqual(self.page.locator("#msg").get_attribute("class"), "error")
    def test_06_mixed_import_atomic_and_labeled_export(self):
        saved=[{"label_values":[{"label":"URL","value":"https://www.instagram.com/p/FICTION_A/"},{"label":"Caption","value":"نور صبح"}]}]
        self.select([{"name":"saved_posts_1.json","mimeType":"application/json","buffer":json.dumps(saved).encode()},{"name":"liked_posts.json","mimeType":"application/json","buffer":b"{"}])
        self.assertEqual(self.rows(), 0)
        self.upload("saved_posts_1.json",json.dumps(saved).encode())
        self.assertIn("نور صبح",self.page.locator("#items").inner_text())
    def test_07_bilingual_keyboard_mobile_and_demo_replacement(self):
        self.page.set_viewport_size({"width":390,"height":844})
        self.page.locator("#lang").focus(); self.page.keyboard.press("Enter")
        self.assertEqual(self.page.locator("html").get_attribute("dir"),"rtl")
        self.page.locator("#demo").click(); self.assertEqual(self.rows(),3)
        self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth<=window.innerWidth"),True)
        self.select(self.package/"sample-export.zip");self.assertEqual(self.rows(),2)
        self.assertIn("۲",self.page.locator("#total").inner_text())
    def test_08_limits_and_pagination(self):
        def records(n):
            return ({"title":"Fixture "+str(i),"string_list_data":[{"href":"https://www.instagram.com/p/FAKE_"+str(i)+"/","timestamp":1704153600+i}]} for i in range(n))
        self.upload("liked_posts.json",json.dumps({"likes_media_likes":list(records(5000))}).encode())
        self.assertEqual(self.page.locator("#total").inner_text(),"5,000 posts")
        self.assertEqual(self.rows(),30)
        self.page.locator("#next").click();self.assertIn("Page 2 /",self.page.locator("#page").inner_text())
        self.upload("liked_posts_2.json",json.dumps([None]*50001).encode())
        self.assertEqual(self.page.locator("#total").inner_text(),"5,000 posts")
        self.assertIn("limit",self.page.locator("#msg").inner_text())
    def test_09_browser_relaunch_retains_only_saved_snapshot(self):
        self.ctx.close()
        with tempfile.TemporaryDirectory() as profile:
            for first in [True,False]:
                ctx=self.pw.chromium.launch_persistent_context(profile,offline=True,**self.launch)
                try:
                    p=ctx.pages[0]; p.goto(self.entry.as_uri());p.locator("#choose:enabled").wait_for()
                    if first:
                        p.locator("#files").set_input_files(self.package/"sample-export.zip");p.locator("#save:enabled").click()
                        expect(p.locator("#msg")).to_contain_text("snapshot")
                    else:self.assertEqual(p.locator("#total").inner_text(),"2 posts")
                finally:ctx.close()
    def test_10_capture_fictional_demo(self):
        self.page.locator("#demo").click()
        target=os.getenv("VAULT_SCREENSHOTS")
        if target:
            dest=Path(target);dest.mkdir(parents=True,exist_ok=True)
            for tag in ("en","fa"):
                if tag=="fa":self.page.locator("#lang").click()
                self.page.screenshot(path=dest/("library-"+tag+".png"), full_page=True)
        self.assertEqual(self.rows(),3)

if __name__ == "__main__":
    unittest.main(verbosity=2, failfast=bool(os.getenv("VAULT_INSTALLED_ENTRY")))
