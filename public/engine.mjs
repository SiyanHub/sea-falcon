import {models,clamp,wrap,forward,distance,facing} from './world.mjs';
import {flightAngles,fromEuler,multiply,normalize} from './attitude.mjs';
import {maps,mapKey,outOfBounds,spawnAt} from './maps.mjs';
import {stepOrbit,orbitAI} from './orbit-motion.mjs';
export function config(v={}){
 const map=mapKey(v?.map);
 v=v??{};
 return {map,size:[1,2,3].includes(+v.size)?+v.size:2,mode:['free','clock','round'].includes(v.mode)?v.mode:'free',guns:!!v.guns,minutes:[3,5,8].includes(+v.minutes)?+v.minutes:5,aerobatic:map!=='orbit'&&v.mode==='free'&&v.aerobatic===true};
}
const names=['浮光','雨燕','北斗','银翼','潮声','远星'];
const blank=()=>({mx:0,my:0,roll:0,power:0,strafe:0,boost:false,fire:false,missile:false,assist:false,level:false});

const terrainSampleTimes=[0,.35,.7,1.05,1.4,1.75,2.1];
function assistedPitch(p, pitchInput, ground){
 const direction=p.track??p.yaw;
 const aheadX=Math.sin(direction),aheadZ=-Math.cos(direction);
 const descentRate=Math.max(0,-Math.sin(p.pathPitch))*p.speed;
 const recoverableAltitude=p.y-descentRate*.55;
 const clearance=18;
 let minimumPitch=-.28;
 // Terrain limits the descent only when there is insufficient room to level out.
 for(const sampleTime of terrainSampleTimes){
  const distance=p.speed*sampleTime;
  const terrain=Math.max(0,ground(p.x+aheadX*distance,p.z+aheadZ*distance));
  const margin=terrain+clearance-recoverableAltitude;
  const usableDistance=p.speed*Math.max(.94,sampleTime-.48);
  minimumPitch=Math.max(minimumPitch,Math.atan2(margin,usableDistance));
 }
 const request=pitchInput>=0?pitchInput*.48:pitchInput*.28;
 const goal=Math.max(request,Math.min(.70,minimumPitch));
 p.terrainAssist=goal-request>.012;
 return goal;
}

function advanceAttitude(p,c,m,authority,dt){
 const attitude=p.attitude??fromEuler(p.yaw,p.pitch,p.bank);
 const angles=flightAngles(attitude);
 if(c.level)p.manualBank=false;
 else if(c.roll)p.manualBank=true;

 let rollRate=0;
 if(c.roll&&!c.level)rollRate=c.roll*m.roll;
 else if(p.manualBank)rollRate=-c.mx*m.roll*.66;
 else if(c.level||angles.upY>0&&angles.horizontal>.2){
  const bankGoal=c.level?0:-c.mx*1.24;
  rollRate=clamp(wrap(bankGoal-angles.bank)*4,-m.roll,m.roll);
 }
 const pitchRate=c.my*m.pitch*1.02*authority;
 p.rollRate+=(rollRate-p.rollRate)*(1-Math.exp(-dt*18));
 p.pitchRate+=(pitchRate-p.pitchRate)*(1-Math.exp(-dt*13));
 const local=fromEuler(0,p.pitchRate*dt,p.rollRate*dt);
 const turn=-Math.sin(angles.bank)*angles.horizontal*(.47*190/Math.max(95,p.speed))*authority;
 const yaw=fromEuler(turn*dt*(c.roll?.12:1),0,0);
 p.attitude=normalize(multiply(yaw,multiply(attitude,local)));
 const {yaw:heading,pitch,bank}=flightAngles(p.attitude);
 p.yaw=heading;p.pitch=pitch;p.bank=bank;
}

