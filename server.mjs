import { createServer } from 'node:http';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';
import { backupLimit, loadState, saveState } from './web/model.js';
import { captureTask } from './web/modules.js';
import { createLibrary, googleSettings } from './library-server.mjs';

const folder = dirname(fileURLToPath(import.meta.url));
const hashPassword = promisify(scrypt);
const sessionLife = 30 * 86400;
const actionLife = 15 * 60;
const nativeStartLife = 120;
const nativeGrantLife = 90;
const passwordEnrollmentLife = 10 * 60;
const oauthCookiePath = '/auth/retorno';
const files = new Map([
  ['/app.js', 'text/javascript'], ['/model.js', 'text/javascript'],
  ['/modules.js', 'text/javascript'], ['/pixel-wave.js', 'text/javascript'],
  ['/color-picker.js', 'text/javascript'], ['/account.js', 'text/javascript'],
  ['/account.css', 'text/css'], ['/styles.css', 'text/css'],
  ['/chromatic-wave.js', 'text/javascript'], ['/onboarding.js', 'text/javascript'], ['/onboarding.css', 'text/css'],
  ['/onboarding-fonts.css', 'text/css'],
  ...['home', 'navigation', 'collections', 'tasks', 'planning', 'insights', 'settings'].flatMap((name) => [
    [`/reference-${name}.js`, 'text/javascript'], [`/reference-${name}.css`, 'text/css'],
  ]),
  ...['composer', 'project-form', 'transaction-form', 'routine-forms', 'reminder-form', 'client-form', 'training-form'].flatMap((name) => [
    [`/mobile-${name}.js`, 'text/javascript'], [`/mobile-${name}.css`, 'text/css'],
  ]),
  ['/project-palette.js', 'text/javascript'],
  ['/android-auth-return.js', 'text/javascript'],
  ['/android-reminders.js', 'text/javascript'],
  ['/home-widgets.js', 'text/javascript'], ['/home-widgets.css', 'text/css'],
  ['/training-analysis.js', 'text/javascript'],
  ['/news-feed.js', 'text/javascript'],
  ['/meal-plan.js', 'text/javascript'],
  ['/finance-installments.js', 'text/javascript'],
  ['/finance-ledger.js', 'text/javascript'],
  ['/finance-shopping.js', 'text/javascript'],
  ['/finance-subscriptions.js', 'text/javascript'],
  ['/mobile-cardio-form.js', 'text/javascript'],
  ['/study-plan-form.js', 'text/javascript'],
  ...['library', 'library-archive', 'library-drive', 'library-store', 'library-reader', 'library-stats', 'library-worker', 'library-zoom'].map((name) => [`/${name}.js`, 'text/javascript']),
  ['/library.css', 'text/css'],
  ['/orbita.css', 'text/css'], ['/horizon.svg', 'image/svg+xml'],
  ['/vendor/unrar.js', 'text/javascript'], ['/vendor/unrar.wasm', 'application/wasm'],
  ['/vendor/pdf.js', 'text/javascript'], ['/vendor/pdf.worker.js', 'text/javascript'],
  ['/dynamic-island.js', 'text/javascript'],
  ['/manifest.webmanifest', 'application/manifest+json'], ['/apple-touch-icon.png', 'image/png'],
  ['/orbita-maskable.png', 'image/png'], ['/icon.svg', 'image/svg+xml'], ['/geist-latin.woff2', 'font/woff2'],
]);
const digest = (value) => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('base64url');
const now = () => Math.floor(Date.now() / 1000);
const bounded = (value, min, max) => typeof value === 'string' && value.length >= min && value.length <= max;
const emailOf = (value) => bounded(value, 5, 254) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : '';
const keyShape = /^[A-Za-z0-9_-]{43}$/;

async function passwordKey(password, salt) {
  return hashPassword(password, salt, 64, { N: 32768, r: 8, p: 2, maxmem: 64 * 1024 * 1024 });
}

async function encodePassword(password) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await passwordKey(password, salt)).toString('hex');
}

async function validPassword(password, encoded) {
  const [salt, key] = encoded ? encoded.split(':') : ['7d301562301049a498ec1b72d029c085', '0'.repeat(128)];
  const attempt = await passwordKey(password, salt);
  return timingSafeEqual(attempt, Buffer.from(key, 'hex')) && Boolean(encoded);
}

function cleanState(value) {
  let stored;
  saveState({ setItem(_key, raw) { stored = raw; } }, value);
  return stored;
}

function storageDecode(raw) {
  return loadState({ getItem: () => raw });
}

function parseBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size <= limit) chunks.push(chunk);
    });
    req.on('end', () => {
      if (size > limit) return reject(new Error('body too large'));
      try {
        const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('body');
        resolve(value);
      } catch (error) { reject(error); }
    });
    req.on('error', reject);
  });
}

