# Caderno Local

Organizador pessoal para web, Windows e Android. Os registros de uma conta ficam no servidor do Caderno e aparecem nos aparelhos conectados a ela. O modo local dos aplicativos guarda os registros no próprio aparelho. O menu **Módulos** lista as 25 áreas e permite ocultar as que você não usa. No celular, a barra inferior reúne os atalhos principais e o Kanban mostra as etapas em abas.

## O que está disponível

| Área | Fluxos |
|---|---|
| Planejamento | Tarefas com prazo, hora, etiqueta e prioridade. Kanban com etapas sincronizadas. Projetos ligados a tarefas e clientes. Registro de tempo, calendário com repetição, lembretes locais, metas, hábitos e organização da casa. |
| Pessoal | Registros de bebê, saúde e treino. Receitas e despesas, revisão de estudos, estante de livros, filmes e séries, notas com busca, diário, artigos e links guardados localmente. |
| Trabalho e análise | Clientes, cobranças vinculadas, revisão de pendências, temporizador de foco, indicadores calculados e índice de documentos. |
| Aparência e backup | Capa pixelada animada, seletor de cor, tema claro e escuro, exportação e restauração JSON. |

Em **Hoje**, escreva algo como `Enviar proposta amanhã 14h #trabalho !alta`. A captura entende `hoje`, `amanhã`, datas no formato `AAAA-MM-DD`, horas como `14h` ou `14:30`, uma etiqueta e prioridades.

O catálogo usa os mesmos componentes de onda e cor do estudo visual, adaptados para a interface local do Caderno. A organização dos módulos, a cor e o tema são preferências de cada instalação.

## Arquivos e serviços

Os backups da versão 1.0 continuam legíveis. Para levar os registros a outro aparelho, exporte o JSON em **Backup** e restaure na outra instalação. Use a versão 1.1 ou posterior nos dois aparelhos para preservar os novos módulos.

O calendário reúne registros cadastrados no Caderno Local. Os lembretes entram na agenda e na revisão localmente. **Notícias** guarda artigos cadastrados por você. No Android, o Início e o módulo Notícias também exibem manchetes de fontes públicas, atualizadas pela internet e mantidas no aparelho para consulta offline. **Arquivos** guarda referências e caminhos. **Finanças** importa transações de extratos CSV com data, descrição e valor.

## Acesso pela web

Execute `npm run start:web` com Node.js 24 e abra <http://127.0.0.1:3035/login>. Por padrão, as contas e os registros ficam em `.local/contas.sqlite`. A configuração local permite criar uma conta de e-mail e senha sem serviço de envio. Para levar dados da versão instalada para a web, exporte um JSON em **Backup** e restaure dentro da conta desejada.

Para configurar a versão hospedada, use `.env.example` como modelo. Defina `CADERNO_ORIGIN` com o endereço HTTPS do Caderno, aponte `CADERNO_DB` para um local persistente e configure um proxy que encaminhe o `Host` público. Mantenha o arquivo de ambiente fora do controle de versão.

- **Confirmação e recuperação por e-mail**. Configure `CADERNO_MAIL_KEY` e `CADERNO_MAIL_FROM` com um remetente verificado no Resend.
- **E-mail e senha via Supabase**. Defina `CADERNO_SUPABASE_PASSWORD=1`, `CADERNO_SUPABASE_URL` com o endereço HTTPS do gateway e `CADERNO_SUPABASE_PUBLIC_KEY` com a chave `anon` ou `publishable`. Uma conta confirmada no Supabase pode entrar direto. Uma conta criada pelo formulário do Caderno usa as credenciais do próprio Caderno. Quando o e-mail já pertence a uma conta local, o formulário continua aceitando a senha original dela. Os registros continuam no banco do Caderno e ficam vinculados à respectiva conta.
- **Google e Apple na web**. Ative os provedores no Supabase e defina `CADERNO_SUPABASE_URL`, `CADERNO_SUPABASE_PUBLIC_KEY` e `CADERNO_SOCIAL_PROVIDERS`. No Google Cloud, o cliente Web recebe como URI de redirecionamento o gateway do Supabase seguido de `/auth/v1/callback`. No Supabase, permita o retorno à rota `/auth/retorno` do Caderno com o parâmetro `fluxo` (padrão de allowlist `https://seu-caderno.example/auth/retorno\?fluxo=*`). O segredo do cliente fica no Supabase.
- **Criação de conta**. Com envio de e-mail configurado, o cadastro valida o endereço por um link. Em uma instalação HTTPS com Google e sem envio de e-mail, o botão de cadastro usa o Google para verificar o endereço e oferece a opção de cadastrar uma senha do Caderno para as próximas entradas. A recuperação por e-mail exige a configuração do remetente.
- **Google no Android**. Compile com `./android/build-apk.ps1 -AccountOrigin https://seu-caderno.example` e abra **Configurações → Conta → Entrar na conta**. O Google autentica no navegador do aparelho. De volta ao Caderno, a primeira sessão mostra a apresentação. A conta hospedada e o modo local têm registros separados. É possível levar registros entre os dois pelo backup.
- **Google no Windows**. Instale o EXE e abra **Configurações → Conta → Entrar na conta**. O Google autentica no navegador padrão e o link **Abrir o Caderno** devolve a sessão ao aplicativo. Entre com a mesma conta Google no celular para acessar os mesmos registros.
- **Sincronização**. As alterações são salvas na conta ao editar e aparecem automaticamente nos outros aparelhos quando o Caderno está aberto e conectado. Também é possível pedir uma atualização em **Configurações → Conta → Atualizar registros**. Preferências de aparência e navegação são locais ao aparelho. Registros criados no modo local ficam disponíveis no aparelho e podem ser transferidos pelo backup.
- **Convite**. Para exigir um código em novos cadastros com senha, defina `CADERNO_INVITATION`.

## Desenvolvimento

- Teste de contas e isolamento de dados na web com `npm run test:accounts`.
- Aplicativo Windows: `npm ci`, `npm start` e `npm run build:windows`.
- Aplicativo Android: execute `android/build-apk.ps1` no PowerShell com JDK e Android SDK 36 (Build Tools 36.0.0). O Gradle Wrapper usa a versão 9.3.1. Preserve a chave de assinatura para atualizar instalações existentes.
