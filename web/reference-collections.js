import { collections, homeWeekdays, sleepDuration, sleepMinutes } from './modules.js';
import { renderAndroidReminderNotice } from './android-reminders.js';
import { trainingVolume } from './reference-insights.js';
import { renderTrainingAnalysis } from './training-analysis.js';
import { renderNewsFeedSurface } from './news-feed.js';
import { renderCheckIn } from './reference-home.js';
import { studyMinutes } from './study-plan-form.js';
import { mealsPlannedFor, renderMealList } from './meal-plan.js';
import { formatIslandClock, workoutElapsedSeconds } from './dynamic-island.js';

const projectCategories = ['Pessoal', 'Acadêmico', 'Profissional', 'Freelance'];

const layouts = {
  projects: {
    icon: 'projects',
    action: 'Novo projeto',
    empty: ['Nenhum projeto criado', 'Use um projeto para reunir tarefas, notas e arquivos da mesma entrega.'],
    filters: ['category', projectCategories],
    display: 'grid',
  },
  work: {
    icon: 'work', action: 'Registrar atividade',
    empty: ['Nenhuma atividade registrada', 'Registre o tempo dedicado e vincule a atividade a um projeto.'],
  },
  reminders: {
    icon: 'reminders', action: 'Novo lembrete',
    empty: ['Nenhum lembrete ainda', 'Crie o primeiro para lembrar de beber água, pagar uma conta ou ligar para alguém.'],
    filters: ['status', ['Pendente', 'Feito']],
  },
  goals: {
    icon: 'goals', action: 'Nova meta',
    empty: ['Nenhuma meta cadastrada', 'Defina um objetivo e atualize o progresso conforme for avançando.'],
    filters: ['status', ['Ativas', 'Concluídas']],
    display: 'grid',
  },
  home: {
    icon: 'home', action: 'Nova tarefa da casa',
    empty: ['Organize as tarefas da casa', 'Registre a próxima compra, manutenção ou atividade da sua rotina.'],
    filters: ['category', ['Compras', 'Manutenção', 'Rotina']],
    display: 'grid',
  },
  baby: {
    icon: 'baby', action: 'Novo registro',
    empty: ['Nenhum registro do bebê', 'Registre a próxima mamada, troca, soneca ou outro evento.'],
    filters: ['category', ['Mamada', 'Alimentação', 'Sono', 'Troca', 'Marco']],
  },
  health: {
    icon: 'health', action: 'Novo registro',
    empty: ['Nenhum registro de saúde', 'Registre uma medida, um cuidado ou uma atividade da sua rotina.'],
  },
  training: {
    icon: 'training', action: 'Novo treino',
    empty: ['Nenhum treino registrado', 'Anote o que fez e registre o tempo, as séries ou as cargas.'],
  },
  studies: {
    icon: 'studies', action: 'Novo estudo',
    empty: ['O que você vai estudar?', 'Registre um assunto e indique quando quer voltar a ele.'],
    filters: ['status', ['A estudar', 'Estudando', 'Revisado']],
    display: 'grid',
  },
  reading: {
    icon: 'reading', action: 'Cadastrar livro',
    empty: ['Sua estante está vazia', 'Adicione um livro para acompanhar a leitura e guardar suas anotações.'],
    filters: ['status', ['Quero ler', 'Lendo', 'Lido']],
    display: 'grid',
  },
  media: {
    icon: 'media', action: 'Adicionar título',
    empty: ['Nenhum título na lista', 'Salve um filme, uma série ou um documentário que você quer assistir.'],
    filters: ['status', ['Quero assistir', 'Assistindo', 'Concluído']],
    display: 'grid',
  },
  diary: {
    icon: 'diary', action: 'Escrever',
    empty: ['Seu diário está em branco', 'Escreva a primeira entrada quando quiser registrar como foi seu dia.'],
    filters: ['category', ['Escrita livre', 'Devocional', 'Oração / carta para Jesus', 'Carta para o futuro', 'Gratidão']],
  },
  news: {
    icon: 'news', action: 'Guardar artigo',
    empty: ['Nenhum artigo salvo', 'Guarde um endereço ou anote um artigo para ler depois.'],
    filters: ['status', ['Para ler', 'Lido']],
    display: 'grid',
  },
  clients: {
    icon: 'clients', action: 'Novo cliente',
    empty: ['Nenhum cliente cadastrado', 'Adicione um contato para organizar seus projetos e cobranças.'],
  },
  invoices: {
    icon: 'invoices', action: 'Nova cobrança',
    empty: ['Nenhuma cobrança cadastrada', 'Registre uma cobrança para acompanhar o vencimento e o recebimento.'],
    filters: ['status', ['Em aberto', 'Pago', 'Cancelado']],
  },
  files: {
    icon: 'files', action: 'Adicionar referência',
    empty: ['Nenhuma referência de arquivo', 'Acrescente o caminho ou o endereço de um documento.'],
  },
};

const iconPaths = {
  projects: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M7 7V5a1 1 0 0 1 1-1h4l3 3m-12 5h18"/>',
  projectSearch: '<path d="M12 20H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5l3 3h5a2 2 0 0 1 2 2v1"/><circle cx="16" cy="16" r="3.5"/><path d="m19 19 2 2"/>',
  work: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18m-11 0v3h4v-3"/>',
  reminders: '<path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9m-8 12h4M4.5 4A9.5 9.5 0 0 0 2 10m17.5-6a9.5 9.5 0 0 1 2.5 6"/>',
  mute: '<path d="M18 8a6 6 0 0 0-7-6m7 6 1 5M6 7c0 6-2 8-2 10h13m-7 3h4M3 3l18 18"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  home: '<path d="m3 10 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  baby: '<circle cx="12" cy="12" r="8"/><path d="M12 4c-2 1-2 4 .5 4M9 14c1.5 2 4.5 2 6 0m-6-3h.01m6 0h.01"/>',
  health: '<path d="M4 13H8l2-4 2 6 2-3h6M12 20 4.8 12.8A5 5 0 1 1 12 6a5 5 0 1 1 7.2 6.8Z"/>',
  training: '<path d="M4 9v6m3-8v10m10-10v10m3-8v6M7 12h10"/>',
  mobility: '<circle cx="12" cy="4.5" r="1.75"/><path d="M5 9.5 12 8l7 1.5M12 8v5.5m0 0L8.5 21m3.5-7.5 3.5 7.5"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z"/>',
  studies: '<path d="m2 9 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/>',
  reading: '<path d="M12 7c-2-3-6-3-9-2v14c4-1 7-1 9 1 2-2 5-2 9-1V5c-3-1-7-1-9 2zm0 0v13"/>',
  media: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  diary: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 3v18m3-13h5m-5 4h4"/>',
  news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  clients: '<circle cx="10" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m2 8v-1a4 4 0 0 0-2-3.5"/>',
  invoices: '<path d="M5 3h14v18l-4-2-3 2-3-2-4 2V3zm4 5h6m-6 4h6m-6 4h3"/>',
  files: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10Zm0 0v7h7m-12 4h8m-8 3h5"/>',
  notes: '<path d="M4 4h16v11l-5 5H4zm11 16v-5h5M8 9h8m-8 4h4"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]}</svg>`;
}

function addButton(id, label, category = '', date = '') {
  return `<button type="button" class="button button-primary collection-action" data-action="add" data-collection="${id}"${category ? ` data-value="${category}"` : ''}${date ? ` data-date="${date}"` : ''}><span aria-hidden="true">+</span> ${label}</button>`;
}

