// Render local documents to inert page images. No macros, embedded web content
// or external package relationships are run or fetched.
async function renderOffice(file,canvas,send){
    const data=new Uint8Array(await file.arrayBuffer()),ext=file.name.split('.').pop().toLowerCase();
    const g=canvas.getContext('2d'),decode=bytes=>new TextDecoder().decode(bytes);
    const all=(el,n)=>el?[...el.getElementsByTagNameNS('*',n)]:[],one=(el,n)=>all(el,n)[0];
    const txt=el=>el?.textContent||'';
    function page(){
        canvas.width=1920;canvas.height=1080;g.fillStyle='#fff';g.fillRect(0,0,1920,1080)
    }
    function wrap(text,width){
        const out=[];
        for(let line of text.split(/\r?\n/)){
            let current='';
            for(let word of line.split(/\s+/)){
                if(current&&g.measureText(current+' '+word).width>width){out.push(current);current=''}
                while(word.length&&g.measureText(word).width>width){
                    const n=Math.max(1,Math.floor(word.length*width/g.measureText(word).width));
                    out.push(word.slice(0,n));word=word.slice(n)
                }
                current+=(current?' ':'')+word
            }
            out.push(current)
        }
        return out
    }
    async function readable(text,title=file.name){
        text=text.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,' ').trim();
        if(!text)return;
        if(text.length>150000)throw Error('Document is too long. Choose a shorter section.');
        page();g.font='40px Arial';
        const lines=wrap(text,1720);
        for(let i=0;i<lines.length;i+=16){
            page();g.fillStyle='#005a60';g.fillRect(0,0,1920,126);
            g.fillStyle='white';g.font='bold 50px Arial';g.fillText(title,82,82,1750);
            g.fillStyle='#142838';g.font='40px Arial';
            lines.slice(i,i+16).forEach((l,n)=>g.fillText(l,88,207+n*54,1736));
            await send()
        }
    }
    if(['txt','md','csv','rtf'].includes(ext)){
        let t=decode(data);
        if(ext==='rtf')t=t.replace(/\\par\b/g,'\n').replace(/\\[a-z]+-?\d* ?|[{}]/gi,'');
        return readable(t)
    }
    if(ext==='ppt'||ext==='doc'){
        const tree=CFB.read(data,{type:'array'}),stream=name=>new Uint8Array(CFB.find(tree,name)?.content||[]);
        const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
        if(ext==='ppt'){
            const b=stream('PowerPoint Document'),v=view(b),slides=[],groups=[];
            function records(start,end,d,group){
                if(d>24)return;
                for(let i=start;i+8<=end;){
                    const type=v.getUint16(i+2,true),n=v.getUint32(i+4,true),j=i+8+n;
                    if(j>end)break;
                    if((b[i]&15)===15){
                        let bucket=group;
                        if(type===1006||type===4080){bucket=[];(type===1006?slides:groups).push(bucket)}
                        records(i+8,j,d+1,bucket)
                    }else if(group&&(type===4000||type===4008)){
                        const t=new TextDecoder(type===4000?'utf-16le':'windows-1252').decode(b.subarray(i+8,j)).replace(/\r/g,'\n').trim();
                        if(t)group.push(t)
                    }else if(type===1011&&group)group.push('@@slide');
                    i=j
                }
            }
            records(0,b.length,0,null);
            const direct=slides.filter(a=>a.length).map(a=>a.join('\n'));
            const outlines=groups.map(a=>a.join('\n').split('@@slide').map(x=>x.trim()).filter(Boolean)).sort((a,b)=>b.length-a.length)[0]||[];
            const pages=outlines.length>=direct.length?outlines:direct;
            for(const [i,t] of pages.entries())await readable(t,'Slide '+(i+1));
            return
        }
        const b=stream('WordDocument'),v=view(b);
        if(b.length<426)throw Error('Export this Word file as PDF first.');
        const tab=stream(v.getUint16(10,true)&0x200?'1Table':'0Table'),tv=view(tab);
        let off=v.getUint32(418,true),text='';
        while(tab[off]===1)off+=3+tv.getUint16(off+1,true);
        if(tab[off]===2){
            const count=(tv.getUint32(off+1,true)-4)/12,base=off+5;
            for(let i=0;i<count&&i<20000;i++){
                const a=tv.getUint32(base+i*4,true),z=tv.getUint32(base+4+i*4,true);
                const fc=tv.getUint32(base+4*(count+1)+8*i+2,true),ansi=!!(fc&0x40000000);
                const start=(fc&0x3fffffff)/(ansi?2:1);
                text+=new TextDecoder(ansi?'windows-1252':'utf-16le').decode(b.subarray(start,start+(z-a)*(ansi?1:2)))
            }
        }
        return readable(text.replace(/\r/g,'\n'))
    }
    let total=0,count=0;
    const pack=fflate.unzipSync(data,{filter:f=>{
        if(!/\.(xml|rels|jpg|jpeg|png|webp)$/i.test(f.name))return false;
        if(++count>2000||(total+=f.originalSize)>85000000)throw Error('Document expands beyond the size limit.');
        return true
    }});
    function xml(path){
        if(!pack[path])return null;
        const raw=decode(pack[path]);
        if(/<!DOCTYPE/i.test(raw))throw Error('Unsupported XML content.');
        return new DOMParser().parseFromString(raw,'application/xml')
    }
    if(ext==='docx'){
        const doc=xml('word/document.xml');
        return readable(all(doc,'p').map(p=>all(p,'t').map(txt).join('')).join('\n'))
    }
    if(['odt','odp'].includes(ext)){
        const doc=xml('content.xml'),pages=ext==='odp'?all(doc,'page'):[doc];
        for(const p of pages)await readable(all(p,'p').map(txt).join('\n'));
        return
    }
    if(ext==='xlsx'){
        const strings=all(xml('xl/sharedStrings.xml'),'si').map(txt);
        for(const f of Object.keys(pack).filter(k=>/^xl\/worksheets\/sheet\d+.xml$/.test(k))){
            await readable(all(xml(f),'row').map(r=>all(r,'c').map(cell=>{
                const v=txt(one(cell,'v'));return cell.getAttribute('t')==='s'?strings[Number(v)]:v||txt(one(cell,'t'))
            }).join('    |    ')).join('\n'))
        }
        return
    }
    if(ext!=='pptx')throw Error('Please export this format to PDF.');
    const presentation=xml('ppt/presentation.xml'),dim=one(presentation,'sldSz');
    const W=Number(dim?.getAttribute('cx'))||12192000,H=Number(dim?.getAttribute('cy'))||6858000;
    const scale=Math.min(1920/W,1400/H);
    const relation=(xmlDoc)=>Object.fromEntries(all(xmlDoc,'Relationship').filter(n=>n.getAttribute('TargetMode')!=='External').map(n=>[n.getAttribute('Id'),n.getAttribute('Target')]));
    const ids=relation(xml('ppt/_rels/presentation.xml.rels'));
    let files=all(presentation,'sldId').map(n=>'ppt/'+ids[n.getAttribute('r:id')]).filter(k=>pack[k]);
    if(!files.length)files=Object.keys(pack).filter(k=>/^ppt\/slides\/slide\d+.xml$/.test(k)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
    const color=(node,fallback)=>{const v=one(node,'srgbClr')?.getAttribute('val');return /^[0-9a-f]{6}$/i.test(v)?'#'+v:fallback};
    for(const file of files){
        const doc=xml(file),rel=relation(xml(file.replace('/slides/','/slides/_rels/')+'.rels'));
        canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale);
        const bg=color(one(doc,'bg'),'#ffffff');g.fillStyle=bg;g.fillRect(0,0,canvas.width,canvas.height);
        const fallback=parseInt(bg.slice(1,3),16)*.3+parseInt(bg.slice(3,5),16)*.6+parseInt(bg.slice(5,7),16)*.1<120?'#ffffff':'#142838';
        let placed=false;
        for(const shape of all(doc,'*').filter(n=>['sp','pic','graphicFrame'].includes(n.localName))){
            const xf=one(shape,'xfrm'),origin=one(xf,'off'),size=one(xf,'ext');
            const title=/title/i.test(one(shape,'ph')?.getAttribute('type')||'');
            let x=origin?scale*Number(origin.getAttribute('x')):90,y=origin?scale*Number(origin.getAttribute('y')):title?60:232;
            const w=size?scale*Number(size.getAttribute('cx')):canvas.width-180,h=size?scale*Number(size.getAttribute('cy')):title?150:canvas.height-260;
            const pic=rel[one(shape,'blip')?.getAttribute('r:embed')];
            if(pic){
                const bytes=pack['ppt/media/'+pic.split('/').pop()];
                if(bytes)try{const img=await createImageBitmap(new Blob([bytes]));g.drawImage(img,x,y,w,h);img.close();placed=true}catch{}
            }
            const props=one(shape,'spPr'),fill=color(one(props,'solidFill'),null);
            if(fill){g.fillStyle=fill;g.fillRect(x,y,w,h)}
            const paragraphs=all(shape,'p').map(p=>({p,t:all(p,'t').map(txt).join('')})).filter(p=>p.t);
            if(!paragraphs.length)continue;
            let rows=[],factor=1;
            for(let step=0;step<15;step++){
                rows=[];
                for(const {p,t} of paragraphs){
                    const style=one(p,'rPr')||one(p,'defRPr'),sz=Number(style?.getAttribute('sz'));
                    const px=Math.max(12,(sz?sz*127*scale:title?84:48)*factor);
                    const font=(title||style?.getAttribute('b')==='1'?'bold ':'')+px+'px Arial';
                    g.font=font;
                    for(const line of wrap(t,Math.max(30,w-26)))rows.push({line,font,px,ink:color(style,fallback),center:one(p,'pPr')?.getAttribute('algn')==='ctr'})
                }
                if(rows.reduce((a,r)=>a+r.px*1.16,0)<=h)break;factor*=.89
            }
            for(const r of rows){
                g.fillStyle=r.ink;g.font=r.font;g.textAlign=r.center?'center':'left';
                y+=r.px;g.fillText(r.line,x+(r.center?w/2:13),y,Math.max(40,w-24));y+=r.px*.16;placed=true
            }
        }
        if(!placed)throw Error('This slide has no readable text or pictures. Export the presentation as PDF.');
        await send()
    }
}

