# Switchboard

Dashboard interno para DEVs, POs e PMs de times de atendimento digital investigarem atendimentos e executarem operações na Twilio sem chamar a API manualmente. A aplicação reúne operações de Conversations, TaskRouter e Numbers em uma interface em pt-BR.

O Switchboard não possui banco de dados nem autenticação própria. Cada ambiente Twilio é cadastrado no navegador; `Account SID` e `Auth Token` são enviados no corpo de cada requisição ao servidor Next.js, usados para criar o cliente Twilio daquela chamada e descartados ao final. O servidor não lê credenciais Twilio de variáveis de ambiente e não as persiste.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Stack](#stack)
- [Instalação e execução](#instalação-e-execução)
- [Comandos](#comandos)
- [Rotas e endpoints](#rotas-e-endpoints)
- [Segurança e credenciais](#segurança-e-credenciais)
- [Limitações conhecidas](#limitações-conhecidas)
- [Documentação](#documentação)

## Funcionalidades

### Conversations

- Consulta de Conversation por SID, com detalhes, participantes e histórico de mensagens.
- Busca paginada de Conversations por número de WhatsApp.
- Encerramento em lote de Conversations ativos por número.
- Encerramento individual a partir da consulta.
- Filtros locais e exportação CSV das mensagens carregadas.

### TaskRouter

- Consulta de Task por SID ou telefone.
- Encerramento em lote de Tasks por fila, com prévia e mensagem opcional ao Conversation vinculado.
- Vínculo de um Workspace por ambiente, configurado em **Configurações > Ambientes** e usado por todas as ferramentas TaskRouter.
- Consulta de Worker e gerenciamento de skills e feature flags. O modo individual consulta um Worker por SID ou friendlyName e usa o SID resolvido nas alterações de skills e plugins; o estado atual é mostrado antes de editar e relido ao concluir ou cancelar uma escrita. O modo em lote possui sua própria lista (até 10 Workers), compartilhada entre skills e plugins, sem consulta de detalhes individuais. Uma escrita bloqueia novos writes e a edição dos alvos nessa tela; um aviso compartilhado permite acompanhar ou cancelar a operação ao navegar pelas abas.

### Numbers

- Listagem consolidada de senders de WhatsApp vindos de Conversations e Messaging, com exportação CSV/XLSX.

### Configurações locais

- Cadastro, edição, seleção e verificação de ambientes Twilio.
- Agenda de contatos global ao navegador.
- Sugestões salvas dos campos (autocomplete), globais ou isoladas por ambiente.
- Tudo em uma única página, `/configuracoes`, com abas Ambientes Twilio, Contatos salvos e Sugestões salvas (`?tab=environments|contacts|variables`).
- Históricos recentes de operações, limitados e armazenados localmente.

## Stack

| Área | Tecnologia |
| --- | --- |
| Framework | Next.js 16.4, App Router |
| Linguagem | TypeScript 5.9 em modo estrito |
| Interface | React 19.2, Tailwind CSS 4.2, Radix UI/shadcn, Lucide |
| Integração | Twilio Node SDK 5.13 |
| Exportação XLSX | `write-excel-file` 4.1 |
| Runtime | Node.js 22 ou superior |
| Persistência | `localStorage`; sem banco de dados |
| Testes | Node.js test runner e loader TypeScript próprio |

As versões exatas e os intervalos aceitos estão em `package.json` e `package-lock.json`.

## Instalação e execução

Pré-requisitos:

- Node.js 22 ou superior;
- npm 10 (o projeto declara `npm@10.9.8`);
- credenciais de uma conta Twilio com acesso aos recursos usados.

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` e cadastre o primeiro ambiente em **Configurações > Ambientes**.

A aplicação não exige variáveis de ambiente e não usa `.env.local` para credenciais Twilio. Variáveis dos scripts opcionais de browser estão em [`docs/testes.md`](docs/testes.md).

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | servidor local com Turbopack |
| `npm run build` | build de produção |
| `npm start` | executa o build de produção |
| `npm run typecheck` | valida TypeScript sem emitir arquivos |
| `npm run lint` | executa ESLint |
| `npm test` | executa todas as suítes `tests/*.test.mjs` |
| `npm run format` | formata arquivos TypeScript/TSX com Prettier |

`npm run format` modifica arquivos; use-o conscientemente em uma árvore de trabalho com alterações locais.

## Rotas e endpoints

Todos os endpoints são `POST`, recebem `accountSid` e `authToken` no JSON e revalidam a entrada no servidor. As rotas abaixo são as canônicas usadas pela interface.

| Área | Página canônica | Endpoint canônico |
| --- | --- | --- |
| Configurações (aba Ambientes Twilio) | `/configuracoes` | `/api/environments/verify-twilio-credentials` |
| Conversations | `/conversations/consultar-conversation` | `/api/conversations/get-details-by-sid` |
| Conversations | `/conversations/consultar-conversation?tab=messages` | `/api/conversations/get-messages-by-sid` |
| Conversations | `/conversations/conversations-por-numero` | `/api/conversations/search-by-number` |
| Conversations | `/conversations/encerrar-por-numero` | `/api/conversations/close-by-number` |
| Conversations | consulta individual | `/api/conversations/close-by-sid` |
| TaskRouter | `/taskrouter/gerenciar-workers?mode=individual&tab=details` | `/api/taskrouter/get-worker-details` |
| TaskRouter | `/taskrouter/gerenciar-workers?mode=batch&tab=skills` | `/api/taskrouter/add-skill-to-workers` |
| TaskRouter | `/taskrouter/gerenciar-workers?mode=batch&tab=features` | `/api/taskrouter/set-worker-feature-status` |
| TaskRouter | `/taskrouter/consultar-task` | `/api/taskrouter/get-task-by-sid` |
| TaskRouter | `/taskrouter/consultar-task` | `/api/taskrouter/search-tasks-by-number` |
| TaskRouter | configuração de Workspace em Ambientes | `/api/taskrouter/workspaces/list` |
| TaskRouter | `/taskrouter/encerrar-tasks-por-fila` | `/api/taskrouter/queues/list` e `/api/taskrouter/close-tasks-by-queue` |
| Numbers | `/numbers/listar-senders-do-whatsapp` | `/api/numbers/list-messaging-numbers` |

As funcionalidades de Workflows, filtros de Workflow, criação por CSV, a antiga ferramenta de cancelamento por fila e a área Flex foram removidas, incluindo endpoints e aliases. As URLs e endpoints antigos retornam 404. A ferramenta Encerrar tasks por fila tem rotas próprias. Dados antigos no navegador não são apagados automaticamente.

`lib/route-migrations.mjs` lista as raízes de área (`/conversations`, `/taskrouter`, `/numbers`), que redirecionam para a Visão geral filtrada, e as páginas e endpoints removidos, que retornam 404 sem alias. Os testes impedem o retorno de rotas removidas e o uso delas pelo código cliente.

## Segurança e credenciais

Os ambientes são persistidos em **texto simples** no `localStorage` do navegador; a máscara visual do token não é criptografia. Use somente dispositivos e perfis confiáveis, não compartilhe o perfil que contém os ambientes, remova ambientes que não usa mais e proteja o acesso ao deploy por uma camada externa se a instalação não puder ser pública.

O servidor exige `accountSid` e `authToken` válidos em todo endpoint e não tem fallback para `TWILIO_ACCOUNT_SID` ou `TWILIO_AUTH_TOKEN`. Credenciais nunca devem aparecer em URLs, logs, exportações ou respostas. Detalhes de persistência em [`docs/arquitetura.md`](docs/arquitetura.md#credenciais-e-persistência).

## Limitações conhecidas

- Não há autenticação, autorização ou trilha de auditoria próprias. A autorização efetiva é a das credenciais Twilio fornecidas e qualquer proteção de acesso deve ser feita na infraestrutura de hospedagem.
- Credenciais locais estão em texto simples e ficam sujeitas ao modelo de segurança do navegador e do dispositivo.
- Não há banco, sincronização entre navegadores, execução em background nem retomada de operações após recarregar a página.
- Cancelar uma requisição não equivale a rollback remoto.
- Consultas extensas têm limites explícitos; mensagens além de 1.000 não são paginadas pela interface.
- O bloqueio de escrita de Workers coordena as abas da mesma tela, não outras sessões, janelas ou clientes Twilio. Atualizações read-modify-write de atributos Twilio não possuem versionamento transacional.
- A compatibilidade real com contas, permissões, volume e limites da Twilio deve ser validada em um ambiente de homologação autorizado; a suíte usa mocks e não chama uma conta real.

Não existe neste repositório um roadmap oficial de novas funcionalidades.

## Documentação

| Documento | Conteúdo |
| --- | --- |
| [`docs/README.md`](docs/README.md) | índice e regras de manutenção da documentação |
| [`docs/arquitetura.md`](docs/arquitetura.md) | camadas, fluxo de requisição, credenciais, persistência e decisões |
| [`docs/contratos-funcionais.md`](docs/contratos-funcionais.md) | contratos de API e regras de negócio (fonte de verdade funcional) |
| [`docs/interface.md`](docs/interface.md) | navegação, formulários, resultados de consulta, sheets e confirmações |
| [`docs/design-system.md`](docs/design-system.md) | tokens, tipografia, componentes, layout, tema e acessibilidade |
| [`docs/testes.md`](docs/testes.md) | suíte, scripts de browser e validação |
| [`AGENTS.md`](AGENTS.md) | regras operacionais obrigatórias para agentes de IA e contribuição |
| [`CLAUDE.md`](CLAUDE.md) | ponte para ferramentas que procuram esse nome |
