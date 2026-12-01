export function renderMobileClientForm(row, { html, moduleField, definition, dateKey, clientStageLabel }) {
  const field = (key, overrides = {}) => moduleField({
    ...definition.fields.find((item) => item.key === key),
    ...overrides,
  }, row);
  const controls = [
    ['contact', 'Contato principal', 'Ex. Ana Oliveira', 'text', 160],
    ['email', 'E-mail', 'contato@empresa.com', 'email', 254],
    ['phone', 'Telefone ou WhatsApp', '(11) 99999-9999', 'tel', 40],
    ['website', 'Site', 'empresa.com', 'text', 2048],
    ['city', 'Cidade / Estado', 'São Paulo, SP', 'text', 160],
  ];
  return `<div class="client-editor">
    <label class="field"><span>Empresa ou razão social</span><input name="title" maxlength="160" value="${html(row?.title ?? '')}" placeholder="Ex. Estúdio Aurora" required></label>
    <div class="client-editor-grid">
      ${controls.map(([key, label, placeholder, type, limit]) => `<label class="field">
        <span>${label}</span><input name="${key}" type="${type}" ${key === 'website' ? 'inputmode="url" autocapitalize="none"' : ''}
          maxlength="${limit}" value="${html(row?.[key] ?? '')}" placeholder="${placeholder}">
      </label>`).join('')}
      <label class="field"><span>Cliente desde</span><input name="date" type="date" min="0001-01-01" max="9999-12-31" value="${html(row?.date ?? dateKey())}"></label>
    </div>
    ${row ? `<details class="client-editor-account" open>
      <summary>Dados comerciais</summary>
      <div class="client-editor-grid">
        ${field('company', { label: 'Nome comercial' })}
        ${field('status')}${field('pipeline', { optionLabel: clientStageLabel })}${field('estimatedCents')}${field('recurringCents')}
      </div>
    </details>` : `<input name="company" type="hidden" value="">
      <input name="status" type="hidden" value="Em contato">
      <input name="pipeline" type="hidden" value="Descoberta">
      <input name="estimatedCents" type="hidden" value="">
      <input name="recurringCents" type="hidden" value="">
      <section class="client-editor-project">
        <label><input name="createProject" type="checkbox" value="yes" checked aria-controls="client-initial-project">
          <span>Criar também um projeto inicial</span>
        </label>
        <fieldset id="client-initial-project" aria-label="Projeto inicial">
          <label class="field"><span>Nome do projeto</span><input name="projectTitle" maxlength="160" placeholder="Ex. Redesign da marca"></label>
          <div class="client-editor-grid">
            <label class="field"><span>Orçamento sugerido</span><input name="projectBudget" maxlength="22" inputmode="decimal" placeholder="Ex. 6000"></label>
            <label class="field"><span>Prazo previsto</span><input name="projectDue" type="date" min="0001-01-01" max="9999-12-31"></label>
          </div>
        </fieldset>
      </section>`}
    <label class="field"><span>Sobre o cliente</span><textarea name="details" rows="3" maxlength="12000" placeholder="Contexto do contato e próximos passos">${html(row?.details ?? '')}</textarea></label>
  </div>`;
}

export function bindMobileClientForm(form) {
  const { title, company, createProject } = form.elements;
  const submit = form.querySelector('button[type="submit"]');
  const projectPanel = form.querySelector('#client-initial-project');
  const updateName = () => {
    submit.disabled = !title.value.trim();
    if (company.type === 'hidden') company.value = title.value.trim();
  };
  title.addEventListener('input', updateName);
  updateName();
  if (createProject) {
    createProject.addEventListener('change', () => {
      projectPanel.hidden = !createProject.checked;
      projectPanel.disabled = !createProject.checked;
    });
  }
}
