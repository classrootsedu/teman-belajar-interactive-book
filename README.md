# Teman Belajar — Area of Flat Shapes (offline PWA)

Interactive Grade 5 maths book (*Luas Bangun Datar*), packaged as an installable web app that works **fully offline** once saved.

**Open:** https://classrootsedu.github.io/teman-belajar-interactive-book/

## Put it on a tablet / phone (needs internet once, ~333 MB)

**iPad / iPhone (Safari)**
1. Open the link in Safari → Share → **Add to Home Screen**.
2. Open **Teman Belajar** from the home screen.
3. Tap **Save** in the panel at the bottom-left and wait for **✓ Ready offline**.

> Do step 3 inside the home-screen app: on iOS the home-screen app keeps its own storage, separate from Safari.

**Android (Chrome)** — open the link, tap **Save**, then **Install app** (or ⋮ → Install app / Add to Home screen).

After that, it runs with Wi-Fi / data switched off, videos included.

## How it works
- `index.html` — the book (single self-contained file, fonts embedded).
- `sw.js` — service worker: caches the book on first visit; serves saved videos with byte-range (206) replies so Safari can play and seek them offline.
- `offline.js` — the "Save for offline" panel: downloads all 8 videos into the cache with progress, requests persistent storage, offers install.
- `Videos/` — EN1c–EN4c, ID1c–ID4c (remuxed with `+faststart`, no re-encode).

## Updating the book
Replace `index.html` (re-add the PWA `<link>`/`<meta>` tags in `<head>` and `<script src="offline.js" defer>` before `</body>`), then bump `SHELL` in `sw.js` (e.g. `shell-v2`). Only bump `MEDIA` (and the names in `offline.js`) if videos change — that forces everyone to re-download them.
