# Testes e validação

## Suíte automatizada

`npm test` executa `tests/*.test.mjs` com o test runner do Node e cobre regras de negócio, handlers, isolamento de ambiente, storage, rotas, contratos SSE, feedback SSR, acessibilidade estática, contraste de cores e utilitários. O loader `tests/typescript-loader.mjs` carrega módulos TypeScript e injeta doubles sem adicionar um framework de teste. A suíte usa mocks e nunca chama uma conta Twilio real.

O loader tem duas políticas: `createLoader(overrides)` mantém cache isolado naquela instância e `load(relative, overrides)` recarrega módulos sem cache. Preserve a política já usada por cada suíte. O que testar em cada tipo de mudança está em [`AGENTS.md`](../AGENTS.md#12-testes).

## Scripts auxiliares

Não fazem parte de `npm test`.

| Script | Requisitos | Finalidade |
| --- | --- | --- |
| `tests/route-migrations-http.mjs` | `npm run build` e porta livre; sobe o próprio servidor de produção | confirma que as raízes de área redirecionam para a Visão geral, que as páginas canônicas respondem 200 e que as páginas e os endpoints de API removidos retornam 404 |
| `tests/redesign-browser.mjs` | aplicação em execução e Playwright externo | fluxos e matriz de screenshots responsivos |
| `tests/redesign-preview.mjs` | aplicação em execução e Playwright externo | capturas de pré-visualização |
| `tests/close-tasks-sheet-browser.mjs` | aplicação em execução e Playwright externo | fluxo da sheet de “Encerrar tasks por fila” |

```bash
node tests/redesign-browser.mjs /caminho/para/playwright
node tests/route-migrations-http.mjs
```

Os scripts de browser não instalam Playwright como dependência do projeto e reconhecem:

| Variável | Uso |
| --- | --- |
| `SWITCHBOARD_TEST_URL` | URL da instância sob teste; padrão `http://127.0.0.1:3000` |
| `SWITCHBOARD_PLAYWRIGHT_PATH` | diretório de uma instalação externa do Playwright (alternativa ao primeiro argumento) |
| `SWITCHBOARD_TEST_FLOWS_ONLY` | quando definido, pula a matriz de screenshots responsivos |

## Validação antes de concluir

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Faça também a validação manual do caminho principal e dos casos de borda da funcionalidade alterada. Operações reais de escrita só podem ser testadas em ambiente Twilio autorizado e com o alvo revisado. Validação SSR não substitui teclado, foco, viewport e contraste em browser. Os critérios de interface e acessibilidade estão em [`design-system.md`](design-system.md#7-acessibilidade-e-validação).
