export const dynamic = 'force-dynamic'

// Healthcheck do compose: não depende da api.
export function GET(): Response {
  return new Response('ok', {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
