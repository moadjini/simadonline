// Server-only. No Supabase admin credential or academic session goes to the player.
const project='https://oogoaeyvhnlrplburbqz.supabase.co';
async function request(path,method='GET',body){
    const r=await fetch(project+path,{method,redirect:'error',signal:AbortSignal.timeout(6000),
        headers:{apikey:process.env.SUPABASE_SECRET_KEY,'Content-Type':'application/json','Cache-Control':'no-store'},
        body:body&&JSON.stringify(body)});
    if(!r.ok)throw Error('Profile service unavailable');
    return r.json();
}
const lookup=async email=>{
    const query=new URLSearchParams({select:'id,email',email:'eq.'+email,limit:'2'});
    const rows=await request('/rest/v1/profiles?'+query);
    if(!Array.isArray(rows)||rows.length>1||rows.some(r=>r.email!==email||!r.id))throw Error('Profile mismatch');
    return rows[0];
};
export async function student({subject,name,email}){
    // Only a verified ID-token email reaches this function. Bind the durable
    // OpenAI subject in admin-controlled metadata, never in user_metadata.
    let profile=await lookup(email);
    const app_metadata={simad_chatgpt:subject};
    if(!profile){
        const created=await request('/auth/v1/admin/users','POST',{
            email,email_confirm:true,user_metadata:{display_name:name},app_metadata
        });
        // The existing auth.users trigger creates the student and settings.
        profile=await lookup(email);
        if(!profile||profile.id!==created.id)throw Error('Missing student profile');
    }else{
        const path='/auth/v1/admin/users/'+encodeURIComponent(profile.id);
        const account=await request(path);
        if(account.id!==profile.id||account.email!==email||!account.email_confirmed_at||
            (account.banned_until&&Date.parse(account.banned_until)>Date.now()))throw Error('Account unavailable');
        const linked=account.app_metadata?.simad_chatgpt;
        if(linked!==undefined&&linked!==subject)throw Error('Account mismatch');
        if(!linked)await request(path,'PUT',{app_metadata});
    }
    return profile.id;
}
