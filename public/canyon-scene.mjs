import * as T from 'three';
import {canyonAxis,canyonFloor} from './maps.mjs';
import {clamp} from './world.mjs';

export function buildCanyon(parent,mobile){
 const tile=1152,steps=mobile?20:26;
 const rock=new T.Color(0x9b492f),band=new T.Color(0xb6744c),shade=new T.Color(0x593741);
 const sand=new T.Color(0xc99a62),clay=new T.Color(0x987848),wash=new T.Color(0xa17862),color=new T.Color();
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 terrainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nterrainPoint=(modelMatrix*vec4(transformed,1.)).xyz;');
  shader.fragmentShader='varying vec3 terrainPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\nfloat layers=sin(terrainPoint.y*.095+sin(terrainPoint.x*.003+terrainPoint.z*.004)*.67);float streaks=sin(terrainPoint.x*.061+terrainPoint.z*.034);diffuseColor.rgb*=.93+.08*layers+.035*streaks;');
 };
 for(let row=-11;row<11;row++)for(let col=-11;col<11;col++){
  const g=new T.PlaneGeometry(tile,tile,steps,steps);
  g.rotateX(-Math.PI/2);
  const data=g.attributes.position;
  const pigments=new Float32Array(data.count*3);
  for(let i=0;i<data.count;i++){
   const x=data.getX(i)+col*tile,z=data.getZ(i)+row*tile,y=canyonFloor(x,z);
   data.setY(i,y);
   const slope=Math.hypot(canyonFloor(x+27,z)-y,canyonFloor(x,z+27)-y)/27;
   const strata=.5+.5*Math.sin(y*.035+.66*Math.sin(z*.005+x*.004));
   const river=Math.abs(x-canyonAxis(z)+146*Math.sin(z*.0029));
   const basin=river<70;
   color.copy(sand).lerp(basin?clay:rock,clamp((y-53)/200,basin?.36:0,1))
    .lerp(band,clamp(strata*.46+y*.00015,0,.62)).lerp(shade,clamp((slope-.56)*.17,0,.41));
   color.lerp(wash,clamp(1-river/103,0,1)*.74*(1-clamp((y-60)/70,0,1)));
   color.multiplyScalar(.93+.09*Math.sin(x*.026+z*.021)*Math.sin(z*.017));
   color.toArray(pigments,i*3);
  }
  g.computeVertexNormals();g.setAttribute('color',new T.BufferAttribute(pigments,3));
  const terrain=new T.Mesh(g,material);terrain.position.set(col*tile,0,row*tile);parent.add(terrain);
 }
 const sky=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 v;void main(){vec3 n=normalize(v);float h=max(0.,n.y);float s=max(0.,dot(n,normalize(vec3(-.62,.32,-.71))));vec3 c=mix(vec3(.89,.73,.60),vec3(.32,.52,.61),smoothstep(0.,.48,h));c=mix(c,vec3(.16,.37,.53),smoothstep(.40,1.,h));c+=vec3(.16,.078,.016)*pow(s,17.)+vec3(.88,.69,.38)*smoothstep(.99962,.99994,s);gl_FragColor=vec4(c,1.);}'
 });
 parent.add(new T.Mesh(new T.SphereGeometry(41000,32,24),sky));
 rockPillars(parent);
}
function rockPillars(parent){
 let seed=83174;
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const gravel=new T.DodecahedronGeometry(1,0);
 const material=new T.MeshStandardMaterial({color:0xc17a54,flatShading:true,roughness:1});
 const rubble=new T.InstancedMesh(gravel,material,560);
 const object=new T.Object3D();
 for(let i=0;i<560;i++){
  const z=-8150+random()*10800,dir=i%2?1:-1;
  const x=canyonAxis(z)+dir*(310+random()*480),y=canyonFloor(x,z),r=3+random()**3*30;
  object.position.set(x,y+.32*r,z);object.rotation.set(random()*.8,random()*6.28,random()*.9);
  object.scale.set(r*1.36,r*.69,r);
  object.updateMatrix();rubble.setMatrixAt(i,object.matrix);
 }
 parent.add(rubble);
}
