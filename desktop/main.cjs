const { app, BrowserWindow, dialog, session, shell } = require('electron');
const path = require('node:path');

// Keep the original Electron profile and its signed-in session across the rebrand.
const profileDir = path.join(app.getPath('appData'), 'Caderno Local');
require('node:fs').mkdirSync(profileDir, { recursive: true });
app.setPath('userData', profileDir);
app.setPath('sessionData', profileDir);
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
let activeWindow;
let accountWindow;
let accountSession;
let switchingToAccount;
let completingLogin;

function createWindow(webPreferences) {
  const bounds = activeWindow?.getBounds() ?? { width: 1200, height: 820 };
  const window = new BrowserWindow({
    ...bounds,
    title: 'Órbita',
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

async function openGoogleInBrowser(window, address) {
  try {
    await shell.openExternal(address.href);
  } catch {
    if (!window.isDestroyed()) await dialog.showMessageBox(window, {
      type: 'error', title: 'Órbita', message: 'Não foi possível abrir o navegador. Tente entrar com o Google novamente.',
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
    return true;
  } catch {
    if (!window.isDestroyed() && activeWindow !== window) window.destroy();
    return false;
  }
}

function openAccount(route) {
  async function showAccount() {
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
    if (!await hasAccountCookie('caderno_windows', accountFinish)) return false;
    await switchingToAccount;
    const signedIn = await openAccount(accountFinish + '?grant=' + link[1]);
    if (!signedIn && accountWindow === activeWindow && activeWindow) {
      if (activeWindow) await dialog.showMessageBox(activeWindow, {
        type: 'error', title: 'Órbita', message: 'Não foi possível concluir o acesso. Entre na sua conta novamente quando a conexão voltar.',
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
  if (!await openAccount()) {
    dialog.showErrorBox('Órbita', 'Não foi possível acessar a conta. Confira a conexão e abra o aplicativo novamente.');
    app.quit();
  }
}

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('br.app.cadernolocal');
  const start = app.whenReady().then(() => {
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
