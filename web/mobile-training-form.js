import { referenceModuleIcon } from './reference-navigation.js';

// The catalog is bundled so that exercise search also works offline.
export const exerciseCatalog = [
  ['Supino reto com barra', 'Peitoral', 'Barra'], ['Supino inclinado com halteres', 'Peitoral', 'Halteres'],
  ['Supino reto com halteres', 'Peitoral', 'Halteres'], ['Supino na máquina', 'Peitoral', 'Máquina'],
  ['Flexão de braço', 'Peitoral', 'Peso corporal'], ['Crucifixo no cabo', 'Peitoral', 'Polia'],
  ['Agachamento livre', 'Quadríceps e glúteos', 'Barra'], ['Agachamento frontal', 'Quadríceps', 'Barra'],
  ['Agachamento goblet', 'Quadríceps e glúteos', 'Halter'], ['Agachamento búlgaro', 'Quadríceps e glúteos', 'Halteres'],
  ['Leg press', 'Quadríceps e glúteos', 'Máquina'], ['Cadeira extensora', 'Quadríceps', 'Máquina'],
  ['Mesa flexora', 'Posterior de coxa', 'Máquina'], ['Elevação de panturrilha', 'Panturrilhas', 'Máquina'],
  ['Levantamento terra', 'Posterior de coxa e glúteos', 'Barra'], ['Levantamento terra romeno', 'Posterior de coxa', 'Barra'],
  ['Elevação pélvica', 'Glúteos', 'Barra'], ['Passada', 'Quadríceps e glúteos', 'Halteres'],
  ['Remada curvada', 'Costas', 'Barra'], ['Remada unilateral', 'Costas', 'Halter'],
  ['Remada baixa', 'Costas', 'Polia'], ['Puxada alta', 'Costas', 'Polia'], ['Barra fixa', 'Costas', 'Peso corporal'],
  ['Desenvolvimento militar', 'Ombros', 'Barra'], ['Desenvolvimento com halteres', 'Ombros', 'Halteres'],
  ['Elevação lateral', 'Ombros', 'Halteres'], ['Face pull', 'Ombros', 'Polia'],
  ['Rosca direta', 'Bíceps', 'Barra'], ['Rosca martelo', 'Bíceps', 'Halteres'],
  ['Tríceps na polia', 'Tríceps', 'Polia'], ['Tríceps testa', 'Tríceps', 'Barra'],
  ['Abdominal no solo', 'Abdômen', 'Peso corporal'], ['Prancha', 'Abdômen', 'Peso corporal'],
  ['Swing com kettlebell', 'Posterior de coxa e glúteos', 'Kettlebell'], ['Burpee', 'Corpo inteiro', 'Peso corporal'],
];
const strengthModes = new Set(['Musculação', 'CrossFit', 'Hyrox', 'Full body', 'Funcional', 'Calistenia']);
const maxExercises = 24;
const maxSets = 20;
const dayFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const yearFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

