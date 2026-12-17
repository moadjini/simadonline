// The server identifies tabs by random visit secrets. The worker verifies account and admin requests independently.
const campusLive=(()=>{
 const key=crypto.randomUUID?.()||'offline',headers={'X-Visit':key,'Content-Type':'application/json'};
 let lookKey='simad-public-look';
 const pending=[],photos=new Map();
 let finished=false,waiting=false,clock,cursor=0,lastPose='',lastPulse=0,lastReply=0,rosterKey='',boardKey='',chain=Promise.resolve();
 async function request(args,path='',bytes=null){
    const res=await fetch('/live'+path,{method:'POST',headers:bytes?{...headers,'Content-Type':'image/jpeg'}:headers,
     body:bytes||JSON.stringify(args),signal:AbortSignal.timeout(bytes?25000:9000)});
    if(res.status===401){finished=true;window.campusLogout?.();throw Error('Sign in again with Google.')}
    if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||'Unable to reach the shared campus.');
    return res.headers.get('Content-Type')?.startsWith('image/')?res.blob():res.json()
 }
 function spawnPoint(inside,players){
    const base=inside?classEntrance:campusStart;
    const occupied=players.filter(p=>!!p.inside===inside&&p.user_id!==profile.id&&p.pose&&p.seat===null).map(p=>JSON.parse(p.pose));
    const options=inside?[[0,0],[-2,-.3],[-3.7,0],[-5.4,-.4],[-6.7,0]]:[[0,0],[-.75,-3.2],[.85,-3.6],[-1.1,-5.4],[1.15,-5.7],[.1,-7.6]];
    const [dx,dz]=options.find(([u,v])=>!(inside?blocked(base.x+u,base.z+v):outsideBlocked(base.x+u,base.z+v))&&occupied.every(([x,z])=>Math.hypot(base.x+u-x,base.z+v-z)>1.35))||options[0];
    const start={...base,x:base.x+dx,z:base.z+dz};
    if(!inside&&occupied.length&&dx!==0){
      const [x,z]=occupied[0];start.yaw=Math.atan2(start.x-x,start.z-z);start.pitch=-.04
    }
    return start
 }
 function place(){
   if(!room)return;
   for(const [id,p] of poses)if(p.outside===inCourtyard)room.move(id,p.x,p.z,p.r)
 }
 let historyLoaded=false;
 function receive(e){
    if(e.seq<=cursor)return;
    cursor=e.seq;
    const person=online.find(p=>p.user_id===e.sender);
    if(e.kind==='chat'){
      appendChat(person?.name||'Visitor',e.body,e.sender===profile.id,historyLoaded)
    }else if(person){
      const payload=JSON.parse(e.body);
      if(e.kind==='ice')receiveIce(e.sender,payload);
      if(e.kind==='signal')receiveSound(e.sender,payload).catch(()=>{});
      if(e.kind==='voice-frame')playPacket(e.sender,payload).catch(()=>{})
    }
 }
 function apply(data){
    const {id,players,board,events}=data;
    lastReply=performance.now();
    profile.id=id;
    visitors=players;
    const self=players.find(p=>p.user_id===id);
    if(self.inside)selectClass(classroomFor(self.class_id??0));
    online=players.filter(p=>p.inside===self.inside&&p.class_id===self.class_id).map(p=>({...p,presenting:p.seat===12,dance:p.kissing?5:p.restricted?0:p.pose?JSON.parse(p.pose)[3]||0:0}));
    const me=online.find(p=>p.user_id===profile.id);
    const controlsChanged=campusControls.update(me,data);
    $('status').textContent=visitors.length+' online';
    const elsewhere=visitors.filter(p=>p.inside!==self.inside||p.class_id!==self.class_id);
    const sig=JSON.stringify([online.map(({pose,...person})=>person),elsewhere.map(p=>[p.user_id,p.name,p.inside,p.class_id])]);
    const slideKey=JSON.stringify(board||null);
    if(controlsChanged||sig!==rosterKey||slideKey!==boardKey){
      rosterKey=sig;boardKey=slideKey;
      hand=!!me.hand;seat=me.seat;
      deck=board?.deck?board.deck.split('\n---\n'):[roomName(),'Walk up to the digital screen and press E to present.'];
      slide=Math.min(board?.page||0,deck.length-1);
      if(!me.voice&&stream&&!$('voice').disabled)stopVoice();
      $('roster').replaceChildren();
      for(const [id] of channels)if(!online.some(p=>p.user_id===id)){
        closePeer(id);channels.delete(id);poses.delete(id);appearances.delete(id);photos.delete(id)
      }
      for(const p of online){
        const id=p.user_id;
        channels.set(id,{state:'joined'});
        $('roster').append(campusControls.playerButton(p));
        if(id!==profile.id&&photos.get(id)!==p.photo_id){
           photos.set(id,p.photo_id);appearances.delete(id);
           if(p.photo_id)request({op:'photo',arg:p.photo_id}).then(({face})=>{
              if(photos.get(id)===p.photo_id){appearances.set(id,{face});room?.sync(rosterModels())}
           }).catch(()=>photos.delete(id))
        }
      }
      if(elsewhere.length){
          $('roster').append(node('h3','Elsewhere on campus'));
          for(const p of elsewhere)$('roster').append(node('p',p.name+' · '+(p.inside?classroomFor(p.class_id)?.code||'Classroom':'Campus')))
      }
      showOffline();room?.sync(rosterModels());render()
    }
    for(const p of online){
      if(p.user_id===profile.id||!p.pose)continue;
      const [x,z,r]=JSON.parse(p.pose),old=poses.get(p.user_id);
      poses.set(p.user_id,{x,z,r,time:performance.now(),outside:!p.inside});
      if(Boolean(p.inside)!==inCourtyard&&(!old||old.x!==x||old.z!==z||old.r!==r||old.outside!==inCourtyard))
        room?.move(p.user_id,x,z,r)
    }
    syncVoice();mixVoice();events.forEach(receive);
    historyLoaded=true
 }
 const coords=p=>[p.x,p.z,p.yaw+Math.PI,danceMode===5?0:danceMode].map(x=>+x.toFixed(3));
 const identity=()=>({name:profile.display_name,color:$('shirt').value,...ownLook(),inside:!inCourtyard,classId:destination.key});
 async function exchange(op,arg){
    if(finished)return;
    if(op==='campus'||op==='enter'||(op==='voice'&&!arg))pending.length=0;
    const state=room?.state()||spawn||(inCourtyard?campusStart:classEntrance);
    let pose=coords(state);
    if(op==='enter'||op==='campus'){
       spawn=op==='enter'?spawnPoint(true,visitors.filter(p=>p.class_id===destination.key)):campusExit();
       pose=coords(spawn)
    }
    const now=performance.now(),serialized=JSON.stringify(pose);
    if(op==='sync'&&lastPose===serialized&&now-lastPulse<5000)pose=null;
    const packets=[];
    if(op==='sync'){
       // Send connection negotiation before audio. Drop stale sound instead of
       // playing a backlog when the listener reconnects.
       let size=0;
       while(pending.length&&packets.length<24){
           const next=pending[0];
           if(next.expires&&next.expires<now){pending.shift();continue}
           const bytes=JSON.stringify(next).length;
           if(size+bytes>180000)break;
           packets.push(pending.shift());size+=bytes
       }
    }
    let data;
    const crossing=op==='enter'||op==='campus';
    try{data=await request({op,arg,pose,cursor:crossing?0:cursor,packets})}
    catch(e){
       if(e.message==='Visit expired'&&!finished){
         const hadMic=!!stream;
         stopVoice();rosterKey='';lastPose='';pending.length=0;
         apply(await request({op:'join',arg:identity(),pose:coords(state),cursor}));
         notice(hadMic?'Reconnected · Mic off. Tap the mic to speak.':'Reconnected to campus.');if(op==='sync')return
       }
       throw e
    }
    if(finished)return;
    if(pose&&['sync','join','enter','campus'].includes(op)){lastPulse=now;lastPose=serialized}
    if(crossing){
       cursor=0;historyLoaded=false;rosterKey='';boardKey='';
       historyList.replaceChildren();chatFeed.replaceChildren();
       $('chat').classList.remove('unread');$('message').value='';
       for(const id of channels.keys())closePeer(id);
       poses.clear()
    }
    apply(data)
 }
 function send(op,arg){
    const next=chain.then(()=>exchange(op,arg));chain=next.catch(()=>{});return next
 }
 function signal(kind,data){
    if(kind==='voice-frame'){
      // Coalesce only frames already waiting for the next poll. This keeps
      // a room of listeners within the worker's 24-message sync budget.
      const now=performance.now();
      for(const chunk of data.chunks){
        const link=peers.get('out'+chunk.to);
        const queued=link?.batch&&pending.find(p=>p.kind===kind&&p.to===chunk.to&&p.data.chunks[0].token===chunk.token);
        if(queued){
          if(queued.expires<=now)queued.data.chunks.length=0;
          queued.data.chunks.push(chunk);
          if(queued.data.chunks.length>7)queued.data.chunks.shift();
          queued.expires=now+420
        }else pending.push({to:chunk.to,kind,expires:now+420,data:{chunks:[chunk]}})
      }
    }else if(kind==='signal'||kind==='ice'){
      const i=pending.findIndex(p=>p.kind==='voice-frame');
      pending.splice(i<0?pending.length:i,0,{to:data.to,kind,data})
    }else return;
    while(pending.length>144){
        const i=pending.findIndex(p=>p.kind==='voice-frame');
        pending.splice(Math.max(i,0),1)
    }
    if(!waiting&&!finished){clearTimeout(clock);clock=setTimeout(poll,6)}
 }
 async function poll(){
    if(finished||waiting)return;
    waiting=true;
    try{await send('sync')}catch(e){
        $('status').textContent=navigator.onLine?'Reconnecting…':'Offline';
        // Idle players send their position infrequently. Measure outages from
        // the last good response rather than the last change in position.
        if(stream&&performance.now()-lastReply>12000){
            stopVoice();notice('Connection lost · Mic off. Tap the mic after reconnecting.')
        }
    }finally{
        waiting=false;
        // A working direct or socket connection doesn't need rapid database
        // polling. Signalling and fallback packets still wake the poll early.
        const delayed=[...peers.values()].some(l=>!l.track&&l.lastPollAudio&&performance.now()-l.lastPollAudio<1800);
        const delay=pending.length?8:delayed?45:document.hidden?2500:online.length>1?175:950;
        if(!finished)clock=setTimeout(poll,delay)
    }
 }
 function leave(){
    if(finished)return;finished=true;clearTimeout(clock);
    fetch('/live',{method:'POST',headers,body:'{"op":"leave"}',keepalive:true}).catch(()=>{})
 }
 async function start(){
    const access=await window.campusAccess;
    if(access.signedIn){
       lookKey+='-'+access.account;
       const attach=session=>{
          if(session?.access_token&&session.user?.id===access.account)headers.Authorization='Bearer '+session.access_token;
          else delete headers.Authorization;
       };
       attach(access.session);
       access.db.auth.onAuthStateChange((_,session)=>attach(session));
    }
    let local;
    const account=await request({op:'profile'});
    signedCampus=account.signedIn;
    $('accountBar').hidden=!access.signedIn;
    $('accountState').textContent=access.signedIn?'Google connected':'Local preview';
    if(access.signedIn)accountLink();
    try{local=signedCampus?account.saved:JSON.parse(localStorage.getItem(lookKey)||'null')}catch{}
    profile.display_name=(access.profile?.display_name||local?.name||'Student '+key.slice(0,4).toUpperCase()).slice(0,36);
    if(local){
       if(signedCampus)localFace=savedPortrait=local.portrait||'';
       currentLook.gender=avatarGender(local.gender);currentLook.style=local.style;currentLook.skin=local.skin;$('shirt').value=local.color}
    $('title').textContent=roomName();
    $('discussion').querySelector('h2').textContent='Public campus chat';
    $('list').querySelector('h2').textContent='Shared campus';
    $('shareLabel').lastChild.textContent=' Share this photo with everyone on the public campus';
    $('finish').hidden=true;

    await send('join',identity());
    const me=online.find(p=>p.user_id===profile.id);
    if(me?.restricted&&me.pose){
       inCourtyard=!me.inside;
       const [x,z,r]=JSON.parse(me.pose);
       spawn={x,z,yaw:r-Math.PI,pitch:0};
    }else spawn=spawnPoint(!inCourtyard,online);
    if(lastPose!==JSON.stringify(coords(spawn)))await send('sync');
    addEventListener('pagehide',leave);
    addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){clearTimeout(clock);poll()}});
    clock=setTimeout(poll,350)
 }
 return {start,send,signal,leave,place,manage:()=>request({op:'manage'}),
   upload:(file,blob)=>request({},'?page='+file,blob),
   page:file=>request({},'?page='+file),
   save:async arg=>{
     const access=await window.campusAccess;
     if(access.signedIn&&arg.name!==access.profile.display_name){
        const saved=await read(access.db.from('profiles').update({display_name:arg.name})
            .eq('id',access.account).select('display_name').single());
        access.profile.display_name=saved.display_name;
     }
     await send('look',arg);
     if(signedCampus)return;
     try{
       localStorage.setItem(lookKey,JSON.stringify({gender:arg.gender,style:arg.style,skin:arg.skin,color:arg.color,name:arg.name}));
     }catch{}
   }
 }
})();
