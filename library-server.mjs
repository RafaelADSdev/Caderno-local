import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

// Google Drive link and reading library for account mode.
// The refresh token never leaves the server; devices receive short-lived access tokens.
export const driveScope = 'https://www.googleapis.com/auth/drive.readonly';
const startLife = 120;
const oauthLife = 15 * 60;
const grantLife = 5 * 60;
const platforms = ['web', 'windows', 'android'];
const idShape = /^[A-Za-z0-9_-]{1,128}$/;
const keyShape = /^[A-Za-z0-9_-]{43}$/;
const dayShape = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const formats = ['cbr', 'cbz', 'pdf'];
export const folderLimit = 100;

const text = (value, max) => typeof value === 'string' && value.trim().length >= 1 && value.length <= max ? value : null;
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max ? value : null;

export function libraryTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS drive_links (
      account TEXT PRIMARY KEY REFERENCES accounts(id), token TEXT NOT NULL, email TEXT NOT NULL, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS drive_start (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), platform TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS drive_oauth (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), verifier TEXT NOT NULL, platform TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS drive_grants (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), token TEXT NOT NULL, email TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS library_folders (
      account TEXT NOT NULL REFERENCES accounts(id), id TEXT NOT NULL, name TEXT NOT NULL, added INTEGER NOT NULL,
      PRIMARY KEY (account, id)
    );
    CREATE TABLE IF NOT EXISTS library_items (
      account TEXT NOT NULL REFERENCES accounts(id), id TEXT NOT NULL, title TEXT NOT NULL, folder TEXT NOT NULL,
      folder_name TEXT NOT NULL, library TEXT NOT NULL, format TEXT NOT NULL, pages INTEGER NOT NULL, page INTEGER NOT NULL,
      finished INTEGER NOT NULL, opened INTEGER NOT NULL, updated INTEGER NOT NULL,
      PRIMARY KEY (account, id)
    );
    CREATE TABLE IF NOT EXISTS library_sessions (
      account TEXT NOT NULL REFERENCES accounts(id), id TEXT NOT NULL, item TEXT NOT NULL, day TEXT NOT NULL,
      started INTEGER NOT NULL, seconds INTEGER NOT NULL, pages INTEGER NOT NULL,
      PRIMARY KEY (account, id)
    );
  `);
}

export function createLibrary({ db, publicUrl, secure, google, now, token, digest, json, redirect, html, underLimit }) {
  libraryTables(db);
  const q = (sql) => db.prepare(sql);
  const insertStart = q('INSERT INTO drive_start VALUES (?,?,?,?)');
  const consumeStart = q('DELETE FROM drive_start WHERE hash=? AND expires>? RETURNING account, platform');
  const insertOAuth = q('INSERT INTO drive_oauth VALUES (?,?,?,?,?)');
  const consumeOAuth = q('DELETE FROM drive_oauth WHERE hash=? AND expires>? RETURNING account, verifier, platform');
  const insertGrant = q('INSERT INTO drive_grants VALUES (?,?,?,?,?)');
  const consumeGrant = q('DELETE FROM drive_grants WHERE hash=? AND account=? AND expires>? RETURNING token, email');
  const linkOf = q('SELECT token, email FROM drive_links WHERE account=?');
  const saveLink = q(`INSERT INTO drive_links VALUES (?,?,?,?)
    ON CONFLICT(account) DO UPDATE SET token=excluded.token, email=excluded.email, created=excluded.created`);
  const removeLink = q('DELETE FROM drive_links WHERE account=?');
  const accountExists = q('SELECT 1 FROM accounts WHERE id=?');
  const folders = q('SELECT id, name FROM library_folders WHERE account=? ORDER BY added');
  const countFolders = q('SELECT COUNT(*) AS total FROM library_folders WHERE account=?');
  const addFolder = q('INSERT INTO library_folders VALUES (?,?,?,?) ON CONFLICT(account,id) DO UPDATE SET name=excluded.name');
  const removeFolder = q('DELETE FROM library_folders WHERE account=? AND id=?');
  const items = q(`SELECT id, title, folder, folder_name AS folderName, library, format, pages, page, finished, opened, updated
    FROM library_items WHERE account=? ORDER BY updated DESC`);
  const saveItem = q(`INSERT INTO library_items VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(account,id) DO UPDATE SET title=excluded.title, folder=excluded.folder, folder_name=excluded.folder_name,
      library=excluded.library, format=excluded.format, pages=excluded.pages, page=excluded.page,
      finished=excluded.finished, updated=excluded.updated
    WHERE excluded.updated >= library_items.updated`);
  const sessions = q('SELECT id, item, day, started, seconds, pages FROM library_sessions WHERE account=? ORDER BY started');
  const countSessions = q('SELECT COUNT(*) AS total FROM library_sessions WHERE account=?');
  // A session is resent while it grows, so the largest value wins and retries stay idempotent.
  const saveSession = q(`INSERT INTO library_sessions VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(account,id) DO UPDATE SET seconds=MAX(seconds, excluded.seconds), pages=MAX(pages, excluded.pages)
    WHERE library_sessions.item=excluded.item`);
  const accessTokens = new Map();

  function transaction(work) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function seal(value, account) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', google.tokenKey, iv);
    cipher.setAAD(Buffer.from(account));
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  }

  function open(sealed, account) {
    const raw = Buffer.from(sealed, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', google.tokenKey, raw.subarray(0, 12));
    decipher.setAAD(Buffer.from(account));
    decipher.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
  }

  async function googleRequest(address, form) {
    const response = await google.fetch(address, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams(form).toString(), redirect: 'error', signal: AbortSignal.timeout(10000),
    });
    return { ok: response.ok, status: response.status, body: await response.json().catch(() => ({})) ?? {} };
  }

  function callbackUrl() {
    return new URL('/drive/retorno', publicUrl).href;
  }

  function wipe(time) {
    q('DELETE FROM drive_start WHERE expires<=?').run(time);
    q('DELETE FROM drive_oauth WHERE expires<=?').run(time);
    q('DELETE FROM drive_grants WHERE expires<=?').run(time);
    for (const [account, entry] of accessTokens) if (entry.expires <= time) accessTokens.delete(account);
  }

  function snapshot(account) {
    const link = google ? linkOf.get(account) : undefined;
    return {
      drive: { available: Boolean(google), connected: Boolean(link), email: link?.email ?? '' },
      folders: folders.all(account),
      items: items.all(account).map((item) => ({ ...item, finished: item.finished === 1 })),
      sessions: sessions.all(account).map((row) => [row.id, row.item, row.day, row.started, row.seconds, row.pages]),
    };
  }

  function normalizeItem(input) {
    if (!input || typeof input !== 'object') return null;
    const item = {
      id: idShape.test(input.id ?? '') ? input.id : null,
      title: text(input.title, 300),
      folder: idShape.test(input.folder ?? '') ? input.folder : null,
      folderName: text(input.folderName, 300),
      library: idShape.test(input.library ?? '') ? input.library : null,
      format: formats.includes(input.format) ? input.format : null,
      pages: integer(input.pages, 1, 100000),
      page: integer(input.page, 0, 100000),
      finished: typeof input.finished === 'boolean' ? input.finished : null,
      updated: integer(input.updated, 0, 8.64e15),
    };
    if (Object.values(item).some((value) => value === null) || item.page >= item.pages) return null;
    return item;
  }

  function normalizeSession(input, itemId) {
    if (input === undefined) return undefined;
    if (!input || typeof input !== 'object') return null;
    const session = {
      id: keyShape.test(input.id ?? '') ? input.id : null,
      day: dayShape.test(input.day ?? '') ? input.day : null,
      started: integer(input.started, 0, 8.64e15),
      seconds: integer(input.seconds, 0, 86400),
      pages: integer(input.pages, 0, 100000),
    };
    return Object.values(session).some((value) => value === null) ? null : { ...session, item: itemId };
  }

  async function startLink(res, row, input) {
    if (!google) return json(res, 503, { error: 'A conexão com o Google Drive ainda não foi configurada no servidor.' });
    const platform = platforms.includes(input.platform) ? input.platform : null;
    if (!platform || (platform !== 'web' && !secure)) return json(res, 422, { error: 'Plataforma inválida.' });
    if (!underLimit('drive-start:' + row.id, 20)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
    const start = token();
    insertStart.run(digest(start), row.id, platform, now() + startLife);
    const address = new URL('/drive/browser', publicUrl);
    address.searchParams.set('flow', start);
    return json(res, 200, { url: address.href });
  }

  function openGoogle(req, res, url) {
    const start = url.searchParams.get('flow');
    if (!google || !keyShape.test(start ?? '') || url.searchParams.getAll('flow').length !== 1) return finishPage(res, 'web', 'erro');
    if (!underLimit(req.socket.remoteAddress + ':drive-browser', 60)) return finishPage(res, 'web', 'limite');
    const flow = consumeStart.get(digest(start), now());
    if (!flow) return finishPage(res, 'web', 'expirado');
    const state = token();
    const verifier = token();
    insertOAuth.run(digest(state), flow.account, verifier, flow.platform, now() + oauthLife);
    const target = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    target.searchParams.set('client_id', google.clientId);
    target.searchParams.set('redirect_uri', callbackUrl());
    target.searchParams.set('response_type', 'code');
    target.searchParams.set('scope', driveScope);
    target.searchParams.set('access_type', 'offline');
    target.searchParams.set('prompt', 'consent');
    target.searchParams.set('state', state);
    target.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
    target.searchParams.set('code_challenge_method', 'S256');
    return redirect(res, target.href);
  }

  function finishPage(res, platform, outcome, grant = '') {
    if (platform === 'web') return redirect(res, `/inicio?biblioteca=${outcome}`);
    const messages = {
      conectado: ['Falta só voltar ao Caderno', 'Toque em Abrir o Caderno para concluir a conexão do Google Drive na sua conta.'],
      conta: ['Conta diferente', 'Esta autorização foi iniciada por outra conta do Caderno. Conecte o Drive pelo app, na conta que você usa.'],
      permissao: ['Permissão não concedida', 'Marque o acesso ao Google Drive para o Caderno listar suas pastas. Tente conectar de novo pelo app.'],
      expirado: ['O link expirou', 'Volte ao Caderno e toque em Conectar Google Drive novamente.'],
      limite: ['Muitas tentativas', 'Aguarde alguns minutos e tente de novo pelo app.'],
      erro: ['Não foi possível conectar', 'Volte ao Caderno e tente conectar o Google Drive novamente.'],
    };
    const [title, description] = messages[outcome] ?? messages.erro;
    const destination = new URL('cadernolocal://drive/complete');
    if (grant) destination.searchParams.set('grant', grant);
    return html(res, `<!doctype html><html lang="pt-BR"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>${title} · Caderno Local</title><link rel="stylesheet" href="/account.css"></head>
      <body class="account-body"><main class="access-panel"><section class="access-content" aria-labelledby="drive-title">
        <header class="access-heading"><h2 id="drive-title">${title}</h2><p>${description}</p></header>
        <a class="access-button" href="${destination.href}">Abrir o Caderno</a>
      </section></main></body></html>`);
  }

  // Native apps finish the link from their own signed-in view, so a consent link sent by
  // someone else can never attach another person's Drive to the sender's account.
  function claimGrant(res, url, row) {
    const grant = url.searchParams.get('grant');
    if (!row) return redirect(res, '/login');
    if (!keyShape.test(grant ?? '') || url.searchParams.getAll('grant').length !== 1) return redirect(res, '/inicio?biblioteca=erro');
    const pending = consumeGrant.get(digest(grant), row.id, now());
    if (!pending) return redirect(res, '/inicio?biblioteca=expirado');
    saveLink.run(row.id, pending.token, pending.email, now());
    accessTokens.delete(row.id);
    return redirect(res, '/inicio?biblioteca=conectado');
  }

  async function finishLink(req, res, url, row) {
    const state = url.searchParams.get('state');
    if (!google || !keyShape.test(state ?? '') || url.searchParams.getAll('state').length !== 1) return finishPage(res, 'web', 'erro');
    const flow = consumeOAuth.get(digest(state), now());
    if (!flow) return finishPage(res, 'web', 'expirado');
    const code = url.searchParams.get('code');
    if (url.searchParams.has('error') || typeof code !== 'string' || code.length < 8 || code.length > 2048) {
      return finishPage(res, flow.platform, url.searchParams.get('error') === 'access_denied' ? 'permissao' : 'erro');
    }
    let exchange;
    try {
      exchange = await googleRequest('https://oauth2.googleapis.com/token', {
        client_id: google.clientId, client_secret: google.clientSecret, code, code_verifier: flow.verifier,
        grant_type: 'authorization_code', redirect_uri: callbackUrl(),
      });
    } catch { return finishPage(res, flow.platform, 'erro'); }
    const granted = String(exchange.body.scope ?? '').split(' ');
    if (!exchange.ok || typeof exchange.body.access_token !== 'string') return finishPage(res, flow.platform, 'erro');
    if (!granted.includes(driveScope)) return finishPage(res, flow.platform, 'permissao');
    if (typeof exchange.body.refresh_token !== 'string') return finishPage(res, flow.platform, 'erro');
    let email = '';
    try {
      const about = await google.fetch('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', {
        headers: { Authorization: 'Bearer ' + exchange.body.access_token }, redirect: 'error', signal: AbortSignal.timeout(10000),
      });
      const body = about.ok ? await about.json() : {};
      email = typeof body.user?.emailAddress === 'string' ? body.user.emailAddress.slice(0, 254) : '';
    } catch { /* The address is only shown as a label. */ }
    if (!accountExists.get(flow.account)) return finishPage(res, flow.platform, 'erro');
    const sealed = seal(exchange.body.refresh_token, flow.account);
    if (flow.platform !== 'web') {
      const grant = token();
      insertGrant.run(digest(grant), flow.account, sealed, email, now() + grantLife);
      return finishPage(res, flow.platform, 'conectado', grant);
    }
    // On the web the consent returns to the same browser, which must hold the starting account's session.
    if (row?.id !== flow.account) return finishPage(res, 'web', 'conta');
    saveLink.run(flow.account, sealed, email, now());
    const expiresIn = Number.isSafeInteger(exchange.body.expires_in) ? exchange.body.expires_in : 3600;
    accessTokens.set(flow.account, { token: exchange.body.access_token, expires: now() + expiresIn - 300 });
    return finishPage(res, 'web', 'conectado');
  }

  async function accessToken(res, row) {
    if (!google) return json(res, 503, { error: 'O Google Drive não está configurado.' });
    const cached = accessTokens.get(row.id);
    if (cached && cached.expires > now()) return json(res, 200, { accessToken: cached.token, expiresAt: cached.expires });
    const link = linkOf.get(row.id);
    if (!link) return json(res, 404, { error: 'Conecte o Google Drive para ver suas pastas.', reconnect: true });
    if (!underLimit('drive-token:' + row.id, 120)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
    let refresh;
    try { refresh = open(link.token, row.id); } catch {
      removeLink.run(row.id);
      return json(res, 401, { error: 'Conecte o Google Drive novamente.', reconnect: true });
    }
    let result;
    try {
      result = await googleRequest('https://oauth2.googleapis.com/token', {
        client_id: google.clientId, client_secret: google.clientSecret, refresh_token: refresh, grant_type: 'refresh_token',
      });
    } catch { return json(res, 503, { error: 'O Google não respondeu. Tente novamente em instantes.' }); }
    if (result.body.error === 'invalid_grant') {
      removeLink.run(row.id);
      return json(res, 401, { error: 'O acesso ao Google Drive expirou ou foi removido. Conecte novamente.', reconnect: true });
    }
    if (!result.ok || typeof result.body.access_token !== 'string') return json(res, 503, { error: 'O Google não liberou o acesso agora. Tente novamente.' });
    const expiresIn = Number.isSafeInteger(result.body.expires_in) ? result.body.expires_in : 3600;
    const entry = { token: result.body.access_token, expires: now() + expiresIn - 300 };
    accessTokens.set(row.id, entry);
    return json(res, 200, { accessToken: entry.token, expiresAt: entry.expires });
  }

  async function disconnect(res, row) {
    const link = linkOf.get(row.id);
    removeLink.run(row.id);
    accessTokens.delete(row.id);
    if (link && google) {
      try { await googleRequest('https://oauth2.googleapis.com/revoke', { token: open(link.token, row.id) }); } catch { /* Removal already happened locally. */ }
    }
    return json(res, 200, { ok: true });
  }

  function changeFolders(res, row, input) {
    const id = idShape.test(input.id ?? '') ? input.id : null;
    if (!id || !['add', 'remove'].includes(input.action)) return json(res, 422, { error: 'Pasta inválida.' });
    if (input.action === 'remove') {
      removeFolder.run(row.id, id);
      return json(res, 200, { folders: folders.all(row.id) });
    }
    const name = text(input.name, 300);
    if (!name) return json(res, 422, { error: 'Pasta inválida.' });
    const result = transaction(() => {
      if (countFolders.get(row.id).total >= folderLimit && !folders.all(row.id).some((folder) => folder.id === id)) return false;
      addFolder.run(row.id, id, name, Date.now());
      return true;
    });
    if (!result) return json(res, 409, { error: `Você pode escolher até ${folderLimit} pastas.` });
    return json(res, 200, { folders: folders.all(row.id) });
  }

  function saveReading(res, row, input) {
    const item = normalizeItem(input.item);
    const session = item && normalizeSession(input.session, item.id);
    if (!item || session === null) return json(res, 422, { error: 'Registro de leitura inválido.' });
    if (!underLimit('library-reading:' + row.id, 600)) return json(res, 429, { error: 'Aguarde um instante antes de salvar a leitura.' });
    const saved = transaction(() => {
      if (session && countSessions.get(row.id).total >= 200000) return false;
      saveItem.run(row.id, item.id, item.title, item.folder, item.folderName, item.library, item.format, item.pages, item.page,
        Number(item.finished), Date.now(), item.updated);
      if (session) saveSession.run(row.id, session.id, item.id, session.day, session.started, session.seconds, session.pages);
      return true;
    });
    if (!saved) return json(res, 409, { error: 'O histórico de leitura atingiu o limite.' });
    return json(res, 200, { ok: true });
  }

  // Returns true when the route belongs to the library.
  async function handle(req, res, { url, row, parseBody }) {
    const path = url.pathname;
    const isGet = req.method === 'GET';
    if (isGet && path === '/drive/browser') return openGoogle(req, res, url), true;
    if (isGet && path === '/drive/retorno') {
      try { await finishLink(req, res, url, row); } catch { finishPage(res, 'web', 'erro'); }
      return true;
    }
    if (isGet && path === '/drive/finish') return claimGrant(res, url, row), true;
    if (!path.startsWith('/api/biblioteca') && !path.startsWith('/api/drive/')) return false;
    if (!row) return json(res, 401, { error: 'Entre na sua conta.' }), true;
    if (isGet && path === '/api/biblioteca') return json(res, 200, snapshot(row.id)), true;
    if (isGet && path === '/api/drive/token') return await accessToken(res, row), true;
    if (req.method !== 'POST') return json(res, 404, { error: 'Página não encontrada.' }), true;
    if (req.headers.origin !== publicUrl.origin || !(req.headers['content-type'] ?? '').startsWith('application/json')) {
      return json(res, 403, { error: 'Pedido inválido.' }), true;
    }
    let input;
    try { input = await parseBody(req, 8000); } catch { return json(res, 400, { error: 'Conteúdo inválido.' }), true; }
    if (path === '/api/drive/inicio') return await startLink(res, row, input), true;
    if (path === '/api/drive/desconectar') return await disconnect(res, row), true;
    if (path === '/api/biblioteca/pastas') return changeFolders(res, row, input), true;
    if (path === '/api/biblioteca/leitura') return saveReading(res, row, input), true;
    return json(res, 404, { error: 'Página não encontrada.' }), true;
  }

  return { handle, wipe };
}

export function googleSettings(env) {
  const clientId = env.CADERNO_GOOGLE_CLIENT_ID;
  const clientSecret = env.CADERNO_GOOGLE_CLIENT_SECRET;
  const key = env.CADERNO_DRIVE_TOKEN_KEY;
  if (!clientId && !clientSecret && !key) return undefined;
  if (!clientId || !clientSecret || !key) throw new Error('Configure o cliente Google e a chave dos tokens do Drive juntos.');
  if (!/^[\w.-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new Error('ID do cliente Google inválido.');
  const tokenKey = Buffer.from(key, 'base64');
  if (tokenKey.length !== 32) throw new Error('Use uma chave de 32 bytes em base64 para os tokens do Drive.');
  return { clientId, clientSecret, tokenKey, fetch: globalThis.fetch };
}
