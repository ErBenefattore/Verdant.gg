import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { app, BrowserWindow, globalShortcut, ipcMain, Menu, screen } from 'electron';
import { IPC_CHANNELS } from '../src/shared/ipc';
import type { ClientCommand, UserSettings } from '../src/shared/types';
import { VerdantOrchestrator } from '../src/main/core/orchestrator';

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
let overlayWindow: BrowserWindow | null = null;
let orchestrator: VerdantOrchestrator | null = null;
let overlayEditMode = false;

function resolveDistDir(): string {
  const unpackedDist = path.join(process.resourcesPath, 'app.asar.unpacked', 'dist');
  if (app.isPackaged && fs.existsSync(path.join(unpackedDist, 'index.html'))) {
    return unpackedDist;
  }
  return path.resolve(__dirname, '../../dist');
}

function resolveAppIcon(): string | undefined {
  const candidates = [
    path.join(resolveDistDir(), 'icon-512.png'),
    path.resolve(__dirname, '../../build/icon.ico'),
    path.resolve(__dirname, '../../build/icon.png'),
  ];
  return candidates.find((p) => fs.existsSync(p));
}

function loadRendererTarget(win: BrowserWindow, query = ''): void {
  const devUrl =
    process.env.VITE_DEV_SERVER_URL ??
    (!app.isPackaged && process.env.NODE_ENV !== 'production' ? 'http://127.0.0.1:5173' : null);

  const distHtml = path.join(resolveDistDir(), 'index.html');
  if (devUrl) {
    void win.loadURL(`${devUrl}${query}`).catch(() => {
      void win.loadFile(distHtml, query ? { search: query } : undefined);
    });
  } else {
    void win.loadFile(distHtml, query ? { search: query } : undefined);
  }
}

function createMainWindow(): BrowserWindow {
  const display = screen.getPrimaryDisplay();
  const { width: screenW, height: screenH } = display.workAreaSize;
  const width = Math.min(1380, screenW - 80);
  const height = Math.min(860, screenH - 60);

  const win = new BrowserWindow({
    width,
    height,
    x: Math.max(40, Math.round((screenW - width) / 2)),
    y: Math.max(30, Math.round((screenH - height) / 2)),
    minWidth: 1024,
    minHeight: 640,
    frame: false,
    transparent: false,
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

  win.removeMenu();
  win.setMenuBarVisibility(false);
  loadRendererTarget(win);

  win.on('closed', () => {
    if (mainWindow === win) {
      mainWindow = null;
    }
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.close();
      overlayWindow = null;
    }
  });

  return win;
}

function ensureOverlayWindow(): BrowserWindow {
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    return overlayWindow;
  }

  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;

  const win = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.removeMenu();
  win.setMenuBarVisibility(false);
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });

  loadRendererTarget(win, '?view=overlay');

  win.on('closed', () => {
    if (overlayWindow === win) {
      overlayWindow = null;
    }
  });

  overlayWindow = win;
  return win;
}

function syncOverlayWindowVisibility(params: {
  shouldShow: boolean;
  editMode: boolean;
}): void {
  overlayEditMode = params.editMode;
  if (!params.shouldShow && !params.editMode) {
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      overlayWindow.hide();
    }
    return;
  }

  const win = ensureOverlayWindow();
  win.setFocusable(params.editMode);
  if (params.editMode) {
    win.setIgnoreMouseEvents(false);
    win.show();
    win.focus();
  } else {
    win.setIgnoreMouseEvents(true, { forward: true });
    win.showInactive();
  }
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

app.whenReady().then(async () => {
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
      if (overlayWindow && !overlayWindow.isDestroyed()) {
        overlayWindow.webContents.send(channel, payload);
      }
    },
    onToggleOverlay: () => {
      overlayEditMode = !overlayEditMode;
      syncOverlayWindowVisibility({ shouldShow: overlayEditMode, editMode: overlayEditMode });
      return overlayEditMode;
    },
    onSyncOverlayWindow: (shouldShow, editMode) => {
      syncOverlayWindowVisibility({ shouldShow, editMode });
    },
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

  mainWindow = createMainWindow();

  // Ctrl+Shift+O toggles interactive Overlay Layout Edit Mode (drag & position all 5 HUD widgets)
  globalShortcut.register('CommandOrControl+Shift+O', () => {
    void orchestrator?.handleCommand({
      type: 'set-overlay-edit-mode',
      enabled: !overlayEditMode,
    });
  });

  // Alt+I brings up the Itemization & Coach view/settings directly from in-game
  globalShortcut.register('Alt+I', () => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      mainWindow = createMainWindow();
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send(IPC_CHANNELS.OPEN_ITEMIZATION_COACH);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createMainWindow();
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
