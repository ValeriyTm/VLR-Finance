import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'path';
import { SecureTokenStore } from './secure-store';

const store = new SecureTokenStore();
let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    mainWindow.loadFile(join(__dirname, '../../dist-renderer/index.html'));
  }
}

function registerIpc(): void {
  ipcMain.handle('auth:storeRefreshToken', async (_e, token: unknown) => {
    if (typeof token !== 'string' || token.length === 0 || token.length > 8192) {
      throw new Error('Invalid refresh token');
    }
    await store.setRefreshToken(token);
    return true;
  });

  ipcMain.handle('auth:getRefreshToken', async () => store.getRefreshToken());

  ipcMain.handle('auth:clearTokens', async () => {
    await store.clearTokens();
    return true;
  });

  ipcMain.handle('auth:getKeytarStatus', () => store.isKeytarAvailable());
}

app.whenReady().then(async () => {
  await store.init();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
