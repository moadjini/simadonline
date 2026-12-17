'use strict';
const params=new URLSearchParams(location.search);
const sid=params.get('session'),live=!sid&&!params.has('guest')&&location.protocol!=='file:',guest=!sid&&!live;
const roomName=()=> 'Classroom '+destination.code;
let visitors=[];
let inCourtyard=!params.has('direct')&&!params.has('lite'),spawn=null,transitioning=false,claiming=false;
const poses=new Map();
let danceMode=0;
function setDance(mode){
    danceMode=mode;
    $('dance').setAttribute('aria-pressed',String(!!mode));
    label('dance',mode?'Stop dancing':'Dance');
    room?.sync(rosterModels());
    if(live&&mode!==5)campusLive.send('sync').catch(report);
    else if(!live&&!guest&&room){
        const {x,z,yaw}=room.state();
        broadcast('walk',{x,z,r:yaw+Math.PI,outside:inCourtyard,dance:mode})
    }
}
function toggleDance(){
    if(danceMode)return setDance(0);
    if(campusControls.frozen)return;
    if(seat!==null)return notice('Stand up to dance.');
    if(!room||$('quality').value==='-1')return notice('Switch to 3D to dance.');
    campusControls.dances();openPanel('moves')
}
$('dance').onclick=toggleDance;
for(const button of $('moves').querySelectorAll('[data-move]'))button.onclick=()=>{
    $('moves').close();if(seat===null)setDance(Number(button.dataset.move))
};
window.addEventListener('keydown',e=>{
    if(e.code==='KeyG'&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('dialog[open]')&&!$('tools').hidden)toggleDance()
});
const channels=new Map(), peers=new Map();
let db,profile={id:'guest',display_name:'Guest'}, host=false,stream,room,seat=null,hand=false,online=[],timer;
let deck=[roomName(),'Use Raise hand to signal a question. In a live session the lecturer sees your hand in People.','Sign in to join an assigned lecture. This preview is private.'], slide=0;
function notice(message){
    $('notice').textContent=message;
    clearTimeout(timer);
    timer=setTimeout(()=>$('notice').textContent='',3500);
}
function report(e){
    const message=e.code==='23505'?'This seat was just taken. Choose another desk.':e.message;
    const dialog=document.querySelector('dialog[open]');
    if(!dialog)return notice(message);
    let error=dialog.querySelector('[role=alert]');
    if(!error){error=node('p','');error.role='alert';dialog.append(error)}
    error.textContent=message;
}
function library(src){
    return new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src=src;script.onload=resolve;
        script.onerror=()=>reject(Error('Unable to load service. Check your connection.'));
        document.head.append(script);
    });
}
const discussion=$('discussion'),historyList=$('messages'),chatFeed=$('chatFeed');
function chatLine(sender,message,mine){
    const line=node('p','');
    line.append(node('strong',mine?'You':sender),document.createTextNode(' '+message));
    if(mine)line.classList.add('mine');
    return line
}
function previewChat(sender,message){
    if(discussion.open)return;
    $('chat').classList.add('unread');
    if(document.hidden)return;
    const preview=node('button','',()=>openPanel('discussion'));
    preview.className='chatPreview';
    preview.append(node('strong',sender),node('span',message));
    chatFeed.append(preview);
    while(chatFeed.children.length>3)chatFeed.firstChild.remove();
    setTimeout(()=>preview.remove(),5000)
}
function appendChat(sender,message,mine,notify){
    const follow=mine||!discussion.open||historyList.scrollHeight-historyList.scrollTop-historyList.clientHeight<32;
    historyList.append(chatLine(sender,message,mine));
    while(historyList.children.length>60)historyList.firstChild.remove();
    if(follow)historyList.scrollTop=historyList.scrollHeight;
    if(notify&&!mine)previewChat(sender,message)
}
// Lecture refreshes return the most recent 60 messages, newest first.
let lastLectureIds=null;
function lectureChat(rows,names){
    const ids=new Set(rows.map(row=>row.id));
    if(lastLectureIds&&ids.size===lastLectureIds.size&&rows.every(row=>lastLectureIds.has(row.id)))return;
    const follow=!discussion.open||historyList.scrollHeight-historyList.scrollTop-historyList.clientHeight<32;
    historyList.replaceChildren(...rows.reverse().map(row=>{
        const sender=names.get(row.user_id)||'Member',mine=row.user_id===profile.id;
        if(lastLectureIds&&!lastLectureIds.has(row.id)&&!mine)previewChat(sender,row.message);
        return chatLine(sender,row.message,mine)
    }));
    lastLectureIds=ids;
    if(follow)historyList.scrollTop=historyList.scrollHeight
}
function fitChat(){
    if(!discussion.open)return;
    const viewport=window.visualViewport;
    discussion.style.setProperty('--view-height',(viewport?.height||innerHeight)+'px');
    discussion.style.setProperty('--view-top',(viewport?.offsetTop||0)+'px')
}
window.visualViewport?.addEventListener('resize',fitChat);
window.visualViewport?.addEventListener('scroll',fitChat);
const openPanel=id=>{
    room?.unlock();
    if(id==='presentation')render();
    $(id).showModal();
    if(id==='discussion'){
        chatFeed.replaceChildren();
        $('chat').classList.remove('unread');
        fitChat();
        historyList.scrollTop=historyList.scrollHeight
    }
};
for(const d of document.querySelectorAll('dialog')){
    if(d.id==='presentation'){d.querySelector('button').onclick=()=>d.close();continue}
    d.firstElementChild.onclick=()=>d.close();
    d.onclose=()=>d.querySelector('[role=alert]')?.remove();
}
function guide(d,angle,floor){
    if(currentHall){
        const zone=currentHall.name+' · '+(floor?'Level '+floor:'Ground');
        if($('zone').textContent!==zone)$('zone').textContent=zone
    }
    $('waypoint').hidden=!inCourtyard||$('quality').value==='-1';
    $('waypoint').querySelector('span').style.transform='rotate('+(-angle)+'rad)';
    $('waypoint').querySelector('small').textContent=Math.ceil(d)+' m'
}
function directory(){
    if(sid)return notice('Follow the arrow to your scheduled lecture in E-3.');
    const list=$('roomList'),map=$('quality').value==='-1';
    list.replaceChildren();
    $('directoryTitle').textContent='Classrooms';
    $('roomHelp').textContent=map?'Choose a classroom to join.':'Follow the arrow to the building, then walk to the room. Use E or tap to open doors.';
    let last='';
    for(const door of campusDoors){
        if(door.wing!==last)list.append(node('h3',last=door.wing));
        for(const [key,code] of door.levels){
            const next=classroomFor(key);
            const count=visitors.filter(p=>p.inside&&p.class_id===key).length;
            const button=node('button',code,()=>{
                $('directory').close();
                selectClass(next);
                render();
                if(map)travel(false);
                else notice(code+' · '+door.wing+' · Follow the arrow')
            });
            button.setAttribute('aria-pressed',String(destination===next));
            button.append(node('small',['Ground','Floor 1','Floor 2'][next.floor]+(count?' · '+count+' here':'')));
            list.append(button)
        }
    }
    openPanel('directory');
    list.querySelector('[aria-pressed="true"]')?.scrollIntoView({block:'nearest'})
}
function changeGallery(g,point){
    if(transitioning||campusControls.frozen)return;
    if(danceMode)setDance(0);
    room?.destroy();room=null;
    currentHall=g;spawn=point;
    graphics();spawn=null;
    if(live)campusLive.send('sync').catch(report);
    mixVoice()
}
function enterDoor(door){
    const g=galleryFor(door);
    if(galleryFor(destination.door)!==g)selectClass(classroomFor(door.levels[0][0]));
    const {x}=g.entries.find(e=>e.door===door);
    const direction=g.levels>1?Math.sign(x):Math.sign(x-(g.left+g.right)/2);
    changeGallery(g,{x,z:-1.11,yaw:direction*.77,pitch:-.044,h:0})
}
function exitHall(door){
    changeGallery(null,{...door.approach})
}
function visitClass(next){
    if(transitioning||campusControls.frozen||sid&&next.key!==0)return;
    selectClass(next);travel(false)
}
$('waypoint').onclick=()=>directory();
$('mapRooms').onclick=()=>inCourtyard?directory():travel(true);
// Keep only names seen by this visitor during the current visit.
const visitRoster=new Map();
function showOffline(){
    const present=new Set((live?visitors:online).map(p=>p.user_id));
    for(const p of online){
        visitRoster.delete(p.user_id);
        visitRoster.set(p.user_id,p.name)
    }
    while(visitRoster.size>96)visitRoster.delete(visitRoster.keys().next().value);
    const departed=[...visitRoster].filter(([id])=>!present.has(id)).reverse();
    if(!departed.length)return;
    $('roster').append(node('h3','Offline this visit'));
    for(const [,name] of departed){
        const row=node('p',name+' · Offline');row.className='offline';$('roster').append(row)
    }
}
function activePresenter(){return online.find(p=>p.presenting&&p.inside)}
async function travel(outside){
    if(danceMode)setDance(0);
    if(transitioning||campusControls.frozen)return;
    const hadMic=!!stream;
    transitioning=true;document.body.classList.add('switching');
    try{
        if(live)await campusLive.send(outside?'campus':'enter',outside?null:destination.key);
        else if(!guest)await action(db,sid,outside?'campus':'enter');
        room?.destroy();room=null;seat=null;inCourtyard=outside;
        if(!live)spawn=outside?hallReturn():null;
        const landing=outside&&spawn&&readHallPose(spawn.x,spawn.z);
        currentHall=landing?.g||null;
        if(landing)spawn={...spawn,...landing};
        if(guest){hand=false;slide=0;deck=[roomName()]}
        if(outside){slideVersion++;currentSlide='';$('image').removeAttribute('src');$('files').value=''}
        if(!guest){stopVoice();if(!live)await refresh().catch(report)}
        graphics();spawn=null;if(live){campusLive.place();syncVoice()}
        if(hadMic)notice((outside?'Campus':destination.code)+' · Mic off. Tap the mic to speak here.');
        else if(!outside)notice(destination.code+' · Walk to the screen and press E to present.');
    }catch(e){report(e)}finally{document.body.classList.remove('switching');transitioning=false}
}
async function takeBoard(){
    if(claiming||inCourtyard||seat!==null||campusControls.frozen)return;
    if(campusControls.label(12))return notice(campusControls.label(12));
    claiming=true;
    try{
        if(guest){seat=12;render()}else await update('claim','');
        if(seat===12&&!$('presentation').open)openPanel('presentation')
    }catch(e){report(e)}finally{claiming=false}
}
async function leaveBoard(){
    if(seat!==12)return;
    try{
        if(guest){seat=null;render()}else await update('release','');
        $('presentation').close();
        notice('Disconnected · Nearby voice only')
    }catch(e){report(e)}
}
$('mapConnect').onclick=takeBoard;
$('release').onclick=leaveBoard;
$('presenter').onclick=()=>openPanel('presentation');
function enlargeBoard(wide){
    $('presentation').classList.toggle('wide',wide);
    $('expand').textContent=wide?'Exit full screen':'Full screen';
    $('boardStatus').hidden=wide;
}
async function shrinkBoard(){
    enlargeBoard(false);
    if(document.fullscreenElement===$('boardView'))await document.exitFullscreen().catch(()=>{});
}
$('expand').onclick=async()=>{
    if($('presentation').classList.contains('wide'))return shrinkBoard();
    enlargeBoard(true);
    // Dialogs cannot themselves enter fullscreen. Keep the expanded view if the browser refuses.
    try{await $('boardView').requestFullscreen()}catch{}
};
$('presentation').addEventListener('close',shrinkBoard);
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)enlargeBoard(false)});
function render(){
    const presenting=seat===12,presenter=activePresenter(),mapMode=$('quality').value==='-1';
    $('zone').textContent=inCourtyard?(currentHall?.name||'Main campus'):roomName();
    document.title=$('zone').textContent+' · Online SIMAD';
    $('waypoint').querySelector('b').textContent=destination.code;
    $('world').querySelector('h1').textContent=roomName();
    $('mapRooms').hidden=!!sid&&inCourtyard;
    $('mapRooms').textContent=inCourtyard?'Choose a classroom':'Return to campus';
    $('adminPanel').querySelector('h3').textContent=inCourtyard?'Classroom E-3':roomName();
    const sign=$('plan').querySelector('strong');
    if(sign)sign.textContent=destination.code+'   /   Digital screen';
    if(live||guest){
        $('title').textContent=roomName()+' · Digital screen';
        $('chatTitle').textContent=inCourtyard?'Campus chat':destination.code+' · Class chat'
    }
    $('waypoint').hidden=!inCourtyard||mapMode;
    $('presenter').hidden=inCourtyard||(!presenting&&!presenter);
    $('presenter').textContent=presenting?'Presenting · Open screen':(presenter?.name||'')+' · View screen';
    $('show').hidden=inCourtyard&&!mapMode;
    $('hand').hidden=inCourtyard&&!mapMode;
    $('release').hidden=$('publish').hidden=!presenting;
    $('boardStatus').textContent=presenting?(guest?'Private rehearsal · Files stay on this device.':(live?'Public screen · Everyone in '+destination.code+' can see what you share. ':'')+'When your mic is on, the whole class can hear you.'):(presenter?presenter.name+' is presenting.':'Walk to the screen and press E to take the presenter chair.');
    $('boardStatus').hidden=$('presentation').classList.contains('wide');
    $('mapConnect').hidden=!mapMode||inCourtyard||!!presenter||seat!==null;
    if(!$('mapConnect').hidden)$('boardStatus').textContent='Connect to take the presenter chair and share a document.';
    const lock=campusControls.label(12);
    $('mapConnect').disabled=!!lock||campusControls.frozen;
    if(lock&&!presenter)$('boardStatus').textContent='Presenter chair · '+lock;
    $('files').disabled=!presenting;
    const message=deck[slide]||'Waiting for the lecturer to present.';
    if(!inCourtyard||mapMode)displaySlide(message);
    $('page').textContent=deck.length?(slide+1)+' / '+deck.length:'No slides';
    $('prev').disabled=!slide;
    $('next').disabled=slide+1>=deck.length;
    $('prev').hidden=$('next').hidden=!presenting;
    label('hand',hand?'Lower hand':'Raise hand');
    $('hand').setAttribute('aria-pressed',String(hand));
    $('sit').textContent=presenting?'Disconnect':seat===null?'Sit':'Stand · '+desks[seat].label;
    for(const id of ['plan']){
        $(id).querySelectorAll('button').forEach((el,i)=>{
            const person=online.find(p=>p.seat===i && p.user_id!==profile.id);
            el.disabled=!!person||!!campusControls.label(i)||campusControls.frozen;
            el.textContent=desks[i].label+(campusControls.label(i)?' · '+campusControls.label(i):person?' · Taken':i===seat?' · You':'');
            el.setAttribute('aria-pressed',String(i===seat));
        });
    }
    $('dance').hidden=seat!==null||mapMode||campusControls.frozen;
    if(danceMode&&$('dance').hidden)setDance(0);
    room?.sit(seat);$('tips').hidden=seat!==null||!$('canvas-container').offsetHeight;

}
async function update(op,value){
    if(live)return campusLive.send(op,value);
    if(guest){
        if(op==='deck'){for(const m of deck)if(m.startsWith('local:blob:'))URL.revokeObjectURL(m.slice(6));deck=value.split('\n---\n');slide=0}
        if(op==='seat')seat=value===''?null:value;
        if(op==='hand')hand=value;
        if(op==='slide')slide=value-1;
        render();
    }else{
        await action(db,sid,op,value);
        await refresh();
    }
}
async function choose(i){
    if(campusControls.frozen)return;
    if(seat===12)return leaveBoard();
    if(inCourtyard){await travel(false);if(inCourtyard)return}
    try{
        await update('seat',i===seat?'':i);

    }catch(e){report(e)}
}
function sit(){if(seat!==null)return choose(seat);$('plan').querySelector('button:not(:disabled)')?.focus()}
function icon(id,paths){
    $(id).insertAdjacentHTML('afterbegin','<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths+'"/></svg>')
}
icon('dance','M9 17V5l11-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0M9 9l11-2');
icon('people','M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 7M21 21v-2a4 4 0 0 0-3-4');
icon('voice','M9 11V5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6');
icon('speaker','M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8M19 5q7 7 0 14');
icon('identity','M4 21a8 7 0 0 1 16 0M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0');
icon('chat','M21 11.5a9 9 0 0 1-9 9 11 11 0 0 1-4.5-1L3 21l1.5-4.5A9 9 0 1 1 21 11.5ZM8 10h8m-8 4h5');
icon('hand','M7 13V5.5a1.6 1.6 0 0 1 3.2 0V11 3.3a1.6 1.6 0 0 1 3.2 0V11 4.5a1.6 1.6 0 0 1 3.2 0V12 7a1.6 1.6 0 0 1 3.2 0v7.4c0 8.8-10.5 10.3-14 3.1l-3-6a1.6 1.6 0 0 1 2.7-1.7Z');
icon('show','M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM8 21h8M12 18v3');
icon('settings','M9 4l.7-2h4.6l.7 2 2 1 2.1-.3 2.2 4-1.5 1.8v3l1.5 1.8-2.2 4L17 19l-2 1-.7 2H9.7L9 20l-2-1-2.1.3-2.2-4 1.5-1.8v-3L2.7 8.7l2.2-4L7 5Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0');
icon('exit','M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5');
const touchControls=matchMedia('(any-pointer:coarse)');
function updateTouchControls(){
    const touch=touchControls.matches||navigator.maxTouchPoints>0;
    $('stick').hidden=!touch||$('canvas-container').hidden;
    $('immersive').hidden=!touch||!document.fullscreenEnabled;
    const full=document.fullscreenElement===document.documentElement;
    label('immersive',full?'Exit full screen':'Enter full screen');
    $('immersive').replaceChildren();
    icon('immersive',full?'M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6')
}
$('immersive').onclick=async()=>{
    try{
        if(document.fullscreenElement)await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({navigationUI:'hide'})
    }catch{notice('Full screen is unavailable in this browser.')}
};
document.addEventListener('fullscreenchange',updateTouchControls);
touchControls.addEventListener?.('change',updateTouchControls);
function label(id,s){
    $(id).title=s;$(id).setAttribute('aria-label',s)
}
function promptAction(s,active){
    const el=$('prompt');el.hidden=!s||$('canvas-container').hidden;el.disabled=!active;
    el.querySelector('span').textContent=s;el.querySelector('kbd').hidden=!active;
}
function unavailable(e){
    console.warn('Campus graphics startup or rendering failed',e);
    if(currentHall&&room)spawn=room.local();
    room?.destroy();room=null;
    const q=Number($('quality').value),message=e.message||String(e);
    if(q>=0&&q!==3&&window.E3Scene&&window.THREE&&window.softwareRenderer){
        $('gpuNote').textContent='Using CPU 3D. '+message+' Choose Low, Medium or High to retry WebGL.';
        $('quality').value='3';
        graphics();
        if(room?.cpu)notice('Compatibility 3D enabled · See Settings for graphics details.');
        return
    }
    $('quality').value='-1';
    graphics(message)
}
function graphics(error){
    const level=Number($('quality').value),lite=level<0;
    $('world').hidden=!lite;
    $('canvas-container').hidden=lite;
    updateTouchControls();
    $('camera').hidden=$('aim').hidden=lite;
    $('sit').hidden=!lite;
    $('tips').hidden=lite||seat!==null;
    $('prompt').hidden=true;
    $('loader').hidden=true;
    $('diagnostic').textContent=typeof error==='string'?'3D failed. '+error:'2D mode · Select a seat or open the screen.';
    $('retry').textContent=typeof error==='string'?'Retry 3D':'Enter 3D';
    if(!lite){
        try{
            if(room&&room.cpu!==(level===3)){if(currentHall)spawn=room.local();room.destroy();room=null}
            if(level!==3)$('gpuNote').textContent='WebGL 2 · Standard 3D';
            else if(!$('gpuNote').textContent.startsWith('Using CPU'))$('gpuNote').textContent='Compatibility 3D uses the CPU. Choose Low, Medium or High to retry WebGL.';
            if(!room){
                if(currentHall&&!spawn)spawn={x:currentHall.entries[0].x,z:-1.3,yaw:0,pitch:0};
                if(!window.E3Scene)throw Error('Missing scene.js. Extract the complete app folder.');
                room=E3Scene.start($('canvas-container'),{
                    outside:inCourtyard,hall:currentHall,spawn,guide,enter:enterDoor,exitHall,visit:visitClass,leave:()=>travel(true),claim:takeBoard,disconnect:leaveBoard,busy:()=>!!activePresenter(),
                    fail:unavailable,board:()=>openPanel('presentation'),choose,notice,prompt:promptAction,
                    move:(x,z,r)=>{if(!guest){broadcast('walk',{x,z,r,outside:inCourtyard,dance:danceMode});mixVoice()}}
                },level);
                room.sync(rosterModels());if(live)campusLive.place();else for(const [id,p] of poses)if(p.outside===inCourtyard)room.move(id,p.x,p.z,p.r);
            }else{room.quality(level);room.pause(false)}
        }catch(e){unavailable(e);return}
    }else room?.pause(true);
    render()
}
$('retry').onclick=()=>{$('quality').value='1';graphics()};
$('prompt').onclick=()=>room?.interact();

function broadcast(event,payload){
    if(live)return campusLive.signal(event,payload);
    const channel=channels.get(profile.id);
    if(channel?.state==='joined')channel.send({type:'broadcast',event,payload});
}
function subscribePerson(id){
    let last=0;
    const channel=db.channel('e3:'+sid+':'+id,{config:{private:true}});
    channels.set(id,channel);
    channel.on('broadcast',{event:'walk'},({payload})=>{
        const now=performance.now();
        if(now-last<65||!payload)return;
        last=now;
        if(!!payload.outside!==inCourtyard||![payload.x,payload.z,payload.r].every(Number.isFinite))return;
        const dance=[1,2,3,4].includes(payload.dance)?payload.dance:0;
        const person=online.find(p=>p.user_id===id);
        if(person&&person.dance!==dance){person.dance=dance;room?.sync(rosterModels())}
        poses.set(id,{...payload,dance,time:performance.now()});mixVoice();
        room?.move(id,payload.x,payload.z,payload.r);
    }).on('broadcast',{event:'voice-frame'},({payload})=>playPacket(id,payload).catch(()=>{}))
      .on('broadcast',{event:'ice'},({payload})=>receiveIce(id,payload))
      .on('broadcast',{event:'signal'},({payload})=>receiveSound(id,payload).catch(report))
      .on('broadcast',{event:'look'},({payload})=>receiveLook(id,payload))
      .on('broadcast',{event:'hello'},({payload})=>{
        if(id!==profile.id&&payload?.to===profile.id){
            broadcast('look',ownLook());
            closeOne('out'+id);syncVoice()
        }
    }).subscribe(status=>{
        if(status==='SUBSCRIBED'){
            if(id===profile.id){
                broadcast('look',ownLook());
                for(const peer of channels.keys())if(peer!==id)broadcast('hello',{to:peer})
            }else broadcast('hello',{to:id});
            syncVoice()
        }else if(['CLOSED','CHANNEL_ERROR','TIMED_OUT'].includes(status)){
            closePeer(id);$('status').textContent='Reconnecting…'
        }
    });
}
let version=0;
async function refresh(){
    if(live)return campusLive.send('sync');
    const next=++version;
    const [s,people,messages]=await Promise.all([
        read(db.from('sessions').select('*').eq('id',sid).single()),
        read(db.from('e3_presence').select('*').eq('session_id',sid)),
        read(db.from('chat_messages').select('id,user_id,message').eq('session_id',sid).order('created_at',{ascending:false}).limit(60))
    ]);
    if(next!==version)return;
    if(s.status!=='active'){stopVoice();location.replace('dashboard.html');return}
    deck=s.deck;slide=s.slide-1;
    $('title').textContent=s.title;
    online=people.filter(p=>Date.parse(p.seen)>Date.now()-60000).map(p=>({...p,dance:poses.get(p.user_id)?.dance||0}));
    const self=people.find(p=>p.user_id===profile.id);
    if(!self)throw Error('Room access unavailable');
    hand=self.hand;seat=self.presenting?12:self.seat;
    if(self.silenced||(!self.voice&&!$('voice').disabled&&stream))stopVoice();
    $('voice').hidden=self.silenced;
    $('status').textContent=online.length+' online';
    $('roster').replaceChildren();
    for(const p of online){
        const item=node('p',p.name+' · Online'+(p.presenting?' · Presenting':p.inside?' · E-3':' · Campus')+(p.user_id===profile.id?' · You':'')+(p.hand?' · Hand raised':'')+(p.voice?' · Mic on':''));
        if(host&&p.user_id!==profile.id)item.append(node('button',p.silenced?'Allow mic':'Mute',()=>update('mute',p.user_id).catch(report)));
        $('roster').append(item);
        if(!channels.has(p.user_id))subscribePerson(p.user_id);
    }
    showOffline();
    for(const [id,ch] of channels)if(!online.some(p=>p.user_id===id)){
        poses.delete(id);closePeer(id);appearances.delete(id);db.removeChannel(ch);channels.delete(id);
    }
    room?.sync(rosterModels());
    syncVoice();mixVoice();
    const names=new Map(people.map(p=>[p.user_id,p.name]));
    lectureChat(messages,names);
    render();
}
async function connect(){
    if(!sid){location.replace('dashboard.html');return}
    ({db,profile}=await account());
    loadAppearance();
    const s=await read(db.from('sessions').select('*').eq('id',sid).single());
    host=s.teacher_id===profile.id&&['teacher','admin'].includes(profile.role);
    await action(db,sid,'join');
    try{await action(db,sid,inCourtyard?'campus':'enter')}catch(e){
        if(/operation denied/i.test(e.message))throw Error('Check E-3 access and confirm Upgrade-Board.sql has been applied.');
        throw e
    }
    const pref=await read(db.from('user_settings').select('settings').eq('user_id',profile.id).maybeSingle());
    $('shirt').value=pref?.settings.shirt||'#006c65';
    await action(db,sid,'color',$('shirt').value);
    $('finish').hidden=!host;
    if(!s.deck[0]?.startsWith('slide:'))$('deck').value=s.deck.join('\n---\n');
    $('chat').hidden=$('people').hidden=false;
    let delay;
    const watch=db.channel('lecture-'+sid);
    for(const table of ['sessions','chat_messages','e3_presence']){
        watch.on('postgres_changes',{event:'*',schema:'public',table,filter:(table==='sessions'?'id':'session_id')+'=eq.'+sid},()=>{
            clearTimeout(delay);delay=setTimeout(()=>refresh().catch(report),150);
        });
    }
    watch.subscribe(status=>{
        if(status==='SUBSCRIBED')refresh().catch(report);
        else $('status').textContent='Reconnecting…';
    });
    await refresh();
    const others=online.filter(p=>p.user_id!==profile.id&&!!p.inside!==inCourtyard);
    if(others.length&&inCourtyard)spawn={...campusStart,x:6.4+(others.length%2?-.8:.8),z:29-1.15*(Math.floor((others.length-1)/2)%5),yaw:Math.PI};
    setInterval(async()=>{
        try{await action(db,sid,'pulse');await refresh()}
        catch(e){
            stopVoice();
            if(e.message==='Rejoin the lecture')location.reload();
            else refresh().catch(()=>{$('status').textContent='Connection lost · Reload to retry'});
        }
    },20000);
}
$('exit').onclick=async()=>{
    stopVoice();
    if(live)campusLive.leave();else if(db)await action(db,sid,'leave').catch(()=>{});
    location.href=(guest||live)?'guide.html':'dashboard.html';
};

$('sit').onclick=sit;
$('hand').onclick=()=>update('hand',!hand).catch(report);
$('prev').onclick=()=>update('slide',slide).catch(report);
$('next').onclick=()=>update('slide',slide+2).catch(report);
$('quality').onchange=graphics;
$('camera').onclick=()=>room.reset();
$('upload').onclick=async()=>{
    if(seat!==12)return;
    $('upload').disabled=true;
    if(document.pointerLockElement)document.exitPointerLock();
    try{
        if(live)await campusLive.send('prepare');
        const slides=await uploadSlides([...$('files').files],db,sid,text=>$('progress').textContent=text);
        if(seat!==12)throw Error('Your screen connection ended.');
        await update('deck',slides);
        $('progress').textContent=guest?'Ready · Private rehearsal':'Presentation shared';
    }catch(e){$('progress').textContent=e.message}
    finally{$('upload').disabled=false}
};
$('publish').onsubmit=e=>{e.preventDefault();if(seat===12)update('deck',$('deck').value).catch(report)};
$('finish').onclick=()=>{if(confirm('End the lecture for everyone?'))update('end').catch(report)};
$('send').onsubmit=async e=>{
    e.preventDefault();
    try{await update('chat',$('message').value.trim());$('message').value=''}catch(e){report(e)}
};
for(const [button,panel] of Object.entries({show:'presentation',settings:'preferences',chat:'discussion',people:'list'}))
    $(button).onclick=()=>openPanel(panel);
async function enter(){
    const access=await window.campusAccess;
    if(!access)return;
    if(guest&&access.account)profile.id=access.account;
    drawPlan($('plan'),choose);
    if(window.simadCrest)await simadCrest.decode().catch(()=>{});
    if(guest){
        if(location.protocol!=='file:'){
            const link=node('a','Join multiplayer campus');link.href='room.html?live';
            $('list').insertBefore(link,$('roster'));
        }
        loadAppearance();$('chat').onclick=()=>notice('Chat is available in a live class.');}
    else if(live)await campusLive.start();else await connect();
    bindProfile();bindSound();
    $('tools').hidden=false;
    $('quality').value=params.has('lite')?'-1':params.has('cpu')||location.hash==='#cpu'?'3':navigator.connection?.saveData?'0':'1';
    if(inCourtyard&&spawn){
        const landing=readHallPose(spawn.x,spawn.z);
        if(landing){currentHall=landing.g;spawn={...spawn,...landing}}
    }
    await graphics();spawn=null;
    if(live&&signedCampus&&params.has("profile")){history.replaceState(null,"","room.html?live");openEditor()}
}
enter().catch(e=>{
    $('status').textContent='Unable to join';
    $('loader').hidden=false;
    const back=node('a','Return home');back.href='index.html';
    $('loader').replaceChildren(node('span',e.message+' '),node('button','Retry',()=>location.reload()),' ',back);
});











