// Links that open something by themselves (password reset, a student's card, a gate pass) must not reach the error log.
const PATHS = /(\/(?:student\/verify|app\/gate|gate|app\/checkin|checkin|c)\/)[^/?#\s"']+/gi
const QUERY = /([?&#](?:token|code|ticket|key|access_token|email|phone)=)[^&#\s"']+/gi

export const redactUrl = (text) => (typeof text === 'string' ? text.replace(PATHS, '$1[hidden]').replace(QUERY, '$1[hidden]') : text)

/** Hides secrets in every address an error report carries: the page, its referrer and the steps that led to it. */
export function redactEvent(event) {
  const { request, breadcrumbs } = event
  if (request) {
    request.url = redactUrl(request.url)
    delete request.query_string
    if (request.headers?.Referer) request.headers.Referer = redactUrl(request.headers.Referer)
  }
  breadcrumbs?.forEach(redactBreadcrumb)
  if (event.transaction) event.transaction = redactUrl(event.transaction)
  return event
}

export function redactBreadcrumb(crumb) {
  const { data } = crumb
  if (data) for (const key of ['url', 'from', 'to']) if (data[key]) data[key] = redactUrl(data[key])
  if (crumb.message) crumb.message = redactUrl(crumb.message)
  return crumb
}
