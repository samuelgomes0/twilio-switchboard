# Auditoria inicial (2026-12-02)

## Stack e arquitetura

Next.js 16.4.6 (App Router, Turbopack em dev), React 19.2, TypeScript estrito, Tailwind CSS 4.2, Radix UI (pacote `radix-ui`), shadcn (`radix-maia`, base zinc), Lucide, `next-themes`, `twilio`. Persistência só em `localStorage`. Sem banco, sem autenticação própria. Regras operacionais: `AGENTS.md`; comportamento: `README.md`.

Estrutura: `app/(pages)` (14 páginas canônicas + redirects), `app/api` (Route Handlers POST), `features/<domínio>/{components,lib,types.ts,tools.ts}`, `components/` (shell, formulários, `ui/` com 12 primitives), `lib/` (contratos transversais), `tests/` (Node test runner).

## Estado do repositório na partida

Branch `develop`, 54 arquivos modificados e 20 não rastreados de um redesign anterior ainda não commitado (sheets de operação/resultado, “Encerrar tasks por fila”, seletor de workspace). **Foram preservados**; este trabalho foi aplicado por cima. Nenhum commit foi feito.

Baseline: `npm run typecheck`, `npm run lint` e `npm test` (201 testes) passavam.

## Achados

| Área | Achado |
| --- | --- |
| Estilo | ~1.100 linhas de CSS semântico em um único `globals.css` (shell, formulários, diretório, comando) misturado a tokens; sem separação por camada |
| Tokens | paleta azul OKLCH herdada de outro produto (Wynston); tokens `info` indigo e `primary` azul competindo; `--font-title` Manrope + Outfit + Geist Mono (três famílias) |
| Tipografia | corpo Outfit, títulos Manrope uppercase na marca; escala só por utilitários |
| Forma | raios de até 24–32px (`rounded-4xl`, `rounded-2xl`, `rounded-3xl`), pills em botões, badges e busca; cartões `rounded-2xl` com `ring` |
| Elevação | `backdrop-blur` e overlay `bg-black/80` em diálogos e sheets; sombras `shadow-md/xl` |
| Densidade | header 64px, sidebar 256px, padding 40px, linhas de 59px+ no diretório com zebra e pills de área |
| Duplicação | segmented control copiado à mão em dois formulários; estilos de cartão repetidos em 5 componentes |
| Teste acoplado | `tests/color-contrast.test.mjs` comparava o CSS a `design-system-rotas-autenticadas.md`, spec de outro projeto |
| Acessibilidade | axe-core: contraste insuficiente em badges suaves após a troca de paleta (corrigido); `role="status"` em `<footer>` |
| README | declarava paleta, fontes, medidas e contêiner de 1280px já obsoletos |
| Dependências | nenhuma biblioteca de UI redundante; `shadcn` CLI em devDependencies; `tw-animate-css` em uso |
| Fora do escopo | `design-system-rotas-autenticadas.md` descreve outro produto; não removido sem autorização |

## Baseline visual

42 capturas (14 rotas × claro 1440, escuro 1440, claro 390) feitas antes das mudanças contra o servidor de desenvolvimento do projeto, com ambiente simulado em `localStorage` e sem chamadas reais à Twilio. Ficaram no diretório temporário da sessão (não versionadas).
