# Switchboard

Dashboard interno para DEVs, POs e PMs de times de atendimento digital investigarem atendimentos e executarem operações na Twilio sem chamar a API manualmente. A aplicação reúne operações de Conversations, TaskRouter e Numbers em uma interface em pt-BR.

O Switchboard não possui banco de dados nem autenticação própria. Cada ambiente Twilio é cadastrado no navegador; `Account SID` e `Auth Token` são enviados no corpo de cada requisição ao servidor Next.js, usados para criar o cliente Twilio daquela chamada e descartados ao final. O servidor não lê credenciais Twilio de variáveis de ambiente e não as persiste.

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Credenciais e persistência](#credenciais-e-persistência)
- [Instalação e execução](#instalação-e-execução)
- [Comandos](#comandos)
- [Rotas e endpoints](#rotas-e-endpoints)
- [Contratos importantes](#contratos-importantes)
- [Testes](#testes)
- [Limitações conhecidas](#limitações-conhecidas)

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
- Variáveis de autocomplete globais ou isoladas por ambiente.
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

## Interface

A interface segue o design system documentado em [`DESIGN.md`](DESIGN.md), inspirado na precisão monocromática da Vercel (Geist) e na densidade operacional da Linear: base neutra (zinc), acento índigo moderado reservado a ações prioritárias, foco e seleção, cores semânticas para sucesso/atenção/erro/informação, Geist Sans no texto e Geist Mono em identificadores e dados técnicos, números tabulares em tabelas, raios de 2 a 12px e sombras apenas em elementos flutuantes. Os tokens vivem em `app/styles/tokens.css` (primitivos → semânticos → componentes) e os temas claro, escuro e do sistema usam a mesma estrutura de tokens. O shell tem sidebar de 232px, recolhível para 52px, header de 48px e painel mobile de 288px abaixo de 768px. O conteúdo ocupa a largura disponível (máximo de 1536px) alinhado à esquerda; formulários operacionais limitam-se a 768px para leitura, com padding de 24px no desktop e 16px no mobile.

A Visão geral centraliza o catálogo, com busca, filtro por área e lista de ferramentas de Conversations, TaskRouter e Numbers, sem itens de Configurações ou cards de resumo. Cada ferramenta é uma única linha-link, com nome, descrição (“O que você pode fazer”) e área; não há link duplicado por ferramenta. No desktop a lista usa colunas alinhadas a um cabeçalho visual; abaixo de 768px cada item empilha nome, descrição e área, sem rolagem horizontal. O componente compartilhado `OperationForm` separa o corpo de campos de uma única faixa inferior de ações, com fundo discreto e borda superior, alinhada à direita no desktop e adaptada ao mobile. Formulários que alteram dados na Twilio passam `notice={<WriteNotice />}` ao `OperationForm`: o texto permanente “Esta operação altera dados na Twilio…” aparece na própria faixa de ações, à esquerda dos botões no desktop e acima deles no mobile, sem depender de hover. Ele complementa, e não substitui, o `WarningBadge` e a confirmação. Ações de execução são passadas em `actions` e sempre renderizadas depois de todos os campos e mensagens de validação; nunca ficam em uma coluna ou no meio do formulário. Adicionar/remover itens permanece junto à lista; buscas locais e edições rápidas conservam controles inline. Labels de campos são exibidas em bloco, com linha de 20px e separação de 8px até o controle. As funcionalidades são apresentadas em ordem alfabética dentro de cada categoria na sidebar e nos catálogos. Os itens de cada categoria da sidebar têm 8px de separação. As antigas páginas de Conversations, TaskRouter e Números redirecionam permanentemente para a Visão geral filtrada (`/?area=<área>`), sem etapa intermediária de catálogo. Na sidebar expandida, Conversations e TaskRouter são grupos expansíveis; Números abre diretamente sua única ferramenta. A busca global permanece como atalho para ferramentas e configurações. O acesso a Configurações fica no rodapé da sidebar e abre `/settings`, com ambientes, contatos e variáveis.

O header reúne o único breadcrumb da página, busca de ferramentas, seleção de ambiente e tema Claro/Escuro/Sistema. Os cabeçalhos de conteúdo exibem título, descrição e ações, sem repetir o breadcrumb. Abaixo de 1280px o breadcrumb omite “Visão geral” e mantém a área (link) e a página atual; no mobile ele ocupa uma segunda linha do header e some apenas na própria Visão geral. A ferramenta de Senders do WhatsApp usa o mesmo nome (“Listar Senders do WhatsApp”) na sidebar, no breadcrumb, no catálogo, no título, na metadata e no botão de execução; a classificação Programmable Chat é descrita como estimativa. Em Configurações → Ambientes Twilio, cada ambiente guarda um Workspace do TaskRouter escolhido na lista da Twilio (o cartão mostra o vínculo ou avisa que falta, e trocar o Account SID remove o vínculo); sem ele, as páginas do TaskRouter exibem a orientação para vincular. Em “Encerrar tasks por fila”, a primeira página de filas carrega ao abrir, e um único campo de busca e seleção filtra na hora as filas carregadas por nome ou SID; após cerca de 300 ms, a busca percorre em sequência as páginas restantes, sem requisição por tecla, e mostra o estado de carregamento. A lista também pagina automaticamente ao chegar ao fim por rolagem ou teclado. Os blocos de JSON usam tokens semânticos do tema ativo (claro ou escuro), sem paleta própria. A fila só pode ser escolhida na lista carregada do Workspace; o escopo (Aguardando atendimento, Em atendimento ou Ambos) usa opções de rádio, a mensagem é opcional (até 1600 caracteres) e a confirmação resume ambiente, fila, efeito do escopo, mensagem e quantidade antes de executar, com progresso, cancelamento e resultado por task. Após a confirmação destrutiva, a execução abre uma sheet lateral (painel de largura total no mobile) construída sobre o Dialog do Radix: durante o SSE, Escape, clique fora e fechar ficam bloqueados e a única saída é “Cancelar operação”; ao terminar, a sheet destaca o desfecho (sucesso, concluída com pendências, erro ou cancelada), lista as pendências, mantém a tabela de resultado por task e deixa o log recolhido sob demanda. O estado final só é publicado depois que o stream termina de forma limpa, fila e ambiente da execução ficam congelados, o foco volta ao botão de revisão (ou a “Ver resultado da última execução”, que reabre a sheet) e cancelar não desfaz alterações já enviadas à Twilio. As demais escritas confirmadas (fechamento de Conversations por número, atribuição de skills e configuração de plugins do Flex) usam o mesmo padrão pelo componente compartilhado `components/operation-sheet.tsx`: a sheet abre na confirmação, com progresso, cancelamento, desfecho, tabela de resultado por alvo e log sob demanda, e a página mantém apenas a barra “Ver resultado da última execução” para reabri-la. As consultas (Consultar Conversation, Conversations por Número, Consultar Task, detalhes do Worker e Senders do WhatsApp) abrem o resultado em uma sheet larga pelo componente `components/result-sheet.tsx`, com a barra “Ver resultado” para reabri-la. Filtros, paginação e dados carregados ficam no formulário, então reabrir não repete a consulta, exceto em Consultar Conversation, que consulta de novo ao reabrir. Atualizações automáticas do Worker após uma escrita não reabrem a sheet. No fechamento por número, um texto ao lado das ações explica por que “Encerrar Conversations” está indisponível (campos ou ambiente pendentes, revisão não feita ou revisão sem alvos) e é ligado ao botão por `aria-describedby`. No cadastro de ambiente, “Testar conexão” precede “Salvar” e, ao validar, o foco vai para o primeiro campo inválido. Sem ambientes cadastrados, a única ação “Novo ambiente” fica no estado vazio (o cabeçalho só a exibe quando já há ambientes). Em cada cartão, “Selecionar” é a ação de destaque (botão primário com nome acessível do ambiente). Os selos de área do catálogo usam um único estilo neutro, sem cor por área, para não sugerir estados como sucesso. Mensagens, dicas, credenciais, selos e a contagem do catálogo usam no mínimo 13px. `Ctrl/Cmd+B` recolhe a navegação, `Ctrl/Cmd+K` abre a busca e `D` alterna o tema fora de campos de digitação. As mesmas ações têm controles visíveis. `tests/color-contrast.test.mjs` verifica contraste AA de texto, estados semânticos e seus fundos suaves, e 3:1 para bordas de controles e anel de foco, nos dois temas, sem declarar conformidade global de acessibilidade. Os padrões financeiros da referência foram adaptados para o catálogo de ferramentas e os recursos Twilio, sem adicionar autenticação ou alterar as regras das operações.

## Arquitetura

O projeto usa uma organização por domínio, com handlers HTTP finos e regras Twilio fora da camada de transporte.

```text
app/
  (pages)/                 páginas e redirects de compatibilidade
  api/                     Route Handlers POST
  layout.tsx               shell global e providers
components/                componentes compartilhados e primitives de UI
features/
  conversations/
  contacts/
  environments/
  numbers/
  taskrouter/
  variables/
lib/                       contratos e utilitários transversais
public/                    ícones e manifest
tests/                     testes Node e scripts opcionais de browser
```

Fluxo principal:

```text
Página (Server Component)
  -> formulário de domínio (Client Component)
  -> POST /api/...
  -> validação do Route Handler
  -> getTwilioClient(accountSid, authToken)
  -> feature/<domínio>/lib
  -> API Twilio
```

Responsabilidades:

- `app/(pages)`: wrappers de página e metadata; não contém regra de negócio.
- `app/api`: valida entrada, cria o cliente Twilio, coordena a operação e converte o resultado em JSON ou SSE.
- `features/*/components`: estado e interação da interface, acesso às APIs internas e aos serviços locais compartilhados.
- `features/*/lib`: regras de negócio e chamadas à Twilio, sem dependência de Request, Response ou armazenamento do navegador.
- `lib`: contratos realmente transversais, como validação, storage, SSE, retry, strings e criação do cliente Twilio.

Todas as strings visíveis ao usuário ficam em `lib/strings.ts`. Os catálogos de ferramentas ficam em `features/<domínio>/tools.ts`; a navegação lateral tem registro próprio em `components/sidebar-nav.tsx`.

## Credenciais e persistência

Ambientes são persistidos em texto simples no `localStorage` do perfil do navegador. A máscara visual do token não é criptografia. Por isso:

- use somente dispositivos e perfis de navegador confiáveis;
- não compartilhe o perfil que contém os ambientes;
- remova ambientes quando não forem mais necessários;
- proteja o acesso ao deploy por uma camada externa se a instalação não puder ser pública.

O servidor exige `accountSid` e `authToken` válidos em todo endpoint e não possui fallback para `TWILIO_ACCOUNT_SID` ou `TWILIO_AUTH_TOKEN`. Credenciais nunca devem aparecer em URLs, logs, exportações ou respostas.

O formulário de ambientes permanece aberto e conserva o preenchimento quando a gravação falha. Se a coleção estiver ilegível ou inválida, as alterações são bloqueadas e os dados armazenados são preservados. As alterações de ambientes releem a coleção antes de gravar e usam Web Locks quando disponível para serializar gravações entre abas. Mudanças de ambientes e seleção são sincronizadas por eventos de storage; editar credenciais do ambiente ativo em outra aba também invalida o conteúdo em andamento. Sem Web Locks, a releitura reduz sobrescritas, mas não garante atomicidade entre abas.

Todo acesso autoral ao armazenamento passa por `lib/browser-storage.ts`. Falhas de leitura/escrita geram um aviso compartilhado no shell. Contatos são globais; variáveis e históricos declaram explicitamente se são globais ou vinculados ao ambiente. Chaves novas usam o prefixo `switchboard:`; chaves legadas ainda reconhecidas são preservadas por compatibilidade.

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

### Variáveis de ambiente

A aplicação não exige variáveis de ambiente autorais e não usa `.env.local` para credenciais Twilio.

Os scripts opcionais de browser reconhecem:

| Variável | Uso |
| --- | --- |
| `SWITCHBOARD_TEST_URL` | URL da instância sob teste; padrão `http://127.0.0.1:3000` |
| `SWITCHBOARD_PLAYWRIGHT_PATH` | Diretório de uma instalação externa do Playwright |
| `SWITCHBOARD_TEST_FLOWS_ONLY` | Quando definido, pula a matriz de screenshots responsivos |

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
| Ambientes | `/settings/manage-environments` | `/api/environments/verify-twilio-credentials` |
| Conversations | `/conversations/consult-by-sid` | `/api/conversations/get-details-by-sid` |
| Conversations | `/conversations/consult-by-sid?tab=messages` | `/api/conversations/get-messages-by-sid` |
| Conversations | `/conversations/search-by-number` | `/api/conversations/search-by-number` |
| Conversations | `/conversations/close-by-number` | `/api/conversations/close-by-number` |
| Conversations | consulta individual | `/api/conversations/close-by-sid` |
| TaskRouter | `/taskrouter/manage-workers?mode=individual&tab=details` | `/api/taskrouter/get-worker-details` |
| TaskRouter | `/taskrouter/manage-workers?mode=batch&tab=skills` | `/api/taskrouter/add-skill-to-workers` |
| TaskRouter | `/taskrouter/manage-workers?mode=batch&tab=features` | `/api/taskrouter/set-worker-feature-status` |
| TaskRouter | `/taskrouter/search-tasks-by-sid-or-number` | `/api/taskrouter/get-task-by-sid` |
| TaskRouter | `/taskrouter/search-tasks-by-sid-or-number` | `/api/taskrouter/search-tasks-by-number` |
| TaskRouter | configuração de Workspace em Ambientes | `/api/taskrouter/workspaces/list` |
| TaskRouter | `/taskrouter/close-tasks-by-queue` | `/api/taskrouter/queues/list` e `/api/taskrouter/close-tasks-by-queue` |
| Numbers | `/numbers/list-messaging-numbers` | `/api/numbers/list-messaging-numbers` |

As funcionalidades de Workflows, filtros de Workflow, criação por CSV, a antiga ferramenta de cancelamento por fila e a área Flex foram removidas, incluindo endpoints e aliases. Suas URLs antigas retornam 404. A nova ferramenta Encerrar tasks por fila tem rotas próprias. Dados antigos no navegador não são apagados automaticamente.

`lib/route-migrations.mjs` é o inventário executável de compatibilidade. URLs antigas de página redirecionam permanentemente para as canônicas. Os endpoints de API antigos foram removidos e retornam 404. Os testes impedem cadeias de redirect, o uso de aliases pelo código cliente e o retorno de páginas e endpoints legados.

## Contratos importantes

### Operações em streaming

As operações longas usam Server-Sent Events com `createSseResponse` no servidor e `consumeSseStream` no cliente. Cada frame contém uma única linha `data: <JSON>` em UTF-8, seguida de uma linha em branco, com finais de linha LF ou CRLF. O parser aceita fragmentação, inclusive dentro de um caractere UTF-8, valida os níveis de log e exige exatamente um evento final com `done: true`. Comentários, heartbeats, campos auxiliares como `id` e `event`, frames vazios e qualquer conteúdo após o frame final são erros de protocolo. A conclusão só é entregue aos formulários após o EOF, para rejeitar finais duplicados, dados posteriores ao final e frames incompletos sem registrar sucesso ou histórico. Eventos finais com nível `error` permanecem erro mesmo sem contador de falhas.

O botão de cancelar interrompe a conexão e impede novos passos quando o sinal é observado. Ele não desfaz uma escrita que já tenha sido enviada à Twilio. Writes não são repetidos automaticamente; retry é reservado a leituras seguras e informa cada nova tentativa.

### Limites e processamento

- entradas e históricos locais: no máximo 10 sugestões e 5 registros recentes;
- operações em lote expostas pelos formulários: no máximo 10 itens;
- histórico de mensagens: até 1.000 mensagens carregadas, com aviso de truncamento;
- busca de Tasks por número: até 1.000 resultados, consultando um item adicional para detectar truncamento. A resposta acrescenta `hasMore: boolean`, preservando `tasks` e `phone`; a interface avisa quando a lista é incompleta. Não há paginação de Tasks nesta versão;
- listagens de senders: até 1.000 resultados, com indicação de limitação quando aplicável;
- operações remotas em lote são sequenciais para respeitar limite de API e manter feedback determinístico;
- nomes de plugins do Flex começam com uma letra e aceitam letras, números, hífen e sublinhado, com até 100 caracteres;


### Contexto TaskRouter

Cada ambiente pode ter um Workspace vinculado em **Configurações > Ambientes**. O vínculo guarda o SID e o nome na própria configuração do ambiente, na mesma gravação das credenciais. Trocar a conta limpa a seleção anterior no editor. Trocar apenas o token permite manter o vínculo. Nas ferramentas TaskRouter, ambientes sem vínculo exibem uma orientação para configurá-lo antes de operar. A troca de ambiente ou de Workspace remonta as ferramentas e cancela requisições em andamento, sem desfazer escritas já enviadas.

A antiga seleção de `switchboard:taskrouter-workspace:<environmentId>` permanece armazenada e exige novo vínculo explícito em Ambientes. Os SIDs legados da área **Variáveis** continuam disponíveis para consulta. Rascunhos, links, variáveis e históricos não escolhem o Workspace de uma operação. Os históricos de consulta só permitem repetir entradas do Workspace vinculado. Entradas antigas sem Workspace ou de outros Workspaces são preservadas no storage e ficam fora da lista de reuso. O vínculo é uma configuração local da interface. Os endpoints POST continuam validando o `workspaceSid` recebido e operam com as permissões das credenciais fornecidas.

`POST /api/taskrouter/workspaces/list` exige credenciais no body e aceita `pageToken` opcional (até 2.048 caracteres). Retorna `{ workspaces: [{ sid, friendlyName }], nextPageToken }`, com páginas de até 50 itens. Não há seleção automática da primeira opção.

Gerenciar Workers abre em modo individual por padrão. A alternância entre Worker individual e Alteração em lote usa o mesmo controle segmentado da consulta de Tasks; Detalhes, Skills e Plugins permanecem nas abas internas. `?mode=individual` e `?mode=batch` tornam o escopo explícito; links antigos com apenas `?tab=skills` ou `?tab=features` continuam abrindo o modo em lote. No individual, a consulta fica acima dos resultados; as abas Detalhes, Skills e Plugins aparecem somente após localizar um Worker. É necessário resolver o agente antes de escrever; mudar o identificador ou Workspace invalida essa seleção. Ao voltar do lote para o individual, o identificador é conservado e consultado novamente. Nome e SID do alvo aparecem nas abas de edição e na confirmação. A ausência de sobrescrita de uma configuração do Flex não é apresentada como `false`.

O campo opcional `level` de `POST /api/taskrouter/add-skill-to-workers` aceita números finitos entre 0 e 5, inclusive, e mantém a compatibilidade com strings numéricas não vazias na mesma faixa. Zero grava o nível zero. Omissão ou `null` mantém o nível existente. Tipos inválidos e valores fora da faixa retornam `400` antes da criação do cliente Twilio.

### Encerrar tasks por fila

A ferramenta usa o Workspace vinculado ao ambiente ativo. Ao abrir a lista de filas, a ferramenta carrega a primeira página. A busca filtra de imediato os resultados carregados e, após uma pausa na digitação, percorre páginas adicionais sequencialmente para encontrar filas ainda não carregadas. `POST /api/taskrouter/queues/list` recebe credenciais, `workspaceSid` e `pageToken` opcional de até 2.048 caracteres. Cada resposta contém `{ queues: [{ sid, friendlyName }], nextPageToken }`, com até 50 filas.

`POST /api/taskrouter/close-tasks-by-queue` recebe credenciais, `workspaceSid`, `queueSid`, `scope` e `message` opcional de até 1.600 caracteres. O escopo `waiting` cancela Tasks `pending` e `reserved`. O escopo `assigned` move Tasks `assigned` para `wrapping`, para o Worker finalizar o atendimento. `both` aplica as duas regras. Tasks `wrapping` ficam fora da operação.

Envie `previewOnly: true` para ler páginas de Tasks e receber `{ generatedAt, targets: [{ id, relatedId, assignmentStatus }], partial }`, com até 1.000 alvos distintos. Uma prévia vazia impede a execução. Após confirmar, envie a prévia como `review`. O servidor verifica a faixa do timestamp e relê cada alvo para comparar a fila e o estado com os revisados. A atualização inclui `If-Match` para só aplicar a mudança à versão revalidada. O processamento é sequencial e cada escrita tem uma única tentativa.

O servidor usa apenas vínculo explícito e inequívoco nos atributos `conversationSid`, `conversation_id` ou `channelSid` com um SID `CH` válido, e ele precisa coincidir com a prévia. O Conversation vinculado é encerrado (`state: closed`) uma única vez por lote, depois da mensagem (quando houver) e antes de a Task ser alterada. Tasks sem Conversation vinculado, sem mensagem, são encerradas só no TaskRouter; com mensagem, ficam abertas com erro. Mensagem e encerramento usam o serviço de Conversations indicado pelo atributo `chatServiceSid` válido da Task, ou o serviço padrão. Há uma única tentativa por Conversation no lote. Se o Conversation já estiver em estado final (erro Twilio 50377), a mensagem não pode ser enviada: o servidor registra um aviso, mantém `messageStatus` como `not_sent`, não tenta fechá-lo de novo e segue para encerrar a Task, que é apenas um resíduo. Se faltar vínculo válido ou a Twilio não confirmar o envio ou o encerramento, as Tasks afetadas são mantidas abertas. Após qualquer escrita no Conversation, o servidor relê a Task antes de alterá-la; se o Flex já a moveu para o estado final (`wrapping` ou `completed` para Tasks em atendimento, `canceled` para as aguardando), ela conta como encerrada sem uma segunda atualização.

O SSE informa o resultado por Task com `id`, `status`, `messageStatus` e `reason` quando aplicável. O final traz `totalClosed`, `totalSkipped`, `totalErrors` e `totalMessagesSent`. A confirmação de criação da mensagem permanece registrada no resultado parcial se a Task for pulada ou se seu encerramento falhar. Ela não comprova entrega ao destinatário. Cancelamento e falhas de rede podem deixar sem confirmação uma escrita já enviada. A deduplicação de mensagens vale dentro do lote em execução.

### Investigação e primeira experiência

- Ambientes explica como obter as credenciais com a equipe técnica, testar a conexão, salvar e selecionar a conta. O cadastro não seleciona o ambiente automaticamente.
- Consultas por telefone, Task, Worker e listagem de senders executam diretamente, sem confirmação intermediária. Alterações remotas continuam exigindo confirmação.
- A busca de Worker usa SID ou nome amigável exato (`friendlyName`), sem consultar o atributo `email`. Um e-mail só funciona se for o nome amigável; para nomes repetidos, use SID. A configuração de plugins mantém o contrato de SID ou e-mail usado como nome amigável.
- Resultados de Tasks oferecem links para o Conversation identificado nos atributos `conversationSid`, `conversation_id` ou `channelSid`,. Somente SIDs válidos geram links; nenhuma relação é inferida de outros campos.
- Participantes de Conversations com endereço telefônico oferecem uma busca de Tasks com o telefone preenchido. A consulta usa o Workspace vinculado ao ambiente ativo e requer ação do usuário; não há busca automática nem garantia de correspondência única.
- Os novos links entre ferramentas carregam `environmentId` com os identificadores do recurso. Se o ambiente selecionado for diferente, os campos não são reaproveitados e nenhuma consulta inicial é disparada por esse contexto. Links antigos sem `environmentId` mantêm o comportamento anterior. Credenciais nunca vão na URL.
- A listagem e as exportações de Numbers identificam Programmable Chat como estimativa, sem alterar a deduplicação ou o escopo dos resultados exportados.

### Escritas destrutivas

Formulários que alteram dados remotos exibem aviso e confirmação com o ambiente. O fechamento por número exige prévia explícita e executa somente os alvos revisados, revalidando associação e estado antes de escrever. O endpoint aceita `previewOnly: true` para consultar a prévia e `review` para executar via SSE. A interface expira a prévia após cinco minutos. O servidor valida a faixa de `generatedAt` recebido no payload e revalida a elegibilidade dos alvos. O timestamp é informado pelo cliente e não comprova que o servidor emitiu aquela prévia. A prévia contém até 1.000 alvos e sinaliza truncamento. Requisições sem esses campos continuam aceitas. Nesse fluxo, o estado de cada alvo é consultado imediatamente antes da escrita sequencial. Alvos que deixaram de estar ativos são ignorados e falhas nessa leitura entram no total de erros do lote.

As operações SSE de fechamento de Conversations, encerramento de Tasks, skills e plugins mostram resultados por alvo e preservam confirmações recebidas quando o stream falha. Cancelar não desfaz writes enviados. Históricos são informativos e não reexecutam ações.

Os rascunhos dos formulários de fechamento, Skills e Plugins ficam somente na memória da aba (até 100 campos/escopos), separados por ambiente. Eles são restaurados ao voltar à ferramenta sem executar consultas ou writes. Recarregar/fechar a aba elimina os rascunhos. Links da interface, troca explícita de ambiente e recarregamento/fechamento avisam sobre alterações pendentes; o aviso nativo depende do navegador. Voltar/avançar pelo histórico do navegador não é interceptado, mas os campos preservados em memória continuam disponíveis. Alterações externas do ambiente podem remontar a página e cancelar requests conforme o contrato de isolamento.



## Testes

`npm test` cobre regras de negócio, handlers, isolamento de ambiente, storage, migração de rotas, contratos SSE, feedback SSR, acessibilidade estática e utilitários. O loader em `tests/typescript-loader.mjs` permite carregar módulos TypeScript e injetar doubles sem adicionar um framework de teste.

Os testes de browser não fazem parte de `npm test` e dependem de uma instalação externa do Playwright:

```bash
node tests/redesign-browser.mjs /caminho/para/playwright
node tests/route-migrations-http.mjs
```

O primeiro espera uma aplicação em execução. O segundo inicia seu próprio servidor de produção e, portanto, requer um build válido e porta disponível.

Antes de concluir uma alteração, execute:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Decisões arquiteturais

- Credenciais pertencem ao navegador e à requisição, não à configuração do servidor.
- O backend Next.js existe como fronteira para o SDK Twilio; o navegador nunca importa o SDK diretamente.
- SSE fornece progresso para lotes sem introduzir fila, banco ou infraestrutura de jobs.
- A organização por domínio mantém regras Twilio próximas de seus tipos e componentes.
- Aliases legados preservam links e integrações durante a migração para nomes de rota mais descritivos.
- Abstrações compartilhadas são usadas apenas para contratos transversais comprovados, como storage, SSE, validação e feedback.

## Limitações conhecidas

- Não há autenticação, autorização ou trilha de auditoria próprias. A autorização efetiva é a das credenciais Twilio fornecidas e qualquer proteção de acesso deve ser feita na infraestrutura de hospedagem.
- Credenciais locais estão em texto simples e ficam sujeitas ao modelo de segurança do navegador e do dispositivo.
- Não há banco, sincronização entre navegadores, execução em background nem retomada de operações após recarregar a página.
- Cancelar uma requisição não equivale a rollback remoto.
- Consultas extensas têm limites explícitos; mensagens além de 1.000 não são paginadas pela interface.
- O bloqueio de escrita de Workers coordena as abas da mesma tela, não outras sessões, janelas ou clientes Twilio. Atualizações read-modify-write de atributos Twilio não possuem versionamento transacional.
- Os scripts de browser são auxiliares e não instalam Playwright como dependência do projeto.
- A compatibilidade real com contas, permissões, volume e limites da Twilio deve ser validada em um ambiente de homologação autorizado; a suíte usa mocks e não chama uma conta real.

Não existe neste repositório um roadmap oficial de novas funcionalidades. Itens futuros devem ser registrados como trabalho planejado somente quando houver escopo aprovado; documentos históricos de auditoria e redesign não representam backlog.

## Documentação

- Este `README.md` é a fonte de verdade funcional e técnica para pessoas desenvolvedoras.
- `AGENTS.md` contém as instruções operacionais obrigatórias para agentes de IA.
- `CLAUDE.md` existe apenas como ponte para ferramentas que procuram esse nome.
