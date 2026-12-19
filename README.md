# Instagram Vault

[فارسی](README.fa.md) · [Offline beta guide](offline/START-HERE.md) · [Build and verification](offline/README.md)

**Offline Library • 1.0.0-beta.1 candidate (not publicly released).** A local, bilingual library for your own Instagram Saved/Liked JSON export. Import a ZIP or JSON, find saved and liked links, inspect duplicate counts and collections, and back up the library as JSON or filtered CSV. No login, remote service, personal data, AI or third-party fonts in the beta package.

**Try it:** open [the offline entry point](offline/app/index.html) from your local checkout or extract the portable candidate and open `index.html` in your desktop browser. Choose **Try a sample** for a fictional three-post demo. For a real importer walkthrough, use the included synthetic `sample-export.zip`. A per-user Windows Setup is buildable from the same allowlisted files; see the release checklist before publishing it. No new GitHub release or tag is implied.

![English offline library with fictional demo bookmarks](offline/docs/library-en.png)

### Two editions, different guarantees

| Edition | Status | What ships |
| --- | --- | --- |
| Offline Library (`offline/`) | Installable/portable beta candidate | Local export metadata, English/فارسی, search, opt-in browser snapshot, JSON/CSV. No media files, cloud sync or Studio backend. |
| Studio (`desktop/`, `src/`) | Existing development source; not part of this beta | The original prototype and its history are retained. Its account-based and AI features are not validated or included in the offline installer. |

**Compatibility:** source/fixture and Linux Chromium acceptance checks are documented in [the offline guide](offline/README.md). Native Windows acceptance, macOS/Safari and broader export-format coverage are separate gates. Never use a personal archive for public screenshots. App code is [MIT](LICENSE).

<details><summary>Historical Studio documentation (not instructions for the offline beta)</summary>

<div align="center">

# 📸 Instagram Vault & AI Studio

### *Enterprise-Grade, Local-First Instagram Media Archiving, Continuous Downloader & Multimodal AI Studio*

<p align="center">
  <b>English</b> &nbsp;•&nbsp;
  <a href="README.fa.md"><b>فارسی (Persian)</b></a>
</p>

**Historical source preview, not a published binary release.**
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Electron](https://img.shields.io/badge/Electron-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)](https://fastapi.tiangolo.com/)
[![Python 3.11](https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)

<p align="center">
  A state-of-the-art desktop suite engineered to permanently preserve, organize, and enrich your Instagram Saved & Liked collections with local AI vision, audio speech transcription, and native Windows desktop drag-and-drop.
</p>

</div>

---

## 🌟 Key Highlights

- **🔒 100% Local-First & Private:** All downloaded photos, videos, captions, and databases remain strictly on your personal machine.
- **🛡️ Studio Account Connection (unverified):** Built-in official in-app browser window or cookie login (`sessionid`). This legacy feature is outside the beta.
- **⚡ Continuous Auto-Download Pipeline:** Download entire archives of thousands of posts without interruptions, with automatic retry and rate-limit backoff.
- **🧠 Multimodal AI Vision & Taxonomy:** Automatically categorize, tag, and summarize photos and video clips using Gemini Vision or OpenAI-compatible models.
- **🎙️ Video Speech & Audio Transcription:** Transcribes spoken audio in Reels and videos into searchable text.
- **📁 Native Windows Desktop Drag-and-Drop:** Drag media items directly from the app window onto your Windows desktop or physical folders.
- **🌐 Complete Bilingual UI:** Independent, fully isolated Persian (RTL) and English (LTR) language support with zero cross-language bleeding.
- **🧹 Deduplication & Integrity Scanner:** SHA-256 media hashing and database verification prevents redundant downloads and detects missing files.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph DesktopApp ["🖥️ Desktop Suite (Electron + React 19 + TypeScript)"]
        UI["Modern Glassmorphism UI\n(Dashboard, Library, Downloads, AI Review, Settings)"]
        Bridge["Electron IPC & Native AppBridge\n(Desktop Drag-and-Drop, Native File Dialogs)"]
        UI <--> Bridge
    end

    subgraph BackendAPI ["⚙️ Core Backend (FastAPI + Python 3.11)"]
        API["REST Endpoints & Background Job Manager"]
        Downloader["Universal Downloader Engine\n(Session Downloader & Public Multi-Threader)"]
        AIService["AI Multimodal Pipeline\n(Gemini Vision, OpenAI API, Audio Whisper)"]
        DB[(Local SQLite Archive DB\nPosts, Media, Tags, Taxonomy)]
        
        API --> Downloader
        API --> AIService
        API --> DB
    end

    Bridge <-->|HTTP / WebSocket| API
    Downloader -->|Encrypted Session| Instagram["🌐 Instagram Graph & Web"]
    AIService -->|API Key| VisionModel["🤖 AI Vision & LLM APIs"]
    Downloader -->|Saves Media & Posters| LocalDisk["💾 Local Disk Archive (/archive)"]
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Python:** `3.10` or higher (Python `3.11` recommended)
- **Node.js:** `v18.0.0` or higher (Node `v20` LTS recommended)
- **Git**

---

### Step 1: Clone Repository
```bash
git clone https://github.com/heat-core/instagram-vault.git
cd instagram-vault
```

---

### Step 2: Set Up Backend (Python)
```bash
# 1. Create a virtual environment
python -m venv venv

# 2. Activate virtual environment
# Windows:
.\venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# 3. Install dependencies
pip install -r requirements.txt

# 4. Launch backend server
python backend_entry.py
```
> The backend server will start on `http://127.0.0.1:8000`. You can visit `http://127.0.0.1:8000/docs` to inspect the Swagger API interactive documentation.

---

### Step 3: Set Up & Launch Frontend (Desktop)
In a new terminal window:
```bash
cd desktop

# 1. Install frontend dependencies
npm install

# 2. Start Electron & React Vite in development mode
npm run dev
```

---

## 📦 Building Standalone Windows Executable (.exe)

You can build a development Windows executable package (`Saved Archive.exe` and `archive-api.exe`) with a single command:

```powershell
# Run the included automated build script:
.\build-windows.ps1
```
The compiled, ready-to-run application will be generated in `desktop/release/win-unpacked/Saved Archive.exe`.

---

## 🎮 Keyboard Shortcuts (Media Inspector)

When previewing media or playing videos in the Inspector Drawer, the following shortcuts are supported:

| Shortcut | Action |
| :--- | :--- |
| <kbd>Space</kbd> | Toggle Play / Pause video |
| <kbd>←</kbd> | Rewind 5 seconds |
| <kbd>→</kbd> | Fast-forward 5 seconds |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Volume up / down |
| <kbd>M</kbd> | Toggle Mute / Unmute |
| <kbd>F</kbd> | Open Fullscreen Zoom |
| <kbd>Esc</kbd> | Close Zoom or Inspector |

---

## 🛡️ Privacy & Security Commitments

1. **Passwordless Authentication:** You never need to enter your Instagram password into this application.
2. **Local Session Encryption:** All authentication cookies are stored in encrypted format locally on your machine.
3. **No Tracking / No Telemetry:** This application does not track your activity, send analytics, or contact any third-party servers except Instagram and your chosen AI provider.

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome! Feel free to check the [issues page](https://github.com/heat-core/instagram-vault/issues) or read our [Contribution Guidelines](CONTRIBUTING.md).

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

---

<div align="center">
  <sub>Made with ❤️ for preserving cultural digital memories and personal creative inspiration.</sub>
</div>

</details>
