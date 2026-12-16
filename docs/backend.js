const $=id=>document.getElementById(id);
async function read(request){
    const {data,error}=await request;
    if(error)throw error;
    return data;
}
async function account(){
    const access=await window.campusAccess;
    if(!access?.signedIn)throw Error('Sign in with Google on the hosted campus to join assigned lectures.');
    return access;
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