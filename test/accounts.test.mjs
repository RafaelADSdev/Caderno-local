import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createCadernoServer } from '../server.mjs';
import { newState } from '../web/model.js';

async function localOrigin() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return { port, origin: 'http://127.0.0.1:' + port };
}

test('cadastro, confirmação, login, isolamento, conflitos e recuperação', async (t) => {
  const messages = [];
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin, sendMail: async (message) => messages.push(message) });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));

  const get = (path, cookie = '') => fetch(origin + path, { headers: { Cookie: cookie }, redirect: 'manual' });
  const send = (path, body, { method = 'POST', cookie = '', requestOrigin = origin } = {}) => fetch(origin + path, {
    method, headers: { 'Content-Type': 'application/json', Origin: requestOrigin, Cookie: cookie },
    body: JSON.stringify(body), redirect: 'manual',
  });
  const password = 'senha-de-teste-2026';
  function mailCode() {
    return new URL(messages.at(-1).text.match(/http:\/\/[^\s]+/)[0]).searchParams.get('codigo');
  }
  async function register(name, email) {
    const response = await send('/api/register', { name, email, password, confirmation: password, accepted: true });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { confirmation: true });
    assert.equal(messages.at(-1).address, email);
  }
  async function login(email, candidate = password) {
    const response = await send('/api/login', { email, password: candidate });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=2592000/);
    return cookie.split(';')[0];
  }

  assert.equal((await get('/inicio')).headers.get('location'), '/login');
  assert.equal((await get('/api/state')).status, 401);
  assert.equal((await get('/auth/social/google')).headers.get('location'), '/login?acesso=indisponivel');
  assert.equal((await send('/api/login', {}, { requestOrigin: 'https://outra-origem.invalid' })).status, 403);

  const firstEmail = 'um@example.com';
  const secondEmail = 'dois@example.com';
  await register('Pessoa Um', firstEmail);
  const firstConfirmation = mailCode();
  assert.equal((await send('/api/login', { email: firstEmail, password })).status, 403);
  assert.equal((await send('/api/confirm', { code: firstConfirmation })).status, 200);
  assert.equal((await send('/api/confirm', { code: firstConfirmation })).status, 410);
  const firstSession = await login(firstEmail);
  assert.equal((await get('/inicio', firstSession)).status, 200);
  assert.equal((await get('/api/account', firstSession).then((r) => r.json())).email, firstEmail);

  const first = newState();
  first.tasks.push({ id: 't1', title: 'Só na conta um', due: '', done: false });
  const saved = await send('/api/state', { state: first, revision: 0 }, { method: 'PUT', cookie: firstSession });
  assert.deepEqual(await saved.json(), { revision: 1 });
  assert.equal((await send('/api/state', { state: first, revision: 0 }, { method: 'PUT', cookie: firstSession })).status, 409);
  assert.equal((await send('/api/state', { state: {}, revision: 1 }, { method: 'PUT', cookie: firstSession })).status, 422);

  await register('Pessoa Dois', secondEmail);
  assert.equal((await send('/api/confirm', { code: mailCode() })).status, 200);
  const secondSession = await login(secondEmail);
  const second = await get('/api/state', secondSession).then((r) => r.json());
  assert.deepEqual(second.state.tasks, []);
  const oldData = await get('/api/state', firstSession).then((r) => r.json());
  assert.equal(oldData.state.tasks[0].title, 'Só na conta um');

  const unknown = await send('/api/forgot', { email: 'fantasma@example.com' });
  const known = await send('/api/forgot', { email: firstEmail });
  assert.deepEqual(await unknown.json(), await known.json());
  const reset = mailCode();
  const nextPassword = 'nova-senha-de-teste';
  assert.equal((await send('/api/reset', { code: reset, password: nextPassword, confirmation: nextPassword })).status, 200);
  assert.equal((await send('/api/reset', { code: reset, password: nextPassword, confirmation: nextPassword })).status, 410);
  assert.equal((await get('/api/state', firstSession)).status, 401);
  assert.equal((await send('/api/login', { email: firstEmail, password })).status, 401);
  const current = await login(firstEmail, nextPassword);
  assert.equal((await send('/api/logout', {}, { cookie: current })).status, 200);
  assert.equal((await get('/api/state', current)).status, 401);
  assert.equal((await get('/api/state', secondSession)).status, 200);
});

