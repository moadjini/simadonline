function buildE3(T,scene,cpu=false){
    const art=classroomArt(T);
    const {wood,stone,plaster,ceiling,rand,clock,ao,edge,text,map}=art;
    const pi=Math.PI,h=pi/2;
    const pbr=(color,map=null,roughness=.75,metalness=0)=>new T.MeshStandardMaterial({color,map,roughness,metalness});
    const flat=(color,map=null)=>new T.MeshBasicMaterial({color,map});
    const wall=pbr(0xfffefc,plaster),trim=pbr(0xfefdf8),dark=pbr(0x152a39,null,.47,.22),teal=pbr(0x096575),gold=pbr(0xe2ac57),
        oak=pbr(0xffecd0,wood,.46),walnut=pbr(0xa77453,wood,.52),alum=pbr(0xb6c0c3,null,.35,.4),light=flat(0xfffef2),
        blue=pbr(0x1b5497),red=pbr(0xb54326);
    const grain=map(512,256,(g,w,h)=>{
        g.fillStyle='#fffbf4';g.fillRect(0,0,w,h);
        for(let i=0;i<900;i++){
            const y=rand()*h;
            g.strokeStyle=i%2?'#b7a48913':'#ffffff77';g.lineWidth=rand()*1.25;
            g.beginPath();g.moveTo(0,y);g.bezierCurveTo(170,y+rand()*7-3,300,y+rand()*6-3,w,y);g.stroke()
        }
    });
    const ivory=pbr(0xe7d8b4,null,.54),birch=pbr(0xf4e5c3,grain,.41),steel=pbr(0xdbdfe0,null,.44,.16);
    const cube=new T.BoxGeometry(),quad=new T.PlaneGeometry(),tube=new T.CylinderGeometry(.5,.5,1,cpu?6:12),
        ball=new T.SphereGeometry(.5,cpu?6:12,cpu?4:8);
    const batches=new Map(),tmp=new T.Object3D();
    let elevation=0;
    function piece(geo,mat,x,y,z,w,l,d,rx=0,ry=0,rz=0,cast=true){
        const key=[geo.id,mat.id,cast].join('/');
        if(!batches.has(key))batches.set(key,{geo,mat,cast,items:[]});
        tmp.position.set(x,y-elevation,z);tmp.scale.set(w,l,d);tmp.rotation.set(rx,ry,rz);tmp.updateMatrix();
        batches.get(key).items.push(tmp.matrix.clone())
    }
    const box=(...v)=>piece(cube,...v);
    const face=(m,x,y,z,w,l,ry=0,rx=0)=>piece(quad,m,x,y,z,w,l,1,rx,ry,0,false);
    const rod=(m,x,y,z,r,l,rx=0,rz=0)=>piece(tube,m,x,y,z,r,l,r,rx,0,rz);
    function mesh(geo,m,x,y,z,parent=scene){
        const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj
    }
    const shadows=[.29,.61,.89].map(opacity=>new T.MeshBasicMaterial({map:ao,transparent:true,opacity,depthWrite:false}));
    const shade=(x,z,w,d,i=1,y=.005)=>face(shadows[i],x,y,z,w,d,0,-h);
    const seam=new T.MeshBasicMaterial({map:edge,transparent:true,depthWrite:false});
    face(pbr(0xffffff,stone,.47),0,0,.9,9.6,12.8,0,-h);
    face(pbr(0xffffff,ceiling),0,3.56,.9,9.6,12.8,0,h);
    box(wall,0,1.78,-5.6,10,3.56,.2);
    box(wall,4.9,1.78,.9,.2,3.56,12.8);
    box(wall,-4.9,1.78,6.4,.2,3.56,1.8);
    for(const [x,w] of [[-1,7.6],[4.61,.38]]){
        box(wall,x,1.78,5.6,w,3.56,.2);
        box(dark,x,.06,5.46,w,.12,.05)
    }
    box(wall,3.61,3.01,5.6,1.62,1.10,.2);
    box(wall,0,1.78,7.4,9.8,3.56,.2);box(ivory,0,.57,7.28,9.8,1.15,.06);
    box(gold,0,1.18,7.24,9.8,.045,.04);
    for(const s of [-1,1]){
        box(dark,s*4.765,.066,0,.08,.13,11);box(trim,s*4.746,3.49,0,.112,.14,11);
        face(seam,s*4.713,.28,0,11,.56,-s*h);face(seam,s*4.53,.002,0,11,.54,s*h,-h);
        box(trim,0,3.49,5.45*s,9.6,.14,.14);face(seam,0,.003,5.22*s,9.6,.51,s>0?0:pi,-h)
    }
    box(wall,-4.91,.425,0,.24,.85,11.2);box(wall,-4.91,3.36,0,.24,.4,11.2);
    for(let z of [-5.43,-2.715,0,2.715,5.43]){
        box(wall,-4.86,1.8,z,.41,3.55,.28);box(trim,-4.65,1.81,z,.05,3.38,.3)
    }
    for(let z of [-4.0725,-1.3575,1.3575,4.0725]){
        box(trim,-4.79,.855,z,.53,.082,2.46);box(dark,-4.87,.941,z,.135,.079,2.44);
        for(let dz of [-1.205,0,1.205])box(dark,-4.86,2.03,z+dz,.095,2.26,.055);
        for(let y of [2.49,3.14])box(dark,-4.86,y,z,.09,.063,2.45);
        box(trim,-4.68,3.153,z,.23,.13,2.47);
        for(let j=0;j<7;j++)box(trim,-4.67,3.05-.075*j,z,.127,.019,2.415,0,0,.24);
        box(alum,-4.79,1.39,z+.05,.085,.16,.03)
    }
    // Courtyard elevation, split windows and the garden paths in the campus video.
    elevation=destination.floor*3.08;
    const exterior=teachingBlockColors;
    const stucco=flat(exterior.cream),salmon=flat(exterior.salmon),ledge=flat(exterior.sill);
    const glass=flat(0x35618c),recess=flat(0x495162),snow=flat(0xfffcf9);
    box(flat(0x7f9f51),-16,-.18,0,25,.3,65);
    const brick=flat(0xe1c3aa);
    for(let x of [-6.4,-17.9])box(brick,x,-.02,0,2,.025,50);
    box(brick,-12,-.02,-2,12,.03,1.85);
    for(let i=0;i<50;i++){
        const a=i*pi/25;
        box(i%2?snow:recess,-11+Math.cos(a)*2.02,.05,-2+Math.sin(a)*2.02,.261,.19,.116,0,-a+h)
    }
    box(stucco,-20,4.59,0,1,9.3,50);
    box(flat(exterior.base),-19.43,.17,0,.18,.34,50);
    // The salmon edging runs all three storeys around each stack of windows.
    for(let i=-9;i<=9;i++){
        const center=i*2.58+1.29;
        for(const side of [-1,1])box(salmon,-19.45,4.64,center+side*.88,.14,8.22,.154);
        for(const y of [.58,8.70])box(salmon,-19.45,y,center,.14,.105,1.61);
    }
    for(let y of [0,3.08,6.16]){
        for(let i=-9;i<=9;i++){
            const z=i*2.58;
            const door=i===-1&&y===0;
            box(ledge,-19.438,y+(door?1.26:1.58),z+1.29,.15,door?2.53:1.76,1.63);
            box(recess,-19.33,y+(door?1.25:1.53),z+1.29,.12,door?2.5:1.59,1.49);
            for(let k of [-.348,.348])box(door?recess:glass,-19.247,y+1.56,z+1.29+k,.072,1.386,.65);
            box(snow,-19.18,y+1.54,z+1.29,.075,1.518,.052);
            box(ledge,-19.19,y+2.451,z+1.29,.285,.128,1.82);
            if(i%5===0){
                box(salmon,-18.92,y+.16,z+1.29,1.4,.24,2.88);
                for(let j=0;j<12;j++)box(recess,-18.33,y+.71,z+j*.23,.034,.88,.025);
                box(recess,-18.33,y+1.15,z+1.29,.065,.065,2.82)
            }
        }
    }
    const uni=map(1536,145,(g,w,l)=>{
        g.fillStyle='#202630';g.fillRect(0,0,w,l);g.textAlign='center';
        text(g,'S I M A D   U N I V E R S I T Y',w/2,109,'bold 96px Arial','white',1460)
    });
    face(flat(0xffffff,uni),-19.1,9,-.32,11,1.04,h);
    const leaf=new T.IcosahedronGeometry(.5,0);
    const greens=[0x456937,0x719343,0x92ad54,0x32552e].map(c=>pbr(c)),trunk=pbr(0x88735a);
    for(let [x,z,y] of [[-10,-6.5,3.5],[-14,2.4,4.2],[-10,6.9,3.8],[-13,12,4],[-12,-13,4]]){
        rod(trunk,x,y*.5,z,.265,y);rod(trim,x,.47,z,.282,.94);
        for(let j=0;j<(cpu?7:16);j++){
            let a=j*2.4,dx=Math.cos(a),dz=Math.sin(a);
            for(let k=0;k<12;k++){
                const t=rand(),len=2.6*t;
                piece(leaf,greens[j%4],x+dx*len,y+rand()*1.5-t*t,z+dz*len,1.06,.55+rand(),1.11,a,-a,t,false)
            }
        }
        for(let j=0;j<35;j++)piece(leaf,greens[j%4],x+rand()*3-1,.13+rand()*.27,z+rand()*5-2,.35+rand()*.5,.54,.52,0,j,0,false)
    }
    elevation=0;
    // A direct-view 16:9 display. The image is unlit so ambient light and
    // window shadows never wash out a slide. Only the surround receives light.
    const graphite=pbr(0x202932,null,.34,.48),lip=pbr(0x535d68,null,.28,.58);
    const displayWidth=4.96,displayHeight=displayWidth*9/16,displayY=1.84;
    box(walnut,0,1.77,-5.456,5.67,3.54,.10);
    for(let i=-34;i<=34;i++)box(oak,i*.081,1.77,-5.373,.055,3.54,.07);
    box(graphite,0,displayY,-5.30,3.68,1.57,.09);
    piece(rounded(5.085,2.948,.088,.057),lip,0,displayY-.016,-5.246,1,1,1,h);
    piece(rounded(5.068,2.931,.029,.047),graphite,0,displayY-.016,-5.195,1,1,1,h);
    box(flat(0x060b11),0,displayY,-5.173,5.004,2.834,.014);
    const screen=mesh(new T.PlaneGeometry(displayWidth,displayHeight),flat(0xffffff),0,displayY,-5.163);
    screen.name=destination.code+' digital screen';
    screen.material.toneMapped=false;
    screen.renderOrder=2;
    // Recessed lower speaker grille and a small power indicator.
    const grille=flat(0x10171c);
    for(const k of [-1,1])for(let j=0;j<3;j++)box(grille,k*1.53,.381+j*.012,-5.178,1.47,.006,.005);
    rod(flat(0x66f7ad),2.41,.394,-5.173,.022,.012,h);
    const badge=map(384,64,(g,w,h)=>{
        g.fillStyle='#1b222a';g.fillRect(0,0,w,h);g.textAlign='center';
        text(g,'S I M A D',w/2,52,'bold 56px Arial','#cad1d9',w-10)
    });
    face(flat(0xffffff,badge),0,.391,-5.175,.297,.048);
    function paint(message,image){
        screen.material.map?.dispose();
        const texture=art.presentation(message,image);
        texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
        screen.material.map=texture;screen.material.needsUpdate=true
    }
    paint('Classroom '+destination.code);
    rod(dark,3.31,2.994,-5.413,.532,.105,h);mesh(new T.CircleGeometry(.235,48),flat(0xffffff,clock),3.31,2.994,-5.358);
    function sign(words,w=512){
        return flat(0xffffff,map(w,160,(g,w,l)=>{
            g.fillStyle='#103957';g.fillRect(0,0,w,l);g.fillStyle='#fcbd58';g.fillRect(0,l-10,w,10);
            g.textAlign='center';text(g,words,w/2,l*.68,'bold 81px Arial','white',w*.91)
        }))
    }
    face(sign(destination.code,278),-3.32,2.964,-5.46,.75,.43);
    rod(alum,-4.11,1.37,-4.937,.033,2.73);rod(dark,-4.11,.045,-4.937,.36,.087);
    piece(ball,gold,-4.11,2.76,-4.937,.091,.091,.091);
    const flag=map(640,400,(g,w,l)=>{
        g.fillStyle='#418fde';g.fillRect(0,0,w,l);g.fillStyle='white';g.beginPath();
        for(let i=0;i<10;i++){const a=pi*i/5-h,r=i%2?39:102;g.lineTo(320+Math.cos(a)*r,200+Math.sin(a)*r)}
        g.fill()
    });
    const cloth=new T.PlaneGeometry(1.07,.69,32,6),pos=cloth.attributes.position;
    for(let i=0;i<pos.count;i++){let u=pos.getX(i)+.535;pos.setZ(i,.057*Math.sin(12*u));pos.setY(i,pos.getY(i)-u*.136)}
    cloth.computeVertexNormals();const fm=pbr(0xffffff,flag);fm.side=T.DoubleSide;
    mesh(cloth,fm,-3.57,2.29,-4.93).rotation.y=-.19;
    for(let x of [2.856,4.384])box(walnut,x,1.223,5.58,.119,2.446,.31);
    box(walnut,3.62,2.44,5.58,1.65,.12,.31);box(alum,3.62,.013,5.596,1.43,.021,.3);
    face(sign(destination.code,260),3.62,2.86,5.47,.74,.45,pi);
    face(sign('SIMAD    /    '+destination.code,640),3.62,2.84,5.73,1.6,.4);
    face(sign('SIMAD UNIVERSITY',800),3.6,1.82,7.255,2.67,.53,pi);
    const pivot=new T.Group();pivot.position.set(4.32,0,5.61);scene.add(pivot);
    function panel(m,x,y,z,w,l,d){
        const o=mesh(cube,m,x,y,z,pivot);o.scale.set(w,l,d);o.castShadow=true
    }
    panel(walnut,-.7,1.2,0,1.4,2.36,.078);
    for(const s of [-1,1]){
        for(let y of [.58,1.78])panel(oak,-.7,y,s*.046,1.11,.86,.021);
        panel(dark,-1.24,1.08,.069*s,.087,.29,.059);panel(alum,-1.17,1.13,.125*s,.22,.036,.048)
    }
    const door={angle:0,target:0,pivot};
    // White-framed clerestories on the corridor side.
    const pane=pbr(0xa1b0bb,null,.23,.15);
    for(const z of [-3.25,0,3.25]){
        box(alum,4.779,2.32,z,.045,.985,1.93);
        box(trim,4.74,2.32,z,.077,.96,1.89);
        for(const dir of [-1,1]){
            const t=z+.437*dir;
            box(steel,4.69,2.32,t,.058,.796,.875);
            box(pane,4.655,2.32,t,.023,.733,.798);
            box(steel,4.637,2.32,t-dir*.377,.021,.115,.019)
        }
        box(trim,4.68,1.852,z,.21,.061,1.92)
    }
    box(trim,-1.41,3.02,5.31,1.61,.44,.28);box(dark,-1.41,2.9,5.165,1.43,.115,.025);
    for(let i=0;i<3;i++)box(alum,-1.41,2.865+i*.033,5.146,1.41,.012,.04);
    for(let x of [-2.45,1.12]){
        box(walnut,x,1.99,5.397,2.52,1.24,.11);box(dark,x,1.99,5.326,2.42,1.14,.04);
        for(let i=0;i<5;i++){
            const page=map(160,220,(g,w,l)=>{
                g.fillStyle=['#fff5d9','#e0f4ee','#f5faff'][i%3];g.fillRect(0,0,w,l);
                text(g,['CLASSES','SIMAD','SEMINAR','CALENDAR','EVENTS'][i],12,33,'bold 21px Arial');
                for(let j=0;j<14;j++){g.fillStyle='#597581aa';g.fillRect(14,50+j*11,73+rand()*60,3)}
            });
            face(pbr(0xffffff,page),x+(i-2)*.458,1.99+rand()*.22-.1,5.298,.372,.54,pi)
        }
    }
    // Twin fluorescent fittings and green caged fans from the classroom photo.
    for(let x of [-3.28,0,3.28])for(let z of [-3.5,.08,3.65]){
        if(!x&&z===.08)continue;
        box(steel,x,3.53,z,.294,.055,1.29);
        for(const side of [-1,1]){
            box(trim,x,3.489,z+side*.618,.296,.105,.062);
            rod(light,x+side*.079,3.458,z,.064,1.2,h)
        }
    }
    const jade=pbr(0x15977c),guard=pbr(0xa7b6b6,null,.4,.2);
    const ring=new T.TorusGeometry(.363,.008,cpu?3:5,cpu?16:40);
    for(const x of [-1.69,1.69])for(const z of [-3.4,.12,3.43]){
        rod(trim,x,3.5,z,.18,.12);rod(steel,x,3.342,z,.066,.314);
        rod(alum,x,3.198,z,.17,.16);
        for(let i=0;i<3;i++){
            const a=i*2*pi/3+z;
            piece(ball,jade,x+.193*Math.cos(a),3.11,z+.193*Math.sin(a),.307,.048,.135,.34,-a)
        }
        rod(jade,x,3.084,z,.125,.094);rod(trim,x,3.026,z,.083,.029);
        for(let i=1;i<6;i++)piece(ring,guard,x,3.004+.002*i*i,z,.2*i,1,.2*i,h);
        piece(ring,guard,x,3.168,z,1,1,1,h);
        for(let i=0;i<10;i++){
            let a=i*pi/10;
            piece(tube,guard,x,3.037,z,.007,.725,.007,0,a,h);
            for(let j of [-1,1])rod(guard,x+j*.361*Math.cos(a),3.1,z+j*.361*Math.sin(a),.008,.135)
        }
    }
    function rounded(w,d,l,r){
        const s=new T.Shape(),x=w/2,y=d/2;
        s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);
        s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);
        s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);
        const geo=new T.ExtrudeGeometry(s,{depth:l,bevelEnabled:true,bevelSize:.005,bevelThickness:.005,bevelSegments:cpu?1:2,curveSegments:cpu?2:4});
        geo.translate(0,0,-l/2);geo.rotateX(-h);
        const uv=geo.attributes.uv,xyz=geo.attributes.position;
        for(let i=0;i<uv.count;i++)uv.setXY(i,.5+xyz.getX(i)/w,.5+xyz.getZ(i)/d);
        return geo
    }
    const top=rounded(1.316,.61,.034,.041),seat=rounded(.458,.443,.041,.076),back=rounded(.465,.307,.037,.06);
    for(const geo of [seat,back]){
        const a=geo.attributes.position;
        for(let i=0;i<a.count;i++){
            const x=a.getX(i),z=a.getZ(i);
            a.setY(i,a.getY(i)+(geo===back?-.93:.44)*x*x+(geo===back?.04:-.016)*Math.cos(10*z))
        }
        geo.computeVertexNormals()
    }
    function chair(x,z){
        shade(x,z,.99,.94);shade(x,z,.68,.63,0);
        piece(seat,ivory,x,.462,z,1,1,1);piece(back,ivory,x,.774,z+.217,1,1,1,h-.145);
        for(let dx of [-.177,.177]){
            rod(alum,x+dx,.548,z+.169,.025,.36,.127);
            for(let dir of [-1,1]){
                rod(steel,x+dx,.232,z+.179*dir,.031,.44,-.127*dir);
                rod(dark,x+dx,.022,z+.206*dir,.042,.044);shade(x+dx,z+.205*dir,.163,.14,2)
            }
            rod(steel,x+dx,.418,z,.033,.399,h);
            for(let dy of [-.067,.069])piece(ball,alum,x+dx,.767+dy,z+.238+dy*.15,.019,.019,.018)
        }
        rod(steel,x,.414,z+.11,.033,.38,0,h)
    }
    function notebook(x,y,z,m){
        box(m,x,y+.011,z,.227,.014,.305,0,-.16);box(trim,x,y+.026,z,.219,.021,.295,0,-.16);
        box(m,x,y+.04,z,.227,.006,.305,0,-.16);box(trim,x,y+.044,z-.043,.125,.002,.053,0,-.16);
        box(dark,x-.092,y+.045,z-.014,.009,.004,.299,0,-.16);box(blue,x+.18,y+.006,z,.012,.012,.167,0,.205);
        shade(x,z,.47,.51,1,y+.002)
    }
    function bottle(x,y,z){
        rod(blue,x,y+.122,z,.078,.237);rod(alum,x,y+.24,z,.081,.025);rod(dark,x,y+.267,z,.06,.036);shade(x,z,.165,.142,1,y+.001)
    }
    for(const [i,{x,z}] of desks.entries()){
        shade(x,z,2.4,1.53,0);shade(x,z,1.82,.89,0);
        piece(top,birch,x,.752,z,1,1,1);box(ivory,x,.718,z,1.295,.021,.587);
        box(steel,x,.684,z-.215,1.193,.071,.044);box(ivory,x,.491,z-.219,1.151,.302,.026);
        for(let dx of [-.58,.58]){
            box(steel,x+dx,.678,z,.045,.062,.54);
            for(let dz of [-.225,.225]){
                box(steel,x+dx,.351,z+dz,.039,.69,.039);box(alum,x+dx,.035,z+dz,.047,.044,.047);
                box(dark,x+dx,.01,z+dz,.05,.02,.05);shade(x+dx,z+dz,.23,.21,2)
            }
            box(steel,x+dx,.168,z,.028,.028,.46);
            for(let y of [.49,.6])piece(ball,alum,x+dx*.928,y,z-.239,.018,.018,.02)
        }
        box(steel,x,.56,z+.136,1.13,.021,.018);
        for(let dx=-.54;dx<.56;dx+=.06)box(steel,x+dx,.61,z+.136,.009,.098,.009);
        for(let dx=-.54;dx<.56;dx+=.06)box(steel,x+dx,.562,z-.042,.009,.009,.363);
        chair(x,z+.62);
        if([1,3,4,6,8,9,11].includes(i))notebook(x-.268,.774,z,[teal,dark,red][i%3]);
        if([0,5,10].includes(i))bottle(x+.48,.774,z-.131)
    }
    // Swivelling lecturer chair facing the students, behind the existing desk.
    shade(-2.91,-4.705,.98,.91);
    piece(seat,dark,-2.91,.461,-4.705,1.12,1.65,1.08);
    piece(back,teal,-2.91,.812,-4.947,1.06,1.8,1.98,-h+.1);
    rod(alum,-2.91,.24,-4.705,.085,.42);
    for(let i=0;i<5;i++){
        const a=i*pi*.4;
        box(dark,-2.91+.14*Math.cos(a),.098,-4.705+.14*Math.sin(a),.31,.044,.047,-a);
        piece(ball,dark,-2.91+.28*Math.cos(a),.05,-4.705+.28*Math.sin(a),.07,.089,.085)
    }
    for(let x of [-3.15,-2.67]){
        rod(alum,x,.53,-4.7,.029,.25);box(dark,x,.66,-4.7,.055,.05,.33)
    }
    const tx=-2.92,tz=-3.91;shade(tx,tz,2.88,1.61,2);
    box(walnut,tx,.403,tz,1.85,.775,.758);box(oak,tx,.815,tz,1.952,.067,.84);
    box(dark,tx,.449,tz+.391,1.66,.583,.035);box(gold,tx,.192,tz+.414,1.655,.022,.024);
    face(sign('SIMAD UNIVERSITY',720),tx,.465,tz+.413,1.219,.267);
    box(dark,tx,.067,tz,1.86,.119,.769);
    box(alum,tx,.865,tz,.42,.026,.31);box(dark,tx,1.009,tz+.147,.417,.276,.023,.213);
    box(alum,tx,1.016,tz+.163,.058,.044,.008,.213);notebook(tx+.554,.85,tz,teal);bottle(tx-.68,.85,tz);
    for(const {geo,mat,cast,items} of batches.values()){
        const obj=new T.InstancedMesh(geo,mat,items.length);
        items.forEach((m,i)=>obj.setMatrixAt(i,m));obj.castShadow=cast&&!mat.isMeshBasicMaterial;
        obj.receiveShadow=!mat.isMeshBasicMaterial;scene.add(obj)
    }
    return {door,paint}
}





