import {
  detectFormat, imageType, naturalCompare, pickCover, readZipDirectory, readZipEntries, scanRar, synthesizeRar, zipDataOffset, zipEntryData,
} from './library-archive.js';
import { DriveDisconnected, createDrive } from './library-drive.js';
import { archiveJob, closeReader, createArchiveWorker, localDay, openReader, readerOpen, thumbnail } from './library-reader.js';
import { duration, readingStats } from './library-stats.js';
import { createLibraryStore, keepOfflineFiles, storageEstimate } from './library-store.js';

const listingFresh = 10 * 60 * 1000;
const coverHead = 1024 * 1024;
const coverHeadLarge = 8 * 1024 * 1024;
const icons = {
  comics: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 11h9V3m0 8v10m0-5h9"/>',
  drive: '<path d="m8.5 4 7 0 6 10.5-3.5 6h-12L2.5 14.5Z"/><path d="m8.5 4 6.5 10.5H2.5m13-10.5L9 15m9.5 5.5L15 14.5"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  remove: '<path d="M5 7h14m-9 4v6m4-6v6M9 7l1-3h4l1 3m-9 0 1 13h10l1-13"/>',
  device: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-5L4 8m0-4v4h4m-4 5a8 8 0 0 0 14 5l2-2m0 4v-4h-4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  chart: '<path d="M4 4v16h16M8 15v-3m4 3V8m4 7V5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
};

const library = {
  account: '', html: (value) => value, notify: () => {}, root: null,
  data: null, loading: false, error: '', tab: 'library', path: [], query: '',
  listings: new Map(), covers: new Map(), coverQueue: [], coversRunning: 0, offline: new Map(),
  picker: null, confirm: null, drive: createDrive(), store: null, coverWorker: null, pending: new Map(), flushing: false,
};

const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const plural = (count, one, many) => `${count.toLocaleString('pt-BR')} ${count === 1 ? one : many}`;
const sizeLabel = (bytes) => bytes >= 1e9 ? `${(bytes / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} GB`
  : `${Math.max(1, Math.round(bytes / 1e6)).toLocaleString('pt-BR')} MB`;
const pendingKey = () => `caderno-local:${library.account}:biblioteca-pendente`;
const preferencesKey = () => `caderno-local:${library.account}:biblioteca-leitor`;

function readerPreferences(libraryId) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(preferencesKey()) ?? '{}') ?? {}; } catch {}
  const write = (next) => { try { localStorage.setItem(preferencesKey(), JSON.stringify(next)); } catch {} };
  return {
    fit: saved.fit === 'width' ? 'width' : 'screen',
    rtl: saved.rtl?.[libraryId] === true,
    setFit(fit) { saved.fit = fit; write(saved); },
    setRtl(rtl) { saved.rtl = { ...saved.rtl, [libraryId]: rtl }; write(saved); },
  };
}

export function libraryReturnMessage(search) {
  const outcome = new URLSearchParams(search).get('biblioteca');
  if (!outcome) return null;
  return {
    conectado: ['Google Drive conectado. Escolha as pastas das suas HQs.', false],
    permissao: ['Marque a permissão do Google Drive para o Caderno listar suas pastas.', true],
    conta: ['Essa autorização foi iniciada por outra conta do Caderno. Conecte o Drive de novo por aqui.', true],
    expirado: ['O link de conexão expirou. Tente conectar de novo.', true],
    limite: ['Muitas tentativas. Aguarde alguns minutos e tente de novo.', true],
  }[outcome] ?? ['Não foi possível conectar o Google Drive. Tente novamente.', true];
}

export function libraryBack() {
  if (closeReader()) return true;
  if (library.confirm) { library.confirm.close(); return true; }
  if (library.picker) { closePicker(); return true; }
  if (library.root?.isConnected && library.path.length) {
    library.path.pop();
    library.query = '';
    refresh();
    return true;
  }
  return false;
}

export function libraryBusy() {
  return readerOpen() || Boolean(library.picker || library.confirm);
}

// Android's account WebView has no JavaScript dialogs, so confirmations use an in-page dialog.
function confirmAction(title, description, confirmLabel) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'library-picker library-confirm';
    dialog.setAttribute('aria-labelledby', 'library-confirm-title');
    dialog.innerHTML = `<form method="dialog" class="library-picker-panel">
      <header class="library-picker-head"><h2 id="library-confirm-title">${library.html(title)}</h2></header>
      <p class="library-confirm-text">${library.html(description)}</p>
      <footer class="library-picker-foot library-confirm-foot">
        <button type="submit" value="cancel" class="button button-secondary">Cancelar</button>
        <button type="submit" value="ok" class="button button-primary">${library.html(confirmLabel)}</button>
      </footer></form>`;
    document.body.append(dialog);
    library.confirm = dialog;
    dialog.addEventListener('close', () => {
      library.confirm = null;
      dialog.remove();
      resolve(dialog.returnValue === 'ok');
    });
    dialog.showModal();
    dialog.querySelector('[value="cancel"]').focus();
  });
}

// ——— Data ———

async function loadSnapshot() {
  library.loading = true;
  library.error = '';
  try {
    const response = await fetch('/api/biblioteca');
    if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? 'Biblioteca indisponível.');
    library.data = await response.json();
    applyPending();
  } catch (error) {
    library.error = navigator.onLine === false ? 'Sem conexão. As HQs guardadas no aparelho continuam disponíveis.' : error.message;
  } finally {
    library.loading = false;
  }
  await loadOffline();
  refresh();
  flushPending();
}

async function loadOffline() {
  if (!library.store) return;
  try {
    library.offline = new Map((await library.store.entries('files')).map(([id, value]) => [id, value]));
  } catch { library.offline = new Map(); }
}

