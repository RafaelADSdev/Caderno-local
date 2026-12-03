import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createCadernoServer } from '../server.mjs';
import { driveScope } from '../library-server.mjs';
import {
  crc32, detectFormat, imageType, naturalCompare, pickCover, readZipDirectory, readZipEntries, scanRar, synthesizeRar, zipDataOffset, zipEntryData, zipPages,
} from '../web/library-archive.js';
import { createReadingClock, readingStats, streaks } from '../web/library-stats.js';
import { clampView, identity, maxZoom, panBy, zoomAt } from '../web/library-zoom.js';
import { createExtractorFromData } from '../web/vendor/unrar.js';

const fixture = (name) => new Uint8Array(readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const wasmBinary = readFileSync(new URL('../web/vendor/unrar.wasm', import.meta.url));
const cover = fixture('pagina-1.png');
const same = (a, b) => Buffer.from(a).equals(Buffer.from(b));

async function unrarSingle(archive) {
  const extractor = await createExtractorFromData({ wasmBinary, data: archive.buffer.slice(archive.byteOffset, archive.byteOffset + archive.length) });
  return [...extractor.extract().files].map((file) => ({ name: file.fileHeader.name, data: file.extraction }));
}

function le(bytes) { return Array.from({ length: bytes.size }, (_, index) => (bytes.value / 2 ** (8 * index)) & 0xff); }
const u16 = (value) => le({ value, size: 2 });
const u32 = (value) => le({ value, size: 4 });

// Minimal RAR 2.9/4 writer for stored files, used to cover the older format.
function rar4Stored(files) {
  const block = (type, flags, rest) => {
    const size = 7 + rest.length;
    const body = Uint8Array.of(type, ...u16(flags), ...u16(size), ...rest);
    return Uint8Array.of(...u16(crc32(body) & 0xffff), ...body);
  };
  const parts = [Uint8Array.of(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00), block(0x73, 0, [0, 0, 0, 0, 0, 0])];
  for (const { name, data } of files) {
    const encoded = new TextEncoder().encode(name);
    const fields = [...u32(data.length), ...u32(data.length), 2, ...u32(crc32(data)), ...u32(0x5a210000), 29, 0x30, ...u16(encoded.length), ...u32(0x20), ...encoded];
    parts.push(block(0x74, 0x8000, fields), data);
  }
  parts.push(block(0x7b, 0x4000, []));
  return Uint8Array.from(parts.flatMap((part) => [...part]));
}

async function deflateRaw(data) {
  const stream = new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function zip(files) {
  const locals = [];
  const central = [];
  let offset = 0;
  for (const { name, data, method } of files) {
    const encoded = new TextEncoder().encode(name);
    const packed = method === 8 ? await deflateRaw(data) : data;
    const common = [...u16(20), ...u16(0x800), ...u16(method), ...u32(0), ...u32(crc32(data)), ...u32(packed.length), ...u32(data.length), ...u16(encoded.length)];
    const local = Uint8Array.of(...u32(0x04034b50), ...common, ...u16(0), ...encoded, ...packed);
    central.push(Uint8Array.of(...u32(0x02014b50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...encoded));
    locals.push(local);
    offset += local.length;
  }
  const directory = Uint8Array.from(central.flatMap((part) => [...part]));
  const end = Uint8Array.of(...u32(0x06054b50), 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(directory.length), ...u32(offset), 0, 0);
  return Uint8Array.from([...locals.flatMap((part) => [...part]), ...directory, ...end]);
}

test('ordena páginas e pastas em ordem natural', () => {
  assert.deepEqual(['Vol 10', 'vol 2', 'Vol 1', 'Ápice', 'abc'].sort(naturalCompare), ['abc', 'Ápice', 'Vol 1', 'vol 2', 'Vol 10']);
});

test('lê a capa de um CBR RAR5 a partir do começo do arquivo', async () => {
  for (const name of ['rar5-store.cbr', 'rar5-best.cbr', 'rar5-solid.cbr']) {
    const archive = fixture(name);
    assert.equal(detectFormat(archive), 'rar5');
    const prefix = archive.subarray(0, 4096);
    const partial = scanRar(prefix);
    assert.ok(partial.entries.length >= 1, name);
    const scan = scanRar(archive);
    assert.equal(scan.complete, true);
    const chosen = pickCover(scan.entries);
    assert.equal(chosen.name, 'pagina-1.png', name);
    const block = archive.subarray(chosen.headerStart, chosen.dataStart + chosen.dataSize);
    const data = chosen.method === 0
      ? block.subarray(chosen.dataStart - chosen.headerStart)
      : (await unrarSingle(synthesizeRar(scan.format, block)))[0].data;
    assert.ok(same(data, cover), name);
    assert.equal(imageType(data), 'image/png');
  }
  assert.equal(scanRar(fixture('rar5-store.cbr')).entries[0].method, 0);
  assert.notEqual(scanRar(fixture('rar5-best.cbr')).entries[0].method, 0);
});

test('lê e reconstrói CBRs no formato RAR4', async () => {
  const second = Uint8Array.of(0xff, 0xd8, 1, 2, 3, 4, 5);
  const archive = rar4Stored([{ name: 'leia.txt', data: Uint8Array.of(1, 2, 3) }, { name: '02.jpg', data: second }, { name: '01.png', data: cover }]);
  assert.equal(detectFormat(archive), 'rar4');
  const extracted = await unrarSingle(archive);
  assert.deepEqual(extracted.map((file) => file.name), ['leia.txt', '02.jpg', '01.png']);
  const scan = scanRar(archive);
  assert.equal(scan.complete, true);
  const chosen = pickCover(scan.entries);
  assert.equal(chosen.name, '01.png');
  assert.equal(chosen.method, 0);
  assert.ok(same(archive.subarray(chosen.dataStart, chosen.dataStart + chosen.dataSize), cover));
  const rebuilt = await unrarSingle(synthesizeRar('rar4', archive.subarray(chosen.headerStart, chosen.dataStart + chosen.dataSize)));
  assert.equal(rebuilt.length, 1);
  assert.ok(same(rebuilt[0].data, cover));
});

test('lê CBZ pelo diretório central, com e sem compressão', async () => {
  const pages = [{ name: 'p/10.png', data: Uint8Array.of(9, 9, 9), method: 0 }, { name: 'p/2.png', data: cover, method: 8 },
    { name: '__MACOSX/p/._2.png', data: Uint8Array.of(0), method: 0 }, { name: 'p/1.png', data: cover, method: 0 }];
  const archive = await zip(pages);
  assert.equal(detectFormat(archive), 'zip');
  const tail = archive.subarray(archive.length - 300);
  const directory = readZipDirectory(tail, archive.length);
  const entries = readZipEntries(archive.subarray(directory.offset, directory.offset + directory.size));
  const chosen = pickCover(entries);
  assert.equal(chosen.name, 'p/1.png');
  const start = chosen.localOffset + zipDataOffset(archive.subarray(chosen.localOffset));
  assert.ok(same(await zipEntryData(chosen, archive.subarray(start, start + chosen.dataSize)), cover));
  const reader = zipPages(archive);
  assert.deepEqual((await reader.next()).value, ['p/1.png', 'p/2.png', 'p/10.png']);
  const read = [];
  for await (const page of reader) read[page.index] = page.data;
  assert.ok(same(read[1], cover));
  assert.deepEqual([...read[2]], [9, 9, 9]);
});

test('calcula tempo, sequências e médias de leitura', () => {
  const at = (day, hour) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00`).getTime();
  const items = [
    { id: 'a', title: 'A', folder: 'f1', folderName: 'Série 1', finished: true, page: 9, pages: 10 },
    { id: 'b', title: 'B', folder: 'f1', folderName: 'Série 1', finished: false, page: 2, pages: 20 },
    { id: 'c', title: 'C', folder: 'f2', folderName: 'Mangá', finished: false, page: 0, pages: 30 },
  ];
  const sessions = [
    ['s1', 'a', '2026-12-01', at('2026-12-01', 21), 600, 10],
    ['s2', 'b', '2026-12-02', at('2026-12-02', 9), 300, 3],
    ['s3', 'a', '2026-12-03', at('2026-12-03', 22), 120, 2],
    ['s4', 'c', '2026-11-20', at('2026-11-20', 2), 60, 1],
    ['s5', 'c', '2026-12-03', at('2026-12-03', 22), 0, 0],
  ];
  const stats = readingStats({ items, sessions, today: '2026-12-03' });
  assert.equal(stats.totalSeconds, 1080);
  assert.equal(stats.todaySeconds, 120);
  assert.equal(stats.weekSeconds, 1020);
  assert.equal(stats.pagesRead, 16);
  assert.equal(stats.sessionCount, 4);
  assert.equal(stats.finishedCount, 1);
  assert.equal(stats.averageFinishedSeconds, 720);
  assert.equal(stats.averagePageSeconds, 1080 / 16);
  assert.deepEqual(stats.streak, { current: 3, best: 3 });
  assert.equal(stats.last30.at(-1).seconds, 120);
  assert.deepEqual(stats.folders.map((folder) => [folder.name, folder.seconds]), [['Série 1', 1020], ['Mangá', 60]]);
  assert.equal(stats.topItems[0].item.id, 'a');
  assert.equal(stats.dayparts.find((part) => part.name === 'Noite').seconds, 720);
  assert.deepEqual(streaks(['2026-12-01'], '2026-12-03'), { current: 0, best: 1 });
});

test('o zoom amplia no ponto tocado e mantém a página na tela', () => {
  // A wide spread fitted to a phone: 390 × 294 inside a 390 × 700 stage.
  const stage = { width: 390, height: 700 };
  const base = { left: 0, top: 203, width: 390, height: 294 };
  const zoomed = zoomAt(identity, 2.5, 300, 350, base, stage);
  assert.equal(zoomed.scale, 2.5);
  // The tapped point keeps its place on screen.
  const pageX = (300 - base.left - 0) / 1;
  assert.ok(Math.abs(base.left + zoomed.x + pageX * 2.5 - 300) < 1e-9);
  // The page is wider than the stage, so its edges cannot leave a gap.
  assert.ok(base.left + zoomed.x <= 0 && base.left + zoomed.x + 390 * 2.5 >= 390);
  // Height 735 is larger than 700, so it covers the stage vertically too.
  assert.ok(base.top + zoomed.y <= 0 && base.top + zoomed.y + 294 * 2.5 >= 700);
  const farRight = panBy(zoomed, -5000, 0, base, stage);
  assert.equal(base.left + farRight.x + 390 * 2.5, 390);
  const farLeft = panBy(zoomed, 5000, 0, base, stage);
  assert.equal(base.left + farLeft.x, 0);
  // Smaller than the stage on an axis: centered.
  const small = clampView({ scale: 1.5, x: 999, y: 999 }, { left: 50, top: 100, width: 200, height: 300 }, { width: 400, height: 500 });
  assert.equal(50 + small.x, (400 - 300) / 2);
  assert.equal(100 + small.y, (500 - 450) / 2);
  assert.equal(zoomAt(zoomed, 40, 0, 0, base, stage).scale, maxZoom);
  assert.equal(zoomAt(zoomed, 0.5, 0, 0, base, stage), identity);
  assert.equal(panBy(identity, 30, 30, base, stage), identity);
});

test('o cronômetro pausa fora da tela e sem interação', () => {
  let time = 0;
  const clock = createReadingClock({ now: () => time, idle: 10000, maxStep: 5000 });
  for (let step = 0; step < 5; step += 1) { time += 1000; clock.tick(true); }
  assert.equal(clock.seconds, 5);
  time += 1000; clock.tick(false);
  assert.equal(clock.seconds, 5);
  time += 60000; clock.tick(true);
  assert.equal(clock.seconds, 5);
  assert.equal(clock.idle, true);
  clock.activity();
  time += 30000; clock.tick(true);
  assert.equal(clock.seconds, 5);
  clock.activity();
  time += 1000; clock.tick(true);
  assert.equal(clock.seconds, 6);
});

async function localOrigin() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return { port, origin: 'http://127.0.0.1:' + port };
}

function fakeGoogle() {
  const calls = [];
  const replies = { exchange: null, refresh: null };
  const fetch = async (address, init = {}) => {
    const url = String(address);
    const form = init.body ? Object.fromEntries(new URLSearchParams(init.body)) : {};
    calls.push({ url, form, headers: init.headers });
    if (url === 'https://oauth2.googleapis.com/token') {
      const reply = form.grant_type === 'authorization_code' ? replies.exchange : replies.refresh;
      return Response.json(reply.body, { status: reply.status ?? 200 });
    }
    if (url === 'https://oauth2.googleapis.com/revoke') return new Response('', { status: 200 });
    if (url.startsWith('https://www.googleapis.com/drive/v3/about')) return Response.json({ user: { emailAddress: 'leitor@example.com' } });
    return new Response('not found', { status: 404 });
  };
  return { calls, replies, fetch };
}

test('vincula o Drive por conta, protege o token e sincroniza a leitura', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'caderno-biblioteca-'));
  const database = join(folder, 'contas.sqlite');
  const servers = [];
  t.after(async () => {
    for (const server of servers) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    rmSync(folder, { recursive: true, force: true });
  });
  const google = fakeGoogle();
  const settings = { clientId: 'cliente.apps.googleusercontent.com', clientSecret: 'segredo', tokenKey: Buffer.alloc(32, 7), fetch: google.fetch };
  let origin;
  // Each restart uses a new port so pooled connections never reach a closed server.
  async function boot() {
    const address = await localOrigin();
    const app = createCadernoServer({ origin: address.origin, database, google: settings });
    app.listen(address.port, '127.0.0.1');
    await once(app, 'listening');
    servers.push(app);
    origin = address.origin;
  }
  await boot();

  const get = (path, cookie = '') => fetch(origin + path, { headers: { Cookie: cookie }, redirect: 'manual' });
  const send = (path, body, cookie, requestOrigin = origin) => fetch(origin + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: requestOrigin, Cookie: cookie }, body: JSON.stringify(body), redirect: 'manual',
  });
  async function account(email) {
    const password = 'senha-da-biblioteca';
    const response = await send('/api/register', { name: 'Leitor', email, password, confirmation: password, accepted: true }, '');
    assert.equal(response.status, 201);
    return response.headers.get('set-cookie').split(';')[0];
  }
  const first = await account('leitor@example.com');
  const second = await account('outra@example.com');

  assert.equal((await get('/api/biblioteca')).status, 401);
  const empty = await get('/api/biblioteca', first).then((response) => response.json());
  assert.deepEqual(empty, { drive: { available: true, connected: false, email: '' }, folders: [], items: [], sessions: [] });
  assert.equal((await get('/api/drive/token', first)).status, 404);
  assert.equal((await send('/api/drive/inicio', { platform: 'web' }, first, 'https://outro.invalid')).status, 403);
  assert.equal((await send('/api/drive/inicio', { platform: 'android' }, first)).status, 422);

  async function startFlow() {
    const start = await send('/api/drive/inicio', { platform: 'web' }, first).then((response) => response.json());
    const browser = new URL(start.url);
    assert.equal(browser.pathname, '/drive/browser');
    const redirect = await get(browser.pathname + browser.search);
    assert.equal(redirect.status, 303);
    const google = new URL(redirect.headers.get('location'));
    assert.equal(google.origin + google.pathname, 'https://accounts.google.com/o/oauth2/v2/auth');
    assert.equal(google.searchParams.get('scope'), driveScope);
    assert.equal(google.searchParams.get('access_type'), 'offline');
    assert.equal(google.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(google.searchParams.get('redirect_uri'), origin + '/drive/retorno');
    assert.equal((await get(browser.pathname + browser.search)).headers.get('location'), '/inicio?biblioteca=expirado');
    return google.searchParams.get('state');
  }

  google.replies.exchange = { body: { access_token: 'acesso-1', refresh_token: 'renovacao-secreta', expires_in: 3600, scope: 'openid' } };
  const deniedState = await startFlow();
  assert.equal((await get(`/drive/retorno?state=${deniedState}&code=codigo-negado`)).headers.get('location'), '/inicio?biblioteca=permissao');
  assert.equal((await get(`/drive/retorno?state=${await startFlow()}&error=access_denied`)).headers.get('location'), '/inicio?biblioteca=permissao');

  google.replies.exchange = { body: { access_token: 'acesso-1', refresh_token: 'renovacao-secreta', expires_in: 3600, scope: driveScope } };
  // A consent link started by one account and finished in another person's browser is refused.
  assert.equal((await get(`/drive/retorno?state=${await startFlow()}&code=codigo-alheio`, second)).headers.get('location'), '/inicio?biblioteca=conta');
  assert.equal((await get(`/drive/retorno?state=${await startFlow()}&code=codigo-anonimo`)).headers.get('location'), '/inicio?biblioteca=conta');
  assert.equal((await get('/api/biblioteca', second).then((response) => response.json())).drive.connected, false);
  const state = await startFlow();
  const callback = await get(`/drive/retorno?state=${state}&code=codigo-valido`, first);
  assert.equal(callback.headers.get('location'), '/inicio?biblioteca=conectado');
  const exchange = google.calls.findLast((call) => call.form.grant_type === 'authorization_code');
  assert.equal(exchange.form.code, 'codigo-valido');
  assert.ok(exchange.form.code_verifier.length >= 43);
  assert.equal((await get(`/drive/retorno?state=${state}&code=codigo-valido`, first)).headers.get('location'), '/inicio?biblioteca=expirado');

  const linked = await get('/api/biblioteca', first).then((response) => response.json());
  assert.deepEqual(linked.drive, { available: true, connected: true, email: 'leitor@example.com' });
  assert.deepEqual(await get('/api/drive/token', first).then((response) => response.json()).then((body) => body.accessToken), 'acesso-1');
  assert.equal((await get('/api/drive/token', second)).status, 404);
  const stored = new DatabaseSync(database);
  const sealed = stored.prepare('SELECT token FROM drive_links').all();
  stored.close();
  assert.equal(sealed.length, 1);
  assert.ok(!sealed[0].token.includes('renovacao'));

  await boot();
  google.replies.refresh = { body: { access_token: 'acesso-2', expires_in: 3600 } };
  assert.equal((await get('/api/drive/token', first).then((response) => response.json())).accessToken, 'acesso-2');
  assert.equal(google.calls.findLast((call) => call.form.grant_type === 'refresh_token').form.refresh_token, 'renovacao-secreta');

  assert.equal((await send('/api/biblioteca/pastas', { action: 'add', id: "x' or '1'='1", name: 'Ruim' }, first)).status, 422);
  const added = await send('/api/biblioteca/pastas', { action: 'add', id: 'pasta_HQ-1', name: 'Minhas HQs' }, first).then((response) => response.json());
  assert.deepEqual(added.folders, [{ id: 'pasta_HQ-1', name: 'Minhas HQs' }]);

  const item = { id: 'arquivo-1', title: 'Volume 1', folder: 'pasta_HQ-1', folderName: 'Minhas HQs', library: 'pasta_HQ-1', format: 'cbr', pages: 24, page: 5, finished: false, updated: 1000 };
  const session = { id: 'a'.repeat(43), day: '2026-12-03', started: 1000, seconds: 90, pages: 6 };
  assert.equal((await send('/api/biblioteca/leitura', { item, session }, first)).status, 200);
  assert.equal((await send('/api/biblioteca/leitura', { item: { ...item, page: 24 }, session }, first)).status, 422);
  assert.equal((await send('/api/biblioteca/leitura', { item: { ...item, page: 7, updated: 2000 }, session: { ...session, seconds: 150, pages: 8 } }, first)).status, 200);
  assert.equal((await send('/api/biblioteca/leitura', { item: { ...item, page: 1, updated: 1500 }, session: { ...session, seconds: 30, pages: 1 } }, first)).status, 200);
  const synced = await get('/api/biblioteca', first).then((response) => response.json());
  assert.equal(synced.items[0].page, 7);
  assert.deepEqual(synced.sessions, [['a'.repeat(43), 'arquivo-1', '2026-12-03', 1000, 150, 8]]);
  const other = await get('/api/biblioteca', second).then((response) => response.json());
  assert.deepEqual([other.items, other.sessions, other.folders], [[], [], []]);

  google.replies.refresh = { status: 400, body: { error: 'invalid_grant' } };
  await boot();
  const expired = await get('/api/drive/token', first);
  assert.equal(expired.status, 401);
  assert.equal((await expired.json()).reconnect, true);
  const after = await get('/api/biblioteca', first).then((response) => response.json());
  assert.equal(after.drive.connected, false);
  assert.equal(after.folders.length, 1);
});

test('no app nativo, só a conta que iniciou o vínculo resgata o acesso ao Drive', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'caderno-drive-nativo-'));
  const database = join(folder, 'contas.sqlite');
  const google = fakeGoogle();
  google.replies.exchange = { body: { access_token: 'acesso-nativo', refresh_token: 'renovacao-nativa', expires_in: 3600, scope: driveScope } };
  const settings = { clientId: 'cliente.apps.googleusercontent.com', clientSecret: 'segredo', tokenKey: Buffer.alloc(32, 9), fetch: google.fetch };
  const servers = [];
  t.after(async () => {
    for (const server of servers) await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
    rmSync(folder, { recursive: true, force: true });
  });
  async function listen(origin, port) {
    const app = createCadernoServer({ origin, database, google: settings });
    app.listen(port, '127.0.0.1');
    await once(app, 'listening');
    servers.push(app);
  }
  // Password sign-up needs e-mail delivery on HTTPS, so the accounts are created through a local server first.
  const local = await localOrigin();
  await listen(local.origin, local.port);
  const password = 'senha-do-app-nativo';
  const cookies = [];
  for (const email of ['dona@example.com', 'intrusa@example.com']) {
    const response = await fetch(local.origin + '/api/register', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Origin: local.origin },
      body: JSON.stringify({ name: 'Leitora', email, password, confirmation: password, accepted: true }),
    });
    cookies.push(response.headers.get('set-cookie').split(';')[0]);
  }
  const [owner, intruder] = cookies;
  const publicUrl = new URL('https://caderno.example.test');
  const { port } = await localOrigin();
  await listen(publicUrl.origin, port);
  const call = (path, cookie = '', { method = 'GET', body } = {}) => new Promise((resolve, reject) => {
    const headers = { Host: publicUrl.host, Cookie: cookie, ...(body ? { 'Content-Type': 'application/json', Origin: publicUrl.origin } : {}) };
    const req = request({ hostname: '127.0.0.1', port, path, method, headers }, (res) => {
      res.setEncoding('utf8');
      let content = '';
      res.on('data', (chunk) => { content += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, content }));
    });
    req.on('error', reject);
    req.end(body && JSON.stringify(body));
  });

  async function consent(cookie, platform) {
    const start = JSON.parse((await call('/api/drive/inicio', cookie, { method: 'POST', body: { platform } })).content);
    const browser = new URL(start.url);
    const google = new URL((await call(browser.pathname + browser.search)).headers.location);
    // The external browser has no Caderno session.
    const page = await call(`/drive/retorno?state=${google.searchParams.get('state')}&code=codigo-nativo`);
    assert.equal(page.status, 200);
    return /cadernolocal:\/\/drive\/complete\?grant=([A-Za-z0-9_-]{43})/.exec(page.content)?.[1];
  }

  const grant = await consent(owner, 'android');
  assert.ok(grant);
  const linked = () => call('/api/biblioteca', owner).then((response) => JSON.parse(response.content).drive.connected);
  assert.equal(await linked(), false);
  assert.equal((await call(`/drive/finish?grant=${grant}`)).headers.location, '/login');
  assert.equal((await call(`/drive/finish?grant=${grant}`, intruder)).headers.location, '/inicio?biblioteca=expirado');
  assert.equal(JSON.parse((await call('/api/biblioteca', intruder)).content).drive.connected, false);
  assert.equal((await call(`/drive/finish?grant=${grant}`, owner)).headers.location, '/inicio?biblioteca=conectado');
  assert.equal(await linked(), true);
  assert.equal((await call(`/drive/finish?grant=${grant}`, owner)).headers.location, '/inicio?biblioteca=expirado');
  google.replies.refresh = { body: { access_token: 'acesso-renovado', expires_in: 3600 } };
  assert.equal(JSON.parse((await call('/api/drive/token', owner)).content).accessToken, 'acesso-renovado');
  assert.equal(google.calls.findLast((entry) => entry.form.grant_type === 'refresh_token').form.refresh_token, 'renovacao-nativa');

  const windowsGrant = await consent(intruder, 'windows');
  assert.equal((await call(`/drive/finish?grant=${windowsGrant}`, owner)).headers.location, '/inicio?biblioteca=expirado');
  assert.equal((await call(`/drive/finish?grant=${windowsGrant}`, intruder)).headers.location, '/inicio?biblioteca=conectado');
});
