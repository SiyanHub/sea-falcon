import {flightAngles} from './attitude.mjs';
import {cockpit as drawCockpit} from './cockpit.mjs';
import {models,forward,distance,clamp,wrap} from './world.mjs';
import {maps,mapKey} from './maps.mjs';
export function paint(canvas,v,s,p,me,view,ctl,note,touch,destination){
 const w=innerWidth,h=innerHeight,scale=Math.min(devicePixelRatio,2);
 const width=Math.round(w*scale),height=Math.round(h*scale);
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
 const c=canvas.getContext('2d');c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);if(!s||!p)return;
 if(!v.hudLayout||v.hudLayout.w!==w||v.hudLayout.h!==h||v.hudLayout.touch!==touch){
  const toolbar=getComputedStyle(document.getElementById('controls'));
  const left=getComputedStyle(document.querySelector('.touchLeft'));
  v.hudLayout={w,h,touch,top:touch?parseFloat(toolbar.top)||14:16,left:touch?parseFloat(left.left)||14:16,right:touch?parseFloat(toolbar.right)||14:16};
 }
 const ink='#d7ffdd',mint='#a5f3bc',orange='#ffc28b',red='#ff9a88';c.lineWidth=1.3;
 function text(str,x,y,size=12,color=ink,align='left',bold=false){c.font=(bold?'bold ':'')+size+'px Consolas, "Microsoft YaHei",monospace';c.textAlign=align;c.fillStyle=color;c.shadowColor='#0e282d';c.shadowBlur=3;c.fillText(str,x,y);c.shadowBlur=0}
 function line(points,color,width=1){c.beginPath();c.strokeStyle=color;c.lineWidth=width;points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}
 function box(x,y,b,a){c.beginPath();c.roundRect(x,y,b,a,4);c.fillStyle='rgba(9,31,37,.78)';c.fill();c.lineWidth=1;c.strokeStyle='#b7dcc746';c.stroke()}
 const map=maps[mapKey(s.cfg.map)],space=!map.floor;
 const motion=p.braking?'制动':p.boost?'加力':p.throttle>0?'前推':p.throttle<0?'反推':p.strafe?'侧推':'惯性滑行';
 const cockpit=view==='cockpit';if(cockpit)drawCockpit(c,w,h,p,s);
 const score=s.cfg.mode==='round'?s.wins:s.score,sec=Math.max(0,Math.ceil(s.remaining));
 const modeTitle=s.cfg.mode==='free'?'自由飞行':s.cfg.mode==='round'?'回合淘汰 · '+s.round:'限时击落';
 const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
 const match=s.cfg.mode==='free'?map.name:'蓝 '+score[0]+'  /  '+score[1]+' 橙   '+time;
 const {left:side,top,right}=v.hudLayout;
 box(side,top,touch?(w<370?124:145):208,touch?46:60);
 text(modeTitle,side+9,top+(touch?16:22),touch?11:14,ink,'left',true);
 text(match,side+9,top+(touch?34:45),touch?11:13);
 const heading=((p.yaw*180/Math.PI)%360+360)%360;
 const compassTop=touch&&w<590?top+64:top+15, ticks=touch&&w<590?2:3;
 for(let i=-ticks;i<=ticks;i++){
  const d=(Math.round(heading/10)+i)*10,x=w*.5+(d-heading)*(touch?3:4);
  text(String((d+360)%360).padStart(3,'0'),x,compassTop,10,ink,'center');
  line([[x,compassTop+5],[x,compassTop+10]],ink)
 }
 text('▴',w*.5,compassTop+21,12,orange,'center');
 if(destination){
  const dx=destination.x-p.x,dz=destination.z-p.z;
  const bearing=wrap(Math.atan2(dx,-dz)-p.yaw);
  const hint=Math.abs(bearing)<.20?'▲':bearing>0?'›':'‹';
  text(hint+' '+destination.name+'  '+(Math.hypot(dx,dz,space?destination.y-p.y:0)/1000).toFixed(1)+' km',w*.5,compassTop+38,11,'#ffda9b','center',true);
 }
 if(cockpit&&!space){
 c.save();c.translate(w*.5,h*.49);c.rotate(p.bank);const pitchDeg=p.pitch*180/Math.PI;
 for(let deg=-90;deg<=90;deg+=5){let y=(pitchDeg-deg)*h/64;if(Math.abs(y)>h*.18)continue;const wide=deg===0?55:29;
 line([[-wide,y],[-13,y]],'#c6f9c2a8');line([[13,y],[wide,y]],'#c6f9c2a8');if(deg%10===0)text(String(deg),wide+6,y+4,10,'#c6f9c2')}
 c.restore()}
 const f=forward(p),aim=v.screen({x:p.x+f.x*700,y:p.y+f.y*700,z:p.z+f.z*700});if(aim.show){
 const x=aim.x,y=aim.y;c.strokeStyle=mint;c.lineWidth=1.2;c.beginPath();c.arc(x,y,9,0,7);c.stroke();line([[x-20,y],[x-7,y]],ink);line([[x+7,y],[x+20,y]],ink);line([[x,y+8],[x,y+15]],ink);c.fillStyle=ink;c.fillRect(x-1,y-1,2,2)
 }
 if(space&&p.velocity&&p.speed>1){
  const drift=p.velocity,k=540/p.speed;
  const marker=v.screen({x:p.x+drift.x*k,y:p.y+drift.y*k,z:p.z+drift.z*k});
  if(marker.show){
   const {x,y}=marker;
   c.strokeStyle='#83e5f4';c.lineWidth=1.4;c.beginPath();c.arc(x,y,6,0,Math.PI*2);c.stroke();
   line([[x-11,y],[x-7,y]],'#83e5f4');line([[x+7,y],[x+11,y]],'#83e5f4');line([[x,y+7],[x,y+11]],'#83e5f4');
  }
 }
 for(const q of s.pilots){if(q.id===p.id||!q.alive)continue;let pos=v.screen(q);if(!pos.show)continue;let friend=q.team===me.team||s.cfg.mode==='free',col=friend?'#bdf4ff':red,x=pos.x,y=pos.y;
 line([[x-6,y],[x,y-6],[x+6,y],[x,y+6],[x-6,y]],col);text(q.name+'  '+(distance(q,p)/1000).toFixed(1)+' km',x,y-12,11,col,'center');
 if(!s.cfg.guns&&p.target===q.id){c.beginPath();c.strokeStyle=orange;c.lineWidth=2;c.arc(x,y,15,-Math.PI/2,-Math.PI/2+Math.PI*2*p.lock);c.stroke()}}
 if(touch){
 const y=w<590?h*.32:top+71;
 box(side,y-19,120,43);
 text(Math.round(p.speed*3.6)+' km/h',side+9,y-3,14,ink,'left',true);
 text(space?motion+'  ·  '+p.hp+'%':Math.round(p.y)+' m  ·  '+p.hp+'%',side+9,y+15,11,p.boost?orange:ink);
 if(s.cfg.mode!=='free'){
  const msg=s.cfg.guns?'纯机炮':p.lock>=1?'导弹锁定':p.missileWait>0?'导弹冷却':'搜索目标';
  box(w-right-104,y-19,104,43);
  text(msg,w-right-9,y-3,11,p.lock>=1?orange:ink,'right',true);
  text(p.overheated?'机炮冷却':'机炮 '+Math.round(p.heat*100)+'%',w-right-9,y+15,11,ink,'right');
 }
 }else{
 const bas=cockpit?h*.76:h-55;box(16,bas-51,179,82);text(models[p.model].label+'  '+(space?motion:p.boost?'加力':'巡航'),27,bas-30,12,orange);text(Math.round(p.speed*3.6)+' km/h',27,bas-6,19,ink,'left',true);text(space?'机体 '+p.hp+'%':'高度 '+Math.round(p.y)+' m   机体 '+p.hp+'%',27,bas+17,12);
 if(s.cfg.mode!=='free'){box(w-192,bas-51,176,82);text('机炮  '+(p.overheated?'冷却中':Math.round(p.heat*100)+'% 热量'),w-178,bas-25,13);text(s.cfg.guns?'纯机炮房':p.missileWait>0?'导弹冷却 '+p.missileWait.toFixed(1):p.lock>=1?'导弹已锁定 · 右键':'导弹待锁定',w-178,bas+1,13,p.lock>=1?orange:ink);
 const cx=w-82,cy=bas-115,r=45;c.fillStyle='#102a30a8';c.beginPath();c.arc(cx,cy,r,0,7);c.fill();c.strokeStyle='#d5f5df77';c.stroke();line([[cx,cy-r],[cx,cy+r]],'#b8dbc044');line([[cx-r,cy],[cx+r,cy]],'#b8dbc044');text('▴',cx,cy+4,10,ink,'center');
 for(const q of s.pilots){if(!q.alive||q===p)continue;let dx=q.x-p.x,dz=q.z-p.z;let a=(dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw))*.022,b=(-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw))*.022,k=Math.min(1,(r-4)/(Math.hypot(a,b)||1));c.fillStyle=q.team===p.team?'#a9eafa':red;c.fillRect(cx+a*k-2,cy+b*k-2,4,4)}}
 }
 if(!touch&&me.alive&&Math.abs(ctl.mx)+Math.abs(ctl.my)>.06){c.strokeStyle='#f8f9e8a0';c.beginPath();c.arc(w/2+ctl.mx*w*.36,h/2-ctl.my*h*.36,4,0,7);c.stroke()}
 const fromCenter=space?Math.hypot(p.x,p.y,p.z):Math.hypot(p.x,p.z);
 let warning=fromCenter>map.radius*.864?(space?'即将离开任务区域':'空域边界 · 请返航'):!space&&p.y-Math.max(0,map.floor(p.x,p.z))<11?'注意海拔':null;
 const upsideDown=p.attitude&&flightAngles(p.attitude).upY<-.65;
 const posture=upsideDown?'倒飞':p.manualBank?'手动横滚':'';
 let status=posture&&(posture+(p.manualBank?(touch?' · 回正':' · X 回正'):''));
 text(note||warning||(p.terrainAssist?'近地保护':status)||'',w/2,h*(touch?.28:.22),touch?13:16,orange,'center',true);
 if(!me.alive)text(s.cfg.mode==='round'?'观战 '+p.name+(touch?'':'　Tab 切换队友'):'重新起飞 '+Math.max(0,me.respawn).toFixed(1)+' s',w/2,h*.31,20,ink,'center',true);
 if(s.phase==='between')text((s.winner===0?'平局':s.winner>0?'蓝队胜':'橙队胜')+'　准备下一回合',w/2,h*.41,24,ink,'center',true);
 if(!cockpit&&!touch)text(space?'W/S 前推与反推　 Q/E 侧推　 X 制动　 V 视角':ctl.assist?'简易操控　·　鼠标转向　 W/S 油门　 Shift 加力　 V 视角':'进阶操控　·　鼠标转向　 W/S 油门　 Shift 加力　 A/D 翻滚　 X 回正　 V 视角',w/2,h-15,11,'#d6e6db','center')
}