function segmented({ name, label, items, selected, group = '' }, html) {
  return `<div class="collection-controls ${group}" role="group" aria-label="${label}">${items.map(({ value, text, suffix, symbol }) => `
    <button type="button" class="collection-choice" data-collection-control="${name}" data-value="${html(value)}" aria-pressed="${value === selected}">
      ${symbol ? icon(symbol) : ''}<span>${html(text)}</span>${suffix !== undefined ? `<small>${suffix}</small>` : ''}
    </button>`).join('')}</div>`;
}

function header({ label, description, symbol, actions }) {
  return `<header class="collection-header">
    <div class="collection-title">${symbol ? `<div class="collection-icon">${icon(symbol)}</div>` : ''}
      <div><h1>${label}</h1><p>${description}</p></div>
    </div>
    <div class="collection-actions">${actions}</div>
  </header>`;
}

function emptyBlock({ title, description, symbol, action = '' }) {
  return `<div class="collection-empty">
    <div class="collection-empty-icon">${icon(symbol)}</div>
    <h2>${title}</h2><p>${description}</p>${action}
  </div>`;
}

function displaySwitch(selected, html) {
  return segmented({
    name: 'display', label: 'Forma de exibição', selected, group: 'collection-segmented',
    items: [{ value: 'grid', text: 'Grade', symbol: 'grid' }, { value: 'list', text: 'Lista', symbol: 'list' }],
  }, html);
}

function rowFilters(choices, rows, selected, rowValue, html) {
  const all = { value: '', text: 'Todos', suffix: rows.length };
  const items = choices.map((value) => ({
    value, text: value, suffix: rows.filter((row) => rowValue(row) === value).length,
  }));
  return segmented({ name: 'filter', label: 'Filtrar registros', items: [all, ...items], selected }, html);
}

function counters(id, rows, { money, today }) {
  if (id === 'invoices') {
    const total = (predicate) => money(rows.filter(predicate).reduce((sum, row) => sum + row.cents, 0));
    return [
      ['A receber', total((row) => row.status === 'Em aberto')],
      ['Em atraso', total((row) => row.status === 'Em aberto' && row.date && row.date < today)],
      ['Recebido', total((row) => row.status === 'Pago')],
    ];
  }
  if (id === 'studies') {
    if (!rows.length) return [];
    return [
      ['A estudar', rows.filter((row) => row.status === 'A estudar').length],
      ['Em estudo', rows.filter((row) => row.status === 'Estudando').length],
      ['Revisados', rows.filter((row) => row.status === 'Revisado').length],
    ];
  }
  if (id === 'reading') {
    if (!rows.length) return [];
    return [
      ['Em leitura', rows.filter((row) => row.status === 'Lendo').length],
      ['Páginas lidas', rows.reduce((sum, row) => sum + row.value, 0)],
      ['Livros lidos', rows.filter((row) => row.status === 'Lido').length],
    ];
  }
  if (id === 'media') {
    const year = today.slice(0, 4);
    const yearCompleted = rows.filter((row) => row.status === 'Concluído' && row.completedDate?.slice(0, 4) === year);
    const undated = rows.filter((row) => row.status === 'Concluído' && !row.completedDate).length;
    return [
      [`Filmes concluídos em ${year}`, yearCompleted.filter((row) => row.category === 'Filme').length],
      [`Séries concluídas em ${year}`, yearCompleted.filter((row) => row.category === 'Série').length],
      ['Assistindo agora', rows.filter((row) => row.status === 'Assistindo').length],
      ['Quero assistir', rows.filter((row) => row.status === 'Quero assistir').length],
      ...(undated ? [['Conclusões sem data', undated]] : []),
    ];
  }
  return [];
}

function countCards(values, html) {
  if (!values.length) return '';
  return `<dl class="collection-summary">${values.map(([label, value]) => `
    <div><dt>${label}</dt><dd>${html(value)}</dd></div>`).join('')}</dl>`;
}

function viewLink(label, view) {
  return `<button type="button" class="button button-secondary" data-view="${view}">${label}</button>`;
}

function relatedRows(collection, rows, html, detail) {
  return `<ul class="collection-mini-list">${rows.slice(0, 6).map((row) => `
    <li><button type="button" data-action="edit" data-collection="${collection}" data-id="${html(row.id)}">${html(row.title)}</button><span>${html(detail(row))}</span></li>`).join('')}</ul>`;
}

function dateText(date) {
  return date ? date.split('-').reverse().join('/') : 'Sem data';
}

function goalProgress(row) {
  return row.target > 0 ? Math.min(100, Math.round(100 * row.value / row.target)) : 0;
}

function goalStatus(row) {
  return row.target > 0 && row.value >= row.target ? 'Concluídas' : 'Ativas';
}

const goalDueFormat = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function goalCard(row, { html, actions, today, linkedHabits }) {
  const progress = goalProgress(row);
  const unit = row.unit ? ` ${html(row.unit)}` : '';
  const count = row.value.toLocaleString('pt-BR');
  const value = row.target === 100 && row.unit === '%' ? `${count}% registrado`
    : row.target > 0 ? `${count} de ${row.target.toLocaleString('pt-BR')}${unit}`
      : row.value > 0 || unit ? `${count}${unit}` : '';
  const deadline = row.date ? (Date.parse(row.date) - Date.parse(today)) / 86400000 : null;
  const timing = deadline === null || goalStatus(row) === 'Concluídas' ? ''
    : deadline === 0 ? 'Vence hoje'
      : deadline < 0 ? 'Prazo vencido' : `${deadline} ${deadline === 1 ? 'dia restante' : 'dias restantes'}`;
  return `<li class="collection-goal" data-accent-color="${html(row.color ?? '')}">
    ${row.area || row.date ? `<div class="collection-goal-heading">
      ${row.area ? `<span class="collection-goal-area">${html(row.area)}</span>` : ''}
      ${row.date ? `<time datetime="${html(row.date)}" title="${dateText(row.date)}">Até ${goalDueFormat.format(Date.parse(row.date))}</time>` : ''}
    </div>` : ''}
    <div class="collection-goal-main">
      <div class="collection-progress" role="img" aria-label="${progress}% da meta atingida">
        <svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="20"/><circle cx="23" cy="23" r="20" pathLength="100" stroke-dasharray="${progress} 100" transform="rotate(-90 23 23)"/></svg>
        <span aria-hidden="true">${progress}%</span>
      </div>
      <div>
        <h2>${html(row.title)}</h2>
        ${row.metric ? `<p>${html(row.metric)}</p>` : ''}
        ${value ? `<p>${value}</p>` : ''}
      </div>
    </div>
    ${row.details ? `<p class="module-details">${html(row.details)}</p>` : ''}
    <div class="collection-goal-footer">
      <span>${linkedHabits} ${linkedHabits === 1 ? 'hábito vinculado' : 'hábitos vinculados'}</span>
      ${timing ? `<span>${timing}</span>` : ''}
    </div>
    ${actions('goals', row)}
  </li>`;
}

