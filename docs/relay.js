// Encrypted voice backup when WebRTC is unavailable or the media path fails.
// A short low-rate mono packet goes only to eligible, individually keyed links.
const voiceCurve={name:'ECDH',namedCurve:'P-256'};
let relaySource=null,relayWorklet=null,workletReady=null;
async function keyShare(link){
    if(!crypto.subtle)return null;
    link.pair??=await crypto.subtle.generateKey(voiceCurve,false,['deriveKey']);
    return crypto.subtle.exportKey('jwk',link.pair.publicKey)
}
async function pairWith(link,remote){
    if(!remote||!crypto.subtle)return;
    await keyShare(link);
    const other=await crypto.subtle.importKey('jwk',remote,voiceCurve,false,[]);
    link.secret=await crypto.subtle.deriveKey({name:'ECDH',public:other},link.pair.privateKey,
        {name:'AES-GCM',length:128},false,['encrypt','decrypt'])
}
function stopRelay(){
    relaySource?.disconnect();relayWorklet?.disconnect();
    if(relayWorklet?.port)relayWorklet.port.onmessage=null;
    else if(relayWorklet)relayWorklet.onaudioprocess=null;
    relaySource=relayWorklet=null
}
function relayTargets(){
    return [...peers.values()].filter(l=>l.track?.enabled&&l.secret&&!directReady(l)&&
        (l.relay||l.pc?.connectionState==='failed')&&gainFor(l.id)>0)
}
const voiceBase64=bytes=>btoa(String.fromCharCode(...bytes));
const voiceBytes=str=>Uint8Array.from(atob(str),s=>s.charCodeAt(0));
const packetKey=raw=>crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']);
const eligible=l=>stream&&peers.get(l.key)===l&&l.track.enabled&&!directReady(l)&&gainFor(l.id)>0;
async function sealVoice(l,data,additionalData){
    const iv=crypto.getRandomValues(new Uint8Array(12));
    if(l.fast)new DataView(iv.buffer).setUint32(8,l.sent=(l.sent||0)+1);
    const params={name:'AES-GCM',iv};
    if(additionalData)params.additionalData=additionalData;
    const bytes=await crypto.subtle.encrypt(params,l.secret,data);
    return voiceBase64([...iv,...new Uint8Array(bytes)])
}
// Encrypt once per packet. Wrap the one-use key for each eligible listener
// using their pair key, binding the wrap to this exact encrypted audio.
// No master key persists when a player walks away, leaves or mutes.
async function distributeAudio(links,samples){
    const raw=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await packetKey(raw),samples);
    const audio=new Uint8Array([...iv,...new Uint8Array(encrypted)]);
    const wraps=await Promise.all(links.map(l=>sealVoice(l,raw,audio)));
    const keys={},sent=new Set();
    for(const [i,l] of links.entries())if(eligible(l)&&voiceSocket.ready(l)){
        keys[l.slot]=wraps[i];sent.add(l)
    }
    const first=sent.values().next().value;
    if(first&&voiceSocket.group(first,voiceBase64(audio),keys)){
        for(const l of sent)l.groupSent=(l.groupSent||0)+1;
        return sent
    }
    return new Set()
}
async function deliverVoice(samples,targets){
    const recipients=targets.filter(eligible);
    if(!recipients.length||!samples.length)return;
    const group=recipients.filter(l=>l.group&&voiceSocket.ready(l));
    const sent=group.length?await distributeAudio(group,samples).catch(()=>new Set()):new Set();
    const chunks=await Promise.all(recipients.filter(l=>!sent.has(l)).map(async l=>{
        const data=await sealVoice(l,samples);
        if(!eligible(l)||voiceSocket.push(l,data))return null;
        return {to:l.id,token:l.token,data}
    }));
    if(chunks.some(Boolean))broadcast('voice-frame',{chunks:chunks.filter(Boolean)})
}
async function openVoice(l,part,bytes){
    let audio;
    if(part.audio!==undefined){
        if(!l.group||!part.fast||bytes.length!==44||typeof part.audio!=='string'||part.audio.length>2400)return null;
        audio=voiceBytes(part.audio)
    }
    const params={name:'AES-GCM',iv:bytes.subarray(0,12)};
    if(audio)params.additionalData=audio;
    const unsealed=await crypto.subtle.decrypt(params,l.secret,bytes.subarray(12));
    if(!audio)return new Uint8Array(unsealed);
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:audio.subarray(0,12)},await packetKey(unsealed),audio.subarray(12)))
}
// Both capture implementations emit the same 60 ms, 12 kHz mono packets.
class VoiceEncoder{
    constructor(rate,send){
        this.rate=rate;this.send=send;this.a=new Uint8Array(720);
        this.i=this.acc=this.sum=this.n=this.peak=this.tail=0
    }
    write(input){
        for(const x of input){
            this.sum+=x;this.n++;this.acc+=12000;
            if(this.acc<this.rate)continue;
            this.acc-=this.rate;
            const v=Math.max(-1,Math.min(1,this.sum/this.n));this.sum=this.n=0;
            this.peak=Math.max(this.peak,Math.abs(v));
            this.a[this.i++]=Math.round(128+127*Math.sign(v)*Math.log1p(255*Math.abs(v))/Math.log(256));
            if(this.i===this.a.length){
                if(this.peak>.0006)this.tail=6;
                if(this.tail>0){this.send(this.a.slice());this.tail--}
                this.i=this.peak=0
            }
        }
    }
}
async function startRelay(){
    if(!stream||relayWorklet)return;
    const active=stream,ctx=audioContext();
    if(!workletReady&&ctx.audioWorklet){
        const src=VoiceEncoder.toString()+`
        class VoicePackets extends AudioWorkletProcessor{
          constructor(){super();this.encoder=new VoiceEncoder(sampleRate,a=>this.port.postMessage(a))}
          process(inputs){
            if(inputs[0]?.[0])this.encoder.write(inputs[0][0]);
            return true
          }
        }registerProcessor('voice-packets',VoicePackets)`;
        const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
        workletReady=ctx.audioWorklet.addModule(url).then(()=>true,()=>false).finally(()=>URL.revokeObjectURL(url))
    }
    const loaded=await workletReady;
    if(active!==stream||relayWorklet)return;
    let sending=Promise.resolve(),pending,timer;
    function dispatch(samples,targets){
        const stamp=performance.now();
        sending=sending.then(()=>{if(stream===active&&performance.now()-stamp<240)return deliverVoice(samples,targets)}).catch(()=>{})
    }
    function flush(){
        clearTimeout(timer);
        if(pending&&stream===active)dispatch(pending.samples,pending.targets);
        pending=null
    }
    function enqueue(samples){
        if(active!==stream)return;
        const targets=relayTargets();
        // Pair consecutive frames only for a stable set of updated listeners.
        // A late joiner must never receive speech from before they arrived.
        if(pending){
            const prev=pending;
            if(prev.targets.length===targets.length&&targets.every((l,i)=>prev.targets[i]===l)){
                pending=null;clearTimeout(timer);
                const combined=new Uint8Array(1440);
                combined.set(prev.samples);combined.set(samples,720);
                dispatch(combined,targets);return
            }
            flush()
        }
        if(targets.length>1&&targets.every(l=>l.group)){
            pending={samples,targets};timer=setTimeout(flush,90)
        }else if(targets.length)dispatch(samples,targets)
    }
    relaySource=ctx.createMediaStreamSource(stream);
    if(loaded)try{
        relayWorklet=new AudioWorkletNode(ctx,'voice-packets',{numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'});
        relayWorklet.port.onmessage=e=>enqueue(e.data)
    }catch{relayWorklet=null}
    if(!relayWorklet){
        if(!ctx.createScriptProcessor)throw Error('This browser cannot encode backup audio. Try another browser.');
        const encoder=new VoiceEncoder(ctx.sampleRate,enqueue);
        relayWorklet=ctx.createScriptProcessor(2048,1,1);
        relayWorklet.onaudioprocess=e=>encoder.write(e.inputBuffer.getChannelData(0))
    }
    // Both processors output silence. Connecting to destination keeps capture
    // running even on engines that suspend nodes with no downstream sink.
    relaySource.connect(relayWorklet);relayWorklet.connect(ctx.destination)
}
function relayIfNeeded(link){
    if(peers.get(link.key)!==link||directReady(link)||!link.track||!stream)return;
    if(!link.secret){
        if(link.pc?.signalingState==='stable')notice('No audio path. Retry the mic or check the relay.');
        return
    }
    link.relay=true;
    startRelay().catch(report)
}
// Preserve arrival order even if decryption resolves out of order.
function playPacket(id,payload){
    const link=peers.get('in'+id);
    if(!link||!Array.isArray(payload?.chunks))return Promise.resolve();
    const parts=payload.chunks.filter(p=>p?.to===profile.id&&p.token===link.token).slice(-7);
    return link.playing=(link.playing||Promise.resolve()).catch(()=>{}).then(async()=>{
        for(const part of parts){
            if(peers.get(link.key)!==link)return;
            await decodeVoice(id,part)
        }
    })
}
// Estimate jitter from the first arrival in each burst. A slow HTTP poll
// can carry several frames together. Use a single rate for the whole burst.
function planVoiceFrame(l,now,duration,fast){
    const lead=(l.next||0)-now,spacing=now-(l.arrived??now);
    const fresh=!l.next||lead<-.24;
    const polling=live&&!fast;
    if(fresh||l.polling!==polling){
        l.jitter=0;l.headroom=0;l.burst=0;l.rate=1;l.polling=polling
    }
    if(!l.burst||spacing>.022){
        if(l.burst&&spacing<.85){
            const deviation=Math.min(.16,Math.abs(spacing-l.burst));
            l.jitter+=.22*(deviation-l.jitter);
            // Keep a reserve for recurring stalls. Release it slowly once
            // arrivals settle, even when the next few frames are punctual.
            const late=Math.min(.18,spacing-l.burst);
            l.headroom=Math.max(l.headroom-spacing*.004,late>.045?late+.034:0)
        }
        l.burst=0;
        const base=polling ? .095 : duration>.09 ? .09 : .068;
        const target=Math.min(polling ? .28 : .2,Math.max(base+1.3*l.jitter,l.headroom));
        // Drain excess delay gradually, without making each packet change pitch.
        const adjust=Math.max(-.025,Math.min(.025,(lead-target)*.36));
        if(!fresh)l.rate+=.35*(1+adjust-l.rate);
        if(fresh)l.next=now+target
    }
    l.arrived=now;l.burst+=duration;
    if(!fresh&&lead>(polling ? .94 : .34))return null;
    // A slightly late packet needs a few milliseconds to schedule, not a
    // whole new startup buffer. Only prime the queue again after a pause.
    const restart=fresh||lead<.004;
    if(!fresh&&restart){
        l.next=now+.006;l.rate=.975
    }
    const start=l.next;
    l.next+=duration/l.rate;
    return {start,rate:l.rate,restart}
}
async function decodeVoice(id,part){
    if(!speakers||gainFor(id)<=0)return;
    const l=peers.get('in'+id);
    if(!l?.secret||(directReady(l)&&(!l.verify||performance.now()-(l.lastSound??-Infinity)<650))||!online.some(p=>p.user_id===id&&p.voice&&!p.silenced))return;
    if(typeof part?.data!=='string'||part.data.length>2700)return;
    const bytes=voiceBytes(part.data);
    const raw=await openVoice(l,part,bytes);
    if(!raw)return;
    if(l.verify&&directReady(l)&&performance.now()-(l.lastSound??-Infinity)>=650){
        l.directHeard=false;mixVoice()
    }
    if(directReady(l)||(raw.length!==720&&raw.length!==1800&&!(l.group&&raw.length===1440))||peers.get(l.key)!==l||!speakers||!gainFor(id))return;
    if(l.fast){
        const seq=new DataView(bytes.buffer).getUint32(8);
        if(seq<=(l.lastSeq||0))return;
        l.lastSeq=seq;
        if(part.fast)l.receivedSeq=seq
    }
    const ctx=contextAudio||audioContext();
    if(ctx.state!=='running'){
        if(!l.alerted){notice('Tap the speaker button to enable class audio.');l.alerted=true}
        return
    }
    if(part.fast&&!l.fastFrames){
        l.next=0;
        l.output?.disconnect();l.backupProbe?.disconnect();l.output=null
    }
    if(part.fast)l.fastFrames=(l.fastFrames||0)+1;
    else l.lastPollAudio=performance.now();
    const buf=ctx.createBuffer(1,raw.length,12000),dst=buf.getChannelData(0);
    for(let i=0;i<dst.length;i++){
        const n=raw[i]-128;dst[i]=Math.sign(n)*Math.expm1(Math.abs(n)/127*Math.log(256))/255
    }
    if(!l.output){
        l.output=ctx.createGain();
        l.output.gain.value=gainFor(id)*Number($('volume').value)/100;
        l.backupProbe=ctx.createAnalyser();l.backupProbe.fftSize=4096;
        l.output.connect(l.backupProbe).connect(voiceDestination(ctx))
    }
    const plan=planVoiceFrame(l,ctx.currentTime,buf.duration,part.fast);
    if(!plan)return;
    if(plan.restart)for(let i=0;i<30;i++)dst[i]*=i/30;
    const player=ctx.createBufferSource();player.buffer=buf;player.playbackRate.value=plan.rate;
    player.connect(l.output);player.start(plan.start);
    l.frames=(l.frames||0)+1
}
