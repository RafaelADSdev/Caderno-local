<p align="center">
  <img src="desktop/icon.png" width="80" height="80" alt="Ícone do Caderno Local">
</p>

<h1 align="center">Caderno Local</h1>

<p align="center">
  <strong>Planeje o dia, acompanhe seus hábitos e tire projetos do papel.</strong>
</p>

<p align="center">
  Um organizador pessoal para Windows, Android e web, com login obrigatório e sincronização pela sua conta.
</p>

<p align="center">
  <a href="https://github.com/RafaelADSdev/Caderno-local/releases/download/v1.8.1/Caderno-Local-1.8.1-Windows-x64.exe"><strong>Baixar para Windows</strong></a> ·
  <a href="https://github.com/RafaelADSdev/Caderno-local/releases/download/v1.8.3/Caderno-Local-1.8.3-Android.apk"><strong>Baixar para Android</strong></a> ·
  <a href="https://caderno.srv1113578.stayx.cloud/login"><strong>Abrir no navegador</strong></a>
</p>

<p align="center">
  Windows x64 · Android 8.0 ou posterior · <a href="https://github.com/RafaelADSdev/Caderno-local/releases/latest">Última release</a>
</p>

<p align="center">
  <img src="docs/images/inicio-desktop.png" alt="Início no Windows com capa pixelada, captura rápida, hábitos, tarefas e agenda">
</p>

<details>
<summary>Ver a interface no celular</summary>

<p align="center">
  <img src="docs/images/tarefas-mobile.png" width="320" alt="Tarefas no celular com filtros, agrupamento por status e barra de navegação">
</p>

</details>

*Capturas feitas no Caderno com dados de demonstração.*

## Organize do seu jeito

| Área | O que você pode fazer |
| --- | --- |
| **Início** | Veja tarefas, agenda, hábitos e outros registros do dia. Anote uma ideia ou crie uma tarefa pela captura rápida. |
| **Planejamento** | Organize projetos, tarefas com prazo e prioridade, Kanban, calendário com eventos recorrentes, lembretes e metas. |
| **Rotina** | Acompanhe hábitos, sono, hidratação, treinos, leituras, estudos e diário. |
| **Finanças e trabalho** | Registre receitas e despesas, importe extratos CSV e acompanhe clientes, cobranças e tempo de foco. |
| **HQs e PDFs** | Leia CBR, CBZ e PDF das pastas que você escolher no Google Drive, com capas, modo mangá, leitura offline e estatísticas de tempo. |
| **Personalização** | Escolha quais módulos aparecem, ajuste a capa animada, a tipografia e o tema e alterne entre barra flutuante e menu lateral. |

### Experimente a captura rápida

No **Início**, selecione **Tarefa**, escreva o exemplo abaixo e envie.

```text
Enviar proposta amanhã 14h #trabalho !alta
```

O Caderno separa o título, o prazo, o horário, a etiqueta e a prioridade. Você também pode usar uma data como `2026-12-10` e um horário como `14:30`.

## A mesma conta no PC e no celular

1. Instale o **EXE** no Windows e o **APK** no Android.
2. Em cada aparelho, na tela de entrada, escolha **Continuar com o Google**. Use o mesmo Gmail.
3. Depois de autenticar no navegador, use **Abrir o Caderno** para voltar ao app. A primeira sessão pode mostrar a apresentação.

Os registros da conta são salvos no servidor. Com o app aberto e conectado, as alterações aparecem automaticamente nos outros aparelhos. Para verificar na hora, use **Configurações → Conta → Atualizar registros**. A aparência e a navegação são preferências de cada aparelho.

### HQs e PDFs do Google Drive

1. Entre na sua conta e abra **HQs e PDFs** no catálogo de módulos.
2. Toque em **Conectar Google Drive** e autorize no navegador. O Caderno pede acesso somente leitura.
3. Em **Escolher pastas**, navegue por **Meu Drive**, **Compartilhados comigo** ou **Drives compartilhados** e adicione as pastas com suas HQs, mangás e PDFs.

Subpastas e arquivos aparecem em ordem alfabética, com `Volume 2` antes de `Volume 10`. As capas de CBR e CBZ saem de um trecho do arquivo, sem baixar a HQ inteira. A capa de um PDF aparece pela miniatura do Drive ou depois que ele é aberto pela primeira vez. No leitor, toque nas laterais, deslize ou use as setas. **Mangá** inverte a direção e fica salvo por pasta, e **Guardar offline** mantém a HQ no aparelho para ler sem internet.

