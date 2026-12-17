const { app, BrowserWindow, dialog, protocol, session, shell } = require('electron');
const { readFile, writeFile } = require('node:fs/promises');
const path = require('node:path');

const scheme = 'caderno';
const host = 'app';
const entry = `${scheme}://${host}/index.html`;
const accountOrigin = 'https://caderno.srv1113578.stayx.cloud';
const accountLogin = '/login?platform=windows';
const accountFinish = '/auth/windows/finish';
const accountPages = new Set(['/', '/login', '/cadastro', '/recuperar-senha', '/nova-senha', '/confirmar-email', '/sobre-dados', '/criar-senha', '/inicio']);
const netFilter = { urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] };
const browserQuery = /^\?flow=[A-Za-z0-9_-]{43}$/;
const browserStarts = new Set(['/auth/windows/browser', '/drive/browser']);

// The account window may also reach the Drive API and Google's thumbnail host for the comics library.
function allowedAccountRequest(url) {
  const address = URL.parse(url);
  if (!address || address.username || address.password) return false;
  if (address.origin === accountOrigin) return true;
  if (address.protocol !== 'https:') return false;
  return (address.hostname === 'www.googleapis.com' && address.pathname.startsWith('/drive/v3/'))
    || /^lh\d\.googleusercontent\.com$/.test(address.hostname);
}
const returnLink = /^cadernolocal:\/\/auth\/complete\?grant=([A-Za-z0-9_-]{43})$/;
const driveReturnLink = /^cadernolocal:\/\/drive\/complete\?grant=([A-Za-z0-9_-]{43})$/;
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webmanifest', 'application/manifest+json'],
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

let activeWindow;
let accountWindow;
let accountSession;
let switchingToAccount;
let switchingToLocal;
let completingLogin;

function createWindow(webPreferences) {
  const bounds = activeWindow?.getBounds() ?? { width: 1200, height: 820 };
  const window = new BrowserWindow({
    ...bounds,
    title: 'Caderno Local',
    minWidth: 380,
    minHeight: 560,
    show: false,
    backgroundColor: '#f0eefb',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      ...webPreferences,
    },
  });

  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.on('closed', () => {
    if (activeWindow === window) activeWindow = undefined;
    if (accountWindow === window) accountWindow = undefined;
  });
  return window;
}

function showWindow(window) {
  const previous = activeWindow;
  activeWindow = window;
  if (previous?.isMaximized()) window.maximize();
  window.show();
  if (window.isMinimized()) window.restore();
  window.focus();
  if (previous && previous !== window) previous.destroy();
}

function modeFile() {
  return path.join(app.getPath('userData'), 'workspace-mode');
}

async function rememberMode(mode) {
  try { await writeFile(modeFile(), mode); } catch { /* A new launch can still open the local workspace. */ }
}

async function loadLocal({ cancelLogin = false } = {}) {
  if (activeWindow && activeWindow !== accountWindow) return;
  if (cancelLogin) {
    try { await accountSession.cookies.remove(accountOrigin + accountFinish, 'caderno_windows'); } catch { /* The local caderno is still available. */ }
  }
  const window = createWindow({ preload: path.join(__dirname, 'preload.cjs') });
  window.webContents.on('will-frame-navigate', (event) => event.preventDefault());
  window.webContents.on('will-redirect', (event) => event.preventDefault());
  window.webContents.ipc.handle('caderno:open-online-account', async ({ senderFrame }) => {
    if (!senderFrame || senderFrame !== window.webContents.mainFrame || senderFrame.url !== entry) return false;
    return openAccount();
  });
  try {
    await window.loadURL(entry);
    showWindow(window);
    await rememberMode('local');
  } catch {
    if (!window.isDestroyed()) window.destroy();
    if (!activeWindow) {
      dialog.showErrorBox('Caderno Local', 'Não foi possível abrir o caderno local.');
      app.exit(1);
    }
  }
}

function openLocal(options) {
  switchingToLocal ??= loadLocal(options).finally(() => { switchingToLocal = undefined; });
  return switchingToLocal;
}

async function openGoogleInBrowser(window, address) {
  try {
    await shell.openExternal(address.href);
  } catch {
    if (!window.isDestroyed()) await dialog.showMessageBox(window, {
      type: 'error', title: 'Caderno Local', message: 'Não foi possível abrir o navegador. Tente entrar com o Google novamente.',
    });
  }
}

