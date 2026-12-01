const paths = {
  tasks: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  notes: '<path d="M7 3h7l5 5v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5"/>',
  gallery: '<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m5 18 6-6 3 3 2-2 4 4"/>',
  date: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-12 4h.01m4 0h.01m4 0h.01m-8 3h.01m4 0h.01"/>',
  priority: '<path d="M5 12h14"/>',
  urgent: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/>',
  high: '<path d="M7 19v-3m4 3v-6m4 6V9m4 10V5"/>',
  medium: '<path d="M7 19v-3m4 3v-6m4 6V9"/>',
  low: '<path d="M7 19v-3m4 3v-6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  project: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M7 6V4h5l2 2M8 11v5m4-3v3m4-5v5"/>',
  down: '<path d="m7 10 5 5 5-5"/>',
  submit: '<path d="M20 5v5a4 4 0 0 1-4 4H5m5 5-5-5 5-5"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

function option({ value, label }, selected, html) {
  return `<option value="${html(value)}"${selected === value ? ' selected' : ''}>${html(label)}</option>`;
}

function selectField(name, label, entries, selected, html) {
  const options = entries.map((entry) => option(entry, selected, html)).join('');
  return `<label class="field"><span>${label}</span><select name="${name}">${options}</select></label>`;
}

const priorityList = [
  { value: 'Urgente', label: 'Urgente', icon: 'urgent' },
  { value: 'Alta', label: 'Alta', icon: 'high' },
  { value: 'Média', label: 'Média', icon: 'medium' },
  { value: 'Baixa', label: 'Baixa', icon: 'low' },
  { value: 'Normal', label: 'Sem prioridade', shortLabel: 'Prioridade', icon: 'priority' },
];

function choiceField(name, placeholder, entries, selected, html) {
  const active = entries.find(({ value }) => value === selected) ?? entries[0];
  const label = active.shortLabel ?? active.label;
  return `<details class="mobile-composer-choice" data-composer-picker="${name}">
    <summary aria-label="${placeholder}"><span data-composer-choice-icon>${icon(active.icon)}</span><span data-composer-choice-label>${html(label)}</span></summary>
    <input name="${name}" type="hidden" value="${html(active.value)}">
    <ul class="mobile-composer-choice-popup" aria-label="${placeholder}">
      ${entries.map((entry) => `<li><button type="button" data-composer-choice="${html(entry.value)}" data-composer-icon="${entry.icon}" data-composer-label="${html(entry.shortLabel ?? entry.label)}" aria-pressed="${entry === active}">${icon(entry.icon)}<span>${html(entry.label)}</span>${icon('check')}</button></li>`).join('')}
    </ul>
  </details>`;
}

function dates(dateKey) {
  const now = new Date();
  const today = dateKey(now);
  now.setDate(now.getDate() + 1);
  return { today, tomorrow: dateKey(now) };
}

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });

function otherDateLabel(value, { today, tomorrow }) {
  if (!value || value === today || value === tomorrow) return 'Outro dia…';
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.valueOf()) ? 'Outro dia…' : shortDate.format(date);
}

function dateControls(due, dateKey, html) {
  const presets = dates(dateKey);
  const other = Boolean(due && due !== presets.today && due !== presets.tomorrow);
  return `<div class="mobile-composer-dates" role="group" aria-label="Prazo">
    <button class="mobile-composer-chip" type="button" data-composer-day="${presets.today}" aria-pressed="${due === presets.today}">${icon('date')} Hoje</button>
    <button class="mobile-composer-chip" type="button" data-composer-day="${presets.tomorrow}" aria-pressed="${due === presets.tomorrow}">${icon('date')} Amanhã</button>
    <label class="mobile-composer-custom-date${other ? ' is-selected' : ''}">${icon('date')}
      <span data-composer-date-label>${html(otherDateLabel(due, presets))}</span>
      <input name="due" type="date" max="9999-12-31" min="0001-01-01" aria-label="Escolher outro dia" value="${html(due)}">
    </label>
  </div>`;
}

function taskFields(row, { html, taskStatuses, taskStatusLabel, folders, defaultFolder }) {
  const statusOptions = taskStatuses.map((status) => ({ value: status, label: taskStatusLabel(status) }));
  const folderOptions = [{ value: '', label: 'Sem pasta' }, ...folders.map((folder) => ({ value: folder.id, label: folder.title }))];
  const expanded = Boolean(row.description || row.detailsOpen);
  return `<div id="mobile-composer-description" ${expanded ? '' : 'hidden'}>
    <textarea name="description" aria-label="Descrição da tarefa" placeholder="Descrição (opcional)" rows="3" maxlength="12000">${html(row.description ?? '')}</textarea>
  </div>
  <button class="mobile-composer-detail" type="button" data-composer-detail aria-expanded="${expanded}" aria-controls="mobile-composer-description">${icon('down')} <span>${expanded ? 'Menos detalhes' : '+ Detalhes'}</span></button>
  <details class="mobile-composer-extra" ${row.extraOpen ? 'open' : ''} ${expanded ? '' : 'hidden'}>
    <summary>Mais opções da tarefa</summary>
    <div class="mobile-composer-extra-fields">
      <label class="field"><span>Hora</span><input name="time" type="time" value="${html(row.time ?? '')}"></label>
      ${selectField('status', 'Etapa', statusOptions, row.status ?? 'Fila', html)}
      <label class="field"><span>Etiqueta</span><input name="tag" maxlength="36" value="${html(row.tag ?? '')}"></label>
      ${selectField('folder', 'Pasta', folderOptions, row.folder ?? defaultFolder, html)}
    </div>
  </details>`;
}

