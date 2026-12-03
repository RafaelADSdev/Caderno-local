import { clockLabel, createReadingClock } from './library-stats.js';
import { identity, maxZoom, panBy, zoomAt, zoomLabel } from './library-zoom.js';

const saveEvery = 30000;
let readerWorker;
let jobs = 0;
let active;

function html(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

export function sessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
}

// Runs one archive job in a worker and reports page names and page blobs as they arrive.
export function archiveJob(worker, type, buffer, { onNames, onPage } = {}) {
  const id = ++jobs;
  return new Promise((resolve, reject) => {
    const listen = ({ data }) => {
      if (data.id !== id) return;
      if (data.type === 'names') onNames?.(data.names);
      else if (data.type === 'page') onPage?.(data.index, data.blob);
      else {
        worker.removeEventListener('message', listen);
        if (data.type === 'done') resolve(); else reject(new Error(data.message));
      }
    };
    worker.addEventListener('message', listen);
    worker.postMessage({ id, type, buffer }, [buffer]);
  });
}

export function createArchiveWorker() {
  return new Worker(new URL('./library-worker.js', import.meta.url), { type: 'module' });
}

export async function thumbnail(source, width = 360) {
  const bitmap = source instanceof Blob ? await createImageBitmap(source) : source;
  const scale = Math.min(1, width / bitmap.width);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.82));
}

let pdfModule;
async function pdfjs() {
  pdfModule ??= import('./vendor/pdf.js').then((module) => {
    module.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdf.worker.js', import.meta.url).href;
    return module;
  });
  return pdfModule;
}

export async function pdfCover(bytes) {
  const { getDocument } = await pdfjs();
  const task = getDocument({ data: bytes, isEvalSupported: false });
  const document = await task.promise;
  try {
    const page = await document.getPage(1);
    const viewport = page.getViewport({ scale: 1 });
    const scale = 360 / viewport.width;
    const canvas = window.document.createElement('canvas');
    const scaled = page.getViewport({ scale });
    canvas.width = Math.round(scaled.width);
    canvas.height = Math.round(scaled.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: scaled, canvas }).promise;
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.82));
  } finally {
    await task.destroy();
  }
}

export function closeReader() {
  if (!active) return false;
  active.close();
  return true;
}

// The Android back button first leaves the zoom, then closes the reader.
export function readerBack() {
  if (!active) return false;
  active.back();
  return true;
}

export function readerOpen() {
  return Boolean(active);
}

