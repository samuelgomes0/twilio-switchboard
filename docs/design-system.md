# Design System do Switchboard

Fonte de referência para toda alteração de interface. Complementa [`AGENTS.md`](../AGENTS.md) (regras de contribuição) e [`interface.md`](interface.md) (comportamento de UX). Valores de tokens vivem em `app/styles/tokens.css`; este arquivo explica a intenção e as regras de uso.

## 1. Identidade

Interface operacional, densa e silenciosa para uso recorrente: monocromática e quente, com um painel de conteúdo flutuante e bem arredondado sobre um canvas ligeiramente mais claro que ele no escuro (referência: Synapse). Sidebar e canvas compartilham a mesma superfície. Títulos e corpo em Geist. Minimalista, técnica, sem ornamento. A tipografia estabelece a hierarquia antes da cor; a cor sinaliza ação, estado e feedback.

**Princípios**

1. Cada elemento visual tem justificativa funcional.
2. Superfícies se distinguem por tom, borda e espaçamento; sombra apenas em elementos flutuantes (menu, tooltip, diálogo, sheet).
3. Densidade operacional em tabelas, listas e formulários; espaço maior apenas entre seções distintas.
4. Nada depende só de cor: estado também tem texto ou ícone.
5. Não transformar cada agrupamento em card. Formulário é um painel; resultado é lista ou tabela.

**Proibido:** gradientes decorativos, glassmorphism/blur, glow, sombras pesadas, raios acima de 24px (só o painel do shell usa 24px), pills em tudo, ícones decorativos, emojis como ícone, cards dentro de cards, animações lentas.

## 2. Arquitetura

| Camada | Onde | Papel |
| --- | --- | --- |
| Tokens | `app/styles/tokens.css` | primitivos → semânticos → componentes; `@theme` do Tailwind |
| Base | `app/styles/base.css` | reset, foco, seleção, `prefers-reduced-motion` |
| Shell | `app/styles/shell.css` | sidebar, header, breadcrumb, command palette |
| Formulários | `app/styles/form-controls.css` | página, `OperationForm`, campos, escolhas |
| Consulta | `app/styles/lookup.css` | `LookupForm`, barra de busca, consultas recentes |
| Dados | `app/styles/data.css` | diretório, listas, tabs, segmented, configurações, JSON |
| Primitives | `components/ui/*` | Button, Input, Select, Textarea, Label, Badge, Card, Separator, Tooltip, DropdownMenu, AlertDialog, Sheet |
| Compostos/padrões | `components/*` | `PageHeader`, `OperationForm`, `FormActions`, `WriteNotice`, `WarningBadge`, `EmptyState`, `ToolDirectory`, `CommandMenu`, `OperationSheet`, `ResultRegion` |
| Features | `features/*/components` | consomem o sistema; não definem estilo próprio |

O projeto é shadcn/Radix + Tailwind 4 e não usa `src/`; o sistema foi adaptado a essa estrutura em vez de criar uma árvore paralela. Primitives não conhecem domínio.

## 3. Tokens

Três níveis: **primitivo** (`--neutral-900`), **semântico** (`--foreground`), **componente** (`--sidebar-width`). Componentes e páginas consomem só semânticos. O tema escuro redefine apenas semânticos. Os nomes shadcn (`background`, `card`, `muted`, `accent`, `primary`…) são aliases estáveis dos semânticos; **`primary` é o acento da marca** (a coluna “Accent” do briefing), e `accent` é a superfície de hover.

### Cores (claro / escuro)

| Token | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `background` | `#F6F6F4` | `#101012` | painel de conteúdo |
| `surface-1` (`card`) | `#FFFFFF` | `#17181B` | painéis e listas (mais claros que a página) |
| `sidebar` (`canvas`) | `#ECECE9` | `#1C1D20` | navegação lateral e fundo ao redor do painel; item ativo `sidebar-accent` |
| `surface-2` (`muted`, `accent`) | `#EEEEEB` | `#212226` | hover, seleção neutra, item ativo |
| `surface-elevated` (`popover`) | `#FFFFFF` | `#1C1D21` | menus, diálogos, sheet |
| `border` | `#E4E4E7` | `#26272B` | divisores, painéis |
| `border-strong` | `#D4D4D8` | `#3A3B40` | botões outline, popovers |
| `control-border` (`input`) | `#E4E4E7` | `#26272B` | igual a `border`: campos e tabelas compartilham a mesma borda; o foco (anel, ≥ 3:1) é o indicador acessível |
| `foreground` | `#18181B` | `#FAFAFA` | texto principal |
| `foreground-secondary` (`muted-foreground`) | `#52525B` | `#A1A1AA` | descrições |
| `foreground-tertiary` (`text-tertiary`) | `#6A6A73` | `#8B8B94` | metadados, placeholder |
| `primary` / `ring` | `#1A1A18` | `#F5F5F4` | ação prioritária, foco, seleção (acento neutro; cor fica para estados) |
| `success` | `#14733A` | `#4ADE80` | sucesso |
| `warning` | `#8F5A06` | `#FACC15` | atenção |
| `destructive` | `#C81E1E` | `#F87171` | erro, ação destrutiva |
| `info` | `#1D4ED8` | `#60A5FA` | informação |

