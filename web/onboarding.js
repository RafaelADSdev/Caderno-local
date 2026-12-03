const flow = [
  ['segura', 'aqui.'], ['Sua vida está', 'espalhada.'], ['Aqui ela vira', 'uma só.'], ['Ligue os', 'pontos.'],
  ['O que não pode', 'esquecer?'], ['Já vai estar', 'no app.'], ['E o sonho', 'grande?'], ['Olha sua', 'meta.'],
  ['Trabalha com', 'clientes?'], ['Cuida do', 'corpo?'], ['Está', 'estudando?'], ['Quer controlar a', 'grana?'],
  ['Seu', 'CADERNO'], ['Essa cor é', 'sua.'], ['Escolha o', 'clima.'], ['Do seu', 'jeito.'],
  ['E ainda', 'tem mais.'], ['Gire a sua', 'moeda.'], ['Agora,', 'você.'], ['Pronto,', ''],
];

const suggested = [
  { ids: ['clients', 'invoices', 'projects', 'work'], icons: ['◇', '▤', '▱', '◷'], text: 'Seu trabalho, clientes e projetos no mesmo lugar.' },
  { ids: ['health', 'training', 'habits'], icons: ['♡', '✦', '◉'], text: 'Saúde, treino e hábitos no mesmo lugar.' },
  { ids: ['studies', 'reading', 'notes'], icons: ['▥', '▤', '▧'], text: 'Organize estudos, leituras e suas anotações.' },
  { ids: ['finance', 'invoices'], icons: ['▣', '▤'], text: 'Veja suas receitas, despesas e cobranças.' },
];

export const fonts = ['Geist', 'Inter', 'Manrope', 'Plus Jakarta', 'DM Sans', 'Atkinson', 'IBM Plex', 'Outfit', 'Lexend', 'Sistema'];
export const currencies = { BRL: 'Real brasileiro', USD: 'Dólar americano', EUR: 'Euro', GBP: 'Libra esterlina', ARS: 'Peso argentino', MXN: 'Peso mexicano', JPY: 'Iene japonês', CAD: 'Dólar canadense', CHF: 'Franco suíço', CLP: 'Peso chileno' };
export const climates = {
  system: ['Automático', '', null], dark: ['Escuro', 'dark', null], light: ['Claro', 'light', null], graphite: ['Grafite', 'dark', 0],
  aurora: ['Aurora', 'dark', -133], amber: ['Âmbar', 'dark', 80], forest: ['Floresta', 'dark', 158], wine: ['Vinho', 'dark', 59],
  paper: ['Papel', 'light', 73], mist: ['Névoa', 'light', 0], sage: ['Sálvia', 'light', 171], sand: ['Areia', 'light', 81],
  sky: ['Céu', 'light', -64], blush: ['Pétala', 'light', 48], lilac: ['Lavanda', 'light', -5], contrast: ['Alto contraste', 'light', -36],
  night: ['Noite', 'dark', 15], ocean: ['Oceano', 'dark', 63],
};
export function climateWaveShift(theme, customShift) { return climates[theme][2] ?? customShift; }
const legacyClimates = new Set(['night', 'ocean']);
export const referenceColors = [245, 195, 171, 139, 72, 25, 324];

const logo = '<img class="onboarding-logo" src="./icon.svg" alt="" width="136" height="136">';

