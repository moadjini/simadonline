function accountLink(){
    const link=document.getElementById('campusAccount');
    if(!link)return;
    link.textContent='Sign out';
    link.href='/';
    link.onclick=e=>{
        e.preventDefault();
        const form=document.createElement('form');
        form.method='post';form.action='/api/auth?logout';
        document.body.append(form);form.submit();
    };
    link.hidden=false;
}
window.campusAccess?.then(data=>{if(data?.signedIn)accountLink()});
