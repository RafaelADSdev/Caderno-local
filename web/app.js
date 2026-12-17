import {
  backupLimit, dateKey, exportBackup, money as formatMoney, monthSummary,
  newState, normalizeStudyPlan, normalizeTrainingWorkout, parseBackup, parseCents, parseDay, recentDays, saveState, storageKey,
} from './model.js';
import { captureTask, collections, homeWeekdays, isHabitScheduled, moduleGroups, moduleLabels, occurrence, priorities, reminderDueTime, reminderOccurs, sleepDuration, sleepMinutes, taskStatusLabel, taskStatuses } from './modules.js';
import { climates, climateWaveShift, currencies, fonts, mountOnboarding } from './onboarding.js';
import { mountReferenceHomeMotion, renderReferenceHome, updateReferenceHomeCapture } from './reference-home.js';
import { createReferenceNavigation, quickCreateActions, referenceModuleIcon } from './reference-navigation.js';
import { clientStages, renderReferenceCollection, renderReferenceNotes } from './reference-collections.js';
import { mountMobileKanban, moveReferenceTaskOrder, renderReferenceHabits, renderReferenceTaskResults, renderReferenceTasks } from './reference-tasks.js';
import { parseReferenceFinanceStatement, positionReferenceCalendar, renderReferenceCalendar, renderReferenceFinance, updateReferenceCalendar, updateReferenceFinance } from './reference-planning.js';
import { renderReferenceAnalytics, renderReferenceFocus, renderReferenceReview } from './reference-insights.js';
import { positionReferenceSettings, renderReferenceSettings } from './reference-settings.js';
import { bindMobileComposer, renderMobileComposer } from './mobile-composer.js';
import { bindMobileProjectForm, renderMobileProjectForm } from './mobile-project-form.js';
import { bindMobileTransactionForm, renderMobileTransactionForm } from './mobile-transaction-form.js';
import { financeEditorFields, financeEditorRecord, financeEntities, financeFundingField, financeFundingNames } from './finance-ledger.js';
import { financeShoppingFields, financeShoppingRecord } from './finance-shopping.js';
import { bindInstallmentFields, renderInstallmentFields, splitExpenseIntoInstallments } from './finance-installments.js';
import { addSubscriptionCharge } from './finance-subscriptions.js';
import { bindHabitForm, bindGoalForm, renderHabitForm, renderGoalForm } from './mobile-routine-forms.js';
import { bindMobileReminderForm, renderMobileReminderForm } from './mobile-reminder-form.js';
import { bindMobileClientForm, renderMobileClientForm } from './mobile-client-form.js';
import { bindAndroidReminderControls, reminderFormDescription, syncAndroidReminders } from './android-reminders.js';
import { bindMobileTrainingForm, renderMobileTrainingForm } from './mobile-training-form.js';
import { bindMobileCardioForm, renderMobileCardioForm } from './mobile-cardio-form.js';
import { bindStudyPlanForm, renderStudyPlanForm } from './study-plan-form.js';
import { normalizeWaterSettings, renderHomeWidgets, rotateConsistencyTrack, waterSettingsFields } from './home-widgets.js';
import { renderNewsFeedSurface } from './news-feed.js';
import { libraryBack, libraryBusy, libraryReturnMessage, mountLibrary, renderLibrary } from './library.js';
import { createDynamicIsland, formatIslandClock, workoutElapsedSeconds } from './dynamic-island.js';

const content = document.querySelector('#content');
const notice = document.querySelector('#notice');
const dialog = document.createElement('dialog');
const phoneLayout = matchMedia('(max-width: 580px)');
dialog.className = 'dialog';
dialog.setAttribute('aria-labelledby', 'dialog-title');
document.body.append(dialog);

const fullDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' });
const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });
const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'narrow' });

const entities = {
  tasks: { label: 'tarefa', newLabel: 'Nova tarefa' },
  notes: { label: 'nota', newLabel: 'Nova nota' },
  habits: { label: 'hábito', newLabel: 'Novo hábito' },
  transactions: { label: 'lançamento', newLabel: 'Novo lançamento' },
  financeShopping: { label: 'item da lista de compras', newLabel: 'Adicionar item' },
  ...financeEntities,
  ...Object.fromEntries(Object.entries(collections).map(([key, item]) => [key, { label: item.singular, newLabel: 'Adicionar ' + item.singular }])),
};

let view = 'today';
let taskFilter = 'all';
let noteQuery = '';
let financeMonth = dateKey().slice(0, 7);
let submitDialog;
let noticeTimer;
let storageError = false;
let calendarMonth = dateKey().slice(0, 7);
let calendarDay = dateKey();
let focusMinutes = 25;
let focusSeconds = focusMinutes * 60;
let focusDeadline = 0;
let focusTarget = '';
let focusGoal = '';
let focusPanelOpen = false;
let focusMinimized = false;
let completedFocus;
let weekOffset = 0;
let settingsTab = 'account';
let hue = 65;
let hiddenModules = new Set();
let captureKind = 'task';
const newsBridge = typeof window.CadernoAndroidNews?.getSnapshot === 'function'
  && typeof window.CadernoAndroidNews?.refresh === 'function' ? window.CadernoAndroidNews : null;
const fileBridge = typeof window.CadernoAndroidFiles?.getPending === 'function' ? window.CadernoAndroidFiles : null;
let receivingAttachment = false;
let newsFeed = newsBridge ? { articles: [], updatedAt: 0, refreshing: true, error: false } : null;
let homeConsistencyTrack = 'tasks';
let waterSettings = normalizeWaterSettings();
let unmountHomeMotion;
let backInWelcome;
const revealedHomeItems = new Set();
const collectionControls = new Map();
const calendarOptions = {};
const financeOptions = {};
const taskOptions = { folder: '', query: '', project: '', priority: '', created: '', completed: false, order: 'priority', display: 'list', stage: 'Backlog' };
const accountMode = Boolean(document.querySelector('meta[name="caderno-accounts"]'));
const nativeAccount = window.CadernoAndroidAccount ?? window.CadernoDesktopAccount;
const nativePlatform = /\bCadernoLocal(Android|Windows)\b/.exec(navigator.userAgent)?.[1].toLowerCase();
const loginPage = nativePlatform ? `/login?platform=${nativePlatform}` : '/login';
const nativeAccountAvailable = !accountMode && nativeAccount?.isAvailable?.() === true;
let account;
let revision = 0;
let writing = false;
let refreshingAccount = false;
let state = newState();
let locked = false;
function requireLogin() {
  if (locked) return;
  locked = true;
  syncAndroidReminders([]);
  window.CadernoAndroidIsland?.setShortcuts?.('');
  window.CadernoAndroidIsland?.clear();
  window.CadernoAndroidIsland?.consumeActions();
  document.body.replaceChildren();
  window.location.replace(loginPage);
}

async function accountRequest(...args) {
  const response = await fetch(...args);
  if (response.status === 401) {
    requireLogin();
    throw new Error('Sessão encerrada');
  }
  return response;
}

try {
  if (!accountMode) throw new Error('Entre na conta para continuar');
  const [profile, initial] = await Promise.all([accountRequest('/api/account'), accountRequest('/api/state')]);
  if (!profile.ok || !initial.ok) throw new Error('Conta indisponível');
  const [accountData, saved] = await Promise.all([profile.json(), initial.json()]);
  if (!accountData?.id || !saved?.state) throw new Error('Sessão inválida');
  account = accountData;
  ({ state, revision } = saved);
} catch (error) {
  requireLogin();
  throw error;
}
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});
window.addEventListener('pagehide', () => { document.body.hidden = true; });

const preference = (key) => account ? `caderno-local:${account.id}:${key}` : `caderno-local:${key}`;
const enhancedWorkspace = !accountMode || Boolean(account);
const localWelcomeKey = 'caderno-local:apresentacao-concluida';
const hiddenQuickActionsKey = preference('atalhos-criacao-ocultos');
const quickActionIds = new Set(quickCreateActions.map(([id]) => id));
let hiddenQuickActions = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(hiddenQuickActionsKey) ?? '[]');
  if (Array.isArray(saved)) hiddenQuickActions = new Set(saved.filter((id) => quickActionIds.has(id)));
} catch {}
try { waterSettings = normalizeWaterSettings(JSON.parse(localStorage.getItem(preference('agua')) ?? '{}')); } catch {}
let clientStageLabels = {};
let focusDailyGoal = 240;
try {
  const savedLabels = JSON.parse(localStorage.getItem(preference('etapas-crm')) ?? '{}');
  clientStageLabels = Object.fromEntries(clientStages.map(([key, label]) => [key,
    typeof savedLabels?.[key] === 'string' ? savedLabels[key].trim().slice(0, 36) || label : label,
  ]));
  const dailyMinutes = Number(localStorage.getItem(preference('meta-foco')));
  if (Number.isSafeInteger(dailyMinutes) && dailyMinutes >= 1 && dailyMinutes <= 1440) focusDailyGoal = dailyMinutes;
} catch {}
let firstLocalWelcome = false;
let accountPreferences = { shift: 0, climate: 'dark', font: 0, nav: 'floating', currency: 'BRL', islandMode: 'always' };
try {
  const savedColor = localStorage.getItem(preference('cor'));
  const saved = Number(savedColor ?? (accountMode ? 65 : 245));
  if (Number.isInteger(saved) && saved >= 0 && saved <= 360) hue = saved;
  const savedTheme = localStorage.getItem(preference('tema'));
  const initialClimate = savedTheme === 'escuro' ? 'dark' : savedTheme === 'claro' ? 'light' : accountMode ? 'dark' : 'lilac';
  firstLocalWelcome = !accountMode && !storageError && !localStorage.getItem(localWelcomeKey) && !localStorage.getItem(storageKey);
  const hidden = JSON.parse(localStorage.getItem(preference('modulos-ocultos')) ?? '[]');
  if (Array.isArray(hidden)) hiddenModules = new Set(hidden.filter((key) => Object.hasOwn(moduleLabels, key)));
  if (enhancedWorkspace) {
    const preferences = JSON.parse(localStorage.getItem(preference('aparencia')) ?? '{}');
    accountPreferences = {
      shift: Number.isFinite(preferences.shift) && Math.abs(preferences.shift) <= 360 ? preferences.shift : !accountMode && savedColor !== null ? hue - 245 : 0,
      climate: Object.hasOwn(climates, preferences.climate) ? preferences.climate : initialClimate,
      font: Object.hasOwn(fonts, preferences.font) ? preferences.font : 0,
      nav: preferences.nav === 'fixed' ? 'fixed' : 'floating',
      currency: Object.hasOwn(currencies, preferences.currency) ? preferences.currency : 'BRL',
      islandMode: ['always', 'active', 'off'].includes(preferences.islandMode) ? preferences.islandMode : 'always',
    };
    applyAccountAppearance();
  }
} catch {}
const pinnedKey = preference('ilha-fixado');
const workoutKey = preference('treino-ativo');
let pinnedIsland = null;
let workoutSession = null;
try {
  const savedPin = JSON.parse(localStorage.getItem(pinnedKey) ?? 'null');
  if (savedPin && ['task', 'habit'].includes(savedPin.kind) && typeof savedPin.id === 'string' && savedPin.id) {
    pinnedIsland = { kind: savedPin.kind, id: savedPin.id };
  }
  const savedWorkout = JSON.parse(localStorage.getItem(workoutKey) ?? 'null');
  if (savedWorkout?.active) {
    workoutSession = {
      active: true,
      running: Boolean(savedWorkout.running),
      category: typeof savedWorkout.category === 'string' && savedWorkout.category ? savedWorkout.category : 'Musculação',
      startedAt: Number.isFinite(savedWorkout.startedAt) ? savedWorkout.startedAt : Date.now(),
      accumulatedSeconds: Math.max(0, Math.floor(Number(savedWorkout.accumulatedSeconds) || 0)),
    };
  }
} catch {}
if (account?.showWelcome || firstLocalWelcome) view = 'welcome';
const libraryReturn = libraryReturnMessage(location.search);
if (libraryReturn) {
  if (view !== 'welcome') view = 'comics';
  history.replaceState(history.state, '', location.pathname);
}
const referenceNav = enhancedWorkspace ? createReferenceNavigation({
  labels: moduleLabels,
  onNavigate: navigate,
  onCreate: (collection) => editRecord(Object.hasOwn(entities, collection) ? collection : { finance: 'transactions', board: 'tasks' }[view] ?? (entities[view] ? view : 'tasks')),
  onCustomize: () => navigate('account', 'navigation'),
  hiddenQuickActions,
}) : null;
let islandController;

function savePinnedIsland(next) {
  pinnedIsland = next;
  try {
    if (next) localStorage.setItem(pinnedKey, JSON.stringify(next));
    else localStorage.removeItem(pinnedKey);
  } catch {}
}

function saveWorkoutSession(next) {
  workoutSession = next;
  try {
    if (next) localStorage.setItem(workoutKey, JSON.stringify(next));
    else localStorage.removeItem(workoutKey);
  } catch {}
}

function money(cents) { return formatMoney(cents, accountPreferences.currency); }

function applyAccountAppearance() {
  const { climate, font, nav } = accountPreferences;
  const root = document.documentElement;
  root.dataset.climate = climate;
  root.dataset.font = String(font);
  root.dataset.navigation = nav;
  root.dataset.theme = climates[climate][1] || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).backgroundColor);
}

function setAppearancePreference(key, value) {
  const valid = {
    climate: Object.hasOwn(climates, value), font: Object.hasOwn(fonts, value),
    nav: ['floating', 'fixed'].includes(value), currency: Object.hasOwn(currencies, value),
    islandMode: ['always', 'active', 'off'].includes(value),
  };
  if (!valid[key]) return;
  const next = { ...accountPreferences, [key]: key === 'font' ? Number(value) : value };
  try {
    localStorage.setItem(preference('aparencia'), JSON.stringify(next));
    accountPreferences = next;
    applyAccountAppearance();
  } catch {
    notify('Não foi possível salvar esta preferência.', true);
  }
  render();
}

function html(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function updateNewsFeed(showFreshTimes = false) {
  if (!newsBridge) return;
  let snapshot;
  try {
    const result = JSON.parse(newsBridge.getSnapshot());
    if (!Array.isArray(result.articles)) throw new TypeError('Feed inválido');
    snapshot = {
      articles: result.articles.filter((article) =>
        typeof article?.title === 'string' && typeof article.source === 'string'
        && typeof article.url === 'string' && article.url.startsWith('https://')).slice(0, 60),
      updatedAt: Number.isFinite(result.updatedAt) ? result.updatedAt : 0,
      refreshing: result.refreshing === true,
      error: result.error === true,
    };
  } catch {
    snapshot = { ...newsFeed, refreshing: false, error: true };
  }
  const changed = JSON.stringify(snapshot) !== JSON.stringify(newsFeed);
  newsFeed = snapshot;
  if (!changed && !showFreshTimes) return;
  for (const panel of content.querySelectorAll('[data-feed-surface]')) {
    const active = panel.contains(document.activeElement) ? document.activeElement.dataset : null;
    panel.innerHTML = renderNewsFeedSurface(panel.dataset.feedSurface, newsFeed, html);
    if (active?.action) {
      const target = Array.from(panel.querySelectorAll('[data-action]')).find((button) =>
        button.dataset.action === active.action && button.dataset.value === active.value);
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }
  }
}

function refreshNewsFeed(force = false, showFreshTimes = false) {
  if (!newsBridge) return;
  try { newsBridge.refresh(force); } catch {
    if (force) notify('Não foi possível iniciar a atualização das notícias.', true);
  }
  updateNewsFeed(showFreshTimes);
}

function notify(message, error = false) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  notice.dataset.error = String(error);
  notice.hidden = false;
  if (!error) noticeTimer = setTimeout(() => { notice.hidden = true; }, 4200);
}

function canRefreshAccount() {
  const active = document.activeElement;
  const editing = content.contains(active) && active.matches('input, textarea, select, [contenteditable]')
    && !(active.name === 'capture' && !active.value);
  return account && !storageError && !document.hidden && !writing && !dialog.open && view !== 'welcome' && !editing && !libraryBusy();
}

async function refreshAccount({ manual = false } = {}) {
  if (refreshingAccount || !canRefreshAccount()) return;
  const before = revision;
  refreshingAccount = true;
  try {
    const response = await accountRequest(`/api/state?after=${before}`, { signal: AbortSignal.timeout?.(10000) });
    if (!response.ok) throw new Error('Sincronização indisponível');
    if (response.status !== 204) {
      const saved = await response.json();
      if (!canRefreshAccount() || revision !== before) return;
      if (saved.revision !== revision) {
        const capture = content.querySelector('[name="capture"]');
        const captureFocused = capture && document.activeElement === capture;
        const project = capture?.form?.elements.project?.value;
        ({ state, revision } = saved);
        syncAndroidReminders(state.reminders);
        render();
        const updated = capture && content.querySelector('[name="capture"]');
        if (updated) {
          updated.value = capture.value;
          if (project && Array.from(updated.form.elements.project.options).some((option) => option.value === project)) {
            updated.form.elements.project.value = project;
          }
          if (captureFocused) updated.focus({ preventScroll: true });
        }
      }
    }
    if (manual) notify('Registros atualizados.');
  } catch {
    if (manual) notify('Não foi possível atualizar. Verifique a conexão e tente novamente.', true);
  } finally {
    refreshingAccount = false;
  }
}

