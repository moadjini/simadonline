import assert from 'node:assert/strict';
import {DB} from './sandbox.mjs';
import worker from '../dist/server/index.js';
const site='https://campus.example';
const player=()=>{
 const key=crypto.randomUUID();
 return async(op,arg,fields={},expected=200)=>{
    const r=await worker.fetch(new Request(site+'/live',{method:'POST',headers:{'X-Visit':key,'Content-Type':'application/json'},body:JSON.stringify({op,arg,...fields})}),{DB});
    const result=await r.json();
    assert.equal(r.status,expected,JSON.stringify(result));return result
 }
};
const a=player(),b=player(),c=player();
await a('join',{name:'Abdi'},{pose:[6.4,14.5,0]});
const second=await b('join',{name:'Amina'},{pose:[5.6,11.3,3]});
assert.equal(second.players.length,2);
assert.equal((await a('sync')).players[1].name,'Amina');
await b('sync',null,{pose:[5,8,3]});
assert.equal((await a('sync')).players[1].pose,'[5,8,3]');
await a('chat','Hello');assert.equal((await b('sync')).events[0].body,'Hello');
await b('enter');assert.equal((await a('sync')).players[1].inside,1);
await a('enter');await a('seat',0);await b('seat',0,{},400);
await b('hand',true);assert.equal((await a('sync')).players[1].hand,1);
await a('claim');await b('claim',null,{},400);
await a('deck','Slide 1\n---\nSlide 2');await a('slide',2);
assert.equal((await b('sync')).board.page,1);
assert.ok(!(await c('join',{name:'Visitor'})).board);
await a('voice',true);await a('sync',null,{packets:[{to:second.id,kind:'signal',data:{to:second.id}}]});
assert.equal((await b('sync')).events.at(-1).kind,'signal');
assert.equal((await c('sync')).events.length,1);
await a('leave');assert.equal((await b('sync')).players.length,2);
await b('claim');await b('release');
DB.prepare('UPDATE visitors SET seen=0').run();await b('sync',null,{},409);
assert.equal((await b('join',{name:'Amina'})).players.length,1);
for(const path of ['/','/app.js','/room.html?live','/login.html','/vendor/three.min.js','/simad.png']){
 assert.equal((await worker.fetch(new Request(site+path),{DB})).status,200)
}
console.log('PASS independent visitors, movement, chat, zone separation, seat locks, raised hand, screen handoff, targeted signaling, departure, stale cleanup, assets');

