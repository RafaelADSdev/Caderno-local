import { accentColorLabel, accentColors, goalAreas } from './modules.js';
import { referenceModuleIcon } from './reference-navigation.js';

const habitPresets = [
  ['📵', '21 dias sem Instagram', 'challenge', 'daily'],
  ['💧', 'Beber 2L de água', 'continuous', 'daily'],
  ['🏃', 'Treino / musculação', 'continuous', 'weekly'],
  ['📖', 'Ler 20 páginas', 'continuous', 'daily'],
  ['🧘', 'Meditar 10 minutos', 'continuous', 'daily'],
  ['🌙', 'Dormir antes das 23h', 'continuous', 'daily'],
  ['⚡', 'Revisão semanal', 'continuous', 'weekly'],
];
const modes = [
  ['continuous', 'Hábito contínuo', 'Sem data de fim'],
  ['challenge', 'Desafio com prazo', 'Defina um dia para terminar'],
];
const frequencies = [
  ['daily', 'Todo dia', '7 dias por semana'],
  ['weekday', 'Dias úteis', 'Segunda a sexta'],
  ['weekly', 'Vezes na semana', 'Escolha quantas vezes'],
  ['selected', 'Dias escolhidos', 'Escolha os dias da semana'],
];
const days = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];
const goalIcons = ['work', 'health', 'finance', 'studies', 'goals'];
const goalMetricExamples = ['R$ 30.000 de reserva', '12 livros lidos no ano', '5 novos clientes', '10 km de caminhada'];

function relativeDay(dateKey, amount, unit = 'day') {
  const date = new Date();
  if (unit === 'month') {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + amount);
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, last));
  } else date.setDate(date.getDate() + amount);
  return dateKey(date);
}

function radioTiles(name, choices, value) {
  return `<div class="routine-tiles">${choices.map(([key, label, details]) => `
    <label class="routine-tile"><input type="radio" name="${name}" value="${key}" ${key === value ? 'checked' : ''}>
      <span><strong>${label}</strong><small>${details}</small></span></label>`).join('')}</div>`;
}

function swatches(colors, selected) {
  return `<fieldset><legend>Cor de destaque</legend><div class="routine-swatches">
    ${colors.map((color) => `<label data-accent-color="${color}"><input type="radio" name="color" value="${color}" aria-label="${accentColorLabel(color)}" ${selected === color ? 'checked' : ''}><span aria-hidden="true">✓</span></label>`).join('')}
  </div></fieldset>`;
}

function referenceSelect(name, rows, selected, placeholder, html) {
  return `<select name="${name}"><option value="">${placeholder}</option>${rows.map((item) =>
    `<option value="${html(item.id)}" ${item.id === selected ? 'selected' : ''}>${html(item.title)}</option>`).join('')}</select>`;
}

