import * as T from 'three';
import {orbitSites} from './maps.mjs';

const sun=new T.Vector3(-.57,.44,-.69).normalize();
const material=(color,emissive=0)=>new T.MeshStandardMaterial({color,metalness:.47,roughness:.58,emissive,emissiveIntensity:.8});
function mesh(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
}
const planetShader=`
varying vec3 sphere;
varying vec3 worldPosition;
varying vec2 surfaceUV;
uniform vec3 sunlight;
uniform sampler2D atlas;
void main(){
 vec3 n=normalize(sphere);
 vec4 surface=texture2D(atlas,surfaceUV);
 float day=smoothstep(-.24,.55,dot(n,sunlight));
 vec3 night=vec3(.012,.025,.060)+surface.a*vec3(.62,.31,.09);
 vec3 color=surface.rgb*(.20+.80*day)+night*(1.-day);
 vec3 eye=normalize(cameraPosition-worldPosition);
 float limb=pow(1.-max(dot(eye,n),0.),5.);
 color=mix(color,vec3(.10,.43,.78),limb*(.28+.52*day));
 gl_FragColor=vec4(color,1.);
}
`;

const mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,t){const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
function hash(x,y,z){
 let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1274126177);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,z){
 const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z);
 const u=smooth(0,1,x-i),v=smooth(0,1,y-j),w=smooth(0,1,z-k);
 const lo=mix(mix(hash(i,j,k),hash(i+1,j,k),u),mix(hash(i,j+1,k),hash(i+1,j+1,k),u),v);
 const hi=mix(mix(hash(i,j,k+1),hash(i+1,j,k+1),u),mix(hash(i,j+1,k+1),hash(i+1,j+1,k+1),u),v);
 return mix(lo,hi,w);
}
function fbm(x,y,z){
 return .53*noise(x,y,z)+.26*noise(x*2.09,y*2.09,z*2.09)+.135*noise(x*4.25,y*4.25,z*4.25)+.075*noise(x*8.62,y*8.62,z*8.62);
}
function earthAtlas(){
 const width=512,height=256,texels=new Uint8Array(width*height*4);
 for(let j=0;j<height;j++){
  const polar=(1-(j+.5)/height)*Math.PI,y=Math.cos(polar),radius=Math.sin(polar);
  for(let i=0;i<width;i++){
   const phase=(i+.5)*2*Math.PI/width,x=-Math.cos(phase)*radius,z=Math.sin(phase)*radius;
   const continent=fbm(x*3.65+18.1,y*3.65+7.4,z*3.65+31);
   const relief=fbm(x*38+12,y*38+3,z*38+8);
   const land=smooth(.510,.533,continent+relief*.065);
   const lat=Math.abs(y*.84+x*.42-z*.23);
   const shore=smooth(.38,.534,continent)*.76;
   const arid=smooth(.28,.76,relief+lat*.22);
   const polarIce=smooth(.85,.96,lat+relief*.04);
   const swirl=fbm(x*13+y*3.5+4.6,y*14+7,z*13+Math.sin(y*10)*2.1+16.4);
   const cloud=smooth(.51,.76,swirl)*.89*(.79+.21*Math.cos(y*17+swirl*5));
   const offset=(i+j*width)*4;
   const ocean=[mix(.023,.08,shore),mix(.10,.35,shore),mix(.235,.50,shore)];
   const forest=[.153,.341,.23],desert=[.63,.476,.29],ice=[.78,.86,.86],haze=[.91,.94,.98];
   for(let k=0;k<3;k++){
    const ground=mix(mix(forest[k],desert[k],arid),ice[k],polarIce);
    texels[offset+k]=Math.round(255*mix(mix(ocean[k],ground,land),haze[k],cloud));
   }
   const city=smooth(.84,.97,hash(i,j,87))*land*(1-cloud)*smooth(.16,.78,relief);
   texels[offset+3]=Math.round(city*92);
  }
 }
 const texture=new T.DataTexture(texels,width,height,T.RGBAFormat);
 texture.wrapS=T.RepeatWrapping;texture.minFilter=T.LinearMipmapLinearFilter;
 texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;
 return texture;
}

