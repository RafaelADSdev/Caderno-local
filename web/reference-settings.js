import { quickCreateActions, referenceModuleIcon } from './reference-navigation.js';

const tabs = [
  ['account', 'Conta', 'account', 'perfil nome e-mail sessão sair backup restauração exportar'],
  ['appearance', 'Aparência', 'appearance', 'tema clima fonte tipografia cor capa paleta'],
  ['navigation', 'Navegação', 'catalog', 'barra flutuante dock menu lateral atalhos módulos personalizar criação rápida ilha dynamic island hyperisland xiaomi iphone'],
  ['modules', 'Módulos', 'manage-modules', 'ocultar visibilidade catálogo início organizar'],
  ['notifications', 'Notificações', 'reminders', 'lembretes avisos alerta vencimento tarefas ilha dynamic island hyperisland'],
  ['region', 'Idioma e região', 'events', 'português brasil moeda real dólar formatos data'],
  ['integrations', 'Integrações', 'files', 'arquivos json backup importar exportar dados'],
  ['shortcuts', 'Atalhos', 'focus', 'teclado ctrl k esc enter busca comando'],
  ['app', 'App', 'settings', 'aplicativo apresentação boas-vindas onboarding backup'],
];

const fold = (text) => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/\p{M}/gu, '');

function panel(title, description, body) {
  return `<section class="reference-settings-panel"><h3>${title}</h3>${description ? `<p>${description}</p>` : ''}${body ? `<div class="reference-settings-panel-body">${body}</div>` : ''}</section>`;
}

function buttons(items) {
  return `<div class="reference-settings-actions">${items.map(([type, id, text, primary]) => `<button type="button" class="button reference-button ${primary ? 'button-primary' : 'button-secondary'}" data-${type}="${id}">${text}</button>`).join('')}</div>`;
}

function readonlyField(label, value, html, type = 'text') {
  return `<label class="reference-settings-field"><span>${label}</span><input type="${type}" value="${html(value ?? '')}" readonly></label>`;
}

function preferencesField(title, preference, selected, choices, html) {
  return `<label class="reference-settings-field"><span>${title}</span><select data-settings-preference="${preference}">${choices.map(([key, label]) => `<option value="${html(key)}" ${String(key) === String(selected) ? 'selected' : ''}>${html(label)}</option>`).join('')}</select></label>`;
}

function profile({ account, html, nativeAccountAvailable, nativePlatform }) {
  if (!account) {
    const signIn = nativeAccountAvailable
      ? panel('Conta do Caderno', 'Entre para acessar e sincronizar seus registros entre aparelhos.', buttons([['action', 'open-native-account', 'Entrar na conta', true]]))
      : '';
    return signIn + panel('Dados neste aparelho', 'Os registros desta instalação são guardados localmente. Use o backup para levar seus dados a outro aparelho.',
      buttons([['view', 'backup', 'Abrir backup', true]]));
  }
  const initials = account?.name?.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]).join('').toLocaleUpperCase('pt-BR') || 'CL';
  return panel('Perfil', 'Seus dados de acesso ao Caderno.', `<div class="reference-settings-profile"><div class="reference-settings-avatar" aria-hidden="true">${html(initials)}</div><div class="reference-settings-fields">${readonlyField('Nome', account?.name, html)}${readonlyField('E-mail', account?.email, html, 'email')}</div></div>`)
    + panel('Sincronização', 'Os registros salvos nesta conta aparecem nos aparelhos conectados à mesma conta.', buttons([['action', 'refresh-account', 'Atualizar registros']]))
    + panel('Sessão', 'Gerencie o acesso à sua conta neste aparelho.', buttons([['action', 'logout', 'Sair da conta']]))
    + panel('Backup', 'Exporte seus registros ou restaure uma cópia dos seus dados.', buttons([['view', 'backup', 'Abrir backup']]))
    + (nativePlatform ? panel('Neste aparelho', 'Abra seus registros locais quando quiser.',
      `<a class="button reference-button button-secondary" href="/auth/${html(nativePlatform)}/local">Voltar ao modo local</a>`) : '');
}

function appearance({ preferences, climates, fonts, html }) {
  const themes = Object.entries(climates).map(([id, [label]]) => [id, label]);
  const fontOptions = Object.entries(fonts);
  return panel('Tema e tipografia', 'Escolha o clima e a fonte da interface.', `<div class="reference-settings-fields">${preferencesField('Clima', 'climate', preferences.climate, themes, html)}${preferencesField('Fonte', 'font', preferences.font, fontOptions, html)}</div>`)
    + panel('Capa do Início', 'Personalize a onda de cor que aparece na capa.', buttons([['view', 'appearance', 'Escolher cor da capa']]));
}

function navigation({ preferences, html, hiddenQuickActions }) {
  const shortcuts = quickCreateActions.map(([id, label, icon = id]) => `<label class="reference-settings-quick-option">${referenceModuleIcon(icon)}<span>${html(label)}</span><input type="checkbox" data-action="toggle-quick-create" value="${id}"${hiddenQuickActions.has(id) ? '' : ' checked'}></label>`).join('');
  return panel('Barra de navegação', 'Escolha onde aparecem os atalhos do Caderno.', preferencesField('Posição', 'nav', preferences.nav, [['floating', 'Barra flutuante'], ['fixed', 'Menu lateral']], html))
    + panel('Ilha Dinâmica', 'Acompanhe foco, treinos, atividade fixada e ações rápidas no topo, na Dynamic Island (iPhone) e no HyperIsland (Xiaomi).',
      `<div class="reference-settings-fields">${preferencesField('Exibição no topo', 'islandMode', preferences.islandMode ?? 'always', [['always', 'Sempre visível (resumo e ações)'], ['active', 'Apenas com atividade ao vivo'], ['off', 'Oculta']], html)}${preferencesField('Dynamic Island no iPhone (áudio)', 'islandAudio', preferences.islandAudio ?? 'silent', [['silent', 'Silencioso (manter na Ilha e Tela Bloqueada)'], ['ambient', 'Som ambiente suave de foco'], ['off', 'Desativado']], html)}</div>`)
    + panel('Criação rápida', 'Escolha quais atalhos aparecem ao tocar no botão + no celular.', `<div class="reference-settings-quick-options" aria-label="Atalhos de criação rápida" role="group">${shortcuts}</div>${buttons([['action', 'reset-quick-create', 'Restaurar atalhos padrão']])}`);
}

