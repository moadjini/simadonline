const $=id=>document.getElementById(id);
async function read(request){
    const {data,error}=await request;
    if(error)throw error;
    return data;
}
async function account(){
    if(!window.supabase)throw Error('Sign-in service unavailable. Check your connection.');
    const db=supabase.createClient(campusConfig.url,campusConfig.key);
    const {data,error}=await db.auth.getUser();
    if(error||!data.user){sessionStorage.removeItem('simad-campus-name');location.replace('login.html');throw Error('Sign in required')}
    const profile=await read(db.from('profiles').select('id,display_name,role').eq('id',data.user.id).single());
    db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){sessionStorage.removeItem('simad-campus-name');location.replace('login.html')}});
    return {db,profile};
}
function action(db,sid,op,arg=''){
    return read(db.rpc('e3_action',{sid,op,arg:String(arg)}));
}
function node(tag,label,click){
    const el=document.createElement(tag);
    el.textContent=label;
    if(click)el.onclick=click;
    return el;
}