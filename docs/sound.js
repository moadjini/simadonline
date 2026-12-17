// Distances in scene metres. Keep separate conversations possible in E-3.
const outdoorVoice={clear:16,limit:32},indoorVoice={clear:8,limit:16};
function nearbyGain(distance,range=outdoorVoice){
    if(!Number.isFinite(distance)||distance>=range.limit)return 0;
    if(distance<=range.clear)return 1;
    const t=(range.limit-distance)/(range.limit-range.clear);
    return t*t*(3-2*t)
}
function voiceDistance(person){
    if(!person||!!person.inside===inCourtyard)return Infinity;
    if(!inCourtyard&&(seat===12||person.presenting))return 0;
    const pose=poses.get(person.user_id),desk=desks[person.seat];
    const them=desk?{x:desk.x,z:desk.z+.62}:pose&&pose.outside===inCourtyard&&performance.now()-pose.time<12000?pose:null;
    if(!them)return Infinity;
    const me=desks[seat];
    const here=me?{x:me.x,z:me.z+.62}:room?.state()||(inCourtyard?campusStart:classEntrance);
    return Math.hypot(here.x-them.x,here.z-them.z)
}
function gainFor(id){
    const distance=voiceDistance(online.find(p=>p.user_id===id));
    return nearbyGain(distance,inCourtyard?outdoorVoice:indoorVoice)
}
// A browser can accept the microphone but disallow RTCPeerConnection. In
// that case exchange only the encryption keys and skip SDP/ICE altogether.
const connectedVoice=l=>l.pc?.connectionState==='connected'&&!l.relayOnly;
// An ICE connection alone doesn't prove the remote browser has received audio.
const directReady=l=>connectedVoice(l)&&(!l.verify||l.directHeard);
const voiceSamples=new Float32Array(4096);
function audibleSignal(node){
    if(!node)return false;
    node.getFloatTimeDomainData(voiceSamples);
    return voiceSamples.some(sample=>Math.abs(sample)>.0003)
}
// Reuse the last successful playback probe. Keep the animation threshold
// separate from the much more sensitive transport health check.
function measureSpeech(link,now){
    let energy=0;
    for(let i=0;i<voiceSamples.length;i+=4)energy+=voiceSamples[i]*voiceSamples[i];
    const rms=Math.sqrt(energy*4/voiceSamples.length);
    if(rms<.003)return;
    link.speechAt=now;
    link.emphasis=Math.min(1,Math.sqrt(rms*14))
}
function speechLevel(id,now){
    if(!speakers||contextAudio?.state!=='running')return 0;
    const link=peers.get('in'+id);
    if(link?.speechAt==null||now-link.speechAt>240||!gainFor(id))return 0;
    return link.emphasis
}
function verifyPlayback(){
    if(contextAudio?.state!=='running')return;
    const now=performance.now();
    for(const l of peers.values()){
        if(l.track){
            // Re-check the backup path when the speaker has input but
            // acknowledgements from a previously working receiver stop.
            if(l.verify&&directReady(l)&&now-(l.played??l.created)>8500&&now-lastInput<400&&gainFor(l.id)>0){
                // After a long pause allow time for a fresh receipt before
                // switching away from a healthy direct stream mid-sentence.
                l.awaitingSince??=now;
                if(now-l.awaitingSince>=900){
                    l.awaitingSince=null;l.directHeard=false;relayIfNeeded(l)
                }
            }else l.awaitingSince=null
            continue
        }
        if(!speakers||gainFor(l.id)<=0)continue;
        const direct=connectedVoice(l)&&audibleSignal(l.probe);
        const backup=!direct&&audibleSignal(l.backupProbe);
        if(!direct&&!backup)continue;
        measureSpeech(l,now);
        if(direct&&!l.directHeard){
            l.directHeard=true;
            mixVoice()
        }
        l.lastSound=now;
        if(l.verify&&(!l.receipt||now-l.receipt>4500||l.viaDirect!==!!direct)){
            l.receipt=now;l.viaDirect=!!direct;
            broadcast('signal',{to:l.id,token:l.token,played:direct?'direct':'backup'})
        }
    }
}
function showSoundState(){
    const volume=Number($('volume').value);
    const audible=[...peers.values()].filter(l=>gainFor(l.id)>0);
    const active=audible.filter(l=>directReady(l)||l.relay||l.frames);
    const blocked=speakers&&audible.some(l=>!l.track)&&
        (contextAudio?.state!=='running'||audible.some(l=>l.alerted&&l.audio?.paused&&!l.direct));
    $('unlockSound').hidden=!blocked;
    const state=guest?'':!audible.length?(stream?'Waiting for nearby players':''):
        !active.length?'Connecting voice…':active.some(l=>l.relay||(!directReady(l)&&l.frames))?'Backup voice active':'Direct voice active';
    const now=performance.now();
    const received=audible.filter(l=>now-l.lastSound<2000).length;
    const confirmed=audible.filter(l=>now-l.played<8500).length;
    const progress=received?'Receiving sound from '+received:'';
    const sent=stream&&confirmed?'Playback confirmed by '+confirmed:'';
    const description=[speakers?'Speakers '+volume+'%':'Speakers muted',stream?(guest?'Local mic test':'Mic on'):'Mic off',state,progress,sent].filter(Boolean).join(' · ');
    const hint=guest?'Private test':!audible.length?'No one nearby':now-lastInput>5500?'Check input':confirmed?confirmed+' receiving':!active.length?'Connecting…':'Speak to test';
    if(stream&&$('micHint').textContent!==hint)$('micHint').textContent=hint;
    if($('audioInfo').textContent!==description)$('audioInfo').textContent=description
}
function mixVoice(){
    for(const l of peers.values()){
        const gain=gainFor(l.id);
        // Some networks finish negotiation but never deliver a media track.
        // Ask for encrypted backup only after sustained transport mute, never
        // based on how quietly a person is speaking.
        if(connectedVoice(l)&&!l.track&&gain>0&&(!l.receivedTrack||l.receivedTrack.muted||l.receivedTrack.readyState==='ended')){
            const now=performance.now();
            l.stalledSince??=now;
            if(now-l.stalledSince>3000){
                l.stalledSince=now;
                broadcast('signal',{to:l.id,token:l.token,restart:true,relayOnly:true})
            }
        }else l.stalledSince=null;
        if(l.track&&l.track.enabled!==(gain>0)){
            l.track.enabled=gain>0;
            l.played=undefined
        }
        // Do not replay buffered words on a quick return from out of range.
        if((!gain||!speakers)&&l.output){
            l.output.disconnect();l.backupProbe?.disconnect();
            l.output=l.backupProbe=null;l.next=0;l.lastSound=undefined;l.receipt=undefined
        }
        const target=speakers?gain*Number($('volume').value)/100:0;
        const direct=directReady(l);
        if(l.output)l.output.gain.setTargetAtTime(direct?0:target,contextAudio.currentTime,.045);
        if(l.direct)l.direct.gain.setTargetAtTime(direct?target:0,contextAudio.currentTime,.025);
        if(l.audio){
            l.audio.muted=!!l.direct||!target||!direct;
            if(!l.direct)try{l.audio.volume=target}catch{}
        }
    }
}
let speakers=true,contextAudio,monitor,meterTimer,lastInput=0,voiceTopic=null;
// One playback bus for the whole room. Apply +6 dB to quiet voices and
// smoothly round off loud peaks after summing everyone, without lookahead.
let voiceBus;
function voiceDestination(ctx){
    if(voiceBus?.input.context===ctx)return voiceBus.input;
    const input=ctx.createGain(),output=ctx.createWaveShaper();
    // Leave room for overlapping speakers before the shaper's [-1,1] input.
    input.gain.value=.25;
    const curve=new Float32Array(8193);
    for(let i=0;i<curve.length;i++){
        const x=(i-4096)/512,peak=Math.abs(x);
        curve[i]=peak<=.45?x:Math.sign(x)*(.45+.49*Math.tanh((peak-.45)/.49))
    }
    output.curve=curve;
    input.connect(output).connect(ctx.destination);
    voiceBus={input,output};
    return input
}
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
    voiceSocket.remove(l);l.probe?.disconnect();l.backupProbe?.disconnect();
    peers.delete(key);clearTimeout(l.timeout);clearTimeout(l.recover);
    l.source?.disconnect();l.direct?.disconnect();l.output?.disconnect();l.track?.stop();l.pc?.close();
    if(l.audio){l.audio.srcObject=null;l.audio.remove()}
}
function closePeer(id){closeOne('in'+id);closeOne('out'+id)}
function stopVoice(){
    voiceTopic=null;stopRelay();clearInterval(meterTimer);monitor?.disconnect();monitor=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;microphone.update();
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
        l.probe=ctx.createAnalyser();l.probe.fftSize=4096;
        l.source.connect(l.probe).connect(l.direct).connect(voiceDestination(ctx))
    }catch{l.direct=null}
    applyVolume()
}
function linkFor(id,out,token,relayOnly=false){
    const key=(out?'out':'in')+id;
    closeOne(key);
    const l={key,token,id,created:performance.now(),relayOnly:relayOnly||$('backupVoice').checked,queue:[]};
    peers.set(key,l);
    if(out)l.timeout=setTimeout(()=>{
        if(peers.get(key)!==l||directReady(l)||l.secret)return;
        closeOne(key);syncVoice()
    },10000);
    if(l.relayOnly)return l;
    try{
        const pc=l.pc=new RTCPeerConnection({iceServers:window.campusConfig?.iceServers||[{urls:'stun:stun.l.google.com:19302'}]});
        pc.onconnectionstatechange=()=>{
            if(peers.get(key)!==l||l.pc!==pc)return;
            if(!connectedVoice(l))l.directHeard=false;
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
    broadcast('signal',{to:id,token,pub,description,relayOnly:l.relayOnly,batch:true,fast:live,verify:true,group:l.group,slot:l.slot})
}
function callStudent(id,force=false){
    if(!stream||peers.has('out'+id))return;
    const l=linkFor(id,true,crypto.randomUUID(),force);
    if(live){
        voiceTopic??=crypto.randomUUID();
        l.group=voiceTopic;l.slot=crypto.randomUUID()
    }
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
    if(payload.played==='direct'||payload.played==='backup'){
        const link=peers.get('out'+id);
        if(link&&link.token===token){
            link.played=performance.now();
            link.directHeard=payload.played==='direct';
            if(directReady(link)){clearTimeout(link.recover);link.relay=false}
            else if(!link.relay)relayIfNeeded(link)
        }
        return
    }
    if(payload.needVoice===true){
        // A listener can lose its half while the sender still has a valid key.
        // Recover only an already enabled mic, never start capture on request.
        const me=online.find(x=>x.user_id===profile.id),old=peers.get('out'+id);
        if(!stream||!me?.voice||me.silenced||gainFor(id)<=0)return;
        if(old&&performance.now()-old.created<1600)return;
        closeOne('out'+id);
        callStudent(id,!!payload.relayOnly);
        return
    }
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
        l.fast=live&&payload.fast===true;
        l.verify=payload.verify===true;
        // Require both endpoints to agree before using the grouped transport.
        const uuid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
        if(offer&&l.fast&&uuid(payload.group)&&uuid(payload.slot)){
            l.group=payload.group;l.slot=payload.slot
        }else if(!offer&&(l.group!==payload.group||l.slot!==payload.slot)){
            l.group=l.slot=undefined
        }
        if(l.pc)try{
            await l.pc.setRemoteDescription(description);
            for(const c of l.queue.splice(0))await l.pc.addIceCandidate(c).catch(()=>{})
        }catch{backupOnly(l)}
        if(peers.get(l.key)!==l)return;
        await pairWith(l,payload.pub);
        if(peers.get(l.key)!==l)return;
        voiceSocket.add(l);
        if(offer)await publishDescription(l);
        else if(l.secret){
            clearTimeout(l.timeout);
            if(l.relayOnly||l.verify)relayIfNeeded(l);
            else l.recover=setTimeout(()=>relayIfNeeded(l),900)
        }
        showSoundState()
    }catch(e){
        if(l&&peers.get(l.key)===l){closeOne(l.key);report(e)}
    }
}
const missingVoice=new Map();
function recoverListeners(){
    if(transitioning||!speakers||document.hidden){missingVoice.clear();return}
    const now=performance.now(),missing=new Set();
    for(const person of online){
        const id=person.user_id;
        if(id===profile.id||!person.voice||person.silenced||peers.has('in'+id)||gainFor(id)<=0)continue;
        missing.add(id);
        if(!missingVoice.has(id))missingVoice.set(id,now+1800);
        if(now<missingVoice.get(id))continue;
        missingVoice.set(id,now+5000);
        broadcast('signal',{to:id,needVoice:true,relayOnly:$('backupVoice').checked})
    }
    for(const id of missingVoice.keys())if(!missing.has(id))missingVoice.delete(id)
}
function syncVoice(){
    if(guest)return;
    const me=online.find(p=>p.user_id===profile.id);
    for(const p of online){
        if(p.user_id===profile.id)continue;
        if(!!p.inside===inCourtyard){closePeer(p.user_id);continue}
        if(!p.voice||p.silenced)closeOne('in'+p.user_id);
        if(!stream||!me?.voice||me.silenced)continue;
        // Start negotiating as someone approaches. Avoid a campus-wide mesh
        // and avoid repeatedly closing and opening links at the audible edge.
        if(inCourtyard){
            const distance=voiceDistance(p);
            if(distance>outdoorVoice.limit+12)closeOne('out'+p.user_id);
            if(distance>outdoorVoice.limit+6)continue
        }
        if(channels.get(profile.id)?.state==='joined'&&channels.get(p.user_id)?.state==='joined')callStudent(p.user_id)
    }
}
function bindSound(){
    microphone.bind();stopVoice();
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
        setInterval(verifyPlayback,90);
        setInterval(()=>{mixVoice();showSoundState()},350);
        setInterval(()=>{
            if(stream&&!transitioning)syncVoice();
            recoverListeners()
        },600)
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
            const ctx=audioContext();
            const zone=inCourtyard;
            const input=await microphone.open();
            if(ctx.state!=='running')ctx.resume().catch(()=>{});
            if(transitioning||zone!==inCourtyard){input.getTracks().forEach(t=>t.stop());return}
            stream=input;
            const mic=stream.getAudioTracks()[0];
            if(!mic||mic.readyState==='ended')throw Error('No active microphone. Check your input device.');
            mic.onmute=()=>notice('Your device paused the microphone. Check the input in browser settings.');
            mic.onunmute=()=>notice('Microphone resumed.');
            const analyser=ctx.createAnalyser();analyser.fftSize=256;
            monitor=ctx.createMediaStreamSource(stream);monitor.connect(analyser);
            const data=new Float32Array(256);
            lastInput=performance.now();
            meterTimer=setInterval(()=>{
                analyser.getFloatTimeDomainData(data);
                const peak=Math.max(...data.map(Math.abs));
                if(peak>.0006)lastInput=performance.now();
                $('level').value=Math.min(1,peak*4)
            },90);
            stream.getAudioTracks()[0].onended=()=>{stopVoice();if(!guest)update('voice',false).catch(report)};
            label('voice',guest?'Stop mic test':'Mute microphone');
            $('voice').setAttribute('aria-pressed','true');$('micLevel').hidden=false;
            if(guest)notice('Private mic test · Only you see the level.');
            else {await update('voice',true);notice('Mic on · '+(!inCourtyard&&seat===12?'Everyone in '+destination.code:'Nearby voice'))}
            applyVolume();syncVoice()
        }catch(e){
            stopVoice();
            report(e)
        }finally{$('voice').disabled=false;microphone.update()}
    };
    window.addEventListener('pagehide',()=>{stopVoice();for(const key of peers.keys())closeOne(key);contextAudio?.close()})
}
