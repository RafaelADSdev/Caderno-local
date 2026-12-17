const symbols = {
  today: '<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 21v-7h6v7"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 2.5 2.5L16 9"/>',
  projects: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  events: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4M8 15h2m4 0h2"/>',
  finance: '<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h13a2 2 0 0 1 2 2v5a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7m18 6h-5a2 2 0 0 0 0 4h5m-5-2h.01"/>',
  habits: '<circle cx="12" cy="12" r="8"/><path d="M16 12a4 4 0 1 1-4-4m0 4 6-6m0 0V3m0 3h3"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 8v6m4-6v8m4-8v3"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  reminders: '<path d="M6 9a6 6 0 1 1 12 0c0 4 1 5 2 7H4c1-2 2-3 2-7m4 10a2 2 0 0 0 4 0"/>',
  home: '<path d="M3 11 12 4l9 7M5 10v10h14V10m-7 6v4"/>',
  baby: '<path d="M21 13a9 9 0 0 1-18 0 4 4 0 0 1 1-7 9 9 0 0 1 16 0 4 4 0 0 1 1 7Zm-12-1h.01m6 0h.01m-5 4a3 3 0 0 0 4 0m-1-13c2 2 1 4-1 4"/>',
  health: '<path d="M20.8 5.5a5 5 0 0 0-7 0L12 7.3l-1.8-1.8a5 5 0 0 0-7 7L12 21l8.8-8.5a5 5 0 0 0 0-7Z"/><path d="M4 12h4l2-3 3 6 2-3h5"/>',
  training: '<path d="m7 7 10 10M4 5l-1 1a2 2 0 0 0 0 3l2 2a2 2 0 0 0 3 0l3-3a2 2 0 0 0 0-3L9 3a2 2 0 0 0-3 0zm9 11 3-3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3l-3 3a2 2 0 0 1-3 0l-2-2a2 2 0 0 1 0-3Z"/>',
  studies: '<path d="m2 10 10-5 10 5-10 5zM6 12v5a10 10 0 0 0 12 0v-5m4-2v6"/>',
  reading: '<path d="M12 6c-2-2-5-3-9-2v15c4-1 7 0 9 2 2-2 5-3 9-2V4c-4-1-7 0-9 2Zm0 0v15"/>',
  comics: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 11h9V3m0 8v10m0-5h9"/>',
  media: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16m10-16v16M3 9h4m-4 6h4M17 9h4m-4 6h4"/>',
  notes: '<path d="M6 3h9l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 0v5h5M8 12h7m-7 4h7"/>',
  diary: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-13h5m-5 4h5M3 7h3m-3 5h3m-3 5h3"/>',
  news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4v5H7zm7 0h3m-3 4h3m-10 4h10"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-9 0v2"/>',
  clients: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m1-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 4 4v2"/>',
  invoices: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h8m-8 4h5"/>',
  review: '<path d="M3 11a9 9 0 1 1 3 8M3 4v7h7m-1 1 2 2 4-4"/>',
  focus: '<path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3"/>',
  analytics: '<path d="M4 4v16h16M8 15v-3m4 3V8m4 7V5"/>',
  files: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zm0 4h18"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>',
  settings: '<path d="m10 4 .5-1h3l.5 1v2a7 7 0 0 1 1.8 1l1.7-1 1.1.1 1.5 2.6-.6.9-1.7 1v2l1.7 1 .6.9-1.5 2.6-1.1.1-1.7-1a7 7 0 0 1-1.8 1v2l-.5 1h-3l-.5-1v-2a7 7 0 0 1-1.8-1l-1.7 1-1.1-.1-1.5-2.6.6-.9 1.7-1v-2l-1.7-1-.6-.9 1.5-2.6 1.1-.1 1.7 1a7 7 0 0 1 1.8-1z"/><circle cx="12" cy="11.5" r="2.5"/>',
  appearance: '<path d="M12 3a9 9 0 1 0 0 18h.6a1.5 1.5 0 0 0 1.4-2c-.5-1.1.1-2 1.3-2h2a3.7 3.7 0 0 0 3.7-3.7C21 7.6 17 3 12 3Z"/><path d="M7 12h.01M9 7.5h.01M14 7.5h.01M17 11h.01"/>',
  backup: '<path d="M12 3v11m-4-4 4 4 4-4M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  'manage-modules': '<path d="M4 6h16M4 12h16M4 18h16M9 4v4m6 2v4m-6 2v4"/>',
  catalog: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  more: '<circle cx="5" cy="12" r="1.25"/><circle cx="12" cy="12" r="1.25"/><circle cx="19" cy="12" r="1.25"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pin: '<path d="m15 4 5 5-2 2-1.5-.5L13 14v5l-2 2v-6l-4-4H2l2-2h4.5L12 5.5 11.5 4Z"/>',
};

