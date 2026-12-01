const stepNames = ['Plano de estudo', 'Matérias e tópicos', 'Distribuição semanal'];
const budgetPresets = [5, 10, 15, 20, 30];
const planLimit = 2400;

export function studyMinutes(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours ? `${hours} h` : '', rest || !hours ? `${rest} min` : ''].filter(Boolean).join(' ');
}

export function renderStudyPlanForm(row, { html, moduleField, definition }) {
  const field = (key) => moduleField(definition.fields.find((item) => item.key === key), row);
  return `<div class="study-plan-editor">
    <ol class="study-plan-steps" aria-label="Etapas do cadastro">${stepNames.map((label) => `<li>${label}</li>`).join('')}</ol>
    <section data-study-step>
      <h3 tabindex="-1">O que você vai estudar?</h3>
      <div class="form-grid">
        <label class="field full-width"><span>Nome do estudo</span><input name="title" maxlength="160" value="${html(row?.title ?? '')}" required></label>
        ${field('subject')}${field('date')}${field('status')}${field('weeklyHours')}
        <div class="study-plan-presets full-width" role="group" aria-label="Horas disponíveis por semana">${budgetPresets.map((hours) => `<button type="button" class="button button-secondary" data-study-budget="${hours}">${hours} h</button>`).join('')}</div>
        ${field('experience')}${field('studyPeriod')}${field('studyBlock')}
      </div>
    </section>
    <section data-study-step hidden>
      <h3 tabindex="-1">Quais matérias entram no plano?</h3>
      <div class="study-plan-rows" data-study-subjects></div>
      <button type="button" class="button button-secondary" data-study-add>Adicionar matéria</button>
      <details class="study-plan-paste"><summary>Colar lista de matérias</summary>
        <label class="field"><span>Uma matéria por linha</span><textarea rows="3" maxlength="${planLimit}" data-study-pasted></textarea></label>
        <button type="button" class="button button-secondary" data-study-paste>Usar lista</button>
      </details>
    </section>
    <section data-study-step hidden>
      <h3 tabindex="-1">Quanto tempo para cada matéria?</h3>
      <dl class="study-plan-time" aria-live="polite">
        <div><dt>Disponível</dt><dd data-study-available></dd></div>
        <div><dt>Distribuído</dt><dd data-study-allocated></dd></div>
        <div><dt data-study-balance-label>Restante</dt><dd data-study-balance></dd></div>
      </dl>
      <div class="study-plan-rows" data-study-allocations></div>
      <button type="button" class="button button-secondary" data-study-distribute>Dividir tempo igualmente</button>
      ${field('details')}
    </section>
    <input type="hidden" name="subjects"><input type="hidden" name="studyPlan">
  </div>`;
}

