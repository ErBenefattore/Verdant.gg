const { execFileSync } = require('node:child_process');
const path = require('node:path');

// Regenerates Windows ICO/PNG, PWA icons, and Android mipmaps/drawables
// directly from the master Verdant.gg artwork in assets/brand/icon-1024.png.
const scriptPath = path.resolve(__dirname, 'build-brand-assets.ps1');

execFileSync(
  'powershell',
  ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
  { stdio: 'inherit' }
);
