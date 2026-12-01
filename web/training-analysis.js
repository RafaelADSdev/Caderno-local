import { exerciseCatalog } from './mobile-training-form.js';
import { trainingVolume } from './reference-insights.js';

const groups = ['Peitoral', 'Ombros', 'Bíceps', 'Tríceps', 'Costas', 'Abdômen',
  'Quadríceps', 'Posterior de coxa', 'Glúteos', 'Panturrilhas', 'Corpo inteiro'];
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
const kilograms = (value) => number.format(value) + ' kg';
const compact = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const dayLabel = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const millisecondsPerDay = 86_400_000;

function labelDay(day) {
  return dayLabel.format(new Date(day + 'T00:00:00Z')).replaceAll('.', '');
}

function timestamp(day) {
  return Date.parse(day + 'T00:00:00Z');
}

function shiftDay(day, distance) {
  return new Date(timestamp(day) + distance * millisecondsPerDay).toISOString().slice(0, 10);
}

function normalizedName(name) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim();
}

const groupLabels = new Map(groups.map((group) => [normalizedName(group), group]));
const catalogGroups = new Map(exerciseCatalog.map(([name, group]) => [
  normalizedName(name), group.split(' e ').map((part) => groupLabels.get(normalizedName(part))).filter(Boolean),
]));

function summarizeSets(sessions) {
  const counts = new Map(groups.map((group) => [group, 0]));
  const strength = new Map();
  let ungrouped = 0;

  for (const workout of sessions) {
    for (const exercise of workout.workout?.exercises ?? []) {
      const key = normalizedName(exercise.name);
      const recorded = exercise.sets.filter(({ reps }) => reps > 0);
      if (!recorded.length) continue;

      const classified = catalogGroups.get(key);
      if (classified) {
        for (const group of classified) counts.set(group, (counts.get(group) ?? 0) + recorded.length);
      } else {
        ungrouped += recorded.length;
      }

      const weighted = recorded.filter(({ weightKg }) => weightKg > 0);
      if (!weighted.length) continue;
      const stats = strength.get(key) ?? { label: exercise.name, best: null, points: new Map() };
      for (const { reps, weightKg } of weighted) {
        if (!stats.best || weightKg > stats.best.weightKg
            || (weightKg === stats.best.weightKg && reps > stats.best.reps)) {
          stats.best = { reps, weightKg, date: workout.date };
        }
        if (reps <= 10) {
          const estimate = reps === 1 ? weightKg : weightKg * (1 + reps / 30);
          stats.points.set(workout.date, Math.max(stats.points.get(workout.date) ?? 0, estimate));
        }
      }
      strength.set(key, stats);
    }
  }
  return { counts, strength, ungrouped };
}

function weeklyVolume(rows, today) {
  const weekday = new Date(timestamp(today)).getUTCDay();
  const monday = shiftDay(today, -((weekday + 6) % 7));
  return Array.from({ length: 8 }, (_, index) => {
    const start = shiftDay(monday, (index - 7) * 7);
    const end = index === 7 ? today : shiftDay(start, 6);
    const volume = rows.reduce((total, row) => row.date >= start && row.date <= end
      ? total + trainingVolume(row) : total, 0);
    return { label: labelDay(start), volume };
  });
}

function panel(title, description, body, className = '') {
  return `<section class="collection-subpanel training-analysis-card ${className}">
    <div class="collection-subheading"><h2>${title}</h2></div>
    <p class="training-analysis-caption">${description}</p>
    ${body}
  </section>`;
}

function volumePanel(weeks) {
  const maximum = Math.max(...weeks.map(({ volume }) => volume));
  const body = maximum > 0 ? `<ul class="training-volume-bars">${weeks.map(({ label, volume }, index) => {
    const week = index === weeks.length - 1 ? 'Atual' : label;
    return `<li><strong aria-hidden="true" title="${kilograms(volume)}">${compact.format(volume)}</strong>
      <meter min="0" max="${maximum}" value="${volume}" aria-label="Semana de ${label}, ${kilograms(volume)}" title="${kilograms(volume)}"></meter>
      <span aria-hidden="true">${week}</span></li>`;
  }).join('')}</ul>` : '<p class="training-analysis-empty">Registre séries com repetições e carga para acompanhar o volume semanal.</p>';
  return panel('Volume semanal', 'Carga × repetições de cada série, em kg. Últimas 8 semanas, incluindo a atual.', body);
}