export function bindStudyPlanForm(form, row, html) {
  const editor = form.querySelector('.study-plan-editor');
  const steps = [...editor.querySelectorAll('[data-study-step]')];
  const indicators = [...editor.querySelectorAll('.study-plan-steps li')];
  const subjectsList = editor.querySelector('[data-study-subjects]');
  const allocations = editor.querySelector('[data-study-allocations]');
  const budget = form.elements.weeklyHours;
  const footer = form.querySelector('.dialog-actions');
  const submit = footer.querySelector('button[type="submit"]');
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'button button-secondary';
  back.dataset.studyBack = '';
  back.textContent = 'Voltar';
  footer.prepend(back);
  const error = form.querySelector('#dialog-error');
  const blank = (name = '') => ({ name, topics: '', minutes: 0 });
  let subjects = row?.studyPlan?.map((item) => ({ ...item })) ?? (row?.subjects || '').split(/\r?\n/).map((name) => name.trim()).filter(Boolean).map(blank);
  if (!subjects.length) subjects.push(blank());
  let step = 0;
  form.noValidate = true;

  const roster = () => subjects.filter(({ name }) => name.trim());
  const available = () => (Number(budget.value) || 0) * 60;
  const total = () => roster().reduce((sum, item) => sum + item.minutes, 0);
  const fail = (message) => { error.textContent = message; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); };
  const renderSubjects = () => {
    subjectsList.innerHTML = subjects.map(({ name, topics }, index) => `<div class="study-plan-subject">
      <label class="field"><span>Matéria ${index + 1}</span><input maxlength="${planLimit}" data-study-name="${index}" value="${html(name)}"></label>
      <button type="button" class="button button-secondary" data-study-remove="${index}" aria-label="Remover matéria ${index + 1}">Remover</button>
      <label class="field full-width"><span>Tópicos (opcional)</span><textarea rows="2" maxlength="1200" data-study-topics="${index}">${html(topics)}</textarea></label>
    </div>`).join('');
  };
  const updateBalance = () => {
    const allocated = total();
    const remaining = available() - allocated;
    editor.querySelector('[data-study-available]').textContent = studyMinutes(available());
    editor.querySelector('[data-study-allocated]').textContent = studyMinutes(allocated);
    editor.querySelector('[data-study-balance-label]').textContent = remaining < 0 ? 'Acima do disponível' : 'Restante';
    editor.querySelector('[data-study-balance]').textContent = studyMinutes(Math.abs(remaining));
  };
  const renderAllocations = () => {
    allocations.innerHTML = subjects.map(({ name, minutes }, index) => name.trim() ? `<label class="field">
      <span>${html(name.trim())} (h/semana)</span><input type="number" min="0" max="168" step="any" inputmode="decimal" data-study-hours="${index}" value="${minutes ? (minutes / 60).toFixed(2).replace(/\.?0+$/, '') : ''}">
    </label>` : '').join('') || '<p>Nenhuma matéria adicionada. Volte uma etapa para incluir matérias.</p>';
    editor.querySelector('[data-study-distribute]').disabled = !roster().length || !available();
    updateBalance();
  };
  const show = (index, focus = true) => {
    step = index;
    for (const [position, element] of steps.entries()) {
      element.hidden = position !== step;
      if (position === step) indicators[position].setAttribute('aria-current', 'step');
      else indicators[position].removeAttribute('aria-current');
    }
    back.hidden = step === 0;
    submit.textContent = step === steps.length - 1 ? 'Salvar estudo' : 'Continuar';
    error.hidden = true;
    if (step === 2) renderAllocations();
    if (focus) steps[step].querySelector('h3').focus();
  };
  renderSubjects();
  show(0, false);
  back.addEventListener('click', () => show(step - 1));

  editor.addEventListener('input', ({ target }) => {
    const { studyName, studyTopics, studyHours } = target.dataset;
    if (studyName !== undefined) subjects[Number(studyName)].name = target.value;
    if (studyTopics !== undefined) subjects[Number(studyTopics)].topics = target.value;
    if (studyHours !== undefined && target.validity.valid) {
      subjects[Number(studyHours)].minutes = Math.round((Number(target.value) || 0) * 60);
      updateBalance();
    }
    error.hidden = true;
  });
  editor.addEventListener('click', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { studyBudget, studyRemove, studyAdd, studyPaste, studyDistribute } = button.dataset;
    if (studyBudget !== undefined) budget.value = studyBudget;
    if (studyRemove !== undefined) {
      const index = Number(studyRemove);
      subjects.splice(index, 1);
      if (!subjects.length) subjects.push(blank());
      renderSubjects();
      subjectsList.querySelector(`[data-study-name="${Math.min(index, subjects.length - 1)}"]`).focus();
    }
    if (studyAdd !== undefined) {
      subjects.push(blank());
      renderSubjects();
      subjectsList.querySelector('[data-study-name="' + (subjects.length - 1) + '"]').focus();
    }
    if (studyPaste !== undefined) {
      const input = editor.querySelector('[data-study-pasted]');
      const incoming = input.value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
      if (!incoming.length) return input.focus();
      const names = new Set(roster().map(({ name }) => name.trim()));
      for (const name of incoming) names.add(name);
      if ([...names].join('\n').length > planLimit) return fail('A lista de matérias passou do limite de 2.400 caracteres.');
      subjects = subjects.filter(({ name, topics }) => name.trim() || topics.trim());
      const existing = new Set(roster().map(({ name }) => name.trim()));
      subjects.push(...[...names].filter((name) => !existing.has(name)).map(blank));
      input.value = '';
      renderSubjects();
      subjectsList.querySelector('input').focus();
    }
    if (studyDistribute !== undefined) {
      const items = roster();
      const slice = Math.floor(available() / items.length);
      const remainder = available() % items.length;
      items.forEach((item, index) => { item.minutes = slice + Number(index < remainder); });
      renderAllocations();
    }
  });
  form.addEventListener('submit', (event) => {
    form.elements.title.setCustomValidity(form.elements.title.value.trim() ? '' : 'Informe o nome do estudo.');
    const invalid = [...steps[step].querySelectorAll('input, select, textarea')].find((input) => !input.checkValidity());
    const plan = roster().map(({ name, topics, minutes }) => ({ name: name.trim(), topics: topics.trim(), minutes }));
    const subjectNames = plan.map(({ name }) => name).join('\n');
    const missingName = step === 1 && subjects.some(({ name, topics }) => !name.trim() && topics.trim());
    const oversized = step === 1 && subjectNames.length > planLimit;
    const overBudget = step === 2 && total() > available();
    if (invalid || missingName || oversized || overBudget || step < 2) {
      event.preventDefault();
      event.stopPropagation();
      if (invalid) return invalid.reportValidity();
      if (missingName) return fail('Informe o nome das matérias que já têm tópicos.');
      if (oversized) return fail('A lista de matérias passou do limite de 2.400 caracteres.');
      if (overBudget) return fail('Reduza as horas das matérias ou aumente o tempo disponível na primeira etapa.');
      return show(step + 1);
    }
    form.elements.subjects.value = subjectNames;
    form.elements.studyPlan.value = JSON.stringify(plan);
  });
}
