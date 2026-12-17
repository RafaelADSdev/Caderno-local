import { moduleLabels } from './modules.js';
import { dateKey, monthSummary, parseDay, recentDays } from './model.js';
import { referenceModuleIcon } from './reference-navigation.js';
import { renderNewsFeedSurface } from './news-feed.js';
import { formatIslandClock, workoutElapsedSeconds } from './dynamic-island.js';

const moods = [
  ['Tenso', '😞'], ['Cansado', '🙁'], ['Neutro', '😐'], ['Bem', '🙂'], ['Muito bem', '😄'],
];
const energyLevels = ['Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'];
const capturePlaceholders = {
  task: 'O que precisa ser feito?',
  note: 'O que você quer anotar?',
};
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const fullDay = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' });
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const weekdays = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

function go(view, label) {
  return `<button type="button" class="home-text-button" data-view="${view}">${label}</button>`;
}

function add(collection, label) {
  return `<button type="button" class="home-text-button" data-action="add" data-collection="${collection}">${label}</button>`;
}

function emptyCard(icon, title, description, action) {
  return `<div class="home-card-empty">
    <span class="home-card-empty-icon">${referenceModuleIcon(icon)}</span>
    <strong>${title}</strong>${description ? `<p>${description}</p>` : ''}
    ${action ? `<div class="home-empty-action">${action}</div>` : ''}
  </div>`;
}

function card(key, icon, title, body, action = '') {
  return `<article class="home-card" data-home-reveal="${key}">
    <header class="home-card-header"><h3><span aria-hidden="true">${icon}</span>${title}</h3>${action}</header>
    ${body}
  </article>`;
}

function grid(title, cards, className = '', action = '', extra = '') {
  const visibleCards = cards.filter(Boolean);
  if (!visibleCards.length && !extra) return '';
  const id = `home-section-${title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')}`;
  return `<section class="home-group" aria-labelledby="${id}">
    <div class="home-group-header" data-home-reveal="section-${id}"><h2 id="${id}">${title}</h2>${action}</div>
    ${visibleCards.length ? `<div class="home-card-grid ${className}">${visibleCards.join('')}</div>` : ''}${extra}
  </section>`;
}

function renderCapture(projects, kind, html) {
  return `<form id="quick-capture" class="home-capture" data-kind="${kind}" data-home-reveal="capture">
    <fieldset class="home-capture-tabs" aria-label="Tipo de captura">
      <label><input type="radio" name="kind" value="task"${kind === 'task' ? ' checked' : ''}><span>${referenceModuleIcon('tasks')} Tarefa</span></label>
      <label><input type="radio" name="kind" value="note"${kind === 'note' ? ' checked' : ''}><span>${referenceModuleIcon('notes')} Nota</span></label>
    </fieldset>
    <label class="sr-only" for="capture">Texto da captura rápida</label>
    <textarea id="capture" name="capture" rows="2" maxlength="${kind === 'note' ? 30000 : 250}" placeholder="${capturePlaceholders[kind]}" required></textarea>
    <div class="home-capture-footer">
      <label class="home-project">${referenceModuleIcon('projects')}<span class="sr-only">Projeto da tarefa</span><select name="project">
        <option value="">Sem projeto</option>${projects.map((project) => `<option value="${html(project.id)}">${html(project.title)}</option>`).join('')}
      </select></label>
      <span class="home-capture-hint">Ex. Amanhã 14h #trabalho !alta</span>
      <button class="home-capture-submit" type="submit" aria-label="Adicionar ${kind === 'note' ? 'nota' : 'tarefa'}">↑</button>
    </div>
  </form>`;
}

export function updateReferenceHomeCapture(form) {
  const kind = form.elements.kind.value === 'note' ? 'note' : 'task';
  const input = form.elements.capture;
  form.dataset.kind = kind;
  input.placeholder = capturePlaceholders[kind];
  input.maxLength = kind === 'note' ? 30000 : 250;
  form.querySelector('button[type="submit"]').setAttribute('aria-label', kind === 'note' ? 'Adicionar nota' : 'Adicionar tarefa');
  return kind;
}

