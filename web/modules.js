import { projectColors, projectColorLabel } from './project-palette.js';

const date = (key = 'date', label = 'Data') => ({ key, label, type: 'date' });
const text = (key, label, max = 160) => ({ key, label, type: 'text', max });
const notes = (label = 'Observações') => ({ key: 'details', label, type: 'textarea', max: 12000 });
const number = (key, label, max = 1000000) => ({ key, label, type: 'number', max });
const choice = (key, label, ...options) => ({ key, label, type: 'select', options });
const time = { key: 'time', label: 'Hora', type: 'time' };
const link = (key, label, collection) => ({ key, label, type: 'reference', collection });
const amount = { key: 'cents', label: 'Valor (R$)', type: 'money' };
const optionalAmount = (key, label) => ({ key, label, type: 'money', optional: true });

export const habitFrequencies = ['daily', 'weekday', 'weekly', 'selected'];
export const habitModes = ['continuous', 'challenge'];
export const accentColors = ['violet', 'blue', 'green', 'amber', 'rose', 'teal', 'red', 'orange', 'olive', 'slate'];
export const goalAreas = ['Carreira', 'Saúde', 'Finanças', 'Estudos', 'Pessoal'];
export const homeWeekdays = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];

export function sleepMinutes(bedtime, wakeTime) {
  const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!time.test(bedtime) || !time.test(wakeTime)) return 0;
  const toMinutes = (value) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
  return (toMinutes(wakeTime) - toMinutes(bedtime) + 1440) % 1440;
}

