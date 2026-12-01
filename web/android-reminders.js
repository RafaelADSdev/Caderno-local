import { backupLimit, recordLimit } from './model.js';

const statusEvent = 'caderno-reminders-status';
const openEvent = 'caderno-reminders-open';
const localOnly = 'Os avisos aparecem enquanto o Caderno estiver aberto no aparelho.';
let syncedSnapshot;
let pendingSnapshot;
let syncFailed = false;

function getBridge() {
  const bridge = globalThis.window?.CadernoAndroidReminders;
  return typeof bridge?.getStatus === 'function' && typeof bridge?.replaceReminders === 'function'
    ? bridge
    : null;
}

export function hasAndroidReminderBridge() {
  return getBridge() !== null;
}

export function reminderFormDescription() {
  return getBridge()
    ? 'Você pode receber o aviso pelo Android mesmo com o Caderno fechado.'
    : 'O aviso aparece enquanto o Caderno está aberto.';
}

function publishStatus() {
  globalThis.document?.dispatchEvent(new Event(statusEvent));
}

function sendSnapshot(bridge) {
  try {
    const result = JSON.parse(bridge.replaceReminders(pendingSnapshot));
    if (result.ok !== true) throw new Error('Lembretes indisponíveis');
    syncedSnapshot = pendingSnapshot;
    pendingSnapshot = undefined;
    syncFailed = false;
  } catch {
    syncFailed = true;
  }
  publishStatus();
  return !syncFailed;
}

export function syncAndroidReminders(reminders) {
  const bridge = getBridge();
  if (!bridge) return false;
  // The workspace has already validated and saved the records. Only scheduled fields leave the WebView.
  const records = reminders.filter((record) => record.status === 'Pendente' && record.date && record.time);
  const snapshot = JSON.stringify(records.map(({ id, title, date, time, repeat, intervalDays, details = '' }) =>
    ({ id, title, date, time, repeat, intervalDays, details: details.slice(0, 480) })));
  if (records.length > recordLimit || new TextEncoder().encode(snapshot).byteLength > backupLimit) {
    pendingSnapshot = undefined;
    syncFailed = true;
    publishStatus();
    return false;
  }
  if (snapshot === syncedSnapshot && !syncFailed) return true;
  pendingSnapshot = snapshot;
  return sendSnapshot(bridge);
}

function readNotice(bridge) {
  if (!bridge) return { message: localOnly };
  if (syncFailed) {
    return {
      message: 'Os lembretes foram salvos, mas o Android não confirmou o agendamento.',
      action: pendingSnapshot === undefined ? '' : 'retry',
      label: 'Tentar novamente',
    };
  }
  try {
    const status = JSON.parse(bridge.getStatus());
    if (status.ok === false) throw new Error('Status de lembretes indisponível');
    if (status.supported === false) return { message: localOnly };
    if (!status.notifications) {
      return { message: 'Permita as notificações do Android para receber os avisos com o Caderno fechado.', action: 'notifications', label: 'Ativar notificações' };
    }
    if (!status.exact) {
      return { message: 'Os avisos funcionam com o Caderno fechado. Autorize o acesso a alarmes para recebê-los no horário marcado.', action: 'exact', label: 'Permitir alarmes exatos' };
    }
    return { message: 'O Android está autorizado a enviar os avisos no horário marcado, mesmo com o Caderno fechado.' };
  } catch {
    return { message: 'Não foi possível consultar as permissões de lembretes no Android.' };
  }
}

export function renderAndroidReminderNotice() {
  const { message, action = '', label = '' } = readNotice(getBridge());
  return `<div class="android-reminder-notice" data-android-reminder-notice>
    <span data-android-reminder-message role="status" tabindex="-1">${message}</span>
    <button type="button" class="button button-secondary" data-android-reminder-action="${action}" ${action ? '' : 'hidden'}>${label}</button>
  </div>`;
}

export function bindAndroidReminderControls(root, { openReminders } = {}) {
  const bridge = getBridge();
  if (!bridge) return;
  const refresh = () => {
    const panel = root.querySelector('[data-android-reminder-notice]');
    if (!panel) return;
    const messageNode = panel.querySelector('[data-android-reminder-message]');
    const button = panel.querySelector('[data-android-reminder-action]');
    const { message, action = '', label = '' } = readNotice(bridge);
    if (messageNode.textContent !== message) messageNode.textContent = message;
    if (button.textContent !== label) button.textContent = label;
    button.dataset.androidReminderAction = action;
    const moveFocus = !action && document.activeElement === button;
    button.hidden = !action;
    if (moveFocus) messageNode.focus();
  };
  root.addEventListener('click', (event) => {
    const button = event.target.closest('[data-android-reminder-action]');
    if (!button) return;
    const action = button.dataset.androidReminderAction;
    try {
      if (action === 'notifications') bridge.requestNotifications();
      if (action === 'exact') bridge.openExactAlarmSettings();
      if (action === 'retry' && pendingSnapshot !== undefined) sendSnapshot(bridge);
    } catch {
      const message = button.parentElement.querySelector('[data-android-reminder-message]');
      message.textContent = 'Não foi possível abrir as configurações de lembretes no Android.';
      return;
    }
    refresh();
  });
  const openFromNotification = () => {
    if (bridge.consumeOpenReminders?.()) openReminders?.();
  };
  document.addEventListener(statusEvent, refresh);
  document.addEventListener(openEvent, openFromNotification);
  openFromNotification();
}