export function mountReferenceHomeMotion(body, previousBody, revealed) {
  const allowMotion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const progress = body.querySelector('.home-habit-track progress');
  if (progress) {
    const next = progress.position;
    const fill = progress.nextElementSibling;
    fill.style.transform = `scaleX(${next})`;
    progress.parentElement.classList.add('home-habit-track-ready');
    const before = previousBody?.querySelector('.home-habit-track progress')?.position;
    if (allowMotion && revealed.has('habits') && before !== undefined && before !== next) {
      fill.animate([{ transform: `scaleX(${before})` }, { transform: `scaleX(${next})` }], {
        duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)',
      });
    }
  }
  if (!allowMotion) return;

  if (previousBody) {
    for (const card of body.querySelectorAll('.home-card[data-home-reveal]')) {
      const { homeReveal } = card.dataset;
      if (!revealed.has(homeReveal)) continue;
      const before = previousBody.querySelector(`[data-home-reveal="${homeReveal}"]`)?.querySelectorAll('.home-stat strong');
      if (!before) continue;
      card.querySelectorAll('.home-stat strong').forEach((stat, index) => {
        if (!before[index] || before[index].textContent === stat.textContent) return;
        stat.animate([{ opacity: .35, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], {
          duration: 210, easing: 'cubic-bezier(.22, 1, .36, 1)',
        });
      });
    }
  }
  if (typeof IntersectionObserver !== 'function') return;

  function reveal(element, animate) {
    revealed.add(element.dataset.homeReveal);
    element.classList.remove('home-reveal-pending');
    if (animate) element.classList.add('home-reveal-enter');
    observer.unobserve(element);
  }

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && entry.target.isConnected) reveal(entry.target, !entry.target.matches(':focus-within'));
    }
  }, { threshold: .08 });

  for (const element of body.querySelectorAll('[data-home-reveal]')) {
    if (revealed.has(element.dataset.homeReveal)) continue;
    element.classList.add('home-reveal-pending');
    observer.observe(element);
  }
  const revealFocused = (event) => {
    const element = event.target.closest('[data-home-reveal]');
    if (element?.classList.contains('home-reveal-pending')) reveal(element, false);
    element?.classList.remove('home-reveal-enter');
  };
  const finishReveal = (event) => {
    if (event.animationName === 'home-content-enter') event.target.classList.remove('home-reveal-enter');
  };
  body.addEventListener('focusin', revealFocused);
  body.addEventListener('animationend', finishReveal);
  return () => {
    observer.disconnect();
    body.removeEventListener('focusin', revealFocused);
    body.removeEventListener('animationend', finishReveal);
  };
}

export function renderCheckIn(entry, html, { day, gratitude } = {}) {
  return `<form id="reference-home-checkin" class="home-checkin" data-id="${html(entry?.id || '')}"${day ? ` data-date="${html(day)}"` : ''}>
    <fieldset class="home-checkin-row"><legend>Humor</legend><div class="home-checkin-options">
      ${moods.map(([mood, face]) => `<label title="${mood}"><input type="radio" name="mood" value="${mood}"${mood === entry?.mood ? ' checked' : ''}><span aria-hidden="true">${face}</span><span class="sr-only">${mood}</span></label>`).join('')}
    </div></fieldset>
    <fieldset class="home-checkin-row"><legend>Energia</legend><div class="home-checkin-options home-energy-options">
      ${energyLevels.map((level, index) => `<label title="${level}"><input type="radio" name="energy" value="${level}"${level === entry?.energy ? ' checked' : ''}><span class="home-energy-bars" data-count="${index + 1}" aria-hidden="true">${'<i></i>'.repeat(5)}</span><span class="sr-only">${level}</span></label>`).join('')}
    </div></fieldset>
    <div class="home-checkin-entry"><label class="sr-only" for="home-diary-entry">Uma linha sobre o dia</label><input type="text" id="home-diary-entry" name="details" maxlength="220" placeholder="Uma linha sobre o dia…" value="${html((entry?.details || '').split(/\r?\n/, 1)[0])}">${day ? '' : '<button type="submit" aria-label="Salvar registro do dia" title="Salvar registro do dia">↵</button>'}</div>
    ${day ? `<label class="field collection-health-gratitude"><span>Gratidão do dia</span><textarea name="gratitude" maxlength="2000" rows="2" placeholder="Uma coisa boa do dia">${html(gratitude?.details || '')}</textarea></label>
      <button type="submit" class="button button-primary collection-action">Salvar registro do dia</button>` : ''}
  </form>`;
}

