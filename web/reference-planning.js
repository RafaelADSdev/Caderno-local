import { dateKey, monthSummary, parseCents, parseDay, recordLimit } from './model.js';
import { referenceModuleIcon } from './reference-navigation.js';
import { accountBalance, cardOutstanding, financeFundingNames } from './finance-ledger.js';
import { plannedSubscriptionExpenses, renderFinanceSubscriptions } from './finance-subscriptions.js';
import { renderFinanceShopping } from './finance-shopping.js';
import { installmentCaption } from './finance-installments.js';

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const monthAndYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const dayAndMonth = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' });
const longDay = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const calendarModes = [['month', 'Mês'], ['week', 'Semana'], ['day', 'Dia'], ['agenda', 'Agenda']];
const fixedHolidays = new Map([
  ['01-01', 'Confraternização Universal'],
  ['04-21', 'Tiradentes'],
  ['05-01', 'Dia do Trabalho'],
  ['09-07', 'Independência do Brasil'],
  ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'],
  ['11-15', 'Proclamação da República'],
  ['11-20', 'Dia de Zumbi e da Consciência Negra'],
  ['12-25', 'Natal'],
]);
const financeTabs = [['today', 'Hoje'], ['transactions', 'Transações'], ['accounts', 'Contas'], ['cards', 'Cartões'],
  ['goals', 'Metas'], ['analysis', 'Análises'], ['subscriptions', 'Assinaturas'], ['shopping', 'Compras']];
const summaryTabs = [['summary', 'Resumo'], ['changes', 'O que mudou'], ['expenses', 'Gastos'], ['forecast', 'Previsão']];
const transactionTypes = [['all', 'Todos'], ['income', 'Receitas'], ['expense', 'Despesas']];
const planningSymbols = {
  day: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
  agenda: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  repeat: '<path d="m17 2 4 4-4 4m4-4H7a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h14a4 4 0 0 0 4-4v-1"/>',
  celebration: '<path d="m4 20 3-10 7 7-10 3zm7-15v3m6-5 1 2m2 6h2m-6-1 2-2m-7 8 3-3"/>',
  import: '<path d="M6 3h8l4 4v14H6zm8 0v5h4m-6 10v-7m-3 3 3-3 3 3"/>',
  piggyBank: '<path d="M7 8a7 7 0 0 1 6-2l3-3 1 4c1.5.5 2.7 1.8 3 3h2v5h-3l-1 4h-3v-2h-5v2H7l-.5-3.5C5 14.5 4 13 4 11.5 3 12 2 11 2 10m15 0h.01m-6-1h3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
};

