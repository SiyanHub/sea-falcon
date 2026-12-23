import * as T from 'three';
import {ground} from './world.mjs';
export function dressCoast(scene){
 let seed=21941;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 const material=c=>new T.MeshStandardMaterial({color:c,roughness:.84});
 const timber=material(0x635448),white=material(0xe7d8b0),roof=material(0x9b4a37),night=material(0x314451),red=material(0xc4553c);
 const box=new T.BoxGeometry(1,1,1),cone=new T.ConeGeometry(1,1,4),cyl=new T.CylinderGeometry(1,1,1,10);
 function piece(parent,shape,mat,x,y,z,sx,sy,sz){
 const m=new T.Mesh(shape,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
 // Beacon keeper's cottages and the little harbour on the sandy side of the island.
 for(const [x,z,angle] of [[-327,-448,.32],[-298,-433,.15],[-313,-415,.24],[-280,-400,-.45],[-244,-397,.50]]){
 const group=new T.Group();group.position.set(x,ground(x,z),z);group.rotation.y=angle;scene.add(group);
 piece(group,box,white,0,3,0,12,7,8);const top=piece(group,cone,roof,0,8,0,9.6,4.5,6.8);top.rotation.y=Math.PI/4;
 piece(group,box,night,2,2.4,4.07,1.9,4.4,.12);piece(group,box,night,-3.5,3.5,4.07,2,2,.12);piece(group,box,timber,-3.6,8,-1,1.1,5,1.3)}
 const stones=[],leaves=[],trunks=[];
 for(const [cx,cz,rx,rz] of [[-355,-470,190,235],[760,-1140,515,690],[-1080,-2030,565,730],[670,-3250,320,510]]){
 for(let i=0;i<1450;i++){
 const x=cx+(random()-.5)*rx*2.36,z=cz+(random()-.5)*rz*2.36,y=ground(x,z);
 if(y>9&&y<142&&Math.sin(x*.051)+Math.cos(z*.063)>.16){
 const r=2.4+random()*3.3;leaves.push([x,y+r*1.35,z,r,r*1.26,r*.95]);trunks.push([x,y+r*.45,z,r*.14,r*1.16,r*.14])
 }else if(y>-6&&y<9&&i%4===0){const r=1+random()*4;stones.push([x,y+.55*r,z,r*1.3,r*.9,r])}
 }}
 const palettes={trees:[0xce8550,0x9e4f38,0xc8a05c,0xa26142,0x897748],stone:[0x827f79,0x9e8777,0x8e7368]};
 function scatter(geometry,items,colors){
 const o=new T.InstancedMesh(geometry,material(0xffffff),items.length),d=new T.Object3D();
 items.forEach(([x,y,z,a,b,c],i)=>{d.position.set(x,y,z);d.scale.set(a,b,c);d.rotation.y=random()*6.28;d.updateMatrix();o.setMatrixAt(i,d.matrix);o.setColorAt(i,new T.Color(colors[i%colors.length]))});scene.add(o)}
 scatter(new T.IcosahedronGeometry(1,0),leaves,palettes.trees);scatter(cyl,trunks,[0x675647]);scatter(new T.DodecahedronGeometry(1,0),stones,palettes.stone);
 // A handful of channel marks give the eye a metre-scale reference close to the water.
 for(const [x,z] of [[-49,240],[76,-100],[-110,-590],[148,-1000],[-147,-1550]]){
 piece(scene,cyl,night,x,.25,z,1.7,.55,1.7);piece(scene,cyl,red,x,1.55,z,.69,2.5,.69);piece(scene,cyl,white,x,1.85,z,.73,.45,.73);piece(scene,cone,red,x,3.65,z,1.1,1.2,1.1)}
 for(const [x,z,angle] of [[-140,-547,-.43],[-133,-492,.15],[255,-1190,.45]]){
 const g=new T.Group();g.position.set(x,0,z);g.rotation.y=angle;scene.add(g);piece(g,new T.SphereGeometry(1,10,5),night,0,.36,0,1.9,.88,5.1);
 piece(g,cyl,timber,0,5,0,.10,10,.10);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute([0,9.8,0,0,1.8,-3.5,.35,2.1,-.2,0,9.7,.13,.35,2.1,.2,0,2.3,2.9],3));geo.computeVertexNormals();
 const sail=material(0xf2dbc0);sail.side=T.DoubleSide;g.add(new T.Mesh(geo,sail))
 }
}