function status(value, label) {
  return `<p class="home-stat"><strong>${value}</strong><span>${label}</span></p>`;
}

function quiet(copy) {
  return `<p class="home-quiet">${copy}</p>`;
}

function latestDated(records) {
  return records.reduce((latest, item) => !latest || item.date > latest.date ? item : latest, null);
}

function readableDate(day) {
  return day ? shortDate.format(parseDay(day)).replace('.', '') : '';
}

function recordButton(collection, item, html) {
  return `<button class="home-record-link" type="button" data-action="edit" data-collection="${collection}" data-id="${html(item.id)}">${html(item.title)}</button>`;
}

function homeList(items, metadata, html, collection) {
  return `<ul class="home-records">${items.map((item) => {
    const detail = metadata(item);
    return `<li>${collection ? recordButton(collection, item, html) : `<strong>${html(item.title)}</strong>`}
      ${detail ? `<span>${html(detail)}</span>` : ''}</li>`;
  }).join('')}</ul>`;
}

function renderAgenda(items, today, html) {
  if (!items.length) {
    return emptyCard('events', 'Agenda livre', 'Sem compromissos nos próximos sete dias.', add('events', 'Criar evento'));
  }
  return homeList(items.slice(0, 4), ({ date, kind, time }) =>
    [date === today ? 'Hoje' : readableDate(date), time || '', kind].filter(Boolean).join(' · '), html);
}

function monthsThrough(today) {
  const selected = parseDay(`${today.slice(0, 7)}-01`);
  return Array.from({ length: 6 }, (_, index) => {
    const month = new Date(selected);
    month.setMonth(month.getMonth() + index - 5);
    return { month: dateKey(month).slice(0, 7), label: monthName.format(month).replace('.', '') };
  });
}

function renderFinance(transactions, month, today, money, html) {
  const amounts = monthsThrough(today).map(({ month, label }) => ({ label, ...monthSummary(transactions, month) }));
  const summary = `<div class="home-card-numbers home-finance-summary">
      ${status(html(money(month.income - month.expense)), 'Saldo do mês')}
      ${status(html(money(month.income)), 'Receitas')}
      ${status(html(money(month.expense)), 'Despesas')}
    </div>`;
  if (!amounts.some(({ income, expense }) => income || expense)) {
    return summary + emptyCard('finance', 'Nenhum lançamento recente', 'Registre receitas e despesas para acompanhar o saldo.', add('transactions', 'Adicionar lançamento'));
  }
  const max = Math.max(...amounts.flatMap(({ income, expense }) => [income, expense]));
  return `${summary}<div class="home-chart-heading"><strong>Últimos 6 meses</strong>
    <span class="home-finance-legend"><span>Receitas</span><span>Despesas</span></span></div>
    <ul class="home-series home-finance-series" aria-label="Receitas e despesas por mês">
    ${amounts.map(({ label, income, expense }) => `<li>
      <span>${label}</span><div class="home-series-bars">
        <progress class="home-finance-income" max="${max}" value="${income}" aria-label="${label}, receitas: ${html(money(income))}" title="${html(money(income))}"></progress>
        <progress class="home-finance-expense" max="${max}" value="${expense}" aria-label="${label}, despesas: ${html(money(expense))}" title="${html(money(expense))}"></progress>
      </div></li>`).join('')}
    </ul>`;
}

function minutesLabel(minutes) {
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}

function renderFocus(records, today, html) {
  const days = recentDays(7, parseDay(today));
  const totals = new Map(days.map((day) => [day, 0]));
  for (const record of records) {
    if (totals.has(record.date)) totals.set(record.date, totals.get(record.date) + record.minutes);
  }
  const minutes = Array.from(totals.values()).reduce((total, daily) => total + daily, 0);
  if (!minutes) return emptyCard('focus', 'Sem registros de foco', 'Nenhum tempo registrado nos últimos sete dias.', go('focus', 'Abrir foco'));
  const max = Math.max(...totals.values());
  return `<div class="home-card-numbers">
    ${status(minutesLabel(minutes), 'Nos últimos 7 dias')}
    ${status(minutesLabel(Math.round(minutes / 7)), 'Média por dia')}
  </div>
  <ul class="home-series" aria-label="Tempo registrado por dia">
    ${days.map((day) => {
      const label = day === today ? 'Hoje' : readableDate(day);
      const minutes = totals.get(day);
      return `<li><time datetime="${day}">${label}</time>
        <progress max="${max}" value="${minutes}" aria-label="${html(label)}, ${minutesLabel(minutes)}"></progress>
        <span class="home-series-value">${minutesLabel(minutes)}</span></li>`;
    }).join('')}
  </ul>`;
}

