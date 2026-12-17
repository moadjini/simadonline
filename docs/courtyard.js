// Walkthrough route: gate court, passage, palm garden, monument, teaching quadrangle.
// Coordinates are in metres, with the E-3 foyer and network poses in the same frame.
const campusViews={
    plaza:{x:6.4,z:32.2,yaw:.453,pitch:.089},
    gardens:{x:2.6,z:10.1,yaw:.49,pitch:.19},
    arcade:{x:5.4,z:27.6,yaw:-1.22,pitch:.16},
    gate:{x:10.84,z:67.4,yaw:1.18,pitch:.085},
    gateway:{x:13.68,z:60.27,yaw:2.824,pitch:.218},
    parking:{x:-13.1,z:59.7,yaw:-Math.PI/2,pitch:.105},
    palms:{x:-8.4,z:40.5,yaw:-.18,pitch:.06},
    accountancy:{x:17.2,z:-6.3,yaw:-Math.PI/2,pitch:.14},
    entrance:{x:6.4,z:-15.9,yaw:0,pitch:.018}
};
const meetAt=new URLSearchParams(location.search).get('meet');
const campusStart=Object.hasOwn(campusViews,meetAt)?campusViews[meetAt]:campusViews.plaza;
let destination=classroomFor(0);
const schoolDoor=destination.door;
function selectClass(next){
    if(next.door!==destination.door){campusGrid=null;lastGuide=null}
    destination=next
}
function campusExit(){
    return {...destination.door.approach,...(destination.door===schoolDoor?{z:-11.52}:{})}
}
function nearClass(x,z){
    // Keep the interaction on the approach side and inside the width of this bay.
    return campusDoors.find(({x:u,z:v,a})=>{
        const normal=(x-u)*Math.sin(a)+(z-v)*Math.cos(a);
        const lateral=(x-u)*Math.cos(a)-(z-v)*Math.sin(a);
        return normal>0&&normal<2.36&&Math.abs(lateral)<1.32
    })
}
const trees=[[5.02,6.48,1.24],[-7.14,51.6,1.14]];
const palms=[[-10.8,27.4,5.85],[-10.8,32.3,6.1],[-10.8,37.25,6.35],[-6.1,27.4,6.38],[-6.1,32.3,5.87],[-6.1,37.25,6.5],
    [-.5,28.1,6.4],[-.5,37.1,6.1],[2.04,27.33,6.21],[3.7,37.1,6.4],[8.29,24.3,6.2],[8.29,30.5,5.9],[8.29,36.65,6.17],[9.9,9.6,6.35],[-11.8,21.85,6.1]];
const shelters=[[13.2,13.7,4.6,4.3],[11.45,29.6,5.1,7.5]];
const tables=[[-3.1,30.65],[1.72,30.65],[-3.1,35],[1.72,35],[-13.95,32.3],[13.2,13.7],[12.1,21.8],[10.15,6.15]];
// A fourth entry denotes a car pointing along the parking lane towards -X.
const cars=[];
const finishes=[0x192333,0xbdc1c4,0x24272b,0x4e5c70];
for(let row=0;row<3;row++)for(let col=0;col<3;col++)
    cars.push([-2.4+6.2*col,56.6+3.1*row,finishes[(row+col*3)%4],true]);
for(let i=0;i<3;i++)cars.push([26.1,-10.1+i*3.6,finishes[i],true]);
const hedges=[[-2.8,54.1,3.8,.62],[2.5,54.1,4,.62],[8.1,54.1,4.45,.62],[14.1,54.1,4.35,.62]];
const bollards=Array.from({length:6},(_,i)=>[21.45,-10.54+1.72*i]);
// Wall footprints, including the two low gate wings and the Accountancy lane.
const footprints=[
    [12.6,0,36,10],[18.95,10,20,25],[16.24,25,23,37.32],[12.6,9.97,18.95,10.38],[-5,40,15,48],[-5,48,18,52],
    [-17,38,-12,51.6],[-17,66,6.7,70],[-17,16,-13.2,20.1],
    [15,51,21,54.5],[17.8,54.5,21,65.5],[15.43,57,18,62.91],[15,65.25,21,70],
    [-17,22.7,-16,29.3],[6.69,68.15,15.26,70]
];
function near(dx,dz,r){return dx*dx+dz*dz<r*r}
function outsideBlocked(x,z,m=0){
    if(x< -16.51&&!(x>=-27.6&&z>=-12.51&&z<=-10.06)||z>69.45||z< -17.43)return true;
    if(x>(z<0?35.57:z<37.32?18.58:18.66))return true;
    if(x>15.48&&z>10&&z<25){
        if(z>24.5||z<10.64)return true;
        // Solid parapets, openings and columns follow the five arcade bays.
        if(x<16.87+m&&Math.abs(x-16.32)<.57+m){
            const bay=Math.floor((z-10)/3);
            if(bay===1||bay===4||Math.abs(z-11.5-3*bay)>1.04-m)return true;
        }
        if(Math.abs(x-15.79)<.43+m&&Math.abs(Math.abs(z-17.5)-1.5)<.43+m)return true
    }
    if(x>15.22-m&&z>25&&z<37.32&&[26.38,35.76].some(t=>Math.abs(Math.abs(z-t)-1.19)<.42+m))return true;
    if(z< -12.52&&Math.min(Math.abs(x-6.4),Math.abs(Math.abs(x)-12.8))>1.29)return true;
    for(const [l,t,r,b] of footprints)if(x>l-.32-m&&x<r+.32+m&&z>t-.32-m&&z<b+.32+m)return true;
    if(near(x,z-20,4.56+m)||x< -15.96&&Math.abs(z-14.4)<1.42)return true;
    if((z>54||z<0)&&cars.some(([a,b,,across])=>Math.abs(x-a)<(across?2.58:1.29)+m&&Math.abs(z-b)<(across?1.29:2.58)+m))return true;
    if(z<0&&bollards.some(([a,b])=>Math.abs(x-a)<.63+m&&Math.abs(z-b)<.63+m))return true;
    if(x>9.84-m&&x<13.65+m&&z>26.33-m&&z<32.78+m)return true;
    if(x>8.82-m&&x<14.48+m&&Math.abs(Math.abs(z-29.6)-3.87)<.32+m)return true;
    if(Math.abs(x-9.12)<.32+m&&Math.abs(Math.abs(z-29.6)-2.62)<1.53+m)return true;
    if(Math.abs(z-53.79)<.34+m)for(let i=0;i<7;i++)if(near(x+4.9-3.79*i,z-53.79,.34+m))return true;
    if(x>8&&shelters.some(([a,b,w,d])=>Math.abs(Math.abs(x-a)-w/2)<.29+m&&Math.abs(Math.abs(z-b)-d/2)<.29+m))return true;
    if(tables.some(([a,b])=>near(x-a,z-b,1.39+m)))return true;
    if(z>53&&hedges.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.21+m&&Math.abs(z-b)<d/2+.21+m))return true;
    if(palms.some(([a,b])=>near(x-a,z-b,.54+m)))return true;
    return trees.some(([a,b,s])=>near(x-a,z-b,.31*s+.26+m))
}
function campusHeight(x,z){
    if(x>15.8&&z>10&&z<25)return .36*Math.min(1,(x-15.8)/.86);
    if(Math.hypot(x,z-20)<6.07)return .105;
    if(z> -11.55||Math.min(Math.abs(x-6.4),Math.abs(Math.abs(x)-12.8))>1.62)return 0;
    return .30*Math.min(1,(-11.55-z)/1.18)
}
let campusGrid,lastGuide;
const gridStride=256;
// Reserve a little extra room for turns, without changing physical colliders.
function buildCampusGrid(){
    const grid=new Map(),queue=[];
    function visit(i,j,next){
        const key=i+gridStride*j;
        if(grid.has(key))return;
        const x=i*.4,z=j*.4;
        if(outsideBlocked(x,z,.105)){grid.set(key,null);return}
        const node={i,j,x,z,next,d:next?next.d+.4:.7};
        grid.set(key,node);queue.push(node)
    }
    const {x,z}=destination.door.approach;
    visit(Math.round(x/.4),Math.round(z/.4),null);
    for(const cur of queue)for(const s of [-1,1]){
        visit(cur.i+s,cur.j,cur);
        visit(cur.i,cur.j+s,cur)
    }
    return grid
}
function campusGuide(x,z){
    // Keep aiming at the same clear bend between route updates.
    const last=lastGuide;
    if(last&&Math.hypot(x-last.x,z-last.z)<.27&&Math.hypot(x-last.u,z-last.v)>.38)
        return [Math.hypot(x-last.u,z-last.v)+last.d,Math.atan2(x-last.u,z-last.v)];
    function visible(u,v,margin){
        const n=Math.ceil(Math.hypot(u-x,v-z)/.12);
        for(let k=1;k<=n;k++)if(outsideBlocked(x+(u-x)*k/n,z+(v-z)*k/n,margin))return false;
        return true
    }
    function aim(u,v,d=0){
        lastGuide={x,z,u,v,d};
        return [Math.hypot(x-u,z-v)+d,Math.atan2(x-u,z-v)]
    }
    const door=destination.door;
    if(visible(door.approach.x,door.approach.z,.08))return aim(door.x,door.z);
    campusGrid??=buildCampusGrid();
    const ix=Math.round(x/.4),iz=Math.round(z/.4);
    let node,score=Infinity;
    // Recover from a position right against a wall, including tight parking gaps.
    for(let r=0;r<=4&&!node;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
        const q=campusGrid.get(ix+i+gridStride*(iz+j));
        if(!q)continue;
        const cost=Math.hypot(q.x-x,q.z-z)+q.d;
        if(cost<score&&visible(q.x,q.z,0)){node=q;score=cost}
    }
    if(!node)return aim(door.x,door.z);
    // Probe in four-cell groups, then look for the last safe single step.
    const margin=outsideBlocked(x,z,.08)?0:.08;
    while(node.next){
        let probe=node;
        for(let i=0;i<4&&probe.next;i++)probe=probe.next;
        if(visible(probe.x,probe.z,margin)){node=probe;continue}
        while(node.next&&visible(node.next.x,node.next.z,margin))node=node.next;
        break
    }
    return aim(node.x,node.z,node.d)
}