function trendGraph(points) {
  const times = points.map(([day]) => timestamp(day));
  const values = points.map(([, value]) => value);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const margin = Math.max((maximum - minimum) * .12, maximum * .035, .5);
  const low = Math.max(0, minimum - margin);
  const high = maximum + margin;
  const x = (time) => times.length === 1 ? 144 : 9 + 270 * (time - times[0]) / (times.at(-1) - times[0]);
  const y = (value) => 96 - (value - low) * 88 / (high - low);
  const plot = values.map((value, index) => [x(times[index]).toFixed(1), y(value).toFixed(1)]);
  return `<figure class="training-trend">
    <svg viewBox="0 0 288 104" aria-hidden="true">
      <path class="training-trend-grid" d="M8 8H280M8 37H280M8 66H280M8 95H280"/>
      <polyline class="training-trend-line" points="${plot.map(([cx, cy]) => cx + ',' + cy).join(' ')}"/>
      ${plot.map(([cx, cy], index) => `<circle class="training-trend-point" cx="${cx}" cy="${cy}" r="${index === plot.length - 1 ? 4.5 : 3}"><title>${labelDay(points[index][0])} · ${kilograms(values[index])}</title></circle>`).join('')}
    </svg>
    <figcaption>${points.length === 1 ? `<span>${labelDay(points[0][0])} · <strong>${kilograms(values[0])}</strong></span>` : `
      <span>${labelDay(points[0][0])} · <strong>${kilograms(values[0])}</strong></span>
      <span>${labelDay(points.at(-1)[0])} · <strong>${kilograms(values.at(-1))}</strong></span>`}</figcaption>
    <ol class="sr-only">${points.map(([day, value]) => `<li>${labelDay(day)} · ${kilograms(value)}</li>`).join('')}</ol>
  </figure>`;
}

function strengthPanel(strength, selected, html) {
  const exercises = [...strength].filter(([, stats]) => stats.points.size)
    .sort(([, left], [, right]) => left.label.localeCompare(right.label, 'pt-BR'));
  const [key, stats] = exercises.find(([id]) => id === selected) ?? exercises[0] ?? [];
  const body = stats ? `<label class="training-analysis-filter">Exercício
      <select data-collection-control="strengthExercise">${exercises.map(([id, info]) =>
        `<option value="${html(id)}"${id === key ? ' selected' : ''}>${html(info.label)}</option>`).join('')}</select>
    </label>${trendGraph([...stats.points].sort(([day], [nextDay]) => day.localeCompare(nextDay)))}`
    : '<p class="training-analysis-empty">O gráfico aparece quando há séries de 1 a 10 repetições com carga registrada.</p>';
  return panel('Força · 1RM estimado', 'Usa a carga registrada para 1 repetição. De 2 a 10, aplica a fórmula de Epley (carga × (1 + repetições ÷ 30)).', body);
}

function recordsPanel(strength, html) {
  const records = [...strength.values()].sort((left, right) => right.best.date.localeCompare(left.best.date)
    || left.label.localeCompare(right.label, 'pt-BR'));
  const list = (items) => `<ul class="training-personal-records">${items.map(({ label, best }) =>
    `<li><span>${html(label)}<small>${number.format(best.reps)} ${best.reps === 1 ? 'repetição' : 'repetições'} · ${labelDay(best.date)}</small></span><strong>${kilograms(best.weightKg)}</strong></li>`).join('')}</ul>`;
  const extra = records.length > 5 ? `<details class="training-records-more"><summary>Ver todas as marcas (${records.length})</summary>${list(records.slice(5))}</details>` : '';
  return panel('Recordes pessoais', 'Maior carga registrada para cada exercício nas datas selecionadas.',
    records.length ? list(records.slice(0, 5)) + extra : '<p class="training-analysis-empty">As marcas aparecem depois do primeiro registro com repetições e carga.</p>');
}

