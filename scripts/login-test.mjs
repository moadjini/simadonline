import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {read} from '../lib/session.js';
import google from '../api/google.js';
import {createHash} from 'node:crypto';

const origin='https://simad.sominvo.com';
const hosted=readFileSync('docs/hosting.js','utf8');
const gate=readFileSync('docs/google-session.js','utf8');
const page=readFileSync('docs/index.html','utf8');
assert.match(page,/Continue with Google/);
for(const file of ['login.html','index.html','signin.js','hosting.js','account.js','dashboard.html','backend.js'])
    assert.doesNotMatch(readFileSync('docs/'+file,'utf8'),/type="password"|signInWithPassword|signUp\(|resetPasswordForEmail|\.chatgpt\.site|_blank/i);
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const expiry=Math.floor(Date.now()/1000)+3600;
const token=(method='oauth',overrides={})=>'header.'+encode({
    iss:campusConfig.url+'/auth/v1',aud:'authenticated',sub:'student',exp:expiry,
    amr:[{method}],...overrides
})+'.example';
const valid={id:'student',identities:[{provider:'email'},{provider:'google'}],user_metadata:{full_name:'Amina'},
    created_at:new Date().toISOString(),last_sign_in_at:new Date().toISOString()};
const attempt=access=>read(new Request(origin+'/live',{headers:{Authorization:'Bearer '+access}}));
const previous=globalThis.fetch;
try{
    let user=valid,hits=0;
    globalThis.fetch=async(url,init)=>{
        hits++;
        assert.equal(url,campusConfig.url+'/auth/v1/user');
        assert.equal(init.headers.apikey,campusConfig.key);
        assert.equal(init.redirect,'error');
        return Response.json(user,{status:user?200:401});
    };
    assert.equal(await attempt(token('password')),null);
    assert.equal(await attempt(token('oauth',{exp:0})),null);
    assert.equal(await attempt(token('oauth',{sub:'other'})),null);
    assert.equal(await attempt(token('oauth',{iss:'https://wrong.invalid'})),null);
    user={...valid,identities:[{provider:'email'}]};
    assert.equal(await attempt(token()),null);
    user=null;
    assert.equal(await attempt(token()),null);
    user=valid;
    const verified=await attempt(token());
    assert.equal(verified.account,'student');
    const before=hits;
    assert.equal((await attempt(token())).account,'student');
    assert.equal(before,hits);
}finally{globalThis.fetch=previous}

async function visit(path,{method=null,saved=new Map(),name='Student',missing=false}={}){
    let target,options,logout,exchange,changes;
    const location=new URL(path,origin);
    location.replace=v=>target=v;
    const db={
        auth:{
            signInWithIdToken:async args=>{exchange=args;return {}},
            signOut:async args=>{logout=args;return {}},
            getSession:async()=>({data:{session:method?{user:valid,access_token:token(method)}:null}}),
            getUser:async access=>{assert.equal(access,token(method));return {data:{user:valid}}},
            onAuthStateChange:()=>{}
        },
        from(table){
            assert.equal(table,'profiles');
            return {select(){return this},eq(){return this},update(patch){changes=patch;return this},
                single:async()=>({data:missing?null:{role:'admin',id:'student',display_name:name}}),
                maybeSingle:async()=>({data:changes})};
        }
    };
    const window={location,atob,URLSearchParams,campusConfig,AbortSignal,
        fetch:async()=>Response.json({external:{google:true}}),addEventListener(){},history:{replaceState(){}},
        sessionStorage:{setItem:(k,v)=>saved.set(k,v),getItem:k=>saved.get(k),removeItem:k=>saved.delete(k)},
        supabase:{createClient(url,key,opts){options=opts;return db}}};
    window.window=window;
    runInNewContext(gate+'\n'+hosted,window);
    const access=await window.campusAccess;
    return {target,access,options,exchange,logout,changes};
}
const home=await visit('/');
assert.equal(home.options.auth.detectSessionInUrl,false);
for(const path of ['/room.html?guest','/room.html?live','/room.html?lite','/room.html?session=test','/dashboard.html','/guide.html']){
    const result=await visit(path);
    assert.equal(result.target,'/');
    assert.equal(result.access,null);
}
assert.equal((await visit('/room.html?live',{method:'password'})).logout.scope,'local');
assert.equal((await visit('/room.html?live',{method:'oauth',missing:true})).target,'/');
assert.match((await visit('/?error=access_denied')).access.problem,/cancelled/);
const saved=new Map();
await visit('/room.html?session=assigned&next=https://evil.invalid',{saved});
const sessionStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
let init;
async function button(){
    const context={setTimeout,clearTimeout,google:{accounts:{id:{
        initialize:value=>init=value,renderButton:()=>{}
    }}},crypto,TextEncoder,sessionStorage,
    document:{getElementById:()=>({clientWidth:350}),createElement:()=>({}),head:{append:s=>s.onload()}},
    window:{campusAccess:Promise.resolve({}),supabase:{}}};
    await runInNewContext(readFileSync('docs/signin.js','utf8'),context);
    assert.equal(init.ux_mode,'redirect');
    assert.equal(init.login_uri,origin+'/api/google');
    assert.match(init.client_id,/\.apps\.googleusercontent\.com$/);
    const {raw}=JSON.parse(saved.get('simad-google-request'));
    assert.equal(init.nonce,createHash('sha256').update(raw).digest('hex'));
    return raw;
}
const post=(csrf='good',credential='test.google.token',cookie='g_csrf_token=good')=>google.fetch(
    new Request(origin+'/api/google',{method:'POST',headers:{cookie},body:new URLSearchParams({
        g_csrf_token:csrf,credential
    })}));
for(const response of [await post('bad'),await post('good','bad</script>'),await post('good','a.b.c',''),await post('good','a.b.c','g_csrf_token=good; g_csrf_token=other')]){
    assert.equal(response.status,303);
    assert.equal(response.headers.get('location'),'/?google=retry');
}
const complete=async()=>{
    const callback=await post();
    assert.equal(callback.status,200);
    assert.match(callback.headers.get('cache-control'),/no-store/);
    const script=/<script nonce="([^"]+)">([\s\S]+?)<\/script>/.exec(await callback.text());
    assert.ok(callback.headers.get('content-security-policy').includes('nonce-'+script[1]));
    let destination;
    runInNewContext(script[2],{sessionStorage,location:{replace:v=>destination=v}});
    assert.equal(destination,'/?google=return');
    return destination;
};
const raw=await button();
const first=await visit(await complete(),{method:'oauth',saved});
assert.equal(first.exchange.provider,'google');
assert.equal(first.exchange.token,'test.google.token');
assert.equal(first.exchange.nonce,raw);
assert.equal(saved.has('simad-google-token'),false);
assert.equal(saved.has('simad-google-request'),false);
assert.match((await visit('/?google=return',{saved})).access.problem,/expired/);
assert.equal(first.target,'/room.html?session=assigned');
assert.equal(first.access.profile.role,'admin');
assert.deepEqual(Object.keys(first.changes),['display_name']);
assert.equal(first.changes.display_name,'Amina');
assert.notEqual(await button(),raw);
const again=await visit(await complete(),{method:'oauth',saved,name:'My Name'});
assert.equal(again.changes,undefined);
assert.equal(again.target,'/room.html?live');
assert.equal((await visit('/dashboard.html',{method:'oauth'})).access.signedIn,true);
console.log('PASS Google redirect, CSRF and nonce checks, protected tours and lectures, profile preservation, old password rejection and token checks');
