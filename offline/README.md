# Offline Library: release engineering

**Candidate:** 1.0.0-beta.1, standalone export-metadata edition. **Start here:** [bilingual instructions and format limits](START-HERE.md). For an additional walkthrough of the export process, see [Instagram Help Center](https://help.instagram.com/181231772500920). No external site is loaded by the application.

## Layout

- `app/`: the shipped UI, data model, import logic and styles; no runtime dependencies, account/session access, package downloads or server.
- `fixtures/`: deterministic synthetic JSON/ZIP fixture generator. `sample-export.zip` is the actual tiny 2-bookmark sample.
- `tests/`: pure data tests, release-archive user flows, and optional Windows payload inspection.
- `packaging/`: portable ZIP builder (Python stdlib) and optional NSIS per-user Windows installer. Exactly nine source/runtime/docs/license/sample files are packaged. No original Studio services, assets, font collection, environment files or private data.
- `docs/`: screenshots captured from the running candidate, using only fictional data. [English](docs/library-en.png) | [فارسی](docs/library-fa.png).

## Build and check

Use Python 3.10+, Node 20+ and, optionally, NSIS 3 and 7-Zip. The app itself needs only a current browser.

```sh
# At repository root. Use an empty output folder outside the checkout.
python offline/packaging/build.py --out /path/to/dist --makensis makensis
node --test offline/tests/core.test.cjs
python offline/tests/verify_package.py /path/to/dist/Instagram-Vault-Offline-1.0.0-beta.1-Portable.zip \
  /path/to/dist/Instagram-Vault-Offline-1.0.0-beta.1-Setup.exe --sevenzip 7z
```

Omit `--makensis` to build a deterministic portable ZIP only. Each build writes SHA256SUMS.txt for its artifacts. The Windows installer is unsigned; no code-signing keys, upload, publishing step, self-update or administrative installation. Build with a known NSIS distribution. No GitHub Actions run is needed to produce or test the candidates locally.

**Browser acceptance:** optional test-only tool: `pip install playwright` then `python -m playwright install chromium`. Point `VAULT_PORTABLE` at the **actual** portable ZIP; optionally set `VAULT_CHROME` to a known Chromium executable. Run `python offline/tests/browser_smoke.py`. It extracts the exact package, uses clean browser profiles and fictional inputs only, and checks the file launch with networking disabled. Set `VAULT_SCREENSHOTS` to a local output folder for screenshots of the fictional demo. Never use a personal archive as a fixture or upload it to CI.

## Candidate verification and limits

| Check | Evidence for this build |
| --- | --- |
| Core parser, canonical deduplication, bounds, CSV, JSON restore, Persian encoding | 17 local Node unit checks |
| Extracted portable ZIP, Linux, Chromium headless 156.0.8078.79 | 10 end-to-end tests; selected ZIP and JSON, search, filters, reimport, CSV/JSON downloads, import rollback, temporary vs saved sessions, browser relaunch, 390px RTL layout, multi-page 5,000-record fixture |
| Package contents | Nine allowlisted portable files compared byte-for-byte with Setup payload; separate uninstaller in Setup |
| English/Persian screens | Captured from running package; no personal bookmarks |
| Clean install/uninstall on Windows 10/11, actual Edge/Chrome default-file association | **Not run on consumer Windows. Must pass before public Windows release.** |
| Safari, Firefox, mobile OS file-open behavior, real large or multi-part exports across current Meta schema variants | **Not verified.** Use a desktop browser and explicit JSON backups. |

### Hosted Windows validation

The existing CI offers an internal-branch `windows-latest` job. In its disposable runner, it rebuilds the candidate, runs Setup under a fresh standard-user profile, compares installed files to the same build's portable ZIP, and verifies the Start Menu shortcut target and per-user registration. It exercises that exact installed entry in Edge with a network-disabled browser context, using only fictional data. It checks uninstall removes only the application payload/shortcut/registration while leaving an unrelated co-located file and JSON backup outside the install path intact. No installer/test data is uploaded. Check the specific commit's job before claiming any pass.

A hosted Windows Server run does not test consumer Windows 10/11 interaction, ordinary first launch from the Start Menu, Windows SmartScreen behavior for a downloaded unsigned installer, or acceptance against a live account. These remain separate public-release checks.

### Acceptance checklist before publishing

1. On a fresh non-admin Windows account, install via Setup, open from Start, import the bundled sample; expect two posts, one both saved and liked, one linked collection. Repeat import; count stays two.
2. Filter Liked and export CSV; it contains one row excluding its header. Export JSON; clear; restore from JSON; expect two again. Check both English and فارسی, keyboard navigation and a desktop-width screen. Use broken/unsupported input to confirm your current library stays intact.
3. Save a browser snapshot, close/reopen, verify two. Save the JSON backup **outside the app directory**, then clear the library and uninstall; program/shortcut should disappear; the independent JSON backup must remain. Portable does not alter the registry.
4. Test additional consented, minimized schema fixtures before expanding advertised compatibility. Handle real archives locally only; empty values and skipped/unsupported rows do not prove a complete Instagram history.
5. Check the checksum against the particular candidate file. Sign only through a separately approved, trusted release workflow. Publish only after the maintainer approves. Do not label the original Electron/AI Studio stable on the basis of these tests.

**Data handling:** importing is atomic across a selection. Only recognized JSON member names are decompressed in a ZIP. Record matching uses canonical Instagram post IDs; no URL is fetched. IDs are not account data partitions; use separate browser profiles/backup files for separate people. Browser storage and downloaded backups are not encrypted; avoid storing them on shared browsers. The JSON backup is the portable recovery method. This edition does not read or migrate a Studio database.
