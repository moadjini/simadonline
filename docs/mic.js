// Keep local checks isolated from the multiplayer stream and its signalling.
const microphone=(()=>{
    let test=null;
    const messages={
        NotAllowedError:'Allow microphone access for this site in browser settings, then retry.',
        NotFoundError:'No microphone found. Connect one and try again.',
        OverconstrainedError:'This input is unavailable. Select a different microphone.',
        NotReadableError:'Microphone is busy. Close other apps using it and retry.'
    };
    async function list(){
        const menu=$('micDevice'),selected=menu.value;
        try{
            const devices=await navigator.mediaDevices.enumerateDevices();
            menu.replaceChildren(new Option('System default',''));
            let count=0;
            for(const d of devices)if(d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default'){
                count++;
                menu.add(new Option(d.label||'Microphone '+count,d.deviceId))
            }
            if([...menu.options].some(o=>o.value===selected))menu.value=selected
        }catch{}
    }
    async function open(){
        if(!navigator.mediaDevices?.getUserMedia)throw Error('Voice needs HTTPS or localhost and a compatible browser.');
        const id=$('micDevice').value;
        const audio={echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1},sampleRate:{ideal:48000}};
        if(id)audio.deviceId={exact:id};
        try{
            const input=await navigator.mediaDevices.getUserMedia({audio,video:false});
            list();return input
        }catch(e){throw messages[e.name]?Error(messages[e.name]):e}
    }
    function update(){
        $('micDevice').disabled=!!stream||!!test||$('voice').disabled;
        $('micTest').disabled=!!stream||!!test||$('voice').disabled;
        $('testNote').textContent=stream?'Mute your mic to change inputs or run a private test.':
            'Speak for 3 seconds, then listen. Your test stays on this device.'
    }
    function finish(){
        if(!test)return;
        const t=test;test=null;
        clearTimeout(t.timer);clearInterval(t.interval);
        t.stream?.getTracks().forEach(track=>track.stop());
        for(const node of t.nodes)node.disconnect();
        $('voice').disabled=false;update()
    }
    async function check(){
        if(test||stream||$('voice').disabled)return;
        const t=test={nodes:[]},status=$('testNote');
        $('voice').disabled=true;update();
        status.textContent='Waiting for microphone access…';
        try{
            const ctx=audioContext(),input=await open();
            if(t!==test){input.getTracks().forEach(track=>track.stop());return}
            t.stream=input;
            const source=ctx.createMediaStreamSource(input),probe=ctx.createAnalyser();
            const delay=ctx.createDelay(4),level=ctx.createGain();
            t.nodes=[source,probe,delay,level];
            delay.delayTime.value=3.1;
            level.gain.value=$('volume').valueAsNumber/100||.6;
            source.connect(probe).connect(delay).connect(level).connect(ctx.destination);
            status.textContent='Speak now · Testing privately…';
            let detected=false;
            probe.fftSize=4096;
            t.interval=setInterval(()=>{detected||=audibleSignal(probe)},70);
            t.timer=setTimeout(()=>{
                clearInterval(t.interval);
                input.getTracks().forEach(track=>track.stop());
                if(!detected){
                    finish();
                    status.textContent=ctx.state==='running'?'No input detected. Try a different microphone or check the hardware mute switch.':'Audio is paused. Tap Test sound and try again.';
                    return
                }
                status.textContent='Playing your voice back…';
                t.timer=setTimeout(()=>{finish();status.textContent='Mic signal detected. If you heard nothing, check your speaker output.'},3300)
            },3000)
        }catch(e){if(t===test){finish();status.textContent=e.message}}
    }
    function bind(){
        $('micTest').onclick=check;
        $('preferences').addEventListener('close',finish);
        $('settings').addEventListener('click',()=>{list();update()});
        navigator.mediaDevices?.addEventListener?.('devicechange',list);
        window.addEventListener('pagehide',finish);
        document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});
        update()
    }
    return {open,bind,update}
})();