function recordTable(id, rows, { state, html, money, today, actions }) {
  const clients = id === 'clients';
  const heading = clients ? ['Nome', 'Empresa', 'Contato', 'Estado'] : ['Cobrança', 'Cliente', 'Projeto', 'Vencimento', 'Valor', 'Estado'];
  const clientNames = new Map(state.clients.map((row) => [row.id, row.title]));
  const projectNames = new Map(state.projects.map((row) => [row.id, row.title]));
  const linkedToClient = new Map();
  if (clients) {
    for (const item of [...state.projects, ...state.invoices]) {
      if (!item.client) continue;
      const titles = linkedToClient.get(item.client) ?? [];
      titles.push(item.title);
      linkedToClient.set(item.client, titles);
    }
  }
  return `<div class="collection-table-wrap" tabindex="0" role="region" aria-label="${collections[id].label}">
    <table class="collection-table">
      <thead><tr>${heading.map((label) => `<th scope="col">${label}</th>`).join('')}<th scope="col">Ações</th></tr></thead>
      <tbody>${rows.map((row) => {
        const status = !clients && row.status === 'Em aberto' && row.date && row.date < today ? 'Vencida' : row.status;
        const details = row.details ? `<small>${html(row.details)}</small>` : '';
        const linked = linkedToClient.get(row.id);
        const linkedText = linked?.length ? `<small>Vinculados · ${linked.map(html).join(', ')}</small>` : '';
        const contacts = [row.email, row.phone].filter(Boolean).map(html);
        const project = projectNames.get(row.project);
        const cells = clients
          ? [html(row.company || '—'), contacts.length ? contacts.join('<br>') : '—']
          : [html(clientNames.get(row.client) || '—'), html(project || '—'), dateText(row.date), html(money(row.cents))];
        return `<tr><th scope="row"><strong>${html(row.title)}</strong>${details}${linkedText}</th>
          ${cells.map((cell, index) => `<td data-label="${heading[index + 1]}"${cell === '—' ? ' data-empty' : ''}>${cell}</td>`).join('')}
          <td data-label="Estado"><span class="collection-state"${status === 'Vencida' ? ' data-overdue' : ''}>${html(status)}</span></td><td class="collection-table-actions">${actions(id, row)}</td>
        </tr>`;
      }).join('')}</tbody>
    </table>
  </div>`;
}

function recordList(id, rows, display, moduleRecord) {
  return `<ul class="record-list collection-records" data-display="${display === 'grid' ? 'grid' : 'list'}">${rows.map((row) => moduleRecord(id, row)).join('')}</ul>`;
}

function readingShelf(rows, display, moduleRecord) {
  const reading = rows.filter((row) => row.status === 'Lendo');
  const shelf = rows.filter((row) => row.status !== 'Lendo');
  return `<div class="collection-library">
    ${reading.length ? `<section><h2>Em leitura</h2>${recordList('reading', reading, display, moduleRecord)}</section>` : ''}
    ${shelf.length ? `<section><h2>Estante</h2>${recordList('reading', shelf, display, moduleRecord)}</section>` : ''}
  </div>`;
}

function tabs(values, selected, label, html) {
  return segmented({ name: 'tab', label, selected, items: values.map(([value, text]) => ({ value, text })), group: 'collection-segmented' }, html);
}

function weekMonday(today) {
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date;
}

function latestFirst(rows) {
  return rows.slice().sort((left, right) => (right.date || '').localeCompare(left.date || ''));
}

function studiesTab(value, label) {
  return `<button type="button" class="button button-secondary" data-collection-control="tab" data-value="${value}">${label}</button>`;
}

function studyRecord(row, html, actions) {
  const subjects = row.studyPlan ?? (row.subjects || '').split(/\r?\n/).map((name) => name.trim()).filter(Boolean).map((name) => ({ name }));
  const assigned = row.studyPlan?.reduce((sum, item) => sum + item.minutes, 0) ?? 0;
  const meta = [row.subject, row.status, row.date ? `Data-alvo ${dateText(row.date)}` : '', row.weeklyHours ? `${row.weeklyHours} h por semana` : '', row.studyPeriod, row.studyBlock];
  return `<li class="record module-record"><div class="record-copy"><strong class="record-title">${html(row.title)}</strong>
    <span class="record-meta">${meta.filter(Boolean).map(html).join(' · ')}</span>
    ${subjects.length ? `<details class="collection-study-subjects"><summary>Matérias (${subjects.length})</summary>
      ${assigned ? `<p>${studyMinutes(assigned)} distribuídos na semana</p>` : ''}
      <ul>${subjects.map(({ name, topics, minutes }) => `<li>${html(name)}${minutes ? ` · ${studyMinutes(minutes)}` : ''}${topics ? `<p class="module-details">${html(topics)}</p>` : ''}</li>`).join('')}</ul></details>` : ''}
    ${row.details ? `<p class="module-details">${html(row.details)}</p>` : ''}
  </div>${actions('studies', row)}</li>`;
}

function flashcardView({ state, html, today, controls, actions }) {
  const rows = state.studyCards;
  const topics = new Map(state.studies.map((row) => [row.id, row.title]));
  const due = rows.filter((row) => !row.date || row.date <= today).sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const active = due.find((row) => row.id === controls.card) ?? due[0];
  const create = addButton('studyCards', 'Criar flashcard');
  const queue = active ? `<section class="collection-subpanel collection-flashcard" aria-labelledby="flashcard-heading">
    <div class="collection-subheading"><h2 id="flashcard-heading">Revisão de hoje</h2><span>${due.length} ${due.length === 1 ? 'cartão pendente' : 'cartões pendentes'}</span></div>
    ${topics.has(active.topic) ? `<p>${html(topics.get(active.topic))}</p>` : ''}
    <h3>${html(active.title)}</h3>
    <details><summary>Mostrar resposta</summary>
      <p class="module-details">${html(active.details)}</p>
      <div class="collection-flashcard-rating" role="group" aria-label="Quando revisar este cartão">
        <button type="button" class="button button-secondary" data-action="study-card-review" data-id="${html(active.id)}" data-value="1">Revisar amanhã</button>
        <button type="button" class="button button-primary" data-action="study-card-review" data-id="${html(active.id)}" data-value="3">Revisar em 3 dias</button>
      </div>
    </details>
  </section>` : emptyBlock({ title: rows.length ? 'Revisão em dia' : 'Nenhum flashcard criado',
    description: rows.length ? 'Nenhum cartão está programado para hoje.' : 'Crie um cartão com pergunta e resposta para praticar a partir dos seus estudos.',
    symbol: 'studies', action: rows.length ? '' : create });
  const records = rows.length ? `<section class="collection-subpanel collection-flashcard-library">
    <div class="collection-subheading"><h2>Meus flashcards</h2></div>
    <ul class="record-list collection-records" data-display="list">${rows.map((row) => {
      const topic = topics.get(row.topic);
      const dueNow = !row.date || row.date <= today;
      return `<li class="record module-record"><div class="record-copy"><strong class="record-title">${html(row.title)}</strong>
        <span class="record-meta">${topic ? `${html(topic)} · ` : ''}${dueNow ? 'Pendente' : `Próxima revisão: ${html(dateText(row.date))}`}</span>
      </div><div class="collection-life-record-actions">
        ${dueNow && row !== active ? `<button type="button" class="button button-secondary" data-collection-control="card" data-value="${html(row.id)}">Revisar</button>` : ''}
        ${actions('studyCards', row)}
      </div></li>`;
    }).join('')}</ul>
  </section>` : '';
  return `<div class="collection-module" data-module="studies">
    ${header({ label: 'Flashcards', description: 'Pratique suas respostas e agende a próxima revisão.', symbol: 'studies', actions: studiesTab('topics', 'Voltar aos estudos') + create })}
    ${queue}${records}
  </div>`;
}