function renderFocusByItem(state, today, html) {
  const monday = parseDay(today);
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  const firstDay = dateKey(monday);
  const totals = new Map();
  for (const session of state.work) {
    if (!session.focusSession || !session.focusTarget || session.date < firstDay || session.date > today) continue;
    const known = totals.get(session.focusTarget);
    totals.set(session.focusTarget, { title: known?.title ?? session.title, minutes: (known?.minutes ?? 0) + session.minutes });
  }
  const items = [...totals.values()].filter(({ minutes }) => minutes > 0).sort((left, right) => right.minutes - left.minutes);
  if (!items.length) return emptyCard('focus', 'Nenhuma atividade com foco nesta semana',
    'Escolha uma atividade para acompanhar o tempo de foco aqui.',
    '<button type="button" class="home-text-button" data-action="begin-focus">Começar um foco</button>');
  return homeList(items.slice(0, 5), ({ minutes }) => minutesLabel(minutes), html);
}

function renderCompletion(tasks, today, html) {
  const done = tasks.filter((task) => task.done && task.completedDate && task.completedDate <= today);
  const counts = new Map();
  const months = new Map();
  for (const { completedDate } of done) {
    counts.set(completedDate, (counts.get(completedDate) || 0) + 1);
    const month = completedDate.slice(0, 7);
    months.set(month, (months.get(month) || 0) + 1);
  }
  const date = parseDay(today);
  const dayOfWeek = (date.getDay() + 6) % 7;
  const days = recentDays(50 + dayOfWeek, date);
  const oneMonth = months.get(today.slice(0, 7)) || 0;
  return `<div class="home-completion">
    <fieldset class="home-completion-switch"><legend class="sr-only">Período das tarefas concluídas</legend>
      <label><input name="home-completion-mode" type="radio" value="days" checked><span>Por dia</span></label>
      <label><input name="home-completion-mode" type="radio" value="months"><span>Por mês</span></label>
    </fieldset>
    <div class="home-completion-days">
      <div class="home-heatmap-labels" aria-hidden="true">${weekdays.map((label) => `<span>${label}</span>`).join('')}</div>
      <ol class="home-heatmap" role="list" aria-label="Conclusões das últimas oito semanas">
        ${days.map((day) => {
          const count = counts.get(day) ?? 0;
          const label = `${fullDay.format(parseDay(day))}: ${count} ${count === 1 ? 'tarefa concluída' : 'tarefas concluídas'}`;
          return `<li data-level="${Math.min(count, 4)}"${day === today ? ' aria-current="date"' : ''} title="${html(label)}">
          <time datetime="${day}" class="sr-only">${html(label)}</time>
          ${count ? `<span aria-hidden="true">${count > 99 ? '99+' : count}</span>` : ''}</li>`;
        }).join('')}${'<li class="home-heatmap-empty" aria-hidden="true"></li>'.repeat(56 - days.length)}
      </ol>
    </div>
    <ol class="home-completion-months" aria-label="Conclusões por mês">${monthsThrough(today).map(({ month, label }) =>
      `<li><time datetime="${month}">${label}</time><strong>${months.get(month) || 0}</strong></li>`
    ).join('')}</ol>
    ${status(oneMonth, 'concluídas neste mês')}
  </div>`;
}

function renderReading(books, html) {
  const book = books[0];
  if (!book) return emptyCard('reading', 'Sem leitura em andamento', 'Marque um livro como “Lendo” para acompanhar as páginas.', go('reading', 'Abrir Leitura'));
  return `<div class="home-reading">
    ${recordButton('reading', book, html)}
    ${book.author ? quiet(html(book.author)) : ''}
    ${book.target ? `<progress value="${Math.min(book.value, book.target)}" max="${book.target}" aria-label="Páginas lidas"></progress>` : ''}
    ${quiet(book.target ? `${book.value} de ${book.target} páginas` : `${book.value} páginas lidas`)}
  </div>`;
}

