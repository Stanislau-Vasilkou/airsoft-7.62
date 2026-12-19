const upstreamOrigin = 'https://7-62.ru'
const proxyPrefix = '/site-proxy'

export default async (request) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD' },
    })
  }

  const url = new URL(request.url)
  const target = new URL(upstreamOrigin)
  target.pathname = url.pathname.slice(proxyPrefix.length) || '/'
  target.search = url.search

  try {
    const response = await fetch(target, {
      method: request.method,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000),
      headers: { Accept: 'text/html,application/xhtml+xml' },
    })
    const headers = new Headers({
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; img-src https: data:; style-src https: 'unsafe-inline'; font-src https: data:; frame-ancestors 'self'; sandbox allow-same-origin",
      'X-Content-Type-Options': 'nosniff',
    })
    const contentType = response.headers.get('content-type')
    if (contentType) {
      headers.set('Content-Type', contentType)
    }

    const location = response.headers.get('location')
    if (location && response.status >= 300 && response.status < 400) {
      const redirect = new URL(location, target)
      if (redirect.origin !== upstreamOrigin) {
        console.error('Upstream redirected to a different origin')
        return new Response('Invalid upstream redirect', { status: 502 })
      }
      headers.set(
        'Location',
        `${proxyPrefix}${redirect.pathname}${redirect.search}${redirect.hash}`,
      )
    }

    return new Response(response.body, {
      status: response.status,
      headers,
    })
  } catch (error) {
    console.error('Upstream request failed', error)
    return new Response('Upstream request failed', { status: 502 })
  }
}

export const config = {
  path: ['/site-proxy', '/site-proxy/*'],
}
