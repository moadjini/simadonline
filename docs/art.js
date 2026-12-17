function classroomArt(T){
 let seed=32745;
 function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
 function map(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex
 }
 function text(g,str,x,y,font,color='#114c6c',max=2000){g.fillStyle=color;g.font=font;g.fillText(str,x,y,max)}
 function noise(g,w,h,amount){
  const img=g.getImageData(0,0,w,h),d=img.data;
  for(let i=0;i<d.length;i+=4){let v=(rand()-.5)*amount;for(let j=0;j<3;j++)d[i+j]+=v}
  g.putImageData(img,0,0)
 }
 const wood=map(1024,256,(g,w,h)=>{
  g.fillStyle='#d79d60';g.fillRect(0,0,w,h);
  for(let j=0;j<940;j++){
   let y=rand()*h,phase=rand()*5;
   g.strokeStyle=rand()>.52?'#7b3b1722':'#ffebad32';g.lineWidth=.2+rand()*2;
   g.beginPath();
   for(let x=0;x<=w;x+=8)g.lineTo(x,y+Math.sin(x*Math.PI/512+phase)*1.8+Math.sin(x*.0184+y*.13)*2+rand()*.6);
   g.stroke()
  }
  noise(g,w,h,13)
 });
 function tiles(tile,amount){
  const t=map(1024,1024,(g,w,h)=>{
   for(let i=0;i<16;i++){
    let x=i%4*256,y=Math.floor(i/4)*256;
    g.fillStyle='hsl(40,24%,'+(tile+rand()*3)+'%)';g.fillRect(x,y,256,256);
    for(let j=0;j<amount;j++){g.fillStyle=rand()>.4?'#664c381c':'#ffffff66';g.fillRect(x+rand()*256,y+rand()*256,rand()*3,rand()*2)}
    if(amount>200){g.strokeStyle='#958e82';g.lineWidth=1.15;g.strokeRect(x,y,256,256);g.strokeStyle='#ffffffe0';g.strokeRect(x+1.5,y+1.5,253,253);}
   }
   noise(g,w,h,8)
  });t.repeat.set(3,4);return t
 }
 const stone=tiles(82,2300),ceiling=tiles(93,120);
 const plaster=map(512,512,(g,w,h)=>{g.fillStyle='#fbf4df';g.fillRect(0,0,w,h);noise(g,w,h,9)});
 const ao=map(128,128,(g,w,h)=>{
  const r=g.createRadialGradient(64,64,0,64,64,64);
  r.addColorStop(0,'#29180edf');r.addColorStop(.5,'#281c1380');r.addColorStop(1,'#281c1300');g.fillStyle=r;g.fillRect(0,0,w,h)
 });
 const edge=map(8,128,(g,w,h)=>{
  const r=g.createLinearGradient(0,0,0,h);r.addColorStop(0,'#362c2000');r.addColorStop(.7,'#362c201a');r.addColorStop(1,'#362c207a');g.fillStyle=r;g.fillRect(0,0,w,h)
 });
 function emblem(g,x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);g.fillStyle='#ffcc67';g.beginPath();g.arc(0,-23,10,0,7);g.fill();
  for(const side of [-1,1]){
   g.save();g.scale(side,1);g.fillStyle='white';g.beginPath();g.moveTo(3,-7);g.lineTo(34,-20);g.lineTo(34,9);g.lineTo(3,22);g.fill();
   g.strokeStyle='#ffcc67';g.lineWidth=4;g.beginPath();g.moveTo(42,-12);g.lineTo(42,16);g.lineTo(3,31);g.stroke();g.restore()
  }
  g.restore()
 }
 function presentation(message,image){
  return map(1536,864,(g,w,h)=>{
   if(image){
    const scale=Math.min(w/image.naturalWidth,h/image.naturalHeight),iw=scale*image.naturalWidth,ih=scale*image.naturalHeight;
    g.fillStyle='#061c34';g.fillRect(0,0,w,h);g.drawImage(image,(w-iw)/2,(h-ih)/2,iw,ih);return
   }
   // The display wallpaper is limited to the welcome page. Shared documents
   // use the entire display with their original aspect ratio and no overlay.
   const idle=message==='Classroom '+destination.code;
   const r=g.createLinearGradient(0,0,w,h);
   r.addColorStop(0,'#052b4a');r.addColorStop(.48,'#081b37');r.addColorStop(1,'#004462');
   g.fillStyle=r;g.fillRect(0,0,w,h);
   if(idle){
    const halo=g.createRadialGradient(1380,202,20,1380,202,850);
    halo.addColorStop(0,'#0eaabd');halo.addColorStop(.62,'#13618b99');halo.addColorStop(1,'#0c325000');
    g.fillStyle=halo;g.fillRect(0,0,w,h);
    for(let j=0;j<4;j++){
     const wave=g.createLinearGradient(0,h,w,0);
     wave.addColorStop(0,'#082351');wave.addColorStop(.45,['#11669e','#0b99b1','#0e465f','#0e2145'][j]);
     wave.addColorStop(1,['#20ead4','#0ba9ce','#087780','#13d3bc'][j]);
     g.beginPath();g.moveTo(-12,650+j*65);
     g.bezierCurveTo(690,1060+j*40,1180-j*26,595+j*60,1600,-135+j*162);
     g.lineTo(1600,880);g.lineTo(-12,880);g.closePath();g.fillStyle=wave;g.fill();
     g.lineWidth=j===2?5:2;g.strokeStyle=j===2?'#ffcd76':'#68f6f3aa';g.stroke()
    }
    for(let i=0;i<24;i++){
     g.beginPath();g.moveTo(120+i*28,875);g.bezierCurveTo(988,744+i*5,945+i*17,585,1570,152+i*12);
     g.strokeStyle='#a8fdf844';g.lineWidth=1.6;g.stroke()
    }
   }
   const logo=window.simadCrest;
   if(logo?.naturalWidth){
    g.save();g.beginPath();g.arc(135,113,54,0,2*Math.PI);g.clip();
    g.drawImage(logo,81,59,108,108);g.restore()
   }else emblem(g,135,113,1.35);
   text(g,'SIMAD UNIVERSITY',216,130,'bold 46px Arial','white');
   if(idle){
    text(g,'V I R T U A L    C A M P U S',91,328,'bold 34px Arial','#ffcf7b');
    text(g,message,80,490,'bold 151px Arial','white');
    text(g,'Mogadishu, Somalia',92,580,'49px Arial','#b8e8f6')
   }else{
    let y=275,line='';
    const size=message.length<70?78:message.length<180?57:42;
    g.font='bold '+size+'px Arial';g.fillStyle='white';
    for(const word of message.split(/\s+/)){
     if(line&&g.measureText(line+word).width>1310){g.fillText(line,96,y,1320);y+=size*1.23;line=''}
     if(y>789){line='…';break}line+=word+' ';
    }
    g.fillText(line,96,y,1320)
   }
  })
 }
 const clock=map(256,256,(g,w,h)=>{
  g.fillStyle='white';g.fillRect(0,0,w,h);g.translate(128,128);g.fillStyle='#1f323a';
  for(let i=0;i<60;i++){g.rotate(Math.PI/30);g.fillRect(-2,-115,4,i%5?8:19)}
  g.rotate(1.08);g.fillRect(-4,-91,8,104);g.rotate(-2.1);g.fillRect(-6,-70,12,82);
  g.fillStyle='#d37042';g.fillRect(0,-8,3,113)
 });
 return {rand,map,wood,stone,ceiling,plaster,ao,edge,presentation,clock,text,emblem}
}

