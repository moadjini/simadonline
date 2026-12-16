// Call only after Supabase Auth has verified this exact access token.
// A linked Google identity alone does not prove an OAuth sign-in.
globalThis.googleSession=function(token,user){
    try{
        const part=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
        const claims=JSON.parse(atob(part));
        const providers=user.identities?.map(i=>i.provider)||[];
        return !!user.id && claims.sub===user.id && claims.aud==='authenticated' &&
            claims.iss===campusConfig.url+'/auth/v1' && Number.isSafeInteger(claims.exp) &&
            claims.exp>Date.now()/1000 && claims.amr?.some(a=>a.method==='oauth') &&
            providers.includes('google') && providers.every(p=>p==='google'||p==='email')
            ? claims.exp*1000 : 0;
    }catch{return 0}
};
