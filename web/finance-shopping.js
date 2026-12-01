import { parseCents, shoppingMaximumQuantity, shoppingMaximumUnitCents } from './model.js';

const quantityFormat = new Intl.NumberFormat('pt-BR', { useGrouping: false, maximumFractionDigits: 2 });
const estimatedCents = (item) => Math.round(item.quantityHundredths * item.unitCents / 100);

export function financeShoppingFields(row, { html, currency }) {
  const quantity = quantityFormat.format((row?.quantityHundredths ?? 100) / 100);
  const unitPrice = row?.unitCents ? (row.unitCents / 100).toFixed(2).replace('.', ',') : '';
  return `<div class="form-grid">
    <label class="field full-width"><span>Item</span><input name="title" maxlength="160" value="${html(row?.title ?? '')}" required></label>
    <label class="field"><span>Quantidade</span><input name="quantity" inputmode="decimal" maxlength="7" value="${html(quantity)}" required></label>
    <label class="field"><span>Preço unitário estimado (${html(currency === 'BRL' ? 'R$' : currency)})</span><input name="unitPrice" inputmode="decimal" maxlength="22" value="${html(unitPrice)}" placeholder="0,00"></label>
    <label class="field full-width"><span>Categoria (opcional)</span><input name="category" maxlength="80" value="${html(row?.category ?? '')}" placeholder="Ex. Supermercado"></label>
  </div>`;
}

export function financeShoppingRecord(row, form) {
  const title = String(form.get('title') ?? '').trim();
  const category = String(form.get('category') ?? '').trim();
  const quantity = String(form.get('quantity') ?? '').trim();
  const quantityHundredths = /^\d{1,4}(?:[.,]\d{1,2})?$/.test(quantity) ? Math.round(Number(quantity.replace(',', '.')) * 100) : 0;
  const unitPrice = String(form.get('unitPrice') ?? '').trim();
  const unitCents = !unitPrice || /^0+(?:[.,]0{1,2})?$/.test(unitPrice) ? 0 : parseCents(unitPrice);
  if (!title || title.length > 160) throw new Error('Informe o nome do item.');
  if (category.length > 80) throw new Error('Use até 80 caracteres para a categoria.');
  if (quantityHundredths < 1 || quantityHundredths > shoppingMaximumQuantity) throw new Error('Informe uma quantidade de 0,01 a 1.000.');
  if (unitCents === null || unitCents > shoppingMaximumUnitCents) throw new Error('Confira o preço unitário estimado.');
  return { id: row?.id ?? crypto.randomUUID(), title, quantityHundredths, unitCents, category, bought: row?.bought ?? false };
}

export function renderFinanceShopping({ state, html, recordActions, money }) {
  const items = state.financeShopping ?? [];
  const pending = items.filter((item) => !item.bought);
  const bought = items.filter((item) => item.bought);
  const total = (list) => list.reduce((sum, item) => sum + estimatedCents(item), 0);
  const amount = (cents) => html(money(cents));
  const list = (listItems, heading, empty) => `<section class="planning-finance-panel"><h2>${heading}</h2>
    ${listItems.length ? `<ul class="planning-finance-records">${listItems.map((item) => {
      const id = html(item.id);
      const title = html(item.title);
      const label = item.bought ? 'Marcar como pendente' : 'Marcar como comprado';
      const meta = [quantityFormat.format(item.quantityHundredths / 100) + ' un.', item.category, item.unitCents ? money(item.unitCents) + ' por un.' : ''].filter(Boolean).map(html).join(' · ');
      return `<li><div><strong>${title}</strong><small>${meta}</small></div><strong>${amount(estimatedCents(item))}</strong>
        <button type="button" class="planning-button" data-action="toggle-finance-shopping" data-id="${id}" aria-label="${label}: ${title}">${item.bought ? 'Reabrir' : 'Marcar comprado'}</button>${recordActions('financeShopping', item)}</li>`;
    }).join('')}</ul>` : `<p class="planning-muted">${empty}</p>`}</section>`;
  return `<div class="planning-finance-stack"><section class="planning-finance-panel" aria-label="Compras">
    <div class="planning-toolbar"><h2>Lista de compras</h2><div class="planning-actions">
      <button type="button" class="planning-button planning-primary" data-action="add" data-collection="financeShopping">+ Adicionar item</button>
      ${bought.length ? '<button type="button" class="planning-button" data-action="clear-finance-shopping">Limpar comprados</button>' : ''}
    </div></div>
    <div class="planning-finance-metrics"><div><p>Total estimado</p><strong>${amount(total(items))}</strong></div>
      <div><p>Pendentes</p><strong>${pending.length}</strong><span>${amount(total(pending))}</span></div>
      <div><p>Comprados</p><strong>${bought.length}</strong><span>${amount(total(bought))}</span></div></div>
    </section>${list(pending, 'Pendentes', 'Nenhum item pendente.')}${list(bought, 'Comprados', 'Nenhum item comprado.')}</div>`;
}
