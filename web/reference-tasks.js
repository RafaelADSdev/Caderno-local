import { parseDay, recentDays } from './model.js';
import { isHabitScheduled, priorities, taskStatuses, taskStatusLabel } from './modules.js';
import { referenceModuleIcon } from './reference-navigation.js';

const taskDefaults = { folder: '', query: '', project: '', priority: '', created: '', completed: false, order: 'priority', display: 'list', stage: taskStatuses[0] };
const priorityRank = { Urgente: 0, Alta: 1, Média: 2, Baixa: 3, Normal: 4 };
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const fold = (value) => value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
const addButton = (collection, label) => `<button type="button" class="button button-primary reference-button" data-action="add" data-collection="${collection}">${referenceModuleIcon('add')} ${label}</button>`;

function optionButtons(field, choices, selected, html) {
  return choices.map(([value, label]) => `<button type="button" data-task-option="${field}" data-value="${html(value)}" aria-pressed="${value === selected}">${label}</button>`).join('');
}

function selectFilter(field, label, choices, selected, html) {
  const icon = { project: referenceModuleIcon('projects'), priority: '−', created: referenceModuleIcon('events') }[field];
  return `<label class="reference-task-select" data-filter="${field}">${icon}<select aria-label="${label}" data-task-option="${field}"><option value="">${label}</option>${choices.map(([value, text]) => `<option value="${html(value)}" ${value === selected ? 'selected' : ''}>${html(text)}</option>`).join('')}</select></label>`;
}

function taskFilters({ state, html, options }) {
  return `<div class="reference-task-filters" aria-label="Filtrar tarefas" role="group">
    <label class="reference-task-search">${referenceModuleIcon('search')}<input type="search" id="ref-task-search" aria-label="Filtrar tarefas" placeholder="Filtrar tarefas..." value="${html(options.query)}" autocomplete="off"></label>
    ${selectFilter('project', 'Projeto', state.projects.map(({ id, title }) => [id, title]), options.project, html)}
    ${selectFilter('priority', 'Prioridade', priorities.map((name) => [name, name]), options.priority, html)}
    ${selectFilter('created', 'Criada em', [['today', 'Hoje'], ['week', 'Últimos 7 dias'], ['month', 'Últimos 30 dias']], options.created, html)}
    <button type="button" class="reference-task-filter-button" data-task-option="completed" data-value="${!options.completed}" aria-pressed="${options.completed}">${referenceModuleIcon('tasks')} Concluídas</button>
  </div>`;
}

function folderControls({ state, html, options }) {
  const countPerFolder = new Map();
  for (const task of state.tasks) countPerFolder.set(task.folder, (countPerFolder.get(task.folder) ?? 0) + 1);
  const folders = (state.taskFolders ?? []).map(({ id, title }) => [id, `${referenceModuleIcon('projects')} ${html(title)} <small>${countPerFolder.get(id) ?? 0}</small>`]);
  return `<div class="reference-task-folders" role="group" aria-label="Pastas de tarefas">
    ${optionButtons('folder', [['', `Todas <small>${state.tasks.length}</small>`], ...folders], options.folder, html)}
    <button type="button" class="reference-task-new-folder" data-action="add-task-folder">${referenceModuleIcon('projects')} Nova pasta</button>
  </div>`;
}

function quickEntry(options, html) {
  const orders = [['priority', '≡', 'Prioridade'], ['recent', '◷', 'Mais recentes'], ['manual', '⠿', 'Manual']];
  return `<div class="reference-task-entry">
    <form id="ref-task-quick" class="reference-task-quick">
      <button type="submit" aria-label="Adicionar tarefa" title="Adicionar tarefa">${referenceModuleIcon('add')}</button>
      <input type="text" name="capture" aria-label="Adicionar tarefa com captura rápida" maxlength="250" placeholder="Adicionar tarefa...  use #tag, !alta, amanhã" required autocomplete="off">
    </form>
    <div class="reference-task-segments" role="group" aria-label="Ordenar tarefas">
      ${optionButtons('order', orders.map(([value, glyph, label]) => [value,
        `<span class="reference-task-order-icon" aria-hidden="true">${glyph}</span><span class="reference-task-order-label">${label}</span>`,
      ]), options.order, html)}
    </div>
  </div>`;
}

