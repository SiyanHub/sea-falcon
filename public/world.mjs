import {nose} from './attitude.mjs';

export const models = {
  j10:{name:'歼-10C',label:'J-10C',tag:'灵敏指向 · 鸭翼三角翼',roll:2.55,pitch:1.15,thrust:42,drag:1.12,max:330,color:0xa2b1b4},
  f16:{name:'战隼',label:'F-16C',tag:'轻快均衡 · 单发轻型',roll:3.1,pitch:.94,thrust:39,drag:.92,max:325,color:0x91a2af},
  f18:{name:'大黄蜂',label:'F/A-18C',tag:'低速可控 · 双发舰载',roll:2.15,pitch:1.22,thrust:34,drag:1.32,max:305,color:0xa1aaac},
  f14:{name:'雄猫',label:'F-14A',tag:'高速巡航 · 可变后掠翼',roll:1.65,pitch:.78,thrust:47,drag:.92,max:355,color:0xadb1b0}
};
export const islands=[
 [-355,-470,190,235,72,'autumn'],[760,-1140,515,690,235,'autumn'],[-1080,-2030,565,730,280,'autumn'],
 [670,-3250,320,510,146,'green'],[-3100,-2200,1800,2200,560,'autumn'],[3500,-4400,2250,3100,1120,'snow'],
 [-4900,2600,2900,1930,790,'basalt'],[3100,2200,1370,1100,310,'green'],[6000,3400,1600,1800,620,'green'],
 [-180,-6300,680,500,175,'green'],[-1950,390,410,290,79,'autumn'],[2700,-200,430,280,95,'green'],
 [-2500,-8700,2600,1600,1300,'snow'],[7200,-9100,2800,1900,1590,'snow'],
 [-1000,2220,520,410,32,'shoal'],[-1275,2050,115,162,23,'shoal'],[-650,2350,115,100,16,'shoal'],
 [1050,3950,1000,900,140,'harbor'],[1760,3700,470,530,102,'harbor'],[1820,5090,630,530,250,'green'],
 [-7020,3270,760,1050,280,'basalt'],[-6900,1020,980,720,420,'basalt'],
 [-2520,1690,57,72,105,'basalt'],[-2400,1775,48,63,76,'basalt'],
 [-2260,1930,34,49,52,'basalt'],[-2060,2125,55,81,120,'basalt'],[-2142,2240,28,52,63,'basalt'],
 [-5210,-7200,1150,950,510,'snow'],[3900,-7500,610,800,410,'snow'],
];
export const landmarks=[
 {name:'引航灯塔',x:-355,z:-470,color:'#ffd191'},
 {name:'弯月浅滩',x:-1000,z:2220,color:'#95f0cc'},
 {name:'潮汐渔港',x:1230,z:3760,color:'#ffcc86'},
 {name:'东岬风场',x:3100,z:2200,color:'#bce886'},
 {name:'黑岩海台',x:-4890,z:2680,color:'#e9ad8e'},
 {name:'雪脊峡湾',x:3500,z:-4400,color:'#d4efff'},
];
export const airspaceRadius=12600;
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const wrap=v=>Math.atan2(Math.sin(v),Math.cos(v));
export function ground(x,z,surface){
 let height=-50;
 let biome='autumn';
 for(const [cx,cz,rx,rz,h,kind] of islands){
  const u=(x-cx)/rx,v=(z-cz)/rz;
  if(Math.abs(u)>1.4||Math.abs(v)>1.4)continue;
  const d=Math.hypot(u,v);if(d>1.4)continue;
  const w=1-d+.10*Math.sin(5*u+2*v)+.055*Math.sin(10*v-3*u)+.033*Math.cos(17*u+11*v);
  const ridge=.76+.18*Math.sin(7*u-3*v)+.115*Math.sin(11*v+u)+.056*Math.cos(28*u+12*v)+.031*Math.sin(35*u-19*v);
  let level=(w*ridge-.035)*h;
  if(kind==='shoal'&&rx>300){
   const outer=(1-d)*38;
   const inner=(Math.hypot((u-.25)/.92,(v+.11)/.82)-.74)*36;
   level=Math.min(outer,inner)+1.8*Math.sin(u*13+v*15);
  }else if(kind==='basalt'){
   const table=w*1.70-.07;
   level=h*(Math.min(table,.49)+Math.max(0,table-.49)*.48)*(.86+.14*Math.sin(u*6-v*2));
  }else if(kind==='snow'){
   level*=.86+.12*Math.abs(Math.sin(u*10+v*7))+.08*Math.cos(u*17-v*13);
  }
  if(level>height){height=level;biome=kind}
 }
 if(surface)surface.biome=biome;
 return height;
}
export const forward=p=>p.attitude?nose(p.attitude):({x:Math.sin(p.yaw)*Math.cos(p.pitch),y:Math.sin(p.pitch),z:-Math.cos(p.yaw)*Math.cos(p.pitch)});
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const facing=(p,t)=>{const f=forward(p);return (f.x*(t.x-p.x)+f.y*(t.y-p.y)+f.z*(t.z-p.z))/Math.max(1,distance(p,t))};
