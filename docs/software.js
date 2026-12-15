// Small software rasterizer for devices where the browser cannot create WebGL.
// The main scene, geometry, materials, controls and avatar state remain shared.
function softwareRenderer(T,canvas,outside=false){
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Canvas drawing is blocked in this browser.');
    const textures=new WeakMap(),cache=new WeakMap(),matrices=new WeakMap();
    let width,height,buffer,pixels,depth,ratio=1,fx,fy,view,fast=false;
    const project=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere();
    const near=.045,vector=new T.Vector3(),matrix=new T.Matrix4();
    function size(w,h){
        const scale=Math.min(ratio,Math.sqrt(620000/(w*h)),1152/w);
        w=Math.max(1,Math.round(w*scale));h=Math.max(1,Math.round(h*scale));
        if(width===w&&height===h)return;
        canvas.width=width=w;canvas.height=height=h;
        buffer=ctx.createImageData(w,h);pixels=buffer.data;depth=new Float32Array(w*h)
    }
    function texture(map){
        if(!map?.image?.width)return null;
        let tex=textures.get(map);
        if(tex&&tex.version===map.version)return tex;
        const src=map.image,c=document.createElement('canvas'),scale=Math.min(1,1024/src.width);
        c.width=Math.ceil(src.width*scale);c.height=Math.ceil(src.height*scale);
        const g=c.getContext('2d');g.drawImage(src,0,0,c.width,c.height);
        tex={data:g.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height,
            u:map.repeat.x,v:map.repeat.y,version:map.version};
        // Sample smaller prefiltered versions of dense patterns at a distance.
        // Reuse the existing canvas and keep the original level for close-ups.
        if(outside&&(map.userData.signage||map.userData.paving)){
            tex.levels=[tex];
            for(let i=1;i<=5;i++){
                c.width=Math.ceil(tex.w/(1<<i));c.height=Math.ceil(tex.h/(1<<i));
                g.imageSmoothingQuality='high';g.drawImage(src,0,0,c.width,c.height);
                tex.levels.push({data:g.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height})
            }
            tex.signage=!!map.userData.signage
        }
        textures.set(map,tex);return tex
    }
    // Perspective-correct UVs, inverse depth and alpha for contact shadows.
    function triangle(a,b,c,m,light){
        const ax=a.sx,ay=a.sy,bx=b.sx,by=b.sy,cx=c.sx,cy=c.sy;
        const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
        if(Math.abs(area)<.08||(!m.two&&area>=0))return;
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
        const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
        if(x0>x1||y0>y1)return;
        const dx1=(cy-ay)/area,dy1=(ax-cx)/area,dx2=(ay-by)/area,dy2=(bx-ax)/area;
        let tex=m.tex;
        const red=m.r*light,green=m.g*light,blue=m.b*light;
        if(tex?.signage){
            const scale=Math.abs((b.tu-a.tu)*(c.tv-a.tv)-(b.tv-a.tv)*(c.tu-a.tu))*tex.w*tex.h/Math.abs(area);
            tex={...tex,...tex.levels[Math.max(0,Math.min(5,Math.round(.5*Math.log2(scale))))],levels:null}
        }
        const az=a.inv,bz=b.inv-az,cz=c.inv-az;
        for(let y=y0;y<=y1;y++){
            let j=(x0-ax)*dx1+(y-ay)*dy1,k=(x0-ax)*dx2+(y-ay)*dy2;
            let p=y*width+x0;
            for(let x=x0;x<=x1;x++,p++,j+=dx1,k+=dx2){
                if(j<-.000001||k<-.000001||j+k>1.000001)continue;
                const iz=az+j*bz+k*cz;
                if(iz<=depth[p])continue;
                let r=red,g=green,bv=blue,alpha=m.opacity;
                if(tex){
                    const q=1-j-k;
                    const u=(a.u*q+b.u*j+c.u*k)*tex.u/iz;
                    const v=(a.v*q+b.v*j+c.v*k)*tex.v/iz;
                    const level=tex.levels?tex.levels[iz*fy>240?0:iz*fy>120?1:iz*fy>60?2:iz*fy>30?3:iz*fy>15?4:5]:tex;
                    const at=4*((((u-Math.floor(u))*level.w)|0)+level.w*(((v-Math.floor(v))*level.h)|0));
                    r*=level.data[at]/255;g*=level.data[at+1]/255;bv*=level.data[at+2]/255;
                    alpha*=level.data[at+3]/255;
                    if(m.cutout){if(alpha<m.cutout)continue;alpha=1}
                }
                const idx=p*4;
                if(alpha<.999){
                    r=r*alpha+pixels[idx]*(1-alpha);g=g*alpha+pixels[idx+1]*(1-alpha);
                    bv=bv*alpha+pixels[idx+2]*(1-alpha)
                }else depth[p]=iz;
                pixels[idx]=r;pixels[idx+1]=g;pixels[idx+2]=bv
            }
        }
    }
    function screen(p){
        const inv=p.inv=1/p.z;
        p.sx=width*.5+fx*p.x*inv;p.sy=height*.5-fy*p.y*inv;
        p.u=p.tu*inv;p.v=p.tv*inv;return p
    }
    function cut(a,b){
        const t=(near-a.z)/(b.z-a.z);
        return screen({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:near,
            tu:a.tu+t*(b.tu-a.tu),tv:a.tv+t*(b.tv-a.tv)})
    }
    function clipped(a,b,c,mat,l){
        const out=[];let prev=c;
        for(const p of [a,b,c]){
            if((p.z>=near)!==(prev.z>=near))out.push(cut(p,prev));
            if(p.z>=near)out.push(p);
            prev=p
        }
        for(let i=2;i<out.length;i++)triangle(out[0],out[i-1],out[i],mat,l)
    }
    function vertices(geo){
        if(cache.has(geo))return cache.get(geo);
        const pos=geo.attributes.position,uv=geo.attributes.uv;
        const vs=Array.from({length:pos.count},(_,i)=>({
            x:0,y:0,z:0,sx:0,sy:0,u:0,v:0,inv:0,
            tu:uv?.getX(i)||0,tv:1-(uv?.getY(i)||0),
            px:pos.getX(i),py:pos.getY(i),pz:pos.getZ(i)
        }));
        if(!geo.boundingSphere)geo.computeBoundingSphere();
        const indices=geo.index?.array||Uint32Array.from(vs,(_,i)=>i);
        const result={vs,indices};cache.set(geo,result);return result
    }
    function instance(geo,world,m){
        const {vs,indices}=vertices(geo);
        sphere.copy(geo.boundingSphere).applyMatrix4(world);
        if(!frustum.intersectsSphere(sphere))return;
        if(outside&&fast){
            const {x,y,z}=sphere.center,e=view.elements,d=-(x*e[2]+y*e[6]+z*e[10]+e[14]);
            // Ignore sub-pixel railings and tiny details during motion only.
            if(d>5&&sphere.radius*fy<d*1.6)return
        }
        const e=matrix.multiplyMatrices(view,world).elements;
        for(let i=0;i<vs.length;i++){
            const p=vs[i],x=p.px,y=p.py,z=p.pz;
            p.x=x*e[0]+y*e[4]+z*e[8]+e[12];p.y=x*e[1]+y*e[5]+z*e[9]+e[13];
            p.z=-(x*e[2]+y*e[6]+z*e[10]+e[14]);if(p.z>=near)screen(p)
        }
        const sun=(outside?vector.set(-24,49,22):vector.set(-.74,.62,-.27)).transformDirection(view),sx=sun.x,sy=sun.y,sz=-sun.z;
        for(let i=0;i<indices.length;i+=3){
            const a=vs[indices[i]],b=vs[indices[i+1]],c=vs[indices[i+2]];
            if(a.z<near&&b.z<near&&c.z<near)continue;
            let l=1;
            if(!m.flat){
                const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,X=c.x-a.x,Y=c.y-a.y,Z=c.z-a.z;
                const nx=z*Y-y*Z,ny=x*Z-z*X,nz=y*X-x*Y;
                const len=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
                const dot=(nx*sx+ny*sy+nz*sz)/len;
                l=(outside?.805:.79)+(outside?.29:.23)*Math.max(0,dot)+.09*(nx*view.elements[4]+ny*view.elements[5]-nz*view.elements[6])/len
            }
            if(a.z<near||b.z<near||c.z<near)clipped(a,b,c,m,l);
            else triangle(a,b,c,m,l)
        }
    }
    function mesh(o){
        const material=o.material,color=material.color.getHex();
        const m={r:color>>16,g:(color>>8)&255,b:color&255,tex:texture(material.map),
                 flat:!!material.isMeshBasicMaterial,two:material.side===T.DoubleSide,cutout:material.alphaTest,opacity:material.opacity};
        if(!o.isInstancedMesh){instance(o.geometry,o.matrixWorld,m);return}
        // Only architecture instances are static. Doors and people use live transforms.
        let list=matrices.get(o);
        if(!list){
            list=Array.from({length:o.count},(_,i)=>{const m=new T.Matrix4();o.getMatrixAt(i,m);return m.premultiply(o.matrixWorld)});
            matrices.set(o,list)
        }
        for(const world of list)instance(o.geometry,world,m)
    }
    // Static sunlight for browsers without WebGL. Store the tallest surface
    // along each sun ray once, then use the camera depth to look it up.
    const density=24,sw=72*density,sh=96*density;
    let sunlight=null;
    function bakeLight(scene){
        sunlight=new Float32Array(sw*sh);
        const transform=new T.Matrix4(),point=new T.Vector3();
        function cast(geo,world,mask){
            const {vs,indices}=vertices(geo);
            for(const v of vs){
                point.set(v.px,v.py,v.pz).applyMatrix4(world);
                v.sx=(point.x+28+point.y*24/49)*density;
                v.sy=(point.z+24-point.y*22/49)*density;
                v.alt=point.y
            }
            for(let i=0;i<indices.length;i+=3){
                const a=vs[indices[i]],b=vs[indices[i+1]],c=vs[indices[i+2]];
                if(Math.max(a.alt,b.alt,c.alt)<.12)continue;
                const x=b.sx-a.sx,y=b.sy-a.sy,X=c.sx-a.sx,Y=c.sy-a.sy;
                const det=x*Y-X*y;
                if(Math.abs(det)<.02)continue;
                const left=Math.max(0,Math.ceil(Math.min(a.sx,b.sx,c.sx)));
                const right=Math.min(sw-1,Math.floor(Math.max(a.sx,b.sx,c.sx)));
                const top=Math.max(0,Math.ceil(Math.min(a.sy,b.sy,c.sy)));
                const bottom=Math.min(sh-1,Math.floor(Math.max(a.sy,b.sy,c.sy)));
                for(let row=top;row<=bottom;row++){
                    let j=((left-a.sx)*Y-(row-a.sy)*X)/det,k=(x*(row-a.sy)-y*(left-a.sx))/det;
                    for(let col=left;col<=right;col++,j+=Y/det,k-=y/det){
                        if(j<0||k<0||j+k>1)continue;
                        if(mask){
                            const u=a.tu*(1-j-k)+j*b.tu+k*c.tu,v=a.tv*(1-j-k)+j*b.tv+k*c.tv;
                            if(mask.data[4*((u*mask.w|0)+mask.w*(v*mask.h|0))+3]<110)continue
                        }
                        const t=row*sw+col;
                        sunlight[t]=Math.max(sunlight[t],a.alt*(1-j-k)+b.alt*j+c.alt*k)
                    }
                }
            }
        }
        scene.traverseVisible(o=>{
            if(!o.isInstancedMesh||!o.castShadow)return;
            const mask=o.material.alphaTest?texture(o.material.map):null;
            for(let i=0;i<o.count;i++){
                o.getMatrixAt(i,transform);cast(o.geometry,transform.premultiply(o.matrixWorld),mask)
            }
        })
    }
    function applyLight(camera){
        const e=camera.matrixWorld.elements;
        for(let y=0,t=0;y<height;y++){
            const v=(height*.5-y)/fy;
            let dx=-width*.5/fx*e[0]+v*e[4]-e[8],dy=-width*.5/fx*e[1]+v*e[5]-e[9],dz=-width*.5/fx*e[2]+v*e[6]-e[10];
            for(let x=0;x<width;x++,t++,dx+=e[0]/fx,dy+=e[1]/fx,dz+=e[2]/fx){
                if(!depth[t])continue;
                const d=1/depth[t],h=e[13]+dy*d;
                if(h>17)continue;
                const u=(e[12]+dx*d+28+h*24/49)*density,w=(e[14]+dz*d+24-h*22/49)*density;
                if(u<1||u>=sw-1||w<1||w>=sh-1)continue;
                const p=(u|0)+(w|0)*sw,b=h+.128,f=u%1,g=w%1;
                const occlusion=((sunlight[p]>b)*(1-f)+(sunlight[p+1]>b)*f)*(1-g)
                    +((sunlight[p+sw]>b)*(1-f)+(sunlight[p+sw+1]>b)*f)*g;
                if(occlusion>0){
                    pixels[4*t]*=1-.285*occlusion;pixels[4*t+1]*=1-.242*occlusion;pixels[4*t+2]*=1-.16*occlusion
                }
            }
        }
    }
    function draw(scene,camera,inMotion=false){
        fast=inMotion;
        scene.updateMatrixWorld();camera.updateMatrixWorld();
        if(outside&&!sunlight)bakeLight(scene);
        view=camera.matrixWorldInverse;project.multiplyMatrices(camera.projectionMatrix,view);
        frustum.setFromProjectionMatrix(project);
        fx=width*.5*camera.projectionMatrix.elements[0];fy=height*.5*camera.projectionMatrix.elements[5];
        depth.fill(0);new Uint32Array(pixels.buffer).fill(0xfffae1b9);
        const blended=[],labels=[],sky=[];
        scene.traverseVisible(o=>{
            if(o.isSprite)labels.push(o);
            else if(o.isMesh){if(o.material.transparent)blended.push(o);else if(o.userData.sky)sky.push(o);else mesh(o)}
        });
        for(const o of sky)mesh(o);
        for(const o of blended)mesh(o);
        if(sunlight)applyLight(camera);
        ctx.putImageData(buffer,0,0);
        for(const tag of labels){
            const p=vector.setFromMatrixPosition(tag.matrixWorld).applyMatrix4(view);
            if(p.z>=-near)continue;
            const x=width/2-fx*p.x/p.z,y=height/2+fy*p.y/p.z;
            if(x<0||x>=width||y<0||y>=height||-1/p.z<depth[Math.floor(x)+Math.floor(y)*width])continue;
            const w=Math.min(width*.42,Math.max(72,-fx*tag.scale.x/p.z));
            ctx.drawImage(tag.material.map.image,x-w/2,y-w*.1,w,w*.2)
        }
    }
    return {domElement:canvas,render:draw,setSize:size,setPixelRatio(v){ratio=v},shadowMap:{},debug:{},dispose(){pixels=depth=buffer=sunlight=null}}
}


