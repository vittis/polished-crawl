// Only for the standalone Pages demo. Missing engine files are not app routes.
export default {
  async fetch(request, env) {
    const asset = await env.ASSETS.fetch(request)
    if (new URL(request.url).pathname.startsWith('/engine/') &&
        (asset.status === 404 || asset.headers.get('Content-Type')?.startsWith('text/html'))) {
      return new Response(null, { status: 404 })
    }
    return asset
  },
}
