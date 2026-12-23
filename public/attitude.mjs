export function fromEuler(yaw,pitch,bank){
 const sy=Math.sin(-yaw/2),cy=Math.cos(yaw/2);
 const sp=Math.sin(pitch/2),cp=Math.cos(pitch/2);
 const sr=Math.sin(bank/2),cr=Math.cos(bank/2);
 return {
  x:sp*cy*cr+cp*sy*sr,
  y:cp*sy*cr-sp*cy*sr,
  z:cp*cy*sr-sp*sy*cr,
  w:cp*cy*cr+sp*sy*sr,
 };
}

export function multiply(a,b){
 return {
  x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,
  y:a.w*b.y+a.y*b.w+a.z*b.x-a.x*b.z,
  z:a.w*b.z+a.z*b.w+a.x*b.y-a.y*b.x,
  w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z,
 };
}

export function normalize(q){
 const length=Math.hypot(q.x,q.y,q.z,q.w);
 return {x:q.x/length,y:q.y/length,z:q.z/length,w:q.w/length};
}

export function nose(q){
 return {x:-2*(q.x*q.z+q.y*q.w),y:2*(q.x*q.w-q.y*q.z),z:2*(q.x*q.x+q.y*q.y)-1};
}

export function flightAngles(q){
 const f=nose(q);
 const upY=1-2*(q.x*q.x+q.z*q.z);
 const rightY=2*(q.x*q.y+q.z*q.w);
 const horizontal=Math.hypot(f.x,f.z);
 return {
  ...f,upY,horizontal,
  yaw:Math.atan2(f.x,-f.z),
  pitch:Math.atan2(f.y,horizontal),
  bank:Math.atan2(rightY,upY),
 };
}