function region({ preferences, currencies, html }) {
  return panel('Idioma e região', 'A interface e as datas são exibidas em português do Brasil.', readonlyField('Idioma da interface', 'Português (Brasil)', html))
    + panel('Moeda', 'Escolha o símbolo e a formatação dos valores do Caderno.', preferencesField('Moeda padrão', 'currency', preferences.currency, Object.entries(currencies).map(([id, label]) => [id, `${label} · ${id}`]), html));
}

const pages = {
  account: profile,
  appearance,
  navigation,
  modules: () => panel('Organizar módulos', 'Escolha quais módulos aparecem no catálogo e no Início.', buttons([['view', 'manage-modules', 'Organizar módulos', true]])),
  notifications: () => panel('Avisos no Caderno', 'O sino reúne os lembretes pendentes com data até hoje. Crie ou edite seus avisos em Lembretes.', buttons([['view', 'reminders', 'Abrir lembretes', true]])),
  region,
  integrations: () => panel('Portabilidade de dados', 'Importe ou exporte os registros do Caderno em um arquivo JSON.', buttons([['view', 'backup', 'Abrir backup']])),
  shortcuts: () => panel('Teclado', '', `<dl class="reference-settings-keys"><div><dt>Abrir o catálogo de módulos</dt><dd><kbd>Ctrl</kbd> <kbd>K</kbd></dd></div><div><dt>Abrir o primeiro resultado de uma busca</dt><dd><kbd>Enter</kbd></dd></div><div><dt>Fechar o catálogo</dt><dd><kbd>Esc</kbd></dd></div></dl>`),
  app: () => panel('Apresentação', 'Reveja a apresentação e ajuste suas preferências iniciais.', buttons([['view', 'welcome', 'Rever apresentação']]))
    + panel('Dados do Caderno', 'Abra o backup para salvar uma cópia dos registros.', buttons([['view', 'backup', 'Abrir backup']])),
};

export function renderReferenceSettings({ account, heading, html, tab, preferences = {}, hiddenQuickActions = new Set(), climates = {}, fonts = [], currencies = {}, nativeAccountAvailable = false, nativePlatform }) {
  const active = tabs.find(([key]) => key === tab) ?? tabs[0];
  return `<div class="reference-settings" data-settings-level="${tab === 'list' ? 'list' : 'detail'}">
    ${heading('Configurações', 'Tudo do Caderno em um lugar. Procure pelo nome ou navegue pelas categorias.')}
    <label class="reference-settings-search">${referenceModuleIcon('search')}<input type="search" aria-label="Buscar nas configurações" placeholder="Buscar nas configurações..." autocomplete="off" spellcheck="false"></label>
    <div class="reference-settings-layout">
      <nav class="reference-settings-menu" aria-label="Categorias das configurações">
        ${tabs.map(([key, label, icon, keywords]) => `<button type="button" data-settings-tab="${key}" data-settings-keywords="${html(keywords)}" ${key === active[0] ? 'aria-current="page"' : ''}><span class="reference-settings-icon">${referenceModuleIcon(icon)}</span><span>${label}</span></button>`).join('')}
      </nav>
      <section class="reference-settings-content" aria-labelledby="reference-settings-category">
        <button type="button" class="reference-settings-back" data-settings-tab="list"><span aria-hidden="true">‹</span> Configurações</button>
        <h2 id="reference-settings-category" tabindex="-1">${active[1]}</h2>
        ${pages[active[0]]({ account, preferences, hiddenQuickActions, climates, fonts, currencies, html, nativeAccountAvailable, nativePlatform })}
      </section>
      <p class="reference-settings-empty" role="status" hidden>Nenhuma configuração encontrada.</p>
    </div>
  </div>`;
}

export function positionReferenceSettings(container) {
  const search = container.querySelector('.reference-settings-search input');
  if (!search || search.dataset.settingsSearchReady) return;
  search.dataset.settingsSearchReady = 'true';
  const categories = [...container.querySelectorAll('.reference-settings-menu [data-settings-tab]')];
  const selected = container.querySelector('.reference-settings-content');
  const empty = container.querySelector('.reference-settings-empty');
  const filter = () => {
    const words = fold(search.value.trim()).split(/\s+/).filter(Boolean);
    let hasResults = false;
    for (const tab of categories) {
      const name = fold(`${tab.textContent} ${tab.dataset.settingsKeywords}`);
      tab.hidden = !words.every((word) => name.includes(word));
      hasResults ||= !tab.hidden;
    }
    selected.hidden = Boolean(container.querySelector('[data-settings-tab][aria-current][hidden]'));
    empty.hidden = hasResults;
  };
  search.addEventListener('input', filter);
  search.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const first = categories.find((tab) => !tab.hidden);
      if (first) {
        event.preventDefault();
        first.click();
      }
    } else if (event.key === 'Escape' && search.value) {
      search.value = '';
      filter();
    }
  });
  filter();
}