function advancePath(p,m,authority,dt){
 const response=1-Math.exp(-dt*(1.9+m.pitch)*authority);
 if(p.attitude){
  const {x,y,z,upY}=flightAngles(p.attitude);
  const sink=Math.max(0,103-p.speed)*.0035+Math.max(0,-upY)*.10;
  const previous=p.travel??forward({yaw:p.track,pitch:p.pathPitch});
  const vx=previous.x+(x-previous.x)*response;
  const vy=previous.y+(y-sink-previous.y)*response;
  const vz=previous.z+(z-previous.z)*response;
  const length=Math.hypot(vx,vy,vz)||1;
  p.travel={x:vx/length,y:vy/length,z:vz/length};
  p.track=Math.atan2(vx,-vz);
  p.pathPitch=Math.atan2(vy,Math.hypot(vx,vz));
  p.x+=p.travel.x*p.speed*dt;p.y+=p.travel.y*p.speed*dt;p.z+=p.travel.z*p.speed*dt;
  return;
 }
 p.travel=null;
 p.track=wrap(p.track+wrap(p.yaw-p.track)*response);
 const sink=Math.max(0,104-p.speed)*.004+Math.max(0,-Math.cos(p.bank))*.13;
 p.pathPitch+=(p.pitch-sink-p.pathPitch)*response;
 const horizontal=p.speed*Math.cos(p.pathPitch)*dt;
 p.x+=Math.sin(p.track)*horizontal;p.z-=Math.cos(p.track)*horizontal;p.y+=Math.sin(p.pathPitch)*p.speed*dt;
}
function stepAir(p,c,m,ground,dt){
 p.boost=!!c.boost;p.throttle=clamp(p.throttle+(c.power||0)*dt*.46,.05,1);
 const assist=c.assist&&!p.bot;
 const authority=clamp(p.speed/120,.35,1);
 const pitchInput=c.my||0;
 p.terrainAssist=false;
 if(!assist&&!p.bot){
  advanceAttitude(p,c,m,authority,dt);
 }else{
  p.attitude=null;p.manualBank=false;p.rollRate=0;p.pitchRate=0;
  const bankGoal=-(c.mx||0)*(assist?.78:1.24);
  p.bank=wrap(p.bank+clamp(wrap(bankGoal-p.bank),-m.roll*dt,m.roll*dt));
  p.yaw=wrap(p.yaw-dt*Math.sin(p.bank)*(.47*190/Math.max(95,p.speed))*authority);
  if(assist){
   const pitchGoal=assistedPitch(p,pitchInput,ground);
   const pitchResponse=p.terrainAssist&&pitchGoal>p.pitch?5.6:3+m.pitch*1.4;
   p.pitch+=(pitchGoal-p.pitch)*(1-Math.exp(-dt*pitchResponse));
  }else{
   p.pitch=clamp(p.pitch+dt*(pitchInput*m.pitch*.61*authority-.13*p.pitch-Math.max(0,84-p.speed)*.013),-1.28,1.3);
  }
 }
 const load=Math.abs(Math.sin(p.bank))+.65*Math.abs(pitchInput);
 p.speed=clamp(p.speed+dt*((77+p.throttle*176+(p.boost?110:0)-p.speed)*m.thrust/270-12*m.drag*load-27*Math.sin(p.pitch)),49,m.max);
 advancePath(p,m,authority,dt);
}

