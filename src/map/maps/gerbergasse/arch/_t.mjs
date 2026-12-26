import {block,frame,PROFILE,winding} from './shapes.js'; import * as THREE from 'three';
const b={add(m,g,o){console.log(m,winding(g).toFixed(3),g.attributes.position.count/3)}};
console.log(winding(block(1,2,3)),winding(block(1,2,3,.01,true)),block(1,1,1).attributes.position.count/3);
const f=frame(b,new THREE.Matrix4()); for(const k in PROFILE)f.moulding(k,0,2,0,PROFILE[k]);
for(const flip of [false,true])f.skin('s'+flip,{u0:0,u1:5,v0:0,v1:3,flip,holes:[{a:1,c:2,lo:1,hi:2,deep:.2},{a:3,c:4,lo:0,hi:2,deep:.2}]});