Fundos suaves (`*-soft`) misturam 8% da cor semântica sobre `background` em sRGB. Divergências deliberadas da paleta de partida do briefing: `warning`, `success` e `destructive` claros foram escurecidos porque os valores originais ficavam abaixo de 4,5:1 sobre `surface-2` e sobre seus fundos suaves (medido com axe-core e `tests/color-contrast.test.mjs`); `control-border` e `foreground-tertiary` foram acrescentados/ajustados para 3:1 e 4,5:1.

### Tipografia

Geist Sans (`--font-geist-sans`) e Geist Mono (`--font-geist-mono`) via `next/font/google` (autohospedadas no build, sem layout shift). Mono para SID, JSON, logs, códigos e valores técnicos. Tabelas usam números tabulares. Títulos usam `letter-spacing: -0.02em`.

| Papel | Classe | Tamanho/linha | Peso |
| --- | --- | --- | --- |
| Caption | `text-caption` | 11/16 | 400–500 |
| Metadata | `text-xs` | 12/18 | 400–500 |
| Label | `text-label` | 13/18 | 500 |
| Body | `text-sm` (padrão do `body`) | 14/20 | 400 |
| Section title | `text-base` | 16/24 | 600 |
| Subheading | `text-lg` | 18/26 | 600 |
| Page title | `text-display` | 28/36 | 600 |

Contrato de legibilidade: mensagens, dicas, credenciais, selos e contagens usam no mínimo 13px; `text-xs` é para metadado auxiliar.

### Espaçamento, raio, elevação, motion, camadas

- Espaço: múltiplos de 4px (`2 4 8 12 16 20 24 32 40 48 64`), via utilitários Tailwind; painéis `--space-panel` (20px / 16px no mobile), seções `--space-section` (24px).
- Raio: `rounded-xs` 2 · `sm` 8 · `md` 12 (controles, itens de navegação) · `lg` 14 · `xl` 18 (painéis, listas, diálogos, command palette) · `--radius-panel` 24 (painel do shell) · `full` somente indicadores circulares.
- Elevação: `--shadow-overlay` apenas em flutuantes. Overlay: `--overlay`, sem blur.
- Motion: `--duration-instant 75ms · fast 120 · normal 180 · moderate 240 · slow 320`, `--ease-standard`. Apenas cor, opacidade e transform. `prefers-reduced-motion` zera durações.
- Camadas: `--layer-header 20 · menu 50 · dialog 60`.
- Ícones: somente Lucide; 14/16px em linha, 20/24px raros; `aria-hidden` quando decorativos.

## 4. Componentes

