import { dateKey, parseDay } from './model.js';

const billDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

export function subscriptionDueDate(month, dayOfMonth) {
  const due = parseDay(`${month}-01`);
  due.setMonth(due.getMonth() + 1, 0);
  due.setDate(Math.min(due.getDate(), dayOfMonth));
  return dateKey(due);
}

function isRecorded(transactions, id, month) {
  return transactions.some((item) => item.subscription === id && item.subscriptionMonth === month);
}

export function plannedSubscriptionExpenses(state, month) {
  return (state.financeSubscriptions ?? [])
    .filter((item) => item.status === 'Ativa' && !isRecorded(state.transactions, item.id, month))
    .map((item) => ({
      id: item.id, title: item.title, cents: item.cents, category: item.category, type: 'expense',
      date: subscriptionDueDate(month, item.dayOfMonth),
    }));
}

export function addSubscriptionCharge(state, id, month, today, transactionId) {
  const subscription = state.financeSubscriptions.find((item) => item.id === id);
  if (!subscription || subscription.status !== 'Ativa' || isRecorded(state.transactions, id, month)) return state;
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || month > today.slice(0, 7)) return state;
  const due = subscriptionDueDate(month, subscription.dayOfMonth);
  const charge = {
    id: transactionId, title: subscription.title, type: 'expense', cents: subscription.cents,
    date: due > today ? today : due, category: subscription.category, tags: [],
    subscription: id, subscriptionMonth: month,
  };
  return { ...state, transactions: [charge, ...state.transactions] };
}

export function renderFinanceSubscriptions({ state, html, recordActions, money, today, month = today.slice(0, 7) }) {
  const rows = state.financeSubscriptions ?? [];
  const recorded = new Set(state.transactions.filter((item) => item.subscriptionMonth === month).map((item) => item.subscription));
  const active = rows.filter((item) => item.status === 'Ativa');
  const monthly = active.reduce((total, item) => total + item.cents, 0);
  const add = '<button type="button" class="button button-primary" data-action="add" data-collection="financeSubscriptions">Nova assinatura</button>';
  const cards = rows.map((item) => {
    const due = subscriptionDueDate(month, item.dayOfMonth);
    const paid = recorded.has(item.id);
    const stateLabel = paid ? 'Lançamento registrado' : item.status === 'Pausada' ? 'Pausada' : billDate.format(parseDay(due));
    const register = !paid && item.status === 'Ativa' && month <= today.slice(0, 7)
      ? `<button type="button" class="button button-secondary" data-action="register-subscription" data-id="${html(item.id)}" data-value="${html(month)}">Registrar cobrança</button>`
      : '';
    return `<li class="record module-record"><div class="record-copy"><strong class="record-title">${html(item.title)}</strong>
      <span class="record-meta">${html([money(item.cents), item.category, item.scope, stateLabel].join(' · '))}</span></div>
      <div class="record-actions">${register}${recordActions('financeSubscriptions', item)}</div></li>`;
  }).join('');
  return `<section class="planning-finance-panel" aria-label="Assinaturas e despesas fixas">
    <div class="planning-toolbar"><h2>Assinaturas e despesas fixas</h2>${add}</div>
    <div class="planning-finance-metrics">
      <div><span>Total mensal ativo</span><strong>${html(money(monthly))}</strong><small>${active.length} ativas</small></div>
      <div><span>Estimativa anual</span><strong>${html(money(monthly * 12))}</strong></div>
    </div>
    <p class="planning-muted">As cobranças entram na previsão. Registre cada pagamento para incluí-lo no extrato.</p>
    ${cards ? `<ul class="record-list">${cards}</ul>` : '<p>Nenhuma despesa recorrente cadastrada.</p>'}
  </section>`;
}
