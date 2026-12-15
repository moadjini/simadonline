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
async function deliverVoice(samples){
    const recipients=relayTargets();
    if(!stream||!recipients.length||!samples.length)return;
    const chunks=await Promise.all(recipients.map(async l=>{
        const nonce=crypto.getRandomValues(new Uint8Array(12));
        // The sequence lives in the authenticated nonce. Polling can deliver
        // an older burst after the socket has started carrying live speech.
        if(l.fast)new DataView(nonce.buffer).setUint32(8,l.sent=(l.sent||0)+1);
        const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},l.secret,samples);
        if(!stream||peers.get(l.key)!==l||!l.track.enabled||gainFor(l.id)<=0)return null;
        const data=btoa(String.fromCharCode(...nonce,...new Uint8Array(bytes)));
        if(voiceSocket.push(l,data))return null;
        return {to:l.id,token:l.token,data}
    }));
    if(chunks.some(Boolean))broadcast('voice-frame',{chunks:chunks.filter(Boolean)})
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
    let sending=Promise.resolve();
    const enqueue=data=>{
        const stamp=performance.now();
        sending=sending.then(()=>{if(stream===active&&performance.now()-stamp<240)return deliverVoice(data)}).catch(()=>{})
    };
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
async function decodeVoice(id,part){
    if(!speakers||gainFor(id)<=0)return;
    const l=peers.get('in'+id);
    if(!l?.secret||(directReady(l)&&(!l.verify||performance.now()-(l.lastSound??-Infinity)<650))||!online.some(p=>p.user_id===id&&p.voice&&!p.silenced))return;
    if(typeof part?.data!=='string'||part.data.length>2700)return;
    const bytes=Uint8Array.from(atob(part.data),s=>s.charCodeAt(0));
    const raw=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.subarray(0,12)},l.secret,bytes.subarray(12)));
    if(l.verify&&directReady(l)&&performance.now()-(l.lastSound??-Infinity)>=650){
        l.directHeard=false;mixVoice()
    }
    if(directReady(l)||(raw.length!==720&&raw.length!==1800)||peers.get(l.key)!==l||!speakers||!gainFor(id))return;
    if(l.fast){
        const seq=new DataView(bytes.buffer).getUint32(8);
        if(seq<=(l.lastSeq||0))return;
        l.lastSeq=seq
    }
    const ctx=contextAudio||audioContext();
    if(ctx.state!=='running'){
        if(!l.alerted){notice('Tap the speaker button to enable class audio.');l.alerted=true}
        return
    }
    if(part.fast&&!l.fastFrames){
        l.next=0;l.spacing=0;l.bufferTime=.09;l.arrived=ctx.currentTime;
        l.output?.disconnect();l.backupProbe?.disconnect();l.output=null
    }
    if(part.fast)l.fastFrames=(l.fastFrames||0)+1;
    const buf=ctx.createBuffer(1,raw.length,12000),dst=buf.getChannelData(0);
    for(let i=0;i<dst.length;i++){
        const n=raw[i]-128;dst[i]=Math.sign(n)*Math.expm1(Math.abs(n)/127*Math.log(256))/255
    }
    if(!l.output){
        l.output=ctx.createGain();
        l.output.gain.value=gainFor(id)*Number($('volume').value)/100;
        l.backupProbe=ctx.createAnalyser();l.backupProbe.fftSize=4096;
        l.output.connect(l.backupProbe).connect(ctx.destination)
    }
    // Start with modest headroom, expand after jitter, and drain bursts
    // without letting older packets overlap new speech.
    const now=ctx.currentTime,lead=(l.next||0)-now;
    // Measure burst spacing, then let playback absorb a delayed poll without
    // accumulating an unbounded queue or replaying seconds of stale speech.
    const spacing=now-(l.arrived??now);l.arrived=now;
    if(spacing>.025&&spacing<.85)l.spacing=l.spacing?l.spacing*.7+spacing*.3:spacing;
    const base=live&&!part.fast?Math.min(.46,Math.max(.12,(l.spacing||0)*.85)):.085;
    l.bufferTime??=base;
    if(!l.next||lead<.006){
        const gap=l.next&&lead>-.32;
        l.bufferTime=gap?Math.min(.48,Math.max(base,l.bufferTime+.045)):base;
        l.next=now+l.bufferTime;
        for(let i=0;i<30;i++)dst[i]*=i/30
    }else if(lead>(part.fast ? .34 : .94))return;
    else if(lead>.12)l.bufferTime=Math.max(base,l.bufferTime-.001);
    const speed=lead>l.bufferTime+.11?1.035:lead>0&&lead<.045 ? .985 : 1;
    const player=ctx.createBufferSource();player.buffer=buf;player.playbackRate.value=speed;
    player.connect(l.output);player.start(l.next);
    l.next+=buf.duration/speed;l.frames=(l.frames||0)+1
}
