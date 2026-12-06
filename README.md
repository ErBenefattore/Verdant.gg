<div align="center">
  <img src="assets/gallery/hero-banner.png" alt="Verdant.gg — Real-Time League of Legends Draft & Build Coach" width="100%" />

  <br />
  <br />

  <h1>Verdant.gg</h1>
  <p>
    <strong>Lightweight, Zero-GPU League of Legends Draft, Single-Slot Rune &amp; Dynamic Live Itemization Coach</strong><br />
    <em>Desktop Windows Portable App · Borderless Always-On-Top Overlay · Native Android LAN Companion APK &amp; PWA</em>
  </p>

  <p>
    <a href="https://github.com/ErBenefattore/Verdant.gg/releases"><img src="https://img.shields.io/badge/Release-v1.0.0--beta.1-7EDA9E?style=for-the-badge&logo=github&logoColor=00391D&labelColor=1A221D" alt="Beta Release v1.0.0-beta.1" /></a>
    <img src="https://img.shields.io/badge/Windows-Portable%20x64%20EXE-7EDA9E?style=for-the-badge&logo=windows&logoColor=00391D&labelColor=1A221D" alt="Windows Portable EXE" />
    <img src="https://img.shields.io/badge/Android-Companion%20APK%20%2B%20PWA-7EDA9E?style=for-the-badge&logo=android&logoColor=00391D&labelColor=1A221D" alt="Android Companion APK + PWA" />
    <img src="https://img.shields.io/badge/GPU%20Impact-0%25%20(CPU%20Rendered)-D8C58D?style=for-the-badge&labelColor=1A221D" alt="0% GPU Impact" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-B5CCB9?style=for-the-badge&labelColor=1A221D" alt="MIT License" /></a>
  </p>

  <p>
    <a href="#why-verdantgg">Why Verdant.gg</a> ·
    <a href="#visual-gallery">Visual Gallery</a> ·
    <a href="#core-features">Core Features</a> ·
    <a href="#download--quick-start-public-beta">Download Beta</a> ·
    <a href="#lan-mobile-second-screen-companion">Android Companion</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#configuration--optional-gemini-ai">Gemini AI</a> ·
    <a href="#build-from-source">Build from Source</a>
  </p>
</div>

---

## What is Verdant.gg?

**Verdant.gg** is an ultra-lightweight, privacy-respecting **League of Legends real-time coaching companion** crafted in **Material Design 3 (Lush Botanical Dark Theme)** for Windows and Android.

Unlike bloated, ad-heavy overlay suites that drain GPU frame times, hijack your League client, and spam your rune page dropdown with dozens of duplicate pages, **Verdant.gg** runs with **zero GPU contention**, replaces a **single clean `[LushCoach]` rune slot**, works **100% offline with deterministic coaching engines** (with optional PC-only Gemini AI refinements), and extends effortlessly onto your **Android phone or tablet over local Wi-Fi** as a dedicated second-screen tactical HUD.

---

## Why Verdant.gg?

| Quality | Verdant.gg | Typical Heavy Companion Suites |
| --- | --- | --- |
| **In-Game FPS / GPU Impact** | **0% GPU contention** — calls `app.disableHardwareAcceleration()` before startup; CPU-rendered UI | Hardware-accelerated Chromium + video ads fighting League for VRAM |
| **Rune Page Hygiene** | **Clean Single-Slot `[LushCoach]`** — tracks `managedRunePageId` & updates in place | Clutters rune dropdown with stale auto-generated pages |
| **Draft Intelligence** | **0.1–5.0 pool voting** tuned to *your* personal champion pool & live team comps | Generic global tier lists detached from your actual pool |
| **Live In-Game Pivots** | **2-second local Live API solver** (enemy Armor/MR, Healing, Threats, Gold Breakpoints) | Static copy-paste builds that ignore fed threats or enemy itemization |
| **Second-Screen Control** | **Native Android APK + Installable PWA** over LAN Wi-Fi with remote LCU pushes | Desktop-only or cloud-account synced |
| **Offline & Privacy** | **100% deterministic offline mode**; optional `GEMINI_API_KEY` stays strictly on your PC | Mandatory accounts, telemetry, trackers, and ads |
| **Zero-Friction Testing** | **Built-in Mock Match Simulator** for Champ Select & Live Games without launching LoL | Must enter a live match or Practice Tool to preview |

