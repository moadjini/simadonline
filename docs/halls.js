// One continuous gallery per wing. Metres, Y up, +Z looks out on the court.
// Room codes and stair locations are provisional until interior plans are available.
const storey=3.42, flightStart=4, flightEnd=7.1;
const galleries=[...new Set(campusDoors.map(d=>d.wing))].map((name,i)=>{
    const doors=campusDoors.filter(d=>d.wing===name);
    const ref=doors[0], a=ref.a, c=Math.cos(a), s=Math.sin(a);
    const abscissa=d=>d.x*c-d.z*s;
    const levels=Math.max(...doors.map(d=>d.levels.length));
    const mid=(Math.min(...doors.map(abscissa))+Math.max(...doors.map(abscissa)))/2;
    let center=mid;
    // Leave a clear double bay for the stairwell.
    if(levels>1)while(doors.some(d=>Math.abs(abscissa(d)-center)<3.15))center-=.5;
    const entries=doors.map(door=>({door,x:abscissa(door)-center}));
    const rooms=entries.flatMap(({door,x})=>door.levels.map(([key])=>({x,room:classroomFor(key)})));
    const front=name==='Teaching block'?-12.5:ref.x*s+ref.z*c;
    const left=Math.min(levels>1?-2.3:0,...entries.map(e=>e.x))-2.35;
    const right=Math.max(levels>1?2.3:0,...entries.map(e=>e.x))+2.35;
    return {name,entries,rooms,levels,left,right,offset:200*(i+1),a,
        originX:c*center+s*front,originZ:c*front-s*center,
        base:name==='East arcade'?.36:name==='Teaching block'?.3:.14}
});
const galleryFor=door=>galleries.find(g=>g.name===door.wing);
let currentHall=null;
function hallSurface(g,x,z,from,tolerance=.12){
    if(x<g.left+.46||x>g.right-.46||z>-.59||z< -8.57)return null;
    const depth=-z, side=Math.abs(x);
    let start=0,end=g.levels-1,offset=0;
    if(depth>3.27 && depth<7.38 && (side<.29||side>1.69))return null;
    if(depth>3.27 && depth<4.01 && g.levels===1)return null;
    if(depth>3.27 && side<=1.69 && depth<=4){
        if((x<0&&from<.5)||(x>0&&from>(g.levels-1)*storey-.5))return null
    }
    if(depth>4){
        if(side>1.69)return null;
        end--;
        const t=Math.min(1,(depth-flightStart)/(flightEnd-flightStart));
        offset=storey*(x>0?t/2:1-t/2)
    }
    const layer=Math.min(end,Math.max(start,Math.round((from-offset)/storey-1e-9)));
    const h=layer*storey+offset;
    return layer>=start&&layer<=end&&Math.abs(h-from)<tolerance?h:null
}
// Keep the existing four-number pose protocol. Separate distant wings and
// levels in network space, then reconstruct the exact ramp height on receipt.
function hallPose(g,x,z,h){
    return {x:x+g.offset,z:z+100*Math.round(h/storey)}
}
function readHallPose(x,z){
    const g=galleries[Math.round(x/200)-1];
    if(!g)return null;
    x-=g.offset;
    const level=Math.round(z/100);
    z-=100*level;
    const h=hallSurface(g,x,z,level*storey,storey/2+.002);
    return h===null?null:{g,x,z,h}
}
function hallReturn(){
    if($('quality').value==='-1')return campusExit();
    const g=galleryFor(destination.door),{x}=g.rooms.find(r=>r.room===destination);
    return {...hallPose(g,x,-2.91,destination.floor*storey),yaw:Math.PI,pitch:-.06}
}
function hallGuide(g,x,z,h){
    const target=g.rooms.find(t=>t.room===destination);
    const floor=Math.round(h/storey),goal=target?.room.floor||0;
    let u=target?.x??g.entries.reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b).x;
    let v=target?-2.84:-1.06;
    if(z< -3.28){
        // Traverse the U-shaped route in either direction.
        const up=goal*storey>h, across=Math.abs(goal*storey-h)>.001&&(up?x>0:x<0);
        u=Math.abs(goal*storey-h)<.001?x:up?-.97:.97;
        if(across&&z> -7.55)u=-u;
        v=across||z< -7.4&&Math.abs(x-u)>.5?-8.14:-2.55
    }else if(goal!==floor){
        u=goal>floor?.97:-.97;
        v=Math.abs(x-u)>.55?-2.52:-7.83
    }
    // Keep the arrow pointing at the actual doorway within reach.
    if(z>=-3.28&&floor===goal&&Math.abs(x-u)<1.12)v=target?-4:0;
    return [Math.hypot(x-u,z-v),Math.atan2(x-u,z-v)]
}
function hallDoor(g,x,z,h){
    if(z< -3.28)return null;
    const level=Math.round(h/storey);
    const entry=g.entries.find(e=>Math.abs(e.x-x)<1.22);
    if(!entry)return null;
    if(z> -1.65&&!level)return {exit:entry.door,x:entry.x};
    const t=g.rooms.find(t=>t.room.floor===level&&t.x===entry.x);
    return z< -1.58&&t?t:null
}
function buildGallery(T,root,cpu,g){
    const view=new T.Group();
    view.rotation.y=-g.a;
    view.position.set(-g.originX*Math.cos(g.a)+g.originZ*Math.sin(g.a),-g.base,
        -g.originZ*Math.cos(g.a)-g.originX*Math.sin(g.a));
    root.add(view);
    buildCourtyard(T,view,cpu,g);
    const palette=teachingBlockColors,pi=Math.PI;
    const mat=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.82});
    const cream=mat(palette.cream),trim=mat(palette.salmon),ivory=mat(0xfff7e5),plinth=mat(palette.base);
    const granite=mat(0x908778),edge=mat(0xe8ddbc),steel=mat(0x45565a),teak=mat(0x8d4930),walnut=mat(0x583426);
    const brass=mat(0xe4b565),glass=mat(0x355269),shade=mat(0x192432);
    const lamp=new T.MeshBasicMaterial({color:0xfffdee});
    const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),dummy=new T.Object3D(),batch=new Map(),hinges=new Map();
    function add(shape,m,x,y,z,w,h,d,rx=0,ry=0){
        dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
        if(!batch.has(m))batch.set(m,{shape,items:[]});
        batch.get(m).items.push(dummy.matrix.clone())
    }
    const box=(...a)=>add(cube,...a);
    function placard(label,x,y,z,w,h,back=false,bg='#103e48',rotation=back?pi:0){
        const c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);
        const b=c.getContext('2d');
        b.fillStyle=bg;b.fillRect(0,0,c.width,c.height);
        b.fillStyle='#efc682';b.fillRect(0,0,16,c.height);
        b.fillStyle='#fffefa';b.textAlign='center';b.textBaseline='middle';
        b.font='bold '+Math.round(c.height*.62)+'px Arial';b.fillText(label,520,c.height*.53,920);
        const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.userData.signage=true;
        add(plane,new T.MeshBasicMaterial({map}),x,y,z,w,h,1,0,rotation)
    }
    // Blade signs are legible down the gallery, before reaching a doorway.
    function blade(label,x,y,w){
        const z=-3.22;
        box(steel,x,y+2.61,z,.065,.42,w+.05);
        for(const s of [-1,1]){
            placard(label,x+s*.038,y+2.61,z,w,.38,false,'#114453',s*pi/2);
            box(steel,x,y+2.99,z+s*w*.36,.033,.36,.033)
        }
    }
    const {left:L,right:R,levels}=g,W=R-L,M=(L+R)/2;
    const tile=document.createElement('canvas');tile.width=tile.height=256;
    const b=tile.getContext('2d');
    b.fillStyle='#bdb2a1';b.fillRect(0,0,256,256);
    b.fillStyle='#e4dbcb';b.fillRect(1,1,254,254);
    for(let i=0;i<1400;i++){
        b.fillStyle=i%2?'#9b75541e':'#fffaf465';b.fillRect((i*71)%256,(i*i*43+i*5)%255,2,1)
    }
    const tileMap=new T.CanvasTexture(tile);tileMap.colorSpace=T.SRGBColorSpace;
    tileMap.wrapS=tileMap.wrapT=T.RepeatWrapping;tileMap.repeat.set(Math.round(W/.67),6);tileMap.userData.paving=true;
    const floor=mat(0xffffff,tileMap);
    function portal(key,x,y,exit){
        const dir=exit?-1:1,z=exit?-.12:-3.88;
        box(shade,x,y+1.2,z,1.55,2.4,.12);
        for(const s of [-1,1])box(walnut,x+s*.73,y+1.22,z+dir*.082,.108,2.44,.18);
        box(walnut,x,y+2.4,z+dir*.08,1.56,.12,.19);
        // Leaves are independent of the batched masonry and rotate about the jamb.
        const pivot=new T.Group();root.add(pivot);pivot.position.set(x-.685,y,z+dir*.14);
        hinges.set(key,{pivot,dir});
        function part(m,u,v,t,w,h,d){
            const obj=new T.Mesh(cube,m);obj.position.set(u,v,t*dir);obj.scale.set(w,h,d);pivot.add(obj)
        }
        part(teak,.68,1.17,0,1.36,2.34,.075);
        for(const s of [.36,1]){
            part(walnut,s,1.68,.044,.51,.99,.03);
            part(glass,s,1.68,.064,.43,.91,.025);
            part(walnut,s,.6,.044,.51,.82,.023);
            part(teak,s,.6,.062,.44,.75,.024)
        }
        part(brass,1.25,1.05,.106,.06,.28,.085);
        part(brass,1.17,1.06,.166,.22,.038,.042);
        placard(exit?'EXIT':key.code,x,y+2.72,z+dir*.15,1.26,.39,exit,exit?'#11644a':'#123649')
    }
    for(let k=0;k<levels;k++){
        const y=k*storey;
        box(ivory,M,y-.115,-2,W,.22,4.32);
        add(plane,floor,M,y,-2,W,4,1,-pi/2);
        for(const z of [-.22,-3.59])box(granite,M,y+.004,z,W,.009,.095);
        for(const x of [L,R])box(cream,x,y+1.64,-2,.22,3.42,4.23);
        const sections=levels===1?[[L,R]]:[[L,-1.96],[1.96,R]];
        for(const [l,r] of sections){
            box(cream,(l+r)/2,y+1.65,-4.1,r-l,3.4,.21);
            box(plinth,(l+r)/2,y+.115,-3.975,r-l,.23,.07);
            box(trim,(l+r)/2,y+3.04,-3.96,r-l,.095,.085)
        }
        const doors=g.rooms.filter(t=>t.room.floor===k);
        for(const {x,room} of doors){
            portal(room,x,y,false);
            blade(room.code,x+.9,y,.89)
        }
        // Matching window bays with recessed blue glazing, mullions and louvres.
        for(const [l,r] of sections){
            const edges=[l+.12,...doors.map(t=>t.x).filter(x=>x>l&&x<r).sort((a,b)=>a-b),r-.12];
            for(let j=1;j<edges.length;j++){
                const a=edges[j-1]+(j===1?.1:1.13),b=edges[j]-(j===edges.length-1?.1:1.13);
                const n=Math.floor((b-a+.67)/2.78);
                for(let t=0;t<n;t++){
                    const x=a+(b-a)*(t+.5)/n;
                    box(ivory,x,y+1.67,-3.94,1.92,1.6,.11);
                    box(glass,x,y+1.67,-3.866,1.77,1.45,.046);
                    box(ivory,x,y+1.67,-3.826,.058,1.45,.055);
                    box(ivory,x,y+.84,-3.87,2.02,.108,.28);
                    for(let line=0;line<4;line++)box(ivory,x,y+2.37-line*.089,-3.795,1.85,.047,.114,.25);
                    box(granite,x,y+.768,-3.974,1.97,.055,.062)
                }
            }
        }
        for(const s of [-1,1]){
            const end=s<0?L:R;
            box(plinth,end-s*.1,y+.115,-2,.085,.23,4);
            box(trim,end-s*.11,y+3.04,-2,.09,.095,4);
            box(ivory,end-s*.12,y+1.67,-2,.12,1.94,2.42);
            box(glass,end-s*.196,y+1.67,-2,.054,1.8,2.26);
            for(const t of [-1,1])box(ivory,end-s*.235,y+1.67,-2+t*.38,.076,1.83,.052);
            box(ivory,end-s*.235,y+2.08,-2,.075,.051,2.35);
            box(ivory,end-s*.195,y+.69,-2,.28,.11,2.52)
        }
        if(!k)for(const {door,x} of g.entries)portal(door,x,y,true);
        // Long open-air balcony, posts, painted steel rails and a deep lintel.
        box(cream,M,y+2.92,0,W,.61,.31);
        box(trim,M,y+2.65,-.17,W,.09,.08);
        const gaps=k?[]:g.entries.map(e=>e.x).sort((a,b)=>a-b);
        let start=L;
        for(const end of [...gaps.map(x=>x-.82),R]){
            const n=Math.max(1,Math.ceil((end-start)/3.65)),span=(end-start)/n;
            for(let j=0;j<=n;j++){
                const x=start+j*span;
                box(cream,x,y+1.36,0,.215,2.72,.28);
                box(plinth,x,y+.12,0,.26,.24,.32);
                box(ivory,x,y+2.54,0,.33,.16,.38);
                if(!j)continue;
                for(const v of [.16,.45,.73,1.04])box(steel,x-span/2,y+v,0,span,.055,.055);
                for(let f=1;f<4;f++)box(steel,x-span*f/4,y+.54,0,.035,1.06,.035)
            }
            start=end+1.64
        }
        for(let j=0,n=Math.ceil(W/3.35);j<n;j++){
            const x=L+(j+.5)*W/n;
            box(steel,x,y+3.16,-2,1.28,.068,.235);
            box(lamp,x,y+3.116,-2,1.19,.04,.19);
            box(ivory,x,y+2.97,-.68,.17,.41,1.12)
        }
        if(levels===1)continue;
        blade('STAIRS',0,y,1.24);
        if(!k)box(granite,0,-.11,-6.63,3.99,.22,5.35);
        for(const s of [-1,1]){
            box(cream,1.96*s,y+1.7,-6.59,.19,3.44,5.44);
            box(trim,1.98*s,y+1.6,-3.93,.21,3.2,.23);
            if((k===0&&s<0)||(k===levels-1&&s>0)){
                box(cream,.975*s,y+1.56,-4.1,1.95,3.13,.18);
                box(plinth,.975*s,y+.11,-3.97,1.95,.22,.085)
            }
        }
        box(cream,0,y+1.68,-9.34,4.1,3.46,.19);
        box(ivory,0,y+2.96,-4,4.04,.49,.4);
        placard(k?'LEVEL  '+k:'GROUND',0,y+2.94,-3.78,1.82,.38);
        if(!k||k===levels-1){
            const side=!k?-1:1;
            placard(!k?'UP  →':'←  DOWN',side*.98,y+1.58,-3.97,1.54,.36)
        }
        if(k===levels-1)continue;
        const mid=y+storey/2;
        box(granite,0,mid-.1,-8.18,3.98,.2,2.19);
        box(ivory,0,mid+1.47,-9.19,3.6,2.31,.11);
        box(glass,0,mid+1.47,-9.12,3.44,2.17,.08);
        for(let j=-2;j<=2;j++)box(ivory,j*.59,mid+1.47,-9.04,.047,2.2,.09);
        box(ivory,0,mid+1.72,-9.03,3.44,.057,.09);
        placard('←  UP       DOWN  →',0,mid+1.13,-8.95,2.16,.38);
        const run=flightEnd-flightStart,rise=storey/2;
        for(const s of [-1,1]){
            const x=s*.97;
            for(let j=0;j<10;j++){
                const z=-(4+run*(j+.5)/10),h=mid-s*rise*(1-(j+(s>0?1:0))/10);
                box(granite,x,h-.108,z,1.88,.216,.312);
                box(edge,x,h-.012,z+s*.135,1.88,.024,.048);
                if(j%2===0)box(steel,s*.105,h+.44,z,.052,.94,.052)
            }
            const angle=s*Math.atan(rise/run),len=Math.hypot(run,rise);
            box(ivory,x,mid-.2-s*rise/2,-5.55,1.9,.16,len,angle);
            for(const h of [.48,.98])box(steel,s*.105,mid+h-s*rise/2,-5.55,.065,.065,len+.1,angle);
            box(walnut,s*.105,mid+1.03-s*rise/2,-5.55,.087,.07,len+.1,angle)
        }
    }
    box(ivory,M,levels*storey-.12,-2,W,.22,4.42);
    if(levels>1)box(ivory,0,levels*storey-.12,-6.69,4.2,.22,5.39);
    for(const [m,{shape,items}] of batch){
        const mesh=new T.InstancedMesh(shape,m,items.length);
        items.forEach((t,i)=>mesh.setMatrixAt(i,t));mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial;root.add(mesh)
    }
    return {paint(){},door:{target:0,angle:0},swing(key,t){
        const leaf=hinges.get(key);if(leaf)leaf.pivot.rotation.y=-leaf.dir*1.38*t
    }}
}