| Componente | Variantes / tamanhos | Notas |
| --- | --- | --- |
| `Button` | `default` (acento), `outline`, `secondary`, `ghost`, `destructive` (tonal), `link` · `xs 24`, `sm 32`, `default 36`, `lg 40`, `icon*` | foco com anel de 2px + offset; mobile ≥ 44px |
| `Input`/`Select`/`Textarea` | 36px (44px mobile), borda `control-border`, foco com anel do acento, `aria-invalid` em vermelho | classe `field-control`; sempre com `Label` associado |
| `Badge` | `default`, `secondary`, `outline`, `success`, `warning`, `info`, `destructive` | raio 4px, 13px; use com parcimônia |
| `Card` | — | painel com borda, sem sombra; preferir `OperationForm`/lista |
| Controle segmentado | `.segmented`, `.pill-group`, `[role=tablist]` · nível 1 (item 36px, fonte 14px, moldura 14px) e `data-level="2"` (item 28px, fonte 13px, moldura 12px) | mesma moldura (`border`, fundo `surface-1`, padding 4px), item e estados nos três; a altura desce por nível, de cima para baixo: o controle principal da página é nível 1 e o que vem abaixo dele ou dentro de um resultado é nível 2. No mobile os dois têm item de 44px. Contagem opcional em `.count` |
| Campo compacto | `.field-control-compact` | 36px (44px mobile), só na linha de adição dentro de listas; os demais campos seguem 48px |
| `LookupForm` | rótulo + barra (ícone, campo, ação) + dica/filtros | consultas de um campo (SID, telefone, worker); barra de 56px com a ação dentro; sem painel |
| `RecentHistory` / `RecentHistoryItem` | tabela em painel (`.lookup-*`) | registro em mono, detalhe, data; linha clicável repete a consulta |
| `OperationForm` | corpo + faixa de ações | painel de até 1024px para formulários com vários campos ou escrita; ações sempre depois dos campos |
| Resultado de consulta | `.result-region`, `.result-stack`, `.result-section`, `.result-panel`, `.result-list`, `.kv-list` | bloco na página abaixo do painel de comando; seções empilhadas; pares rótulo/valor em `<dl class="kv-list">` dentro de um painel de borda única; sem cards aninhados nem rolagem interna; JSON com quebra de linha |
| Lista + detalhe | `.master-detail`, `.master-list`, `.master-item` | itens à esquerda (21rem) e detalhe à direita a partir de 1024px; abaixo disso empilha; item atual com `aria-current` e fundo `surface-2` |
| Diretório | `.directory-*` | filtros em pílula, busca e lista em painel |
| Sheet / AlertDialog / Dropdown / Tooltip | — | superfície `popover`, borda `border-strong`, sombra de overlay |

Estados: hover (`surface-2`), foco visível (anel `ring`), ativo (`translateY(1px)` em botões), selecionado (`surface-2` + peso 500, ou `primary-soft` em opções), desabilitado (opacidade 0,55, cursor bloqueado), erro (`destructive` + mensagem associada), carregando (skeletons com a mesma geometria).

Novos componentes: procurar antes em `components/` e `components/ui/`; só abstrair com ≥ 3 usos (regra do `AGENTS.md`).

## 5. Layout

**Anatomia de página (igual em todas as telas):** `PageHeader` → seletor de modo opcional (`.segmented`) → um único **painel de comando** → resultados (`ResultRegion`) → listas auxiliares (`RecentHistory`). O painel de comando é `LookupForm` (um campo: SID, telefone, worker) ou `OperationForm` (vários campos, escrita, ou ação sem campos, como listar Senders); ambos ocupam a largura do conteúdo e deixam 32px (`--space-section`) até o próximo bloco. **Regras visuais compartilhadas:** (1) todo campo e toda barra de busca têm 48px, raio 14px, borda `control-border` e fundo `surface-1`; (2) formulários não têm card: campos e ações ficam direto sobre a página, com a ação principal à direita; (3) o painel (borda `border`, raio 18px, fundo `surface-1`) é reservado a listas, tabelas, estados vazios e linhas de ação sem campos (`.action-row`); (4) um único seletor de modo/filtro (`.segmented`, `.pill-group`) com item ativo em `surface-2`; (5) dicas e erros de campo usam `helper-text` (13px). Listas (ferramentas, consultas recentes, ambientes, contatos, variáveis) são um painel de borda única com linhas separadas por divisor, nunca uma pilha de cards.


| Elemento | Medida |
| --- | --- |
| Shell | painel de conteúdo flutuante (raio 24px, borda `border`, 12px de margem) sobre o canvas; rola internamente no desktop |
| Sidebar | 240px (`--sidebar-width`), recolhida 52px; seções rotuladas sempre visíveis, item ativo em pílula; abaixo de 768px vira Dialog de 288px |
| Header | 52px, borda inferior, dentro do painel; breadcrumb à esquerda, busca (⌘/Ctrl+K), ambiente e tema à direita |
| Conteúdo | padding 24px (16px mobile); sem largura máx., na mesma margem lateral do header (formulários 1024px, alinhados à esquerda) |
| Formulário | `OperationForm` máx. 1024px, grade de 2 colunas a partir de 768px; `LookupForm` ocupa a largura do conteúdo |
| Linha de lista | 64px com tile de ícone neutro de 36px; controles padrão 36px |

Atalhos: `Ctrl/Cmd+K` busca, `Ctrl/Cmd+B` recolher navegação, `D` alterna tema fora de campos.

## 6. Tema