function planet(parent){
 const ball=new T.SphereGeometry(59000,76,48);
 const shader=new T.ShaderMaterial({
  uniforms:{sunlight:{value:sun.clone()},atlas:{value:earthAtlas()}},
  vertexShader:'varying vec3 sphere;varying vec3 worldPosition;varying vec2 surfaceUV;void main(){surfaceUV=uv;sphere=normalize(position);vec4 w=modelMatrix*vec4(position,1.);worldPosition=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:planetShader
 });
 mesh(parent,ball,shader,4000,-67800,-44000);
 const halo=new T.ShaderMaterial({
  side:T.BackSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:'varying vec3 n;varying vec3 point;void main(){n=normalize(position);vec4 w=modelMatrix*vec4(position,1.);point=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:'varying vec3 n;varying vec3 point;void main(){vec3 a=normalize(n);float edge=abs(dot(a,normalize(cameraPosition-point)));float light=.36+.64*max(dot(a,normalize(vec3(-.57,.44,-.69))),0.);gl_FragColor=vec4(.13,.48,.92,pow(1.-edge,9.)*.50*light);}'
 });
 mesh(parent,new T.SphereGeometry(59600,72,42),halo,4000,-67800,-44000);
}

function stars(parent){
 const g=new T.BufferGeometry(),position=[],sizes=[],tones=[];
 let seed=34912;
 const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
 for(let i=0;i<2600;i++){
  const u=random()*2-1,angle=random()*Math.PI*2,ring=Math.sqrt(1-u*u),r=96000;
  position.push(Math.cos(angle)*ring*r,u*r,Math.sin(angle)*ring*r);
  sizes.push(i%83===0?3.2:.75+random()*1.31);
  tones.push(random());
 }
 g.setAttribute('position',new T.Float32BufferAttribute(position,3));
 g.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
 g.setAttribute('tone',new T.Float32BufferAttribute(tones,1));
 const m=new T.ShaderMaterial({transparent:true,depthWrite:false,
  uniforms:{ratio:{value:Math.min(devicePixelRatio,1.6)}},
  vertexShader:'attribute float size;attribute float tone;varying float hue;uniform float ratio;void main(){hue=tone;gl_PointSize=size*ratio;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float hue;void main(){float falloff=1.-smoothstep(.03,.5,length(gl_PointCoord-.5));vec3 color=mix(vec3(.62,.78,1.),vec3(1.,.85,.66),hue);gl_FragColor=vec4(color,falloff*(.48+hue*.5));}'
 });
 parent.add(new T.Points(g,m));
 const sky=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
  vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;void main(){vec3 n=normalize(d);float sun=max(0.,dot(n,normalize(vec3(-.57,.44,-.69))));float dust=pow(max(0.,1.-abs(dot(n,normalize(vec3(.33,.65,.43))))),22.);vec3 c=vec3(.012,.018,.032)+vec3(.04,.038,.067)*dust+vec3(.36,.24,.15)*pow(sun,1800.);c+=vec3(.98,.89,.72)*smoothstep(.99991,.99997,sun);gl_FragColor=vec4(c,1.);}'
 });
 const backdrop=mesh(parent,new T.SphereGeometry(126000,44,28),sky);
 backdrop.renderOrder=-20;
}

