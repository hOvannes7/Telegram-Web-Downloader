<div align="center">

# Telegram Video Downloader (web)

Chrome extension for downloading videos, photos, **stories** and **whole sticker & emoji packs** from Telegram Web

![Manifest V3](https://img.shields.io/badge/Manifest-V3-3390ec)
![Chrome 111+](https://img.shields.io/badge/Chrome-111%2B-4285f4)
![License MIT](https://img.shields.io/badge/license-MIT-2fbf71)

[📥 Download](https://github.com/hOvannes7/telegram-video-downloader/archive/refs/heads/main.zip) • [📖 Usage Guide](USAGE.md)

[Русский](README.md) | [English](README_EN.md)

</div>

## ✨ Screenshots

> The screenshots were taken with the Russian interface; the extension follows your browser language (English / Russian).

### Download button on videos and photos

Hover over media in a chat and a **Download** button appears in the corner.

<p align="center">
  <img src="docs/screenshots/download-button.png" alt="Download button on a video in Telegram Web" width="413">
</p>

### Download progress

A card with a progress ring, size, speed and time left. You can cancel a download, or retry if it fails.

<p align="center">
  <img src="docs/screenshots/download-progress.png" alt="Video download progress card" width="620">
</p>

### A whole sticker or emoji pack in one click

Instead of a button on every emoji there is a single **Download pack** button in the set window. You get one ZIP archive.

<p align="center">
  <img src="docs/screenshots/emoji-pack.png" alt="Download pack button in the emoji set window" width="420">
</p>

## 🚀 Quick Start

### Installation

1. [Download the archive](https://github.com/hOvannes7/telegram-video-downloader/archive/refs/heads/main.zip) and unzip it
2. Open Chrome → `chrome://extensions/`
3. Enable **Developer Mode**
4. Click **Load unpacked** and select the extension folder

> Requires Chrome 111 or newer. Also works in other Chromium browsers (Edge, Brave, Opera).

### Usage

1. Open [Telegram Web](https://web.telegram.org/)
2. **Videos and photos** — hover the media and click **Download**
3. **Stories** — open a story and press the round **Download** button on the video (top-right corner)
4. **Stickers and emoji** — click any item of a set and press **Download pack**

## 🔥 Features

- **Stories** — a dedicated button on the story itself that saves the story currently on screen
- **Whole pack in one click** — one button per set, not one per emoji
- **Nice progress UI** — speed, time left, cancel and retry
- **Light and dark themes** — follows the Telegram theme
- **Both `/a/` and `/k/` versions**
- **English and Russian** UI — picked from the browser language
- **Privacy** — no telemetry, no external requests, the manifest only targets `web.telegram.org`

> **About animated stickers.** `.tgs` stickers are drawn on the page in a canvas and the source file is not available, so they are not included in the ZIP — the extension tells you how many were skipped. Static (`.webp`) and video (`.webm`) stickers are downloaded in full.

## 📁 Project Structure

```
├── manifest.json
├── src/
│   ├── i18n.js        # UI strings (ru / en)
│   ├── zip.js         # dependency-free ZIP writer
│   ├── ui.js          # buttons and progress cards
│   ├── download.js    # video (Range) and photo downloads
│   ├── pack.js        # whole sticker / emoji pack download
│   └── content.js     # finds media in the DOM, adds buttons
├── styles/content.css # styles (Telegram light and dark themes)
├── popup/             # extension popup
├── docs/screenshots/  # README screenshots
└── icons/
```

## ⚠️ Disclaimer

This project is not affiliated with or endorsed by Telegram. Only download content you have the right to, and respect other people's copyright and privacy.

## 📄 License

[MIT](LICENSE)
