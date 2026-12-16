function accountLink(){
    const link=document.getElementById('campusAccount');
    if(!link)return;
    link.textContent='Sign out';
    link.href='/';
    link.onclick=e=>{e.preventDefault();window.campusLogout()};
    link.hidden=false;
}
window.campusAccess?.then(data=>{if(data?.signedIn)accountLink()});
