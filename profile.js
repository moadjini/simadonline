// A session-scoped portrait is carried on the enrolled participant's private topic.
const styles=['campus','hood','scarf'],appearances=new Map();
const avatarGender=g=>['male','female'].includes(g)?g:'neutral';
let signedCampus=false,savedPortrait='';
let currentLook={gender:'neutral',style:'campus',skin:'#74412e',face:''},localFace='',draft='',source,preview;
function ownLook(){return {...currentLook}}
function rosterModels(){
    const models=online.filter(p=>p.user_id!==profile.id&&!!p.inside!==inCourtyard).map(p=>({...p,seat:p.presenting?12:p.seat,...appearances.get(p.user_id)}));
    if(danceMode)models.push({user_id:'local-dancer',name:profile.display_name,local:true,dance:danceMode,...ownLook(),face:localFace,color:$('shirt').dataset.saved});
    return models
}
function receiveLook(id,p){
    if(id===profile.id||!online.some(x=>x.user_id===id)||!styles.includes(p?.style)||!/^#[a-f0-9]{6}$/i.test(p.skin))return;
    const face=typeof p.face==='string'&&p.face.length<45000&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(p.face)?p.face:'';
    appearances.set(id,{gender:avatarGender(p.gender),style:p.style,skin:p.skin,face});room?.sync(rosterModels())
}
function loadAppearance(){
    try{
        const prefs=JSON.parse(localStorage.getItem('e3-model-'+profile.id));
        if(prefs){
            currentLook.gender=avatarGender(prefs.gender);currentLook.style=prefs.style;currentLook.skin=prefs.skin;
            if(guest){profile.display_name=prefs.name;$('shirt').value=prefs.color}
        }
    }catch{}
    if(guest)guestIdentity()
}
function guestIdentity(){
    $('status').textContent='Solo tour';
    $('roster').textContent=profile.display_name+' · You · Private tour'
}
function drawAvatar(){
    if(!preview)return;
    const {actors,draw,scene}=preview;
    actors.sync([{user_id:'self',name:$('nickname').value.trim()||'You',color:$('shirt').value,
        gender:$('gender').value,style:$('styleChoice').value,skin:$('skin').value,face:draft}]);
    const body=scene.children.find(x=>x.isGroup);
    body.position.set(0,0,0);body.rotation.y=Number($('turn').value)*Math.PI/180;
    body.children.find(x=>x.isSprite).visible=false;
    draw()
}
function openEditor(){
    openPanel('profileEditor');
    $('gender').value=currentLook.gender;
    $('rememberPortrait').checked=!!savedPortrait;
    $('nickname').value=profile.display_name||'';$('styleChoice').value=currentLook.style;$('skin').value=currentLook.skin;
    $('turn').value=0;$('portrait').value='';$('shareFace').checked=!!currentLook.face;
    $('privacy').textContent=live?(signedCampus?'Your nickname, avatar gender and outfit sync across devices. Sharing your photo is optional each visit.':'Your nickname, avatar gender and outfit are visible on campus and saved on this device. Sign in to sync across devices.'):guest?'Private tour. Your name and colors stay in this browser. Photos clear when you leave.':'Your name updates your university profile. Photo sharing is optional for this session. Classmates may save images they receive.';
    $('photoControls').open=false;
    draft=localFace;
    if(draft){
        const img=new Image();img.onload=()=>{if(draft===img.src&&!source)$('crop').getContext('2d').drawImage(img,0,0)};img.src=draft
    }
    cropUI();
    const box=$('model');
    try{
        const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(31,box.clientWidth/box.clientHeight,.01,12);
        let renderer;
        if(!room?.cpu){
            try{renderer=new T.WebGLRenderer({antialias:true,alpha:true})}catch{}
        }
        renderer??=softwareRenderer(T,document.createElement('canvas'));
        renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(box.clientWidth,box.clientHeight,false);
        box.replaceChildren(renderer.domElement);
        const key=new T.DirectionalLight(0xfff0dc,2.15);key.position.set(3,4,4);
        scene.add(key,new T.HemisphereLight(0xfffaf3,0xcad6e3,2.2));
        camera.position.set(0,1.38,1.83);
        const draw=()=>{if(preview?.renderer===renderer)renderer.render(scene,camera)};
        preview={renderer,scene,draw,actors:remoteStudents(T,scene,draw)};
        drawAvatar()
    }catch{box.textContent='3D preview unavailable'}
}
function cropUI(){
    $('rememberLabel').hidden=!signedCampus||!draft;$('cropBox').hidden=!draft;$('shareLabel').hidden=guest||!draft;
    for(const id of ['zoom','panX','panY'])$(id).closest('label').hidden=!source
}
function cropPhoto(){
    if(!source)return;
    const c=$('crop'),g=c.getContext('2d'),{width:w,height:h}=source;
    const size=Math.min(w/160,h/200)/Number($('zoom').value);
    g.fillStyle=$('skin').value;g.fillRect(0,0,160,200);
    g.drawImage(source,(w-160*size)*(1+Number($('panX').value))/2,(h-200*size)*(1+Number($('panY').value))/2,160*size,200*size,0,0,160,200);
    draft=c.toDataURL('image/jpeg',.82);
    if(draft.length>=45000)draft=c.toDataURL('image/jpeg',.58);
    cropUI();drawAvatar()
}
function bindProfile(){
    $('identity').onclick=openEditor;
    $('profileEditor').addEventListener('close',()=>{
        source?.close();source=null;draft='';$('shirt').value=$('shirt').dataset.saved;
        $('portrait').value='';$('crop').getContext('2d').clearRect(0,0,160,200);
        if(preview){
            preview.actors.sync([]);preview.renderer.dispose();preview.renderer.forceContextLoss?.();preview=null;
            $('model').replaceChildren()
        }
    });
    $('shirt').dataset.saved=$('shirt').value;
    for(const id of ['nickname','gender','styleChoice','skin','shirt','turn'])$(id).oninput=drawAvatar;
    for(const id of ['zoom','panX','panY'])$(id).oninput=cropPhoto;
    $('portrait').onchange=async()=>{
        const f=$('portrait').files[0];if(!f)return;
        try{
            if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>8*1024*1024)throw Error('Choose a JPG, PNG or WebP up to 8 MB.');
            const next=await createImageBitmap(f);
            if(!$('profileEditor').open||$('portrait').files[0]!==f){next.close();return}
            if(next.width<80||next.height<100){next.close();throw Error('Choose a larger portrait.')}
            source?.close();source=next;$('zoom').value=1;$('panX').value=$('panY').value=0;
            $('rememberPortrait').checked=false;$('shareFace').checked=false;cropPhoto()
        }catch(e){report(e)}
    };
    $('removeFace').onclick=()=>{
        source?.close();source=null;draft='';$('portrait').value='';$('rememberPortrait').checked=false;$('shareFace').checked=false;cropUI();drawAvatar()
    };
    $('customize').onsubmit=async e=>{
        e.preventDefault();const name=$('nickname').value.trim(),color=$('shirt').value;
        if(!name)return report(Error('Enter a display name.'));
        $('apply').disabled=true;
        try{
            if(live){
                const portrait=signedCampus&&$('rememberPortrait').checked?draft:'';
                await campusLive.save({name,color,portrait,saveAccount:signedCampus,gender:$('gender').value,style:$('styleChoice').value,skin:$('skin').value,face:$('shareFace').checked?draft:''});
                savedPortrait=portrait
            }else if(!guest){
                if(name!==profile.display_name){
                    await read(db.from('profiles').update({display_name:name}).eq('id',profile.id).select('display_name').single());
                    if(stream)stopVoice();
                    await action(db,sid,'join');
                }
                await update('color',color)
            }
            profile.display_name=name;$('shirt').dataset.saved=color;
            const prefs={gender:$('gender').value,style:$('styleChoice').value,skin:$('skin').value};
            localFace=draft;
            currentLook={...prefs,face:!guest&&$('shareFace').checked?draft:''};
            if(!live)try{localStorage.setItem('e3-model-'+profile.id,JSON.stringify({...prefs,name:guest?name:'',color}))}catch{}
            if(guest)guestIdentity();else broadcast('look',ownLook());
            $('profileEditor').close();notice('Avatar saved · '+name)
        }catch(err){report(err)}finally{$('apply').disabled=false}
    }
}



