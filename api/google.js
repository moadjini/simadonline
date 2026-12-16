// Google Identity Services submits a cross-site form to the registered origin.
// The tab that started sign-in holds the nonce. Supabase verifies the Google
// signature, audience and nonce there before issuing any campus session.
import {randomBytes,timingSafeEqual} from 'node:crypto';

const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'};
const retry=()=>new Response(null,{status:303,headers:{...headers,Location:'/?google=retry'}});
export default {async fetch(request){
    if(request.method!=='POST')return new Response('POST required',{status:405,headers});
    if(new URL(request.url).origin!=='https://simad.sominvo.com')return new Response('Wrong host',{status:403,headers});
    if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/x-www-form-urlencoded')||
        Number(request.headers.get('content-length'))>24576)return retry();
    const raw=await request.text();
    if(raw.length>24576)return retry();
    const params=new URLSearchParams(raw);
    const cookies=(request.headers.get('cookie')||'').split(/;\s*/).filter(s=>s.startsWith('g_csrf_token='));
    if(cookies.length!==1||params.getAll('g_csrf_token').length!==1||params.getAll('credential').length!==1)return retry();
    const body=Buffer.from(params.get('g_csrf_token'));
    const cookie=Buffer.from(cookies[0].slice('g_csrf_token='.length));
    if(!body.length||body.length!==cookie.length||!timingSafeEqual(body,cookie))return retry();
    const token=params.get('credential');
    if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token))return retry();
    const nonce=randomBytes(18).toString('base64');
    // No token in the URL, referrer, server state or persistent storage.
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<title>Signing in · SIMAD Online</title><p>Signing in to SIMAD Online…</p>
<script nonce="${nonce}">
try {
    sessionStorage.setItem('simad-google-token',${JSON.stringify(token)});
    location.replace('/?google=return');
} catch { location.replace('/?google=retry'); }
</script></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-"+nonce+"'"}});
}};
