import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:net';
import test from 'node:test';
import { createCadernoServer } from '../server.mjs';
import {
  createDynamicIsland,
  buildAndroidIslandPayload,
  formatIslandClock,
  resolveIslandState,
  workoutElapsedSeconds,
} from '../web/dynamic-island.js';

async function localOrigin() {
  const listener = createServer();
  listener.listen(0, '127.0.0.1');
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise((resolve) => listener.close(resolve));
  return { port, origin: 'http://127.0.0.1:' + port };
}

test('formata cronômetro e calcula tempo decorrido do treino', () => {
  assert.equal(formatIslandClock(0), '00:00');
  assert.equal(formatIslandClock(95), '01:35');
  assert.equal(formatIslandClock(3665), '1:01:05');

  const baseNow = 1_700_000_000_000;
  assert.equal(workoutElapsedSeconds(null, baseNow), 0);
  assert.equal(
    workoutElapsedSeconds({ active: true, running: true, accumulatedSeconds: 120, startedAt: baseNow - 45_000 }, baseNow),
    165,
  );
  assert.equal(
    workoutElapsedSeconds({ active: true, running: false, accumulatedSeconds: 120, startedAt: baseNow - 45_000 }, baseNow),
    120,
  );
});

test('resolveIslandState prioriza foco, treino, fixado, lembrete, evento e resumo', () => {
  const now = new Date('2026-12-17T10:15:00').getTime();
  const baseHydration = { litersLabel: '0,75 L', pendingTasks: 4, habitsDone: 2, habitsTotal: 3 };
  const sampleAgenda = [
    { title: 'Passado', date: '2026-12-17', time: '09:00', kind: 'Compromisso' },
    { title: 'Reunião de projeto', date: '2026-12-17', time: '14:30', kind: 'Compromisso' },
  ];
  const sampleReminders = [{ id: 'r1', title: 'Tomar vitamina', description: 'Hoje · 10:00' }];
  const samplePinned = { kind: 'task', id: 't1', title: 'Revisar orçamento', time: '16:00' };
  const sampleWorkout = { active: true, running: true, category: 'Musculação', accumulatedSeconds: 300, startedAt: now - 15_000 };
  const sampleFocus = { deadline: now + 90_000, paused: false, minutes: 25, seconds: 1500, title: 'Estudar arquitetura' };

  const focusTop = resolveIslandState({
    focus: sampleFocus, workout: sampleWorkout, pinned: samplePinned,
    reminders: sampleReminders, agenda: sampleAgenda, hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(focusTop.kind, 'focus');
  assert.equal(focusTop.chip, '01:30');
  assert.equal(focusTop.timerMode, 'countdown');

  const workoutSecond = resolveIslandState({
    focus: {}, workout: sampleWorkout, pinned: samplePinned,
    reminders: sampleReminders, agenda: sampleAgenda, hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(workoutSecond.kind, 'workout');
  assert.equal(workoutSecond.chip, '05:15');
  assert.equal(workoutSecond.timerMode, 'stopwatch');

  const pinnedThird = resolveIslandState({
    focus: {}, workout: null, pinned: samplePinned,
    reminders: sampleReminders, agenda: sampleAgenda, hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(pinnedThird.kind, 'pinned');
  assert.equal(pinnedThird.chip, 'Agora');
  assert.equal(pinnedThird.title, 'Revisar orçamento');

  const reminderFourth = resolveIslandState({
    focus: {}, workout: null, pinned: null,
    reminders: sampleReminders, agenda: sampleAgenda, hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(reminderFourth.kind, 'ambient');
  assert.equal(reminderFourth.subkind, 'reminder');
  assert.equal(reminderFourth.chip, '1 aviso');

  const eventFifth = resolveIslandState({
    focus: {}, workout: null, pinned: null,
    reminders: [], agenda: sampleAgenda, hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(eventFifth.kind, 'ambient');
  assert.equal(eventFifth.subkind, 'event');
  assert.equal(eventFifth.title, 'Reunião de projeto');
  assert.equal(eventFifth.chip, '14:30');

  const summaryLast = resolveIslandState({
    focus: {}, workout: null, pinned: null,
    reminders: [], agenda: [], hydration: baseHydration, today: '2026-12-17', now,
  });
  assert.equal(summaryLast.kind, 'ambient');
  assert.equal(summaryLast.subkind, 'summary');
  assert.equal(summaryLast.chip, '0,75 L');
  assert.equal(summaryLast.subtitle, '4 tarefas · 2/3 hábitos');
});

test('buildAndroidIslandPayload gera ações nativas e respeita modo ambiente', () => {
  const now = new Date('2026-12-17T10:15:00').getTime();
  const ambient = resolveIslandState({ hydration: { litersLabel: '0,5 L', pendingTasks: 1, habitsDone: 0, habitsTotal: 1 }, now });
  assert.deepEqual(buildAndroidIslandPayload(ambient), { active: false });

  const ambientPinned = buildAndroidIslandPayload(ambient, { allowAmbient: true });
  assert.equal(ambientPinned.active, true);
  assert.equal(ambientPinned.actions[0].id, 'record-water');

  const workout = resolveIslandState({ workout: { active: true, running: true, category: 'Cardio', accumulatedSeconds: 60, startedAt: now }, now });
  const workoutPayload = buildAndroidIslandPayload(workout, { expandFirst: true });
  assert.equal(workoutPayload.active, true);
  assert.equal(workoutPayload.timerMode, 'stopwatch');
  assert.deepEqual(workoutPayload.actions.map((item) => item.id), ['workout-toggle', 'finish-workout', 'dismiss-island']);
});

test('ilha compacta usa o relógio nativo ao correr e texto fixo apenas em pausa', () => {
  const now = 100000;
  const payload = input => JSON.parse(JSON.stringify(buildAndroidIslandPayload(resolveIslandState({ now, ...input }))));
  const workout = { active: true, running: true, startedAt: now, accumulatedSeconds: 0 };
  for (const elapsed of [0, 39000]) {
    const live = payload({ workout, now: now + elapsed });
    assert.equal(live.timerMode, 'stopwatch');
    assert.equal(live.whenMillis, now);
    assert.equal(Object.hasOwn(live, 'chip'), false);
  }
  const paused = payload({ workout: { ...workout, running: false, accumulatedSeconds: 39 } });
  assert.equal(paused.chip, '00:39');
  const resumed = payload({ workout: { ...workout, accumulatedSeconds: 39 } });
  assert.equal(resumed.whenMillis, now - 39000);
  assert.equal(Object.hasOwn(resumed, 'chip'), false);
  const focus = payload({ focus: { deadline: now + 90000 } });
  assert.equal(focus.timerMode, 'countdown');
  assert.equal(focus.whenMillis, now + 90000);
  assert.equal(Object.hasOwn(focus, 'chip'), false);
  assert.equal(payload({ focus: { paused: true, seconds: 90 } }).chip, '01:30');
  assert.equal(payload({ pinned: { kind: 'task', id: '1', title: 'Teste' } }).chip, 'Agora');
});

test('servidor serve arquivos da Ilha, manifesto PWA e CSP com media-src/manifest-src', async (t) => {
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise((resolve) => app.close(resolve)));

  for (const [path, expectedType] of [
    ['/dynamic-island.js', 'text/javascript'],
    ['/manifest.webmanifest', 'application/manifest+json'],
    ['/apple-touch-icon.png', 'image/png'],
  ]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers.get('content-type')?.startsWith(expectedType), path);
    const csp = response.headers.get('content-security-policy') || '';
    assert.match(csp, /media-src 'self' data: blob:/);
    assert.match(csp, /manifest-src 'self'/);
  }
});

test('atividade nativa aguarda permissão, retoma, pausa e encerra sem interface web', () => {
  const calls = [];
  let notifications = false;
  let commands = [];
  const bridge = {
    getStatus: () => JSON.stringify({ notifications }),
    requestNotifications: () => calls.push('permission'),
    sync: data => { calls.push(JSON.parse(data)); return '{"ok":true}'; },
    clear: () => calls.push('clear'),
    consumeActions: () => JSON.stringify(commands.splice(0)),
  };
  const workout = { active: true, running: true, startedAt: 10000, accumulatedSeconds: 2 };
  const controller = createDynamicIsland(bridge, { 'workout-toggle': () => { workout.running = false; } });
  controller.update({ workout, fromGesture: true, now: 15123 });
  assert.deepEqual(calls, ['permission']);
  notifications = true;
  controller.resume();
  assert.equal(calls.at(-1).whenMillis, 8000);
  controller.update({ workout, now: 16456 });
  assert.equal(calls.length, 2);
  commands.push('workout-toggle');
  controller.resume();
  assert.equal(calls.at(-1).timerMode, 'none');
  controller.update({ workout, islandMode: 'off' });
  assert.equal(calls.at(-1), 'clear');
});

test('nenhuma plataforma oferece entrada sem sessão', async t => {
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise(resolve => app.close(resolve)));
  for (const platform of ['android', 'windows', 'web']) {
    const login = await fetch(origin + '/login?platform=' + platform);
    assert.doesNotMatch(await login.text(), /access-local|modo offline/);
  }
  const response = await fetch(origin + '/inicio', { redirect: 'manual' });
  assert.equal(response.headers.get('location'), '/login');
  for (const path of ['/api/state', '/api/account']) assert.equal((await fetch(origin + path)).status, 401);
});

test('atalhos de segundo plano respeitam preferência, treino e conta', () => {
  const owners = [];
  const controller = createDynamicIsland({
    setShortcuts: value => owners.push(value), clear() {},
    getStatus: () => '{"notifications":true}', sync: () => '{"ok":true}',
  }, {});
  const input = { accountId: 'abc', islandMode: 'always' };
  controller.update(input);
  controller.update({ ...input, workout: { active: true, running: true, startedAt: Date.now() } });
  controller.update(input);
  controller.update({ ...input, islandMode: 'active' });
  controller.update({ ...input, islandMode: 'off' });
  assert.deepEqual(owners, ['abc', '', 'abc', '', '']);
});

test('captura rápida preserva registros e rejeita outra conta e sessão encerrada', async t => {
  const { port, origin } = await localOrigin();
  const app = createCadernoServer({ origin });
  app.listen(port, '127.0.0.1');
  await once(app, 'listening');
  t.after(() => new Promise(resolve => app.close(resolve)));
  const headers = { Origin: origin, 'Content-Type': 'application/json' };
  const post = (path, body) => fetch(origin + path, { method: 'POST', headers, body: JSON.stringify(body) });
  const get = path => fetch(origin + path, { headers }).then(response => response.json());
  const password = 'senha-de-teste-quick';
  const created = await post('/api/register', { name: 'Conta teste', email: 'ilha@example.com', password, confirmation: password, accepted: true });
  headers.Cookie = created.headers.get('set-cookie').split(';')[0];
  const { id: account } = await get('/api/account');
  const note = { account, kind: 'note', text: 'Salve\nSegunda linha', date: '2026-12-17' };
  const save = body => post('/api/quick-capture', body).then(r => r.status);
  assert.equal(await save({ ...note, account: 'outra' }), 401);
  assert.equal(await save({ ...note, text: ' ' }), 422);
  assert.deepEqual(await Promise.all([save(note), save({ ...note, kind: 'task', text: 'Comprar café amanhã 10h' })]), [201, 201]);
  const { state, revision } = await get('/api/state');
  assert.equal(revision, 2);
  assert.equal(state.notes[0].body, note.text);
  assert.equal(state.notes[0].title, 'Salve');
  assert.equal(state.tasks[0].due, '2026-12-18');
  assert.equal(state.tasks[0].time, '10:00');
  await post('/api/logout', {});
  assert.equal(await save(note), 401);
});