export function sleepDuration(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} h` : '', remainder || !hours ? `${remainder} min` : ''].filter(Boolean).join(' ');
}
export const trainingCategories = [
  'Musculação', 'CrossFit', 'Hyrox', 'Full body', 'Funcional', 'Calistenia',
  'Corrida', 'Bike', 'Natação', 'Luta', 'Yoga / alongamento', 'Esporte', 'Outro', 'Cardio', 'Mobilidade',
];

export const collections = {
  projects: { label: 'Projetos', singular: 'projeto', description: 'Planeje entregas, associe clientes e acompanhe tarefas vinculadas.', fields: [choice('status', 'Etapa', 'Planejado', 'Em andamento', 'Concluído'), choice('category', 'Categoria', 'Pessoal', 'Acadêmico', 'Profissional', 'Freelance'), date('date', 'Prazo'), link('client', 'Cliente', 'clients'), notes('Plano e próximos passos'), { ...choice('color', 'Cor', ...projectColors), optionLabel: projectColorLabel }, number('estimateHours', 'Horas estimadas', 10000)] },
  work: { label: 'Trabalho', singular: 'registro de trabalho', description: 'Registre tempo investido e entregas por projeto.', fields: [date(), number('minutes', 'Minutos', 1440), link('project', 'Projeto', 'projects'), notes('Atividades realizadas')] },
  events: { label: 'Calendário', singular: 'compromisso', description: 'Veja os compromissos e os prazos das tarefas no mês.', fields: [date(), time, number('duration', 'Duração em minutos', 1440), date('endDate', 'Último dia (opcional)'), text('place', 'Local'), choice('repeat', 'Repetição', 'Nunca', 'Diária', 'Semanal', 'Mensal'), notes()] },
  reminders: { label: 'Lembretes', singular: 'lembrete', description: 'Registre avisos com data e hora para consultar quando abrir o app.', fields: [date(), time, choice('status', 'Estado', 'Pendente', 'Feito'), choice('repeat', 'Repetir', 'Nunca', 'Horária', 'Diária', 'Intervalo', 'Semanal', 'Mensal'), number('intervalDays', 'Intervalo em dias', 365), notes()] },
  goals: { label: 'Metas', singular: 'meta', description: 'Defina um alvo, atualize o progresso e acompanhe o prazo.', fields: [number('target', 'Quantidade-alvo'), number('value', 'Progresso atual'), text('unit', 'Unidade', 42), date('date', 'Prazo'), notes(), choice('area', 'Área da vida', '', ...goalAreas), text('metric', 'Métrica de sucesso', 160), { ...choice('color', 'Cor de destaque', ...accentColors), optionLabel: accentColorLabel }] },
  wishes: { label: 'Desejos', singular: 'desejo', description: 'Guarde o que pretende comprar.', fields: [optionalAmount('cents', 'Preço estimado'), { key: 'url', label: 'Link da loja', type: 'url', max: 2048 }, notes()] },
  financeSubscriptions: { label: 'Assinaturas', singular: 'assinatura', fields: [
    { key: 'cents', label: 'Valor mensal', type: 'money' }, { ...number('dayOfMonth', 'Dia da cobrança', 31), min: 1 },
    choice('category', 'Categoria', 'Assinaturas', 'Moradia', 'Serviços', 'Saúde', 'Educação', 'Outros'),
    choice('scope', 'Uso', 'Pessoal', 'Profissional'), choice('status', 'Estado', 'Ativa', 'Pausada'),
  ] },
  home: { label: 'Lar', singular: 'item doméstico', description: 'Controle compras, manutenção e tarefas da casa.', fields: [choice('category', 'Categoria', 'Compras', 'Manutenção', 'Rotina'), text('room', 'Cômodo', 80), choice('status', 'Estado', 'Pendente', 'Feito'), date(), choice('repeat', 'Repetir', 'Nunca', 'Diária', 'Semanal', 'Mensal'), notes()] },
  baby: { label: 'Bebê', singular: 'registro do bebê', description: 'Registre mamadas, sono, alimentação, trocas e marcos.', fields: [choice('category', 'Tipo', 'Mamada', 'Alimentação', 'Sono', 'Troca', 'Marco'), date(), time, text('measure', 'Volume ou duração', 42), notes()] },
  health: { label: 'Saúde', singular: 'registro de bem-estar', description: 'Anote medidas, cuidados, alimentação, hidratação, consultas e sono.', fields: [choice('category', 'Tipo', 'Sono', 'Hidratação', 'Alimentação', 'Medida', 'Consulta', 'Cuidado'), date(), time, text('measure', 'Quantidade ou medida', 64), notes()] },
  mealPlans: { label: 'Plano de refeições', singular: 'refeição planejada', fields: [date('starts', 'Dia inicial'), { ...time, label: 'Horário planejado' }, notes('Descrição da refeição')] },
  training: { label: 'Academia', singular: 'treino', description: 'Guarde séries, cargas e sessões de cardio no histórico.', fields: [date(), choice('category', 'Atividade', ...trainingCategories), number('minutes', 'Minutos', 1440), number('sets', 'Séries', 1000), number('reps', 'Repetições', 480000), text('load', 'Carga ou distância', 64), notes('Exercícios e observações')] },
  studies: { label: 'Estudos', singular: 'estudo', description: 'Planeje as matérias, defina uma carga semanal e programe revisões.', fields: [
    text('subject', 'Curso ou grupo'), date('date', 'Data-alvo (opcional)'), choice('status', 'Etapa', 'A estudar', 'Estudando', 'Revisado'),
    number('weeklyHours', 'Horas disponíveis por semana', 168), { key: 'subjects', label: 'Matérias (uma por linha)', type: 'textarea', max: 2400 },
    choice('experience', 'Experiência anterior (opcional)', '', 'Primeiros estudos', 'Já estudei o assunto', 'Estou retomando'),
    choice('studyPeriod', 'Período preferido (opcional)', '', 'Manhã', 'Tarde', 'Noite', 'Horário variável'),
    choice('studyBlock', 'Duração preferida do bloco (opcional)', '', '15 min', '25 min', '50 min'), notes('Conteúdo e perguntas'),
  ] },
  studyCards: { label: 'Flashcards', singular: 'flashcard', fields: [link('topic', 'Tópico', 'studies'), date('date', 'Revisar em'), date('reviewed', 'Última revisão'), notes('Resposta')] },
  reading: { label: 'Leitura', singular: 'livro', description: 'Monte sua estante e acompanhe as páginas de cada livro.', fields: [text('author', 'Autor'), choice('status', 'Etapa', 'Quero ler', 'Lendo', 'Lido'), number('target', 'Total de páginas'), number('value', 'Páginas lidas'), number('rating', 'Nota de 0 a 5', 5), notes('Resenha e destaques')] },
  media: { label: 'Filmes e séries', singular: 'título', description: 'Organize o que quer assistir e guarde suas avaliações.', fields: [choice('category', 'Tipo', 'Filme', 'Série', 'Documentário'), choice('status', 'Etapa', 'Quero assistir', 'Assistindo', 'Concluído'), number('rating', 'Nota de 0 a 5', 5), notes('Resenha')] },
  diary: { label: 'Diário', singular: 'entrada', description: 'Registre o que aconteceu no dia e como você se sentiu.', fields: [date(), choice('category', 'Tipo de entrada', 'Escrita livre', 'Devocional', 'Oração / carta para Jesus', 'Carta para o futuro', 'Gratidão'), choice('mood', 'Humor', 'Bem', 'Neutro', 'Cansado', 'Tenso', 'Muito bem'), choice('energy', 'Energia', '', 'Muito baixa', 'Baixa', 'Média', 'Alta', 'Muito alta'), notes('Texto da entrada')] },
  news: { label: 'Notícias', singular: 'artigo', description: 'Guarde artigos e links em uma lista de leitura local.', fields: [text('source', 'Fonte'), { key: 'url', label: 'Endereço do artigo', type: 'url', max: 2048 }, date(), choice('category', 'Categoria', 'Principais', 'Tecnologia', 'Economia'), choice('status', 'Leitura', 'Para ler', 'Lido'), notes('Resumo')] },
  clients: { label: 'Clientes', singular: 'cliente', description: 'Mantenha contatos e encontre os projetos e cobranças relacionados.', fields: [text('company', 'Empresa'), text('contact', 'Contato principal'), { ...text('email', 'E-mail', 254), type: 'email' }, { ...text('phone', 'Telefone', 40), type: 'tel' }, { key: 'website', label: 'Site', type: 'url', max: 2048 }, text('city', 'Cidade / Estado'), date('date', 'Cliente desde'), choice('status', 'Estado', 'Ativo', 'Em contato', 'Arquivado'), choice('pipeline', 'Etapa do funil', '', 'Descoberta', 'Proposta', 'Negociação', 'Fechado'), optionalAmount('estimatedCents', 'Valor estimado'), optionalAmount('recurringCents', 'Receita mensal recorrente'), notes()] },
  invoices: { label: 'Cobranças', singular: 'cobrança', description: 'Acompanhe valores, vencimentos e recebimentos por cliente.', fields: [link('client', 'Cliente', 'clients'), link('project', 'Projeto', 'projects'), date('date', 'Vencimento'), amount, choice('status', 'Estado', 'Em aberto', 'Pago', 'Cancelado'), notes()] },
  files: { label: 'Arquivos', singular: 'arquivo', description: 'Guarde um índice local de documentos, pastas e referências.', fields: [text('location', 'Endereço ou caminho', 1500), choice('category', 'Tipo', 'Documento', 'Pasta', 'Imagem', 'Outro'), link('project', 'Projeto', 'projects'), date(), notes()] },
};

export const moduleGroups = [
  ['Planejamento', ['tasks', 'projects', 'board', 'work', 'events', 'reminders', 'goals', 'habits', 'home']],
  ['Pessoal', ['baby', 'health', 'training', 'finance', 'studies', 'reading', 'comics', 'media', 'notes', 'diary', 'news']],
  ['Trabalho e análise', ['clients', 'invoices', 'review', 'focus', 'analytics', 'files']],
];

export const moduleLabels = {
  ...Object.fromEntries(moduleGroups.flatMap(([, group]) => group).filter((id) => Object.hasOwn(collections, id)).map((id) => [id, collections[id].label])),
  tasks: 'Tarefas', board: 'Kanban', habits: 'Hábitos', finance: 'Finanças', notes: 'Notas',
  review: 'Revisão', focus: 'Produtividade', analytics: 'Analytics', comics: 'HQs e PDFs',
};

export const taskStatuses = ['Backlog', 'Fila', 'Em andamento', 'Em revisão', 'Concluída'];
export const taskStatusLabel = (status) => ({ Fila: 'A fazer', 'Em andamento': 'Em progresso' })[status] ?? status;
export const priorities = ['Normal', 'Alta', 'Baixa', 'Urgente', 'Média'];

export function accentColorLabel(color) {
  return { violet: 'Violeta', blue: 'Azul', green: 'Verde', amber: 'Âmbar', rose: 'Rosa', teal: 'Turquesa', red: 'Vermelho', orange: 'Laranja', olive: 'Oliva', slate: 'Cinza' }[color];
}

export function occurrence(item, day) {
  if (!item.date || item.date > day) return false;
  if (item.date === day || (item.endDate && day <= item.endDate) || item.repeat === 'Diária') return true;
  if (item.repeat === 'Mensal') return item.date.slice(8) === day.slice(8);
  return item.repeat === 'Semanal'
    && (Date.parse(day) - Date.parse(item.date)) % 604800000 === 0;
}

export function reminderOccurs(item, day) {
  if (item.status !== 'Pendente' || !item.date || day < item.date) return false;
  if (item.repeat === 'Horária') return true;
  if (item.repeat === 'Intervalo') {
    return (Date.parse(day) - Date.parse(item.date)) / 86400000 % (item.intervalDays || 1) === 0;
  }
  return occurrence(item, day);
}

export function reminderDueTime(item, now, today) {
  if (item.status !== 'Pendente' || !item.date || today < item.date) return undefined;
  const [hours, minutes] = (item.time || '00:00').split(':').map(Number);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const start = hours * 60 + minutes;
  if (item.repeat === 'Horária') {
    if (today === item.date && nowMinutes < start) return undefined;
    const hour = now.getHours() - Number(now.getMinutes() < minutes);
    if (hour < 0) return undefined;
    return [hour, minutes].map((part) => String(part).padStart(2, '0')).join(':');
  }
  if (item.repeat === 'Nunca' || !item.repeat) {
    if (today > item.date || nowMinutes >= start) return item.time ?? '';
  } else if (reminderOccurs(item, today) && nowMinutes >= start) {
    return item.time ?? '';
  }
  return undefined;
}

export function isHabitScheduled(habit, day) {
  if (habit.group || (habit.starts && day < habit.starts) || (habit.mode === 'challenge' && habit.until && day > habit.until)) return false;
  const weekday = new Date(`${day}T12:00:00`).getDay();
  if (habit.frequency === 'weekday') return weekday >= 1 && weekday <= 5;
  if (habit.frequency === 'selected') return habit.weekdays.includes(weekday);
  return true;
}

export function captureTask(input, now = new Date()) {
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const localDate = value => [value.getFullYear(), value.getMonth() + 1, value.getDate()]
    .map((part, index) => String(part).padStart(index ? 2 : 4, '0')).join('-');
  const tag = input.match(/(?:^|\s)#([\p{L}\p{N}_-]{1,36})(?=\s|$)/u)?.[1] ?? '';
  const priority = { alta: 'Alta', baixa: 'Baixa', urgente: 'Urgente', média: 'Média', media: 'Média' }[input.match(/(?:^|\s)!(alta|baixa|urgente|m[eé]dia)\b/i)?.[1]?.toLowerCase()] ?? 'Normal';
  const explicit = input.match(/(?:^|\s)(\d{4}-\d{2}-\d{2})(?=\s|$)/)?.[1];
  const valid = explicit && Number.isFinite(Date.parse(explicit)) && new Date(explicit).toISOString().startsWith(explicit);
  const due = valid ? explicit : /\bamanh[ãa](?=\s|$)/i.test(input) ? localDate(tomorrow) : /\bhoje\b/i.test(input) ? localDate(now) : '';
  const clock = input.match(/(?:^|\s)([01]?\d|2[0-3])(?:h(?=\s|$)|h([0-5]\d)\b|:([0-5]\d)\b)/i);
  const time = clock ? clock[1].padStart(2, '0') + ':' + (clock[2] ?? clock[3] ?? '00') : '';
  const title = input.replace(/(?:^|\s)#[\p{L}\p{N}_-]{1,36}(?=\s|$)/gu, ' ')
    .replace(/(?:^|\s)!(alta|baixa|urgente|m[eé]dia)\b/gi, ' ')
    .replace(/\b(?:hoje|amanh[ãa])(?=\s|$)/gi, ' ')
    .replace(valid ? explicit : /$^/, '')
    .replace(clock?.[0] ?? /$^/, ' ')
    .replace(/\s+/g, ' ').trim();
  return { title, tag, due, time, priority };
}
