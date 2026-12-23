import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {ground,landmarks} from './world.mjs';

const lit=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.76,...options});
const box=new T.BoxGeometry(1,1,1);
const post=new T.CylinderGeometry(1,1,1,10);
const white=lit(0xece0c6),steel=lit(0x344653),red=lit(0xbb513d),gold=lit(0xd49e4b),dock=lit(0x637076),wood=lit(0x84664c);

function part(parent,geometry,material,x,y,z,sx=1,sy=1,sz=1){
 const object=new T.Mesh(geometry,material);
 object.position.set(x,y,z);object.scale.set(sx,sy,sz);
 parent.add(object);
 return object;
}

function batchStatic(region){
 region.updateMatrixWorld(true);
 const groups=new Map();
 region.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const group=groups.get(mesh.material)??[];
  group.push(mesh);groups.set(mesh.material,group);
 });
 for(const [material,meshes] of groups){
  if(meshes.length<2)continue;
  const geometries=meshes.map(mesh=>{
   const source=mesh.geometry;
   const local=source.index?source.toNonIndexed():source.clone();
   return local.applyMatrix4(mesh.matrixWorld);
  });
  const combined=mergeGeometries(geometries);
  geometries.forEach(geometry=>geometry.dispose());
  if(!combined)continue;
  for(const mesh of meshes)mesh.removeFromParent();
  part(region,combined,material,0,0,0);
 }
}

function beacon(scene,x,z,size){
 const g=new T.Group();
 g.position.set(x,ground(x,z),z);
 g.scale.setScalar(size);scene.add(g);
 const cylinder=new T.CylinderGeometry(3.8,4.5,6.4,14);
 part(g,post,dock,0,1.4,0,5.5,2.8,5.5);
 for(let i=0;i<5;i++)part(g,cylinder,i%2?red:white,0,5.7+i*6.1,0,1-i*.06,1,1-i*.06);
 part(g,post,steel,0,34.0,0,4.30,1.45,4.30);
 part(g,post,dock,0,38.8,0,3.00,1.05,3.00);
 part(g,new T.ConeGeometry(3.65,3.1,14),red,0,40.15,0);
 const optics=lit(0xffca81,{emissive:0xffb451,emissiveIntensity:1.8,roughness:.21});
 part(g,post,optics,0,36.6,0,2.5,4,2.5);
 for(let i=0;i<9;i++){
  const a=i*Math.PI*2/9;
  part(g,post,steel,Math.sin(a)*2.75,36.6,Math.cos(a)*2.75,.13,4,.13);
  part(g,post,steel,Math.sin(a)*4.15,34.8,Math.cos(a)*4.15,.09,1.15,.09);
 }
 const halo=new T.TorusGeometry(4.16,.075,4,24);
 const rail=part(g,halo,steel,0,35.4,0);rail.rotation.x=-Math.PI/2;
 return optics;
}

function windFarm(scene){
 const spinner=[];
 const blade=new T.Shape();
 blade.moveTo(-2.5,0);blade.lineTo(-3.3,13);blade.lineTo(-1.1,30);
 blade.lineTo(.1,44);blade.lineTo(1.05,31);blade.lineTo(2.3,7);blade.closePath();
 const wing=new T.ShapeGeometry(blade);
 const metal=lit(0xe8e8d6,{side:T.DoubleSide});
 const mast=new T.CylinderGeometry(1.2,2.8,64,10);
 const tip=new T.SphereGeometry(2.5,10,7);
 for(const [x,z,angle] of [[2440,1950,.35],[2740,1790,.72],[3070,1870,.56],[3300,2080,.43],[3570,2270,.61],[3890,2410,.32]]){
  const stand=new T.Group();stand.position.set(x,ground(x,z),z);stand.rotation.y=angle;scene.add(stand);
  part(stand,post,dock,0,1,0,3.5,2,3.5);
  part(stand,mast,metal,0,33,0);
  part(stand,box,white,0,66,0,4.5,4.2,10);
  const rotor=new T.Group();rotor.position.set(0,66,6);stand.add(rotor);
  part(rotor,tip,white,0,0,0);
  for(let i=0;i<3;i++)part(rotor,wing,metal,0,0,0).rotation.z=i*Math.PI*2/3;
  spinner.push(rotor);
 }
 return spinner;
}

