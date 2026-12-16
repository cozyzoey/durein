export function redirectResponse(location: URL, status = 302) {
  return new Response(null, { status, headers: { Location: location.toString() } })
}
