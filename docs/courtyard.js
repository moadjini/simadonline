// One coordinate system for the courtyard, palm walk and rear car park.
// Fixed meeting points let a group share the same starting area by URL.
const campusViews={
    plaza:{x:6.4,z:32.2,yaw:0,pitch:.091},
    gardens:{x:6.4,z:10.2,yaw:.34,pitch:.122},
    arcade:{x:5.4,z:27.6,yaw:-1.19,pitch:.13},
    gate:{x:-12,z:48.8,yaw:-.39,pitch:.07},
    accountancy:{x:-5.5,z:51.95,yaw:-1.79,pitch:.09},
    entrance:{x:6.4,z:-15.9,yaw:0,pitch:.018}
};
const meetAt=new URLSearchParams(location.search).get('meet');
const campusStart=Object.hasOwn(campusViews,meetAt)?campusViews[meetAt]:campusViews.plaza;
const schoolDoor={x:6.4,z:-17.9};
const trees=[[-10.6,-6.5,1.05],[10.1,-9.57,.92],[-12,8.3,1.18],[2.76,11.92,1.11],[10.2,11.38,.98],[-10,21.5,1.22],[-14,47.7,1.18],[13,49.3,.97]];
const palms=[[-6.2,14.1,6.2],[8.8,15.6,6.1],[9.1,23,6.3],[9.2,30.5,6.6],[10.1,36.7,5.9],[-6.7,26.4,6.3],[-6.7,32.5,6.8],[-6.7,38.2,6.1],[2.7,30,6.1],[2.7,36.9,5.8],[-14,30.5,6.2],[-14,36.8,6.4]];
const shelters=[[13.3,16,5,4.2],[13.3,30.7,5,6.8]];
const tables=[[13.3,16],[13.3,29.35],[13.3,32.2],[-1.8,33.9],[-10.8,29.9],[12,24.5]];
const cars=[[-5,55.5,0x31415a],[-1.9,55.5,0x98a5aa],[1.2,55.5,0x212e40],[4.3,55.5,0x748490],[7.4,55.5,0x212329],[10.5,55.5,0x506176]];
const hedges=[[-1,49.2,.82,4.2],[8.8,49.2,.82,4.2]];
const globes=[[-1,46.95],[8.8,46.95],[-1,51.5],[8.8,51.5]];
function outsideBlocked(x,z){
    if(x< -16.51||x>18.66||z>61.45||z< -17.43)return true;
    if(z< -12.52&&Math.abs(x-6.4)>1.29)return true;
    if(x>8.89&&x<14.56&&z> -7.96&&z<8.36)return true;
    if(Math.hypot(x,z-20)<4.56||x< -15.96&&Math.abs(z-14.4)<1.42)return true;
    if(Math.hypot(x-8.56,z+7.11)<.47)return true;
    if(x>15.44&&z>9.64&&z<37.36)return true;
    if(z>39.68&&z<48.32&&x> -5.32&&x<15.32)return true;
    if((x>14.61&&z>50.68)||(x< -15.4&&z>40&&z<47))return true;
    if(Math.abs(x+11.8)<2.7&&Math.abs(z-58.8)<1.14)return true;
    if(cars.some(([a,b])=>Math.abs(x-a)<1.25&&Math.abs(z-b)<2.47))return true;
    if(shelters.some(([a,b,w,d])=>Math.abs(Math.abs(x-a)-w/2)<.29&&Math.abs(Math.abs(z-b)-d/2)<.29))return true;
    if(tables.some(([a,b])=>Math.hypot(x-a,z-b)<1.39))return true;
    if(hedges.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.21&&Math.abs(z-b)<d/2+.21))return true;
    if(globes.some(([a,b])=>Math.hypot(x-a,z-b)<.32))return true;
    if(palms.some(([a,b])=>Math.hypot(x-a,z-b)<.54))return true;
    return trees.some(([a,b,s])=>Math.hypot(x-a,z-b)<.31*s+.26)
}
function campusHeight(x,z){
    if(x>7.77&&x<9.22&&z> -7.59&&z<8.01)return .17;
    if(z> -11.55||Math.abs(x-6.4)>1.62)return 0;
    return .30*Math.min(1,(-11.55-z)/1.18)
}
// Cache a walkable grid from the doorway, then aim at the farthest visible
// bend in the route. This keeps the compass useful behind the hedges too.
let campusGrid,lastGuide;
function buildCampusGrid(){
    const grid=new Map(),queue=[];
    function visit(i,j,next){
        const key=i+128*j;
        if(grid.has(key))return;
        const x=i*.4,z=j*.4;
        if(outsideBlocked(x,z)){grid.set(key,null);return}
        const node={i,j,x,z,next,d:next?next.d+.4:.7};
        grid.set(key,node);queue.push(node)
    }
    visit(16,-43,null);
    for(const cur of queue){
        for(const s of [-1,1]){
            visit(cur.i+s,cur.j,cur);
            visit(cur.i,cur.j+s,cur)
        }
    }
    return grid
}
function campusGuide(x,z){
    if(lastGuide&&lastGuide.x===x&&lastGuide.z===z)return lastGuide.route;
    const route=calculateGuide(x,z);
    lastGuide={x,z,route};return route
}
function calculateGuide(x,z){
    function visible(u,v){
        const n=Math.ceil(Math.hypot(u-x,v-z)/.13);
        for(let k=1;k<=n;k++)if(outsideBlocked(x+(u-x)*k/n,z+(v-z)*k/n))return false;
        return true
    }
    const direct=[Math.hypot(x-schoolDoor.x,z-schoolDoor.z),Math.atan2(x-schoolDoor.x,z-schoolDoor.z)];
    if(visible(schoolDoor.x,-17.2))return direct;
    campusGrid??=buildCampusGrid();
    const key=Math.round(x/.4)+128*Math.round(z/.4);
    let node=campusGrid.get(key);
    if(!node)for(const k of [1,-1,-128,128,127,-127,129,-129]){
        node=campusGrid.get(key+k);if(node)break
    }
    if(!node)return direct;
    while(node.next&&visible(node.next.x,node.next.z))node=node.next;
    return [Math.hypot(x-node.x,z-node.z)+node.d,Math.atan2(x-node.x,z-node.z)]
}

