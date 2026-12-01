export function mealsPlannedFor(plans, day) {
  return (plans ?? []).filter((plan) => !plan.starts || plan.starts <= day)
    .sort((left, right) => (left.time || '99:99').localeCompare(right.time || '99:99') || left.title.localeCompare(right.title, 'pt-BR'));
}

export function renderMealList({ plans, records, day, html }) {
  const meals = mealsPlannedFor(plans, day);
  if (!meals.length) return '';
  const recorded = new Map(records.filter((row) => row.mealPlan && row.category === 'Alimentação' && row.date === day)
    .map((row) => [row.mealPlan, row]));
  return `<ul class="home-widget-list meal-checklist" aria-label="Refeições planejadas">${meals.map((plan) => {
    const log = recorded.get(plan.id);
    const label = log ? `Desmarcar ${plan.title}` : `Registrar ${plan.title}`;
    return `<li><div class="meal-checklist-copy"><strong>${html(plan.title)}</strong>
        ${plan.time ? `<time datetime="${html(plan.time)}">${html(plan.time)} · planejado</time>` : ''}
        ${plan.details ? `<small>${html(plan.details)}</small>` : ''}</div>
      <button class="button button-secondary" type="button" data-action="toggle-planned-meal" data-id="${html(plan.id)}" data-date="${html(day)}"
        aria-label="${html(label)}" aria-pressed="${Boolean(log)}">${log ? 'Registrada' : 'Registrar'}</button></li>`;
  }).join('')}</ul>`;
}
