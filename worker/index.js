// The open campus uses short-lived per-tab identities. Enrolled lectures remain isolated on Supabase.
const json=(result,status=200)=>Response.json(result,{status,headers:{'Cache-Control':'no-store'}});
const fail=(error,status=400)=>json({error},status);
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n).replace(/[\u202a-\u202e\u2066-\u2069]/g,''):'';
const color=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#006c65';
const uuid=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
async function identify(key){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
 return Array.from(new Uint8Array(digest,0,16),v=>v.toString(16).padStart(2,'0')).join('')
}
const validPage=file=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.jpg$/.test(file);
const portrait=data=>typeof data==='string'&&data.length<45000&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(data)?data:null;
export default {async fetch(req,env){
 const url=new URL(req.url);
 // Only the Sites gateway supplies the authenticated account ID.
 const owner=req.headers.get('oai-authenticated-user-id');
 if(url.pathname==='/account')return json({signedIn:!!owner});
 if(url.pathname!='/live'){
   const asset=assets[url.pathname==='/'?'/index.html':url.pathname];
   if(env.CAMPUS_GOOGLE_KEY&&['/','/index.html','/room.html','/dashboard.html','/login.html'].includes(url.pathname))
      return Response.redirect('https://simad.sominvo.com/',302);
   if(!asset)return new Response('Not found',{status:404});
   const [type,data]=asset;
   return new Response(type==='image/png'?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data,{headers:{'Content-Type':type,'Cache-Control':url.pathname.startsWith('/vendor/')?'public,max-age=86400':'no-cache'}})
 }
 try{
   if(req.method!=='POST'||(req.headers.get('sec-fetch-site')||'same-origin')!=='same-origin')return fail('Use the campus link.',403);
   const key=req.headers.get('X-Visit');if(!uuid(key))return fail('Invalid visit',401);
   const id=await identify(key),DB=env.DB,now=Date.now(),cut=now-25000;
   const sql=(q,...a)=>a.length?DB.prepare(q).bind(...a):DB.prepare(q);
   if(url.searchParams.has('page')){
     const file=url.searchParams.get('page');
     if(!validPage(file))return fail('Invalid slide filename. Please upload the document again.');
     if(req.headers.get('Content-Type')==='image/jpeg'){
       if(Number(req.headers.get('content-length'))>1500000)return fail('Page too large.');
       const bytes=await req.arrayBuffer(),h=new Uint8Array(bytes);
       if(bytes.byteLength>1500000||h[0]!==255||h[1]!==216)return fail('Use a smaller JPEG page.');
       const insert=await sql('INSERT INTO pages SELECT ?,id,?,? FROM visitors WHERE id=? AND seat%13=12 AND seen>? AND (SELECT count(*) FROM pages WHERE owner=?)<60',file,bytes,now,id,cut,id).run();
       return insert.meta.changes?json({ok:true}):fail('Reconnect to the digital screen to start a new presentation.')
     }
     const page=await sql("SELECT image FROM pages JOIN visitors v ON v.id=pages.owner WHERE pages.id=? AND v.seat%13=12 AND v.seen>? AND instr(v.deck,?)>0 AND EXISTS(SELECT 1 FROM visitors WHERE id=? AND class_id=v.class_id AND inside=1 AND seen>?)",file,cut,'slide:'+file,id,cut).first('image');
     return page?new Response(new Uint8Array(page),{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store'}}):fail('Screen disconnected',404);
   }
   if(Number(req.headers.get('content-length'))>192000)return fail('Message too large.');
   const raw=await req.text();if(raw.length>192000)return fail('Message too large.');
   const {op,arg,pose,cursor,packets=[]}=JSON.parse(raw);
   const destination=op==='enter'?(arg===''?0:arg??0):op==='join'&&arg?.inside?(arg.classId??0):0;
   if(!classroomFor(destination))return fail('Unknown classroom.');
   if(op==='profile'){
     const saved=owner?await sql('SELECT name,gender,style,skin,color,portrait FROM campus_profiles WHERE owner=?',owner).first():null;
     return json({signedIn:!!owner,saved:saved??null})
   }
   const elevated=privileged.has(op);
   const member=(elevated||op==='join')?await campusMember(req,env):null;
   if(op==='join'&&env.CAMPUS_GOOGLE_KEY&&!member)return fail('Sign in on simad.sominvo.com to join.',403);
   if(elevated||op==='answerKiss'){
      const response=await moderate({sql,op,arg,member,id,cut,now,DB});
      if(response)return response;
   }
   const jobs=[],add=(q,...a)=>jobs.push(sql(q,...a));
   const coords=Array.isArray(pose)&&(pose.length===3||(pose.length===4&&[0,1,2,3,4].includes(pose[3])))&&pose.every(n=>Number.isFinite(n)&&Math.abs(n)<10000)?JSON.stringify(pose):null;
   if(op==='join')add('DELETE FROM visitors WHERE account_key IS NULL');
   if(['join','claim','seat'].includes(op)||Math.random()<.025){
     add('DELETE FROM visitors WHERE seen<=?',cut);
     add('DELETE FROM movement_holds WHERE until_ms<=?',now);
     add('DELETE FROM kiss_invites WHERE expires<=?',now);
     add("DELETE FROM events WHERE sent<? OR (kind!='chat' AND sent<?)",now-300000,now-12000);
     add('DELETE FROM pages WHERE NOT EXISTS(SELECT 1 FROM visitors WHERE id=pages.owner AND seat%13=12)')
   }
   if(op==='leave'){
     add('DELETE FROM kiss_invites WHERE sender=? OR recipient=?',id,id);
     add('DELETE FROM visitors WHERE id=?',id);add('DELETE FROM pages WHERE owner=?',id);
     add('DELETE FROM events WHERE sender=? OR recipient=?',id,id);
     await DB.batch(jobs);return json({ok:true})
   }
   if(op==='join'||op==='look'){
     const name=clean(arg.name,36),style=['campus','hood','scarf'].includes(arg.style)?arg.style:'campus';
     if(!name)return fail('Choose a name.');
     const gender=['male','female'].includes(arg.gender)?arg.gender:'neutral';
     const face=portrait(arg.face);
     const fields=[name,style,color(arg.skin),color(arg.color),gender,face,face?crypto.randomUUID():null];
     if(op==='join'){
       const account=member?.key||id;
       add(`INSERT INTO visitors(id,name,style,skin,color,gender,photo,photo_id,inside,class_id,pose,seen,account_key,is_admin)
            SELECT ?,?,?,?,?,?,?,?,coalesce(h.inside,?),coalesce(h.class_id,?),coalesce(h.pose,?),?,?,?
            FROM (SELECT 1) LEFT JOIN movement_holds h ON h.subject=? AND h.until_ms>?
            WHERE (SELECT count(*) FROM visitors)<48
            ON CONFLICT(id) DO UPDATE SET seen=excluded.seen,is_admin=excluded.is_admin
            WHERE visitors.account_key=excluded.account_key`,
            id,...fields,+!!arg.inside,destination,coords,now,account,+!!member?.admin,account,now);
     }
     else {
       if(arg.saveAccount&&!owner)return fail('Sign in again to save your avatar.',401);
       if(arg.portrait&&!portrait(arg.portrait))return fail('Use a smaller portrait.');
       if(owner&&arg.saveAccount){
         add('INSERT INTO campus_profiles(owner,name,gender,style,skin,color,portrait) SELECT ?,?,?,?,?,?,? FROM visitors WHERE id=? AND seen>? ON CONFLICT(owner) DO UPDATE SET name=excluded.name,gender=excluded.gender,style=excluded.style,skin=excluded.skin,color=excluded.color,portrait=excluded.portrait',
             owner,name,gender,style,color(arg.skin),color(arg.color),portrait(arg.portrait),id,cut)
       }
       add('UPDATE visitors SET name=?,style=?,skin=?,color=?,gender=?,photo=?,photo_id=? WHERE id=? AND seen>?',...fields,id,cut)
     }
   }else if(op==='photo'){
     const row=await sql('SELECT photo FROM visitors WHERE photo_id=? AND seen>? AND EXISTS(SELECT 1 FROM visitors WHERE id=? AND seen>?)',clean(arg,36),cut,id,cut).first();
     return json({face:row?.photo||''})
   }else if(op==='enter'||op==='campus'){
     add('UPDATE visitors SET inside=?,class_id=?,seat=NULL,voice=0,hand=0,deck=NULL,page=0,pose=?,seen=? WHERE id=? AND seen>? AND '+freeToMove,+(op==='enter'),destination,coords,now,id,cut,now);
     add('DELETE FROM pages WHERE owner=? AND NOT EXISTS(SELECT 1 FROM visitors WHERE id=? AND seat%13=12)',id,id)
   }else if(op==='seat'||op==='claim'||op==='release'){
     if(op==='seat'&&arg!==''&&(!Number.isInteger(arg)||arg<0||arg>11))return fail('Invalid seat');
     const seat=op==='claim'?12:op==='release'||arg===''?null:arg;
     if(seat===null)add('DELETE FROM pages WHERE owner=? AND EXISTS(SELECT 1 FROM visitors WHERE id=? AND '+freeToMove+')',id,id,now);
     // Retain the original UNIQUE seat index. Class 0 keeps the historic E-3 keys.
     add('UPDATE OR IGNORE visitors SET seat=class_id*13+?,hand=0,deck=NULL,page=0 WHERE id=? AND inside=1 AND seen>? AND '+freeToMove+
       ' AND NOT EXISTS(SELECT 1 FROM seat_locks WHERE visitors.class_id=0 AND seat=?)'+
       ' AND NOT EXISTS(SELECT 1 FROM classroom_locks k WHERE k.class_id=visitors.class_id AND k.seat=?)',seat,id,cut,now,seat,seat)
   }else if(op==='hand'||op==='voice'){
     add('UPDATE visitors SET '+op+'=? WHERE id=? AND seen>?',+!!arg,id,cut)
   }else if(op==='prepare'){
     add("DELETE FROM pages WHERE owner=? AND NOT EXISTS(SELECT 1 FROM visitors WHERE id=? AND seat%13=12 AND instr(deck, 'slide:'||pages.id)>0)",id,id)
   }else if(op==='deck'){
     if(typeof arg!=='string'||!arg.trim()||arg.length>12000||arg.split('\n---\n').length>30)return fail('Use 1–30 pages with up to 12,000 characters.');
     const files=arg.split('\n---\n').filter(x=>x.startsWith('slide:')).map(x=>x.slice(6));
     if(files.length){
       if(!files.every(validPage))return fail('Select the document again.');
       const saved=await sql('SELECT count(*) AS n FROM pages WHERE owner=? AND id IN ('+files.map(()=>'?').join(',')+')',id,...files).first('n');
       if(saved!==new Set(files).size)return fail('Incomplete presentation. Please upload again.');
     }
     add('DELETE FROM pages WHERE owner=? AND instr(?, \'slide:\'||id)=0',id,arg);
     add('UPDATE visitors SET deck=?,page=0 WHERE id=? AND seat%13=12 AND seen>?',arg,id,cut)
   }else if(op==='slide'){
     if(!Number.isInteger(arg)||arg<1||arg>30)return fail('Invalid slide.');
     add("UPDATE visitors SET page=? WHERE id=? AND seat%13=12 AND seen>? AND ? <= 1+(length(deck)-length(replace(deck,?,'')))/5",arg-1,id,cut,arg,'\n---\n')
   }else if(op==='chat'){
     const msg=clean(arg,500);if(!msg)return fail('Write a message first.');
     add("INSERT INTO events(sender,recipient,kind,body,sent,zone) SELECT id,'all','chat',?,?,CASE WHEN inside THEN class_id ELSE -1 END FROM visitors WHERE id=? AND seen>? AND NOT EXISTS(SELECT 1 FROM events WHERE sender=? AND kind='chat' AND sent>?)",msg,now,id,cut,id,now-800)
   }else if(op==='sync'){
     if(coords)add('UPDATE visitors SET pose=CASE WHEN '+freeToMove+' THEN ? ELSE pose END,seen=? WHERE id=? AND seen>?',now,coords,now,id,cut);
     for(const packet of packets.slice(0,24)){
       if(!['signal','ice','voice-frame'].includes(packet.kind)||!/^[a-f0-9]{32}$/.test(packet.to))continue;
       add('INSERT INTO events(sender,recipient,kind,body,sent,zone) SELECT a.id,b.id,?,?,?,CASE WHEN a.inside THEN a.class_id ELSE -1 END FROM visitors a JOIN visitors b ON a.inside=b.inside AND a.class_id=b.class_id WHERE a.id=? AND b.id=? AND a.seen>? AND b.seen>? AND (a.voice=1 OR b.voice=1)',packet.kind,JSON.stringify(packet.data),now,id,packet.to,cut,cut)
     }
   }else if(!elevated&&op!=='answerKiss')return fail('Unknown action.');
   const actionIndex=jobs.length-1;
   add('SELECT seat,label FROM seat_locks WHERE (SELECT class_id FROM visitors WHERE id=?)=0 '+
       'UNION ALL SELECT seat,label FROM classroom_locks WHERE class_id=(SELECT class_id FROM visitors WHERE id=?) ORDER BY seat',id,id);
   add(`SELECT h.label,h.ref,h.until_ms,h.pose,h.inside FROM movement_holds h JOIN visitors v ON v.account_key=h.subject WHERE v.id=? AND h.until_ms>?`,id,now);
   add('SELECT ref,sender,expires FROM kiss_invites WHERE recipient=? AND expires>?',id,now);
   add(`SELECT v.id AS user_id,v.name,style,skin,color,gender,photo_id,v.pose,v.inside,v.class_id,voice,hand,seat%13 AS seat,is_admin,
      CASE WHEN h.subject IS NOT NULL THEN 1 ELSE 0 END AS restricted,
      CASE WHEN kiss_until>? THEN 1 ELSE 0 END AS kissing
      FROM visitors v LEFT JOIN movement_holds h ON h.subject=v.account_key AND h.until_ms>?
      WHERE seen>? ORDER BY v.rowid`,now,now,cut);
   add('SELECT deck,page FROM visitors v WHERE seat%13=12 AND seen>? AND EXISTS(SELECT 1 FROM visitors WHERE id=? AND class_id=v.class_id AND inside=1 AND seen>?)',cut,id,cut);
   add("SELECT seq,sender,kind,body FROM events WHERE zone=(SELECT CASE WHEN inside THEN class_id ELSE -1 END FROM visitors WHERE id=?) AND seq>? AND ((recipient='all' AND sent>?) OR (recipient=? AND sent>?)) ORDER BY seq LIMIT 80",id,Number.isSafeInteger(cursor)?cursor:0,now-300000,id,now-12000);
   const result=await DB.batch(jobs),[locks,holds,requests,players,board,inbox]=result.slice(-6);
   const hold=holds.results[0],invite=requests.results[0];
   if(hold&&['enter','campus','claim','seat','release'].includes(op))return fail('Movement is restricted.',403);
   if(!players.results.some(p=>p.user_id===id))return fail(op==='join'?'Campus is full. Try again shortly.':'Visit expired',409);
   if(['seat','claim'].includes(op)){
     const lock=locks.results.find(row=>row.seat===(op==='claim'?12:arg));
     if(lock&&!result[actionIndex].meta.changes)return fail('Locked by '+lock.label+'.');
   }
   if(['seat','claim','chat','deck','slide'].includes(op)&&!result[actionIndex].meta.changes)return fail(op==='chat'?'Wait a second before sending another message.':op==='seat'||op==='claim'?'That seat is occupied.':'Reconnect to the screen.');
   const current=players.results.find(p=>p.user_id===id);
   for(const p of players.results)if(p.inside!==current.inside||p.class_id!==current.class_id){
      p.pose=null;p.voice=0;p.hand=0;p.seat=null;
   }
   return json({id,locks:locks.results,hold:hold?{...hold,contact:env.ADMIN_WHATSAPP,remaining:hold.until_ms-now}:null,
    invite:invite?{...invite,remaining:invite.expires-now}:null,players:players.results,board:board.results[0],events:inbox.results})
 }catch(e){console.error('Campus request',e.message);return fail('Campus connection interrupted. Retry shortly.',503)}
}};
