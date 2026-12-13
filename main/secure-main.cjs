'use strict';
const { app, BrowserWindow, Menu, dialog, session, shell } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { INBOX_URL, isInstagramURL } = require('./navigation-policy.cjs');
let mainWindow;

function createWindow() {
  if (process.argv.includes('--live-instagram')) return createLiveWindow();
  const demoSession = session.fromPartition('persist:igdm-local-demo');
  demoSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  demoSession.setPermissionCheckHandler(() => false);
  demoSession.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (_details, callback) => callback({ cancel: true }));
  mainWindow = new BrowserWindow({
    title: 'IGdm — local demo', width: 1100, height: 780, minWidth: 480, minHeight: 520,
    icon: path.join(__dirname, '../browser/img/icon.png'),
    webPreferences: { session: demoSession, nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true, webviewTag: false, navigateOnDragDrop: false }
  });
  const demoPath = path.join(__dirname, '../demo/index.html');
  const demoURL = pathToFileURL(demoPath).href;
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  for (const eventName of ['will-navigate', 'will-redirect']) {
    mainWindow.webContents.on(eventName, (event, destination) => { if (destination !== demoURL) event.preventDefault(); });
  }
  mainWindow.webContents.on('will-attach-webview', event => event.preventDefault());
  mainWindow.on('closed', () => { mainWindow = null; });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Demo', submenu: [{ role: 'reload' }, { role: process.platform === 'darwin' ? 'close' : 'quit' }] },
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }
  ]));
  mainWindow.loadFile(demoPath).catch(error => dialog.showErrorBox('Demo could not load', error.message));
}

function createLiveWindow() {
  const instagramSession = session.fromPartition('persist:igdm-official');
  instagramSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  instagramSession.setPermissionCheckHandler(() => false);
  mainWindow = new BrowserWindow({
    title: 'IGdm', width: 1100, height: 780, minWidth: 480, minHeight: 520,
    icon: path.join(__dirname, '../browser/img/icon.png'),
    webPreferences: {
      session: instagramSession, nodeIntegration: false, contextIsolation: true,
      sandbox: true, webSecurity: true, allowRunningInsecureContent: false,
      webviewTag: false, navigateOnDragDrop: false
    }
  });
  const contents = mainWindow.webContents;
  mainWindow.once('ready-to-show', () => { if (!mainWindow?.isDestroyed()) mainWindow.show(); });
  const inbox = () => { if (!contents.isDestroyed()) void contents.loadURL(INBOX_URL).catch(() => {}); };
  const browser = () => void shell.openExternal(INBOX_URL);
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  for (const name of ['will-navigate', 'will-redirect']) {
    contents.on(name, (event, destination) => { if (!isInstagramURL(destination)) event.preventDefault(); });
  }
  contents.on('will-attach-webview', event => event.preventDefault());
  let errorDialogOpen = false;
  contents.on('did-fail-load', async (_event, code, _description, _url, isMainFrame) => {
    if (!isMainFrame || code === -3 || mainWindow?.isDestroyed() || errorDialogOpen) return;
    errorDialogOpen = true;
    try {
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'error', title: 'Instagram could not load',
        message: 'Check your connection and try again.',
        detail: 'If Instagram does not support sign-in in this desktop window, use its official website in your browser.',
        buttons: ['Retry', 'Open Instagram in browser', 'Close'], defaultId: 0, cancelId: 2
      });
      if (response === 0) inbox();
      if (response === 1) browser();
    } finally { errorDialogOpen = false; }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { label: 'Instagram', submenu: [
      { label: 'Inbox', accelerator: 'CmdOrCtrl+Shift+H', click: inbox },
      { label: 'Open Instagram in browser', click: browser },
      { type: 'separator' },
      { label: 'Clear Instagram session…', click: async () => {
        const { response } = await dialog.showMessageBox(mainWindow, {
          type: 'question', message: 'Sign out of this desktop window?',
          detail: 'This removes Instagram cookies, cache, and site storage from IGdm. You will need to sign in again.',
          buttons: ['Cancel', 'Sign out'], defaultId: 0, cancelId: 0
        });
        if (response !== 1 || mainWindow?.isDestroyed()) return;
        contents.stop();
        await instagramSession.clearStorageData();
        await instagramSession.clearCache();
        inbox();
      } },
      { type: 'separator' }, { role: process.platform === 'darwin' ? 'close' : 'quit' }
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] },
    { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'About this version', click: () => void dialog.showMessageBox(mainWindow, {
      type: 'info', message: 'IGdm — official Instagram messaging',
      detail: 'Instagram handles your sign-in in a sandboxed window. This version does not use a private API, collect your password, or install updates from the original fork. Camera, microphone, notifications, and new windows are disabled. Use your browser for features that need those permissions.'
    }) }] }
  ]));
  inbox();
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); } });
  app.whenReady().then(createWindow);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