test('acesso local sem serviço de e-mail funciona e indica a configuração pendente', async (t) => {
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const post = (path, body) => fetch(origin + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
  const password = 'senha-apenas-local';
  const email = 'local@example.com';
  const created = await post('/api/register', { email, password, confirmation: password, name: 'Conta teste', accepted: true });
  assert.equal(created.status, 201);
  assert.match(created.headers.get('set-cookie'), /caderno_session=/);
  assert.deepEqual(await created.json(), { ok: true });
  assert.equal((await post('/api/forgot', { email })).status, 503);
});

test('boas-vindas ficam restritas à primeira sessão de cada conta', async (t) => {
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const password = 'senha-boas-vindas';
  const sessionCookie = (response) => response.headers.get('set-cookie').split(';')[0];
  const send = (path, data, { method = 'POST', cookie = '' } = {}) => fetch(origin + path, {
    method, headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookie }, body: JSON.stringify(data),
  });
  const register = async (email) => sessionCookie(await send('/api/register', { email, password, confirmation: password, name: 'Conta de teste', accepted: true }));
  const welcome = (cookie) => fetch(origin + '/api/account', { headers: { Cookie: cookie } }).then((response) => response.json()).then((account) => account.showWelcome);

  const email = 'primeiro-acesso@example.com';
  const first = await register(email);
  assert.equal(await welcome(first), true);
  assert.equal((await send('/api/logout', {}, { cookie: first })).status, 200);
  const next = sessionCookie(await send('/api/login', { email, password }));
  assert.equal(await welcome(next), false);

  const other = await register('outra-conta@example.com');
  assert.equal(await welcome(other), true);
  const state = newState();
  assert.equal((await send('/api/state', { state, revision: 3, completeWelcome: true }, { method: 'PUT', cookie: other })).status, 409);
  assert.equal(await welcome(other), true);
  assert.equal((await send('/api/state', { state, revision: 0, completeWelcome: true }, { method: 'PUT', cookie: other })).status, 200);
  assert.equal(await welcome(other), false);

  const third = await register('pular-apresentacao@example.com');
  assert.equal(await welcome(third), true);
  assert.equal((await send('/api/welcome/complete', {})).status, 401);
  assert.equal((await send('/api/welcome/complete', {}, { cookie: next })).status, 200);
  assert.equal(await welcome(third), true);
  assert.equal((await send('/api/welcome/complete', {}, { cookie: third })).status, 200);
  assert.equal(await welcome(third), false);
  const oldLink = await fetch(origin + '/inicio?apresentacao=1', { redirect: 'manual' });
  assert.equal(oldLink.headers.get('location'), '/login');
});

test('a atualização preserva contas e sessões existentes', async () => {
  const { port, origin } = await localOrigin();
  const directory = mkdtempSync(join(tmpdir(), 'caderno-welcome-test-'));
  const database = join(directory, 'test.sqlite');
  const old = new DatabaseSync(database);
  old.exec(`
    CREATE TABLE accounts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, password TEXT,
      identity TEXT UNIQUE, data TEXT, revision INTEGER NOT NULL DEFAULT 0, verified INTEGER NOT NULL
    );
    CREATE TABLE sessions (hash TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
  `);
  const state = newState();
  state.notes.push({ id: 'n1', title: 'Nota anterior', body: 'Conteúdo existente', updated: '2026-12-01' });
  old.prepare('INSERT INTO accounts (id,email,name,data,revision,verified) VALUES (?,?,?,?,?,1)').run('conta-anterior', 'anterior@example.com', 'Conta anterior', JSON.stringify(state), 7);
  const session = 'A'.repeat(43);
  old.prepare('INSERT INTO sessions VALUES (?,?,?)').run(createHash('sha256').update(session).digest('hex'), 'conta-anterior', Math.floor(Date.now() / 1000) + 120);
  old.close();
  const app = createCadernoServer({ origin, database });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  try {
    const headers = { Cookie: 'caderno_session=' + session };
    const account = await fetch(origin + '/api/account', { headers }).then((response) => response.json());
    assert.equal(account.email, 'anterior@example.com');
    assert.equal(account.showWelcome, false);
    const stored = await fetch(origin + '/api/state', { headers }).then((response) => response.json());
    assert.equal(stored.revision, 7);
    assert.deepEqual(stored.state.notes, state.notes);
  } finally {
    await new Promise((resolve) => app.close(resolve));
    unlinkSync(database);
    rmdirSync(directory);
  }
});