// The classroom guide, avatar validation and local collision checks must
// agree, even for players arriving at opposite ends of the new campus.
const {readFileSync}=await import('node:fs');
const {runInNewContext}=await import('node:vm');
await import('./login-test.mjs');
const shared='https://simad-online.muad-mohamed-4473.chatgpt.site';
const custom='https://simad.sominvo.com';
const signed='header.'+Buffer.from(JSON.stringify({
    iss:campusConfig.url+'/auth/v1',aud:'authenticated',sub:'first',exp:Math.floor(Date.now()/1000)+600,
    amr:[{method:'oauth'}]
})).toString('base64url')+'.test';
const config=JSON.parse(readFileSync('vercel.json','utf8'));
assert(config.rewrites.some(r=>r.source==='/live'&&r.destination==='/api/live'));
const proxy=(await import('../api/live.js')).default;
const realFetch=globalThis.fetch;
try{
    const visit=crypto.randomUUID(),slide=crypto.randomUUID()+'.jpg';
    const headers={'X-Visit':visit,'Cookie':'private','Authorization':'Bearer '+signed,
        'oai-authenticated-user-id':'ignore-me','sec-fetch-site':'same-origin','Content-Type':'application/json'};
    let calls=0;
    globalThis.fetch=async(url,options)=>{
        if(url===campusConfig.url+'/auth/v1/user'){
            return options.headers.Authorization==='Bearer '+signed
                ? Response.json({id:'first',identities:[{provider:'google'}]})
                : Response.json({},{status:401});
        }
        calls++;
        assert.equal(url.origin,shared);
        assert.equal(url.pathname,'/live');
        assert.equal(options.redirect,'error');
        const req=new Request(url,options);
        const join=!url.search&&(await req.clone().json()).op==='join';
        assert.deepEqual([...req.headers.keys()].sort(),join?['authorization','content-type','x-visit']:['content-type','x-visit']);
        if(join)assert.equal(req.headers.get('authorization'),'Bearer '+signed);
        assert.notEqual(req.headers.get('X-Visit'),visit);
        if(url.search){
            assert.equal(url.search,'?page='+slide);
            assert.equal(req.headers.get('content-type'),'image/jpeg');
            return new Response(await req.arrayBuffer(),{headers:{'Content-Type':'image/jpeg'}});
        }
        return worker.fetch(req,{DB});
    };
    const send=(body,query='',extra={})=>proxy.fetch(new Request(custom+'/live'+query,{method:'POST',headers:{...headers,...extra},body}));
    assert.equal((await send('{}','',{'sec-fetch-site':'cross-site'})).status,403);
    assert.equal((await send('{}','',{'X-Visit':''})).status,401);
    assert.equal((await send('{}','',{'Authorization':''})).status,401);
    assert.equal((await send('{}','?page='+slide,{'Authorization':'Bearer '+signed+'x'})).status,401);
    assert.equal(calls,0);
    assert.equal((await (await send('{"op":"profile"}')).json()).signedIn,false);
    const joined=await send(JSON.stringify({op:'join',arg:{name:'Campus routing test'}}));
    assert.equal(joined.status,200);
    assert.equal(joined.headers.get('cache-control'),'no-store');
    assert((await joined.json()).players.some(p=>p.name==='Campus routing test'));
    const jpeg=Uint8Array.from([255,216,0,2,255,217]);
    const image=await send(jpeg,'?page='+slide,{'Content-Type':'image/jpeg'});
    assert.deepEqual(new Uint8Array(await image.arrayBuffer()),jpeg);
    assert.equal((await send('{"op":"leave"}')).status,200);
}finally{globalThis.fetch=realFetch}
console.log('PASS custom domain, Vercel live relay, shared presence, identity isolation and slide transfer');
const campus=runInNewContext(readFileSync('docs/rooms.js','utf8')+'\n'+readFileSync('docs/courtyard.js','utf8')+
    '\n;({campusDoors,campusRooms,selectClass,nearClass,campusExit,campusViews,buildCampusGrid,outsideBlocked,campusGuide,schoolDoor,palms,tables,cars,gridStride,footprints,hedges,bollards})',
    {location:{search:''},URLSearchParams});
const grid=campus.buildCampusGrid();
assert.equal(new Set(campus.campusRooms.map(r=>r.key)).size,campus.campusRooms.length);
for(const room of campus.campusRooms){
    const {x,z}=room.door.approach;
    assert(!campus.outsideBlocked(x,z,.105),room.code+' door blocked');
    assert.equal(campus.nearClass(x,z),room.door);
    assert(grid.get(Math.round(x/.4)+campus.gridStride*Math.round(z/.4)),room.code+' is unreachable');
    campus.selectClass(room);
    const exit=campus.campusExit();
    assert(!campus.outsideBlocked(exit.x,exit.z),room.code+' exit blocked')
}
campus.selectClass(campus.campusRooms[0]);
for(const [name,{x,z}] of Object.entries(campus.campusViews)){
    assert(!campus.outsideBlocked(x,z),name+' is obstructed');
    assert(grid.get(Math.round(x/.4)+campus.gridStride*Math.round(z/.4)),name+' is unreachable from E-3');
    assert(campus.campusGuide(x,z).every(Number.isFinite),name+' has no guide')
}
for(const [x,z] of [...campus.palms,...campus.tables,...campus.cars,...campus.hedges,...campus.bollards,...campus.footprints.map(([x,z,u,v])=>[(x+u)/2,(z+v)/2]),[0,20],[4,44],[16,59.96]]){
    assert(campus.outsideBlocked(x,z),'Missing collider at '+x+','+z)
}
for(let z=32.2;z>-17.42;z-=.05)assert(!campus.outsideBlocked(6.4,z),'E-3 path obstructed at '+z);
// Sweep the entire path seen in the entrance sequence, including the turn by the tree.
const path=[[10.84,67.4],[10.84,65.1],[-8.45,65.1],[-8.45,53],[-8.45,39],[-8.45,25.42],[-5.2,24],[-5.2,15],[-4.68,10],[6.4,9.42]];
for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i];
    for(let j=0;j<=200;j++)assert(!campus.outsideBlocked(x+(u-x)*j/200,z+(v-z)*j/200),'Blocked approach at segment '+i)
}
assert(campus.outsideBlocked(campus.schoolDoor.x,campus.schoolDoor.z));
console.log('PASS meeting points, walkable E-3 route, courtyard and car park collision checks');