const groups = [
  ['Núcleo', ['today', 'tasks', 'projects', 'board', 'work', 'events', 'reminders']],
  ['Vida', ['goals', 'habits', 'home', 'baby', 'health', 'training', 'finance', 'studies', 'reading', 'comics', 'media', 'notes', 'diary', 'news']],
  ['Trabalho', ['clients', 'invoices']],
  ['Insights', ['review', 'focus', 'analytics', 'files']],
  ['Sistema', ['account']],
];

const accents = {
  today: 'violet', tasks: 'blue', projects: 'violet', board: 'blue', events: 'rose', reminders: 'amber',
  goals: 'rose', habits: 'green', finance: 'green', notes: 'amber', home: 'amber', baby: 'rose',
  health: 'rose', training: 'green', studies: 'blue', reading: 'violet', comics: 'amber', media: 'rose', diary: 'violet',
  news: 'blue', work: 'blue', clients: 'green', invoices: 'amber', files: 'violet', review: 'violet',
  focus: 'amber', analytics: 'green', account: 'blue', appearance: 'rose', backup: 'green', 'manage-modules': 'violet',
};

const mobilePinned = ['today', 'tasks', 'projects', 'events'];
const pinned = [...mobilePinned, 'finance', 'habits'];
export const quickCreateActions = [
  ['tasks', 'Tarefa'], ['notes', 'Nota'], ['projects', 'Projeto'], ['habits', 'Hábito'],
  ['transactions', 'Lançamento', 'finance'], ['training', 'Treino'], ['diary', 'Diário'],
  ['events', 'Evento'], ['studies', 'Estudo'], ['focus', 'Foco'],
];
const staticLabels = {
  today: 'Início', account: 'Configurações', appearance: 'Aparência', backup: 'Backup',
  'manage-modules': 'Organizar módulos', modules: 'Módulos', catalog: 'Todos os módulos', add: 'Criar',
};

const fold = (value) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');

