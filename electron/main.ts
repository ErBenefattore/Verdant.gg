import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { app, BrowserWindow, globalShortcut, ipcMain, screen } from 'electron';
import { IPC_CHANNELS } from '../src/shared/ipc';
import type { ClientCommand } from '../src/shared/types';
import { VerdantOrchestrator } from '../src/main/core/orchestrator';

// Load local .env strictly in the main process (never exposed to renderer or mobile).
// Checks: portable exe directory (if packaged), current working directory, and userData.
const envCandidates = [
  process.env.PORTABLE_EXECUTABLE_DIR
    ? path.join(process.env.PORTABLE_EXECUTABLE_DIR, '.env')
    : null,
  path.join(path.dirname(process.execPath), '.env'),
  path.join(process.cwd(), '.env'),
].filter((p): p is string => Boolean(p));

for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
    break;
  }
}
dotenv.config();

// CRITICAL PERFORMANCE RULE: Disable GPU hardware acceleration BEFORE app.whenReady()
// so Chromium uses ultra-lightweight CPU rendering and never competes with League's GPU pipeline.
app.disableHardwareAcceleration();

let mainWindow: BrowserWindow | null = null;
let orchestrator: VerdantOrchestrator | null = null;
let isOverlayMode = false;
let savedDesktopBounds: Electron.Rectangle | null = null;

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.join(resolveDistDir(), 'icon-512.png'),
    path.resolve(__dirname, '../../build/icon.ico'),
    path.resolve(__dirname, '../../build/icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function createWindow(overlay: boolean): BrowserWindow {
  const display = screen.getPrimaryDisplay();
  const { width: screenW, height: screenH } = display.workAreaSize;

  const bounds: Electron.Rectangle = overlay
    ? {
        width: 410,
        height: Math.min(760, screenH - 80),
        x: Math.max(20, screenW - 430),
        y: 40,
      }
    : savedDesktopBounds ?? {
        width: Math.min(1380, screenW - 80),
        height: Math.min(880, screenH - 60),
        x: Math.max(40, Math.round((screenW - Math.min(1380, screenW - 80)) / 2)),
        y: Math.max(30, Math.round((screenH - Math.min(880, screenH - 60)) / 2)),
      };

  const win = new BrowserWindow({
    ...bounds,
    minWidth: overlay ? 360 : 960,
    minHeight: overlay ? 480 : 640,
    frame: !overlay,
    transparent: false,
    alwaysOnTop: overlay,
    resizable: true,
    backgroundColor: '#0E1511',
    icon: resolveAppIcon(),
    title: 'Verdant.gg — LoL Draft & Itemization Coach',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (overlay) {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  const devUrl = process.env.VITE_DEV_SERVER_URL ?? (!app.isPackaged && process.env.NODE_ENV !== 'production' ? 'http://127.0.0.1:5173' : null);

  const distHtml = path.join(resolveDistDir(), 'index.html');
  if (devUrl) {
    void win.loadURL(devUrl).catch(() => {
      // Fallback to built dist/index.html when Vite dev server is not running
      void win.loadFile(distHtml);
    });
  } else {
    void win.loadFile(distHtml);
  }

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
  });

  return win;
}

function toggleOverlayMode(): boolean {
  if (mainWindow && !isOverlayMode) {
    savedDesktopBounds = mainWindow.getBounds();
  }
  isOverlayMode = !isOverlayMode;

  const oldWindow = mainWindow;
  mainWindow = createWindow(isOverlayMode);
  if (oldWindow && !oldWindow.isDestroyed()) {
    oldWindow.close();
  }
  orchestrator?.setOverlayMode(isOverlayMode);
  return isOverlayMode;
}

function resolveDistDir(): string {
  // When packaged with electron-builder + asarUnpack: ["dist/**"], dist lives in app.asar.unpacked/dist
  const unpackedDist = path.join(process.resourcesPath, 'app.asar.unpacked', 'dist');
  if (app.isPackaged && fs.existsSync(path.join(unpackedDist, 'index.html'))) {
    return unpackedDist;
  }
  return path.resolve(__dirname, '../../dist');
}

app.whenReady().then(async () => {
  // Also allow .env inside userData folder if not found next to the executable
  const userDataEnv = path.join(app.getPath('userData'), '.env');
  if (!process.env.GEMINI_API_KEY && fs.existsSync(userDataEnv)) {
    dotenv.config({ path: userDataEnv });
  }

  const staticDir = resolveDistDir();

  orchestrator = new VerdantOrchestrator({
    userDataPath: app.getPath('userData'),
    staticDir,
    emitToRenderer: (channel, payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
      }
    },
    onToggleOverlay: () => toggleOverlayMode(),
  });

  ipcMain.handle(IPC_CHANNELS.GET_SNAPSHOT, () => orchestrator!.getSnapshot());
  ipcMain.handle(IPC_CHANNELS.DISPATCH_COMMAND, (_event, cmd: ClientCommand) =>
    orchestrator!.handleCommand(cmd)
  );

  await orchestrator.start();

  mainWindow = createWindow(false);

  // Register global shortcut Ctrl+Shift+O for borderless alwaysOnTop overlay mode
  globalShortcut.register('CommandOrControl+Shift+O', () => {
    toggleOverlayMode();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow(isOverlayMode);
    }
  });
});

app.on('before-quit', () => {
  globalShortcut.unregisterAll();
  void orchestrator?.stop();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
