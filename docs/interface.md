# Interface e comportamento de UX

Descreve o que a interface faz: navegação, padrões de formulário, resultados e confirmações. Medidas, tokens, tipografia e componentes visuais estão em [`design-system.md`](design-system.md). Contratos de API e regras de negócio estão em [`contratos-funcionais.md`](contratos-funcionais.md).

## Navegação

- **Visão geral (`/`)** centraliza o catálogo: busca, filtro por área e lista de ferramentas de Conversations, TaskRouter e Numbers, sem itens de Configurações nem cards de resumo. Cada ferramenta é uma única linha-link com nome, descrição e área; não há link duplicado. No desktop a lista usa colunas alinhadas a um cabeçalho; abaixo de 768px cada item empilha nome, descrição e área, sem rolagem horizontal. Os selos de área usam um único estilo neutro, sem cor por área.
- **Redirects:** as URLs antigas de Conversations, TaskRouter e Números redirecionam permanentemente para a Visão geral filtrada (`/?area=<área>`), sem catálogo intermediário.
- **Sidebar:** Conversations e TaskRouter são grupos expansíveis; Números abre diretamente a única ferramenta. Itens de cada categoria têm 8px de separação e as ferramentas aparecem em ordem alfabética na sidebar e nos catálogos. Configurações fica no rodapé e abre `/configuracoes` (ambientes, contatos e variáveis).
- **Header:** concentra o único breadcrumb da página, a busca de ferramentas, a seleção de ambiente e o tema Claro/Escuro/Sistema. Os cabeçalhos de conteúdo exibem título, descrição e ações, sem repetir o breadcrumb. Abaixo de 1280px o breadcrumb omite “Visão geral” e mantém a área (link) e a página atual; no mobile ele ocupa uma segunda linha e some apenas na própria Visão geral.
- **Atalhos:** `Ctrl/Cmd+K` abre a busca, `Ctrl/Cmd+B` recolhe a navegação e `D` alterna o tema fora de campos de digitação. As mesmas ações têm controles visíveis.
- **Nome único por ferramenta:** o nome aparece igual na sidebar, no breadcrumb, no catálogo, no título, na metadata e no botão de execução (por exemplo, “Listar Senders do WhatsApp”). A classificação Programmable Chat é descrita como estimativa.

## Formulários

