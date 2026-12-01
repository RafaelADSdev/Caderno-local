<p align="center">
  <img src="desktop/icon.png" width="80" height="80" alt="Ícone do Caderno Local">
</p>

<h1 align="center">Caderno Local</h1>

<p align="center">
  <strong>Planeje o dia, acompanhe seus hábitos e tire projetos do papel.</strong>
</p>

<p align="center">
  Um organizador pessoal para Windows, Android e web, com modo offline e sincronização pela sua conta.
</p>

<p align="center">
  <a href="https://github.com/RafaelADSdev/Caderno-local/releases/download/v1.6.0/Caderno-Local-1.6.0-Windows-x64.exe"><strong>Baixar para Windows</strong></a> ·
  <a href="https://github.com/RafaelADSdev/Caderno-local/releases/download/v1.6.0/Caderno-Local-1.6.0-Android.apk"><strong>Baixar para Android</strong></a> ·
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
| **Personalização** | Escolha quais módulos aparecem, ajuste a capa animada, a tipografia e o tema e alterne entre barra flutuante e menu lateral. |

### Experimente a captura rápida

No **Início**, selecione **Tarefa**, escreva o exemplo abaixo e envie.

```text
Enviar proposta amanhã 14h #trabalho !alta
```

O Caderno separa o título, o prazo, o horário, a etiqueta e a prioridade. Você também pode usar uma data como `2026-12-10` e um horário como `14:30`.

## A mesma conta no PC e no celular

1. Instale o **EXE** no Windows e o **APK** no Android.
2. Em cada aparelho, abra **Configurações → Conta → Entrar na conta** e escolha **Continuar com o Google**. Use o mesmo Gmail.
3. Depois de autenticar no navegador, use **Abrir o Caderno** para voltar ao app. A primeira sessão pode mostrar a apresentação.

Os registros da conta são salvos no servidor. Com o app aberto e conectado, as alterações aparecem automaticamente nos outros aparelhos. Para verificar na hora, use **Configurações → Conta → Atualizar registros**. A aparência e a navegação são preferências de cada aparelho.

### Modo offline e backup

**Voltar ao modo local** abre o caderno salvo no aparelho. Para levar registros do modo local a uma conta ou a outro aparelho, exporte um JSON em **Backup** e restaure no destino. Os backups JSON da versão 1.0 continuam legíveis. A restauração substitui os registros atuais do destino. Exporte uma cópia deles primeiro se precisar preservá-los.

O Android também exibe manchetes atualizadas pela internet. A última lista carregada fica disponível para consulta offline.

## Rode a partir do código

| Plataforma | Como começar |
| --- | --- |
| **Web** | Com Node.js 24, rode `npm run start:web` e abra [localhost:3035/login](http://127.0.0.1:3035/login). |
| **Windows** | Rode `npm ci` e `npm start`. Para gerar o instalador x64, use `npm run build:windows`. |
| **Android** | No PowerShell, rode `.\android\build-apk.ps1` com JDK e Android SDK 36 (Build Tools 36.0.0). O Wrapper usa Gradle 9.3.1. |

Para testar cadastro, acesso, isolamento e sincronização de contas, rode `npm run test:accounts`.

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

</details>