// Two independent browser visits and a simulated trusted account header.
function visit(owner){
 const headers={'X-Visit':crypto.randomUUID()};
 if(owner)headers['oai-authenticated-user-id']=owner;
 async function call(op,arg,status=200){
   const r=await worker.fetch(new Request(site+'/live',{method:'POST',headers,body:JSON.stringify({op,arg})}),{DB});
   const result=await r.json();assert.equal(r.status,status,JSON.stringify(result));return result
 }
 const page=(file,body)=>worker.fetch(new Request(site+'/live?page='+file,{method:'POST',
   headers:{...headers,'Content-Type':body?'image/jpeg':'application/json'},body:body||'{}'}),{DB});
 return {call,page}
}
const teacher=visit('demo-profile'),student=visit(),visitor=visit('different-profile');
await teacher.call('join',{name:'Teacher',inside:true});
await student.call('join',{name:'Reader',inside:true});
await visitor.call('join',{name:'Outside'});
const prefs={name:'Test',gender:'female',style:'hood',color:'#445566',skin:'#74412e',portrait:'data:image/jpeg;base64,/9j/2Q=='};
await teacher.call('look',{...prefs,saveAccount:true});
assert.deepEqual((await visit('demo-profile').call('profile')).saved,prefs);
assert.equal((await visitor.call('profile')).saved,null);
await student.call('look',{...prefs,saveAccount:true},401);
const list=(await student.call('sync')).players;
assert.equal(list.find(p=>p.name==='Test').gender,'female');
assert(!JSON.stringify(list).includes('demo-profile')&&!JSON.stringify(list).includes('base64'));
await teacher.call('claim');
const jpeg=Uint8Array.of(255,216,255,217);
const pages=[crypto.randomUUID()+'.jpg',crypto.randomUUID()+'.jpg'];
for(const page of pages)assert.equal((await teacher.page(page,jpeg)).status,200);
assert.equal((await student.page(pages[0])).status,404);
const images=pages.map(f=>'slide:'+f).join('\n---\n');
await teacher.call('deck',images);
await teacher.call('slide',2);
assert.deepEqual((await student.call('sync')).board,{deck:images,page:1});
assert.deepEqual(new Uint8Array(await (await student.page(pages[1])).arrayBuffer()),jpeg);
assert.equal((await visitor.page(pages[1])).status,404);
await teacher.call('prepare');
assert.equal((await student.page(pages[0])).status,200);
await teacher.call('release');
assert.equal((await student.page(pages[0])).status,404);
const sound=readFileSync('docs/sound.js','utf8');
const {nearbyGain,indoorVoice}=runInNewContext(sound+'\n;({nearbyGain,indoorVoice})');
for(const [range,full,limit] of [[undefined,16,32],[indoorVoice,8,16]]){
    assert.equal(nearbyGain(0,range),1);
    assert.equal(nearbyGain(full,range),1);
    assert.equal(nearbyGain((full+limit)/2,range),.5);
    assert.equal(nearbyGain(limit,range),0);
    assert.equal(nearbyGain(Infinity,range),0);
    let prev=1;
    for(let x=0;x<=limit+1;x+=.1){
        const gain=nearbyGain(x,range);
        assert(gain>=0&&gain<=prev);prev=gain
    }
}
const person={user_id:'other',inside:false,seat:null},positions=new Map();
const world={online:[person],inCourtyard:true,poses:positions,seat:null,desks:[],performance:{now:()=>15000},room:{state:()=>({x:0,z:0})}};
const hear=runInNewContext(sound+'\n;gainFor',world);
assert.equal(hear('other'),0);
positions.set('other',{outside:true,time:14900,x:0,z:24});
assert.equal(hear('other'),.5);
positions.get('other').time=200;
assert.equal(hear('other'),0);
person.inside=true;person.presenting=true;
assert.equal(hear('other'),0); // A presenter cannot reach the courtyard.
world.inCourtyard=false;
assert.equal(hear('other'),1);
person.presenting=false;world.seat=12;
assert.equal(hear('other'),1);
world.seat=null;
assert.equal(hear('other'),0);
console.log('PASS account persistence & isolation, private portrait, live JPEG document sharing, slide access and proximity curve');
for(const dance of [1,2,3,4,0]){
 const pose=[6.4,32.2,3.14,dance];
 const actor=await b('sync',null,{pose});
 const row=(await visitor.call('sync')).players.find(p=>p.user_id===actor.id);
 assert.deepEqual(JSON.parse(row.pose),pose);
}
console.log('PASS four shared dances and return to idle');