function fold(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

function option(value, selected, html) {
  return `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(value)}</option>`;
}

function labelDate(value, today) {
  const day = new Date(`${value}T12:00:00`);
  if (Number.isNaN(day.getTime())) return 'Escolher data';
  const format = value.slice(0, 4) === today.slice(0, 4) ? dayFormat : yearFormat;
  return (value === today ? 'Hoje, ' : '') + format.format(day).replaceAll('.', '');
}

export function renderTrainingDateField(value, today, html) {
  return `<label class="field"><span>Data</span>
    <span class="training-date-control">${referenceModuleIcon('events')}<span data-training-date-label aria-hidden="true">${html(labelDate(value, today))}</span>
    <input type="date" name="date" value="${html(value)}" min="0001-01-01" max="9999-12-31" aria-label="Data" required></span>
  </label>`;
}

export function bindTrainingDateLabel(editor, dateKey) {
  const date = editor.querySelector('input[name="date"]');
  date.addEventListener('input', () => {
    editor.querySelector('[data-training-date-label]').textContent = labelDate(date.value, dateKey());
  });
}

function setFields(set, index, html) {
  return `<div class="training-set" data-training-set>
    <span class="training-set-label" data-training-set-label>Série ${index + 1}</span>
    <label><span>Reps</span><input data-training-reps type="number" inputmode="numeric" aria-label="Repetições da série ${index + 1}" min="0" max="1000" step="1" value="${html(set.reps ?? '')}"></label>
    <label><span>kg</span><input data-training-weight type="number" inputmode="decimal" aria-label="Carga em kg da série ${index + 1}" min="0" max="2000" step="any" value="${html(set.weightKg ?? '')}"></label>
    <button type="button" class="training-icon-button" data-training-action="remove-set" aria-label="Remover série ${index + 1}">${referenceModuleIcon('close')}</button>
  </div>`;
}

function exerciseFields(exercise, html) {
  const sets = exercise.sets?.length ? exercise.sets : [{}];
  return `<fieldset class="training-exercise" data-training-exercise="${html(exercise.name)}">
    <legend class="sr-only">${html(exercise.name)}</legend>
    <div class="training-exercise-heading"><span class="training-icon">${referenceModuleIcon('training')}</span>
      <strong>${html(exercise.name)}</strong>
      <button type="button" class="training-icon-button" data-training-action="remove-exercise" aria-label="Remover ${html(exercise.name)}">${referenceModuleIcon('close')}</button>
    </div>
    <div data-training-sets>${sets.map((set, index) => setFields(set, index, html)).join('')}</div>
    <button type="button" class="training-text-button" data-training-action="add-set">${referenceModuleIcon('add')} Série</button>
  </fieldset>`;
}

function trainingTemplates(training, row) {
  return training.filter((entry) => entry.id !== row?.id && entry.workout?.template && entry.workout.exercises?.length).slice(0, 24);
}

export function renderMobileTrainingForm(row, { html, dateKey, definition, category, training = [] }) {
  const categories = definition.fields.find((field) => field.key === 'category').options;
  const selectedCategory = row?.category ?? (categories.includes(category) ? category : categories[0]);
  const today = dateKey();
  const legacy = !!row && !row.workout && (row.sets || row.reps || row.load && strengthModes.has(selectedCategory));
  const exercises = row?.workout?.exercises ?? [];
  const templates = trainingTemplates(training, row);
  return `<div class="training-editor">
    <label class="field"><span>Modalidade</span>
      <select name="category">${categories.filter((item) => !['Cardio', 'Mobilidade'].includes(item) || row?.category === item || selectedCategory === item)
        .map((item) => option(item, selectedCategory, html)).join('')}</select>
    </label>
    ${renderTrainingDateField(row?.date || today, today, html)}
    <label class="field" data-training-template-field${strengthModes.has(selectedCategory) ? '' : ' hidden'}><span>Ficha</span>
      <select name="trainingTemplate"><option value="">Treino livre</option>
        ${templates.map((item) => `<option value="${html(item.id)}">${html(item.title)}</option>`).join('')}
      </select>
    </label>
    <label class="field"><span>Nome do treino</span><input name="title" value="${html(row?.title ?? '')}" maxlength="160" placeholder="Ex. Treino de peito e costas"></label>
    <label class="field"><span>Duração (min)</span><input name="minutes" type="number" inputmode="numeric" min="0" max="1440" step="1" value="${html(row?.minutes ?? 60)}" required></label>
    <fieldset class="training-fields" data-training-strength${strengthModes.has(selectedCategory) ? '' : ' hidden disabled'}>
      <legend>Exercícios <span data-training-count aria-live="polite">(${exercises.length})</span></legend>
      <p class="training-empty" data-training-empty${exercises.length ? ' hidden' : ''}>Busque um exercício ou aproveite uma ficha salva.</p>
      <div class="training-exercises" data-training-exercises>${exercises.map((exercise) => exerciseFields(exercise, html)).join('')}</div>
      <label class="training-search">${referenceModuleIcon('search')}
        <input type="search" data-training-search aria-label="Buscar exercício" aria-controls="training-search-results" maxlength="100" placeholder="Buscar exercício…">
      </label>
      <div id="training-search-results" class="training-search-results" data-training-results hidden></div>
      <label class="training-save-template">
        <input name="saveTemplate" type="checkbox"${row?.workout?.template ? ' checked' : ''}> Reutilizar este treino como ficha
      </label>
    </fieldset>
    <label class="field" data-training-summary${strengthModes.has(selectedCategory) ? ' hidden' : ''}><span>Resumo</span>
      <input name="load" maxlength="64" placeholder="Ex. 6 km • 5:30/km" value="${html(row?.load ?? '')}">
    </label>
    ${legacy ? `<details class="training-legacy"><summary>Medidas do registro anterior</summary><div class="training-two-fields">
      <label class="field"><span>Séries</span><input name="legacySets" inputmode="numeric" type="number" min="0" max="1000" value="${row.sets ?? 0}"></label>
      <label class="field"><span>Repetições por série</span><input name="legacyReps" inputmode="numeric" type="number" min="0" max="10000" value="${row.reps ?? 0}"></label>
    </div><label class="field" data-training-legacy-load><span>Carga</span><input name="legacyLoad" maxlength="64" value="${html(row.load ?? '')}"></label></details>` : ''}
    <label class="field"><span>Anotações</span><textarea name="details" rows="3" maxlength="12000" placeholder="Como foi o treino?">${html(row?.details ?? '')}</textarea></label>
  </div>`;
}

function renderSearchResults(value, html) {
  const query = fold(value);
  if (!query) return '';
  const matches = exerciseCatalog.filter(([name, group, equipment]) =>
    query.split(/\s+/).every((word) => fold(`${name} ${group} ${equipment}`).includes(word)));
  const custom = !matches.some(([name]) => fold(name) === query);
  return matches.slice(0, 6).map(([name, group, equipment], index) => `<div class="training-search-match">
    <span class="training-icon">${referenceModuleIcon('training')}</span>
    <button type="button" class="training-result-name" data-training-action="choose" data-exercise-name="${html(name)}">${html(name)}</button>
    <button type="button" class="training-icon-button" data-training-action="choose" data-exercise-name="${html(name)}" aria-label="Adicionar ${html(name)}">${referenceModuleIcon('add')}</button>
    <button type="button" class="training-icon-button" data-training-action="preview" aria-expanded="false" aria-controls="training-match-${index}" aria-label="Informações de ${html(name)}">${referenceModuleIcon('notes')}</button>
    <p class="training-match-info" id="training-match-${index}" hidden>${html(group)} · ${html(equipment)}</p>
  </div>`).join('') + (custom ? `<button type="button" class="training-text-button training-custom" data-training-action="choose" data-exercise-name="${html(value.trim())}">
    ${referenceModuleIcon('add')} <span>Adicionar “${html(value.trim())}”</span>
  </button>` : '');
}

function collectExercises(container) {
  return [...container.querySelectorAll('[data-training-exercise]')].map((card) => ({
    name: card.dataset.trainingExercise,
    sets: [...card.querySelectorAll('[data-training-set]')].map((set) => {
      const reps = set.querySelector('[data-training-reps]');
      const weight = set.querySelector('[data-training-weight]');
      return { reps: reps.value === '' ? null : reps.valueAsNumber, weightKg: weight.value === '' ? null : weight.valueAsNumber };
    }),
  }));
}

function renumberSets(card) {
  [...card.querySelectorAll('[data-training-set]')].forEach((row, index) => {
    row.querySelector('[data-training-set-label]').textContent = `Série ${index + 1}`;
    row.querySelector('[data-training-reps]').setAttribute('aria-label', `Repetições da série ${index + 1}`);
    row.querySelector('[data-training-weight]').setAttribute('aria-label', `Carga em kg da série ${index + 1}`);
    row.querySelector('[data-training-action="remove-set"]').setAttribute('aria-label', `Remover série ${index + 1}`);
  });
  card.querySelector('[data-training-action="add-set"]').disabled = card.querySelectorAll('[data-training-set]').length >= maxSets;
}

export function bindMobileTrainingForm(form, { html, dateKey, training = [] }) {
  const editor = form.querySelector('.training-editor');
  const strength = editor.querySelector('[data-training-strength]');
  const exercises = editor.querySelector('[data-training-exercises]');
  const search = editor.querySelector('[data-training-search]');
  const results = editor.querySelector('[data-training-results]');
  const mode = form.elements.namedItem('category');
  const template = form.elements.namedItem('trainingTemplate');
  const templateToggle = form.elements.namedItem('saveTemplate');
  const updateMode = () => {
    const isStrength = strengthModes.has(mode.value);
    strength.hidden = strength.disabled = !isStrength;
    template.disabled = editor.querySelector('[data-training-template-field]').hidden = !isStrength;
    editor.querySelector('[data-training-summary]').hidden = isStrength;
    form.elements.namedItem('load').disabled = isStrength;
    const legacyLoad = editor.querySelector('[data-training-legacy-load]');
    if (legacyLoad) legacyLoad.hidden = !isStrength;
  };
  const updateCount = () => {
    const count = exercises.childElementCount;
    editor.querySelector('[data-training-count]').textContent = `(${count})`;
    editor.querySelector('[data-training-empty]').hidden = count > 0;
    search.disabled = count >= maxExercises;
    templateToggle.disabled = count === 0;
  };
  const addExercise = (exercise) => {
    const existing = [...exercises.children].find((card) => fold(card.dataset.trainingExercise) === fold(exercise.name));
    if (existing || exercises.childElementCount >= maxExercises) return existing;
    exercises.insertAdjacentHTML('beforeend', exerciseFields(exercise, html));
    const card = exercises.lastElementChild;
    renumberSets(card);
    return card;
  };
  const clearSearch = () => {
    search.value = '';
    results.hidden = true;
    results.replaceChildren();
  };
  bindTrainingDateLabel(editor, dateKey);
  updateMode();
  updateCount();
  [...exercises.children].forEach(renumberSets);
  mode.addEventListener('change', updateMode);
  template.addEventListener('change', () => {
    const previous = training.find((entry) => entry.id === template.value);
    if (previous?.workout?.template) {
      for (const exercise of previous.workout.exercises) addExercise(exercise);
      updateCount();
    }
    clearSearch();
  });
  search.addEventListener('input', () => {
    results.innerHTML = renderSearchResults(search.value, html);
    results.hidden = !results.childElementCount;
  });
  search.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    results.querySelector('button[data-training-action="choose"]')?.click();
  });
  editor.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-training-action]');
    if (!button) return;
    const card = button.closest('[data-training-exercise]');
    switch (button.dataset.trainingAction) {
      case 'choose': {
        const selected = addExercise({ name: button.dataset.exerciseName });
        clearSearch();
        updateCount();
        selected?.querySelector('[data-training-reps], [data-training-action="add-set"]')?.focus();
        break;
      }
      case 'preview': {
        const info = button.parentElement.querySelector('.training-match-info');
        info.hidden = !info.hidden;
        button.setAttribute('aria-expanded', String(!info.hidden));
        break;
      }
      case 'remove-exercise':
        card.remove();
        updateCount();
        search.focus();
        break;
      case 'add-set': {
        const sets = card.querySelector('[data-training-sets]');
        if (sets.childElementCount >= maxSets) break;
        sets.insertAdjacentHTML('beforeend', setFields({}, sets.childElementCount, html));
        renumberSets(card);
        sets.lastElementChild.querySelector('[data-training-reps]').focus();
        break;
      }
      case 'remove-set':
        button.closest('[data-training-set]').remove();
        renumberSets(card);
        card.querySelector('[data-training-action="add-set"]').focus();
        break;
    }
  });
  form.addEventListener('formdata', ({ formData }) => {
    const chosen = strength.hidden ? undefined : training.find((entry) => entry.id === template.value);
    if (!String(formData.get('title')).trim()) formData.set('title', chosen?.title ?? mode.value);
    const items = strength.hidden ? [] : collectExercises(exercises);
    const completedSets = items.flatMap((item) => item.sets).filter((set) => set.reps !== null || set.weightKg !== null);
    formData.set('workout', JSON.stringify(items.length ? { template: templateToggle.checked, exercises: items } : null));
    formData.set('sets', String(items.length ? completedSets.length : formData.get('legacySets') || 0));
    formData.set('reps', String(items.length ? completedSets.reduce((total, set) => total + (set.reps ?? 0), 0) : formData.get('legacyReps') || 0));
    if (strength.hidden) return;
    formData.set('load', String(formData.get('legacyLoad') || ''));
  });
}
