export const PAGE_ROUTES = {
  "/conversations": "/?area=conversations",
  "/taskrouter": "/?area=taskrouter",
  "/numbers": "/?area=numbers",

  "/conversations/consult": "/conversations/consult-by-sid",
  "/conversations/fetch-by-participant": "/conversations/search-by-number",
  "/conversations/close": "/conversations/close-by-number",
  "/taskrouter/workers": "/taskrouter/manage-workers",
  "/taskrouter/search-tasks": "/taskrouter/search-tasks-by-sid-or-number",
  "/numbers/list": "/numbers/list-messaging-numbers",
  "/settings/environments": "/settings/manage-environments",
  "/settings/contacts": "/settings/manage-contacts",
  "/settings/variables": "/settings/manage-variables",
  "/conversations/fetch": "/conversations/consult-by-sid?tab=details",
  "/conversations/history": "/conversations/consult-by-sid?tab=messages",
  "/taskrouter/fetch-task": "/taskrouter/search-tasks-by-sid-or-number",
  "/taskrouter/fetch-worker": "/taskrouter/manage-workers?tab=details",
  "/taskrouter/assign-workers": "/taskrouter/manage-workers?tab=skills",
  "/taskrouter/update-worker-feature":
    "/taskrouter/manage-workers?tab=features",
}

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