function homeView({ state, html, controls, actions }) {
  const layout = layouts.home;
  const categories = layout.filters[1];
  const filter = categories.includes(controls.filter) ? controls.filter : '';
  const display = controls.display === 'list' ? 'list' : layout.display;
  const rows = state.home;
  const byRoom = new Map();
  for (const row of rows) {
    if (filter && row.category !== filter) continue;
    const room = row.room || 'Sem cômodo';
    const tasks = byRoom.get(room) ?? [];
    tasks.push(row);
    byRoom.set(room, tasks);
  }
  const create = addButton('home', layout.action, filter);
  const routine = `<button type="button" class="button button-secondary" data-action="home-routine">Usar uma rotina pronta</button>`;
  const byRoomContent = [...byRoom].sort(([roomA], [roomB]) => roomA.localeCompare(roomB, 'pt-BR')).map(([room, tasks]) => {
    const orderedTasks = tasks.slice().sort((a, b) => Number(a.status === 'Feito') - Number(b.status === 'Feito') || (a.date || '9999').localeCompare(b.date || '9999'));
    return `<section class="collection-subpanel"><div class="collection-subheading"><h2>${html(room)}</h2>
      <span>${tasks.filter((row) => row.status === 'Pendente').length} pendentes</span></div>
      <ul class="record-list collection-records" data-display="${display}">${orderedTasks.map((row) => {
        let repeat = row.repeat && row.repeat !== 'Nunca' ? row.repeat : '';
        if (row.repeat === 'Semanal' && row.weekdays?.length) {
          repeat = homeWeekdays.filter(([day]) => row.weekdays.includes(day)).map(([, label]) => label).join(', ');
        }
        if (row.repeat === 'Mensal' && row.monthDay) repeat = `Mensal, dia ${row.monthDay}`;
        const completeLabel = row.status === 'Feito' ? 'Reabrir' : 'Marcar como feita';
        const category = html(row.category);
        return `<li class="record module-record"><div class="record-copy"><strong class="record-title">${html(row.title)}</strong>
          <span class="record-meta">${[category, html(row.status), row.date ? html(dateText(row.date)) : '', html(repeat)].filter(Boolean).join(' · ')}</span>
          ${row.details ? `<p class="module-details">${html(row.details)}</p>` : ''}
        </div><div class="collection-life-record-actions">
          <button type="button" class="button button-secondary" data-action="home-complete" data-id="${html(row.id)}">${completeLabel}</button>
          ${actions('home', row)}
        </div></li>`;
      }).join('')}</ul></section>`;
  }).join('');
  const content = byRoomContent ? `<div class="collection-home-rooms">${byRoomContent}</div>`
    : emptyBlock({ title: rows.length ? 'Nenhuma tarefa neste filtro' : layout.empty[0],
      description: rows.length ? 'Cadastre uma tarefa nesta categoria ou escolha outro filtro.' : layout.empty[1],
      symbol: 'home', action: rows.length ? create : routine });
  return `<div class="collection-module" data-module="home">
    ${header({ label: 'Lar', description: collections.home.description, symbol: 'home', actions: routine + create })}
    <div class="collection-toolbar">${rowFilters(categories, rows, filter, (row) => row.category, html)}${rows.length ? displaySwitch(display, html) : ''}</div>
    ${content}
  </div>`;
}

function sleepSummary(rows, today, html) {
  const start = new Date(today + 'T12:00:00Z');
  start.setUTCDate(start.getUTCDate() - 6);
  const firstDay = start.toISOString().slice(0, 10);
  const recorded = rows.filter((row) => row.sleep && row.date <= today);
  const recent = recorded.filter((row) => row.date >= firstDay);
  const readDuration = ({ sleep }) => sleepMinutes(sleep.bedtime, sleep.wakeTime);
  const average = recent.length ? Math.round(recent.reduce((sum, row) => sum + readDuration(row), 0) / recent.length) : 0;
  return countCards([
    ['Duração média · últimos 7 dias', average ? sleepDuration(average) : '—'],
    ['Registros com horários · últimos 7 dias', recent.length],
    ['Última duração registrada', recorded.length ? sleepDuration(readDuration(recorded[0])) : '—'],
  ], html);
}

function healthView({ state, html, today, moduleRecord, controls }) {
  const sections = [['Medida', 'Medidas', 'Registrar medida'], ['Sono', 'Sono', 'Registrar sono'], ['Hidratação', 'Água', 'Registrar água'], ['Cuidado', 'Cuidados', 'Registrar cuidado'], ['Consulta', 'Consultas', 'Registrar consulta'], ['Alimentação', 'Alimentação', 'Registrar refeição']];
  const categories = [['today', 'Hoje'], ...sections.map(([category, label]) => [category, label]), ['diary', 'Diário'], ['history', 'Histórico']];
  const tab = categories.some(([value]) => value === controls.tab) ? controls.tab : 'today';
  const candidate = controls.day || today;
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(candidate) && !Number.isNaN(Date.parse(candidate)) && candidate >= '0001-01-01';
  const day = isDay && candidate <= today ? candidate : today;
  const adjacentDay = (offset) => {
    const result = new Date(day + 'T12:00:00Z');
    result.setUTCDate(result.getUTCDate() + offset);
    return result.toISOString().slice(0, 10);
  };
  const activeSection = sections.find(([category]) => category === tab);
  const action = tab === 'diary' ? addButton('diary', 'Nova entrada') : addButton('health', activeSection?.[2] || layouts.health.action, activeSection?.[0], tab === 'today' ? day : '');
  const rows = latestFirst(state.health);
  const dayRows = rows.filter((row) => row.date === day);
  const diaryRows = latestFirst(state.diary);
  const panel = (label, items, id, description, add) => `<section class="collection-subpanel"><div class="collection-subheading"><h2>${label}</h2>${add}</div>
    ${items.length ? `<ul class="record-list collection-records">${items.map((row) => moduleRecord(id, row)).join('')}</ul>` : `<p>${description}</p>`}
  </section>`;
  let content;
  if (tab === 'today') {
    const dayLabel = day === today ? 'Hoje' : dateText(day);
    const currentDayButton = day !== today ? `<button type="button" class="button button-secondary" data-collection-control="day" data-value="${today}">Voltar a hoje</button>` : '';
    const dateControls = `<div class="collection-health-date" aria-label="Data dos registros">
      <button type="button" class="button button-secondary" data-collection-control="day" data-value="${adjacentDay(-1)}" aria-label="Dia anterior"${day === '0001-01-01' ? ' disabled' : ''}>‹</button>
      <strong aria-live="polite" tabindex="-1">${html(dayLabel)}</strong>
      <button type="button" class="button button-secondary" data-collection-control="day" data-value="${adjacentDay(1)}" aria-label="Dia seguinte"${day >= today ? ' disabled' : ''}>›</button>
      ${currentDayButton}
    </div>`;
    const getRows = (category) => dayRows.filter((row) => row.category === category);
    const checkIn = diaryRows.find((row) => row.id === 'checkin-' + day);
    const gratitude = diaryRows.find((row) => row.id === 'gratitude-' + day);
    const mealChecks = renderMealList({ plans: state.mealPlans, records: rows, day, html });
    const mealPlan = mealChecks ? `<section class="collection-subpanel"><div class="collection-subheading"><h2>Refeições planejadas</h2>
      <button class="button button-secondary" type="button" data-action="open-meal-plan">Gerenciar plano</button></div>${mealChecks}</section>` : '';
    content = `${dateControls}<div class="collection-health-grid">
      <section class="collection-subpanel collection-health-checkin" aria-labelledby="health-checkin-heading"><div class="collection-subheading"><h2 id="health-checkin-heading">Como você está</h2></div>
        ${renderCheckIn(checkIn, html, { day, gratitude })}
      </section>${mealPlan}${sections.map(([category, label, create]) =>
      panel(label, getRows(category), 'health', 'Nenhum registro neste dia.', addButton('health', create, category, day))).join('')}
      ${panel('Diário', diaryRows.filter((row) => row.date === day), 'diary', 'Nenhuma entrada neste dia.', addButton('diary', 'Escrever', '', day))}</div>`;
  } else {
    const diary = tab === 'diary';
    const items = diary ? diaryRows : tab === 'history' ? rows : rows.filter((row) => row.category === tab);
    content = items.length ? recordList(diary ? 'diary' : 'health', items, 'list', moduleRecord)
      : emptyBlock({ title: diary ? 'Nenhuma entrada no diário' : 'Sem registros nesta área', description: diary ? 'Escreva uma entrada para guardar como foi o dia.' : 'Use o botão de novo registro para acompanhar essa parte da sua rotina.', symbol: diary ? 'diary' : 'health', action });
    if (tab === 'Sono') content = sleepSummary(items, today, html) + `<h2 class="collection-inline-title">Histórico de sono</h2>${content}`;
    if (tab === 'Alimentação') {
      const plans = mealsPlannedFor(state.mealPlans, '9999-12-31');
      content = panel('Plano de refeições', plans, 'mealPlans', 'Planeje as refeições para repetir a cada dia e marque quando registrar no Início.',
        addButton('mealPlans', 'Nova refeição planejada')) + `<h2 class="collection-inline-title">Histórico de refeições</h2>${content}`;
    }
  }
  return `<div class="collection-module" data-module="health">
    ${header({ label: 'Saúde', description: 'Acompanhe sono, hidratação, cuidados e consultas no mesmo lugar.', symbol: 'health', actions: action })}
    <div class="collection-toolbar">${tabs(categories, tab, 'Seções de saúde', html)}</div>
    ${content}
  </div>`;
}

