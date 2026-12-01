import { projectColorLabel, projectColors } from './project-palette.js';

const paths = {
  Pessoal: '<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  Acadêmico: '<path d="m2 9 10-5 10 5-10 5-10-5Zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/>',
  Profissional: '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M9 8v12m6-12v12"/>',
  Freelance: '<path d="M14 2 4 14h7l-1 8 10-12h-7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

function icon(type) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[type]}</svg>`;
}

export function renderMobileProjectForm(row, { html, moduleField, definition }) {
  const category = definition.fields.find(({ key }) => key === 'category');
  const currentType = row?.category ?? category.options[0];
  const currentColor = projectColors.includes(row?.color) ? row.color : projectColors[0];
  const field = (key, overrides = {}) => moduleField({
    ...definition.fields.find((item) => item.key === key),
    ...overrides,
  }, row);

  return `<div class="project-editor">
    <label class="field"><span>Nome do projeto</span><input name="title" maxlength="160" value="${html(row?.title ?? '')}" placeholder="Ex. Planejar o portfólio" required></label>
    <fieldset class="project-editor-type">
      <legend>Tipo de projeto</legend>
      <div class="project-editor-types">${category.options.map((type) => `
        <label class="project-editor-type-option">
          <input type="radio" name="category" value="${html(type)}" ${type === currentType ? 'checked' : ''}>
          <span>${icon(type)}${html(type)}</span>
        </label>`).join('')}</div>
    </fieldset>
    <fieldset>
      <legend>Cor</legend>
      <div class="project-editor-colors">${projectColors.map((color) => `
        <label class="project-editor-swatch" data-project-color="${color}">
          <input type="radio" name="color" value="${color}" aria-label="${projectColorLabel(color)}" ${color === currentColor ? 'checked' : ''}>
          <span aria-hidden="true">${icon('check')}</span>
        </label>`).join('')}</div>
    </fieldset>
    <div class="project-editor-links">
      ${field('client')}
      ${field('date', { label: 'Entrega (opcional)' })}
    </div>
    <fieldset class="project-editor-estimate">
      <legend>${icon('clock')} Estimativa de esforço</legend>
      <label class="field"><span>Horas previstas (opcional)</span><input name="estimateHours" type="number" inputmode="numeric" min="0" max="10000" step="1" value="${row?.estimateHours || ''}" placeholder="Ex. 20"></label>
    </fieldset>
    <label class="field"><span>Descrição</span><textarea name="details" maxlength="12000" rows="3" placeholder="Qual é o objetivo do projeto?">${html(row?.details ?? '')}</textarea></label>
    ${row ? field('status') : `<input type="hidden" name="status" value="${html(definition.fields.find(({ key }) => key === 'status').options[0])}">`}
  </div>`;
}

export function bindMobileProjectForm(form) {
  const titleField = form.elements.title;
  const submitButton = form.querySelector('button[type="submit"]');
  const update = () => {
    submitButton.disabled = !titleField.value.trim();
  };
  titleField.addEventListener('input', update);
  update();
}
