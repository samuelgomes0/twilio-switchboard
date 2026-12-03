# Arquitetura

Organização por domínio, com handlers HTTP finos e regras Twilio fora da camada de transporte. As regras de contribuição (boundaries, convenções, validação) estão em [`AGENTS.md`](../AGENTS.md); esta página descreve como o sistema é e por quê.

## Estrutura e fluxo

```text
app/
  (pages)/                 páginas (URLs em português)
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

## Decisões arquiteturais

- Credenciais pertencem ao navegador e à requisição, não à configuração do servidor.
- O backend Next.js existe como fronteira para o SDK Twilio; o navegador nunca importa o SDK diretamente.
- SSE fornece progresso para lotes sem introduzir fila, banco ou infraestrutura de jobs.
- A organização por domínio mantém regras Twilio próximas de seus tipos e componentes.
- URLs de página em português (nomes de produto Twilio ficam em inglês); URLs e endpoints antigos foram removidos sem alias e retornam 404 (`lib/route-migrations.mjs`).
- Abstrações compartilhadas são usadas apenas para contratos transversais comprovados, como storage, SSE, validação e feedback.
