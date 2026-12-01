import { referenceModuleIcon } from './reference-navigation.js';
import { bindInstallmentFields, renderInstallmentFields } from './finance-installments.js';

const categories = {
  expense: ['Alimentação', 'Mercado', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Assinaturas', 'Software', 'Impostos', 'Investimentos', 'Outros'],
  income: ['Salário', 'Freelance', 'Rendimentos', 'Reembolso', 'Outros'],
};
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });
const maximumTags = 12;
const maximumTagLength = 36;

function dateCaption(value, today) {
  if (!value) return 'Selecionar data';
  const date = new Date(`${value}T12:00:00`);
  const formatter = value.slice(0, 4) === today.slice(0, 4) ? shortDate : fullDate;
  const caption = formatter.format(date).replaceAll('.', '');
  return value === today ? `Hoje, ${caption}` : caption;
}

function categoryOptions(type, selected) {
  const labels = categories[type];
  return selected && !labels.includes(selected) ? [...labels, selected] : labels;
}

export function renderMobileTransactionForm(row, { html, dateKey, currency = 'BRL', fundingField = '' }) {
  const type = row?.type === 'income' ? 'income' : 'expense';
  const category = row?.category || categories[type][0];
  const today = dateKey();
  const date = row?.date ?? today;
  const amount = row ? (row.cents / 100).toFixed(2).replace('.', ',') : '';
  const currencySymbol = new Intl.NumberFormat('pt-BR', { style: 'currency', currency })
    .formatToParts(0).find(({ type }) => type === 'currency').value;

  return `<section class="mobile-transaction-form" aria-label="Dados da transação">
    <fieldset class="mobile-transaction-types">
      <legend class="sr-only">Tipo de transação</legend>
      <input type="hidden" name="type" value="${type}">
      <button type="button" data-transaction-type="expense" aria-pressed="${type === 'expense'}"><span aria-hidden="true">↘</span> Despesa</button>
      <button type="button" data-transaction-type="income" aria-pressed="${type === 'income'}"${row?.installment ? ' disabled' : ''}><span aria-hidden="true">↗</span> Receita</button>
    </fieldset>
    <label class="field">
      <span>Descrição *</span>
      <input name="title" type="text" maxlength="160" placeholder="Ex.: assinatura ou pagamento" value="${html(row?.title ?? '')}" required>
    </label>
    <div class="mobile-transaction-details">
      <label class="field">
        <span>Valor (${html(currencySymbol)}) *</span>
        <input name="amount" type="text" inputmode="decimal" maxlength="22" value="${html(amount)}" required>
      </label>
      <label class="field">
        <span>Categoria</span>
        <select name="category">${categoryOptions(type, category).map((label) => `<option${label === category ? ' selected' : ''}>${html(label)}</option>`).join('')}</select>
      </label>
    </div>
    ${fundingField}
    ${renderInstallmentFields(row)}
    <div class="mobile-transaction-tags">
      <label for="mobile-transaction-tag"><span aria-hidden="true">◇</span> Tags (opcional)</label>
      <div class="mobile-transaction-tag-entry">
        <input id="mobile-transaction-tag" type="text" maxlength="160" placeholder="Ex.: viagem, compras" aria-describedby="mobile-transaction-tag-message">
        <button type="button" data-transaction-add-tag>Adicionar</button>
      </div>
      <ul data-transaction-tags aria-label="Tags selecionadas"${row?.tags?.length ? '' : ' hidden'}>${(row?.tags ?? []).map((tag) => `<li><input type="hidden" name="tags" value="${html(tag)}"><button type="button" aria-label="Remover tag ${html(tag)}" data-transaction-remove-tag>${html(tag)} <span aria-hidden="true">×</span></button></li>`).join('')}</ul>
      <p class="error-text" id="mobile-transaction-tag-message" aria-live="polite"></p>
    </div>
    <div class="mobile-transaction-date-field">
      <label for="mobile-transaction-date">Data *</label>
      <div class="mobile-transaction-date">
        <label for="mobile-transaction-date" class="mobile-transaction-date-trigger">
          <span aria-hidden="true">${referenceModuleIcon('events')}</span>
          <span data-transaction-date-label aria-hidden="true">${html(dateCaption(date, today))}</span>
          <input id="mobile-transaction-date" name="date" type="date" value="${html(date)}" min="0001-01-01" max="9999-12-31" required>
        </label>
        <button type="button" data-transaction-clear-date aria-label="Limpar data"${date ? '' : ' hidden'}>×</button>
      </div>
    </div>
  </section>`;
}

