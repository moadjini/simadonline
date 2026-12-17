// The relay supplies a Supabase user access token only on join and privileged
// commands. PostgREST verifies it and profiles RLS constrains the returned row.
// Never trust a visitor-supplied role, display name, or injected identity header.
const privileged=new Set(['lockSeat','unlockSeat','unlockAll','restrict','restore','inviteKiss','manage']);
async function campusMember(req,env){
 const auth=req.headers.get('Authorization');
 if(!env.CAMPUS_GOOGLE_KEY||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/i.test(auth||''))return null;
 const project='https://oogoaeyvhnlrplburbqz.supabase.co';
 let claims;
 try{claims=JSON.parse(atob(auth.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')))}catch{return null}
 if(claims.iss!==project+'/auth/v1'||claims.aud!=='authenticated'||!uuid(claims.sub)||
    !claims.amr?.some(a=>a.method==='oauth')||!claims.app_metadata?.providers?.includes('google'))return null;
 const r=await fetch(project+'/rest/v1/profiles?select=id,role,display_name&id=eq.'+claims.sub,{
    headers:{apikey:env.CAMPUS_GOOGLE_KEY,Authorization:auth,'Cache-Control':'no-store'},
    redirect:'manual',signal:AbortSignal.timeout(5000)
 });
 if([401,403].includes(r.status))return null;
 if(!r.ok)throw Error('Profile lookup unavailable');
 const [row]=await r.json();
 if(!row||row.id!==claims.sub)return null;
 return {key:await identify('account:'+row.id),admin:row.role==='admin',label:clean(row.display_name,36)||'Admin'};
}
const freeToMove='NOT EXISTS(SELECT 1 FROM movement_holds h WHERE h.subject=visitors.account_key AND h.until_ms>?)';
const closeEnough=`a.inside=b.inside AND a.class_id=b.class_id AND a.seat IS NULL AND b.seat IS NULL AND a.pose IS NOT NULL AND b.pose IS NOT NULL
 AND a.account_key<>b.account_key AND a.seen>? AND b.seen>?
 AND (json_extract(a.pose,'$[0]')-json_extract(b.pose,'$[0]'))*(json_extract(a.pose,'$[0]')-json_extract(b.pose,'$[0]'))
    +(json_extract(a.pose,'$[1]')-json_extract(b.pose,'$[1]'))*(json_extract(a.pose,'$[1]')-json_extract(b.pose,'$[1]'))<=6.25`;
async function moderate({sql,op,arg,member,id,cut,now,DB}){
 const self=await sql('SELECT account_key,class_id FROM visitors WHERE id=? AND seen>?',id,cut).first();
 if(!self)return fail('Visit expired',409);
 if(privileged.has(op)&&(!member?.admin||member.key!==self.account_key))return fail('Administrator access required.',403);
 if(op==='manage'){
    const [rows]=await DB.batch([sql('SELECT ref,name,label,until_ms FROM movement_holds WHERE until_ms>? ORDER BY until_ms',now)]);
    return json({holds:rows.results});
 }
 if(op==='unlockAll'){
    if(self.class_id)await sql('DELETE FROM classroom_locks WHERE class_id=?',self.class_id).run();
    else await sql('DELETE FROM seat_locks').run();
 }else if(op==='lockSeat'||op==='unlockSeat'){
    if(!Number.isInteger(arg)||arg<0||arg>12)return fail('Invalid seat.');
    if(op==='unlockSeat'){
       if(self.class_id)await sql('DELETE FROM classroom_locks WHERE seat=? AND class_id=?',arg,self.class_id).run();
       else await sql('DELETE FROM seat_locks WHERE seat=?',arg).run();
    }
    else{
       const extra=self.class_id?[self.class_id]:[];
       const table=self.class_id?'classroom_locks(class_id,':'seat_locks(';
       const r=await sql(`INSERT OR IGNORE INTO ${table}seat,locked_by,label,created)
        SELECT ${extra.length?'?,':''}?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM visitors WHERE seat=? AND seen>? AND id<>?)`,
        ...extra,arg,member.key,member.label,now,self.class_id*13+arg,cut,id).run();
       if(!r.meta.changes)return fail('This seat is already occupied or locked.');
    }
 }else if(op==='restrict'){
    if(![5,15,60].includes(arg?.minutes)||typeof arg.target!=='string')return fail('Choose a player and duration.');
    const r=await sql(`INSERT OR REPLACE INTO movement_holds(subject,ref,name,label,inside,class_id,pose,until_ms)
     SELECT account_key,?,name,?,inside,class_id,CASE WHEN seat IS NOT NULL THEN '[3.66,4.85,3.55,0]'
       ELSE json_set(pose,'$[3]',0) END,? FROM visitors
     WHERE id=? AND account_key<>? AND is_admin=0 AND seen>? AND pose IS NOT NULL`,
     crypto.randomUUID(),member.label,now+arg.minutes*60000,arg.target,member.key,cut).run();
    if(!r.meta.changes)return fail('Choose another online player. Admins cannot be restricted.');
 }else if(op==='restore'){
    if(!uuid(arg))return fail('Invalid restriction.');
    await sql('DELETE FROM movement_holds WHERE ref=?',arg).run();
 }else if(op==='inviteKiss'){
    if(typeof arg!=='string')return fail('Choose someone nearby.');
    const ref=crypto.randomUUID();
    const [,created]=await DB.batch([
      sql('DELETE FROM kiss_invites WHERE expires<=?',now),
      sql(`INSERT OR IGNORE INTO kiss_invites(recipient,sender,ref,expires)
        SELECT b.id,a.id,?,? FROM visitors a,visitors b WHERE a.id=? AND b.id=? AND ${closeEnough}`,
        ref,now+15000,id,arg,cut,cut)
    ]);
    if(!created.meta.changes)return fail('Stand within 2.5 m of each other and wait for any pending request.');
 }else if(op==='answerKiss'){
    if(!uuid(arg?.ref)||typeof arg.accept!=='boolean')return fail('Invalid response.');
    const jobs=[];
    if(arg.accept)jobs.push(sql(`UPDATE visitors SET kiss_until=? WHERE id IN (
        SELECT a.id FROM visitors a JOIN kiss_invites i ON a.id=i.sender JOIN visitors b ON b.id=i.recipient
        WHERE b.id=? AND i.ref=? AND i.expires>? AND a.is_admin=1 AND ${closeEnough})`,
        now+3100,id,arg.ref,now,cut,cut));
    jobs.push(sql('DELETE FROM kiss_invites WHERE recipient=? AND ref=?',id,arg.ref));
    const result=await DB.batch(jobs);
    if(!result[0].meta.changes)return fail('The request expired or the other player moved away.');
 }
 return null;
}
