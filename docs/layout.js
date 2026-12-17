// The same teaching block is visible from the courtyard and through E-3's windows.
const teachingBlockColors=Object.freeze({
    cream:0xf6e3b6,salmon:0xd59177,sill:0xf0e5ce,base:0x333949
});
const desks=Array.from({length:12},(_,i)=>({
    label:'ABC'[Math.floor(i/4)]+(i%4+1),x:[-3.04,-1.23,1.23,3.04][i%4],z:-1.8+Math.floor(i/4)*2.16
}));
const classEntrance={x:3.66,z:4.85,yaw:.414,pitch:-.144};
function blocked(x,z,open=false){
    return Math.abs(x)>4.57||z< -4.965||z>7.02||
        (z>5.23&&z<5.94&&(!open||Math.abs(x-3.62)>.46))||
        (open&&Math.abs(x-4.32)<.26&&z>5.21&&z<7.11)||
        (Math.abs(x+2.92)<1.18&&Math.abs(z+3.91)<.66)||
        (Math.abs(x+2.91)<.53&&z< -4.47)||
        (Math.abs(x+4.12)<.45&&z< -4.58)||
        desks.some(d=>(Math.abs(x-d.x)<.89&&Math.abs(z-d.z)<.54)||
                       (Math.abs(x-d.x)<.505&&Math.abs(z-d.z-.62)<.51))
}
function drawPlan(root,choose){
    const plan=document.createElement('div');
    plan.className='plan';
    const board=document.createElement('strong');board.textContent=destination.code+'   /   Digital screen';
    plan.append(board);
    desks.forEach(({label},i)=>{
        const el=document.createElement('button');el.textContent=label;
        el.onclick=()=>choose(i);plan.append(el);
    });
    root.replaceChildren(plan)
}

