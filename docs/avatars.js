function remoteStudents(T,scene,invalidate=()=>{}){
    const all=new Map(),v=new T.Vector3();
    function create(person){
        const root=new T.Group();scene.add(root);
        const brown=person.skin||'#74412e',ink=0x17151a,cloth=person.color||'#006c65';
        const female=person.gender==='female',male=person.gender==='male';
        const scarf=person.style==='scarf',hood=person.style==='hood';
        function part(parent,color,x,y,z,w,h,d,round=false){
            const shape=round?new T.SphereGeometry(.5,16,12):new T.CapsuleGeometry(.5,.49,4,12);
            const obj=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.74}));
            obj.scale.set(w,h/(round?1:1.49),d);obj.position.set(x,y,z);parent.add(obj);return obj
        }
        // Shaped jacket, ribbed collar, zipper and contrasting sleeves.
        const body=new T.LatheGeometry([[.15,.85],[.193,.87],[.206,.925],[.20,1.07],[.223,1.30],[.236,1.355],[.202,1.405],[.085,1.456],[0,1.46]].map(p=>new T.Vector2(...p)),24);
        const torso=new T.Mesh(body,new T.MeshStandardMaterial({color:cloth,roughness:.86}));
        torso.scale.z=.667;torso.scale.x=female ? .94 : male ? 1.045 : 1;root.add(torso);
        part(root,ink,0,.9,0,.399,.081,.266);
        part(root,brown,0,1.456,0,.143,.19,.154);
        part(root,hood?cloth:ink,0,1.427,0,.243,.071,.211);
        part(root,cloth,0,1.38,-.121,.398,.26,.174,true).visible=hood;
        if(!hood&&!scarf){
            part(root,0xdededa,0,1.156,.159,.009,.484,.009);
            for(let i=0;i<5;i++)part(root,0xb8b9ba,.014,1+i*.085,.161,.017,.017,.013,true)
        }
        if(hood){
            for(const side of [-1,1]){
                part(root,0xf9f3df,.048*side,1.307,.161,.006,.18,.007);
                part(root,0xd7d2ca,.048*side,1.208,.162,.01,.026,.011)
            }
        }
        const patch=part(root,0xfee0a3,.11,1.301,.144,.067,.081,.016,true);
        patch.rotation.y=.33;
        part(root,0x0c545f,.11,1.303,.154,.049,.06,.012,true);
        if(scarf){
            part(root,cloth,0,1.57,-.031,.344,.454,.333,true);
            part(root,cloth,0,1.414,.035,.381,.239,.323,true);
            part(root,cloth,.083,1.342,.15,.15,.284,.057).rotation.z=-.48
        }
        part(root,brown,0,1.621,.014,.268,.325,.276,true);
        part(root,brown,0,1.558,.057,.212,.191,.191,true);
        if(!scarf){
            if(female){
                part(root,ink,0,1.644,-.104,.295,.263,.166,true);
                for(const side of [-1,1]){
                    part(root,ink,side*.139,1.576,-.046,.063,.307,.128,true).rotation.z=side*.073;
                    part(root,ink,side*.149,1.442,-.007,.068,.177,.094,true)
                }
                part(root,ink,0,1.51,-.194,.156,.328,.151,true).rotation.x=.24;
                part(root,ink,0,1.728,-.136,.174,.167,.153,true)
            }else if(male){
                part(root,ink,0,1.664,-.065,.278,.182,.202,true)
            }
            part(root,ink,0,1.724,-.009,.284,.163,.309,true);
            for(let i=0;i<15;i++){
                const a=i*2*Math.PI/15;
                part(root,ink,.103*Math.cos(a),1.746+.009*Math.cos(7*a),.097*Math.sin(a),.081,.079,.084,true)
            }
        }
        let mouth;
        if(person.face){
            // Project the portrait onto a curved, oval mesh on the head.
            const geo=new T.BufferGeometry();
            const verts=[0,1.619,.172],uv=[.5,.5],faces=[];
            const N=36;
            for(let i=1;i<=10;i++)for(let j=0;j<N;j++){
                const t=j*2*Math.PI/N,u=i*.1*Math.cos(t),v=i*.1*Math.sin(t);
                verts.push(.121*u,1.619+.149*v,.042+.13*Math.sqrt(1-.92*(u*u+v*v)));
                uv.push(.5+.5*u,.5+.5*v);
                const k=(i-1)*N+1+j,l=(i-1)*N+1+(j+1)%N;
                if(i===1)faces.push(0,k,l);else faces.push(k-N,k,l,l,l-N,k-N)
            }
            geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));
            geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(faces);geo.computeVertexNormals();
            const texture=new T.TextureLoader().load(person.face,()=>{if(root.parent)invalidate()});
            texture.colorSpace=T.SRGBColorSpace;
            const photo=new T.Mesh(geo,new T.MeshBasicMaterial({map:texture}));photo.name='Portrait';root.add(photo)
        }else{
            part(root,brown,0,1.595,.147,.042,.057,.041,true);
            mouth=part(root,0x542728,0,1.542,.152,.066,.011,.01,true)
        }
        const arms=[],legs=[];
        for(let sign of [-1,1]){
            if(!scarf)part(root,brown,sign*.129,1.61,.007,.04,.071,.04,true);
            if(!person.face){
                part(root,0xffeddd,sign*.052,1.631,.143,.048,.024,.012,true);
                part(root,ink,sign*.052,1.631,.15,.022,.023,.011,true);
                part(root,0xffffff,sign*.052+.004,1.636,.156,.005,.005,.004,true);
                part(root,ink,sign*.052,1.663,.144,.056,.011,.01,true).rotation.z=-sign*.12
            }
            const shoulder=new T.Group();shoulder.position.set(.223*sign,1.344,0);root.add(shoulder);
            const sleeve=hood||scarf?cloth:0xe7e3d8;
            const shirt=part(shoulder,sleeve,0,-.125,0,.139,.363,.146);
            const elbow=new T.Group();shoulder.add(elbow);elbow.position.y=-.278;
            part(elbow,sleeve,0,-.112,0,.119,.322,.125);
            part(elbow,cloth,0,-.239,0,.117,.069,.118);
            const wrist=new T.Group();wrist.position.y=-.254;elbow.add(wrist);
            part(wrist,brown,0,-.056,.015,.076,.149,.101,true);
            part(wrist,brown,-sign*.04,-.05,.049,.039,.071,.044,true);
            arms.push({shoulder,shirt,elbow,wrist});
            const hip=new T.Group();hip.position.set(sign*.105,.892,0);root.add(hip);
            part(hip,0x24354a,0,-.207,0,.192,.537,.215);
            const knee=new T.Group();knee.position.set(0,-.408,0);hip.add(knee);
            part(knee,0x24354a,0,-.201,0,.163,.509,.177);
            part(knee,0x162239,0,-.42,.056,.166,.13,.287,true);
            part(knee,0xf2ede2,0,-.468,.056,.173,.06,.295,true);
            for(let i=0;i<3;i++)part(knee,0xffffff,0,-.373-i*.007,.085+.023*i,.093,.009,.013);
            legs.push({hip,knee})
        }
        // Pivot the body at the hips so the feet can step under the dancer.
        const rig=new T.Group();rig.position.y=.89;
        for(const child of [...root.children]){child.position.y-=.89;rig.add(child)}
        root.add(rig);
        const tag=document.createElement('canvas');tag.width=512;tag.height=100;
        const g=tag.getContext('2d');g.fillStyle='#102838ef';g.beginPath();g.roundRect(0,0,512,100,40);g.fill();g.fillStyle=person.voice?'#ffcb65':'#51edb3';g.beginPath();g.arc(39,50,12,0,7);g.fill();
        g.fillStyle='white';g.textAlign='center';g.font='bold 45px Arial';g.fillText(person.name,274,67,412);
        const tex=new T.CanvasTexture(tag);tex.colorSpace=T.SRGBColorSpace;
        const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,depthWrite:false}));sprite.position.y=2.01;sprite.scale.set(1.13,.22,1);root.add(sprite);
        if(typeof inCourtyard!=='undefined'&&inCourtyard)root.position.set(campusStart.x,0,campusStart.z);
        else root.position.set(3.64,0,4.79);
        if(typeof currentHall!=='undefined'&&currentHall&&!person.local)root.visible=false;
        sprite.visible=!person.local;
        // Stagger the gestures so simultaneous speakers don't mirror each other.
        let seed=0;
        for(const c of String(person.user_id))seed=(31*seed+c.charCodeAt(0))>>>0;
        return {root,rig,mouth,sprite,target:root.position.clone(),arms,legs,torso,heading:Math.PI,update:true,
            phase:(seed%628)/100,gesture:0,stress:0}
    }
    const signature=p=>[p.name,p.skin,p.style,p.gender,p.color,p.voice,p.face].join('|');
    const lastPose=new Map();
    function sync(list){
        for(const [id,a] of all)if(!list.some(p=>p.user_id===id&&a.key===signature(p))){
            if(list.some(p=>p.user_id===id))lastPose.set(id,a);
            scene.remove(a.root);
            a.root.traverse(o=>{if(!o.isSprite)o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
            all.delete(id)
        }
        for(const p of list){
            const a=all.get(p.user_id)||create(p);all.set(p.user_id,a);
            if(p.dance===5&&a.dance!==5)a.kissStart=performance.now();
            a.hand=p.hand;a.dance=p.dance||0;a.update=true;a.key=signature(p);
            a.canTalk=p.voice&&!p.silenced;
            const previous=lastPose.get(p.user_id);
            if(previous){
                a.placed=previous.placed;a.root.visible=previous.root.visible;a.root.position.copy(previous.root.position);a.root.rotation.copy(previous.root.rotation);
                a.target.copy(previous.target);a.heading=previous.heading;a.seat=previous.seat;
                a.gesture=previous.gesture;a.stress=previous.stress;lastPose.delete(p.user_id)
            }
            
            if(p.seat===12){a.target.set(-2.91,-.349,-4.705);a.heading=.33}
            else if(p.seat!=null&&desks[p.seat]){
                const d=desks[p.seat];a.target.set(d.x,-.349,d.z+.62);a.heading=Math.PI;
            }else if(a.seat===12){a.target.set(-1.43,0,-4.63)}else if(a.seat!=null){
                const d=desks[a.seat];a.target.set(d.x,0,d.z+1.375)
            }
            a.seat=p.seat
        }
    }
    function move(id,x,z,r){
        const a=all.get(id);
        if(!a||a.seat!=null||![x,z,r].every(Number.isFinite))return;
        const p=inCourtyard?readHallPose(x,z):null;
        if(inCourtyard?(currentHall?p?.g!==currentHall:outsideBlocked(x,z)):blocked(x,z,true)){
            a.root.visible=false;a.placed=false;return
        }
        if(p)({x,z}=p);
        a.root.visible=true;
        if(a.target.x===x&&a.target.z===z&&a.heading===r&&a.placed)return;
        a.target.set(x,p?p.h:inCourtyard?campusHeight(x,z):0,z);a.heading=r;a.update=true;
        if(!a.placed){a.root.position.copy(a.target);a.root.rotation.y=r;a.placed=true}
    }
    function tick(dt,t){
        let changed=false;
        for(const [id,a] of all){
            const {root,arms,legs,target}=a,sitting=a.seat!=null;
            const level=a.canTalk&&!a.dance?speechLevel(id,t):0;
            const dist=v.subVectors(target,root.position).length();
            const delta=Math.atan2(Math.sin(a.heading-root.rotation.y),Math.cos(a.heading-root.rotation.y));
            if(!level&&!a.gesture&&!a.dance&&!a.update&&dist<.001&&Math.abs(delta)<.001)continue;
            const factor=1-Math.exp(-(typeof live!=="undefined"&&live&&!sitting?8:14)*dt);
            root.position.lerp(target,factor);root.rotation.y+=delta*factor;
            const mode=sitting?0:a.dance,shuffle=mode===2,cheer=mode===3;
            const beat=t*(shuffle ? .0078:.0058),wave=Math.sin(beat),pulse=Math.sin(beat*2);
            const rig=a.rig;
            rig.position.x=mode?wave*(shuffle ? .069:.117):0;
            rig.position.y=.89+(mode ? .037*pulse-.039:0);
            rig.rotation.y=mode?(shuffle ? .4:.23)*wave:0;
            rig.rotation.z=mode ? .092*Math.cos(beat):0;
            const laugh=mode===4,kiss=mode===5;
            const chuckle=Math.sin(t*.022),sway=Math.sin(t*.0054);
            const phase=kiss?Math.min(1,Math.max(0,(t-a.kissStart)/2350)):0;
            const blow=Math.min(1,Math.max(0,(phase-.29)*3.7));
            rig.rotation.x=laugh?.17+.16*sway+.057*chuckle:kiss?.095*Math.sin(phase*Math.PI):0;
            if(a.mouth){
                a.mouth.scale.y=laugh?.038+.012*chuckle:kiss?.025:.011;
                a.mouth.scale.x=kiss?.027:.066;
            }
            if(laugh||kiss){
                rig.position.x=laugh?.033*sway:0;
                rig.position.y=.89+(laugh?.014*chuckle-.023:0);
                rig.rotation.z=laugh?.06*wave:0;rig.rotation.y=0;
            }
            if(kiss&&!a.heart){
                const h=new T.Shape();
                h.moveTo(0,-.082);
                h.bezierCurveTo(-.20,.035,-.06,.135,0,.058);
                h.bezierCurveTo(.06,.135,.20,.035,0,-.082);
                a.heart=new T.Mesh(new T.ShapeGeometry(h),new T.MeshBasicMaterial({color:0xff4466,side:T.DoubleSide}));
                root.add(a.heart)
            }
            if(a.heart){
                a.heart.visible=kiss&&phase>.29&&phase<1;
                a.heart.position.set(.035,1.57+.47*blow,.24+1.12*blow);
                a.heart.scale.setScalar(Math.max(.01,1.4*Math.sin(Math.PI*Math.max(0,phase-.29)/.71)));
            }
            const step=!sitting&&dist>.034?.455*Math.sin(t*.012):0;
            // Ease into a conversational pose, bridge short pauses and let
            // the arms settle fully so a stationary scene can stop drawing.
            a.gesture+=((level?1:0)-a.gesture)*(1-Math.exp(-(level?12:7)*dt));
            if(!level&&a.gesture<.005)a.gesture=0;
            a.stress+=(level-a.stress)*(1-Math.exp(-9*dt));
            const phrase=t*.00185+a.phase;
            const lead=Math.sin(phrase);
            for(let i=0;i<2;i++){
                const side=i?1:-1,lift=Math.max(0,side*wave);
                const {hip,knee}=legs[i],{shoulder,elbow,wrist}=arms[i];
                wrist.rotation.y=0;
                hip.rotation.z=mode?-.12*wave+side*(shuffle ? .05:.23)*lift:0;
                shoulder.rotation.y=mode?side*.25*pulse:0;
                if(laugh||kiss){
                    hip.rotation.z=side*.075;hip.rotation.x=laugh?-.09:0;knee.rotation.x=laugh?.18:0;
                    shoulder.rotation.y=-side*(laugh?.38:.24);
                    shoulder.rotation.z=side*(laugh?.12:.06);
                    if(laugh){
                        shoulder.rotation.x=i?-.63+.09*chuckle:-.74+.04*wave;
                        elbow.rotation.x=i?-1.97:-2.24+.08*chuckle;
                        shoulder.rotation.y=-side*(i?1.14:.66);
                        wrist.rotation.y=side*.5;
                    }else{
                        shoulder.rotation.x=i?-.72-.84*blow:-.1;
                        shoulder.rotation.y=i?-.69+.55*blow:0;
                        elbow.rotation.x=i?-2.32+1.94*blow:-.17;
                        wrist.rotation.y=i?blow:0;
                    }
                    continue
                }
                if(mode){
                    hip.rotation.x=-(shuffle ? .89:.49)*lift-.1;
                    knee.rotation.x=(shuffle?1.21:.7)*lift+.18;
                    shoulder.rotation.x=cheer?-2.51+.38*pulse:shuffle?side*.94*wave-.33:-.6+side*.56*wave;
                    shoulder.rotation.z=side*(cheer ? .55+.28*wave:shuffle ? .23:.71+.39*pulse);
                    elbow.rotation.x=cheer?-.36-.24*pulse:-1.15+.43*side*wave;
                    continue
                }
                const swing=i?step:-step;
                legs[i].hip.rotation.x=sitting?-Math.PI/2:swing;
                legs[i].knee.rotation.x=sitting?Math.PI/2:0;
                const raised=a.hand&&!i;
                shoulder.rotation.x=raised?-2.89:sitting?-.63:-swing;
                elbow.rotation.x=raised?-.14:sitting?-.94:-.17;
                shoulder.rotation.z=raised?-.38:0;
                if(raised||!a.gesture)continue;
                // Alternate the leading palm. Keep the other arm relaxed
                // and lift seated forearms from just above desk height.
                const focus=a.hand?1:.5+.5*side*lead;
                const amount=a.gesture*(.28+.72*focus);
                const accent=Math.sin(phrase*4.3+side*.85)*(.5+.5*a.stress);
                const open=.5+.5*Math.cos(phrase*2.4+side);
                const reach=(sitting ? .69 : .39)+.11*accent+.1*a.stress;
                shoulder.rotation.x+=amount*(-reach-shoulder.rotation.x);
                shoulder.rotation.z=side*amount*(.13+.17*open);
                shoulder.rotation.y=-side*amount*(.68-.53*open);
                elbow.rotation.x+=amount*(-(sitting?1.29:1.59)-.24*accent-.2*a.stress-elbow.rotation.x);
                wrist.rotation.y=side*amount*(.52+.79*open)
            }
            changed=true;a.update=false
        }
        return changed
    }
    function headAt(ray){
        let best=12,selected=null;
        const center=new T.Vector3(),hit=new T.Vector3(),sphere=new T.Sphere(center,.213);
        for(const [id,a] of all){
            if(id==='local-dancer'||!a.root.visible)continue;
            a.rig.localToWorld(center.set(0,.73,.02));
            if(!ray.intersectSphere(sphere,hit))continue;
            const distance=hit.distanceTo(ray.origin);
            if(distance<best){best=distance;selected=id}
        }
        return selected
    }
    return {sync,move,tick,headAt,taken:i=>[...all.values()].some(a=>a.seat===i)}
}


