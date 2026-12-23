import {clamp} from './world.mjs';
import {flightAngles,fromEuler,multiply,normalize} from './attitude.mjs';

export function stepOrbit(p,control,model,dt){
 const q=p.attitude??fromEuler(p.yaw,p.pitch,p.bank);
 const assist=control.assist&&!p.bot;
 const yaw=control.mx*(assist?1.22:1.72)*dt;
 const pitch=control.my*model.pitch*(assist?1.13:1.57)*dt;
 const roll=control.roll*model.roll*dt;
 p.attitude=normalize(multiply(q,fromEuler(yaw,pitch,roll)));
 const f=flightAngles(p.attitude),a=p.attitude;
 p.yaw=f.yaw;p.pitch=f.pitch;p.bank=f.bank;
 p.manualBank=false;p.terrainAssist=false;
 p.throttle=control.level?0:clamp(control.power||0,-1,1);
 p.boost=!!control.boost&&!control.level;
 p.strafe=control.level?0:control.strafe||0;
 p.braking=!!control.level;
 const thrust=p.boost?model.thrust*2.7:p.throttle*model.thrust*1.18;
 const lateral=p.strafe*model.thrust*1.16;
 const sideX=1-2*(a.y*a.y+a.z*a.z),sideY=2*(a.x*a.y+a.z*a.w),sideZ=2*(a.x*a.z-a.y*a.w);
 const current=p.velocity;
 current.x+=(f.x*thrust+sideX*lateral)*dt;
 current.y+=(f.y*thrust+sideY*lateral)*dt;
 current.z+=(f.z*thrust+sideZ*lateral)*dt;
 const speed=Math.hypot(current.x,current.y,current.z);
 if(speed>0){
  const limit=control.level?Math.max(0,speed-115*dt):Math.min(speed,model.max*1.64);
  const factor=limit/speed;
  current.x*=factor;current.y*=factor;current.z*=factor;
  p.speed=limit;
 }else p.speed=0;
 p.x+=current.x*dt;p.y+=current.y*dt;p.z+=current.z*dt;
}

export function orbitAI(p,target){
 const delta={x:target.x-p.x,y:target.y-p.y,z:target.z-p.z};
 const q=p.attitude??fromEuler(p.yaw,p.pitch,p.bank);
 const f=flightAngles(q);
 const right=delta.x*(1-2*(q.y*q.y+q.z*q.z))+delta.y*2*(q.x*q.y+q.z*q.w)+delta.z*2*(q.x*q.z-q.y*q.w);
 const up=delta.x*2*(q.x*q.y-q.z*q.w)+delta.y*f.upY+delta.z*2*(q.y*q.z+q.x*q.w);
 const forward=f.x*delta.x+f.y*delta.y+f.z*delta.z;
 const distance=Math.hypot(delta.x,delta.y,delta.z);
 const aim=forward/Math.max(distance,1);
 return {
  mx:clamp(Math.atan2(right,forward)*1.7,-1,1),my:clamp(Math.atan2(up,Math.hypot(forward,right))*1.8,-1,1),
  power:distance>720&&aim>.8?.8:0,strafe:0,roll:0,boost:distance>1550&&aim>.98,
  fire:distance<760&&aim>.973,missile:p.lock>=1,level:aim<.6&&p.speed>105||distance<480&&p.speed>100,
 };
}
