const { app, BrowserWindow, protocol, session, shell } = require('electron');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const scheme = 'caderno';
const host = 'app';
const entry = `${scheme}://${host}/index.html`;
const accountLogin = 'https://caderno.srv1113578.stayx.cloud/login';
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.woff2', 'font/woff2'],
]);

protocol.registerSchemesAsPrivileged([
  { scheme, privileges: { standard: true, secure: true } },
]);

async function serveAsset(request) {
  const url = new URL(request.url);
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const contentType = contentTypes.get(path.extname(name));
  const isAssetPath = /^(?:[\w-]+\.[\w]+|fonts\/[\w-]+\.woff2)$/.test(name);
  if (request.method !== 'GET' || url.host !== host || !isAssetPath || !contentType) {
    return new Response(null, { status: 404 });
  }

  try {
    const content = await readFile(path.join(__dirname, '..', 'web', name));
    return new Response(content, {
      headers: { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' },
    });
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Falha ao abrir arquivo do aplicativo.', error);
    return new Response(null, { status: error.code === 'ENOENT' ? 404 : 500 });
  }
}

function openWindow() {
  const window = new BrowserWindow({
    title: 'Caderno Local',
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    show: false,
    backgroundColor: '#f0eefb',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  window.removeMenu();
  window.webContents.ipc.handle('caderno:open-online-account', async ({ senderFrame }) => {
    if (senderFrame !== window.webContents.mainFrame || senderFrame.url !== entry) return false;
    try {
      await shell.openExternal(accountLogin);
      return true;
    } catch {
      return false;
    }
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.once('ready-to-show', () => window.show());
  window.loadURL(entry).catch((error) => {
    console.error('Falha ao iniciar o Caderno Local.', error);
    app.exit(1);
  });
}

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('br.app.cadernolocal');
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });
  app.whenReady().then(() => {
    protocol.handle(scheme, serveAsset);
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_details, callback) => {
      callback({ cancel: true });
    });
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    openWindow();
  });
  app.on('window-all-closed', () => app.quit());
} else {
  app.quit();
}