function itemsById() {
  return new Map((library.data?.items ?? []).map((item) => [item.id, item]));
}

function upsertLocal({ item, session }) {
  if (!library.data) return;
  const items = library.data.items.filter((row) => row.id !== item.id);
  library.data.items = [{ ...item, opened: item.updated }, ...items];
  if (session) {
    const row = [session.id, item.id, session.day, session.started, session.seconds, session.pages];
    const index = library.data.sessions.findIndex(([id]) => id === session.id);
    if (index >= 0) library.data.sessions[index] = row.map((value, column) => column >= 4 ? Math.max(value, library.data.sessions[index][column]) : value);
    else library.data.sessions.push(row);
  }
}

function applyPending() {
  for (const payload of library.pending.values()) upsertLocal(payload);
}

function rememberPending() {
  try { localStorage.setItem(pendingKey(), JSON.stringify([...library.pending.values()].slice(-200))); } catch {}
}

function saveReading(payload, { final = false } = {}) {
  upsertLocal(payload);
  library.pending.set(payload.session?.id ?? payload.item.id, payload);
  rememberPending();
  flushPending(final);
}

async function flushPending(keepalive = false) {
  if (library.flushing || !library.pending.size) return;
  library.flushing = true;
  try {
    for (const [key, payload] of [...library.pending]) {
      const response = await fetch('/api/biblioteca/leitura', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive,
      });
      if (response.status === 401) break;
      // Invalid rows are dropped so one bad entry never blocks the queue.
      if (response.ok || response.status === 422) {
        if (library.pending.get(key) === payload) library.pending.delete(key);
      } else break;
    }
  } catch { /* Offline: the queue stays on the device and is sent later. */ }
  finally {
    library.flushing = false;
    rememberPending();
  }
}

async function listing(folderId, { force = false } = {}) {
  const known = library.listings.get(folderId);
  if (known?.promise) return known.promise;
  if (known?.entries && !force && Date.now() - known.fetchedAt < listingFresh) return known.entries;
  const promise = (async () => {
    if (!known?.entries) {
      const cached = await library.store?.get('listings', folderId);
      if (cached?.entries) {
        library.listings.set(folderId, { entries: cached.entries, fetchedAt: 0, promise });
        if (!force && navigator.onLine === false) return cached.entries;
      }
    }
    try {
      const entries = await library.drive.listFolder(folderId);
      entries.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'folder' ? -1 : 1) || naturalCompare(a.name, b.name));
      library.listings.set(folderId, { entries, fetchedAt: Date.now() });
      library.store?.put('listings', folderId, { entries, fetchedAt: Date.now() }).catch(() => {});
      return entries;
    } catch (error) {
      const fallback = library.listings.get(folderId)?.entries;
      library.listings.set(folderId, { entries: fallback, fetchedAt: fallback ? Date.now() : 0, error: error.message });
      if (error instanceof DriveDisconnected) markDisconnected();
      if (fallback) return fallback;
      throw error;
    }
  })();
  library.listings.set(folderId, { ...known, promise });
  return promise;
}

function markDisconnected() {
  if (library.data?.drive) library.data.drive.connected = false;
  refresh();
}

// ——— Covers ———

async function rarCover(entry, head) {
  let bytes = head;
  let scan = scanRar(bytes);
  let cover = pickCover(scan.entries);
  if (!cover && !scan.complete && !scan.encrypted && entry.size > bytes.length) {
    bytes = await library.drive.range(entry.id, 0, Math.min(entry.size, coverHeadLarge) - 1);
    scan = scanRar(bytes);
    cover = pickCover(scan.entries);
  }
  if (!cover || cover.encrypted || cover.solid || scan.volume) return null;
  const end = cover.dataStart + cover.dataSize;
  const block = end <= bytes.length ? bytes.subarray(cover.headerStart, end) : await library.drive.range(entry.id, cover.headerStart, end - 1);
  let data = block.subarray(cover.dataStart - cover.headerStart);
  if (cover.method !== 0) {
    library.coverWorker ??= createArchiveWorker();
    let blob;
    const synthetic = synthesizeRar(scan.format, block);
    await archiveJob(library.coverWorker, 'single', synthetic.buffer, { onPage: (_index, page) => { blob = page; } });
    return blob;
  }
  return new Blob([data], { type: imageType(data) });
}

async function zipCover(entry) {
  const tailStart = Math.max(0, entry.size - 65557);
  const tail = await library.drive.range(entry.id, tailStart, entry.size - 1);
  const directory = readZipDirectory(tail, entry.size);
  const directoryBytes = directory.offset >= directory.tailStart
    ? tail.subarray(directory.offset - directory.tailStart, directory.offset - directory.tailStart + directory.size)
    : await library.drive.range(entry.id, directory.offset, directory.offset + directory.size - 1);
  const cover = pickCover(readZipEntries(directoryBytes));
  if (!cover) return null;
  const guess = Math.min(entry.size, cover.localOffset + 30 + 1024 + cover.dataSize) - 1;
  let local = await library.drive.range(entry.id, cover.localOffset, guess);
  let start = zipDataOffset(local);
  if (start + cover.dataSize > local.length) {
    local = await library.drive.range(entry.id, cover.localOffset, cover.localOffset + start + cover.dataSize - 1);
    start = zipDataOffset(local);
  }
  const data = await zipEntryData(cover, local.subarray(start, start + cover.dataSize));
  return new Blob([data], { type: imageType(data) });
}