async function persist(next, message, { restore = false, completeWelcome = false, retryOnConflict } = {}) {
  if ((storageError && (accountMode || !restore)) || writing) {
    notify(writing ? 'Aguarde o salvamento anterior.' : 'Os dados da Órbita estão indisponíveis.', true);
    return false;
  }
  const syncReminders = restore || next.reminders !== state.reminders;
  writing = true;
  try {
    if (accountMode) {
      const write = () => accountRequest('/api/state', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: next, revision, ...(completeWelcome ? { completeWelcome: true } : {}) }),
      });
      let response = await write();
      if (response.status === 409 && retryOnConflict) {
        const latest = await accountRequest('/api/state');
        if (latest.ok) {
          ({ state, revision } = await latest.json());
          next = retryOnConflict(state);
          response = await write();
        }
      }
      const result = await response.json();
      if (!response.ok) {
        notify(response.status === 409 && dialog.open
          ? 'Houve uma alteração em outro aparelho. Feche este formulário para atualizar e tente novamente.'
          : result.error, true);
        return false;
      }
      revision = result.revision;
      state = next;
    } else state = saveState(window.localStorage, next);
    storageError = false;
    if (syncReminders) syncAndroidReminders(state.reminders);
    notify(message);
    return true;
  } catch {
    notify(accountMode ? 'Não foi possível salvar na sua conta. Tente novamente.' : 'Não foi possível salvar no aparelho. Confira o espaço disponível e tente novamente.', true);
    return false;
  } finally {
    writing = false;
  }
}

function heading(title, description, action = '', eyebrow = '') {
  const icon = enhancedWorkspace && view !== 'today' ? `<span class="reference-heading-icon" aria-hidden="true">${referenceModuleIcon(view)}</span>` : '';
  return `<header class="page-heading">
    <div class="view-heading">
      ${eyebrow ? `<p class="eyebrow">${html(eyebrow)}</p>` : ''}
      <h1>${icon}${title}</h1><p class="view-description">${description}</p>
    </div>
    ${action ? `<div class="view-actions">${action}</div>` : ''}
  </header>`;
}

function addButton(collection) {
  return `<button type="button" class="button button-primary" data-action="add" data-collection="${collection}"><span aria-hidden="true">+</span> ${entities[collection].newLabel}</button>`;
}

function section(title, description, contents, action = '') {
  return `<section class="panel"><div class="section-heading"><div><h2>${title}</h2><p>${description}</p></div>${action}</div>${contents}</section>`;
}

function empty(title, description) {
  return `<div class="empty-state"><strong>${title}</strong><p>${description}</p></div>`;
}

function metric(label, value, caption, modifier = '') {
  return `<div class="metric"><span class="metric-label">${label}</span><strong class="metric-value ${modifier}">${value}</strong><span class="metric-caption">${caption}</span></div>`;
}

function recordActions(collection, row) {
  return `<div class="record-actions actions">
    <button type="button" class="button button-secondary" data-action="edit" data-collection="${collection}" data-id="${row.id}" aria-label="Editar ${html(row.title)}">Editar</button>
    <button type="button" class="delete-button" data-action="delete" data-collection="${collection}" data-id="${row.id}" aria-label="Excluir ${html(row.title)}">Excluir</button>
  </div>`;
}

function dateLabel(key) {
  return html(shortDate.format(parseDay(key)));
}

function taskList(rows, readOnly = false) {
  if (!rows.length) return empty('Nenhuma tarefa por aqui', 'Use “Nova tarefa” para anotar o que precisa fazer.');
  return `<ul class="record-list">${rows.map((task) => {
    const marker = [task.due ? dateLabel(task.due) : 'Sem prazo', task.time, task.priority !== 'Normal' ? task.priority : '', task.tag && '#' + task.tag].filter(Boolean).map(html).join(' · ');
    const overdue = !task.done && task.due && task.due < dateKey();
    const isPinned = pinnedIsland?.kind === 'task' && pinnedIsland?.id === task.id;
    const pinBtn = window.CadernoAndroidIsland && enhancedWorkspace && !task.done
      ? `<button type="button" class="reference-pin-button" data-action="pin-island" data-kind="task" data-id="${task.id}" aria-pressed="${isPinned}" aria-label="${isPinned ? 'Desafixar da barra de status' : 'Fixar na barra de status'}: ${html(task.title)}" title="${isPinned ? 'Desafixar da barra de status' : 'Fixar na barra de status'}">${referenceModuleIcon('pin')}</button>`
      : '';
    return `<li class="record ${task.done ? 'record-completed' : ''}">
      <label class="check-control"><input type="checkbox" data-action="check-task" data-id="${task.id}" ${task.done ? 'checked' : ''} aria-label="${task.done ? 'Reabrir' : 'Concluir'} ${html(task.title)}"></label>
      <div class="record-copy"><strong class="record-title">${html(task.title)}</strong><span class="record-meta ${overdue ? 'negative' : ''}">${overdue ? 'Atrasada · ' : ''}${marker}</span></div>
      ${pinBtn}${readOnly ? '' : recordActions('tasks', task)}
    </li>`;
  }).join('')}</ul>`;
}

function tasksInOrder() {
  return state.tasks.slice().sort((left, right) => Number(left.done) - Number(right.done)
    || (left.due || '9999-99-99').localeCompare(right.due || '9999-99-99'));
}

function habitButton(habit, day, label = 'Marcar hoje') {
  const checked = habit.checks.includes(day);
  if (!isHabitScheduled(habit, day) && !checked) return '<span class="record-meta">Fora da rotina de hoje</span>';
  return `<button type="button" class="button button-secondary" data-action="check-habit" data-id="${habit.id}" aria-pressed="${checked}" aria-label="${checked ? 'Desmarcar' : 'Marcar'} ${html(habit.title)} hoje">${checked ? 'Feito hoje' : label}</button>`;
}

function todayView() {
  const today = dateKey();
  const pending = tasksInOrder().filter((task) => !task.done);
  const dueToday = pending.filter((task) => task.due === today).length;
  const scheduled = state.habits.filter((habit) => isHabitScheduled(habit, today));
  const checked = scheduled.filter((habit) => habit.checks.includes(today)).length;
  const month = monthSummary(state.transactions, today.slice(0, 7));
  const habits = scheduled.slice(0, 5).map((habit) => `<li class="record"><div class="record-copy"><strong class="record-title">${html(habit.title)}</strong></div>${habitButton(habit, today)}</li>`).join('');
  const agenda = agendaFor(today);
  if (enhancedWorkspace) return workspaceToday({ today, pending, month, agenda });
  return `<section class="day-cover">
    <pixel-wave aria-hidden="true" hue="${hue}" autoplay></pixel-wave>
    <div class="day-cover-copy"><p class="eyebrow">${html(fullDate.format(new Date()))}</p><h1>Seu dia.</h1><form id="quick-capture" class="quick-capture"><label class="sr-only" for="capture">Captura rápida</label><input id="capture" name="capture" maxlength="250" placeholder="Ex. Enviar proposta amanhã 14h #trabalho !alta" required><button type="submit" class="button cover-action">Adicionar</button></form></div>
  </section>
    <div class="metric-grid" aria-label="Resumo">
      ${metric('Tarefas pendentes', pending.length, `${dueToday} com prazo hoje`)}
      ${metric('Hábitos de hoje', `${checked} / ${scheduled.length}`, 'Check-ins concluídos')}
      ${metric('Notas', state.notes.length, 'Anotações guardadas')}
      ${metric('Saldo do mês', money(month.income - month.expense), 'Receitas menos despesas', month.income < month.expense ? 'negative' : 'positive')}
    </div>
    <div class="panel-grid">
      ${section('Próximas tarefas', 'Em ordem de prazo.', taskList(pending.slice(0, 5), true), '<button type="button" class="button button-secondary" data-view="tasks">Ver tarefas</button>')}
      ${section('Hábitos de hoje', 'Registre o que já fez.', habits ? `<ul class="record-list">${habits}</ul>` : empty('Nenhum hábito cadastrado', 'Cadastre uma rotina na aba Hábitos.'), '<button type="button" class="button button-secondary" data-view="habits">Ver hábitos</button>')}
      ${section('Agenda do dia', 'Compromissos, prazos e lembretes.', agendaList(agenda), '<button type="button" class="button button-secondary" data-view="events">Ver calendário</button>')}
      ${section('Como foi seu dia?', 'Registre seu humor e uma lembrança no diário.', `<button type="button" class="button button-secondary" data-action="add" data-collection="diary">Nova entrada</button>`)}
    </div>`;
}

function workspaceToday({ today, pending, month, agenda }) {
  const name = account?.name.trim().split(/\s+/)[0] ?? '';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const date = fullDate.format(new Date());
  const dateLabel = date[0].toLocaleUpperCase('pt-BR') + date.slice(1);
  const endOfWeek = parseDay(today);
  endOfWeek.setDate(endOfWeek.getDate() + 6);
  const modules = { Tarefa: 'tasks', Lembrete: 'reminders', Hábito: 'habits' };
  const upcoming = recentDays(7, endOfWeek).flatMap((day) =>
    (day === today ? agenda : agendaFor(day))
      .filter((entry) => !hiddenModules.has(modules[entry.kind]))
      .map((entry) => ({ ...entry, date: day })));
  const widgets = renderHomeWidgets({ state, today, html, hiddenModules, settings: waterSettings, track: homeConsistencyTrack });
  return renderReferenceHome({
    name, greeting, dateLabel,
    coverShift: accountPreferences.shift || climateWaveShift(accountPreferences.climate, accountPreferences.shift),
    state: { ...state, habits: state.habits.filter((habit) => isHabitScheduled(habit, today)) },
    hiddenModules, pending, today, month, agenda, upcoming, html, money, taskList, agendaList, captureKind, newsFeed, workoutSession, ...widgets,
  });
}

function tasksView() {
  if (enhancedWorkspace) return renderReferenceTasks({ state, html, heading, today: dateKey(), options: taskOptions, pinnedIsland });
  const filters = [['all', 'Todas'], ['pending', 'Pendentes'], ['done', 'Concluídas']];
  const rows = tasksInOrder().filter((task) => taskFilter === 'all' || task.done === (taskFilter === 'done'));
  return `${heading('Tarefas', 'Organize o que precisa fazer e acompanhe os prazos.', addButton('tasks'))}
    <section class="panel"><div class="filters" role="group" aria-label="Filtrar tarefas">
      ${filters.map(([value, label]) => `<button type="button" class="pill" aria-pressed="${taskFilter === value}" data-action="filter-task" data-value="${value}">${label}</button>`).join('')}
    </div>${rows.length ? taskList(rows) : state.tasks.length ? empty('Nada neste filtro', 'Selecione outro filtro para ver suas tarefas.') : taskList(rows)}</section>`;
}

function searchableText(value) {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');
}

function noteWords(body = '') {
  return (body.match(/\S+/g) ?? []).length;
}

function noteReadingTime(body = '') {
  const words = noteWords(body);
  return words ? `${Math.max(1, Math.round(words / 200))} min de leitura` : 'Sem texto';
}

function noteBodyMarkup(body = '') {
  const kinds = [['ul', /^\s*[-*•]\s+/], ['ol', /^\s*\d+[.)]\s+/]];
  const parts = [];
  let group = null;
  const flush = () => {
    if (!group) return;
    parts.push(group.kind === 'p'
      ? `<p>${group.lines.map(html).join('<br>')}</p>`
      : `<${group.kind}>${group.lines.map((line) => `<li>${html(line)}</li>`).join('')}</${group.kind}>`);
    group = null;
  };
  for (const line of body.replace(/\r\n?/g, '\n').split('\n')) {
    if (!line.trim()) { flush(); continue; }
    const heading = line.match(/^\s*#{1,3}\s+(.+)/);
    if (heading) { flush(); parts.push(`<h3>${html(heading[1])}</h3>`); continue; }
    const [kind, pattern] = kinds.find(([, test]) => test.test(line)) ?? ['p'];
    const text = pattern ? line.replace(pattern, '') : line;
    if (group?.kind !== kind) { flush(); group = { kind, lines: [] }; }
    group.lines.push(text);
  }
  flush();
  return parts.join('');
}

const noteReaderSizeKey = preference('leitura-notas');
let noteReaderSize = Math.min(3, Math.max(0, Number(localStorage.getItem(noteReaderSizeKey) ?? 1) || 0));

function openNoteReader(note) {
  if (dialog.open) dialog.close();
  dialog.className = 'dialog dialog-note-reader';
  dialog.dataset.readerSize = String(noteReaderSize);
  const words = noteWords(note.body);
  dialog.innerHTML = `<article class="note-reader" aria-labelledby="note-reader-title">
    <header class="note-reader-bar">
      <button type="button" class="note-reader-back" data-action="close-dialog" aria-label="Fechar leitura">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg><span>Notas</span>
      </button>
      <div class="note-reader-size" role="group" aria-label="Tamanho do texto">
        <button type="button" data-action="note-reader-size" data-value="-1" aria-label="Diminuir texto"${noteReaderSize === 0 ? ' disabled' : ''}>A<small>−</small></button>
        <button type="button" data-action="note-reader-size" data-value="1" aria-label="Aumentar texto"${noteReaderSize === 3 ? ' disabled' : ''}>A<small>+</small></button>
      </div>
    </header>
    <div class="note-reader-scroll" tabindex="0">
      <p class="note-reader-meta">Atualizada em ${dateLabel(note.updated)} · ${noteReadingTime(note.body)}${words ? ` · ${words} ${words === 1 ? 'palavra' : 'palavras'}` : ''}</p>
      <h2 id="note-reader-title">${html(note.title)}</h2>
      ${note.image ? `<img class="note-reader-image" src="${html(note.image)}" alt="Imagem anexada à nota">` : ''}
      <div class="note-reader-body">${note.body ? noteBodyMarkup(note.body) : '<p class="note-reader-empty">Esta nota ainda não tem texto.</p>'}</div>
    </div>
    <footer class="note-reader-actions">
      <button type="button" class="button button-secondary" data-action="copy-note" data-id="${html(note.id)}">Copiar</button>
      <button type="button" class="delete-button" data-action="delete" data-collection="notes" data-id="${html(note.id)}">Excluir</button>
      <button type="button" class="button button-primary" data-action="edit" data-collection="notes" data-id="${html(note.id)}">Editar</button>
    </footer>
  </article>`;
  submitDialog = null;
  dialog.showModal();
  dialog.querySelector('.note-reader-scroll').focus({ preventScroll: true });
}

function notesList() {
  const query = searchableText(noteQuery.trim());
  const rows = state.notes.filter((note) => searchableText(`${note.title} ${note.body}`).includes(query));
  if (!rows.length) return query ? empty('Nenhuma nota encontrada', 'Tente buscar por outra palavra.') : empty('Comece uma anotação', 'Crie uma nota para guardar uma ideia ou lista.');
  return `<div class="notes-grid">${rows.map((note) => `<article class="note-card">
    <button type="button" class="note-open" data-action="read-note" data-id="${html(note.id)}" aria-label="Ler a nota ${html(note.title)}">
      <span class="record-title note-title">${html(note.title)}</span>
      ${note.body ? `<span class="note-preview">${html(note.body)}</span>` : ''}
    </button>
    ${note.image ? `<img class="record-attachment" src="${html(note.image)}" alt="Imagem anexada" loading="lazy">` : ''}
    <p class="record-meta">Atualizada em ${dateLabel(note.updated)} · ${noteReadingTime(note.body)}</p>
    <div class="record-actions actions note-actions">
      <button type="button" class="button button-primary note-read" data-action="read-note" data-id="${html(note.id)}" aria-label="Ler ${html(note.title)}">Ler</button>
      <button type="button" class="button button-secondary" data-action="edit" data-collection="notes" data-id="${html(note.id)}" aria-label="Editar ${html(note.title)}">Editar</button>
      <button type="button" class="delete-button" data-action="delete" data-collection="notes" data-id="${html(note.id)}" aria-label="Excluir ${html(note.title)}">Excluir</button>
    </div>
  </article>`).join('')}</div>`;
}

function notesView() {
  if (enhancedWorkspace) return renderReferenceNotes({ state, notesList, noteQuery, html, controls: collectionControls.get('notes') });
  return `${heading('Notas', 'Guarde ideias, listas e lembretes.', addButton('notes'))}
    <div class="toolbar"><input type="search" id="note-search" aria-label="Buscar notas" placeholder="Buscar nas notas" value="${html(noteQuery)}"></div>
    <div id="notes-results">${notesList()}</div>`;
}

function habitsView() {
  if (enhancedWorkspace) return renderReferenceHabits({ state, html, heading, habitButton, recordActions, dateLabel, pinnedIsland });
  const week = recentDays(7);
  const today = week[week.length - 1];
  const rows = state.habits.map((habit) => `<li class="record habit-record">
    <div class="record-copy"><strong class="record-title">${html(habit.title)}</strong>
      <span class="record-meta">${week.filter((key) => habit.checks.includes(key)).length} de 7 dias</span>
    </div>
    <div class="week-grid" aria-label="Histórico dos últimos sete dias">${week.map((day) => {
      const checked = habit.checks.includes(day);
      const label = `${dateLabel(day)} · ${checked ? 'feito' : 'sem registro'}`;
      return `<span class="week-day" title="${label}"><span aria-hidden="true">${weekday.format(parseDay(day))}</span><span class="week-mark ${checked ? 'week-mark-active' : ''}" role="img" aria-label="${label}">${checked ? '✓' : '·'}</span></span>`;
    }).join('')}</div>
    <div class="actions">${habitButton(habit, today)}${recordActions('habits', habit)}</div>
  </li>`).join('');
  return `${heading('Hábitos', 'Marque seus hábitos diariamente e veja os últimos sete dias.', addButton('habits'))}
    <section class="panel">${rows ? `<ul class="record-list">${rows}</ul>` : empty('Nenhum hábito cadastrado', 'Adicione um hábito para começar a registrar sua rotina.')}</section>`;
}

function financeView() {
  if (enhancedWorkspace) return renderReferenceFinance({ state, html, money, dateLabel, recordActions, options: financeOptions });
  const month = monthSummary(state.transactions, financeMonth);
  const rows = state.transactions.filter((item) => item.date.startsWith(`${financeMonth}-`))
    .sort((left, right) => right.date.localeCompare(left.date));
  const records = rows.map((item) => `<li class="record">
    <div class="record-copy"><strong class="record-title">${html(item.title)}</strong><span class="record-meta">${dateLabel(item.date)} · ${item.type === 'income' ? 'Receita' : 'Despesa'}</span></div>
    <strong class="${item.type === 'income' ? 'positive' : 'negative'}">${money(item.type === 'income' ? item.cents : -item.cents)}</strong>
    ${recordActions('transactions', item)}
  </li>`).join('');
  return `${heading('Finanças', 'Registre receitas e despesas e acompanhe o saldo mensal.', addButton('transactions'))}
    <div class="toolbar"><label class="field month-field"><span>Mês de referência</span><input type="month" id="finance-month" value="${financeMonth}" min="0001-01" max="9999-12"></label></div>
    <div class="metric-grid finance-metrics" aria-label="Resumo do mês">
      ${metric('Receitas', money(month.income), 'Entradas no mês', 'positive')}
      ${metric('Despesas', money(month.expense), 'Saídas no mês', 'negative')}
      ${metric('Saldo', money(month.income - month.expense), 'Receitas menos despesas', month.income < month.expense ? 'negative' : 'positive')}
    </div>
    ${section('Lançamentos', html(monthName.format(parseDay(`${financeMonth}-01`))), records ? `<ul class="record-list">${records}</ul>` : empty('Nenhum lançamento neste mês', 'Registre uma receita ou despesa para acompanhar o saldo.'))}`;
}

