// GitHub Pages has no API. All production sign-in happens on the Vercel domain.
(()=>{
    const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname)||location.protocol==='file:';
    if(local){window.campusAccess=Promise.resolve({local:true});return}
    const page=location.pathname.split('/').pop();
    if(location.hostname.endsWith('.github.io')){
        window.campusAccess=Promise.resolve(null);
        location.replace('https://simad.sominvo.com/'+(['room.html','login.html','dashboard.html','guide.html'].includes(page)?page:'')+location.search);
        return;
    }
    const next=page==='room.html'?'/room.html'+location.search:
       ({'dashboard.html':'lectures','login.html':'student','guide.html':'guide'})[page];
    const home=!page||page==='index.html';
    window.campusAccess=fetch('/api/auth?status',{cache:'no-store'}).then(async res=>{
        if(!res.ok)throw Error('Sign-in check failed');
        return res.json();
    }).catch(()=>({unavailable:true})).then(data=>{
        if(!home&&!data.signedIn){
            location.replace('/?next='+encodeURIComponent(next||''));
            return null;
        }
        return data;
    });
})();
