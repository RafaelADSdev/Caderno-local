import { bindTrainingDateLabel, renderTrainingDateField } from './mobile-training-form.js';

const activities = [
  'Corrida na rua', 'Esteira', 'Caminhada', 'Bike na rua', 'Bike indoor / spinning', 'Natação',
  'Remo ergométrico', 'Escada', 'Elíptico', 'Pular corda', 'Outro cardio',
];
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const pad = (value) => String(value).padStart(2, '0');

function durationSeconds(raw) {
  const text = raw.trim();
  if (!text) return 0;
  const parts = text.split(':');
  if (parts.length > 1) {
    if (parts.length > 3 || !parts.every((part, index) => index === 0
      ? /^[0-9]{1,4}$/.test(part)
      : /^[0-5][0-9]$/.test(part))) return 0;
    const seconds = parts.reduce((total, part) => total * 60 + Number(part), 0);
    return seconds <= 86400 ? seconds : 0;
  }
  if (!/^[0-9]{1,4}([.,][0-9]{1,2})?$/.test(text)) return 0;
  const seconds = Math.round(Number(text.replace(',', '.')) * 60);
  return seconds <= 86400 ? seconds : 0;
}

function clock(seconds) {
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)}:${pad(minutes % 60)}:${pad(seconds % 60)}`
    : `${minutes}:${pad(seconds % 60)}`;
}

function numericField(name, label, value, min, max, step, placeholder, html) {
  return `<label class="field"><span>${label}</span><input name="${name}" inputmode="${step === 1 ? 'numeric' : 'decimal'}" type="number"
    min="${min}" max="${max}" step="${step}" value="${html(value ?? '')}" placeholder="${placeholder}"></label>`;
}

export function renderMobileCardioForm(row, { html, dateKey }) {
  const cardio = row?.workout?.cardio;
  const selected = cardio?.activity ?? activities[0];
  const choices = activities.includes(selected) ? activities : [selected, ...activities];
  const today = dateKey();
  return `<div class="training-editor cardio-editor">
    <label class="field"><span>Atividade</span><select name="cardioActivity">
      ${choices.map((activity) => `<option value="${html(activity)}"${activity === selected ? ' selected' : ''}>${html(activity)}</option>`).join('')}
    </select></label>
    <div class="training-two-fields">
      ${renderTrainingDateField(row?.date || today, today, html)}
      <label class="field"><span>Tempo</span><input name="cardioDuration" type="text" maxlength="12" value="${cardio?.seconds ? clock(cardio.seconds) : html(row?.minutes || '')}" placeholder="Ex. 32:15 ou 45" required></label>
      ${numericField('cardioDistance', 'Distância (km)', cardio?.distanceKm, 0, 1000, 0.01, 'Ex. 5,2', html)}
      ${numericField('cardioAscent', 'Subida (m)', cardio?.ascentMeters, 0, 20000, 1, 'Ex. 40', html)}
      ${numericField('cardioHeartRate', 'FC média (bpm)', cardio?.averageHr, 20, 255, 1, 'Opcional', html)}
      ${numericField('cardioEffort', 'Esforço (1 a 10)', cardio?.effort, 1, 10, 1, 'Opcional', html)}
    </div>
    <div class="training-cardio-metrics" aria-live="polite">
      <div><strong data-cardio-metric="pace">—</strong><span>Ritmo / km</span></div>
      <div><strong data-cardio-metric="time">—</strong><span>Tempo</span></div>
      <div><strong data-cardio-metric="speed">—</strong><span>Velocidade</span></div>
    </div>
    <label class="field"><span>Anotações</span><textarea name="details" rows="3" maxlength="12000" placeholder="Percurso, condições ou como você se sentiu">${html(row?.details ?? '')}</textarea></label>
    <input type="hidden" name="cardioTitle" value="${html(row?.title ?? '')}">
  </div>`;
}

export function bindMobileCardioForm(form, { dateKey }) {
  bindTrainingDateLabel(form, dateKey);
  const { cardioDuration, cardioDistance, cardioAscent, cardioHeartRate, cardioEffort, cardioTitle, cardioActivity } = form.elements;
  const metric = (key) => form.querySelector(`[data-cardio-metric="${key}"]`);
  const read = (input) => input.value === '' ? null : input.valueAsNumber;
  const update = () => {
    const seconds = durationSeconds(cardioDuration.value);
    const distanceKm = read(cardioDistance);
    cardioDuration.setCustomValidity(cardioDuration.value && !seconds ? 'Informe o tempo em minutos ou use o formato 32:15.' : '');
    metric('time').textContent = seconds ? clock(seconds) : '—';
    metric('pace').textContent = seconds && distanceKm ? clock(Math.round(seconds / distanceKm)) : '—';
    metric('speed').textContent = seconds && distanceKm ? `${number.format(3600 * distanceKm / seconds)} km/h` : '—';
  };
  form.addEventListener('input', update);
  update();
  form.addEventListener('formdata', ({ formData }) => {
    const seconds = durationSeconds(cardioDuration.value);
    const distanceKm = read(cardioDistance);
    formData.set('title', cardioTitle.value || cardioActivity.value);
    formData.set('category', 'Cardio');
    formData.set('minutes', String(Math.ceil(seconds / 60)));
    formData.set('sets', '0');
    formData.set('reps', '0');
    formData.set('load', distanceKm ? `${number.format(distanceKm)} km` : '');
    formData.set('workout', JSON.stringify({ template: false, exercises: [], cardio: {
      activity: cardioActivity.value, seconds, distanceKm, ascentMeters: read(cardioAscent),
      averageHr: read(cardioHeartRate), effort: read(cardioEffort),
    } }));
  });
}
