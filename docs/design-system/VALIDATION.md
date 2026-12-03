# Validação

Executado em 2026-12-02 contra `next build` + `next start` (porta 3100), Chromium 1223 via Playwright instalado **fora do repositório**, ambiente Twilio simulado em `localStorage` (nenhuma chamada real).

| Verificação | Resultado |
| --- | --- |
| `npm run typecheck` | aprovado, sem erros |
| `npm run lint` | aprovado, sem erros nem avisos |
| `npm test` | 202 de 202 aprovados (baseline: 201; o teste de contraste foi reescrito) |
| `npm run build` | aprovado |
| axe-core (`wcag2a/aa`, `wcag21aa`, `wcag22aa`, `best-practice`) | 0 violações em 12 rotas × claro e escuro, 1440px, estado inicial |
| Overflow horizontal | nenhum em 12 rotas × 360, 390, 768, 1024, 1280, 1440 e 1920px |
| Contraste (`tests/color-contrast.test.mjs`) | 9 testes: AA em texto/estados/fundos suaves; 3:1 em controles e foco; dois temas |
| Capturas | 42 antes e 42 depois (claro 1440, escuro 1440, claro 390) |

## Limitações

- axe cobre o estado inicial; não cobre sheets abertas, confirmações, resultados, menus nem o drawer mobile.
- Navegação por teclado, leitor de tela e zoom 200% não foram testados manualmente.
- Sem dados Twilio simulados, não foram inspecionadas telas de resultado.
- Core Web Vitals e tamanho de bundle não foram medidos; a mudança de fontes remove duas famílias (Outfit, Manrope) e acrescenta Geist Sans.
- `tests/redesign-browser.mjs` e `tests/redesign-preview.mjs` (Playwright externo) não foram executados e podem asserir o visual anterior.
- Dados sensíveis: nenhuma credencial real foi usada.