function planningIcon(name) {
  const path = planningSymbols[name];
  return path ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>` : referenceModuleIcon(name);
}

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function followingDay(key, days) {
  const date = parseDay(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function followingMonth(key, months) {
  const date = parseDay(`${key.slice(0, 7)}-01`);
  date.setMonth(date.getMonth() + months);
  return dateKey(date).slice(0, 7);
}

function mondayOf(key) {
  return followingDay(key, -((parseDay(key).getDay() + 6) % 7));
}

function header(icon, title, copy, actions) {
  return `<header class="planning-heading"><div><h1><span aria-hidden="true">${icon}</span>${title}</h1><p>${copy}</p></div><div class="planning-actions">${actions}</div></header>`;
}

function actionButton(action, label, value = '', options = {}) {
  const { pressed, className = '', ariaLabel = '' } = options;
  return `<button type="button" class="planning-button ${className}" data-action="${action}" data-value="${value}"${pressed === undefined ? '' : ` aria-pressed="${pressed}"`}${ariaLabel ? ` aria-label="${ariaLabel}"` : ''}>${label}</button>`;
}

function segmented(items, action, active, title, { className = '', icons = {} } = {}) {
  return `<div class="planning-segmented ${className}" role="group" aria-label="${title}">${items.map(([key, label]) => {
    const icon = icons[key] ? planningIcon(icons[key]) : '';
    return actionButton(action, `${icon}<span>${label}</span>`, key, { pressed: key === active });
  }).join('')}</div>`;
}

function addButton(collection, label, variant = 'planning-primary') {
  return `<button type="button" class="planning-button ${variant}" data-action="add" data-collection="${collection}"><span aria-hidden="true">+</span> ${label}</button>`;
}

function arrows(prefix, todayLabel = 'Hoje') {
  return `<div class="planning-arrows">
    ${actionButton(`${prefix}-step`, '‹', '-1', { ariaLabel: 'Período anterior' })}
    ${actionButton(`${prefix}-today`, todayLabel)}
    ${actionButton(`${prefix}-step`, '›', '1', { ariaLabel: 'Próximo período' })}
  </div>`;
}

export function updateReferenceCalendar(options, action, value, now = new Date()) {
  const selected = options.selected || dateKey(now);
  const mode = options.mode || 'week';
  if (action === 'plan-calendar-mode' && calendarModes.some(([key]) => key === value)) options.mode = value;
  else if (action === 'plan-calendar-pick-day' && isDateKey(value)) options.selected = value;
  else if (action === 'plan-calendar-today') options.selected = dateKey(now);
  else if (action === 'plan-calendar-tasks') options.hideTasks = !options.hideTasks;
  else if (action === 'plan-calendar-habits') options.showHabits = !options.showHabits;
  else if (action === 'plan-calendar-holidays') options.hideHolidays = !options.hideHolidays;
  else if (action === 'plan-calendar-celebrations') options.hideCelebrations = !options.hideCelebrations;
  else if (action === 'plan-calendar-day' && isDateKey(value)) {
    options.selected = value;
    options.mode = 'day';
  } else if (action === 'plan-calendar-step' && ['-1', '1'].includes(value)) {
    const direction = Number(value);
    options.selected = mode === 'month' ? `${followingMonth(selected, direction)}-01`
      : followingDay(selected, direction * ({ day: 1, week: 7, agenda: 14 }[mode] ?? 7));
  } else return false;
  return true;
}

function timeAsMinutes(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function calendarItem(item, html, { compact = false, day = '', timed = false } = {}) {
  const collection = { Tarefa: 'tasks', Compromisso: 'events', Lembrete: 'reminders' }[item.kind];
  const type = { Tarefa: 'task', Compromisso: 'event', Lembrete: 'reminder', Hábito: 'habit', Celebração: 'celebration', Feriado: 'holiday' }[item.kind];
  const help = [item.title, item.time, item.kind].filter(Boolean).join(' · ');
  const position = timed ? ` data-calendar-time="${timeAsMinutes(item.time)}" data-calendar-duration="${item.duration || 38}"` : '';
  const marker = `<span aria-hidden="true">${item.done ? '✓' : '•'}</span>`;
  const time = item.time ? `<time>${html(item.time)}</time>` : '';
  const contents = `${marker}${time}<span>${html(item.title)}</span>${compact ? '' : `<small>${item.kind}</small>`}`;
  const attributes = `class="planning-event planning-event-${type}" title="${html(help)}"${position}`;
  if (collection) return `<button type="button" ${attributes} data-action="edit" data-collection="${collection}" data-id="${html(item.id)}">${contents}</button>`;
  if (type === 'habit' && day === item.today) return `<button type="button" ${attributes} data-action="check-habit" data-id="${html(item.id)}" aria-pressed="${item.done}">${contents}</button>`;
  return `<span ${attributes}>${contents}</span>`;
}

function dayColumns(days, getItems, html, now, selected) {
  const today = dateKey(now);
  const items = days.map((day) => getItems(day));
  const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
  const slots = hours.map((time) => `<div>${time}</div>`).join('');
  const hasAllDayItems = items.some((list) => list.some((item) => !item.time));
  return `<div class="planning-calendar-scroll" tabindex="0" role="region" aria-label="Grade de horários"><div class="planning-calendar-timeline" data-mode="${days.length === 1 ? 'day' : 'week'}">
    <div class="planning-day-header"><span aria-hidden="true"></span>${days.map((day) => {
      const date = parseDay(day);
      return `<button type="button" class="planning-day-label" data-action="plan-calendar-day" data-value="${day}"${day === today ? ' aria-current="date"' : ''} aria-label="${longDay.format(date)}"><span>${capitalize(weekday.format(date).replace('.', ''))}</span><strong>${date.getDate()}</strong></button>`;
    }).join('')}</div>
    ${hasAllDayItems ? `<div class="planning-all-day"><span>Dia todo</span>${items.map((list, index) => `<div>${list.filter((item) => !item.time).map((item) => calendarItem(item, html, { compact: true, day: days[index] })).join('')}</div>`).join('')}</div>` : ''}
    <div class="planning-hour-grid"><div class="planning-hours" aria-hidden="true">${slots}</div>
      ${days.map((day, index) => {
        const label = longDay.format(parseDay(day));
        const openSlots = hours.map((time, hour) => `<button type="button" class="planning-time-slot" data-action="add" data-collection="events" data-calendar-hour="${hour}" data-event-date="${day}" data-event-time="${time}" tabindex="${day === selected && hour === 9 ? 0 : -1}" aria-label="Criar evento em ${label} às ${time}"></button>`).join('');
        const events = items[index].filter((item) => item.time).map((item) => calendarItem(item, html, { compact: true, day, timed: true })).join('');
        return `<section class="planning-time-column"${day === today ? ' data-today' : ''} aria-label="${label}">${openSlots}${events}${day === today ? `<span class="planning-now-line" data-calendar-time="${now.getHours() * 60 + now.getMinutes()}" role="img" aria-label="Horário atual"></span>` : ''}</section>`;
      }).join('')}
    </div>
  </div></div>`;
}

export function positionReferenceCalendar(container, previous) {
  const grid = container.querySelector('.planning-hour-grid');
  grid?.addEventListener('keydown', (event) => {
    const current = event.target.closest('.planning-time-slot');
    const offset = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!current || !offset) return;
    event.preventDefault();
    const date = followingDay(current.dataset.eventDate, offset[0]);
    const hour = Number(current.dataset.calendarHour) + offset[1];
    const next = grid.querySelector(`.planning-time-slot[data-event-date="${date}"][data-calendar-hour="${hour}"]`);
    if (!next) return;
    grid.querySelector('.planning-time-slot[tabindex="0"]').tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  });
  grid?.addEventListener('focusin', (event) => {
    const current = event.target.closest('.planning-time-slot');
    if (!current || current.tabIndex === 0) return;
    grid.querySelector('.planning-time-slot[tabindex="0"]').tabIndex = -1;
    current.tabIndex = 0;
  });
  for (const item of container.querySelectorAll('[data-calendar-time]')) {
    item.style.setProperty('--calendar-time', item.dataset.calendarTime);
  }
  for (const column of container.querySelectorAll('.planning-time-column')) {
    const items = [...column.querySelectorAll('.planning-event')].sort((a, b) => Number(a.dataset.calendarTime) - Number(b.dataset.calendarTime));
    let group = [];
    let laneEnds = [];
    let groupEnd = 0;
    const finishGroup = () => {
      group.forEach((item) => item.style.setProperty('--calendar-lanes', laneEnds.length));
      group = [];
      laneEnds = [];
    };
    for (const item of items) {
      const start = Number(item.dataset.calendarTime);
      const duration = Math.min(1440 - start, Number(item.dataset.calendarDuration));
      if (start >= groupEnd) finishGroup();
      const vacant = laneEnds.findIndex((end) => end <= start);
      const lane = vacant === -1 ? laneEnds.length : vacant;
      laneEnds[lane] = start + duration;
      groupEnd = Math.max(groupEnd, start + duration);
      item.style.setProperty('--calendar-lane', lane);
      item.style.setProperty('--calendar-duration', duration);
      group.push(item);
    }
    finishGroup();
  }
  const viewport = container.querySelector('.reference-calendar[data-compact="true"] .planning-calendar-scroll:has(.planning-calendar-timeline)');
  if (!viewport) return;
  const savedTop = previous?.mode === viewport.firstElementChild.dataset.mode ? previous.top : null;
  let firstEvent = Infinity;
  for (const item of viewport.querySelectorAll('.planning-time-column .planning-event')) firstEvent = Math.min(firstEvent, Number(item.dataset.calendarTime));
  const rowHeight = viewport.querySelector('.planning-hours > div')?.offsetHeight || 0;
  // Keep the existing scroll position on edits, or enter the grid around the start of the day.
  viewport.scrollTop = savedTop ?? Math.max(0, Math.min(7, Math.floor(firstEvent / 60) - 1)) * rowHeight;
}

function calendarMonth(selected, getItems, html, today, compact) {
  const first = `${selected.slice(0, 7)}-01`;
  const start = mondayOf(first);
  const beforeNext = followingDay(`${followingMonth(first, 1)}-01`, -1);
  const end = compact ? followingDay(start, 41) : followingDay(mondayOf(beforeNext), 6);
  const cells = [];
  for (let day = start; day <= end; day = followingDay(day, 1)) {
    const items = getItems(day);
    const holiday = items.find((item) => item.kind === 'Feriado');
    cells.push(`<div class="planning-month-cell${day.slice(0, 7) !== first.slice(0, 7) ? ' planning-month-neighbor' : ''}" data-selected="${day === selected}">
      <button type="button" class="planning-date-number" data-action="${compact ? 'plan-calendar-pick-day' : 'plan-calendar-day'}" data-value="${day}" aria-label="${longDay.format(parseDay(day))}"${day === today ? ' aria-current="date"' : ''}${compact ? ` aria-pressed="${day === selected}"` : ''}>${parseDay(day).getDate()}</button>
      ${compact
        ? items.length ? `<span class="planning-date-dot" aria-label="${holiday ? html(holiday.title + ' · Feriado') : items.length + ' itens'}" role="img"></span>` : ''
        : items.slice(0, 2).map((item) => calendarItem(item, html, { compact: true, day })).join('')}
      ${!compact && items.length > 2 ? actionButton('plan-calendar-day', `+ ${items.length - 2}`, day, { className: 'planning-more-events' }) : ''}
    </div>`);
  }
  return `<div class="planning-calendar-scroll"><div class="planning-month-grid">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((day) => `<span class="planning-month-weekday">${day}</span>`).join('')}${cells.join('')}</div></div>`;
}

function calendarAgenda(selected, getItems, html) {
  const days = Array.from({ length: 14 }, (_, index) => followingDay(selected, index));
  const entries = days.map((day) => ({ day, items: getItems(day) })).filter(({ items }) => items.length);
  return entries.length ? `<div class="planning-agenda">${entries.map(({ day, items }) => `<section><h2>${capitalize(longDay.format(parseDay(day)))}</h2>${items.map((item) => calendarItem(item, html, { day })).join('')}</section>`).join('')}</div>`
    : `<div class="planning-agenda-empty"><strong>Agenda livre</strong><p>Nenhum item nos próximos 14 dias.</p>${addButton('events', 'Novo evento')}</div>`;
}

export function renderReferenceCalendar({ html, agendaFor, options = {}, now = new Date(), compact = false, birth = '' }) {
  const today = dateKey(now);
  const selected = options.selected || today;
  const mode = options.mode || 'week';
  const hasBirthday = isDateKey(birth);
  const getItems = (day) => {
    const records = agendaFor(day).filter(({ kind }) => {
      if (kind === 'Tarefa') return !options.hideTasks;
      if (kind === 'Hábito') return Boolean(options.showHabits);
      return true;
    });
    if (hasBirthday && !options.hideCelebrations && day >= birth && day.slice(5) === birth.slice(5)) {
      records.push({ title: 'Aniversário', kind: 'Celebração' });
    }
    if (!options.hideHolidays && day >= '2003-01-01') {
      const yearDay = day.slice(5);
      const title = fixedHolidays.get(yearDay);
      if (title && (yearDay !== '11-20' || day >= '2024-01-01')) records.unshift({ title, kind: 'Feriado' });
    }
    return records;
  };
  let surface;
  if (mode === 'month') surface = calendarMonth(selected, getItems, html, today, compact);
  else if (mode === 'agenda') surface = calendarAgenda(selected, getItems, html);
  else {
    const days = mode === 'day' ? [selected] : Array.from({ length: 7 }, (_, index) => followingDay(mondayOf(selected), index));
    surface = dayColumns(days, getItems, html, now, selected);
  }
  const monthSelection = compact && mode === 'month' ? getItems(selected) : null;
  const calendarIcons = compact ? { month: 'events', week: 'board', day: 'day', agenda: 'agenda' } : {};
  const filter = (action, icon, label, pressed) => actionButton(action, compact ? planningIcon(icon) : label, '', { pressed, ariaLabel: label });
  return `<section class="reference-planning reference-calendar" data-compact="${compact}" aria-label="Calendário">
    ${header(planningIcon('events'), 'Calendário', 'Eventos conectados a tarefas e projetos.',
      filter('plan-calendar-tasks', 'tasks', 'Tarefas', !options.hideTasks) +
      filter('plan-calendar-habits', 'repeat', 'Hábitos', Boolean(options.showHabits)) +
      filter('plan-calendar-holidays', 'events', 'Feriados nacionais de data fixa', !options.hideHolidays) +
      (hasBirthday ? filter('plan-calendar-celebrations', 'celebration', 'Celebrações', !options.hideCelebrations) : '') +
      (compact ? '' : addButton('events', 'Novo evento')))}
    <div class="planning-toolbar"><h2>${capitalize((mode === 'day' ? dayAndMonth : monthAndYear).format(parseDay(selected)))}</h2>
      ${arrows('plan-calendar')}${segmented(calendarModes, 'plan-calendar-mode', mode, 'Visualização do calendário', { icons: calendarIcons })}
    </div>
    <div class="planning-calendar-surface">${surface}</div>
    ${monthSelection ? `<section class="planning-day-summary"><h2>${capitalize(longDay.format(parseDay(selected)))}</h2>
      ${monthSelection.length ? monthSelection.map((item) => calendarItem(item, html, { day: selected })).join('') : '<p>Nenhum evento neste dia.</p>'}</section>` : ''}
    ${compact ? '<button type="button" class="planning-calendar-fab" data-action="add" data-collection="events" aria-label="Novo evento">+</button>' : ''}
  </section>`;
}

export function updateReferenceFinance(options, action, value, now = new Date()) {
  if (action === 'plan-finance-tab' && financeTabs.some(([key]) => key === value)) options.tab = value;
  else if (action === 'plan-finance-history' && /^(account|card):[A-Za-z0-9_-]{1,64}$/.test(value)) options.history = options.history === value ? '' : value;
  else if (action === 'plan-finance-summary' && summaryTabs.some(([key]) => key === value)) options.summary = value;
  else if (action === 'plan-finance-filter' && transactionTypes.some(([key]) => key === value)) options.filter = value;
  else if (action === 'plan-finance-step' && ['-1', '1'].includes(value)) options.month = followingMonth(options.month || dateKey(now), Number(value));
  else if (action === 'plan-finance-today') options.month = dateKey(now).slice(0, 7);
  else return false;
  return true;
}

function financeMetrics(items) {
  return `<div class="planning-finance-metrics">${items.map(([label, amount, caption]) => `<div><p>${label}</p><strong>${amount}</strong>${caption ? `<span>${caption}</span>` : ''}</div>`).join('')}</div>`;
}

function financeTransactions(rows, { html, money, dateLabel, fundingNames }, allowEdit = true) {
  if (!rows.length) return '<p class="planning-muted">Nenhum lançamento neste período.</p>';
  return `<ul class="planning-finance-records">${rows.map((item) => `<li>
    <span class="planning-transaction-icon" aria-hidden="true">${item.type === 'income' ? '↗' : '↘'}</span>
    <div><strong>${html(item.title)}</strong><small>${[dateLabel(item.date), item.category, fundingNames?.get(item.funding), installmentCaption(item)].filter(Boolean).map(html).join(' · ')}</small>
    ${item.tags?.length ? `<ul class="planning-transaction-tags" aria-label="Tags">${item.tags.map((tag) => `<li>${html(tag)}</li>`).join('')}</ul>` : ''}</div>
    <strong class="planning-amount-${item.type}">${html(money(item.type === 'income' ? item.cents : -item.cents))}</strong>
    ${allowEdit ? `<button type="button" class="planning-button" data-action="edit" data-collection="transactions" data-id="${html(item.id)}" aria-label="Editar ${html(item.title)}">Editar</button><button type="button" class="planning-button" data-action="delete" data-collection="transactions" data-id="${html(item.id)}" aria-label="Excluir ${html(item.title)}">Excluir</button>` : ''}
  </li>`).join('')}</ul>`;
}

function financeGoals(goals, html) {
  if (!goals.length) return '<p class="planning-muted">Nenhuma meta em andamento.</p>';
  return `<ul class="planning-goals">${goals.map((goal) => `<li><div><strong>${html(goal.title)}</strong>
    <button type="button" class="planning-button" data-action="edit" data-collection="goals" data-id="${html(goal.id)}" aria-label="Editar ${html(goal.title)}">Editar</button></div>
    ${goal.target ? `<progress max="${goal.target}" value="${Math.min(goal.value, goal.target)}" aria-label="Progresso de ${html(goal.title)}"></progress><small>${goal.value} de ${goal.target}${goal.unit ? ` ${html(goal.unit)}` : ''}</small>` : ''}</li>`).join('')}</ul>`;
}

function financeLedger({ state, html, money, dateLabel, recordActions, tab, month, today, history, rows }) {
  const isCard = tab === 'cards';
  const collection = isCard ? 'financeCards' : 'financeAccounts';
  const type = isCard ? 'card' : 'account';
  const entries = state[collection] ?? [];
  const payments = state.financePayments ?? [];
  const accountNames = new Map((state.financeAccounts ?? []).map(({ id, title }) => [id, title]));
  const cardNames = new Map((state.financeCards ?? []).map(({ id, title }) => [id, title]));
  const title = isCard ? 'Cartões' : 'Contas';
  const create = addButton(collection, isCard ? 'Novo cartão' : 'Nova conta');
  if (!entries.length) return `<section class="planning-finance-panel"><div class="planning-toolbar"><h2>${title}</h2>${create}</div>
    <p class="planning-muted">${isCard ? 'Cadastre um cartão para acompanhar as compras, o limite e os pagamentos.' : 'Cadastre uma conta ou carteira para acompanhar o saldo dos seus lançamentos.'}</p></section>`;
  const amounts = entries.map((row) => isCard
    ? cardOutstanding(row, state.transactions, payments, today)
    : accountBalance(row, state.transactions, payments, today));
  const total = amounts.reduce((sum, amount) => sum + (isCard ? Math.max(0, amount) : amount), 0);
  return `<section class="planning-finance-panel planning-ledger"><div class="planning-toolbar"><h2>${title}</h2>${create}</div>
    ${financeMetrics([[isCard ? 'Total em aberto hoje' : 'Saldo total de hoje', html(money(total))]])}
    <ul class="planning-ledger-items">${entries.map((row, index) => {
      const key = `${type}:${row.id}`;
      const active = key === history;
      const amount = amounts[index];
      const linked = rows.filter((item) => item.funding === key);
      const paid = payments.filter((payment) => payment[type] === row.id && payment.date.startsWith(`${month}-`))
        .sort((first, second) => second.date.localeCompare(first.date));
      const pay = isCard && amount > 0
        ? accountNames.size
          ? `<button class="planning-button" type="button" data-action="add" data-collection="financePayments" data-value="${html(row.id)}">Registrar pagamento</button>`
          : '<span class="planning-muted">Cadastre uma conta para registrar o pagamento.</span>' : '';
      return `<li><div class="planning-ledger-row"><div><h3>${html(row.title)}</h3><p>${isCard ? `Fechamento dia ${row.closeDay} · vencimento dia ${row.dueDay}` : html(row.type)}</p></div>
        <div class="planning-ledger-total"><strong>${html(money(isCard ? Math.abs(amount) : amount))}</strong><small>${isCard ? (amount < 0 ? 'Crédito no cartão' : 'Em aberto hoje') : 'Saldo hoje'}</small></div></div>
        ${isCard ? `<dl class="planning-ledger-details"><div><dt>Limite</dt><dd>${html(money(row.limitCents))}</dd></div><div><dt>Disponível</dt><dd>${html(money(Math.max(0, row.limitCents - Math.max(0, amount))))}</dd></div></dl>` : ''}
        <div class="planning-ledger-actions">${actionButton('plan-finance-history', active ? 'Ocultar histórico' : 'Ver histórico', key, { pressed: active })}
          <button type="button" class="planning-button" data-action="add" data-collection="transactions" data-value="${html(key)}">Adicionar lançamento</button>
          ${pay}${recordActions?.(collection, row) ?? ''}</div>
        ${active ? `<div class="planning-ledger-history"><h4>Lançamentos do mês</h4>${financeTransactions(linked, { html, money, dateLabel })}
          <h4>Pagamentos de cartão</h4>${paid.length ? `<ul class="planning-finance-records">${paid.map((payment) => {
            const other = isCard ? accountNames.get(payment.account) : cardNames.get(payment.card);
            const title = ['Pagamento', other].filter(Boolean).join(' · ');
            return `<li><div><strong>${html(title)}</strong><small>${html(dateLabel(payment.date))}</small></div><strong>${html(money(payment.cents))}</strong>
              ${recordActions?.('financePayments', { ...payment, title }) ?? ''}</li>`;
          }).join('')}</ul>` : '<p class="planning-muted">Nenhum pagamento neste mês.</p>'}</div>` : ''}</li>`;
    }).join('')}</ul></section>`;
}

function financeSummary({ state, html, money, dateLabel, month, today, last, summary }) {
  const projectionDay = today < last ? today : last;
  const opening = (state.financeAccounts ?? []).reduce((total, row) => total + row.openingCents, 0)
    - (state.financeCards ?? []).reduce((total, row) => total + (row.startingDebtCents ?? 0), 0);
  const balance = state.transactions.filter((item) => item.date <= projectionDay).reduce((total, item) => total + (item.type === 'income' ? item.cents : -item.cents), opening);
  const upcoming = state.transactions.filter((item) => item.date > projectionDay && item.date.startsWith(month));
  const future = [...upcoming.filter((item) => item.type === 'expense'),
    ...(month >= today.slice(0, 7) ? plannedSubscriptionExpenses(state, month, projectionDay) : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const expenseReserve = future.reduce((total, item) => total + item.cents, 0);
  const incomeForecast = upcoming.reduce((total, item) => total + (item.type === 'income' ? item.cents : 0), 0);
  const spendingStart = projectionDay.startsWith(month) ? parseDay(projectionDay).getDate() : 1;
  const days = Math.max(1, parseDay(last).getDate() - spendingStart + 1);
  const spendable = Math.max(0, Math.floor((balance - expenseReserve) / days));
  const goals = state.goals.filter((goal) => !goal.target || goal.value < goal.target);
  const formatted = (value) => html(money(value));
  if (summary === 'changes') {
    const current = monthSummary(state.transactions, month);
    const previous = monthSummary(state.transactions, followingMonth(month, -1));
    const income = current.income - previous.income;
    const expense = current.expense - previous.expense;
    return `<section class="planning-finance-panel"><h2>Variação em relação ao mês anterior</h2>${financeMetrics([['Receitas', formatted(income)], ['Despesas', formatted(expense)], ['Saldo do mês', formatted(income - expense)]])}</section>`;
  }
  if (summary === 'expenses') return `<section class="planning-finance-panel"><h2>Despesas do mês</h2>${financeTransactions(state.transactions.filter((item) => item.type === 'expense' && item.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date)), { html, money, dateLabel }, false)}</section>`;
  if (summary === 'forecast') return `<section class="planning-finance-panel"><h2>Previsão até o fim do mês</h2>${financeMetrics([['Saldo após lançamentos', formatted(balance)], ['Receitas programadas', formatted(incomeForecast)], ['Despesas programadas', formatted(expenseReserve)], ['Saldo projetado', formatted(balance + incomeForecast - expenseReserve)]])}</section>`;
  return `<div class="planning-finance-overview">
    <section class="planning-finance-panel planning-spendable"><h2>Disponível para gastar hoje</h2><strong>${formatted(spendable)}</strong><p>Saldo após as despesas previstas, dividido pelos dias do período.</p>
      ${financeMetrics([['Saldo após lançamentos', formatted(balance)], ['Próximas despesas', formatted(expenseReserve)], ['Metas em andamento', goals.length, 'Acompanhe o progresso']])}
    </section>
    <div class="planning-finance-stack"><section class="planning-finance-panel"><h2>Próximas despesas</h2>${future.length ? financeTransactions(future.slice(0, 4), { html, money, dateLabel }, false) : '<p class="planning-muted">Nenhuma despesa programada.</p>'}</section>
    <section class="planning-finance-panel"><h2>Metas em andamento</h2>${financeGoals(goals.slice(0, 3), html)}</section></div>
  </div>`;
}

export function renderReferenceFinance({ state, html, money, dateLabel, recordActions, options = {}, now = new Date() }) {
  const today = dateKey(now);
  const month = options.month || today.slice(0, 7);
  const last = followingDay(`${followingMonth(month, 1)}-01`, -1);
  const tab = options.tab || 'today';
  const summary = options.summary || 'summary';
  const filter = options.filter || 'all';
  const rows = state.transactions.filter((item) => item.date.startsWith(`${month}-`)).sort((a, b) => b.date.localeCompare(a.date));
  const totals = monthSummary(rows, month);
  const formatted = (value) => html(money(value));
  let body;
  if (tab === 'transactions') body = `<section class="planning-finance-panel"><div class="planning-toolbar"><h2>Lançamentos</h2>${segmented(transactionTypes, 'plan-finance-filter', filter, 'Filtrar lançamentos')}</div>${financeTransactions(rows.filter((item) => filter === 'all' || item.type === filter), { html, money, dateLabel, fundingNames: financeFundingNames(state) })}</section>`;
  else if (tab === 'accounts' || tab === 'cards') body = financeLedger({ state, html, money, dateLabel, recordActions, tab, month, today, history: options.history, rows });
  else if (tab === 'subscriptions') body = renderFinanceSubscriptions({ state, html, recordActions, money, today, month });
  else if (tab === 'shopping') body = renderFinanceShopping({ state, html, recordActions, money, today });
  else if (tab === 'goals') body = `<section class="planning-finance-panel"><div class="planning-toolbar"><h2>Metas</h2>${addButton('goals', 'Criar meta')}</div>${financeGoals(state.goals, html)}</section>`;
  else if (tab === 'analysis') body = `<section class="planning-finance-panel"><h2>Movimentação do mês</h2>${financeMetrics([['Receitas', formatted(totals.income)], ['Despesas', formatted(totals.expense)], ['Saldo do mês', formatted(totals.income - totals.expense)], ['Lançamentos', rows.length]])}</section>`;
  else body = financeSummary({ state, html, money, dateLabel, month, today, last, summary });
  const importButton = (className = '') => actionButton('plan-finance-import', `${planningIcon('import')} Importar`, '', { className });
  const sectionTabs = segmented(financeTabs, 'plan-finance-tab', tab, 'Áreas de finanças', {
    className: 'planning-finance-tabs', icons: { today: 'sun', transactions: 'repeat', accounts: 'finance', cards: 'invoices', goals: 'goals', analysis: 'analytics', subscriptions: 'reminders', shopping: 'home' },
  });
  const summaryControls = tab === 'today' ? segmented(summaryTabs, 'plan-finance-summary', summary, 'Resumo financeiro', { className: 'planning-finance-summary' }) : '';
  return `<section class="reference-planning reference-finance" aria-label="Finanças">
    ${header(planningIcon('finance'), 'Finanças', 'Quanto pode gastar hoje e o que falta para conquistar suas metas.', importButton() + addButton('transactions', 'Nova transação'))}
    ${state.transactions.length || tab !== 'today' ? '' : `<div class="planning-finance-import"><span aria-hidden="true">${planningIcon('piggyBank')}</span><h2>Comece pelo seu extrato</h2><p>Importe o extrato do seu banco em CSV ou OFX para calcular o saldo e montar seu plano. Você também pode lançar uma transação à mão.</p><div class="planning-actions">
      ${importButton('planning-primary')} ${addButton('transactions', 'Lançar à mão', '')}
    </div></div>`}
    <input type="file" id="reference-finance-csv" accept=".csv,text/csv,.ofx,application/x-ofx,application/ofx" hidden>
    <div class="planning-finance-controls">${sectionTabs}${summaryControls}${tab === 'shopping' ? '' : `<div class="planning-finance-period">
      ${actionButton('plan-finance-step', '‹', '-1', { ariaLabel: 'Mês anterior' })}
      ${actionButton('plan-finance-today', capitalize(monthAndYear.format(parseDay(`${month}-01`))), '', { ariaLabel: 'Ir para o mês atual' })}
      ${actionButton('plan-finance-step', '›', '1', { ariaLabel: 'Próximo mês' })}
    </div>`}</div>
    ${body}
  </section>`;
}

const csvHeaders = {
  date: ['data', 'date'],
  title: ['descricao', 'description', 'titulo', 'title', 'historico'],
  amount: ['valor', 'amount', 'montante'],
  type: ['tipo', 'type'],
  category: ['categoria', 'category'],
};

function csvRows(raw, separator) {
  const rows = [[]];
  let field = '';
  let quoted = false;
  for (let index = 0; index < raw.length; index++) {
    const character = raw[index];
    if (character === '"' && quoted && raw[index + 1] === '"') { field += character; index++; }
    else if (character === '"' && (quoted || !field)) quoted = !quoted;
    else if (!quoted && character === separator) { rows.at(-1).push(field.trim()); field = ''; }
    else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && raw[index + 1] === '\n') index++;
      rows.at(-1).push(field.trim());
      rows.push([]);
      field = '';
    } else field += character;
  }
  if (quoted) throw new Error('Revise as aspas no arquivo CSV.');
  rows.at(-1).push(field.trim());
  return rows;
}

function csvKey(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

function csvDate(value) {
  const br = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : value;
}

function isDateKey(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !date.startsWith('0000-') && dateKey(parseDay(date)) === date;
}

export function parseReferenceFinanceCsv(raw) {
  const clean = raw.replace(/^\uFEFF/, '').trim();
  const firstLine = clean.split(/\r?\n/, 1)[0];
  const separator = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';
  const [headers, ...rows] = csvRows(clean, separator);
  const fields = headers.map(csvKey);
  const fieldIndex = (name) => fields.findIndex((field) => csvHeaders[name].includes(field));
  const [dateIndex, titleIndex, amountIndex, typeIndex, categoryIndex] = ['date', 'title', 'amount', 'type', 'category'].map(fieldIndex);
  if ([dateIndex, titleIndex, amountIndex].includes(-1)) throw new Error('O CSV precisa conter as colunas Data, Descrição e Valor.');
  const transactions = [];
  for (const [index, row] of rows.entries()) {
    if (row.every((cell) => !cell)) continue;
    const date = csvDate(row[dateIndex] || '');
    const title = row[titleIndex] || '';
    const signed = (row[amountIndex] || '').replace(/R\$\s*/gi, '').trim();
    const cents = parseCents(signed.replace(/^[+-]\s*/, ''));
    const provided = csvKey(row[typeIndex] || '');
    const category = row[categoryIndex] || '';
    const type = ['receita', 'income', 'credito', 'entrada'].includes(provided) ? 'income'
      : ['despesa', 'expense', 'debito', 'saida'].includes(provided) ? 'expense'
        : provided ? '' : signed.startsWith('-') ? 'expense' : 'income';
    if (!isDateKey(date) || !title || title.length > 160 || !cents || !type) {
      throw new Error(`Confira data, descrição, valor e tipo na linha ${index + 2} do CSV.`);
    }
    if (category.length > 80) throw new Error(`A categoria na linha ${index + 2} do CSV ultrapassa 80 caracteres.`);
    if (transactions.length >= recordLimit) throw new Error(`Importe até ${recordLimit} transações por arquivo.`);
    transactions.push({ date, title, cents, type, ...(category ? { category } : {}) });
  }
  if (!transactions.length) throw new Error('O CSV precisa conter ao menos uma transação.');
  return transactions;
}

const ofxEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeOfxText(text) {
  return text.replace(/&(amp|lt|gt|quot|apos|#\d{1,7}|#x[a-f\d]{1,6});/gi, (entity, name) => {
    if (!name.startsWith('#')) return ofxEntities[name.toLowerCase()];
    const hexadecimal = name[1].toLowerCase() === 'x';
    const code = Number.parseInt(name.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
    return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : entity;
  });
}

export function parseReferenceFinanceOfx(raw, currency) {
  const statement = raw.match(/<OFX(?:\s[^>]*)?>([\s\S]*?)<\/OFX\s*>\s*$/i)?.[1];
  if (!statement) throw new Error('Selecione um extrato OFX válido.');
  const currencies = new Set(Array.from(statement.matchAll(/<CURDEF>\s*([A-Z]{3})\b/gi), ([, value]) => value.toUpperCase()));
  if (currency && [...currencies].some((value) => value !== currency)) {
    throw new Error(`O extrato usa uma moeda diferente da definida no Caderno (${currency}).`);
  }

  const transactionRanges = Array.from(statement.matchAll(/<STMTTRN\s*>\s*([\s\S]*?)<\/STMTTRN\s*>/gi));
  const openingCount = Array.from(statement.matchAll(/<STMTTRN\s*>/gi)).length;
  if (openingCount !== transactionRanges.length) throw new Error('O OFX contém uma transação incompleta.');
  if (!openingCount) throw new Error('O OFX precisa conter ao menos uma transação bancária ou de cartão.');
  if (openingCount > recordLimit) throw new Error(`Importe até ${recordLimit} transações por arquivo.`);

  return transactionRanges.map(([, transaction], index) => {
    const fields = Object.fromEntries(Array.from(transaction.matchAll(/<(DTPOSTED|TRNAMT|NAME|MEMO)>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]*))/gi), ([, key, cdata, value]) => [
      key.toUpperCase(), (cdata ?? decodeOfxText(value)).trim(),
    ]));
    const posted = fields.DTPOSTED?.match(/^(\d{4})(\d{2})(\d{2})(?:\d{6}(?:\.\d+)?(?:\[[^\]\r\n]+\])?)?$/);
    const date = posted ? `${posted[1]}-${posted[2]}-${posted[3]}` : '';
    const signed = fields.TRNAMT ?? '';
    const amount = signed.match(/^[+-]?(\d+)(?:[.,](\d+))?$/);
    const fraction = (amount?.[2] ?? '').replace(/0+$/, '');
    const cents = amount && parseCents(`${amount[1]},${fraction || '0'}`);
    const title = (fields.NAME || fields.MEMO || '').slice(0, 160);
    if (!isDateKey(date) || !title || !cents) {
      throw new Error(`Confira data, descrição e valor na transação ${index + 1} do OFX.`);
    }
    return { date, title, cents, type: signed.startsWith('-') ? 'expense' : 'income' };
  });
}

export async function parseReferenceFinanceStatement(file, currency) {
  const buffer = new Uint8Array(await file.arrayBuffer());
  let raw;
  if (buffer[0] === 255 && buffer[1] === 254) raw = new TextDecoder('utf-16le').decode(buffer);
  else if (buffer[0] === 254 && buffer[1] === 255) raw = new TextDecoder('utf-16be').decode(buffer);
  else {
    try {
      raw = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    } catch {
      raw = new TextDecoder('windows-1252').decode(buffer);
    }
  }
  const recognizedOfx = /^(?:OFXHEADER\s*:|<OFX\b|<\?xml[^>]*\?>\s*<\?OFX\b)/i.test(raw.trimStart());
  return recognizedOfx || /\.ofx$/i.test(file.name) ? parseReferenceFinanceOfx(raw, currency) : parseReferenceFinanceCsv(raw);
}