export function renderHabitForm(row, { html, dateKey, habits, goals }) {
  const mode = row?.mode ?? 'continuous';
  const frequency = row?.frequency ?? 'daily';
  const ownsChildren = row && habits.some((item) => item.parent === row.id);
  const parents = ownsChildren ? [] : habits.filter((habit) => habit.id !== row?.id && !habit.parent && habit.group);
  if (row?.parent && !parents.some((habit) => habit.id === row.parent)) {
    const parent = habits.find((habit) => habit.id === row.parent && !habit.parent && habit.id !== row.id);
    if (parent) parents.push(parent);
  }
  const duration = row?.minutes ?? 0;
  const minutes = [...new Set([0, 10, 15, 20, 30, 45, 60, duration])];
  return `<div class="routine-editor">
    ${row ? '' : `<fieldset class="routine-block"><legend>Sugestões rápidas</legend><div class="routine-presets">
      ${habitPresets.map(([emoji, title], index) => `<button class="pill" type="button" data-habit-preset="${index}"><span aria-hidden="true">${emoji}</span> ${title}</button>`).join('')}
    </div></fieldset>`}
    <label class="field"><span>Nome do hábito</span><input name="title" maxlength="160" placeholder="Ex. Beber água ou ler 20 páginas" value="${html(row?.title ?? '')}" required></label>
    <label class="field"><span>Dentro de</span>${referenceSelect('parent', parents, row?.parent, 'Nenhum (hábito principal)', html)}</label>
    <label class="routine-group"><input name="group" type="checkbox" ${row?.group ? 'checked' : ''}><span><strong>Só um título de grupo</strong><small>Agrupe hábitos relacionados. O grupo mostra quantos foram feitos.</small></span></label>
    <fieldset class="routine-schedule">
      <fieldset><legend>Modalidade</legend>${radioTiles('mode', modes, mode)}</fieldset>
      <div class="form-grid" data-habit-pane="challenge" ${mode === 'challenge' ? '' : 'hidden'}>
        <label class="field"><span>Começa em</span><input name="starts" type="date" value="${html(row?.starts || dateKey())}"></label>
        <label class="field"><span>Termina em</span><input name="until" type="date" value="${html(row?.until || relativeDay(dateKey, 20))}"></label>
      </div>
      <fieldset><legend>Frequência</legend>${radioTiles('frequency', frequencies, frequency)}</fieldset>
      <label class="field" data-habit-pane="weekly" ${frequency === 'weekly' ? '' : 'hidden'}><span>Vezes por semana</span><input name="weeklyCount" type="number" min="1" max="7" inputmode="numeric" value="${row?.weeklyCount ?? 3}"></label>
      <fieldset data-habit-pane="selected" ${frequency === 'selected' ? '' : 'hidden'}><legend>Dias da semana</legend><div class="routine-chips">
        ${days.map(([day, label]) => `<label><input type="checkbox" name="weekdays" value="${day}" ${row?.weekdays?.includes(day) ? 'checked' : ''}><span>${label}</span></label>`).join('')}
      </div></fieldset>
      <label class="field"><span>Lembrar às (opcional)</span><input name="reminder" type="time" value="${html(row?.reminder ?? '')}"><small>Com horário, o hábito aparece no Calendário nos dias da rotina.</small></label>
      <fieldset><legend>Tempo por dia (opcional)</legend><div class="routine-chips">
        ${minutes.map((minute) => `<label><input type="radio" name="minutes" value="${minute}" ${duration === minute ? 'checked' : ''}><span>${minute ? minute + ' min' : 'Sem tempo'}</span></label>`).join('')}
      </div></fieldset>
      <label class="field"><span>Vincular a uma meta (opcional)</span>${referenceSelect('goal', goals, row?.goal, 'Nenhuma meta associada', html)}</label>
    </fieldset>
    ${swatches(accentColors, row?.color ?? 'green')}
    <div class="routine-preview"><span>Prévia do hábito</span>
      <div data-routine-accent data-accent-color="${html(row?.color ?? 'green')}"><span class="routine-preview-icon" aria-hidden="true">✓</span>
        <div><strong data-routine-title>${html(row?.title ?? 'Nome do seu hábito')}</strong><small data-routine-summary></small></div></div>
    </div>
  </div>`;
}

export function bindHabitForm(form, { dateKey }) {
  const fields = form.elements;
  const title = form.querySelector('[data-routine-title]');
  const summary = form.querySelector('[data-routine-summary]');
  const accent = form.querySelector('[data-routine-accent]');
  const refresh = () => {
    const group = fields.group.checked;
    if (group) fields.parent.value = '';
    fields.parent.disabled = group;
    for (const pane of form.querySelectorAll('[data-habit-pane]')) {
      const type = pane.dataset.habitPane;
      pane.hidden = type === 'challenge' ? fields.mode.value !== 'challenge' : fields.frequency.value !== type;
    }
    form.querySelector('.routine-schedule').hidden = group;
    title.textContent = fields.title.value.trim() || 'Nome do seu hábito';
    const cadence = frequencies.find(([value]) => value === fields.frequency.value)?.[1] ?? '';
    summary.textContent = group ? 'Grupo de hábitos' : [cadence, fields.reminder.value, Number(fields.minutes.value) ? fields.minutes.value + ' min' : ''].filter(Boolean).join(' · ');
    accent.dataset.accentColor = fields.color.value;
  };
  form.addEventListener('input', refresh);
  form.addEventListener('click', (event) => {
    const presetButton = event.target.closest('[data-habit-preset]');
    if (!presetButton) return;
    const [emoji, name, mode, frequency] = habitPresets[Number(presetButton.dataset.habitPreset)];
    fields.title.value = name;
    fields.mode.value = mode;
    fields.frequency.value = frequency;
    fields.group.checked = false;
    if (emoji === '⚡') fields.weeklyCount.value = 1;
    if (emoji === '🧘') fields.minutes.value = '10';
    if (mode === 'challenge') {
      fields.starts.value = dateKey();
      fields.until.value = relativeDay(dateKey, 20);
    }
    refresh();
  });
  refresh();
}