function trainingWeek(rows, today, html) {
  const week = weekMonday(today);
  const days = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  return `<section class="collection-subpanel collection-training-week">
    <div class="collection-subheading"><h2>Ritmo da semana</h2></div>
    <ol>${days.map((label) => {
      const key = week.toISOString().slice(0, 10);
      const sessions = rows.filter((row) => row.date === key).length;
      week.setUTCDate(week.getUTCDate() + 1);
      return `<li${sessions ? ' data-active' : ''}${key === today ? ' aria-current="date"' : ''}>
        <span aria-hidden="true">${label}</span><strong aria-hidden="true">${sessions}</strong>
        <span class="sr-only">${html(dateText(key))}, ${sessions} ${sessions === 1 ? 'sessão' : 'sessões'}</span>
      </li>`;
    }).join('')}</ol>
  </section>`;
}

const trainingBuckets = {
  Musculação: ['Musculação', 'CrossFit', 'Hyrox', 'Full body', 'Funcional', 'Calistenia'],
  Cardio: ['Cardio', 'Corrida', 'Bike', 'Natação'],
  Mobilidade: ['Mobilidade', 'Yoga / alongamento'],
};
const trainingNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

function trainingRecord(row, html, actions) {
  const { exercises, cardio, template } = row.workout;
  const duration = cardio ? Math.floor(cardio.seconds / 60) + ' min ' + cardio.seconds % 60 + ' s' : row.minutes + ' min';
  const highlights = [dateText(row.date), cardio?.activity ?? row.category, duration];
  if (cardio?.distanceKm) highlights.push(trainingNumber.format(cardio.distanceKm) + ' km');
  if (exercises.length) {
    highlights.push(exercises.length + (exercises.length === 1 ? ' exercício' : ' exercícios'));
    if (row.sets) highlights.push(row.sets + (row.sets === 1 ? ' série' : ' séries'));
  }
  return `<li class="record module-record collection-training-record">
    <div class="record-copy">
      <strong class="record-title">${html(row.title)}</strong>
      <span class="record-meta">${highlights.map(html).join(' · ')}</span>
      ${exercises.length ? `<details class="collection-training-sets"><summary>Ver exercícios${template ? ' · Ficha reutilizável' : ''}</summary>
        <ul>${exercises.map(({ name, sets }) => `<li><strong>${html(name)}</strong>
          <span>${sets.map(({ reps, weightKg }) => [
            reps !== null ? trainingNumber.format(reps) + ' reps' : '',
            weightKg !== null ? trainingNumber.format(weightKg) + ' kg' : '',
          ].filter(Boolean).join(' × ')).filter(Boolean).join(' · ') || 'Séries sem medidas'}</span></li>`).join('')}</ul>
      </details>` : ''}
      ${row.details ? `<p class="module-details">${html(row.details)}</p>` : ''}
    </div>
    ${actions('training', row)}
  </li>`;
}

function trainingView({ state, html, today, moduleRecord, controls, actions, workoutSession = null }) {
  const tab = controls.tab || 'analysis';
  const choices = [['analysis', 'Análise'], ['Musculação', 'Musculação'], ['Cardio', 'Cardio'], ['Mobilidade', 'Mobilidade'], ['history', 'Histórico']];
  const rows = latestFirst(state.training);
  const options = [7, 14, 28, 90];
  const period = options.includes(Number(controls.period)) ? Number(controls.period) : 28;
  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - period + 1);
  const startKey = start.toISOString().slice(0, 10);
  const recent = rows.filter((row) => row.date >= startKey && row.date <= today);
  const items = tab === 'analysis' ? recent : tab === 'history' ? rows : rows.filter((row) => trainingBuckets[tab]?.includes(row.category));
  const action = addButton('training', 'Registrar treino');
  const preferred = tab === 'Cardio' || tab === 'Mobilidade' ? tab : 'Musculação';
  const cardioAction = `<button type="button" class="button button-secondary collection-training-cardio" data-action="add"
    data-collection="training" data-value="cardio">${icon('health')} Registrar cardio</button>`;
  const weekStart = weekMonday(today).toISOString().slice(0, 10);
  const weekSessions = rows.filter((row) => row.date >= weekStart && row.date <= today).length;
  const lastSession = rows.find((row) => row.date <= today);
  const startOptions = [['Musculação', 'training', 'Força e hipertrofia'], ['Cardio', 'health', 'Corrida, bike, natação'], ['Mobilidade', 'mobility', 'Alongamento e yoga']];
  const startPanel = workoutSession?.active ? '' : `<section class="training-start" aria-labelledby="training-start-heading">
    <div class="training-start-copy">
      <span class="training-start-eyebrow">${weekSessions ? `${weekSessions} ${weekSessions === 1 ? 'treino' : 'treinos'} nesta semana` : 'Nenhum treino nesta semana'}</span>
      <h2 id="training-start-heading">Treino ao vivo</h2>
      <p>Escolha o tipo e o cronômetro começa na hora, inclusive na ilha do celular.${lastSession ? ` Último treino: ${html(lastSession.title)}, ${html(dateText(lastSession.date))}.` : ''}</p>
    </div>
    <div class="training-start-options" role="group" aria-label="Iniciar treino ao vivo">
      ${startOptions.map(([value, symbol, caption]) => `<button type="button" class="training-start-option" data-action="workout-start" data-value="${value}"${value === preferred ? ' data-preferred' : ''}>
        <span class="training-start-icon">${icon(symbol)}</span>
        <span class="training-start-label"><strong>${value}</strong><small>${caption}</small></span>
        <span class="training-start-play">${icon('play')}</span>
      </button>`).join('')}
    </div>
    <div class="training-start-more"><span>Já treinou hoje?</span>${cardioAction}</div>
  </section>`;
  const liveBanner = workoutSession?.active ? `<section class="collection-subpanel collection-workout-live" aria-label="Treino em andamento"${workoutSession.running ? ' data-running' : ''}>
    <div class="collection-workout-live-info">
      <span class="collection-workout-live-badge"><i aria-hidden="true"></i>${workoutSession.running ? 'Treino ao vivo' : 'Treino pausado'}</span>
      <strong>${html(workoutSession.category || 'Treino livre')}</strong>
    </div>
    <p class="collection-workout-clock" data-workout-clock>${formatIslandClock(workoutElapsedSeconds(workoutSession))}</p>
    <div class="collection-workout-controls">
      <button type="button" class="button button-secondary" data-action="workout-toggle">${workoutSession.running ? 'Pausar' : 'Retomar'}</button>
      <button type="button" class="button collection-action" data-action="workout-finish">Finalizar e registrar</button>
      <button type="button" class="collection-workout-cancel" data-action="workout-cancel">Cancelar treino</button>
    </div>
  </section>` : '';
  const totals = (key) => recent.reduce((sum, row) => sum + row[key], 0);
  const volume = recent.reduce((sum, row) => sum + trainingVolume(row), 0);
  const progress = tab !== 'analysis' ? '' : trainingWeek(rows, today, html) + `<section class="collection-training-period" aria-label="Treinos no período">
    <div class="collection-subheading"><h2>Treinos no período</h2>
      ${segmented({ name: 'period', label: 'Período de análise', items: options.map((days) => ({ value: String(days), text: days + ' dias' })), selected: String(period), group: 'collection-segmented' }, html)}
    </div>
    ${countCards([['Treinos', recent.length], ['Minutos', totals('minutes')], ['Séries', totals('sets')], ['Volume', trainingNumber.format(volume) + ' kg']], html)}
  </section>`;
  const renderRecord = (id, row) => row.workout ? trainingRecord(row, html, actions) : moduleRecord(id, row);
  const content = items.length ? recordList('training', items, 'list', renderRecord)
    : emptyBlock({ title: layouts.training.empty[0], description: layouts.training.empty[1], symbol: 'training', action: tab === 'Cardio' ? cardioAction : action });
  return `<div class="collection-module" data-module="training">
    ${header({ label: 'Academia', description: 'Registre suas sessões e acompanhe a evolução dos treinos.', symbol: 'training', actions: action })}
    ${liveBanner}${startPanel}
    <div class="collection-toolbar collection-training-tabs">${tabs(choices, tab, 'Seções de academia', html)}</div>
    ${progress}${tab === 'analysis' ? renderTrainingAnalysis({ rows, recent, today, period, selected: controls.strengthExercise, html }) : ''}${content}
  </div>`;
}