export function referenceModuleIcon(id) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${symbols[id] ?? symbols.notes}</svg>`;
}

function button(attributes, symbol, label, className = '') {
  return `<button type="button" ${attributes} class="${className}">${referenceModuleIcon(symbol)}<span>${label}</span></button>`;
}

export function createReferenceNavigation({ labels = {}, onNavigate, onCreate, onCustomize, hiddenQuickActions = [] }) {
  const root = document.createElement('div');
  const labelFor = (id) => staticLabels[id] ?? labels[id] ?? id;
  const createButton = onCreate ? `<button type="button" class="reference-nav-create" data-action="reference-add" aria-label="Criar" title="Criar" aria-expanded="false" aria-controls="reference-create-menu">${referenceModuleIcon('add')}${referenceModuleIcon('close')}<span>Criar</span></button>` : '';
  root.className = 'reference-navigation';
  root.hidden = true;
  root.innerHTML = `<header class="reference-toolbar">
    <span class="reference-breadcrumb"></span>
    <div class="reference-utility">
      <button type="button" class="reference-search" data-action="reference-catalog" aria-haspopup="dialog" aria-controls="reference-catalog" aria-expanded="false" aria-label="Buscar módulos">${referenceModuleIcon('search')}<span>Buscar...</span><kbd>Ctrl</kbd><kbd>K</kbd></button>
      <button type="button" class="reference-bell" data-action="reference-notifications" aria-label="Notificações" aria-expanded="false" aria-controls="reference-notifications">${referenceModuleIcon('reminders')}<span class="reference-bell-indicator" hidden></span></button>
      <button type="button" class="reference-account" data-view="account" aria-label="Configurações"><span>Ó</span></button>
    </div>
  </header>
  <nav class="reference-dock" aria-label="Atalhos da Órbita">
    ${pinned.map((id) => button(`data-view="${id}"${mobilePinned.includes(id) ? '' : ' data-desktop-shortcut'}`, id, '', 'reference-dock-button')).join('')}
    <button type="button" class="reference-dock-button reference-dock-catalog" data-action="reference-catalog" aria-label="Todos os módulos" title="Todos os módulos" aria-haspopup="dialog" aria-controls="reference-catalog" aria-expanded="false">${referenceModuleIcon('catalog')}${referenceModuleIcon('more')}<span>Todos os módulos</span></button>
    ${createButton}
  </nav>
  <div class="reference-catalog-overlay" hidden></div>
  <section class="reference-catalog" id="reference-catalog" role="dialog" aria-modal="true" aria-label="Todos os módulos" hidden>
    <button type="button" class="reference-catalog-handle" data-action="reference-close-catalog" aria-label="Fechar módulos" hidden><span aria-hidden="true"></span></button>
    <div class="reference-catalog-search">${referenceModuleIcon('search')}<input type="search" aria-label="Ir para um módulo" placeholder="Ir para..." autocomplete="off" spellcheck="false"><button type="button" class="reference-catalog-close" data-action="reference-close-catalog" aria-label="Fechar módulos" title="Fechar módulos">${referenceModuleIcon('close')}</button></div>
    <div class="reference-catalog-results"></div>
    <div class="reference-catalog-footer" hidden>${button('data-view="account"', 'settings', 'Configurações', 'reference-catalog-settings')}</div>
  </section>
  <section class="reference-create-menu" id="reference-create-menu" aria-label="Criação rápida" hidden>
    ${onCustomize ? button('data-action="reference-customize-create"', 'manage-modules', 'Personalizar atalhos', 'reference-create-customize') : ''}
    <div class="reference-create-actions">${quickCreateActions.map(([id, label, icon = id]) => button(`data-quick-create="${id}" aria-label="${label}" title="${label}"`, icon, label, 'reference-create-item')).join('')}</div>
    <p class="reference-create-empty" hidden>Nenhum atalho ativo.</p>
  </section>
  <section class="reference-notifications" id="reference-notifications" aria-label="Notificações" hidden>
    <h2>Notificações</h2><div class="reference-notification-list"></div>
    <button type="button" class="reference-reminders-link" data-view="reminders">Ver lembretes</button>
  </section>`;
  document.body.prepend(root);

  const toolbar = root.querySelector('.reference-toolbar');
  const dock = root.querySelector('.reference-dock');
  const catalog = root.querySelector('.reference-catalog');
  const handle = catalog.querySelector('.reference-catalog-handle');
  const catalogSearch = catalog.querySelector('.reference-catalog-search');
  const catalogFooter = catalog.querySelector('.reference-catalog-footer');
  const overlay = root.querySelector('.reference-catalog-overlay');
  const query = catalog.querySelector('input');
  const createMenu = root.querySelector('.reference-create-menu');
  const createItems = [...createMenu.querySelectorAll('[data-quick-create]')];
  const createEmpty = createMenu.querySelector('.reference-create-empty');
  const createTrigger = dock.querySelector('.reference-nav-create');
  const results = catalog.querySelector('.reference-catalog-results');
  const triggers = [...root.querySelectorAll('[data-action="reference-catalog"]')];
  const catalogButton = dock.querySelector('[data-action="reference-catalog"]');
  const catalogLabel = catalogButton.lastElementChild;
  const notices = root.querySelector('.reference-notifications');
  const noticesButton = root.querySelector('.reference-bell');
  const noticeList = root.querySelector('.reference-notification-list');
  const breadcrumb = root.querySelector('.reference-breadcrumb');
  const avatar = root.querySelector('.reference-account span');
  const dockItems = [...dock.querySelectorAll('[data-view]')];
  const mobile = matchMedia('(max-width: 580px)');
  const modules = new Set(groups.flatMap(([, ids]) => ids));
  const handlers = new AbortController();
  const listen = { signal: handlers.signal };
  const viewport = window.visualViewport;
  let excluded = new Set();
  let current = 'today';
  let homeCover;
  let toolbarFrame = 0;
  let inactiveElements = [];
  let returnFocus;
  let sheetDrag;
  let ignoreHandleClick = false;
  let createGesture;
  let ignoreCreateClick = false;

  for (const item of dockItems) {
    const label = labelFor(item.dataset.view);
    item.setAttribute('aria-label', label);
    item.title = label;
    item.lastElementChild.textContent = label;
  }
  const calendarLabel = root.querySelector('.reference-dock [data-view="events"] span');
  const updateCalendarLabel = () => { calendarLabel.textContent = mobile.matches ? 'Agenda' : labelFor('events'); };
  updateCalendarLabel();
  setQuickActions(hiddenQuickActions);

  function setQuickActions(hiddenActions) {
    const hidden = new Set(hiddenActions);
    for (const item of createItems) item.hidden = hidden.has(item.dataset.quickCreate);
    createEmpty.hidden = createItems.some((item) => !item.hidden);
  }

  function updateToolbarContrast() {
    toolbarFrame = 0;
    const cover = homeCover?.getBoundingClientRect();
    // The bottom of the wave already fades into the page's paper color.
    const overWave = cover && cover.bottom - cover.height * .45 > toolbar.getBoundingClientRect().bottom;
    root.toggleAttribute('data-over-cover', Boolean(overWave));
  }

  function queueToolbarContrast() {
    if (homeCover && !toolbarFrame) toolbarFrame = requestAnimationFrame(updateToolbarContrast);
  }

  function positionSearchCatalog() {
    const layoutHeight = document.documentElement.clientHeight;
    const keyboard = !catalog.hidden && root.dataset.catalogMode === 'search' && mobile.matches &&
      viewport && Math.abs(viewport.scale - 1) < .05 && layoutHeight - viewport.height > 80;
    catalog.toggleAttribute('data-keyboard', Boolean(keyboard));
    if (keyboard) {
      catalog.style.setProperty('--reference-keyboard-inset', `${Math.max(0, layoutHeight - viewport.height - viewport.offsetTop)}px`);
      catalog.style.setProperty('--reference-keyboard-height', `${viewport.height}px`);
    }
  }

  window.addEventListener('scroll', queueToolbarContrast, { passive: true, ...listen });
  window.addEventListener('resize', () => {
    queueToolbarContrast();
    positionSearchCatalog();
  }, listen);
  viewport?.addEventListener('resize', positionSearchCatalog, listen);
  viewport?.addEventListener('scroll', positionSearchCatalog, { passive: true, ...listen });

  function fillCatalog() {
    const isMore = root.dataset.catalogMode === 'more';
    const term = isMore ? '' : fold(query.value.trim());
    const fragment = document.createDocumentFragment();
    for (const [group, ids] of groups) {
      const filtered = ids.filter((id) => {
        if (excluded.has(id) || (isMore && (mobilePinned.includes(id) || id === 'account'))) return false;
        return fold(labelFor(id)).includes(term);
      });
      if (!filtered.length) continue;
      const section = document.createElement('section');
      const title = document.createElement('h2');
      title.textContent = group;
      const grid = document.createElement('div');
      grid.className = 'reference-catalog-grid';
      for (const id of filtered) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.dataset.view = id;
        tile.className = 'reference-catalog-tile';
        tile.innerHTML = `<span class="reference-tile-icon" data-accent="${accents[id]}">${referenceModuleIcon(id === 'account' ? 'settings' : id)}</span><span></span>`;
        tile.lastElementChild.textContent = labelFor(id);
        if (id === current) tile.setAttribute('aria-current', 'page');
        grid.append(tile);
      }
      section.append(title, grid);
      fragment.append(section);
    }
    if (!fragment.childElementCount) {
      const empty = document.createElement('p');
      empty.className = 'reference-catalog-empty';
      empty.setAttribute('role', 'status');
      empty.textContent = 'Nenhum módulo encontrado.';
      fragment.append(empty);
    }
    results.replaceChildren(fragment);
    results.scrollTop = 0;
  }

  function setNotices(open) {
    notices.hidden = !open;
    noticesButton.setAttribute('aria-expanded', String(open));
  }

  function updateCatalogTrigger() {
    const displayCurrent = catalog.hidden && !(mobile.matches ? mobilePinned : pinned).includes(current);
    catalogButton.toggleAttribute('data-current-module', displayCurrent);
    catalogLabel.textContent = displayCurrent ? labelFor(current) : staticLabels.catalog;
  }

  function lockBackground(extra) {
    const page = Array.from(document.body.children).filter((node) => node.matches('main, .workspace, .skip-link'));
    inactiveElements = [toolbar, ...extra, ...page].filter((node) => !node.inert);
    for (const node of inactiveElements) node.inert = true;
  }

  function releaseBackground(restoreFocus) {
    overlay.hidden = true;
    for (const node of inactiveElements) node.inert = false;
    inactiveElements = [];
    if (restoreFocus && returnFocus instanceof HTMLElement && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = undefined;
  }

  function openCatalog({ focusSearch = !mobile.matches, trigger = document.activeElement } = {}) {
    if (root.hidden || !catalog.hidden) return;
    closeCreateMenu(false);
    returnFocus = trigger;
    setNotices(false);
    lockBackground([dock]);
    const isMore = mobile.matches && !focusSearch;
    root.dataset.catalogMode = isMore ? 'more' : 'search';
    handle.hidden = !isMore;
    catalogSearch.hidden = isMore;
    catalogFooter.hidden = !isMore;
    ignoreHandleClick = false;
    query.value = '';
    fillCatalog();
    overlay.hidden = false;
    catalog.hidden = false;
    for (const trigger of triggers) trigger.setAttribute('aria-expanded', 'true');
    updateCatalogTrigger();
    (isMore ? handle : query).focus({ preventScroll: true });
    positionSearchCatalog();
  }

  function closeCatalog(restoreFocus = true) {
    if (catalog.hidden) return;
    catalog.hidden = true;
    catalog.removeAttribute('data-keyboard');
    resetSheetDrag();
    delete root.dataset.catalogMode;
    for (const trigger of triggers) trigger.setAttribute('aria-expanded', 'false');
    updateCatalogTrigger();
    releaseBackground(restoreFocus);
  }

  function openCreateMenu() {
    closeCatalog(false);
    setNotices(false);
    returnFocus = createTrigger;
    lockBackground([...dockItems, catalogButton]);
    overlay.hidden = false;
    createMenu.hidden = false;
    createTrigger.setAttribute('aria-expanded', 'true');
    createTrigger.setAttribute('aria-label', 'Fechar criação rápida');
    root.setAttribute('data-create-open', '');
    createTrigger.focus({ preventScroll: true });
  }

  function closeCreateMenu(restoreFocus = true) {
    resetCreateGesture();
    if (createMenu.hidden) return;
    createMenu.hidden = true;
    createTrigger.setAttribute('aria-expanded', 'false');
    createTrigger.setAttribute('aria-label', 'Criar');
    root.removeAttribute('data-create-open');
    releaseBackground(restoreFocus);
  }

  function runQuickAction(collection) {
    if (createMenu.hidden) return;
    closeCreateMenu(false);
    if (collection === 'focus') onNavigate('focus');
    else onCreate(collection);
  }

  function dismissOverlays() {
    if (!catalog.hidden) {
      closeCatalog();
      return true;
    }
    if (!createMenu.hidden) {
      closeCreateMenu();
      return true;
    }
    if (notices.hidden) return false;
    setNotices(false);
    noticesButton.focus({ preventScroll: true });
    return true;
  }

  function resetSheetDrag() {
    sheetDrag = undefined;
    catalog.removeAttribute('data-dragging');
    catalog.style.removeProperty('--reference-sheet-drag');
  }

  handle.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreHandleClick = false;
    sheetDrag = { pointer: event.pointerId, startY: event.clientY };
    catalog.setAttribute('data-dragging', '');
    handle.setPointerCapture(event.pointerId);
  }, listen);
  handle.addEventListener('pointermove', (event) => {
    if (sheetDrag?.pointer !== event.pointerId) return;
    const distance = Math.max(0, event.clientY - sheetDrag.startY);
    catalog.style.setProperty('--reference-sheet-drag', `${distance}px`);
    if (distance > 8) ignoreHandleClick = true;
  }, listen);
  handle.addEventListener('pointerup', (event) => {
    if (sheetDrag?.pointer !== event.pointerId) return;
    if (event.clientY - sheetDrag.startY >= 65) closeCatalog();
    else resetSheetDrag();
  }, listen);
  handle.addEventListener('lostpointercapture', resetSheetDrag, listen);

  function resetCreateGesture() {
    if (!createGesture) return;
    clearTimeout(createGesture.timer);
    createGesture.target?.removeAttribute('data-gesture-target');
    createGesture = undefined;
  }

  function createItemAt(event) {
    const item = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-quick-create]');
    return item && createMenu.contains(item) ? item : undefined;
  }

  createTrigger?.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreCreateClick = false;
    if (!mobile.matches || !createMenu.hidden) return;
    const { pointerId, clientX, clientY } = event;
    createTrigger.setPointerCapture(pointerId);
    createGesture = {
      pointerId, x: clientX, y: clientY,
      timer: setTimeout(() => {
        if (!createGesture || !mobile.matches || root.hidden) return;
        openCreateMenu();
        if (createGesture) createGesture.opened = true;
      }, 260),
    };
  }, listen);
  createTrigger?.addEventListener('pointermove', (event) => {
    if (createGesture?.pointerId !== event.pointerId) return;
    if (!createGesture.opened) {
      if (Math.hypot(event.clientX - createGesture.x, event.clientY - createGesture.y) > 12) {
        ignoreCreateClick = true;
        resetCreateGesture();
      }
      return;
    }
    const target = createItemAt(event);
    if (target === createGesture.target) return;
    createGesture.target?.removeAttribute('data-gesture-target');
    target?.setAttribute('data-gesture-target', '');
    createGesture.target = target;
  }, listen);
  createTrigger?.addEventListener('pointerup', (event) => {
    if (createGesture?.pointerId !== event.pointerId) return;
    const opened = createGesture.opened;
    const target = opened ? createItemAt(event) : undefined;
    resetCreateGesture();
    if (!opened) return;
    ignoreCreateClick = true;
    if (target) runQuickAction(target.dataset.quickCreate);
  }, listen);
  createTrigger?.addEventListener('pointercancel', resetCreateGesture, listen);
  createTrigger?.addEventListener('lostpointercapture', resetCreateGesture, listen);
  createTrigger?.addEventListener('contextmenu', (event) => {
    if (mobile.matches) event.preventDefault();
  }, listen);

  function showNoticeList(notifications) {
    const fragment = document.createDocumentFragment();
    for (const { title, description, view } of notifications) {
      const hasView = modules.has(view);
      const row = document.createElement(hasView ? 'button' : 'div');
      row.className = 'reference-notification';
      if (hasView) {
        row.type = 'button';
        row.dataset.view = view;
      }
      const headline = document.createElement('strong');
      headline.textContent = title;
      row.append(headline);
      if (description) {
        const details = document.createElement('small');
        details.textContent = description;
        row.append(details);
      }
      fragment.append(row);
    }
    if (!fragment.childElementCount) {
      const empty = document.createElement('p');
      empty.textContent = 'Nenhuma notificação por aqui.';
      fragment.append(empty);
    }
    noticeList.replaceChildren(fragment);
    root.querySelector('.reference-bell-indicator').hidden = !notifications.length;
  }

  root.addEventListener('click', (event) => {
    if (event.target === overlay) dismissOverlays();
    const target = event.target.closest('button');
    if (!target) return;
    const { view, action, quickCreate } = target.dataset;
    if (quickCreate && !target.hidden) {
      runQuickAction(quickCreate);
      return;
    }
    if (action === 'reference-customize-create') {
      closeCreateMenu(false);
      onCustomize?.();
      return;
    }
    if (view) {
      event.stopPropagation();
      closeCatalog(false);
      closeCreateMenu(false);
      setNotices(false);
      onNavigate(view);
    }
    if (action === 'reference-catalog') openCatalog({
      focusSearch: target !== catalogButton || !mobile.matches,
      trigger: target,
    });
    if (action === 'reference-close-catalog') {
      if (target !== handle || !ignoreHandleClick || event.detail === 0) closeCatalog();
      ignoreHandleClick = false;
    }
    if (action === 'reference-notifications') setNotices(notices.hidden);
    if (action === 'reference-add') {
      if (ignoreCreateClick && event.detail > 0) {
        ignoreCreateClick = false;
        return;
      }
      if (!mobile.matches) {
        setNotices(false);
        onCreate();
      } else if (createMenu.hidden) openCreateMenu();
      else closeCreateMenu();
    }
  }, listen);

  query.addEventListener('input', fillCatalog, listen);
  mobile.addEventListener('change', () => {
    updateCalendarLabel();
    updateCatalogTrigger();
    if (mobile.matches) return;
    if (root.dataset.catalogMode === 'more') closeCatalog();
    closeCreateMenu();
  }, listen);
  document.addEventListener('click', (event) => {
    if (!notices.hidden && !notices.contains(event.target) && !noticesButton.contains(event.target)) setNotices(false);
  }, listen);
  document.addEventListener('keydown', (event) => {
    if (root.hidden || event.defaultPrevented) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !document.querySelector('dialog[open]')) {
      event.preventDefault();
      openCatalog({ focusSearch: true });
    }
    if (event.key === 'Escape' && dismissOverlays()) {
      event.preventDefault();
      return;
    }
    if (catalog.hidden && createMenu.hidden) return;
    if (!catalog.hidden && (event.key === 'Enter' || event.key === 'ArrowDown') && event.target === query) {
      const first = results.querySelector('button');
      if (first) {
        event.preventDefault();
        if (event.key === 'Enter') first.click();
        else first.focus();
      }
    }
    if (event.key === 'Tab') {
      const focusables = catalog.hidden ? [createTrigger, ...Array.from(createMenu.querySelectorAll('button')).filter((node) => !node.hidden)]
        : Array.from(catalog.querySelectorAll('input, button')).filter((node) => node.getClientRects().length);
      const endpoints = [focusables[0], focusables[focusables.length - 1]];
      const endpoint = event.shiftKey ? 0 : 1;
      if (document.activeElement === endpoints[endpoint]) {
        event.preventDefault();
        endpoints[1 - endpoint].focus();
      }
    }
  }, listen);

  return {
    update(view, name, hiddenModules = [], { notifications = [] } = {}) {
      current = view;
      excluded = new Set(hiddenModules);
      root.hidden = view === 'welcome';
      root.dataset.current = view;
      homeCover = view === 'today' ? document.querySelector('.reference-home-cover') : undefined;
      if (toolbarFrame) cancelAnimationFrame(toolbarFrame);
      updateToolbarContrast();
      const initials = name?.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase('pt-BR');
      avatar.textContent = initials || 'Ó';
      breadcrumb.textContent = labelFor(view);
      for (const item of dockItems) {
        if (item.dataset.view === view) item.setAttribute('aria-current', 'page');
        else item.removeAttribute('aria-current');
      }
      updateCatalogTrigger();
      showNoticeList(notifications);
      if (root.hidden) {
        closeCatalog(false);
        closeCreateMenu(false);
        setNotices(false);
      } else if (!catalog.hidden) fillCatalog();
    },
    setQuickActions,
    updateNotifications: showNoticeList,
    openCatalog,
    dismissOverlays,
    destroy() {
      closeCatalog(false);
      closeCreateMenu(false);
      handlers.abort();
      if (toolbarFrame) cancelAnimationFrame(toolbarFrame);
      root.remove();
    },
  };
}
