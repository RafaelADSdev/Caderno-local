'use strict';

const title = document.querySelector('#account-title');
const subtitle = document.querySelector('#account-description');
const body = document.querySelector('#account-view');
const feedback = document.querySelector('#access-feedback');
const route = location.pathname;
const parameters = new URLSearchParams(location.search);
const accessPlatform = parameters.get('platform');
const nativePlatform = navigator.userAgent.includes('CadernoLocalWindows') ? 'windows'
  : navigator.userAgent.includes('CadernoLocalAndroid') ? 'android'
  : ['android', 'windows'].includes(accessPlatform) ? accessPlatform : '';
const googleIcon = '<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="#4285f4" d="M21.5 12.2c0-.7-.1-1.4-.2-2H12v3.7h5.3a4.5 4.5 0 0 1-2 3v2.5h3.2a9.6 9.6 0 0 0 3-7.2z"/><path fill="#34a853" d="M12 22c2.7 0 5-.9 6.5-2.6l-3.2-2.5c-.9.6-2 1-3.3 1-2.6 0-4.8-1.7-5.6-4.1H3.1v2.5A10 10 0 0 0 12 22z"/><path fill="#fbbc05" d="M6.4 13.8a6.1 6.1 0 0 1 0-3.6V7.7H3.1a10 10 0 0 0 0 8.6z"/><path fill="#ea4335" d="M12 6.1a5.4 5.4 0 0 1 3.8 1.5l2.9-2.8A9.7 9.7 0 0 0 12 2a10 10 0 0 0-8.9 5.7l3.3 2.5c.8-2.4 3-4.1 5.6-4.1z"/></svg>';
const appleIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M16.1 5.2a4 4 0 0 0 .9-3.1c-1.1.1-2.4.9-3.1 1.7-.6.7-1.1 1.9-1 3 1.2.1 2.4-.6 3.2-1.6zm4.8 12.6c-.4 1-2 4.1-3.8 4.2-1.1 0-1.5-.7-3-.7s-2 .7-3.1.7c-1.9.1-4.6-3.8-4.9-7.7-.3-4 1.9-6.4 4.5-6.4 1.3 0 2.4.7 3.1.7.7 0 2-.8 3.6-.7 1.4.1 2.5.7 3.3 1.9-2.8 1.6-2.3 5.6.3 6.5z"/></svg>';
const eye = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.7"/></svg>';
const email = '<div class="access-field"><label for="email">E-mail</label><input id="email" name="email" type="email" autocomplete="email" placeholder="voce@email.com" maxlength="254" required></div>';
const terms = '<a href="/sobre-dados">uso deste app e seus dados</a>';

const previews = {
  overview: ['Seu dia', 'num lugar só.', 'Tarefas, estudos, treinos, hábitos e finanças em um só espaço.', 0],
  routine: ['Organize', 'a sua rotina.', 'Escolha o que aparece no Início e acesse os módulos que mais usa.', 33],
  appearance: ['Deixe com', 'a sua cara.', 'Ajuste as cores, a fonte e os atalhos do seu caderno.', -32],
};
const scene = document.querySelector('.access-scene');
const sceneTitle = document.querySelector('#scene-title');
const sceneAccent = document.querySelector('#scene-accent');
const sceneDescription = document.querySelector('#scene-description');
const wave = scene.querySelector('chromatic-wave');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let previewAnimation;