async function makeCover(entry) {
  let target = entry;
  if (!target.size) target = { ...entry, ...(await library.drive.metadata(entry.id)) };
  if (!target.size || target.format === 'pdf') return null;
  const head = await library.drive.range(target.id, 0, Math.min(target.size, coverHead) - 1);
  const format = detectFormat(head);
  const image = format === 'zip' ? await zipCover(target) : format === 'rar4' || format === 'rar5' ? await rarCover(target, head) : null;
  return image ? thumbnail(image) : null;
}

async function storeCover(id, blob) {
  if (!blob) return;
  await library.store?.put('covers', id, { blob, saved: Date.now() }).catch(() => {});
  const previous = library.covers.get(id);
  if (previous?.url) URL.revokeObjectURL(previous.url);
  library.covers.set(id, { url: URL.createObjectURL(blob) });
  paintCovers();
}

async function coverUrl(entry) {
  const known = library.covers.get(entry.id);
  if (known) return known;
  library.covers.set(entry.id, { pending: true });
  const saved = await library.store?.get('covers', entry.id);
  if (saved?.blob) {
    const value = { url: URL.createObjectURL(saved.blob) };
    library.covers.set(entry.id, value);
    return value;
  }
  if (entry.thumbnail) {
    const value = { url: entry.thumbnail, remote: true };
    library.covers.set(entry.id, value);
    return value;
  }
  library.coverQueue.push(entry);
  runCoverQueue();
  return library.covers.get(entry.id);
}

function runCoverQueue() {
  while (library.coversRunning < 2 && library.coverQueue.length && navigator.onLine !== false) {
    const entry = library.coverQueue.shift();
    library.coversRunning += 1;
    makeCover(entry)
      .then((blob) => blob ? storeCover(entry.id, blob) : library.covers.set(entry.id, { none: true }))
      .catch((error) => {
        library.covers.set(entry.id, { none: true });
        if (error instanceof DriveDisconnected) { library.coverQueue.length = 0; markDisconnected(); }
      })
      .finally(() => {
        library.coversRunning -= 1;
        paintCovers();
        runCoverQueue();
      });
  }
}

async function folderCoverEntry(folderId, depth = 0) {
  const entries = await listing(folderId);
  // A PDF without a Drive thumbnail only gets a cover once opened, so prefer an archive.
  const comics = entries.filter((entry) => entry.kind === 'comic');
  const comic = comics.find((entry) => entry.format !== 'pdf' || entry.thumbnail || library.covers.get(entry.id)?.url) ?? comics[0];
  if (comic) return comic;
  const folder = entries.find((entry) => entry.kind === 'folder');
  return folder && depth < 2 ? folderCoverEntry(folder.id, depth + 1) : null;
}

const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver((records) => {
  for (const record of records) {
    if (!record.isIntersecting) continue;
    observer.unobserve(record.target);
    fillCover(record.target);
  }
}, { rootMargin: '400px 0px' }) : null;

async function fillCover(element) {
  try {
    let entry;
    if (element.dataset.coverFolder) {
      entry = await folderCoverEntry(element.dataset.coverFolder);
      if (!entry) { element.dataset.state = 'empty'; return; }
      element.dataset.coverId = entry.id;
    } else {
      entry = entryFor(element.dataset.coverId) ?? { id: element.dataset.coverId, format: element.dataset.format, size: Number(element.dataset.size || 0), thumbnail: '' };
    }
    const value = await coverUrl(entry);
    if (value?.url) paintCover(element, value.url);
  } catch {
    element.dataset.state = 'empty';
  }
}

function entryFor(id) {
  for (const { entries } of library.listings.values()) {
    const found = entries?.find((entry) => entry.id === id);
    if (found) return found;
  }
  return null;
}

function paintCover(element, url) {
  if (element.querySelector('img')?.getAttribute('src') === url) return;
  const image = new Image();
  image.alt = '';
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.onload = () => { element.dataset.state = 'ready'; };
  image.onerror = () => {
    image.remove();
    element.dataset.state = 'empty';
    const known = library.covers.get(element.dataset.coverId);
    if (known?.remote) library.covers.set(element.dataset.coverId, { none: true });
  };
  image.src = url;
  element.replaceChildren(image);
}

function paintCovers() {
  for (const element of library.root?.querySelectorAll('[data-cover-id]') ?? []) {
    const value = library.covers.get(element.dataset.coverId);
    if (value?.url) paintCover(element, value.url);
    else if (value?.none) element.dataset.state = 'empty';
  }
}

function observeCovers() {
  for (const element of library.root?.querySelectorAll('[data-cover-id], [data-cover-folder]') ?? []) {
    if (observer) observer.observe(element); else fillCover(element);
  }
}

// ——— Views ———

function header(description, actions) {
  return `<header class="collection-header">
    <div class="collection-title"><div class="collection-icon">${icon('comics')}</div>
      <div><h1>HQs e PDFs</h1><p>${description}</p></div></div>
    <div class="collection-actions">${actions}</div>
  </header>`;
}

function emptyBlock(symbol, title, description, action = '') {
  return `<div class="collection-empty library-empty">
    <div class="collection-empty-icon">${icon(symbol)}</div>
    <h2>${title}</h2><p>${description}</p>${action}</div>`;
}

function tabs() {
  return `<div class="collection-controls collection-segmented" role="group" aria-label="Seções da biblioteca">
    ${[['library', 'Biblioteca', 'comics'], ['stats', 'Estatísticas', 'chart']].map(([value, label, symbol]) => `
      <button type="button" class="collection-choice" data-library="tab" data-value="${value}" aria-pressed="${library.tab === value}">${icon(symbol)}<span>${label}</span></button>`).join('')}
  </div>`;
}

