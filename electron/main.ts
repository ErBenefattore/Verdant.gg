import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { app, BrowserWindow, globalShortcut, ipcMain, Menu, screen } from 'electron';
import { IPC_CHANNELS } from '../src/shared/ipc';
import type { ClientCommand, UserSettings } from '../src/shared/types';
import { VerdantOrchestrator } from '../src/main/core/orchestrator';

// Load local .env strictly in the main process (never exposed to renderer or mobile).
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

// Read GPU hardware acceleration preference synchronously BEFORE app.whenReady().
// Default is TRUE because League of Legends is CPU-bound, so offloading Electron UI
// compositing to the GPU keeps CPU headroom free for League.
function readHardwareAccelPreference(): boolean {
  try {
    const settingsPath = path.join(app.getPath('userData'), 'settings.json');
    if (!fs.existsSync(settingsPath)) return true;
    const parsed = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as Partial<UserSettings>;
    if (typeof parsed.hardwareAcceleration === 'boolean') {
      return parsed.hardwareAcceleration;
    }
  } catch {
    // Fallback to GPU enabled
  }
  return true;
}

const hardwareAccelerationActive = readHardwareAccelPreference();
if (!hardwareAccelerationActive) {
  app.disableHardwareAcceleration();
}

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
        height: Math.min(860, screenH - 60),
        x: Math.max(40, Math.round((screenW - Math.min(1380, screenW - 80)) / 2)),
        y: Math.max(30, Math.round((screenH - Math.min(860, screenH - 60)) / 2)),
      };

  const win = new BrowserWindow({
    ...bounds,
    minWidth: overlay ? 360 : 1024,
    minHeight: overlay ? 480 : 640,
    frame: false,
    transparent: false,
    alwaysOnTop: overlay,
    resizable: true,
    backgroundColor: '#0B0D0F',
    icon: resolveAppIcon(),
    title: 'Verdant.gg',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Completely strip native menu bar so pressing Alt never opens File/Edit/View...
  win.removeMenu();
  win.setMenuBarVisibility(false);

  if (overlay) {
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  }

  const devUrl =
    process.env.VITE_DEV_SERVER_URL ??
    (!app.isPackaged && process.env.NODE_ENV !== 'production' ? 'http://127.0.0.1:5173' : null);

  const distHtml = path.join(resolveDistDir(), 'index.html');
  if (devUrl) {
    void win.loadURL(devUrl).catch(() => {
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

function handleWindowControl(action: 'minimize' | 'maximize' | 'close'): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (action === 'minimize') {
    mainWindow.minimize();
  } else if (action === 'maximize') {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  } else if (action === 'close') {
    mainWindow.close();
  }
}

function resolveDistDir(): string {
  const unpackedDist = path.join(process.resourcesPath, 'app.asar.unpacked', 'dist');
  if (app.isPackaged && fs.existsSync(path.join(unpackedDist, 'index.html'))) {
    return unpackedDist;
  }
  return path.resolve(__dirname, '../../dist');
}

app.whenReady().then(async () => {
  // Strip application menu globally so Alt never invokes File/Edit/View
  Menu.setApplicationMenu(null);

  const userDataEnv = path.join(app.getPath('userData'), '.env');
  if (!process.env.GEMINI_API_KEY && fs.existsSync(userDataEnv)) {
    dotenv.config({ path: userDataEnv });
  }

  const staticDir = resolveDistDir();

  orchestrator = new VerdantOrchestrator({
    userDataPath: app.getPath('userData'),
    staticDir,
    appVersion: app.getVersion(),
    hardwareAccelerationActive,
    emitToRenderer: (channel, payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, payload);
      }
    },
    onToggleOverlay: () => toggleOverlayMode(),
    onWindowControl: (action) => handleWindowControl(action),
    onRestartApp: () => {
      app.relaunch();
      app.exit(0);
    },
  });

  ipcMain.handle(IPC_CHANNELS.GET_SNAPSHOT, () => orchestrator!.getSnapshot());
  ipcMain.handle(IPC_CHANNELS.DISPATCH_COMMAND, (_event, cmd: ClientCommand) =>
    orchestrator!.handleCommand(cmd)
  );

  await orchestrator.start();

  mainWindow = createWindow(false);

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
