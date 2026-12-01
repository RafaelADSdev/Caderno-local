import { accentColors, collections, habitFrequencies, habitModes, priorities, sleepMinutes, taskStatuses } from './modules.js';

export const storageKey = 'caderno-local:v1';
export const backupLimit = 5 * 1024 * 1024;
export const recordLimit = 5000;
export const financeAccountTypes = ['Conta corrente', 'Poupança', 'Carteira', 'Outra'];
export const installmentLimit = 60;
export const shoppingMaximumQuantity = 100_000;
export const shoppingMaximumUnitCents = 99_999_999;

const maximumCents = 99_999_999_999;
const dayPattern = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
const idPattern = /^[A-Za-z0-9_-]{1,64}$/;
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function newState() {
  return { tasks: [], taskFolders: [], weekReviews: [], notes: [], habits: [], transactions: [], financeAccounts: [], financeCards: [], financePayments: [], financeShopping: [], ...Object.fromEntries(Object.keys(collections).map((key) => [key, []])) };
}

export function dateKey(date = new Date()) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDay(value) {
  return new Date(`${value}T12:00:00`);
}

export function recentDays(days, now = new Date()) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(now);
    date.setDate(date.getDate() + index - days + 1);
    return dateKey(date);
  });
}

export function money(cents, code = 'BRL') {
  const formatter = code === 'BRL' ? currency : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: code });
  return formatter.format(cents / 100);
}

export function parseCents(input) {
  const value = input.trim();
  const brazilian = /^(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value);
  const decimal = /^\d+\.\d{1,2}$/.test(value);
  if (!brazilian && !decimal) return null;

  const [whole, fraction = ''] = (brazilian ? value.replaceAll('.', '').replace(',', '.') : value).split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) && cents > 0 && cents <= maximumCents ? cents : null;
}

export function monthSummary(transactions, month) {
  return transactions.reduce((totals, item) => {
    if (item.date.startsWith(`${month}-`)) totals[item.type] += item.cents;
    return totals;
  }, { income: 0, expense: 0 });
}

function invalidBackup() {
  throw new Error('O arquivo não é um backup válido do Caderno Local.');
}

function plainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalidBackup();
  return value;
}

function text(value, size, required = true) {
  if (typeof value !== 'string' || value.length > size || (required && !value.trim())) invalidBackup();
  return value;
}

function day(value, optional = false) {
  if (optional && value === '') return value;
  if (typeof value !== 'string' || !dayPattern.test(value) || value.startsWith('0000-')) invalidBackup();
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) invalidBackup();
  return value;
}

function flag(value) {
  if (typeof value !== 'boolean') invalidBackup();
  return value;
}

function array(value, limit = recordLimit) {
  if (!Array.isArray(value) || value.length > limit) invalidBackup();
  return value;
}

function rows(value, normalize) {
  const ids = new Set();
  return array(value).map((row) => {
    const { id } = plainObject(row);
    if (typeof id !== 'string' || !idPattern.test(id) || ids.has(id)) invalidBackup();
    ids.add(id);
    return { id, ...normalize(row) };
  });
}

function oneOf(value, choices, fallback = choices[0]) {
  if (value === undefined) return fallback;
  if (!choices.includes(value)) invalidBackup();
  return value;
}

function clock(value) {
  if (value === undefined || value === '') return '';
  if (typeof value !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) invalidBackup();
  return value;
}

function optionalId(value) {
  if (value === undefined || value === '') return '';
  if (typeof value !== 'string' || !idPattern.test(value)) invalidBackup();
  return value;
}

function recordImage(value) {
  if (value === undefined || value === '') return {};
  if (typeof value !== 'string' || value.length > 400_000 || !/^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}$/i.test(value)) invalidBackup();
  return { image: value };
}

function boundedInteger(value, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) invalidBackup();
  return value;
}

function boundedNumber(value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) invalidBackup();
  return value;
}

export function normalizeTrainingWorkout(value) {
  const { template, exercises, cardio } = plainObject(value);
  const workout = {
    template: flag(template ?? false),
    exercises: array(exercises, 24).map((item) => {
      const { name, sets } = plainObject(item);
      return {
        name: text(name, 100).trim(),
        sets: array(sets, 20).map((entry) => {
          const { reps, weightKg } = plainObject(entry);
          return {
            reps: reps == null ? null : boundedInteger(reps, 0, 1000),
            weightKg: weightKg == null ? null : boundedNumber(weightKg, 0, 2000),
          };
        }),
      };
    }),
  };
  if (cardio !== undefined) {
    const item = plainObject(cardio);
    workout.cardio = {
      activity: text(item.activity, 64).trim(),
      seconds: boundedInteger(item.seconds, 1, 86400),
      distanceKm: item.distanceKm == null ? null : boundedNumber(item.distanceKm, 0, 1000),
      ascentMeters: item.ascentMeters == null ? null : boundedInteger(item.ascentMeters, 0, 20000),
      averageHr: item.averageHr == null ? null : boundedInteger(item.averageHr, 20, 255),
      effort: item.effort == null ? null : boundedInteger(item.effort, 1, 10),
    };
  }
  return workout;
}