O tempo é contado só com a página na tela e pausa depois de 3 minutos sem interação. A aba **Estatísticas** mostra o tempo total e por HQ, os últimos 30 dias, as sequências de dias, as médias por página e por HQ concluída, o horário em que você mais lê e o tempo por pasta. O progresso e as estatísticas são sincronizados entre o PC e o celular pela conta. As capas e as cópias offline ficam em cada aparelho.

### Acesso e backup

Abra o aplicativo com internet e entre na sua conta. Para usar registros antigos do modo local, exporte um JSON antes de atualizar e restaure em **Backup**. A restauração substitui os registros da conta. Exporte uma cópia deles primeiro.

No Android, minimize o app para escrever uma nota rápida ou tarefa pela notificação. É preciso estar conectado. Em **Configurações → Navegação**, escolha se quer esses atalhos ou apenas atividades ao vivo. Para acompanhar uma atividade, inicie um foco, treino ou fixe uma tarefa e permita notificações. O sistema decide se mostra a atividade na ilha ou na área de notificações.

O Android também exibe manchetes atualizadas pela internet. A última lista carregada fica disponível para consulta offline.

## Rode a partir do código

| Plataforma | Como começar |
| --- | --- |
| **Web** | Com Node.js 24, rode `npm run start:web` e abra [localhost:3035/login](http://127.0.0.1:3035/login). |
| **Windows** | Rode `npm ci` e `npm start`. Para gerar o instalador x64, use `npm run build:windows`. |
| **Android** | No PowerShell, rode `.\android\build-apk.ps1` com JDK e Android SDK 36 (Build Tools 36.0.0). O Wrapper usa Gradle 9.3.1. |

Rode `npm test` para testar contas, sincronização e a biblioteca de HQs. Os testes cobrem a leitura de CBR em RAR4 e RAR5, de CBZ, o vínculo com o Drive e as estatísticas.

<details>
<summary>Conta hospedada, Google e configuração</summary>

### Servidor

Use [`.env.example`](.env.example) como modelo. Defina `CADERNO_ORIGIN` com o endereço HTTPS público, configure o proxy para encaminhar o `Host` e aponte `CADERNO_DB` para um volume persistente. Na execução local, o padrão é `.local/contas.sqlite` e o cadastro por e-mail e senha funciona sem serviço de envio.

### Autenticação

- **Google e Apple na web.** Ative o provedor no Supabase e configure `CADERNO_SUPABASE_URL`, `CADERNO_SUPABASE_PUBLIC_KEY` e `CADERNO_SOCIAL_PROVIDERS`. Para o Google, cadastre no Google Cloud o endereço do gateway Supabase seguido de `/auth/v1/callback`. Na allowlist de redirecionamento do Supabase, adicione `https://seu-caderno.example/auth/retorno\?fluxo=*`. Guarde o segredo do cliente no Supabase.
- **Google nos aplicativos.** No Android, passe `-AccountOrigin https://seu-caderno.example` ao script de build. No Windows, ajuste `accountOrigin` em [`desktop/main.cjs`](desktop/main.cjs) antes de compilar para outra instalação. Preserve a chave do APK para permitir atualizações sobre uma instalação existente.
- **E-mail e senha via Supabase.** Ative com `CADERNO_SUPABASE_PASSWORD=1` e use uma chave `anon` ou `publishable`. Contas confirmadas pelo Supabase podem entrar com essa identidade. Contas criadas com senha no Caderno continuam usando sua senha original.
- **Confirmação e recuperação por e-mail.** Defina `CADERNO_MAIL_KEY` e `CADERNO_MAIL_FROM` com um remetente verificado no Resend. Em instalações HTTPS com Google e sem envio, o cadastro usa o Google para verificar o endereço e pode oferecer uma senha opcional do Caderno.
- **Convite.** Defina `CADERNO_INVITATION` para exigir código nos novos cadastros com senha.

### Biblioteca do Google Drive

Ative a Google Drive API no projeto do Google Cloud e inclua o escopo `https://www.googleapis.com/auth/drive.readonly` na tela de consentimento. Crie um cliente OAuth do tipo **Aplicativo da Web** com o retorno `https://seu-caderno.example/drive/retorno` e defina `CADERNO_GOOGLE_CLIENT_ID`, `CADERNO_GOOGLE_CLIENT_SECRET` e `CADERNO_DRIVE_TOKEN_KEY`. O token de renovação fica cifrado no SQLite com essa chave. Os aparelhos recebem só tokens de acesso de curta duração.

O escopo `drive.readonly` é restrito. Sem a verificação do Google, a tela de consentimento mostra um aviso de app não verificado e aceita até 100 usuários. No modo de teste, o acesso expira a cada 7 dias. A verificação exige uma avaliação de segurança anual. Leitores de CBR usam o unRAR da RARLab, veja [`web/vendor/README.md`](web/vendor/README.md).

</details>
