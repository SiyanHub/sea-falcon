import * as T from 'three';
import {jet,animateJet,disposeJet} from './aircraft.mjs';
import {seaFragment} from './sea.mjs';
import {dressCoast} from './coast.mjs';
import {buildTerrain,plantForest} from './terrain.mjs';
import {buildLandmarks} from './landmarks.mjs';
import {ground,clamp} from './world.mjs';
import {maps,mapKey} from './maps.mjs';
import {buildCanyon} from './canyon-scene.mjs';
import {buildOrbit} from './orbit-scene.mjs';
const V=(x,y,z)=>new T.Vector3(x,y,z);
function mesh(parent,geo,m,x=0,y=0,z=0){const o=new T.Mesh(geo,m);o.position.set(x,y,z);parent.add(o);return o}
let seed=3707;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
export class View{
 constructor(canvas,stage){
 this.stage=stage;
 const mobile=matchMedia('(pointer: coarse)').matches;
 this.mobile=mobile;
 this.r=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:'high-performance'});
 this.r.setPixelRatio(Math.min(devicePixelRatio,mobile?1.3:1.65));this.s=new T.Scene();this.s.fog=new T.FogExp2(0xcebccc,.000055);this.c=new T.PerspectiveCamera(62,1,.3,52000);
 this.fill=new T.HemisphereLight(0xf5e9df,0x7696a4,1.70);
 this.sun=new T.DirectionalLight(0xffe1be,2.15);
 this.s.add(this.fill,this.sun);
 const env=document.createElement('canvas');env.width=512;env.height=256;const brush=env.getContext('2d'),skyLight=brush.createLinearGradient(0,0,0,256);
 for(const [height,color] of [[0,'#8791bb'],[.35,'#c9bfca'],[.46,'#fff0d9'],[.51,'#e8baa0'],[.54,'#556c79'],[.74,'#477880'],[1,'#304952']])skyLight.addColorStop(height,color);
 brush.fillStyle=skyLight;brush.fillRect(0,0,512,256);brush.fillStyle='#fff5dc';brush.fillRect(88,73,71,12);brush.fillStyle='#dbe0e2';brush.fillRect(271,53,113,7);const tex=new T.CanvasTexture(env);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace;
 const generator=new T.PMREMGenerator(this.r);this.environment=generator.fromEquirectangular(tex);this.s.environment=this.environment.texture;this.s.environmentIntensity=.78;generator.dispose();tex.dispose();
 this.worldCache=new Map();
 this.activeWorld=null;
 this.planes=new Map();this.tracers=new Map();this.sparks=[];
 this.hero=jet('f18');this.s.add(this.hero);this.lastModel='f18';this.orbit={yaw:.80,lift:.39,radius:23};this.follow='';this.time=0;
 this.lineMat=new T.LineBasicMaterial({color:0xecfaf0,vertexColors:true,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending});this.trails=new Map();
 this.pool={bullet:new T.BoxGeometry(1.3,1.3,14),missile:new T.ConeGeometry(2.1,10,6),flash:new T.IcosahedronGeometry(1,0),hot:new T.MeshBasicMaterial({color:0xffbd55}),white:new T.MeshBasicMaterial({color:0xe9fcff})};
 }
 selectWorld(key){
  if(this.activeWorld?.key===key)return;
  if(this.activeWorld)this.activeWorld.layer.removeFromParent();
  let world=this.worldCache.get(key);
  if(!world){
   const layer=new T.Group();
   world={key,layer,water:null,update:null};
   if(key==='coast')Object.assign(world,this.buildCoast(layer));
   if(key==='canyon')buildCanyon(layer,this.mobile);
   if(key==='orbit')world.update=buildOrbit(layer);
   this.worldCache.set(key,world);
  }
  const space=key==='orbit',desert=key==='canyon';
  this.s.fog=space?null:new T.FogExp2(desert?0xd9a883:0xcebccc,desert?.000105:.000055);
  this.s.environmentIntensity=space?.26:.78;
  this.fill.color.setHex(space?0xcfdeff:0xf5e9df);
  this.fill.groundColor.setHex(space?0x4c72a0:desert?0xb1694a:0x7696a4);
  this.fill.intensity=space?.88:desert?1.30:1.70;
  this.sun.color.setHex(space?0xfff2d6:desert?0xffe0ad:0xffe1be);
  this.sun.intensity=space?2.50:desert?2.48:2.15;
  this.sun.position.set(-5200,space?3900:2700,-7600);
  this.c.far=space?157000:52000;
  this.c.updateProjectionMatrix();
  this.s.add(world.layer);
  this.activeWorld=world;
 }
 buildCoast(layer){
 const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 v;void main(){vec3 d=normalize(v);float h=max(0.,d.y);float s=max(0.,dot(d,normalize(vec3(-.52,.27,-.76))));vec3 c=mix(vec3(.86,.75,.77),vec3(.60,.57,.73),smoothstep(0.,.40,h));c=mix(c,vec3(.27,.43,.65),smoothstep(.25,.93,h));c+=vec3(.20,.14,.08)*pow(s,18.)+vec3(.8,.66,.38)*smoothstep(.99935,.99985,s);gl_FragColor=vec4(c,1.);}`});
 mesh(layer,new T.SphereGeometry(37000,48,32),sky);
 const mapSize=512,coast=new Uint8Array(mapSize*mapSize);
 for(let z=0;z<mapSize;z++)for(let x=0;x<mapSize;x++){
 const depth=ground(((x+.5)/mapSize-.5)*26000,((z+.5)/mapSize-.5)*26000);
 coast[z*mapSize+x]=Math.round(255*clamp((depth+48)/62,0,1))}
 const shore=new T.DataTexture(coast,mapSize,mapSize,T.RedFormat);shore.magFilter=T.LinearFilter;shore.minFilter=T.LinearFilter;shore.needsUpdate=true;
 const water=new T.ShaderMaterial({uniforms:{time:{value:0},shore:{value:shore},aircraft:{value:V(0,9000,0)},heading:{value:0}},vertexShader:'varying vec3 pos;void main(){vec4 p=modelMatrix*vec4(position,1.);pos=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:seaFragment});
 let sea=mesh(layer,new T.PlaneGeometry(67000,67000),water);sea.rotation.x=-Math.PI/2;
 buildTerrain(layer,this.mobile);
 plantForest(layer);dressCoast(layer);this.horizon(layer);
 const coastUpdate=buildLandmarks(layer);
 const cloudBands=this.clouds(layer);
 return {water,update:time=>{
  coastUpdate(time);
  for(const {sprite,x,z,drift} of cloudBands){
   sprite.position.x=x+Math.sin(time*.008)*drift*55;
   sprite.position.z=z+Math.sin(time*.004)*drift*31;
  }
 }};
 }
 horizon(layer){
 const g=new T.PlaneGeometry(42000,6000,240,36);g.rotateX(-Math.PI/2);const p=g.attributes.position,col=[],stone=new T.Color(),slate=new T.Color(0x766e86),snow=new T.Color(0xf3e6df);
 const peaks=[[-19000,2400],[-15500,2900],[-13300,1930],[-9400,2170],[-7200,3180],[-4900,2040],[-3180,2880],[-1100,1680],[970,2430],[3500,3420],[6170,2310],[8350,3010],[11300,2150],[14400,3260],[17900,2140],[20200,3000]];
 for(let i=0;i<p.count;i++){
 const x=p.getX(i),z=p.getZ(i),axis=z+240*Math.sin(x*.0012);
 let peak=0;for(const [px,top] of peaks){const off=x-px;peak=Math.max(peak,top-Math.abs(off)*(off<0?.83:1.10))}
 const ridge=1-Math.abs(axis)/3200;
 const cut=Math.sin(x*.0034+z*.0020)+.5*Math.sin(x*.0083+z*.0045);
 const y=-180+Math.max(0,ridge)*(peak+cut*100)*1.23;p.setXYZ(i,x,y,z-16700);
 const ledge=250*Math.sin(x*.0028+axis*.0025)+160*Math.sin(x*.006-axis*.004);
 stone.copy(slate).lerp(snow,clamp((y-1080+ledge)/240,0,1));stone.multiplyScalar(.91+.09*Math.sin(x*.002+z*.0018));col.push(stone.r,stone.g,stone.b)}
 g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();mesh(layer,g,new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1}));
 }
 clouds(layer){
 const materials=[];
 for(let variant=0;variant<6;variant++){
 const c=document.createElement('canvas');c.width=300;c.height=112;const ctx=c.getContext('2d'),pixels=ctx.createImageData(c.width,c.height);
 const lobes=Array.from({length:8},(_,i)=>({x:42+i*29+rand()*8,y:58-rand()*14,r:15+rand()*21}));
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
 const wx=x+3.3*Math.sin(y*.098+variant)+1.6*Math.sin(x*.19+y*.14),wy=y+2.8*Math.cos(x*.068+variant)+1.1*Math.cos(x*.24+y*.09);
 let density=-100,bulge=0;for(const l of lobes){
 const dx=(wx-l.x)*.88,dy=wy-l.y;const d=l.r-Math.hypot(dx,dy);if(d>density){density=d;bulge=(wy-l.y)/l.r}}
 const base=78+3.5*Math.sin(x*.062)+1.8*Math.cos(x*.15);density=Math.min(density,base-wy);
 const k=clamp((y-27)/54*.70+bulge*.22+.06*Math.sin(x*.035+y*.10),0,1),offset=(y*c.width+x)*4;
 const shadow=k*k;pixels.data[offset]=255-57*shadow;pixels.data[offset+1]=239-56*shadow;pixels.data[offset+2]=217-22*shadow;
 pixels.data[offset+3]=Math.round(248*clamp((density+1.5)/3.5,0,1))}
 ctx.putImageData(pixels,0,0);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;materials.push(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}))
 }
 const cloudBands=[];
 for(let i=0;i<76;i++){const s=new T.Sprite(materials[i%6]);s.position.set((rand()-.5)*44000,950+rand()*2500,(rand()-.5)*43000);let w=1000+rand()*3900;s.scale.set(w,w*(.24+rand()*.20),1);layer.add(s);cloudBands.push({sprite:s,x:s.position.x,z:s.position.z,drift:6+rand()*12})}
 return cloudBands;
 }
 pose(o,p,dt,immediate=false){
 let k=immediate?1:1-Math.exp(-dt*18);o.position.lerp(V(p.x,p.y,p.z),k);const q=p.attitude?new T.Quaternion(p.attitude.x,p.attitude.y,p.attitude.z,p.attitude.w):new T.Quaternion().setFromEuler(new T.Euler(p.pitch,-p.yaw,p.bank,'YXZ'));o.quaternion.slerp(q,k);
 animateJet(o,p,this.time);
 }
 draw(dt,state,id,view,model,previewMap='coast'){
 const key=mapKey(state?.cfg?.map??previewMap);
 this.selectWorld(key);
 const world=this.activeWorld,space=key==='orbit';
 this.time+=dt;const W=innerWidth,H=innerHeight;if(this.width!==W||this.height!==H){this.r.setSize(W,H,false);this.c.aspect=W/H;this.c.updateProjectionMatrix();this.width=W;this.height=H}
 world.update?.(this.time);
 this.hero.visible=!state;
 if(world.water){
  world.water.uniforms.time.value=this.time;
  world.water.uniforms.aircraft.value.y=9999;
 }
 if(!state){
 if(this.lastModel!==model){this.s.remove(this.hero);disposeJet(this.hero);this.hero=jet(model);this.s.add(this.hero);this.lastModel=model}
 animateJet(this.hero,{model,speed:170,boost:false},this.time);
 const [x,y,z]=maps[key].preview;
 this.hero.position.set(x,y+Math.sin(this.time*.57)*.75,z);
 this.hero.rotation.set(.035,-.56,.12+Math.sin(this.time*.24)*.025,'YXZ');
 const bounds=this.stage.getBoundingClientRect();
 const offsetX=W*.5-bounds.left-bounds.width*.50;
 const offsetY=H*.5-bounds.top-bounds.height*.51;
 const galleryFov=54;
 const previous=this.c.view;
 if(this.c.fov!==galleryFov||!previous?.enabled||previous.fullWidth!==W||previous.fullHeight!==H||previous.offsetX!==offsetX||previous.offsetY!==offsetY){
  this.c.fov=galleryFov;
  this.c.setViewOffset(W,H,offsetX,offsetY,W,H);
 }
 const orbit=this.orbit,az=orbit.yaw+(key==='canyon'?-.58:0)+.035*Math.sin(this.time*.21);
 const distance=orbit.radius*Math.max(.84,H/Math.max(1,bounds.width)*.93,H/Math.max(1,bounds.height)*.43);
 const horizontal=Math.cos(orbit.lift)*distance;
 this.c.up.set(0,1,0);
 this.c.position.copy(this.hero.position).add(V(Math.sin(az)*horizontal,Math.sin(orbit.lift)*distance,Math.cos(az)*horizontal));
 this.c.lookAt(this.hero.position);
 this.follow='';
 }else{
 if(this.c.view?.enabled)this.c.clearViewOffset();
 let target=state.pilots.find(p=>p.id===id)||state.pilots[0];if(!target)return;
 for(const p of state.pilots){
 let o=this.planes.get(p.id);if(!o||o.userData.key!==p.model){if(o){this.s.remove(o);disposeJet(o)}o=jet(p.model);o.userData.key=p.model;this.planes.set(p.id,o);this.s.add(o);this.pose(o,p,dt,true)}
 if(o.position.distanceTo(V(p.x,p.y,p.z))>190)this.pose(o,p,dt,true);else this.pose(o,p,dt);o.visible=p.alive&&!(p.id===target.id&&view==='cockpit');
 }
 if(!space)this.wakes(state,dt);
 const plane=this.planes.get(target.id),cockpit=view==='cockpit',q=plane.quaternion;
 if(world.water){world.water.uniforms.aircraft.value.copy(plane.position);world.water.uniforms.heading.value=target.yaw}
 const offset=cockpit?V(0,1.83,-4.15):V(Math.sin(target.bank)*2.8,7.9,26),destination=offset.applyQuaternion(q).add(plane.position);
 const low=space?0:clamp((85-target.y)/85,0,1);const fov=(cockpit?65:59)+(W/H<.78?13:0)+clamp((target.speed-145)/150,0,1)*5+(target.boost?5+low*2:0);if(Math.abs(this.c.fov-fov)>.02){this.c.fov+=(fov-this.c.fov)*(1-Math.exp(-dt*4));this.c.updateProjectionMatrix()}
 this.c.position.copy(destination);
 if(cockpit){
  this.c.quaternion.copy(q);
 }else{
  const up=V(0,1,0).applyQuaternion(q);
  this.c.up.copy(up).lerp(V(0,1,0),space?0:target.attitude?Math.max(0,up.y)*.62:.66);
  this.c.lookAt(V(0,-3.25,-115).applyQuaternion(q).add(plane.position));
 }
 this.follow=id;
 }
 for(const [key,o] of this.planes)if(!state?.pilots.some(p=>p.id===key)){this.s.remove(o);disposeJet(o);this.planes.delete(key)}
 for(const [key,t] of this.trails)if(!state?.pilots.some(p=>p.id===t.id&&p.alive)){this.s.remove(t.line);t.line.geometry.dispose();this.trails.delete(key)}
 const shots=state?.shots||[];for(const s of shots){let o=this.tracers.get(s.id);if(!o){o=mesh(this.s,s.guided?this.pool.missile:this.pool.bullet,s.guided?this.pool.white:this.pool.hot);this.tracers.set(s.id,o)}o.position.set(s.x,s.y,s.z);o.quaternion.setFromUnitVectors(s.guided?V(0,1,0):V(0,0,1),V(s.dx,s.dy,s.dz))}
 for(const [i,o] of this.tracers)if(!shots.some(s=>s.id===i)){this.s.remove(o);this.tracers.delete(i)}
 for(const e of this.sparks){e.age+=dt;e.o.position.addScaledVector(e.v,dt);e.o.scale.setScalar(Math.max(0,e.size*(1-e.age/e.life)));if(e.age>=e.life)this.s.remove(e.o)}this.sparks=this.sparks.filter(e=>e.age<e.life);this.r.render(this.s,this.c)
 }
 burst(e){let big=e.kind==='down';for(let i=0;i<(big?24:5);i++){let o=mesh(this.s,this.pool.flash,i%3?this.pool.hot:this.pool.white,e.x,e.y,e.z);this.sparks.push({o,v:V((rand()-.5)*65,(rand()-.33)*64,(rand()-.5)*65),age:0,size:big?3+rand()*6:1.7,life:big?.85:.23})}}
 wakes(state,dt){
 for(const p of state.pilots){if(!p.alive)continue;const o=this.planes.get(p.id);
 for(const side of [-1,1]){const key=p.id+':'+side;let t=this.trails.get(key);
 if(!t){const g=new T.BufferGeometry();const pos=new T.Float32BufferAttribute(new Float32Array(48*3),3),colors=pos.clone();g.setAttribute('position',pos);g.setAttribute('color',colors);g.setDrawRange(0,0);const line=new T.Line(g,this.lineMat);line.frustumCulled=false;this.s.add(line);t={id:p.id,line,points:[],last:-1};this.trails.set(key,t)}
 let tip=o.userData.tips[side<0?0:1].getWorldPosition(V(0,0,0));
 if(t.points[0]?.p.distanceTo(tip)>180)t.points=[];
 if(this.time-t.last>.029){t.points.unshift({p:tip,t:this.time});t.last=this.time}
 t.points=t.points.filter(a=>this.time-a.t<1.15).slice(0,47);const g=t.line.geometry;
 t.points.forEach((a,i)=>{g.attributes.position.setXYZ(i,a.p.x,a.p.y,a.p.z);const b=(1-(this.time-a.t)/1.15)*(.35+.45*Math.abs(Math.sin(p.bank))+(p.boost?.2:0));g.attributes.color.setXYZ(i,b,b,b)});g.attributes.position.needsUpdate=true;g.attributes.color.needsUpdate=true;g.setDrawRange(0,t.points.length)
 }}}
 screen(p){const v=V(p.x,p.y,p.z).project(this.c);return {x:(v.x+1)*innerWidth/2,y:(1-v.y)*innerHeight/2,show:v.z<1&&v.z>-1&&Math.abs(v.x)<.98&&Math.abs(v.y)<.94}}
}
