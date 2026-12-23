import {clamp} from './world.mjs';
import {maps} from './maps.mjs';

const cache=new Map();
function baseChart(key){
 const {floor,radius}=maps[key],span=radius*2.06;
 const image=document.createElement('canvas');
 image.width=image.height=340;
 const c=image.getContext('2d'),size=image.width,pixels=c.createImageData(size,size),surface={};
 if(!floor){
  c.fillStyle='#111b31';c.fillRect(0,0,size,size);
  return image;
 }
 const palette={autumn:[151,109,70],green:[104,135,90],snow:[160,183,188],basalt:[110,97,111],shoal:[210,181,113],harbor:[163,150,106]};
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
  const y=floor((x+.5-size/2)*span/size,(z+.5-size/2)*span/size,surface);
  const coast=clamp((y+49)/49,0,1);
  const land=key==='canyon'?(y<78?[177,149,109]:[139,74,57]):palette[surface.biome];
  const moss=clamp(y/950,0,1),shading=y>0?(.93+.10*Math.cos(y*.012)):1;
  const color=y>0?land.map(v=>Math.round((v+(224-v)*moss*.72)*shading)):[17+38*coast,53+72*coast,69+60*coast];
  const p=(x+z*size)*4;pixels.data[p]=color[0];pixels.data[p+1]=color[1];pixels.data[p+2]=color[2];pixels.data[p+3]=255;
 }
 c.putImageData(pixels,0,0);
 return image;
}

export function drawChart(canvas,p,selected,key='coast'){
 const map=maps[key],span=map.radius*2.06;
 const project=(value,size)=>size*(.5+value/span);
 if(!cache.has(key))cache.set(key,baseChart(key));
 const terrainMap=cache.get(key);
 const c=canvas.getContext('2d'),size=canvas.width,center=size/2;
 c.drawImage(terrainMap,0,0,size,size);
 c.strokeStyle='#bfd9d837';c.lineWidth=1;c.beginPath();
 for(let i=-2;i<=2;i++){
  const x=project(i*5000,size);c.moveTo(x,0);c.lineTo(x,size);c.moveTo(0,x);c.lineTo(size,x);
 }
 c.stroke();c.beginPath();c.setLineDash([5,5]);c.arc(center,center,size*map.radius/span,0,Math.PI*2);c.stroke();c.setLineDash([]);
 c.fillStyle='#e6ece3';c.font='700 14px system-ui';c.textAlign='center';c.fillText(map.floor?'北':'轨道平面',center,20);
 const start=project(p.x,size),end=project(p.z,size);
 if(selected){
  c.strokeStyle='#ffd799';c.setLineDash([6,5]);c.beginPath();c.moveTo(start,end);c.lineTo(project(selected.x,size),project(selected.z,size));c.stroke();c.setLineDash([]);
 }
 for(const site of map.landmarks){
  const x=project(site.x,size),y=project(site.z,size);
  c.fillStyle=site.color;c.strokeStyle='#263c40';c.lineWidth=2;
  c.beginPath();c.arc(x,y,site===selected?7:5,0,Math.PI*2);c.fill();c.stroke();
 }
 if(p.velocity&&p.speed>1){
  const ratio=1000/Math.max(p.speed,1);
  c.strokeStyle='#85e8ee';c.beginPath();c.moveTo(start,end);
  c.lineTo(project(p.x+p.velocity.x*ratio,size),project(p.z+p.velocity.z*ratio,size));c.stroke();
 }
 c.save();c.translate(start,end);c.rotate(p.yaw);
 c.fillStyle='#fff8e0';c.strokeStyle='#0d2429';c.lineWidth=2;c.beginPath();
 c.moveTo(0,-10);c.lineTo(6,6);c.lineTo(0,3);c.lineTo(-6,6);c.closePath();c.fill();c.stroke();c.restore();
 c.fillStyle='#edf1e1';c.font='12px system-ui';c.textAlign='left';c.fillText('5 km',12,size-19);
 c.fillRect(12,size-13,5000*size/span,2);
}
