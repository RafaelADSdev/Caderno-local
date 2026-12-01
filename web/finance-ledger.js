import { dateKey, financeAccountTypes, parseCents } from './model.js';

export const financeEntities = {
  financeAccounts: { label: 'conta', newLabel: 'Nova conta' },
  financeCards: { label: 'cartão', newLabel: 'Novo cartão' },
  financePayments: { label: 'pagamento', newLabel: 'Registrar pagamento' },
};

function option(value, label, selected, html) {
  return `<option value="${html(value)}"${value === selected ? ' selected' : ''}>${html(label)}</option>`;
}

export function financeFundingNames(state) {
  return new Map([
    ...(state.financeAccounts ?? []).map((row) => [`account:${row.id}`, row.title]),
    ...(state.financeCards ?? []).map((row) => [`card:${row.id}`, row.title]),
  ]);
}

export function financeFundingField(state, selected, html) {
  const accounts = state.financeAccounts ?? [];
  const cards = state.financeCards ?? [];
  if (!accounts.length && !cards.length) return '';
  return `<label class="field full-width"><span>Conta ou cartão</span><select name="funding">
    <option value="">Sem vínculo</option>
    ${accounts.length ? `<optgroup label="Contas">${accounts.map(({ id, title }) => option(`account:${id}`, title, selected, html)).join('')}</optgroup>` : ''}
    ${cards.length ? `<optgroup label="Cartões">${cards.map(({ id, title }) => option(`card:${id}`, title, selected, html)).join('')}</optgroup>` : ''}
  </select></label>`;
}

const dollars = (cents) => cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',');
const signedAmount = (value) => {
  if (/^[+-]?0+(?:[,.]0{1,2})?$/.test(value)) return 0;
  const cents = parseCents(value.replace(/^[+-]/, ''));
  return cents === null ? null : (value.startsWith('-') ? -cents : cents);
};

function moneyField(name, label, cents, html, optional = false) {
  return `<label class="field"><span>${label}</span><input name="${name}" type="text" inputmode="decimal" maxlength="22" value="${html(dollars(cents))}" placeholder="0,00"${optional ? '' : ' required'}></label>`;
}

export function accountBalance(account, transactions, payments, today) {
  const movement = transactions.reduce((total, row) => row.date <= today && row.funding === `account:${account.id}`
    ? total + (row.type === 'income' ? row.cents : -row.cents) : total, 0);
  const paid = payments.reduce((total, row) => row.date <= today && row.account === account.id ? total + row.cents : total, 0);
  return account.openingCents + movement - paid;
}

export function cardOutstanding(card, transactions, payments, today, editingPayment = '') {
  const purchases = transactions.reduce((total, row) => row.date <= today && row.funding === `card:${card.id}`
    ? total + (row.type === 'expense' ? row.cents : -row.cents) : total, 0);
  const paid = payments.reduce((total, row) => row.date <= today && row.card === card.id && row.id !== editingPayment ? total + row.cents : total, 0);
  return (card.startingDebtCents ?? 0) + purchases - paid;
}

export function financeEditorFields(collection, entry, { state, html, cardId = '' }) {
  const today = dateKey();
  if (collection === 'financePayments') {
    const accountOptions = state.financeAccounts.map(({ id, title }) => option(id, title, entry?.account ?? '', html)).join('');
    const card = state.financeCards.find(({ id }) => id === (entry?.card || cardId));
    return `<div class="form-grid">
      <p class="planning-ledger-explain full-width">O pagamento reduz o saldo da conta e o valor em aberto do cartão.</p>
      <input type="hidden" name="card" value="${html(card?.id ?? '')}">
      <label class="field full-width"><span>Conta de origem</span><select name="account" required><option value="">Selecione uma conta</option>${accountOptions}</select></label>
      ${moneyField('cents', 'Valor pago', entry?.cents, html)}
      <label class="field"><span>Data do pagamento</span><input name="date" type="date" value="${html(entry?.date ?? today)}" min="0001-01-01" max="${today}" required></label>
    </div>`;
  }
  const title = `<label class="field full-width"><span>Nome</span><input name="title" maxlength="160" value="${html(entry?.title ?? '')}" required></label>`;
  if (collection === 'financeAccounts') return `<div class="form-grid">${title}
    <label class="field"><span>Tipo de conta</span><select name="type">${financeAccountTypes.map((type) => option(type, type, entry?.type, html)).join('')}</select></label>
    ${moneyField('openingCents', 'Saldo inicial', entry?.openingCents, html, true)}
    <p class="planning-ledger-explain full-width">Informe o saldo anterior aos lançamentos vinculados à conta.</p>
  </div>`;
  const day = (name, label, fallback) => `<label class="field"><span>${label}</span><input name="${name}" type="number" value="${entry?.[name] ?? fallback}" min="1" max="31" step="1" required></label>`;
  return `<div class="form-grid">${title}${moneyField('limitCents', 'Limite do cartão', entry?.limitCents, html)}
    ${moneyField('startingDebtCents', 'Dívida inicial', entry?.startingDebtCents, html, true)}
    ${day('closeDay', 'Dia de fechamento', 1)}${day('dueDay', 'Dia de vencimento', 10)}</div>`;
}

export function financeEditorRecord(collection, row, form, state) {
  const value = (name) => String(form.get(name) ?? '').trim();
  const id = row?.id ?? crypto.randomUUID();
  if (collection === 'financePayments') {
    const account = value('account');
    const card = state.financeCards.find((item) => item.id === value('card'));
    const cents = parseCents(value('cents'));
    const date = value('date');
    if (!state.financeAccounts.some((item) => item.id === account) || !card) {
      throw new Error('Selecione uma conta e um cartão do Caderno.');
    }
    const parsed = new Date(`${date}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') || !Number.isFinite(parsed.getTime())
      || !parsed.toISOString().startsWith(date) || date > dateKey()) throw new Error('Informe a data em que o pagamento aconteceu.');
    if (cents === null) throw new Error('Informe um valor de pagamento maior que zero.');
    if (cents > cardOutstanding(card, state.transactions, state.financePayments, date, id)) throw new Error('O pagamento ultrapassa o valor em aberto na data escolhida.');
    return { id, account, card: card.id, cents, date };
  }
  const title = value('title');
  if (!title) throw new Error('Informe um nome.');
  if (collection === 'financeAccounts') {
    const type = value('type');
    const openingCents = signedAmount(value('openingCents') || '0');
    if (!financeAccountTypes.includes(type) || openingCents === null) throw new Error('Confira o tipo de conta e o saldo inicial.');
    return { id, title, type, openingCents };
  }
  const limitCents = signedAmount(value('limitCents'));
  const startingDebtCents = signedAmount(value('startingDebtCents') || '0');
  const closeDay = Number(value('closeDay'));
  const dueDay = Number(value('dueDay'));
  if (limitCents === null || limitCents < 0) throw new Error('Informe um limite válido.');
  if (startingDebtCents === null || startingDebtCents < 0) throw new Error('Informe uma dívida inicial válida.');
  if (![closeDay, dueDay].every((day) => Number.isInteger(day) && day >= 1 && day <= 31)) throw new Error('Informe dias entre 1 e 31.');
  return { id, title, limitCents, startingDebtCents, closeDay, dueDay };
}