export function renderGoalForm(row, { html, dateKey, moduleField, definition }) {
  const target = row ? row.target || 100 : 100;
  const percent = Math.round(100 * Math.min(row?.value ?? 0, target) / target);
  const custom = Boolean(row && ((row.target && row.target !== 100) || row.unit || row.value > target));
  const field = (key) => moduleField(definition.fields.find((item) => item.key === key), row);
  const colors = accentColors.slice(0, 6);
  if (row?.color && !colors.includes(row.color)) colors.push(row.color);
  return `<div class="routine-editor">
    <label class="field"><span>Título da meta</span><input name="title" maxlength="160" placeholder="Ex. Montar uma reserva de emergência" value="${html(row?.title ?? '')}" required></label>
    <fieldset><legend>Área da vida</legend><div class="routine-areas">
      ${goalAreas.map((area, index) => `<label><input name="area" type="radio" value="${area}" ${(row?.area || goalAreas[0]) === area ? 'checked' : ''}>
        <span>${referenceModuleIcon(goalIcons[index])}${area}</span></label>`).join('')}
    </div></fieldset>
    <div class="routine-deadline"><label class="field"><span>Prazo limite</span><input name="date" type="date" value="${html(row?.date ?? relativeDay(dateKey, 90))}"></label>
      <div class="routine-chips"><button class="pill" type="button" data-goal-deadline="1">+1 mês</button><button class="pill" type="button" data-goal-deadline="3">+3 meses</button><button class="pill" type="button" data-goal-deadline="year">Fim do ano</button></div>
    </div>
    <label class="field"><span>Como você vai medir o sucesso?</span><input name="metric" maxlength="160" placeholder="Ex. 12 livros lidos no ano" value="${html(row?.metric ?? '')}"></label>
    ${row ? '' : `<div class="routine-presets">${goalMetricExamples.map((text) => `<button class="pill" type="button" data-goal-metric="${text}">+ ${text}</button>`).join('')}</div>`}
    <div class="routine-block">
      <label class="field"><span>Medir o progresso</span><select name="progressMode"><option value="percent">Porcentagem</option><option value="quantity" ${custom ? 'selected' : ''}>Quantidade</option></select></label>
      <div class="routine-progress" data-goal-pane="percent" ${custom ? 'hidden' : ''}>
        <label class="field"><span>Progresso atual <output data-goal-percent>${percent}%</output></span><input name="percent" type="range" min="0" max="100" value="${percent}"></label>
        <div class="routine-chips">${[0, 25, 50, 75, 100].map((number) => `<button type="button" class="pill" data-goal-progress="${number}" aria-pressed="${number === percent}">${number}%</button>`).join('')}</div>
      </div>
      <div class="form-grid" data-goal-pane="quantity" ${custom ? '' : 'hidden'}>
        <label class="field"><span>Quantidade-alvo</span><input name="target" type="number" min="0" max="1000000" inputmode="numeric" value="${row?.target ?? 100}"></label>
        ${field('value')}${field('unit')}
      </div>
    </div>
    ${swatches(colors, row?.color ?? 'violet')}
    <div class="routine-preview"><span>Prévia da meta</span>
      <div data-routine-accent data-accent-color="${html(row?.color ?? 'violet')}"><span class="routine-preview-icon" data-goal-ring>${percent}%</span>
        <div><strong data-routine-title>${html(row?.title ?? 'Título da meta')}</strong><small data-routine-summary></small></div></div>
    </div>
    <details class="routine-notes"${row?.details ? ' open' : ''}><summary>Observações</summary>${field('details')}</details>
  </div>`;
}

export function bindGoalForm(form, { dateKey }) {
  const fields = form.elements;
  const refresh = () => {
    const mode = fields.progressMode.value;
    const percent = mode === 'percent' ? Number(fields.percent.value)
      : Math.min(100, Math.round(100 * Number(fields.value.value) / Math.max(1, Number(fields.target.value))));
    for (const pane of form.querySelectorAll('[data-goal-pane]')) pane.hidden = pane.dataset.goalPane !== mode;
    for (const button of form.querySelectorAll('[data-goal-progress]')) button.setAttribute('aria-pressed', String(Number(button.dataset.goalProgress) === percent));
    form.querySelector('[data-goal-percent]').textContent = percent + '%';
    form.querySelector('[data-goal-ring]').textContent = percent + '%';
    form.querySelector('[data-routine-title]').textContent = fields.title.value.trim() || 'Título da meta';
    form.querySelector('[data-routine-summary]').textContent = [fields.area.value, fields.date.value].filter(Boolean).join(' · ');
    form.querySelector('[data-routine-accent]').dataset.accentColor = fields.color.value;
  };
  form.addEventListener('input', refresh);
  form.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-goal-deadline')) {
      const shortcut = button.dataset.goalDeadline;
      fields.date.value = shortcut === 'year' ? dateKey().slice(0, 4) + '-12-31' : relativeDay(dateKey, Number(shortcut), 'month');
    }
    if (button.hasAttribute('data-goal-metric')) fields.metric.value = button.dataset.goalMetric;
    if (button.hasAttribute('data-goal-progress')) fields.percent.value = button.dataset.goalProgress;
    refresh();
  });
  refresh();
}
