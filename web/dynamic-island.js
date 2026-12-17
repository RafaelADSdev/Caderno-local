const pad = (value) => String(Math.max(0, Math.floor(value))).padStart(2, '0');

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
      whenMillis: running ? workout.startedAt - Math.max(0, Number(workout.accumulatedSeconds) || 0) * 1000 : 0,
      running,
      progress: 0,
      maxProgress: 0,
      progressRatio: 0,
      accent: 'violet',
      accentHex: '#7555bf',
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
    // Android gives short critical text priority over its live chronometer.
    chip: resolved.timerMode === 'none' ? resolved.chip : undefined,
    timerMode: resolved.timerMode,
    whenMillis: resolved.whenMillis,
    progress: resolved.progress,
    maxProgress: resolved.maxProgress,
    accentHex: resolved.accentHex,
    expandFirst,
    actions: actions.slice(0, 3),
  };
}

// Android owns the notification, its timer and all presentation outside the app.
export function createDynamicIsland(bridge, actions) {
  let current;
  let last = '';
  let dismissed = '';
  function update(input) {
    current = input;
    const resolved = resolveIslandState(input);
    const payload = buildAndroidIslandPayload(resolved, { expandFirst: !!input.fromGesture });
    const shortcuts = !payload.active && input.islandMode === 'always' && input.accountId;
    bridge.setShortcuts?.(shortcuts || '');
    if (!payload.active || input.islandMode === 'off') {
      if (last !== 'idle') bridge.clear();
      last = 'idle';
      dismissed = '';
      return;
    }
    const key = JSON.stringify([payload.kind, payload.title, payload.timerMode,
      payload.whenMillis, payload.subtitle, input.pinned?.id]);
    if (key === dismissed && !input.fromGesture) return;
    if (key === last) return;
    if (!JSON.parse(bridge.getStatus()).notifications) {
      if (input.fromGesture) bridge.requestNotifications();
      return;
    }
    if (JSON.parse(bridge.sync(JSON.stringify(payload))).ok) {
      last = key;
      dismissed = '';
    }
  }
  function resume() {
    if (!current) return;
    for (const command of JSON.parse(bridge.consumeActions())) {
      if (command === 'dismiss-island') {
        dismissed = last;
        last = '';
        bridge.clear();
      } else if (Object.hasOwn(actions, command)) actions[command]();
    }
    update({ ...current, fromGesture: false });
  }
  return { update, resume };
}