function buildCourtyard(T,root,cpu,view=null){
    const hinges=new Map();
    let leaf=null;
    function hinge(x,z,a,k,w){
        if(view)return;
        const key=campusDoors.find(d=>Math.hypot(d.x-x,d.z-z)<.08);
        if(!key)return;
        const pivot=new T.Group();
        pivot.position.set(x+k*w*Math.cos(a),0,z-k*w*Math.sin(a));root.add(pivot);
        if(!hinges.has(key))hinges.set(key,[]);
        hinges.get(key).push({pivot,k});leaf=pivot
    }
    let seed=243;
    const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),pi=Math.PI;
    const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,16);
    const batch=new Map(),dummy=new T.Object3D();
    let frame=null;
    function add(geo,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
        dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
        if(frame)dummy.matrix.premultiply(frame);
        if(view&&geo.type!=='SphereGeometry'){
            // Reuse the actual court as the view from the gallery. Omit masonry
            // behind its facade, including the original solid building shell.
            const e=dummy.matrix.elements,s=Math.sin(view.a),c=Math.cos(view.a);
            const front=s*(e[12]-view.originX)+c*(e[14]-view.originZ);
            const extent=(Math.abs(s*e[0]+c*e[2])+Math.abs(s*e[4]+c*e[6])+Math.abs(s*e[8]+c*e[10]))/2;
            if(front-extent<.45&&!(e[13]<.08&&geo===plane))return
        }
        if(leaf){
            const obj=new T.Mesh(geo,m);
            obj.matrix.copy(dummy.matrix);obj.matrix.setPosition(x-leaf.position.x,y,z-leaf.position.z);
            obj.matrixAutoUpdate=false;leaf.add(obj);return
        }
        const key=geo.id+'/'+m.id;
        if(!batch.has(key))batch.set(key,{geo,m,items:[]});
        batch.get(key).items.push(dummy.matrix.clone())
    }
    function tex(w,h,paint){
        const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
        const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
    }
    const paint=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.88});
    const flat=(color,map=null)=>new T.MeshBasicMaterial({color,map});
    const box=(m,x,y,z,w,h,d,a=0)=>add(cube,m,x,y,z,w,h,d,0,a);
    const face=(m,x,y,z,w,h,a=0)=>add(plane,m,x,y,z,w,h,1,0,a);
    const post=(m,x,y,z,w,h)=>add(cylinder,m,x,y,z,w,h,w);
    // A sky above the roofline, with multiple scales of continuous cloud noise.
    const sky=flat(0xffffff,tex(1280,320,(g,w,h)=>{
        const bytes=g.createImageData(w,h),d=bytes.data;
        const field=Float32Array.from({length:65536},()=>rand());
        function at(x,y){return field[(x&255)+256*(y&255)]}
        function wave(x,y){
            const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
            const a=u*u*(3-2*u),b=v*v*(3-2*v);
            return (1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1))
        }
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
            const i=(x+y*w)*4,f=y/h;
            let n=0;
            const a0=x*2*pi/(w-1),r=4*f/(1.25-f);
            for(let k=1;k<=32;k*=2)n+=wave(37+Math.cos(a0)*k*r,5+Math.sin(a0)*k*r)*.51/k;
            const a=Math.max(0,Math.min(.89,(n-.46)*5));
            d[i]=(66+124*f)*(1-a)+248*a;
            d[i+1]=(144+75*f)*(1-a)+249*a;
            d[i+2]=(211+34*f)*(1-a)+255*a;d[i+3]=255
        }
        g.putImageData(bytes,0,0)
    }));
    sky.side=T.DoubleSide;
    add(new T.SphereGeometry(69,48,14,0,2*pi,0,pi*.55),sky,0,0,22,1,1,1);
    const ivory=paint(0xf9f4eb),white=paint(0xfffefd),black=paint(0x23252a),grey=paint(0xbfb8ae);
    const brown=paint(0x854335),wood=paint(0x695344),stone=paint(0xa99c90),iron=paint(0x55636b);
    const sign=(words,bg='#25232c',width=1536)=>flat(0xffffff,tex(width,160,(g,w,h)=>{
        g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='bold 122px Arial';g.textAlign='center';g.fillText(words,w/2,123,w*.96)
    }));
    const glass=[['#1c457c','#4586d5'],['#162436','#314f7a'],['#2b4499','#4681d5']].map(([a,b])=>flat(0xffffff,tex(128,256,(g,w,h)=>{
        const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'#13253b');r.addColorStop(.078,b);r.addColorStop(.57,a);r.addColorStop(.58,'#254260');r.addColorStop(1,'#172837');g.fillStyle=r;g.fillRect(0,0,w,h);
        for(let i=0;i<23;i++){g.fillStyle='rgba(248,249,255,'+rand()*.059+')';g.fillRect(rand()*w,0,rand()*16,h)}
        g.save();g.transform(1,0,-.49,1,87,0);g.fillStyle='#d5eefe19';g.fillRect(0,0,22,h);g.fillRect(28,0,5,h);g.restore();
        g.fillStyle='#111c30af';g.fillRect(0,0,w,10);g.fillRect(0,0,5,h)
    })));
    const exterior=teachingBlockColors;
    const limewash=tex(256,256,(g,w,h)=>{
        g.fillStyle='#fefdfa';g.fillRect(0,0,w,h);grain(g,w,h,14)
    });
    const cream=paint(exterior.cream,limewash),trim=paint(exterior.salmon,limewash),sill=paint(exterior.sill),plinth=paint(exterior.base);
    const sunken=paint(0x867d72),soffit=paint(0xa49b8a),jade=paint(0x166347);
    const ground=(mat,x,z,w,d,y=.001)=>add(plane,mat,x,y,z,w,d,1,-pi/2);
    function grain(g,w,h,n){
        const im=g.getImageData(0,0,w,h),data=im.data;
        for(let i=0;i<data.length;i+=4){
            const v=(rand()+rand()-1)*n;
            data[i]+=v;data[i+1]+=v;data[i+2]+=v
        }
        g.putImageData(im,0,0)
    }
    function tile(t,u,v){
        t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(u,v);
        if(u>1)t.userData.paving=true;
        return paint(cpu?0xffffff:0xececf4,t)
    }
    // Alternating interlocking terracotta and pale stone paving.
    function pave(type){
        return tex(768,768,(g,w,h)=>{
            g.fillStyle='#847570';g.fillRect(0,0,w,h);
            const l=64;
            for(let j=-1;j<14;j++)for(let i=-1;i<14;i++){
                let x=i*l,y=j*l;
                g.save();g.translate(x,y);
                const grey=type===0||(type===1?i:i+j)%2===0;
                const color=grey?'hsl(26,9%,'+(78+rand()*9)+'%)':'hsl(7,35%,'+(61+rand()*12)+'%)';
                g.fillStyle=color;g.strokeStyle='#fff7e88c';g.lineWidth=1.7;
                if(type===2){
                    g.fillRect(1,1,62,62);g.strokeRect(3,3,58,58)
                }else if(type===1){
                    g.fillRect(-32,-32,64,64)
                }else{
                    g.fillRect(1,1,62,62)
                }
                g.restore()
            }
            if(type===1){
                // Alternating scalloped four-lobed tiles.
                for(let i=-1;i<=13;i++)for(let j=-1;j<=13;j++)if(i%2!==0){
                    g.save();g.translate(i*l,j*l);g.beginPath();g.moveTo(-31,-31);
                    for(let k=0;k<4;k++){
                        g.lineTo(-17,-31);g.bezierCurveTo(-14,-48,14,-48,17,-31);g.lineTo(31,-31);g.rotate(pi/2)
                    }
                    g.closePath();g.fillStyle='hsl(6,34%,'+(56+rand()*9)+'%)';g.fill();
                    g.strokeStyle='#967975';g.lineWidth=2.2;g.stroke();
                    g.strokeStyle='#ffddc9';g.lineWidth=1.2;
                    g.beginPath();g.arc(0,0,4,0,pi*2);g.stroke();g.restore()
                }
            }
            if(type===0)for(let j=0;j<12;j++)for(let i=0;i<12;i++){
                g.save();g.translate(i*l+32,j*l+32);
                g.beginPath();g.arc(0,0,31.5,0,2*pi);
                g.fillStyle='hsl(8,'+(27+rand()*15)+'%,'+(56+rand()*14)+'%)';g.fill();
                g.lineWidth=2.25;g.strokeStyle='#876e64';g.stroke();
                for(const r of [28.8,23,7,4]){
                    g.beginPath();g.arc(0,0,r,0,2*pi);g.strokeStyle=r===28.8?'#ffddc285':'#98564e44';g.lineWidth=1.55;g.stroke()
                }
                g.restore()
            }
            grain(g,w,h,23)
        })
    }
    // Extend paving under the full outer envelope, including both gate towers.
    const site={west:-31,east:41,north:-24,south:73};
    const span=site.east-site.west,depth=site.south-site.north;
    ground(tile(pave(1),span*.375,depth*.375),(site.east+site.west)/2,(site.south+site.north)/2,span,depth,-.006);
    const turf=tex(768,768,(g,w,h)=>{
        g.fillStyle='#4e7c39';g.fillRect(0,0,w,h);
        for(let i=0;i<2300;i++){
            g.fillStyle=rand()>.5?'#35561923':'#c1cf5e16';
            g.beginPath();g.arc(rand()*w,rand()*h,rand()*30,0,pi*2);g.fill()
        }
        for(let i=0;i<72000;i++){
            g.strokeStyle=rand()>.57?'#b6ce624d':'#29441950';g.lineWidth=1+rand()*2;
            const x=rand()*w,y=rand()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*7-3,y-2-rand()*7);g.stroke()
        }
        grain(g,w,h,35)
    });
    const dirt=paint(0xb3987c,tex(256,256,(g,w,h)=>{g.fillStyle='#d5cbbb';g.fillRect(0,0,w,h);grain(g,w,h,88)}));
    const curb=(x,z,u,v)=>{
        const n=Math.max(1,Math.round(Math.hypot(x-u,z-v)/.49)),dx=(u-x)/n,dz=(v-z)/n;
        for(let i=0;i<n;i++){
            if(Math.hypot(x+dx*(i+.5)+4.75,z+dz*(i+.5))<3.12)continue;
            box(i%2?plinth:white,x+dx*(i+.5),.061,z+dz*(i+.5),Math.hypot(dx,dz)+.002,.12,.125,-Math.atan2(dz,dx))
        }
    };
    function bed(x,z,u,v,soil=false){
        const w=u-x,d=v-z;
        ground(soil?dirt:tile(turf.clone(),w/4,d/4),(x+u)/2,(z+v)/2,w,d,.064);
        curb(x,z,u,z);curb(u,z,u,v);curb(u,v,x,v);curb(x,v,x,z)
    }
    // The four lawns stop short of the round island, leaving a paved ring.
    for(const [x,u] of [[-14.75,-5.96],[-3.54,5.25]])for(const [z,v] of [[-9.7,-1.22],[1.22,8.46]])bed(x,z,u,v);
    bed(-14.75,10.6,-5.96,14.48);bed(-3.54,10.6,5.25,13.22);
    bed(-14.75,16.66,-7.36,19.57);
    bed(-15.9,26.42,-9.72,38.22);
    bed(-7.19,26.42,4.7,38.22);
    bed(7.49,23.23,9.08,37.6);
    for(const [x,z,w,d] of hedges)bed(x-w*.5,z-d*.71,x+w*.5,z+d*.71);
    const disc=new T.CircleGeometry(1,64);
    function roundBed(x,z,r,mat,n,y){
        add(disc,mat,x,y,z,r,r,1,-pi/2);
        for(let i=0;i<n;i++){
            const a=i*2*pi/n;
            box(i%2?white:plinth,x+r*Math.sin(a),.07,z+r*Math.cos(a),2*r*Math.tan(pi/n),.14,.14,a)
        }
    }
    for(let i=0;i<32;i++){
        const a=pi*(i+.5)/16,dx=3.13*Math.sin(a),dz=3.13*Math.cos(a);
        if(Math.min(Math.abs(dx),Math.abs(dz))>1.1)box(i%2?white:plinth,-4.75+dx,.061,dz,.62,.12,.125,a)
    }
    const pavers=tile(pave(1),2.33,2.33);
    add(disc,pavers,-4.75,.073,0,3.1,3.1,1,-pi/2);
    roundBed(-4.75,0,1.39,tile(turf.clone(),1,1),24,.079);
    const plinthDisc=new T.CylinderGeometry(.5,.5,1,80);
    add(plinthDisc,brown,0,.052,20,12.2,.104,12.2);
    add(disc,tile(pave(1),4.6,4.6),0,.106,20,6.1,6.1,1,-pi/2);
    for(const [x,z] of palms)if(z<24||x>8&&z<25)roundBed(x,z,.78,dirt,12,.075);

    // Contact shading also works on the compatibility renderer.
    const shade=flat(0xffffff,tex(256,256,(g,w,h)=>{
        const a=g.createRadialGradient(128,128,0,128,128,128);
        a.addColorStop(0,'#111b2d91');a.addColorStop(.54,'#131d2d57');a.addColorStop(1,'#151d3000');
        g.fillStyle=a;g.fillRect(0,0,w,h)
    }));shade.transparent=true;shade.depthWrite=false;
    for(const [x,z,s] of trees){
        ground(shade,x,z,2.1*s,1.85*s,.082);
        ground(shade,x+1.25*s,z-1.27*s,8.8*s,7.6*s,.081)
    }
    ground(shade,6.4,-12.82,6,4,.021);
    ground(shade,13,5,6.2,14.5,.03);

    const fan=flat(0xffffff,tex(256,256,(g,w,h)=>{
        g.fillStyle='#c6c6bf';g.fillRect(0,0,w,h);g.translate(128,128);
        g.fillStyle='#41454a';g.beginPath();g.arc(0,0,121,0,2*pi);g.fill();
        for(let j=0;j<5;j++){
            g.rotate(pi*2/5);g.beginPath();g.ellipse(0,54,30,54,-.47,0,pi*2);g.fillStyle='#606570';g.fill()
        }
        g.strokeStyle='#bbbec0';g.lineWidth=2;
        for(let k=11;k<123;k+=8){g.beginPath();g.arc(0,0,k,0,pi*2);g.stroke()}
        for(let k=0;k<10;k++){g.rotate(pi/5);g.fillRect(-1,0,2,117)}
    }));
    function condenser(x,y,z,a){
        box(grey,x,y,z,.88,.62,.36,a);
        face(fan,x+.19*Math.sin(a)-.116*Math.cos(a),y,z+.19*Math.cos(a)+.116*Math.sin(a),.57,.57,a);
        for(const s of [-1,1])box(iron,x+s*.33*Math.cos(a),y-.34,z-s*.33*Math.sin(a),.05,.056,.49,a)
    }
    function panes(x,y,z,a,w,h){
        const sin=Math.sin(a),cos=Math.cos(a);
        function part(m,u,v,q,b,c,d){box(m,x+cos*u+sin*q,y+v,z+cos*q-sin*u,b,c,d,a)}
        part(sunPort,0,0,0,w+.16,h+.14,.11);
        part(white,0,0,.064,w,h,.08);
        for(const k of [-1,1])part(glass[rand()<.14?1:rand()<.6?2:0],k*w*.236,0,.113,w*.43,h-.16,.024);
        part(sill,0,-h*.5-.052,.087,w+.23,.10,.27)
    }
    const sunPort=paint(0xa3957f);
    function rail(x,y,z,w){
        for(let k=0;k<=8;k++)box(white,x-w/2+k*w/8,y+.53,z,.033,1.06,.045);
        for(const h of [.14,.48,1.06])box(white,x,y+h,z,w,.052,.055)
    }
    // Teaching block. Salmon reveals run through the three window floors.
    for(let i=-6;i<=6;i++){
        if(i===2)continue;
        if(Math.abs(i)===4){
            const x=i*3.2;
            box(cream,x,6.9,-13.49,3.2,6.68,.98);
            box(soffit,x,1.86,-18.12,3.22,3.77,.29);
            box(soffit,x,3.46,-15.47,3.23,.21,5.4);
            for(const k of [-1,1]){
                box(cream,x+1.61*k,1.78,-15.48,.15,3.56,5.33);
                box(plinth,x+1.53*k,.37,-15.48,.07,.26,5.34);
                box(cream,x+1.44*k,6.86,-12.81,.34,6.76,.4)
            }
            box(stone,x,.145,-15.42,3.2,.30,5.34);
            add(cube,sill,x,.112,-12.15,3.17,.084,1.24,Math.atan(.30/1.18));
            for(const v of [-14,-16.5])box(white,x,3.33,v,.24,.05,1.21);
            box(sill,x,10.27,-13.1,3.2,.165,1.37);
            continue
        }
        const x=i*3.2;
        box(cream,x,5.12,-13.49,3.2,10.24,.98);
        box(plinth,x,.19,-12.95,3.2,.38,.104);
        box(trim,x,5.07,-12.973,1.98,9.02,.125);
        box(cream,x,5.07,-12.886,1.57,8.63,.08);
        if(Math.abs(i)!==4)for(let y of [1.66,5.08,8.5])panes(x,y,-12.83,0,1.53,1.54);
        box(sill,x,10.27,-13.1,3.2,.165,1.37)
    }
    const X=schoolDoor.x;
    box(soffit,X,5.24,-18.24,3.2,10.48,.35);
    for(const k of [-1,1]){
        box(sunken,X+1.62*k,1.88,-15.5,.16,3.76,5.14);
        box(plinth,X+1.54*k,.42,-15.5,.085,.32,5.14);
        box(cream,X+1.62*k,7.07,-15.5,.16,6.83,5.14)
    }
    const light=flat(0xfffaec);
    for(const j of [1,2,3]){
        const y=3.52*j;
        box(soffit,X,y,-15.42,3.22,.23,5.22);
        box(trim,X,y,-12.72,3.55,.47,.38);
        post(light,X,y-.139,-13.88,.24,.058);
        if(j===3)continue;
        box(cream,X,y+1.82,-15.57,3.2,3.43,.23);
        box(plinth,X-.88,y+1.35,-15.41,1.12,2.48,.13);
        box(brown,X-.88,y+1.34,-15.32,.98,2.39,.09);
        panes(X+.67,y+1.74,-15.41,0,1.33,1.44);
        condenser(X+.19,y+.55,-14.68,0);
        rail(X,y+.18,-12.67,3.16)
    }
    // Short covered foyer, with a dark granite stair and the adjacent sloped ramp.
    box(plinth,X,.15,-15.5,3.2,.30,5.54);
    for(let j=0;j<3;j++){
        box(plinth,X-.43,.05+j*.10,-11.75-.395*j,2.34,.10,.401);
        box(iron,X-.43,.091+j*.1,-11.562-.395*j,2.34,.016,.024)
    }
    add(cube,sill,X+1.17,.108,-12.15,.862,.084,1.244,Math.atan(.30/1.18));
    box(soffit,X+1.17,.032,-12.44,.85,.106,.63);
    box(black,X,1.53,-17.99,2.29,2.58,.14);
    for(const k of [-1,1]){
        hinge(X,-17.9,0,k,1.065);
        const x=X+k*.536;
        box(brown,x,1.535,-17.878,1.049,2.45,.085);
        box(wood,x,1.91,-17.82,.82,1.29,.05);
        box(glass[1],x,1.91,-17.785,.738,1.19,.026);
        box(wood,x,.818,-17.821,.82,.683,.045);
        box(brown,x,.818,-17.793,.74,.591,.033);
        post(grey,X+k*.118,1.385,-17.729,.032,.424);
        for(const l of [1.19,1.58])box(iron,X+k*.118,l,-17.765,.034,.03,.12);leaf=null
    }
    face(sign('E-3    /    E-6    /    E-9','#0c4150',855),X,3.075,-17.925,2.36,.415);
    box(white,X,3.372,-16.6,.19,.058,1.05);
    box(light,X,3.332,-16.6,.156,.034,1.01);
    box(plinth,-2.99,10.986,-13.09,14.78,1.19,.19);
    face(sign('SIMAD UNIVERSITY','#171c24'),-2.99,11.001,-12.982,14.74,1.16);
    // The two-storey wing continues into the arcade, beside the faculty lane.
    const vent=paint(exterior.sill,tex(192,192,(g,w,h)=>{
        g.fillStyle='#ece9d9';g.fillRect(0,0,w,h);
        for(let j=0;j<8;j++)for(let i=0;i<8;i++){
            g.fillStyle='#afa692';g.fillRect(3+i*24,2+j*24,18,20);
            g.fillStyle='#383e47';g.fillRect(4+i*24,6+j*24,16,14)
        }
    }));
    box(cream,24.3,3.85,5,23.4,7.7,10);
    box(plinth,24.3,.24,5,23.51,.48,10.12);
    box(sill,24.3,3.82,5,23.68,.21,10.21);
    for(const z of [2.17,5.01,7.85])for(const y of [1.89,5.62]){
        if(y<2&&z<6)face(vent,12.57,y,z,1.18,1.48,-pi/2);
        else panes(12.59,y,z,-pi/2,1.58,1.48);
        box(sill,12.36,y+.98,z,.83,.116,1.97);
    }
    for(let i=0;i<7;i++){
        const x=14.42+i*3.25;
        for(const y of [1.8,5.54]){
            panes(x,y,0,pi,1.64,1.36);
            box(sill,x,y+.89,-.28,2.12,.13,.71);
            for(const s of [-1,1])box(cream,x+.93*s,y+.49,-.18,.146,.74,.36);
            box(sunken,x,y+1.42,-.02,1.21,.19,.065)
        }
    }
    // Teaching facade along the car court.
    for(let j=0;j<5;j++){
        const x=21.8+3.14*j;
        box(cream,x,5.12,-13.49,3.15,10.24,.98);
        box(sill,x,10.27,-13.1,3.15,.165,1.37);
        box(plinth,x,.19,-12.95,3.15,.38,.104);
        for(const y of [1.66,5.08,8.5])panes(x,y,-12.96,0,1.53,1.54)
    }
    for(const [x,z] of bollards)box(stone,x,.276,z,.61,.55,.61);

    // Two-level mosque portico, alternating green stair runners and a minaret.
    const arch=new T.Shape();
    arch.moveTo(-1.43,1.46);arch.lineTo(1.43,1.46);arch.lineTo(1.43,0);
    arch.absarc(0,0,1.43,0,pi,false);arch.lineTo(-1.43,1.46);
    const curve=new T.ExtrudeGeometry(arch,{depth:.32,curveSegments:10,bevelEnabled:false});
    box(soffit,-20.6,4.65,3.18,.45,9.3,25.72);
    // Walkable lane between the mosque and the end of the teaching block.
    for(const [z,y,h] of [[-13,5.1,10.2],[-9.46,4.48,8.96]]){
        box(cream,-24.6,y,z,9.8,h,.38);
        box(plinth,-24.6,.19,z,9.8,.38,.44);
        const a=z===-13?0:pi;
        for(const x of [-22.4,-25.62])for(const v of [1.75,5.16,8.12])panes(x,v,z+.22*Math.cos(a),a,1.32,1.35)
    }
    box(cream,-28.16,3,-11.2,.33,6,3.66);
    box(jade,-28.16,6,-11.2,.53,.16,3.66);
    for(let i=1;i<9;i++){
        const z=-11.2+i*3.18;
        for(const y of [0,4.18]){
            box(cream,-18.35,2.1+y,z-1.59,.39,4.2,.33);
            box(sill,-18.35,2.37+y,z-1.59,.54,.18,.50);
            add(curve,cream,-18.51,2.54+y,z,1,1,1,0,pi/2);
            box(sill,-20.29,y+1.7,z,.16,2.61,1.51);
            box(glass[1],-20.19,y+1.7,z,.09,2.48,1.39);
            box(ivory,-20.12,y+1.7,z,.092,2.48,.062);
            box(ivory,-20.12,y+2.52,z,.092,.07,1.4);
            box(cream,-18.37,y+4.09,z,.54,.37,3.2);
            box(trim,-18.07,y+4.11,z,.08,.115,3.2);
            if(y>0){
                box(sill,-18.4,y+1.1,z,.38,.14,3.12);
                for(let k=0;k<13;k++)box(sill,-18.4,y+.54,z-1.46+k*.242,.12,1.08,.10)
            }
        }
        for(let j=0;j<5;j++){
            box(sill,-16.99-.27*j,.056+j*.112,z,.286,.112,3.18);
            box(jade,-16.99-.27*j,.063+j*.112,z,.296,.117,.58)
        }
    }
    // Enclose the mosque return, with the small shaded openings beside the tower.
    box(cream,-23.66,4.38,15.74,8.99,8.76,.38);
    box(plinth,-23.66,.22,15.96,8.99,.44,.09);
    for(const x of [-26.62,-23.73,-20.84])for(const y of [1.94,6.15]){
        panes(x,y,15.95,0,1.22,1.45);
        box(sill,x,y+.94,16.23,1.66,.13,.68);
        for(const k of [-1,1])box(cream,x+k*.74,y+.59,16.1,.12,.65,.33)
    }
    for(let j=0;j<6;j++)box(cream,-27.43+j*1.53,9.01,15.74,.53,.55,.48);
    box(cream,-19.15,4.2,3.1,2.84,.21,25.46);
    box(cream,-19.15,8.8,3.1,2.9,.83,25.46);
    box(cream,-19.15,4.48,15.82,2.86,8.9,.34);
    box(cream,-18.12,1.56,15.65,2.26,3.12,.44);
    box(cream,-19.72,4.44,-9.56,3.37,8.89,.28);
    const mx=-17.33,mz=14.4;
    box(cream,mx,4.35,mz,2.12,8.7,2.22);
    for(const y of [.33,4.2,8.52])box(plinth,mx,y,mz,2.25,.134,2.34);
    box(cream,mx,10.36,mz,1.77,4.65,1.77);
    post(sill,mx,12.52,mz,2.28,.37);post(cream,mx,12.81,mz,2.46,.22);
    for(let i=0;i<8;i++)post(sill,mx+.79*Math.cos(pi*i/4),13.78,mz+.79*Math.sin(pi*i/4),.14,1.84);
    post(cream,mx,14.72,mz,2.11,.24);
    add(new T.SphereGeometry(1,14,8,0,2*pi,0,pi*.5),cream,mx,14.81,mz,1,.92,1);
    post(iron,mx,16,mz,.048,1.15);

    // Layered cutout branches. Depth writes preserve parallax from either side.
    const leaves=[0,1,2].map(k=>{
        const m=flat(0xffffff,tex(384,384,(g,w,h)=>{
            for(let i=0;i<3250;i++){
                const a=rand()*pi*2,r=rand()**.55,dx=Math.cos(a)*r,dy=Math.sin(a)*r;
                if(r>.75+rand()*.21+.06*Math.sin(7*a))continue;
                g.fillStyle='hsl('+(84+rand()*25)+', '+(29+rand()*32)+'%, '+(13+rand()*15-12*dy+3*k)+'%)';
                g.beginPath();g.ellipse(w*(.5+dx*.49),h*(.5+dy*.48),2+rand()*7,2+rand()*4,a,0,pi*2);g.fill()
            }
        }));m.alphaTest=.42;m.side=T.DoubleSide;return m
    });
    const bark=paint(0xffffff,tex(256,512,(g,w,h)=>{
        g.fillStyle='#634e3d';g.fillRect(0,0,w,h);
        for(let i=0;i<3500;i++){
            g.strokeStyle=rand()>.5?'#34271855':'#b3a28644';g.lineWidth=.75+rand()*4;
            const x=rand()*w,y=rand()*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*12-6,y+rand()*69);g.stroke()
        }
        grain(g,w,h,20)
    }));
    const tapered=new T.CylinderGeometry(.29,.54,1,8);
    function limb(ax,ay,az,bx,by,bz,w){
        const dir=new T.Vector3(bx-ax,by-ay,bz-az),h=dir.length();
        const angles=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
        add(tapered,bark,(ax+bx)/2,(ay+by)/2,(az+bz)/2,w,h,w,angles.x,angles.y,angles.z)
    }
    for(const [x,z,s] of trees){
        post(white,x,.626,z,s*.505,1.25);
        limb(x,1.21,z,x-.15,4.2*s,z+.1,.49*s);
        for(let i=0;i<8;i++){
            const a=i*2.4,r=(1.42+rand()*.85)*s,tx=x+Math.sin(a)*r,tz=z+Math.cos(a)*r,ty=(3.58+rand()*1.25)*s;
            const u=x+(tx-x)*.4,v=z+(tz-z)*.45;
            limb(x-.09,(1.83+rand())*s,z,u,ty*.79,v,.254*s);
            limb(u,ty*.79,v,tx,ty,tz,.139*s);
            limb(u,ty*.79,v,tx-.59,ty+.68,tz+.51,.10*s);
            for(let k=0;k<5;k++){
                const dir=a+k*1.256;
                add(plane,leaves[(k+i)%3],tx+Math.sin(dir)*s*.87,ty+s*(rand()*1.38+.17),tz+Math.cos(dir)*s*.87,
                    s*(2.16+rand()*.88),s*(1.99+rand()*.79),1,rand()*1.38-.72,dir,rand()*.91-.42)
            }
        }
        for(let i=0;i<11;i++)add(plane,leaves[i%3],x+rand()*2-1,(5.57+rand())*s,z+rand()*2-1,3*s,2.82*s,1,.39,i*2.39)
    }
    const leafWall=paint(0xffffff,tex(384,384,(g,w,h)=>{
        g.fillStyle='#2f4a19';g.fillRect(0,0,w,h);
        for(let i=0;i<9500;i++){
            g.fillStyle='hsl('+(86+rand()*30)+',44%,'+(13+rand()*22)+'%)';
            g.beginPath();g.ellipse(rand()*w,rand()*h,3+rand()*6,3,rand()*pi,0,2*pi);g.fill()
        }
    }));
    const bloom=paint(0xffffff,tex(512,96,(g,w,h)=>{
        for(let j=0;j<1350;j++){
            const x=rand()*w,y=rand()*h;
            g.fillStyle=rand()<.19&&y<h*.62?'#da9bb6':rand()<.5?'#4b7331':'#7e9b4c';
            g.beginPath();g.ellipse(x,y,5,3,rand()*pi,0,pi*2);g.fill()
        }
    }));bloom.side=T.DoubleSide;bloom.alphaTest=.45;
    for(const [x,z,w,d] of hedges){
        box(leafWall,x,.33,z,w,.52,d);
        for(const k of [-1,1])face(bloom,x,.46,z+k*d*.51,w+.12,.66,k<0?pi:0);
        face(bloom,x,.55,z,w,.55)
    }

    // Frames 49–64 and 197–208. Both elevations face walkable plazas.
    const stonework=paint(0x222a37),brass=paint(0xb18d52),pine=paint(0x104d43);
    const lettering=(words,colour='#fff8e9',bg='#182231',width=1536)=>flat(0xffffff,tex(width,150,(g,w,h)=>{
        g.fillStyle=bg;g.fillRect(0,0,w,h);
        g.font='900 122px Georgia,serif';g.textAlign='center';g.fillStyle=colour;g.fillText(words,w/2,116,w*.96)
    }));
    const emblem=flat(0xffffff,tex(384,384,(g,w,h)=>{
        g.fillStyle='#f5e3b5';g.fillRect(0,0,w,h);
        const logo=window.simadCrest||document.querySelector('.mark img');
        if(logo?.naturalWidth)g.drawImage(logo,0,0,w,h)
    }));
    const title=lettering('SIMAD UNIVERSITY');
    title.map.userData.signage=true;
    const niche=paint(0xe6bf90,tex(256,512,(g,w,h)=>{
        const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'#735e53');r.addColorStop(.26,'#e9c8a1');r.addColorStop(1,'#fff8e1');
        g.fillStyle=r;g.fillRect(0,0,w,h);grain(g,w,h,12)
    }));
    const drum=new T.CylinderGeometry(.5,.5,1,72);
    for(let j=0;j<5;j++){
        const d=8.6-j*.43;
        add(drum,j===4?sill:stonework,0,.17+j*.131,20,d,.133,d);
        if(j<4)add(drum,plinth,0,.231+j*.131,20,d+.02,.034,d+.02)
    }
    box(cream,0,2.24,20,4.25,3.07,.47);
    box(sill,0,3.8,20,4.41,.11,.59);
    box(plinth,0,3.45,20,4.3,.55,.56);
    for(const k of [-1,1]){
        box(plinth,k*2.75,.768,20,1.38,.015,.62);
        box(cream,k*2.08,2.37,20,.31,3.27,.76);
        box(sill,k*2.08,4.04,20,.32,.112,.82);
        face(title,0,3.45,20+k*.312,3.83,.51,k===1?0:pi);
        box(sill,0,2.64,20+k*.254,.625,.695,.065);
        face(emblem,0,2.64,20+k*.29,.56,.56,k===1?0:pi);
        box(plinth,0,.768,20+k*1.74,.73,.015,3.4);

        for(const s of [-1,1]){
            const x=1.18*s,z=20+k*.3;
            box(niche,x,1.74,z-k*.056,1.24,1.95,.025);
            for(const v of [-1,1])box(cream,x+v*.65,1.405,z,.11,1.34,.126);
            add(curve,cream,x,2.06,z-k*.056,.42,.39,.38,0,k===1?0:pi);
            box(cream,x,2.884,z,1.43,.54,.14)
        }
    }

    // Folded hip roofs, timber doors and screened galleries.
    const hip=new T.BoxGeometry(1,1,1),hp=hip.attributes.position;
    for(let i=0;i<hp.count;i++)if(hp.getY(i)>0)hp.setXYZ(i,hp.getX(i)*.69,.5,hp.getZ(i)*.04);
    hip.computeVertexNormals();
    const metal=paint(0x226b54,tex(512,256,(g,w,h)=>{
        g.fillStyle='#dedfe0';g.fillRect(0,0,w,h);
        for(let x=0;x<w;x+=4){g.fillStyle='#56585955';g.fillRect(x,0,1,h);g.fillStyle='#ffffffaa';g.fillRect(x+1,0,1,h)}
    }));
    function roof(x,y,z,w,d,h=1.45,a=0){
        box(pine,x,y,z,w,.21,d,a);
        add(hip,metal,x,y+h/2+.08,z,w,h,d,0,a)
    }
    function doorPanel(x,z,y,a=0){
        const c=Math.cos(a),s=Math.sin(a);
        box(plinth,x,y+1.21,z,1.43,2.42,.16,a);
        for(const k of [-1,1]){
            if(y<1)hinge(x,z,a,k,.62);
            const u=x+c*k*.309,v=z-s*k*.309;
            box(brown,u+s*.074,y+1.16,v+c*.074,.603,2.32,.077,a);
            for(let j=0;j<3;j++)box(wood,u+s*.123,y+.41+j*.747,v+c*.123,.456,.59,.022,a);
            box(brass,x+c*k*.107+s*.17,y+1.2,z-s*k*.107+c*.17,.04,.34,.06,a);leaf=null
        }
    }
    // Plaques share the same coordinates and identifiers as the navigation mesh.
    for(const door of campusDoors){
        if(door===schoolDoor)continue;
        const {a,x,z,levels}=door;
        const label=levels.map(([,code])=>code).join('   /   ');
        const w=[0,.72,1.42,1.92][levels.length],h=.32;
        const y=(door.wing==='Teaching block'?.30:0)+(door.wing==='East arcade'?.36:0)+(door.wing==='Courtyard halls'?2.18:2.68);
        const u=x+Math.sin(a)*.21,v=z+Math.cos(a)*.21;
        box(brass,u,y,v,w+.045,h+.045,.048,a);
        const plaque=sign(label,'#0c4150',Math.round(500*w));
        plaque.map.userData.signage=true;
        face(plaque,u+.028*Math.sin(a),y,v+.028*Math.cos(a),w,h,a)
    }
    for(const x of [-12.8,12.8])doorPanel(x,-17.9,.30);
    const lattice=paint(exterior.sill,tex(384,144,(g,w,h)=>{
        g.fillStyle='#fffaf6';g.fillRect(0,0,w,h);
        for(let j=0;j<3;j++)for(let i=0;i<8;i++){
            g.save();g.translate(i*48+24,j*48+24);g.rotate(pi/4);g.fillStyle='#453b39';g.fillRect(-13,-13,26,26);
            g.fillStyle='#957958';g.fillRect(-13,9,26,6);g.restore()
        }
    }));
    for(let i=0;i<5;i++){
        const z=11.5+3*i;
        box(cream,19.82,3.91,z,1.64,7.82,3);
        box(sunken,18.981,3.92,z,.02,7.77,3);
        for(const y of [.36,4]){
            box(soffit,18,3.565+y,z,2.52,.22,3);
            box(plinth,17.8,y-.18,z,3.24,.38,3);
            box(trim,16.32,y+3.56,z,.43,.19,3);
            box(cream,16.32,y+1.72,z-1.5,.43,3.49,.39);
            box(sill,16.32,y+2.04,z-1.5,.51,.115,.48);
            if(y<1&&[0,2,3].includes(i)){
                doorPanel(18.93,z,y,-pi/2);
                for(let j=0;j<3;j++)box(sill,15.98+j*.29,.06+j*.12,z,.32,.12,2.86);
                continue
            }
            if(i%3)panes(19,1.63+y,z,-pi/2,1.4,1.65);else doorPanel(18.93,z,y,-pi/2);
            box(lattice,16.32,y+.506,z,.219,.90,2.7);
            box(sill,16.32,y+1,z,.381,.107,2.72);
            add(curve,cream,16.51,y+2.07,z,.922,.97,1.21,0,-pi/2)
        }
    }
    for(const z of [10,25])box(cream,17.62,3.9,z,3.04,7.8,.32);
    roof(18.9,7.89,17.5,16,6.7,1.54,pi/2);
    // Low roof with perforated arch screens across from the long cobalt shade.
    box(cream,19.64,2.23,31.16,6.64,4.46,12.32);
    box(plinth,16.32,.16,31.16,.12,.32,12.32);
    roof(19.62,4.49,31.16,13.17,7.62,1.76,pi/2);
    const tracery=paint(exterior.sill,tex(256,384,(g,w,h)=>{
        g.fillStyle='#fff6e4';g.fillRect(0,0,w,h);
        g.beginPath();g.arc(128,138,116,pi,2*pi);g.lineTo(244,370);g.lineTo(12,370);g.clip();
        for(let i=0;i<8;i++)for(let j=-1;j<12;j++){
            g.save();g.translate(16+i*32,16+j*32);g.rotate(pi/4);
            g.fillStyle='#353539';g.fillRect(-10,-10,20,20);g.restore()
        }
    }));
    for(const z of [26.38,29,33.1,35.76]){
        if(z===29||z===33.1){
            face(tracery,16.306,2.14,z,2.33,3.42,-pi/2);
            add(curve,sill,16.31,2.64,z,.78,.79,.55,0,-pi/2);
            for(const s of [-1,1])box(sill,16.23,1.55,z+s*1.16,.2,2.28,.112)
        }else{
            doorPanel(16.24,z,0,-pi/2);
            box(sill,16.02,2.61,z,.93,.27,2.6);
            for(const s of [-1,1]){
                box(cream,16.02,1.29,z+1.19*s,.93,2.58,.21);
                add(cube,plinth,16.02,3.05,z+s*.67,1.25,.093,1.55,s*.51)
            }
            const pediment=new T.Shape();pediment.moveTo(-1.28,0);pediment.lineTo(1.28,0);pediment.lineTo(0,.7);pediment.closePath();
            add(new T.ExtrudeGeometry(pediment,{depth:.93,bevelEnabled:false}),cream,16.31,2.71,z,1,1,1,0,-pi/2)
        }
    }

    roof(24.3,7.74,5,24.58,10.97,1.72);
    // The return above the short canopy continues around the corner of the arcade.
    roof(15.84,7.91,7.04,7.48,7.1,1.6);
    for(const y of [.36,4]){
        for(let j=0;j<3;j++){
            const z=1.69+j*3;
            box(cream,12.54,y+1.8,z-1.5,.39,3.66,.39);
            box(sill,12.53,y+2.06,z-1.5,.48,.14,.5);
            if(j===2||y>1&&j===1){
                box(sunken,12.51,y+1.86,z,.16,2.81,2.75);
                add(curve,cream,12.44,y+2.05,z,.96,.99,1,0,-pi/2);
                box(lattice,12.33,y+.505,z,.18,.91,2.72);
                box(sill,12.3,y+1,z,.34,.12,2.8)
            }
        }
    }
    // The corner turns back to face the small shade tent.
    for(const y of [.36,4]){
        box(cream,14.43,y+1.73,10,3.74,3.59,.36);
        box(sunken,14.44,y+1.99,10.19,2.75,2.13,.1);
        add(curve,cream,14.43,y+2.07,10.26,.97,.98,1);
        box(lattice,14.43,y+.51,10.36,2.76,.92,.21);
        box(sill,14.43,y+1,10.38,2.76,.12,.33)
    }

    box(plinth,15.9,3.81,17.5,1.48,.15,3.46);
    for(const z of [16,19])box(sill,15.79,2,z,.21,3.5,.22);
    // Matching balcony and ceiling shadows along the teaching block.
    for(const x of [-12.8,12.8])for(const y of [3.49,6.93,10.34]){
        box(soffit,x,y,-12.17,3.44,.15,1.72);
        box(trim,x,y,-11.32,3.54,.25,.178);
        if(y<10){
            rail(x,y+.09,-11.3,3.36);
            for(const s of [-1,1])for(const h of [.24,.58,1.15])box(sill,x+1.68*s,y+h,-12.08,.045,.05,1.56);
            doorPanel(x-.61,-12.56,y+.08)
        }
    }
    for(let i=0;i<15;i++)box(cream,-18.19,9.38,15-i*1.7,.62,.54,.49);
    // The Faculty sign faces the short, three-car court, opposite the mosque.
    box(cream,37.7,5.14,-6.34,3.4,10.28,13.54);
    box(plinth,36,.19,-6.34,.18,.38,13.54);
    for(let i=-1;i<=1;i++){
        const z=-6.45+i*3.85;
        box(trim,36,5.04,z,.14,9.41,2.14);
        for(const y of [1.82,5.21,8.64])if(i)panes(35.92,y,z,-pi/2,1.82,1.65)
    }
    doorPanel(35.88,-6.45,0,-pi/2);
    function gallery(x,z,y,d){
        box(sill,x+.79,y,z,1.88,.22,d);
        for(let i=0;i<=Math.ceil(d);i++)box(iron,x,y+.62,z-d/2+d*i/Math.ceil(d),.043,1.16,.056);
        for(let j=0;j<6;j++)box(iron,x,y+.21+j*.19,z,.053,.046,d)
    }
    gallery(34.32,-6.45,3.31,11.53);
    gallery(34.32,-6.45,6.73,3.08);
    box(cream,34.26,3.38,-6.45,.21,.85,11.57);
    face(lettering('FACULTY OF ACCOUNTANCY','#0e5445','#f6e3b6'),34.14,3.38,-6.45,11.47,.8,-pi/2);
    for(const y of [3.42,6.84])doorPanel(35.88,-6.45,y,-pi/2);
    // Shaded entrance and repeated lintels of the garden hall.
    box(cream,5,3.73,44,20,7.46,8);
    roof(5,7.46,44,21.02,9,1.93);
    for(const k of [-1,1]){
        const z=44+k*4,a=k<0?pi:0;
        box(plinth,5,.234,z,20,.468,.14);
        box(trim,5,3.73,z,20,.19,.24);
        for(let i=-3;i<=3;i++){
            const x=5+i*2.8;
            if(i===0&&k<0)doorPanel(x,z+k*.08,0,a);
            else panes(x,1.92,z,a,1.54,1.5);
            if(i||k>0)panes(x,5.51,z,a,1.54,1.5);
            for(const y of [2.79,6.4])box(sill,x,y,z+k*.15,1.93,.126,.52)
        }
        for(const x of [-4.8,14.8])box(trim,x,3.86,z,.38,7.09,.18)
    }
    for(const s of [-1,1])for(const z of [41.45,44,46.55])for(const y of [1.92,5.51]){
        panes(5+10*s,y,z,s*pi/2,1.52,1.49);
        box(sill,5+10.17*s,y+.92,z,.51,.136,1.98)
    }
    doorPanel(5,39.9,3.6,pi);
    for(const y of [3.49,7.02]){
        box(sill,5,y,38.94,4.1,.18,2.25);
        if(y<4)rail(5,3.57,37.86,4)
    }
    // Narrow passage between the low gable and the shaded hall.
    function gable(x,z,w,d,y,h){
        const a=Math.atan(2*h/w);
        for(const s of [-1,1])add(cube,metal,x+s*w/4,y+h/2,z,w*.5/Math.cos(a)+.045,.142,d,0,0,-s*a);
        const triangle=new T.Shape();triangle.moveTo(-.5,0);triangle.lineTo(.5,0);triangle.lineTo(0,1);triangle.closePath();
        add(new T.ExtrudeGeometry(triangle,{depth:1,bevelEnabled:false}),cream,x,y,z-d/2+.29,w-.52,h,d-.58)
    }
    box(cream,-14.6,1.91,44.8,5.2,3.82,13.6);
    gable(-14.6,44.8,5.91,14.37,3.78,1.18);
    for(let j=0;j<5;j++){
        const z=39.42+2.69*j;
        if(j===3)doorPanel(-11.93,z,0,pi/2);
        else panes(-11.98,1.59,z,pi/2,1.21,1.06);
        face(vent,-11.98,3.2,z,1.2,.28,pi/2)
    }
    doorPanel(-14.65,37.91,0,pi);
    // Frames 515–1200. A long, single-floor veranda with a flowering border.
    box(cream,6.5,1.91,50,23,3.82,4);
    box(plinth,6.5,.207,52,23,.414,.14);
    box(soffit,6.5,3.55,52.94,23.39,.122,2.28);
    box(sill,6.5,3.64,54.05,23.41,.234,.14);
    for(let j=0;j<9;j++){
        const x=-3.72+2.54*j;
        if(j%3===1)doorPanel(x,52.08,0);
        else panes(x,1.79,52,0,1.46,1.34)
    }
    for(let i=0;i<7;i++)box(iron,-4.9+3.79*i,1.78,53.79,.092,3.56,.092);
    for(const x of [-5,18])box(plinth,x,.21,50,.14,.42,4);
    // Opposite the veranda, the screen wall stops before the vehicle gate.
    box(cream,-5.27,1.84,68.15,23.94,3.68,4.3);
    roof(-5.27,3.7,68.15,24.62,5.21,1.39);
    for(let i=0;i<7;i++){
        const x=-15.5+i*3.4;
        if(i===3)doorPanel(x,65.9,0,pi);
        else face(vent,x,1.95,65.975,2.91,1.94,pi)
    }
    face(vent,6.73,1.96,68,2.81,1.88,pi/2);
    // Striped stone piers and two open landings close the far end of the car park.
    const stoneStrips=[0x8d9096,0xc8b392].map(tint=>paint(tint,tex(192,768,(g,w,h)=>{
        for(let j=0;j<96;j++)for(let i=-1;i<4;i++){
            const c=157+rand()*98;g.fillStyle='rgb('+c+','+c+','+c+')';
            g.fillRect(i*64+(j%2)*32,j*8,63,7.6)
        }
        grain(g,w,h,35)
    })));
    box(cream,19.53,3.78,59.96,3.46,7.56,20.1);
    for(const z of [52.9,67]){
        box(cream,16.4,4.27,z,2.83,8.54,3.32);
        box(sill,16.4,8.56,z,3.08,.19,3.58);
        for(let j=0;j<6;j++)for(let k=-1;k<=1;k++)box(glass[1],14.965,.88+j*1.35,z+k*.76,.093,.94,.41)
    }
    for(const z of [55.87,64.05]){
        gallery(15.9,z,3.72,2.75);
        box(sill,16.92,7.55,z,2.16,.19,2.85);
        for(const y of [0,3.82])doorPanel(17.73,z,y,-pi/2)
    }
    box(cream,16.94,3.76,59.96,1.86,7.52,5.85);
    for(const y of [1.78,5.58])for(const z of [57.99,59.96,61.93])panes(16,y,z,-pi/2,1.45,1.46);
    for(let i=-1;i<=1;i++)box(stoneStrips[i?0:1],15.69,3.91,59.96+i*1.99,.49,7.82,.87);
    for(let j=0;j<=18;j++)box(iron,16.11,8.04,57.05+j*.324,.035,1.06,.035);
    box(iron,16.11,8.57,59.96,.069,.064,5.91);

    // Curved perimeter panels, scalloped twin piers and the brown steel gate.
    function fence(x,z,d,a=0){
        const n=Math.ceil(d/3.92),l=d/n;
        const cap=new T.Shape();
        cap.moveTo(-.5,0);cap.quadraticCurveTo(0,1,.5,0);cap.closePath();
        const archTop=new T.ExtrudeGeometry(cap,{depth:.26,bevelEnabled:false});
        box(cream,x,1.44,z,d,2.88,.23,a);
        for(let i=0;i<=n;i++){
            const s=i*l-d/2;
            box(trim,x+s*Math.cos(a),1.565,z-s*Math.sin(a),.27,3.13,.37,a);
            if(i===n)break;
            const u=x+(s+l/2)*Math.cos(a),v=z-(s+l/2)*Math.sin(a);
            add(archTop,cream,u-.13*Math.sin(a),2.87,v-.13*Math.cos(a),l,1.21,1,0,a)
        }
    }
    fence(-17,19.43,7.42,pi/2);fence(-17,47.62,37.06,pi/2);
    fence(19.12,43.98,14.5,pi/2);fence(16.61,69.96,4.95);
    const fanTop=new T.Shape();
    fanTop.moveTo(-.77,0);fanTop.lineTo(-1.49,1.24);
    fanTop.quadraticCurveTo(0,3.45,1.49,1.24);fanTop.lineTo(.77,0);fanTop.closePath();
    const finial=new T.ExtrudeGeometry(fanTop,{depth:.91,bevelEnabled:true,bevelSize:.058,bevelThickness:.068,bevelSegments:2});
    const redwood=paint(0x793d34);
    for(const s of [-1,1]){
        const x=10.84+s*3.33;
        box(cream,x,2.42,69.12,1.64,4.84,1.03);
        add(finial,cream,x,4.82,68.66,1,1,1);
        box(trim,x,4.69,69.12,1.77,.14,1.12);
        box(redwood,10.84+1.26*s,1.4,69.52,2.48,2.8,.137);
        for(let k=0;k<14;k++)box(k===0?iron:brown,10.84+(.032+k*.185)*s,1.93,69.52,.034,3.86,.168)
    }
    box(sill,10.84,4.21,69.14,5.24,.26,.65);
    for(const y of [2.79,3.82])box(iron,10.84,y,69.52,5.25,.06,.19);
    // Second gate and the elevated square tank sit beside the minaret.
    for(const z of [22.95,29.05])box(trim,-16.64,1.9,z,1.05,3.8,.44);
    for(let j=-14;j<=14;j++)box(redwood,-16.87,1.5,26+j*.2,.14,3+.43*Math.cos(j*.11),.193);
    box(cream,-15.1,1.52,18.05,3.8,3.04,4.1);
    for(const z of [17.07,19.05])face(vent,-13.18,1.64,z,.86,.91,pi/2);
    for(const x of [-16.66,-13.55])for(const z of [16.5,19.6])box(cream,x,5.2,z,.36,4.4,.36);
    box(cream,-15.1,8.26,18.05,3.98,2.05,4.01);
    for(const y of [7.29,9.28])box(sill,-15.1,y,18.05,4.22,.19,4.29);

    // Covered seating court. The alternating low rails stop at the openings.
    function barrier(x,z,length,angle){
        const n=Math.ceil(length/.41);
        for(let i=0;i<n;i++){
            const a=length*((i+.5)/n-.5),u=x+Math.cos(angle)*a,v=z-Math.sin(angle)*a;
            box(i%2?white:plinth,u,.38,v,length/n+.002,.151,.143,angle);
            if(i%5===0||i===n-1)box(white,u,.169,v,.14,.337,.141,angle)
        }
    }
    for(const z of [25.73,33.47])barrier(11.71,z,4.95,0);
    for(const z of [26.98,32.22])barrier(9.12,z,2.5,pi/2);
    for(const z of [27.43,29.55,31.67]){
        box(sill,11.73,.75,z,3.32,.088,.71);
        for(const k of [-1,1]){
            box(sill,11.73,.457,z+k*.686,3.32,.077,.335);
            for(const t of [-1,1]){
                box(iron,11.73+t*1.39,.377,z,.082,.75,.086);
                box(iron,11.73+t*1.39,.232,z+k*.686,.074,.453,.082)
            }
        }
    }
    // Cobalt sun shades and circular outdoor study tables.
    const canopy=paint(0x3d58bd),edge=paint(0x263789);
    for(const [x,z,w,d] of shelters){
        const a=Math.atan(1.65/w);
        for(const s of [-1,1]){
            for(const t of [-1,1])post(iron,x+s*w/2,1.33,z+t*d/2,.069,2.66);
            add(cube,canopy,x+s*(w/4+.05),3.05,z,w/2/Math.cos(a)+.22,.056,d+.42,0,0,-s*a);
            box(edge,x+s*(w/2+.18),2.52,z,.056,.21,d+.42);
            box(iron,x,2.58,z+s*d/2,w,.065,.065);
            for(const k of [-1,1]){
                add(cube,edge,x+k*w/4,3.05,z+s*(d/2+.21),w/2/Math.cos(a)+.25,.15,.07,0,0,-k*a);
                add(cube,iron,x+k*(w/2-.33),2.24,z+s*d/2,.93,.05,.055,0,0,-k*.79)
            }
        }
        box(edge,x,3.467,z,.114,.09,d+.47);
        ground(shade,x+.81,z-.67,w*1.76,d*1.74,.042)
    }
    // Curved stone benches and circular paving pads cut into the palm lawns.
    const arc=new T.Shape();
    arc.absarc(0,0,1.25,-.88,.88,false);arc.absarc(0,0,.83,.88,-.88,true);arc.closePath();
    const seatTop=new T.ExtrudeGeometry(arc,{depth:.075,bevelThickness:.013,bevelSize:.016,bevelSegments:2,curveSegments:12});
    for(const [x,z] of tables){
        add(disc,pavers,x,.081,z,1.79,1.79,1,-pi/2);
        post(iron,x,.433,z,.133,.71);
        post(sill,x,.137,z,.45,.104);
        post(plinth,x,.809,z,1.29,.084);
        post(sill,x,.86,z,1.31,.048);
        for(let j=0;j<3;j++){
            const a=j*2*pi/3+.2;
            add(seatTop,sill,x,.494,z,1,1,1,-pi/2,0,a);
            for(const t of [-.61,.61]){
                const u=x+1.03*Math.cos(a+t),v=z-1.03*Math.sin(a+t);
                post(iron,u,.296,v,.094,.433);
                post(stone,u,.116,v,.174,.076)
            }
        }
        ground(shade,x,z,3.68,3.68,.085)
    }
    // Section profiles keep the nose, shoulder, windscreen and roof continuous.
    const tyre=paint(0x17191d),alloy=paint(0xafb2b7),tail=paint(0xb5292b);
    const windshield=flat(0xffffff,tex(256,128,(g,w,h)=>{
        const sky=g.createLinearGradient(0,0,0,h);
        for(const [u,color] of [[0,'#5e7991'],[.36,'#33485d'],[.65,'#142336'],[1,'#283340']])sky.addColorStop(u,color);
        g.fillStyle=sky;g.fillRect(0,0,w,h);
        g.fillStyle='#d1e3ee18';g.transform(1,0,-.64,1,81,0);g.fillRect(25,0,22,h);g.fillRect(54,0,6,h)
    }));
    function coachwork(profile){
        const pts=[],uv=[],idx=[];
        for(const [i,[y,w,front,back]] of profile.entries()){
            const r=w*.23;
            const section=[[-w+r,front],[w-r,front],[w-.045,front+.073],[w,front+r],[w,back-r],[w-.045,back-.073],[w-r,back],[-w+r,back],[-w+.045,back-.073],[-w,back-r],[-w,front+r],[-w+.045,front+.073]];
            for(const [j,[x,z]] of section.entries()){
                pts.push(x,y,z);uv.push(j%2, i/(profile.length-1));
                const a=i*12+j,b=i*12+(j+1)%12;
                if(i)idx.push(a-12,a,b,b,b-12,a-12)
            }
        }
        const top=pts.length/3-12;
        for(let j=1;j<11;j++)idx.push(top,top+j+1,top+j);
        const body=new T.BufferGeometry();
        body.setAttribute('position',new T.Float32BufferAttribute(pts,3));body.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
        body.setIndex(idx);body.computeVertexNormals();return body
    }
    const body=coachwork([[.24,.86,-2.18,2.1],[.39,.943,-2.31,2.25],[.68,.96,-2.29,2.22],[.84,.93,-2.15,2.16],[.95,.903,-1.39,2.01],[1,.871,-1.2,1.86]]);
    const cabins=[],roofs=[];
    for(const [h,rear] of [[1.69,1.81],[1.44,1.19]]){
        cabins.push(coachwork([[.974,.895,-1.31,1.98],[h-.03,.756,-.46,rear]]));
        roofs.push(coachwork([[h-.042,.779,-.49,rear+.05],[h+.043,.741,-.39,rear-.055],[h+.067,.57,-.23,rear-.25]]))
    }
    const paints=new Map();
    for(const [cx,cz,color,across] of cars){
        frame=new T.Matrix4().makeRotationY(across?pi/2:0).setPosition(cx,0,cz);
        if(!paints.has(color)){
            const enamel=paint(color);enamel.metalness=.26;enamel.roughness=.29;paints.set(color,enamel)
        }
        const enamel=paints.get(color),suv=color===finishes[1]||color===finishes[3];
        const h=suv?1.69:1.44;
        ground(shade,0,0,3.72,6.6,.035);
        add(body,enamel,0,0,0,1,1,1);
        const shell=suv?0:1;
        add(cabins[shell],windshield,0,0,0,1,1,1);
        add(roofs[shell],enamel,0,0,0,1,1,1);
        box(tyre,0,.575,-2.292,1.06,.34,.058);
        box(tyre,0,.323,-2.246,1.61,.096,.082);
        for(let j=0;j<5;j++)box(iron,0,.47+j*.061,-2.328,1.04,.022,.028);
        box(sill,0,.49,-2.35,.43,.139,.032);
        box(sill,0,.61,2.25,.42,.151,.032);
        box(alloy,0,.772,2.215,1.52,.029,.042);
        for(const s of [-1,1]){
            box(alloy,s*.887,.99,.32,.03,.035,2.87);
            box(tyre,s*.913,.336,.01,.079,.085,2.5);
            box(iron,s*.844,(h+.964)/2,.31,.058,h-.95,.092);
            for(const z of [.21,1.25])box(alloy,s*.954,.825,z,.032,.038,.158);
            box(enamel,s*.98,1.062,-.91,.23,.104,.177);
            box(iron,s*1.022,1.067,-.813,.133,.079,.02);
            box(tyre,s*.695,.659,-2.263,.398,.189,.103,-s*.26);
            box(grey,s*.695,.673,-2.279,.371,.126,.111,-s*.26);
            box(light,s*.695,.714,-2.303,.357,.031,.111,-s*.26);
            box(tail,s*.69,.738,2.185,.401,.143,.127,s*.26);
            for(const t of [-1,1]){
                const z=t*1.49;
                for(const [mat,x,r,d] of [[tyre,.88,.759,.234],[iron,1,.535,.03],[alloy,1.02,.46,.025],[tyre,1.04,.131,.028]])
                    add(cylinder,mat,x*s,.381,z,r,d,r,0,0,pi/2);
                for(let j=0;j<4;j++)add(cube,iron,s*1.039,.381,z,.016,.4,.038,j*pi/4)
            }
        }
    }
    frame=null;

    // A compound frond texture bends over a curved strip in 3D. The individual
    // leaflets are cut out, so the sky and buildings show through from below.
    const foliage=[0,1,2].map(k=>{
        const m=flat(0xffffff,tex(256,768,(g,w,h)=>{
            g.strokeStyle='#686735';g.lineWidth=6;g.beginPath();g.moveTo(128,768);g.lineTo(128,0);g.stroke();
            for(let j=0;j<49;j++)for(const s of [-1,1]){
                const f=j/49,y=699-f*671+rand()*6,l=(88+rand()*27)*Math.sin(.38+f*2.72)**.67;
                const x=128+s*l,t=y-l*(.53+f*.91);
                g.fillStyle='hsl('+(110+rand()*34)+', '+(32+rand()*24)+'%, '+(13+7*k+rand()*12)+'%)';
                g.beginPath();g.moveTo(128,y+3.9);g.quadraticCurveTo(x,y-26,x,t);
                g.quadraticCurveTo(x-s*4,y-38,128,y-4.2);g.fill()
            }
        }));m.side=T.DoubleSide;m.alphaTest=.44;return m
    });
    const fronds=[0,1,2].map(k=>{
        const geo=new T.PlaneGeometry(1,1,2,8),p=geo.attributes.position;
        for(let i=0;i<p.count;i++){
            const u=p.getX(i),t=p.getY(i)+.5;
            p.setXYZ(i,u*1.46,(2.12+k*.51)*t-3.95*t*t+k*.81*t-.35*Math.abs(u),t*(3.57-k*.51))
        }
        geo.computeVertexNormals();return geo
    });
    const rings=paint(0xffffff,tex(128,512,(g,w,h)=>{
        g.fillStyle='#796654';g.fillRect(0,0,w,h);
        for(let i=0;i<55;i++){
            const y=i*9.6;
            g.fillStyle='#3e352d';g.fillRect(0,y,w,2+rand()*2);
            for(let j=0;j<12;j++){g.fillStyle=rand()>.5?'#382e254f':'#bdad9488';g.fillRect(j*11,y+3,9,rand()*7)}
        }
        grain(g,w,h,42)
    }));
    const palmStem=new T.CylinderGeometry(.152,.245,1,10);
    for(const [x,z,h] of palms){
        add(palmStem,rings,x,h/2,z,1,h,1);
        post(bark,x,h-.21,z,.449,.42);
        for(let i=0;i<17;i++){
            const k=i%3,t=rand()*.27+.88;
            add(fronds[k],foliage[k],x,h-.2+k*.093,z,t,t,t,0,i*2.4+rand()*.52,0)
        }
        ground(shade,x,z,2.15,2.15,.086)
    }
    for(const {geo,m,items} of batch.values()){
        if(m.map?.image?.width>=960&&m.map.image.height<=180)m.map.userData.signage=true;
        const obj=new T.InstancedMesh(geo,m,items.length);
        items.forEach((t,i)=>obj.setMatrixAt(i,t));obj.castShadow=!m.isMeshBasicMaterial||!!m.alphaTest;
        obj.receiveShadow=!m.isMeshBasicMaterial;obj.userData.sky=m===sky;root.add(obj)
    }
    return {paint(){},swing(key,t){
        for(const {pivot,k} of hinges.get(key)||[])pivot.rotation.y=k*t*1.36
    },door:{target:0,angle:0,pivot:new T.Group()}}
}
