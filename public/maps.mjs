import {ground,landmarks,airspaceRadius,clamp} from './world.mjs';

export const canyonAxis=z=>480*Math.sin((1700-z)*.00072)+220*Math.sin((1700-z)*.0015);
export function canyonFloor(x,z){
 const center=canyonAxis(z);
 const width=440+165*(.5+.5*Math.sin(z*.00088))+100*Math.cos(z*.0021);
 const side=Math.abs(x-center)-width;
 const canyonBed=25+12*Math.sin(z*.0014)+8*Math.cos(z*.0027+x*.0031);
 const ridge=Math.min(1,Math.max(0,side/430));
 const layers=660+170*Math.sin(x*.0012+z*.0013)+120*Math.cos(z*.0017-x*.0011);
 const upper=Math.max(0,side-430);
 const mesas=Math.max(0,Math.sin(x*.002)*Math.cos(z*.0016)-.36)*330;
 const eroded=Math.sin(x*.011+z*.016)*Math.cos(z*.007-x*.004)*Math.min(32,Math.max(side,0)*.14);
 const spireDistance=Math.hypot((x-center-245)/87,(z+1820)/126);
 const needle=Math.max(0,1-spireDistance)*177;
 return canyonBed+layers*ridge**.72+Math.min(upper*.075,160)+mesas*ridge+eroded+needle;
}

const canyonSites=[
 {name:'蛇形谷口',x:canyonAxis(550),z:550,color:'#ffcd8d'},
 {name:'赤柱石林',x:canyonAxis(-1820)+245,z:-1820,color:'#fca36e'},
 {name:'西壁观景台',x:-1490,z:-3900,color:'#fce0ac'},
 {name:'北端回音谷',x:canyonAxis(-6480),z:-6480,color:'#f1b67a'},
];
export const orbitSites=[
 {name:'曙光空间站',x:-390,y:-115,z:-1510,color:'#ffe1ab'},
 {name:'二号中继塔',x:1660,y:400,z:-3060,color:'#89e2fb'},
 {name:'舷窗观景点',x:900,y:-400,z:1250,color:'#a9c5ff'},
];

export const maps={
 coast:{name:'岬湾群岛',note:'海湾、风场与雪脊峡湾',floor:ground,landmarks,radius:airspaceRadius,preview:[235,123,280]},
 canyon:{name:'红岩峡谷',note:'蛇形谷道、红岩高墙与石林',floor:canyonFloor,landmarks:canyonSites,radius:11200,preview:[-60,190,1720]},
 orbit:{name:'近地轨道',note:'惯性滑行、侧推与空间站',floor:null,landmarks:orbitSites,radius:12000,preview:[60,55,280]},
};
export const mapKey=value=>typeof value==='string'&&Object.hasOwn(maps,value)?value:'coast';
export function outOfBounds(map,p){
 const distance=map.floor?Math.hypot(p.x,p.z):Math.hypot(p.x,p.y,p.z);
 return distance>map.radius;
}
export function spawnAt(key,free,high,slot,index,team){
 const side=team?-1:1,yaw=!free&&team?Math.PI:0;
 if(key==='orbit'){
  return {x:free?-70+index*85:(slot-1)*245*side,y:free?index*30:slot*84-60,z:free?970+index*90:side*2050,yaw,speed:free?85:140};
 }
 if(key==='canyon'){
  const z=free?1570+index*22:side*1440,x=canyonAxis(z)+(free?(index-1)*65:(slot-.85)*126*side);
  return {x,y:(high?1430:free?100:272)+slot*23+(!high?clamp(canyonFloor(x,z)-50,0,160):0),z,yaw,speed:182};
 }
 return {x:free?index*54:(slot-.65)*148*side,y:(high?1200:free?19:155)+slot*18,z:free?470+index*20:side*1350,yaw,speed:182};
}
