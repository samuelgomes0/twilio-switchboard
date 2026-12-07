# Contratos funcionais

Comportamento observável e contratos de API das operações. É a fonte de verdade funcional para quem desenvolve; alterar qualquer regra aqui é alteração de contrato (acrescente testes e atualize esta página). Rotas e endpoints canônicos estão no [`README.md`](../README.md#rotas-e-endpoints).

## Operações em streaming

As operações longas usam Server-Sent Events com `createSseResponse` no servidor e `consumeSseStream` no cliente. Cada frame contém uma única linha `data: <JSON>` em UTF-8, seguida de uma linha em branco, com finais de linha LF ou CRLF. O parser aceita fragmentação, inclusive dentro de um caractere UTF-8, valida os níveis de log e exige exatamente um evento final com `done: true`. Comentários, heartbeats, campos auxiliares como `id` e `event`, frames vazios e qualquer conteúdo após o frame final são erros de protocolo. A conclusão só é entregue aos formulários após o EOF, para rejeitar finais duplicados, dados posteriores ao final e frames incompletos sem registrar sucesso ou histórico. Eventos finais com nível `error` permanecem erro mesmo sem contador de falhas.

O botão de cancelar interrompe a conexão e impede novos passos quando o sinal é observado. Ele não desfaz uma escrita que já tenha sido enviada à Twilio. Writes não são repetidos automaticamente; retry é reservado a leituras seguras e informa cada nova tentativa.

## Limites e processamento

- entradas e históricos locais: no máximo 10 sugestões e 5 registros recentes;
- operações em lote expostas pelos formulários: no máximo 10 itens;
- histórico de mensagens: até 1.000 mensagens carregadas, com aviso de truncamento;
- busca de Tasks por número: até 1.000 resultados, consultando um item adicional para detectar truncamento. A resposta acrescenta `hasMore: boolean`, preservando `tasks` e `phone`; a interface avisa quando a lista é incompleta. Não há paginação de Tasks nesta versão;
- listagens de senders: até 1.000 resultados, com indicação de limitação quando aplicável;
- operações remotas em lote são sequenciais para respeitar limite de API e manter feedback determinístico;
- nomes de plugins do Flex começam com uma letra e aceitam letras, números, hífen e sublinhado, com até 100 caracteres;


## Contexto TaskRouter

Cada ambiente pode ter um Workspace vinculado em **Configurações > Ambientes**. O vínculo guarda o SID e o nome na própria configuração do ambiente, na mesma gravação das credenciais. Trocar a conta limpa a seleção anterior no editor. Trocar apenas o token permite manter o vínculo. Nas ferramentas TaskRouter, ambientes sem vínculo exibem uma orientação para configurá-lo antes de operar. A troca de ambiente ou de Workspace remonta as ferramentas e cancela requisições em andamento, sem desfazer escritas já enviadas.

A antiga seleção de `switchboard:taskrouter-workspace:<environmentId>` permanece armazenada e exige novo vínculo explícito em Ambientes. Os SIDs do antigo grupo “Workspace SIDs” permanecem no storage, mas não têm mais tela de gerenciamento: o Workspace fica no ambiente. Rascunhos, links, variáveis e históricos não escolhem o Workspace de uma operação. Os históricos de consulta só permitem repetir entradas do Workspace vinculado. Entradas antigas sem Workspace ou de outros Workspaces são preservadas no storage e ficam fora da lista de reuso. O vínculo é uma configuração local da interface. Os endpoints POST continuam validando o `workspaceSid` recebido e operam com as permissões das credenciais fornecidas.

`POST /api/taskrouter/workspaces/list` exige credenciais no body e aceita `pageToken` opcional (até 2.048 caracteres). Retorna `{ workspaces: [{ sid, friendlyName }], nextPageToken }`, com páginas de até 50 itens. Não há seleção automática da primeira opção.

Gerenciar Workers abre em modo individual por padrão. A alternância entre Worker individual e Alteração em lote usa o mesmo controle segmentado da consulta de Tasks; Detalhes, Skills e Plugins permanecem nas abas internas. `?mode=individual` e `?mode=batch` tornam o escopo explícito; links antigos com apenas `?tab=skills` ou `?tab=features` continuam abrindo o modo em lote. No individual, a consulta fica acima dos resultados; as abas Detalhes, Skills e Plugins aparecem somente após localizar um Worker. É necessário resolver o agente antes de escrever; mudar o identificador ou Workspace invalida essa seleção. Ao voltar do lote para o individual, o identificador é conservado e consultado novamente. Nome e SID do alvo aparecem nas abas de edição e na confirmação. A ausência de sobrescrita de uma configuração do Flex não é apresentada como `false`.

O campo opcional `level` de `POST /api/taskrouter/add-skill-to-workers` aceita números finitos entre 0 e 5, inclusive, e mantém a compatibilidade com strings numéricas não vazias na mesma faixa. Zero grava o nível zero. Omissão ou `null` mantém o nível existente. Tipos inválidos e valores fora da faixa retornam `400` antes da criação do cliente Twilio.

## Busca de Worker (Gerenciar workers)

O campo de identificador lista os Workers do Workspace vinculado ao ambiente ativo, com o mesmo comportamento da lista de filas: a primeira página carrega ao abrir, a busca filtra de imediato os resultados carregados e, após uma pausa na digitação, percorre as páginas seguintes sequencialmente. O texto digitado continua valendo como identificador (SID ou nome amigável); escolher um item preenche o SID. `POST /api/taskrouter/workers/list` recebe credenciais, `workspaceSid` e `pageToken` opcional de até 2.048 caracteres, e responde `{ workers: [{ sid, friendlyName, activityName }], nextPageToken }`, com até 50 Workers.

## Encerrar tasks por fila

A ferramenta usa o Workspace vinculado ao ambiente ativo. Ao abrir a lista de filas, a ferramenta carrega a primeira página. A busca filtra de imediato os resultados carregados e, após uma pausa na digitação, percorre páginas adicionais sequencialmente para encontrar filas ainda não carregadas. `POST /api/taskrouter/queues/list` recebe credenciais, `workspaceSid` e `pageToken` opcional de até 2.048 caracteres. Cada resposta contém `{ queues: [{ sid, friendlyName }], nextPageToken }`, com até 50 filas.

`POST /api/taskrouter/close-tasks-by-queue` recebe credenciais, `workspaceSid`, `queueSid`, `scope` e `message` opcional de até 1.600 caracteres. O escopo `waiting` cancela Tasks `pending` e `reserved`. O escopo `assigned` move Tasks `assigned` para `wrapping`, para o Worker finalizar o atendimento. `both` aplica as duas regras. Tasks `wrapping` ficam fora da operação.

Envie `previewOnly: true` para ler páginas de Tasks e receber `{ generatedAt, targets: [{ id, relatedId, assignmentStatus }], partial }`, com até 1.000 alvos distintos. Uma prévia vazia impede a execução. Após confirmar, envie a prévia como `review`. O servidor verifica a faixa do timestamp e relê cada alvo para comparar a fila e o estado com os revisados. A atualização inclui `If-Match` para só aplicar a mudança à versão revalidada. O processamento é sequencial e cada escrita tem uma única tentativa.

O servidor usa apenas vínculo explícito e inequívoco nos atributos `conversationSid`, `conversation_id` ou `channelSid` com um SID `CH` válido, e ele precisa coincidir com a prévia. O Conversation vinculado é encerrado (`state: closed`) uma única vez por lote, depois da mensagem (quando houver) e antes de a Task ser alterada. Tasks sem Conversation vinculado, sem mensagem, são encerradas só no TaskRouter; com mensagem, ficam abertas com erro. Mensagem e encerramento usam o serviço de Conversations indicado pelo atributo `chatServiceSid` válido da Task, ou o serviço padrão. Há uma única tentativa por Conversation no lote. Se o Conversation já estiver em estado final (erro Twilio 50377), a mensagem não pode ser enviada: o servidor registra um aviso, mantém `messageStatus` como `not_sent`, não tenta fechá-lo de novo e segue para encerrar a Task, que é apenas um resíduo. Se faltar vínculo válido ou a Twilio não confirmar o envio ou o encerramento, as Tasks afetadas são mantidas abertas. Após qualquer escrita no Conversation, o servidor relê a Task antes de alterá-la; se o Flex já a moveu para o estado final (`wrapping` ou `completed` para Tasks em atendimento, `canceled` para as aguardando), ela conta como encerrada sem uma segunda atualização.

O SSE informa o resultado por Task com `id`, `status`, `messageStatus` e `reason` quando aplicável. O final traz `totalClosed`, `totalSkipped`, `totalErrors` e `totalMessagesSent`. A confirmação de criação da mensagem permanece registrada no resultado parcial se a Task for pulada ou se seu encerramento falhar. Ela não comprova entrega ao destinatário. Cancelamento e falhas de rede podem deixar sem confirmação uma escrita já enviada. A deduplicação de mensagens vale dentro do lote em execução.

## Investigação e primeira experiência

- Ambientes explica como obter as credenciais com a equipe técnica, testar a conexão, salvar e selecionar a conta. O cadastro não seleciona o ambiente automaticamente.
- Consultas por telefone, Task, Worker e listagem de senders executam diretamente, sem confirmação intermediária. Alterações remotas continuam exigindo confirmação.
- A busca de Worker usa SID ou nome amigável exato (`friendlyName`); se nada for encontrado, compara o texto (sem acentos, maiúsculas e espaços repetidos) com `friendlyName` e com qualquer atributo textual de primeiro nível do Worker, examinando até 1.000 Workers, e só aceita um resultado único (ambíguo = não encontrado). Não consulta especificamente o atributo `email`. Um e-mail só funciona se for o nome amigável; para nomes repetidos, use SID. A configuração de plugins aceita o mesmo contrato (SID ou nome amigável exato, até 100 caracteres, sem caracteres de controle). No modo em lote, a lista de nomes pode ser colada (um por linha); nomes repetidos são descartados e o limite de 10 Workers por operação continua valendo.
- Resultados de Tasks oferecem links para o Conversation identificado nos atributos `conversationSid`, `conversation_id` ou `channelSid`,. Somente SIDs válidos geram links; nenhuma relação é inferida de outros campos.
- O resultado de uma Conversation oferece uma busca de Tasks com o telefone preenchido quando algum participante tem endereço telefônico (usa o primeiro). A consulta usa o Workspace vinculado ao ambiente ativo e requer ação do usuário; não há busca automática nem garantia de correspondência única.
- Os novos links entre ferramentas carregam `environmentId` com os identificadores do recurso. Se o ambiente selecionado for diferente, os campos não são reaproveitados e nenhuma consulta inicial é disparada por esse contexto. Links antigos sem `environmentId` mantêm o comportamento anterior. Credenciais nunca vão na URL.
- A listagem e as exportações de Numbers identificam Programmable Chat como estimativa, sem alterar a deduplicação ou o escopo dos resultados exportados.

## Escritas destrutivas

Formulários que alteram dados remotos exibem aviso e confirmação com o ambiente. O fechamento por número exige prévia explícita e executa somente os alvos revisados, revalidando associação e estado antes de escrever. O endpoint aceita `previewOnly: true` para consultar a prévia e `review` para executar via SSE. A interface expira a prévia após cinco minutos. O servidor valida a faixa de `generatedAt` recebido no payload e revalida a elegibilidade dos alvos. O timestamp é informado pelo cliente e não comprova que o servidor emitiu aquela prévia. A prévia contém até 1.000 alvos e sinaliza truncamento. Requisições sem esses campos continuam aceitas. Nesse fluxo, o estado de cada alvo é consultado imediatamente antes da escrita sequencial. Alvos que deixaram de estar ativos são ignorados e falhas nessa leitura entram no total de erros do lote.

As operações SSE de fechamento de Conversations, encerramento de Tasks, skills e plugins mostram resultados por alvo e preservam confirmações recebidas quando o stream falha. Cancelar não desfaz writes enviados. Históricos são informativos e não reexecutam ações.

Os rascunhos dos formulários de fechamento, Skills e Plugins ficam somente na memória da aba (até 100 campos/escopos), separados por ambiente. Eles são restaurados ao voltar à ferramenta sem executar consultas ou writes. Recarregar/fechar a aba elimina os rascunhos. Links da interface, troca explícita de ambiente e recarregamento/fechamento avisam sobre alterações pendentes; o aviso nativo depende do navegador. Voltar/avançar pelo histórico do navegador não é interceptado, mas os campos preservados em memória continuam disponíveis. Alterações externas do ambiente podem remontar a página e cancelar requests conforme o contrato de isolamento.
