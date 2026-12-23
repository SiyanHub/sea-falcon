import * as T from 'three';
import {islands,ground,clamp} from './world.mjs';

const palette={
 autumn:[0xb27f4e,0x9d5f41,0x7a7463,0xe8c58b],
 green:[0x74875a,0x55764f,0x777e6b,0xdbcb98],
 snow:[0x607066,0x5d6178,0x706c82,0xbbbfc2],
 basalt:[0x6b6757,0x544a56,0x524451,0x9f9584],
 shoal:[0xd4bd84,0xb19c69,0x938569,0xf5dfaa],
 harbor:[0x93916b,0xb29466,0x737d76,0xd4bf91],
};
const colors=Object.fromEntries(Object.entries(palette).map(([k,values])=>[k,values.map(v=>new T.Color(v))]));
const snow=new T.Color(0xeff2eb),ice=new T.Color(0xa9c8d2);
const tileSize=768,detail=32;

function coarseIndices(size){
 const indices=[];
 const n=detail+1;
 for(let z=0;z<detail;z+=size)for(let x=0;x<detail;x+=size){
  const top=z*n+x,left=top+size*n,right=top+size,bottom=left+size;
  if(x&&z&&x+size<detail&&z+size<detail){
   indices.push(top,left,right,left,bottom,right);
   continue;
  }
  const border=[top];
  if(x===0)for(let i=1;i<size;i++)border.push(top+i*n);
  border.push(left);
  if(z+size===detail)for(let i=1;i<size;i++)border.push(left+i);
  border.push(bottom);
  if(x+size===detail)for(let i=1;i<size;i++)border.push(bottom-i*n);
  border.push(right);
  if(z===0)for(let i=1;i<size;i++)border.push(right-i);
  const middle=top+(size/2)*(n+1);
  for(let i=0;i<border.length;i++)indices.push(middle,border[i],border[(i+1)%border.length]);
 }
 return new T.Uint16BufferAttribute(indices,1);
}

export function buildTerrain(scene,mobile){
 const tiles=new Map();
 for(const [cx,cz,rx,rz] of islands){
  for(let z=Math.floor((cz-rz*1.35)/tileSize);z<=Math.floor((cz+rz*1.35)/tileSize);z++)
   for(let x=Math.floor((cx-rx*1.35)/tileSize);x<=Math.floor((cx+rx*1.35)/tileSize);x++)
    tiles.set(x+'/'+z,[x*tileSize,z*tileSize]);
 }
 const surface={},shade=new T.Color(),step=tileSize/detail;
 const terrainMaterial=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.96});
 const lods=[coarseIndices(2),coarseIndices(4)];
 for(const [x0,z0] of tiles.values()){
  const geometry=new T.PlaneGeometry(tileSize,tileSize,detail,detail);
  geometry.rotateX(-Math.PI/2);
  const pos=geometry.attributes.position;
  const tints=new Float32Array(pos.count*3);
  let highest=-50;
  for(let i=0;i<pos.count;i++){
   const x=x0+tileSize*.5+pos.getX(i),z=z0+tileSize*.5+pos.getZ(i);
   const y=ground(x,z,surface);
   highest=Math.max(highest,y);
   pos.setY(i,y);
   const k=surface.biome;
   const [base,patch,stone,shore]=colors[k];
   const pattern=.5+.22*Math.sin(x*.008+.95*Math.sin(z*.014))+.22*Math.cos(z*.006-x*.005);
   const grade=Math.hypot(y-ground(x+step,z),y-ground(x,z+step))/step;
   shade.copy(base).lerp(patch,clamp(pattern,0,1)).lerp(stone,clamp((grade-.24)*.75+Math.max(0,y-225)*.001,0,.96));
   if(k==='basalt'){
    const bedding=Math.sin(y*.088+x*.003+z*.002);
    shade.lerp(stone,clamp(grade*.95,.18,.80)).multiplyScalar(.88+.11*bedding+.072*Math.sin(y*.031));
   }
   if(k==='snow'){
    const frost=clamp((y-290+75*Math.sin(x*.006+z*.004))/240,0,1);
    shade.lerp(ice,clamp((y-210)/490,0,1)*.35).lerp(snow,frost*clamp(1.33-grade*.5,.31,1));
    if(x>1570&&x<3800&&y>88){
     const progress=(3800-x)/2230;
     const axis=-4550+460*progress+87*Math.sin(progress*7);
     const width=67+114*Math.sin(progress*Math.PI);
     const edge=1-clamp((Math.abs(z-axis)-width*.53)/width,0,1);
     shade.lerp(ice,edge*.84).multiplyScalar(1-edge*.16*Math.pow(Math.sin(y*.065+z*.038),4));
    }
   }
   shade.lerp(shore,1-clamp(y/(k==='basalt'?11:23),0,1));
   shade.multiplyScalar(.965+.035*Math.sin(x*.081+z*.067)*Math.sin(z*.096));
   shade.toArray(tints,i*3);
  }
  if(highest<-7){geometry.dispose();continue}
  geometry.setAttribute('color',new T.BufferAttribute(tints,3));
  geometry.computeVertexNormals();
  const tile=new T.LOD();
  tile.position.set(x0+tileSize*.5,0,z0+tileSize*.5);
  tile.addLevel(new T.Mesh(geometry,terrainMaterial),0);
  for(const [i,index] of lods.entries()){
   const distant=new T.BufferGeometry();
   for(const [name,attribute] of Object.entries(geometry.attributes))distant.setAttribute(name,attribute);
   distant.setIndex(index);
   tile.addLevel(new T.Mesh(distant,terrainMaterial),i===0?(mobile?1250:1800):(mobile?3100:4400),.10);
  }
  scene.add(tile);
 }
}