export const clientStages = [
  ['Descoberta', 'Descoberta'],
  ['Proposta', 'Proposta enviada'],
  ['Negociação', 'Em negociação'],
  ['Fechado', 'Fechado e ativo'],
];

function clientStage(row) {
  return row.pipeline || (row.status === 'Ativo' ? 'Fechado' : 'Descoberta');
}

function clientView({ state, html, money, today, moduleRecord, controls, actions, clientStageLabels }) {
  const creation = addButton('clients', layouts.clients.action);
  const rows = state.clients;
  const active = rows.filter((row) => row.status === 'Ativo');
  const funnel = rows.filter((row) => row.status !== 'Arquivado' && clientStage(row) !== 'Fechado');
  const negotiating = funnel.filter((row) => clientStage(row) === 'Negociação');
  const metrics = countCards([
    ['Clientes ativos', active.length],
    ['Receita recorrente', money(active.reduce((total, row) => total + (row.recurringCents ?? 0), 0))],
    ['Contatos no funil', funnel.length],
    ['Em negociação', money(negotiating.reduce((total, row) => total + (row.estimatedCents ?? 0), 0))],
  ], html);
  const tab = controls.tab === 'list' ? 'list' : 'funnel';
  let content;
  if (tab === 'funnel') {
    const stages = clientStages.map(([value, title]) => ({
      value, title: html(clientStageLabels[value] || title), items: rows.filter((row) => row.status !== 'Arquivado' && clientStage(row) === value),
    }));
    const activeStage = stages.find(({ value }) => value === controls.stage)?.value ?? stages[0].value;
    content = `<div class="collection-client-stages" role="group" aria-label="Etapas do atendimento">
      ${stages.map(({ value, title, items }) => `<button type="button" data-collection-control="stage" data-value="${html(value)}" aria-pressed="${value === activeStage}">${title} <span>${items.length}</span></button>`).join('')}
    </div><div class="collection-client-indicator" aria-hidden="true">${stages.map(({ value }) => `<span data-active="${value === activeStage}"></span>`).join('')}</div>
    <div class="collection-pipeline">${stages.map(({ value, title, items }) => {
      return `<section class="collection-subpanel" data-active-stage="${value === activeStage}"><div class="collection-subheading"><h2>${title}</h2><span>${items.length}</span></div>
        ${items.length ? `<ul class="record-list collection-records">${items.map((row) => moduleRecord('clients', row)).join('')}</ul>` : '<p>Nenhum contato nesta etapa.</p>'}
      </section>`;
    }).join('')}</div>`;
  } else {
    content = rows.length ? recordTable('clients', rows, { state, html, money, today, actions })
      : emptyBlock({ title: layouts.clients.empty[0], description: layouts.clients.empty[1], symbol: 'clients', action: creation });
  }
  return `<div class="collection-module" data-module="clients">
    ${header({ label: 'Clientes', description: collections.clients.description, symbol: 'clients',
      actions: tabs([['funnel', 'Funil CRM'], ['list', 'Lista']], tab, 'Exibição dos clientes', html)
        + '<button type="button" class="button button-secondary" data-action="configure-client-stages">Personalizar etapas</button>' + creation })}
    ${metrics}${content}
  </div>`;
}