export function renderMobileComposer(kind, row, options) {
  const record = row ?? {};
  const { html, dateKey, priorities, projects, allowGallery } = options;
  const task = kind === 'tasks';
  const name = task ? 'tarefa' : 'nota';
  const projectOptions = [
    { value: '', label: 'Inbox (sem projeto)', shortLabel: 'Inbox', icon: 'project' },
    ...projects.map((project) => ({ value: project.id, label: project.title, icon: 'project' })),
  ];
  const priorityOptions = priorityList.filter(({ value }) => priorities.includes(value));
  const projectControl = choiceField('project', 'Projeto', projectOptions, record.project ?? '', html);
  const priorityControl = task ? choiceField('priority', 'Prioridade', priorityOptions, record.priority ?? 'Normal', html) : '';
  return `<form class="mobile-composer-form" data-composer-kind="${kind}">
    <h2 class="sr-only" id="dialog-title">${record.id ? 'Editar' : 'Nova'} ${name}</h2>
    <header class="mobile-composer-header">
      ${record.id ? `<strong class="mobile-composer-edit-title">${task ? 'Tarefa' : 'Nota'}</strong>` : `<div class="mobile-composer-modes" role="group" aria-label="Tipo de registro">
        <button type="button" data-composer-switch="tasks" aria-pressed="${task}">${icon('tasks')} Tarefa</button>
        <button type="button" data-composer-switch="notes" aria-pressed="${!task}">${icon('notes')} Nota</button>
      </div>`}
      ${allowGallery ? `<label class="mobile-composer-gallery">${icon('gallery')} Galeria<input type="file" accept="image/*" aria-label="Abrir galeria" data-composer-gallery></label>` : ''}
      <button type="button" class="mobile-composer-close" data-action="close-dialog" aria-label="Fechar">×</button>
    </header>
    <div class="mobile-composer-body">
      <input class="mobile-composer-title" name="title" aria-label="${task ? 'Título da tarefa' : 'Título da nota'}" value="${html(record.title ?? '')}" placeholder="${task ? 'O que precisa ser feito?' : 'Título da nota'}" maxlength="160" enterkeyhint="${task ? 'done' : 'next'}" ${task ? 'required' : ''} autofocus>
      ${task ? taskFields(record, options) : `<textarea name="body" aria-label="Conteúdo da nota" placeholder="Escreva livremente…" rows="6" maxlength="30000">${html(record.body ?? '')}</textarea>`}
      ${allowGallery ? imageField(record.image, html) : ''}
      <p class="error-text" id="dialog-error" role="alert" hidden></p>
    </div>
    <footer class="mobile-composer-footer">
      ${task ? dateControls(record.due ?? '', dateKey, html) : ''}
      <div class="mobile-composer-footer-actions">
        ${priorityControl}${projectControl}
        <button class="mobile-composer-save" type="submit">Salvar ${icon('submit')}</button>
      </div>
    </footer>
  </form>`;
}

function imageField(value, html) {
  const image = typeof value === 'string' && value.length <= 400_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value) ? value : '';
  return `<input type="hidden" name="image" value="${html(image)}">
    <div class="mobile-composer-image" data-composer-thumbnail ${image ? '' : 'hidden'}>
      <img ${image ? `src="${html(image)}"` : ''} alt="Imagem anexada">
      <button type="button" data-composer-remove-image aria-label="Remover imagem">×</button>
    </div>`;
}

async function prepareImage(file) {
  if (!file.type.startsWith('image/') || file.size > 16_000_000) {
    throw new Error('Escolha uma imagem de até 16 MB.');
  }
  const picture = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Não foi possível preparar esta imagem.');
    for (const size of [1200, 1000, 800]) {
      const factor = Math.min(1, size / Math.max(picture.width, picture.height));
      canvas.width = Math.max(1, Math.round(picture.width * factor));
      canvas.height = Math.max(1, Math.round(picture.height * factor));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(picture, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', .8);
      if (jpeg.startsWith('data:image/jpeg;base64,') && jpeg.length <= 400_000) return jpeg;
    }
    throw new Error('Não foi possível reduzir esta imagem. Escolha uma menor.');
  } finally {
    picture.close();
  }
}

