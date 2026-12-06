# Changelog

All notable changes to **Verdant.gg** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0-beta.2] — 2026-12-06 (Beta 2 — iTero Overhaul & Online Gemini AI)

### Highlights
- **iTero-Inspired Homescreen & Clean Obsidian UI**: Redesigned the entire desktop client with a sharp dark esports aesthetic, custom frameless window controls, and zero Alt-key native menu bar.
- **Direct Riot Login & Match History**: Auto-signs in via the running League Client (zero API key needed) or looks up any Riot ID (`Name#Tag` + Region) via Riot API with Match History, Account Statistics, Champion Statistics, Ranked Solo LP Graph, and AI Draft/Macro Score rings.
- **Full iTero Feature Suite**: Added **Macro Coach** (post-game match review), **Live Patch Tier List**, **Draft Simulator**, and **Patch Meta & Counter Explorer**.
- **Online Gemini Search AI (`gemini-4-hydrogen`)**: Live draft helper, live build coach, tier list, and macro coach now ground recommendations in current-patch web statistics and community reports (strictly ignoring outdated patches/seasons).
- **All-Champion Meta Recommendations**: Removed the personal champion pool restriction so draft recommendations evaluate all viable champions in the current meta.
- **Direct In-App Pick & Ban**: Hover, Lock In, or Ban any champion directly from within Verdant.gg during Champ Select.
- **Linear In-Game Build Path + 12-Item Page + 1-Minute Live Coach Chatbot**: Clear linear progression strip (`Starter → Boots → Core 1 → Core 2 → Core 3 → Late Flex`), expanded 12-item situational/counter page, and an interactive in-game chatbot that posts 1-minute tactical updates and answers on-demand questions.
- **GPU Hardware Acceleration Option**: Configurable in Settings (enabled by default so League keeps CPU headroom) with one-click Restart to Apply.

### Removed
- Removed Mock Champ Select and Mock Live Match simulator features.
- Removed personal Champion Pool setting.
- Removed native Electron Alt-key menu bar (`File / Edit / View...`).

---

## [1.0.0-beta.1] — 2026-12-06 (Public Beta)

### Highlights
- **Initial Public Beta Release** featuring both the **Windows Portable Desktop App** (`Verdant.gg-Portable.exe`) and the **Native Android Second-Screen Companion** (`Verdant.gg-Companion.apk`).
- **Complete Verdant.gg Visual Identity & Gallery Kit**:
  - Bespoke Lush Botanical Emerald & Antique Gold "V" shield app icon embedded into Windows multi-resolution `.ico` (16–256px), Electron taskbar/window icon, PWA icons, and full Android multi-density + Android 8+ Adaptive Icon (`mipmap-anydpi-v26`) mipmaps.
  - Integrated hero banner and brand lockups across the Desktop Standby Dashboard, Android Companion Setup screen, Mobile HUD, and Borderless Overlay.

### Added
- **Zero-GPU Impact Desktop Architecture**: Disables Chromium GPU hardware acceleration prior to `app.whenReady()` so League of Legends keeps 100% of GPU headroom.
- **0.1–5.0 Dynamic Draft Voting Engine**: Scores your customizable champion pool (`Yasuo, Darius, Camille, Diana, Malzahar, Trundle, Nasus, Sion, Cho'Gath` by default) in real time based on ally damage balance, frontline/CC gaps, enemy tanks/healers/kite threats, and matchups.
- **3 Playable Rune Sets + Clean Single-Slot `[LushCoach]` Auto-Push**:
  - Official Riot `runesReforged.json` rune IDs with paired Summoner Spells and generic baseline item builds.
  - Tracks `managedRunePageId` in `userData` and replaces a single managed slot in place so your League rune dropdown never fills with duplicates.
- **Dynamic In-Game Build Solver**:
  - Polls Riot's local Live Client Data API (`https://127.0.0.1:2999/liveclientdata/allgamedata`) every 2 seconds.
  - Tracks enemy Armor/MR averages, Healing/Shielding scores, High-Priority Enemy Threats, Recall Plans, and exact component Gold Breakpoints.
- **LAN Mobile Second-Screen Companion (Android APK + Installable PWA)**:
  - Embedded HTTP + WebSocket bridge on LAN port `3847` with QR code pairing modal.
  - Native Android Companion APK with 1-tap **Auto-Find PC on Wi-Fi** subnet scanner and native `FLAG_KEEP_SCREEN_ON` Awake toggle.
  - Remote preset switching and direct LCU rune/summoner/build pushes from your phone.
- **Borderless Always-On-Top Overlay Mode**: Instant toggle anywhere with `Ctrl+Shift+O`.
- **Interactive Mock Match Simulator**: Test Champ Select voting, rune/summoner LCU pushes, and Live In-Game gold breakpoints without launching League of Legends.
- **Optional Event-Driven Gemini AI Refinements**: Uses `@google/genai` (default `gemini-4-hydrogen`) strictly inside the PC main process with a `>= 45s` cooldown and automatic offline/deterministic fallback.
