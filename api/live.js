// Vercel serves the campus UI. Only public multiplayer posts cross origins.
// Do not forward cookies, account identity, authorization or client host headers.
const endpoint = 'https://simad-online.muad-mohamed-4473.chatgpt.site/live';
const noStore = { 'Cache-Control': 'no-store' };
const fail = (status, error) => Response.json({ error }, { status, headers: noStore });

export default {
    async fetch(request) {
        if (request.method !== 'POST') return fail(405, 'POST required.');
        const site = request.headers.get('sec-fetch-site');
        if (site && site !== 'same-origin') return fail(403, 'Use the campus link.');
        const visit = request.headers.get('x-visit');
        if (!/^[a-f0-9-]{36}$/.test(visit || '')) return fail(401, 'Invalid visit.');
        const url = new URL(endpoint);
        const page = new URL(request.url).searchParams.get('page');
        if (page !== null) {
            if (!/^[a-f0-9-]{36}\.jpg$/.test(page)) return fail(400, 'Invalid slide filename.');
            url.searchParams.set('page', page);
        }
        const image = page !== null && request.headers.get('content-type') === 'image/jpeg';
        const limit = image ? 1500000 : 192000;
        if (Number(request.headers.get('content-length')) > limit) return fail(413, 'Upload too large.');
        try {
            const body = await request.arrayBuffer();
            if (body.byteLength > limit) return fail(413, 'Upload too large.');
            const result = await fetch(url, {
                method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(8000),
                headers: { 'X-Visit': visit, 'Content-Type': image ? 'image/jpeg' : 'application/json' }
            });
            const type = result.headers.get('content-type')?.split(';')[0];
            if (type !== 'application/json' && !(page && type === 'image/jpeg')) {
                return fail(502, 'Unexpected campus response. Please retry.');
            }
            return new Response(result.body, {
                status: result.status, headers: { ...noStore, 'Content-Type': type }
            });
        } catch {
            return fail(502, 'The campus server could not be reached. Please retry.');
        }
    }
};
