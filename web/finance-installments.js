import { installmentLimit } from './model.js';

export function installmentCaption(item) {
  return item?.installment ? `Parcela ${item.installment.part} de ${item.installment.total}` : '';
}

export function renderInstallmentFields(row) {
  if (row) return row.installment ? `<p class="transaction-installment-info">${installmentCaption(row)}. As alterações valem apenas para esta parcela.</p>` : '';
  return `<div class="transaction-installment" data-transaction-installment>
    <label class="transaction-installment-toggle"><input type="checkbox" name="splitExpense"> Parcelar</label>
    <div class="transaction-installment-details" hidden>
      <label class="field"><span>Número de parcelas</span><input type="number" name="installmentCount" min="2" max="${installmentLimit}" step="1" value="2" required disabled></label>
      <p class="transaction-installment-info">Informe o valor total e a data da primeira parcela. Os centavos restantes são distribuídos nas primeiras parcelas.</p>
    </div>
  </div>`;
}

export function bindInstallmentFields(form) {
  const group = form.querySelector('[data-transaction-installment]');
  if (!group) return;
  const { type, splitExpense, installmentCount } = form.elements;
  const details = group.querySelector('.transaction-installment-details');
  const update = () => {
    group.hidden = splitExpense.disabled = type.value !== 'expense';
    details.hidden = installmentCount.disabled = group.hidden || !splitExpense.checked;
  };
  type.addEventListener('change', update);
  splitExpense.addEventListener('change', update);
  update();
}

function dueDate({ year, month, day }, offset) {
  const last = new Date(0);
  last.setUTCFullYear(year, month + offset, 0);
  const targetYear = last.getUTCFullYear();
  if (targetYear > 9999) throw new Error('Escolha uma data inicial que permita gerar todas as parcelas.');
  return [String(targetYear).padStart(4, '0'), String(last.getUTCMonth() + 1).padStart(2, '0'),
    String(Math.min(day, last.getUTCDate())).padStart(2, '0')].join('-');
}

export function splitExpenseIntoInstallments(expense, rawCount) {
  const count = Number(rawCount);
  if (!Number.isInteger(count) || count < 2 || count > installmentLimit) throw new Error(`Escolha entre 2 e ${installmentLimit} parcelas.`);
  if (!Number.isSafeInteger(expense.cents) || expense.cents < count) throw new Error('O valor total precisa ter pelo menos um centavo por parcela.');
  const [year, month, day] = expense.date.split('-').map(Number);
  const start = { year, month, day };
  const dates = Array.from({ length: count }, (_, index) => dueDate(start, index));
  const base = Math.floor(expense.cents / count);
  const remainder = expense.cents % count;
  const group = crypto.randomUUID();
  return dates.map((date, index) => ({
    ...expense,
    id: index ? crypto.randomUUID() : expense.id,
    date,
    cents: base + (index < remainder ? 1 : 0),
    installment: { group, part: index + 1, total: count },
  }));
}
