import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=['rooms','courtyard','halls'].map(n=>readFileSync('docs/'+n+'.js','utf8')).join('\n');
const {galleries,storey,hallDoor,hallGuide,hallPose,readHallPose,hallSurface,selectClass,hallReturn,outsideBlocked}=runInNewContext(
    source+'\n;({galleries,storey,hallDoor,hallGuide,hallPose,readHallPose,hallSurface,selectClass,hallReturn,outsideBlocked})',
    {URLSearchParams,location:{search:''},$:()=>({value:'1'})}
);
let count=0;
for(const g of galleries){
    assert.equal(hallSurface(g,g.left,-2,0),null);
    assert.equal(hallSurface(g,0,-5,0),null);
    assert.equal(hallSurface(g,0,-.05,0),null);
    assert.equal(hallSurface(g,-1,-4,0),null);
    assert.equal(hallSurface(g,1,-4,(g.levels-1)*storey),null);
    for(const {room,x:doorX} of g.rooms){
        ++count;
        selectClass(room);
        const exit=g.entries.find(e=>e.door===room.door);
        // Follow the route arrow from every street entrance on this gallery.
        for(const entry of g.entries){
            let x=entry.x,z=-1.1,h=0;
            for(let i=0;i<1300;i++){
                if(hallDoor(g,x,z,h)?.room===room)break;
                const [,a]=hallGuide(g,x,z,h);
                const u=x-.061*Math.sin(a),v=z-.061*Math.cos(a);
                const next=hallSurface(g,u,v,h);
                assert.notEqual(next,null,room.code+' route blocked '+[x,z,h]);
                x=u;z=v;h=next;
                const wire=hallPose(g,x,z,h);
                const p=readHallPose(+wire.x.toFixed(3),+wire.z.toFixed(3));
                assert(p?.g===g&&Math.abs(p.h-h)<.002,room.code+' invalid remote height '+[x,z,h])
            }
            assert.equal(hallDoor(g,x,z,h)?.room?.code,room.code)
        }
        const back=hallReturn();
        let {x,z,h}=readHallPose(back.x,back.z);
        assert.equal(hallDoor(g,x,z,h)?.room,room);
        assert.equal(x.toFixed(2),doorX.toFixed(2));
        function walk(u,v){
            const steps=Math.ceil(Math.hypot(x-u,z-v)/.06);
            for(let j=steps;j>0;j--){
                x+=(u-x)/j;z+=(v-z)/j;
                h=hallSurface(g,x,z,h);
                assert.notEqual(h,null,'Blocked return from '+room.code)
            }
        }
        for(let i=room.floor;i>0;i--){
            walk(-.95,-2.6);walk(-.95,-8);walk(.95,-8);walk(.95,-2.55);
            assert.equal(h,(i-1)*storey)
        }
        walk(exit.x,-2);walk(exit.x,-1.1);
        assert.equal(hallDoor(g,x,z,h)?.exit,room.door)
    }
}
for(let x=-27;x< -13;x+=.05)assert(!outsideBlocked(x,-11.26));
assert.equal(count,31);
console.log('PASS routes from every entrance, stair collisions, multiplayer heights and return walks for '+count+' rooms in '+galleries.length+' wings');