function handleAccountNavigation(window, event) {
  const address = URL.parse(event.url);
  if (!event.isMainFrame || address?.origin !== accountOrigin || address.username || address.password) {
    event.preventDefault();
    return;
  }
  if (accountPages.has(address.pathname)) return;
  event.preventDefault();
  if (address.hash) return;
  if (browserStarts.has(address.pathname) && browserQuery.test(address.search)) {
    void openGoogleInBrowser(window, address);
  } else if (address.pathname === '/auth/windows/local' && !address.search) {
    void openLocal({ cancelLogin: true });
  }
}

async function loadAccount(route) {
  const window = accountWindow ?? createWindow({ session: accountSession });
  if (!accountWindow) {
    accountWindow = window;
    window.webContents.setUserAgent(window.webContents.getUserAgent() + ' CadernoLocalWindows');
    const handleNavigation = (event) => handleAccountNavigation(window, event);
    window.webContents.on('will-frame-navigate', handleNavigation);
    window.webContents.on('will-redirect', handleNavigation);
  }
  try {
    await window.loadURL(accountOrigin + route);
    showWindow(window);
    await rememberMode('account');
    return true;
  } catch {
    if (!window.isDestroyed() && activeWindow !== window) window.destroy();
    return false;
  }
}

function openAccount(route) {
  async function showAccount() {
    await switchingToLocal;
    try {
      const page = route ?? (await hasAccountCookie('caderno_session') ? '/inicio' : accountLogin);
      return await loadAccount(page);
    } catch {
      return false;
    }
  }
  switchingToAccount ??= showAccount().finally(() => { switchingToAccount = undefined; });
  return switchingToAccount;
}

async function hasAccountCookie(name, route = '/') {
  return (await accountSession.cookies.get({ url: accountOrigin + route, name })).length > 0;
}

async function completeAccount(argv) {
  const link = argv.map((argument) => returnLink.exec(argument)).find(Boolean);
  if (!link || completingLogin) return false;
  completingLogin = true;
  try {
    await switchingToLocal;
    if (!await hasAccountCookie('caderno_windows', accountFinish)) return false;
    await switchingToAccount;
    const signedIn = await openAccount(accountFinish + '?grant=' + link[1]);
    if (!signedIn && accountWindow === activeWindow && activeWindow) {
      await openLocal();
      if (activeWindow) await dialog.showMessageBox(activeWindow, {
        type: 'error', title: 'Caderno Local', message: 'Não foi possível concluir o acesso. Entre na sua conta novamente quando a conexão voltar.',
      });
    }
    return signedIn;
  } catch {
    return false;
  } finally {
    completingLogin = false;
  }
}

// The Drive consent ends in the browser; the signed-in account window claims the one-time grant.
async function completeDrive(argv) {
  const link = argv.map((argument) => driveReturnLink.exec(argument)).find(Boolean);
  if (!link) return false;
  try {
    await switchingToLocal;
    if (!await hasAccountCookie('caderno_session')) return false;
    await switchingToAccount;
    return await openAccount('/drive/finish?grant=' + link[1]);
  } catch {
    return false;
  }
}

async function startWorkspace() {
  if (await completeAccount(process.argv)) return;
  if (await completeDrive(process.argv)) return;
  try {
    const mode = await readFile(modeFile(), 'utf8');
    if (mode === 'account' && await hasAccountCookie('caderno_session') && await openAccount('/inicio')) return;
  } catch { /* A missing mode file is normal on the first launch. */ }
  await openLocal();
}

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('br.app.cadernolocal');
  const start = app.whenReady().then(() => {
    protocol.handle(scheme, serveAsset);
    accountSession = session.fromPartition('persist:caderno-account');
    for (const workspaceSession of [session.defaultSession, accountSession]) {
      workspaceSession.setPermissionCheckHandler(() => false);
      workspaceSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
      workspaceSession.webRequest.onBeforeRequest(netFilter, ({ url }, callback) => {
        callback({ cancel: workspaceSession !== accountSession || !allowedAccountRequest(url) });
      });
    }
    return startWorkspace();
  });
  app.on('second-instance', async (_event, argv) => {
    await start;
    if (await completeAccount(argv)) return;
    if (await completeDrive(argv)) return;
    if (activeWindow?.isMinimized()) activeWindow.restore();
    activeWindow?.focus();
  });
  app.on('window-all-closed', async () => {
    await start;
    if (!activeWindow) app.quit();
  });
} else {
  app.quit();
}