function filterTasks(state, today, options, board) {
  const projectNames = new Map(state.projects.map(({ id, title }) => [id, title]));
  const query = fold(options.query.trim());
  const recent = { today, week: recentDays(7, parseDay(today))[0], month: recentDays(30, parseDay(today))[0] };
  const createdAfter = recent[options.created] ?? '';
  const tasks = state.tasks.filter((task) =>
    (options.completed || !task.done)
    && (board || !options.folder || task.folder === options.folder)
    && (!options.project || task.project === options.project)
    && (!options.priority || task.priority === options.priority)
    && (!createdAfter || (task.created >= createdAfter && task.created <= today))
    && (!query || fold(`${task.title} ${task.tag ? '#' + task.tag : ''} ${projectNames.get(task.project) ?? ''} ${task.description ?? ''}`).includes(query)));

  if (options.order === 'recent') tasks.sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''));
  if (options.order === 'priority') tasks.sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]
    || (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31'));
  return tasks;
}

export function moveReferenceTaskOrder(state, today, filters, id, direction) {
  if (filters.order !== 'manual' || filters.display !== 'list' || !['previous', 'next'].includes(direction)) return null;
  const task = state.tasks.find((row) => row.id === id);
  if (!task) return null;
  const visible = filterTasks(state, today, { ...taskDefaults, ...filters }, false).filter((row) => row.status === task.status);
  const index = visible.findIndex((row) => row.id === id);
  const neighbor = visible[index + (direction === 'previous' ? -1 : 1)];
  if (index < 0 || !neighbor) return null;
  const tasks = [...state.tasks];
  const from = tasks.indexOf(task);
  const to = tasks.indexOf(neighbor);
  [tasks[from], tasks[to]] = [tasks[to], tasks[from]];
  return tasks;
}

function editTitle(task, html) {
  return `<button type="button" class="reference-task-title" data-action="edit" data-collection="tasks" data-id="${html(task.id)}">${html(task.title)}</button>`;
}