- `OperationForm` separa o corpo de campos de uma única faixa inferior de ações, alinhada à direita no desktop e adaptada ao mobile. Ações de execução (`actions`) são sempre renderizadas depois de todos os campos e mensagens de validação, nunca no meio ou em coluna lateral.
- Formulários que alteram dados na Twilio passam `notice={<WriteNotice />}`: o texto permanente “Esta operação altera dados na Twilio…” fica na faixa de ações (à esquerda dos botões no desktop, acima no mobile), sem depender de hover. Ele complementa, e não substitui, o `WarningBadge` e a confirmação.
- Adicionar/remover itens permanece junto à lista; buscas locais e edições rápidas conservam controles inline.
- Labels ficam em bloco, com linha de 20px e 8px até o controle. Mensagens, dicas, credenciais, selos e a contagem do catálogo usam no mínimo 13px.
- No fechamento por número, um texto ao lado das ações explica por que “Encerrar Conversations” está indisponível (campos ou ambiente pendentes, revisão não feita ou sem alvos), ligado ao botão por `aria-describedby`.
- No cadastro de ambiente, “Testar conexão” precede “Salvar” e, ao validar, o foco vai para o primeiro campo inválido. Sem ambientes cadastrados, a única ação “Novo ambiente” fica no estado vazio (o cabeçalho só a exibe quando já há ambientes). Em cada cartão, “Selecionar” é a ação de destaque, com nome acessível do ambiente.
- Rascunhos de formulários vivem só na memória da aba (ver [contratos](contratos-funcionais.md#escritas-destrutivas)).

## Ambientes e Workspace do TaskRouter

**Configurações (`/configuracoes`)** reúne três abas em uma página: Ambientes Twilio, Contatos salvos e Sugestões salvas, com a contagem de itens em cada aba. A aba ativa fica em `?tab=` (`environments`, `contacts`, `variables`) e as rotas antigas por página respondem 404. Em Sugestões salvas, um filtro em pílula escolhe o grupo, em ordem alfabética (Conversation SIDs, Mensagens de encerramento, Skills e Workers; as mensagens são globais); o ambiente do grupo é o ativo no cabeçalho, sem repeti-lo na página. A linha de adição usa campo e botão de 36px.

Em **Configurações → Ambientes**, cada ambiente guarda um Workspace do TaskRouter escolhido na lista da Twilio: o cartão mostra o vínculo ou avisa que falta, e trocar o Account SID remove o vínculo. Sem Workspace, as páginas do TaskRouter exibem a orientação para vinculá-lo. Detalhes do contrato em [Contexto TaskRouter](contratos-funcionais.md#contexto-taskrouter).

## Encerrar tasks por fila

- A primeira página de filas carrega ao abrir. Um único campo de busca e seleção filtra na hora as filas carregadas por nome ou SID; após cerca de 300 ms sem digitação, percorre em sequência as páginas restantes (sem requisição por tecla) e mostra o estado de carregamento. A lista também pagina ao chegar ao fim, por rolagem ou teclado.
- A fila só pode ser escolhida na lista carregada do Workspace. O escopo (Aguardando atendimento, Em atendimento ou Ambos) usa opções de rádio e a mensagem é opcional (até 1600 caracteres).
- A confirmação resume ambiente, fila, efeito do escopo, mensagem e quantidade antes de executar.

## Sheets de operação e resultados de consulta

**Escritas confirmadas** (fechamento de Conversations por número, encerramento de Tasks por fila, atribuição de skills e configuração de plugins) usam `components/operation-sheet.tsx`, uma sheet lateral (largura total no mobile) construída sobre o Dialog do Radix:

- abre na confirmação e mostra progresso, cancelamento, desfecho, tabela de resultado por alvo e log recolhido sob demanda;
- durante o SSE, Escape, clique fora e fechar ficam bloqueados; a única saída é “Cancelar operação”;
- ao terminar, destaca o desfecho (sucesso, concluída com pendências, erro ou cancelada) e lista as pendências;
- o estado final só é publicado depois que o stream termina de forma limpa; alvo e ambiente da execução ficam congelados;
- o foco volta ao botão de revisão (ou a “Ver resultado da última execução”, que reabre a sheet); a página mantém só essa barra para reabri-la;
- cancelar não desfaz alterações já enviadas à Twilio.

**Consultas** (Consultar Conversation, Conversations por Número, Consultar Task, detalhes do Worker e Senders do WhatsApp) mostram o resultado na própria página, logo abaixo do painel de comando (`components/result-region.tsx`), sem sheet. O resultado persiste na página enquanto a consulta não muda; filtros e dados carregados ficam no formulário.

- **Consulta de um item** (Conversation por SID, Task por SID ou com uma única correspondência, Worker): cabeçalho com identificador copiável, estado e ações, uma lista de pares rótulo/valor em painel único e os atributos em JSON com quebra de linha. Em Consultar Conversation, o cabeçalho fica fixo acima das abas Atributos e Histórico (mensagens, carregadas só ao abrir a aba).
- **Consulta de vários itens** (Conversations por Número, Tasks por telefone com mais de uma correspondência): lista à esquerda e item selecionado à direita (`.master-detail`); abaixo de 1024px o detalhe empilha após a lista e é trazido à vista ao selecionar. O primeiro item vem selecionado. Em Conversations por Número o detalhe é o resultado completo da Conversation (consultado ao selecionar, com abas e encerramento), e o estado encerrado reflete na lista.
- **Senders do WhatsApp**: tabela ordenável em painel único com filtros e exportação; cada linha só tem nome, número e serviço, então não há detalhe a abrir.
- O botão “Buscar Tasks deste número” fica nas ações do cabeçalho da Conversation e usa o primeiro participante com endereço telefônico.

## Gerenciar Workers

Abre em modo individual. A alternância Worker individual / Alteração em lote usa o mesmo controle segmentado da consulta de Tasks; Detalhes, Skills e Plugins são abas internas. Uma escrita bloqueia novos writes e a edição dos alvos nessa tela, e um aviso compartilhado permite acompanhar ou cancelar a operação ao navegar pelas abas. Regras de resolução e escrita em [contratos](contratos-funcionais.md#contexto-taskrouter).

## Outros

- Blocos de JSON usam tokens semânticos do tema ativo, sem paleta própria.
- Nada é comunicado só por cor; o contraste é verificado por `tests/color-contrast.test.mjs` (ver [Acessibilidade](design-system.md#7-acessibilidade-e-validação)), sem declarar conformidade global.