export class Flight {
 constructor(options,players){
  this.cfg=config(options);this.map=maps[this.cfg.map];this.pilots=[];this.shots=[];this.events=[];this.clock=0;this.next=1;this.round=1;this.wins=[0,0];this.score=[0,0];this.phase='fly';this.remaining=this.cfg.mode==='round'?180:this.cfg.minutes*60;
  for(const p of players)this.add(p);
  if(this.cfg.mode!=='free')for(let team=0;team<2;team++)while(this.pilots.filter(p=>p.team===team).length<this.cfg.size){
   let i=this.pilots.length;this.add({id:'ai'+i,name:names[i%6],team,model:Object.keys(models)[i%4],bot:true});
  }
 }
 add(info){const p={...info,kills:0,deaths:0,ctl:blank()};this.pilots.push(p);this.spawn(p);return p}
 spawn(p){
  if(p.nextModel){p.model=p.nextModel;delete p.nextModel}
  const slot=this.pilots.filter(q=>q.team===p.team).indexOf(p);
  const point=spawnAt(this.cfg.map,this.cfg.mode==='free',this.cfg.aerobatic,slot,this.pilots.indexOf(p),p.team);
  const {yaw,speed}=point;
  const velocity=this.map.floor?null:{x:Math.sin(yaw)*speed,y:0,z:-Math.cos(yaw)*speed};
  Object.assign(p,{...point,velocity,strafe:0,braking:false,track:yaw,pathPitch:0,pitch:0,bank:0,throttle:velocity?0:.53,hp:100,alive:true,heat:0,overheated:false,gunWait:0,missileWait:1.4,lock:0,target:'',shield:1.3,respawn:0,boost:false,ctl:blank(),attitude:null,travel:null,manualBank:false,pitchRate:0,rollRate:0,terrainAssist:false});
 }
 event(kind,p,extra={}){this.events.push({n:this.next++,kind,x:p.x,y:p.y,z:p.z,...extra});if(this.events.length>45)this.events.shift()}
 hit(p,attacker,damage){
  if(!p.alive||p.shield>0)return;p.hp-=damage;if(p.hp>0){this.event('hit',p,{who:p.id,by:attacker?.id});return}
  p.hp=0;p.alive=false;p.deaths++;p.respawn=3;this.event('down',p,{who:p.name,by:attacker?.name||'海域'});
  if(attacker&&attacker.team!==p.team){attacker.kills++;this.score[attacker.team]++}
 }
 ai(p){
  const foes=this.pilots.filter(t=>t.team!==p.team&&t.alive);
  const t=foes.sort((a,b)=>distance(a,p)-distance(b,p))[0];
  if(!t)return blank();
  if(!this.map.floor)return orbitAI(p,t);
  const d=distance(t,p),index=this.pilots.indexOf(p);
  const weave=Math.sin(this.clock*.39+index*1.67+this.round)*Math.min(119,d*.095);
  const escape=d<255?Math.cos(index*1.7+this.round)*125:0;
  const dx=t.x-p.x+weave+escape,dz=t.z-p.z;
  const ey=wrap(Math.atan2(dx,-dz)-p.yaw),ep=Math.atan2(t.y-p.y,Math.hypot(dx,dz))-p.pitch;
  const f=forward(p), floor=this.map.floor(p.x+f.x*260,p.z+f.z*260);
  return {mx:clamp(ey*2,-1,1),my:p.y<floor+65?.85:clamp(ep*2.1+Math.sin(this.clock*.8+p.name.length)*.025,-1,1),roll:0,power:0,boost:d>650&&Math.abs(ey)<.95,fire:d<760&&facing(p,t)>.98,missile:p.lock>=1};
 }
 step(dt){
  this.clock+=dt;if(this.phase==='over')return;
  if(this.phase==='between'){if((this.pause-=dt)<=0){this.round++;this.phase='fly';this.remaining=180;this.shots=[];for(const p of this.pilots)this.spawn(p)}return}
  for(const p of this.pilots){
   if(!p.alive){if(this.cfg.mode!=='round'&&(p.respawn-=dt)<=0)this.spawn(p);continue}
   const c=p.bot?this.ai(p):p.ctl,m=models[p.model];
   const ground=this.map.floor;
   if(!ground)stepOrbit(p,c,m,dt);
   else stepAir(p,c,m,ground,dt);
   const f=forward(p);
   if((ground&&p.y<Math.max(0,ground(p.x,p.z))+2)||outOfBounds(this.map,p)){p.shield=0;this.hit(p,null,101);continue}
   p.shield-=dt;p.gunWait-=dt;p.missileWait-=dt;p.heat=Math.max(0,p.heat-dt*.23);if(p.heat<.3)p.overheated=false;
   if(this.cfg.mode==='free')continue;
   const targets=this.pilots.filter(t=>t.team!==p.team&&t.alive&&distance(t,p)<1900&&facing(p,t)>.944);
   const tar=targets.sort((a,b)=>facing(p,b)-facing(p,a))[0];
   p.lock=tar?(tar.id===p.target?Math.min(1,p.lock+dt*.85):0):0;p.target=tar?.id||'';
   const guided=!this.cfg.guns&&c.missile&&p.lock>=1&&p.missileWait<=0;
   if(guided||(c.fire&&p.gunWait<=0&&!p.overheated)){
    this.shots.push({id:this.next++,owner:p.id,team:p.team,x:p.x+f.x*13,y:p.y+f.y*13,z:p.z+f.z*13,dx:f.x,dy:f.y,dz:f.z,life:guided?4:1.12,velocity:guided?480:880,guided,target:tar?.id});
    if(guided){p.missileWait=5;p.lock=0}else{p.gunWait=.09;p.heat+=.057;if(p.heat>=1)p.overheated=true}
   }
  }
  for(const s of this.shots){
   const t=this.pilots.find(p=>p.id===s.target&&p.alive);if(s.guided&&t){
    const d=Math.max(1,distance(t,s)),k=clamp(dt*3.4,0,1);s.dx+=( (t.x-s.x)/d-s.dx)*k;s.dy+=((t.y-s.y)/d-s.dy)*k;s.dz+=((t.z-s.z)/d-s.dz)*k;
    const n=Math.hypot(s.dx,s.dy,s.dz)||1;s.dx/=n;s.dy/=n;s.dz/=n;
   }
   const len=s.velocity*dt;
   for(const p of this.pilots){if(!p.alive||p.team===s.team||p.shield>0)continue;
    const u=clamp((p.x-s.x)*s.dx+(p.y-s.y)*s.dy+(p.z-s.z)*s.dz,0,len);
    if(Math.hypot(p.x-s.x-u*s.dx,p.y-s.y-u*s.dy,p.z-s.z-u*s.dz)<(s.guided?28:19)){this.hit(p,this.pilots.find(a=>a.id===s.owner),s.guided?64:18);s.life=0;break}
   }
   s.x+=s.dx*len;s.y+=s.dy*len;s.z+=s.dz*len;s.life-=dt;
  }
  this.shots=this.shots.filter(s=>s.life>0&&(!this.map.floor||s.y>Math.max(0,this.map.floor(s.x,s.z))));
  if(this.cfg.mode==='free')return;
  this.remaining-=dt;
  if(this.cfg.mode==='clock'){if(this.remaining<=0){this.phase='over';this.winner=Math.sign(this.score[0]-this.score[1])}return}
  const alive=[0,1].map(team=>this.pilots.filter(p=>p.team===team&&p.alive).length);
  if(!alive[0]||!alive[1]||this.remaining<=0){
   this.winner=Math.sign(alive[0]-alive[1]);if(this.winner)this.wins[this.winner>0?0:1]++;
   if(this.round>=5&&Math.max(...this.wins)<2){this.winner=Math.sign(this.wins[0]-this.wins[1]);this.phase='over'}
   else this.phase=Math.max(...this.wins)>=2?'over':'between';this.pause=3;
  }
 }
 snapshot(){const {pilots,shots,events,clock,round,wins,score,phase,remaining,winner,cfg}=this;return {pilots:pilots.map(({ctl,...p})=>p),shots,events,clock,round,wins,score,phase,remaining,winner,cfg}}
}
