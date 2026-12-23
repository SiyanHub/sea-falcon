import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Dimensions are visual proportions of the four game aircraft, in scene metres.
const types={
 j10:{nose:-9.1,tail:6.8,span:5.75,body:1.13,twin:false,delta:true,fin:3.45,wingRoot:-2.65,tip:3.35,rear:5.0,paint:['#72899a','#3c556c','#acbdc3'],code:'10'},
 f16:{nose:-8.3,tail:6.45,span:5.08,body:.99,twin:false,fin:3.65,wingRoot:-1.85,tip:1.65,rear:3.60,paint:['#778d9a','#414e61','#aebdc6'],code:'16'},
 f18:{nose:-9.65,tail:7.25,span:6.07,body:1.34,twin:true,fin:3.24,wingRoot:-1.45,tip:1.35,rear:3.65,paint:['#899da9','#4a6176','#c0cbd0'],code:'18'},
 f14:{nose:-10.2,tail:8.63,span:9.13,body:1.44,twin:true,tom:true,fin:3.94,wingRoot:-1.1,tip:2.30,rear:4.20,paint:['#8397a4','#37485b','#bdc7c8'],code:'14'}
};
const material=(color,extra={})=>new T.MeshStandardMaterial({color,metalness:.34,roughness:.45,side:T.DoubleSide,...extra});
const alloy=material(0x657481,{metalness:.74}),dark=material(0x233241),silver=material(0xb9c6c8),rubber=material(0x1c242a),orange=material(0xe98237),lens=new T.MeshPhysicalMaterial({color:0x90a8a4,metalness:.40,roughness:.11,clearcoat:1,transparent:true,opacity:.46,depthWrite:false,side:T.FrontSide});
const shared=new Set([alloy,dark,silver,rubber,orange,lens]);
function add(parent,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o}
function tube(parent,z1,z2,r1,r2,m,x=0,y=0){const o=add(parent,new T.CylinderGeometry(r2,r1,z2-z1,28,1,true),m,x,y,(z1+z2)/2);o.rotation.x=Math.PI/2;return o}
function section(parent,rows,m,x=0){
 const vertices=[],uv=[],indices=[],n=32;const first=rows[0][0],length=rows.at(-1)[0]-first;
 for(const [z,cy,w,h] of rows){for(let i=0;i<=n;i++){const a=(i/n-.25)*Math.PI*2;vertices.push(w*Math.cos(a),cy+h*Math.sin(a),z);uv.push(i/n,(z-first)/length)}}
 for(let j=0;j<rows.length-1;j++)for(let i=0;i<n;i++){const a=j*(n+1)+i;indices.push(a,a+1,a+n+1,a+1,a+n+2,a+n+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return add(parent,g,m,x)
}
function poly(parent,points,m,height=.07){
 // Separate upper skin, lower skin and bevelled edge; consistent UVs across both wings.
 const p=[],uv=[];const center=points.reduce((s,a)=>s.map((v,i)=>v+a[i]/points.length),[0,0,0]);
 const push=(v)=>{p.push(...v);uv.push(.5+v[0]/20,(v[2]+8)/18)};
 const tri=(a,b,c)=>{push(a);push(b);push(c)};const below=a=>[a[0],a[1]-height,a[2]];
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];tri([center[0],center[1]+height*.48,center[2]],a,b);tri(below(center),below(b),below(a));tri(a,below(a),b);tri(b,below(a),below(b))}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return add(parent,g,m)
}
const paintCache=new Map();
function skins(k){
 if(paintCache.has(k))return paintCache.get(k);
 const a=types[k],result={};
 for(const kind of ['body','wing']){
 const c=document.createElement('canvas');c.width=c.height=768;const ctx=c.getContext('2d'),L=c.width;
 ctx.fillStyle=a.paint[0];ctx.fillRect(0,0,L,L);
 function patch(pts,col){ctx.fillStyle=col;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x*L,y*L):ctx.moveTo(x*L,y*L));ctx.closePath();ctx.fill()}
 patch([[0,0],[.52,0],[.46,.31],[.64,.49],[.29,.56],[.22,.78],[0,.86]],a.paint[1]);
 patch([[.61,0],[1,0],[1,.26],[.88,.38],[.71,.30]],a.paint[2]);patch([[1,.48],[1,1],[.52,1],[.59,.8],[.81,.73],[.73,.65]],a.paint[1]);
 patch([[0,.46],[.20,.51],[.32,.70],[.12,.65],[0,.70]],a.paint[2]);
 ctx.strokeStyle='rgba(23,39,53,.39)';ctx.lineWidth=1.4;
 for(let y=45;y<L;y+=75){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(205,y);ctx.lineTo(238,y+14);ctx.lineTo(490,y+14);ctx.lineTo(516,y-4);ctx.lineTo(L,y-4);ctx.stroke();for(let x=5;x<L;x+=12){ctx.fillStyle='rgba(220,233,229,.48)';ctx.fillRect(x,y+3,2,2)}}
 for(let x=30;x<L;x+=103){ctx.strokeRect(x,120,52,98);ctx.strokeRect(x,470,78,82);ctx.fillStyle='rgba(224,226,212,.6)';ctx.fillRect(x+3,475,19,3)}
 if(kind==='wing'){ctx.font='bold 32px Arial';ctx.fillStyle='#d4dfdb';ctx.fillText(a.code,572,401);ctx.lineWidth=6;ctx.strokeStyle='#cbd6d4';ctx.beginPath();ctx.arc(217,336,17,0,7);ctx.stroke();ctx.fillStyle='#c6743b';ctx.beginPath();ctx.arc(217,336,9,0,7);ctx.fill()}
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 result[kind]=material(0xffffff,{map:tx,metalness:.34,roughness:.52});shared.add(result[kind])
 }
 paintCache.set(k,result);return result
}
// Batch stationary skin pieces per material. Moving wings and plume assemblies stay separate.
function batch(group){const bins=new Map();for(const child of [...group.children]){if(!child.isMesh)continue;child.updateMatrix();const geo=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();geo.applyMatrix4(child.matrix);if(!bins.has(child.material))bins.set(child.material,[]);bins.get(child.material).push(geo);group.remove(child);child.geometry.dispose()}
 for(const [m,geos] of bins){add(group,mergeGeometries(geos),m);geos.forEach(g=>g.dispose())}}