test('login Supabase usa a identidade verificada sem vincular contas locais por e-mail', async (t) => {
  const { port, origin } = await localOrigin();
  const base = new URL('https://supabase.test');
  const realFetch = fetch;
  const password = 'senha-de-teste-remota';
  const accessToken = 'token-de-teste-nao-utilizado-fora-do-mock';
  const email = 'remota@example.test';
  const localEmail = 'local@example.test';
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = new URL(url);
    if (endpoint.origin !== base.origin) return realFetch(url, options);
    calls.push(endpoint.pathname + endpoint.search);
    assert.equal(options.headers.apikey, 'chave-publica-teste');
    if (endpoint.pathname === '/auth/v1/token') {
      const input = JSON.parse(options.body);
      assert.equal(endpoint.searchParams.get('grant_type'), 'password');
      assert.equal(input.email, email);
      if (input.password !== password) return Response.json({ error_code: 'invalid_credentials' }, { status: 400 });
      return Response.json({ access_token: accessToken, user: { id: 'não-usar-este-id' } });
    }
    assert.equal(endpoint.pathname, '/auth/v1/user');
    assert.equal(options.headers.Authorization, 'Bearer ' + accessToken);
    return Response.json({ id: 'supabase-user-for-test', email, email_confirmed_at: '2026-12-01T00:00:00Z' });
  });
  const app = createCadernoServer({ origin, supabase: { url: base, key: 'chave-publica-teste', password: true, providers: [] } });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));
  const post = (path, body) => fetch(origin + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify(body),
  });
  const local = await post('/api/register', { email: localEmail, name: 'Conta local', password, confirmation: password, accepted: true });
  assert.equal(local.status, 201);
  assert.equal((await post('/api/login', { email: localEmail, password })).status, 200);
  assert.equal((await post('/api/login', { email: localEmail, password: 'senha-errada' })).status, 401);
  assert.deepEqual(calls, []);
  assert.equal((await post('/api/login', { email, password: 'senha-errada' })).status, 401);
  const remote = await post('/api/login', { email, password });
  assert.equal(remote.status, 200);
  const cookie = remote.headers.get('set-cookie').split(';')[0];
  const account = await fetch(origin + '/api/account', { headers: { Cookie: cookie } }).then((r) => r.json());
  assert.equal(account.email, email);
  assert.equal(account.name, 'remota');
  assert.deepEqual(calls, ['/auth/v1/token?grant_type=password', '/auth/v1/token?grant_type=password', '/auth/v1/user']);
  assert.equal(account.showWelcome, true);
  const next = await post('/api/login', { email, password });
  const again = await fetch(origin + '/api/account', { headers: { Cookie: next.headers.get('set-cookie').split(';')[0] } }).then((r) => r.json());
  assert.equal(again.showWelcome, false);
});

