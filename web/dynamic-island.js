const pad = (value) => String(Math.max(0, Math.floor(value))).padStart(2, '0');

const ISLAND_ICONS = {
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9.5 3h5"/>',
  workout: '<path d="M4 9v6m3-8v10m10-10v10m3-8v6M7 12h10"/>',
  pinned: '<path d="m15 4 5 5-2 2-1.5-.5L13 14v5l-2 2v-6l-4-4H2l2-2h4.5L12 5.5 11.5 4Z"/>',
  reminder: '<path d="M6 9a6 6 0 1 1 12 0c0 4 1 5 2 7H4c1-2 2-3 2-7m4 10a2 2 0 0 0 4 0"/>',
  event: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  summary: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12h8M12 8v8"/>',
  water: '<path d="M12 2.7 5.8 10.6a7.5 7.5 0 1 0 12.4 0Z"/>',
  play: '<polygon points="7 5 19 12 7 19 7 5"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  island: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10.5 6h3"/>',
  sound: '<path d="M11 5 6 9H3v6h3l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6"/>',
};

function islandSvg(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${ISLAND_ICONS[name] ?? ISLAND_ICONS.summary}</svg>`;
}

export function formatIslandClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function workoutElapsedSeconds(workout, now = Date.now()) {
  if (!workout?.active) return 0;
  const base = Math.max(0, Math.floor(Number(workout.accumulatedSeconds) || 0));
  if (!workout.running || !Number.isFinite(workout.startedAt)) return base;
  return base + Math.max(0, Math.floor((now - workout.startedAt) / 1000));
}

export function resolveIslandState({
  focus = {},
  workout = null,
  pinned = null,
  reminders = [],
  agenda = [],
  hydration = {},
  today = '',
  now = Date.now(),
} = {}) {
  const focusRunning = Number(focus?.deadline) > 0;
  const focusPaused = Boolean(focus?.paused);
  if (focusRunning || focusPaused) {
    const remaining = focusRunning
      ? Math.max(0, Math.ceil((focus.deadline - now) / 1000))
      : Math.max(0, Math.floor(Number(focus.seconds) || 0));
    const total = Math.max(60, (Number(focus.minutes) || 25) * 60);
    const progress = Math.min(total, Math.max(0, total - remaining));
    return {
      active: true,
      live: true,
      kind: 'focus',
      subkind: focusRunning ? 'running' : 'paused',
      badge: focusRunning ? 'EM FOCO' : 'FOCO PAUSADO',
      title: focus.title?.trim() || 'Sessão de foco',
      subtitle: focusRunning ? 'Temporizador ativo' : 'Sessão pausada',
      chip: formatIslandClock(remaining),
      clock: formatIslandClock(remaining),
      timerMode: focusRunning ? 'countdown' : 'none',
      whenMillis: focusRunning ? focus.deadline : 0,
      running: focusRunning,
      progress,
      maxProgress: total,
      progressRatio: progress / total,
      accent: 'violet',
      accentHex: '#7555bf',
      elapsedSeconds: progress,
      durationSeconds: total,
    };
  }

  if (workout?.active) {
    const elapsed = workoutElapsedSeconds(workout, now);
    const running = Boolean(workout.running);
    return {
      active: true,
      live: true,
      kind: 'workout',
      subkind: running ? 'running' : 'paused',
      badge: running ? 'TREINO AO VIVO' : 'TREINO PAUSADO',
      title: workout.category?.trim() || 'Treino livre',
      subtitle: running ? 'Cronômetro em andamento' : 'Treino pausado',
      chip: formatIslandClock(elapsed),
      clock: formatIslandClock(elapsed),
      timerMode: running ? 'stopwatch' : 'none',
      whenMillis: running ? now - elapsed * 1000 : 0,
      running,
      progress: 0,
      maxProgress: 0,
      progressRatio: 0,
      accent: 'green',
      accentHex: '#2f9468',
      elapsedSeconds: elapsed,
      durationSeconds: Math.max(3600, elapsed + 60),
    };
  }

  if (pinned?.id && pinned?.title) {
    return {
      active: true,
      live: true,
      kind: 'pinned',
      subkind: pinned.kind === 'habit' ? 'habit' : 'task',
      badge: 'FIXADO AGORA',
      title: pinned.title,
      subtitle: pinned.kind === 'task'
        ? `Tarefa fixada${pinned.time ? ` · ${pinned.time}` : ''}`
        : 'Hábito de hoje',
      chip: 'Agora',
      clock: '',
      timerMode: 'none',
      whenMillis: 0,
      running: false,
      progress: 0,
      maxProgress: 0,
      progressRatio: 0,
      accent: 'amber',
      accentHex: '#c67d22',
      pinnedKind: pinned.kind,
      pinnedId: pinned.id,
      elapsedSeconds: 0,
      durationSeconds: 0,
    };
  }

  if (reminders.length > 0) {
    const first = reminders[0];
    return {
      active: true,
      live: false,
      kind: 'ambient',
      subkind: 'reminder',
      badge: 'LEMBRETE ATIVO',
      title: first.title,
      subtitle: first.description || 'Lembrete pendente',
      chip: `${reminders.length} ${reminders.length === 1 ? 'aviso' : 'avisos'}`,
      clock: '',
      timerMode: 'none',
      whenMillis: 0,
      running: false,
      progress: 0,
      maxProgress: 0,
      progressRatio: 0,
      accent: 'rose',
      accentHex: '#c74c7d',
      reminderId: first.id,
      elapsedSeconds: 0,
      durationSeconds: 0,
    };
  }

  const stamp = new Date(now);
  const currentTime = `${pad(stamp.getHours())}:${pad(stamp.getMinutes())}`;
  const upcoming = agenda.find((item) =>
    (!item.date || !today || item.date === today)
    && typeof item.time === 'string' && /^\d{2}:\d{2}$/.test(item.time)
    && item.time >= currentTime && !item.done);
  if (upcoming) {
    return {
      active: true,
      live: false,
      kind: 'ambient',
      subkind: 'event',
      badge: 'A SEGUIR HOJE',
      title: upcoming.title,
      subtitle: `${upcoming.kind || 'Compromisso'} · ${upcoming.time}`,
      chip: upcoming.time,
      clock: '',
      timerMode: 'none',
      whenMillis: 0,
      running: false,
      progress: 0,
      maxProgress: 0,
      progressRatio: 0,
      accent: 'blue',
      accentHex: '#4379c7',
      elapsedSeconds: 0,
      durationSeconds: 0,
    };
  }

  const litersLabel = hydration.litersLabel || '0 L';
  const pendingTasks = hydration.pendingTasks ?? 0;
  const habitsDone = hydration.habitsDone ?? 0;
  const habitsTotal = hydration.habitsTotal ?? 0;
  return {
    active: true,
    live: false,
    kind: 'ambient',
    subkind: 'summary',
    badge: 'RESUMO RÁPIDO',
    title: 'Ilha do Caderno',
    subtitle: `${pendingTasks} ${pendingTasks === 1 ? 'tarefa' : 'tarefas'} · ${habitsDone}/${habitsTotal} hábitos`,
    chip: litersLabel,
    clock: '',
    timerMode: 'none',
    whenMillis: 0,
    running: false,
    progress: 0,
    maxProgress: 0,
    progressRatio: 0,
    accent: 'violet',
    accentHex: '#7555bf',
    elapsedSeconds: 0,
    durationSeconds: 0,
  };
}

export function buildAndroidIslandPayload(resolved, { expandFirst = false, allowAmbient = false } = {}) {
  if (!resolved?.active || (!resolved.live && !allowAmbient)) {
    return { active: false };
  }
  const actions = [];
  if (resolved.kind === 'focus') {
    actions.push({ id: 'focus-toggle', label: resolved.running ? 'Pausar' : 'Retomar' });
    actions.push({ id: 'focus-complete', label: 'Concluir' });
  } else if (resolved.kind === 'workout') {
    actions.push({ id: 'workout-toggle', label: resolved.running ? 'Pausar' : 'Retomar' });
    actions.push({ id: 'finish-workout', label: 'Finalizar' });
  } else if (resolved.kind === 'pinned') {
    actions.push({ id: 'complete-pinned', label: 'Concluir' });
    actions.push({ id: 'record-water', label: '+ Água' });
  } else if (resolved.subkind === 'reminder') {
    actions.push({ id: 'complete-reminder', label: 'Feito' });
    actions.push({ id: 'record-water', label: '+ Água' });
  } else {
    actions.push({ id: 'record-water', label: '+ Água' });
  }
  actions.push({ id: 'dismiss-island', label: 'Ocultar' });

  return {
    active: true,
    kind: resolved.kind,
    title: resolved.title,
    subtitle: resolved.subtitle,
    chip: resolved.chip,
    timerMode: resolved.timerMode,
    whenMillis: resolved.whenMillis,
    progress: resolved.progress,
    maxProgress: resolved.maxProgress,
    accentHex: resolved.accentHex,
    expandFirst,
    actions: actions.slice(0, 3),
  };
}

function createWavBlob(mode) {
  const sampleRate = 8000;
  const durationSec = 2;
  const totalSamples = sampleRate * durationSec;
  const dataSize = totalSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeString = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / sampleRate;
    let sample;
    if (mode === 'ambient') {
      // Exact integer cycle counts over 2 seconds eliminate loop boundary clicks.
      const triad = Math.sin(2 * Math.PI * 220 * t)
        + 0.65 * Math.sin(2 * Math.PI * 277.5 * t)
        + 0.45 * Math.sin(2 * Math.PI * 330 * t);
      const breath = 0.7 + 0.3 * Math.sin(2 * Math.PI * 0.5 * t);
      sample = Math.round(triad * breath * 680);
    } else {
      sample = Math.round(Math.sin(2 * Math.PI * 50 * t) * 2);
    }
    view.setInt16(44 + i * 2, Math.max(-32767, Math.min(32767, sample)), true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

function drawArtwork(resolved) {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#110d1b';
  ctx.fillRect(0, 0, 512, 512);

  const glow = ctx.createRadialGradient(256, 220, 20, 256, 256, 250);
  glow.addColorStop(0, `${resolved.accentHex}55`);
  glow.addColorStop(1, '#110d1b00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 512, 512);

  ctx.lineWidth = 22;
  ctx.strokeStyle = '#ffffff1f';
  ctx.beginPath();
  ctx.arc(256, 240, 146, 0, Math.PI * 2);
  ctx.stroke();

  const ratio = resolved.kind === 'focus'
    ? Math.max(0.06, resolved.progressRatio || 0)
    : resolved.live ? 0.72 : 0.35;
  ctx.lineCap = 'round';
  ctx.strokeStyle = resolved.accentHex || '#8b6ce0';
  ctx.beginPath();
  ctx.arc(256, 240, 146, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
  ctx.stroke();

  ctx.fillStyle = '#f8f6fc';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 68px system-ui, -apple-system, sans-serif';
  ctx.fillText(resolved.chip || 'Caderno', 256, 236);

  ctx.fillStyle = '#c8bedb';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(resolved.badge || 'CADERNO LOCAL', 256, 314);

  ctx.fillStyle = '#978cae';
  ctx.font = '600 18px system-ui, -apple-system, sans-serif';
  ctx.fillText('CADERNO LOCAL', 256, 446);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

export function createDynamicIsland(slot, callbacks = {}) {
  const androidBridge = typeof window !== 'undefined'
    && typeof window.CadernoAndroidIsland?.sync === 'function'
    ? window.CadernoAndroidIsland
    : null;
  const isAppleTouch = typeof navigator !== 'undefined'
    && (/iPhone|iPad|iPod/.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  slot.innerHTML = `<div class="caderno-island" data-accent="violet" data-live="false">
    <button type="button" class="caderno-island-pill" aria-expanded="false" aria-controls="caderno-island-panel">
      <span class="caderno-island-indicator" aria-hidden="true">
        <svg class="caderno-island-ring" viewBox="0 0 24 24"><circle class="caderno-island-ring-track" cx="12" cy="12" r="9"/><circle class="caderno-island-ring-fill" cx="12" cy="12" r="9"/></svg>
        <span class="caderno-island-glyph">${islandSvg('summary')}</span>
      </span>
      <span class="caderno-island-pill-copy">
        <strong class="caderno-island-pill-title">Ilha do Caderno</strong>
        <span class="caderno-island-pill-chip">0 L</span>
      </span>
    </button>
    <div class="caderno-island-backdrop" hidden></div>
    <section id="caderno-island-panel" class="caderno-island-card" role="dialog" aria-label="Ilha Dinâmica do Caderno" hidden>
      <header class="caderno-island-card-head">
        <span class="caderno-island-badge">RESUMO RÁPIDO</span>
        <button type="button" class="caderno-island-close" data-island-action="close" aria-label="Fechar Ilha">${islandSvg('close')}</button>
      </header>
      <div class="caderno-island-stage"></div>
      <div class="caderno-island-quick" role="group" aria-label="Ações rápidas"></div>
      <footer class="caderno-island-bridge" hidden></footer>
    </section>
  </div>`;

  const root = slot.querySelector('.caderno-island');
  const pill = root.querySelector('.caderno-island-pill');
  const glyph = root.querySelector('.caderno-island-glyph');
  const ringFill = root.querySelector('.caderno-island-ring-fill');
  const pillTitle = root.querySelector('.caderno-island-pill-title');
  const pillChip = root.querySelector('.caderno-island-pill-chip');
  const backdrop = root.querySelector('.caderno-island-backdrop');
  const panel = root.querySelector('.caderno-island-card');
  const badge = root.querySelector('.caderno-island-badge');
  const stage = root.querySelector('.caderno-island-stage');
  const quick = root.querySelector('.caderno-island-quick');
  const bridgeBar = root.querySelector('.caderno-island-bridge');

  const controller = new AbortController();
  const listen = { signal: controller.signal };

  let currentInput = {};
  let currentResolved = resolveIslandState({});
  let currentMode = 'always';
  let currentAudioMode = 'silent';
  let expanded = false;
  let celebrationText = '';
  let celebrationTimer = 0;
  let androidAmbientPinned = false;
  let androidDismissedSignature = '';
  let lastAndroidSignature = '';
  let lastMediaSignature = '';
  let iosProjectionManual = false;
  let audioEl = null;
  let audioUrlMode = '';
  let audioObjectUrl = '';

  const ringCircumference = 2 * Math.PI * 9;
  ringFill.style.strokeDasharray = `${ringCircumference}`;
  ringFill.style.strokeDashoffset = `${ringCircumference}`;

  function setExpanded(open, restoreFocus = false) {
    expanded = Boolean(open);
    panel.hidden = !expanded;
    backdrop.hidden = !expanded;
    root.toggleAttribute('data-expanded', expanded);
    pill.setAttribute('aria-expanded', String(expanded));
    if (expanded) {
      renderPanel();
      panel.querySelector('button:not([data-island-action="close"])')?.focus({ preventScroll: true });
    } else if (restoreFocus) {
      pill.focus({ preventScroll: true });
    }
  }

  function updateVisibility() {
    const visible = currentMode === 'always'
      || (currentMode === 'active' && (currentResolved.live || Boolean(celebrationText)));
    slot.hidden = !visible;
    if (!visible && expanded) setExpanded(false, false);
  }

  function updatePill(resolved) {
    root.dataset.accent = resolved.accent || 'violet';
    root.dataset.live = String(Boolean(resolved.live));
    root.dataset.kind = resolved.kind || 'ambient';
    const iconName = celebrationText ? 'check'
      : resolved.kind === 'ambient' ? resolved.subkind : resolved.kind;
    if (glyph.dataset.icon !== iconName) {
      glyph.dataset.icon = iconName;
      glyph.innerHTML = islandSvg(iconName);
    }
    const ratio = resolved.kind === 'focus' ? Math.max(0.02, resolved.progressRatio || 0) : 0;
    ringFill.style.strokeDashoffset = `${ringCircumference * (1 - ratio)}`;
    root.classList.toggle('has-progress', resolved.kind === 'focus');
    pillTitle.textContent = celebrationText || resolved.title;
    pillChip.textContent = celebrationText ? 'Pronto' : resolved.chip;
    pillChip.hidden = !pillChip.textContent;
  }

  function renderPanel() {
    const r = currentResolved;
    const h = currentInput.hydration || {};
    badge.textContent = r.badge;

    let primaryHtml = '';
    if (r.kind === 'focus') {
      primaryHtml = `<div class="caderno-island-hero">
          <div class="caderno-island-copy">
            <strong>${escapeHtml(r.title)}</strong>
            <p>${escapeHtml(r.subtitle)}</p>
          </div>
          <p class="caderno-island-clock" data-island-clock>${escapeHtml(r.clock)}</p>
        </div>
        <div class="caderno-island-actions">
          <button type="button" class="caderno-island-btn is-primary" data-island-action="focus-toggle">${islandSvg(r.running ? 'pause' : 'play')}<span>${r.running ? 'Pausar' : 'Retomar'}</span></button>
          <button type="button" class="caderno-island-btn" data-island-action="focus-complete">${islandSvg('check')}<span>Concluir</span></button>
          <button type="button" class="caderno-island-btn" data-island-action="focus-open">${islandSvg('expand')}<span>Abrir</span></button>
          <button type="button" class="caderno-island-btn is-danger" data-island-action="focus-cancel">${islandSvg('close')}<span>Cancelar</span></button>
        </div>`;
    } else if (r.kind === 'workout') {
      primaryHtml = `<div class="caderno-island-hero">
          <div class="caderno-island-copy">
            <strong>${escapeHtml(r.title)}</strong>
            <p>${escapeHtml(r.subtitle)}</p>
          </div>
          <p class="caderno-island-clock" data-island-clock>${escapeHtml(r.clock)}</p>
        </div>
        <div class="caderno-island-actions">
          <button type="button" class="caderno-island-btn is-primary" data-island-action="workout-toggle">${islandSvg(r.running ? 'pause' : 'play')}<span>${r.running ? 'Pausar' : 'Retomar'}</span></button>
          <button type="button" class="caderno-island-btn is-success" data-island-action="workout-finish">${islandSvg('check')}<span>Finalizar e registrar</span></button>
          <button type="button" class="caderno-island-btn is-danger" data-island-action="workout-cancel">${islandSvg('close')}<span>Cancelar</span></button>
        </div>`;
    } else if (r.kind === 'pinned') {
      primaryHtml = `<div class="caderno-island-hero">
          <div class="caderno-island-copy">
            <strong>${escapeHtml(r.title)}</strong>
            <p>${escapeHtml(r.subtitle)}</p>
          </div>
          <span class="caderno-island-pill-tag">${escapeHtml(r.chip)}</span>
        </div>
        <div class="caderno-island-actions">
          <button type="button" class="caderno-island-btn is-primary" data-island-action="complete-pinned">${islandSvg('check')}<span>Concluir</span></button>
          <button type="button" class="caderno-island-btn" data-island-action="focus-pinned">${islandSvg('focus')}<span>Focar 25m</span></button>
          <button type="button" class="caderno-island-btn" data-island-action="unpin">${islandSvg('close')}<span>Desafixar</span></button>
        </div>`;
    } else if (r.subkind === 'reminder') {
      primaryHtml = `<div class="caderno-island-hero">
          <div class="caderno-island-copy">
            <strong>${escapeHtml(r.title)}</strong>
            <p>${escapeHtml(r.subtitle)}</p>
          </div>
          <span class="caderno-island-pill-tag">${escapeHtml(r.chip)}</span>
        </div>
        <div class="caderno-island-actions">
          <button type="button" class="caderno-island-btn is-primary" data-island-action="complete-reminder" data-id="${escapeHtml(r.reminderId || '')}">${islandSvg('check')}<span>Marcar feito</span></button>
          <button type="button" class="caderno-island-btn" data-island-action="open-reminders">${islandSvg('reminder')}<span>Ver lembretes</span></button>
        </div>`;
    } else {
      primaryHtml = `<div class="caderno-island-hero">
          <div class="caderno-island-copy">
            <strong>${escapeHtml(r.title)}</strong>
            <p>${escapeHtml(r.subtitle)}</p>
          </div>
          <span class="caderno-island-pill-tag">${escapeHtml(r.chip)}</span>
        </div>`;
    }
    stage.innerHTML = primaryHtml;

    const serving = h.serving || 250;
    const liters = h.litersLabel || '0 L';
    const hasPinned = Boolean(currentInput.pinned?.id);
    const hasWorkout = Boolean(currentInput.workout?.active);
    const hasFocus = Boolean(currentInput.focus?.deadline || currentInput.focus?.paused);
    quick.innerHTML = `
      <button type="button" class="caderno-island-chip-btn" data-island-action="record-water">
        ${islandSvg('water')}<span>+ ${serving} ml (${escapeHtml(liters)})</span>
      </button>
      <button type="button" class="caderno-island-chip-btn" data-island-action="${hasFocus ? 'focus-open' : 'start-focus-25'}">
        ${islandSvg('focus')}<span>${hasFocus ? 'Ir ao Foco' : 'Foco 25m'}</span>
      </button>
      <button type="button" class="caderno-island-chip-btn" data-island-action="${hasWorkout ? 'open-training' : 'start-workout'}">
        ${islandSvg('workout')}<span>${hasWorkout ? 'Ver treino' : 'Treino'}</span>
      </button>
      <button type="button" class="caderno-island-chip-btn" data-island-action="${hasPinned ? 'unpin' : 'pin-next'}">
        ${islandSvg('pinned')}<span>${hasPinned ? 'Desafixar' : 'Fixar próxima'}</span>
      </button>`;

    if (androidBridge) {
      let status = { notifications: true, promoted: false };
      try { status = JSON.parse(androidBridge.getStatus()); } catch {}
      bridgeBar.hidden = false;
      if (!status.notifications) {
        bridgeBar.innerHTML = `<span>HyperIsland / Live Updates</span>
          <button type="button" class="caderno-island-link" data-island-action="android-permission">Ativar notificações</button>`;
      } else {
        const activeLabel = r.live ? 'Ativa no Android / HyperIsland' : androidAmbientPinned ? 'Fixada na barra do Android' : 'Pronta no Android / HyperIsland';
        bridgeBar.innerHTML = `<span>${islandSvg('island')} ${activeLabel}</span>
          ${r.live ? '' : `<button type="button" class="caderno-island-link" data-island-action="toggle-android-ambient">${androidAmbientPinned ? 'Remover da barra' : 'Fixar resumo na barra'}</button>`}`;
      }
    } else if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      bridgeBar.hidden = false;
      const modeLabel = currentAudioMode === 'ambient' ? 'Som foco' : currentAudioMode === 'off' ? 'Desativada' : 'Silencioso';
      const iosState = iosProjectionManual || (r.live && currentAudioMode !== 'off') ? 'Ativa na Ilha' : 'Ativar na Ilha';
      bridgeBar.innerHTML = `<span>${islandSvg('sound')} ${isAppleTouch ? 'Dynamic Island iPhone' : 'Controles do sistema'}: <strong>${modeLabel}</strong></span>
        <div class="caderno-island-bridge-actions">
          <button type="button" class="caderno-island-link" data-island-action="cycle-audio">${modeLabel}</button>
          <button type="button" class="caderno-island-link" data-island-action="project-ios">${iosState}</button>
        </div>`;
    } else {
      bridgeBar.hidden = true;
    }
  }

  function ensureAudioElement(mode) {
    if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL?.createObjectURL !== 'function') return null;
    if (!audioEl) {
      audioEl = document.createElement('audio');
      audioEl.loop = true;
      audioEl.preload = 'auto';
      audioEl.playsInline = true;
      audioEl.setAttribute('playsinline', '');
      audioEl.className = 'sr-only';
      root.append(audioEl);
    }
    if (audioUrlMode !== mode) {
      if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
      audioObjectUrl = URL.createObjectURL(createWavBlob(mode));
      audioEl.src = audioObjectUrl;
      audioUrlMode = mode;
    }
    return audioEl;
  }

  function syncMediaSession(resolved, fromGesture = false) {
    if (androidBridge || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const shouldProject = currentAudioMode !== 'off' && (resolved.live && (resolved.running || resolved.kind === 'pinned' || iosProjectionManual) || iosProjectionManual);
    if (!shouldProject) {
      if (audioEl && !audioEl.paused) audioEl.pause();
      if (lastMediaSignature) {
        lastMediaSignature = '';
        try { navigator.mediaSession.playbackState = 'none'; } catch {}
      }
      return;
    }

    const audio = ensureAudioElement(currentAudioMode === 'ambient' ? 'ambient' : 'silent');
    if (audio && (fromGesture || !audio.paused || resolved.running)) {
      audio.play().catch(() => {});
    }

    const minuteBucket = resolved.kind === 'focus'
      ? Math.floor((resolved.elapsedSeconds || 0) / 15)
      : resolved.kind === 'workout'
        ? Math.floor((resolved.elapsedSeconds || 0) / 30)
        : 0;
    const signature = [resolved.kind, resolved.title, resolved.subtitle, resolved.running, resolved.accent, minuteBucket].join('|');
    if (signature !== lastMediaSignature) {
      lastMediaSignature = signature;
      const art = drawArtwork(resolved);
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: resolved.title,
          artist: `${resolved.badge} · ${resolved.chip}`,
          album: 'Caderno Local',
          artwork: art ? [{ src: art, sizes: '512x512', type: 'image/png' }] : [],
        });
      } catch {}
    }
    try {
      navigator.mediaSession.playbackState = resolved.running || resolved.kind === 'pinned' || iosProjectionManual ? 'playing' : 'paused';
      if ('setPositionState' in navigator.mediaSession && resolved.durationSeconds > 0) {
        navigator.mediaSession.setPositionState({
          duration: resolved.durationSeconds,
          playbackRate: resolved.running ? 1 : 0,
          position: Math.min(resolved.durationSeconds, Math.max(0, resolved.elapsedSeconds || 0)),
        });
      }
    } catch {}
  }

  function bindMediaHandlers() {
    if (androidBridge || typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const handlers = {
      play: () => {
        try {
          if (currentResolved.kind === 'focus' && !currentResolved.running) callbacks.onFocusToggle?.();
          else if (currentResolved.kind === 'workout' && !currentResolved.running) callbacks.onWorkoutToggle?.();
          else {
            iosProjectionManual = true;
            audioEl?.play().catch(() => {});
          }
        } catch {}
      },
      pause: () => {
        try {
          if (currentResolved.kind === 'focus' && currentResolved.running) callbacks.onFocusToggle?.();
          else if (currentResolved.kind === 'workout' && currentResolved.running) callbacks.onWorkoutToggle?.();
          else {
            iosProjectionManual = false;
            audioEl?.pause();
          }
        } catch {}
      },
      nexttrack: () => {
        try {
          if (currentResolved.kind === 'pinned') callbacks.onCompletePinned?.();
          else callbacks.onRecordWater?.();
        } catch {}
      },
      previoustrack: () => {
        try {
          if (currentResolved.kind === 'focus') callbacks.onFocusReset?.();
          else if (currentResolved.kind === 'workout') callbacks.onWorkoutFinish?.();
        } catch {}
      },
      stop: () => {
        try {
          iosProjectionManual = false;
          audioEl?.pause();
        } catch {}
      },
    };
    for (const [action, fn] of Object.entries(handlers)) {
      try { navigator.mediaSession.setActionHandler(action, fn); } catch {}
    }
  }
  bindMediaHandlers();

  function syncAndroid(resolved) {
    if (!androidBridge) return;
    const allowAmbient = androidAmbientPinned;
    const payload = buildAndroidIslandPayload(resolved, {
      expandFirst: resolved.live && resolved.subkind === 'running',
      allowAmbient,
    });
    const stateSignature = [
      payload.active, payload.kind, payload.title, payload.subtitle,
      payload.timerMode, payload.whenMillis, payload.maxProgress,
      payload.actions?.map((item) => item.id).join(','),
    ].join('|');

    if (payload.active && stateSignature === androidDismissedSignature) return;
    if (!payload.active || !resolved.live) {
      if (stateSignature !== androidDismissedSignature) androidDismissedSignature = '';
    }
    if (stateSignature === lastAndroidSignature) return;
    lastAndroidSignature = stateSignature;
    try {
      if (payload.active) androidBridge.sync(JSON.stringify(payload));
      else androidBridge.clear();
    } catch {}
  }

  function processAndroidActions() {
    if (!androidBridge) return;
    let commands = [];
    try { commands = JSON.parse(androidBridge.consumeActions()); } catch { return; }
    if (!Array.isArray(commands) || !commands.length) return;
    for (const command of commands) {
      if (command === 'focus-toggle') callbacks.onFocusToggle?.();
      else if (command === 'focus-complete') callbacks.onFocusComplete?.();
      else if (command === 'focus-reset') callbacks.onFocusReset?.();
      else if (command === 'workout-toggle') callbacks.onWorkoutToggle?.();
      else if (command === 'finish-workout') callbacks.onWorkoutFinish?.();
      else if (command === 'complete-pinned') callbacks.onCompletePinned?.();
      else if (command === 'record-water') callbacks.onRecordWater?.();
      else if (command === 'complete-reminder') callbacks.onCompleteReminder?.(currentResolved.reminderId);
      else if (command === 'dismiss-island') {
        androidAmbientPinned = false;
        androidDismissedSignature = lastAndroidSignature;
        lastAndroidSignature = '';
        if (expanded) renderPanel();
      }
    }
  }

  if (androidBridge) {
    document.addEventListener('caderno-island-action', processAndroidActions, listen);
    processAndroidActions();
  }

  pill.addEventListener('click', () => {
    setExpanded(!expanded);
  }, listen);

  backdrop.addEventListener('click', () => setExpanded(false, true), listen);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && expanded && !event.defaultPrevented) {
      event.preventDefault();
      setExpanded(false, true);
    }
  }, listen);

  panel.addEventListener('click', (event) => {
    const button = event.target.closest('[data-island-action]');
    if (!button) return;
    const { islandAction } = button.dataset;
    if (islandAction === 'close') return setExpanded(false, true);
    if (islandAction === 'focus-toggle') {
      callbacks.onFocusToggle?.();
      syncMediaSession(currentResolved, true);
    } else if (islandAction === 'focus-complete') {
      callbacks.onFocusComplete?.();
      setExpanded(false);
    } else if (islandAction === 'focus-open') {
      setExpanded(false);
      callbacks.onFocusOpen?.();
    } else if (islandAction === 'focus-cancel') {
      callbacks.onFocusCancel?.();
      setExpanded(false);
    } else if (islandAction === 'workout-toggle') {
      callbacks.onWorkoutToggle?.();
      syncMediaSession(currentResolved, true);
    } else if (islandAction === 'workout-finish') {
      setExpanded(false);
      callbacks.onWorkoutFinish?.();
    } else if (islandAction === 'workout-cancel') {
      callbacks.onWorkoutCancel?.();
      setExpanded(false);
    } else if (islandAction === 'complete-pinned') {
      callbacks.onCompletePinned?.();
    } else if (islandAction === 'unpin') {
      callbacks.onUnpin?.();
    } else if (islandAction === 'focus-pinned') {
      callbacks.onFocusPinned?.();
      syncMediaSession(currentResolved, true);
    } else if (islandAction === 'complete-reminder') {
      callbacks.onCompleteReminder?.(button.dataset.id || currentResolved.reminderId);
    } else if (islandAction === 'open-reminders') {
      setExpanded(false);
      callbacks.onOpenReminders?.();
    } else if (islandAction === 'record-water') {
      callbacks.onRecordWater?.();
    } else if (islandAction === 'start-focus-25') {
      callbacks.onStartFocusQuick?.(25);
      syncMediaSession(currentResolved, true);
    } else if (islandAction === 'start-workout') {
      callbacks.onStartWorkoutQuick?.();
      syncMediaSession(currentResolved, true);
    } else if (islandAction === 'open-training') {
      setExpanded(false);
      callbacks.onOpenTraining?.();
    } else if (islandAction === 'pin-next') {
      callbacks.onPinNextQuick?.();
    } else if (islandAction === 'toggle-android-ambient') {
      androidAmbientPinned = !androidAmbientPinned;
      androidDismissedSignature = '';
      lastAndroidSignature = '';
      syncAndroid(currentResolved);
      renderPanel();
    } else if (islandAction === 'android-permission') {
      try { androidBridge?.requestNotifications(); } catch {}
    } else if (islandAction === 'cycle-audio') {
      const order = ['silent', 'ambient', 'off'];
      const next = order[(order.indexOf(currentAudioMode) + 1) % order.length];
      currentAudioMode = next;
      callbacks.onAudioModeChange?.(next);
      if (next === 'off') iosProjectionManual = false;
      syncMediaSession(currentResolved, true);
      renderPanel();
    } else if (islandAction === 'project-ios') {
      if (currentAudioMode === 'off') {
        currentAudioMode = 'silent';
        callbacks.onAudioModeChange?.('silent');
      }
      iosProjectionManual = !iosProjectionManual;
      syncMediaSession(currentResolved, true);
      renderPanel();
    }
  }, listen);

  return {
    update(nextState = {}) {
      currentInput = nextState;
      if (nextState.islandMode) currentMode = nextState.islandMode;
      if (nextState.islandAudio) currentAudioMode = nextState.islandAudio;
      currentResolved = resolveIslandState({ ...nextState, now: Date.now() });
      updatePill(currentResolved);
      updateVisibility();
      if (expanded) renderPanel();
      syncAndroid(currentResolved);
      syncMediaSession(currentResolved, Boolean(nextState.fromGesture));
    },
    tick(now = Date.now()) {
      if (!currentResolved.running && currentResolved.kind !== 'focus' && currentResolved.kind !== 'workout') return;
      currentResolved = resolveIslandState({ ...currentInput, now });
      updatePill(currentResolved);
      const liveClock = panel.querySelector('[data-island-clock]');
      if (liveClock && currentResolved.clock) liveClock.textContent = currentResolved.clock;
      syncMediaSession(currentResolved, false);
    },
    flashCelebration(text) {
      clearTimeout(celebrationTimer);
      celebrationText = text;
      root.classList.add('is-celebrating');
      updatePill(currentResolved);
      updateVisibility();
      celebrationTimer = setTimeout(() => {
        celebrationText = '';
        root.classList.remove('is-celebrating');
        updatePill(currentResolved);
        updateVisibility();
      }, 1900);
    },
    close() {
      if (expanded) setExpanded(false, false);
    },
    destroy() {
      clearTimeout(celebrationTimer);
      controller.abort();
      if (audioEl) audioEl.pause();
      if (audioObjectUrl) URL.revokeObjectURL(audioObjectUrl);
    },
  };
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}
