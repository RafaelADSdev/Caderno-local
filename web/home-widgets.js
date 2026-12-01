import { parseDay, recentDays } from './model.js';
import { referenceModuleIcon } from './reference-navigation.js';
import { renderMealList } from './meal-plan.js';

const volumeFormat = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const decimal = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const volumes = [150, 200, 250, 350, 500, 750];
const consistencyTracks = [
  ['tasks', 'Tarefas', 'tasks'],
  ['habits', 'Hábitos', 'habits'],
  ['training', 'Treinos', 'training'],
];

export function normalizeWaterSettings(value = {}) {
  return {
    serving: volumes.includes(value?.serving) ? value.serving : 250,
    goal: Number.isInteger(value?.goal) && value.goal >= 100 && value.goal <= 10000 ? value.goal : 0,
  };
}

export function waterSettingsFields(settings) {
  return `<div class="form-grid">
    <label class="field"><span>Volume do copo</span><select name="serving">${volumes.map((value) =>
      `<option value="${value}" ${value === settings.serving ? 'selected' : ''}>${value} ml</option>`).join('')}</select></label>
    <label class="field"><span>Meta diária em ml (opcional)</span><input name="goal" type="number" min="100" max="10000" step="1" value="${settings.goal || ''}"></label>
  </div>`;
}

function waterMl(value) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(ml|l)$/i.exec(String(value ?? '').trim());
  if (!match) return 0;
  const [, amount, unit] = match;
  const normalized = unit.toLowerCase() === 'ml' && /^\d{1,3}(?:\.\d{3})+$/.test(amount) ? amount.replaceAll('.', '') : amount.replace(',', '.');
  const milliliters = Number(normalized) * (unit.toLowerCase() === 'l' ? 1000 : 1);
  return Number.isFinite(milliliters) && milliliters > 0 ? milliliters : 0;
}

const liters = (volume) => volumeFormat.format(volume / 1000) + ' L';
const go = (view, label) => `<button class="home-text-button" type="button" data-view="${view}">${label} <span aria-hidden="true">↗</span></button>`;
const button = (action, label, className = 'button button-secondary') =>
  `<button class="${className}" type="button" data-action="${action}">${label}</button>`;

function widget(id, module, icon, title, controls, body) {
  return `<article class="home-card home-widget" data-home-reveal="widget-${id}" data-home-module="${module}">
    <header class="home-card-header"><h3><span>${referenceModuleIcon(icon)}</span>${title}</h3>${controls}</header>${body}
  </article>`;
}

function hydration(records, today, settings) {
  const logs = records.filter((item) => item.category === 'Hidratação' && item.date === today);
  const total = logs.reduce((sum, item) => sum + waterMl(item.measure), 0);
  const removable = logs.some((item) => item.id.startsWith('water-'));
  return widget('water', 'health', 'health', 'Água', go('health', 'Saúde'), `
    <div class="home-water-main"><strong>${liters(total)}</strong>${settings.goal ? `<span> de ${liters(settings.goal)}</span>` : ''}</div>
    <div class="home-water-actions">
      <button type="button" class="button button-secondary" data-action="undo-water" aria-label="Desfazer o último copo deste painel" ${removable ? '' : 'disabled'}>−</button>
      ${settings.goal
        ? `<progress aria-label="Volume diário de água" value="${Math.min(total, settings.goal)}" max="${settings.goal}"></progress>`
        : `<span>${logs.length} ${logs.length === 1 ? 'registro hoje' : 'registros hoje'}</span>`}
      <button type="button" class="button button-primary" data-action="record-water" aria-label="Registrar ${settings.serving} ml de água">+</button>
    </div>
    <footer class="home-water-footer"><span>${settings.serving} ml por copo</span>${button('configure-water', 'Ajustar', 'home-text-button')}</footer>`);
}

function meals(state, today, html) {
  const plan = renderMealList({ plans: state.mealPlans, records: state.health, day: today, html });
  const meals = state.health.filter((item) => item.category === 'Alimentação' && item.date === today
    && !state.mealPlans?.some(({ id, starts }) => id === item.mealPlan && (!starts || starts <= today)))
    .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')).slice(0, 4);
  const list = meals.length
    ? `<ul class="home-widget-list">${meals.map((item) => `<li><button class="home-text-button" data-action="edit" data-id="${html(item.id)}" data-collection="health" type="button">${html(item.title)}</button>${item.time ? `<time>${html(item.time)}</time>` : ''}</li>`).join('')}</ul>`
    : plan ? '' : '<p class="home-quiet">Nenhuma refeição registrada hoje.</p>';
  const openPlan = button('open-meal-plan', state.mealPlans?.length ? 'Ver plano' : 'Montar plano', 'home-text-button');
  return widget('meals', 'health', 'health', 'Refeições de hoje', openPlan,
    `${plan}${list}<button class="button button-secondary" type="button" data-action="add" data-collection="health" data-value="food">Registrar avulsa</button>`);
}

function gratitude(diary, today, html) {
  const entry = diary.find((item) => item.id === `gratitude-${today}`);
  return widget('gratitude', 'diary', 'diary', 'Gratidão do dia', go('diary', 'Diário'), `
    <form class="home-gratitude" id="home-gratitude">
      <label class="field"><span>Hoje sou grato por</span><textarea name="details" maxlength="2000" rows="2" placeholder="O que fez bem hoje?">${html(entry?.details ?? '')}</textarea></label>
      <label class="field"><span>O que eu poderia mudar</span><textarea name="reflection" maxlength="2000" rows="2" placeholder="O que faria diferente amanhã?">${html(entry?.reflection ?? '')}</textarea></label>
      <button class="button button-primary" type="submit">Guardar no diário</button>
    </form>`);
}

