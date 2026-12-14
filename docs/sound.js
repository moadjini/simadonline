// Proximity is a classroom mixing rule. Mics always require explicit input.
function nearbyGain(here,there,hasBoard){
    if(hasBoard)return 1;
    if(!here||!there)return 0;
    const distance=Math.hypot(here.x-there.x,here.z-there.z);
    const t=Math.max(0,Math.min(1,(14-distance)/8));
    return t*t*(3-2*t)
}
function gainFor(id){
    const person=online.find(p=>p.user_id===id);
    if(!person||!!person.inside===inCourtyard)return 0;
    const pose=poses.get(id),desk=desks[person.seat];
    const them=desk?{x:desk.x,z:desk.z+.62}:pose&&pose.outside===inCourtyard&&performance.now()-pose.time<12000?pose:null;
    const me=desks[seat];
    return nearbyGain(me?{x:me.x,z:me.z+.62}:room?.state()||(inCourtyard?campusStart:classEntrance),them,!inCourtyard&&(seat===12||person.presenting))
}
function mixVoice(){
    for(const link of peers.values()){
        const gain=gainFor(link.id);
        if(link.track&&link.track.enabled!==(gain>0))link.track.enabled=gain>0;
        if(link.output)link.output.gain.value=speakers&&link.pc.connectionState!=='connected'?gain*Number($('volume').value)/100:0;
        if(link.audio){
            const target=speakers?gain*Number($('volume').value)/100:0;
            link.audio.muted=!!link.direct||!target;
            if(link.direct){
                link.direct.gain.setTargetAtTime(target,contextAudio.currentTime,.045)
            }else{
                try{link.audio.volume=target}catch{}
            }
        }
    }
}
// One send-only audio connection per listener. Receiving never needs microphone access.
let speakers=true,contextAudio,monitor,meterTimer;
function audioContext(){
    if(!contextAudio||contextAudio.state==='closed'){
        contextAudio=new AudioContext();workletReady=null
    }
    contextAudio.resume().catch(()=>{});
    return contextAudio
}
function resumeSpeakers(){
    if(!speakers)return;
    audioContext();
    for(const link of peers.values())if(link.audio?.paused){
        link.audio.play().catch(()=>{
            if(peers.get(link.key)!==link||link.alerted)return;
            link.alerted=true;notice('Tap the speaker to allow audio.')
        })
    }
}
function applyVolume(){
    const volume=Number($('volume').value)/100;
    $('speaker').setAttribute('aria-pressed',String(speakers));
    label('speaker',speakers?'Mute speakers':'Enable speakers');
    $('audioInfo').textContent=(speakers?'Speakers · '+Math.round(volume*100)+'%':'Speakers muted')+' · '+(stream?(guest?'Local mic test':'Mic on'):'Mic off');
    mixVoice();
    if(speakers&&[...peers.values()].some(l=>l.audio))resumeSpeakers()
}
function closeOne(key){
    const link=peers.get(key);if(!link)return;
    peers.delete(key);clearTimeout(link.timeout);clearTimeout(link.recover);
    link.source?.disconnect();link.direct?.disconnect();link.output?.disconnect();link.track?.stop();link.pc.close();
    if(link.audio){link.audio.srcObject=null;link.audio.remove()}
}
function closePeer(id){closeOne('in'+id);closeOne('out'+id)}
function stopVoice(){
    stopRelay();clearInterval(meterTimer);monitor?.disconnect();monitor=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    for(const key of peers.keys())if(key.startsWith('out'))closeOne(key);
    label('voice',guest?'Test microphone locally':'Turn on microphone');
    $('voice').setAttribute('aria-pressed','false');$('micLevel').hidden=true;applyVolume()
}
function linkFor(id,out,token){
    const key=(out?'out':'in')+id;
    closeOne(key);
    const pc=new RTCPeerConnection({iceServers:window.campusConfig?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]});
    const link={pc,key,token,id};peers.set(key,link);
    pc.onconnectionstatechange=()=>{
        if(peers.get(key)!==link)return;
        clearTimeout(link.recover);
        if(pc.connectionState==='failed'||pc.connectionState==='disconnected'){
            link.recover=setTimeout(()=>{
                if(peers.get(key)!==link||pc.connectionState==='connected')return;
                if(link.secret)relayIfNeeded(link);
                else if(out){closeOne(key);syncVoice()}
            },pc.connectionState==='failed'?0:1400)
        }
        if(pc.connectionState==='connected'){clearTimeout(link.timeout);link.relay=false}
        mixVoice()
    };
    link.timeout=setTimeout(()=>{if(peers.get(key)===link&&pc.connectionState!=='connected'){
        if(link.secret)relayIfNeeded(link);else{closeOne(key);if(out)syncVoice()}
    }},11000);
    if(!out)pc.ontrack=e=>{
        if(e.track.kind!=='audio'||peers.get(key)!==link)return;
        const audio=link.audio=document.createElement('audio');
        audio.srcObject=new MediaStream([e.track]);audio.autoplay=true;
        audio.setAttribute('playsinline','');document.body.append(audio);
        // Route through a GainNode where HTML media volume is read-only.
        try{
            const ctx=audioContext();
            if(ctx.state==='running'){
                link.source=ctx.createMediaStreamSource(audio.srcObject);
                link.direct=ctx.createGain();link.direct.gain.value=0;
                link.source.connect(link.direct).connect(ctx.destination)
            }
        }catch{link.direct=null}
        applyVolume()
    };
    return link
}
async function publishDescription(link){
    const {pc,key,id,token}=link;
    await pc.setLocalDescription();
    if(pc.iceGatheringState!=='complete')await new Promise(done=>{
        const timeout=setTimeout(done,1700);
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete'){clearTimeout(timeout);done()}}
    });
    const pub=await keyShare(link);
    if(peers.get(key)!==link)return;
    const description=pc.localDescription.toJSON();
    link.noIce=!description.sdp.includes('a=candidate:');
    broadcast('signal',{to:id,token,pub,description});
    pc.onicecandidate=e=>{
        if(e.candidate&&peers.get(key)===link)broadcast('ice',{to:id,token,candidate:e.candidate.toJSON()})
    }
}
function callStudent(id){
    if(!stream||peers.has('out'+id)||!window.RTCPeerConnection)return;
    const link=linkFor(id,true,crypto.randomUUID());
    link.track=stream.getAudioTracks()[0].clone();
    link.track.enabled=gainFor(id)>0;
    link.pc.addTransceiver(link.track,{direction:'sendonly',streams:[new MediaStream([link.track])]});
    publishDescription(link).catch(()=>{if(peers.get(link.key)===link)closeOne(link.key)})
}
function receiveIce(id,payload){
    if(payload?.to!==profile.id||!payload.candidate)return;
    const link=['in','out'].map(k=>peers.get(k+id)).find(p=>p&&p.token===payload.token);
    if(!link)return;
    if(link.pc.remoteDescription)link.pc.addIceCandidate(payload.candidate).catch(()=>{});
    else (link.queue??=[]).push(payload.candidate)
}
async function receiveSound(id,payload){
    if(!window.RTCPeerConnection||payload?.to!==profile.id||id===profile.id)return;
    const p=online.find(x=>x.user_id===id);
    if(!p||!!p.inside===inCourtyard)return;
    const {description,token}=payload;
    if(!description||typeof token!=='string'||typeof description.sdp!=='string'||description.sdp.length>24000)return;
    let link;
    try{
        if(description.type==='offer'){
            if(!p.voice||p.silenced){
                await refresh();
                if(!online.some(x=>x.user_id===id&&x.voice&&!x.silenced))return
            }
            link=linkFor(id,false,token);await link.pc.setRemoteDescription(description);await pairWith(link,payload.pub);
            await publishDescription(link)
        }else if(description.type==='answer'){
            link=peers.get('out'+id);
            if(link?.token===token&&link.pc.signalingState==='have-local-offer'){
                await link.pc.setRemoteDescription(description);await pairWith(link,payload.pub);
                if(link.noIce||!description.sdp.includes('a=candidate:'))relayIfNeeded(link)
            }
        }
        if(link?.pc.remoteDescription&&link.queue){
            for(const c of link.queue)await link.pc.addIceCandidate(c).catch(()=>{});
            link.queue=[]
        }
    }catch{if(link&&peers.get(link.key)===link)closeOne(link.key)}
}
function syncVoice(){
    if(guest)return;
    const me=online.find(p=>p.user_id===profile.id);
    for(const p of online){
        if(p.user_id===profile.id)continue;
        if(!!p.inside===inCourtyard){closePeer(p.user_id);continue}
        if(!p.voice||p.silenced)closeOne('in'+p.user_id);
        if(stream&&me?.voice&&!me.silenced&&channels.get(profile.id)?.state==='joined'&&channels.get(p.user_id)?.state==='joined')callStudent(p.user_id)
    }
}
function bindSound(){
    stopVoice();
    if(!guest){
        for(const event of ['pointerdown','keydown'])window.addEventListener(event,resumeSpeakers);
        document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeSpeakers()})
    }
    if(!guest){
        setInterval(mixVoice,350);
        setInterval(()=>{if(stream&&!transitioning)syncVoice()},4000)
    }
    $('speaker').onclick=()=>{
        const blocked=[...peers.values()].some(l=>l.alerted&&l.audio?.paused);
        audioContext();speakers=blocked||!speakers;
        if(speakers&&!$('volume').valueAsNumber)$('volume').value=85;
        applyVolume();notice(speakers?'Speakers on':'Speakers muted')};
    $('volume').oninput=()=>{speakers=Number($('volume').value)>0;applyVolume()};
    $('tone').onclick=()=>{
        const ctx=audioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();
        speakers=true;if(!$('volume').valueAsNumber)$('volume').value=50;applyVolume();
        gain.gain.setValueAtTime(.12*$('volume').valueAsNumber/100,ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.45);
        osc.frequency.value=523;osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.5)
    };
    $('voice').onclick=async()=>{
        $('voice').disabled=true;
        try{
            if(stream){stopVoice();if(!guest)await update('voice',false);return}
            if(!navigator.mediaDevices?.getUserMedia||(!guest&&!window.RTCPeerConnection))throw Error('Voice needs HTTPS or localhost and a compatible browser.');
            const ctx=audioContext();
            stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
            const analyser=ctx.createAnalyser();analyser.fftSize=256;
            monitor=ctx.createMediaStreamSource(stream);monitor.connect(analyser);
            const data=new Float32Array(256);
            meterTimer=setInterval(()=>{analyser.getFloatTimeDomainData(data);$('level').value=Math.min(1,Math.max(...data.map(Math.abs))*4)},90);
            stream.getAudioTracks()[0].onended=()=>{stopVoice();if(!guest)update('voice',false).catch(report)};
            label('voice',guest?'Stop mic test':'Mute microphone');
            $('voice').setAttribute('aria-pressed','true');$('micLevel').hidden=false;
            if(guest)notice('Private mic test · Only you see the level.');
            else await update('voice',true);
            applyVolume();syncVoice()
        }catch(e){
            stopVoice();
            const hints={NotAllowedError:'Allow microphone access for this site in browser settings, then retry.',NotFoundError:'No microphone found. Connect one and try again.',NotReadableError:'Microphone is busy. Close other apps using it and retry.'};
            report(hints[e.name]?Error(hints[e.name]):e)
        }finally{$('voice').disabled=false}
    };
    window.addEventListener('pagehide',()=>{stopVoice();for(const key of peers.keys())closeOne(key);contextAudio?.close()})
}




