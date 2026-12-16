(async()=>{
    const button=document.querySelector('#signIn'), message=document.querySelector('#status');
    const params=new URLSearchParams(location.search);
    const settings=await window.campusAccess;
    if(!settings)return;
    if(settings.local){
        button.href='guide.html';
        button.removeAttribute('aria-disabled');
        button.textContent='Open local campus preview';
        message.textContent='ChatGPT sign-in requires the hosted domain.';
        return;
    }
    const problems={
        setup:'ChatGPT sign-in is awaiting configuration.',
        expired:'The sign-in expired. Please try again.',
        cancelled:'Sign-in was cancelled. You can try again.',
        identity:'We could not verify your ChatGPT account. Please try again.',
        email:'Sign in with a ChatGPT account that has a verified email address.',
        profile:'We could not confirm your SIMAD profile. Please retry or contact your administrator.'
    };
    if(!settings.enabled){
        message.textContent=settings.unavailable?'Cannot reach sign-in. Reload to try again.':problems.setup;
        return;
    }
    if(settings.signedIn){location.replace('/guide.html');return}
    const reason=params.get('error');
    message.textContent=Object.hasOwn(problems,reason)?problems[reason]:'';
    button.href='/api/auth?start&next='+encodeURIComponent(params.get('next')||'');
    button.removeAttribute('aria-disabled');
})();
