# Decisões

1. **Tokens em CSS, não em JS.** Mecanismo já usado (Tailwind 4 `@theme` + variáveis). Evita runtime e permite o tema escuro por classe.
2. **Aliases shadcn preservados.** `background`, `card`, `muted`, `accent`, `primary`… continuam existindo, mapeados aos novos semânticos. Evita tocar centenas de classes e mantém compatibilidade com os primitives. `primary` = acento da marca.
3. **Sem `src/design-system/`.** O projeto não usa `src/` e tem `components/ui` como camada de primitives; criar uma árvore paralela seria reorganização artificial (pedido do briefing e `AGENTS.md`: “evite reorganizações artificiais”).
4. **Documentação.** `AGENTS.md` §1 proibia documentação paralela de “fases, auditorias ou redesign”. O pedido explícito desta tarefa exige `DESIGN.md` e `docs/design-system/`; `AGENTS.md` foi ajustado para autorizar exatamente esse conjunto e tornar `DESIGN.md` obrigatório para UI. `DESIGN.md` concentra fundamentos, tokens, componentes, layout, tema e acessibilidade em vez dos 15 arquivos sugeridos.
5. **Geist via `next/font/google`.** Mesma mecânica já usada para Geist Mono; autohospedagem no build sem pacote novo. Outfit e Manrope removidos.
6. **Hex nos primitivos, não OKLCH.** A paleta de partida do briefing é hex e os testes calculam contraste diretamente sobre ela. Misturas (`*-soft`) usam sRGB para o teste reproduzir o valor exato.
7. **Cores ajustadas após medição.** `warning`, `success`, `destructive` claros escurecidos; `foreground-tertiary` claro `#6A6A73`; `control-border` novo (3:1) em vez de usar `border-strong` em campos.
8. **Regras de visibilidade responsiva fora de `@layer`.** `.desktop-sidebar-trigger` precisa vencer o `inline-flex` do `Button` (camada `utilities`).
9. **Segmented sem componente React.** Dois usos idênticos, abaixo da regra de três: virou classe `.segmented` em CSS.
10. **JSON em tokens do tema.** Antes era um bloco escuro fixo mesmo no tema claro.
11. **Teste de contraste desacoplado** do documento Wynston; passa a validar os tokens reais, incluindo texto sobre fundos suaves e 3:1 para controles/foco.