function showPreview(key, animate = false) {
  const [lead, accent, description, shift] = previews[key];
  sceneTitle.textContent = lead;
  sceneAccent.textContent = accent;
  sceneDescription.textContent = description;
  wave.setAttribute('shift', String(shift));
  for (const button of scene.querySelectorAll('[data-access-preview]')) {
    button.setAttribute('aria-pressed', String(button.dataset.accessPreview === key));
  }
  if (animate && !reducedMotion.matches) {
    previewAnimation?.cancel();
    previewAnimation = sceneTitle.closest('.access-message').animate([
      { opacity: .82, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' },
    ], { duration: 240, easing: 'ease-out' });
  }
}

scene.addEventListener('click', (event) => {
  const button = event.target.closest('[data-access-preview]');
  if (button && Object.hasOwn(previews, button.dataset.accessPreview)) showPreview(button.dataset.accessPreview, true);
});

function password({ variant, recovery = false, label }) {
  const creating = variant === 'new-password';
  return `<div class="access-field"><div class="access-field-top"><label for="password">${label ?? (creating ? 'Nova senha' : 'Senha')}</label>
      ${recovery ? '<a href="/recuperar-senha" data-access-screen="/recuperar-senha">Esqueci minha senha</a>' : ''}</div>
    <div class="password-wrap"><input id="password" name="password" type="password" autocomplete="${variant}" placeholder="${creating ? 'Mínimo 8 caracteres' : 'Sua senha'}" minlength="8" maxlength="128" required>
      <button type="button" class="password-toggle" aria-label="Mostrar senha" aria-pressed="false">${eye}</button></div></div>`;
}

const retype = '<div class="access-field"><label for="confirmation">Confirmar nova senha</label><input id="confirmation" name="confirmation" type="password" autocomplete="new-password" placeholder="Repita a nova senha" minlength="8" maxlength="128" required></div>';
const submit = (text) => `<button class="access-button access-submit" type="submit">${text}</button>`;
const back = (question = '') => `<p class="access-foot">${question} <a href="/login">Entrar</a></p>`;

const screens = {
  '/login': {
    title: 'Entrar no Caderno', description: 'Acesse seu caderno e retome de onde parou.',
    endpoint: 'login',
    layout: `<div data-access-social hidden></div>
    <form class="access-form">${email}${password({ variant:'current-password', recovery:true })}${submit('Entrar')}</form>
    <p class="access-foot" data-access-registration>Ainda não tem conta? <a href="/cadastro">Criar conta</a></p>
    <p class="access-privacy">Ao entrar, consulte as informações de ${terms}.</p>`,
  },
  '/cadastro': {
    title: 'Criar sua conta', description: 'Comece a organizar seu dia.',
    endpoint: 'register',
    layout: `<div data-access-social hidden></div><form class="access-form">
      <div class="access-field"><label for="name">Nome</label><input name="name" id="name" autocomplete="name" minlength="2" maxlength="100" placeholder="Como quer ser chamado" required></div>
      ${email}${password({ variant:'new-password', label:'Senha' })}${retype}
      <details class="access-invitation"><summary>Tenho um código de convite</summary><div class="access-field"><label for="invitation">Código de convite</label><input id="invitation" name="invitation" maxlength="128" autocomplete="off"></div></details>
      <label class="access-consent"><input name="accepted" type="checkbox" required><span>Li as informações de ${terms} e concordo em criar a conta.</span></label>
      ${submit('Criar conta')}
    </form>${back('Já tem conta?')}`,
  },
  '/criar-senha': {
    title: 'Crie uma senha para o Caderno',
    description: 'Com uma senha, você também poderá acessar o Caderno com seu e-mail.',
    endpoint: 'account/password',
    layout: `<form class="access-form">${password({ variant:'new-password' })}${retype}${submit('Salvar senha')}</form>
      <p class="access-foot"><a href="/inicio">Continuar sem senha</a></p>`,
  },
  '/recuperar-senha': {
    title: 'Recuperar senha', description: 'Digite o e-mail da sua conta para receber o link de criação de uma nova senha.',
    endpoint: 'forgot',
    layout: `<form class="access-form">${email}${submit('Enviar link')}</form>
      <p class="access-foot"><a href="/login" data-access-screen="/login">Voltar para o login</a></p>
      <p class="access-privacy">Consulte as informações de ${terms}.</p>`,
  },
  '/nova-senha': {
    title: 'Redefinir senha', description: 'Escolha uma nova senha para acessar sua conta.',
    endpoint: 'reset',
    layout: `<form class="access-form">${password({ variant:'new-password' })}${retype}${submit('Salvar nova senha')}</form>${back()}`,
  },
  '/confirmar-email': {
    title: 'Confirme seu e-mail', description: 'Use este link para liberar o acesso à sua conta.',
    endpoint: 'confirm',
    layout: `<form class="access-form">${submit('Confirmar e-mail')}</form>${back()}`,
  },
  '/sobre-dados': {
    title: 'Sobre seus dados', description: 'Informações sobre esta instalação do Caderno Local.',
    layout: `<div class="access-info">
      <p>A conta usa seu nome e e-mail para identificar seu acesso. A senha é protegida antes de ser armazenada.</p>
      <p>Os registros criados depois de entrar ficam associados à sua conta no servidor desta instalação. Na edição local para Windows e Android, os registros ficam no aparelho.</p>
      <p>O login social, quando configurado, abre a página do provedor escolhido. Use Backup para exportar uma cópia dos seus registros.</p>
      <h3>Google Drive na biblioteca de HQs e PDFs</h3>
      <p>Se você conectar o Google Drive, o Caderno pede acesso somente leitura para listar as pastas que você escolher e abrir os arquivos CBR, CBZ e PDF dentro delas. Os arquivos são baixados direto do Google para o seu aparelho, onde as páginas e as capas são preparadas. O servidor não guarda nem lê o conteúdo deles.</p>
      <p>O servidor guarda o identificador e o nome das pastas escolhidas, o progresso e o tempo de leitura de cada arquivo aberto e o e-mail da conta Google conectada. A autorização do Google fica cifrada e serve só para gerar acessos temporários aos seus próprios aparelhos.</p>
      <p>Os dados do Google Drive não são vendidos, compartilhados com terceiros nem usados para publicidade ou treinamento de modelos. O uso e a transferência de informações recebidas das APIs do Google seguem a <a href="https://developers.google.com/terms/api-services-user-data-policy" rel="noreferrer">Política de dados do usuário dos serviços de API do Google</a>, incluindo os requisitos de uso limitado.</p>
      <p>Para remover o acesso, use Desconectar na biblioteca ou revogue o Caderno em <a href="https://myaccount.google.com/permissions" rel="noreferrer">myaccount.google.com/permissions</a>. Ao desconectar, a autorização é apagada do servidor e revogada no Google. Capas e HQs guardadas offline ficam só no aparelho e podem ser apagadas na biblioteca.</p>
    </div>${back('Voltar para')}`,
  },
};

function show(message, error = false) {
  feedback.hidden = false;
  feedback.dataset.error = String(error);
  feedback.textContent = message;
}

let screen;
let settings;
const providers = {
  google: ['Continuar com o Google', googleIcon],
  apple: ['Continuar com a Apple', appleIcon],
};

function availableProviders() {
  if (!Array.isArray(settings?.providers)) return [];
  if (nativePlatform) return settings[`${nativePlatform}Google`] && settings.providers.includes('google') ? ['google'] : [];
  return Object.keys(providers).filter((provider) => settings.providers.includes(provider));
}

function showProviders() {
  const container = body.querySelector('[data-access-social]');
  if (!container) return;
  const registration = screen.endpoint === 'register';
  const available = registration ? availableProviders().filter((provider) => provider === 'google') : availableProviders();
  const separator = registration
    ? settings?.register === false ? '' : '<div class="access-separator">ou crie com e-mail</div>'
    : '<div class="access-separator">ou entre com e-mail</div>';
  container.hidden = available.length === 0;
  container.innerHTML = available.length ? `<div class="access-providers">${available.map((provider) => {
    const [label, icon] = providers[provider];
    return `<button type="button" class="access-button access-button-${provider}" data-provider="${provider}">${icon}${registration ? 'Criar conta com o Google' : label}</button>`;
  }).join('')}</div>${separator}` : '';
}

function applyAccessSettings() {
  showProviders();
  const registration = body.querySelector('[data-access-registration]');
  const recovery = body.querySelector('[data-access-screen="/recuperar-senha"]');
  const canRegisterWithGoogle = availableProviders().includes('google');
  if (registration) registration.hidden = settings?.register === false && !canRegisterWithGoogle;
  if (recovery) recovery.hidden = settings?.reset === false;
  if (screen.endpoint === 'register' && settings?.register === false) {
    body.querySelector('form').hidden = true;
    subtitle.textContent = canRegisterWithGoogle
      ? 'O Google confirma seu e-mail. Depois, você pode escolher uma senha para entrar no Caderno com esse e-mail.'
      : 'O cadastro está indisponível nesta instalação.';
  }
  if (['forgot', 'reset'].includes(screen.endpoint) && settings?.reset === false) {
    body.querySelector('form').hidden = true;
    subtitle.textContent = availableProviders().includes('google') ? 'Se você entra com o Google, recupere o acesso pela sua conta Google.' : 'A recuperação por e-mail está indisponível nesta instalação.';
  }
}

function keepNativeAccess(container) {
  if (!nativePlatform) return;
  for (const link of container.querySelectorAll('a[href]')) {
    const address = new URL(link.href, location.origin);
    if (address.origin !== location.origin || !Object.hasOwn(screens, address.pathname)) continue;
    address.searchParams.set('platform', nativePlatform);
    link.href = address.pathname + address.search;
  }
}

function display(path) {
  screen = Object.hasOwn(screens, path) ? screens[path] : screens['/login'];
  title.textContent = screen.title;
  subtitle.textContent = screen.description;
  body.innerHTML = screen.layout;
  scene.toggleAttribute('data-compact', screen.endpoint !== 'login');
  showPreview(screen.endpoint === 'register' ? 'routine' : 'overview');
  applyAccessSettings();
  keepNativeAccess(body);
  document.title = screen.title + ' · Caderno Local';
  feedback.hidden = true;
}
display(route);
keepNativeAccess(scene);
const localAccess = document.querySelector('#access-local');
localAccess.hidden = !nativePlatform;
if (nativePlatform) localAccess.querySelector('a').href = `/auth/${nativePlatform}/local`;

const config = fetch('/api/settings').then((response) => response.ok ? response.json() : null)
  .then((value) => {
    settings = value;
    applyAccessSettings();
    if (value?.supabaseLogin && value.register !== false && screen.endpoint === 'register') {
      subtitle.textContent = 'Crie uma conta do Caderno. Se você já tem uma conta confirmada no Supabase, pode entrar direto.';
    }
    return value;
  }).catch(() => null);
const accessMessages = {
  erro: 'O provedor não concluiu a entrada. Tente novamente.',
  conta: 'Já existe um acesso com este e-mail. Use o método original.',
  limite: 'Aguarde alguns minutos antes de tentar novamente.',
  indisponivel: 'Este provedor ainda precisa ser conectado à sua instalação.',
};
const access = parameters.get('acesso');
if (access && Object.hasOwn(accessMessages, access)) show(accessMessages[access], true);

body.addEventListener('click', async (event) => {
  const next = event.target.closest('[data-access-screen]')?.dataset.accessScreen;
  if (next && route === '/login') {
    event.preventDefault();
    const address = body.querySelector('#email')?.value ?? '';
    display(next);
    body.querySelector('#email').value = address;
    title.focus();
    return;
  }
  const toggle = event.target.closest('.password-toggle');
  if (toggle) {
    const input = document.querySelector('#password');
    const shown = input.type === 'password';
    input.type = shown ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(shown));
    toggle.setAttribute('aria-label', shown ? 'Ocultar senha' : 'Mostrar senha');
    return;
  }
  const providerButton = event.target.closest('[data-provider]');
  const provider = providerButton?.dataset.provider;
  if (!provider) return;
  await config;
  if (!availableProviders().includes(provider)) return show(accessMessages.indisponivel, true);
  const registering = route === '/cadastro' && provider === 'google';
  if (!nativePlatform) return location.assign('/auth/social/' + provider + (registering ? '?intent=register' : ''));
  if (providerButton.disabled) return;
  providerButton.disabled = true;
  feedback.hidden = true;
  try {
    const response = await fetch(`/auth/${nativePlatform}/start?provider=google` + (registering ? '&intent=register' : ''));
    if (!response.ok) throw new Error('provider');
    const { url } = await response.json();
    const address = new URL(url, location.origin);
    if (address.origin !== location.origin || address.pathname !== `/auth/${nativePlatform}/browser` || !address.searchParams.get('flow')) {
      throw new Error('provider');
    }
    return location.assign(address.href);
  } catch {
    show('Não foi possível abrir o Google. Tente novamente.', true);
  } finally {
    providerButton.disabled = false;
  }
});