function appendTag(list, tag) {
  const item = document.createElement('li');
  const input = document.createElement('input');
  input.type = 'hidden';
  input.name = 'tags';
  input.value = tag;
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.transactionRemoveTag = '';
  button.setAttribute('aria-label', `Remover tag ${tag}`);
  const icon = document.createElement('span');
  icon.setAttribute('aria-hidden', 'true');
  icon.textContent = '×';
  button.append(`${tag} `, icon);
  item.append(input, button);
  list.append(item);
}

export function bindMobileTransactionForm(form, { dateKey }) {
  bindInstallmentFields(form);
  const type = form.elements.namedItem('type');
  const category = form.elements.namedItem('category');
  const tagInput = form.querySelector('#mobile-transaction-tag');
  const tags = form.querySelector('[data-transaction-tags]');
  const tagMessage = form.querySelector('#mobile-transaction-tag-message');
  const date = form.elements.namedItem('date');
  const dateLabel = form.querySelector('[data-transaction-date-label]');
  const clearDate = form.querySelector('[data-transaction-clear-date]');
  const typeButtons = [...form.querySelectorAll('[data-transaction-type]')];
  const selections = { [type.value]: category.value };

  for (const button of typeButtons) {
    button.addEventListener('click', () => {
      const next = button.dataset.transactionType;
      if (next === type.value) return;
      selections[type.value] = category.value;
      type.value = next;
      for (const option of typeButtons) option.setAttribute('aria-pressed', String(option === button));
      const choice = selections[next] || categories[next][0];
      category.replaceChildren(...categoryOptions(next, choice).map((label) => new Option(label, label)));
      category.value = choice;
      type.dispatchEvent(new Event('change'));
    });
  }

  function addTags() {
    const values = tagInput.value.split(',').map((tag) => tag.trim()).filter(Boolean);
    const existing = new Set(Array.from(tags.querySelectorAll('input'), (input) => input.value.toLocaleLowerCase('pt-BR')));
    const additions = [];
    for (const tag of values) {
      const key = tag.toLocaleLowerCase('pt-BR');
      if (existing.has(key)) continue;
      if (tag.length > maximumTagLength) {
        tagMessage.textContent = `Cada tag pode ter até ${maximumTagLength} caracteres.`;
        return;
      }
      existing.add(key);
      additions.push(tag);
    }
    if (existing.size > maximumTags) {
      tagMessage.textContent = `Use até ${maximumTags} tags por transação.`;
      return;
    }
    for (const tag of additions) appendTag(tags, tag);
    tags.hidden = !tags.childElementCount;
    tagMessage.textContent = '';
    tagInput.value = '';
  }

  form.querySelector('[data-transaction-add-tag]').addEventListener('click', addTags);
  tagInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    addTags();
  });
  tagInput.addEventListener('input', () => { tagMessage.textContent = ''; });
  tags.addEventListener('click', (event) => {
    const button = event.target.closest('[data-transaction-remove-tag]');
    if (!button) return;
    const item = button.closest('li');
    const next = item.nextElementSibling ?? item.previousElementSibling;
    item.remove();
    tags.hidden = !tags.childElementCount;
    tagMessage.textContent = '';
    (next?.querySelector('button') ?? tagInput).focus({ preventScroll: true });
  });

  function updateDate() {
    dateLabel.textContent = dateCaption(date.value, dateKey());
    clearDate.hidden = !date.value;
  }
  date.addEventListener('change', updateDate);
  clearDate.addEventListener('click', () => {
    date.value = '';
    updateDate();
    date.focus({ preventScroll: true });
  });
}