export function seedRandom(seed){
 return ()=>{
  seed=(seed*1664525+1013904223)>>>0;
  return seed/4294967296;
 };
}

export function plantForest(scene){
 const random=seedRandom(144);
 const palettes={
  autumn:[0x86683d,0x986134,0x58654b,0xb37d3e,0x784d3c],
  green:[0x425c46,0x56674b,0x6b8250,0x749159],
  harbor:[0x677451,0x546a46,0x817951],
  snow:[0x47625d,0x4f6259,0x77938b],
  basalt:[0x667052,0x727158],
 };
 for(const [cx,cz,rx,rz,,kind] of islands){
  if(kind==='shoal'||kind==='basalt'&&rx<160)continue;
  const p=palettes[kind],trees=[];
  const count=rx<350?310:Math.min(1500,Math.round(rx*.95));
  for(let i=0;i<count;i++){
   const x=cx+(random()-.5)*rx*2.15,z=cz+(random()-.5)*rz*2.15,y=ground(x,z);
   const grove=Math.sin(x*.027+Math.sin(z*.01))+Math.cos(z*.034-x*.011);
   const regionHeight=kind==='snow'?300:kind==='basalt'?135:340;
   if(y<12||y>regionHeight||grove<.10||Math.hypot(ground(x+4,z)-y,ground(x,z+4)-y)>3.5)continue;
   const scale=3.4+random()*7.5;
   trees.push([x,y,z,scale]);
  }
  if(!trees.length)continue;
  const geometry=new T.ConeGeometry(1,3,5);
  const material=new T.MeshStandardMaterial({color:0xffffff,roughness:.90});
  const forest=new T.InstancedMesh(geometry,material,trees.length);
  const transform=new T.Object3D();
  for(let i=0;i<trees.length;i++){
   const [x,y,z,size]=trees[i];
   transform.position.set(x,y+size*1.25,z);
   transform.rotation.y=random()*Math.PI*2;
   transform.scale.set(size*.7,size,size*.7);
   transform.updateMatrix();
   forest.setMatrixAt(i,transform.matrix);
   forest.setColorAt(i,new T.Color(p[i%p.length]));
  }
  scene.add(forest);
 }
}