const stepsWithAutomaticAdvance = { 1: 3300, 2: 2800, 16: 4200 };
const chapterEnds = [4, 13, 19, 20];
const chapterFor = (step) => chapterEnds.findIndex((end) => step < end);
const currencyCodes = Object.keys(currencies);
const carouselCurrencies = ['BRL', 'USD', 'EUR', 'GBP', 'JPY', 'CAD'];
const sections = { 4: 'task', 6: 'goal' };
const profileMeasures = [
  { id: 'height', label: 'Altura', min: 120, max: 230, value: 170, unit: 'cm', spokenUnit: 'centímetros' },
  { id: 'weight', label: 'Peso', min: 30, max: 200, value: 70, unit: 'kg', spokenUnit: 'quilogramas' },
  { id: 'target', label: 'Meta de peso', min: 30, max: 200, value: 70, unit: 'kg', spokenUnit: 'quilogramas' },
];
const rulerPixelsPerUnit = 8;
const bmiFormat = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const essentialModules = new Set(['tasks', 'events', 'habits', 'notes', 'goals']);
const moduleGlyphs = {
  tasks: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="m8 12 2.5 2.5L16 9"/>',
  projects: '<path d="M3 7V6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M8 11v5m4-5v6m4-6v3"/>',
  board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16M6 8v4m6-4v7m6-7v3"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12a18 18 0 0 0 18 0M12 12v3"/>',
  events: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h1m6 0h1"/>',
  reminders: '<path d="M18 9a6 6 0 0 0-12 0c0 5-2 7-2 7h16s-2-2-2-7m-8 11a2.3 2.3 0 0 0 4 0"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  habits: '<path d="m17 2 4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4m14-1v2a3 3 0 0 1-3 3H3"/>',
  home: '<path d="m3 11 9-7 9 7m-16-1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9m-9 10v-6h4v6"/>',
  baby: '<circle cx="12" cy="12" r="8"/><path d="M11 4c0 2 2 3 3 2M9 11h.01m6 0h.01m-6 4a4 4 0 0 0 6 0"/>',
  health: '<path d="M12 21 4 13a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z"/><path d="M6 12h3l2-3 2 6 2-3h3"/>',
  training: '<path d="m8 16 8-8m-9 5 4 4-3 3-4-4zm9-9 4 4-3 3-4-4zM3 18l3 3M18 3l3 3"/>',
  finance: '<path d="M20 8V6a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14a1 1 0 0 1 1 1v7a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V7m12 6h6v4h-6a2 2 0 0 1 0-4Z"/>',
  studies: '<path d="m2 10 10-5 10 5-10 5-10-5Zm4 2v5a10 10 0 0 0 12 0v-5m4-2v6"/>',
  reading: '<path d="M12 7a7 7 0 0 0-8-2v13a8 8 0 0 1 8 2 8 8 0 0 1 8-2V5a7 7 0 0 0-8 2v13"/>',
  comics: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 11h9V3m0 8v10m0-5h9"/>',
  media: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="m10 9 5 3-5 3Z"/>',
  notes: '<path d="M6 3h9l4 4v14H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm9 0v5h4M8 12h8m-8 4h5"/>',
  diary: '<rect x="6" y="3" width="13" height="18" rx="2"/><path d="M4 7h4m-4 5h4m-4 5h4m3-9h4m-4 4h4"/>',
  news: '<path d="M6 20a2 2 0 0 1-2-2V7h4m12 13H6a2 2 0 0 0 2-2V4h13v14a2 2 0 0 1-2 2ZM11 8h7m-7 4h7m-7 4h5"/>',
  clients: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-6a4 4 0 0 1 4 4v2M16 4a3 3 0 0 1 0 6"/>',
  invoices: '<path d="M5 3l2 1 2-1 3 1 3-1 2 1 2-1v18l-2-1-2 1-3-1-3 1-2-1-2 1Z"/><path d="M9 9h6m-6 4h6m-6 4h3"/>',
  review: '<path d="M4 10a8 8 0 1 1 1 7M4 5v5h5m3-3v5l3 2"/>',
  focus: '<circle cx="12" cy="14" r="7"/><path d="M9 3h6m-3 0v4m0 3v4l2 2m4-9 2 2"/>',
  analytics: '<path d="M4 4v16h16M9 16v-4m5 4V8m5 8V5"/>',
  files: '<path d="M3 7V6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M8 13h8"/>',
};
function moduleIcon(key) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${moduleGlyphs[key]}</svg>`;
}
const mapPoints = [
  { module: 'goals', x: 22, y: 13 }, { module: 'projects', x: 76, y: 33 },
  { module: 'clients', x: 24, y: 60 }, { module: 'invoices', x: 76, y: 85 },
];
const mapCaptions = [
  'Arraste de um módulo até o próximo. No Caderno, tudo conversa.',
  'Cada meta fica ligada aos projetos que levam até ela.',
  'O projeto do cliente fica junto do contato.',
  'Cada cliente guarda os próprios projetos e cobranças.',
];

export function mountOnboarding(shell, options) {
  const { html, moduleLabels, moduleGroups, finish, firstName, parseTask, openAccount } = options;
  let step = 0;
  let timer;
  let hold;
  let submitting = false;
  let turning = false;
  let currencyCarousel;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = { ...options.preferences, hiddenModules: new Set(options.preferences.hiddenModules) };
  const draft = { task: '', goal: '', profile: null };
  shell.innerHTML = `<chromatic-wave class="onboarding-background" aria-hidden="true" autoplay shift="${prefs.shift}"></chromatic-wave>
    <div class="onboarding-progress" role="progressbar" aria-label="Progresso das boas-vindas" aria-valuemin="1" aria-valuemax="${flow.length}"></div>
    <div class="onboarding-tools">${openAccount ? '<button type="button" data-welcome="account">Entrar na conta</button>' : ''}<button type="button" data-welcome="exit">Sair</button></div>
    <div class="onboarding-stage"></div><div class="onboarding-iris" aria-hidden="true" hidden>${logo}</div>`;
  const background = shell.querySelector('chromatic-wave');
  const stage = shell.querySelector('.onboarding-stage');
  const progress = shell.querySelector('.onboarding-progress');
  const iris = shell.querySelector('.onboarding-iris');
  const allModules = moduleGroups.flatMap(([, modules]) => modules);
  progress.innerHTML = chapterEnds.map(() => '<i></i>').join('');

  function primary(label = 'Continuar') {
    return `<button type="button" class="onboarding-primary" data-welcome="next">${label}<span aria-hidden="true">→</span></button>`;
  }
  function secondary(label = 'Pular') {
    return `<button type="button" class="onboarding-link" data-welcome="skip">${label}</button>`;
  }
  function description(text) { return `<p class="onboarding-description">${text}</p>`; }
  function heading() {
    const [start, end] = flow[step];
    const words = (step === 0 ? `${firstName}, ${start}` : start).split(' ');
    return `<h1 tabindex="-1">${words.map((word) => `<span>${html(word)}</span>`).join(' ')} <mark>${end || `${html(firstName)}!`}</mark></h1>`;
  }
  function holdButton(label, duration) {
    return `<button type="button" class="onboarding-hold" data-welcome="hold" data-hold-duration="${duration}" aria-label="${label}">${logo}<svg class="onboarding-hold-ring" viewBox="0 0 158 158" aria-hidden="true"><circle class="onboarding-hold-track" cx="79" cy="79" r="74"/><circle class="onboarding-hold-progress" cx="79" cy="79" r="74" pathLength="100" stroke-dashoffset="100"/></svg></button>`;
  }
  function card(title, text, extra = '') {
    return `<div class="onboarding-preview-card"><strong>${title}</strong><div class="onboarding-preview-row">${text}${extra}</div></div>`;
  }
  function choices(labels, action, current) {
    return `<div class="onboarding-pills">${labels.map(([key, label]) => `<button type="button" data-welcome="${action}" data-choice="${key}" aria-pressed="${key === current}">${label}</button>`).join('')}</div>`;
  }
  function capture(kind) {
    const task = kind === 'task';
    return description(task ? 'Escreva como você fala. Se tiver data e hora, elas já entram.' : 'Escolha um objetivo que você quer alcançar.') +
      `<form class="onboarding-capture" data-field="${kind}"><input aria-label="${task ? 'Primeira tarefa' : 'Primeira meta'}" maxlength="160" placeholder="${task ? 'Ex. Pagar a conta amanhã 8h' : 'Ex. Ler 12 livros'}" required value="${html(draft[kind])}"><button aria-label="${task ? 'Criar tarefa' : 'Criar meta'}" type="submit">→</button></form>${secondary()}`;
  }
  function pointMap() {
    return `<div class="onboarding-map"><svg class="onboarding-connections" aria-hidden="true"></svg>
      ${mapPoints.map(({ module }, index) => `<button type="button" data-point="${index}">${moduleIcon(module)}${html(moduleLabels[module])}</button>`).join('')}</div>`;
  }

  function mountPointMap() {
    const map = stage.querySelector('.onboarding-map');
    const drawing = map.querySelector('.onboarding-connections');
    const buttons = [...map.querySelectorAll('[data-point]')];
    const caption = stage.querySelector('.onboarding-description');
    let connected = 0;
    let drag;
    for (const [index, button] of buttons.entries()) {
      button.style.setProperty('--x', `${mapPoints[index].x}%`);
      button.style.setProperty('--y', `${mapPoints[index].y}%`);
    }

    function updatePoints() {
      const next = buttons[connected + 1];
      for (const [index, button] of buttons.entries()) {
        const current = Boolean(next) && index === connected;
        button.dataset.state = current ? 'current' : index <= connected ? 'linked' : button === next ? 'next' : 'waiting';
        button.tabIndex = button === next ? 0 : -1;
        button.setAttribute('aria-disabled', String(!current && button !== next));
        if (current) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
        button.setAttribute('aria-label', `${button === next ? 'Ligar ' : ''}${button.textContent}`);
      }
      caption.textContent = mapCaptions[connected];
    }

    function lineFrom(point, type) {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.classList.add(type);
      line.setAttribute('x1', `${point.x}%`);
      line.setAttribute('y1', `${point.y}%`);
      drawing.append(line);
      return line;
    }

    function connectNext() {
      const line = lineFrom(mapPoints[connected], 'onboarding-connection');
      const target = mapPoints[++connected];
      line.setAttribute('x2', `${target.x}%`);
      line.setAttribute('y2', `${target.y}%`);
      updatePoints();
      const next = buttons[connected + 1];
      if (next) next.focus({ preventScroll: true });
      else {
        caption.insertAdjacentHTML('afterend', primary());
        stage.querySelector('[data-welcome="next"]').focus({ preventScroll: true });
      }
    }

    function drawLineToPointer(event) {
      const bounds = drawing.getBoundingClientRect();
      drag.line.setAttribute('x2', String(event.clientX - bounds.left));
      drag.line.setAttribute('y2', String(event.clientY - bounds.top));
    }

    map.addEventListener('pointerdown', (event) => {
      if (turning || drag || !buttons[connected + 1] || !event.isPrimary || event.button !== 0 || event.target.closest('[data-point]') !== buttons[connected]) return;
      event.preventDefault();
      map.setPointerCapture(event.pointerId);
      drag = { pointer: event.pointerId, line: lineFrom(mapPoints[connected], 'onboarding-connection-preview') };
      map.classList.add('is-connecting');
      drawLineToPointer(event);
    });
    map.addEventListener('pointermove', (event) => {
      if (drag?.pointer === event.pointerId) drawLineToPointer(event);
    });
    function clearDrag(event) {
      if (drag?.pointer !== event.pointerId) return false;
      drag.line.remove();
      drag = undefined;
      map.classList.remove('is-connecting');
      return true;
    }
    map.addEventListener('pointerup', (event) => {
      if (!clearDrag(event)) return;
      const bounds = buttons[connected + 1].getBoundingClientRect();
      if (Math.hypot(event.clientX - (bounds.left + bounds.width / 2), event.clientY - (bounds.top + bounds.height / 2)) < 62) connectNext();
    });
    map.addEventListener('pointercancel', clearDrag);
    map.addEventListener('lostpointercapture', clearDrag);
    map.addEventListener('click', (event) => {
      if (!turning && !drag && event.target.closest('[data-point]') === buttons[connected + 1]) connectNext();
    });
    updatePoints();
  }
  function modules() {
    return `${description('Escolha o que quer ver no seu dia a dia.')}
      ${choices([['all', 'Tudo'], ['recommended', 'Só o essencial'], ['none', 'Limpar']], 'modules', modulePreset())}
      <div class="onboarding-modules" role="group" aria-label="Módulos do Caderno">${allModules.map((id) => `<button type="button" data-welcome="module" data-choice="${id}" aria-pressed="${!prefs.hiddenModules.has(id)}">${moduleIcon(id)}<span>${html(moduleLabels[id])}</span></button>`).join('')}</div>
      ${primary(moduleAction())}`;
  }
  function modulePreset() {
    if (prefs.hiddenModules.size === 0) return 'all';
    if (prefs.hiddenModules.size === allModules.length) return 'none';
    if (allModules.every((id) => prefs.hiddenModules.has(id) !== essentialModules.has(id))) return 'recommended';
    return '';
  }
  function moduleAction() {
    const count = allModules.length - prefs.hiddenModules.size;
    if (!count) return 'Continuar sem módulos';
    return count === 1 ? 'Quero este módulo' : `Quero esses ${count}`;
  }
  function updateModules(fromPointer) {
    const animate = fromPointer && !reduced.matches;
    let changed = 0;
    for (const button of stage.querySelectorAll('[data-welcome="module"]')) {
      const selected = !prefs.hiddenModules.has(button.dataset.choice);
      if (button.getAttribute('aria-pressed') === String(selected)) continue;
      button.setAttribute('aria-pressed', String(selected));
      const icon = button.querySelector('svg');
      for (const animation of icon.getAnimations()) animation.cancel();
      if (animate) {
        icon.animate(selected ? [
          { transform: 'scale(.82)', opacity: .65 },
          { transform: 'scale(1.13)', opacity: 1, offset: .62 },
          { transform: 'scale(1)', opacity: 1 },
        ] : [
          { transform: 'translateY(-3px) scale(.88)', opacity: .6 },
          { transform: 'none', opacity: 1 },
        ], { duration: 220, delay: Math.min(changed++ * 9, 108), easing: 'cubic-bezier(.2, .75, .28, 1)' });
      }
    }
    const preset = modulePreset();
    for (const button of stage.querySelectorAll('[data-welcome="modules"]')) {
      button.setAttribute('aria-pressed', String(button.dataset.choice === preset));
    }
    stage.querySelector('[data-welcome="next"]').firstChild.nodeValue = moduleAction();
  }
  function color() {
    return `<label class="sr-only" for="onboarding-hue">Cor do fundo</label><input class="onboarding-hue" id="onboarding-hue" type="range" min="0" max="360" value="${(prefs.shift + 245 + 360) % 360}">
      <div class="onboarding-swatches">${referenceColors.map((hue, index) => `<button type="button" data-welcome="hue" data-choice="${hue}" data-swatch="${index}" aria-label="${['Violeta', 'Azul', 'Turquesa', 'Verde', 'Amarelo', 'Coral', 'Rosa'][index]}"></button>`).join('')}</div>${primary('Ficou boa')}`;
  }
  function climate() {
    const choices = Object.entries(climates).filter(([key]) => !legacyClimates.has(key) || key === prefs.climate);
    return `${description(climateCaption())}
      <div class="onboarding-climates" role="group" aria-label="Temas do Caderno">${choices.map(([key, [label]]) => `<button type="button" data-welcome="climate" data-choice="${key}" data-climate="${climatePalette(key)}" aria-pressed="${key === prefs.climate}"><i></i><i></i><span>${label}</span></button>`).join('')}</div>${primary()}`;
  }
  function climateCaption() { return `${climates[prefs.climate][0]}. O app inteiro muda junto.`; }
  function climatePalette(key) {
    return key === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : key;
  }

  function climatePreview() {
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
    const count = allModules.length - prefs.hiddenModules.size;
    const task = draft.task ? parseTask(draft.task) : null;
    let schedule = '';
    if (task?.due) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const date = new Date(`${task.due}T12:00:00`).toLocaleDateString('pt-BR');
      const day = date === new Date().toLocaleDateString('pt-BR') ? 'Hoje' : date === tomorrow.toLocaleDateString('pt-BR') ? 'Amanhã' : date;
      schedule = [day, task.time].filter(Boolean).join(' · ');
    } else if (task?.time) schedule = task.time;
    const goalTarget = draft.goal.match(/\b\d+\s+\S+/)?.[0] ?? '';
    return `<section class="onboarding-climate-preview" data-climate="${climatePalette(prefs.climate)}" aria-label="Prévia do início">
      <header><strong>${greeting}, ${html(firstName)}</strong><small>${count} ${count === 1 ? 'módulo' : 'módulos'}</small></header>
      ${task ? `<div class="onboarding-climate-section"><small>Hoje e próximos dias</small><div class="onboarding-climate-task"><button type="button" data-welcome="preview-task" aria-pressed="false" aria-label="Marcar tarefa na prévia"></button><div><strong>${html(task.title)}</strong>
      <div class="onboarding-climate-meta">${schedule ? `<span>${moduleIcon('events')} ${html(schedule)}</span>` : ''}${task.priority !== 'Normal' ? `<span class="onboarding-preview-priority">${html(task.priority)}</span>` : ''}${task.tag ? `<span>#${html(task.tag)}</span>` : ''}</div></div></div></div>` : ''}
      ${draft.goal ? `<div class="onboarding-climate-section"><small>Sua meta</small><div class="onboarding-climate-goal"><div class="onboarding-climate-goal-content"><span class="onboarding-climate-ring">0%</span><div><strong>${html(draft.goal)}</strong>${goalTarget ? `<small>${html(goalTarget)}</small>` : ''}<small>0% concluído</small></div></div>
      <div class="onboarding-climate-meta onboarding-climate-goal-footer"><span>${moduleIcon('projects')} 0 projetos</span><span>${moduleIcon('tasks')} 0 tarefas</span><span>${moduleIcon('habits')} 0 hábitos</span></div></div></div>` : ''}
      <div class="onboarding-climate-capture" aria-hidden="true"><span>+</span> Captura rápida</div>
    </section>`;
  }

  function mountClimateStrip() {
    const strip = stage.querySelector('.onboarding-climates');
    const selected = strip.querySelector('[aria-pressed="true"]');
    if (selected.offsetLeft + selected.offsetWidth > strip.clientWidth) strip.scrollLeft = selected.offsetLeft;
    let drag;
    let cancelClick = false;
    strip.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button === 0) drag = { x: event.clientX, left: strip.scrollLeft, pointer: event.pointerId, moved: false };
    });
    strip.addEventListener('pointermove', (event) => {
      if (drag?.pointer !== event.pointerId) return;
      const distance = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(distance) < 6) return;
        strip.setPointerCapture(event.pointerId);
        strip.classList.add('is-dragging');
        drag.moved = true;
      }
      strip.scrollLeft = drag.left - distance;
    });
    function stopDrag(event) {
      if (drag?.pointer !== event.pointerId) return;
      if (drag.moved) {
        cancelClick = true;
        setTimeout(() => { cancelClick = false; }, 0);
      }
      drag = undefined;
      strip.classList.remove('is-dragging');
    }
    strip.addEventListener('pointerup', stopDrag);
    strip.addEventListener('pointercancel', stopDrag);
    strip.addEventListener('lostpointercapture', stopDrag);
    strip.addEventListener('pointerleave', (event) => { if (!drag?.moved) stopDrag(event); });
    strip.addEventListener('click', (event) => { if (cancelClick) event.stopPropagation(); }, true);
    strip.addEventListener('wheel', (event) => {
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const left = strip.scrollLeft;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1;
      strip.scrollLeft += event.deltaY * unit;
      if (strip.scrollLeft !== left) event.preventDefault();
    }, { passive: false });
  }
  function typography() {
    return `${choices(fonts.map((name, id) => [String(id), name]), 'font', String(prefs.font))}
      ${choices([['floating', 'Barra flutuante'], ['fixed', 'Menu lateral']], 'nav', prefs.nav)}${primary()}`;
  }
  function currency() {
    return `<label class="sr-only" for="onboarding-currency">Buscar moeda</label><input type="search" id="onboarding-currency" maxlength="40" placeholder="Buscar moeda ou código" autocomplete="off"><div class="onboarding-currency-search" hidden></div>${primary()}`;
  }
  function currencyTile(code) {
    const symbol = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: code }).formatToParts(1).find(({ type }) => type === 'currency').value;
    return `<button type="button" data-welcome="currency" data-choice="${code}" aria-label="${currencies[code]}" aria-pressed="false" tabindex="-1">${html(symbol)}</button>`;
  }
  function currencyAmounts(code) {
    const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: code });
    return [12480.9, -312.4, 2750].map((value) => formatter.format(value));
  }
  function currencyPreview() {
    const list = carouselCurrencies.includes(prefs.currency) ? carouselCurrencies : [...carouselCurrencies, prefs.currency];
    const [balance, grocery, payment] = currencyAmounts(prefs.currency);
    return `<div class="onboarding-currency"><div class="onboarding-coins" role="group" aria-label="Carrossel de moedas" tabindex="0">${list.map(currencyTile).join('')}</div>
      <p class="onboarding-currency-name" aria-live="polite">${currencies[prefs.currency]} · ${prefs.currency}</p>
      <div class="onboarding-currency-ledger"><dl><div><dt>Saldo do mês</dt><dd>${html(balance)}</dd></div><div><dt>Mercado</dt><dd>${html(grocery)}</dd></div><div><dt>Recebimento de cliente</dt><dd>${html(payment)}</dd></div></dl><small>Valores de exemplo</small></div></div>`;
  }
  function chooseCurrency(code) {
    if (!Object.hasOwn(currencies, code) || !currencyCarousel) return;
    currencyCarousel(code);
    stage.querySelector('.onboarding-currency-search').hidden = true;
  }
  function mountCurrencyCarousel() {
    const track = stage.querySelector('.onboarding-coins');
    const name = stage.querySelector('.onboarding-currency-name');
    const ledger = stage.querySelector('.onboarding-currency-ledger');
    const amounts = [...ledger.querySelectorAll('dd')];
    const coins = [...track.querySelectorAll('button')];
    let target = coins.findIndex((button) => button.dataset.choice === prefs.currency);
    let position = target;
    let displayed = prefs.currency;
    let frame = 0;
    let lastFrame;
    let drag;
    let preventClick = false;
    let ledgerAnimation;
    const limit = (value) => Math.max(0, Math.min(coins.length - 1, value));

    function updatePreview(code) {
      if (code === displayed) return;
      displayed = code;
      name.textContent = `${currencies[code]} · ${code}`;
      currencyAmounts(code).forEach((amount, index) => { amounts[index].textContent = amount; });
      if (!reduced.matches) {
        ledgerAnimation?.cancel();
        ledgerAnimation = ledger.animate([{ transform: 'rotateX(-9deg) translateY(4px)', opacity: .66 }, { transform: 'none', opacity: 1 }],
          { duration: 260, easing: 'cubic-bezier(.2,.7,.25,1)' });
      }
    }

    function draw() {
      const active = limit(Math.round(position));
      coins.forEach((button, index) => {
        const delta = index - position;
        const distance = Math.abs(delta);
        const visible = distance < 2.28;
        button.style.setProperty('--coin-offset', String(delta));
        button.style.setProperty('--coin-depth', `${-distance * 38}px`);
        button.style.setProperty('--coin-angle', `${Math.max(-70, Math.min(70, delta * -36))}deg`);
        button.style.setProperty('--coin-scale', String(Math.max(.51, 1 - distance * .22)));
        button.style.opacity = String(Math.max(0, 1 - distance * .42));
        button.style.zIndex = String(10 - Math.round(distance));
        button.toggleAttribute('data-out-of-view', !visible);
        button.setAttribute('aria-pressed', String(index === active));
        button.tabIndex = index === active ? 0 : -1;
      });
      updatePreview(coins[active].dataset.choice);
    }

    function tick(now) {
      frame = 0;
      if (!track.isConnected || drag?.moved) return;
      const duration = lastFrame === undefined ? 16 : now - lastFrame;
      lastFrame = now;
      position += (target - position) * (1 - Math.exp(-duration / 76));
      if (Math.abs(target - position) < .012) { position = target; lastFrame = undefined; }
      else frame = requestAnimationFrame(tick);
      draw();
    }

    function select(index) {
      target = limit(index);
      prefs.currency = coins[target].dataset.choice;
      if (reduced.matches) { position = target; draw(); }
      else if (!frame && position !== target) frame = requestAnimationFrame(tick);
    }

    track.addEventListener('pointerdown', (event) => {
      if (!drag && event.isPrimary && event.button === 0) drag = { id: event.pointerId, x: event.clientX, initial: position, moved: false };
    });
    track.addEventListener('pointermove', (event) => {
      if (drag?.id !== event.pointerId) return;
      const distance = event.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(distance) < 6) return;
        drag.moved = true;
        track.setPointerCapture(event.pointerId);
        track.classList.add('is-dragging');
        cancelAnimationFrame(frame);
        frame = 0;
        lastFrame = undefined;
      }
      const spacing = coins[0].offsetWidth * 1.12;
      position = Math.max(-.38, Math.min(coins.length - .62, drag.initial - distance / spacing));
      draw();
    });
    function finishDrag(event) {
      if (drag?.id !== event.pointerId) return;
      const moved = drag.moved;
      drag = undefined;
      if (!moved) return;
      track.classList.remove('is-dragging');
      preventClick = true;
      setTimeout(() => { preventClick = false; }, 0);
      select(Math.round(position));
    }
    track.addEventListener('pointerup', finishDrag);
    track.addEventListener('pointercancel', finishDrag);
    track.addEventListener('lostpointercapture', (event) => { if (event.target === track) finishDrag(event); });
    track.addEventListener('pointerleave', (event) => { if (!drag?.moved) finishDrag(event); });
    track.addEventListener('click', (event) => { if (preventClick) event.stopPropagation(); }, true);
    track.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      track.focus({ preventScroll: true });
      select(target + (event.key === 'ArrowRight' ? 1 : -1));
    });
    currencyCarousel = (code) => {
      let index = coins.findIndex((button) => button.dataset.choice === code);
      if (index < 0) {
        track.insertAdjacentHTML('beforeend', currencyTile(code));
        index = coins.push(track.lastElementChild) - 1;
        draw();
      }
      select(index);
    };
    draw();
  }
  function profile() {
    return `${description('Acompanhe seu IMC, seu peso e a distância até sua meta.')}
      <form class="onboarding-profile" data-field="profile" data-climate="${climatePalette(prefs.climate)}">
        <fieldset><legend class="sr-only">Sexo</legend><label><input class="sr-only" type="radio" name="sex" value="Masculino"><span>Masculino</span></label><label><input class="sr-only" type="radio" name="sex" value="Feminino"><span>Feminino</span></label></fieldset>
        <label class="onboarding-birth">Nascimento<input type="date" name="birth"></label>
        ${profileMeasures.map(({ id, label, min, max, value }) => `<div class="onboarding-measure"><div class="onboarding-measure-heading"><label for="onboarding-${id}">${label}</label><output for="onboarding-${id}" aria-live="off"></output></div>
        <div class="onboarding-ruler"><input class="sr-only" type="range" name="${id}" id="onboarding-${id}" min="${min}" max="${max}" value="${value}"><div class="onboarding-ruler-tape" aria-hidden="true"></div></div></div>`).join('')}
        <div class="onboarding-bmi"><span>IMC <output class="onboarding-bmi-value" for="onboarding-height onboarding-weight" aria-live="off"></output></span><output class="onboarding-goal-distance" for="onboarding-weight onboarding-target" aria-live="off"></output></div>
        <button type="submit" class="onboarding-primary">Continuar <span aria-hidden="true">→</span></button>
      </form>${secondary()}`;
  }

  function mountProfileRulers() {
    const form = stage.querySelector('.onboarding-profile');
    const bmi = form.querySelector('.onboarding-bmi-value');
    const remaining = form.querySelector('.onboarding-goal-distance');
    const { height, weight, target } = form.elements;

    function showSummary() {
      bmi.value = bmiFormat.format(weight.valueAsNumber / (height.valueAsNumber / 100) ** 2);
      const difference = Math.abs(weight.valueAsNumber - target.valueAsNumber);
      remaining.value = difference ? `${difference} kg até a meta` : 'Na meta de peso';
    }

    for (const { id, min, max, unit, spokenUnit } of profileMeasures) {
      const input = form.elements[id];
      const ruler = input.parentElement;
      const tape = ruler.querySelector('.onboarding-ruler-tape');
      const output = form.querySelector(`.onboarding-measure output[for="onboarding-${id}"]`);
      let drag;
      const moveTape = (value) => tape.style.setProperty('--ruler-offset', `${value * rulerPixelsPerUnit}px`);
      function showMeasure() {
        output.value = `${input.value} ${unit}`;
        input.setAttribute('aria-valuetext', `${input.value} ${spokenUnit}`);
        if (!drag) moveTape(input.valueAsNumber);
        showSummary();
      }
      input.addEventListener('input', showMeasure);
      ruler.addEventListener('pointerdown', (event) => {
        if (turning || drag || !event.isPrimary || event.button !== 0 || event.target === input) return;
        drag = { pointer: event.pointerId, x: event.clientX, value: input.valueAsNumber };
        ruler.setPointerCapture(event.pointerId);
        ruler.classList.add('is-dragging');
        input.focus({ preventScroll: true });
      });
      ruler.addEventListener('pointermove', (event) => {
        if (drag?.pointer !== event.pointerId) return;
        const value = Math.min(max, Math.max(min, drag.value + (drag.x - event.clientX) / rulerPixelsPerUnit));
        moveTape(value);
        const stepValue = Math.round(value);
        if (stepValue !== input.valueAsNumber) {
          input.valueAsNumber = stepValue;
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      function release(event) {
        if (drag?.pointer !== event.pointerId) return;
        drag = undefined;
        ruler.classList.remove('is-dragging');
        moveTape(input.valueAsNumber);
      }
      ruler.addEventListener('pointerup', release);
      ruler.addEventListener('pointercancel', release);
      ruler.addEventListener('lostpointercapture', release);
      showMeasure();
    }
  }
  function recap() {
    const summary = [
      ['Tarefa', draft.task], ['Meta', draft.goal], ['Módulos', `${allModules.length - prefs.hiddenModules.size} ativos`],
      ['Aparência', `${climates[prefs.climate][0]} · ${fonts[prefs.font]}`], ['Moeda', prefs.currency],
    ];
    return `<dl class="onboarding-recap">${summary.filter(([, value]) => value).map(([label, value]) => `<div><dt>${label}</dt><dd>${html(value)}</dd></div>`).join('')}</dl><div class="onboarding-recap-hold">${holdButton('Abrir o Início', 1200)}<p>Segure para abrir o Início</p></div>`;
  }

  function render({ focus = true } = {}) {
    clearTimeout(timer);
    let fields = '', preview = '';
    const centered = [12, 18, 19].includes(step);
    if (step === 0) {
      fields = description('Segure um instante para começar.');
      preview = holdButton('Começar a apresentação', 1400);
    } else if (step === 1) {
      preview = `<div class="onboarding-scatter" aria-hidden="true">${['Tarefas', 'Projetos', 'Estudos', 'Finanças', 'Hábitos', 'Treino', 'Agenda', 'Notas'].map((label, i) => `<span data-chip="${i}">${label}</span>`).join('')}</div>`;
    } else if (step === 2) {
      preview = `<div class="onboarding-converge">${logo}</div>`;
    } else if (step === 3) {
      fields = description(mapCaptions[0]);
      preview = pointMap();
    } else if (step === 4 || step === 6) {
      fields = capture(sections[step]);
      preview = step === 4 ? `<div class="onboarding-small-logo">${logo}</div>` : card('0%', 'O começo da sua meta');
    } else if (step === 5) {
      fields = description('Sua primeira tarefa já está no caderno.') + primary();
      preview = card('Tarefas', `○　${html(draft.task)}`);
    } else if (step === 7) {
      fields = description('Pronto para começar a acompanhar seu progresso.') + primary();
      preview = card('Metas', html(draft.goal), '<progress value="0" max="100"></progress>');
    } else if (step >= 8 && step <= 11) {
      const suggestion = suggested[step - 8];
      fields = description(suggestion.text) + `<div class="onboarding-yes-no"><button type="button" data-welcome="suggest" data-choice="no">Não</button><button type="button" class="onboarding-primary" data-welcome="suggest" data-choice="yes">Sim <span aria-hidden="true">→</span></button></div>`;
      preview = `<div class="onboarding-suggestions">${suggestion.ids.map((key, i) => `<div class="onboarding-preview-card"><span aria-hidden="true">${suggestion.icons[i]}</span> ${html(moduleLabels[key])}</div>`).join('')}</div>`;
    } else if (step === 12) fields = modules();
    else if (step === 13) { fields = color(); preview = logo; }
    else if (step === 14) { fields = climate(); preview = climatePreview(); background.shift = climateWaveShift(prefs.climate, prefs.shift); }
    else if (step === 15) { fields = typography(); preview = '<span class="onboarding-type">Aa</span>'; }
    else if (step === 16) {
      fields = description('Você pode continuar ajustando o caderno depois.');
      preview = `<div class="onboarding-suggestions">${[card('Capa do início', 'A cor que você escolheu'), card('Módulos', 'Mostre o que é útil no dia a dia'), card('Atalhos', 'Acesse suas áreas principais'), card('Aparência', 'Troque cores e temas')].join('')}</div>`;
    } else if (step === 17) { fields = currency(); preview = currencyPreview(); }
    else if (step === 18) fields = profile();
    else fields = recap();

    progress.setAttribute('aria-valuenow', String(step + 1));
    [...progress.children].forEach((part, index) => {
      const beginning = chapterEnds[index - 1] ?? 0;
      const length = chapterEnds[index] - beginning;
      part.style.setProperty('--chapter-fill', `${Math.min(1, Math.max(0, (step - beginning + 1) / length)) * 100}%`);
    });
    stage.dataset.step = String(step);
    if (step === 15) stage.dataset.font = String(prefs.font);
    else delete stage.dataset.font;
    stage.classList.toggle('onboarding-centered', centered);
    stage.innerHTML = `<div class="onboarding-text">${heading()}${fields}</div>${preview ? `<div class="onboarding-visual">${preview}</div>` : ''}`;
    if (step === 12) {
      stage.querySelectorAll('[data-welcome="module"]').forEach((button, index) => {
        button.style.setProperty('--module-enter-offset', `${index * 15}ms`);
      });
    }
    if (step === 3) mountPointMap();
    if (step === 14) mountClimateStrip();
    currencyCarousel = undefined;
    if (step === 17) mountCurrencyCarousel();
    if (step === 18) mountProfileRulers();
    if (focus) stage.querySelector('h1').focus({ preventScroll: true });
    if (stepsWithAutomaticAdvance[step]) {
      if (reduced.matches) stage.querySelector('.onboarding-text').insertAdjacentHTML('beforeend', primary());
      else timer = setTimeout(() => { if (shell.isConnected) advance(); }, stepsWithAutomaticAdvance[step]);
    }
  }

  function advance(amount = 1) {
    if (turning) return;
    const next = step + amount;
    if (next >= flow.length) return close();
    const show = () => { step = next; shell.scrollTop = 0; render(); };
    if (reduced.matches) return show();
    clearTimeout(timer);
    turning = true;
    const done = () => { turning = false; };
    if (chapterFor(step) !== chapterFor(next)) {
      iris.hidden = false;
      const closeIris = iris.animate([{ clipPath: 'circle(0 at 42% 50%)' }, { clipPath: 'circle(135% at 42% 50%)' }],
        { duration: 420, easing: 'cubic-bezier(.7,0,.3,1)', fill: 'forwards' });
      closeIris.finished.then(() => {
        if (!shell.isConnected) return;
        show();
        closeIris.cancel();
        const openIris = iris.animate([{ clipPath: 'circle(135% at 58% 50%)' }, { clipPath: 'circle(0 at 58% 50%)' }],
          { duration: 480, easing: 'cubic-bezier(.7,0,.3,1)' });
        return openIris.finished;
      }).catch(() => {}).finally(() => { iris.hidden = true; done(); });
      return;
    }
    const outgoing = stage.cloneNode(true);
    outgoing.classList.add('onboarding-outgoing');
    outgoing.inert = true;
    outgoing.setAttribute('aria-hidden', 'true');
    for (const element of outgoing.querySelectorAll('[id]')) element.removeAttribute('id');
    stage.before(outgoing);
    const timing = { duration: 560, easing: 'cubic-bezier(.45,.05,.2,1)' };
    outgoing.animate([
      { transform: 'perspective(1300px) rotateY(0)', opacity: 1, transformOrigin: '100% 50%' },
      { transform: 'perspective(1300px) rotateY(-90deg)', opacity: .35, transformOrigin: '100% 50%' },
    ], timing).finished.catch(() => {}).finally(() => outgoing.remove());
    show();
    stage.animate([
      { transform: 'perspective(1300px) rotateY(90deg)', opacity: .35, transformOrigin: '0% 50%' },
      { transform: 'perspective(1300px) rotateY(0)', opacity: 1, transformOrigin: '0% 50%' },
    ], timing).finished.catch(() => {}).finally(done);
  }
  async function close() {
    if (submitting) return;
    clearTimeout(timer);
    if (hold) cancelAnimationFrame(hold.frame);
    hold = undefined;
    submitting = true;
    try { await finish(draft, prefs); } finally { submitting = false; }
  }
  function drawHold(button, ring, value) {
    button.style.setProperty('--hold-progress', String(value));
    ring.setAttribute('stroke-dashoffset', String(100 * (1 - value)));
  }
  function tickHold(now) {
    if (!hold?.button.isConnected) { hold = undefined; return; }
    const gesture = hold;
    const elapsed = Math.max(0, now - gesture.updated);
    gesture.updated = now;
    gesture.value = Math.max(0, Math.min(1, gesture.value + (gesture.active ? elapsed / gesture.duration : -elapsed / 300)));
    drawHold(gesture.button, gesture.ring, gesture.value);
    if (gesture.value === 1) {
      hold = undefined;
      gesture.button.classList.remove('holding');
      advance();
    } else if (gesture.active || gesture.value > 0) gesture.frame = requestAnimationFrame(tickHold);
    else hold = undefined;
  }
  function startHold(button, source) {
    if (turning || submitting || hold?.active) return;
    if (hold) cancelAnimationFrame(hold.frame);
    const value = hold?.button === button ? hold.value : 0;
    hold = { button, source, value, active: true, updated: performance.now(), duration: Number(button.dataset.holdDuration), ring: button.querySelector('.onboarding-hold-progress'), frame: requestAnimationFrame(tickHold) };
    button.classList.add('holding');
  }
  function stopHold(source) {
    if (!hold?.active || hold.source !== source) return;
    hold.active = false;
    hold.updated = performance.now();
    hold.button.classList.remove('holding');
  }

  shell.addEventListener('pointerdown', (event) => {
    const button = event.target.closest('[data-welcome="hold"]');
    if (button && event.isPrimary && event.button === 0) {
      if (event.pointerType !== 'mouse') event.preventDefault();
      if (event.isTrusted) button.setPointerCapture(event.pointerId);
      startHold(button, event.pointerId);
    }
  });
  shell.addEventListener('pointerup', (event) => stopHold(event.pointerId));
  shell.addEventListener('pointercancel', (event) => stopHold(event.pointerId));
  shell.addEventListener('lostpointercapture', (event) => stopHold(event.pointerId));
  shell.addEventListener('contextmenu', (event) => {
    if (event.target.closest('[data-welcome="hold"]')) event.preventDefault();
  });
  shell.addEventListener('keydown', (event) => {
    const button = event.target.closest('[data-welcome="hold"]');
    if (!button || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) startHold(button, event.key);
  });
  shell.addEventListener('keyup', (event) => {
    if (!event.target.closest('[data-welcome="hold"]') || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    stopHold(event.key);
  });
  shell.addEventListener('focusout', (event) => {
    if (event.target === hold?.button && typeof hold.source === 'string') stopHold(hold.source);
  });
  shell.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-welcome]');
    if (!button || submitting) return;
    const { welcome, choice } = button.dataset;
    if (welcome === 'hold') {
      if (event.detail === 0 && !hold) startHold(button, 'ativação');
      return;
    }
    if (welcome === 'account') return openAccount?.();
    if (welcome === 'exit') return void close();
    if (welcome === 'next') return advance();
    if (welcome === 'skip') return advance(step === 4 || step === 6 ? 2 : 1);
    if (turning) return;
    if (welcome === 'currency') {
      chooseCurrency(choice);
      const track = button.closest('.onboarding-coins');
      if (track) track.focus({ preventScroll: true });
      else {
        const input = stage.querySelector('#onboarding-currency');
        input.value = '';
        input.focus({ preventScroll: true });
      }
    }
    if (welcome === 'suggest') {
      for (const key of suggested[step - 8].ids) {
        if (choice === 'yes') prefs.hiddenModules.delete(key);
        else prefs.hiddenModules.add(key);
      }
      advance();
    }
    if (welcome === 'module') {
      if (!prefs.hiddenModules.delete(choice)) prefs.hiddenModules.add(choice);
      updateModules(event.detail > 0);
    }
    if (welcome === 'modules') {
      prefs.hiddenModules = new Set(allModules.filter((id) => choice === 'none' || choice === 'recommended' && !essentialModules.has(id)));
      updateModules(event.detail > 0);
    }
    if (welcome === 'hue') {
      const slider = stage.querySelector('.onboarding-hue');
      slider.value = choice;
      background.shift = prefs.shift = Number(choice) - 245;
    }
    if (welcome === 'climate') {
      prefs.climate = choice;
      background.shift = climateWaveShift(choice, prefs.shift);
      stage.querySelector('.onboarding-climate-preview').dataset.climate = climatePalette(choice);
      stage.querySelector('.onboarding-description').textContent = climateCaption();
    }
    if (welcome === 'preview-task') button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    if (welcome === 'font') {
      prefs.font = Number(choice);
      stage.dataset.font = choice;
    }
    if (welcome === 'nav') prefs.nav = choice;
    if (['climate', 'font', 'nav'].includes(welcome)) {
      for (const control of stage.querySelectorAll(`[data-welcome="${welcome}"]`)) control.setAttribute('aria-pressed', String(control === button));
    }
  });
  shell.addEventListener('input', (event) => {
    const input = event.target;
    if (input.closest('.onboarding-capture')) input.setCustomValidity('');
    if (input.id === 'onboarding-hue') background.shift = prefs.shift = Number(input.value) - 245;
    if (input.id === 'onboarding-currency') {
      const query = input.value.trim().toLocaleLowerCase('pt-BR');
      const matches = currencyCodes.filter((code) => query && `${code} ${currencies[code]}`.toLocaleLowerCase('pt-BR').includes(query));
      const results = stage.querySelector('.onboarding-currency-search');
      results.hidden = !query;
      results.innerHTML = matches.length ? choices(matches.map((code) => [code, `${code} · ${currencies[code]}`]), 'currency', prefs.currency) : 'Nenhuma moeda encontrada.';
    }
  });
  shell.addEventListener('submit', (event) => {
    const form = event.target;
    if (!form.dataset.field) return;
    event.preventDefault();
    if (form.dataset.field === 'profile') {
      draft.profile = Object.fromEntries(new FormData(form));
      return advance();
    }
    const input = form.querySelector('input');
    const value = input.value.trim();
    if (!value || (form.dataset.field === 'task' && !parseTask(value).title)) {
      input.setCustomValidity('Escreva o que você quer registrar.');
      input.reportValidity();
      return;
    }
    draft[form.dataset.field] = value;
    advance();
  });
  render({ focus: false });
  return () => {
    if (turning || submitting) return;
    if (step === 0) {
      void close();
      return;
    }
    let previous = step - 1;
    while (stepsWithAutomaticAdvance[previous]) previous--;
    advance(previous - step);
  };
}