---

## Visual Gallery

> Explore the full brand kit, icons, color tokens, and media manifest in [**`docs/GALLERY.md`**](docs/GALLERY.md).

### Dynamic `0.1–5.0` Draft Voting & Single-Slot Rune Engine
<div align="center">
  <img src="assets/gallery/feature-draft-runes.png" alt="Draft Voting and Single-Slot Runes Showcase" width="100%" />
</div>

### Dynamic In-Game Build Solver & Zero-GPU Telemetry
<div align="center">
  <img src="assets/gallery/feature-live-solver.png" alt="Dynamic Live Build Solver and Zero-GPU Showcase" width="100%" />
</div>

### Native LAN Mobile Companion APK & Borderless Overlay (`Ctrl+Shift+O`)
<div align="center">
  <img src="assets/gallery/feature-mobile-overlay.png" alt="LAN Mobile Companion and Borderless Overlay Showcase" width="100%" />
</div>

<div align="center">
  <img src="assets/gallery/social-preview.png" alt="Verdant.gg Public Beta Overview Card" width="100%" />
</div>

---

## Core Features

### 1. Dynamic `0.1–5.0` Champ Select Voting Engine
- Automatically connects to your local League Client (LCU) via lockfile discovery and evaluates every champion in your customizable pool (**Yasuo, Darius, Camille, Diana, Malzahar, Trundle, Nasus, Sion, Cho'Gath** by default — editable in Settings).
- Assigns every available pick a strict **`0.1`–`5.0` score** (step `0.1`, ranked **`S+` / `S` / `A` / `B` / `C` / `D`**) computed from:
  - Ally AD / AP damage balance
  - Ally frontline and hard-CC coverage
  - Enemy tankiness, healing, shielding, and kite threat profiles
  - Curated lane matchups and ally synergies
  - Optional event-driven Gemini tactical adjustments (strictly bounded to `±0.8`)

### 2. Three Playable Rune Sets + Zero-Clutter Single-Slot LCU Push
- Generates **3 distinct, matchup-tailored Rune Sets** using official Riot `runesReforged.json` perk IDs, each paired with its optimal **Summoner Spells** and its own **Generic Baseline Item Build**.
- **Single-Slot `[LushCoach]` Replacement**: Tracks `managedRunePageId` inside Electron `userData`, purges stale `[LushCoach]` pages on Champ Select entry, and updates your single managed slot in place so your rune dropdown stays spotless.
- Automatically pushes Summoner Spells (`PATCH /lol-champ-select/v1/session/my-selection`) and syncs paired generic item sets with graceful fallback if a queue mode restricts spell/item pushes.

### 3. Dynamic Live In-Game Build Solver
- Polls Riot's official local Live Client Data API (`https://127.0.0.1:2999/liveclientdata/allgamedata`) every **2 seconds** inside the Node.js main process.
- Anchors on whichever of the 3 rune presets you locked in during Champ Select and pivots dynamically based on real match telemetry:
  - **Enemy Armor & Magic Resist averages** → timely penetration pivots
  - **Enemy Healing & Shielding intensity** → Grievous Wounds & anti-shield alerts
  - **High-Priority Enemy Threat Detection** → flags fed carries (`KDA`, level lead, CS, threat tags)
  - **Exact Recall Plan & Gold Breakpoints** → shows instant buys vs. remaining gold for key spikes (e.g., *Sheen `900g`*, *Tiamat `1200g`*, *Lost Chapter `1200g`*, *B.F. Sword `1300g`*)

### 4. LAN Mobile Second-Screen Companion (Android APK & PWA)
- Keep your phone propped beside your keyboard as a **live, touch-friendly second-screen HUD** with zero Alt-Tabbing:
  - **Native Android Companion APK (`Verdant.gg-Companion.apk`)**: Features 1-tap **Auto-Find PC on Wi-Fi** (fast 24-thread `/24` LAN subnet scanner), saved PC IP memory, Material Design 3 setup UI, and native `FLAG_KEEP_SCREEN_ON` (`Awake: ON/OFF` toggle — works seamlessly over plain local HTTP without browser HTTPS WakeLock restrictions).
  - **Zero-Install Mobile PWA**: Or simply scan the in-app **Phone QR** modal from any Android or iOS browser (`http://<PC_LAN_IP>:3847/mobile`) and add to Home Screen.
  - **Bidirectional Remote Control**: Switch between the 3 Rune/Summoner/Build cards directly from your phone to trigger instant LCU pushes on your PC over LAN WebSocket.

### 5. Borderless Always-On-Top Overlay (`Ctrl+Shift+O`)
- Press **`Ctrl+Shift+O`** anytime to morph Verdant.gg into a sleek, draggable, compact borderless overlay anchored on top of your game with live recall plans, affordable buys, and high-priority threat callouts — press again to snap right back to your full desktop layout.

### 6. Built-In Interactive Mock Match Simulator
- Want to test drive Verdant.gg right now without queuing into League?
- Click **Mock Match State** in the top bar (or launch directly from the Standby Dashboard) to simulate live Champ Select `0.1–5.0` drafts, 3-preset Rune/Summoner LCU pushes, and real-time In-Game gold breakpoints — mirrored live to your phone too!

---

## Download & Quick Start (Public Beta)

Grab the latest pre-built binaries directly from the [**GitHub Releases page**](https://github.com/ErBenefattore/Verdant.gg/releases):

| Platform | Binary | Description |
| --- | --- | --- |
| **Windows 10/11 (x64)** | **`Verdant.gg-Portable.exe`** | Self-contained portable Electron app — double-click to run, no installer required |
| **Android 7.0+ (API 24+)** | **`Verdant.gg-Companion.apk`** | Signed native Android second-screen companion with Auto-Find PC on Wi-Fi & Awake lock |

### 30-Second Setup

1. **Run `Verdant.gg-Portable.exe`** on your Windows gaming PC.
2. *(Optional)* Pair your phone:
   - **Android APK**: Install `Verdant.gg-Companion.apk` on your phone (same Wi-Fi as PC) and tap **`Auto-Find PC on Wi-Fi`**.
   - **Browser / iOS PWA**: Click **`Phone QR`** in the desktop top bar and scan the QR code with your phone camera.
3. **Enter League Champ Select** (or click **`Launch Mock Champ Select`** to preview immediately).

#### Windows Firewall Note (for LAN Mobile Companion)
If your phone cannot reach your PC over Wi-Fi on port `3847`, allow inbound TCP `3847` on your **Private** Wi-Fi profile in an elevated PowerShell window:

```powershell
New-NetFirewallRule -DisplayName "Verdant.gg LAN Mobile Bridge" -Direction Inbound -Protocol TCP -LocalPort 3847 -Profile Private -Action Allow
```

---

## Architecture

> For an in-depth technical walkthrough of every module, IPC channel, LCU endpoint, and WebSocket message, read [**`docs/ARCHITECTURE.md`**](docs/ARCHITECTURE.md).

```mermaid
flowchart LR
    subgraph Riot["Riot Local APIs"]
        LCU["League Client (LCU)"]
        LIVE["Live Game API :2999"]
    end

    subgraph PC["Verdant.gg Electron Main Process (Node.js)"]
        ORCH["VerdantOrchestrator"]
        ENG["Draft Voter · 3-Preset Runes · Live Build Solver"]
        AI["Optional Gemini AI (>=45s Cooldown, PC-Only)"]
        LAN["LAN HTTP + WebSocket Bridge (:3847)"]
    end

    subgraph UI["Zero-GPU & Second-Screen Clients"]
        WIN["Desktop App & Ctrl+Shift+O Overlay (CPU Rendered)"]
        MOB["Android APK & Mobile PWA (Wi-Fi Auto-Find)"]
    end

    LCU <--> ORCH
    LIVE --> ORCH
    ORCH <--> ENG
    ORCH -.-> AI
    ORCH <--> WIN
    ORCH <--> LAN
    LAN <--> MOB
```

---

## Configuration & Optional Gemini AI

Verdant.gg runs **100% offline and deterministically out of the box** with zero configuration required.

If you want optional event-driven AI draft score refinements and matchup/build pivot commentary, create a `.env` file in **any** of these locations (checked in order):
1. Same folder as `Verdant.gg-Portable.exe`
2. Project working directory (when running from source)
3. `%APPDATA%\verdant-gg\.env`

```env
# Optional: Leave empty to run 100% offline/deterministic with zero AI calls
GEMINI_API_KEY=

# Optional: Gemini model override (defaults to gemini-4-hydrogen via @google/genai)
GEMINI_MODEL=gemini-4-hydrogen

# Optional: LAN Mobile Companion HTTP + WebSocket port (default: 3847)
VERDANT_MOBILE_PORT=3847

# Optional: Custom League of Legends install path if auto-discovery cannot locate lockfile
# LEAGUE_INSTALL_DIR=C:\Riot Games\League of Legends
```

- **Strict Privacy**: `GEMINI_API_KEY` is loaded **exclusively** in the PC Electron main process and is never exposed to the renderer or sent over LAN to mobile devices.
- **Rate-Limit Safe**: All AI requests are strictly event-driven with a hard **`>= 45s` cooldown** and silently fall back to the deterministic engines if offline, unconfigured, or rate-limited (`429`).

---

## Build from Source

### Prerequisites
- **Node.js 20+** and **npm 10+**
- *(Optional, for Android APK)* **JDK 17+** and **Android SDK** (`platforms/android-35`, `build-tools/35.0.0`)

### Commands

```bash
# 1. Install dependencies
npm install

# 2. Run strict TypeScript typecheck (main + renderer)
npm run typecheck

# 3. Launch hot-reload development mode
npm run dev

# 4. Build production bundles (Electron main + Vite renderer/PWA)
npm run build

# 5. Regenerate all Windows ICO, PWA icons, and Android mipmaps from assets/brand/icon-1024.png
npm run icons

# 6. Package portable Windows x64 executable -> release/Verdant.gg-Portable.exe
npm run pack:exe
```

#### Build the Signed Android APK

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\build-apk.ps1 -JdkHome "<PATH_TO_JDK_17_OR_21>"
# Output: release\Verdant.gg-Companion.apk
```

---

## Tech Stack

- **Desktop Shell**: Electron 34 (`disableHardwareAcceleration()` CPU-rendered pipeline) + `electron-builder`
- **Frontend UI**: React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3 (Material Design 3 Lush Botanical Dark tokens), Lucide Icons
- **Networking & Sync**: Native Node.js `http`, `ws` WebSockets, `qrcode`, Riot LCU & Live Client Data APIs, Riot Data Dragon
- **Optional AI**: Official `@google/genai` SDK (`interactions.create` structured JSON, default `gemini-4-hydrogen`)
- **Mobile Companion**: Native Java Android Activity + WebView (`minSdk 24` / `targetSdk 35`) with Android 8+ Adaptive Icons + PWA fallback

---

## Contributing & License

Contributions, champion preset PRs, and beta bug reports are welcome! See [**`CONTRIBUTING.md`**](CONTRIBUTING.md) and [**`CHANGELOG.md`**](CHANGELOG.md).

Licensed under the [**MIT License**](LICENSE).

---

<sub>
  <strong>Legal Notice:</strong> Verdant.gg isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
</sub>