function backupView() {
  return `${heading('Backup', 'Faça uma cópia dos seus registros ou leve seus dados para outro aparelho.')}
    <div class="panel-grid backup-grid">
      ${section('Exportar dados', 'Salve os registros de todos os módulos em um arquivo JSON.', '<button type="button" class="button button-primary" data-action="export-backup">Baixar backup</button>')}
      ${section('Restaurar dados', 'Selecione um backup da Órbita. A substituição dos registros atuais exige confirmação.', '<input type="file" id="backup-file" accept=".json,application/json" hidden><button type="button" class="button button-secondary" data-action="choose-backup">Selecionar backup</button>')}
    </div>`;
}

function moduleField(field, row, { useToday = false } = {}) {
  const { key, label, type, collection, max, optional } = field;
  const value = row?.[key] ?? (type === 'date' && useToday ? dateKey() : '');
  let control;
  if (type === 'select' || type === 'reference') {
    const choices = type === 'select' ? field.options.map((name) => ({ id: name, title: field.optionLabel?.(name) ?? (name || '—') })) : state[collection];
    control = `<select name="${key}">${type === 'reference' ? '<option value="">Sem vínculo</option>' : ''}${choices.map((option) => `<option value="${html(option.id)}" ${value === option.id ? 'selected' : ''}>${html(option.title)}</option>`).join('')}</select>`;
  } else if (type === 'textarea') {
    control = `<textarea rows="5" name="${key}" maxlength="${max}">${html(value)}</textarea>`;
  } else if (type === 'money') {
    control = `<input name="${key}" inputmode="decimal" maxlength="22" value="${value ? html((value / 100).toFixed(2).replace('.', ',')) : ''}"${optional ? '' : ' required'}>`;
  } else {
    const limits = type === 'number' ? ` min="${field.min ?? 0}" max="${max}" step="1"${field.min ? ' required' : ''}` : max ? ` maxlength="${max}"` : type === 'date' ? ' min="0001-01-01" max="9999-12-31"' : '';
    control = `<input type="${type}" name="${key}" value="${html(value)}"${limits}>`;
  }
  return `<label class="field ${type === 'textarea' ? 'full-width' : ''}"><span>${label}</span>${control}</label>`;
}

function clientStageLabel(key) {
  return clientStageLabels[key] || clientStages.find(([value]) => value === key)?.[1];
}

function moduleRecord(collection, row) {
  const definition = collections[collection];
  const highlights = definition.fields.flatMap(({ key, type, collection: reference, label }) => {
    const value = row[key];
    if (!value || type === 'textarea' || key === 'color') return [];
    if (type === 'reference') return state[reference].filter((item) => item.id === value).map((item) => html(item.title));
    if (type === 'money') return [money(value)];
    if (type === 'date') return [dateLabel(value)];
    if (type === 'number') return [html(label + ': ' + value)];
    if (collection === 'clients' && key === 'pipeline') return [html(clientStageLabel(value) ?? value)];
    return [html(value)];
  });
  if (collection === 'health' && row.sleep) {
    const { bedtime, wakeTime, quality } = row.sleep;
    highlights.push(`${bedtime} → ${wakeTime}`, sleepDuration(sleepMinutes(bedtime, wakeTime)));
    if (quality) highlights.push(`Qualidade ${quality}/5`);
  }
  const detail = (row.details ? `<p class="module-details">${html(row.details)}</p>` : '')
    + (collection === 'diary' && row.reflection ? `<p class="module-details"><strong>Para amanhã</strong><br>${html(row.reflection)}</p>` : '');
  const progress = row.target ? `<progress aria-label="Progresso de ${html(row.title)}" value="${Math.min(row.value, row.target)}" max="${row.target}"></progress>` : '';
  const linkedTasks = collection === 'projects' ? state.tasks.filter((task) => task.project === row.id) : [];
  const linkedClients = collection === 'clients' ? [...state.projects, ...state.invoices].filter((item) => item.client === row.id) : [];
  const links = [...linkedTasks, ...linkedClients].map((item) => html(item.title));
  const projectColor = collection === 'projects' ? ` data-project-color="${html(row.color ?? '')}"` : '';
  return `<li class="record module-record"${projectColor}><div class="record-copy"><strong class="record-title">${html(row.title)}</strong>
    ${highlights.length ? `<span class="record-meta">${highlights.join(' · ')}</span>` : ''}
    ${links.length ? `<span class="record-meta">Vinculados · ${links.join(', ')}</span>` : ''}${detail}${progress}
    </div>${recordActions(collection, row)}</li>`;
}

function collectionView(collection) {
  if (enhancedWorkspace) return renderReferenceCollection(collection, { state, html, moduleRecord, recordActions, money, today: dateKey(), controls: collectionControls.get(collection), newsFeed, clientStageLabels, nativeFiles: Boolean(fileBridge), workoutSession });
  const definition = collections[collection];
  const list = state[collection];
  return `${heading(definition.label, definition.description, addButton(collection))}
    <section class="panel">${list.length ? `<ul class="record-list">${list.map((row) => moduleRecord(collection, row)).join('')}</ul>` : empty('Sem registros', 'Adicione o primeiro item para começar.')}</section>`;
}

function moduleDirectory() {
  const groups = moduleGroups.map(([title, items]) => [title, items.filter((item) => !hiddenModules.has(item))]);
  const accountAccess = account ? '<button type="button" class="button button-secondary" data-view="account">Conta</button>' : '';
  return `${heading('Módulos', 'Escolha uma área ou ajuste a aparência da Órbita.', accountAccess + '<button type="button" class="button button-secondary" data-view="manage-modules">Organizar módulos</button><button type="button" class="button button-secondary" data-view="appearance">Aparência</button>')}
    ${groups.filter(([, items]) => items.length).map(([title, items]) => `<section class="panel module-section"><div class="section-heading"><h2>${title}</h2></div>
      <div class="module-grid">${items.map((item) => `<button class="module-tile" type="button" data-view="${item}"><span>${moduleLabels[item]}</span><span aria-hidden="true">↗</span></button>`).join('')}</div></section>`).join('') || empty('Sem módulos no catálogo', 'Use “Organizar módulos” para mostrar novamente as áreas que você usa.')}`;
}

function accountView() {
  return renderReferenceSettings({
    account, heading, html, tab: settingsTab, preferences: accountPreferences, hiddenQuickActions, climates, fonts, currencies,
    nativeAccountAvailable, nativePlatform,
  });
}

async function openNativeAccount() {
  if (!nativeAccountAvailable) return;
  try {
    if (await nativeAccount.openAccount() === false) throw new Error('Conta indisponível');
  } catch {
    notify('Não foi possível abrir o acesso à conta.', true);
  }
}

function saveHiddenQuickActions(next) {
  try {
    localStorage.setItem(hiddenQuickActionsKey, JSON.stringify([...next]));
  } catch {
    notify('Não foi possível salvar os atalhos neste aparelho.', true);
    return false;
  }
  hiddenQuickActions = next;
  referenceNav?.setQuickActions(next);
  return true;
}

async function finishWelcome(draft, preferences) {
  const firstWelcome = account?.showWelcome === true;
  const next = { ...state };
  if (draft.task) {
    const task = captureTask(draft.task);
    if (!task.title) return notify('Escreva o que precisa fazer na primeira tarefa.', true);
    next.tasks = [{ id: crypto.randomUUID(), ...task, done: false, status: 'Fila', project: '', folder: '', created: dateKey(), completedDate: '' }, ...state.tasks];
  }
  if (draft.goal) {
    next.goals = [{ id: crypto.randomUUID(), title: draft.goal, target: null, value: 0, unit: '', date: '', details: '' }, ...state.goals];
  }
  if (draft.profile) {
    const { birth = '', sex = '', height, weight, target } = draft.profile;
    const personal = [sex && `Sexo: ${sex}`, birth && `Nascimento: ${birth}`, `Altura: ${height} cm`, `Meta: ${target} kg`].filter(Boolean);
    next.health = [{ id: crypto.randomUUID(), title: 'Medidas iniciais', category: 'Medida', date: dateKey(), time: '', measure: `${weight} kg`, details: personal.join('\n') }, ...state.health];
  }
  if (draft.task || draft.goal || draft.profile) {
    if (!await persist(next, 'Pronto. Seus registros foram salvos.', { completeWelcome: firstWelcome })) return;
  } else if (firstWelcome) {
    try {
      const response = await accountRequest('/api/welcome/complete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      });
      if (!response.ok) throw new Error('Boas-vindas indisponíveis');
    } catch {
      return notify('Não foi possível encerrar a apresentação. Tente novamente.', true);
    }
  }
  if (firstWelcome) account.showWelcome = false;
  const { hiddenModules: chosenModules, ...appearance } = preferences;
  accountPreferences = { ...accountPreferences, ...appearance };
  hiddenModules = chosenModules;
  hue = (appearance.shift + 245 + 360) % 360;
  try {
    localStorage.setItem(preference('aparencia'), JSON.stringify(accountPreferences));
    localStorage.setItem(preference('cor'), String(hue));
    localStorage.setItem(preference('modulos-ocultos'), JSON.stringify([...hiddenModules]));
    if (!accountMode) localStorage.setItem(localWelcomeKey, '1');
    applyAccountAppearance();
  } catch {}
  const showWelcomeConfirmation = firstWelcome || firstLocalWelcome;
  firstLocalWelcome = false;
  if (location.search) history.replaceState(history.state, '', location.pathname);
  view = 'today';
  render();
  window.scrollTo(0, 0);
  content.focus();
  if (showWelcomeConfirmation) {
    openDialog('Oi! A Órbita está pronta.', `<div class="account-day-hello"><span aria-hidden="true">✿</span><div><p>Use o campo de captura para anotar o que precisa fazer. Suas tarefas, seus hábitos e sua agenda aparecem no Início.</p><p>Você pode rever a apresentação em Configurações → App.</p></div></div>`, 'Ir para o meu início', async () => dialog.close());
  }
}

function manageModulesView() {
  return `${heading('Organizar módulos', 'Escolha o que aparece no catálogo. Seus registros e atalhos principais ficam disponíveis.', '<button type="button" class="button button-secondary" data-view="modules">Voltar aos módulos</button>')}
    ${moduleGroups.map(([title, items]) => `<section class="panel module-section"><div class="section-heading"><h2>${title}</h2></div>
      <div class="module-grid">${items.map((item) => `<label class="module-tile module-option"><span>${moduleLabels[item]}</span><input type="checkbox" data-action="toggle-module" value="${item}" ${hiddenModules.has(item) ? '' : 'checked'}></label>`).join('')}</div></section>`).join('')}`;
}

function appearanceView() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return `${heading('Aparência', 'Personalize a cor da capa e o tema da interface.')}
    <div class="appearance-grid"><div class="appearance-cover"><pixel-wave aria-hidden="true" hue="${hue}" autoplay></pixel-wave></div>
    <div class="stack"><wave-color-picker label="Cor da capa" hue="${hue}"></wave-color-picker>
    <div class="actions"><button type="button" class="button button-secondary" data-action="toggle-theme" aria-pressed="${dark}">Tema escuro</button></div></div></div>`;
}

function kanbanView() {
  if (enhancedWorkspace) return renderReferenceTasks({ state, html, heading, today: dateKey(), options: taskOptions, board: true, pinnedIsland });
  return `${heading('Kanban', 'Mude a etapa para mover uma tarefa entre as colunas.', addButton('tasks'))}
    <div class="board-grid">${taskStatuses.map((status) => {
      const items = state.tasks.filter((task) => task.status === status);
      return `<section class="panel board-column"><h2>${status}<span>${items.length}</span></h2>
        ${items.length ? items.map((task) => `<article class="board-card"><strong>${html(task.title)}</strong><label class="field"><span class="sr-only">Etapa de ${html(task.title)}</span>
          <select data-action="move-task" data-id="${task.id}">${taskStatuses.map((option) => `<option ${task.status === option ? 'selected' : ''}>${option}</option>`).join('')}</select></label>
          <button type="button" class="button button-secondary" data-action="edit" data-collection="tasks" data-id="${task.id}">Editar</button></article>`).join('') : '<p class="muted">Nenhuma tarefa nesta etapa.</p>'}</section>`;
    }).join('')}</div>`;
}

function agendaFor(day) {
  return [
    ...state.events.filter((entry) => occurrence(entry, day)).map((entry) => ({ ...entry, kind: 'Compromisso' })),
    ...state.tasks.filter((entry) => entry.due === day && !entry.done).map((entry) => ({ ...entry, kind: 'Tarefa' })),
    ...state.reminders.filter((entry) => reminderOccurs(entry, day)).map((entry) => ({ ...entry, kind: 'Lembrete' })),
    ...state.habits.filter((entry) => entry.reminder && isHabitScheduled(entry, day)).map((entry) => ({
      ...entry, time: entry.reminder, kind: 'Hábito', done: entry.checks.includes(day), today: dateKey(),
    })),
  ].sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
}

function agendaList(items) {
  return items.length ? `<ul class="record-list">${items.map((item) => `<li class="record"><div class="record-copy"><strong>${html(item.title)}</strong><span class="record-meta">${item.kind}${item.time ? ' · ' + html(item.time) : ''}</span></div></li>`).join('')}</ul>`
    : empty('Agenda livre', 'Nenhum compromisso, tarefa ou lembrete para este dia.');
}

function calendarView() {
  if (enhancedWorkspace) {
    if (phoneLayout.matches && !calendarOptions.mode) calendarOptions.mode = 'month';
    const birth = state.health.find((row) => row.category === 'Medida' && row.title === 'Medidas iniciais')
      ?.details.match(/^Nascimento: (\d{4}-\d{2}-\d{2})$/m)?.[1];
    const calendar = renderReferenceCalendar({ html, agendaFor, options: calendarOptions, compact: phoneLayout.matches, birth });
    const undated = state.events.filter((event) => !event.date);
    return undated.length ? calendar + section('Eventos sem data', 'Edite um evento para colocá-lo na agenda.',
      `<ul class="record-list">${undated.map((event) => moduleRecord('events', event)).join('')}</ul>`) : calendar;
  }
  const first = parseDay(calendarMonth + '-01');
  const last = new Date(first);
  last.setMonth(last.getMonth() + 1, 0);
  const days = Array.from({ length: last.getDate() }, (_, offset) => {
    const date = new Date(first);
    date.setDate(offset + 1);
    const key = dateKey(date);
    const count = agendaFor(key).length;
    return `<button class="calendar-day" type="button" data-action="calendar-day" data-value="${key}" aria-pressed="${key === calendarDay}" aria-label="${html(fullDate.format(date))} · ${count} itens"><span>${offset + 1}</span>${count ? `<small>${count}</small>` : ''}</button>`;
  });
  return `${heading('Calendário', 'Veja compromissos recorrentes, tarefas e lembretes por dia.', addButton('events'))}
    <section class="panel"><div class="toolbar"><label class="field"><span>Mês</span><input id="calendar-month" type="month" min="0001-01" max="9999-12" value="${calendarMonth}"></label></div>
    <div class="calendar-grid">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day) => `<span class="calendar-label">${day}</span>`).join('')}
    ${'<span aria-hidden="true"></span>'.repeat(first.getDay())}${days.join('')}</div></section>
    ${section('Dia selecionado', html(fullDate.format(parseDay(calendarDay))), agendaList(agendaFor(calendarDay)))}
    ${section('Compromissos cadastrados', 'Edite data, hora e repetição.', state.events.length ? `<ul class="record-list">${state.events.map((row) => moduleRecord('events', row)).join('')}</ul>` : empty('Sem compromissos', 'Use o botão de adicionar para preencher sua agenda.'))}`;
}

function reviewView() {
  if (enhancedWorkspace) return renderReferenceReview({ state, heading, money, html, weekOffset });
  const today = dateKey();
  const tracked = [
    ...state.tasks.filter((item) => !item.done && item.due && item.due <= today).map((item) => ({ ...item, kind: 'Tarefa', time: item.time })),
    ...state.studies.filter((item) => item.status !== 'Revisado' && item.date && item.date <= today).map((item) => ({ ...item, kind: 'Estudo' })),
    ...state.reminders.filter((item) => item.status === 'Pendente' && item.date && item.date <= today).map((item) => ({ ...item, kind: 'Lembrete' })),
  ];
  return `${heading('Revisão', 'Revise tarefas, lembretes e estudos com prazo até hoje.')}
    ${section('Acompanhar hoje', 'Itens pendentes com data definida.', agendaList(tracked))}
    <div class="actions review-actions"><button class="button button-secondary" type="button" data-view="tasks">Ir para tarefas</button><button class="button button-secondary" type="button" data-view="studies">Ir para estudos</button></div>`;
}

function clockText() {
  const seconds = focusDeadline ? Math.max(0, Math.ceil((focusDeadline - Date.now()) / 1000)) : focusSeconds;
  return [Math.floor(seconds / 60), seconds % 60].map((number) => String(number).padStart(2, '0')).join(':');
}

