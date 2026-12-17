import { dateKey, monthSummary, parseDay, recentDays } from './model.js';
import { isHabitScheduled } from './modules.js';

const weekDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const moods = { Tenso: 1, Cansado: 2, Neutro: 3, Bem: 4, 'Muito bem': 5 };

function shiftDay(key, offset) {
  const day = parseDay(key);
  day.setDate(day.getDate() + offset);
  return dateKey(day);
}

function monday(key) { return shiftDay(key, -((parseDay(key).getDay() + 6) % 7)); }
function duration(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const remainder = minutes % 60;
  return `${Math.floor(minutes / 60)}h${remainder ? ` ${remainder} min` : ''}`;
}

function sum(items, value) { return items.reduce((total, item) => total + value(item), 0); }
function titleDay(day) { return shortDate.format(parseDay(day)).replace('.', ''); }
function dayName(day) {
  const word = weekDay.format(parseDay(day)).replace('.', '');
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function taskDate(task) { return (task.completedDate || task.doneDate || task.completedAt || '').slice(0, 10); }

function habitWeek(habit, start, end) {
  const days = [];
  for (let day = start; day <= end; day = shiftDay(day, 1)) {
    if (isHabitScheduled(habit, day)) days.push(day);
  }
  const expected = habit.frequency === 'weekly' ? Math.min(habit.weeklyCount || 3, days.length) : days.length;
  const checks = new Set(habit.checks);
  return { habit, expected, earned: Math.min(expected, days.filter((day) => checks.has(day)).length) };
}

function habitPercent(results) {
  const expected = sum(results, (item) => item.expected);
  return expected ? `${Math.round(100 * sum(results, (item) => item.earned) / expected)}%` : '—';
}

function activity(state, start, end) {
  const inRange = (day) => day >= start && day <= end;
  const diary = state.diary.filter((entry) => inRange(entry.date) && !entry.id.startsWith('gratitude-') && Object.hasOwn(moods, entry.mood));
  return {
    tasks: state.tasks.filter((task) => task.done && inRange(taskDate(task))),
    focus: sum(state.work.filter((item) => item.focusSession !== false && inRange(item.date)), (item) => item.minutes),
    train: state.training.filter((item) => inRange(item.date)).length,
    habits: sum(state.habits, (habit) => habit.checks.filter((day) => inRange(day) && isHabitScheduled(habit, day)).length),
    mood: diary.length ? sum(diary, (entry) => moods[entry.mood]) / diary.length : null,
    spent: sum(state.transactions.filter((item) => item.type === 'expense' && inRange(item.date)), (item) => item.cents),
  };
}

function card(title, contents, meta = '') {
  return `<section class="insight-card"><header><h2>${title}</h2>${meta ? `<p>${meta}</p>` : ''}</header>${contents}</section>`;
}

function stats(items) {
  return `<dl class="insight-stats">${items.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

function action(label, actionName, modifier = '') {
  return `<button type="button" class="insight-button ${modifier}" data-action="${actionName}">${label}</button>`;
}

function chart(series, format, { signed = false, maximum = Math.max(1, ...series.map(({ value }) => Math.abs(value))) } = {}) {
  const bar = (value, label, isNegative) => `<progress class="${isNegative ? 'insight-negative-bar' : 'insight-positive-bar'}" value="${value}" max="${maximum}"${label ? ` aria-label="${label}"` : ' aria-hidden="true"'}></progress>`;
  return `<ul class="insight-chart${signed ? ' insight-chart-signed' : ''}">${series.map(({ label, value }) => {
    const text = `${label} · ${format(value)}`;
    return `<li title="${text}"><div class="insight-bars">${bar(Math.max(0, value), value >= 0 ? text : '', false)}${signed ? bar(Math.max(0, -value), value < 0 ? text : '', true) : ''}</div><span aria-hidden="true">${label}</span></li>`;
  }).join('')}</ul>`;
}

export function renderReferenceReview({ state, heading, money, html, weekOffset = 0, review, now = new Date() }) {
  const today = dateKey(now);
  const start = shiftDay(monday(today), 7 * weekOffset);
  const end = shiftDay(start, 6);
  const currentReview = review ?? state.weekReviews?.find((row) => row.week === start);
  const weekControls = `<div class="insight-week-controls">
    <button type="button" class="insight-button" data-action="review-week-step" data-value="-1" aria-label="Semana anterior"${weekOffset <= -520 ? ' disabled' : ''}>‹</button>
    <time datetime="${start}">${titleDay(start)}</time><span aria-hidden="true">–</span><time datetime="${end}">${titleDay(end)}</time>
    <button type="button" class="insight-button" data-action="review-week-step" data-value="1" aria-label="Próxima semana"${weekOffset >= 0 ? ' disabled' : ''}>›</button>
  </div>`;
  const lastActiveDay = end < today ? end : today;
  const week = activity(state, start, lastActiveDay);
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = shiftDay(start, index);
    const values = activity(state, day, day);
    const data = day > today ? [] : [values.tasks.length && `${values.tasks.length} tarefas`, values.focus && duration(values.focus), values.habits && `${values.habits} hábitos`, values.train && `${values.train} treinos`].filter(Boolean);
    return `<li${day === today ? ' aria-current="date"' : ''}><span><strong>${dayName(day)}</strong><time datetime="${day}">${parseDay(day).getDate()}</time></span>
      <small>${data.length ? data.join(' · ') : '—'}</small></li>`;
  }).join('');
  const progress = state.habits.map((habit) => habitWeek(habit, start, lastActiveDay)).filter(({ expected }) => expected);
  const habits = progress.map(({ habit, expected, earned }) => `<li><span>${html(habit.title)}</span><strong>${earned}/${expected}</strong></li>`);
  const tasks = week.tasks.map((task) => `<li><span>${html(task.title)}</span><strong>${titleDay(taskDate(task))}</strong></li>`);
  const recent = activity(state, shiftDay(today, -89), today);
  return `<section class="reference-insights">
    ${heading('Revisão da semana', 'O que você fez, como se sentiu e o que vem a seguir.', `<div class="insight-review-actions">${weekControls}${action('Retrospectiva', 'edit-week-reflection')}</div>`)}
    ${stats([['Tarefas feitas', week.tasks.length], ['Foco', duration(week.focus)], ['Treinos', week.train], ['Hábitos', habitPercent(progress)], ['Humor médio', week.mood === null ? '—' : `${decimal.format(week.mood)}/5`], ['Gastos', html(money(week.spent))]])}
    ${card('Dia a dia', `<ol class="insight-review-days">${days}</ol>`)}
    <div class="insight-grid">
      ${card('Hábitos', habits.length ? `<ul class="insight-review-list">${habits.join('')}</ul>` : '<p class="insight-muted">Nenhum hábito previsto para os dias desta semana.</p>')}
      ${card('Concluídas', tasks.length ? `<ul class="insight-review-list">${tasks.join('')}</ul>` : '<p class="insight-muted">Nenhuma tarefa concluída nesta semana.</p>')}
    </div>
    ${card('Padrões dos últimos 90 dias', stats([['Tarefas', recent.tasks.length], ['Foco', duration(recent.focus)], ['Treinos', recent.train], ['Hábitos', recent.habits]]))}
    ${card('Sua revisão', `<form id="reference-review-form" class="insight-review-form" data-week="${start}">
      <label>O que deu certo?<textarea name="good" rows="3" maxlength="2000">${html(currentReview?.good || '')}</textarea></label>
      <label>O que melhorar?<textarea name="improve" rows="3" maxlength="2000">${html(currentReview?.improve || '')}</textarea></label>
      <button type="submit" class="insight-button insight-primary">Salvar revisão</button>
    </form>`)}
  </section>`;
}

function options(list, selected, html) {
  return list.map(([value, label]) => `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(label)}</option>`).join('');
}

export function renderReferenceFocus({
  state, heading, html, focusDeadline, focusMinutes, clockText, focusPanelOpen, focusMinimized = false, focusTarget = '', focusGoal = '', focusDailyGoal = 240, focusSeconds = focusMinutes * 60, now = new Date(),
}) {
  const today = dateKey(now);
  const focusTime = typeof clockText === 'function' ? clockText() : clockText;
  const clock = `<p id="focus-clock" class="insight-focus-clock" role="timer">${html(focusTime)}</p>`;
  const tasks = state.tasks.filter((item) => !item.done);
  const studies = state.studies.filter((item) => item.status !== 'Revisado');
  const groups = [['Tarefas', 'task', tasks], ['Hábitos', 'habit', state.habits.filter((item) => !item.group)],
    ['Projetos', 'project', state.projects.filter((item) => item.status !== 'Concluído')], ['Estudos', 'study', studies]];
  const targets = groups.map(([label, kind, rows]) => [label, rows.map((item) => [`${kind}:${item.id}`, item.title])]);
  const selectedTitle = targets.flatMap(([, rows]) => rows).find(([key]) => key === focusTarget)?.[1] || '';
  const paused = focusSeconds > 0 && focusSeconds < focusMinutes * 60;
  if (focusDeadline && !focusMinimized) return `<section class="reference-insights insight-focus-active" aria-label="Sessão de foco">
    <h1 class="sr-only">Produtividade</h1><div>${selectedTitle ? `<p>${html(selectedTitle)}</p>` : ''}${clock}
    <div class="insight-focus-actions">${action('Pausar sessão', 'focus-toggle', 'insight-primary')}${action('Minimizar para a Ilha', 'focus-minimize')}${action('Concluir agora', 'focus-complete-now')}${action('Reiniciar', 'focus-reset')}</div></div>
  </section>`;
  const minimizedBanner = focusDeadline && focusMinimized ? `<section class="insight-focus-live-banner" aria-label="Sessão ativa na Ilha">
    <div><span class="insight-focus-live-badge">Sessão ativa na Ilha</span><strong>${html(selectedTitle || 'Foco livre')}</strong></div>
    <p id="focus-clock" class="insight-focus-clock" role="timer">${html(focusTime)}</p>
    <div class="insight-focus-actions">${action('Tela cheia', 'focus-expand', 'insight-primary')}${action('Pausar', 'focus-toggle')}${action('Concluir agora', 'focus-complete-now')}</div>
  </section>` : '';
  const dayMinutes = recentDays(14, now).map((day) => ({ day, value: activity(state, day, day).focus }));
  const best = dayMinutes.reduce((leading, item) => !leading || item.value > leading.value ? item : leading, null);
  const recent = activity(state, shiftDay(today, -6), today);
  const todayMinutes = dayMinutes.at(-1).value;
  return `<section class="reference-insights">
    ${heading('Produtividade', 'Escolha uma atividade e inicie o temporizador.', `<button type="button" class="insight-button insight-goal-chip" data-action="configure-focus-goal">Meta diária <strong>${duration(focusDailyGoal)}</strong></button>`)}
    ${minimizedBanner}
    <section class="insight-focus-hero">
      <span aria-hidden="true">◷</span><h2>Escolha no que focar</h2><p>Vincule uma atividade e uma meta ou inicie uma sessão de foco livre.</p>
      <details class="insight-focus-setup"${focusPanelOpen || focusMinutes !== 25 || focusTarget || focusGoal ? ' open' : ''}>
        <summary class="insight-button insight-primary">Começar um foco</summary>
        <div class="insight-focus-fields">
          <label>Atividade<select id="focus-target"><option value="">Foco livre</option>${targets.filter(([, rows]) => rows.length).map(([label, rows]) => `<optgroup label="${label}">${options(rows, focusTarget, html)}</optgroup>`).join('')}</select></label>
          <label>Meta<select id="focus-goal"><option value="">Sem meta</option>${options(state.goals.map((item) => [item.id, item.title]), focusGoal, html)}</select></label>
          <label>Duração<select id="focus-length">${options([5, 15, 25, 45, 60].map((value) => [String(value), `${value} min`]), String(focusMinutes), html)}</select></label>
        </div>
        ${focusDeadline ? '' : clock}<div class="insight-focus-actions">${action(focusDeadline ? 'Pausar sessão' : paused ? 'Retomar sessão' : 'Iniciar sessão', 'focus-toggle', 'insight-primary')}${focusDeadline ? action('Concluir agora', 'focus-complete-now') : ''}${action('Reiniciar', 'focus-reset')}</div>
      </details>
      <p class="insight-focus-totals">${tasks.length} tarefas abertas · ${studies.length} estudos em andamento · ${duration(todayMinutes)} hoje</p>
    </section>
    ${stats([['Foco · 7 dias', duration(recent.focus)], ['Tarefas concluídas · 7 dias', recent.tasks.length], ['Melhor dia · 14 dias', best.value ? `${dayName(best.day)} · ${duration(best.value)}` : '—'], ['Meta diária', `${duration(todayMinutes)} / ${duration(focusDailyGoal)}`]])}
    ${card('Foco nos últimos 14 dias', chart(dayMinutes.map(({ day, value }) => ({ label: String(parseDay(day).getDate()), value })), duration), 'Tempo registrado por dia')}
  </section>`;
}

export function trainingVolume(entry) {
  if (entry.workout?.exercises?.length) {
    return sum(entry.workout.exercises, (exercise) => sum(exercise.sets, (set) => (set.reps ?? 0) * (set.weightKg ?? 0)));
  }
  const load = entry.load?.match(/^\s*(\d+(?:[.,]\d+)?)\s*(kg)?\s*$/i);
  if (!load || (!load[2] && entry.category !== 'Musculação')) return 0;
  return Number(load[1].replace(',', '.')) * entry.sets * entry.reps;
}

export function renderReferenceAnalytics({ state, heading, money, html, now = new Date() }) {
  const today = dateKey(now);
  const monthOptions = Array.from({ length: 6 }, (_, index) => {
    const day = parseDay(today);
    day.setDate(1);
    day.setMonth(day.getMonth() - (5 - index));
    return { key: dateKey(day).slice(0, 7), label: shortMonth.format(day).replace('.', '') };
  });
  const weeks = Array.from({ length: 6 }, (_, index) => {
    const start = shiftDay(monday(today), -7 * (5 - index));
    const end = index === 5 ? today : shiftDay(start, 6);
    const range = { start, end, label: titleDay(start) };
    return { ...range, ...activity(state, start, end) };
  });
  const balances = monthOptions.map(({ key, label }) => {
    const month = monthSummary(state.transactions, key);
    return { label, value: month.income - month.expense };
  });
  const habitConsistency = weeks.map(({ start, end, label }) => {
    const progress = state.habits.map((habit) => habitWeek(habit, start, end));
    return { label, value: Number.parseInt(habitPercent(progress), 10) || 0 };
  });
  const workoutVolume = weeks.map(({ start, end, label }) => ({ label, value: sum(state.training.filter((entry) => entry.date >= start && entry.date <= end), trainingVolume) }));
  return `<section class="reference-insights">
    ${heading('Analytics', 'Veja a evolução de finanças, hábitos, foco e treinos.')}
    <div class="insight-grid insight-analytics-grid">
      ${card('Saldo mensal', chart(balances, (value) => html(money(value)), { signed: true }), 'Receitas menos despesas')}
      ${card('Consistência de hábitos', chart(habitConsistency, (value) => `${value}%`, { maximum: 100 }), 'Conclusões sobre as metas dos hábitos previstos')}
      ${card('Foco semanal', chart(weeks.map(({ label, focus }) => ({ label, value: focus })), duration), 'Tempo registrado por semana')}
      ${card('Volume de treino', chart(workoutVolume, (value) => `${decimal.format(value)} kg`), 'Carga multiplicada pelas repetições de cada série')}
    </div>
  </section>`;
}