const frontRegions = [
  ['Ombros', 'M43 46Q29 43 25 63L27 72Q36 71 42 61Z M69 46Q83 43 87 63L85 72Q76 71 70 61Z'],
  ['Peitoral', 'M44 47Q52 44 54 50V68Q43 69 36 63Z M68 47Q60 44 58 50V68Q69 69 76 63Z'],
  ['Bíceps', 'M32 73Q39 72 35 82L28 95L22 91L27 78Z M80 73Q73 72 77 82L84 95L90 91L85 78Z'],
  ['Abdômen', 'M45 73L54 72V102L49 100Q45 89 45 73Z M67 73L58 72V102L63 100Q67 89 67 73Z'],
  ['Quadríceps', 'M40 111Q48 108 54 118L50 143Q45 153 40 153L36 139Z M72 111Q64 108 58 118L62 143Q67 153 72 153L76 139Z'],
];
const backRegions = [
  ['Ombros', frontRegions[0][1]],
  ['Tríceps', frontRegions[2][1]],
  ['Costas', 'M45 47L55 42V101Q48 97 44 85L36 63Z M67 47L57 42V101Q64 97 68 85L76 63Z'],
  ['Glúteos', 'M37 101Q50 98 54 111Q54 122 41 121Q35 117 37 101Z M75 101Q62 98 58 111Q58 122 71 121Q77 117 75 101Z'],
  ['Posterior de coxa', 'M38 125Q46 126 52 121L49 142Q46 153 40 153L35 137Z M74 125Q66 126 60 121L63 142Q66 153 72 153L77 137Z'],
  ['Panturrilhas', 'M36 158Q44 156 45 169L40 193L35 195L32 172Z M76 158Q68 156 67 169L72 193L77 195L80 172Z'],
];
const outline = 'M47 32V39L34 43Q24 46 21 59L18 84L11 109Q7 113 8 122L13 125L21 114L30 91L36 74L40 88L35 111L33 138L35 154L29 174L31 199L28 207Q30 215 43 211L44 198L47 178L49 160L53 147L56 124L59 147L63 160L65 178L68 198L69 211Q82 215 84 207L81 199L83 174L77 154L79 138L77 111L72 88L76 74L82 91L91 114L99 125L104 122Q105 113 101 109L94 84L91 59Q88 46 78 43L65 39V32Z';

function bodyDiagram(side, regions, counts, maximum) {
  return `<figure><svg viewBox="0 0 112 220" aria-hidden="true">
    <path class="training-body-outline" d="${outline}"/><ellipse class="training-body-outline" cx="56" cy="20" rx="12" ry="16"/>
    ${regions.map(([group, path]) => {
      const level = maximum > 0 ? Math.ceil(4 * counts.get(group) / maximum) : 0;
      return `<path class="training-body-region" data-level="${level}" d="${path}"/>`;
    }).join('')}
  </svg><figcaption>${side}</figcaption></figure>`;
}

function musclePanel(counts, ungrouped, period) {
  const maximum = Math.max(...counts.values());
  const figures = `<div class="training-body-map" aria-hidden="true">
    ${bodyDiagram('Frente', frontRegions, counts, maximum)}${bodyDiagram('Costas', backRegions, counts, maximum)}
  </div>`;
  const list = `<ul class="training-muscle-counts">${groups.map((group) => {
    const count = counts.get(group);
    const perWeek = count * 7 / period;
    return `<li><span>${group}</span><meter min="0" max="${maximum || 1}" value="${count}" aria-hidden="true"></meter>
      <strong aria-label="${number.format(perWeek)} séries por semana">${number.format(perWeek)}</strong></li>`;
  }).join('')}</ul>`;
  const note = ungrouped ? `<p class="training-muscle-note">${ungrouped === 1 ? '1 série sem grupo no catálogo.' : number.format(ungrouped) + ' séries sem grupo no catálogo.'}</p>` : '';
  return panel('Séries por semana · por grupo', 'Média nos últimos ' + period + ' dias. Uma série pode contar em mais de um grupo do catálogo.',
    figures + list + note, 'training-muscle-card');
}

export function renderTrainingAnalysis({ rows, recent, today, period, selected, html }) {
  const { counts, strength, ungrouped } = summarizeSets(recent);
  return `<div class="training-analysis-grid">
    ${musclePanel(counts, ungrouped, period)}
    ${strengthPanel(strength, selected, html)}
    ${recordsPanel(strength, html)}
    ${volumePanel(weeklyVolume(rows, today))}
  </div>`;
}