function focusView() {
  if (enhancedWorkspace) {
    const focus = renderReferenceFocus({ state, heading, html, focusDeadline, focusMinutes, focusSeconds, clockText, focusPanelOpen, focusMinimized, focusTarget, focusGoal, focusDailyGoal });
    return completedFocus ? focus + section('Sessão concluída', 'O registro está pronto para ser salvo.',
      '<button type="button" class="button button-primary" data-action="save-completed-focus">Salvar sessão</button>') : focus;
  }
  return `${heading('Produtividade', 'Use o temporizador para focar em uma atividade por vez.')}
    <section class="panel focus-panel"><label class="field focus-length"><span>Duração da sessão</span><select id="focus-length" ${focusDeadline ? 'disabled' : ''}>
      ${[5, 15, 25, 45, 60].map((minutes) => `<option value="${minutes}" ${focusMinutes === minutes ? 'selected' : ''}>${minutes} minutos</option>`).join('')}</select></label>
    <p id="focus-clock" class="focus-clock" role="timer">${clockText()}</p>
    <div class="actions"><button type="button" class="button button-primary" data-action="focus-toggle">${focusDeadline ? 'Pausar sessão' : 'Iniciar sessão'}</button><button type="button" class="button button-secondary" data-action="focus-reset">Reiniciar</button></div></section>`;
}

function analyticsView() {
  if (enhancedWorkspace) return renderReferenceAnalytics({ state, heading, money, html });
  const days = recentDays(7);
  const done = state.tasks.filter((task) => task.done).length;
  const trackedMinutes = state.work.reduce((sum, row) => sum + row.minutes, 0);
  const total = monthSummary(state.transactions, dateKey().slice(0, 7));
  return `${heading('Analytics', 'Indicadores calculados a partir dos seus registros locais.')}
    <div class="metric-grid">${metric('Tarefas concluídas', done + ' / ' + state.tasks.length, 'Total acumulado')}${metric('Projetos', state.projects.length, 'Na Órbita')}${metric('Horas registradas', (trackedMinutes / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), 'Módulo Trabalho')}${metric('Saldo do mês', money(total.income - total.expense), 'Finanças')}</div>
    ${section('Hábitos na semana', 'Marcações de cada dia.', `<ul class="record-list">${days.map((day) => {
      const count = state.habits.filter((habit) => habit.checks.includes(day)).length;
      return `<li class="record analytics-row"><span>${dateLabel(day)}</span><meter aria-label="Hábitos marcados em ${dateLabel(day)}" min="0" max="${Math.max(1, state.habits.length)}" value="${count}"></meter><strong>${count}</strong></li>`;
    }).join('')}</ul>`)}`;
}

const views = {
  ...Object.fromEntries(Object.keys(collections).map((key) => [key, () => collectionView(key)])),
  today: todayView, tasks: tasksView, notes: notesView, habits: habitsView, finance: financeView, backup: backupView,
  modules: moduleDirectory, 'manage-modules': manageModulesView, appearance: appearanceView, board: kanbanView, events: calendarView, review: reviewView, focus: focusView, analytics: analyticsView,
  account: accountView, welcome: () => '<section class="onboarding" aria-label="Boas-vindas da Órbita"></section>',
  comics: () => renderLibrary({ accountMode, account, html }),
};

function render() {
  document.body.classList.toggle('welcome-active', view === 'welcome');
  if (accountMode && storageError) {
    content.innerHTML = `<section class="workspace-startup workspace-load-error" aria-labelledby="workspace-error-heading">
      <h1 id="workspace-error-heading">Não foi possível carregar sua conta</h1>
      <p>Tente carregar a Órbita novamente.</p>
      <button type="button" class="button button-primary" data-action="reload-workspace">Tentar novamente</button>
    </section>`;
    return;
  }
  const previousHomeBody = content.querySelector('.reference-home-body');
  const previousGratitude = previousHomeBody?.querySelector('#home-gratitude[data-dirty]');
  const previousTimeline = view === 'events' ? content.querySelector('.planning-calendar-scroll > .planning-calendar-timeline') : null;
  const calendarScroll = previousTimeline ? { mode: previousTimeline.dataset.mode, top: previousTimeline.parentElement.scrollTop } : null;
  const markup = views[view]();
  unmountHomeMotion?.();
  unmountHomeMotion = undefined;
  if (view === 'today' && previousHomeBody) {
    const template = document.createElement('template');
    template.innerHTML = markup;
    const intro = content.querySelector('.reference-home-intro');
    const nextIntro = template.content.querySelector('.reference-home-intro');
    if (intro.textContent !== nextIntro.textContent) intro.replaceWith(nextIntro);
    previousHomeBody.replaceWith(template.content.querySelector('.reference-home-body'));
    const gratitude = previousGratitude && content.querySelector('#home-gratitude');
    if (gratitude) {
      gratitude.dataset.dirty = '';
      gratitude.elements.details.value = previousGratitude.elements.details.value;
      gratitude.elements.reflection.value = previousGratitude.elements.reflection.value;
    }
  } else {
    revealedHomeItems.clear();
    content.innerHTML = markup;
  }
  const homeBody = content.querySelector('.reference-home-body');
  if (homeBody) unmountHomeMotion = mountReferenceHomeMotion(homeBody, previousHomeBody, revealedHomeItems);
  const kanban = content.querySelector('.reference-kanban');
  if (kanban) mountMobileKanban(kanban);
  if (view === 'events' && enhancedWorkspace) positionReferenceCalendar(content, calendarScroll);
  if (view === 'account') positionReferenceSettings(content);
  if (view === 'comics' && account) mountLibrary(content.querySelector('[data-library-root]'), { account, html, notify });
  backInWelcome = view === 'welcome' ? mountOnboarding(content.firstElementChild, {
    firstName: account?.name.trim().split(/\s+/)[0] || 'Olá', html, moduleLabels, moduleGroups,
    finish: finishWelcome, parseTask: captureTask, preferences: { ...accountPreferences, hiddenModules },
    openAccount: firstLocalWelcome && nativeAccountAvailable ? openNativeAccount : undefined,
  }) : undefined;
  referenceNav?.update(view, account?.name, hiddenModules, { notifications: dueNotifications() });
  syncIsland();
  document.title = `${content.querySelector('h1')?.textContent ?? 'Boas-vindas'} · Órbita`;
}

function dueRemindersForIsland(now = new Date()) {
  const today = dateKey(now);
  return state.reminders.flatMap((item) => {
    const time = reminderDueTime(item, now, today);
    if (time === undefined) return [];
    const day = !item.repeat || item.repeat === 'Nunca' ? item.date : today;
    const description = [dateLabel(day), time, item.details].filter(Boolean).join(' · ');
    return [{ id: item.id, title: item.title, description }];
  });
}

function resolvedFocusTitle() {
  if (!focusTarget) return 'Sessão de foco';
  const [kind, id] = focusTarget.split(':');
  const targetCollection = { task: 'tasks', habit: 'habits', project: 'projects', study: 'studies' }[kind];
  return state[targetCollection]?.find((item) => item.id === id)?.title || 'Sessão de foco';
}

function resolvedPinnedItem(today) {
  if (!pinnedIsland) return null;
  if (pinnedIsland.kind === 'task') {
    const task = state.tasks.find((row) => row.id === pinnedIsland.id && !row.done);
    if (!task) {
      savePinnedIsland(null);
      return null;
    }
    return { kind: 'task', id: task.id, title: task.title, time: task.time || '' };
  }
  if (pinnedIsland.kind === 'habit') {
    const habit = state.habits.find((row) => row.id === pinnedIsland.id && !row.group);
    if (!habit || !isHabitScheduled(habit, today) || habit.checks.includes(today)) {
      savePinnedIsland(null);
      return null;
    }
    return { kind: 'habit', id: habit.id, title: habit.title };
  }
  return null;
}

function islandHydrationSummary(today) {
  const ml = state.health
    .filter((item) => item.category === 'Hidratação' && item.date === today)
    .reduce((sum, item) => {
      const match = /^(\d+(?:[.,]\d+)?)\s*(ml|l)$/i.exec(String(item.measure ?? '').trim());
      if (!match) return sum;
      const [, rawAmount, unit] = match;
      const amount = Number(unit.toLowerCase() === 'ml' && /^\d{1,3}(?:\.\d{3})+$/.test(rawAmount) ? rawAmount.replaceAll('.', '') : rawAmount.replace(',', '.'));
      return Number.isFinite(amount) && amount > 0 ? sum + amount * (unit.toLowerCase() === 'l' ? 1000 : 1) : sum;
    }, 0);
  const litersLabel = `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(ml / 1000)} L`;
  const scheduledHabits = state.habits.filter((habit) => isHabitScheduled(habit, today));
  const habitsDone = scheduledHabits.filter((habit) => habit.checks.includes(today)).length;
  return {
    litersLabel,
    serving: waterSettings.serving,
    pendingTasks: state.tasks.filter((task) => !task.done).length,
    habitsDone,
    habitsTotal: scheduledHabits.length,
  };
}

function syncIsland(fromGesture = false) {
  if (locked || !islandController || view === 'welcome') return;
  const today = dateKey();
  islandController.update({
    focus: {
      deadline: focusDeadline,
      paused: !focusDeadline && focusSeconds > 0 && focusSeconds < focusMinutes * 60,
      minutes: focusMinutes,
      seconds: focusSeconds,
      title: resolvedFocusTitle(),
    },
    workout: workoutSession,
    pinned: resolvedPinnedItem(today),
    reminders: dueRemindersForIsland(),
    agenda: agendaFor(today),
    hydration: islandHydrationSummary(today),
    today,
    accountId: account.id,
    islandMode: accountPreferences.islandMode,
    fromGesture,
  });
}

function dueNotifications(now = new Date()) {
  const today = dateKey(now);
  return state.reminders.flatMap((item) => {
    const time = reminderDueTime(item, now, today);
    if (time === undefined) return [];
    const day = !item.repeat || item.repeat === 'Nunca' ? item.date : today;
    const description = [dateLabel(day), time, item.details].filter(Boolean).join(' · ');
    return [{ title: item.title, description, view: 'reminders' }];
  });
}

