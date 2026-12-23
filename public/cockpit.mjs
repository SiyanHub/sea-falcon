import {clamp,models,forward} from './world.mjs';
let cache=null;
function path(c,points,fill,stroke,width=1){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
 if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function gradient(c,x,y,xx,yy,colors){const g=c.createLinearGradient(x,y,xx,yy);colors.forEach(([k,v])=>g.addColorStop(k,v));return g}
function label(c,str,x,y,size,color='#d7dcd2'){c.textAlign='center';c.fillStyle=color;c.font='600 '+size+'px Consolas,monospace';c.fillText(str,x,y)}
function circle(c,x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
function screw(c,x,y,r){circle(c,x,y,r,'#131e24');circle(c,x-.3,y-.5,r*.83,'#7a8583');c.strokeStyle='#354247';c.lineWidth=.9;c.beginPath();c.moveTo(x-r*.5,y+r*.35);c.lineTo(x+r*.5,y-r*.35);c.stroke()}
function staticArt(w,h,key){
 const sheet=document.createElement('canvas');sheet.width=w;sheet.height=h;const c=sheet.getContext('2d');
 const size=Math.min(w/1100,h/640),sx=x=>w/2+x*size,sy=y=>h+y*size;
 // The frame fades into the transparent canopy; the middle of the sight stays clear.
 for(const side of [-1,1]){c.save();if(side===1){c.translate(w,0);c.scale(-1,1)}
 const end=key==='f14'?.129:.084;const lx=w*end;
 c.beginPath();c.moveTo(-14,h*.235);c.bezierCurveTo(w*.036,h*.34,lx*.5,h*.63,lx,h*.91);c.lineTo(lx+12*size,h*.915);c.bezierCurveTo(w*.063,h*.50,w*.026,h*.30,-8,h*.214);c.closePath();c.fillStyle=gradient(c,0,0,lx,0,[[0,'#16262f'],[.50,'#41515b'],[.70,'#23343b'],[.97,'#79888b'],[1,'#252f37']]);c.fill();c.restore()}
 c.save();c.translate(w/2,h);c.scale(size,size);
 const panelTop=[[-w/size/2,-62],[-385,-110],[-291,-135],[-157,-138],[-128,-155],[-99,-162],[99,-162],[128,-155],[157,-138],[291,-135],[385,-110],[w/size/2,-62]];
 const silhouette=[...panelTop,[w/size/2,1],[-w/size/2,1]];
 path(c,silhouette,gradient(c,0,-162,0,0,[[0,'#65747b'],[.065,'#34424c'],[.12,'#1a242c'],[.24,'#445058'],[.83,'#29343c'],[1,'#1b2930']]),'#14222a',2);
 c.save();c.clip();for(let i=0;i<900;i++){let x=((i*16807)%773)/773*w/size-w/size/2,y=-((i*9277)%163);
 c.fillStyle=i%2?'rgba(218,226,220,.065)':'rgba(7,13,20,.15)';c.fillRect(x,y,2+(i%4),.8)}c.restore();
 // Folded metal coaming, HUD projector and mounting brackets.
 path(c,[[-145,-141],[-114,-161],[-92,-165],[90,-165],[118,-160],[146,-141],[120,-136],[-118,-136]],'#202e36','#778387',1.1);
 path(c,[[-82,-161],[-64,-170],[60,-170],[82,-161]],'#263a41','#6c7d7d');
 for(const side of [-1,1]){
 const x=side*246;path(c,[[x-63,-118],[x+63,-118],[x+66,-14],[x-66,-14]],'#202b30','#728185',1);
 c.fillStyle='#101c22';c.fillRect(x-47,-108,94,79);
 c.fillStyle=gradient(c,0,-108,0,-29,[[0,'#142e2d'],[1,'#23413c']]);c.fillRect(x-43,-104,86,71);
 for(let j=0;j<5;j++){c.fillStyle='#87938e';c.fillRect(x-46+j*21,-24,9,3);c.fillStyle='#515e62';c.fillRect(x-57,-99+j*15,6,6);c.fillRect(x+51,-99+j*15,6,6)}
 for(const xx of [-57,57])for(const yy of [-112,-12])screw(c,x+xx,yy,2);
 }
 for(let i=0;i<7;i++){const x=(i-3)*23;const y=-128;c.fillStyle=i===0?'#735840':i===6?'#6a4434':'#3b4c48';c.fillRect(x-10,y,20,8);label(c,['SYS','NAV','ATT','HUD','OIL','PWR','FUEL'][i],x,y+6,5,'#c6c7ab')}
 for(const x of [-407,-354,-166,166,354,407])screw(c,x,-80,3.4);
 label(c,models[key].label+'   /   FLIGHT SYSTEMS',0,-10,8,'#9ca9a7');c.restore();
 return {sheet,size}
}
function dial(c,x,y,r,name,value,range,att,p){
 const bezel=gradient(c,x-r,y-r,x+r,y+r,[[0,'#c3c7bf'],[.19,'#6c7a7c'],[.42,'#1c252d'],[.82,'#637278'],[1,'#27363d']]);
 circle(c,x,y,r+4,bezel);circle(c,x,y,r+1,'#111d24');c.save();c.beginPath();c.arc(x,y,r-1,0,7);c.clip();
 if(att){c.save();c.translate(x,y);c.rotate(p.bank);const dy=clamp(p.pitch*r,-r,r);
 c.fillStyle='#5c8a9e';c.fillRect(-2*r,-3*r,4*r,3*r+dy);c.fillStyle='#9b6c46';c.fillRect(-2*r,dy,4*r,3*r);c.fillStyle='#efe9d6';c.fillRect(-r,dy-1,2*r,2);
 for(let j=-2;j<=2;j++){c.fillRect(-r*.2,dy+j*r*.24,r*.4,1)}c.restore();
 path(c,[[x-r*.72,y],[x-r*.22,y],[x,y+r*.16],[x+r*.22,y],[x+r*.72,y]],null,'#f8cd84',2);
 }else{
 for(let i=0;i<=24;i++){const a=2.3+i*4.8/24;c.strokeStyle='#c4cfca';c.lineWidth=i%3===0?1.6:.8;c.beginPath();c.moveTo(x+Math.cos(a)*(r-2),y+Math.sin(a)*(r-2));c.lineTo(x+Math.cos(a)*(r-(i%3?4:7)),y+Math.sin(a)*(r-(i%3?4:7)));c.stroke();
 if(i%6===0)label(c,String(Math.round(i*range/24)),x+Math.cos(a)*r*.65,y+Math.sin(a)*r*.65+2,r*.21)}
 const a=2.3+clamp(value/range,0,1)*4.8;path(c,[[x-Math.sin(a)*2.4,y+Math.cos(a)*2.4],[x+Math.cos(a)*(r-5),y+Math.sin(a)*(r-5)],[x+Math.sin(a)*2.4,y-Math.cos(a)*2.4]],'#f1c66f');circle(c,x,y,2.8,'#b8bbad');
 }
 label(c,name,x,y+r*.57,r*.20,att?'#ffefd2':'#c7d0c7');c.restore()
}
export function cockpit(c,w,h,p,s){
 if(!cache||cache.sheet.width!==w||cache.sheet.height!==h||cache.key!==p.model){cache=staticArt(w,h,p.model);cache.key=p.model}
 c.drawImage(cache.sheet,0,0);const u=cache.size;c.save();c.translate(w/2,h);c.scale(u,u);
 dial(c,-135,-70,30,'KM/H',p.speed*3.6,1200,false,p);dial(c,-49,-74,37,'ATT',0,1,true,p);
 if(p.velocity){
  const f=forward(p),v=p.velocity;
  const offset=p.speed>1?Math.acos(clamp((v.x*f.x+v.y*f.y+v.z*f.z)/p.speed,-1,1))*180/Math.PI:0;
  dial(c,43,-74,32,'DRIFT°',offset,180,false,p);
 }else dial(c,43,-74,32,'ALT m',p.y,1800,false,p);
 dial(c,127,-70,28,'THR %',Math.abs(p.throttle)*100,100,false,p);
 const green='#9bc8a4';c.strokeStyle='#557e6e';c.lineWidth=1;
 for(const r of [10,20,30]){c.beginPath();c.arc(-246,-71,r,0,7);c.stroke()}c.beginPath();c.moveTo(-280,-71);c.lineTo(-212,-71);c.moveTo(-246,-101);c.lineTo(-246,-40);c.stroke();
 for(const t of s.pilots){if(!t.alive||t.id===p.id)continue;const a=t.x-p.x,b=t.z-p.z;let x=(a*Math.cos(p.yaw)+b*Math.sin(p.yaw))*.02,y=(-a*Math.sin(p.yaw)+b*Math.cos(p.yaw))*.02;
 if(Math.hypot(x,y)<30){c.fillStyle=t.team===p.team?green:'#ffc080';c.fillRect(-248+x,-73+y,4,4)}}
 label(c,'NAV',-276,-94,6,green);label(c,'▲',-246,-67,9,green);
 for(const [i,[name,value]] of [['ENG',Math.round(p.throttle*100)],['HULL',p.hp],['TEMP',Math.round(p.heat*100)]].entries()){
 const y=-88+i*18;label(c,name,222,y,7,green);c.fillStyle='#355249';c.fillRect(238,y-5,38,4);c.fillStyle=green;c.fillRect(238,y-5,38*clamp(value/100,0,1),4)}
 c.restore();
}