// A third user can observe the shared transport but is outside speech range.
{
    const links=new Map(),packets=[],inRange=new Set(['A','B']);
    const env={crypto,atob,btoa,stream:{},directReady:()=>false,peers:links,gainFor:id=>+inRange.has(id),
        voiceSocket:{ready:()=>true,group:(l,audio,keys)=>{packets.push({audio,keys});return true}}};
    const group=runInNewContext(readFileSync('docs/relay.js','utf8')+'\n;({distributeAudio,openVoice,voiceBytes,sealVoice})',env);
    for(const id of ['A','B','C'])links.set(id,{id,key:id,slot:id,track:{enabled:true},group:'speaker',fast:true,
        secret:await crypto.subtle.generateKey({name:'AES-GCM',length:128},false,['encrypt','decrypt'])});
    const send=async()=>group.distributeAudio([...links.values()],new Uint8Array(1440).fill(164));
    const open=(id,slot,idx=0,audio=packets[idx].audio)=>group.openVoice(links.get(id),{audio,fast:true},group.voiceBytes(packets[idx].keys[slot]));
    const individual=await group.sealVoice(links.get('A'),new Uint8Array(720).fill(100));
    const decoded=await group.openVoice(links.get('A'),{},group.voiceBytes(individual));
    assert.equal(decoded.length,720);assert.equal(decoded[0],100);
    await send();
    assert.equal(packets.length,1);
    assert.deepEqual(Object.keys(packets[0].keys),['A','B']);
    for(const id of inRange)assert.ok((await open(id,id)).every(x=>x===164));
    await assert.rejects(open('C','B'));
    inRange.delete('B');await send();
    assert.deepEqual(Object.keys(packets[1].keys),['A']);
    await assert.rejects(open('B','B',0,packets[1].audio));
    console.log('PASS grouped voice, audience changes, wrong listener and swapped audio rejection')
}