function buildCourtyard(T,root,cpu){
    let seed=243;
    const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296),pi=Math.PI;
    const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,16);
    const batch=new Map(),dummy=new T.Object3D();
    function add(geo,m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
        dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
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
    add(new T.SphereGeometry(67,48,14,0,2*pi,0,pi*.55),sky,0,0,22,1,1,1);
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
        return paint(cpu?0xffffff:0xececf4,t)
    }
    // Interlocking grey stars and faded terracotta discs on the long approach.
    function pave(type){
        return tex(768,768,(g,w,h)=>{
            g.fillStyle='#847570';g.fillRect(0,0,w,h);
            const l=64;
            for(let j=-1;j<14;j++)for(let i=-1;i<14;i++){
                let x=i*l,y=j*l;
                g.save();g.translate(x,y);
                const grey=type===0||(i+j)%2===0;
                const color=grey?'hsl(26,9%,'+(66+rand()*11)+'%)':'hsl(7,35%,'+(61+rand()*12)+'%)';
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
                for(let i=-1;i<=13;i++)for(let j=-1;j<=13;j++)if((i+j)%2!==0){
                    g.save();g.translate(i*l,j*l);g.beginPath();g.moveTo(-31,-31);
                    for(let k=0;k<4;k++){
                        g.lineTo(-17,-31);g.bezierCurveTo(-14,-48,14,-48,17,-31);g.lineTo(31,-31);g.rotate(pi/2)
                    }
                    g.closePath();g.fillStyle='hsl(9,30%,'+(62+rand()*9)+'%)';g.fill();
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
    ground(tile(pave(1),12,24),0,22,44,88,-.006);
    ground(tile(pave(0),1,10),6.4,.55,2.35,25.55,.003);
    ground(tile(pave(2),2,9),16.5,3,5,28,.004);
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
        for(let i=0;i<n;i++)box(i%2?plinth:white,x+dx*(i+.5),.061,z+dz*(i+.5),Math.hypot(dx,dz)+.002,.12,.125,-Math.atan2(dz,dx))
    };
    function bed(x,z,u,v,soil=false){
        const w=u-x,d=v-z;
        ground(soil?dirt:tile(turf.clone(),w/4,d/4),(x+u)/2,(z+v)/2,w,d,.064);
        curb(x,z,u,z);curb(u,z,u,v);curb(u,v,x,v);curb(x,v,x,z)
    }
    for(const [x,u] of [[-14.7,-5.95],[-3.55,5.24]])for(const [z,v] of [[-9.68,-1.06],[1.06,8.45]])bed(x,z,u,v);
    bed(-14.7,10.5,-5.95,16.3);bed(-14.7,18.6,-7.15,23.5);
    bed(-3.55,10.5,5.24,13.25);bed(7.56,9.74,12.85,13.25);
    for(const z of [26.2,34.95])bed(-15.1,z,-12.6,z+3.54);
    bed(-7.65,25.8,-5.68,38.97);
    bed(.4,29.2,4.65,38.43);
    bed(-4.75,36.37,-.93,38.43);bed(-4.75,28.96,-.93,31.6);
    curb(7.56,8.46,7.56,-7.6);
    for(const [x,z,w,d] of hedges)bed(x-w*.6,z-d*.5,x+w*.6,z+d*.5);
    const disc=new T.CircleGeometry(1,64);
    function roundBed(x,z,r,mat,n,y){
        add(disc,mat,x,y,z,r,r,1,-pi/2);
        for(let i=0;i<n;i++){
            const a=i*2*pi/n;
            box(i%2?white:plinth,x+r*Math.sin(a),.07,z+r*Math.cos(a),2*r*Math.tan(pi/n),.14,.14,a)
        }
    }
    roundBed(-4.75,0,1.67,tile(turf.clone(),1,1),24,.079);
    roundBed(0,20,6.05,tile(pave(1),3,3),76,.025);
    for(const [x,z] of palms)roundBed(x,z,.78,dirt,12,.075);
    // Grates cross the shallow channel at the break in the kerbs.
    for(let x of [3.05,8.23]){
        box(plinth,x,.013,8.97,1.09,.018,.33);
        for(let i=0;i<16;i++)box(iron,x-.51+.068*i,.03,8.97,.032,.016,.34)
    }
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
    ground(shade,12,0,10.8,26,.03);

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
        const x=i*3.2;
        box(cream,x,5.12,-13.49,3.2,10.24,.98);
        box(plinth,x,.19,-12.95,3.2,.38,.104);
        box(trim,x,5.07,-12.973,1.98,9.02,.125);
        box(cream,x,5.07,-12.886,1.57,8.63,.08);
        for(let y of [1.66,5.08,8.5])panes(x,y,-12.83,0,1.53,1.54);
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
        const x=X+k*.536;
        box(brown,x,1.535,-17.878,1.049,2.45,.085);
        box(wood,x,1.91,-17.82,.82,1.29,.05);
        box(glass[1],x,1.91,-17.785,.738,1.19,.026);
        box(wood,x,.818,-17.821,.82,.683,.045);
        box(brown,x,.818,-17.793,.74,.591,.033);
        post(grey,X+k*.118,1.385,-17.729,.032,.424);
        for(const l of [1.19,1.58])box(iron,X+k*.118,l,-17.765,.034,.03,.12)
    }
    face(sign('CLASSROOM   E-3','#0c4150',995),X,3.075,-17.925,2.36,.415);
    box(white,X,3.372,-16.6,.19,.058,1.05);
    box(light,X,3.332,-16.6,.156,.034,1.01);
    const navy=paint(0x1c3357);
    box(navy,-2.99,11.033,-13.09,15.02,1.37,.19);
    face(sign('S I M A D  U N I V E R S I T Y','#1b3968'),-2.99,11.04,-12.982,14.96,1.27);
    for(let x of [-11.8,12]){post(iron,x,12.3,-13.55,.042,4.6);post(black,x,10.69,-14,.95,1.17)}
    // The right-hand building has sun hoods, vent blocks and a service lane behind it.
    const vent=paint(0xffffff,tex(144,240,(g,w,h)=>{
        g.fillStyle='#ece9d9';g.fillRect(0,0,w,h);
        for(let j=0;j<8;j++)for(let i=0;i<4;i++){
            g.fillStyle='#afa692';g.fillRect(6+i*36,3+j*30,24,20);
            g.fillStyle='#3e414b';g.fillRect(7+i*36,8+j*30,22,12)
        }
    }));
    box(cream,11.72,3.85,.2,5.04,7.7,15.6);
    box(cream,19.65,4.74,-2.22,1.24,9.48,22.46);
    for(const [x,s,z,d] of [[9.2,-1,.2,15.6],[14.24,1,.2,15.6],[19.03,-1,-2.22,22.46]]){
        const a=s*pi/2;
        box(plinth,x,.21,z,.16,.42,d);
        box(sill,x,3.69,z,.35,.22,d);
        box(sill,x,7.72,z,.52,.20,d);
        for(let j=0;j<Math.floor(d/3);j++){
            const t=z-d/2+1.67+3.06*j;
            for(let y of [1.86,5.59]){
                if(j<2&&x<10&&y<3){
                    face(vent,x-.017,y,t,1.06,1.65,a);continue
                }
                panes(x,y,t,a,1.53,1.42);
                box(white,x+s*.25,y+.914,t,.76,.145,2.17);
                for(const side of [-1,1])box(sill,x+s*.14,y+.675,t+side*.927,.36,.392,.113)
            }
            if(x>10&&j%2===1){
                condenser(x+s*.26,3.085,t-.7,a);
                post(iron,x+s*.1,2.09,t-1.3,.044,2.14);
                box(iron,x+s*.11,3.12,t-1.19,.05,.041,.27)
            }
        }
    }
    for(const [z,a] of [[8,0],[-7.6,pi]]){
        box(plinth,11.72,.21,z,5.18,.42,.144);
        box(sill,11.72,3.69,z,5.42,.22,.35);
        box(sill,11.72,7.72,z,5.53,.20,.51);
        for(const x of [10.54,12.96])for(const y of [1.85,5.59])panes(x,y,z,a,1.34,1.42);
        for(const x of [9.28,14.16])box(sill,x,4.04,z,.22,7.24,.18)
    }
    box(grey,8.5,.086,.21,1.44,.17,15.6);
    const bin=paint(0xc27777);
    post(bin,8.56,.531,-7.11,.485,.73);
    post(brown,8.56,.902,-7.11,.543,.054);
    post(bin,8.56,.933,-7.11,.55,.042);
    // Two-level mosque portico, alternating green stair runners and a minaret.
    const arch=new T.Shape();
    arch.moveTo(-1.43,1.46);arch.lineTo(1.43,1.46);arch.lineTo(1.43,0);
    arch.absarc(0,0,1.43,0,pi,false);arch.lineTo(-1.43,1.46);
    const curve=new T.ExtrudeGeometry(arch,{depth:.32,curveSegments:10,bevelEnabled:false});
    box(soffit,-20.6,4.65,1.5,.45,9.3,29.3);
    for(let i=0;i<9;i++){
        const z=-11.2+i*3.18;
        for(const y of [0,4.18]){
            box(cream,-18.35,2.1+y,z-1.59,.39,4.2,.33);
            box(sill,-18.35,2.37+y,z-1.59,.54,.18,.50);
            add(curve,cream,-18.51,2.54+y,z,1,1,1,0,pi/2);
            box(brown,-20.29,y+1.7,z,.14,2.51,1.43);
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
    box(cream,-19.15,4.2,1.5,2.84,.21,28.7);
    box(cream,-19.15,8.8,1.5,2.9,.83,28.7);
    box(cream,-19.15,4.48,15.82,2.86,8.9,.34);
    box(cream,-18.12,1.56,15.65,2.26,3.12,.44);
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
    for(const [x,z,w,d] of hedges){
        for(let k=0;k<7;k++){
            const t=z+d*((k+.5)/7-.5);
            box(leafWall,x,.49,t,w,.82,d/7);
            for(let i=0;i<4;i++)add(plane,leaves[i%3],x+(i%2?.39:-.39),.65,t+rand()*.6-.3,.87,.74,1,.07,pi/2,.4)
        }
    }
    const globe=new T.SphereGeometry(.5,14,10);
    for(const [x,z] of globes){
        post(iron,x,.91,z,.077,1.82);post(iron,x,1.82,z,.18,.093);
        add(globe,white,x,2,z,.38,.38,.38)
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
    const niche=paint(0xe6bf90,tex(256,512,(g,w,h)=>{
        const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'#735e53');r.addColorStop(.26,'#e9c8a1');r.addColorStop(1,'#fff8e1');
        g.fillStyle=r;g.fillRect(0,0,w,h);grain(g,w,h,12)
    }));
    const drum=new T.CylinderGeometry(.5,.5,1,72);
    for(let j=0;j<5;j++){
        const d=8.6-j*.43;
        add(drum,j===4?sill:stonework,0,.089+j*.131,20,d,.133,d);
        if(j<4)add(drum,plinth,0,.15+j*.131,20,d+.02,.034,d+.02)
    }
    box(cream,0,2.09,20,4.25,2.86,.47);
    box(sill,0,3.53,20,4.41,.11,.59);
    box(plinth,0,2.99,20,4.3,.64,.56);
    for(const k of [-1,1]){
        box(trim,k*2.06,2.116,20,.26,2.94,.76);
        box(sill,k*2.06,3.61,20,.32,.112,.82);
        face(title,0,2.99,20+k*.285,3.84,.55,k===1?0:pi);
        box(sill,0,2.23,20+k*.254,.625,.695,.065);
        face(emblem,0,2.23,20+k*.29,.56,.56,k===1?0:pi);
        box(plinth,0,.688,20+k*1.875,.5,.013,3.17);
        box(plinth,k*2.7,.688,20,1.5,.013,.38);
        for(const s of [-1,1]){
            const x=1.18*s,z=20+k*.3;
            box(niche,x,1.59,z-k*.056,1.24,1.83,.025);
            for(const v of [-1,1])box(cream,x+v*.65,1.24,z,.11,1.13,.126);
            add(curve,cream,x,1.8,z-k*.056,.42,.48,.38,0,k===1?0:pi);
            box(sill,x,2.56,z,1.43,.1,.14)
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
            const u=x+c*k*.309,v=z-s*k*.309;
            box(brown,u+s*.074,y+1.16,v+c*.074,.603,2.32,.077,a);
            for(let j=0;j<3;j++)box(wood,u+s*.123,y+.41+j*.747,v+c*.123,.456,.59,.022,a);
            box(brass,x+c*k*.107+s*.17,y+1.2,z-s*k*.107+c*.17,.04,.34,.06,a)
        }
    }
    const lattice=paint(exterior.sill,tex(384,144,(g,w,h)=>{
        g.fillStyle='#fffaf6';g.fillRect(0,0,w,h);
        for(let j=0;j<3;j++)for(let i=0;i<8;i++){
            g.save();g.translate(i*48+24,j*48+24);g.rotate(pi/4);g.fillStyle='#453b39';g.fillRect(-13,-13,26,26);
            g.fillStyle='#957958';g.fillRect(-13,9,26,6);g.restore()
        }
    }));
    for(let i=0;i<9;i++){
        const z=11.5+3*i;
        box(cream,19.82,3.91,z,1.64,7.82,3);
        box(sunken,18.981,3.92,z,.02,7.77,3);
        for(const y of [.36,4]){
            box(soffit,18,3.565+y,z,2.52,.22,3);
            box(plinth,17.8,y-.18,z,3.24,.38,3);
            box(trim,16.32,y+3.56,z,.43,.19,3);
            box(cream,16.32,y+1.72,z-1.5,.43,3.49,.39);
            box(sill,16.32,y+2.04,z-1.5,.51,.115,.48);
            if(i===4&&y<1){doorPanel(18.93,z,y,-pi/2);continue}
            if(i%3)panes(19,1.63+y,z,-pi/2,1.4,1.65);else doorPanel(18.93,z,y,-pi/2);
            box(lattice,16.32,y+.506,z,.219,.90,2.7);
            box(sill,16.32,y+1,z,.381,.107,2.72);
            add(curve,cream,16.51,y+2.07,z,.922,.97,1.21,0,-pi/2)
        }
    }
    for(const z of [10,37])box(cream,17.62,3.9,z,3.04,7.8,.32);
    roof(18.9,7.89,23.5,28,6.7,1.54,pi/2);
    roof(11.72,7.92,.2,16.12,5.52,1.23,pi/2);
    box(cream,19.65,4.74,9.56,1.24,9.48,1.24);
    for(let i=0;i<3;i++)box(sill,15.98+i*.29,.06+i*.12,23.5,.32,.12,2.86);
    box(plinth,15.9,3.81,23.5,1.48,.15,3.46);
    for(const z of [22,25])box(sill,15.79,2,z,.21,3.5,.22);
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
    for(let i=0;i<17;i++)box(cream,-18.19,9.38,15-i*1.7,.62,.54,.49);
    // Garden hall and the open passage from the parking area.
    box(cream,5,3.73,44,20,7.46,8);
    roof(5,7.46,44,21.02,9,1.93);
    for(const k of [-1,1]){
        const z=44+k*4,a=k<0?pi:0;
        box(plinth,5,.234,z,20,.468,.14);
        box(trim,5,3.73,z,20,.19,.24);
        for(let i=-3;i<=3;i++){
            const x=5+i*2.8;
            if(i===0)doorPanel(x,z+k*.08,.0,a);
            else panes(x,1.92,z,a,1.54,1.5);
            panes(x,5.51,z,a,1.54,1.5);
            for(const y of [2.79,6.4])box(sill,x,y,z+k*.15,1.93,.126,.52)
        }
        for(const x of [-4.8,14.8])box(trim,x,3.86,z,.38,7.09,.18);
        box(pine,5,3.01,z+k*.59,3.72,.154,1.62)
    }
    for(const s of [-1,1])for(const z of [42,46])for(const y of [1.92,5.51])panes(5+10*s,y,z,s*pi/2,1.72,1.65);
    // Rear court, accountancy entrance and gate. The passages remain outdoors.
    box(cream,17.42,5.14,56.86,4.84,10.28,11.72);
    box(plinth,15,.19,56.86,.18,.38,11.72);
    for(let i=-1;i<=1;i++){
        const z=56.8+i*3.65;
        box(trim,15,5.04,z,.14,9.41,2.14);
        for(const y of [1.82,5.21,8.64])if(i||y>2)panes(14.92,y,z,-pi/2,1.82,1.65);
    }
    doorPanel(14.88,56.8,0,-pi/2);
    box(sill,14.3,3.23,56.8,2,.22,10.92);
    box(cream,13.34,3.41,56.8,.21,.92,10.92);
    face(lettering('FACULTY OF ACCOUNTANCY','#0e5445','#f6e3b6'),13.22,3.41,56.8,10.76,.88,-pi/2);
    for(let i=-5;i<=5;i++)box(iron,13.3,4.22,56.8+i,.043,.86,.056);
    for(let j=0;j<4;j++)box(iron,13.3,3.98+j*.22,56.8,.053,.046,10.74);
    box(cream,1,1.87,63,37,3.74,2);
    box(plinth,1,.17,62,37,.34,.15);
    roof(1,3.8,63.6,38,4.25);
    for(let j=0;j<10;j++){
        const x=-15+3.27*j;
        if(j%3===2)doorPanel(x,61.9,0,pi);else panes(x,1.77,62,pi,1.38,1.28);
        box(iron,x,1.72,60.3,.094,3.44,.094)
    }
    box(pine,0,3.48,61.2,34,.133,2.36);
    for(const [x,z,d] of [[-17.28,39,47],[19.25,44,16]]){
        box(cream,x,1.64,z,.4,3.28,d);
        box(trim,x,.2,z,.48,.4,d);
        for(let i=0;i<d/3;i++){
            const t=z-d/2+i*3;
            box(trim,x,1.8,t,.52,3.6,.27);
            add(drum,cream,x,3.19,t+1.5,.98,.33,2.99,0,0,pi/2)
        }
    }
    // Vehicle gate and square water tower.
    for(const z of [40.6,46.4]){
        box(trim,-16.45,2.29,z,1.32,4.58,.63);
        box(sill,-16.45,4.64,z,1.54,.18,.86)
    }
    for(let j=0;j<26;j++)box(j%2?brown:wood,-16.87,1.82,40.75+j*.22,.14,3.64,.211);
    for(const x of [-14,-9.6])for(const z of [58,59.6])box(cream,x,4.32,z,.44,8.64,.44);
    box(trim,-11.8,8.69,58.8,5.27,1.92,3.22);
    box(sill,-11.8,9.73,58.8,5.58,.174,3.47);

    // Cobalt sun shades and circular outdoor study tables.
    const canopy=paint(0x3d58bd),edge=paint(0x263789);
    for(const [x,z,w,d] of shelters){
        const a=Math.atan(1.65/w);
        for(const s of [-1,1]){
            for(const t of [-1,1])post(iron,x+s*w/2,1.33,z+t*d/2,.069,2.66);
            add(cube,canopy,x+s*(w/4+.05),3.05,z,w/2/Math.cos(a)+.22,.056,d+.42,0,0,-s*a);
            box(edge,x+s*(w/2+.18),2.52,z,.056,.21,d+.42);
            box(iron,x,2.58,z+s*d/2,w,.065,.065)
        }
        box(edge,x,3.467,z,.114,.09,d+.47);
        ground(shade,x+.81,z-.67,w*1.76,d*1.74,.042)
    }
    for(const [x,z] of tables){
        post(iron,x,.391,z,.16,.75);
        post(iron,x,.051,z,.48,.095);
        post(wood,x,.789,z,1.31,.085);
        post(sill,x,.837,z,1.29,.036);
        for(let j=0;j<4;j++){
            const a=j*pi/2+.26,dx=Math.sin(a),dz=Math.cos(a);
            const u=x+dx*.964,v=z+dz*.964;
            box(wood,u,.463,v,.61,.079,.425,a);
            box(iron,u,.227,v,.082,.46,.082,a);
            box(iron,u,.058,v,.362,.055,.32,a);
            for(const k of [-1,1])box(iron,u+dx*.19+dz*k*.246,.693,v+dz*.19-dx*k*.246,.038,.463,.052,a);
            for(const y of [.77,.907])box(wood,u+dx*.19,y,v+dz*.19,.61,.096,.044,a)
        }
        ground(shade,x,z,3.6,3.6,.039)
    }
    const tyre=paint(0x17191d),alloy=paint(0xafb2b7),windshield=paint(0x1b3248);
    windshield.metalness=.35;windshield.roughness=.2;
    const cab=new T.BoxGeometry(),cp=cab.attributes.position;
    for(let i=0;i<cp.count;i++)if(cp.getY(i)>0)cp.setXYZ(i,.85*cp.getX(i),.5,.69*cp.getZ(i));
    cab.computeVertexNormals();
    for(const [x,z,color] of cars){
        const enamel=paint(color);enamel.metalness=.23;enamel.roughness=.33;
        ground(shade,x,z,3.65,6.2,.035);
        box(tyre,x,.397,z,1.87,.266,4.47);
        add(cab,enamel,x,.749,z,1.94,.625,4.64);
        add(cab,windshield,x,1.252,z+.22,1.72,.64,3.037);
        for(const s of [-1,1]){
            add(cube,enamel,x+s*.79,1.272,z-.998,.083,.794,.074,.62,0,s*.13);
            add(cube,enamel,x+s*.79,1.272,z+1.44,.12,.76,.125,-.61,0,s*.13);
            box(alloy,x+s*.867,1.042,z+.22,.032,.035,2.91);
            box(iron,x+s*.9,.865,z+.26,.04,.046,.226);
            box(alloy,x+s*.55,.5,z-2.232,.373,.047,.054)
        }
        box(sill,x,.588,z-2.265,.446,.147,.038);
        for(let j=0;j<4;j++)box(iron,x,.694+j*.047,z-2.237,.809,.022,.026);
        box(enamel,x,1.569,z+.22,1.49,.089,2.18);
        box(tyre,x,.663,z-2.173,.92,.32,.094);
        for(const s of [-1,1]){
            box(enamel,x+s*.813,1.312,z+.09,.115,.62,.121);
            box(enamel,x+s*.982,1.139,z-.867,.269,.136,.207);
            box(light,x+s*.679,.76,z-2.153,.394,.157,.142);
            box(brown,x+s*.674,.777,z+2.141,.445,.186,.158);
            for(const t of [-1,1]){
                add(cylinder,tyre,x+s*.879,.383,z+t*1.484,.747,.25,.747,0,0,pi/2);
                add(cylinder,alloy,x+s*1.012,.383,z+t*1.484,.451,.041,.451,0,0,pi/2);
                add(cylinder,iron,x+s*1.04,.383,z+t*1.484,.21,.04,.21,0,0,pi/2)
            }
        }
    }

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
        const obj=new T.InstancedMesh(geo,m,items.length);
        items.forEach((t,i)=>obj.setMatrixAt(i,t));obj.castShadow=!m.isMeshBasicMaterial||!!m.alphaTest;
        obj.receiveShadow=!m.isMeshBasicMaterial;obj.userData.sky=m===sky;root.add(obj)
    }
    return {paint(){},door:{target:0,angle:0,pivot:new T.Group()}}
}
