# Verdant.gg — Brand & Visual Gallery

<div align="center">
  <img src="../assets/brand/logo-wordmark.png" alt="Verdant.gg Horizontal Wordmark" width="880" />
</div>

Welcome to the official **Verdant.gg** media, logo, icon, and showcase gallery. Every visual asset follows Verdant.gg's **Material Design 3 — Lush Botanical Dark** design language so the Windows desktop app, borderless overlay, Android companion APK, PWA, and GitHub repository share one cohesive identity.

---

## Hero & Social Showcase

### Flagship Hero Banner (`1280 × 720`)
![Verdant.gg Hero Banner](../assets/gallery/hero-banner.png)

### GitHub Social Preview & Public Beta Card (`1280 × 720` / `1280 × 640`)
![Verdant.gg Public Beta Social Preview](../assets/gallery/social-preview.png)

### Android Store / Release Feature Graphic (`1024 × 500`)
![Verdant.gg Android Feature Graphic](../assets/gallery/android-feature-graphic.png)

---

## Feature Showcase Banners

### 1. Dynamic `0.1–5.0` Draft Voting & Clean Single-Slot Runes
![Draft Voting and Single-Slot Runes](../assets/gallery/feature-draft-runes.png)

### 2. Dynamic Live In-Game Build Solver & Zero-GPU Architecture
![Dynamic Live Build Solver](../assets/gallery/feature-live-solver.png)

### 3. LAN Mobile Second-Screen Companion (Android APK) & Borderless Overlay
![LAN Mobile Companion and Borderless Overlay](../assets/gallery/feature-mobile-overlay.png)

---

## App Icons & Logos

<div align="center">
  <table>
    <tr>
      <td align="center" width="50%">
        <img src="../assets/brand/icon-1024.png" alt="Verdant.gg Master Full-Bleed Icon" width="240" /><br />
        <strong>Master Full-Bleed Icon (<code>1024×1024</code>)</strong><br />
        <sub>Source for Android Adaptive Icons & Store Listings</sub>
      </td>
      <td align="center" width="50%">
        <img src="../assets/brand/icon-rounded-512.png" alt="Verdant.gg Squircle Desktop & PWA Icon" width="240" /><br />
        <strong>Rounded Squircle Icon (<code>512×512</code>)</strong><br />
        <sub>Embedded in Windows <code>.exe</code>, Electron Window, PWA & UI</sub>
      </td>
    </tr>
  </table>
</div>

---

## Design Tokens (Material Design 3 — Lush Botanical Dark)

| Token | Hex | Role |
| --- | --- | --- |
| `m3-surface` | `#0E1511` | Primary obsidian-forest canvas & Android status/nav bars |
| `m3-surface-container` | `#1A221D` | Elevated cards, draft panels, and setup containers (`28px` radius) |
| `m3-surface-high` | `#242C27` | Interactive controls, chips, and input fields (`16px` radius) |
| `m3-primary` | `#7EDA9E` | Luminous verdant emerald accent, active state pills, primary CTAs |
| `m3-primary-container` | `#00522C` | Deep botanical emerald badges and active rune/summoner containers |
| `m3-on-primary-container` | `#9AF7B9` | Mint-emerald highlight text & botanical filigree |
| `m3-tertiary` | `#D8C58D` | Antique metallic gold for gold breakpoints, recall plans & icon bevels |
| `m3-error` | `#FFB4AB` | High-priority enemy threat callouts and error states |

- **Display / UI Typography**: `Plus Jakarta Sans`, `Inter`, system sans-serif
- **Numeric / Telemetry Typography**: `JetBrains Mono` (`0.1–5.0` draft scores, gold breakpoints, KDA, patch tags)
- **Motion Curve**: Material Design 3 standard emphasized easing `cubic-bezier(0.2, 0, 0, 1)`

---

## Asset Manifest & Platform Targets

| Asset Path | Dimensions | Target Usage |
| --- | --- | --- |
| `assets/brand/icon-1024.png` | `1024 × 1024` | Master full-bleed app icon source |
| `assets/brand/icon-rounded-512.png` | `512 × 512` | Squircle brand mark with `#7EDA9E` rim |
| `assets/brand/logo-wordmark.png` | `1280 × 720` | Horizontal dark-mode wordmark lockup |
| `assets/gallery/hero-banner.png` | `1280 × 720` | Flagship README & Desktop Standby Hero |
| `assets/gallery/social-preview.png` | `1280 × 720` | Beta release & showcase card |
| `assets/gallery/github-social-1280x640.png` | `1280 × 640` | GitHub repository social preview (2:1) |
| `assets/gallery/android-feature-graphic.png` | `1024 × 500` | Android companion store/release graphic |
| `assets/gallery/feature-draft-runes.png` | `1280 × 720` | Draft Voting & Single-Slot Runes showcase |
| `assets/gallery/feature-live-solver.png` | `1280 × 720` | Dynamic Live Build Solver showcase |
| `assets/gallery/feature-mobile-overlay.png` | `1280 × 720` | LAN Mobile APK & Overlay HUD showcase |
| `build/icon.ico` | Multi-res `16–256px` | Embedded Windows `Verdant.gg-Portable.exe` icon |
| `android/.../mipmap-*/ic_launcher*.png` | `48–192px` + `108–432px` | Android legacy, round, and API 26+ Adaptive Icons |
| `android/.../drawable-nodpi/verdant_*` | `192×192` & `960×540` | Native Android Companion setup card hero & top-bar logo |
| `src/renderer/public/icon-*.png` | `180`, `192`, `512px` + `.ico` | PWA install icons, Apple touch icon, Electron window & UI logo |

To regenerate all platform icons and drawables from `assets/brand/icon-1024.png`, run:

```bash
npm run icons
```