function taskDetails(task, today, html) {
  const overdue = !task.done && task.due && task.due < today;
  return `<span class="reference-task-priority" data-priority="${html(task.priority)}">${html(task.priority)}</span>
    ${task.tag ? `<span class="reference-task-tag">#${html(task.tag)}</span>` : ''}
    ${task.due ? `<time class="reference-task-date${overdue ? ' is-overdue' : ''}" datetime="${html(task.due)}">${referenceModuleIcon('events')} ${html(dayFormat.format(parseDay(task.due)))}${task.time ? ` · ${html(task.time)}` : ''}</time>` : ''}`;
}

function pinButton(kind, item, pinnedIsland, html, compact = true) {
  const isPinned = pinnedIsland?.kind === kind && pinnedIsland?.id === item.id;
  const id = html(item.id);
  const title = html(item.title);
  if (!globalThis.CadernoAndroidIsland) return '';
  const label = isPinned ? 'Desafixar da barra de status' : 'Fixar na barra de status';
  return `<button type="button" class="${compact ? 'reference-pin-button' : 'button button-secondary reference-pin-button'}" data-action="pin-island" data-kind="${kind}" data-id="${id}" aria-pressed="${isPinned}" aria-label="${label}: ${title}" title="${label}">${referenceModuleIcon('pin')}${compact ? '' : `<span>${isPinned ? 'Fixado' : 'Fixar'}</span>`}</button>`;
}

function taskRow(task, today, html, order, pinnedIsland) {
  const id = html(task.id);
  const title = html(task.title);
  const reorder = (direction, symbol, label) => `<button type="button" class="reference-task-order-button" data-action="reference-task-order" data-id="${id}" data-value="${direction}" aria-label="${label}: ${title}" title="${label}"${order[direction] ? '' : ' disabled'}>${symbol}</button>`;
  return `<li class="reference-task-row${task.done ? ' is-complete' : ''}">
    <input type="checkbox" data-action="check-task" data-id="${id}" ${task.done ? 'checked' : ''} aria-label="${task.done ? 'Reabrir' : 'Concluir'} ${html(task.title)}">
    ${editTitle(task, html)}
    <div class="reference-task-meta">${taskDetails(task, today, html)}</div>
    <div class="reference-task-row-actions">${task.done ? '' : pinButton('task', task, pinnedIsland, html, true)}${order ? reorder('previous', '↑', 'Mover tarefa para cima') + reorder('next', '↓', 'Mover tarefa para baixo') : ''}<button type="button" class="reference-task-delete" data-action="delete" data-collection="tasks" data-id="${id}" aria-label="Excluir ${title}" title="Excluir tarefa">${referenceModuleIcon('close')}</button></div>
  </li>`;
}

function kanbanCard(task, today, html, pinnedIsland) {
  return `<article class="reference-kanban-card" draggable="true" data-task-card="${html(task.id)}">
    <div class="reference-kanban-card-title">${editTitle(task, html)}<div class="reference-kanban-card-controls">${task.done ? '' : pinButton('task', task, pinnedIsland, html, true)}<button type="button" class="reference-kanban-drag" aria-label="Mover tarefa: ${html(task.title)}" aria-expanded="false">⠿</button></div></div>
    <div class="reference-task-meta">${taskDetails(task, today, html)}</div>
    <details class="reference-kanban-move"><summary>Mover para…</summary>
      <select data-action="move-task" data-id="${html(task.id)}" aria-label="Etapa de ${html(task.title)}">${taskStatuses.map((status) => `<option value="${html(status)}" ${task.status === status ? 'selected' : ''}>${html(taskStatusLabel(status))}</option>`).join('')}</select>
    </details>
  </article>`;
}

export function mountMobileKanban(boardRoot) {
  if (!boardRoot) return;
  const mobile = matchMedia('(max-width: 580px)');
  const targets = boardRoot.querySelector('.reference-kanban-targets');
  let press;
  let openedCard;
  let drag;
  let ignoredClick;
  const cancelPress = () => {
    clearTimeout(press?.timer);
    press = undefined;
  };
  const setTarget = (event) => {
    const candidate = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-kanban-target]');
    const target = candidate && targets.contains(candidate) && candidate.dataset.kanbanTarget !== drag.select.value ? candidate : null;
    if (target === drag.target) return;
    drag.target?.removeAttribute('data-active');
    target?.setAttribute('data-active', '');
    drag.target = target;
  };
  const clearDrag = () => {
    if (!drag) return;
    drag.target?.removeAttribute('data-active');
    drag.card.removeAttribute('data-touch-dragging');
    targets.hidden = true;
    drag = undefined;
  };

  boardRoot.addEventListener('pointerdown', (event) => {
    if (!mobile.matches || !event.isPrimary || event.button !== 0) return;
    openedCard = undefined;
    ignoredClick = undefined;
    const card = event.target.closest('[data-task-card]');
    const menu = card?.querySelector('.reference-kanban-move');
    const handle = event.target.closest('.reference-kanban-drag');
    if (handle && menu) {
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
      drag = { card, handle, select: menu.querySelector('select'), pointerId: event.pointerId, x: event.clientX, y: event.clientY };
      return;
    }
    if (event.pointerType !== 'touch' || event.target.closest('summary, select')) return;
    if (!menu || menu.open) return;
    const { pointerId, clientX, clientY } = event;
    const timer = setTimeout(() => {
      if (!card.isConnected) return;
      menu.open = true;
      openedCard = card;
      cancelPress();
    }, 480);
    press = { card, clientX, clientY, pointerId, timer };
  });
  boardRoot.addEventListener('pointermove', (event) => {
    if (drag?.pointerId === event.pointerId) {
      if (targets.hidden && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) >= 10) {
        targets.hidden = false;
        drag.card.setAttribute('data-touch-dragging', '');
        ignoredClick = drag.handle;
      }
      if (!targets.hidden) setTarget(event);
      return;
    }
    if (press?.pointerId === event.pointerId && Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 10) cancelPress();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) boardRoot.addEventListener(type, cancelPress);
  boardRoot.addEventListener('pointerup', (event) => {
    if (drag?.pointerId !== event.pointerId) return;
    event.stopPropagation();
    if (!targets.hidden) setTarget(event);
    const { select, target } = drag;
    clearDrag();
    if (target) {
      select.value = target.dataset.kanbanTarget;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  boardRoot.addEventListener('lostpointercapture', (event) => {
    if (drag?.pointerId === event.pointerId) clearDrag();
  });
  boardRoot.addEventListener('contextmenu', (event) => {
    const card = event.target.closest('[data-task-card]');
    if (card && (card === drag?.card || card === press?.card || card === openedCard)) event.preventDefault();
  });
  boardRoot.addEventListener('click', (event) => {
    const handle = event.target.closest('.reference-kanban-drag');
    if (handle) {
      if (handle !== ignoredClick || event.detail === 0) {
        const menu = handle.closest('[data-task-card]').querySelector('.reference-kanban-move');
        menu.open = !menu.open;
        if (menu.open) menu.querySelector('select').focus();
      }
      ignoredClick = undefined;
      return;
    }
    if (!openedCard || !event.detail || !openedCard.contains(event.target)) return;
    openedCard = undefined;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  for (const menu of boardRoot.querySelectorAll('.reference-kanban-move')) {
    menu.addEventListener('toggle', () => {
      menu.closest('[data-task-card]').querySelector('.reference-kanban-drag').setAttribute('aria-expanded', String(menu.open));
    });
  }
}

export function renderReferenceTaskResults({ state, html, today, options: filters, board = false, pinnedIsland = null }) {
  const options = { ...taskDefaults, ...filters };
  const tasks = filterTasks(state, today, options, board);
  const asBoard = board || options.display === 'board';
  const grouped = new Map(taskStatuses.map((status) => [status, []]));
  for (const task of tasks) (grouped.get(task.status) ?? grouped.get('Fila')).push(task);
  if (asBoard) {
    const active = taskStatuses.includes(options.stage) ? options.stage : taskDefaults.stage;
    const stages = taskStatuses.map((status, index) => `<button type="button" data-task-option="stage" data-value="${html(status)}" data-stage="${index}"
      aria-controls="reference-kanban-stage-${index}" aria-pressed="${status === active}"><i aria-hidden="true"></i><span>${html(taskStatusLabel(status))}</span><strong>${grouped.get(status).length}</strong></button>`).join('');
    const dots = taskStatuses.map((status, index) => `<button type="button" data-kanban-dot="${html(status)}" aria-controls="reference-kanban-stage-${index}"
      aria-label="${html(taskStatusLabel(status))}" aria-pressed="${status === active}"></button>`).join('');
    return `<div class="reference-kanban-stage-tabs" role="group" aria-label="Etapas do Kanban">${stages}</div>
    <div class="reference-kanban-dots" role="group" aria-label="Posição no Kanban">${dots}</div>
    <div class="reference-kanban" aria-label="Quadro Kanban">${taskStatuses.map((status, index) => {
      const cards = grouped.get(status);
      const empty = status === 'Concluída' && !options.completed
        ? '<button type="button" class="reference-kanban-reveal" data-task-option="completed" data-value="true">Mostrar tarefas concluídas</button>'
        : '<p class="reference-kanban-drop"><span>Solte itens aqui</span><span class="reference-kanban-empty-mobile">Nada aqui. Arraste a alça de um cartão ou use “Mover para…”.</span></p>';
      return `<section class="reference-kanban-column" id="reference-kanban-stage-${index}" data-task-drop="${html(status)}" data-stage="${index}" data-mobile-active="${status === active}" aria-label="${html(taskStatusLabel(status))}">
        <h2><i aria-hidden="true"></i>${html(taskStatusLabel(status))}<span>${cards.length}</span></h2>
        <div class="reference-kanban-cards">${cards.length ? cards.map((task) => kanbanCard(task, today, html, pinnedIsland)).join('') : empty}</div>
      </section>`;
    }).join('')}<div class="reference-kanban-targets" aria-hidden="true" hidden><strong>Solte em uma etapa</strong><div>${taskStatuses.map((status) => `<span data-kanban-target="${html(status)}">${html(taskStatusLabel(status))}</span>`).join('')}</div></div></div>`;
  }

  if (!tasks.length) return `<p class="reference-task-empty reference-task-empty-desktop">${state.tasks.length ? 'Nenhuma tarefa neste filtro.' : 'Nenhuma tarefa ainda.'}</p>
    <div class="reference-task-empty-mobile">
      <span class="reference-task-empty-icon" aria-hidden="true">${referenceModuleIcon('search')}</span>
      <strong>Nenhuma tarefa por aqui</strong>
      <p>Ajuste os filtros ou crie uma nova tarefa acima.</p>
    </div>`;
  return taskStatuses.map((status, index) => {
    const rows = grouped.get(status);
    return rows.length ? `<section class="reference-task-group" data-stage="${index}"><h2><i aria-hidden="true"></i>${html(taskStatusLabel(status))}<span>${rows.length}</span></h2><ul>${rows.map((task, rowIndex) => taskRow(task, today, html, options.order === 'manual' ? {
      previous: rowIndex > 0,
      next: rowIndex < rows.length - 1,
    } : null, pinnedIsland)).join('')}</ul></section>` : '';
  }).join('');
}

export function renderReferenceTasks({ state, html, heading, today, options: filters, board = false, pinnedIsland = null }) {
  const options = { ...taskDefaults, ...filters };
  const pending = state.tasks.filter((task) => !task.done);
  const due = pending.filter((task) => task.due === today).length;
  const late = pending.filter((task) => task.due && task.due < today).length;
  const title = board ? 'Kanban' : 'Tarefas';
  const description = board ? 'Todas as tarefas, de todos os projetos, num só quadro. Arraste para mudar o status.' : `${pending.length} abertas · ${due} para hoje · ${late} atrasadas`;
  const modes = board ? '' : `<div class="reference-task-segments" role="group" aria-label="Exibição das tarefas">${optionButtons('display', [['list', 'Lista'], ['board', 'Kanban']], options.display, html)}</div>`;
  const input = { state, html, options, today, board, pinnedIsland };
  return `<div class="reference-tasks">
    ${heading(title, description, modes + addButton('tasks', 'Nova tarefa'))}
    ${board ? '' : folderControls(input)}
    ${taskFilters(input)}
    ${board ? '' : quickEntry(options, html)}
    <div id="ref-task-results">${renderReferenceTaskResults(input)}</div>
  </div>`;
}

function habitMetric(label, value) {
  return `<div class="reference-habits-metric"><span>${label}</span><strong>${value}</strong></div>`;
}

function habitWindow(habit, days) {
  const checks = new Set(habit.checks);
  let longest = 0;
  let streak = 0;
  const history = days.map((day) => {
    const scheduled = isHabitScheduled(habit, day);
    const checked = checks.has(day);
    if (checked) {
      streak += 1;
      longest = Math.max(longest, streak);
    } else if (scheduled && habit.frequency !== 'weekly') {
      streak = 0;
    }
    return { day, checked, scheduled };
  });
  let earned = history.filter(({ checked, scheduled }) => checked && scheduled).length;
  let expected = history.filter(({ scheduled }) => scheduled).length;
  if (habit.frequency === 'weekly') {
    earned = 0;
    expected = 0;
    for (let index = 0; index < history.length; index += 7) {
      const week = history.slice(index, index + 7).filter(({ scheduled }) => scheduled);
      const target = Math.min(week.length, habit.weeklyCount);
      expected += target;
      earned += Math.min(target, week.filter(({ checked }) => checked).length);
    }
    // Weekly targets have no mandated dates. Count only consecutive days actually checked.
    streak = 0;
    longest = history.reduce((max, { checked }) => {
      streak = checked ? streak + 1 : 0;
      return Math.max(max, streak);
    }, 0);
  }
  return { habit, completed: history.filter(({ checked }) => checked).length, earned, expected, longest, history };
}

export function renderReferenceHabits({ state, html, heading, habitButton, recordActions, dateLabel, pinnedIsland = null }) {
  const days = recentDays(28);
  const today = days.at(-1);
  const habits = state.habits.filter((habit) => !habit.group).map((habit) => habitWindow(habit, days));
  const groups = state.habits.filter((habit) => habit.group);
  const groupIds = new Set(groups.map((habit) => habit.id));
  const todayHabits = habits.filter(({ history }) => history.at(-1).scheduled);
  const doneToday = todayHabits.filter(({ history }) => history.at(-1).checked).length;
  const complete = habits.reduce((sum, habit) => sum + habit.earned, 0);
  const expected = habits.reduce((sum, habit) => sum + habit.expected, 0);
  const rate = expected ? Math.round(100 * complete / expected) : 0;
  const longest = habits.reduce((max, habit) => Math.max(max, habit.longest), 0);
  const card = ({ habit, completed, history }) => {
    const todayState = history.at(-1);
    const showPin = todayState.scheduled && !todayState.checked;
    return `<article class="reference-habit-card" data-accent-color="${html(habit.color ?? 'green')}">
      <div class="reference-habit-card-heading"><h2>${html(habit.title)}</h2><span>${completed} de 28 dias${habit.reminder ? ' · ' + html(habit.reminder) : ''}</span></div>
      <div class="reference-habit-days" aria-label="Histórico dos últimos 28 dias">${history.map(({ day, checked }) => {
        const label = `${dateLabel(day)} · ${checked ? 'feito' : 'sem registro'}`;
        return `<span class="reference-habit-day${checked ? ' is-checked' : ''}" role="img" title="${label}" aria-label="${label}"></span>`;
      }).join('')}</div>
      <div class="reference-habit-actions">${habitButton(habit, today)}${showPin ? pinButton('habit', habit, pinnedIsland, html, false) : ''}${recordActions('habits', habit)}</div>
    </article>`;
  };
  const grouped = groups.map((group) => {
    const children = habits.filter(({ habit }) => habit.parent === group.id);
    const done = children.filter(({ history }) => history.at(-1).checked).length;
    return `<section class="reference-habit-group" data-accent-color="${html(group.color ?? 'green')}">
      <header class="reference-habit-group-header">
        <span class="reference-habit-group-icon">${referenceModuleIcon('habits')}</span>
        <div><h2>${html(group.title)}</h2><p>${children.length ? `${done}/${children.length} feitos hoje` : 'Crie um sub-hábito e escolha este grupo em “Dentro de”.'}</p></div>
        <div class="reference-habit-actions">${recordActions('habits', group)}</div>
      </header>
      ${children.length ? `<div class="reference-habit-children">${children.map(card).join('')}</div>` : ''}
    </section>`;
  });
  const standalone = habits.filter(({ habit }) => !groupIds.has(habit.parent)).map(card);
  return `<div class="reference-habits">
    ${heading('Hábitos', 'Acompanhe sua rotina nos últimos 28 dias.', addButton('habits', 'Novo hábito'))}
    <div class="reference-habits-metrics" aria-label="Resumo de hábitos">
      ${habitMetric('Hoje', `${doneToday}/${todayHabits.length}`)}
      ${habitMetric('Taxa em 28 dias', `${rate}%`)}
      ${habitMetric('Maior sequência', `${longest} ${longest === 1 ? 'dia' : 'dias'}`)}
    </div>
    <div class="reference-habits-cards">${[...grouped, ...standalone].join('') || '<p class="reference-task-empty">Nenhum hábito cadastrado.</p>'}</div>
  </div>`;
}