export function bindMobileComposer(form, { dateKey, onSwitch }) {
  const title = form.elements.namedItem('title');
  const content = form.elements.namedItem('body');
  const due = form.elements.namedItem('due');
  const save = form.querySelector('button[type="submit"]');
  const details = form.querySelector('[data-composer-detail]');
  const extra = form.querySelector('.mobile-composer-extra');
  const description = form.querySelector('#mobile-composer-description');
  const gallery = form.querySelector('[data-composer-gallery]');
  const image = form.elements.namedItem('image');
  const thumbnail = form.querySelector('[data-composer-thumbnail]');
  const errorLabel = form.querySelector('#dialog-error');
  const parentDialog = form.closest('dialog');
  const presets = dates(dateKey);
  let preparingImage = false;
  const refresh = () => {
    save.disabled = preparingImage || !(title.value.trim() || content?.value.trim());
    if (!due) return;
    for (const button of form.querySelectorAll('[data-composer-day]')) {
      button.setAttribute('aria-pressed', String(button.dataset.composerDay === due.value));
    }
    form.querySelector('[data-composer-date-label]').textContent = otherDateLabel(due.value, presets);
    due.closest('label').classList.toggle('is-selected', Boolean(due.value && due.value !== presets.today && due.value !== presets.tomorrow));
  };

  const showImage = (value) => {
    image.value = value;
    const img = thumbnail.querySelector('img');
    if (value) img.src = value;
    else img.removeAttribute('src');
    thumbnail.hidden = !value;
  };

  const active = () => form.isConnected && (!parentDialog || parentDialog.open);

  form.addEventListener('input', refresh);
  form.addEventListener('change', async (event) => {
    if (event.target !== gallery || !gallery?.files.length) return refresh();
    const file = gallery.files.item(0);
    gallery.value = '';
    preparingImage = true;
    gallery.disabled = true;
    errorLabel.hidden = true;
    refresh();
    try {
      const value = await prepareImage(file);
      if (active()) showImage(value);
    } catch (error) {
      if (active()) {
        errorLabel.textContent = error.name === 'Error' ? error.message : 'Não foi possível abrir esta imagem.';
        errorLabel.hidden = false;
      }
    } finally {
      if (active()) {
        preparingImage = false;
        gallery.disabled = false;
        refresh();
      }
    }
  });

  form.addEventListener('submit', (event) => {
    if (!preparingImage) return;
    event.preventDefault();
    event.stopPropagation();
  });

  form.addEventListener('click', (event) => {
    if (event.target.closest('[data-composer-remove-image]')) {
      if (!preparingImage) {
        showImage('');
        gallery.focus({ preventScroll: true });
      }
      return;
    }
    const option = event.target.closest('[data-composer-choice]');
    if (option) {
      const picker = option.closest('.mobile-composer-choice');
      const selected = picker.querySelector('input[type="hidden"]');
      selected.value = option.dataset.composerChoice;
      picker.querySelector('[data-composer-choice-icon]').innerHTML = icon(option.dataset.composerIcon);
      picker.querySelector('[data-composer-choice-label]').textContent = option.dataset.composerLabel;
      for (const choice of picker.querySelectorAll('[data-composer-choice]')) {
        choice.setAttribute('aria-pressed', String(choice === option));
      }
      picker.open = false;
      picker.querySelector('summary').focus({ preventScroll: true });
      return;
    }

    const summary = event.target.closest('.mobile-composer-choice summary');
    for (const picker of form.querySelectorAll('.mobile-composer-choice[open]')) {
      if (picker !== summary?.parentElement) picker.open = false;
    }
    const button = event.target.closest('button');
    if (button?.hasAttribute('data-composer-switch') && button.dataset.composerSwitch !== form.dataset.composerKind) {
      const draft = Object.fromEntries(new FormData(form));
      draft.detailsOpen = details?.getAttribute('aria-expanded') === 'true';
      draft.extraOpen = extra?.open === true;
      onSwitch?.(button.dataset.composerSwitch, draft);
    } else if (button?.hasAttribute('data-composer-day')) {
      due.value = due.value === button.dataset.composerDay ? '' : button.dataset.composerDay;
      refresh();
    } else if (button === details) {
      const expanded = details.getAttribute('aria-expanded') !== 'true';
      details.setAttribute('aria-expanded', String(expanded));
      details.querySelector('span').textContent = expanded ? 'Menos detalhes' : '+ Detalhes';
      description.hidden = !expanded;
      extra.hidden = !expanded;
    }
  });

  form.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const picker = form.querySelector('.mobile-composer-choice[open]');
    if (!picker) return;
    event.preventDefault();
    picker.open = false;
    picker.querySelector('summary').focus({ preventScroll: true });
  });

  content?.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    form.requestSubmit();
  });
  refresh();
  title.focus({ preventScroll: true });
}
