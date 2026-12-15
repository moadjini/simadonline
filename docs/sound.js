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
// A browser can accept the microphone but disallow RTCPeerConnection. In
// that case exchange only the encryption keys and skip SDP/ICE altogether.
const directReady=l=>l.pc?.connectionState==='connected'&&!l.relayOnly;
function showSoundState(){
    const volume=Number($('volume').value);
    const audible=[...peers.values()].filter(l=>gainFor(l.id)>0);
    const active=audible.filter(l=>directReady(l)||l.relay||l.frames);
    const blocked=speakers&&audible.some(l=>!l.track)&&
        (contextAudio?.state!=='running'||audible.some(l=>l.alerted&&l.audio?.paused&&!l.direct));
    $('unlockSound').hidden=!blocked;
    const state=guest?'':!audible.length?(stream?'Waiting for nearby players':''):
        !active.length?'Connecting voice…':active.some(l=>l.relay||(!directReady(l)&&l.frames))?'Backup voice active':'Direct voice active';
    const description=[speakers?'Speakers '+volume+'%':'Speakers muted',stream?(guest?'Local mic test':'Mic on'):'Mic off',state].filter(Boolean).join(' · ');
    if($('audioInfo').textContent!==description)$('audioInfo').textContent=description
}
function mixVoice(){
    for(const l of peers.values()){
        const gain=gainFor(l.id);
        // Some networks finish negotiation but never deliver a media track.
        // Ask for encrypted backup only after sustained transport mute, never
        // based on how quietly a person is speaking.
        if(directReady(l)&&!l.track&&gain>0&&(!l.receivedTrack||l.receivedTrack.muted||l.receivedTrack.readyState==='ended')){
            const now=performance.now();
            l.stalledSince??=now;
            if(now-l.stalledSince>3000){
                l.stalledSince=now;
                broadcast('signal',{to:l.id,token:l.token,restart:true,relayOnly:true})
            }
        }else l.stalledSince=null;
        if(l.track&&l.track.enabled!==(gain>0))l.track.enabled=gain>0;
        const target=speakers?gain*Number($('volume').value)/100:0;
        const direct=directReady(l);
        if(l.output)l.output.gain.setTargetAtTime(direct?0:target,contextAudio.currentTime,.025);
        if(l.direct)l.direct.gain.setTargetAtTime(direct?target:0,contextAudio.currentTime,.025);
        if(l.audio){
            l.audio.muted=!!l.direct||!target||!direct;
            if(!l.direct)try{l.audio.volume=target}catch{}
        }
    }
}
let speakers=true,contextAudio,monitor,meterTimer;
function audioContext(){
    if(!contextAudio||contextAudio.state==='closed'){
        const Audio=window.AudioContext||window.webkitAudioContext;
        contextAudio=new Audio({latencyHint:'interactive'});workletReady=null;
        contextAudio.onstatechange=showSoundState
    }
    if(contextAudio.state!=='running')contextAudio.resume().catch(()=>{});
    return contextAudio
}
function resumeSpeakers(event){
    if(!speakers||event?.target?.closest?.('#speaker'))return;
    audioContext();
    for(const l of peers.values())if(l.audio?.paused){
        l.audio.play().then(()=>{l.alerted=false}).catch(()=>{
            if(peers.get(l.key)===l&&!l.direct){l.alerted=true;showSoundState()}
        })
    }
}
function applyVolume(){
    $('speaker').setAttribute('aria-pressed',String(speakers));
    label('speaker',speakers?'Mute speakers':'Enable speakers');
    mixVoice();showSoundState();
    if(speakers&&[...peers.values()].some(l=>l.audio))resumeSpeakers()
}
function closeOne(key){
    const l=peers.get(key);if(!l)return;
    peers.delete(key);clearTimeout(l.timeout);clearTimeout(l.recover);
    l.source?.disconnect();l.direct?.disconnect();l.output?.disconnect();l.track?.stop();l.pc?.close();
    if(l.audio){l.audio.srcObject=null;l.audio.remove()}
}
function closePeer(id){closeOne('in'+id);closeOne('out'+id)}
function stopVoice(){
    stopRelay();clearInterval(meterTimer);monitor?.disconnect();monitor=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;
    for(const key of peers.keys())if(key.startsWith('out'))closeOne(key);
    label('voice',guest?'Test microphone locally':'Turn on microphone');
    $('voice').setAttribute('aria-pressed','false');$('micLevel').hidden=true;applyVolume()
}
function attachVoice(l,track){
    if(track.kind!=='audio'||peers.get(l.key)!==l)return;
    l.receivedTrack=track;
    const audio=l.audio=document.createElement('audio');
    audio.muted=true;audio.autoplay=true;audio.setAttribute('playsinline','');
    audio.srcObject=new MediaStream([track]);document.body.append(audio);
    // Build the gain graph even before the first gesture. Resume it on a tap.
    try{
        const ctx=audioContext();
        l.source=ctx.createMediaStreamSource(audio.srcObject);
        l.direct=ctx.createGain();l.direct.gain.value=0;
        l.source.connect(l.direct).connect(ctx.destination)
    }catch{l.direct=null}
    applyVolume()
}
function linkFor(id,out,token,relayOnly=false){
    const key=(out?'out':'in')+id;
    closeOne(key);
    const l={key,token,id,relayOnly:relayOnly||$('backupVoice').checked,queue:[]};
    peers.set(key,l);
    if(out)l.timeout=setTimeout(()=>{
        if(peers.get(key)!==l||directReady(l)||l.secret)return;
        closeOne(key);syncVoice()
    },6000);
    if(l.relayOnly)return l;
    try{
        const pc=l.pc=new RTCPeerConnection({iceServers:window.campusConfig?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]});
        pc.onconnectionstatechange=()=>{
            if(peers.get(key)!==l||l.pc!==pc)return;
            if(directReady(l)){
                clearTimeout(l.recover);clearTimeout(l.timeout);l.relay=false
            }else if(out&&l.secret&&['failed','disconnected'].includes(pc.connectionState)){
                relayIfNeeded(l)
            }
            mixVoice();showSoundState()
        };
        if(!out)pc.ontrack=e=>attachVoice(l,e.track)
    }catch{l.relayOnly=true}
    return l
}
function backupOnly(l){
    l.relayOnly=true;
    l.pc?.close();l.pc=null;
    l.queue.length=0
}
async function publishDescription(l){
    const {pc,key,id,token}=l;
    const pub=await keyShare(l);
    if(peers.get(key)!==l)return;
    let description;
    if(pc){
        try{
            await pc.setLocalDescription();
            // Trickle ICE as it arrives. The local description already contains
            // candidates gathered before its publication.
            description=pc.localDescription.toJSON();
            pc.onicecandidate=e=>{
                if(e.candidate&&peers.get(key)===l&&l.pc===pc)
                    broadcast('ice',{to:id,token,candidate:e.candidate.toJSON()})
            }
        }catch{backupOnly(l)}
    }
    if(peers.get(key)!==l)return;
    if(!description)description={type:l.track?'offer':'answer',sdp:''};
    broadcast('signal',{to:id,token,pub,description,relayOnly:l.relayOnly,batch:true})
}
function callStudent(id,force=false){
    if(!stream||peers.has('out'+id))return;
    const l=linkFor(id,true,crypto.randomUUID(),force);
    l.track=stream.getAudioTracks()[0].clone();
    l.track.enabled=gainFor(id)>0;
    if(l.pc)try{
        const tr=l.pc.addTransceiver(l.track,{direction:'sendonly',streams:[new MediaStream([l.track])]});
        const codecs=window.RTCRtpSender?.getCapabilities?.('audio')?.codecs;
        if(codecs&&tr.setCodecPreferences){
            const opus=c=>c.mimeType.toLowerCase()==='audio/opus';
            try{tr.setCodecPreferences([...codecs.filter(opus),...codecs.filter(c=>!opus(c))])}catch{}
        }
    }catch{backupOnly(l)}
    publishDescription(l).catch(e=>{if(peers.get(l.key)===l){closeOne(l.key);report(e)}})
}
function receiveIce(id,payload){
    if(payload?.to!==profile.id||!payload.candidate)return;
    const l=['in','out'].map(k=>peers.get(k+id)).find(p=>p&&p.token===payload.token);
    if(!l?.pc)return;
    if(l.pc.remoteDescription)l.pc.addIceCandidate(payload.candidate).catch(()=>{});
    else if(l.queue.length<64)l.queue.push(payload.candidate)
}
async function receiveSound(id,payload){
    if(payload?.to!==profile.id||id===profile.id||transitioning)return;
    const p=online.find(x=>x.user_id===id);
    if(!p||!!p.inside===inCourtyard)return;
    const {description,token}=payload;
    if(payload.restart){
        const current=peers.get('out'+id);
        if(current&&current.token===token&&stream){
            closeOne(current.key);callStudent(id,!!payload.relayOnly)
        }
        return
    }
    if(!description||typeof token!=='string'||typeof description.sdp!=='string'||description.sdp.length>24000)return;
    const offer=description.type==='offer';
    if(!offer&&description.type!=='answer')return;
    let l;
    try{
        if(offer){
            if(!p.voice||p.silenced){
                if(live)return;
                await refresh();
                if(!online.some(x=>x.user_id===id&&x.voice&&!x.silenced&&!!x.inside!==inCourtyard))return
            }
            l=linkFor(id,false,token,!!payload.relayOnly)
        }else{
            l=peers.get('out'+id);
            if(!l||l.token!==token||l.answered)return;
            l.answered=true;l.batch=payload.batch===true;
            if(payload.relayOnly)backupOnly(l)
        }
        if(l.pc)try{
            await l.pc.setRemoteDescription(description);
            for(const c of l.queue.splice(0))await l.pc.addIceCandidate(c).catch(()=>{})
        }catch{backupOnly(l)}
        if(peers.get(l.key)!==l)return;
        await pairWith(l,payload.pub);
        if(peers.get(l.key)!==l)return;
        if(offer)await publishDescription(l);
        else if(l.secret){
            clearTimeout(l.timeout);
            if(l.relayOnly)relayIfNeeded(l);
            else l.recover=setTimeout(()=>relayIfNeeded(l),900)
        }
        showSoundState()
    }catch(e){
        if(l&&peers.get(l.key)===l){closeOne(l.key);report(e)}
    }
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
    $('voiceMode').hidden=guest;
    $('unlockSound').onclick=()=>{speakers=true;resumeSpeakers();applyVolume()};
    $('backupVoice').onchange=()=>{
        for(const l of [...peers.values()]){
            if(l.track)closeOne(l.key);
            else broadcast('signal',{to:l.id,token:l.token,restart:true,relayOnly:$('backupVoice').checked})
        }
        syncVoice();resumeSpeakers();showSoundState()
    };
    if(!guest){
        for(const event of ['pointerdown','touchend','keydown'])window.addEventListener(event,resumeSpeakers);
        document.addEventListener('visibilitychange',()=>{if(!document.hidden)resumeSpeakers()})
        setInterval(()=>{mixVoice();showSoundState()},350);
        setInterval(()=>{if(stream&&!transitioning)syncVoice()},4000)
    }
    $('speaker').onclick=()=>{
        const blocked=!$('unlockSound').hidden;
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
            if(!navigator.mediaDevices?.getUserMedia)throw Error('Voice needs HTTPS or localhost and a compatible browser.');
            const ctx=audioContext();
            const zone=inCourtyard;
            const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1},sampleRate:{ideal:48000}},video:false});
            if(transitioning||zone!==inCourtyard){input.getTracks().forEach(t=>t.stop());return}
            stream=input;
            const mic=stream.getAudioTracks()[0];
            if(!mic||mic.readyState==='ended')throw Error('No active microphone. Check your input device.');
            mic.onmute=()=>notice('Your device paused the microphone. Check the input in browser settings.');
            mic.onunmute=()=>notice('Microphone resumed.');
            const analyser=ctx.createAnalyser();analyser.fftSize=256;
            monitor=ctx.createMediaStreamSource(stream);monitor.connect(analyser);
            const data=new Float32Array(256);
            meterTimer=setInterval(()=>{analyser.getFloatTimeDomainData(data);$('level').value=Math.min(1,Math.max(...data.map(Math.abs))*4)},90);
            stream.getAudioTracks()[0].onended=()=>{stopVoice();if(!guest)update('voice',false).catch(report)};
            label('voice',guest?'Stop mic test':'Mute microphone');
            $('voice').setAttribute('aria-pressed','true');$('micLevel').hidden=false;
            if(guest)notice('Private mic test · Only you see the level.');
            else {await update('voice',true);notice('Mic on · '+(!inCourtyard&&seat===12?'Everyone in E-3':'Nearby voice'))}
            applyVolume();syncVoice()
        }catch(e){
            stopVoice();
            const hints={NotAllowedError:'Allow microphone access for this site in browser settings, then retry.',NotFoundError:'No microphone found. Connect one and try again.',NotReadableError:'Microphone is busy. Close other apps using it and retry.'};
            report(hints[e.name]?Error(hints[e.name]):e)
        }finally{$('voice').disabled=false}
    };
    window.addEventListener('pagehide',()=>{stopVoice();for(const key of peers.keys())closeOne(key);contextAudio?.close()})
}
