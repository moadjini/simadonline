(async()=>{
    const button=document.getElementById('signIn'),message=document.getElementById('status');
    const access=await window.campusAccess;
    if(!access||access.signedIn)return;
    if(access.local){
        document.getElementById('localPreview').hidden=false;
        message.textContent='Google sign-in runs on simad.sominvo.com.';
        return;
    }
    message.textContent=access.problem||'';
    if(!window.supabase)return;
    try{
        const raw=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
        const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
        const nonce=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
        sessionStorage.setItem('simad-google-request',JSON.stringify({raw,time:Date.now()}));
        await new Promise((resolve,reject)=>{
            const script=document.createElement('script');
            script.src='https://accounts.google.com/gsi/client';
            script.async=true;
            const timer=setTimeout(()=>reject(Error('Google timed out')),15000);
            script.onload=()=>{clearTimeout(timer);resolve()};
            script.onerror=()=>{clearTimeout(timer);reject(Error('Google unavailable'))};
            document.head.append(script);
        });
        google.accounts.id.initialize({
            client_id:'805119063201-6ahfp86dgh1mfn2u0tiod99gvoajqqm4.apps.googleusercontent.com',
            ux_mode:'redirect',login_uri:'https://simad.sominvo.com/api/google',
            nonce,auto_select:false
        });
        google.accounts.id.renderButton(button,{
            theme:'outline',size:'large',shape:'pill',text:'continue_with',
            width:Math.max(200,Math.min(400,Math.floor(button.clientWidth)))
        });
    }catch{
        message.textContent='Could not load Google sign-in. Check your connection and site storage. ';
        const retry=document.createElement('a');
        retry.href='/';retry.textContent='Retry';
        message.append(retry);
    }
})();