function sourceLabel(article) {
  if (article.source) return article.source;
  if (!article.url) return '';
  try { return new URL(article.url).hostname; } catch { return ''; }
}

function renderNews(articles, html) {
  if (!articles.length) return emptyCard('news', 'Nenhum artigo salvo', 'Guarde links para ler mais tarde.', add('news', 'Guardar artigo'));
  const recent = [...articles].sort((left, right) => right.date.localeCompare(left.date)).slice(0, 4);
  return homeList(recent, (article) => [sourceLabel(article), readableDate(article.date)].filter(Boolean).join(' · '), html, 'news');
}

function renderHabitCard(habits, today, html) {
  const checked = habits.filter((habit) => habit.checks.includes(today)).length;
  if (!habits.length) return emptyCard('habits', 'Nenhum hábito para hoje', '', add('habits', 'Criar hábito'));
  return `<div class="home-habit-progress"><div class="home-habit-track">
      <progress aria-label="Hábitos concluídos hoje" max="${habits.length}" value="${checked}"></progress><span class="home-habit-fill" aria-hidden="true"></span>
    </div><span>${checked}/${habits.length}</span></div>
    <ul class="home-habit-list">${habits.slice(0, 3).map((habit) => {
      const done = habit.checks.includes(today);
      return `<li><button type="button" data-action="check-habit" data-id="${html(habit.id)}" aria-pressed="${done}"><span aria-hidden="true">${done ? '✓' : ''}</span>${html(habit.title)}</button></li>`;
    }).join('')}</ul>`;
}