function plume(parent,x,y,z){
 const group=new T.Group();group.position.set(x,y,z);parent.add(group);
 const g=new T.CylinderGeometry(.032,.61,1,30,12,true);g.rotateX(Math.PI/2);g.translate(0,0,.5);
 const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;uniform float t;void main(){float k=q.y;float core=pow(1.-k,.6);float rings=.72+.28*cos(k*29.-t*13.);vec3 color=mix(vec3(.68,.73,1.),vec3(1.,.38,.065),smoothstep(.03,.30,k));gl_FragColor=vec4(color,core*rings*(.33+.48*smoothstep(.02,.32,k)));}`});add(group,g,m);group.userData.mat=m;return group
}
export function jet(key){
 const a=types[key],skin=skins(key),o=new T.Group(),hull=new T.Group();o.add(hull);const body=a.body,b=a.tail;
 o.userData.wings=[];o.userData.flames=[];o.userData.tips=[];o.userData.tail=b;
 section(hull,[[a.nose,0,.04,.05],[a.nose+1.6,.02,.43,.37],[a.nose+2.8,.09,.66,.57]],dark);
 section(hull,[[a.nose+2.75,.09,.66,.57],[-4.75,.18,.88,.77],[-3.55,.14,1.02,.95],[-1.8,.08,body,1.03],[.8,.13,body*1.10,.96],[3.8,.18,body*.96,.83],[b-1,.1,body*.7,.65],[b,.03,.55,.52]],skin.body);
 section(hull,[[-3.3,.77,.65,.53],[-1.8,.78,.79,.63],[.5,.68,.68,.50],[3.5,.53,.48,.37],[b-.9,.34,.18,.17]],skin.body);
 const back=a.tom?-1.2:-2.18;
 const canopy=[[a.nose+2.8,.68,.1,.09],[-5.16,.77,.65,.59],[-4.32,.91,.78,.82],[-3.48,.96,.79,.82],[back,.84,.45,.42],[back+.27,.80,.04,.06]];
 section(hull,canopy.map(([z,y,w,h])=>[z,y-.01,w*1.045,h*.18]),rubber);
 for(const z of (a.tom?[-5.0,-3.30]:[-4.40])){
 const seat=add(hull,new T.BoxGeometry(.76,.79,.32),rubber,0,1.04,z+.35);seat.rotation.x=-.16;
 const pilot=add(hull,new T.SphereGeometry(.36,16,12),dark,0,1.11,z);pilot.scale.set(1.02,1.05,.72);
 const helmet=add(hull,new T.SphereGeometry(.225,16,10),silver,0,1.44,z-.045);
 const visor=add(hull,new T.SphereGeometry(.21,16,10),rubber,0,1.46,z-.116);visor.scale.set(1,.49,.82)}
 section(hull,canopy,lens);
 for(const [z,y,w,h] of [[-5.14,.79,.67,.60],...(a.tom?[[-3.48,.96,.81,.84]]:[])])section(hull,[[z-.052,y,w,h],[z+.052,y,w,h]],alloy);
 for(const s of [-1,1]){
 const wing=new T.Group();wing.position.set(s*(a.tom?1.35:.67),.06,a.tom?-.8:0);o.add(wing);o.userData.wings.push(wing);
 const width=a.span-Math.abs(wing.position.x),wingPoly=(pts,m,d)=>poly(wing,pts.map(([x,y,z])=>[s*x,y,z]),m,d);
 wingPoly([[0,.19,a.wingRoot],[width*.36,.12,a.wingRoot+.94],[width,.015,a.tip],[width-.08,.01,a.tip+1.0],[width*.59,.06,a.rear],[.2,.14,a.rear+.4]],skin.wing,.18);
 wingPoly([[width*.47,.095,a.rear-.46],[width*.87,.052,a.tip+1.03],[width*.84,.044,a.tip+1.27],[width*.46,.086,a.rear-.04]],alloy,.045);
 wingPoly([[width*.86,.072,a.tip-.40],[width,.05,a.tip],[width-.05,.048,a.tip+.84],[width*.86,.084,a.tip+.41]],orange,.035);
 if(key==='f18'||key==='f16'){
 const rail=add(wing,new T.CapsuleGeometry(.072,1.95,4,8),alloy,s*width,.04,a.tip+.36);rail.rotation.x=Math.PI*.5}
 const tip=new T.Object3D();tip.position.set(s*width,0,a.tip+.87);wing.add(tip);o.userData.tips.push(tip);
 const side=(pts,m,d)=>poly(hull,pts.map(([x,y,z])=>[s*x,y,z]),m,d);
 side([[.65,.53,a.delta?-3.55:-4.75],[a.twin?1.49:1.13,.44,-3.35],[a.twin?2.85:1.98,.18,.45],[2.52,.19,2.35],[.77,.39,3.4]],skin.wing,.23);
 for(let j=0;j<5;j++){
 const vent=add(hull,new T.BoxGeometry(.28,.039,.10),dark,s*(a.twin?1.22:.56),a.twin?.73:.85,1.79+j*.20);vent.rotation.z=s*-.22}
 const sill=add(hull,new T.BoxGeometry(.045,.12,1.52),orange,s*.795,.82,-4.06);sill.rotation.x=-.01;
 if(a.delta)side([[.78,.63,-4.08],[2.78,.57,-2.39],[2.57,.55,-1.85],[.79,.60,-2.38]],skin.wing,.105);
 else side([[.77,.18,3.48],[a.tom?4.68:3.52,.12,b-1.02],[a.tom?4.1:3.02,.10,b-.05],[.92,.22,b-.56]],skin.wing,.15);
 // Deep lips and recessed inlet interiors give the aircraft volume from the side.
 if(a.twin){const x=s*(a.tom?1.34:1.05);section(hull,[[-3.5,-.30,.62,.47],[-3.22,-.27,.77,.60],[-.62,-.16,.92,.82],[3.84,-.07,.85,.81],[b-.9,.02,.71,.67]],skin.body,x);
 const inlet=add(hull,new T.CircleGeometry(1,20),rubber,x,-.28,-3.50);inlet.scale.set(.58,.43,1)}
 if(a.twin||s===1){
 const x=a.twin?s*(a.tom?1.32:.97):0;
 if(!a.twin){section(hull,[[-4.31,-.55,.72,.32],[-4.0,-.57,.79,.53],[-2.1,-.29,.89,.68],[1.8,-.19,.91,.77],[b-.92,0,.72,.68]],skin.body);const intake=add(hull,new T.CircleGeometry(1,26),rubber,0,-.58,-4.315);intake.scale.set(.66,.30,1)}
 const tailX=a.twin?s*1.0:0,lean=a.twin?s*(a.tom?.36:1.08):0,finZ=b-4.62;
 poly(hull,[[tailX,.60,finZ-1.3],[tailX+lean*.26,1.38,finZ],[tailX+lean,a.fin,finZ+1.92],[tailX+lean,a.fin+.05,finZ+3.15],[tailX+lean*.20,.96,finZ+3.75],[tailX,.56,finZ+3.80]],skin.body,.18);
 for(const face of [-1,1]){const off=face*.065;poly(hull,[[tailX+lean*.79+off,a.fin-.59,finZ+1.53],[tailX+lean+off,a.fin+.025,finZ+1.96],[tailX+lean+off,a.fin+.055,finZ+3.14],[tailX+lean*.78+off,a.fin-.54,finZ+3.29]],dark,.012);
 poly(hull,[[tailX+lean*.73+off,a.fin-.76,finZ+1.36],[tailX+lean*.82+off,a.fin-.49,finZ+1.61],[tailX+lean*.83+off,a.fin-.48,finZ+3.31],[tailX+lean*.74+off,a.fin-.73,finZ+3.37]],orange,.008)}
 const rad=a.twin?.69:.77;
 tube(hull,b-1.02,b-.21,rad*1.14,rad*1.08,alloy,x);tube(hull,b-.23,b+.65,rad*1.10,rad*.91,dark,x);
 for(let j=0;j<16;j++){const ang=j*Math.PI/8;const petal=add(hull,new T.BoxGeometry(.13,.05,.72),alloy,x+Math.sin(ang)*rad,Math.cos(ang)*rad,b+.10);petal.rotation.z=-ang;petal.rotateX(.1)}
 const exhaustMaterial=new T.ShaderMaterial({uniforms:{boost:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 q;uniform float boost;void main(){float r=length(q),angle=atan(q.y,q.x);float blades=.5+.5*cos(angle*25.+r*14.);float ring=pow(max(0.,1.-abs(r-.62)*2.9),2.);vec3 col=mix(vec3(.20,.12,.13),vec3(.61,.26,.12),blades*.63);col+=vec3(.96,.36,.08)*ring*(.55+boost*.52);col+=vec3(.96,.61,.26)*pow(1.-r,3.)*boost;gl_FragColor=vec4(col*(boost<0.?0.21:1.),1.);}`});
 add(hull,new T.CircleGeometry(rad*.79,32),exhaustMaterial,x,0,b+.42);
 add(hull,new T.TorusGeometry(rad*.84,.08,8,28),alloy,x,0,b+.55);
 const fire=plume(o,x,0,b+.55);fire.userData.exhaust=exhaustMaterial;o.userData.flames.push(fire)
 }
 batch(wing);
 }
 batch(hull);return o
}
export function animateJet(o,p,t){
 const boost=p.boost?1:0;
 const space=!!p.velocity;
 const burn=space?(p.braking?0:boost?5.4:p.throttle>0?1.15+1.7*p.throttle:0):boost?5.4:1.03;
 for(const flame of o.userData.flames){
  flame.visible=burn>0;
  flame.scale.set(.98,.98,burn*(.96+.045*Math.sin(t*58)));
  flame.userData.mat.uniforms.t.value=t;
  flame.userData.exhaust.uniforms.boost.value=space&&!burn?-1:boost;
 }
 if(space&&!o.userData.sideJets){
  o.userData.sideJets=[-1,1].map(side=>{
   const cone=new T.ConeGeometry(.22,2.9,9);
   const glow=new T.MeshBasicMaterial({color:0x91dfff,transparent:true,opacity:.72,depthWrite:false});
   const jet=new T.Mesh(cone,glow);
   jet.position.set(side*2.8,-.14,.75);jet.rotation.z=-side*Math.PI/2;o.add(jet);
   return jet;
  });
 }
 o.userData.sideJets?.forEach((jet,index)=>{
  jet.visible=space&&Math.sign(p.strafe)===(index?-1:1);
  jet.scale.y=.76+.18*Math.sin(t*53);
 });
 if(p.model==='f14')o.userData.wings.forEach((w,i)=>w.rotation.y=(i===0?1:-1)*T.MathUtils.clamp((p.speed-112)/240,0,.84))
}
export function disposeJet(o){o.traverse(p=>{if(p.isMesh){p.geometry.dispose();if(!shared.has(p.material))p.material.dispose()}})}