// Exercise the actual avatar hierarchy with a silent and a speaking peer.
{
    const g={AbortController,performance:{now:()=>100},desks:[{x:0,z:0}],peers:new Map(),inCourtyard:false,
        document:{createElement:()=>({getContext:()=>({beginPath(){},roundRect(){},fill(){},arc(){},fillText(){}})})}};
    const T=runInNewContext(readFileSync('docs/vendor/three.min.js','utf8')+';THREE',g);
    const scene=new T.Scene();
    const actor=runInNewContext(sound+'\n'+readFileSync('docs/avatars.js','utf8')+`
        contextAudio={state:'running'};gainFor=()=>1;
        ({remoteStudents,verifyPlayback,mute:()=>speakers=false})`,g);
    const models=actor.remoteStudents(T,scene);
    const person={user_id:'A',voice:true,seat:null,name:'Student'};
    const sync=(overrides={})=>models.sync([{...person,...overrides}]);
    let volume=0,now=100;
    g.performance.now=()=>now;
    const probe={getFloatTimeDomainData:buffer=>buffer.fill(volume)};
    const input={id:'A',backupProbe:probe};
    g.peers.set('inA',input);
    function frames(n){
        let changed;
        while(n--){now+=20;if(n%5===0)actor.verifyPlayback();changed=models.tick(.02,now)}
        return changed
    }
    sync();frames(40);
    const shoulders=scene.children[0].children[0].children.filter(o=>o.isGroup&&o.position.y>.4);
    assert.equal(shoulders.length,2);
    const elbows=shoulders.map(o=>o.children.find(c=>c.isGroup));
    const wrists=elbows.map(o=>o.children.find(c=>c.isGroup));
    assert.equal(frames(10),false);
    volume=.001;assert.equal(frames(20),false);
    volume=.08;assert.equal(frames(30),true);
    assert(wrists.some(w=>Math.abs(w.rotation.y)>.35));
    const first=elbows.map(e=>e.rotation.x);
    frames(20);assert(elbows.some((e,i)=>Math.abs(first[i]-e.rotation.x)>.01));
    sync({seat:0,hand:true});frames(50);
    assert.equal(shoulders[0].rotation.x,-2.89);
    assert.equal(wrists[0].rotation.y,0);
    assert(Math.abs(wrists[1].rotation.y)>.35);
    volume=0;frames(80);assert.equal(elbows[1].rotation.x,-.94);
    sync({dance:4});frames(8);
    const rig=scene.children[0].children[0];
    const lean=rig.rotation.x;
    frames(8);assert.notEqual(rig.rotation.x,lean);
    sync({dance:5});frames(42);
    assert(scene.children[0].children.some(child=>child.geometry?.type==='ShapeGeometry'&&child.visible));
    sync();frames(70);
    assert.equal(rig.rotation.x,0);
    const point=rig.localToWorld(new T.Vector3(0,.73,.02));
    const ray=new T.Ray(point.clone().add(new T.Vector3(0,0,2)),new T.Vector3(0,0,-1));
    assert.equal(models.headAt(ray),'A');
    ray.origin.x+=1;
    assert.equal(models.headAt(ray),null);
    console.log('PASS laugh, accepted air kiss, heart effect, idle reset and head picking');
    sync({dance:2});volume=.06;frames(40);
    assert(wrists.every(w=>w.rotation.y===0));
    sync();input.pc={connectionState:'connected'};input.directHeard=true;
    input.probe=probe;delete input.backupProbe;
    frames(40);assert(wrists.some(w=>Math.abs(w.rotation.y)>.3));
    actor.mute();assert.equal(frames(80),false);
    assert(elbows.every(e=>e.rotation.x===-.17));
    console.log('PASS direct and backup speech gestures, seated hand raise, dancing, silence and mute')
}

// The shared voice mix boosts quiet audio, keeps silence silent and rounds
// off the sum of multiple loud talkers without exceeding full scale.
{
    const ctx={
        createGain:()=>({context:ctx,gain:{},connect:node=>node}),
        createWaveShaper:()=>({connect(){}})
    };
    const mixer=runInNewContext(sound+'\n;({voiceDestination,curve:()=>voiceBus.output.curve})');
    const input=mixer.voiceDestination(ctx);
    assert.equal(mixer.voiceDestination(ctx),input);
    const curve=mixer.curve(),half=(curve.length-1)/2;
    assert.equal(curve[half],0);
    assert.equal(curve[half+half*input.gain.value*.125],.25);
    for(let i=1;i<curve.length;i++){
        assert(curve[i]>=curve[i-1]&&Math.abs(curve[i])<.95)
    }
    const plan=runInNewContext(readFileSync('docs/relay.js','utf8')+'\nplanVoiceFrame',{live:true});
    for(const [duration,spike] of [[.06,.11],[.12,.14]]){
        const link={};
        let gap=0,arrival=0,delay=0;
        for(let i=0;i<500;i++){
            arrival=Math.max(arrival,1+i*duration+(i%43===12?spike:.013*Math.sin(i*.57)));
            const end=link.next,p=plan(link,arrival,duration,true);
            assert(p&&p.start>=arrival&&p.rate>=.975&&p.rate<=1.025);
            if(end){assert(p.start>=end);gap+=p.start-end}
            delay+=p.start-arrival
        }
        assert(gap<.08&&delay/500<.17);
        const next=plan(link,arrival+2,duration,true);
        assert(next.restart&&next.start<arrival+2.1)
    }
    const link={};
    for(let i=0;i<30;i++){
        const burst=Array.from({length:4},()=>plan(link,1+i*.24,.06,false));
        assert(burst.every(p=>p&&p.rate===burst[0].rate))
    }
    console.log('PASS voice gain, peak protection, repeated jitter, pause and batched playback')
}
await import('./moderation-test.mjs');
await import('./classrooms-test.mjs');
await import('./halls-test.mjs');