export function renderReferenceHome({
  name, greeting, dateLabel, coverShift, state, hiddenModules, pending, today, month, agenda, upcoming = agenda,
  html, money, taskList, captureKind = 'task', todayExtras = [], rhythmExtras = [], newsFeed = null, workoutSession = null,
}) {
  const checkIn = state.diary.find((entry) => entry.id === 'checkin-' + today);
  const workout = latestDated(state.training);
  const books = state.reading.filter((book) => book.status === 'Lendo');
  const openGoals = state.goals.filter((goal) => !goal.target || goal.value < goal.target);
  const openProjects = state.projects.filter((project) => project.status !== 'Concluído');
  const byModule = (key, ...args) => hiddenModules.has(key) ? '' : card(key, ...args);
  const icon = referenceModuleIcon;
  const extraModules = ['home', 'baby', 'studies', 'media', 'clients', 'invoices', 'files', 'review']
    .filter((key) => !hiddenModules.has(key));

  const summary = [
    ['tasks', 'Pendentes', pending.length],
    ['events', 'Agenda hoje', upcoming.filter(item => item.date === today).length],
    ['habits', 'Hábitos', state.habits.filter(habit => habit.checks.includes(today)).length + '/' + state.habits.length],
  ].filter(([key]) => !hiddenModules.has(key));

  return `<section class="reference-home" aria-labelledby="today-greeting">
    <div class="reference-home-cover" aria-hidden="true"><chromatic-wave shift="${coverShift}" autoplay></chromatic-wave></div>
    <header class="reference-home-intro">
      <h1 id="today-greeting">${html(greeting)}${name ? `, ${html(name)}` : ''}</h1>
      <p>${html(dateLabel)}</p>
    </header>
    <div class="reference-home-body">
      ${summary.length ? `<nav class="day-summary" aria-label="Resumo do dia">${summary.map(([key, label, value]) =>
        `<button type="button" data-view="${key}">${icon(key)}<strong>${value}</strong><span>${label}</span></button>`
      ).join('')}</nav>` : ''}
      ${renderCapture(state.projects, captureKind === 'note' ? 'note' : 'task', html)}
      ${grid('Hoje', [
    byModule('diary', icon('diary'), 'Como foi hoje?', renderCheckIn(checkIn, html), go('diary', 'Diário')),
    byModule('habits', icon('habits'), 'Hábitos de hoje', renderHabitCard(state.habits, today, html), go('habits', 'Ver hábitos')),
    byModule('tasks', icon('tasks'), 'Tarefas', pending.length ? taskList(pending.slice(0, 3), true)
      : emptyCard('tasks', 'Nenhuma tarefa pendente', '', add('tasks', 'Criar tarefa')), pending.length ? add('tasks', '+ Nova tarefa') : ''),
    byModule('events', icon('events'), 'Agenda', renderAgenda(upcoming, today, html), go('events', 'Calendário')),
    byModule('training', icon('training'), 'Último treino', `${workoutSession?.active ? `<div class="home-workout-live">
        <div><span>${workoutSession.running ? 'Treino ao vivo' : 'Treino pausado'}</span><strong data-workout-clock>${formatIslandClock(workoutElapsedSeconds(workoutSession))}</strong></div>
        <div class="home-workout-live-actions">
          <button type="button" class="home-text-button" data-action="workout-toggle">${workoutSession.running ? 'Pausar' : 'Retomar'}</button>
          <button type="button" class="home-text-button" data-action="workout-finish">Finalizar</button>
        </div>
      </div>` : ''}${workout
      ? homeList([workout], (row) => [readableDate(row.date), row.category, row.minutes ? minutesLabel(row.minutes) : ''].filter(Boolean).join(' · '), html, 'training')
      : workoutSession?.active ? '' : emptyCard('training', 'Nenhum treino registrado', 'Adicione uma sessão para acompanhar sua evolução.', add('training', 'Registrar treino'))}`, `<div class="home-card-header-actions">${workoutSession?.active ? '' : '<button type="button" class="home-text-button" data-action="workout-start" data-value="Musculação">Ao vivo</button>'}${go('training', 'Academia')}</div>`),
    ...todayExtras,
  ], '', `<button type="button" class="home-customize" data-view="manage-modules"><span aria-hidden="true">⚙</span> Personalizar</button>`)}
      ${grid('Progresso', [
    byModule('reading', icon('reading'), 'Lendo agora', renderReading(books, html), books.length ? go('reading', 'Estante') : ''),
    byModule('goals', icon('goals'), 'Metas', openGoals.length ? status(openGoals.length, 'em andamento') :
      emptyCard('goals', 'Nenhuma meta ativa', '', add('goals', 'Criar meta')), go('goals', 'Ver metas')),
    byModule('projects', icon('projects'), 'Projetos', openProjects.length
      ? homeList(openProjects.slice(0, 3), (project) => [project.status, readableDate(project.date)].filter(Boolean).join(' · '), html, 'projects')
      : emptyCard('projects', 'Nenhum projeto em andamento', 'Reúna as tarefas de um trabalho em um projeto.', add('projects', 'Criar projeto')), go('projects', 'Ver projetos')),
    byModule('finance', icon('finance'), 'Finanças do mês', renderFinance(state.transactions, month, today, money, html), go('finance', 'Ver finanças')),
  ])}
      ${grid('Ritmo', [
    byModule('focus', icon('focus'), 'Tempo de foco', renderFocus(state.work.filter((entry) => entry.focusSession !== false), today, html), go('focus', 'Produtividade')),
    hiddenModules.has('focus') ? '' : card('focus-items', icon('focus'), 'Foco por item', renderFocusByItem(state, today, html), go('focus', 'Produtividade')),
    ...rhythmExtras,
    hiddenModules.has('tasks') ? '' : card('completed-tasks', icon('tasks'), 'Tarefas concluídas', renderCompletion(state.tasks, today, html), go('tasks', 'Ver tarefas')),
  ], 'home-card-grid-rich')}
      ${grid('Mais', [
    byModule('notes', icon('notes'), 'Notas recentes', state.notes.length
      ? homeList(state.notes.slice(0, 3), (note) => readableDate(note.updated), html, 'notes')
      : emptyCard('notes', 'Nenhuma nota salva', '', add('notes', 'Escrever nota')), go('notes', 'Ver notas')),
    byModule('news', icon('news'), newsFeed ? 'Notícias' : 'Notícias salvas', newsFeed
      ? `<div class="home-news-feed" data-feed-surface="home">${renderNewsFeedSurface('home', newsFeed, html)}</div>`
      : renderNews(state.news, html), go('news', newsFeed ? 'Ver todas' : 'Ver notícias')),
  ], 'home-card-grid-rich', extraModules.length ? go('modules', 'Todos os módulos') : '',
    extraModules.length ? `<div class="home-module-links" data-home-reveal="module-links">${extraModules.map((key) => go(key, moduleLabels[key])).join('')}</div>` : '')}
    </div>
  </section>`;
}
