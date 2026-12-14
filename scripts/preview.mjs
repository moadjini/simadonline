import http from 'node:http';
import {DB} from './sandbox.mjs';
import worker from '../dist/server/index.js';
const argv=process.argv;
const port=argv.includes('--port')?argv[argv.indexOf('--port')+1]:process.env.PORT||5173;
http.createServer(async(req,res)=>{
 try{
  const body=[];for await(const b of req)body.push(b);
  const response=await worker.fetch(new Request('http://localhost'+req.url,{headers:req.headers,method:req.method,body:body.length?Buffer.concat(body):undefined}),{DB});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(e){console.error(e);res.writeHead(500);res.end()}
}).listen(Number(port),'0.0.0.0',()=>console.log('Preview port '+port))
