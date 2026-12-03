# Matriz de migração

Estratégia: migração por **tokens + camada CSS + primitives**, porque as páginas já consumiam classes semânticas e tokens shadcn. Todas as rotas herdam o novo sistema; refinos por página (abaixo) são pendências, não legado visual.

| Rota | Estado | Evidência |
| --- | --- | --- |
| `/` (Visão geral) | Migrada | capturas claro/escuro/mobile; diretório denso de 40px |
| `/conversations/consult-by-sid` | Migrada | captura; axe sem violações |
| `/conversations/search-by-number` | Migrada | idem |
| `/conversations/close-by-number` | Migrada | idem |
| `/taskrouter/manage-workers` | Migrada | idem; segmented extraído |
| `/taskrouter/search-tasks-by-sid-or-number` | Migrada | idem |
| `/taskrouter/close-tasks-by-queue` | Migrada | idem |
| `/numbers/list-messaging-numbers` | Migrada | idem |
| `/settings` | Migrada | idem |
| `/settings/manage-environments` | Migrada | idem |
| `/settings/manage-contacts` | Migrada | idem |
| `/settings/manage-variables` | Migrada | idem |
| 404 (`/nao-existe`) | Migrada (padrão do Next + tokens) | captura |
| Aliases legados (`/conversations/fetch` etc.) | Sem UI própria | redirects permanentes |

Estados de resultado (sheets de resultado/operação, tabelas de Task, mensagens, detalhes) herdam os tokens, mas **não foram capturados com dados**: exigem respostas Twilio simuladas.

## Pendências

- Revisão visual com dados (resultados, sheets, skeletons, confirmações).
- Painel de detalhes lateral e command palette com seções: não implementados (sem uso concreto).
- Remoção de classes CSS sem uso (`.tool-*` podem estar órfãs) e de `design-system-rotas-autenticadas.md`: aguardam confirmação.
