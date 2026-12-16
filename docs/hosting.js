(() => {
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)||location.protocol==='file:';
    const home=['/','/index.html','/login.html'].includes(location.pathname);
    const origin='https://simad.sominvo.com';
    const destination='simad-after-google';
    if(local){window.campusAccess=Promise.resolve({local:true});return}
    if(location.origin!==origin){
        const page=location.pathname.split('/').pop();
        const path=['guide.html','room.html','dashboard.html'].includes(page)?'/'+page:'/';
        window.campusAccess=Promise.resolve(null);
        location.replace(origin+path+(path==='/room.html'?location.search:''));
        return;
    }
    function remember(){
        if(['/dashboard.html','/guide.html','/room.html'].includes(location.pathname)){
            const allowed=new URLSearchParams();
            for(const [key,value] of new URLSearchParams(location.search)){
                if(['live','guest','cpu','lite','direct','meet','session'].includes(key))allowed.set(key,value.slice(0,64));
            }
            sessionStorage.setItem(destination,location.pathname+(allowed.size?'?'+allowed:''));
        }
    }
    function afterLogin(){
        const path=sessionStorage.getItem(destination);
        sessionStorage.removeItem(destination);
        return /^\/(room|guide|dashboard)\.html(\?[^#]*)?$/.test(path||'')?path:'/room.html?live';
    }
    let db;
    async function signOut(){
        sessionStorage.removeItem(destination);
        sessionStorage.removeItem('simad-campus-name');
        const {error}=await db.auth.signOut({scope:'local'});
        if(error)throw error;
        location.replace('/');
    }
    window.campusLogout=()=>signOut().catch(()=>alert('Sign-out failed. Please reconnect and try again.'));
    async function check(){
        if(!window.supabase)throw Error('Sign-in service unavailable. Please reload.');
        db=window.supabase.createClient(campusConfig.url,campusConfig.key,{
            auth:{flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true}
        });
        const params=new URLSearchParams(location.search);
        const result=home&&params.get('google');
        const cancelled=params.has('error')||new URLSearchParams(location.hash.slice(1)).has('error');
        if(home&&(result||cancelled||location.hash))history.replaceState(null,'','/');
        if(home&&cancelled)return {problem:'Google sign-in was cancelled. You can try again.'};
        const returning=result==='return';
        if(result){
            const token=sessionStorage.getItem('simad-google-token');
            const request=sessionStorage.getItem('simad-google-request');
            sessionStorage.removeItem('simad-google-token');
            sessionStorage.removeItem('simad-google-request');
            const pending=request&&JSON.parse(request);
            const expired={problem:'This sign-in expired. Please try Google again in this tab.'};
            if(!returning||!token||!pending?.raw||!Number.isFinite(pending.time)||
               pending.time>Date.now()||Date.now()-pending.time>900000)return expired;
            const {error}=await db.auth.signInWithIdToken({provider:'google',token,nonce:pending.raw});
            if(error)return {problem:'Google sign-in could not be verified. Please try again.'};
        }
        const {data:{session},error}=await db.auth.getSession();
        if(error)throw error;
        if(!session)return {};
        const {data:{user},error:invalid}=await db.auth.getUser(session.access_token);
        if(invalid&&invalid.status!==401&&invalid.status!==403)throw invalid;
        if(!user||!googleSession(session.access_token,user)){
            await db.auth.signOut({scope:'local'});
            return {problem:'Please continue with Google to access SIMAD.'};
        }
        const {data:profile,error:missing}=await db.from('profiles').select('id,display_name,role')
            .eq('id',user.id).single();
        if(missing||!profile)return {problem:'Your SIMAD profile is unavailable. Please contact the campus administrator.'};
        // The existing insert trigger defaults a new Google account to Student.
        // Preserve all chosen names, roles and settings on returning accounts.
        const name=(user.user_metadata?.full_name||user.user_metadata?.name);
        if(returning&&profile.display_name==='Student'&&typeof name==='string'&&name.trim()&&
           Math.abs(Date.parse(user.last_sign_in_at)-Date.parse(user.created_at))<60000){
            const display_name=name.trim().slice(0,64);
            const {data:updated}=await db.from('profiles').update({display_name}).eq('id',user.id)
                .eq('display_name','Student').select('display_name').maybeSingle();
            if(updated)profile.display_name=updated.display_name;
        }
        db.auth.onAuthStateChange((event,current)=>{
            if(event==='SIGNED_OUT'||(current?.user&&current.user.id!==user.id))location.replace('/');
        });
        if(home)location.replace(returning?afterLogin():'/guide.html');
        return {db,profile,signedIn:true,account:user.id,session};
    }
    window.campusAccess=check().catch(()=>({problem:'Cannot check your account. Check your connection and retry.'})).then(access=>{
        if(!access.signedIn&&!home){
            try{remember()}catch{}
            location.replace('/');
            return null;
        }
        return access;
    });
    if(!home)addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