function progressOf(item) {
  if (!item) return '';
  if (item.finished) return '<span class="library-badge library-badge-done">Lida</span>';
  const percent = Math.round(((item.page + 1) / item.pages) * 100);
  return `<progress class="library-progress" max="${item.pages}" value="${item.page + 1}" aria-label="Página ${item.page + 1} de ${item.pages}">${percent}%</progress>`;
}

function comicCard(entry, { item, seconds = 0, context }) {
  const html = library.html;
  const offline = library.offline.has(entry.id);
  const meta = [entry.format.toUpperCase(), seconds ? duration(seconds, { short: true }) : '', item && !item.finished ? `pág. ${item.page + 1}/${item.pages}` : '']
    .filter(Boolean).join(' · ');
  return `<li><button type="button" class="library-card library-comic" data-library="open" data-id="${html(entry.id)}"${context ? ` data-context="${html(context)}"` : ''}>
    <span class="library-cover" data-cover-id="${html(entry.id)}" data-format="${entry.format}" data-size="${entry.size || 0}" data-state="loading">
      <span class="library-cover-placeholder" aria-hidden="true">${html(entry.format.toUpperCase())}</span></span>
    ${offline ? `<span class="library-offline-mark" title="Disponível sem internet">${icon('device')}<span class="sr-only">No aparelho</span></span>` : ''}
    <span class="library-card-title">${html(entry.title)}</span>
    <span class="library-card-meta">${html(meta)}</span>
    ${progressOf(item)}
  </button></li>`;
}

function folderCard(folder, { removable = false, count = '' } = {}) {
  const html = library.html;
  return `<li class="library-folder-item"><button type="button" class="library-card library-folder" data-library="enter" data-id="${html(folder.id)}" data-name="${html(folder.name)}">
    <span class="library-cover library-cover-folder" data-cover-folder="${html(folder.id)}" data-state="loading">
      <span class="library-cover-placeholder" aria-hidden="true">${icon('folder')}</span></span>
    <span class="library-card-title">${html(folder.name)}</span>
    ${count ? `<span class="library-card-meta">${html(count)}</span>` : ''}
  </button>${removable ? `<button type="button" class="library-card-remove" data-library="remove-folder" data-id="${html(folder.id)}" data-name="${html(folder.name)}" aria-label="Remover ${html(folder.name)} da biblioteca">${icon('remove')}</button>` : ''}</li>`;
}

function continueStrip(stats) {
  const reading = (library.data?.items ?? []).filter((item) => !item.finished).slice(0, 8);
  if (!reading.length) return '';
  return `<section class="library-section" aria-labelledby="library-continue">
    <h2 id="library-continue">Continuar lendo</h2>
    <ul class="library-strip">${reading.map((item) => comicCard({ id: item.id, title: item.title, format: item.format, size: 0 }, {
      item, seconds: stats.perItem.get(item.id)?.seconds ?? 0, context: 'continue',
    })).join('')}</ul></section>`;
}

function offlineSection() {
  if (!library.offline.size) return '';
  const html = library.html;
  const rows = [...library.offline].sort((a, b) => b[1].savedAt - a[1].savedAt);
  const total = rows.reduce((sum, [, value]) => sum + (value.blob?.size ?? 0), 0);
  return `<section class="library-section" aria-labelledby="library-offline">
    <h2 id="library-offline">No aparelho <small>${plural(rows.length, 'HQ', 'HQs')} · ${sizeLabel(total)}</small></h2>
    <ul class="library-offline-list">${rows.map(([id, value]) => `<li>
      <button type="button" class="library-offline-open" data-library="open" data-id="${html(id)}" data-context="offline">${icon('device')}<span>${html(value.title)}</span><small>${sizeLabel(value.blob?.size ?? 0)}</small></button>
      <button type="button" class="library-icon-button" data-library="forget-offline" data-id="${html(id)}" aria-label="Apagar ${html(value.title)} do aparelho">${icon('remove')}</button>
    </li>`).join('')}</ul></section>`;
}

function rootsView(stats) {
  const folders = [...library.data.folders].sort((a, b) => naturalCompare(a.name, b.name));
  if (!folders.length) {
    return emptyBlock('folder', 'Escolha as pastas das suas HQs', 'Selecione no seu Google Drive as pastas com HQs, mangás e PDFs. O Caderno mostra o que estiver dentro delas, em ordem alfabética.',
      `<button type="button" class="button button-primary collection-action" data-library="pick">${icon('folder')} Escolher pastas</button>`);
  }
  return `${continueStrip(stats)}
    <section class="library-section" aria-labelledby="library-folders">
      <h2 id="library-folders">Pastas</h2>
      <ul class="library-grid">${folders.map((folder) => folderCard(folder, { removable: true })).join('')}</ul>
    </section>
    ${offlineSection()}`;
}

