// Stable keys are used in multiplayer saves. Labels except E-3 are wayfinding
// codes pending the university directory. Angles point OUT of the doorway.
const campusDoors=[
    ['Teaching block',6.4,-17.9,0,[[0,'E-3'],[1,'E-6'],[2,'E-9']]],
    ['Teaching block',-12.8,-12.61,0,[[3,'E-1'],[4,'E-4'],[5,'E-7']]],
    ['Teaching block',12.8,-12.61,0,[[6,'E-2'],[7,'E-5'],[8,'E-8']]],
    ['Accountancy',35.88,-6.45,-1,[[9,'A-1'],[10,'A-2'],[11,'A-3']]],
    ['East arcade',18.93,11.5,-1,[[12,'B-1'],[13,'B-4']]],
    ['East arcade',18.93,17.5,-1,[[14,'B-2']]],
    ['East arcade',18.93,20.5,-1,[[15,'B-3'],[16,'B-5']]],
    ['Courtyard halls',16.24,26.38,-1,[[17,'C-1']]],
    ['Courtyard halls',16.24,35.76,-1,[[18,'C-2']]],
    ['Palm garden',5,39.92,2,[[19,'G-1'],[20,'G-2']]],
    ['West passage',-14.65,37.91,2,[[21,'W-1']]],
    ['West passage',-11.93,47.49,1,[[22,'W-2']]],
    ['Veranda',-1.18,52.08,0,[[23,'V-1']]],
    ['Veranda',6.44,52.08,0,[[24,'V-2']]],
    ['Veranda',14.06,52.08,0,[[25,'V-3']]],
    ['South hall',-5.3,65.9,2,[[26,'S-1']]],
    ['Gate court',17.73,55.87,-1,[[27,'P-1'],[28,'P-3']]],
    ['Gate court',17.73,64.05,-1,[[29,'P-2'],[30,'P-4']]]
].map(([wing,x,z,turn,levels])=>{
    const a=turn*Math.PI/2;
    const offset=wing==='East arcade'?1.38:1.05;
    const approach={x:x+offset*Math.sin(a),z:z+offset*Math.cos(a),yaw:a+Math.PI,pitch:-.035};
    return {wing,x,z,a,approach,levels}
});
const campusRooms=campusDoors.flatMap(door=>door.levels.map(([key,code],floor)=>({key,code,floor,door})));
const classroomFor=key=>campusRooms.find(r=>r.key===key);