function consistency(state, today, track, hiddenModules) {
  const available = consistencyTracks.filter(([id]) => !hiddenModules.has(id));
  if (!available.length) return '';
  const [id, label, icon] = available.find(([key]) => key === track) ?? available[0];
  const daysWithActivity = new Set(id === 'tasks' ? state.tasks.filter((item) => item.done).map((item) => item.completedDate)
    : id === 'training' ? state.training.map((item) => item.date) : state.habits.flatMap((item) => item.group ? [] : item.checks));
  const last = parseDay(today);
  const weekday = (last.getDay() + 6) % 7;
  const endOfWeek = new Date(last);
  endOfWeek.setDate(endOfWeek.getDate() + 6 - weekday);
  const dateLimit = Math.min(3660, daysWithActivity.size + 2);
  const recent = recentDays(dateLimit, last);
  const end = recent.length - (daysWithActivity.has(today) ? 1 : 2);
  let streak = 0;
  for (let index = end; index >= 0 && daysWithActivity.has(recent[index]); index -= 1) streak += 1;
  const change = available.length > 1
    ? `<div class="home-widget-switch"><button type="button" data-action="rotate-consistency" data-value="-1" aria-label="Indicador anterior">‹</button><button type="button" data-action="rotate-consistency" data-value="1" aria-label="Próximo indicador">›</button></div>`
    : '';
  const week = recentDays(7, endOfWeek);
  return widget('consistency', id, icon, 'Consistência', change, `
    <div class="home-consistency-value">${go(id, label)}<strong>${streak} ${streak === 1 ? 'dia seguido' : 'dias seguidos'}</strong></div>
    <ol class="home-consistency-week">${week.map((date, index) => {
      const active = daysWithActivity.has(date);
      return `<li data-active="${active}" ${date === today ? 'aria-current="date"' : ''}><span>${weekdays[index]}</span><span class="home-consistency-mark" aria-label="${active ? 'Com atividade' : 'Sem atividade'}">${active ? '✓' : '·'}</span></li>`;
    }).join('')}</ol>`);
}

const radarPoint = (index, scale) => {
  const angle = (index / 7) * 2 * Math.PI - Math.PI / 2;
  return [160 + 88 * scale * Math.cos(angle), 120 + 88 * scale * Math.sin(angle)];
};
const polygon = (scales) => scales.map((scale, index) => radarPoint(index, scale).map((coordinate) => coordinate.toFixed(2)).join(',')).join(' ');

function completionRadar(tasks, today) {
  const days = new Set(recentDays(56, parseDay(today)));
  const totals = Array(7).fill(0);
  for (const task of tasks) {
    if (task.done && days.has(task.completedDate)) totals[(parseDay(task.completedDate).getDay() + 6) % 7] += 1;
  }
  const maximum = Math.max(...totals);
  const plot = maximum ? totals.map((count) => count / maximum) : null;
  return widget('radar', 'tasks', 'analytics', 'Tarefas por dia da semana', go('tasks', 'Tarefas'), `
    <svg class="home-weekday-radar" viewBox="0 0 320 240" aria-hidden="true">
      ${[.25, .5, .75, 1].map((scale) => `<polygon class="home-radar-grid" points="${polygon(Array(7).fill(scale))}"/>`).join('')}
      ${weekdays.map((day, index) => {
        const [x, y] = radarPoint(index, 1);
        const [labelX, labelY] = radarPoint(index, 1.28);
        return `<line class="home-radar-grid" x1="160" y1="120" x2="${x}" y2="${y}"/><text x="${labelX}" y="${labelY + 4}" text-anchor="middle">${day}</text>`;
      }).join('')}
      ${plot ? `<polygon class="home-radar-series" points="${polygon(plot)}"/>` : ''}
    </svg>
    ${maximum ? `<details class="home-weekday-values"><summary>Média por dia nas últimas 8 semanas</summary><ul>${weekdays.map((day, index) => `<li><span>${day}</span><strong>${decimal.format(totals[index] / 8)}</strong></li>`).join('')}</ul></details>`
      : '<p class="home-quiet">As tarefas concluídas nas últimas 8 semanas aparecem aqui.</p>'}`);
}

export function renderHomeWidgets({ state, today, html, hiddenModules, settings, track }) {
  return {
    todayExtras: [
      ...(!hiddenModules.has('health') ? [hydration(state.health, today, settings), meals(state, today, html)] : []),
      ...(!hiddenModules.has('diary') ? [gratitude(state.diary, today, html)] : []),
    ],
    rhythmExtras: [consistency(state, today, track, hiddenModules), !hiddenModules.has('tasks') && completionRadar(state.tasks, today)].filter(Boolean),
  };
}

export function rotateConsistencyTrack(track, direction, hiddenModules) {
  const available = consistencyTracks.map(([id]) => id).filter((id) => !hiddenModules.has(id));
  if (!available.length) return track;
  const index = Math.max(0, available.indexOf(track));
  return available[(index + direction + available.length) % available.length];
}
