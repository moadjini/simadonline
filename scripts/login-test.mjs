import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import auth from '../api/auth.js';
import {origin,session,flow,now,read,sha} from '../lib/session.js';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const key={...publicKey.export({format:'jwk'}),kid:'test'};
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const fakeEmail='test@example.invalid',client='oaiapp_test';
const oldFetch=globalThis.fetch;
const saved={...process.env};
const send=(path,cookie='',init={})=>auth.fetch(new Request(origin+'/api/auth'+path,{headers:{cookie},...init}));
const part=(res,name)=>res.headers.getSetCookie().find(item=>item.startsWith(name+'=')).split(';')[0];
const to=res=>res.headers.get('location');
let claims,challenge,created=0,requests=0,identity,wrongSignature=false;
try{
    delete process.env.OPENAI_CLIENT_ID;
    assert.equal(to(await send('?start')),'/?error=setup');
    Object.assign(process.env,{OPENAI_CLIENT_ID:client,SIMAD_SESSION_SECRET:'t'.repeat(45),SUPABASE_SECRET_KEY:'sb_secret_test',OPENAI_CLIENT_SECRET:'test-only'});
    globalThis.fetch=async(path,init)=>{
        requests++;
        const u=new URL(path);
        if(u.hostname==='auth.openai.com'){
            if(u.pathname==='/.well-known/jwks.json')return Response.json({keys:[key]});
            assert.equal(u.pathname,'/api/accounts/oauth/token');
            assert.equal(init.body.get('redirect_uri'),origin+'/api/auth');
            assert.equal(init.body.get('client_secret'),null);
            assert.match(init.headers.Authorization,/^Basic /);
            assert.equal(sha(init.body.get('code_verifier')),challenge);
            const raw=encode({kid:'test',alg:'RS256'})+'.'+encode(claims);
            return Response.json({id_token:raw+'.'+sign('RSA-SHA256',Buffer.from(wrongSignature?raw+'x':raw),privateKey).toString('base64url')});
        }
        assert.equal(u.origin,'https://oogoaeyvhnlrplburbqz.supabase.co');
        assert.equal(init.headers.apikey,'sb_secret_test');
        if(u.pathname==='/rest/v1/profiles'){
            assert.equal(u.searchParams.get('email'),'eq.'+fakeEmail);
            return Response.json(created?[{id:'student',email:fakeEmail}]:[]);
        }
        if(u.pathname==='/auth/v1/admin/users/student')return Response.json(identity);
        assert.equal(u.pathname,'/auth/v1/admin/users');
        assert.equal(init.method,'POST');
        created++;
        const value=JSON.parse(init.body);
        assert.deepEqual(value.user_metadata,{display_name:'Example'});
        assert.equal(value.email,fakeEmail);
        identity={...value,email_confirmed_at:'2025-05-05',id:'student'};
        return Response.json(identity);
    };
    const start=await send('?start&next=https://example.org/');
    const provider=new URL(to(start));
    assert.equal(provider.origin,'https://auth.openai.com');
    const p=provider.searchParams;
    assert.equal(p.get('redirect_uri'),origin+'/api/auth');
    assert.equal(p.get('code_challenge_method'),'S256');
    challenge=p.get('code_challenge');
    const pending=part(start,flow);
    const callback='?code=example&state='+p.get('state');
    assert.equal(to(await send('?code=example&state=bad',pending)),'/?error=expired');
    assert.equal(to(await send(callback,pending+'bad')),'/?error=expired');
    assert.equal(requests,0);
    const valid={iss:provider.origin,sub:'test-subject',aud:client,iat:now(),exp:now()+300,nonce:p.get('nonce'),name:'Example',email:fakeEmail,email_verified:true,role:'admin'};
    for(const bad of [{aud:'other'},{azp:'other'},{exp:now()-1},{nonce:'bad'},{iss:'wrong'},{sub:''}]){
        claims={...valid,...bad};
        assert.equal(to(await send(callback,pending)),'/?error=identity');
    }
    claims={...valid,email_verified:false};
    assert.equal(to(await send(callback,pending)),'/?error=email');
    claims=valid;
    wrongSignature=true;
    assert.equal(to(await send(callback,pending)),'/?error=identity');
    assert.equal(created,0);
    wrongSignature=false;
    const success=await send(callback,pending);
    assert.equal(to(success),'/room.html?live');
    const verified=part(success,session);
    assert.match(success.headers.getSetCookie()[1],/HttpOnly; Secure; SameSite=Lax/);
    assert((await (await send('?status',verified)).json()).signedIn);
    assert(!(await (await send('?status',verified+'x')).json()).signedIn);
    assert(!JSON.stringify(read(new Request(origin,{headers:{cookie:verified}}))).includes(fakeEmail));
    assert.equal(to(await send(callback,pending)),'/room.html?live');
    assert.equal(created,1);
    claims={...valid,sub:'another-user'};
    assert.equal(to(await send(callback,pending)),'/?error=profile');
    const logout=await send('?logout',verified,{method:'POST',headers:{origin,cookie:verified}});
    assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);
    assert.equal((await send('?logout',verified,{method:'POST'})).status,403);
    const hosting=readFileSync('docs/hosting.js','utf8');
    for(const path of ['/room.html?guest','/room.html?live','/room.html?lite','/room.html?session=test','/dashboard.html','/guide.html']){
        const location=new URL(path,origin),window={};
        let target;location.replace=v=>target=v;
        runInNewContext(hosting,{window,location,fetch:async()=>Response.json({signedIn:false})});
        assert.equal(await window.campusAccess,null);
        assert(target.startsWith('/?next='));
    }
    console.log('PASS same-tab login, claims, signature, state, PKCE, one profile, account isolation, sign-out and guarded pages');
}finally{
    globalThis.fetch=oldFetch;
    for(const k of ['OPENAI_CLIENT_ID','OPENAI_CLIENT_SECRET','SIMAD_SESSION_SECRET','SUPABASE_SECRET_KEY']){
        if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k];
    }
}
