// Use top-level navigation for the platform's ChatGPT sign-in and sign-out.
function accountLink(signedIn){
    const link=document.getElementById('campusAccount');
    if(!link)return;
    link.target=window.simadAuthOrigin?'_blank':'_top';
    link.rel='noopener noreferrer';
    link.textContent=signedIn?'Sign out of ChatGPT':'Sign in with ChatGPT';
    const returnTo=signedIn?'/':'/room.html?live&profile=1';
    if(window.simadAuthOrigin)link.textContent+=' (separate tab)';
    link.href=(window.simadAuthOrigin||'')+(signedIn?'/signout-with-chatgpt':'/signin-with-chatgpt')+'?return_to='+encodeURIComponent(returnTo);
    link.hidden=false
}
if(location.protocol!=='file:'&&!document.getElementById('profileEditor')){
    if(window.simadAuthOrigin)accountLink(false);
    else fetch('/account',{cache:'no-store'}).then(r=>r.json()).then(data=>accountLink(data.signedIn)).catch(()=>{})
}
