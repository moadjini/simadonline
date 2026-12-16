import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {read} from '../lib/session.js';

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
    let target,options,signIn,logout,exchange,changes;
    const location=new URL(path,origin);
    location.replace=v=>target=v;
    const db={
        auth:{
            signInWithOAuth:async args=>{signIn=args;return {}},
            signOut:async args=>{logout=args;return {}},
            exchangeCodeForSession:async code=>{exchange=code;return {}},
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
    if(access&&!access.signedIn)await window.beginGoogle();
    return {target,access,options,signIn,exchange,logout,changes};
}
const home=await visit('/');
assert.equal(home.signIn.provider,'google');
assert.equal(home.signIn.options.redirectTo,origin+'/');
assert.equal(home.options.auth.flowType,'pkce');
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
const first=await visit('/?code=fromGoogle',{method:'oauth',saved});
assert.equal(first.exchange,'fromGoogle');
assert.equal(first.target,'/room.html?session=assigned');
assert.equal(first.access.profile.role,'admin');
assert.deepEqual(Object.keys(first.changes),['display_name']);
assert.equal(first.changes.display_name,'Amina');
const again=await visit('/?code=again',{method:'oauth',saved,name:'My Name'});
assert.equal(again.changes,undefined);
assert.equal(again.target,'/room.html?live');
assert.equal((await visit('/dashboard.html',{method:'oauth'})).access.signedIn,true);
console.log('PASS Google OAuth, PKCE, protected tours and lectures, profile preservation, old password rejection and token checks');
