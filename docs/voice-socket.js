// One Supabase Realtime socket per browser. Each direction has a new random
// topic, exchanged with the intended peer through the existing campus worker.
// Only per-link ciphertext and transport acknowledgements go over this socket.
const voiceSocket=(()=>{
    const topics=new Map();
    let socket,clock,retry,serial=0,backoff=1000;
    const topicFor=l=>'realtime:simad-voice:'+l.token;
    function send(topic,event,payload){
        if(socket?.readyState!==1||socket.bufferedAmount>64000)return false;
        try{socket.send(JSON.stringify({topic,event,payload,ref:String(++serial)}));return true}
        catch{return false}
    }
    function emit(l,event,payload={}){
        return l.joined&&send(topicFor(l),'broadcast',{type:'broadcast',event,payload})
    }
    function join(l){
        l.joined=false;l.aliveUntil=0;
        send(topicFor(l),'phx_join',{config:{broadcast:{self:false,ack:false},presence:{enabled:false},private:false}})
    }
    function message(e){
        let msg;
        try{msg=JSON.parse(e.data)}catch{return}
        const l=topics.get(msg?.topic);
        if(!l||peers.get(l.key)!==l)return;
        if(msg.event==='phx_reply'&&msg.payload?.status==='ok'){
            l.joined=true;
            emit(l,l.track?'ping':'ready');
            return
        }
        if(msg.event==='phx_error'||msg.event==='phx_close'){
            l.joined=false;l.aliveUntil=0;return
        }
        if(msg.event!=='broadcast'||!l.joined)return;
        const {event,payload}=msg.payload||{};
        if(event==='ping'&&!l.track)emit(l,'ready');
        if(event==='ready'&&l.track)l.aliveUntil=performance.now()+5100;
        if(event==='a'&&!l.track&&typeof payload?.data==='string'&&payload.data.length<1500){
            playPacket(l.id,{chunks:[{to:profile.id,token:l.token,data:payload.data,fast:true}]}).catch(()=>{})
        }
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
                backoff=1000;
                topics.forEach(join);
                clock=setInterval(()=>{
                    send('phoenix','heartbeat',{});
                    for(const link of topics.values())if(link.track)emit(link,'ping')
                },2200)
            };
            ws.onmessage=e=>{if(socket===ws)message(e)};
            ws.onclose=()=>{
                if(socket!==ws)return;
                reset();
                if(topics.size){
                    retry=setTimeout(()=>{retry=null;connect()},backoff);
                    backoff=Math.min(30000,backoff*2)
                }
            }
        }catch{reset()}
    }
    function reset(){
        clearInterval(clock);clearTimeout(retry);retry=null;
        const ws=socket;socket=null;ws?.close();
        topics.forEach(l=>{l.joined=false;l.aliveUntil=0})
    }
    return {
        add(l){
            if(!live||!l.secret||!l.fast||!window.campusConfig?.key||!/^[a-f0-9-]{36}$/.test(l.token))return;
            const topic=topicFor(l);
            if(topics.has(topic))return;
            topics.set(topic,l);
            if(socket?.readyState===1)join(l);else connect()
        },
        remove(l){
            const topic=topicFor(l);
            if(topics.get(topic)!==l)return;
            topics.delete(topic);
            if(!topics.size)reset();
            else send(topic,'phx_leave',{})
        },
        push(l,data){
            return l.aliveUntil>performance.now()&&emit(l,'a',{data})
        }
    }
})();