`next-themes`, atributo `class` (`.dark`), `defaultTheme="system"`, chave `switchboard:theme` (preferência anterior preservada), `suppressHydrationWarning` no `<html>` e `disableTransitionOnChange` para evitar flash. `color-scheme` é definido por tema para controles nativos. O escuro não é inversão: o canvas (`#1C1D20`) é mais claro que o painel (`#101012`), e as superfícies sobem em luminosidade dentro do painel (`#17181B` → `#212226`) e o acento clareia para manter contraste.

## 7. Acessibilidade e validação

Meta WCAG 2.2 AA, **sem declaração de conformidade integral**.

**Garantido e testado:** contraste (texto 4,5:1; bordas de controle e foco 3:1, nos dois temas, incluindo texto sobre fundos suaves) por `tests/color-contrast.test.mjs`; foco visível; skip link; `aria-pressed`, `aria-current`, `aria-expanded`; alvos ≥ 44px no mobile. Na migração visual (2026-12-02), axe-core (`wcag2a/aa`, `wcag21aa`, `wcag22aa`, `best-practice`) não apontou violações nas 12 rotas × claro/escuro (1440px, estado inicial) e não houve overflow horizontal em 360, 390, 768, 1024, 1280, 1440 e 1920px.

**Limitações conhecidas:**

- axe cobriu só o estado inicial: não cobre sheets abertas, confirmações, resultados, menus nem o drawer mobile.
- Navegação por teclado, leitor de tela e zoom 200% são verificações manuais, ainda não feitas de forma sistemática.
- Telas de resultado foram inspecionadas com respostas Twilio simuladas, em claro e escuro a 1440px e em claro a 390px, mas sem axe-core, teclado, leitor de tela nem 360/768px.
- Core Web Vitals e tamanho de bundle não foram medidos.
- `tests/redesign-browser.mjs` e `tests/redesign-preview.mjs` (Playwright externo) podem asserir o visual anterior; veja [`testes.md`](testes.md).

## 8. Regras de evolução

1. Verifique componentes e tokens existentes antes de criar.
2. Use tokens semânticos; nunca hex ou `oklch()` literal em componente.
3. Toda string visível em `lib/strings.ts` (pt-BR).
4. Documente a nova variante aqui e, se for decisão arquitetural, acrescente-a em “Decisões”.
5. Rode `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` e confirme os dois temas e 360/768/1440px.
6. Regras de visibilidade responsivas que disputam com utilities do Tailwind (por exemplo `display` em `Button`) ficam **fora** de `@layer`.

## 9. Critérios de qualidade

Alinhamento em grade de 4px; no máximo dois pesos tipográficos por tela; um único botão de acento por área de decisão; nenhum overflow horizontal de 360 a 1920px; nenhum texto abaixo de 4,5:1; estados vazio, carregando e erro presentes; nada comunicado só por cor.

## 10. Decisões

1. **Tokens em CSS, não em JS.** Tailwind 4 `@theme` + variáveis: sem runtime e com tema escuro por classe.
2. **Aliases shadcn preservados.** `background`, `card`, `muted`, `accent`, `primary`… continuam existindo, mapeados aos semânticos; evita tocar centenas de classes e mantém compatibilidade com os primitives. `primary` é o acento da marca.
3. **Sem `src/design-system/`.** O projeto não usa `src/` e `components/ui` já é a camada de primitives.
4. **Documentação única.** Fundamentos, tokens, componentes, layout, tema e acessibilidade ficam neste arquivo para evitar documentação paralela divergente; registros de auditoria e matriz de migração foram descartados por serem fotografias datadas.
5. **Geist via `next/font/google`.** Autohospedada no build, sem pacote novo; Outfit e Manrope foram removidas.
6. **Hex nos primitivos, não OKLCH.** A paleta de partida é hex e os testes calculam contraste direto sobre ela; as misturas `*-soft` usam sRGB para o teste reproduzir o valor exato.
7. **Cores ajustadas após medição.** `warning`, `success` e `destructive` claros escurecidos; `foreground-tertiary` claro `#6A6A73`; `control-border` novo (3:1) em vez de reaproveitar `border-strong` em campos.
8. **Regras de visibilidade responsiva fora de `@layer`.** `.desktop-sidebar-trigger` precisa vencer o `inline-flex` do `Button` (camada `utilities`).
9. **Segmented sem componente React.** Dois usos idênticos, abaixo da regra de três: classe `.segmented`.
10. **JSON em tokens do tema.** Antes era um bloco escuro fixo mesmo no tema claro.
11. **Teste de contraste sobre os tokens reais.** Valida texto sobre fundos suaves e 3:1 para controles e foco.
