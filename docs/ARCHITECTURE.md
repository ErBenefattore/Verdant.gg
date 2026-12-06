# Verdant.gg — System Architecture

Verdant.gg is architected from first principles around **zero GPU contention with League of Legends**, **clean single-slot LCU automation**, **100% offline deterministic reliability**, and **low-latency LAN second-screen synchronization**.

---

## High-Level Data Flow

```mermaid
flowchart TB
    subgraph Riot["Riot Local Clients (127.0.0.1)"]
        LCU["League Client Update (LCU API)<br/>lockfile + HTTPS Basic Auth"]
        LIVE["Live Client Data API<br/>https://127.0.0.1:2999/liveclientdata/allgamedata"]
    end

    subgraph Main["Electron Node.js Main Process (Single Source of Truth)"]
        ORCH["VerdantOrchestrator<br/>src/main/core/orchestrator.ts"]
        DD["DataDragonService<br/>Patch, Champion, Item & Rune Cache"]
        VOTER["ChampSelectVoter<br/>0.1–5.0 Deterministic Draft Scorer"]
        PRESETS["RuneAndBuildPresets<br/>3 Presets + Official Riot Perk IDs"]
        SOLVER["DynamicBuildSolver<br/>2s Telemetry, Threats & Recall Plans"]
        GEMINI["GeminiCoach (Optional)<br/>@google/genai · PC-Only · >=45s Cooldown"]
        MOCK["MockMatchSimulator<br/>Offline Draft & Live Scenarios"]
        BRIDGE["MobileBridgeServer<br/>LAN HTTP + WebSocket (:3847) + QR"]
    end

    subgraph Clients["Thin UI Clients (CPU-Rendered / Mobile)"]
        DESK["Windows Desktop UI<br/>React + Tailwind M3 (Zero-GPU)"]
        OVL["Borderless Always-On-Top Overlay<br/>Ctrl+Shift+O"]
        APK["Native Android APK<br/>Auto-Find Wi-Fi + FLAG_KEEP_SCREEN_ON"]
        PWA["Mobile Browser PWA<br/>http://<PC_LAN_IP>:3847/mobile"]
    end

    LCU <--> ORCH
    LIVE --> ORCH
    DD --> ORCH
    ORCH <--> VOTER
    ORCH <--> PRESETS
    ORCH <--> SOLVER
    ORCH <--> GEMINI
    ORCH <--> MOCK

    ORCH <-->|Electron IPC| DESK
    ORCH <-->|Electron IPC| OVL
    ORCH <--> BRIDGE
    BRIDGE <-->|LAN WebSocket + REST| APK
    BRIDGE <-->|LAN WebSocket + REST| PWA
```

---

## Core Engineering Pillars

### 1. Zero-GPU Impact Desktop Rendering
In `electron/main.ts`, `app.disableHardwareAcceleration()` is invoked **before** `app.whenReady()`.
- Chromium composites the Material Design 3 UI entirely on CPU threads, never allocating DirectX/Vulkan/OpenGL GPU contexts or fighting League of Legends for VRAM or shader queues.
- All polling loops (LCU, Live Client Data API), Data Dragon JSON indexing, draft/itemization solvers, WebSocket broadcasting, and optional Gemini calls execute inside the Node.js **main process** so the renderer stays ultra-lightweight.

### 2. Clean Single-Slot `[LushCoach]` Rune Hygiene
Most League companion apps spam your rune page list with duplicate pages every match. Verdant.gg prevents this by design (`src/main/services/lcuClient.ts`):
1. Persists `managedRunePageId` inside Electron `userData`.
2. On Champ Select entry, audits existing rune pages and cleans up any stale `[LushCoach]` pages left from previous sessions.
3. Updates or replaces the **single managed slot** in place using official Riot `runesReforged.json` perk IDs.
4. Pushes paired Summoner Spells via `PATCH /lol-champ-select/v1/session/my-selection` and syncs paired generic item sets with graceful fallback whenever an LCU endpoint is locked or restricted (e.g., Swiftplay / ARAM).

### 3. Deterministic-First Engines + Optional Event-Driven Gemini AI
Verdant.gg works **100% offline and deterministically** with zero API key configured:
- **Draft Voting (`src/main/engine/champSelectVoter.ts`)**: Evaluates every champion in your customizable pool on a strict `0.1–5.0` scale (step `0.1`, mapped to `S+ / S / A / B / C / D` tiers) using ally AD/AP ratio, frontline/hard-CC count, enemy tank/healer/shielder/kite pressure, and curated lane matchup/synergy matrices.
- **Live Build Solver (`src/main/engine/buildSolver.ts`)**: Polls `127.0.0.1:2999/liveclientdata/allgamedata` every 2 seconds, anchored to the generic item path of whichever of the 3 rune presets you selected in Champ Select. Dynamically calculates enemy Armor/MR estimates, healing/shielding scores, high-priority fed threats, item pivots, and exact component **Gold Breakpoints** (e.g., Sheen `900g`, Tiamat `1200g`, Lost Chapter `1200g`, B.F. Sword `1300g`).
- **Optional Gemini Coaching (`src/main/engine/geminiCoach.ts`)**: When `GEMINI_API_KEY` is provided in `.env` on the PC, event-driven structured JSON calls via `@google/genai` (`gemini-4-hydrogen` default) refine draft scores (strictly clamped to `±0.8`) and provide matchup/pivot coaching with a hard `>= 45s` cooldown and silent fallback on offline or `429` rate limits. The key never leaves the PC main process.

### 4. LAN Mobile Second-Screen Bridge & Native Android APK
- `src/main/server/mobileBridge.ts` binds an HTTP static server (serving the built Vite bundle + PWA manifest) and a `ws` WebSocket server on port `3847` (configurable via `VERDANT_MOBILE_PORT`).
- Intelligently prioritizes real Wi-Fi/Ethernet LAN IPv4 interfaces (`192.168.*`, `10.*`, `172.16–31.*`) while deprioritizing virtual adapters (WSL, Hyper-V, Docker, VMware, VirtualBox) when generating the QR pairing URL.
- **Native Android Companion (`android/app/src/main/java/gg/verdant/companion/MainActivity.java`)**:
  - Lightweight, zero-bloat native Android Activity + WebView with Material Design 3 Lush Botanical Dark setup screen.
  - **Auto-Find PC on Wi-Fi**: Detects the phone's current `/24` Wi-Fi subnet and concurrently probes `:3847/api/snapshot` across 24 worker threads to discover your PC automatically in ~1–3 seconds.
  - **Native Awake Lock**: Uses `WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON` (no browser HTTPS WakeLock restriction over plain LAN HTTP!) with a one-tap `Awake: ON / OFF` chip in the top bar.
  - Commands sent from the phone (switching between the 3 Rune/Summoner/Build presets, triggering LCU pushes, toggling mock scenarios) travel over LAN WebSocket directly to `VerdantOrchestrator` on the PC.