function harbor(scene){
 const ports=[
  [840,3250,100,100],[1110,3262,180,110],[1330,3260,142,84],
  [1038,3105,31,255],[1260,3150,27,207],[803,3150,24,176],
 ];
 for(const [x,z,w,l] of ports){
  part(scene,box,dock,x,4.8,z,w,3,l);
  part(scene,box,white,x,6.25,z,w,.9,4.7);
  for(let n=-1;n<=1;n++)for(const side of [-1,1]){
  part(scene,post,steel,x+w*.43*side,2.7,z+n*l*.34,1,5,1);
  part(scene,post,steel,x+w*.39*side,6.9,z+n*l*.34,.55,1.3,.55);
 }
 if(l>120)for(let i=0;i<8;i++){
  const stripe=z-l*.47+i*l*.13;
  part(scene,box,gold,x-w*.43,6.34,stripe,.45,.12,5);
  part(scene,box,gold,x+w*.43,6.34,stripe,.45,.12,5);
 }
 }
 const shedMaterial=lit(0xadb8b0);
 for(const [x,z,w,depth] of [[846,3248,57,33],[1117,3269,93,36],[1322,3260,79,32]]){
  const y=Math.max(7,ground(x,z)+1);
  part(scene,box,shedMaterial,x,y+6,z,w,12,depth);
  part(scene,box,steel,x,y+12.3,z,w+3,2,depth+3);
  for(let i=0;i<4;i++)part(scene,box,steel,x+(i-1.5)*w*.16,y+3,z-depth/2,5.6,5.3,.5);
 }
 const crates=[red,gold,lit(0x597d86)];
 for(let i=0;i<12;i++){
  const x=1091+(i%4)*16,z=3213+Math.floor(i/4)*11;
  part(scene,box,crates[i%3],x,8.2,z,12,3.0,5);
  if(i%3===0)part(scene,box,crates[(i+1)%3],x,11.2,z,12,3.0,5);
 }
 for(const [x,z,sign] of [[1038,3110,-1],[1261,3140,1]]){
  part(scene,box,gold,x,24,z,4,35,4);
  const boom=part(scene,box,gold,x+sign*11,42,z,39,2.5,2);
  boom.rotation.z=sign*.092;
  part(scene,box,steel,x+sign*26,34,z,.30,15,.30);
  part(scene,box,steel,x,10,z,10,4,8);
 }
 const stone=lit(0x6d7373);
 const breakwater=part(scene,box,stone,1530,1.0,3055,224,4.8,16);breakwater.rotation.y=.17;
 const breakTurn=part(scene,box,stone,1653,1.4,3027,67,4.8,16);breakTurn.rotation.y=.81;
 part(scene,post,white,1424,7.5,3074,2.0,12,2.0);
 part(scene,post,red,1424,14,3074,2.2,1.3,2.2);
}

function hullShape(width,length){
 const plan=new T.Shape();
 plan.moveTo(-width*.44,-length*.4);
 plan.lineTo(-width*.5,length*.27);
 plan.quadraticCurveTo(-width*.43,length*.45,0,length*.56);
 plan.quadraticCurveTo(width*.43,length*.45,width*.5,length*.27);
 plan.lineTo(width*.44,-length*.4);plan.closePath();
 const body=new T.ExtrudeGeometry(plan,{depth:1.4,bevelEnabled:false,steps:1,curveSegments:4});
 body.rotateX(Math.PI/2);
 return body;
}