body.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('[type=submit]');
  if (button.disabled) return;
  const payload = Object.fromEntries(new FormData(form));
  if ('accepted' in payload) payload.accepted = form.elements.accepted.checked;
  if (['reset', 'confirm'].includes(screen.endpoint)) payload.code = parameters.get('codigo');
  if (payload.confirmation !== undefined && payload.confirmation !== payload.password) {
    show('As duas senhas precisam ser iguais.', true);
    form.elements.confirmation.focus();
    return;
  }
  if (screen.endpoint === 'account/password') delete payload.confirmation;
  const label = button.textContent;
  button.disabled = true;
  button.textContent = 'Aguarde…';
  feedback.hidden = true;
  try {
    const response = await fetch('/api/' + screen.endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) return show(result.error, true);
    if (['login', 'account/password'].includes(screen.endpoint) || (screen.endpoint === 'register' && !result.confirmation)) return location.assign('/inicio');
    if (screen.endpoint === 'register') return show('Enviamos a confirmação. Confira a caixa de entrada antes de entrar.');
    if (screen.endpoint === 'forgot') return show('Se houver uma conta com este e-mail, você receberá um link.');
    form.hidden = true;
    show(screen.endpoint === 'reset' ? 'Senha atualizada. Entre com a nova senha.' : 'E-mail confirmado. Você já pode entrar.');
  } catch {
    show('Não foi possível falar com o servidor. Tente novamente.', true);
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});
