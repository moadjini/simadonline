import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {DB} from './sandbox.mjs';
import worker from '../dist/server/index.js';

const rooms=runInNewContext(readFileSync('docs/rooms.js','utf8')+';campusRooms');
const student=()=>{
    const headers={'X-Visit':crypto.randomUUID(),'Content-Type':'application/json'};
    const send=(op,arg,packets=[])=>worker.fetch(new Request('https://test.invalid/live',{
        method:'POST',headers,body:JSON.stringify({op,arg,packets,pose:[1,2,0]})
    }),{DB});
    const call=async(op,arg,packets)=>{
        const res=await send(op,arg,packets);
        const data=await res.json();
        assert.equal(res.status,200,JSON.stringify(data.error));return data
    };
    const page=(file,body)=>worker.fetch(new Request('https://test.invalid/live?page='+file,{
        method:'POST',headers:body?{...headers,'Content-Type':'image/jpeg'}:headers,body
    }),{DB});
    return {call,page,send}
};
const a=student(),b=student(),c=student();
const alice=await a.call('join',{name:'Alice'});
const bob=await b.call('join',{name:'Bob'});
const cara=await c.call('join',{name:'Cara'});
const mine=data=>data.players.find(p=>p.user_id===data.id);
for(const {key,code} of rooms){
    assert.equal(mine(await a.call('enter',key)).class_id,key);
    assert.equal(mine(await a.call('seat',11)).seat,11);
    assert.equal(mine(await a.call('claim')).seat,12);
    assert.equal((await a.call('deck',code)).board.deck,code);
    assert.equal(mine(await a.call('campus')).seat,null);
}
assert.equal((await a.send('enter',999)).status,400);
await a.call('enter',1);await b.call('enter',2);await c.call('enter',1);
await a.call('seat',3);await b.call('seat',3);
assert.equal((await c.send('seat',3)).status,400);
await a.call('claim');await b.call('claim');
const file=crypto.randomUUID()+'.jpg';
assert.equal((await a.page(file,Uint8Array.of(255,216,255,217))).status,200);
await a.call('deck','slide:'+file);
await b.call('deck','Second room');
assert.equal((await c.page(file)).status,200);
assert.equal((await b.page(file)).status,404);
await a.call('voice',true);
await a.call('chat','For this class only');
await a.call('sync',null,[bob,cara].map(({id})=>({to:id,kind:'signal',data:{to:id}})));
const here=await c.call('sync'),away=await b.call('sync');
assert.equal(here.board.deck,'slide:'+file);assert.equal(away.board.deck,'Second room');
assert(here.events.some(e=>e.sender===alice.id&&e.kind==='signal'));
assert(here.events.some(e=>e.sender===alice.id&&e.kind==='chat'));
assert(!away.events.some(e=>e.sender===alice.id));
assert.equal(away.players.find(p=>p.user_id===alice.id).pose,null);
await a.call('campus');
assert.equal((await c.call('sync')).board,undefined);
assert.equal((await b.call('sync')).board.deck,'Second room');
for(const s of [a,b,c])await s.call('leave');
console.log('PASS '+rooms.length+' classroom round trips, concurrent presenters, independent seats, document access, chat and voice signals');