function ship(scene,width,length,material){
 const g=new T.Group();scene.add(g);
 part(g,hullShape(width,length),material,0,1.65,0,1,1.4,1);
 part(g,box,white,0,1.76,0,width*.87,.42,length*.72);
 part(g,box,white,0,3.4,length*.17,width*.63,3,length*.25);
 part(g,box,steel,0,4.25,length*.298,width*.57,1,.18);
 part(g,post,steel,0,6.5,length*.16,.36,4,.36);
 part(g,box,red,0,8.5,length*.16,2.6,.35,.35);
 if(length>30){
  for(const side of [-1,1])for(let i=0;i<5;i++)
   part(g,box,steel,side*width*.319,4.19,length*.067+i*1.6,.13,.85,1.2);
  part(g,box,red,0,3.0,-length*.21,width*.54,2.3,length*.30);
 }
 const wake=new T.Mesh(new T.PlaneGeometry(width*4,length*2.4),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{clock:{value:0}},
  vertexShader:'varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 t;uniform float clock;void main(){float age=t.y;float x=abs(t.x-.5);float ridge=1.-smoothstep(.009,.033,abs(x-age*.39));float turbulence=sin(age*94.+clock*6.+x*42.)*.5+.5;float foam=(ridge*.55+exp(-x*22.)*.20)*pow(1.-age,1.5)*smoothstep(0.,.07,age);gl_FragColor=vec4(.76,.91,.88,foam*(.4+.6*turbulence));}'
 }));
 wake.rotation.x=-Math.PI/2;
 wake.position.set(0,.19,length*.76);
 scene.add(wake);
 return {g,wake,length};
}

function serviceRoad(scene,route,width,material){
 const vertices=[],indices=[];
 for(let i=0;i<route.length-1;i++){
  const [x,z]=route[i],[endX,endZ]=route[i+1];
  const length=Math.hypot(endX-x,endZ-z);
  const steps=Math.ceil(length/14);
  const dx=(endX-x)/length,dz=(endZ-z)/length;
  for(let j=0;j<=steps;j++){
   const at=j/steps,px=x+(endX-x)*at,pz=z+(endZ-z)*at;
   const base=vertices.length/3;
   for(const side of [-1,1]){
    const edgeX=px+dz*width*.5*side,edgeZ=pz-dx*width*.5*side;
    vertices.push(edgeX,Math.max(6.4,ground(edgeX,edgeZ)+1.7),edgeZ);
   }
   if(j)indices.push(base-2,base,base-1,base-1,base,base+1);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geometry.setIndex(indices);geometry.computeVertexNormals();
 part(scene,geometry,material,0,0,0);
}
export function buildLandmarks(scene){
 const beaconSite=new T.Group(),port=new T.Group();
 const start=landmarks[0],light=beacon(beaconSite,start.x,start.z,1);
 const portLight=beacon(port,1589,3252,.49);
 harbor(port);
 batchStatic(beaconSite);batchStatic(port);
 scene.add(beaconSite,port);
 const road=lit(0x78807d,{side:T.DoubleSide});
 serviceRoad(scene,[[801,3259],[884,3312],[998,3326],[1120,3339],[1251,3325],[1348,3295]],13,road);
 serviceRoad(scene,[[2500,1710],[2640,1692],[2755,1784],[3060,1870],[3255,1998],[3390,2185],[3540,2272],[3890,2410]],6,lit(0xc4b18a,{side:T.DoubleSide}));
 const rotors=windFarm(scene);
 const vessels=[
  {...ship(scene,12,51,lit(0xa64f3e)),x:1022,z:2700,rx:610,rz:270,rate:.016,phase:.72},
  {...ship(scene,5.7,22,lit(0x355f68)),x:-54,z:1080,rx:355,rz:190,rate:.042,phase:1.25},
 ];
 return (time)=>{
  light.emissiveIntensity=1.2+2.1*Math.pow(Math.max(0,Math.cos(time*.84)),8);
  portLight.emissiveIntensity=1.2+1.7*Math.pow(Math.max(0,Math.cos(time*.97+1)),8);
  for(let i=0;i<rotors.length;i++)rotors[i].rotation.z=time*(.57+i*.035)+i*.71;
  for(const {g,wake,length,x,z,rx,rz,rate,phase} of vessels){
   const a=time*rate+phase;
   const yaw=Math.atan2(-rx*Math.sin(a),rz*Math.cos(a));
   g.position.set(x+rx*Math.cos(a),Math.sin(time*1.25+phase)*.38,z+rz*Math.sin(a));
   g.rotation.set(.013*Math.sin(time*1.21),yaw,.015*Math.cos(time*1.63));
   const back=length*1.39;
   wake.position.set(g.position.x-Math.sin(yaw)*back,.19,g.position.z-Math.cos(yaw)*back);
   wake.rotation.set(-Math.PI/2,0,yaw);
   wake.material.uniforms.clock.value=time;
  }
 };
}
