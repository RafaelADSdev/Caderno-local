// Reading statistics computed from the synced items and sessions.
// A session row is [id, item, day, started (ms), seconds, pages].

export const idleLimit = 3 * 60 * 1000;

const dayparts = [['Madrugada', 0, 6], ['Manhã', 6, 12], ['Tarde', 12, 18], ['Noite', 18, 24]];

function shiftDay(day, offset) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function streaks(days, today) {
  const set = new Set(days);
  let best = 0;
  for (const day of set) {
    if (set.has(shiftDay(day, -1))) continue;
    let length = 1;
    while (set.has(shiftDay(day, length))) length += 1;
    best = Math.max(best, length);
  }
  let current = 0;
  let cursor = set.has(today) ? today : shiftDay(today, -1);
  while (set.has(cursor)) { current += 1; cursor = shiftDay(cursor, -1); }
  return { current, best };
}

export function readingStats({ items, sessions, today }) {
  const perItem = new Map();
  const perDay = new Map();
  const daypart = new Map(dayparts.map(([name]) => [name, 0]));
  let totalSeconds = 0;
  let pagesRead = 0;
  for (const [, item, day, started, seconds, pages] of sessions) {
    if (seconds <= 0 && pages <= 0) continue;
    totalSeconds += seconds;
    pagesRead += pages;
    perDay.set(day, (perDay.get(day) ?? 0) + seconds);
    const entry = perItem.get(item) ?? { seconds: 0, sessions: 0, pages: 0, last: 0 };
    entry.seconds += seconds;
    entry.sessions += 1;
    entry.pages += pages;
    entry.last = Math.max(entry.last, started);
    perItem.set(item, entry);
    const hour = new Date(started).getHours();
    const part = dayparts.find(([, from, to]) => hour >= from && hour < to)[0];
    daypart.set(part, daypart.get(part) + seconds);
  }
  const within = (days) => [...perDay].filter(([day]) => day > shiftDay(today, -days) && day <= today)
    .reduce((sum, [, seconds]) => sum + seconds, 0);
  const finished = items.filter((item) => item.finished);
  const finishedSeconds = finished.reduce((sum, item) => sum + (perItem.get(item.id)?.seconds ?? 0), 0);
  const byFolder = new Map();
  for (const item of items) {
    const seconds = perItem.get(item.id)?.seconds ?? 0;
    const folder = byFolder.get(item.folder) ?? { id: item.folder, name: item.folderName, seconds: 0, items: 0, finished: 0 };
    folder.seconds += seconds;
    folder.items += 1;
    folder.finished += item.finished ? 1 : 0;
    byFolder.set(item.folder, folder);
  }
  const activeDays = [...perDay].filter(([, seconds]) => seconds > 0).map(([day]) => day);
  return {
    totalSeconds, pagesRead,
    todaySeconds: perDay.get(today) ?? 0,
    weekSeconds: within(7),
    monthSeconds: within(30),
    sessionCount: sessions.filter((row) => row[4] > 0).length,
    finishedCount: finished.length,
    startedCount: items.length,
    averagePageSeconds: pagesRead ? totalSeconds / pagesRead : 0,
    averageFinishedSeconds: finished.length ? finishedSeconds / finished.length : 0,
    averageDaySeconds: activeDays.length ? totalSeconds / activeDays.length : 0,
    streak: streaks(activeDays, today),
    last30: Array.from({ length: 30 }, (_, index) => {
      const day = shiftDay(today, index - 29);
      return { day, seconds: perDay.get(day) ?? 0 };
    }),
    dayparts: [...daypart].map(([name, seconds]) => ({ name, seconds })),
    folders: [...byFolder.values()].filter((folder) => folder.seconds > 0).sort((a, b) => b.seconds - a.seconds),
    topItems: items.map((item) => ({ item, ...(perItem.get(item.id) ?? { seconds: 0, sessions: 0, pages: 0, last: 0 }) }))
      .filter((entry) => entry.seconds > 0).sort((a, b) => b.seconds - a.seconds),
    perItem,
  };
}

export function duration(seconds, { short = false } = {}) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (short) {
    if (hours) return `${hours}h${minutes ? String(minutes).padStart(2, '0') : ''}`;
    if (minutes) return `${minutes} min`;
    return total ? `${total} s` : '0 min';
  }
  if (hours) return `${hours} h ${minutes} min`;
  if (minutes) return `${minutes} min`;
  return `${total} s`;
}

export function clockLabel(seconds) {
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const rest = [Math.floor((total % 3600) / 60), total % 60].map((part) => String(part).padStart(2, '0')).join(':');
  return hours ? `${hours}:${rest}` : rest;
}

// Counts reading time only while the reader is visible and the person interacted recently.
export function createReadingClock({ now = () => Date.now(), idle = idleLimit, maxStep = 5000 } = {}) {
  let elapsed = 0;
  let last = now();
  let lastActivity = last;
  return {
    activity() { lastActivity = now(); },
    tick(visible) {
      const time = now();
      const active = visible && time - lastActivity < idle;
      if (active) elapsed += Math.min(Math.max(0, time - last), maxStep);
      last = time;
      return active;
    },
    get seconds() { return Math.floor(elapsed / 1000); },
    get idle() { return now() - lastActivity >= idle; },
  };
}
