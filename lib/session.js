import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
export const origin='https://simad.sominvo.com';
export const flow='__Host-simad-login', session='__Host-simad';
export const now=()=>Math.floor(Date.now()/1000);
export const random=()=>randomBytes(32).toString('base64url');
export const sha=s=>createHash('sha256').update(s).digest('base64url');
export const ready=()=>!!(process.env.OPENAI_CLIENT_ID?.trim() &&
    process.env.SIMAD_SESSION_SECRET?.length>=32 && process.env.SUPABASE_SECRET_KEY?.startsWith('sb_secret_'));
function sign(name,value){
    return createHmac('sha256',process.env.SIMAD_SESSION_SECRET).update(name+'.'+value).digest('base64url');
}
export function cookie(name,data,ttl){
    const value=Buffer.from(JSON.stringify({...data,exp:now()+ttl})).toString('base64url');
    return name+'='+(ttl?value+'.'+sign(name,value):'')+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+ttl;
}
export function read(req,name=session){
    if(!ready())return null;
    const raw=req.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(name+'='));
    if(!raw)return null;
    const [value,mac,...rest]=raw.slice(name.length+1).split('.');
    if(rest.length||!mac||!value)return null;
    const expected=Buffer.from(sign(name,value));
    if(Buffer.byteLength(mac)!==expected.length||!timingSafeEqual(Buffer.from(mac),expected))return null;
    try{
        const data=JSON.parse(Buffer.from(value,'base64url'));
        return data.exp>now()?data:null;
    }catch{return null}
}
