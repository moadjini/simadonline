// Local browser test, never included in the deployed site. No real microphone,
// public campus visits or user data. The opt-in socket check uses Supabase.
import http from 'node:http';
import {readFileSync} from 'node:fs';
import {DB} from './sandbox.mjs';
import worker from '../dist/server/index.js';
import relay from '../api/live.js';
const managed=process.argv.includes('--port');
const port=Number(managed?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT)||5178,base='http://127.0.0.1:'+port;
globalThis.fetch=async(url,options)=>{
  if(new URL(url).pathname!=='/live')throw Error('Unexpected request');
  return worker.fetch(new Request(url,options),{DB});
};
const html=content=>new Response(content,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}});
async function serve(req){
  const url=new URL(req.url,base);
  if(url.pathname==='/')return html(readFileSync('scripts/voice-test.html','utf8'));
  if(url.pathname==='/live'){
    const bytes=[];for await(const chunk of req)bytes.push(chunk);
    const response=await relay.fetch(new Request(url,{method:'POST',headers:req.headers,body:Buffer.concat(bytes)}));
    await new Promise(resolve=>setTimeout(resolve,Number(req.headers['x-test-delay'])||35));
    return response
  }
  if(url.pathname==='/room.html'){
    const simulated=`<script>
    const options=new URLSearchParams(location.search);
    if(options.has('blocked'))Object.defineProperty(window,'RTCPeerConnection',{value:undefined});
    if(options.has('legacy'))Object.defineProperty(AudioContext.prototype,'audioWorklet',{value:undefined});
    if(options.has('crowd'))Object.defineProperty(window,'WebSocket',{value:parent.TestSocket});
    else if(!options.has('socket'))Object.defineProperty(window,'WebSocket',{value:undefined});
    const realFetch=window.fetch;
    window.fetch=(url,args)=>realFetch(url,args?.method==='POST'?{...args,headers:{...args.headers,'x-test-delay':options.get('lag')||'35'}}:args);
    let captures=0,mixMeter,testGain;
    const syntheticDevices={async getUserMedia(){
        captures++;
        const ctx=audioContext(),osc=ctx.createOscillator(),level=ctx.createGain(),dest=ctx.createMediaStreamDestination();
        osc.frequency.value=Number(options.get('tone'));testGain=level.gain;testGain.value=options.has('levels') ? .035:.15;
        osc.connect(level).connect(dest);osc.start();return dest.stream
    }};
    Object.defineProperty(navigator,'mediaDevices',{value:syntheticDevices});
    </script>`;
    const test=`<script>
    window.testAudio={
      ready:() => (!options.has('track')||online.length>1)&&navigator.mediaDevices===syntheticDevices&&!$('tools').hidden,
      captures:()=>captures,
      checkMic:()=>{$('settings').click();$('micTest').click()},
      note:()=>$('testNote').textContent,
      networkMic:()=>!!stream||online.some(p=>p.voice),
      confirmed:()=>[...peers.values()].filter(l=>l.track&&l.played).length,
      polling:()=>[...peers.values()].filter(l=>performance.now()-l.lastPollAudio<900).length,
      currentFast:()=>[...peers.values()].filter(l=>l.fastFrames&&l.receivedSeq===l.lastSeq&&performance.now()-l.lastSound<550).length,
      links:()=>[...peers.values()].filter(l=>l.track&&l.aliveUntil>performance.now()).length,
      fast:()=>[...peers.values()].filter(l=>l.fastFrames>4).length,
      courtyard:()=>room?.state()?.outside,
      total:()=>[...peers.values()].filter(l=>l.lastSound&&performance.now()-l.lastSound<550).length,
      end:()=>{stopVoice();campusLive.leave()},
      loseReceiver:()=>{for(const key of peers.keys())if(key.startsWith('in'))closeOne(key)},
      position:async metres=>{
        const state=room.state();
        room.state=()=>({...state,x:6.4,z:32.2+metres});
        await campusLive.send('sync')
      },
      move:async x=>{classEntrance.x=x;await campusLive.send('sync')},
      present:()=>update('claim',''),
      release:()=>update('release',''),
      backup:()=>$('backupVoice').click(),
      forced:()=>peers.size===2&&[...peers.values()].every(p=>p.relayOnly),
      unlock:()=>audioContext().resume(),
      mic:()=>$('voice').click(),
      speaker:()=>$('speaker').click(),
      quiet:()=>!speakers,
      relayed:()=>[...peers.values()].some(p=>p.frames),
      listening:()=>[...peers.keys()].some(k=>k.startsWith('in')),
      status:()=>[$('status').textContent,$('notice').textContent,contextAudio?.state,'captures '+captures,...Array.from(peers.values(),p=>[p.key.slice(0,3),p.pc?.connectionState,p.pc?.iceGatheringState,
        p.pc?.localDescription?.sdp.includes('a=candidate:'),p.pc?.remoteDescription?.sdp.includes('a=candidate:'),p.track?.enabled,p.frames,!!p.direct,!!p.secret])],
      direct:()=>[...peers.values()].some(l=>!l.track&&directReady(l)),
      // Exercise the receiving graph separately on CI browsers without ICE.
      testTrack:async()=>{
        const audio=await syntheticDevices.getUserMedia();
        const id=online.find(p=>p.user_id!==profile.id).user_id;
        const link={key:'test-track',id,pc:{connectionState:'connected',close(){}},directHeard:true};
        peers.set(link.key,link);
        attachVoice(link,audio.getAudioTracks()[0])
      },
      setTone:level=>testGain.value=level,
      mixed:()=>{
        if(!voiceBus)return 0;
        if(!mixMeter){
          mixMeter=contextAudio.createAnalyser();mixMeter.fftSize=2048;
          voiceBus.output.connect(mixMeter)
        }
        const samples=new Float32Array(mixMeter.fftSize);
        mixMeter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs))
      },
      level:()=>{
        let peak=0;
        for(const link of peers.values())for(const output of [link.direct,link.output]){
          if(!output)continue;
          if(!output.test){output.test=contextAudio.createAnalyser();output.test.fftSize=1024;output.connect(output.test)}
          const data=new Float32Array(1024);output.test.getFloatTimeDomainData(data);
          for(const sample of data)peak=Math.max(peak,Math.abs(sample))
        }
        return peak
      }
    };
    window.addEventListener('error',event=>parent.testError(event.message));
    </script>`;
    const room=readFileSync('docs/room.html','utf8');
    if(!room.includes('<html lang="en">')||!room.includes('</body>'))throw Error('Room template changed');
    return html(room.replace('<html lang="en">','<html lang="en">'+simulated).replace('</body>',test+'</body>'))
  }
  return worker.fetch(new Request(url),{DB})
}
http.createServer(async(req,res)=>{
  try{
    const result=await serve(req);
    res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()))
  }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(port,managed?'0.0.0.0':'127.0.0.1',()=>console.log('Open '+base+' for the two-player voice check'))
