import {strict as assert} from 'node:assert';
import {DB} from './sandbox.mjs';
import worker from '../dist/server/index.js';
const env={DB,CAMPUS_GOOGLE_KEY:'test',ADMIN_WHATSAPP:'12345'};
const before=globalThis.fetch;
const adminId=crypto.randomUUID(),studentId=crypto.randomUUID();
let role='admin';
globalThis.fetch=async (url,{headers})=>{
    const {sub}=JSON.parse(Buffer.from(headers.Authorization.split('.')[1],'base64url'));
    const verified=headers.Authorization.endsWith('.trusted');
    assert.equal(new URL(url).hostname,'oogoaeyvhnlrplburbqz.supabase.co');
    assert.equal(headers.apikey,'test');
    assert.equal(new URL(url).searchParams.get('id'),'eq.'+sub);
    return Response.json(verified?[{id:sub,role:sub===adminId?role:'student',display_name:'Moad'}]:[],{status:verified?200:401});
};
function client(sub,proof='trusted'){
    const key=crypto.randomUUID();
    const token=Buffer.from(JSON.stringify({sub,aud:'authenticated',iss:'https://oogoaeyvhnlrplburbqz.supabase.co/auth/v1',
        amr:[{method:'oauth'}],app_metadata:{providers:['google']}})).toString('base64url');
    return async(op,arg='',pose=[1,2,3,0],status=200)=>{
        const r=await worker.fetch(new Request('https://test.invalid/live',{method:'POST',
          headers:{'X-Visit':key,Authorization:'Bearer test.'+token+'.'+proof,'X-Role':'admin'},
          body:JSON.stringify({op,arg,pose,role:'admin'})}),env);
        const body=await r.json();assert.equal(r.status,status,op+' '+JSON.stringify(body).slice(0,150));return body
    }
}
try{
    const a=client(adminId),b=client(studentId),c=client(crypto.randomUUID());
    const join={name:'Moad',inside:true,role:'admin'};
    await client(adminId,'bad')('join',join,undefined,403);
    const admin=await a('join',join),user=await b('join',join);
    await c('join',{name:'Other',inside:true},[15,10,0,0]);
    for(const op of ['manage','lockSeat','unlockSeat','unlockAll','restrict','restore','inviteKiss'])
        await b(op,12,undefined,403);
    role='student';await a('lockSeat',12,undefined,403);role='admin';
    await a('lockSeat',12);
    assert.equal((await b('claim','',undefined,400)).error,'Locked by Moad.');
    await a('unlockSeat',12);await b('claim');await a('lockSeat',12,undefined,400);await b('release');
    await a('lockSeat',3);await b('seat',3,undefined,400);await a('unlockAll');await b('seat',3);await b('seat','');
    await a('inviteKiss',(await c('hand',true)).id,undefined,400);
    await a('inviteKiss',user.id);
    const invite=(await b('sync')).invite;
    await c('answerKiss',{ref:invite.ref,accept:true},undefined,400);
    await b('answerKiss',{ref:invite.ref,accept:false});
    assert.equal((await a('sync')).players.find(v=>v.user_id===admin.id).kissing,0);
    await a('inviteKiss',user.id);
    const ref=(await b('sync')).invite.ref;
    await b('answerKiss',{ref,accept:true});
    assert.equal((await a('sync')).players.find(v=>v.user_id===admin.id).kissing,1);
    await b('answerKiss',{ref,accept:true},undefined,400);
    await a('restrict',{target:admin.id,minutes:5},undefined,400);
    await a('restrict',{target:user.id,minutes:5});
    const blocked=await b('sync','',[20,20,3,4]);
    assert.equal(blocked.hold.contact,'12345');
    assert.equal((await c('sync')).hold,null);
    assert.deepEqual(JSON.parse(blocked.players.find(v=>v.user_id===user.id).pose),[1,2,3,0]);
    for(const op of ['campus','enter','claim','seat','release'])await b(op,0,undefined,403);
    await b('leave');
    const d=client(studentId);
    const next=await d('join',{name:'New tab',inside:false},[60,12,0,1]);
    assert.equal(next.hold.ref,blocked.hold.ref);
    assert.equal(next.players.find(v=>v.user_id===next.id).inside,1);
    assert.equal((await a('manage')).holds.length,1);
    await a('restore',next.hold.ref);
    assert.equal((await d('campus')).hold,null);
    await a('restrict',{target:next.id,minutes:15});
    DB.prepare('UPDATE movement_holds SET until_ms=0').run();
    assert.equal((await d('enter')).hold,null);
    await a('enter',9);await d('enter',9);await c('enter',10);
    await a('lockSeat',12);await d('claim','',undefined,400);await c('claim');
    await a('unlockSeat',12);await d('claim');await d('release');await c('release');
    await a('lockSeat',3);await d('seat',3,undefined,400);await c('seat',3);await a('unlockAll');await d('seat',3);
    console.log('PASS admin verification, demotion, locked seats, consent, range, account restrictions, release and expiry');
}finally{globalThis.fetch=before}
