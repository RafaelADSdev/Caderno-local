const repeatOptions = [
  ['Nunca', 'Uma vez'],
  ['Horária', 'De hora em hora'],
  ['Diária', 'Todo dia'],
  ['Intervalo', 'A cada N dias'],
  ['Semanal', 'Toda semana'],
  ['Mensal', 'Todo mês'],
];

const calendarIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/></svg>';
const clockIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v6l3 2"/></svg>';
const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const fullDateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });

function visibleDate(value, today) {
  if (!value) return 'Escolher data';
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.valueOf())) return 'Escolher data';
  const format = value.slice(0, 4) === today.slice(0, 4) ? dateFormat : fullDateFormat;
  return `${value === today ? 'Hoje, ' : ''}${format.format(date)}`;
}

export function renderMobileReminderForm(row, { html, dateKey }) {
  const today = dateKey();
  const selectedDate = row ? row.date ?? '' : today;
  const selectedTime = row ? row.time ?? '' : '09:00';
  const selectedRepeat = row?.repeat ?? 'Nunca';
  const interval = selectedRepeat === 'Intervalo';
  const intervalDays = Math.min(365, Math.max(1, row?.intervalDays || 2));
  return `<div class="mobile-reminder-fields" data-reminder-today="${html(today)}">
    <label class="field"><span>O que lembrar</span><input name="title" maxlength="160" placeholder="ex.: Beber água" value="${html(row?.title ?? '')}" required></label>
    <label class="field"><span>Repetir</span><select name="repeat">${repeatOptions.map(([value, label]) =>
      `<option value="${value}"${selectedRepeat === value ? ' selected' : ''}>${label}</option>`).join('')}</select></label>
    <label class="field" data-reminder-interval ${interval ? '' : 'hidden'}><span>Intervalo em dias</span><input name="intervalDays" type="number" inputmode="numeric" min="1" max="365" step="1" value="${intervalDays}" ${interval ? 'required' : 'disabled'}></label>
    <input name="intervalDays" type="hidden" value="0" data-reminder-once ${interval ? 'disabled' : ''}>
    <div class="mobile-reminder-day">
      <label class="field"><span>Data</span><span class="mobile-reminder-picker">${calendarIcon}
        <span data-reminder-date-label>${html(visibleDate(selectedDate, today))}</span>
        <input name="date" type="date" min="0001-01-01" max="9999-12-31" value="${html(selectedDate)}" ${!row || selectedDate || selectedRepeat !== 'Nunca' ? 'required' : ''}>
      </span></label>
      <label class="field"><span>Hora</span><span class="mobile-reminder-picker">${clockIcon}
        <span data-reminder-time-label>${html(selectedTime || 'Escolher hora')}</span>
        <input name="time" type="time" value="${html(selectedTime)}" ${!row || selectedTime || selectedRepeat !== 'Nunca' ? 'required' : ''}>
      </span></label>
    </div>
    <label class="field"><span>Observação (opcional)</span><textarea name="details" rows="2" maxlength="12000" placeholder="O que você quer lembrar?">${html(row?.details ?? '')}</textarea></label>
    ${row ? `<label class="field"><span>Estado</span><select name="status"><option value="Pendente">Pendente</option><option value="Feito"${row.status === 'Feito' ? ' selected' : ''}>Feito</option></select></label>`
      : '<input type="hidden" name="status" value="Pendente">'}
  </div>`;
}

export function bindMobileReminderForm(form) {
  const fields = form.querySelector('.mobile-reminder-fields');
  const { title, date, time, repeat } = form.elements;
  const interval = fields.querySelector('[data-reminder-interval]');
  const intervalDays = interval.querySelector('input');
  const otherRepeat = fields.querySelector('[data-reminder-once]');
  const dateLabel = fields.querySelector('[data-reminder-date-label]');
  const timeLabel = fields.querySelector('[data-reminder-time-label]');
  const submit = form.querySelector('button[type="submit"]');
  const dateRequired = date.required;
  const timeRequired = time.required;
  const update = () => {
    interval.hidden = repeat.value !== 'Intervalo';
    intervalDays.disabled = interval.hidden;
    intervalDays.required = !interval.hidden;
    otherRepeat.disabled = !interval.hidden;
    date.required = dateRequired || repeat.value !== 'Nunca';
    time.required = timeRequired || repeat.value !== 'Nunca';
    dateLabel.textContent = visibleDate(date.value, fields.dataset.reminderToday);
    timeLabel.textContent = time.value || 'Escolher hora';
    submit.disabled = !title.value.trim();
  };
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}
