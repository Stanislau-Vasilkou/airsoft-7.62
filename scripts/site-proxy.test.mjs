import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import proxy from '../netlify/functions/site-proxy.mjs'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
})

test('proxies paths and query strings without forwarding credentials', async () => {
  globalThis.fetch = async (target, options) => {
    assert.equal(target.href, 'https://7-62.ru/category/example/?page=2')
    assert.equal(options.method, 'GET')
    assert.equal(options.redirect, 'manual')
    assert.equal(options.headers.Cookie, undefined)
    assert.equal(options.headers.Authorization, undefined)
    return new Response('<html>catalog</html>', {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': 'session=upstream',
      },
    })
  }

  const result = await proxy(
    new Request('https://app.example/site-proxy/category/example/?page=2', {
      headers: { Cookie: 'session=local', Authorization: 'Bearer token' },
    }),
  )
  assert.equal(await result.text(), '<html>catalog</html>')
  assert.equal(result.headers.get('set-cookie'), null)
  assert.equal(
    result.headers.get('content-security-policy'),
    "default-src 'none'; sandbox",
  )
})

test('only allows read requests and redirects within the fixed upstream', async () => {
  const denied = await proxy(
    new Request('https://app.example/site-proxy/', { method: 'POST' }),
  )
  assert.equal(denied.status, 405)

  globalThis.fetch = async () =>
    new Response(null, {
      status: 302,
      headers: { Location: '/category/example/?page=2' },
    })
  const redirect = await proxy(new Request('https://app.example/site-proxy/'))
  assert.equal(
    redirect.headers.get('location'),
    '/site-proxy/category/example/?page=2',
  )

  globalThis.fetch = async () =>
    new Response(null, {
      status: 302,
      headers: { Location: 'https://example.com/' },
    })
  const rejected = await proxy(new Request('https://app.example/site-proxy/'))
  assert.equal(rejected.status, 502)
})