function folderView(stats) {
  const html = library.html;
  const current = library.path.at(-1);
  const state = library.listings.get(current.id);
  const items = itemsById();
  const crumbs = `<nav class="library-crumbs" aria-label="Pastas abertas">
    <button type="button" data-library="crumb" data-index="-1">${icon('back')}<span>Biblioteca</span></button>
    ${library.path.map((folder, index) => `<span aria-hidden="true">/</span>${index === library.path.length - 1
      ? `<span aria-current="page">${html(folder.name)}</span>`
      : `<button type="button" data-library="crumb" data-index="${index}">${html(folder.name)}</button>`}`).join('')}
  </nav>`;
  if (!state?.entries) {
    return crumbs + (state?.error ? emptyBlock('folder', 'Não foi possível abrir a pasta', html(state.error),
      `<button type="button" class="button button-secondary" data-library="reload-folder">${icon('refresh')} Tentar de novo</button>`)
      : `<p class="library-status" role="status">Abrindo a pasta…</p>`);
  }
  const query = library.query.trim().toLocaleLowerCase('pt-BR');
  const visible = query ? state.entries.filter((entry) => entry.name.toLocaleLowerCase('pt-BR').includes(query)) : state.entries;
  const folders = visible.filter((entry) => entry.kind === 'folder');
  const comics = visible.filter((entry) => entry.kind === 'comic');
  const total = state.entries.filter((entry) => entry.kind === 'comic');
  const read = total.filter((entry) => items.get(entry.id)?.finished).length;
  const toolbar = `<div class="collection-toolbar library-toolbar">
    <label class="library-search">${icon('search')}<span class="sr-only">Buscar nesta pasta</span>
      <input type="search" data-library="search" value="${html(library.query)}" placeholder="Buscar nesta pasta" autocomplete="off"></label>
    <p class="library-folder-meta">${total.length ? `${plural(total.length, 'arquivo', 'arquivos')} · ${read} ${read === 1 ? 'lido' : 'lidos'}` : ''}${state.error ? ' · mostrando a última cópia' : ''}</p>
    <button type="button" class="button button-secondary library-refresh" data-library="reload-folder">${icon('refresh')}<span>Atualizar</span></button>
  </div>`;
  const content = !state.entries.length ? emptyBlock('folder', 'Pasta vazia', 'Nenhuma subpasta, CBR, CBZ ou PDF foi encontrado aqui.')
    : !visible.length ? emptyBlock('search', 'Nada encontrado', 'Nenhum item desta pasta tem esse nome.')
      : `${folders.length ? `<section class="library-section" aria-label="Subpastas"><ul class="library-grid">${folders.map((folder) => folderCard(folder)).join('')}</ul></section>` : ''}
        ${comics.length ? `<section class="library-section" aria-label="HQs e PDFs"><ul class="library-grid">${comics.map((entry) => comicCard(entry, {
          item: items.get(entry.id), seconds: stats.perItem.get(entry.id)?.seconds ?? 0,
        })).join('')}</ul></section>` : ''}`;
  return crumbs + toolbar + content;
}

function bars(rows, label) {
  const peak = Math.max(1, ...rows.map((row) => row.seconds));
  return rows.map((row) => `<li data-bar="${(row.seconds / peak).toFixed(4)}" aria-label="${label(row)}"><span></span></li>`).join('');
}

function statsView(stats) {
  const html = library.html;
  if (!stats.sessionCount) {
    return emptyBlock('chart', 'Sem leituras registradas', 'Abra uma HQ ou um PDF. O tempo é contado enquanto a página está na tela e pausa depois de 3 minutos sem interação.');
  }
  const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
  const metrics = [
    ['Tempo total', duration(stats.totalSeconds)], ['Hoje', duration(stats.todaySeconds)],
    ['Últimos 7 dias', duration(stats.weekSeconds)], ['Últimos 30 dias', duration(stats.monthSeconds)],
    ['Concluídas', plural(stats.finishedCount, 'HQ', 'HQs')], ['Páginas lidas', stats.pagesRead.toLocaleString('pt-BR')],
    ['Sequência atual', plural(stats.streak.current, 'dia', 'dias')], ['Maior sequência', plural(stats.streak.best, 'dia', 'dias')],
  ];
  const averages = [
    ['Por página', duration(stats.averagePageSeconds)], ['Por HQ concluída', stats.finishedCount ? duration(stats.averageFinishedSeconds) : '—'],
    ['Por dia de leitura', duration(stats.averageDaySeconds)], ['Sessões', stats.sessionCount.toLocaleString('pt-BR')],
  ];
  const favorite = [...stats.dayparts].sort((a, b) => b.seconds - a.seconds)[0];
  return `<dl class="collection-summary library-metrics">${metrics.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    <div class="library-stats-grid">
      <section class="library-panel library-panel-wide" aria-labelledby="library-days">
        <h2 id="library-days">Últimos 30 dias</h2>
        <ol class="library-chart" data-chart>${bars(stats.last30, (row) => `${dayFormat.format(new Date(row.day + 'T12:00:00'))}: ${duration(row.seconds)}`)}</ol>
        <p class="library-chart-axis"><span>${dayFormat.format(new Date(stats.last30[0].day + 'T12:00:00'))}</span><span>Hoje</span></p>
      </section>
      <section class="library-panel" aria-labelledby="library-averages">
        <h2 id="library-averages">Médias</h2>
        <dl class="library-pairs">${averages.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
      </section>
      <section class="library-panel" aria-labelledby="library-dayparts">
        <h2 id="library-dayparts">Quando você lê</h2>
        <ul class="library-hbars">${stats.dayparts.map((part) => `<li><span>${part.name}</span><span class="library-hbar" aria-hidden="true"><span data-width="${(part.seconds / Math.max(1, stats.totalSeconds)).toFixed(4)}"></span></span><strong>${duration(part.seconds, { short: true })}</strong></li>`).join('')}</ul>
        ${favorite.seconds ? `<p class="library-note">Seu horário preferido é a ${favorite.name.toLocaleLowerCase('pt-BR')}.</p>` : ''}
      </section>
      ${stats.folders.length ? `<section class="library-panel" aria-labelledby="library-series">
        <h2 id="library-series">Por pasta ou série</h2>
        <ol class="library-ranking">${stats.folders.slice(0, 8).map((folder) => `<li><span>${html(folder.name)}</span><small>${folder.finished}/${folder.items} ${folder.items === 1 ? 'lida' : 'lidas'}</small><strong>${duration(folder.seconds, { short: true })}</strong></li>`).join('')}</ol>
      </section>` : ''}
      <section class="library-panel library-panel-wide" aria-labelledby="library-top">
        <h2 id="library-top">Tempo por HQ</h2>
        <ol class="library-ranking library-ranking-items">${stats.topItems.slice(0, 12).map(({ item, seconds, sessions, pages }) => `<li>
          <span>${html(item.title)}${item.finished ? ' <span class="library-badge library-badge-done">Lida</span>' : ''}</span>
          <small>${plural(sessions, 'sessão', 'sessões')} · ${plural(pages, 'página', 'páginas')}${pages ? ` · ${duration(seconds / pages)} por página` : ''}</small>
          <strong>${duration(seconds, { short: true })}</strong></li>`).join('')}</ol>
      </section>
    </div>`;
}

