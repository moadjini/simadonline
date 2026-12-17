// Vendored Three.js runs as a classic script, including under file://.
window.E3Scene=(()=>{
function build(root,level,fail,outside=false,hall=null,startAt=null){
    const cpu=level===3;
    const T=window.THREE;
    if(!T)throw Error('The local Three.js engine is missing. Extract the entire folder including vendor, then retry.');
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-label',outside?'Interactive 3D SIMAD campus':'Interactive 3D classroom '+destination.code);
    canvas.tabIndex=0;
    let reason='';
    canvas.addEventListener('webglcontextcreationerror',e=>reason=e.statusMessage);
    const gl=cpu?null:canvas.getContext('webgl2',{alpha:false,antialias:level>0,powerPreference:'default'});
    if(!cpu&&!gl){
        const legacy=!!document.createElement('canvas').getContext('webgl');
        throw Error((legacy?'Only WebGL 1 is available.':'WebGL is unavailable.')+' Standard graphics need WebGL 2. Check Chrome graphics acceleration. '+(reason||'').slice(0,160))
    }
    canvas.dataset.engine=cpu?'software':'webgl2';
    const renderer=cpu?softwareRenderer(T,canvas,outside):new T.WebGLRenderer({canvas,context:gl});
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1,.045,outside?125:85);
    camera.rotation.order='YXZ';
    scene.background=new T.Color(0xb9e1fa);
    const hemi=new T.HemisphereLight(0xfffdf9,0xe2dcd5,1.82);
    const sun=new T.DirectionalLight(0xffefd1,2.18);
    sun.position.set(-9,6.7,-4.2);
    Object.assign(sun.shadow.camera,{near:.25,far:31,left:-8,right:8,top:7,bottom:-7});
    if(outside){
        sun.position.set(-24,49,44);sun.target.position.set(0,0,22);scene.add(sun.target);
        Object.assign(sun.shadow.camera,{far:122,left:-48,right:48,top:46,bottom:-46});
    }
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00024;sun.shadow.normalBias=.016;
    sun.castShadow=true;sun.shadow.autoUpdate=false;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    const bounce=new T.DirectionalLight(0xe5f6ff,.86);bounce.position.set(3,6,5);
    scene.add(hemi,sun,bounce);
    const lamps=[-3.5,3.65].map(z=>{
        const l=new T.PointLight(0xfffaf6,4.1,7,2);l.position.set(0,3.09,z);scene.add(l);return l
    });
    const abort=new AbortController();
    let destroyed=false,broken=false,observer,fr=0;
    function on(obj,type,handler){obj.addEventListener(type,handler,{signal:abort.signal})}
    function destroy(){
        if(destroyed)return;
        destroyed=true;abort.abort();cancelAnimationFrame(fr);observer?.disconnect();
        if(document.pointerLockElement===canvas)document.exitPointerLock();
        scene.traverse(obj=>{
            obj.geometry?.dispose();obj.material?.map?.dispose();obj.material?.dispose();if(obj.isInstancedMesh)obj.dispose();
        });
        sun.shadow.dispose();renderer.dispose();canvas.remove();
        if(gl&&!gl.isContextLost())renderer.forceContextLoss()
    }
    function lost(error){
        if(destroyed||broken)return;
        broken=true;queueMicrotask(()=>{if(!destroyed)fail(error)})
    }
    on(canvas,'webglcontextlost',e=>{e.preventDefault();lost(Error('Graphics context lost. Close other GPU-heavy tabs, then retry 3D.'))});
    let shaderFailure;
    renderer.debug.onShaderError=(gl,p,vs,fs)=>{
        shaderFailure=Error('3D shader failed. '+(gl.getProgramInfoLog(p)||gl.getShaderInfoLog(fs)||gl.getShaderInfoLog(vs)||'Update your graphics driver.').slice(0,180));
    };
    let dirty=true,qualityLevel=level,fastFrame=false;
    function resize(){
        let w=root.clientWidth,h=root.clientHeight;
        if(!w||!h)return;
        camera.aspect=w/h;camera.fov=w<h?78:65;camera.updateProjectionMatrix();
        const ratio=cpu?(fastFrame?Math.min(1,Math.sqrt((outside?128000:186000)/(w*h))):1):Math.min(devicePixelRatio,[.76,1,1.7][qualityLevel],Math.sqrt([950000,2100000,3600000][qualityLevel]/(w*h)));
        renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);dirty=true
    }
    function quality(n){
        qualityLevel=n;renderer.shadowMap.enabled=!cpu&&n>0;
        sun.intensity=n?1.68:.83;hemi.intensity=n?1.95:2.03;
        lamps.forEach(l=>l.visible=!outside&&n>0);
        if(outside){sun.intensity=1.56;hemi.intensity=2.23;bounce.intensity=.52}
        const size=n===2?2048:1024;
        if(size!==sun.shadow.mapSize.x){
            sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size)
        }
        sun.shadow.needsUpdate=true;resize()
    }
    function draw(inMotion=false){
        if(cpu&&fastFrame!==inMotion){fastFrame=inMotion;resize()}
        if(cpu)renderer.render(scene,camera,inMotion);else renderer.render(scene,camera);
        if(shaderFailure)throw shaderFailure;
        if(gl?.isContextLost())throw Error('WebGL 2 stopped responding. Retry with Low graphics.');
        dirty=false
    }
    try{
        root.replaceChildren(canvas);
        if(!root.clientWidth||!root.clientHeight)throw Error('3D viewport has zero size. Restore this window and retry.');
        const {paint,door,swing}=hall?buildGallery(T,scene,cpu,hall):outside?buildCourtyard(T,scene,cpu):buildE3(T,scene,cpu);
        const entrance=startAt||(outside?campusStart:classEntrance);
        camera.position.set(entrance.x,1.61+(entrance.h||0),entrance.z);camera.rotation.set(entrance.pitch,entrance.yaw,0);
        quality(level);draw();
        if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(resize);observer.observe(root)}
        else on(window,'resize',resize);
        return {T,scene,camera,canvas,swing,paint:(...args)=>{paint(...args);dirty=true},door,quality,destroy,on,resize,
            dirty:()=>dirty||fastFrame,draw,updateShadow(){sun.shadow.needsUpdate=true;dirty=true},
            loop(fn){
                function frame(t){
                    if(destroyed||broken)return;
                    try{fn(t);fr=requestAnimationFrame(frame)}catch(e){lost(e)}
                }
                fr=requestAnimationFrame(frame)
            }}
    }catch(e){destroy();throw e}
}
function preview(root){
    let ctx;
    const fallback=e=>{ctx?.destroy();console.warn(e);root.textContent='Enter the classroom to retry 3D.'};
    try{ctx=build(root,1,fallback,true)}catch{ctx=build(root,3,fallback,true)}
    ctx.camera.position.set(6.4,2.46,32.2);ctx.camera.rotation.set(.093,.32,0);ctx.draw();
    ctx.loop(()=>{if(ctx.dirty())ctx.draw()});
}
function start(root,api,level){
    const ctx=build(root,level,api.fail,api.outside,api.hall,api.spawn);
    try{return controls(ctx,api)}catch(e){ctx.destroy();throw e}
}
function controls(ctx,api){
    const {T,scene,camera,canvas,on,door}=ctx;
    const outside=api.outside,entrance=api.spawn||(outside?campusStart:classEntrance);
    const hall=api.hall;
    let height=entrance.h||0,swinging=null;
    const collides=hall?(x,z)=>hallSurface(hall,x,z,height)===null:outside?outsideBlocked:blocked;
    const position=()=>hall?hallPose(hall,x,z,height):{x,z};
    function through(key,action){
        if(swinging||transitioning)return;
        clear();swinging={key,action,time:0}
    }
    let x=entrance.x,z=entrance.z,yaw=entrance.yaw,pitch=entrance.pitch,look=yaw,tilt=pitch;
    let rise=height,vx=0,vz=0,eye=1.61,seat=null,standAt=null,paused=false,drag=null,sx=0,sy=0;
    let last=performance.now(),sent=0,phase=0,still=true,prevHint='',wasWalking=false;
    const people=remoteStudents(T,scene,()=>{still=false}),keys=new Set(),stick=$('stick');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const modal=()=>!!document.querySelector('dialog[open]');
    const resetStick=()=>{sx=sy=0;stick.style.removeProperty('--x');stick.style.removeProperty('--y')};
    const clear=()=>{keys.clear();vx=vz=0;resetStick();drag=null};
    const locked=()=>document.pointerLockElement===canvas;
    function unlock(){clear();if(locked())document.exitPointerLock()}
    function target(){
        if(campusControls.frozen||swinging)return ['',null];
        if(hall){
            const [distance,bearing]=hallGuide(hall,x,z,height);
            api.guide(distance,bearing-yaw,Math.round(height/storey));
            const hit=hallDoor(hall,x,z,height);
            if(hit?.exit&&Math.cos(yaw)<.35)return ['Exit to campus',()=>through(hit.exit,()=>api.exitHall(hit.exit))];
            if(hit?.room&&Math.cos(yaw)>-.35){
                if(sid&&hit.room.key!==0)return ['Scheduled lecture in E-3',null];
                return ['Enter '+hit.room.code,()=>through(hit.room,()=>api.visit(hit.room))]
            }
            return ['',null]
        }
        if(outside){
            const door=nearClass(x,z);
            const [distance,bearing]=campusGuide(x,z);
            api.guide(distance,bearing-yaw);
            if(!door||sid&&door!==schoolDoor||Math.cos(yaw-door.a)<-.38)return ['',null];
            return ['Open '+door.wing,()=>through(door,()=>api.enter(door))]
        }
        if(seat===12)return ['Disconnect from screen',api.disconnect];
        if(seat!==null)return ['Stand up',()=>api.choose(seat)];
        if(z>6.04||door.angle>1.54&&z>5.21&&Math.abs(x-3.62)<.88)return ['Return to corridor',api.leave];
        if((Math.cos(yaw)<-.1||z>5.11)&&z>4.30&&Math.abs(x-3.62)<1.32&&Math.abs(z-5.6)<1.52){
            const closing=!!door.target;
            if(Math.abs(z-5.6)<.31|| (z>5.25&&Math.hypot(x-4.32,z-5.61)<1.435))
                return ['Step clear of the door',null];
            return [closing?'Close door':'Open door',()=>{door.target=closing?0:Math.PI/2}]
        }
        if((Math.abs(x)<2.55&&z< -3.6)||Math.hypot(x+2.88,z+4.68)<1.25)
            return api.busy()?['View presentation',api.board]:campusControls.label(12)?
                ['Presenter · '+campusControls.label(12),null]:['Connect to screen',api.claim];
        let best=1.18,index=-1;
        desks.forEach((d,i)=>{
            const dist=Math.hypot(d.x-x,d.z+.62-z);
            if(dist<best&&z>d.z-.08){best=dist;index=i}
        });
        if(index>=0&&campusControls.label(index))return [desks[index].label+' · '+campusControls.label(index),null];
        if(index>=0)return people.taken(index)?['Seat occupied',null]:['Sit at '+desks[index].label,()=>api.choose(index)];
        return ['',null]
    }
    function interact(){if(!paused&&!modal())target()[1]?.()}
    function hint(){
        const [label,act]=target();
        if(label===prevHint)return;
        prevHint=label;api.prompt(label,!!act)
    }
    on(window,'blur',clear);on(document,'visibilitychange',clear);
    on(window,'keydown',e=>{
        if(paused||modal()||e.ctrlKey||e.altKey||e.metaKey)return;
        if(e.code==='Escape'){unlock();return}
        if(e.code==='KeyE'&&!e.repeat){if(danceMode)setDance(0);else interact();return}
        if(e.code==='KeyB'&&!outside&&!e.repeat){api.board();return}
        if(e.code.startsWith('Arrow'))e.preventDefault();
        keys.add(e.code)
    });
    on(window,'keyup',e=>keys.delete(e.code));
    function rotate(dx,dy,sensitivity){
        look-=dx*sensitivity;tilt=Math.max(-1.38,Math.min(1.32,tilt-dy*sensitivity));
    }
    function pickHead(e){
        if(!campusControls.admin||modal())return false;
        const r=canvas.getBoundingClientRect();
        const point=locked()?new T.Vector2():new T.Vector2(
            (e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
        const ray=new T.Raycaster();camera.updateMatrixWorld();ray.setFromCamera(point,camera);
        const id=people.headAt(ray.ray);
        return id&&campusControls.select(id)
    }
    on(canvas,'pointerdown',e=>{
        if(!paused&&locked()&&e.button===0){pickHead(e);return}
        if(paused||locked()||e.button!==0)return;
        canvas.setPointerCapture(e.pointerId);
        drag={x:e.clientX,y:e.clientY,id:e.pointerId,travel:0}
    });
    on(canvas,'pointermove',e=>{
        if(!drag||drag.id!==e.pointerId||locked())return;
        const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
        drag.travel+=Math.hypot(dx,dy);drag.x=e.clientX;drag.y=e.clientY;
        rotate(dx,dy,e.pointerType==='touch'?.005:.0037)
    });
    on(canvas,'pointerup',e=>{
        if(drag?.id!==e.pointerId)return;
        const click=drag.travel<5;drag=null;
        if(click&&pickHead(e))return;
        if(click&&e.pointerType==='mouse'&&canvas.requestPointerLock&&!locked()){
            try{canvas.requestPointerLock()?.catch(()=>api.notice('Mouse capture was blocked. Drag to look around.'))}catch{api.notice('Drag to look around.')}
        }
    });
    on(canvas,'pointercancel',()=>drag=null);
    on(document,'mousemove',e=>{if(locked()&&!paused&&!modal())rotate(e.movementX,e.movementY,.0022)});
    on(document,'pointerlockchange',()=>{clear();document.body.classList.toggle('captured',locked())});
    on(document,'pointerlockerror',()=>api.notice('Mouse capture unavailable. Drag to look around.'));
    function joystick(e){
        if(!stick.hasPointerCapture(e.pointerId))return;
        const b=stick.getBoundingClientRect(),r=b.width/2;
        sx=(e.clientX-b.left-r)/r;sy=(e.clientY-b.top-r)/r;
        const f=Math.max(1,Math.hypot(sx,sy));sx/=f;sy/=f;
        stick.style.setProperty('--x',sx*25+'px');stick.style.setProperty('--y',sy*25+'px')
    }
    on(stick,'pointerdown',e=>{stick.setPointerCapture(e.pointerId);joystick(e)});
    on(stick,'pointermove',joystick);on(stick,'lostpointercapture',resetStick);
    on(stick,'pointercancel',resetStick);
    on(window,'orientationchange',clear);
    function sit(i){
        if(outside||i===seat)return;
        clear();
        if(i===12){
            standAt={x:-1.43,z:-4.63};
            x=-2.91;z=-4.705;look=yaw=-2.81;tilt=pitch=-.075;
        }else if(i!==null){
            const d=desks[i];if(!d)return;
            if(seat===null)standAt={x,z};
            x=d.x;z=d.z+.62;
            look=yaw=Math.atan2(d.x,d.z+5.88);tilt=pitch=-.042;
        }else{
            const d=desks[seat];
            if(seat===12){x=-1.43;z=-4.63;seat=null;still=false;hint();return}
            if(standAt&&!blocked(standAt.x,standAt.z,door.angle>1.5)&&Math.hypot(standAt.x-x,standAt.z-z)<1.4)({x,z}=standAt);
            else{x=d.x;z=d.z+1.375}
        }
        seat=i;still=false;hint()
    }
    const axis=(a,b)=>Number(keys.has(a)||keys.has(b));
    ctx.loop(now=>{
        // The software renderer can run below 12 FPS. Preserve walking speed
        // with swept movement in 7 cm steps, without jumping after a tab change.
        const dt=Math.min(outside && canvas.dataset.engine==='software' ? .23 : .08,Math.max(0,(now-last)/1000));last=now;
        if(paused||document.hidden)return;
        if(modal())clear();
        if(swinging){
            clear();
            const t=Math.min(1,(swinging.time+=dt)/.44);
            ctx.swing?.(swinging.key,t*t*(3-2*t));still=false;
            if(t===1){
                const {action,key}=swinging;
                swinging=null;ctx.swing?.(key,0);action();return
            }
        }
        if(campusControls.frozen){keys.clear();vx=vz=0;resetStick()}
        const a=sx+axis('KeyD','ArrowRight')-axis('KeyA','ArrowLeft');
        const b=sy+axis('KeyS','ArrowDown')-axis('KeyW','ArrowUp');
        const run=axis('ShiftLeft','ShiftRight')||Math.hypot(sx,sy)>.94;
        const speed=(seat===null?(run?4.1:2.05):0)/Math.max(1,Math.hypot(a,b));
        const f=1-Math.exp(-19*dt),smooth=reduced?1:1-Math.exp(-28*dt);
        yaw+=(look-yaw)*smooth;pitch+=(tilt-pitch)*smooth;
        vx+=((a*Math.cos(yaw)+b*Math.sin(yaw))*speed-vx)*f;
        vz+=((b*Math.cos(yaw)-a*Math.sin(yaw))*speed-vz)*f;
        if(Math.abs(vx)<.003)vx=0;if(Math.abs(vz)<.003)vz=0;
        const oldX=x,oldZ=z;
        const open=door.angle>1.54&&door.target>1.54;
        const n=Math.max(1,Math.ceil(Math.hypot(vx,vz)*dt/.07));
        for(let i=0;i<n;i++){
            if(hall){
                const u=x+vx*dt/n,v=z+vz*dt/n;
                const hx=hallSurface(hall,u,z,height);
                if(hx!==null){x=u;height=hx}
                const hz=hallSurface(hall,x,v,height);
                if(hz!==null){z=v;height=hz}
                continue
            }
            if(!collides(x+vx*dt/n,z,open))x+=vx*dt/n;
            if(!collides(x,z+vz*dt/n,open))z+=vz*dt/n;
        }
        if(door.angle!==door.target){
            door.angle+=Math.sign(door.target-door.angle)*Math.min(dt*2.64,Math.abs(door.target-door.angle));
            door.pivot.rotation.y=door.angle;ctx.updateShadow();still=false
        }
        const distance=Math.hypot(x-oldX,z-oldZ),walking=distance>.0001;
        if(danceMode&&(a||b))setDance(0);
        phase+=distance*8;
        eye+=((seat===null?1.61:1.185)-eye)*(reduced?1:1-Math.exp(-13*dt));
        const bob=walking&&!reduced?.016*Math.sin(phase):0;
        if(outside)rise+=((hall?height:campusHeight(x,z))-rise)*(reduced?1:1-Math.exp(-18*dt));
        const y=eye+bob+rise;
        const changed=Math.abs(camera.position.y-y)+Math.abs(camera.rotation.y-yaw)+Math.abs(camera.rotation.x-pitch)>.00001;
        camera.position.set(x,y,z);camera.rotation.set(pitch,yaw,0);
        if(danceMode){
            const local=position();people.move('local-dancer',local.x,local.z,yaw+Math.PI);
            // Find a front or side angle that stays inside the walkable space.
            let best=0,view=yaw;
            for(const turn of [0,.72,-.72,1.55,-1.55,Math.PI]){
                const angle=yaw+turn;
                let d=.15;
                while(d<2.55&&!collides(x-d*Math.sin(angle),z-d*Math.cos(angle),open))d+=.1;
                if(d>best){best=d-.12;view=angle}
                if(best>2.3)break
            }
            camera.position.set(x-best*Math.sin(view),rise+1.32,z-best*Math.cos(view));
            camera.lookAt(x,rise+.98,z)
        }
        if(now-sent>(walking||changed?125:1200)||wasWalking&&!walking){const p=position();api.move(p.x,p.z,yaw+Math.PI);sent=now}
        wasWalking=walking;
        const moving=people.tick(dt,now);
        hint();
        if(!still||walking||moving||changed||ctx.dirty())ctx.draw(walking||changed||moving);
        still=true
    });
    return {cpu:canvas.dataset.engine==='software',paint:ctx.paint,quality:ctx.quality,interact,unlock,sit,
        pause(value){paused=value;unlock();if(!paused){ctx.resize();prevHint=null;still=false}},
        destroy(){unlock();document.body.classList.remove('captured');ctx.destroy()},
        sync(list){people.sync(list);still=false},
        move(...args){people.move(...args);still=false},
        reset(){look=yaw=seat===12?-2.81:seat===null?entrance.yaw:Math.atan2(x,z+5.25);tilt=pitch=-.09;still=false},
        local:()=>({x,z,h:height,yaw,pitch}),state:()=>({outside,...position(),eye,yaw,pitch,seat,door:door.angle,locked:locked()})}
}
return {start,preview}
})();