const hull=material(0xd1d9d6),framework=material(0x536477),amber=material(0xca904a),lamp=material(0xbdefff,0x52a8f2);
const box=new T.BoxGeometry(1,1,1);
const tube=new T.CylinderGeometry(1,1,1,24);
function boxAt(parent,color,x,y,z,sx,sy,sz){
 const o=mesh(parent,box,color,x,y,z);o.scale.set(sx,sy,sz);return o;
}
function capsule(parent,m,x,y,z,r,length){
 const o=mesh(parent,tube,m,x,y,z);o.scale.set(r,length,r);o.rotation.z=Math.PI/2;return o;
}
function panelSurface(){
 const c=document.createElement('canvas');c.width=192;c.height=120;const cx=c.getContext('2d');
 cx.fillStyle='#a38b6b';cx.fillRect(0,0,c.width,c.height);
 for(let j=0;j<8;j++)for(let i=0;i<12;i++){
  cx.fillStyle=(i+j)%4===0?'#244474':'#183056';cx.fillRect(2+i*16,2+j*15,14,13);
  cx.fillStyle='#395689';cx.fillRect(3+i*16,3+j*15,12,1);
 }
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
 return new T.MeshStandardMaterial({map:texture,metalness:.28,roughness:.43,side:T.DoubleSide,color:0xc0d3e4});
}
function solar(parent,surface,x,y,z,w,h){
 boxAt(parent,amber,x,y,z,w,3,h);
 const board=mesh(parent,new T.PlaneGeometry(w,h),surface,x,y+1.6,z);board.rotation.x=-Math.PI/2;
 const rear=mesh(parent,new T.PlaneGeometry(w,h),surface,x,y-1.6,z);rear.rotation.x=Math.PI/2;
}

function station(parent){
 const g=new T.Group();
 g.position.set(orbitSites[0].x,orbitSites[0].y,orbitSites[0].z);
 g.rotation.set(.20,-.25,.12);parent.add(g);
 const solarCell=panelSurface();
 boxAt(g,framework,0,0,0,700,9,12);
 for(let i=-9;i<=9;i++){
  const x=i*34;
  const beam=boxAt(g,framework,x,0,0,35,2.8,20);
  beam.rotation.y=i%2?.22:-.22;
 }
 for(const side of [-1,1]){
  capsule(g,hull,side*118,0,0,19,132);
  for(let i=0;i<5;i++)capsule(g,i%2?amber:framework,side*(75+i*23),0,0,20,4);
  for(const sign of [-1,1]){
   for(const x of [194,312]){
    const distance=side*x;
    boxAt(g,framework,distance,0,sign*81,5,4,163);
    for(let i=0;i<3;i++)solar(g,solarCell,distance,0,sign*(43+i*49),93,43);
   }
  }
 }
 capsule(g,hull,0,4,0,28,120);
 capsule(g,framework,0,4,0,31,12);
 for(let i=0;i<7;i++)boxAt(g,lamp,-42+i*14,21,19,7,3,2);
 const drum=new T.Group();drum.position.set(0,-25,-61);g.add(drum);
 mesh(drum,new T.TorusGeometry(71,5,8,64),hull);
 mesh(drum,new T.TorusGeometry(64,1.85,6,56),amber);
 for(let i=0;i<8;i++){
  const a=i*Math.PI*.25;
  const o=boxAt(drum,i%2?framework:hull,Math.cos(a)*34,Math.sin(a)*34,0,65,3,4);
  o.rotation.z=a;
  boxAt(drum,lamp,Math.cos(a)*71,Math.sin(a)*71,4,3.5,3.5,4);
 }
 capsule(drum,hull,0,0,0,10,20);
 const relay=new T.Group();
 relay.position.set(orbitSites[1].x,orbitSites[1].y,orbitSites[1].z);relay.rotation.z=.54;parent.add(relay);
 capsule(relay,hull,0,0,0,27,116);
 for(const side of [-1,1]){
  boxAt(relay,framework,0,0,side*67,13,10,134);
  solar(relay,solarCell,0,0,side*101,95,114);
 }
 const dish=mesh(relay,new T.SphereGeometry(36,24,10,0,Math.PI*2,0,Math.PI*.46),new T.MeshStandardMaterial({color:0xc5d6db,side:T.DoubleSide}),47,22,-24);
 dish.rotation.z=-.65;
 return time=>{drum.rotation.z=time*.18;relay.rotation.y=.36+time*.035};
}

export function buildOrbit(parent){
 stars(parent);
 planet(parent);
 return station(parent);
}