function footer() {
  const drive = library.data?.drive;
  if (!drive?.connected) return '';
  return `<p class="library-footer">${icon('drive')}<span>Google Drive${drive.email ? ` de ${library.html(drive.email)}` : ''} · somente leitura</span>
    <button type="button" class="library-link" data-library="disconnect">Desconectar</button></p>`;
}

function inner() {
  const data = library.data;
  if (!data) {
    if (library.error) return header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '') + emptyBlock('drive', 'Biblioteca indisponível', library.html(library.error),
      `<button type="button" class="button button-secondary" data-library="reload">${icon('refresh')} Tentar de novo</button>`) + offlineSection();
    return header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '') + '<p class="library-status" role="status">Carregando a biblioteca…</p>';
  }
  const stats = readingStats({ items: data.items, sessions: data.sessions, today: localDay() });
  if (!data.drive.available) {
    return header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '')
      + emptyBlock('drive', 'Google Drive ainda não configurado', 'O servidor do Caderno precisa do cliente Google com acesso ao Drive para listar suas pastas.');
  }
  if (!data.drive.connected) {
    return header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '')
      + emptyBlock('drive', 'Conecte o seu Google Drive', 'O Caderno pede acesso somente leitura. Você escolhe as pastas, e os arquivos continuam no seu Drive. Capas e HQs guardadas offline ficam neste aparelho.',
        `<button type="button" class="button button-primary collection-action" data-library="connect">${icon('drive')} Conectar Google Drive</button>`)
      + (data.folders.length ? `<p class="library-note library-note-center">Suas ${plural(data.folders.length, 'pasta escolhida continua salva', 'pastas escolhidas continuam salvas')} na conta.</p>` : '')
      + offlineSection();
  }
  const description = data.folders.length
    ? `${plural(data.folders.length, 'pasta', 'pastas')} · ${plural(stats.finishedCount, 'lida', 'lidas')} · ${duration(stats.totalSeconds, { short: true })} de leitura`
    : 'Leia CBR, CBZ e PDF direto do seu Google Drive.';
  const actions = `${tabs()}<button type="button" class="button button-primary collection-action" data-library="pick">${icon('folder')} Escolher pastas</button>`;
  const body = library.tab === 'stats' ? statsView(stats) : library.path.length ? folderView(stats) : rootsView(stats);
  return header(description, actions) + body + footer();
}

function refresh() {
  if (!library.root?.isConnected) return;
  const search = library.root.querySelector('[data-library="search"]');
  const focused = search && document.activeElement === search ? search.selectionStart : null;
  library.root.innerHTML = inner();
  // The CSP blocks inline style attributes, so chart sizes are applied through the CSSOM.
  for (const bar of library.root.querySelectorAll('[data-bar]')) bar.style.setProperty('--bar', bar.dataset.bar);
  for (const bar of library.root.querySelectorAll('[data-width]')) bar.style.setProperty('--width', bar.dataset.width);
  if (focused !== null) {
    const next = library.root.querySelector('[data-library="search"]');
    next?.focus();
    next?.setSelectionRange(focused, focused);
  }
  paintCovers();
  observeCovers();
}

// ——— Drive folder picker ———

function closePicker() {
  library.picker?.dialog.close();
}

async function openPicker() {
  const dialog = document.createElement('dialog');
  dialog.className = 'library-picker';
  dialog.setAttribute('aria-labelledby', 'library-picker-title');
  document.body.append(dialog);
  const picker = { dialog, source: 'mine', stack: [], roots: null, entries: null, error: '', busy: false };
  library.picker = picker;
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (library.picker === picker) library.picker = null;
    refresh();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
    const button = event.target.closest('[data-picker]');
    if (button) pickerAction(picker, button);
  });
  paintPicker(picker);
  dialog.showModal();
  try {
    picker.roots = await library.drive.listRoots();
  } catch (error) {
    picker.error = error.message;
    if (error instanceof DriveDisconnected) markDisconnected();
  }
  paintPicker(picker);
}

function pickerRows(picker) {
  if (picker.stack.length) return picker.entries?.filter((entry) => entry.kind === 'folder') ?? null;
  return picker.roots?.[picker.source]?.slice().sort((a, b) => naturalCompare(a.name, b.name)) ?? null;
}

