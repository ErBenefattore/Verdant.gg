# Contributing to Verdant.gg

Thank you for your interest in contributing to **Verdant.gg**! Whether you want to add new champion presets, refine matchup/build heuristics, improve the Material Design 3 UI, or polish the Android Companion app, your help is welcome.

---

## Development Setup

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **Windows 10/11** (for Electron desktop + LCU integration and `.exe` packaging)
- *(Optional, for Android APK builds)* **JDK 17+** and **Android SDK** (`platforms/android-35` & `build-tools/35.0.0`)

### Clone & Run Locally

```bash
git clone https://github.com/ErBenefattore/Verdant.gg.git
cd Verdant.gg
npm install

# Run in hot-reload dev mode
npm run dev
```

You don't need League of Legends open to develop or test! Click **Mock Match State** in the top status bar to switch between simulated Champ Select drafts and Live In-Game scenarios.

---

## Codebase Map

| Path | Responsibility |
| --- | --- |
| `electron/main.ts` | Electron lifecycle, `app.disableHardwareAcceleration()`, `Ctrl+Shift+O` overlay window, IPC wiring |
| `src/main/core/orchestrator.ts` | Central state machine coordinating LCU, Live Game, Data Dragon, solvers, Gemini, and LAN bridge |
| `src/main/engine/champSelectVoter.ts` | Deterministic `0.1–5.0` draft scoring algorithm |
| `src/main/engine/runeAndBuildPresets.ts` | 3-option rune presets (official Riot perk IDs), summoner pairings, and generic build plans |
| `src/main/engine/buildSolver.ts` | Live 2-second game telemetry analysis, enemy threat scoring, item pivots, and recall gold breakpoints |
| `src/main/engine/geminiCoach.ts` | Optional event-driven `@google/genai` refinements (strictly PC main process, `>= 45s` cooldown) |
| `src/main/services/lcuClient.ts` | Lockfile discovery, single-slot `[LushCoach]` rune replacement, summoner & item-set pushes |
| `src/main/server/mobileBridge.ts` | Local HTTP + WebSocket LAN server (`:3847`) + QR code generator |
| `src/renderer/` | React + Tailwind Material Design 3 Lush Botanical Dark UI (Desktop, Overlay, Mobile PWA) |
| `android/` | Native Android Companion APK (`MainActivity.java`, Adaptive Icons, Wi-Fi Auto-Find scanner) |
| `assets/` | Master brand icons, wordmark, hero banners, and showcase gallery |

---

## Quality Checklist Before Opening a PR

1. **Strict TypeScript Check**: Run `npm run typecheck` and `npm run build` with zero errors.
2. **Preserve Zero-GPU Architecture**: Keep `app.disableHardwareAcceleration()` intact and never move heavy polling, solvers, or API keys into the renderer or mobile client.
3. **Preserve Single-Slot Rune Hygiene**: Never create duplicate `[LushCoach]` rune pages — always update/replace the tracked `managedRunePageId`.
4. **Test Offline / Deterministic Mode**: Verify features work cleanly when `GEMINI_API_KEY` is blank.
5. **Re-run Icon Pipeline (if updating art)**: Run `npm run icons` if you modify `assets/brand/icon-1024.png`.

---

## Reporting Issues & Suggesting Features

Use the GitHub Issue templates in `.github/ISSUE_TEMPLATE/` to report bugs (including League patch version and whether you tested in Live LCU or Mock Mode) or propose new champions, rune presets, and quality-of-life improvements.
