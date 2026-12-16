import {read,sha} from '../lib/session.js';
// The SIMAD worker independently verifies join and moderation against Supabase.
// No credentials on polling, media, chat, or signalling. Never follow redirects.
const endpoint = 'https://simad-online.muad-mohamed-4473.chatgpt.site/live';
const noStore = { 'Cache-Control': 'no-store' };
const fail = (status, error) => Response.json({ error }, { status, headers: noStore });

export default {
    async fetch(request) {
        if (request.method !== 'POST') return fail(405, 'POST required.');
        const site = request.headers.get('sec-fetch-site');
        if (site && site !== 'same-origin') return fail(403, 'Use the campus link.');
        let player;
        try{player=await read(request)}
        catch{return fail(503,'Cannot check your account. Please retry.')}
        if(!player)return fail(401,'Sign in with Google first.');
        const visit = request.headers.get('x-visit');
        if (!/^[a-f0-9-]{36}$/.test(visit || '')) return fail(401, 'Invalid visit.');
        // Namespace the per-tab secret by the authenticated account. Neither
        // the Supabase token nor any profile information leaves this domain.
        const hash=Buffer.from(sha(JSON.stringify([player.account,visit])),'base64url').toString('hex');
        const tab=[hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20,32)].join('-');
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
            const relayHeaders={'X-Visit':tab,'Content-Type':image?'image/jpeg':'application/json'};
            if(page===null){
                let op;
                try{op=JSON.parse(new TextDecoder().decode(body)).op}catch{return fail(400,'Invalid request.')}
                if(['join','lockSeat','unlockSeat','unlockAll','restrict','restore','inviteKiss','manage'].includes(op)){
                    relayHeaders.Authorization=request.headers.get('Authorization');
                }
            }
            const result = await fetch(url, {
                method: 'POST', body, redirect: 'error', signal: AbortSignal.timeout(8000),
                headers:relayHeaders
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
