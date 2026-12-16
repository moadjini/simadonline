import {createPublicKey,verify} from 'node:crypto';
import {origin,sha,now} from './session.js';
const issuer='https://auth.openai.com';
const callback=origin+'/api/auth';
export function authorize({state,nonce,verifier}){
    const url=new URL('/api/accounts/authorize',issuer);
    url.search=new URLSearchParams({client_id:process.env.OPENAI_CLIENT_ID,redirect_uri:callback,
        response_type:'code',scope:'openid profile email',state,nonce,
        code_challenge:sha(verifier),code_challenge_method:'S256'});
    return url.href;
}
async function request(path,options){
    const res=await fetch(issuer+path,{...options,redirect:'error',signal:AbortSignal.timeout(7000)});
    if(!res.ok)throw Error('OpenAI unavailable');
    return res.json();
}
export async function identify(code,{verifier,nonce}){
    const client=process.env.OPENAI_CLIENT_ID, secret=process.env.OPENAI_CLIENT_SECRET;
    const headers={'Content-Type':'application/x-www-form-urlencoded',Accept:'application/json'};
    if(secret)headers.Authorization='Basic '+Buffer.from(client+':'+secret).toString('base64');
    const body=new URLSearchParams({grant_type:'authorization_code',code,client_id:client,
        redirect_uri:callback,code_verifier:verifier});
    const {id_token:token}=await request('/api/accounts/oauth/token',{method:'POST',headers,body});
    if(typeof token!=='string'||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))throw Error('Invalid ID token');
    const [h,p,s]=token.split('.');
    const decode=value=>JSON.parse(Buffer.from(value,'base64url'));
    const header=decode(h);
    if(header.alg!=='RS256'||typeof header.kid!=='string'||!header.kid||header.crit)throw Error('Unexpected signing method');
    // Only fetch keys from the pinned issuer. Ignore token-supplied key URLs.
    const {keys}=await request('/.well-known/jwks.json');
    const jwk=keys.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
    if(!jwk||!verify('RSA-SHA256',Buffer.from(h+'.'+p),createPublicKey({key:jwk,format:'jwk'}),Buffer.from(s,'base64url')))
        throw Error('Invalid signature');
    const c=decode(p),aud=[].concat(c.aud),time=now();
    if(c.iss!==issuer||!aud.includes(client)||((aud.length>1||'azp' in c)&&c.azp!==client)||
       typeof c.sub!=='string'||!c.sub.trim()||!nonce||c.nonce!==nonce||
       !Number.isSafeInteger(c.exp)||c.exp<=time||!Number.isSafeInteger(c.iat)||c.iat>time+30||c.iat<time-630||
       ('nbf' in c&&(!Number.isSafeInteger(c.nbf)||c.nbf>time+30)))throw Error('Invalid claims');
    const email=typeof c.email==='string'?c.email.toLowerCase().trim():'';
    if(c.email_verified!==true||!/^\S+@[^\s@]+$/.test(email)||email.length>254)throw Error('email');
    return {subject:sha(JSON.stringify([issuer,client,c.sub])),email,
        name:typeof c.name==='string'&&c.name.trim()?c.name.trim().slice(0,64):'Student'};
}
