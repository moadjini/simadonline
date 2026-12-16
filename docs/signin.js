(async()=>{
    const button=document.querySelector('#signIn'),message=document.querySelector('#status');
    const access=await window.campusAccess;
    if(!access||access.signedIn)return;
    if(access.local){
        const preview=document.querySelector('#localPreview');
        preview.hidden=false;
        message.textContent='Google sign-in runs on simad.sominvo.com.';
        return;
    }
    message.textContent=access.problem||'';
    if(!window.beginGoogle)return;
    button.disabled=false;
    button.onclick=async()=>{
        button.disabled=true;
        message.textContent='Connecting to Google…';
        try{await window.beginGoogle()}
        catch(e){
            button.disabled=false;
            message.textContent=e.message==='disabled'?'Google sign-in is awaiting activation by SIMAD.':'Could not open Google sign-in. Please retry.';
        }
    };
})();