function paintPicker(picker) {
  const html = library.html;
  const chosen = new Set(library.data?.folders.map((folder) => folder.id));
  const current = picker.stack.at(-1);
  const rows = pickerRows(picker);
  const comics = picker.stack.length ? picker.entries?.filter((entry) => entry.kind === 'comic').length ?? 0 : 0;
  const choose = (folder) => chosen.has(folder.id)
    ? `<button type="button" class="library-picker-choose" data-picker="remove" data-id="${html(folder.id)}" aria-pressed="true">${icon('check')}<span>Na biblioteca</span></button>`
    : `<button type="button" class="library-picker-choose" data-picker="add" data-id="${html(folder.id)}" data-name="${html(folder.name)}" aria-pressed="false"><span>Adicionar</span></button>`;
  picker.dialog.innerHTML = `<div class="library-picker-panel">
    <header class="library-picker-head">
      <h2 id="library-picker-title">Escolher pastas do Drive</h2>
      <button type="button" class="library-icon-button" data-picker="close" aria-label="Fechar">${'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'}</button>
    </header>
    ${picker.stack.length ? `<nav class="library-crumbs library-picker-crumbs" aria-label="Caminho no Drive">
        <button type="button" data-picker="up">${icon('back')}<span>Voltar</span></button><span aria-current="page">${html(current.name)}</span></nav>`
      : `<div class="collection-controls collection-segmented library-picker-sources" role="group" aria-label="Origem">${[['mine', 'Meu Drive'], ['shared', 'Compartilhados comigo'], ['drives', 'Drives compartilhados']]
        .map(([value, label]) => `<button type="button" class="collection-choice" data-picker="source" data-value="${value}" aria-pressed="${picker.source === value}"><span>${label}</span></button>`).join('')}</div>`}
    ${current ? `<div class="library-picker-current"><div><strong>${html(current.name)}</strong><span>${picker.entries ? `${plural(rows?.length ?? 0, 'subpasta', 'subpastas')} · ${plural(comics, 'arquivo legível', 'arquivos legíveis')}` : 'Abrindo…'}</span></div>${choose(current)}</div>` : ''}
    <div class="library-picker-list" role="region" aria-label="Pastas" aria-busy="${rows === null && !picker.error}">
      ${picker.error ? `<p class="library-status" role="alert">${html(picker.error)}</p>`
        : rows === null ? '<p class="library-status" role="status">Carregando pastas…</p>'
          : !rows.length ? `<p class="library-status">${picker.stack.length ? 'Sem subpastas aqui.' : 'Nenhuma pasta encontrada.'}</p>`
            : `<ul>${rows.map((folder) => `<li>
                <button type="button" class="library-picker-open" data-picker="open" data-id="${html(folder.id)}" data-name="${html(folder.name)}">${icon('folder')}<span>${html(folder.name)}</span>${icon('chevron')}</button>
                ${choose(folder)}</li>`).join('')}</ul>`}
    </div>
    <footer class="library-picker-foot"><p>${plural(chosen.size, 'pasta escolhida', 'pastas escolhidas')}</p>
      <button type="button" class="button button-primary" data-picker="close">Concluir</button></footer>
  </div>`;
}

async function pickerAction(picker, button) {
  const { picker: action, id, name, value } = button.dataset;
  if (action === 'close') return picker.dialog.close();
  if (action === 'source') { picker.source = value; return paintPicker(picker); }
  if (action === 'open' || action === 'up') {
    if (action === 'open') picker.stack.push({ id, name }); else picker.stack.pop();
    picker.entries = null;
    picker.error = '';
    paintPicker(picker);
    picker.dialog.querySelector('[data-picker="up"], [data-picker="source"][aria-pressed="true"]')?.focus();
    const target = picker.stack.at(-1);
    if (!target) return;
    try {
      const entries = await listing(target.id);
      if (picker.stack.at(-1) === target) picker.entries = entries;
    } catch (error) { picker.error = error.message; }
    return paintPicker(picker);
  }
  if ((action === 'add' || action === 'remove') && !picker.busy) {
    picker.busy = true;
    button.disabled = true;
    const folderName = name ?? library.data.folders.find((folder) => folder.id === id)?.name ?? '';
    const ok = await changeFolder(action, id, folderName);
    picker.busy = false;
    if (ok) library.notify(action === 'add' ? `“${folderName}” entrou na biblioteca.` : `“${folderName}” saiu da biblioteca.`);
    paintPicker(picker);
    picker.dialog.querySelector(`[data-picker][data-id="${CSS.escape(id)}"].library-picker-choose`)?.focus();
  }
}

async function changeFolder(action, id, name) {
  try {
    const response = await fetch('/api/biblioteca/pastas', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, id, name }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    library.data.folders = body.folders;
    return true;
  } catch (error) {
    library.notify(error.message || 'Não foi possível salvar a pasta.', true);
    return false;
  }
}

// ——— Actions ———

async function connectDrive() {
  try {
    const platform = /\bCadernoLocal(Android|Windows)\b/.exec(navigator.userAgent)?.[1].toLowerCase() ?? 'web';
    const response = await fetch('/api/drive/inicio', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ platform }),
    });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error);
    if (platform !== 'web') library.notify('Conclua a permissão no navegador e volte ao Caderno.');
    window.location.assign(body.url);
  } catch (error) {
    library.notify(error.message || 'Não foi possível iniciar a conexão com o Google Drive.', true);
  }
}

