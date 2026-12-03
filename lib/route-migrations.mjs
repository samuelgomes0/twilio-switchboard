// Raízes de área: não têm página própria e levam à Visão geral filtrada.
export const AREA_REDIRECTS = {
  "/conversations": "/?area=conversations",
  "/taskrouter": "/?area=taskrouter",
  "/numbers": "/?area=numbers",
}

// Páginas removidas ou renomeadas: não existe alias nem redirect, a resposta é 404.
export const REMOVED_PAGE_ROUTES = [
  "/conversations/consult",
  "/conversations/consult-by-sid",
  "/conversations/fetch",
  "/conversations/history",
  "/conversations/fetch-by-participant",
  "/conversations/search-by-number",
  "/conversations/close",
  "/conversations/close-by-number",
  "/taskrouter/workers",
  "/taskrouter/manage-workers",
  "/taskrouter/search-tasks",
  "/taskrouter/search-tasks-by-sid-or-number",
  "/taskrouter/fetch-task",
  "/taskrouter/fetch-worker",
  "/taskrouter/assign-workers",
  "/taskrouter/update-worker-feature",
  "/taskrouter/close-tasks-by-queue",
  "/numbers/list",
  "/numbers/list-messaging-numbers",
  "/settings",
  "/settings/environments",
  "/settings/contacts",
  "/settings/variables",
  "/settings/manage-environments",
  "/settings/manage-contacts",
  "/settings/manage-variables",
  // nomes anteriores à adoção do rótulo do menu como URL
  "/conversations/consultar-por-sid",
  "/conversations/buscar-por-numero",
  "/taskrouter/buscar-tasks-por-sid-ou-numero",
  "/numbers/listar-senders-whatsapp",
  "/configuracoes/gerenciar-ambientes",
  "/configuracoes/gerenciar-contatos",
  "/configuracoes/gerenciar-variaveis",
  // páginas unificadas em /configuracoes (abas)
  "/configuracoes/ambientes-twilio",
  "/configuracoes/contatos-salvos",
  "/configuracoes/valores-de-autocomplete",
]

// Endpoints de API removidos: não existe alias nem redirect, a resposta é 404.
export const REMOVED_API_ROUTES = [
  "/api/environments/verify",
  "/api/conversations/close",
  "/api/conversations/close-single",
  "/api/conversations/fetch",
  "/api/conversations/history",
  "/api/conversations/fetch-by-participant",
  "/api/numbers/list",
  "/api/taskrouter/update-worker-feature",
  "/api/taskrouter/assign-workers",
  "/api/taskrouter/fetch-task",
  "/api/taskrouter/search-tasks",
  "/api/taskrouter/fetch-worker",
]
