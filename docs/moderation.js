// The server sends only public lock labels. The contact number is returned
// exclusively to the player whose movement is on hold.
const campusControls=(()=>{
 let admin=false,locks=new Map(),hold=null,selected='',inviteRef='',inviteTimer,holdSig='',lockedSig='',kissing=false;
 const name=i=>i===12?'Presenter':desks[i].label;
 const label=i=>locks.has(i)?'Locked by '+locks.get(i):'';
 function playerButton(p){
    const line=node('p',p.name+(p.is_admin?' · Admin':'')+(p.user_id===profile.id?' · You':'')+
       (p.inside?' · '+destination.code:' · Campus')+(p.presenting?' · Presenting':'')+(p.hand?' · Hand raised':'')+
       (p.voice?' · Mic on':'')+(p.restricted?' · Restricted':''));
    if(admin&&!p.is_admin&&p.user_id!==profile.id)
       line.append(' ',node('button','Manage',()=>select(p.user_id)));
    return line;
 }
 function select(id){
    const target=online.find(p=>p.user_id===id);
    if(!admin||!target||target.is_admin||id===profile.id)return false;
    selected=id;
    $('selectedPlayer').textContent=target.name;
    $('targetInfo').textContent=target.restricted?'Movement is already restricted. Use Active restrictions to release them.':
       'Pause movement and seat changes. Chat, voice and exit stay available.';
    $('holdAction').hidden=!!target.restricted;
    $('activeHolds').hidden=!target.restricted;
    $('duration').value='5';
    openPanel('managePlayer');
    return true
 }
 function seatControls(){
    const group=$('seatLocks');group.replaceChildren();
    for(const index of [12,...desks.map((_,i)=>i)]){
        const locked=locks.has(index),occupant=online.find(p=>p.seat===index&&p.user_id!==profile.id);
        const button=node('button','',async()=>{
            button.disabled=true;
            try{await campusLive.send(locked?'unlockSeat':'lockSeat',index)}
            catch(e){report(e)}finally{button.disabled=false}
        });
        button.append(node('b',name(index)),node('span',locked?label(index)+' · Unlock':occupant?'Occupied':'Lock'));
        button.setAttribute('aria-pressed',String(locked));
        button.disabled=!!occupant&&!locked;
        group.append(button);
    }
    $('unlockAll').disabled=!locks.size;
 }
 async function loadHolds(){
    const group=$('holds');
    group.textContent='Checking restrictions…';
    try{
       const {holds}=await campusLive.manage();
       group.replaceChildren();
       if(!holds.length)group.textContent='No movement restrictions.';
       for(const row of holds){
          const line=node('div','');
          const time=new Date(row.until_ms).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
          const release=node('button','Release',async()=>{
              release.disabled=true;
              try{await campusLive.send('restore',row.ref);await loadHolds()}
              catch(e){report(e)}finally{release.disabled=false}
          });
          line.append(node('span',row.name+' · '+row.label+' · until '+time),release);group.append(line);
       }
    }catch(e){group.textContent=e.message}
 }
 function manage(){
    if(!admin)return;
    openPanel('adminPanel');seatControls();loadHolds();
 }
 function dances(){
    const group=$('nearby');
    group.replaceChildren();
    group.hidden=!admin;
    if(!admin)return;
    const here=room.state();
    const nearby=online.filter(p=>p.user_id!==profile.id&&!!p.inside!==inCourtyard&&p.seat===null&&p.pose)
       .map(p=>{const [x,z]=JSON.parse(p.pose);return {p,d:Math.hypot(here.x-x,here.z-z)}})
       .filter(v=>v.d<=2.5).sort((a,b)=>a.d-b.d);
    group.append(node('small','NEARBY'));
    if(!nearby.length)group.append(node('p','Stand within 2.5 m of someone to send an air kiss.'));
    else for(const {p} of nearby){
       const button=node('button','Kiss '+p.name,async()=>{
           button.disabled=true;
           try{
               await campusLive.send('inviteKiss',p.user_id);
               $('moves').close();notice('Invitation sent · Waiting for '+p.name)
           }catch(e){report(e)}finally{button.disabled=false}
       });
       group.append(button);
    }
 }
 function invitation(invite){
    if(!invite){
       inviteRef='';clearTimeout(inviteTimer);$('kissInvite').close();return;
    }
    const person=online.find(p=>p.user_id===invite.sender);
    if(!person||inviteRef===invite.ref)return;
    inviteRef=invite.ref;
    $('kissText').textContent=person.name+' wants to blow you an air kiss.';
    for(const id of ['declineKiss','acceptKiss'])$(id).onclick=async()=>{
        $('kissInvite').close();
        try{await campusLive.send('answerKiss',{ref:invite.ref,accept:id==='acceptKiss'})}
        catch(e){report(e)}
    };
    openPanel('kissInvite');
    clearTimeout(inviteTimer);inviteTimer=setTimeout(()=>$('kissInvite').close(),invite.remaining)
 }
 function update(me,data){
    admin=!!me.is_admin;
    $('adminOpen').hidden=!admin;
    const signature=JSON.stringify(data.locks||[]);
    const changed=signature!==lockedSig;
    lockedSig=signature;
    locks=new Map((data.locks||[]).map(v=>[v.seat,v.label]));
    if(changed&&$('adminPanel').open)seatControls();
    const previous=hold;
    hold=data.hold||null;
    if(holdSig!==(hold?.ref||'')){
        holdSig=hold?.ref||'';
        const banner=$('movementHold');banner.hidden=!hold;
        banner.replaceChildren();
        if(hold){
            const until=new Date(hold.until_ms).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
            banner.append(node('b',hold.label+' restricted your movement until '+until+'.'));
            if(/^\+?[0-9]{7,15}$/.test(hold.contact)){
                const a=node('a','Contact on WhatsApp '+hold.contact);
                a.href='https://wa.me/'+hold.contact.replace(/^\+/,'');a.rel='noreferrer noopener';a.target='_blank';banner.append(a)
            }
            if(danceMode)setDance(0);
            room?.unlock();
        }else if(previous)notice('Movement restored.');
    }
    invitation(data.invite);
    if(me.kissing&&!kissing){kissing=true;setDance(5)}
    if(!me.kissing&&kissing){kissing=false;if(danceMode===5)setDance(0)}
    return changed||!!previous!==!!hold;
 }
 $('adminOpen').onclick=manage;
 $('activeHolds').onclick=()=>{$('managePlayer').close();manage()};
 $('unlockAll').onclick=async()=>{
    if(!admin||!confirm('Unlock every seat, including the presenter chair?'))return;
    try{await campusLive.send('unlockAll')}catch(e){report(e)}
 };
 $('restrictPlayer').onclick=async()=>{
    $('restrictPlayer').disabled=true;
    try{
       await campusLive.send('restrict',{target:selected,minutes:Number($('duration').value)});
       $('managePlayer').close();
       if($('list').open)$('list').close();
       notice('Movement restricted. Open Participants to release early.')
    }catch(e){report(e)}finally{$('restrictPlayer').disabled=false}
 };
 return {update,select,dances,playerButton,label,get admin(){return admin},get frozen(){return !!hold}};
})();
