// Upload only rendered JPEG pages. Do not embed arbitrary lecturer URLs.
async function uploadSlides(files, db, sid, progress){
    if(!files.length || files.length>30 || files.reduce((n,f)=>n+f.size,0)>20000000)
        throw Error('Choose up to 30 slides totaling at most 20 MB.');
    const paths=[];
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{alpha:false});
    async function send(){
        if(paths.length>=30)throw Error('Maximum 30 pages.');
        progress('Preparing page '+(paths.length+1));
        let blob;
        for(const quality of (live?[.86,.72,.56]:[.86,.70])){
            blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
            if(blob&&blob.size<=(live?1500000:3145728))break;
            blob=null
        }
        if(!blob)throw Error('Slide is too large. Try a smaller source image.');
        const file=crypto.randomUUID()+'.jpg';
        if(guest){paths.push('local:'+URL.createObjectURL(blob));return}
        if(live)await campusLive.upload(file,blob);else await read(db.storage.from('e3-slides').upload(sid+'/'+file,blob,{contentType:'image/jpeg'}));
        paths.push('slide:'+file);
    }
    for(const f of files){
        const before=paths.length;
        if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
            const pdf=window.pdfjsLib;
            const doc=await pdf.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise;
            try{
                if(paths.length+doc.numPages>30)throw Error('Maximum 30 slides.');
                for(let i=1;i<=doc.numPages;i++){
                    const page=await doc.getPage(i);
                    const size=page.getViewport({scale:1});
                    const viewport=page.getViewport({scale:1920/Math.max(size.width,size.height)});
                    canvas.width=viewport.width;canvas.height=viewport.height;
                    await page.render({canvasContext:ctx,viewport}).promise;
                    await send();
                }
            }finally{await doc.destroy()}
        }else if(['image/jpeg','image/png','image/webp'].includes(f.type)){
            const image=await createImageBitmap(f);
            const scale=Math.min(1,1600/Math.max(image.width,image.height));
            canvas.width=image.width*scale;canvas.height=image.height*scale;
            ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
            await send();
        }else await renderOffice(f,canvas,send);
        if(paths.length===before)throw Error('No readable pages found. Please export as PDF.');
    }
    return paths.join('\n---\n');
}
let currentSlide='',currentRoom,slideVersion=0;
async function displaySlide(message){
    if(currentSlide===message&&room===currentRoom)return;
    const version=++slideVersion;
    currentRoom=room;currentSlide=message;
    const image=$('image');
    image.hidden=true;
    const local=guest&&message.startsWith('local:blob:');
    if(!local&&(guest||!/^slide:[a-f0-9-]{36}\.jpg$/.test(message))){
        $('board').textContent=message;
        room?.paint(message);
        return;
    }
    $('board').textContent='Loading slide…';
    room?.paint('Loading slide…');
    try{
        const result=local?{signedUrl:message.slice(6)}:live?{signedUrl:URL.createObjectURL(await campusLive.page(message.slice(6)))}:await read(db.storage.from('e3-slides').createSignedUrl(sid+'/'+message.slice(6),90));
        if(version!==slideVersion){if(live)URL.revokeObjectURL(result.signedUrl);return}
        if(!local&&!live)image.crossOrigin='anonymous';else image.removeAttribute('crossorigin');
        image.src=result.signedUrl;
        try{await image.decode()}finally{if(live)URL.revokeObjectURL(result.signedUrl)}
        if(version!==slideVersion)return;
        image.hidden=false;
        $('board').textContent='';
        room?.paint('',image);
    }catch{
        if(version!==slideVersion)return;
        currentSlide='';
        $('board').textContent='Unable to open this slide. Reopen the screen to retry.';
        room?.paint('Slide unavailable');
    }
}

