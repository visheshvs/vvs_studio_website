// The dev server is reachable from the local network, so the Designer's API
// only answers requests made from this Mac's own browser.
export function refuseOutsiders(request: Request): Response | null {
  const host = request.headers.get('host') ?? '';
  const origin = request.headers.get('origin');
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
  const sameOrigin = !origin || origin === `http://${host}`;
  const site = request.headers.get('sec-fetch-site');
  if (local && sameOrigin && site !== 'cross-site') return null;
  return new Response('Only available on this Mac', { status: 403 });
}
