# Documentação

Índice da documentação do Switchboard. O [`README.md`](../README.md) da raiz cobre visão geral, instalação, comandos, rotas e limitações; `AGENTS.md` e `CLAUDE.md` ficam na raiz porque ferramentas de agentes os procuram ali.

| Documento | Quando consultar |
| --- | --- |
| [`arquitetura.md`](arquitetura.md) | entender camadas, fluxo de requisição, credenciais, persistência no navegador e decisões |
| [`contratos-funcionais.md`](contratos-funcionais.md) | alterar uma API, limite ou regra de negócio (SSE, TaskRouter, encerramento por fila, escritas destrutivas) |
| [`interface.md`](interface.md) | alterar navegação, formulários, resultados de consulta, sheets de operação ou fluxos de confirmação |
| [`design-system.md`](design-system.md) | qualquer mudança visual: tokens, componentes, layout, tema, acessibilidade |
| [`testes.md`](testes.md) | rodar a suíte, os scripts de browser ou validar uma mudança |
| [`../AGENTS.md`](../AGENTS.md) | regras de contribuição para agentes de IA |

## Manutenção

- Cada assunto tem um único documento; não crie documentação paralela de fases, auditorias, redesigns ou migrações.
- Código e testes prevalecem sobre a documentação: ao encontrar divergência, corrija o documento no mesmo trabalho.
- Mudou comportamento ou contrato de API → `contratos-funcionais.md`. Mudou UX → `interface.md`. Mudou visual → `design-system.md`. Mudou regra de contribuição → `AGENTS.md`. Mudou comando, rota canônica ou limitação → `README.md`.
- Escreva em pt-BR e prefira valores que o código ou os testes verificam a medidas repetidas à mão.