export async function openReader({ item, progress, drive, store, save, preferences, onCover, onOffline, onClose }) {
  closeReader();
  const opener = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'library-reader';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Leitura de ' + item.title);
  overlay.dataset.fit = preferences.fit;
  overlay.innerHTML = `
    <header class="library-reader-bar">
      <button type="button" class="library-reader-button" data-reader="close" aria-label="Fechar a leitura">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
      <div class="library-reader-title"><strong>${html(item.title)}</strong><span data-reader="status">Abrindo…</span></div>
      <p class="library-reader-clock" role="timer" aria-label="Tempo de leitura desta vez"><span aria-hidden="true">◷</span> <span data-reader="clock">00:00</span></p>
      <div class="library-reader-tools">
        <button type="button" class="library-reader-button" data-reader="direction" aria-pressed="${preferences.rtl}" title="Mangá: ler da direita para a esquerda">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m5-5-5 5 5 5"/></svg><span>Mangá</span></button>
        <button type="button" class="library-reader-button" data-reader="fit" title="Alternar ajuste da página">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5m11-5v5h-5"/></svg><span data-reader="fit-label">${preferences.fit === 'width' ? 'Largura' : 'Tela'}</span></button>
        <button type="button" class="library-reader-button" data-reader="offline" aria-pressed="false" disabled>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4-4 4 4 4-4M5 19h14"/></svg><span data-reader="offline-label">Guardar offline</span></button>
      </div>
    </header>
    <div class="library-reader-stage" data-reader="stage" tabindex="-1">
      <div class="library-reader-loading" data-reader="loading"><div class="library-reader-spinner" aria-hidden="true"></div>
        <p data-reader="loading-text">Baixando do Google Drive…</p><progress data-reader="loading-progress" max="1" value="0"></progress></div>
      <img class="library-reader-page" data-reader="image" alt="" hidden>
      <canvas class="library-reader-page" data-reader="canvas" hidden></canvas>
      <button type="button" class="library-reader-zone" data-reader="zone-a" aria-label="Página anterior"></button>
      <button type="button" class="library-reader-zone" data-reader="zone-b" aria-label="Próxima página"></button>
    </div>
    <footer class="library-reader-footer">
      <span data-reader="page-label" aria-live="polite">–</span>
      <input type="range" data-reader="slider" min="1" max="1" value="1" aria-label="Ir para a página" disabled>
      <span data-reader="idle" class="library-reader-idle" hidden>Pausado por inatividade</span>
      <button type="button" class="library-reader-button library-reader-zoom" data-reader="zoom" aria-pressed="false"
        title="Ampliar: toque duas vezes ou afaste dois dedos na página">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4M8 10.5h5m-2.5-2.5v5"/></svg>
        <span data-reader="zoom-label">100%</span><span class="sr-only"> de zoom</span></button>
    </footer>`;
  document.body.append(overlay);
  document.body.classList.add('library-reading');
  const $ = (name) => overlay.querySelector(`[data-reader="${name}"]`);
  const stage = $('stage');
  const image = $('image');
  const canvas = $('canvas');
  const slider = $('slider');
  const abort = new AbortController();
  const urls = [];
  const pages = [];
  let total = 0;
  let page = Math.max(0, progress?.page ?? 0);
  let finished = progress?.finished ?? false;
  let rtl = preferences.rtl;
  let pdf;
  let pdfTask;
  let pdfRender;
  let fileBlob;
  let offline = false;
  let closed = false;
  let ready = false;
  const clock = createReadingClock();
  let session = { id: sessionId(), day: localDay(), started: Date.now(), base: 0, pages: new Set() };
  let lastSaved = 0;
  let pageSaveTimer;

  function status(text) { $('status').textContent = text; }
  function loading(text, fraction) {
    $('loading-text').textContent = text;
    const bar = $('loading-progress');
    if (fraction === undefined) bar.removeAttribute('value'); else bar.value = fraction;
  }

  function payload() {
    return {
      item: {
        id: item.id, title: item.title, folder: item.folder, folderName: item.folderName, library: item.library,
        format: item.format, pages: Math.max(1, total), page: Math.min(page, Math.max(0, total - 1)), finished, updated: Date.now(),
      },
      session: { id: session.id, day: session.day, started: session.started, seconds: clock.seconds - session.base, pages: session.pages.size },
    };
  }

  function persist(final = false) {
    if (!ready || !total) return;
    lastSaved = Date.now();
    save(payload(), { final });
  }

  function schedulePageSave() {
    clearTimeout(pageSaveTimer);
    pageSaveTimer = setTimeout(() => persist(), 4000);
  }

  function rollDay() {
    const today = localDay();
    if (today === session.day) return;
    persist();
    session = { id: sessionId(), day: today, started: Date.now(), base: clock.seconds, pages: new Set([page]) };
  }

  const timer = setInterval(() => {
    const running = clock.tick(document.visibilityState === 'visible' && ready);
    $('clock').textContent = clockLabel(clock.seconds);
    $('idle').hidden = running || !ready || document.visibilityState !== 'visible';
    rollDay();
    if (ready && Date.now() - lastSaved >= saveEvery) persist();
  }, 1000);

  function updateDirection() {
    overlay.dataset.direction = rtl ? 'rtl' : 'ltr';
    slider.dir = rtl ? 'rtl' : 'ltr';
    $('direction').setAttribute('aria-pressed', String(rtl));
    $('zone-a').setAttribute('aria-label', rtl ? 'Próxima página' : 'Página anterior');
    $('zone-b').setAttribute('aria-label', rtl ? 'Página anterior' : 'Próxima página');
  }

  // `detail` raises the pixel density while zoomed so PDF text stays sharp.
  async function drawPdf(detail = 1) {
    const current = page;
    const target = await pdf.getPage(current + 1);
    if (closed || current !== page) return;
    const base = target.getViewport({ scale: 1 });
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const fitScale = overlay.dataset.fit === 'width' ? width / base.width : Math.min(width / base.width, height / base.height);
    const cssWidth = Math.round(base.width * fitScale);
    const cssHeight = Math.round(base.height * fitScale);
    // About 16 million pixels keeps a zoomed page within the memory of mid-range phones.
    const ratio = Math.min(Math.min(window.devicePixelRatio || 1, 2.5) * detail, Math.sqrt(16e6 / (cssWidth * cssHeight)));
    const viewport = target.getViewport({ scale: fitScale * ratio });
    pdfRender?.cancel();
    const buffer = document.createElement('canvas');
    buffer.width = Math.round(viewport.width);
    buffer.height = Math.round(viewport.height);
    pdfRender = target.render({ canvasContext: buffer.getContext('2d'), viewport, canvas: buffer });
    try { await pdfRender.promise; } catch (error) {
      if (error?.name === 'RenderingCancelledException') return;
      throw error;
    }
    if (closed || current !== page) return;
    // Copying the finished frame avoids a blank flash while the page is redrawn.
    canvas.width = buffer.width;
    canvas.height = buffer.height;
    canvas.getContext('2d').drawImage(buffer, 0, 0);
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
  }

  let view = identity;
  let sharpenTimer;
  const pageElement = () => (pdf ? canvas : image);

  // The page's untransformed box, relative to the stage, derived from its current transform.
  function measure() {
    const stageBox = stage.getBoundingClientRect();
    const box = pageElement().getBoundingClientRect();
    return {
      stage: { width: stageBox.width, height: stageBox.height, left: stageBox.left, top: stageBox.top },
      base: { left: box.left - stageBox.left - view.x, top: box.top - stageBox.top - view.y, width: box.width / view.scale, height: box.height / view.scale },
    };
  }

  function applyView(next) {
    view = next.scale <= 1.01 ? identity : next;
    const zoomed = view.scale > 1;
    pageElement().style.transform = zoomed ? `translate(${view.x}px, ${view.y}px) scale(${view.scale})` : '';
    overlay.dataset.zoomed = String(zoomed);
    $('zoom').setAttribute('aria-pressed', String(zoomed));
    $('zoom-label').textContent = zoomLabel(view.scale);
    clearTimeout(sharpenTimer);
    if (pdf) sharpenTimer = setTimeout(() => drawPdf(Math.min(view.scale, 3)).catch(() => {}), 220);
  }

  function zoomTo(scale, clientX, clientY) {
    if (!ready || !total) return;
    const { stage: box, base } = measure();
    if (!base.width || !base.height) return;
    const fx = (clientX ?? box.left + box.width / 2) - box.left;
    const fy = (clientY ?? box.top + box.height / 2) - box.top;
    applyView(zoomAt(view, scale, fx, fy, base, box));
  }

  function resetZoom() {
    clearTimeout(sharpenTimer);
    view = identity;
    image.style.transform = '';
    canvas.style.transform = '';
    overlay.dataset.zoomed = 'false';
    $('zoom').setAttribute('aria-pressed', 'false');
    $('zoom-label').textContent = zoomLabel(1);
  }

  function show() {
    if (!total) return;
    page = Math.min(Math.max(0, page), total - 1);
    session.pages.add(page);
    if (page === total - 1 && !finished) {
      finished = true;
      persist();
    }
    $('page-label').textContent = `${page + 1} / ${total}`;
    slider.value = String(page + 1);
    resetZoom();
    stage.scrollTo({ top: 0, left: 0 });
    if (pdf) {
      drawPdf().catch(() => status('Não foi possível desenhar esta página.'));
      return;
    }
    const blob = pages[page];
    if (!blob) {
      image.hidden = true;
      $('loading').hidden = false;
      loading(`Preparando a página ${page + 1}…`);
      return;
    }
    $('loading').hidden = true;
    if (!urls[page]) urls[page] = URL.createObjectURL(blob);
    image.src = urls[page];
    image.alt = `Página ${page + 1} de ${total}`;
    image.hidden = false;
    // Release far pages to keep memory steady on long volumes.
    for (const [index, url] of urls.entries()) {
      if (url && Math.abs(index - page) > 6) { URL.revokeObjectURL(url); urls[index] = undefined; }
    }
  }

  function go(delta) {
    if (!total) return;
    const next = Math.min(Math.max(0, page + delta), total - 1);
    clock.activity();
    if (next === page) return;
    page = next;
    show();
    schedulePageSave();
  }

  function close() {
    if (closed) return;
    persist(true);
    closed = true;
    active = undefined;
    clearInterval(timer);
    clearTimeout(pageSaveTimer);
    abort.abort();
    pdfRender?.cancel();
    pdfTask?.destroy().catch(() => {});
    for (const url of urls) if (url) URL.revokeObjectURL(url);
    overlay.remove();
    document.body.classList.remove('library-reading');
    onClose?.({ page, total, finished, offline });
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }

  active = { close, back: () => (view.scale > 1 ? applyView(identity) : close()) };
  updateDirection();

  overlay.addEventListener('click', async (event) => {
    const control = event.target.closest('button[data-reader]')?.dataset.reader;
    clock.activity();
    if (control === 'close') close();
    else if (control === 'zoom') {
      if (view.scale > 1) applyView(identity); else zoomTo(2);
    } else if (control === 'zone-a') go(rtl ? 1 : -1);
    else if (control === 'zone-b') go(rtl ? -1 : 1);
    else if (control === 'direction') {
      rtl = !rtl;
      preferences.setRtl(rtl);
      updateDirection();
    } else if (control === 'fit') {
      overlay.dataset.fit = overlay.dataset.fit === 'width' ? 'screen' : 'width';
      $('fit-label').textContent = overlay.dataset.fit === 'width' ? 'Largura' : 'Tela';
      preferences.setFit(overlay.dataset.fit);
      resetZoom();
      if (pdf) show();
    } else if (control === 'offline' && fileBlob) {
      const button = $('offline');
      button.disabled = true;
      try {
        offline = await onOffline(!offline, fileBlob);
        button.setAttribute('aria-pressed', String(offline));
        $('offline-label').textContent = offline ? 'No aparelho' : 'Guardar offline';
      } finally { button.disabled = false; }
    }
  });
  slider.addEventListener('input', () => {
    clock.activity();
    page = Number(slider.value) - 1;
    show();
    schedulePageSave();
  });
  // Listening on the document keeps shortcuts working after a toolbar button loses focus.
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    clock.activity();
    const keys = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, PageDown: 1, PageUp: -1, ' ': 1 };
    if (event.key === 'Escape' && view.scale > 1) { event.preventDefault(); applyView(identity); }
    else if (event.key === 'Escape') { event.preventDefault(); close(); }
    else if ((event.key === '+' || event.key === '=') && event.target.type !== 'range') { event.preventDefault(); zoomTo(view.scale * 1.25); }
    else if (event.key === '-' && event.target.type !== 'range') { event.preventDefault(); zoomTo(view.scale / 1.25); }
    else if (event.key === '0' && event.target.type !== 'range') { event.preventDefault(); applyView(identity); }
    else if (event.key === 'Home') { event.preventDefault(); go(-page); }
    else if (event.key === 'End') { event.preventDefault(); go(total); }
    else if (keys[event.key] && event.target.type !== 'range' && !(event.key === ' ' && event.target.closest?.('button'))) {
      event.preventDefault();
      go(keys[event.key]);
    } else if (event.key === 'Tab') {
      const focusable = [...overlay.querySelectorAll('button:not([disabled]), input:not([disabled])')].filter((element) => !element.closest('[hidden]'));
      const edge = event.shiftKey ? focusable[0] : focusable.at(-1);
      if (!overlay.contains(document.activeElement) || document.activeElement === edge) {
        event.preventDefault();
        (event.shiftKey ? focusable.at(-1) : focusable[0]).focus();
      }
    }
  }, { signal: abort.signal });
  // Gestures: one finger turns pages (tap on the sides or swipe) or moves a zoomed page,
  // two fingers pinch, and a double tap zooms in on the tapped point or back out.
  const pointers = new Map();
  let gesture;
  let lastTap;
  let tapTimer;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  function startOne(point) {
    gesture = { type: 'one', start: point, view, time: Date.now(), moved: gesture?.type === 'pinch' };
  }

  function sideTap(clientX) {
    if (view.scale > 1) return;
    const box = stage.getBoundingClientRect();
    const position = (clientX - box.left) / box.width;
    if (position < 0.32) go(rtl ? 1 : -1);
    else if (position > 0.68) go(rtl ? -1 : 1);
  }

  function tap(point) {
    if (lastTap && Date.now() - lastTap.time < 300 && distance(point, lastTap) < 40) {
      clearTimeout(tapTimer);
      lastTap = undefined;
      if (view.scale > 1) applyView(identity); else zoomTo(2.5, point.x, point.y);
      return;
    }
    lastTap = { ...point, time: Date.now() };
    tapTimer = setTimeout(() => { lastTap = undefined; sideTap(point.x); }, 260);
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    clock.activity();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    stage.setPointerCapture?.(event.pointerId);
    if (pointers.size === 2) {
      const [a, b] = pointers.values();
      const { base, stage: box } = measure();
      gesture = { type: 'pinch', distance: Math.max(1, distance(a, b)), middle: middle(a, b), view, base, box };
      clearTimeout(tapTimer);
      lastTap = undefined;
    } else if (pointers.size === 1) startOne({ x: event.clientX, y: event.clientY });
  }, { signal: abort.signal });

  stage.addEventListener('pointermove', (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (gesture?.type === 'pinch' && pointers.size >= 2) {
      const [a, b] = pointers.values();
      const { base, box } = gesture;
      const center = middle(a, b);
      const scaled = zoomAt(gesture.view, gesture.view.scale * (distance(a, b) / gesture.distance),
        gesture.middle.x - box.left, gesture.middle.y - box.top, base, box);
      // Moving both fingers together drags the page while pinching.
      applyView(panBy(scaled, center.x - gesture.middle.x, center.y - gesture.middle.y, base, box));
      event.preventDefault();
    } else if (gesture?.type === 'one') {
      const dx = event.clientX - gesture.start.x;
      const dy = event.clientY - gesture.start.y;
      if (Math.hypot(dx, dy) > 8) gesture.moved = true;
      if (gesture.moved && view.scale > 1) {
        const { base, stage: box } = measure();
        applyView(panBy(gesture.view, dx, dy, base, box));
        event.preventDefault();
      }
    }
  }, { signal: abort.signal });

  function release(event) {
    if (!pointers.delete(event.pointerId)) return;
    if (gesture?.type === 'pinch') {
      // Lifting one finger keeps dragging with the other without turning the page.
      if (pointers.size === 1) startOne([...pointers.values()][0]);
      else gesture = undefined;
      return;
    }
    if (gesture?.type !== 'one' || pointers.size) return;
    const { start, time, moved } = gesture;
    gesture = undefined;
    if (event.type === 'pointercancel') return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (!moved && Date.now() - time < 400) tap({ x: event.clientX, y: event.clientY });
    else if (view.scale <= 1 && Date.now() - time < 600 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      go((dx < 0 ? 1 : -1) * (rtl ? -1 : 1));
    }
  }
  stage.addEventListener('pointerup', release, { signal: abort.signal });
  stage.addEventListener('pointercancel', release, { signal: abort.signal });
  stage.addEventListener('wheel', (event) => {
    clock.activity();
    if (event.ctrlKey) {
      // Trackpad pinches and Ctrl + wheel both arrive here.
      event.preventDefault();
      zoomTo(view.scale * Math.exp(-event.deltaY * 0.01), event.clientX, event.clientY);
    } else if (view.scale > 1) {
      event.preventDefault();
      const { base, stage: box } = measure();
      applyView(panBy(view, -event.deltaX, -event.deltaY, base, box));
    }
  }, { passive: false, signal: abort.signal });
  abort.signal.addEventListener('abort', () => { clearTimeout(tapTimer); clearTimeout(sharpenTimer); });
  stage.addEventListener('scroll', () => clock.activity(), { passive: true });
  overlay.addEventListener('pointermove', () => clock.activity(), { passive: true });
  const resize = new ResizeObserver(() => { if (pdf && !closed) show(); });
  resize.observe(stage);
  abort.signal.addEventListener('abort', () => resize.disconnect());
  const visibility = () => { if (document.visibilityState === 'hidden') persist(); };
  document.addEventListener('visibilitychange', visibility, { signal: abort.signal });
  $('close').focus();

  try {
    const saved = await store.get('files', item.id);
    let bytes;
    if (saved?.blob) {
      offline = true;
      fileBlob = saved.blob;
      loading('Abrindo a cópia do aparelho…');
      bytes = new Uint8Array(await saved.blob.arrayBuffer());
    } else {
      bytes = await drive.download(item.id, item.size, (received, size) => {
        loading(size ? `Baixando do Google Drive… ${Math.round((received / size) * 100)}%` : 'Baixando do Google Drive…', size ? received / size : undefined);
      }, abort.signal);
      fileBlob = new Blob([bytes]);
    }
    if (closed) return;
    const offlineButton = $('offline');
    offlineButton.disabled = false;
    offlineButton.setAttribute('aria-pressed', String(offline));
    $('offline-label').textContent = offline ? 'No aparelho' : 'Guardar offline';
    if (item.format === 'pdf' || (bytes[0] === 0x25 && bytes[1] === 0x50)) {
      loading('Preparando o PDF…');
      const { getDocument } = await pdfjs();
      // pdf.js transfers the buffer to its worker, so the cover reads from the Blob copy.
      pdfTask = getDocument({ data: bytes, isEvalSupported: false });
      pdf = await pdfTask.promise;
      if (closed) return;
      total = pdf.numPages;
      $('loading').hidden = true;
      canvas.hidden = false;
      if (!(await store.get('covers', item.id))) {
        fileBlob.arrayBuffer().then((copy) => pdfCover(new Uint8Array(copy))).then((cover) => cover && onCover(cover)).catch(() => {});
      }
    } else {
      loading('Preparando as páginas…');
      readerWorker ??= createArchiveWorker();
      let first = true;
      const done = archiveJob(readerWorker, 'pages', bytes.buffer, {
        onNames(list) {
          total = list.length;
          slider.max = String(total);
          slider.disabled = false;
          ready = true;
          show();
        },
        onPage(index, blob) {
          if (closed) return;
          pages[index] = blob;
          if (index === 0 && first) {
            first = false;
            store.get('covers', item.id).then((cover) => cover ? null : thumbnail(blob).then((small) => small && onCover(small))).catch(() => {});
          }
          if (index === page) show();
        },
      });
      await done;
    }
    if (closed) return;
    ready = true;
    slider.max = String(total);
    slider.disabled = false;
    if (progress?.pages && progress.pages !== total) page = Math.min(page, total - 1);
    status(`${item.format.toUpperCase()} · ${total} ${total === 1 ? 'página' : 'páginas'}`);
    show();
  } catch (error) {
    if (closed || error?.name === 'AbortError') return;
    $('loading').hidden = false;
    overlay.querySelector('.library-reader-spinner').hidden = true;
    $('loading-progress').hidden = true;
    loading(error instanceof Error ? error.message : 'Não foi possível abrir esta HQ.');
    status('Erro ao abrir');
  }
}