export function createCadernoServer({ origin, database = ':memory:', sendMail, supabase, invitation = '', google }) {
  const publicUrl = new URL(origin);
  const secure = publicUrl.protocol === 'https:';
  if (!secure && (publicUrl.protocol !== 'http:' || publicUrl.hostname !== '127.0.0.1')) throw new Error('Use HTTPS ou o endereço local 127.0.0.1.');
  if (database !== ':memory:') mkdirSync(dirname(resolve(database)), { recursive: true });
  const db = new DatabaseSync(database);
  db.exec(`
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT,
      identity TEXT UNIQUE, data TEXT, revision INTEGER NOT NULL DEFAULT 0, verified INTEGER NOT NULL,
      welcome_session TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS actions (
      hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), kind TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS oauth (hash TEXT PRIMARY KEY, verifier TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS android_oauth_start (hash TEXT PRIMARY KEY, binding TEXT NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS android_oauth_grants (
      hash TEXT PRIMARY KEY, binding TEXT NOT NULL, account TEXT REFERENCES accounts(id), failure TEXT NOT NULL, expires INTEGER NOT NULL
    );
  `);
  const q = (sql) => db.prepare(sql);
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
  transaction(() => {
    if (!q('PRAGMA table_info(accounts)').all().some((column) => column.name === 'welcome_session')) {
      // Existing verified accounts may already have signed in even when no sessions remain.
      db.exec("ALTER TABLE accounts ADD COLUMN welcome_session TEXT; UPDATE accounts SET welcome_session='' WHERE verified=1;");
    }
    if (!q('PRAGMA table_info(oauth)').all().some((column) => column.name === 'android_binding')) {
      db.exec('ALTER TABLE oauth ADD COLUMN android_binding TEXT');
    }
    for (const table of ['oauth', 'android_oauth_start', 'android_oauth_grants']) {
      const columns = q(`PRAGMA table_info(${table})`).all();
      if (!columns.some((column) => column.name === 'enroll_password')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN enroll_password INTEGER NOT NULL DEFAULT 0`);
      }
      if (!columns.some((column) => column.name === 'platform')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN platform TEXT NOT NULL DEFAULT 'android'`);
      }
    }
    if (!q('PRAGMA table_info(sessions)').all().some((column) => column.name === 'password_enrollment_until')) {
      db.exec('ALTER TABLE sessions ADD COLUMN password_enrollment_until INTEGER NOT NULL DEFAULT 0');
    }
  });
  const byEmail = q('SELECT * FROM accounts WHERE email=?');
  const byIdentity = q('SELECT * FROM accounts WHERE identity=?');
  const bySession = q('SELECT accounts.*, sessions.password_enrollment_until FROM sessions JOIN accounts ON accounts.id=sessions.account WHERE sessions.hash=? AND sessions.expires>?');
  const insertAccount = q('INSERT INTO accounts (id,email,name,password,identity,verified) VALUES (?,?,?,?,?,?)');
  // NULL allows the first session to claim the welcome. A session hash limits it to that session.
  const editData = q("UPDATE accounts SET data=?, revision=revision+1, welcome_session=CASE WHEN welcome_session=? THEN '' ELSE welcome_session END WHERE id=? AND revision=?");
  const claimWelcome = q('UPDATE accounts SET welcome_session=? WHERE id=? AND welcome_session IS NULL');
  const completeWelcome = q("UPDATE accounts SET welcome_session='' WHERE id=? AND welcome_session=?");
  const insertSession = q('INSERT INTO sessions (hash,account,expires,password_enrollment_until) VALUES (?,?,?,?)');
  const canEnrollPassword = q('SELECT id FROM accounts WHERE id=? AND identity IS NOT NULL AND verified=1 AND password IS NULL');
  const enrollPassword = q(`UPDATE accounts SET password=? WHERE id=? AND identity IS NOT NULL AND verified=1 AND password IS NULL
    AND EXISTS(SELECT 1 FROM sessions WHERE account=accounts.id AND hash=? AND expires>? AND password_enrollment_until>?)`);
  const endEnrollment = q('UPDATE sessions SET password_enrollment_until=0 WHERE account=? AND password_enrollment_until>0');
  const removeSession = q('DELETE FROM sessions WHERE hash=?');
  const removeAccountSessions = q('DELETE FROM sessions WHERE account=?');
  const insertAction = q('INSERT INTO actions VALUES (?,?,?,?)');
  const consumeAction = q('DELETE FROM actions WHERE hash=? AND kind=? AND expires>? RETURNING account');
  const insertOAuth = q('INSERT INTO oauth (hash,verifier,expires,android_binding,enroll_password,platform) VALUES (?,?,?,?,?,?)');
  const consumeOAuth = q('DELETE FROM oauth WHERE hash=? AND expires>? RETURNING verifier, android_binding AS binding, enroll_password, platform');
  // Keep the native flow in the existing Android tables to preserve in-flight logins during upgrades.
  const insertNativeStart = q('INSERT INTO android_oauth_start (hash,binding,expires,enroll_password,platform) VALUES (?,?,?,?,?)');
  const consumeNativeStart = q('DELETE FROM android_oauth_start WHERE hash=? AND platform=? AND expires>? RETURNING binding, enroll_password');
  const insertNativeGrant = q('INSERT INTO android_oauth_grants (hash,binding,account,failure,expires,enroll_password,platform) VALUES (?,?,?,?,?,?,?)');
  const consumeNativeGrant = q('DELETE FROM android_oauth_grants WHERE hash=? AND binding=? AND platform=? AND expires>? RETURNING account, failure, enroll_password');
  const attempts = new Map();
  let cleanAt = 0;
  const appIndex = readFileSync(join(folder, 'web', 'index.html'), 'utf8')
    .replace('<head>', '<head><meta name="caderno-accounts" content="enabled">')
    .replace("connect-src 'none'", "connect-src 'self' https://www.googleapis.com");
  const accountPage = readFileSync(join(folder, 'web', 'account.html'), 'utf8');
  const library = createLibrary({ db, publicUrl, secure, google, now, token, digest, json, redirect, html, underLimit });

  function cookie(name, value, maxAge, path = '/') {
    return `${name}=${value}; Path=${path}; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
  }
  function getCookie(req, name) {
    const value = req.headers.cookie?.split(';').map((part) => part.trim().split('='))
      .find(([key]) => key === name)?.[1];
    return keyShape.test(value ?? '') ? value : '';
  }
  function createSession(req, id, enroll = false) {
    const current = getCookie(req, 'caderno_session');
    const next = token();
    const hash = digest(next);
    const time = now();
    const enrollUntil = enroll && canEnrollPassword.get(id) ? time + passwordEnrollmentLife : 0;
    if (current) removeSession.run(digest(current));
    insertSession.run(hash, id, time + sessionLife, enrollUntil);
    claimWelcome.run(hash, id);
    return { value: next, enroll: Boolean(enrollUntil) };
  }
  function setSession(req, res, id, enroll = false) {
    const session = transaction(() => createSession(req, id, enroll));
    res.appendHeader('Set-Cookie', cookie('caderno_session', session.value, sessionLife));
    return session.enroll;
  }
  function html(res, body) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(body);
  }
  function json(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(body));
  }
  function redirect(res, location) {
    res.writeHead(303, { Location: location });
    res.end();
  }
  function publicProfile(row, sessionHash) {
    return { id: row.id, email: row.email, name: row.name, showWelcome: row.welcome_session === sessionHash };
  }
  function underLimit(key, max) {
    const current = now();
    const entry = attempts.get(key);
    if (!entry || entry.until <= current) attempts.set(key, { count: 1, until: current + 900 });
    else if (entry.count++ >= max) return false;
    return true;
  }
  function wipeExpired() {
    const time = now();
    if (time < cleanAt) return;
    for (const [key, entry] of attempts) if (entry.until < time) attempts.delete(key);
    for (const table of ['sessions', 'actions', 'oauth', 'android_oauth_start', 'android_oauth_grants']) q('DELETE FROM ' + table + ' WHERE expires<=?').run(time);
    library.wipe(time);
    cleanAt = time + 300;
  }

  async function emailLink(row, kind) {
    const action = token();
    insertAction.run(digest(action), row.id, kind, now() + actionLife);
    const link = new URL(kind === 'verify' ? '/confirmar-email' : '/nova-senha', publicUrl);
    link.searchParams.set('codigo', action);
    const subject = kind === 'verify' ? 'Confirme seu e-mail na Órbita' : 'Recupere seu acesso à Órbita';
    await sendMail({ address: row.email, subject, text: subject + '\n\n' + link.href + '\n\nEste link vale por 15 minutos.' });
  }

  function requestsEnrollment(url) {
    return url.searchParams.getAll('intent').join(',') === 'register';
  }

  async function startSocial(req, res, provider, url) {
    if (!underLimit(req.socket.remoteAddress + ':social', 25)) return redirect(res, '/login?acesso=limite');
    if (!(await availableProviders()).includes(provider)) return redirect(res, '/login?acesso=indisponivel');
    return authorizeSocial(res, provider, { enroll: provider === 'google' && requestsEnrollment(url) });
  }

  function authorizeSocial(res, provider, { binding = null, platform = 'android', enroll = false } = {}) {
    const nonce = token();
    const verifier = token();
    insertOAuth.run(digest(nonce), verifier, now() + actionLife, binding, Number(enroll), platform);
    const callback = new URL('/auth/retorno', publicUrl);
    callback.searchParams.set('fluxo', nonce);
    const target = new URL('/auth/v1/authorize', supabase.url);
    target.searchParams.set('provider', provider);
    target.searchParams.set('redirect_to', callback.href);
    target.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
    target.searchParams.set('code_challenge_method', 's256');
    res.appendHeader('Set-Cookie', cookie('caderno_oauth', nonce, actionLife, oauthCookiePath));
    return redirect(res, target.href);
  }

  async function startNative(req, res, url, platform) {
    const site = req.headers['sec-fetch-site'];
    if ((site && site !== 'same-origin') || (req.headers.origin && req.headers.origin !== publicUrl.origin)) {
      return json(res, 403, { error: 'Pedido inválido.' });
    }
    if (!underLimit(req.socket.remoteAddress + ':native-start', 50)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
    if (!secure || url.searchParams.getAll('provider').join(',') !== 'google' || !(await availableProviders()).includes('google')) {
      return json(res, 404, { error: 'O Google ainda não está habilitado na Órbita.' });
    }
    const binding = token();
    const start = token();
    insertNativeStart.run(digest(start), digest(binding), now() + nativeStartLife, Number(requestsEnrollment(url)), platform);
    res.appendHeader('Set-Cookie', cookie(`caderno_${platform}`, binding, nativeStartLife + actionLife + nativeGrantLife, `/auth/${platform}/finish`));
    const external = new URL(`/auth/${platform}/browser`, publicUrl);
    external.searchParams.set('flow', start);
    return json(res, 200, { url: external.href });
  }

  function nativeFailure(res, platform, failure = 'erro') {
    return redirect(res, `/login?platform=${platform}&acesso=${failure}`);
  }

  async function openNativeBrowser(req, res, url, platform) {
    const start = url.searchParams.get('flow');
    if (!secure || !keyShape.test(start ?? '') || url.searchParams.getAll('flow').length !== 1) return nativeFailure(res, platform);
    if (!underLimit(req.socket.remoteAddress + ':native-browser', 100)) return nativeFailure(res, platform, 'limite');
    const flow = consumeNativeStart.get(digest(start), platform, now());
    if (!flow || !(await availableProviders()).includes('google')) return nativeFailure(res, platform);
    return authorizeSocial(res, 'google', { binding: flow.binding, platform, enroll: flow.enroll_password === 1 });
  }

  function returnToNative(res, { platform, binding }, account, failure, enroll = false) {
    const grant = token();
    insertNativeGrant.run(digest(grant), binding, account, failure, now() + nativeGrantLife, Number(enroll), platform);
    const destination = new URL('cadernolocal://auth/complete');
    destination.searchParams.set('grant', grant);
    return html(res, `<!doctype html><html lang="pt-BR"><head>
      <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>Voltar à Órbita</title><link rel="stylesheet" href="/account.css">
      <script src="/android-auth-return.js" defer></script></head>
      <body class="account-body"><main class="access-panel"><section class="access-content" aria-labelledby="open-caderno-title">
        <header class="access-heading"><h2 id="open-caderno-title">Volte à Órbita</h2></header>
        <a class="access-button" data-return-caderno href="${destination.href}">Abrir a Órbita</a>
      </section></main></body></html>`);
  }

  function finishNative(req, res, url, platform) {
    const cookieName = `caderno_${platform}`;
    const binding = getCookie(req, cookieName);
    const grant = url.searchParams.get('grant');
    if (!secure || !binding || !keyShape.test(grant ?? '') || url.searchParams.getAll('grant').length !== 1) return nativeFailure(res, platform);
    if (!underLimit(digest(binding) + ':native-finish', 12)) return nativeFailure(res, platform, 'limite');
    const result = transaction(() => {
      const pending = consumeNativeGrant.get(digest(grant), digest(binding), platform, now());
      return pending?.account ? { session: createSession(req, pending.account, pending.enroll_password === 1) } : pending;
    });
    if (!result) return nativeFailure(res, platform);
    res.appendHeader('Set-Cookie', cookie(cookieName, '', 0, `/auth/${platform}/finish`));
    if (!result.session) return nativeFailure(res, platform, result.failure);
    res.appendHeader('Set-Cookie', cookie('caderno_session', result.session.value, sessionLife));
    return redirect(res, result.session.enroll ? `/criar-senha?platform=${platform}` : '/inicio');
  }

  async function finishSocial(req, res, url) {
    const nonce = url.searchParams.get('fluxo');
    const code = url.searchParams.get('code');
    if (!supabase || !keyShape.test(nonce ?? '') || nonce !== getCookie(req, 'caderno_oauth') || url.searchParams.getAll('fluxo').length !== 1) {
      return redirect(res, '/login?acesso=erro');
    }
    res.appendHeader('Set-Cookie', cookie('caderno_oauth', '', 0, oauthCookiePath));
    const flow = consumeOAuth.get(digest(nonce), now());
    if (!flow) return redirect(res, '/login?acesso=erro');
    const failure = (reason) => flow.binding ? returnToNative(res, flow, null, reason) : redirect(res, `/login?acesso=${reason}`);
    if (url.searchParams.has('error') || url.searchParams.has('error_code') || url.searchParams.has('error_description')
      || !bounded(code, 8, 512) || url.searchParams.getAll('code').length !== 1) return failure('erro');
    let identity;
    try {
      const exchange = await supabaseRequest('/token?grant_type=pkce', { auth_code: code, code_verifier: flow.verifier });
      identity = exchange.ok && await verifiedSupabaseUser(exchange.body.access_token);
    } catch { return failure('erro'); }
    if (!identity) return failure('erro');
    const row = profileForIdentity(identity);
    if (!row) return failure('conta');
    const enroll = flow.enroll_password === 1;
    if (flow.binding) return returnToNative(res, flow, row.id, '', enroll);
    return redirect(res, setSession(req, res, row.id, enroll) ? '/criar-senha' : '/inicio');
  }

  let providerCache = { providers: [], expires: 0 };
  let providerProbe;
  async function availableProviders() {
    if (!supabase?.providers?.length) return [];
    if (providerCache.expires > now()) return providerCache.providers;
    providerProbe ??= supabaseRequest('/settings', null, null, 2500).then((response) => ({
      providers: response.ok ? supabase.providers.filter((provider) => response.body.external?.[provider] === true) : [],
      expires: now() + (response.ok ? 60 : 15),
    })).catch(() => ({ providers: [], expires: now() + 15 })).then((result) => {
      providerCache = result;
      providerProbe = undefined;
      return result.providers;
    });
    return providerProbe;
  }

  async function supabaseRequest(path, input, accessToken, timeout = 10000) {
    const headers = { apikey: supabase.key, Accept: 'application/json' };
    if (input) headers['Content-Type'] = 'application/json';
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    const response = await fetch(new URL('/auth/v1' + path, supabase.url), {
      method: input ? 'POST' : 'GET', headers, redirect: 'error',
      body: input ? JSON.stringify(input) : undefined, signal: AbortSignal.timeout(timeout),
    });
    return { ok: response.ok, status: response.status, body: await response.json().catch(() => ({})) ?? {} };
  }

  async function verifiedSupabaseUser(accessToken) {
    if (!bounded(accessToken, 30, 10000)) return null;
    const user = await supabaseRequest('/user', null, accessToken);
    if (!user.ok || !emailOf(user.body.email) || !user.body.email_confirmed_at || !bounded(user.body.id, 15, 100)) return null;
    return user.body;
  }

  function profileForIdentity(identity) {
    const email = emailOf(identity.email);
    const subject = supabase.url.origin + ':' + identity.id;
    return transaction(() => {
      const row = byIdentity.get(subject);
      if (row) return row;
      if (byEmail.get(email)) return null;
      const name = bounded(identity.user_metadata?.full_name, 1, 100) ? identity.user_metadata.full_name : email.split('@')[0].slice(0, 100);
      insertAccount.run(randomUUID(), email, name, null, subject, 1);
      return byIdentity.get(subject);
    });
  }

  async function loginWithSupabase(req, res, email, password) {
    try {
      const auth = await supabaseRequest('/token?grant_type=password', { email, password });
      if (auth.body.code === 'email_not_confirmed' || auth.body.error_code === 'email_not_confirmed') {
        return json(res, 403, { error: 'Confirme seu e-mail no Supabase para entrar.' });
      }
      if (auth.status === 429) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
      if (auth.status >= 500 || auth.status === 404) throw new Error('Supabase Auth');
      const identity = auth.ok && await verifiedSupabaseUser(auth.body.access_token);
      if (!identity || emailOf(identity.email) !== email) return json(res, 401, { error: 'E-mail ou senha inválidos.' });
      const row = profileForIdentity(identity);
      if (!row) return json(res, 409, { error: 'Já existe um acesso com este e-mail. Use o método original.' });
      setSession(req, res, row.id);
      return json(res, 200, { ok: true });
    } catch {
      return json(res, 503, { error: 'O Supabase está indisponível. Tente novamente em alguns instantes.' });
    }
  }

  async function handle(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data: blob: https://*.googleusercontent.com; media-src 'self' data: blob:; manifest-src 'self'; style-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self' https://www.googleapis.com; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
    if (req.headers.host !== publicUrl.host) return json(res, 421, { error: 'Endereço inválido.' });
    const url = new URL(req.url, publicUrl);
    const path = url.pathname;
    const isGet = req.method === 'GET';
    wipeExpired();
    const fontAsset = /^\/fonts\/(?:inter|manrope|plusjakartasans|dmsans|atkinsonhyperlegible|ibmplexsans|outfit|lexend)-[12]\.woff2$/.test(path);
    if (isGet && (files.has(path) || fontAsset)) {
      const type = fontAsset ? 'font/woff2' : files.get(path);
      // unrar's generated bindings call new Function. Only the archive worker, which has no DOM, may evaluate code.
      if (path === '/library-worker.js') res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; connect-src 'self'");
      res.writeHead(200, { 'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type });
      return res.end(readFileSync(join(folder, 'web', path.slice(1))));
    }
    const session = getCookie(req, 'caderno_session');
    const sessionHash = session ? digest(session) : null;
    const row = sessionHash ? bySession.get(sessionHash, now()) : undefined;
    if (isGet && path === '/') return redirect(res, row ? '/inicio' : '/login');
    if (isGet && path === '/inicio') return row ? html(res, appIndex) : redirect(res, '/login');
    if (isGet && path === '/criar-senha') {
      const platform = url.searchParams.get('platform');
      if (!row) return redirect(res, ['android', 'windows'].includes(platform) ? `/login?platform=${platform}` : '/login');
      if (!row.identity || !row.verified || row.password !== null || row.password_enrollment_until <= now()) return redirect(res, '/inicio');
      return html(res, accountPage);
    }
    if (isGet && ['/login','/cadastro','/recuperar-senha','/nova-senha','/confirmar-email','/sobre-dados'].includes(path)) return html(res, accountPage);
    if (isGet && path === '/api/settings') {
      const providers = await availableProviders();
      return json(res, 200, {
        providers, reset: Boolean(sendMail), register: Boolean(sendMail) || !secure,
        local: !secure, supabaseLogin: Boolean(supabase?.password),
        androidGoogle: secure && providers.includes('google'), windowsGoogle: secure && providers.includes('google'),
      });
    }
    if (isGet && ['/auth/social/google', '/auth/social/apple'].includes(path)) return startSocial(req, res, path.split('/').at(-1), url);
    const nativeRoute = isGet && path.match(/^\/auth\/(android|windows)\/(start|browser|finish)$/);
    if (nativeRoute) {
      const [, platform, step] = nativeRoute;
      const handlers = { start: startNative, browser: openNativeBrowser, finish: finishNative };
      return handlers[step](req, res, url, platform);
    }
    if (isGet && path === '/auth/retorno') {
      try { return await finishSocial(req, res, url); } catch { return redirect(res, '/login?acesso=erro'); }
    }
    if (isGet && path === '/api/account') return row ? json(res, 200, publicProfile(row, sessionHash)) : json(res, 401, { error: 'Entre na sua conta.' });
    if (isGet && path === '/api/state') {
      if (!row) return json(res, 401, { error: 'Entre na sua conta.' });
      if (url.searchParams.getAll('after').join(',') === String(row.revision)) {
        return res.writeHead(204).end();
      }
      return json(res, 200, { state: storageDecode(row.data), revision: row.revision });
    }
    if (await library.handle(req, res, { url, row, parseBody })) return;
    if (!['POST', 'PUT'].includes(req.method) || !path.startsWith('/api/')) return json(res, 404, { error: 'Página não encontrada.' });
    if (req.headers.origin !== publicUrl.origin || !(req.headers['content-type'] ?? '').startsWith('application/json')) return json(res, 403, { error: 'Pedido inválido.' });
    const authRoutes = ['/api/login','/api/register','/api/forgot','/api/reset','/api/confirm'];
    if (authRoutes.includes(path) && !underLimit(req.socket.remoteAddress + path, 18)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
    if (path === '/api/logout' && req.method === 'POST') {
      if (sessionHash) removeSession.run(sessionHash);
      res.setHeader('Set-Cookie', cookie('caderno_session', '', 0));
      return json(res, 200, { ok: true });
    }
    let input;
    try { input = await parseBody(req, path === '/api/state' ? backupLimit : 8000); }
    catch { return json(res, 400, { error: 'Conteúdo inválido ou maior que o limite.' }); }
    if (path === '/api/state' && req.method === 'PUT') {
      if (!row) return json(res, 401, { error: 'Sua sessão terminou.' });
      if (!Number.isSafeInteger(input.revision) || input.revision < 0) return json(res, 400, { error: 'Versão inválida dos dados.' });
      let payload;
      try { payload = cleanState(input.state); } catch { return json(res, 422, { error: 'Os dados são inválidos ou excederam o limite.' }); }
      if (!editData.run(payload, input.completeWelcome === true ? sessionHash : null, row.id, input.revision).changes) return json(res, 409, { error: 'Os dados mudaram em outra aba ou aparelho. Recarregue antes de editar.' });
      return json(res, 200, { revision: input.revision + 1 });
    }
    if (req.method !== 'POST') return json(res, 404, { error: 'Página não encontrada.' });
    if (path === '/api/quick-capture') {
      // Re-read after the request body arrives so concurrent changes are preserved.
      const current = sessionHash && bySession.get(sessionHash, now());
      if (!current || current.id !== input.account) return json(res, 401, { error: 'Entre novamente.' });
      const body = typeof input.text === 'string' ? input.text.trim() : '';
      const date = input.date;
      if (!body || body.length > 1500 || !['note', 'task'].includes(input.kind)
          || typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date)) return json(res, 422, { error: 'Registro inválido.' });
      const next = storageDecode(current.data);
      const id = randomUUID();
      if (input.kind === 'note') {
        next.notes.unshift({ id, title: body.split(/\r?\n/, 1)[0].slice(0, 160), body, updated: date });
      } else {
        const task = captureTask(body, new Date(date + 'T12:00:00'));
        if (!task.title || task.title.length > 160) return json(res, 422, { error: 'Título inválido.' });
        next.tasks.unshift({ id, ...task, done: false, status: 'Fila', created: date, completedDate: '', project: '', folder: '' });
      }
      let payload;
      try { payload = cleanState(next); } catch { return json(res, 422, { error: 'Registro inválido.' }); }
      if (!editData.run(payload, null, current.id, current.revision).changes) return json(res, 409, { error: 'Tente novamente.' });
      return json(res, 201, { id });
    }
    if (path === '/api/welcome/complete') {
      if (!row) return json(res, 401, { error: 'Sua sessão terminou.' });
      completeWelcome.run(row.id, sessionHash);
      return json(res, 200, { ok: true });
    }
    if (path === '/api/account/password') {
      if (!row) return json(res, 401, { error: 'Entre na sua conta.' });
      if (row.password !== null) return json(res, 409, { error: 'Esta conta já tem uma senha.' });
      if (!row.identity || !row.verified || row.password_enrollment_until <= now()) {
        return json(res, 403, { error: 'Volte ao cadastro com Google para criar uma senha.' });
      }
      if (!bounded(input.password, 8, 128)) return json(res, 422, { error: 'Use de 8 a 128 caracteres na senha.' });
      if (!underLimit('password-enrollment:' + row.id, 8)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
      const encoded = await encodePassword(input.password);
      const time = now();
      const changed = transaction(() => {
        if (!enrollPassword.run(encoded, row.id, sessionHash, time, time).changes) return false;
        endEnrollment.run(row.id);
        return true;
      });
      if (!changed) {
        return Boolean(byEmail.get(row.email)?.password)
          ? json(res, 409, { error: 'Esta conta já tem uma senha.' })
          : json(res, 403, { error: 'O acesso para criar a senha expirou. Volte ao cadastro com Google.' });
      }
      return json(res, 200, { ok: true });
    }
    const email = emailOf(input.email);
    const pass = bounded(input.password, 8, 128) ? input.password : '';
    if (authRoutes.includes(path) && email && !underLimit('account:' + digest(email) + ':' + path, 8)) return json(res, 429, { error: 'Aguarde alguns minutos antes de tentar novamente.' });
    if (path === '/api/register') {
      const name = typeof input.name === 'string' ? input.name.trim() : '';
      if (!bounded(name, 2, 100) || !email || !pass || input.confirmation !== pass || input.accepted !== true) return json(res, 422, { error: 'Confira o nome, o e-mail, as senhas e a confirmação de leitura.' });
      if (invitation && input.invitation !== invitation) return json(res, 422, { error: 'Confira o código de convite.' });
      if (secure && !sendMail) return json(res, 503, { error: 'A criação de contas está indisponível até configurar o envio de e-mails.' });
      const existing = byEmail.get(email);
      if (existing) return json(res, 409, { error: 'A conta não pôde ser criada. Tente entrar ou recuperar a senha.' });
      const encoded = await encodePassword(pass);
      if (byEmail.get(email)) return json(res, 409, { error: 'A conta não pôde ser criada. Tente entrar ou recuperar a senha.' });
      const id = randomUUID();
      insertAccount.run(id, email, name, encoded, null, sendMail ? 0 : 1);
      if (sendMail) {
        await emailLink({ id, email }, 'verify');
        return json(res, 201, { confirmation: true });
      }
      setSession(req, res, id);
      return json(res, 201, { ok: true });
    }
    if (path === '/api/login') {
      if (!email || !pass) return json(res, 401, { error: 'E-mail ou senha inválidos.' });
      const storedPassword = byEmail.get(email)?.password;
      if (!storedPassword && supabase?.password) return loginWithSupabase(req, res, email, pass);
      if (!(await validPassword(pass, storedPassword))) return json(res, 401, { error: 'E-mail ou senha inválidos.' });
      const user = byEmail.get(email);
      if (!user || user.password !== storedPassword) return json(res, 401, { error: 'E-mail ou senha inválidos.' });
      if (!user.verified) {
        if (sendMail) await emailLink(user, 'verify');
        return json(res, 403, { error: 'Confirme seu e-mail. Se necessário, confira a caixa de spam.' });
      }
      setSession(req, res, user.id);
      return json(res, 200, { ok: true });
    }
    if (path === '/api/forgot') {
      if (!sendMail) return json(res, 503, { error: 'O envio de recuperação ainda precisa ser configurado.' });
      const user = email && byEmail.get(email);
      if (user?.password) await emailLink(user, 'reset').catch(() => {});
      return json(res, 200, { ok: true });
    }
    if (path === '/api/confirm' || path === '/api/reset') {
      const reset = path === '/api/reset';
      const action = input.code;
      if (!keyShape.test(action ?? '') || (reset && (!pass || input.confirmation !== pass))) return json(res, 422, { error: 'Confira o código e as senhas.' });
      const next = reset ? await encodePassword(pass) : '';
      const result = consumeAction.get(digest(action), reset ? 'reset' : 'verify', now());
      if (!result) return json(res, 410, { error: 'O link expirou ou já foi usado.' });
      if (reset) {
        q('UPDATE accounts SET password=?, verified=1 WHERE id=?').run(next, result.account);
        q("DELETE FROM actions WHERE account=? AND kind='reset'").run(result.account);
        removeAccountSessions.run(result.account);
      } else q('UPDATE accounts SET verified=1 WHERE id=?').run(result.account);
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'Página não encontrada.' });
  }

  const server = createServer((req, res) => {
    handle(req, res).catch(() => {
      if (!res.headersSent) json(res, 500, { error: 'Não foi possível concluir agora. Tente novamente.' });
      else res.end();
    });
  });
  server.requestTimeout = 20000;
  server.headersTimeout = 10000;
  server.on('close', () => db.close());
  return server;
}

function settings() {
  const port = Number(process.env.CADERNO_PORT || '3035');
  const origin = process.env.CADERNO_ORIGIN || `http://127.0.0.1:${port}`;
  const secure = new URL(origin).protocol === 'https:';
  const mailKey = process.env.CADERNO_MAIL_KEY;
  const from = process.env.CADERNO_MAIL_FROM;
  if (Boolean(mailKey) !== Boolean(from)) throw new Error('Configure remetente e chave de e-mail juntos.');
  const sendMail = mailKey ? async ({ address, subject, text }) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + mailKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [address], subject, text }), signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('delivery');
  } : undefined;
  const providerBase = process.env.CADERNO_SUPABASE_URL;
  const providerKey = process.env.CADERNO_SUPABASE_PUBLIC_KEY;
  const providers = (process.env.CADERNO_SOCIAL_PROVIDERS ?? '').split(',').map((part) => part.trim()).filter(Boolean);
  if (providers.some((provider) => !['google', 'apple'].includes(provider))) throw new Error('Provedor social inválido.');
  const password = process.env.CADERNO_SUPABASE_PASSWORD === '1';
  let supabase;
  if (providers.length || password) {
    if (!providerBase || !providerKey) throw new Error('Configure a URL e a chave pública do Supabase.');
    const url = new URL(providerBase);
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Use o endereço HTTPS do gateway do Supabase.');
    }
    let anon = /^sb_publishable_[A-Za-z0-9_-]+$/.test(providerKey);
    if (!anon) {
      try { anon = JSON.parse(Buffer.from(providerKey.split('.')[1], 'base64url')).role === 'anon'; }
      catch { anon = false; }
    }
    if (!anon) throw new Error('Use apenas a chave anon ou publishable do Supabase.');
    supabase = { url, key: providerKey, password, providers: [...new Set(providers)] };
  }
  const database = process.env.CADERNO_DB || resolve(folder, '.local', 'contas.sqlite');
  if (secure && !sendMail && !supabase?.password && !supabase?.providers.length) {
    throw new Error('Configure um remetente de e-mail ou um método de acesso do Supabase para usar HTTPS.');
  }
  return { port, origin, database, sendMail, supabase, invitation: process.env.CADERNO_INVITATION, google: googleSettings(process.env) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const options = settings();
  const bindHost = process.env.CADERNO_BIND_HOST || '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0'].includes(bindHost)) throw new Error('Endereço interno do servidor inválido.');
  createCadernoServer(options).listen(options.port, bindHost, () => console.log('Órbita: ' + options.origin));
}
