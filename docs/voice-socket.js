// A mic advertises a fresh, random topic to its listeners through the campus
// worker. The topic is public transport. Decryption still requires a pair key.
// Older clients keep their original one-topic-per-link protocol.
const voiceSocket=(()=>{
    const topics=new Map();
    let socket,clock,retry,serial=0,backoff=1000;
    const topicFor=l=>'realtime:simad-voice:'+(l.group||l.token);
    function send(topic,event,payload){
        if(socket?.readyState!==1||socket.bufferedAmount>64000)return false;
        try{socket.send(JSON.stringify({topic,event,payload,ref:String(++serial)}));return true}
        catch{return false}
    }
    function emit(channel,event,payload={}){
        return channel?.joined&&send(channel.topic,'broadcast',{type:'broadcast',event,payload})
    }
    function join(channel){
        channel.joined=false;
        for(const l of channel.links)l.aliveUntil=0;
        send(channel.topic,'phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},private:false}})
    }
    function greet(channel){
        const first=channel.links.values().next().value;
        if(first?.track)emit(channel,'ping');
        else if(first){
            // A muted or distant client intentionally skips decoding. Avoid
            // treating that silence as a transport failure.
            const listening=speakers&&gainFor(first.id)>0&&!directReady(first);
            emit(channel,'ready',{slot:first.slot,received:listening?(first.receivedSeq||0):null})
        }
    }
    function message(e){
        let msg;
        try{msg=JSON.parse(e.data)}catch{return}
        const channel=topics.get(msg?.topic);
        if(!channel)return;
        if(msg.event==='phx_reply'&&msg.payload?.status==='ok'){
            channel.joined=true;greet(channel);return
        }
        if(msg.event==='phx_error'||msg.event==='phx_close'){
            channel.joined=false;
            for(const l of channel.links)l.aliveUntil=0;
            return
        }
        if(msg.event!=='broadcast'||!channel.joined)return;
        const {event,payload}=msg.payload||{};
        if(event==='ping'&&!channel.out){greet(channel);return}
        if(channel.out){
            if(event==='ready')for(const l of channel.links){
                if(l.group&&payload?.slot!==l.slot)continue;
                const now=performance.now();
                l.aliveUntil=now+5100;
                // A ping can get through when actual media is being dropped.
                // Compare authenticated packet progress at successive probes.
                if(!l.group||!Number.isSafeInteger(payload?.received))continue;
                const sent=l.groupSent||0;
                if(sent-(l.sentAtProbe||0)>=6&&payload.received===l.ackSeq){
                    l.retryAfter=now+7000
                }
                l.sentAtProbe=sent;l.ackSeq=payload.received
            }
            return
        }
        const l=channel.links.values().next().value;
        if(!l||peers.get(l.key)!==l)return;
        const group=event==='group'&&l.group;
        if(!group&&(event!=='a'||l.group))return;
        const data=group?payload?.keys?.[l.slot]:payload?.data;
        if(typeof data!=='string'||data.length>1500)return;
        if(group&&(typeof payload?.audio!=='string'||payload.audio.length>2400))return;
        const part={to:profile.id,token:l.token,data,fast:true};
        if(group)part.audio=payload.audio;
        playPacket(l.id,{chunks:[part]}).catch(()=>{})
    }
    function connect(){
        if(!topics.size||socket||retry)return;
        const config=window.campusConfig;
        try{
            const url=new URL('/realtime/v1/websocket',config.url);
            url.protocol='wss:';
            url.searchParams.set('apikey',config.key);
            url.searchParams.set('vsn','1.0.0');
            const ws=socket=new WebSocket(url);
            ws.onopen=()=>{
                if(socket!==ws)return;
                topics.forEach(join);
                let ticks=0;
                clock=setInterval(()=>{
                    if(++ticks%8===0)send('phoenix','heartbeat',{});
                    if(ticks===5)backoff=1000;
                    for(const channel of topics.values()){
                        if(!channel.joined){if(ticks%5===0)join(channel)}
                        else if(channel.out)emit(channel,'ping')
                    }
                },2200)
            };
            ws.onmessage=e=>{if(socket===ws)message(e)};
            ws.onclose=()=>{
                if(socket!==ws)return;
                reset();
                if(topics.size){
                    retry=setTimeout(()=>{retry=null;connect()},backoff+Math.random()*400);
                    backoff=Math.min(30000,backoff*2)
                }
            }
        }catch{reset()}
    }
    function reset(){
        clearInterval(clock);clearTimeout(retry);retry=null;
        const ws=socket;socket=null;ws?.close();
        for(const channel of topics.values()){
            channel.joined=false;
            for(const l of channel.links)l.aliveUntil=0
        }
    }
    function ready(l){
        const now=performance.now();
        return l.aliveUntil>now&&!(l.retryAfter>now)&&topics.get(topicFor(l))?.links.has(l)
    }
    return {
        add(l){
            if(!live||!l.secret||!l.fast||!window.campusConfig?.key||!/^[a-f0-9-]{36}$/.test(l.token))return;
            const topic=topicFor(l),existing=topics.get(topic);
            if(existing){
                if(l.group&&l.track&&existing.out)existing.links.add(l);
                return
            }
            const channel={topic,out:!!l.track,links:new Set([l])};
            topics.set(topic,channel);
            if(socket?.readyState===1)join(channel);else connect()
        },
        remove(l){
            const topic=topicFor(l),channel=topics.get(topic);
            if(!channel?.links.delete(l)||channel.links.size)return;
            topics.delete(topic);
            if(!topics.size)reset();
            else send(topic,'phx_leave',{})
        },
        ready,
        push(l,data){
            return !l.group&&ready(l)&&emit(topics.get(topicFor(l)),'a',{data})
        },
        group(l,audio,keys){
            return ready(l)&&emit(topics.get(topicFor(l)),'group',{audio,keys})
        }
    }
})();