test('Google usa PKCE e retorna ao Android e Windows com a mesma conta', async (t) => {
  const { port } = await localOrigin();
  const publicUrl = new URL('https://caderno.example.test');
  const base = new URL('https://supabase.example.test');
  const accessToken = 'somente-para-o-servidor-supabase-teste';
  const secretProbe = 'valor-publico-anon-de-teste';
  const code = 'codigo-opaco-do-teste';
  let offset = 0;
  let enabled = true;
  let expectedChallenge = '';
  let exchanges = 0;
  let probes = 0;
  let subject = 'google-supabase-user-test';
  let verifiedEmail = 'google@example.test';
  const realNow = Date.now;
  t.mock.method(Date, 'now', () => realNow() + offset);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const endpoint = new URL(url);
    assert.equal(endpoint.origin, base.origin);
    assert.equal(options.headers.apikey, secretProbe);
    if (endpoint.pathname === '/auth/v1/settings') {
      probes += 1;
      return Response.json({ external: { google: enabled } });
    }
    if (endpoint.pathname === '/auth/v1/token') {
      exchanges += 1;
      assert.equal(endpoint.searchParams.get('grant_type'), 'pkce');
      const input = JSON.parse(options.body);
      assert.equal(input.auth_code, code);
      assert.match(input.code_verifier, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(createHash('sha256').update(input.code_verifier).digest('base64url'), expectedChallenge);
      return Response.json({ access_token: accessToken });
    }
    assert.equal(endpoint.pathname, '/auth/v1/user');
    assert.equal(options.headers.Authorization, 'Bearer ' + accessToken);
    return Response.json({ id: subject, email: verifiedEmail, email_confirmed_at: '2026-01-01T00:00:00Z' });
  });
  const app = createCadernoServer({ origin: publicUrl.origin, supabase: { url: base, key: secretProbe, providers: ['google'] } });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));

  const call = (path, cookie = '', { headers = {}, method = 'GET', body } = {}) => new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path, method, headers: { Host: publicUrl.host, Cookie: cookie, ...headers } }, (res) => {
      res.setEncoding('utf8');
      let content = '';
      res.on('data', (chunk) => { content += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, content }));
    });
    req.on('error', reject);
    req.end(body);
  });
  const findCookie = (response, name) => response.headers['set-cookie']?.find((value) => value.startsWith(name + '='));
  const cookieOf = (response, name) => findCookie(response, name)?.split(';')[0];
  const relative = (url) => url.pathname + url.search;
  const responsePaths = {
    retry: '/login?platform=android&acesso=erro',
    invalid: '/login?acesso=erro',
  };
  const loginOptions = { headers: { 'Sec-Fetch-Site': 'same-origin' } };
  const startAndroid = () => call('/auth/android/start?provider=google', '', loginOptions);
  const authorize = (response) => {
    assert.equal(response.status, 303);
    const target = new URL(response.headers.location);
    assert.equal(target.origin, base.origin);
    assert.equal(target.pathname, '/auth/v1/authorize');
    assert.equal(target.searchParams.get('provider'), 'google');
    assert.equal(target.searchParams.get('code_challenge_method'), 's256');
    expectedChallenge = target.searchParams.get('code_challenge');
    assert.match(expectedChallenge, /^[A-Za-z0-9_-]{43}$/);
    assert.equal(target.searchParams.has('code_verifier'), false);
    const callback = new URL(target.searchParams.get('redirect_to'));
    assert.equal(callback.origin, publicUrl.origin);
    assert.equal(callback.pathname, '/auth/retorno');
    assert.match(callback.searchParams.get('fluxo'), /^[A-Za-z0-9_-]{43}$/);
    assert.match(findCookie(response, 'caderno_oauth'), /Path=\/auth\/retorno; HttpOnly; SameSite=Lax; Max-Age=900; Secure/);
    return { callback, browserCookie: cookieOf(response, 'caderno_oauth') };
  };
  function grantPath(response, platform = 'android') {
    assert.equal(response.status, 200);
    assert.match(response.headers['content-type'], /^text\/html/);
    assert.equal(response.headers['cache-control'], 'no-store');
    assert.equal(response.headers['referrer-policy'], 'no-referrer');
    assert.equal(findCookie(response, 'caderno_session'), undefined);
    const visibleLink = response.content.match(/href="(cadernolocal:[^\"]+)">Abrir o Caderno<\/a>/);
    assert.ok(visibleLink);
    assert.match(response.content, /<script src="\/android-auth-return\.js" defer>/);
    assert.equal(response.content.includes(accessToken), false);
    const handoff = new URL(visibleLink[1]);
    assert.equal(handoff.protocol, 'cadernolocal:');
    assert.equal(handoff.host, 'auth');
    assert.equal(handoff.pathname, '/complete');
    assert.deepEqual([...handoff.searchParams.keys()], ['grant']);
    const grant = handoff.searchParams.get('grant');
    assert.match(grant, /^[A-Za-z0-9_-]{43}$/);
    return `/auth/${platform}/finish?grant=${grant}`;
  }

  const publicSettings = JSON.parse((await call('/api/settings')).content);
  assert.deepEqual(publicSettings.providers, ['google']);
  assert.equal(publicSettings.androidGoogle, true);
  assert.equal(publicSettings.windowsGoogle, true);
  assert.equal(publicSettings.register, false);
  assert.equal(publicSettings.reset, false);
  const disabledLocal = await call('/api/register', '', { method: 'POST', headers: {
    Origin: publicUrl.origin, 'Content-Type': 'application/json',
  }, body: JSON.stringify({ name: 'Conta local', email: 'local@example.test', password: 'senha-teste-ficticia', confirmation: 'senha-teste-ficticia', accepted: true }) });
  assert.equal(disabledLocal.status, 503);
  assert.equal((await call('/auth/android/start?provider=google', '', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);

  const firstStart = await startAndroid();
  assert.equal(firstStart.status, 200);
  assert.match(findCookie(firstStart, 'caderno_android'), /Path=\/auth\/android\/finish; HttpOnly; SameSite=Lax; Max-Age=1110; Secure/);
  const webview = cookieOf(firstStart, 'caderno_android');
  const browserStart = new URL(JSON.parse(firstStart.content).url);
  assert.equal(browserStart.origin, publicUrl.origin);
  assert.equal(browserStart.pathname, '/auth/android/browser');
  assert.match(browserStart.searchParams.get('flow'), /^[A-Za-z0-9_-]{43}$/);
  const { callback, browserCookie } = authorize(await call(relative(browserStart)));
  assert.equal((await call(relative(browserStart))).headers.location, responsePaths.retry);
  callback.searchParams.set('code', code);
  const mismatchedBrowser = await call(relative(callback), webview);
  assert.equal(mismatchedBrowser.headers.location, responsePaths.invalid);
  assert.equal(exchanges, 0);
  const returned = await call(relative(callback), browserCookie);
  const finish = grantPath(returned);
  assert.equal(exchanges, 1);
  assert.equal((await call(relative(callback), browserCookie)).headers.location, responsePaths.invalid);
  assert.equal(exchanges, 1);
  assert.equal((await call(finish, browserCookie)).headers.location, responsePaths.retry);
  const otherBinding = cookieOf(await startAndroid(), 'caderno_android');
  assert.equal((await call(finish, otherBinding)).headers.location, responsePaths.retry);
  assert.equal((await call('/api/account', webview)).status, 401);
  const [firstFinish, secondFinish] = await Promise.all([call(finish, webview), call(finish, webview)]);
  const completion = [firstFinish, secondFinish].find((result) => result.headers.location === '/inicio');
  assert.ok(completion);
  assert.equal([firstFinish, secondFinish].filter((result) => result.headers.location === '/inicio').length, 1);
  assert.match(findCookie(completion, 'caderno_android'), /Max-Age=0/);
  assert.match(findCookie(completion, 'caderno_session'), /HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
  const session = cookieOf(completion, 'caderno_session');
  const profile = JSON.parse((await call('/api/account', session)).content);
  assert.equal(profile.email, 'google@example.test');
  assert.equal(profile.showWelcome, true);

  const cancelledStart = await startAndroid();
  const cancelled = authorize(await call(relative(new URL(JSON.parse(cancelledStart.content).url))));
  cancelled.callback.searchParams.set('error', 'access_denied');
  const cancellation = grantPath(await call(relative(cancelled.callback), cancelled.browserCookie));
  const cancelledFinish = await call(cancellation, cookieOf(cancelledStart, 'caderno_android'));
  assert.equal(cancelledFinish.headers.location, responsePaths.retry);
  assert.equal(findCookie(cancelledFinish, 'caderno_session'), undefined);
  assert.equal(exchanges, 1);

  const web = authorize(await call('/auth/social/google'));
  web.callback.searchParams.set('code', code);
  const webFinish = await call(relative(web.callback), web.browserCookie);
  assert.equal(webFinish.headers.location, '/inicio');
  const webProfile = JSON.parse((await call('/api/account', cookieOf(webFinish, 'caderno_session'))).content);
  assert.equal(webProfile.id, profile.id);
  assert.equal(webProfile.showWelcome, false);
  assert.equal(exchanges, 2);

  const expiredStart = await startAndroid();
  offset += 121_000;
  assert.equal((await call(relative(new URL(JSON.parse(expiredStart.content).url)))).headers.location, responsePaths.retry);
  const lateStart = await startAndroid();
  const late = authorize(await call(relative(new URL(JSON.parse(lateStart.content).url))));
  late.callback.searchParams.set('code', code);
  const lateFinish = grantPath(await call(relative(late.callback), late.browserCookie));
  offset += 91_000;
  assert.equal((await call(lateFinish, cookieOf(lateStart, 'caderno_android'))).headers.location, responsePaths.retry);
  enabled = false;
  offset += 61_000;
  assert.deepEqual(JSON.parse((await call('/api/settings')).content).providers, []);
  assert.equal((await startAndroid()).status, 404);
  assert.equal((await call('/auth/social/google')).headers.location, '/login?acesso=indisponivel');
  assert.equal(probes, 3);

  enabled = true;
  offset += 61_000;
  subject = 'new-google-signup-user';
  verifiedEmail = 'nova-conta@example.test';
  const send = (path, body, cookie = '', origin = publicUrl.origin) => call(path, cookie, {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const passwordPath = '/api/account/password';
  const password = 'senha-ficticia-de-cadastro';
  assert.equal((await call('/criar-senha')).headers.location, '/login');
  assert.equal((await send(passwordPath, { password })).status, 401);

  const ordinary = authorize(await call('/auth/social/google?intent=unknown'));
  ordinary.callback.searchParams.set('code', code);
  ordinary.callback.searchParams.set('intent', 'register');
  const ordinaryLogin = await call(relative(ordinary.callback), ordinary.browserCookie);
  assert.equal(ordinaryLogin.headers.location, '/inicio');
  assert.equal((await send(passwordPath, { password }, cookieOf(ordinaryLogin, 'caderno_session'))).status, 403);

  subject = 'new-enrolled-google-signup-user';
  verifiedEmail = 'senha-confirmada@example.test';
  const signup = authorize(await call('/auth/social/google?intent=register'));
  signup.callback.searchParams.set('code', code);
  const proof = await call(relative(signup.callback), signup.browserCookie);
  assert.equal(proof.headers.location, '/criar-senha');
  const enrolled = cookieOf(proof, 'caderno_session');
  assert.equal((await call('/criar-senha', enrolled)).status, 200);
  assert.equal((await call('/inicio', enrolled)).status, 200);
  assert.equal(JSON.parse((await call('/api/account', enrolled)).content).showWelcome, true);
  assert.equal((await send(passwordPath, { password }, enrolled, 'https://outra-origem.example.test')).status, 403);
  assert.equal((await send(passwordPath, { password: 'curta' }, enrolled)).status, 422);
  assert.deepEqual((await Promise.all([
    send(passwordPath, { password }, enrolled), send(passwordPath, { password }, enrolled),
  ])).map(({ status }) => status).sort(), [200, 409]);
  assert.equal((await send(passwordPath, { password: 'tentativa-de-substituir' }, enrolled)).status, 409);
  assert.equal((await call('/criar-senha', enrolled)).headers.location, '/inicio');
  assert.equal((await send('/api/login', { email: verifiedEmail, password: 'tentativa-de-substituir' })).status, 401);
  assert.equal((await send('/api/login', { email: verifiedEmail, password })).status, 200);
  const returning = authorize(await call('/auth/social/google?intent=register'));
  returning.callback.searchParams.set('code', code);
  assert.equal((await call(relative(returning.callback), returning.browserCookie)).headers.location, '/inicio');

  subject = 'new-android-google-signup-user';
  verifiedEmail = 'novo-android@example.test';
  const androidSignup = await call('/auth/android/start?provider=google&intent=register', '', loginOptions);
  const android = authorize(await call(relative(new URL(JSON.parse(androidSignup.content).url))));
  android.callback.searchParams.set('code', code);
  const finishSignup = grantPath(await call(relative(android.callback), android.browserCookie));
  const resumedSignup = await call(finishSignup, cookieOf(androidSignup, 'caderno_android'));
  assert.equal(resumedSignup.headers.location, '/criar-senha?platform=android');
  const enrolledAndroid = cookieOf(resumedSignup, 'caderno_session');
  assert.equal((await call('/criar-senha?platform=android', enrolledAndroid)).status, 200);
  offset += 601_000;
  assert.equal((await send(passwordPath, { password }, enrolledAndroid)).status, 403);

  const startWindows = '/auth/windows/start?provider=google';
  const retryWindows = '/login?platform=windows&acesso=erro';
  assert.equal((await call(startWindows, '', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  const windowsStart = await call(startWindows, '', loginOptions);
  assert.equal(windowsStart.status, 200);
  assert.match(findCookie(windowsStart, 'caderno_windows'), /Path=\/auth\/windows\/finish; HttpOnly; SameSite=Lax; Max-Age=1110; Secure/);
  const windowsBinding = cookieOf(windowsStart, 'caderno_windows');
  const windowsBrowser = new URL(JSON.parse(windowsStart.content).url);
  assert.equal(windowsBrowser.origin, publicUrl.origin);
  assert.equal(windowsBrowser.pathname, '/auth/windows/browser');
  assert.equal((await call('/auth/android/browser' + windowsBrowser.search)).headers.location, responsePaths.retry);
  const windows = authorize(await call(relative(windowsBrowser)));
  assert.equal((await call(relative(windowsBrowser))).headers.location, retryWindows);
  windows.callback.searchParams.set('code', code);
  const windowsFinish = grantPath(await call(relative(windows.callback), windows.browserCookie), 'windows');
  assert.equal((await call(windowsFinish, windows.browserCookie)).headers.location, retryWindows);
  const wrongBinding = cookieOf(await call(startWindows, '', loginOptions), 'caderno_windows');
  assert.equal((await call(windowsFinish, wrongBinding)).headers.location, retryWindows);
  const wrongFinish = windowsFinish.replace('/auth/windows/', '/auth/android/');
  assert.equal((await call(wrongFinish, windowsBinding.replace('caderno_windows=', 'caderno_android='))).headers.location, responsePaths.retry);
  const resumedWindows = await call(windowsFinish, windowsBinding);
  assert.equal(resumedWindows.headers.location, '/inicio');
  assert.match(findCookie(resumedWindows, 'caderno_windows'), /Max-Age=0/);
  assert.equal((await call(windowsFinish, windowsBinding)).headers.location, retryWindows);
  const windowsSession = cookieOf(resumedWindows, 'caderno_session');
  const windowsProfile = JSON.parse((await call('/api/account', windowsSession)).content);
  const androidProfile = JSON.parse((await call('/api/account', enrolledAndroid)).content);
  assert.equal(windowsProfile.id, androidProfile.id);

  const putState = (state, revision, deviceSession) => call('/api/state', deviceSession, {
    method: 'PUT', headers: { Origin: publicUrl.origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ state, revision }),
  });
  const data = newState();
  data.tasks.push({ id: 'android-task', title: 'Criada no celular', due: '', done: false });
  assert.deepEqual(JSON.parse((await putState(data, 0, enrolledAndroid)).content), { revision: 1 });
  assert.equal((await call('/api/state?after=1')).status, 401);
  const desktopUpdate = JSON.parse((await call('/api/state?after=0', windowsSession)).content);
  assert.equal(desktopUpdate.revision, 1);
  assert.equal(desktopUpdate.state.tasks[0].title, 'Criada no celular');
  const unchanged = await call('/api/state?after=1', windowsSession);
  assert.equal(unchanged.status, 204);
  assert.equal(unchanged.content, '');
  assert.equal((await call('/api/state?after=1&after=1', windowsSession)).status, 200);
  desktopUpdate.state.tasks[0].title = 'Alterada no PC';
  assert.deepEqual(JSON.parse((await putState(desktopUpdate.state, 1, windowsSession)).content), { revision: 2 });
  assert.equal((await putState(data, 1, enrolledAndroid)).status, 409);
  const phoneUpdate = JSON.parse((await call('/api/state?after=1', enrolledAndroid)).content);
  assert.equal(phoneUpdate.revision, 2);
  assert.equal(phoneUpdate.state.tasks[0].title, 'Alterada no PC');

  const cancelledWindowsStart = await call(startWindows, '', loginOptions);
  const cancelledWindows = authorize(await call(relative(new URL(JSON.parse(cancelledWindowsStart.content).url))));
  cancelledWindows.callback.searchParams.set('error', 'access_denied');
  const cancelledWindowsFinish = grantPath(await call(relative(cancelledWindows.callback), cancelledWindows.browserCookie), 'windows');
  const cancelledWindowsReturn = await call(cancelledWindowsFinish, cookieOf(cancelledWindowsStart, 'caderno_windows'));
  assert.equal(cancelledWindowsReturn.headers.location, retryWindows);
  assert.equal(findCookie(cancelledWindowsReturn, 'caderno_session'), undefined);

  subject = 'new-windows-google-signup-user';
  verifiedEmail = 'novo-windows@example.test';
  const windowsSignup = await call(startWindows + '&intent=register', '', loginOptions);
  const windowsEnrollment = authorize(await call(relative(new URL(JSON.parse(windowsSignup.content).url))));
  windowsEnrollment.callback.searchParams.set('code', code);
  const windowsSignupFinish = grantPath(await call(relative(windowsEnrollment.callback), windowsEnrollment.browserCookie), 'windows');
  const resumedWindowsSignup = await call(windowsSignupFinish, cookieOf(windowsSignup, 'caderno_windows'));
  assert.equal(resumedWindowsSignup.headers.location, '/criar-senha?platform=windows');
  assert.equal((await call('/criar-senha?platform=windows', cookieOf(resumedWindowsSignup, 'caderno_session'))).status, 200);
});
