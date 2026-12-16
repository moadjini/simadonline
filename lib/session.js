import {createHash} from 'node:crypto';
import '../docs/config.js';
import '../docs/google-session.js';
export const sha=value=>createHash('sha256').update(value).digest('base64url');
const verified=new Map();
// A player polls several times per second. Cache only a token digest and
// verified ID for at most 30 seconds, never past the access token's expiry.
export async function read(req){
    const token=/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i.exec(req.headers.get('Authorization')||'')?.[1];
    if(!token||token.length>16000)return null;
    const key=sha(token);
    const hit=verified.get(key);
    if(hit?.until>Date.now())return hit;
    const res=await fetch(campusConfig.url+'/auth/v1/user',{
        headers:{apikey:campusConfig.key,Authorization:'Bearer '+token},
        redirect:'error',cache:'no-store',signal:AbortSignal.timeout(5000)
    });
    if([400,401,403].includes(res.status))return null;
    if(!res.ok)throw Error('Authentication unavailable');
    const user=await res.json();
    const exp=googleSession(token,user);
    if(!exp)return null;
    const value={account:user.id,until:Math.min(exp,Date.now()+30000)};
    if(verified.size>=512)verified.delete(verified.keys().next().value);
    verified.set(key,value);
    return value;
}
