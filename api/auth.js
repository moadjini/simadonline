import {flow,session,read,cookie,random,ready,origin,sha} from '../lib/session.js';
import {authorize,identify} from '../lib/openai.js';
import {student} from '../lib/student.js';
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'};
function redirect(location,...cookies){
    const response=new Response(null,{status:303,headers:{...headers,Location:location}});
    for(const c of cookies)response.headers.append('Set-Cookie',c);
    return response;
}
function destination(next){
    if(next==='guide')return '/guide.html';
    if(next==='lectures')return '/dashboard.html';
    if(next==='student')return '/login.html';
    if(!next?.startsWith('/room.html?'))return '/room.html?live';
    const params=new URL(next,origin).searchParams;
    const result=new URLSearchParams();
    const sid=params.get('session');
    if(/^[a-f0-9-]{36}$/.test(sid||''))result.set('session',sid);
    else result.set(params.has('guest')?'guest':'live','');
    for(const k of ['cpu','lite','direct'])if(params.has(k))result.set(k,'');
    if(['accountancy','gate','gardens'].includes(params.get('meet')))result.set('meet',params.get('meet'));
    return '/room.html?'+result.toString().replace(/=(?=&|$)/g,'');
}
export default {async fetch(req){
    const url=new URL(req.url),q=url.searchParams;
    const json=(data,status=200)=>Response.json(data,{status,headers});
    if(req.method==='POST'){
        if(req.headers.get('origin')!==origin||!q.has('logout'))return json({},403);
        return redirect('/',cookie(session,{},0),cookie(flow,{},0));
    }
    if(req.method!=='GET')return json({},405);
    if(q.has('status')){
        const user=read(req);
        return json({enabled:ready()&&url.origin===origin,signedIn:!!user,account:user?.account});
    }
    if(url.origin!==origin)return redirect(origin+'/');
    if(!ready())return redirect('/?error=setup');
    if(q.has('start')){
        const pending={state:random(),nonce:random(),verifier:random(),next:destination(q.get('next'))};
        return redirect(authorize(pending),cookie(flow,pending,600));
    }
    const pending=read(req,flow),clear=cookie(flow,{},0);
    const fail=reason=>redirect('/?error='+reason,clear);
    if(!pending||q.getAll('state').length!==1||q.get('state')!==pending.state)return fail('expired');
    if(q.has('error')||q.getAll('code').length!==1||!q.get('code'))return fail('cancelled');
    let identity;
    try{identity=await identify(q.get('code'),pending)}
    catch(e){return fail(e.message==='email'?'email':'identity')}
    try{
        const id=await student(identity);
        const account=sha(JSON.stringify([id,identity.subject]));
        return redirect(pending.next,clear,cookie(session,{account},8*3600));
    }catch{return fail('profile')}
}};