function navigate(nextView, settingsSection) {
  if (!Object.hasOwn(views, nextView)) return;
  if (nextView === 'modules' && referenceNav) {
    referenceNav.openCatalog();
    return;
  }
  const changed = view !== nextView;
  if (view === 'focus' && nextView !== 'focus' && focusDeadline) focusMinimized = true;
  if (nextView === 'account' && (changed || settingsSection)) settingsTab = settingsSection ?? (phoneLayout.matches ? 'list' : 'account');
  view = nextView;
  render();
  content.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (changed && !['today', 'welcome'].includes(view) && phoneLayout.matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    content.animate([{ opacity: .12 }, { opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }
}

window.cadernoBack = () => {
  if (libraryBack()) return true;
  if (dialog.open) {
    const studyBack = dialog.querySelector('[data-study-back]:not([hidden])');
    if (studyBack && !writing) {
      studyBack.click();
      return true;
    }
    const choice = dialog.querySelector('.mobile-composer-choice[open]');
    if (choice) {
      choice.open = false;
      return true;
    }
    if (!writing) dialog.close();
    return true;
  }
  if (referenceNav?.dismissOverlays?.()) return true;
  if (backInWelcome) {
    backInWelcome();
    return true;
  }
  if (view === 'account' && phoneLayout.matches && settingsTab !== 'list') {
    settingsTab = 'list';
    render();
    return true;
  }
  if (view === 'today') return false;
  navigate('today');
  return true;
};

function selectCollectionOption(control, value) {
  const healthDay = view === 'health' && control === 'day';
  const direction = healthDay ? document.activeElement?.getAttribute('aria-label') : '';
  collectionControls.set(view, { ...collectionControls.get(view), [control]: value });
  render();
  if (healthDay) {
    const toolbar = content.querySelector('.collection-health-date');
    const nextControl = [...toolbar.querySelectorAll('button:not(:disabled)')].find((button) => button.getAttribute('aria-label') === direction);
    (nextControl ?? toolbar.querySelector('strong'))?.focus({ preventScroll: true });
  }
  if (view === 'studies' && control === 'card') content.querySelector('.collection-flashcard summary')?.focus();
  if (control === 'stage' || control === 'tab') {
    content.querySelector(`[data-collection-control="${control}"][aria-pressed="true"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

function selectTaskOption(option, value) {
  if (!Object.hasOwn(taskOptions, option)) return;
  if (option === 'stage') {
    if (!taskStatuses.includes(value)) return;
    taskOptions.stage = value;
    for (const tab of content.querySelectorAll('[data-task-option="stage"]')) {
      tab.setAttribute('aria-pressed', String(tab.dataset.value === value));
    }
    for (const dot of content.querySelectorAll('[data-kanban-dot]')) {
      dot.setAttribute('aria-pressed', String(dot.dataset.kanbanDot === value));
    }
    for (const column of content.querySelectorAll('[data-task-drop]')) {
      column.dataset.mobileActive = String(column.dataset.taskDrop === value);
    }
    content.querySelector('[data-task-option="stage"][aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    return;
  }
  taskOptions[option] = option === 'completed' ? value === 'true' : value;
  render();
}

function addTaskFolder() {
  openDialog('Nova pasta', '<label class="field"><span>Nome da pasta</span><input name="title" maxlength="160" required></label>', 'Criar pasta', async (form) => {
    const title = String(form.get('title')).trim();
    if (!title) return formError('Informe o nome da pasta.');
    const folder = { id: crypto.randomUUID(), title };
    if (!await persist({ ...state, taskFolders: [...state.taskFolders, folder] }, 'Pasta criada.')) return;
    taskOptions.folder = folder.id;
    dialog.close();
    render();
  });
}

function configureClientStages() {
  const fields = clientStages.map(([key, label], index) => `<label class="field full-width"><span>Etapa ${index + 1}</span><input name="${key}" maxlength="36" value="${html(clientStageLabels[key] || label)}" required></label>`);
  openDialog('Personalizar etapas', `<div class="form-grid">${fields.join('')}</div>`, 'Salvar', (form) => {
    const labels = clientStages.map(([key]) => [key, String(form.get(key)).trim()]);
    if (labels.some(([, label]) => !label || label.length > 36)) return formError('Preencha todos os nomes das etapas.');
    if (new Set(labels.map(([, label]) => label.toLocaleLowerCase('pt-BR'))).size !== labels.length) {
      return formError('Use um nome diferente para cada etapa.');
    }
    const next = Object.fromEntries(labels);
    try { localStorage.setItem(preference('etapas-crm'), JSON.stringify(next)); } catch {
      return formError('Não foi possível guardar as etapas neste aparelho.');
    }
    clientStageLabels = next;
    dialog.close();
    render();
  });
}

function configureFocusGoal() {
  openDialog('Meta diária de foco', `<label class="field"><span>Minutos por dia</span><input type="number" name="minutes" min="1" max="1440" step="1" value="${focusDailyGoal}" required></label>`, 'Salvar', (form) => {
    const minutes = Number(form.get('minutes'));
    if (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 1440) return formError('Informe uma meta entre 1 e 1.440 minutos.');
    try { localStorage.setItem(preference('meta-foco'), String(minutes)); } catch {
      return formError('Não foi possível guardar a meta neste aparelho.');
    }
    focusDailyGoal = minutes;
    dialog.close();
    render();
  });
}

function openDialog(title, body, action, onSubmit, danger = false, { variant = '', description = '', icon = '', bind, focusField = true } = {}) {
  dialog.className = ['dialog', variant && `dialog-mobile-${variant}`].filter(Boolean).join(' ');
  dialog.innerHTML = `<form class="dialog-form">
    <header class="dialog-header">${icon ? `<span class="dialog-module-icon">${referenceModuleIcon(icon)}</span>` : ''}<div><h2 id="dialog-title">${html(title)}</h2>${description ? `<p>${html(description)}</p>` : ''}</div><button type="button" class="icon-button" data-action="close-dialog" aria-label="Fechar">×</button></header>
    <div class="dialog-body">${body}<p class="error-text" id="dialog-error" role="alert" hidden></p></div>
    <div class="dialog-actions actions"><button type="button" class="button button-secondary" data-action="close-dialog">Cancelar</button><button type="submit" class="button ${danger ? 'button-danger' : 'button-primary'}">${action}</button></div>
  </form>`;
  submitDialog = onSubmit;
  dialog.showModal();
  bind?.(dialog.querySelector('form'));
  if (focusField) dialog.querySelector('input[name="title"], input:not([type="hidden"]), select, textarea')
    ?.focus({ preventScroll: Boolean(variant) });
}

function openMobileComposer(collection, row, save) {
  const drafts = {};
  const mount = (kind) => {
    const draft = drafts[kind] ?? (kind === collection ? row : undefined);
    dialog.className = 'dialog dialog-mobile-composer';
    dialog.innerHTML = renderMobileComposer(kind, draft, {
      html, dateKey, taskStatuses, priorities, taskStatusLabel, projects: state.projects,
      folders: state.taskFolders, defaultFolder: taskOptions.folder, allowGallery: true,
    });
    submitDialog = kind === collection ? save : (form) => saveRecord(kind, undefined, form);
    if (!dialog.open) dialog.showModal();
    bindMobileComposer(dialog.querySelector('form'), {
      dateKey,
      onSwitch(nextKind, fields) {
        drafts[kind] = fields;
        mount(nextKind);
      },
    });
  };
  mount(collection);
}

function formError(message) {
  const error = dialog.querySelector('#dialog-error');
  error.hidden = false;
  error.textContent = message;
}

const eventDurations = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hora'], [90, '1h30'], [120, '2 horas']];
const eventRepeats = [['Nunca', 'Não repete'], ['Diária', 'Todo dia'], ['Semanal', 'Toda semana'], ['Mensal', 'Todo mês']];

function mobileEventFields(row) {
  const duration = row?.duration ?? 30;
  const standard = eventDurations.some(([minutes]) => minutes === duration);
  const [date, time, , endDate, place] = collections.events.fields;
  return `<p class="event-form-kicker">Compromisso</p>
    <label class="field"><span class="sr-only">Título</span><input name="title" maxlength="160" placeholder="Título do compromisso" value="${html(row?.title ?? '')}" required></label>
    <label class="field"><span>Pauta ou notas rápidas</span><textarea name="details" rows="2" maxlength="12000" placeholder="Ex. próximos passos da reunião">${html(row?.details ?? '')}</textarea></label>
    <fieldset class="event-duration"><legend>Duração do compromisso</legend>
      <div>${eventDurations.map(([minutes, label]) => `<button type="button" data-action="event-duration" data-value="${minutes}" aria-pressed="${minutes === duration}">${label}</button>`).join('')}</div>
      <button type="button" data-action="event-duration" data-value="custom" aria-pressed="${!standard}">Outra duração</button>
      <label class="field" data-event-custom-duration ${standard ? 'hidden' : ''}><span>Duração em minutos</span><input name="duration" type="number" min="0" max="1440" value="${duration}"></label>
      <button type="button" data-action="event-span" aria-pressed="${Boolean(row?.endDate)}">Vários dias</button>
      <div data-event-end ${row?.endDate ? '' : 'hidden'}>${moduleField(endDate, row)}</div>
    </fieldset>
    <fieldset class="event-repeat"><legend>Repetir</legend><div>${eventRepeats.map(([value, label]) =>
      `<label><input type="radio" name="repeat" value="${value}" ${value === (row?.repeat ?? 'Nunca') ? 'checked' : ''}><span>${label}</span></label>`).join('')}</div></fieldset>
    <div class="form-grid">${moduleField(date, row ?? { date: calendarOptions.selected || dateKey() })}${moduleField(time, row)}</div>
    ${moduleField(place, row)}`;
}

function isDayKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && dateKey(parseDay(value)) === value;
}

function hasHomeSchedule({ repeat, weekdays, monthDay }) {
  return repeat === 'Semanal' && weekdays?.length || repeat === 'Mensal' && monthDay;
}

function setHomeMonthDay(date, day, offset) {
  const targetMonth = date.getMonth() + offset;
  date.setMonth(targetMonth + 1, 0);
  date.setDate(Math.min(day, date.getDate()));
}

function scheduledHomeDate({ repeat, weekdays, monthDay }, anchor, includeAnchor) {
  const next = parseDay(anchor);
  if (repeat === 'Semanal') {
    const skip = includeAnchor ? 0 : 1;
    const offset = Math.min(...weekdays.map((day) => (day - next.getDay() - skip + 7) % 7)) + skip;
    next.setDate(next.getDate() + offset);
  } else {
    setHomeMonthDay(next, monthDay, 0);
    if (dateKey(next) < anchor || (!includeAnchor && dateKey(next) === anchor)) setHomeMonthDay(next, monthDay, 1);
  }
  return dateKey(next);
}

function nextHomeDate(row, today) {
  const { date: value, repeat } = row;
  const anchor = isDayKey(value) ? value : today;
  if (hasHomeSchedule(row)) return scheduledHomeDate(row, anchor > today ? anchor : today, false);
  const next = parseDay(anchor);
  if (repeat === 'Mensal') {
    const current = parseDay(today);
    const year = next.getFullYear();
    const day = next.getDate();
    const month = next.getMonth();
    const span = (current.getFullYear() - year) * 12 + current.getMonth() - month;
    const setMonth = (offset) => {
      next.setFullYear(year, month, 1);
      setHomeMonthDay(next, day, offset);
    };
    setMonth(Math.max(1, span));
    if (dateKey(next) <= today) setMonth(span + 1);
  } else {
    const step = repeat === 'Semanal' ? 7 : 1;
    const difference = (Date.parse(today) - Date.parse(anchor)) / 86400000;
    next.setDate(next.getDate() + step * Math.max(1, Math.floor(difference / step) + 1));
  }
  return dateKey(next);
}

function homeScheduleFields(row) {
  return `<fieldset class="home-schedule-options full-width" data-home-repeat="Semanal" hidden disabled>
    <legend>Dias da semana</legend><div>${homeWeekdays.map(([day, label]) => `<label><input type="checkbox" name="weekdays" value="${day}"${row?.weekdays?.includes(day) ? ' checked' : ''}> ${label}</label>`).join('')}</div>
    <small>Sem seleção, repete no dia da primeira ocorrência.</small>
  </fieldset>
  <fieldset class="home-schedule-options full-width" data-home-repeat="Mensal" hidden disabled>
    <label class="field"><span>Dia do mês (opcional)</span><input type="number" name="monthDay" min="1" max="31" step="1" value="${row?.monthDay ?? ''}"></label>
    <small>Em meses mais curtos, a tarefa cai no último dia.</small>
  </fieldset>`;
}

function bindHomeSchedule(form) {
  const repeat = form.elements.repeat;
  const choices = form.querySelectorAll('[data-home-repeat]');
  const update = () => {
    for (const fieldset of choices) fieldset.disabled = fieldset.hidden = fieldset.dataset.homeRepeat !== repeat.value;
  };
  repeat.addEventListener('change', update);
  update();
}

function configureHomeRoutine() {
  const sample = [
    { title: 'Organizar a cozinha', room: 'Cozinha', category: 'Rotina', repeat: 'Diária' },
    { title: 'Revisar a lista de compras', room: 'Cozinha', category: 'Compras', repeat: 'Semanal' },
    { title: 'Limpar o banheiro', room: 'Banheiro', category: 'Rotina', repeat: 'Semanal' },
    { title: 'Trocar a roupa de cama', room: 'Quarto', category: 'Rotina', repeat: 'Semanal' },
    { title: 'Verificar itens de manutenção', room: 'Geral', category: 'Manutenção', repeat: 'Mensal' },
  ].filter((item) => !state.home.some((row) => row.title === item.title && row.room === item.room));
  if (!sample.length) return notify('A rotina já está na Órbita.');
  const choices = sample.map((item, index) => `<label class="home-routine-option">
    <input type="checkbox" name="chore" value="${index}" checked>
    <span><strong>${html(item.title)}</strong><small>${html(item.room)} · ${html(item.repeat)}</small></span></label>`).join('');
  openDialog('Montar rotina da casa', `<fieldset class="home-routine-options"><legend>Escolha as tarefas que quer adicionar</legend>${choices}</fieldset>`,
    'Adicionar tarefas', async (form) => {
      const selected = new Set(form.getAll('chore'));
      const today = dateKey();
      const additions = sample.filter((item, index) => selected.has(String(index))
        && !state.home.some((row) => row.title === item.title && row.room === item.room))
        .map((item) => ({ id: crypto.randomUUID(), ...item, date: today, status: 'Pendente', details: '' }));
      if (!additions.length) return formError('Escolha pelo menos uma tarefa.');
      if (!await persist({ ...state, home: [...additions, ...state.home] }, 'Rotina adicionada.')) return;
      dialog.close();
      render();
    });
}

function renderSleepForm(row, initialDate) {
  const entry = row ?? { date: isDayKey(initialDate) ? initialDate : dateKey() };
  const sleep = row?.sleep;
  const timeField = (label, name) => `<label class="field"><span>${label}</span><input type="time" name="${name}" value="${html(sleep?.[name] ?? '')}"${!row || sleep ? ' required' : ''}></label>`;
  return `<div class="form-grid sleep-editor">
    <input type="hidden" name="category" value="Sono"><input type="hidden" name="time" value="${html(row?.time || '')}">
    <label class="field"><span>Título</span><input name="title" value="${html(row?.title ?? 'Sono da noite')}" maxlength="160" required></label>
    <label class="field"><span>Dia em que acordou</span><input type="date" name="date" value="${html(entry.date)}" min="0001-01-01" max="${!row || sleep ? dateKey() : '9999-12-31'}"${!row || sleep ? ' required' : ''}></label>
    ${timeField('Hora de dormir', 'bedtime')}${timeField('Hora de acordar', 'wakeTime')}
    <label class="field"><span>Qualidade percebida</span><select name="quality"><option value="0">Sem avaliação</option>${[1, 2, 3, 4, 5].map((quality) => `<option value="${quality}"${sleep?.quality === quality ? ' selected' : ''}>${quality} de 5</option>`).join('')}</select></label>
    <div class="sleep-editor-estimate" role="status" aria-live="polite"><span>Duração calculada</span><strong data-sleep-duration>—</strong></div>
    <label class="field full-width"><span>Anotação breve (opcional)</span><input name="measure" maxlength="64" value="${html(row?.measure || '')}"></label>
    ${moduleField(collections.health.fields.find((item) => item.key === 'details'), row)}
  </div>`;
}

function bindSleepForm(form) {
  const { bedtime, wakeTime } = form.elements;
  const output = form.querySelector('[data-sleep-duration]');
  const update = () => {
    const minutes = sleepMinutes(bedtime.value, wakeTime.value);
    output.textContent = minutes ? sleepDuration(minutes) : '—';
  };
  bedtime.addEventListener('input', update);
  wakeTime.addEventListener('input', update);
  update();
}

function editRecord(collection, row, mode = '', initialDate = '', initialTime = '') {
  const entity = entities[collection];
  if (!entity) return;
  if (collection === 'financeShopping') {
    const body = financeShoppingFields(row, { html, currency: accountPreferences.currency });
    return openDialog(row ? 'Editar item' : entity.newLabel, body, 'Salvar', async (form) => {
      let next;
      try { next = financeShoppingRecord(row, form); } catch (error) { return formError(error.message); }
      const entries = row ? state.financeShopping.map((item) => item.id === row.id ? { ...next, bought: item.bought } : item) : [next, ...state.financeShopping];
      if (!await persist({ ...state, financeShopping: entries }, 'Item salvo.')) return formError('Tente salvar novamente.');
      dialog.close();
      render();
    }, false, { icon: 'finance' });
  }
  if (Object.hasOwn(financeEntities, collection)) {
    const body = financeEditorFields(collection, row, { state, html, cardId: mode });
    return openDialog(row ? `Editar ${entity.label}` : entity.newLabel, body, 'Salvar', async (form) => {
      let next;
      try { next = financeEditorRecord(collection, row, form, state); } catch (error) { return formError(error.message); }
      const entries = row ? state[collection].map((item) => item.id === row.id ? next : item) : [next, ...state[collection]];
      if (!await persist({ ...state, [collection]: entries }, 'Registro salvo.')) return formError('Tente salvar novamente.');
      if (collection === 'financeAccounts') financeOptions.history = `account:${next.id}`;
      if (collection === 'financeCards') financeOptions.history = `card:${next.id}`;
      dialog.close();
      render();
    }, false, { icon: 'finance' });
  }
  const save = (form) => saveRecord(collection, row, form);
  if (phoneLayout.matches && ['tasks', 'notes'].includes(collection)) return openMobileComposer(collection, row, save);
  const definition = collections[collection];
  if (collection === 'health' && (row?.category === 'Sono' || (!row && mode === 'Sono'))) {
    return openDialog(row ? 'Editar noite de sono' : 'Registrar sono', renderSleepForm(row, initialDate), 'Salvar', save, false, {
      variant: 'sleep', icon: 'health', bind: bindSleepForm,
    });
  }
  if (collection === 'studies') {
    const body = renderStudyPlanForm(row, { html, moduleField, definition });
    return openDialog(row ? 'Editar estudo' : 'Planejar estudo', body, 'Continuar', save, false, {
      variant: 'study', icon: 'studies', bind: (form) => bindStudyPlanForm(form, row, html),
    });
  }
  if (collection === 'training' && (phoneLayout.matches || row?.workout || mode === 'cardio')) {
    const cardio = mode === 'cardio' || Boolean(row?.workout?.cardio);
    const context = { html, dateKey, definition, training: state.training };
    const body = cardio ? renderMobileCardioForm(row, context) : renderMobileTrainingForm(row, context);
    const bind = cardio ? bindMobileCardioForm : bindMobileTrainingForm;
    return openDialog(cardio ? (row ? 'Editar cardio' : 'Registrar cardio') : (row ? 'Editar treino' : 'Registrar treino'),
      body, cardio ? 'Salvar cardio' : 'Salvar treino', save, false, {
        variant: 'training', icon: 'training', focusField: false,
        description: cardio ? 'Anote o tempo e a distância. O ritmo é calculado automaticamente.' : 'Registre uma sessão concluída no histórico.',
        bind: (form) => bind(form, context),
      });
  }
  if (phoneLayout.matches && collection === 'projects') {
    return openDialog(row ? 'Editar projeto' : 'Novo projeto', renderMobileProjectForm(row, { html, moduleField, definition }),
      row ? 'Salvar alterações' : 'Criar projeto', save, false, {
        variant: 'project', description: 'Você pode editar o projeto depois.', icon: 'projects', bind: bindMobileProjectForm,
      });
  }
  if (phoneLayout.matches && collection === 'transactions') {
    return openDialog(row ? 'Editar transação' : 'Nova transação', renderMobileTransactionForm(row, { html, dateKey, currency: accountPreferences.currency,
      fundingField: financeFundingField(state, row?.funding ?? mode, html) }),
      'Salvar transação', save, false, { variant: 'transaction', icon: 'finance', bind: (form) => bindMobileTransactionForm(form, { dateKey }) });
  }
  if (phoneLayout.matches && collection === 'clients') {
    return openDialog(row ? 'Editar cliente' : 'Novo cliente', renderMobileClientForm(row, { html, moduleField, definition, dateKey, clientStageLabel }),
      row ? 'Salvar alterações' : 'Criar cliente', save, false, {
        variant: 'client', description: 'O cadastro começa no funil. Atualize a etapa conforme a negociação avança.', bind: bindMobileClientForm,
      });
  }
  if (phoneLayout.matches && collection === 'habits') {
    return openDialog(row ? 'Editar hábito' : 'Novo hábito', renderHabitForm(row, { html, dateKey, habits: state.habits, goals: state.goals }),
      row ? 'Salvar alterações' : 'Criar hábito', save, false, {
        variant: 'habit', description: 'Defina quando deseja praticar e acompanhe seu progresso.', icon: 'habits',
        bind: (form) => bindHabitForm(form, { dateKey }),
      });
  }
  if (phoneLayout.matches && collection === 'reminders') {
    return openDialog(row ? 'Editar lembrete' : 'Novo lembrete', renderMobileReminderForm(row, { html, dateKey }),
      'Salvar', save, false, {
        variant: 'reminder', icon: 'reminders', description: reminderFormDescription(), bind: bindMobileReminderForm,
      });
  }
  if (phoneLayout.matches && collection === 'goals') {
    return openDialog(row ? 'Editar meta' : 'Nova meta', renderGoalForm(row, { html, dateKey, moduleField, definition }),
      row ? 'Salvar alterações' : 'Criar meta', save, false, {
        variant: 'goal', description: 'Defina um objetivo e o que você quer alcançar.', icon: 'goals',
        bind: (form) => bindGoalForm(form, { dateKey }),
      });
  }
  const mobileEvent = collection === 'events' && phoneLayout.matches;
  const meal = collection === 'health' && mode === 'food' && !row;
  const category = meal ? 'Alimentação' : mode;
  const defaults = {};
  if (collection === 'financeSubscriptions') defaults.dayOfMonth = 1;
  if (definition?.fields.find((item) => item.key === 'category')?.options?.includes(category)) defaults.category = category;
  if (isDayKey(initialDate)) defaults.date = initialDate;
  if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(initialTime)) defaults.time = initialTime;
  const title = row ? `Editar ${entity.label}` : mobileEvent ? 'Novo compromisso' : meal ? 'Registrar refeição' : collection === 'mealPlans' ? 'Nova refeição planejada' : entity.newLabel;
  const fieldName = { transactions: 'Descrição', studyCards: 'Pergunta', mealPlans: 'Refeição' }[collection] ?? 'Título';
  const field = `<label class="field full-width"><span>${fieldName}</span><input name="title" type="text" maxlength="160" value="${html(row?.title ?? '')}" required></label>`;
  const today = dateKey();
  const dateField = (label, name, value, required = false) => `<label class="field"><span>${label}</span><input name="${name}" type="date" value="${value}" min="0001-01-01" max="9999-12-31" ${required ? 'required' : ''}></label>`;
  const fields = {
    tasks: () => dateField('Prazo (opcional)', 'due', row?.due ?? '') + [
      { key: 'time', label: 'Hora', type: 'time' },
      { key: 'status', label: 'Etapa', type: 'select', options: taskStatuses, optionLabel: taskStatusLabel },
      { key: 'priority', label: 'Prioridade', type: 'select', options: priorities },
      { key: 'tag', label: 'Etiqueta', type: 'text', max: 36 },
      { key: 'project', label: 'Projeto', type: 'reference', collection: 'projects' },
      { key: 'folder', label: 'Pasta', type: 'reference', collection: 'taskFolders' },
    ].map((item) => moduleField(item, row ?? { status: 'Fila', folder: taskOptions.folder })).join('')
      + moduleField({ key: 'description', label: 'Descrição', type: 'textarea', max: 12000 }, row),
    notes: () => moduleField({ key: 'body', label: 'Conteúdo', type: 'textarea', max: 30000 }, row)
      + moduleField({ key: 'project', label: 'Projeto', type: 'reference', collection: 'projects' }, row),
    habits: () => '',
    transactions: () => `<label class="field"><span>Tipo</span><select name="type"><option value="expense">Despesa</option><option value="income"${row?.type === 'income' ? ' selected' : ''}${row?.installment ? ' disabled' : ''}>Receita</option></select></label>
      <label class="field"><span>Valor (${accountPreferences.currency === 'BRL' ? 'R$' : accountPreferences.currency})</span><input name="amount" type="text" inputmode="decimal" value="${row ? (row.cents / 100).toFixed(2).replace('.', ',') : ''}" placeholder="0,00" maxlength="22" required></label>
      ${dateField('Data', 'date', row?.date ?? today, true)}${financeFundingField(state, row?.funding ?? mode, html)}${renderInstallmentFields(row)}`,
  };
  let additional = definition
    ? definition.fields.filter((item) => collection !== 'studyCards' || item.key !== 'reviewed')
      .map((item) => moduleField(collection === 'clients' && item.key === 'pipeline' ? { ...item, optionLabel: clientStageLabel } : item,
        row ?? defaults, { useToday: !row && item.key !== 'endDate' })).join('')
    : fields[collection]();
  if (collection === 'diary' && row?.id.startsWith('gratitude-')) {
    additional += moduleField({ key: 'reflection', label: 'O que eu poderia mudar', type: 'textarea', max: 2000 }, row);
  }
  if (collection === 'home') additional += homeScheduleFields(row);
  const event = row ?? { date: defaults.date ?? calendarOptions.selected ?? today, time: defaults.time ?? '' };
  const body = mobileEvent ? mobileEventFields(event) : `<div class="form-grid">${field}${additional}</div>`;
  openDialog(title, body, mobileEvent ? 'Confirmar compromisso' : 'Salvar', save, false,
    mobileEvent ? { variant: 'event', description: 'Escolha o dia, a hora e confirme para adicionar ao calendário.' }
      : collection === 'home' ? { bind: bindHomeSchedule }
        : collection === 'transactions' ? { bind: bindInstallmentFields } : undefined);
}

async function saveRecord(collection, row, form) {
  const today = dateKey();
  const noteBody = collection === 'notes' ? form.get('body') ?? '' : '';
  const nextTitle = form.get('title').trim() || noteBody.trim().split(/\r?\n/, 1)[0].slice(0, 160);
  if (!nextTitle) return formError('Informe um título ou descrição.');
  const next = { id: row?.id ?? crypto.randomUUID(), title: nextTitle };
  if (collection === 'tasks') Object.assign(next, {
    due: form.get('due'), status: form.get('status'), done: form.get('status') === 'Concluída',
    time: form.get('time'), tag: form.get('tag').trim(), priority: form.get('priority'), project: form.get('project'),
    folder: form.get('folder'), created: row?.created || today,
    completedDate: form.get('status') === 'Concluída' ? row?.completedDate || today : '',
    description: (form.get('description') ?? row?.description ?? '').trim(),
  });
  if (collection === 'notes') Object.assign(next, { body: noteBody, project: form.get('project') ?? row?.project ?? '', updated: today });
  if (collection === 'diary' && form.has('reflection')) next.reflection = form.get('reflection').trim();
  if (collection === 'tasks' || collection === 'notes') next.image = form.get('image') ?? row?.image ?? '';
  if (collection === 'habits') {
    Object.assign(next, row, { title: nextTitle, checks: row?.checks ?? [] });
    if (form.has('mode') && !writeHabitFields(next, form)) return;
  }
  if (collection === 'transactions') {
    const cents = parseCents(form.get('amount'));
    if (cents === null) return formError('Informe um valor maior que zero, com até duas casas decimais.');
    const funding = form.get('funding') ?? '';
    if (funding && !financeFundingNames(state).has(funding)) return formError('Escolha uma conta ou um cartão da Órbita.');
    Object.assign(next, {
      type: row?.installment ? 'expense' : form.get('type'), cents, date: form.get('date'),
      category: form.get('category') ?? row?.category ?? '',
      tags: form.has('category') ? form.getAll('tags') : row?.tags ?? [],
      ...(funding ? { funding } : {}),
      ...(row?.subscription ? { subscription: row.subscription, subscriptionMonth: row.subscriptionMonth } : {}),
      ...(row?.installment ? { installment: row.installment } : {}),
    });
  }
  const definition = collections[collection];
  for (const item of definition?.fields ?? []) {
    if (!form.has(item.key)) continue;
    let input = form.get(item.key).trim();
    if (collection === 'clients' && item.key === 'website' && input && !/^[a-z][a-z0-9+.-]*:\/\//i.test(input)) {
      input = 'https://' + input;
    }
    if (item.type === 'money') {
      const cents = item.optional && !input ? 0 : parseCents(input);
      if (cents === null) return formError('Informe um valor maior que zero, com até duas casas decimais.');
      next[item.key] = cents;
    } else if (item.type === 'number') {
      const number = Number(input);
      if (!Number.isSafeInteger(number) || number < (item.min ?? 0) || number > item.max) return formError('Confira o valor em ' + item.label + '.');
      next[item.key] = number;
    } else {
      if (item.type === 'url' && input && !/^https?:\/\//i.test(input)) return formError('Use um endereço HTTP ou HTTPS.');
      next[item.key] = input;
    }
  }
  if (collection === 'work') {
    if (!row) next.focusSession = false;
    if (row?.focusSession !== undefined) next.focusSession = row.focusSession;
    if (row?.focusTarget) next.focusTarget = row.focusTarget;
    if (row?.focusGoal) next.focusGoal = row.focusGoal;
  }
  if (collection === 'studies' && form.has('studyPlan')) {
    try {
      const plan = normalizeStudyPlan(JSON.parse(form.get('studyPlan')));
      if (plan.reduce((sum, item) => sum + item.minutes, 0) > next.weeklyHours * 60) {
        return formError('A distribuição ultrapassa o tempo disponível por semana.');
      }
      next.studyPlan = plan;
      next.subjects = plan.map(({ name }) => name).join('\n');
    } catch {
      return formError('Confira os nomes, tópicos e horas das matérias.');
    }
  }
  if (collection === 'health' && form.has('bedtime')) {
    const bedtime = form.get('bedtime');
    const wakeTime = form.get('wakeTime');
    const quality = Number(form.get('quality'));
    if (bedtime || wakeTime || quality || !row || row.sleep) {
      if (!sleepMinutes(bedtime, wakeTime)) return formError('Informe dois horários diferentes para calcular a duração.');
      if (!isDayKey(next.date) || next.date > today) return formError('Use a data em que acordou, até hoje.');
      if (!Number.isInteger(quality) || quality < 0 || quality > 5) return formError('Escolha uma qualidade de 1 a 5 ou deixe sem avaliação.');
      next.sleep = { bedtime, wakeTime, quality };
    }
  }
  if (collection === 'mealPlans' && (!isDayKey(next.starts) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(next.time))) {
    return formError('Informe a data inicial e o horário planejado.');
  }
  if (collection === 'health' && row?.mealPlan && next.category === 'Alimentação' && next.date === row.date) next.mealPlan = row.mealPlan;
  if (collection === 'training') {
    if (form.has('workout')) {
      try {
        const workout = JSON.parse(form.get('workout'));
        if (workout !== null) next.workout = normalizeTrainingWorkout(workout);
      } catch {
        return formError('Confira as séries, repetições e medidas do treino.');
      }
    } else if (row?.workout) next.workout = row.workout;
  }
  if (collection === 'goals' && form.get('progressMode') === 'percent') {
    Object.assign(next, { target: 100, value: Number(form.get('percent')), unit: '' });
  }
  if (collection === 'events' && next.endDate && (!next.date || next.endDate < next.date)) {
    return formError('Escolha um último dia igual ou posterior à data do compromisso.');
  }
  if (collection === 'reminders' && next.repeat === 'Intervalo' && !next.intervalDays) {
    return formError('Informe um intervalo de pelo menos um dia.');
  }
  if (collection === 'reminders' && next.repeat !== 'Intervalo') next.intervalDays = 0;
  if (collection === 'home') {
    if (next.repeat === 'Semanal') {
      const selected = new Set(form.getAll('weekdays'));
      const weekdays = homeWeekdays.map(([day]) => day).filter((day) => selected.has(String(day)));
      if (weekdays.length) next.weekdays = weekdays;
    }
    if (next.repeat === 'Mensal' && form.get('monthDay')) {
      const day = Number(form.get('monthDay'));
      if (!Number.isInteger(day) || day < 1 || day > 31) return formError('Informe um dia do mês entre 1 e 31.');
      next.monthDay = day;
    }
    if (hasHomeSchedule(next)) {
      next.date = scheduledHomeDate(next, next.date || today, true);
      if (!isDayKey(next.date)) return formError('Escolha uma data que permita agendar a repetição.');
    }
  }
  if (collection === 'files' && row?.attachment) next.attachment = row.attachment;
  if (collection === 'media' && next.status === 'Concluído') {
    const completedDate = row?.status === 'Concluído' ? row.completedDate : today;
    if (completedDate) next.completedDate = completedDate;
  }
  if (collection === 'studyCards') {
    if (!next.details) return formError('Informe a resposta do flashcard.');
    next.reviewed = row?.reviewed ?? '';
  }
  const rows = state[collection] ?? [];
  let additions = [next];
  if (collection === 'transactions' && !row && next.type === 'expense' && form.has('splitExpense')) {
    if (!isDayKey(next.date)) return formError('Informe a data da primeira parcela.');
    try { additions = splitExpenseIntoInstallments(next, form.get('installmentCount')); }
    catch (error) { return formError(error.message); }
  }
  const nextRows = row ? rows.map((item) => item.id === row.id ? next : item) : [...additions, ...rows];
  const nextState = { ...state, [collection]: nextRows };
  if (collection === 'clients' && !row && form.has('createProject')) {
    const projectTitle = form.get('projectTitle')?.trim();
    const budget = form.get('projectBudget')?.trim();
    const due = form.get('projectDue') ?? '';
    if (!projectTitle && (budget || due)) return formError('Informe o nome do projeto inicial ou desmarque essa opção.');
    if (projectTitle) {
      const cents = budget ? parseCents(budget) : 0;
      if (cents === null) return formError('Informe um orçamento maior que zero, com até duas casas decimais.');
      next.estimatedCents = cents;
      nextState.projects = [{
        id: crypto.randomUUID(), title: projectTitle, client: next.id, date: due,
        status: 'Planejado', category: 'Profissional', details: '',
      }, ...state.projects];
    }
  }
  if (!await persist(nextState, additions.length > 1 ? `${additions.length} parcelas salvas.` : 'Registro salvo.')) return formError('O registro continua aberto. Tente salvar novamente.');
  if (collection === 'transactions') {
    financeMonth = next.date.slice(0, 7);
    financeOptions.month = financeMonth;
    if (additions.length > 1) financeOptions.tab = 'transactions';
  }
  if (collection === 'events' && next.date) {
    calendarDay = next.date;
    calendarMonth = next.date.slice(0, 7);
    calendarOptions.selected = next.date;
  }
  if (collection === 'tasks' && !row && taskFilter === 'done') taskFilter = 'all';
  dialog.close();
  render();
}

function writeHabitFields(habit, form) {
  const group = form.has('group');
  const parent = form.get('parent') ?? '';
  const hasChildren = state.habits.some((item) => item.parent === habit.id);
  if (parent && (group || hasChildren || !state.habits.some((item) => item.id === parent && item.id !== habit.id && item.group && !item.parent))) {
    return formError('Escolha um grupo principal para este hábito.');
  }
  if (!group && hasChildren) return formError('Mova os sub-hábitos antes de desativar o grupo.');
  const mode = form.get('mode');
  const frequency = form.get('frequency');
  const starts = mode === 'challenge' && !group ? form.get('starts') : habit.starts ?? dateKey();
  const until = mode === 'challenge' && !group ? form.get('until') : '';
  if (!group && mode === 'challenge' && (!starts || !until || until < starts)) {
    return formError('Informe as datas de início e fim do desafio.');
  }
  const weekdays = form.getAll('weekdays').map(Number);
  if (!group && frequency === 'selected' && !weekdays.length) return formError('Escolha pelo menos um dia da semana.');
  const weeklyCount = Number(form.get('weeklyCount')) || 3;
  Object.assign(habit, {
    group, parent, mode, frequency, starts, until, weekdays, weeklyCount,
    reminder: group ? '' : form.get('reminder'), goal: group ? '' : form.get('goal'),
    minutes: group ? 0 : Number(form.get('minutes')), color: form.get('color'),
  });
  return true;
}

function deleteRecord(collection, row) {
  const fundingType = { financeAccounts: 'account', financeCards: 'card' }[collection];
  const funding = fundingType ? `${fundingType}:${row.id}` : '';
  const title = collection === 'financePayments' ? `Pagamento de ${money(row.cents)}` : row.title;
  const description = funding ? '<p>Os lançamentos vinculados continuam no histórico como registros sem conta ou cartão.</p>' : '';
  openDialog(`Excluir ${entities[collection].label}?`, `<p>O registro “${html(title)}” será removido da Órbita.</p>${description}`, 'Excluir', async () => {
    if (funding && state.financePayments.some((item) => item[fundingType] === row.id)) {
      return formError('Há pagamentos vinculados. Consulte o histórico de pagamentos antes de excluir.');
    }
    const rows = state[collection].filter((item) => item.id !== row.id);
    const next = { ...state, [collection]: rows };
    if (funding) {
      next.transactions = state.transactions.map((item) => item.funding === funding ? { ...item, funding: '' } : item);
      if (financeOptions.history === funding) financeOptions.history = '';
    }
    if (collection === 'habits') next.habits = rows.map((item) => item.parent === row.id ? { ...item, parent: '' } : item);
    if (collection === 'goals') next.habits = state.habits.map((item) => item.goal === row.id ? { ...item, goal: '' } : item);
    if (!await persist(next, 'Registro excluído.')) return formError('Não foi possível remover o registro.');
    if (collection === 'files' && row.attachment && !rows.some((item) => item.attachment === row.attachment)) {
      fileBridge?.remove(row.attachment);
    }
    dialog.close();
    render();
  }, true);
}

async function toggleTask(id, button) {
  const rows = state.tasks.map((row) => row.id === id ? { ...row, done: button.checked, status: button.checked ? 'Concluída' : 'Fila', completedDate: button.checked ? dateKey() : '' } : row);
  if (!await persist({ ...state, tasks: rows }, button.checked ? 'Tarefa concluída.' : 'Tarefa reaberta.')) {
    button.checked = !button.checked;
    return;
  }
  if (button.checked && pinnedIsland?.kind === 'task' && pinnedIsland?.id === id) {
    savePinnedIsland(null);
  }
  render();
  content.querySelector(`[data-action="check-task"][data-id="${id}"]`)?.focus();
}

async function moveTask(id, status, restoreFocus = false) {
  const item = state.tasks.find((row) => row.id === id);
  if (!item || item.status === status || !taskStatuses.includes(status)) return;
  const done = status === 'Concluída';
  const rows = state.tasks.map((row) => row.id === id ? { ...row, status, done, completedDate: done ? dateKey() : '' } : row);
  if (!await persist({ ...state, tasks: rows }, 'Etapa atualizada.')) return;
  if (done && pinnedIsland?.kind === 'task' && pinnedIsland?.id === id) {
    savePinnedIsland(null);
  }
  if (phoneLayout.matches && (view === 'board' || view === 'tasks' && taskOptions.display === 'board')) {
    if (done) taskOptions.completed = true;
    taskOptions.stage = status;
  }
  render();
  if (restoreFocus) {
    const control = content.querySelector(`[data-action="move-task"][data-id="${id}"]`);
    const details = control?.closest('details');
    if (details) details.open = true;
    control?.focus();
  }
}

async function toggleHabit(id) {
  const today = dateKey();
  const habit = state.habits.find((item) => item.id === id);
  if (!habit || habit.group) return;
  const checked = habit.checks.includes(today);
  if (!checked && !isHabitScheduled(habit, today)) return;
  const checks = checked ? habit.checks.filter((day) => day !== today) : [...habit.checks, today];
  const rows = state.habits.map((row) => row.id === id ? { ...row, checks } : row);
  if (!await persist({ ...state, habits: rows }, checked ? 'Registro de hoje removido.' : 'Hábito marcado para hoje.')) return;
  if (!checked && pinnedIsland?.kind === 'habit' && pinnedIsland?.id === id) {
    savePinnedIsland(null);
  }
  render();
  content.querySelector(`[data-action="check-habit"][data-id="${id}"]`)?.focus();
}

async function importFinanceStatement(input) {
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > 512_000) return notify('Selecione um extrato CSV ou OFX de até 500 KB.', true);
  try {
    const entries = await parseReferenceFinanceStatement(file, accountPreferences.currency);
    const key = ({ date, title, type, cents }) => JSON.stringify([date, title, type, cents]);
    const existing = new Map();
    for (const item of state.transactions) existing.set(key(item), (existing.get(key(item)) ?? 0) + 1);
    const items = entries.filter((entry) => {
      const fingerprint = key(entry);
      const count = existing.get(fingerprint) ?? 0;
      if (count) existing.set(fingerprint, count - 1);
      return !count;
    }).map((entry) => ({ id: crypto.randomUUID(), ...entry }));
    if (!items.length) return notify('As transações desse arquivo já estão na Órbita.');
    if (await persist({ ...state, transactions: [...items, ...state.transactions] }, `${items.length} ${items.length === 1 ? 'transação importada' : 'transações importadas'}.`)) {
      financeOptions.tab = 'transactions';
      financeOptions.month = items[0].date.slice(0, 7);
      render();
    }
  } catch (error) {
    notify(error.message, true);
  }
}

async function saveCompletedFocus() {
  const session = completedFocus;
  if (!session) return;
  const append = (current) => current.work.some((item) => item.id === session.id)
    ? current : { ...current, work: [session, ...current.work] };
  if (await persist(append(state), 'Sessão de foco concluída.', { retryOnConflict: append })) {
    completedFocus = undefined;
  }
  render();
}

async function recordWaterCup() {
  const water = { id: 'water-' + crypto.randomUUID(), title: 'Água', category: 'Hidratação', date: dateKey(), time: '', measure: `${waterSettings.serving} ml`, details: '' };
  const append = (current) => ({ ...current, health: [water, ...current.health.filter((item) => item.id !== water.id)] });
  if (await persist(append(state), 'Copo de água registrado.', { retryOnConflict: append })) {
    render();
  }
}

function toggleFocusSession(fromGesture = true) {
  if (completedFocus) return void saveCompletedFocus();
  focusPanelOpen = true;
  if (focusDeadline) {
    focusSeconds = Math.max(0, Math.ceil((focusDeadline - Date.now()) / 1000));
    focusDeadline = 0;
    focusMinimized = false;
  } else {
    if (!focusSeconds) focusSeconds = focusMinutes * 60;
    focusDeadline = Date.now() + focusSeconds * 1000;
  }
  render();
  syncIsland(fromGesture);
}

async function completeFocusSessionNow() {
  const isPaused = !focusDeadline && focusSeconds > 0 && focusSeconds < focusMinutes * 60;
  if (!focusDeadline && !isPaused) return;
  const remaining = focusDeadline ? Math.max(0, Math.ceil((focusDeadline - Date.now()) / 1000)) : focusSeconds;
  const elapsedMinutes = Math.max(1, Math.round((focusMinutes * 60 - remaining) / 60));
  focusDeadline = 0;
  focusSeconds = focusMinutes * 60;
  focusMinimized = false;
  if (enhancedWorkspace) {
    const [kind, id] = focusTarget.split(':');
    const targetCollection = { task: 'tasks', habit: 'habits', project: 'projects', study: 'studies' }[kind];
    const target = state[targetCollection]?.find((item) => item.id === id);
    const goal = state.goals.find((item) => item.id === focusGoal);
    completedFocus = {
      id: crypto.randomUUID(), title: target?.title ?? 'Sessão de foco', date: dateKey(), minutes: elapsedMinutes,
      project: kind === 'project' ? target?.id ?? '' : target?.project ?? '', details: goal ? `Meta: ${goal.title}` : '',
      focusSession: true, ...(target ? { focusTarget } : {}), ...(goal ? { focusGoal: goal.id } : {}),
    };
    await saveCompletedFocus();
  } else {
    notify('Sessão de foco concluída.');
    render();
  }
}

function resetFocusSession() {
  focusDeadline = 0;
  focusSeconds = focusMinutes * 60;
  focusMinimized = false;
  render();
}

function startWorkoutSession(category = 'Musculação', fromGesture = true) {
  saveWorkoutSession({
    active: true, running: true, category: category || 'Musculação',
    startedAt: Date.now(), accumulatedSeconds: 0,
  });
  render();
  syncIsland(fromGesture);
}

function toggleWorkoutSession(fromGesture = true) {
  if (!workoutSession?.active) return;
  const elapsed = workoutElapsedSeconds(workoutSession);
  saveWorkoutSession({
    ...workoutSession,
    running: !workoutSession.running,
    accumulatedSeconds: elapsed,
    startedAt: Date.now(),
  });
  render();
  syncIsland(fromGesture);
}

function cancelWorkoutSession() {
  saveWorkoutSession(null);
  render();
}

function finishWorkoutSession() {
  if (!workoutSession?.active) return;
  const elapsed = workoutElapsedSeconds(workoutSession);
  const minutes = Math.max(1, Math.round(elapsed / 60));
  const category = workoutSession.category || 'Musculação';
  saveWorkoutSession(null);
  render();
  editRecord('training', undefined, category === 'Cardio' ? 'cardio' : '', dateKey());
  if (category === 'Cardio') {
    const duration = dialog.querySelector('[name="cardioDuration"]');
    if (duration) {
      duration.value = formatIslandClock(elapsed);
      duration.dispatchEvent(new Event('input', { bubbles: true }));
    }
  } else {
    const select = dialog.querySelector('[name="category"]');
    if (select && [...select.options].some((opt) => opt.value === category)) {
      select.value = category;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const input = dialog.querySelector('[name="minutes"]');
    if (input) input.value = String(minutes);
  }
}

async function completePinnedOnIsland() {
  const today = dateKey();
  const current = resolvedPinnedItem(today);
  if (!current) return;
  if (current.kind === 'task') {
    const rows = state.tasks.map((row) => row.id === current.id ? { ...row, done: true, status: 'Concluída', completedDate: today } : row);
    if (await persist({ ...state, tasks: rows }, 'Tarefa concluída.')) {
      savePinnedIsland(null);
      render();
    }
    return;
  }
  await toggleHabit(current.id);
}

function pinNextActivity() {
  const today = dateKey();
  const openTask = state.tasks.find((task) => !task.done);
  if (openTask) {
    savePinnedIsland({ kind: 'task', id: openTask.id });
    render();
    syncIsland(true);
    return;
  }
  const openHabit = state.habits.find((habit) => !habit.group && isHabitScheduled(habit, today) && !habit.checks.includes(today));
  if (openHabit) {
    savePinnedIsland({ kind: 'habit', id: openHabit.id });
    render();
    syncIsland(true);
    return;
  }
  notify('Nenhuma tarefa ou hábito pendente para fixar.');
}

async function completeReminderById(reminderId) {
  if (!reminderId) return;
  const target = state.reminders.find((item) => item.id === reminderId);
  if (!target || target.status === 'Feito') return;
  const rows = state.reminders.map((item) => item.id === reminderId ? { ...item, status: 'Feito' } : item);
  if (await persist({ ...state, reminders: rows }, 'Lembrete concluído.')) {
    render();
  }
}

function downloadBackup() {
  if (storageError) return notify('Os dados locais não puderam ser lidos.', true);
  const json = exportBackup(state);
  if (window.CadernoAndroid?.saveBackup) {
    window.CadernoAndroid.saveBackup(json);
    return;
  }
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  link.href = url;
  link.download = `orbita-${dateKey()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function restoreBackup(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  let incoming;
  try {
    if (file.size > backupLimit) throw new Error('O arquivo é maior que 5 MB.');
    incoming = parseBackup(await file.text());
  } catch (error) {
    notify(error.message, true);
    return;
  }
  const count = Object.values(incoming).reduce((sum, rows) => sum + rows.length, 0);
  openDialog('Restaurar backup?', `<p>Este backup contém ${count === 1 ? '1 registro' : `${count} registros`}. A restauração substitui os dados atuais da Órbita.</p>`, 'Restaurar backup', async () => {
    if (!await persist(incoming, 'Backup restaurado.', { restore: true })) return formError('Não foi possível restaurar. Seus dados atuais permanecem salvos.');
    dialog.close();
    render();
  }, true);
}

async function receiveLocalAttachment() {
  if (!fileBridge || storageError || receivingAttachment) return;
  let selection;
  try { selection = JSON.parse(fileBridge.getPending() || 'null'); } catch { return; }
  if (typeof selection?.id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(selection.id)) return;
  const { id } = selection;
  if (state.files.some((row) => row.attachment === id)) {
    fileBridge.complete(id, true);
    return;
  }
  const title = String(selection.name ?? '').trim().slice(0, 160) || 'Arquivo';
  const category = String(selection.mime ?? '').startsWith('image/') ? 'Imagem' : 'Documento';
  const filter = collectionControls.get('files')?.filter;
  const project = state.projects.some((row) => row.id === filter) ? filter : '';
  const entry = { id, title, attachment: id, category, location: '', project, date: dateKey(), details: '' };
  receivingAttachment = true;
  try {
    const saved = await persist({ ...state, files: [entry, ...state.files] }, 'Arquivo vinculado.');
    fileBridge.complete(id, saved);
    if (saved) {
      collectionControls.set('files', { ...collectionControls.get('files'), filter: project || (filter === 'unassigned' ? filter : ''), category: '', search: '' });
      if (view === 'files') render();
    }
  } finally {
    receivingAttachment = false;
  }
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { view: nextView, action, collection, id, value } = button.dataset;
  if (action === 'reload-workspace') return window.location.reload();
  if (nextView) return navigate(nextView);
  if (action === 'refresh-feed-news') {
    if (!newsFeed?.refreshing) refreshNewsFeed(true);
    return;
  }
  if (action === 'read-feed-news') {
    if (!newsFeed?.articles.some((article) => article.url === value)) return;
    try { if (newsBridge.openArticle(value)) return; } catch {}
    return notify('Não foi possível abrir a notícia no navegador.', true);
  }
  if (button.dataset.settingsTab) {
    settingsTab = button.dataset.settingsTab;
    render();
    const target = phoneLayout.matches && settingsTab !== 'list' ? '#reference-settings-category' : '[data-settings-tab][aria-current]';
    content.querySelector(target)?.focus();
    return;
  }
  if (action === 'open-native-account') return openNativeAccount();
  if (action === 'refresh-account') return refreshAccount({ manual: true });
  if (action === 'reset-quick-create' && view === 'account' && settingsTab === 'navigation') {
    if (saveHiddenQuickActions(new Set())) {
      for (const input of content.querySelectorAll('[data-action="toggle-quick-create"]')) input.checked = true;
      notify('Atalhos padrão restaurados.');
    }
    return;
  }
  if (button.dataset.collectionControl) return selectCollectionOption(button.dataset.collectionControl, value);
  if (button.dataset.taskOption) return selectTaskOption(button.dataset.taskOption, value);
  if (updateReferenceCalendar(calendarOptions, action, value) || updateReferenceFinance(financeOptions, action, value)) {
    render();
    return;
  }
  if (action === 'register-subscription') {
    const item = state.financeSubscriptions.find((entry) => entry.id === id);
    if (!item || !isDayKey(value + '-01')) return;
    openDialog('Registrar cobrança', `<p>Adicionar ${html(money(item.cents))} de “${html(item.title)}” ao extrato de ${html(monthName.format(parseDay(value + '-01')))}?</p>`,
      'Registrar cobrança', async () => {
        const today = dateKey();
        const transactionId = crypto.randomUUID();
        const append = (current) => addSubscriptionCharge(current, id, value, today, transactionId);
        const next = append(state);
        if (next === state) return formError('A cobrança já foi registrada ou está fora do período disponível.');
        if (await persist(next, 'Cobrança registrada no extrato.', { retryOnConflict: append })) {
          dialog.close();
          render();
        }
      });
    return;
  }
  if (action === 'add-task-folder') return addTaskFolder();
  if (action === 'reference-task-order') {
    const tasks = moveReferenceTaskOrder(state, dateKey(), taskOptions, id, value);
    if (tasks && await persist({ ...state, tasks }, 'Ordem das tarefas atualizada.')) {
      render();
      const buttons = Array.from(content.querySelectorAll('[data-action="reference-task-order"]:not(:disabled)'));
      const controls = buttons.filter((control) => control.dataset.id === id);
      (controls.find((control) => control.dataset.value === value) ?? controls[0])?.focus();
    }
    return;
  }
  if (action === 'select-native-file') return fileBridge?.choose();
  if (action === 'open-native-file') {
    const entry = state.files.find((row) => row.id === id);
    if (entry?.attachment) fileBridge?.open(entry.attachment);
    return;
  }
  if (action === 'home-routine') return configureHomeRoutine();
  if (action === 'home-complete') {
    const entry = state.home.find((row) => row.id === id);
    if (!entry) return;
    const reopening = entry.status === 'Feito';
    const repeat = !reopening && ['Diária', 'Semanal', 'Mensal'].includes(entry.repeat);
    const updated = repeat ? { ...entry, date: nextHomeDate(entry, dateKey()) }
      : { ...entry, status: reopening ? 'Pendente' : 'Feito' };
    if (repeat && !isDayKey(updated.date)) return notify('A próxima ocorrência ultrapassa o limite de datas.', true);
    const message = repeat ? 'Próxima ocorrência agendada.' : reopening ? 'Tarefa reaberta.' : 'Tarefa da casa concluída.';
    const home = state.home.map((row) => row.id === id ? updated : row);
    if (await persist({ ...state, home }, message)) render();
    return;
  }
  if (action === 'study-card-review' && ['1', '3'].includes(value)) {
    const today = dateKey();
    const entry = state.studyCards.find((row) => row.id === id);
    if (!entry || entry.date && entry.date > today) return;
    const next = parseDay(today);
    next.setDate(next.getDate() + Number(value));
    const studyCards = state.studyCards.map((row) => row.id === id ? { ...row, date: dateKey(next), reviewed: today } : row);
    if (await persist({ ...state, studyCards }, 'Próxima revisão agendada.')) {
      render();
      content.querySelector('.collection-flashcard summary, .collection-flashcard-library [data-action="edit"]')?.focus();
    }
    return;
  }
  if (action === 'plan-finance-import') return content.querySelector('#reference-finance-csv')?.click();
  if (action === 'toggle-finance-shopping' && view === 'finance') {
    const item = state.financeShopping.find((row) => row.id === id);
    if (!item) return;
    const bought = !item.bought;
    const change = (current) => ({ ...current, financeShopping: current.financeShopping.map((row) => row.id === id ? { ...row, bought } : row) });
    if (await persist(change(state), bought ? 'Item marcado como comprado.' : 'Item movido para pendentes.', { retryOnConflict: change })) {
      render();
      content.querySelector(`[data-action="toggle-finance-shopping"][data-id="${id}"]`)?.focus({ preventScroll: true });
    }
    return;
  }
  if (action === 'clear-finance-shopping' && view === 'finance') {
    const boughtIds = new Set(state.financeShopping.filter((row) => row.bought).map((row) => row.id));
    if (!boughtIds.size) return;
    return openDialog('Remover itens comprados?', '<p>Os itens selecionados serão removidos da lista de compras.</p>', 'Remover', async () => {
      const remove = (current) => ({ ...current, financeShopping: current.financeShopping.filter((row) => !row.bought || !boughtIds.has(row.id)) });
      if (!await persist(remove(state), 'Itens comprados removidos.', { retryOnConflict: remove })) return formError('Tente remover novamente.');
      dialog.close();
      render();
    }, true);
  }
  if (action === 'configure-client-stages') return configureClientStages();
  if (action === 'configure-focus-goal') return configureFocusGoal();
  if (action === 'open-meal-plan') {
    collectionControls.set('health', { ...collectionControls.get('health'), tab: 'Alimentação' });
    return navigate('health');
  }
  if (action === 'toggle-planned-meal') {
    const day = button.dataset.date;
    const today = dateKey();
    const plan = state.mealPlans?.find((row) => row.id === id);
    if (!plan || !isDayKey(day) || day > today || (plan.starts && plan.starts > day)) return;
    const check = button.getAttribute('aria-pressed') !== 'true';
    const time = day === today ? new Date().toTimeString().slice(0, 5) : '';
    const logId = crypto.randomUUID();
    const update = (current) => {
      const currentPlan = current.mealPlans?.find((row) => row.id === id);
      const matches = (row) => row.category === 'Alimentação' && row.date === day && row.mealPlan === id;
      if (!check) return { ...current, health: current.health.filter((row) => !matches(row)) };
      if (!currentPlan || (currentPlan.starts && currentPlan.starts > day) || current.health.some(matches)) return current;
      const log = { id: logId, title: currentPlan.title, details: currentPlan.details, mealPlan: id, date: day, time, category: 'Alimentação', measure: '' };
      return { ...current, health: [log, ...current.health] };
    };
    if (await persist(update(state), check ? 'Refeição registrada.' : 'Registro de refeição desfeito.', { retryOnConflict: update })) {
      render();
      content.querySelector(`[data-action="toggle-planned-meal"][data-id="${id}"][data-date="${day}"]`)?.focus({ preventScroll: true });
    }
    return;
  }
  if (action === 'begin-focus') {
    focusPanelOpen = true;
    return navigate('focus');
  }
  if (action === 'edit-week-reflection') return content.querySelector('#reference-review-form textarea')?.focus();
  if (action === 'review-week-step' && ['-1', '1'].includes(value)) {
    weekOffset = Math.max(-520, Math.min(0, weekOffset + Number(value)));
    render();
    return;
  }
  const record = collection && state[collection]?.find((row) => row.id === id);
  if (action === 'read-note') {
    const note = state.notes.find((row) => row.id === id);
    if (note) openNoteReader(note);
    return;
  }
  if (action === 'note-reader-size' && ['-1', '1'].includes(value)) {
    noteReaderSize = Math.min(3, Math.max(0, noteReaderSize + Number(value)));
    try { localStorage.setItem(noteReaderSizeKey, String(noteReaderSize)); } catch {}
    dialog.dataset.readerSize = String(noteReaderSize);
    for (const control of dialog.querySelectorAll('[data-action="note-reader-size"]')) {
      control.disabled = control.dataset.value === '-1' ? noteReaderSize === 0 : noteReaderSize === 3;
    }
    return;
  }
  if (action === 'copy-note') {
    const note = state.notes.find((row) => row.id === id);
    if (!note) return;
    try {
      await navigator.clipboard.writeText(note.body ? `${note.title}\n\n${note.body}` : note.title);
      notify('Nota copiada.');
    } catch { notify('Não foi possível copiar a nota.', true); }
    return;
  }
  if (['edit', 'delete'].includes(action) && record && dialog.open && dialog.classList.contains('dialog-note-reader')) dialog.close();
  if (action === 'add') return editRecord(collection, undefined, value,
    button.dataset.eventDate ?? button.dataset.date ?? (collection === 'events' && view === 'events' ? calendarOptions.selected : ''),
    button.dataset.eventTime);
  if (action === 'choose-mood') {
    editRecord('diary');
    if (['Bem', 'Neutro', 'Cansado', 'Tenso'].includes(value)) dialog.querySelector('[name="mood"]').value = value;
  }
  if (action === 'configure-water') {
    return openDialog('Hidratação', waterSettingsFields(waterSettings), 'Salvar', (form) => {
      const settings = normalizeWaterSettings({ serving: Number(form.get('serving')), goal: Number(form.get('goal')) });
      try {
        localStorage.setItem(preference('agua'), JSON.stringify(settings));
      } catch {
        return formError('Não foi possível guardar a configuração neste aparelho.');
      }
      waterSettings = settings;
      dialog.close();
      render();
    });
  }
  if (action === 'record-water') return void recordWaterCup();
  if (action === 'pin-island') {
    const kind = button.dataset.kind;
    if (!['task', 'habit'].includes(kind) || !id) return;
    const removing = pinnedIsland?.kind === kind && pinnedIsland?.id === id;
    savePinnedIsland(removing ? null : { kind, id });
    render();
    syncIsland(!removing);
    return;
  }
  if (action === 'workout-start') return startWorkoutSession(value || 'Musculação', true);
  if (action === 'workout-toggle') return toggleWorkoutSession(true);
  if (action === 'workout-finish') return finishWorkoutSession();
  if (action === 'workout-cancel') return cancelWorkoutSession();
  if (action === 'focus-minimize') {
    focusMinimized = true;
    render();
    return;
  }
  if (action === 'focus-expand') {
    focusMinimized = false;
    render();
    return;
  }
  if (action === 'focus-complete-now') return void completeFocusSessionNow();
  if (action === 'undo-water') {
    const today = dateKey();
    const last = state.health.find((item) => item.id.startsWith('water-') && item.date === today && item.category === 'Hidratação');
    if (!last) return;
    const remove = (current) => ({ ...current, health: current.health.filter((item) => item.id !== last.id) });
    if (await persist(remove(state), 'Último copo desfeito.', { retryOnConflict: remove })) render();
    return;
  }
  if (action === 'rotate-consistency' && ['-1', '1'].includes(value)) {
    homeConsistencyTrack = rotateConsistencyTrack(homeConsistencyTrack, Number(value), hiddenModules);
    render();
    content.querySelector(`[data-action="rotate-consistency"][data-value="${value}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (action === 'edit' && record) editRecord(collection, record);
  if (action === 'delete' && record) deleteRecord(collection, record);
  if (action === 'check-habit') toggleHabit(id);
  if (action === 'filter-task') {
    taskFilter = value;
    render();
    content.querySelector(`[data-value="${value}"]`)?.focus();
  }
  if (action === 'close-dialog') dialog.close();
  if (action === 'event-duration') {
    const custom = value === 'custom';
    for (const control of dialog.querySelectorAll('[data-action="event-duration"]')) control.setAttribute('aria-pressed', String(control === button));
    dialog.querySelector('[data-event-custom-duration]').hidden = !custom;
    const duration = dialog.querySelector('[name="duration"]');
    if (custom) duration.focus();
    else duration.value = value;
  }
  if (action === 'event-span') {
    const end = dialog.querySelector('[data-event-end]');
    end.hidden = !end.hidden;
    button.setAttribute('aria-pressed', String(!end.hidden));
    const input = dialog.querySelector('[name="endDate"]');
    if (end.hidden) input.value = '';
    else input.value = dialog.querySelector('[name="date"]').value;
  }
  if (action === 'export-backup') downloadBackup();
  if (action === 'choose-backup') document.querySelector('#backup-file').click();
  if (action === 'logout' && accountMode) {
    if (writing) return notify('Aguarde o salvamento antes de sair.', true);
    button.disabled = true;
    try {
      const response = await accountRequest('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('sessão');
      requireLogin();
    } catch {
      button.disabled = false;
      notify('Não foi possível encerrar a sessão. Tente de novo.', true);
    }
  }
  if (action === 'calendar-day') {
    calendarDay = value;
    render();
    content.querySelector(`[data-value="${value}"]`)?.focus();
  }
  if (action === 'toggle-theme') {
    const dark = document.documentElement.dataset.theme !== 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    try {
      localStorage.setItem(preference('tema'), dark ? 'escuro' : 'claro');
      if (enhancedWorkspace) {
        accountPreferences.climate = dark ? 'dark' : 'light';
        localStorage.setItem(preference('aparencia'), JSON.stringify(accountPreferences));
        applyAccountAppearance();
      }
    } catch {}
    button.setAttribute('aria-pressed', String(dark));
  }
  if (action === 'focus-toggle') {
    toggleFocusSession(true);
    content.querySelector('[data-action="focus-toggle"]')?.focus();
  }
  if (action === 'save-completed-focus') return saveCompletedFocus();
  if (action === 'focus-reset') {
    resetFocusSession();
    content.querySelector('[data-action="focus-reset"]')?.focus();
  }
});

content.addEventListener('change', (event) => {
  const { target } = event;
  if (target.dataset.settingsPreference) return setAppearancePreference(target.dataset.settingsPreference, target.value);
  if (target.dataset.action === 'check-task') toggleTask(target.dataset.id, target);
  if (target.dataset.action === 'move-task') void moveTask(target.dataset.id, target.value, true);
  if (target.dataset.taskOption) return selectTaskOption(target.dataset.taskOption, target.value);
  if (target.dataset.collectionControl) return selectCollectionOption(target.dataset.collectionControl, target.type === 'checkbox' ? target.checked : target.value);
  if (target.name === 'kind' && target.form?.id === 'quick-capture') {
    captureKind = target.value;
    updateReferenceHomeCapture(target.form);
  }
  if (target.id === 'reference-finance-csv') void importFinanceStatement(target);
  if (target.dataset.action === 'toggle-quick-create' && view === 'account' && settingsTab === 'navigation' && quickActionIds.has(target.value)) {
    const next = new Set(hiddenQuickActions);
    if (target.checked) next.delete(target.value);
    else next.add(target.value);
    if (!saveHiddenQuickActions(next)) target.checked = !target.checked;
    return;
  }
  if (target.dataset.action === 'toggle-module' && Object.hasOwn(moduleLabels, target.value)) {
    const next = new Set(hiddenModules);
    if (target.checked) next.delete(target.value);
    else next.add(target.value);
    try {
      localStorage.setItem(preference('modulos-ocultos'), JSON.stringify([...next]));
      hiddenModules = next;
      render();
      content.querySelector(`[data-action="toggle-module"][value="${target.value}"]`)?.focus();
    } catch {
      target.checked = !target.checked;
      notify('Não foi possível salvar a organização dos módulos.', true);
    }
  }
  if (target.id === 'backup-file') void restoreBackup(target);
  if (target.id === 'calendar-month' && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(target.value) && !target.value.startsWith('0000-')) {
    calendarMonth = target.value;
    calendarDay = calendarMonth + '-01';
    render();
    content.querySelector('#calendar-month')?.focus();
  }
  if (target.id === 'focus-length' && !focusDeadline) {
    focusMinutes = Number(target.value);
    focusSeconds = focusMinutes * 60;
    content.querySelector('#focus-clock').textContent = clockText();
  }
  if (target.id === 'focus-target') focusTarget = target.value;
  if (target.id === 'focus-goal') focusGoal = target.value;
  if (target.id === 'finance-month' && /^[0-9]{4}-(0[1-9]|1[0-2])$/.test(target.value) && !target.value.startsWith('0000-')) {
    financeMonth = target.value;
    render();
    content.querySelector('#finance-month')?.focus();
  }
});

content.addEventListener('hue-change', (event) => {
  hue = event.detail.hue;
  content.querySelector('pixel-wave').hue = hue;
  try {
    localStorage.setItem(preference('cor'), String(hue));
    if (enhancedWorkspace) {
      accountPreferences.shift = hue - 245;
      localStorage.setItem(preference('aparencia'), JSON.stringify(accountPreferences));
    }
  } catch {}
});

content.addEventListener('submit', async (event) => {
  const form = event.target;
  const quickForms = ['quick-capture', 'ref-task-quick', 'reference-note-capture'];
  if (form.id === 'reference-file-search') {
    event.preventDefault();
    return selectCollectionOption('search', form.elements.query.value);
  }
  if (form.id === 'reference-review-form') {
    event.preventDefault();
    const formData = new FormData(form);
    const week = form.dataset.week;
    const entry = {
      id: week, week, good: String(formData.get('good')).trim(), improve: String(formData.get('improve')).trim(),
    };
    const weekReviews = [entry, ...state.weekReviews.filter((item) => item.week !== week)];
    if (await persist({ ...state, weekReviews }, 'Revisão da semana salva.')) render();
    return;
  }
  if (form.id === 'reference-home-checkin') {
    event.preventDefault();
    const data = new FormData(form);
    const today = dateKey();
    const day = view === 'health' && isDayKey(form.dataset.date) && form.dataset.date <= today ? form.dataset.date : today;
    const checkInId = 'checkin-' + day;
    const gratitudeId = 'gratitude-' + day;
    const entry = state.diary.find((item) => item.id === checkInId);
    const input = String(data.get('details')).trim();
    const previous = entry?.details ?? '';
    const [line, ...extraLines] = previous.split(/\r?\n/);
    const gratitude = data.has('gratitude') ? String(data.get('gratitude')).trim() : null;
    const existingGratitude = gratitude === null ? null : state.diary.find((item) => item.id === gratitudeId);
    const hasCheckIn = Boolean(entry || data.has('mood') || data.has('energy') || input);
    if (!hasCheckIn && !gratitude && !existingGratitude) return notify('Escolha seu humor, indique sua energia ou escreva uma linha.', true);
    const records = new Map();
    if (hasCheckIn) records.set(checkInId, {
      id: checkInId, title: entry?.title ?? 'Registro do dia', date: day,
      category: entry?.category ?? 'Escrita livre', mood: data.get('mood') ?? entry?.mood ?? 'Neutro',
      energy: data.get('energy') ?? entry?.energy ?? '',
      details: input === line.trim() ? previous : [input, ...extraLines].join('\n'),
    });
    if (gratitude || existingGratitude) records.set(gratitudeId, {
      id: gratitudeId, title: existingGratitude?.title ?? 'Gratidão do dia', date: day, category: 'Gratidão',
      mood: existingGratitude?.mood ?? 'Neutro', energy: existingGratitude?.energy ?? '',
      details: gratitude, reflection: existingGratitude?.reflection ?? '',
    });
    const diary = [...records.values(), ...state.diary.filter((item) => !records.has(item.id))];
    if (await persist({ ...state, diary }, 'Registro do dia salvo.')) render();
    return;
  }
  if (form.id === 'home-gratitude') {
    event.preventDefault();
    const today = dateKey();
    const id = 'gratitude-' + today;
    const details = form.elements.details.value.trim();
    const reflection = form.elements.reflection.value.trim();
    const previous = state.diary.find((item) => item.id === id);
    if (!previous && !details && !reflection) return notify('Escreva algo antes de guardar no Diário.', true);
    const entry = { id, title: previous?.title || 'Gratidão do dia', date: today, category: 'Gratidão', mood: previous?.mood || 'Neutro', energy: previous?.energy || '', details, reflection };
    const saveGratitude = (current) => ({ ...current, diary: [entry, ...current.diary.filter((item) => item.id !== id)] });
    if (await persist(saveGratitude(state), 'Gratidão guardada no Diário.', { retryOnConflict: saveGratitude })) {
      delete content.querySelector('#home-gratitude')?.dataset.dirty;
      render();
    }
    return;
  }
  if (!quickForms.includes(form.id)) return;
  event.preventDefault();
  const input = form.elements.capture;
  if (form.id === 'reference-note-capture' || form.elements.kind?.value === 'note') {
    const body = input.value.trim();
    if (!body || body.length > 30_000) return notify('Escreva uma nota com até 30.000 caracteres.', true);
    const note = { id: crypto.randomUUID(), title: body.split(/\r?\n/, 1)[0].slice(0, 160), body, updated: dateKey() };
    if (await persist({ ...state, notes: [note, ...state.notes] }, 'Nota adicionada.')) {
      render();
      content.querySelector(`#${form.id} [name="capture"]`)?.focus();
    }
    return;
  }
  const task = captureTask(input.value);
  if (!task.title || task.title.length > 160) return notify('Informe uma tarefa com até 160 caracteres.', true);
  const item = {
    id: crypto.randomUUID(), ...task, done: false, status: 'Fila',
    project: form.elements.project?.value ?? '', folder: form.id === 'ref-task-quick' ? taskOptions.folder : '',
    created: dateKey(), completedDate: '',
  };
  if (await persist({ ...state, tasks: [item, ...state.tasks] }, 'Tarefa adicionada.')) {
    render();
    content.querySelector(`#${form.id} [name="capture"]`)?.focus();
  }
});

content.addEventListener('input', (event) => {
  if (event.target.form?.id === 'home-gratitude') event.target.form.dataset.dirty = '';
  if (event.target.id === 'ref-task-search') {
    taskOptions.query = event.target.value;
    content.querySelector('#ref-task-results').innerHTML = renderReferenceTaskResults({
      state, html, today: dateKey(), options: taskOptions, board: view === 'board', pinnedIsland,
    });
    const kanban = content.querySelector('.reference-kanban');
    if (kanban) mountMobileKanban(kanban);
    return;
  }
  if (event.target.id !== 'note-search') return;
  noteQuery = event.target.value;
  document.querySelector('#notes-results').innerHTML = notesList();
});

let boardSwipe;
content.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || !event.isPrimary || !phoneLayout.matches) return;
  if (!event.target.closest('.reference-kanban') || event.target.closest('select')) return;
  boardSwipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
content.addEventListener('pointercancel', (event) => {
  if (boardSwipe?.id === event.pointerId) boardSwipe = undefined;
});
content.addEventListener('pointerup', (event) => {
  if (boardSwipe?.id !== event.pointerId) return;
  const dx = event.clientX - boardSwipe.x;
  const dy = event.clientY - boardSwipe.y;
  boardSwipe = undefined;
  if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
  const next = taskStatuses[taskStatuses.indexOf(taskOptions.stage) + (dx < 0 ? 1 : -1)];
  if (next) selectTaskOption('stage', next);
});

let draggedTask = '';
content.addEventListener('dragstart', (event) => {
  draggedTask = event.target.closest('[data-task-card]')?.dataset.taskCard ?? '';
  if (!draggedTask) return;
  event.dataTransfer.setData('text/plain', draggedTask);
  event.dataTransfer.effectAllowed = 'move';
});
content.addEventListener('dragover', (event) => {
  const column = event.target.closest('[data-task-drop]');
  if (!draggedTask || !column) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  for (const target of content.querySelectorAll('.is-drop-target')) target.classList.toggle('is-drop-target', target === column);
  column.classList.add('is-drop-target');
});
content.addEventListener('dragend', () => {
  draggedTask = '';
  for (const target of content.querySelectorAll('.is-drop-target')) target.classList.remove('is-drop-target');
});
content.addEventListener('drop', (event) => {
  const column = event.target.closest('[data-task-drop]');
  if (!draggedTask || !column) return;
  event.preventDefault();
  const id = draggedTask;
  draggedTask = '';
  for (const target of content.querySelectorAll('.is-drop-target')) target.classList.remove('is-drop-target');
  void moveTask(id, column.dataset.taskDrop);
});

dialog.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = event.target.querySelector('button[type="submit"]');
  if (button.disabled) return;
  button.disabled = true;
  try { await submitDialog(new FormData(event.target)); } finally { button.disabled = false; }
});

dialog.addEventListener('cancel', (event) => {
  const studyBack = dialog.querySelector('[data-study-back]:not([hidden])');
  if (!studyBack) return;
  event.preventDefault();
  if (!writing) studyBack.click();
});

let outsideComposer = false;
dialog.addEventListener('pointerdown', (event) => { outsideComposer = event.target === dialog; });
dialog.addEventListener('click', (event) => {
  if (outsideComposer && event.target === dialog && dialog.classList.contains('dialog-mobile-composer') && !writing) dialog.close();
  outsideComposer = false;
});

if (newsBridge) {
  document.addEventListener('caderno-news-changed', () => updateNewsFeed());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNewsFeed(false, true); });
  setInterval(() => { if (!document.hidden) refreshNewsFeed(false, true); }, 5 * 60 * 1000);
  refreshNewsFeed();
}
if (window.CadernoAndroidIsland) {
  islandController = createDynamicIsland(window.CadernoAndroidIsland, {
    'focus-toggle': () => toggleFocusSession(false),
    'focus-complete': completeFocusSessionNow,
    'focus-reset': resetFocusSession,
    'workout-toggle': () => toggleWorkoutSession(false),
    'finish-workout': finishWorkoutSession,
    'complete-pinned': completePinnedOnIsland,
    'record-water': recordWaterCup,
  });
  document.addEventListener('caderno-island-action', async () => {
    if (locked) return;
    try {
      const response = await accountRequest('/api/account', { signal: AbortSignal.timeout?.(10000) });
      if (!response.ok || locked) return;
      if ((await response.json()).id !== account.id) return requireLogin();
      islandController.resume();
    } catch { /* Retry pending actions on the next resume. */ }
  });
}
render();
islandController?.resume();
if (libraryReturn) notify(...libraryReturn);
if (fileBridge) {
  document.addEventListener('caderno-file-selected', receiveLocalAttachment);
  void receiveLocalAttachment();
}
if (!storageError) syncAndroidReminders(state.reminders);
bindAndroidReminderControls(content, { openReminders: () => navigate('reminders') });
if (account) {
  const updateAccount = async () => {
    if (locked || document.hidden) return;
    if (canRefreshAccount()) return refreshAccount();
    // Editing may suspend state updates, but must never suspend session checks.
    try {
      const response = await accountRequest('/api/account', { signal: AbortSignal.timeout?.(10000) });
      if (response.ok && (await response.json()).id !== account.id) requireLogin();
    } catch { /* Only a rejected session signs the user out. */ }
  };
  window.addEventListener('focus', updateAccount);
  window.addEventListener('online', updateAccount);
  document.addEventListener('visibilitychange', updateAccount);
  dialog.addEventListener('close', updateAccount);
  setInterval(updateAccount, 15000);
}
let lastNoticeMinute = '';
setInterval(() => {
  if (!referenceNav || document.hidden) return;
  const now = new Date();
  const minute = now.toISOString().slice(0, 16);
  if (minute === lastNoticeMinute) return;
  lastNoticeMinute = minute;
  referenceNav.updateNotifications(dueNotifications(now));
  syncIsland();
}, 15000);
if (storageError && !accountMode) notify('Os dados locais não puderam ser lidos. Vá até Backup para restaurar uma cópia.', true);
setInterval(async () => {
  const now = Date.now();
  if (workoutSession?.running) {
    for (const clock of content.querySelectorAll('[data-workout-clock]')) {
      clock.textContent = formatIslandClock(workoutElapsedSeconds(workoutSession, now));
    }
  }
  if (!focusDeadline) return;
  const label = content.querySelector('#focus-clock');
  if (label) label.textContent = clockText();
  if (focusDeadline > now || writing) return;
  focusDeadline = 0;
  focusSeconds = 0;
  focusMinimized = false;
  if (enhancedWorkspace) {
    const [kind, id] = focusTarget.split(':');
    const targetCollection = { task: 'tasks', habit: 'habits', project: 'projects', study: 'studies' }[kind];
    const target = state[targetCollection]?.find((item) => item.id === id);
    const goal = state.goals.find((item) => item.id === focusGoal);
    completedFocus = {
      id: crypto.randomUUID(), title: target?.title ?? 'Sessão de foco', date: dateKey(), minutes: focusMinutes,
      project: kind === 'project' ? target?.id ?? '' : target?.project ?? '', details: goal ? `Meta: ${goal.title}` : '',
      focusSession: true, ...(target ? { focusTarget } : {}), ...(goal ? { focusGoal: goal.id } : {}),
    };
    await saveCompletedFocus();
    return;
  } else notify('Sessão de foco concluída.');
  render();
}, 500);