function filesView({ state, html, controls, actions, nativeFiles }) {
  const { search = '', filter = '', category = '', display = 'list' } = controls;
  const tokenize = (token) => token.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const query = tokenize(search.trim());
  const projectTitles = new Map(state.projects.map((row) => [row.id, row.title]));
  const filteredProject = (row) => projectTitles.has(row.project) ? row.project : 'unassigned';
  const counts = new Map();
  for (const row of state.files) {
    const key = filteredProject(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const menu = [{ value: '', text: 'Todos', suffix: state.files.length },
    { value: 'unassigned', text: 'Sem projeto', suffix: counts.get('unassigned') ?? 0 },
    ...state.projects.map((row) => ({ value: row.id, text: row.title, suffix: counts.get(row.id) ?? 0 }))];
  const selectedProject = menu.some(({ value }) => value === filter) ? filter : '';
  const rows = state.files.filter((row) => (!selectedProject || filteredProject(row) === selectedProject)
    && (!category || row.category === category) && (!query || tokenize([row.title, row.location, row.details, row.category, projectTitles.get(row.project)].join(' ')).includes(query)));
  const creation = addButton('files', layouts.files.action);
  const upload = nativeFiles ? '<button type="button" class="button button-primary" data-action="select-native-file">Anexar arquivo</button>' : '';
  const types = collections.files.fields.find(({ key }) => key === 'category').options;
  const content = rows.length ? `<ul class="record-list collection-records" data-display="${display === 'grid' ? 'grid' : 'list'}">
      ${rows.map((row) => `<li class="record module-record"><div class="record-copy">
        <strong class="record-title">${html(row.title)}</strong><span class="record-meta">${html([row.category, projectTitles.get(row.project), row.date && dateText(row.date)].filter(Boolean).join(' · '))}</span>
        ${!row.attachment && row.location ? `<p class="collection-file-location">${html(row.location)}</p>` : ''}
        ${row.details ? `<p class="module-details">${html(row.details)}</p>` : ''}</div>
        <div class="collection-file-actions">${nativeFiles && row.attachment ? `<button type="button" class="button button-secondary" data-action="open-native-file" data-id="${html(row.id)}">Abrir arquivo</button>` : ''}${actions('files', row)}</div></li>`).join('')}
    </ul>` : emptyBlock({ title: search || selectedProject || category ? 'Nenhum arquivo encontrado' : nativeFiles ? 'Nenhum arquivo registrado' : layouts.files.empty[0],
      description: search || selectedProject || category ? 'Altere a busca, o tipo ou o projeto.' : nativeFiles ? 'Anexe um arquivo do aparelho ou registre o endereço de um documento.' : layouts.files.empty[1],
      symbol: 'files', action: state.files.length ? '' : upload || creation });
  return `<div class="collection-module" data-module="files">
    ${header({ label: 'Arquivos', description: collections.files.description, symbol: 'files', actions: displaySwitch(display, html) + creation + upload })}
    <div class="collection-files-layout">
      <aside aria-label="Projetos">${segmented({ name: 'filter', label: 'Projeto dos arquivos', selected: selectedProject, items: menu }, html)}</aside>
      <div><form id="reference-file-search" class="collection-file-search">
        <label class="sr-only" for="reference-file-query">Buscar referências de arquivos</label>
        <input type="search" name="query" id="reference-file-query" placeholder="Buscar arquivos" maxlength="160" value="${html(search)}">
        <button type="submit" class="button button-secondary">Buscar</button>
      </form>${segmented({ name: 'category', label: 'Tipo de arquivo', selected: category,
        items: [{ value: '', text: 'Todos os tipos' }, ...types.map((value) => ({ value, text: value }))] }, html)}${content}</div>
    </div>
  </div>`;
}

function workView({ state, html, money, today, moduleRecord }) {
  const projects = state.projects.filter((row) => ['Profissional', 'Freelance'].includes(row.category));
  const projectIds = new Set(projects.map((row) => row.id));
  const deliveries = state.tasks.filter((row) => !row.done && projectIds.has(row.project))
    .sort((left, right) => (left.due || '9999-99-99').localeCompare(right.due || '9999-99-99'));
  const clients = state.clients.filter((row) => row.status === 'Ativo');
  const firstDay = weekMonday(today).toISOString().slice(0, 10);
  const weeklyMinutes = state.work.filter((row) => row.date >= firstDay && row.date <= today)
    .reduce((total, row) => total + row.minutes, 0);
  const receivable = state.invoices.filter((row) => row.status === 'Em aberto').reduce((total, row) => total + row.cents, 0);
  const creation = addButton('work', layouts.work.action);
  const metrics = countCards([
    ['Projetos de trabalho', projects.length],
    ['Entregas abertas', deliveries.length],
    ['Tempo registrado na semana', `${weeklyMinutes} min`],
    ['A receber', money(receivable)],
  ], html);
  return `<div class="collection-module" data-module="work">
    ${header({ label: 'Trabalho', description: 'Reúna projetos profissionais, entregas e clientes.', symbol: 'work', actions: creation })}
    ${metrics}
    <div class="collection-work-grid">
      <section class="collection-subpanel"><div class="collection-subheading"><h2>Próximas entregas</h2>${viewLink('Ver tarefas', 'tasks')}</div>
        ${deliveries.length ? relatedRows('tasks', deliveries, html, (row) => row.due ? dateText(row.due) : 'Sem prazo') : '<p>Vincule uma tarefa a um projeto profissional para vê-la aqui.</p>'}
      </section>
      <section class="collection-subpanel"><div class="collection-subheading"><h2>Projetos</h2>${viewLink('Ver projetos', 'projects')}</div>
        ${projects.length ? relatedRows('projects', projects, html, (row) => row.status) : '<p>Cadastre um projeto profissional ou freelance.</p>'}
      </section>
      <section class="collection-subpanel"><div class="collection-subheading"><h2>Clientes ativos</h2>${viewLink('Ver clientes', 'clients')}</div>
        ${clients.length ? relatedRows('clients', clients, html, (row) => row.company) : '<p>Nenhum cliente ativo.</p>'}
      </section>
    </div>
    <section class="collection-subpanel collection-work-log"><div class="collection-subheading"><h2>Atividades registradas</h2></div>
      ${state.work.length ? `<ul class="record-list collection-records">${state.work.map((row) => moduleRecord('work', row)).join('')}</ul>` : '<p>Registre o tempo dedicado a um projeto ou entrega.</p>'}
    </section>
  </div>`;
}

function liveNewsSection(newsFeed, html) {
  return `<section class="collection-feed-news" aria-labelledby="news-feed-heading">
    <h2 id="news-feed-heading">Últimas notícias</h2>
    <div data-feed-surface="news">${renderNewsFeedSurface('news', newsFeed, html)}</div>
  </section>`;
}

export function renderReferenceCollection(id, { state, html, moduleRecord, recordActions: actions, money, today, controls = {}, newsFeed = null, nativeFiles = false, clientStageLabels = {}, workoutSession = null }) {
  const definition = collections[id];
  const layout = layouts[id];
  if (!definition || !layout) return '';
  if (id === 'work') return workView({ state, html, moduleRecord, money, today });
  if (id === 'home') return homeView({ state, html, controls, actions });
  if (id === 'studies' && controls.tab === 'flashcards') return flashcardView({ state, html, today, controls, actions });
  if (id === 'health') return healthView({ state, html, moduleRecord, today, controls });
  if (id === 'training') return trainingView({ state, html, moduleRecord, today, controls, actions, workoutSession });
  if (id === 'clients') return clientView({ state, html, moduleRecord, money, today, controls, actions, clientStageLabels });
  if (id === 'files') return filesView({ state, html, controls, actions, nativeFiles });

  const rows = state[id];
  const { display = layout.display || 'list', showCompleted = false } = controls;
  const filter = controls.filter ?? '';
  const projects = id === 'projects';
  const wishes = id === 'goals' && controls.tab === 'wishes';
  const articles = id === 'reading' && controls.tab === 'articles';
  const category = id === 'media' || id === 'news' ? controls.category || '' : '';
  let activeRows = projects && !showCompleted ? rows.filter((row) => row.status !== 'Concluído') : rows;
  if (category) activeRows = activeRows.filter((row) => row.category === category);
  const rowValue = id === 'goals' ? goalStatus : id === 'diary' ? (row) => row.category || 'Escrita livre' : (row) => row[layout.filters?.[0]];
  let filteredRows = filter && layout.filters ? activeRows.filter((row) => rowValue(row) === filter) : activeRows;
  if (id === 'diary' || id === 'baby' || id === 'news') filteredRows = latestFirst(filteredRows);
  if (id === 'reminders') filteredRows = filteredRows.slice().sort((left, right) => (left.date || '9999').localeCompare(right.date || '9999'));
  const selectedCategory = id === 'media' && ['Filme', 'Série', 'Documentário'].includes(category) ? category
    : ['diary', 'baby'].includes(id) && layout.filters[1].includes(filter) ? filter : '';
  const creation = articles ? addButton('news', layouts.news.action) : wishes ? addButton('wishes', 'Novo desejo') : addButton(id, layout.action, selectedCategory);
  const hasLiveNews = id === 'news' && newsFeed !== null;
  let description = definition.description;
  if (hasLiveNews) description = 'Acompanhe as manchetes e guarde artigos para ler depois.';
  if (id === 'reminders') description = 'Uma vez, de hora em hora, todo dia, a cada N dias, toda semana ou todo mês.';
  if (projects) description = `${rows.filter((row) => row.status !== 'Concluído').length} ativos · ${rows.length} no total`;
  if (id === 'goals') {
    const active = rows.filter((row) => goalStatus(row) === 'Ativas');
    const average = active.length ? Math.round(active.reduce((sum, row) => sum + goalProgress(row), 0) / active.length) : 0;
    description = wishes ? `${state.wishes.length} ${state.wishes.length === 1 ? 'desejo registrado' : 'desejos registrados'}`
      : `${active.length} ${active.length === 1 ? 'meta ativa' : 'metas ativas'} · progresso médio de ${average}%`;
  }
  const filters = layout.filters && !articles && !wishes && (id !== 'reminders' || rows.length) ? rowFilters(layout.filters[1], activeRows, filter, rowValue, html) : '';
  const readingTabs = id === 'reading' ? tabs([['books', 'Livros'], ['articles', 'Artigos']], articles ? 'articles' : 'books', 'Acervo de leitura', html) : '';
  const goalTabs = id === 'goals' ? tabs([['goals', 'Metas'], ['wishes', 'Desejos']], wishes ? 'wishes' : 'goals', 'Planejamento pessoal', html) : '';
  const mediaTabs = id === 'media' ? segmented({
    name: 'category', label: 'Tipo de título', selected: category, group: 'collection-segmented',
    items: [{ value: '', text: 'Tudo', suffix: rows.length }, ...[['Filme', 'Filmes'], ['Série', 'Séries'], ['Documentário', 'Documentários']]
      .map(([value, text]) => ({ value, text, suffix: rows.filter((row) => row.category === value).length }))],
  }, html) : '';
  const newsTabs = id === 'news' ? segmented({
    name: 'category', label: 'Temas dos artigos', selected: category, group: 'collection-segmented',
    items: [{ value: '', text: 'Todas' }, ...['Principais', 'Tecnologia', 'Economia'].map((value) => ({ value, text: value }))],
  }, html) : '';
  const completedControl = projects ? `<label class="collection-toggle">
    <input type="checkbox" data-collection-control="showCompleted" ${showCompleted ? 'checked' : ''}> Mostrar concluídos
  </label>` : '';
  const summary = articles ? '' : countCards(counters(id, rows, { money, today }), html);

  let contents;
  if (articles) {
    contents = state.news.length ? recordList('news', state.news, 'grid', moduleRecord)
      : emptyBlock({ title: 'Nenhum artigo salvo', description: 'Guarde um artigo para ler mais tarde.', symbol: 'news', action: creation });
  } else if (wishes) {
    contents = state.wishes.length ? recordList('wishes', state.wishes, display, moduleRecord)
      : emptyBlock({ title: 'Nenhum desejo registrado', description: 'Guarde aqui algo que você quer fazer ou comprar.', symbol: layout.icon, action: creation });
  } else if (!filteredRows.length) {
    const [title, emptyDescription] = activeRows.length
      ? ['Nenhum registro neste filtro', 'Escolha outro filtro para ver mais registros.']
      : rows.length && projects
        ? ['Sem projetos ativos', 'Marque “Mostrar concluídos” para abrir os projetos já encerrados.']
        : layout.empty;
    contents = emptyBlock({ title, description: emptyDescription, symbol: projects ? 'projectSearch' : layout.icon, action: rows.length ? '' : creation });
  } else if (id === 'invoices') {
    contents = recordTable(id, filteredRows, { state, html, money, today, actions });
  } else if (id === 'goals' && display === 'grid') {
    const habitCounts = new Map();
    for (const habit of state.habits) {
      if (habit.goal) habitCounts.set(habit.goal, (habitCounts.get(habit.goal) ?? 0) + 1);
    }
    contents = `<ul class="collection-records" data-display="grid">${filteredRows.map((row) => goalCard(row, {
      html, actions, today, linkedHabits: habitCounts.get(row.id) ?? 0,
    })).join('')}</ul>`;
  } else if (id === 'reading' && !filter) {
    contents = readingShelf(filteredRows, display, moduleRecord);
  } else if (id === 'studies') {
    contents = recordList(id, filteredRows, display, (_collection, row) => studyRecord(row, html, actions));
  } else if (id === 'news') {
    contents = `<div class="collection-news">${recordList('news', filteredRows.slice(0, 1), 'grid', moduleRecord)}
      ${filteredRows.length > 1 ? recordList('news', filteredRows.slice(1), 'grid', moduleRecord) : ''}</div>`;
  } else {
    contents = recordList(id, filteredRows, display, moduleRecord);
  }

  const controlsMarkup = readingTabs || mediaTabs || newsTabs || goalTabs ? `<div class="collection-toolbar">${readingTabs || mediaTabs || newsTabs || goalTabs}</div>` : '';
  const filtersMarkup = filters || completedControl ? `<div class="collection-toolbar">${id === 'media' ? '<h2 class="collection-inline-title">Catálogo</h2>' : ''}${filters}${completedControl}</div>` : '';
  const recordsMarkup = controlsMarkup + filtersMarkup + contents;
  return `<div class="collection-module" data-module="${id}">
    ${header({ label: definition.label, description, symbol: id === 'media' ? '' : layout.icon,
      actions: `${id === 'studies' ? studiesTab('flashcards', 'Revisar flashcards') : ''}${layout.display && !articles && !['media', 'studies', 'news'].includes(id) ? displaySwitch(display, html) : ''}${creation}` })}
    ${summary}
    ${id === 'reminders' ? `<div class="collection-notice">${icon('reminders')}${renderAndroidReminderNotice()}</div>` : ''}
    ${hasLiveNews ? `${liveNewsSection(newsFeed, html)}
      <section class="collection-saved-news" aria-labelledby="saved-news-heading">
        <h2 id="saved-news-heading">Artigos salvos</h2>
        ${recordsMarkup}
      </section>` : recordsMarkup}
  </div>`;
}

export function renderReferenceNotes({ notesList, noteQuery, html, controls = {} }) {
  const display = controls.display === 'list' ? 'list' : 'grid';
  const search = `<input class="collection-search" type="search" id="note-search" aria-label="Buscar notas" placeholder="Buscar nas notas" value="${html(noteQuery)}">`;
  const modes = segmented({
    name: 'display', label: 'Exibição das notas', selected: display, group: 'collection-segmented',
    items: [{ value: 'grid', text: 'Mural', symbol: 'grid' }, { value: 'list', text: 'Lista', symbol: 'list' }],
  }, html);
  return `<div class="collection-module" data-module="notes" data-display="${display}">
    ${header({ label: 'Notas', description: 'Guarde ideias, listas e lembretes.', symbol: 'notes', actions: search + modes + addButton('notes', 'Nova nota') })}
    <form class="collection-capture" id="reference-note-capture">
      <label class="sr-only" for="reference-note-text">Escrever uma nota</label>
      <textarea id="reference-note-text" name="capture" rows="2" placeholder="Criar uma nota… escreva o que vier na cabeça" maxlength="30000" required></textarea>
      <button class="button button-primary collection-action" type="submit">Salvar nota</button>
    </form>
    <div id="notes-results">${notesList()}</div>
  </div>`;
}
