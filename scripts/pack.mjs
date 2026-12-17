import fs from 'node:fs';
const assets={};
for(const name of fs.readdirSync('docs',{recursive:true})){
 const type={js:'text/javascript',css:'text/css',html:'text/html',png:'image/png',txt:'text/plain'}[name.split('.').pop()];
 if(!type)continue;
 assets['/'+name]=[type,fs.readFileSync('docs/'+name,type==='image/png'?'base64':'utf8')];
}
fs.writeFileSync('dist/server/index.js',fs.readFileSync('docs/rooms.js','utf8')+'\n'+fs.readFileSync('worker/moderation.js','utf8')+'\n'+fs.readFileSync('worker/index.js','utf8')+'\nconst assets='+JSON.stringify(assets)+';\n');