export function normalizeStudyPlan(value) {
  const plan = array(value, 1200).map((entry) => {
    const { name, topics, minutes } = plainObject(entry);
    return { name: text(name, 2400), topics: text(topics, 1200, false), minutes: boundedInteger(minutes, 0, 10080) };
  });
  if (plan.map(({ name }) => name).join('\n').length > 2400) invalidBackup();
  return plan;
}

function moduleRecord(row, definition) {
  const result = { title: text(row.title, 160) };
  for (const field of definition.fields) {
    const value = row[field.key];
    if (field.type === 'date') result[field.key] = day(value ?? '', true);
    else if (field.type === 'select') result[field.key] = oneOf(value, field.options);
    else if (field.type === 'time') result[field.key] = clock(value);
    else if (field.type === 'reference') result[field.key] = optionalId(value);
    else if (field.type === 'number' || field.type === 'money') {
      const n = value ?? 0;
      if (!Number.isSafeInteger(n) || n < (field.min ?? 0) || n > (field.max ?? maximumCents)) invalidBackup();
      result[field.key] = n;
    } else {
      const input = text(value ?? '', field.max ?? 160, false);
      if (field.type === 'url' && input && !/^https?:\/\//i.test(input)) invalidBackup();
      result[field.key] = input;
    }
  }
  if (definition === collections.training && row.workout != null) result.workout = normalizeTrainingWorkout(row.workout);
  if (definition === collections.studies && row.studyPlan !== undefined) result.studyPlan = normalizeStudyPlan(row.studyPlan);
  if (definition === collections.health && result.category === 'Sono' && row.sleep !== undefined) {
    const { bedtime, wakeTime, quality } = plainObject(row.sleep);
    if (!result.date || !sleepMinutes(clock(bedtime), clock(wakeTime))) invalidBackup();
    result.sleep = { bedtime, wakeTime, quality: boundedInteger(quality, 0, 5) };
  }
  if (definition === collections.home) {
    if (result.repeat === 'Semanal' && row.weekdays !== undefined) {
      result.weekdays = [...new Set(array(row.weekdays, 7).map((value) => boundedInteger(value, 0, 6)))];
    }
    if (result.repeat === 'Mensal' && row.monthDay !== undefined) result.monthDay = boundedInteger(row.monthDay, 1, 31);
  }
  if (definition === collections.diary && row.reflection !== undefined) result.reflection = text(row.reflection, 2000, false);
  if (definition === collections.health && row.category === 'Alimentação' && row.mealPlan) result.mealPlan = optionalId(row.mealPlan);
  if (definition === collections.files && row.attachment !== undefined) result.attachment = optionalId(row.attachment);
  if (definition === collections.media && row.completedDate !== undefined) result.completedDate = day(row.completedDate, true);
  if (definition === collections.work && row.focusSession !== undefined) {
    result.focusSession = flag(row.focusSession);
    if (row.focusTarget) {
      if (typeof row.focusTarget !== 'string' || !/^(task|habit|project|study):[A-Za-z0-9_-]{1,64}$/.test(row.focusTarget)) invalidBackup();
      result.focusTarget = row.focusTarget;
    }
    if (row.focusGoal) result.focusGoal = optionalId(row.focusGoal);
  }
  return result;
}

function normalizeState(value) {
  const { tasks, taskFolders, weekReviews, notes, habits, transactions } = plainObject(value);
  return {
    tasks: rows(tasks, (row) => {
      const done = flag(row.done);
      return {
        title: text(row.title, 160), due: day(row.due, true), done,
        status: done ? 'Concluída' : oneOf(row.status, taskStatuses.slice(0, -1), 'Fila'),
        time: clock(row.time), priority: oneOf(row.priority, priorities, 'Normal'),
        tag: text(row.tag ?? '', 36, false), project: optionalId(row.project), folder: optionalId(row.folder),
        created: day(row.created ?? '', true), completedDate: day(row.completedDate ?? '', true),
        ...(row.description ? { description: text(row.description, 12_000, false) } : {}),
        ...recordImage(row.image),
      };
    }),
    taskFolders: rows(taskFolders ?? [], (row) => ({ title: text(row.title, 160) })),
    weekReviews: rows(weekReviews ?? [], (row) => ({
      week: day(row.week), good: text(row.good ?? '', 4000, false), improve: text(row.improve ?? '', 4000, false),
    })),
    notes: rows(notes, (row) => ({
      title: text(row.title, 160),
      body: text(row.body, 30_000, false),
      updated: day(row.updated),
      ...(row.project ? { project: optionalId(row.project) } : {}),
      ...recordImage(row.image),
    })),
    habits: rows(habits, (row) => ({
      title: text(row.title, 160),
      checks: [...new Set(array(row.checks, 20_000).map((value) => day(value)))].sort(),
      parent: optionalId(row.parent), group: flag(row.group ?? false),
      mode: oneOf(row.mode, habitModes), frequency: oneOf(row.frequency, habitFrequencies),
      starts: day(row.starts ?? '', true), until: day(row.until ?? '', true),
      weeklyCount: boundedInteger(row.weeklyCount ?? 3, 1, 7),
      weekdays: [...new Set(array(row.weekdays ?? [], 7).map((value) => boundedInteger(value, 0, 6)))],
      reminder: clock(row.reminder), minutes: boundedInteger(row.minutes ?? 0, 0, 1440),
      goal: optionalId(row.goal), color: oneOf(row.color, accentColors, 'green'),
    })),
    transactions: rows(transactions, (row) => {
      const { cents, type } = row;
      if (!Number.isSafeInteger(cents) || cents < 1 || cents > maximumCents) invalidBackup();
      if (type !== 'expense' && type !== 'income') invalidBackup();
      const category = text(row.category ?? '', 80, false);
      const tags = [...new Set(array(row.tags ?? [], 12).map((tag) => text(tag, 36)))];
      const funding = row.funding ?? '';
      if (funding && (typeof funding !== 'string' || !/^(account|card):[A-Za-z0-9_-]{1,64}$/.test(funding))) invalidBackup();
      const subscription = optionalId(row.subscription);
      const subscriptionMonth = row.subscriptionMonth ?? '';
      if (subscription && !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(subscriptionMonth)) invalidBackup();
      let installment;
      if (row.installment !== undefined) {
        const details = plainObject(row.installment);
        const group = optionalId(details.group);
        const total = boundedInteger(details.total, 2, installmentLimit);
        if (!group || type !== 'expense') invalidBackup();
        installment = { group, total, part: boundedInteger(details.part, 1, total) };
      }
      return {
        title: text(row.title, 160), date: day(row.date), cents, type, category, tags,
        ...(funding ? { funding } : {}), ...(subscription ? { subscription, subscriptionMonth } : {}),
        ...(installment ? { installment } : {}),
      };
    }),
    financeAccounts: rows(value.financeAccounts ?? [], (row) => ({
      title: text(row.title, 160), type: oneOf(row.type, financeAccountTypes),
      openingCents: boundedInteger(row.openingCents, -maximumCents, maximumCents),
    })),
    financeCards: rows(value.financeCards ?? [], (row) => ({
      title: text(row.title, 160), limitCents: boundedInteger(row.limitCents, 0, maximumCents),
      startingDebtCents: boundedInteger(row.startingDebtCents ?? 0, 0, maximumCents),
      closeDay: boundedInteger(row.closeDay, 1, 31), dueDay: boundedInteger(row.dueDay, 1, 31),
    })),
    financePayments: rows(value.financePayments ?? [], (row) => {
      const account = optionalId(row.account);
      const card = optionalId(row.card);
      if (!account || !card) invalidBackup();
      return { account, card, date: day(row.date), cents: boundedInteger(row.cents, 1, maximumCents) };
    }),
    financeShopping: rows(value.financeShopping ?? [], (row) => ({
      title: text(row.title, 160), category: text(row.category ?? '', 80, false), bought: flag(row.bought),
      quantityHundredths: boundedInteger(row.quantityHundredths, 1, shoppingMaximumQuantity),
      unitCents: boundedInteger(row.unitCents, 0, shoppingMaximumUnitCents),
    })),
    ...Object.fromEntries(Object.entries(collections).map(([key, definition]) => [
      key, rows(value[key] === undefined ? [] : value[key], (row) => moduleRecord(row, definition)),
    ])),
  };
}

export function exportBackup(state) {
  return JSON.stringify({ format: 'caderno-local', version: 1, exportedAt: new Date().toISOString(), state });
}

export function parseBackup(raw) {
  let data;
  if (typeof raw !== 'string' || raw.length > backupLimit) invalidBackup();
  try {
    data = JSON.parse(raw);
  } catch {
    invalidBackup();
  }
  const { format, version, state } = plainObject(data);
  if (format !== 'caderno-local' || version !== 1) invalidBackup();
  return normalizeState(state);
}

export function loadState(storage) {
  const raw = storage.getItem(storageKey);
  return raw === null ? newState() : normalizeState(JSON.parse(raw));
}

export function saveState(storage, state) {
  // Validate the same format used on reload before committing the new state.
  const normalized = normalizeState(state);
  const raw = JSON.stringify(normalized);
  // Reserve space for the version and timestamp in an exported backup.
  if (new TextEncoder().encode(raw).byteLength > backupLimit - 256) {
    throw new Error('Os dados ultrapassam o tamanho máximo de um backup.');
  }
  storage.setItem(storageKey, raw);
  return normalized;
}