async function disconnectDrive() {
  if (!await confirmAction('Desconectar o Google Drive?', 'Suas pastas, o progresso e as estatísticas continuam salvos na conta. As HQs guardadas no aparelho continuam disponíveis.', 'Desconectar')) return;
  try {
    const response = await fetch('/api/drive/desconectar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!response.ok) throw new Error();
    library.data.drive.connected = false;
    library.listings.clear();
    library.notify('Google Drive desconectado.');
    refresh();
  } catch {
    library.notify('Não foi possível desconectar agora.', true);
  }
}

function readerItem(id, context) {
  const known = itemsById().get(id);
  const entry = entryFor(id);
  const offline = library.offline.get(id);
  const inFolder = context !== 'continue' && context !== 'offline' && library.path.length;
  const folder = inFolder ? library.path.at(-1) : null;
  return {
    id,
    title: entry?.title ?? known?.title ?? offline?.title ?? 'HQ',
    format: entry?.format ?? known?.format ?? offline?.format ?? 'cbr',
    size: entry?.size ?? offline?.size ?? 0,
    folder: folder?.id ?? known?.folder ?? offline?.folder ?? 'root',
    folderName: folder?.name ?? known?.folderName ?? offline?.folderName ?? 'Biblioteca',
    library: (inFolder ? library.path[0].id : null) ?? known?.library ?? offline?.library ?? 'root',
  };
}

function openItem(id, context) {
  const item = readerItem(id, context);
  const progress = itemsById().get(id);
  openReader({
    item, progress, drive: library.drive, store: library.store, save: saveReading,
    preferences: readerPreferences(item.library),
    onCover: (blob) => storeCover(id, blob),
    async onOffline(keep, blob) {
      try {
        if (keep) {
          // Asking for persistent storage can wait on a prompt forever, so it never blocks saving.
          void keepOfflineFiles();
          const { usage, quota } = await storageEstimate();
          if (quota && usage + blob.size > quota * 0.9) throw new Error('Não há espaço suficiente no aparelho para guardar esta HQ.');
          const value = { blob, title: item.title, format: item.format, size: blob.size, folder: item.folder, folderName: item.folderName, library: item.library, savedAt: Date.now() };
          await library.store.put('files', id, value);
          library.offline.set(id, value);
          library.notify('HQ guardada no aparelho para ler sem internet.');
          return true;
        }
        await library.store.remove('files', id);
        library.offline.delete(id);
        library.notify('A cópia do aparelho foi apagada.');
        return false;
      } catch (error) {
        library.notify(error.message || 'Não foi possível guardar a HQ no aparelho.', true);
        return library.offline.has(id);
      }
    },
    onClose: () => refresh(),
  });
}

async function handleClick(event) {
  const button = event.target.closest('[data-library]');
  if (!button || !library.root?.contains(button)) return;
  const { library: action, id, name, value, index, context } = button.dataset;
  if (action === 'tab') { library.tab = value; refresh(); }
  else if (action === 'connect') connectDrive();
  else if (action === 'disconnect') disconnectDrive();
  else if (action === 'reload') loadSnapshot();
  else if (action === 'pick') openPicker();
  else if (action === 'enter') {
    library.path.push({ id, name });
    library.query = '';
    refresh();
    library.root.querySelector('.library-crumbs [aria-current]')?.closest('nav')?.querySelector('button')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    loadFolder(id);
  } else if (action === 'crumb') {
    library.path = library.path.slice(0, Number(index) + 1);
    library.query = '';
    refresh();
  } else if (action === 'reload-folder') loadFolder(library.path.at(-1).id, true);
  else if (action === 'open') openItem(id, context);
  else if (action === 'remove-folder') {
    if (await confirmAction(`Remover “${name}” da biblioteca?`, 'Os arquivos continuam no Google Drive, e o histórico de leitura é mantido.', 'Remover')) {
      if (await changeFolder('remove', id, name)) refresh();
    }
  } else if (action === 'forget-offline') {
    await library.store.remove('files', id).catch(() => {});
    library.offline.delete(id);
    library.notify('A cópia do aparelho foi apagada.');
    refresh();
  }
}

async function loadFolder(id, force = false) {
  const before = library.listings.get(id);
  if (force && before) library.listings.set(id, { ...before, fetchedAt: 0, error: '' });
  try { await listing(id, { force }); } catch { /* The error is kept in the listing state. */ }
  if (library.path.at(-1)?.id === id) refresh();
}

let bound = false;
function bind() {
  if (bound) return;
  bound = true;
  document.addEventListener('click', handleClick);
  document.addEventListener('input', (event) => {
    if (event.target.matches?.('[data-library="search"]') && library.root?.contains(event.target)) {
      library.query = event.target.value;
      refresh();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !library.root?.isConnected || readerOpen()) return;
    if (!library.data?.drive.connected) loadSnapshot(); else flushPending();
  });
  window.addEventListener('online', () => { flushPending(); runCoverQueue(); });
}

export function renderLibrary({ accountMode, account, html }) {
  library.html = html;
  if (!accountMode || !account) {
    return `<div class="collection-module library-module" data-module="comics">
      ${header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '')}
      ${emptyBlock('drive', 'Entre na sua conta para usar a biblioteca', 'A biblioteca de HQs usa a sua conta do Caderno para conectar o Google Drive e sincronizar o progresso e as estatísticas entre o PC e o celular.',
        '<button type="button" class="button button-primary collection-action" data-view="account">Abrir a conta</button>')}
    </div>`;
  }
  return `<div class="collection-module library-module" data-module="comics" data-library-root>${library.data || library.error ? inner() : header('Leia CBR, CBZ e PDF direto do seu Google Drive.', '') + '<p class="library-status" role="status">Carregando a biblioteca…</p>'}</div>`;
}

export function mountLibrary(root, { account, html, notify }) {
  if (!root) return;
  if (library.account !== account.id) {
    library.account = account.id;
    library.store = createLibraryStore(account.id);
    library.data = null;
    library.listings.clear();
    library.path = [];
    try {
      const saved = JSON.parse(localStorage.getItem(pendingKey()) ?? '[]');
      library.pending = new Map(Array.isArray(saved) ? saved.map((payload) => [payload.session?.id ?? payload.item?.id, payload]) : []);
    } catch { library.pending = new Map(); }
  }
  library.root = root;
  library.html = html;
  library.notify = notify;
  bind();
  if (!library.data && !library.loading) loadSnapshot();
  else refresh();
  if (library.path.length) loadFolder(library.path.at(-1).id);
}
