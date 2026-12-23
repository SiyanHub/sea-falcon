import {View} from './graphics.mjs';
import {models,clamp} from './world.mjs';
import {maps,mapKey} from './maps.mjs';
import {drawChart} from './chart.mjs';
import {Flight} from './engine.mjs';
import {paint} from './hud.mjs';
const $=id=>document.getElementById(id),show=(id,v)=>$(id).classList.toggle('hide',!v),esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let model='f18',mode='free',size=2,view='chase',local=null,state=null,ws=null,room=null,id='me',phase='home',spec=0,note='',noteEnd=0,lastEvent=0,overShown=false,graphics;
let destination=null,chosenMap='coast';
try{chosenMap=mapKey(localStorage.getItem('cape-flight.map'))}catch{}
const activeMap=()=>mapKey(phase==='flight'?(state?.cfg?.map??room?.cfg?.map??chosenMap):phase==='room'?room?.cfg?.map:chosenMap);
const keys=new Set(),touchKeys=new Set();
const coarse=matchMedia('(pointer: coarse)');
let touch=coarse.matches;
let assist=true;
try{assist=localStorage.getItem('cape-flight.controls')!=='advanced'}catch{}
const ctl={mx:0,my:0,fire:false,missile:false,boost:false,roll:0,power:0,strafe:0,assist,level:false};
const controlHelp=()=>activeMap()==='orbit'
 ?(touch?'摇杆转向，按左推或右推改变滑行方向。松开推力后继续滑行。':'W / S 前推或反推，Q / E 侧推，X 制动。松开推力后继续滑行。')
 :assist?(touch?'松开摇杆自动回平，接近海面和地形时辅助抬头。':'鼠标回中时自动回平，接近海面和地形时辅助抬头。'):'可连续俯仰和翻滚。手动翻滚后保持坡度，可主动回正。';
function setDifficulty(value){
 assist=value;
 try{localStorage.setItem('cape-flight.controls',value?'easy':'advanced')}catch{}
 resetInput();
 renderDifficulty();
 updateTouch();
}
function renderDifficulty(){
 buttons('difficulty',[['easy','简易'],['advanced','进阶']],assist?'easy':'advanced',key=>setDifficulty(key==='easy'));
 $('difficultyHint').textContent=controlHelp();
 $('launchHeight').hidden=mode!=='free'||assist||chosenMap==='orbit';
}
const opts=()=>({mode,size,map:chosenMap,guns:$('weapon').value==='guns',minutes:+$('minutes').value,aerobatic:chosenMap!=='orbit'&&mode==='free'&&!assist&&$('altitude').value==='air'});
function buttons(id,items,active,select){
 const group=$(id);
 if(!group.childElementCount){
  for(const [key,label] of items){
   const button=document.createElement('button');
   button.type='button';
   button.dataset.choice=key;
   if(id==='models'){
    const outline=document.createElement('i');
    outline.className='planeMark '+key;
    outline.setAttribute('aria-hidden','true');
    button.append(outline);
   }
   button.append(document.createTextNode(label));
   button.onclick=()=>select(key);
   group.append(button);
  }
 }
 for(const button of group.children){
  const selected=button.dataset.choice===String(active);
  button.classList.toggle('on',selected);
  button.setAttribute('aria-pressed',selected);
 }
}
function refresh(){
 buttons('mapSelection',Object.entries(maps).map(([key,value])=>[key,value.name]),chosenMap,key=>{
  chosenMap=key;
  try{localStorage.setItem('cape-flight.map',key)}catch{}
  refresh();renderDifficulty();
 });
 buttons('models',Object.entries(models).map(([key,airframe])=>[key,key==='j10'?'歼-10C':airframe.label]),model,key=>{model=key;refresh()});
 buttons('modes',[['free','自由飞行'],['clock','限时击落'],['round','回合淘汰']],mode,key=>{mode=key;refresh()});
 buttons('sizes',[[1,'1v1'],[2,'2v2'],[3,'3v3']],size,key=>{size=key;refresh()});
 const airframe=models[model];
 $('desc').textContent=airframe.tag;
 $('heroName').textContent=model==='j10'?'歼-10C':airframe.label;
 $('planeName').textContent=model==='j10'?'':airframe.name;
 $('fightOptions').hidden=mode==='free';
 $('duration').hidden=mode!=='clock';
 $('launchHeight').hidden=mode!=='free'||assist||chosenMap==='orbit';
}
refresh();renderDifficulty();
function modal(title,html,actions){$('title').textContent=title;$('body').innerHTML=html;$('actions').replaceChildren(...actions.map(([label,action],i)=>{let b=document.createElement('button');b.className=i===0?'major':'alt';b.textContent=label;b.onclick=action;return b}));show('modal',true);show('toast',false);resetInput()}
function closeModal(){show('modal',false)}
function toast(s){$('toast').textContent=s;show('toast',true);clearTimeout(toast.t);toast.t=setTimeout(()=>show('toast',false),2800)}
function helpText(){
 if(activeMap()==='orbit'){
  const turn=touch?'用左手摇杆转动机头。侧推和制动在摇杆上方，右侧是前推、反推和加力。':'用鼠标转动机头，W / S 前推或反推，Q / E 侧推，A / D 翻滚，X 制动。';
  return '<p>'+turn+'</p><p>松开推进键会保留速度与滑行方向。青色速度标记指示真正的移动方向。</p>';
 }
 const controls=touch
  ?'<p>左手摇杆控制转向和俯仰，松手回中。右手调油门、加力和开火。点顶部按钮切换视角。进阶模式的翻滚和回正键在摇杆上方。</p>'
  :'<p>鼠标转向和俯仰，移回画面中间使指令归零。W / S 调油门，Shift 加力。进阶模式用 A / D 翻滚，按住 X 回正机翼。</p><p>左键机炮，右键发射已锁定导弹。V 或空格切视角，Esc 打开设置。</p>';
 const practice=assist?'':'<p>可在机库选「高空练习」。摇杆向上或鼠标持续向上可完成筋斗。做半圈横滚后松开，可保持倒飞；再上拉可接半筋斗下翻。</p>';
 return controls+'<p>'+controlHelp()+'</p>'+practice;
}
$('help').onclick=()=>modal('飞行操作',helpText(),[['返回',closeModal]]);
function resetInput(){
 keys.clear();touchKeys.clear();stickPointer=null;mouseFire=false;mouseMissile=false;
 $('stickCap').style.transform='translate(-50%, -50%)';
 document.querySelectorAll('.touchDeck .holding').forEach(button=>button.classList.remove('holding'));
 Object.assign(ctl,{mx:0,my:0,fire:false,missile:false,roll:0,power:0,strafe:0,boost:false,assist,level:false});
 sendInput();
}
function begin(){
 phase='flight';view='chase';spec=0;lastEvent=0;overShown=false;note='';destination=null;
 closeModal();show('home',false);show('hud',true);show('controls',true);
 $('switch').textContent='座舱';resetInput();sound();updateTouch();
 const settings=state?.cfg||room?.cfg;
 $('chartToggle').hidden=settings?.mode!=='free';
 $('fireButton').hidden=!settings||settings.mode==='free';
 $('missileButton').hidden=$('fireButton').hidden||settings.guns;
 $('spectate').hidden=true;
 if(activeMap()==='orbit'){toast(touch?'摇杆转向 · 左右侧推 · 松手继续滑行':'Q / E 侧推 · X 制动 · 松开推力继续滑行');return}
 toast(touch?(assist?'拖动左摇杆转向，松手回平':'左摇杆操控 · ↶ / ↷ 翻滚'):(assist?'鼠标转向 · 简易回平 · V 切换座舱':'鼠标转向 · A / D 翻滚 · V 切换座舱'));
}
function home(){$('hud').getContext('2d').clearRect(0,0,$('hud').width,$('hud').height);phase='home';local=null;state=null;room=null;id='me';if(ws){const socket=ws;ws=null;socket.close()}show('home',true);show('hud',false);show('controls',false);closeModal();resetInput();updateTouch()}
function startSolo(){home();local=new Flight(opts(),[{id:'me',team:0,model,name:'你'}]);state=local;begin()}
$('solo').onclick=startSolo;
function switchView(){view=view==='chase'?'cockpit':'chase';$('switch').textContent=view==='chase'?'座舱':'追尾'}$('switch').onclick=switchView;
function send(v){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(v))}
function sendInput(){if(ws&&phase==='flight')send({type:'input',ctl})}
let inputTimer=setInterval(sendInput,48);
function pause(){if(phase!=='flight')return;if(state?.phase==='over')return result();
 const selector='<label>下次起飞的座机</label><select id="nextPlane">'+Object.entries(models).map(([k,m])=>'<option value="'+k+'">'+m.label+' · '+m.name+'</option>').join('')+'</select>';
 const difficulty='<label for="flightDifficulty">飞行操控</label><select id="flightDifficulty"><option value="easy">简易 · 自动回平和近地辅助</option><option value="advanced">进阶 · 手动俯仰和翻滚</option></select>';
 modal(local?'飞行设置':'房间设置',difficulty+selector+helpText(),[['继续飞行',closeModal],...(room?.host===id?[['全员返回准备区',()=>send({type:'readyroom'})]]:[]),['返回机库',home]]);
 $('flightDifficulty').value=assist?'easy':'advanced';
 $('flightDifficulty').onchange=e=>setDifficulty(e.target.value==='easy');
 const p=state?.pilots.find(q=>q.id===id);$('nextPlane').value=p?.nextModel||p?.model||model;
 $('nextPlane').onchange=e=>{if(local)p.nextModel=e.target.value;else send({type:'model',model:e.target.value})}
}
$('menu').onclick=pause;
function toggleChart(){
 if(phase!=='flight'||state?.cfg.mode!=='free')return;
 if($('chartCanvas')&&!$('modal').classList.contains('hide')){closeModal();return}
 if(!flying())return;
 const venue=maps[activeMap()];
 modal(venue.name+'航图','<canvas id="chartCanvas" width="420" height="420" aria-label="当前地图航图"></canvas><div id="chartSpots" aria-label="选择地标"></div>',
  [['继续飞行',closeModal],['清除航点',()=>selectWaypoint(null)]]);
 for(const place of venue.landmarks){
  const button=document.createElement('button');
  button.type='button';button.className='chartSpot';button.style.setProperty('--spot',place.color);
  button.textContent=place.name;
  button.onclick=()=>selectWaypoint(place);
  $('chartSpots').append(button);
 }
 selectWaypoint(destination);
}
function selectWaypoint(place){
 destination=place;
 for(const [i,button] of [...$('chartSpots').children].entries())
  button.setAttribute('aria-pressed',maps[activeMap()].landmarks[i]===place);
}
$('chartToggle').onclick=toggleChart;
function result(){const s=state;if(!s)return;overShown=true;const title=s.winner===0?'平局':s.winner>0?'蓝队获胜':'橙队获胜';modal(title,'<p>'+s.pilots.map(p=>esc(p.name)+'　'+(p.team?'橙':'蓝')+'　'+p.kills+' 击落 / '+p.deaths+' 次坠机').join('<br>')+'</p>',[...(local?[['再来一局',startSolo]]:room?.host===id?[['返回准备区',()=>send({type:'readyroom'})]]:[]),['返回机库',home]])}
function connect(type){
 const code=$('code').value.trim(),name=$('name').value.trim()||'飞行员';if(type==='join'&&!code)return toast('输入朋友的六位房间码');if(!['http:','https:'].includes(location.protocol))return toast('联机请使用随包的「启动联机.cmd」打开网页');
 if(ws){const old=ws;ws=null;old.close()}const s=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host);ws=s;
 s.onopen=()=>send({type,cfg:opts(),code,name,model});s.onerror=()=>toast('未连接到房间服务，请从联机启动器进入');
 s.onclose=()=>{if(ws!==s)return;home();toast('房间连接已关闭')};
 s.onmessage=e=>{if(ws!==s)return;const m=JSON.parse(e.data);if(m.type==='error'){toast(m.message);return}
 if(m.type==='lobby'){room=m;id=m.id;phase='room';state=null;show('home',true);show('hud',false);show('controls',false);updateTouch();roomPanel()}
 if(m.type==='start'){local=null;begin()}
 if(m.type==='host'&&room){room.host=m.host}
 if(m.type==='state'){state=m.s}
 }
}
function roomPanel(){
 const host=id===room.host,c=room.cfg;let summary=(c.mode==='free'?(c.aerobatic?'自由飞行 · 高空练习':'自由飞行'):c.size+'v'+c.size+' · '+(c.mode==='round'?'回合淘汰':'限时 '+c.minutes+' 分钟')+' · '+(c.guns?'纯机炮':'机炮 + 导弹'));
 modal('房间 '+room.code,'<p>'+maps[mapKey(c.map)].name+' · '+summary+'</p><div class="members">'+room.players.map(p=>(c.mode==='free'?'◇':p.team?'橙队':'蓝队')+'　'+esc(p.name)+'　'+models[p.model].label+(p.id===id?' · 你':'')).join('<br>')+'</div><p>朋友打开同一服务器地址，输入房间码即可加入。对战空位由人机补齐。</p>',[...(host?[['全员起飞',()=>send({type:'start'})]]:[]),...(c.mode!=='free'?[['换队',()=>send({type:'team'})]]:[]),...(host?[['调整赛制',roomSettings]]:[]),['离开',home]])
}
function roomSettings(){
 const c=room.cfg;
 const mapSelect='<label for="rmMap">地图</label><select id="rmMap">'+Object.entries(maps).map(([key,place])=>'<option value="'+key+'">'+place.name+'</option>').join('')+'</select>';
 const rules='<label for="rmMode">模式</label><select id="rmMode"><option value="free">自由飞行</option><option value="clock">限时击落</option><option value="round">回合淘汰</option></select><div class="row"><div><label for="rmSize">规模</label><select id="rmSize"><option value="1">1v1</option><option value="2">2v2</option><option value="3">3v3</option></select></div><div><label for="rmW">武器</label><select id="rmW"><option value="all">机炮 + 导弹</option><option value="guns">纯机炮</option></select></div><div><label for="rmT">计时</label><select id="rmT"><option>3</option><option>5</option><option>8</option></select></div></div>';
 modal('房间设置',mapSelect+rules,[['保存',()=>send({type:'config',cfg:{
  map:$('rmMap').value,mode:$('rmMode').value,size:+$('rmSize').value,guns:$('rmW').value==='guns',minutes:+$('rmT').value,aerobatic:c.aerobatic
 }})],['返回',roomPanel]]);
 $('rmMap').value=mapKey(c.map);
 $('rmMode').value=c.mode;$('rmSize').value=c.size;$('rmW').value=c.guns?'guns':'all';$('rmT').value=c.minutes;
}
$('multi').onclick=()=>{if(location.protocol==='file:')return modal('好友联机','<p>双击同目录的「启动联机.cmd」，进入浏览器里的联机版。朋友在同一局域网打开启动窗口列出的 LAN 地址，再输入房间码。</p>',[['返回',closeModal]]);modal('好友房间','<label>呼号</label><input id="name" maxlength="12" placeholder="飞行员"><label>加入现有房间</label><input id="code" maxlength="6" placeholder="六位房间码"><p>新房间使用机库当前选择的规则。</p>',[['创建房间',()=>connect('create')],['加入房间',()=>connect('join')],['返回',home]])};
let inspectPointer=null;
const stage=$('stage');
const canInspect=()=>phase==='home'&&graphics&&$('modal').classList.contains('hide');
stage.addEventListener('pointerdown',event=>{
 if(!canInspect()||event.button!==0||inspectPointer)return;
 inspectPointer={id:event.pointerId,x:event.clientX,y:event.clientY};
 stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event=>{
 if(inspectPointer?.id!==event.pointerId)return;
 const orbit=graphics.orbit;
 orbit.yaw-=(event.clientX-inspectPointer.x)*.008;
 orbit.lift=clamp(orbit.lift+(event.clientY-inspectPointer.y)*.006,-.14,1.22);
 inspectPointer.x=event.clientX;inspectPointer.y=event.clientY;
});
stage.addEventListener('lostpointercapture',()=>inspectPointer=null);
stage.addEventListener('wheel',event=>{
 if(!canInspect())return;
 event.preventDefault();
 graphics.orbit.radius=clamp(graphics.orbit.radius+event.deltaY*.022,16,35);
},{passive:false});
const flying=()=>phase==='flight'&&$('modal').classList.contains('hide');
let stickPointer=null,mouseFire=false,mouseMissile=false;
function updateTouch(){
 document.body.classList.toggle('touch-play',touch&&phase==='flight');
 show('touchDeck',touch&&phase==='flight');
 const space=activeMap()==='orbit';
 $('rollControls').hidden=assist;
 $('spaceControls').hidden=!space;
 $('levelKey').hidden=space;
 $('slowKey').textContent=space?'反推':'减速';
 $('thrustKey').textContent=space?'前推':'加速';
 $('difficultyHint').textContent=controlHelp();
 $('orbitHint').textContent=touch?'拖动旋转':'拖动旋转 · 滚轮缩放';
}
coarse.addEventListener('change',event=>{touch=event.matches;resetInput();updateTouch()});
addEventListener('pointerdown',event=>{
 if(event.pointerType==='touch'&&!touch){touch=true;updateTouch()}
 },{capture:true});
updateTouch();
function steering(value){
 const clipped=clamp(value,-1,1);
 if(!assist)return clipped;
 const normalized=clamp((Math.abs(clipped)-.055)/.945,0,1);
 return Math.sign(clipped)*Math.pow(normalized,1.27);
}
addEventListener('pointermove',event=>{
 if(!flying()||event.pointerType!=='mouse'||event.target.closest('.flightBtns'))return;
 ctl.mx=steering((event.clientX-innerWidth/2)/(innerWidth*.36));
 ctl.my=steering((innerHeight/2-event.clientY)/(innerHeight*.36));
});
function moveStick(event){
 const bounds=$('stick').getBoundingClientRect(),radius=bounds.width*.38;
 let x=(event.clientX-bounds.left-bounds.width/2)/radius;
 let y=(event.clientY-bounds.top-bounds.height/2)/radius;
 const distance=Math.max(1,Math.hypot(x,y));x/=distance;y/=distance;
 ctl.mx=steering(x);ctl.my=steering(-y);
 $('stickCap').style.transform='translate(calc(-50% + '+(x*radius)+'px), calc(-50% + '+(y*radius)+'px))';
}
$('stick').addEventListener('pointerdown',event=>{
 if(!flying()||stickPointer!==null)return;
 stickPointer=event.pointerId;$('stick').setPointerCapture(event.pointerId);moveStick(event);
});
$('stick').addEventListener('pointermove',event=>{if(stickPointer===event.pointerId)moveStick(event)});
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('stick').addEventListener(name,event=>{
 if(stickPointer!==event.pointerId)return;
 stickPointer=null;ctl.mx=0;ctl.my=0;$('stickCap').style.transform='translate(-50%, -50%)';
});
for(const button of $('touchDeck').querySelectorAll('[data-key]')){
 let active=null;const key=button.dataset.key;
 button.addEventListener('pointerdown',event=>{
  if(!flying()||active!==null)return;
  button.setPointerCapture(event.pointerId);active=event.pointerId;touchKeys.add(key);button.classList.add('holding');controls();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
  if(active!==event.pointerId)return;
  active=null;touchKeys.delete(key);button.classList.remove('holding');controls();
 });
}
$('scene').addEventListener('pointerdown',e=>{if(!flying()||e.pointerType!=='mouse')return;if(e.button===0)mouseFire=true;if(e.button===2)mouseMissile=true;controls()});
addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')return;if(e.button===0)mouseFire=false;if(e.button===2)mouseMissile=false;controls()});
addEventListener('contextmenu',e=>{if(phase==='flight')e.preventDefault()});
addEventListener('blur',resetInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetInput()});
function controls(){
 const down=k=>keys.has(k)||touchKeys.has(k);
 ctl.roll=+down('KeyA')-+down('KeyD');
 ctl.power=+down('KeyW')-+down('KeyS');
 ctl.level=down('KeyX')||down('Brake');
 ctl.strafe=+down('KeyE')-+down('KeyQ');
 ctl.boost=down('ShiftLeft')||down('ShiftRight');ctl.fire=mouseFire||down('fire');ctl.missile=mouseMissile||down('missile');
}
$('spectate').onclick=()=>{spec++};
addEventListener('keydown',e=>{
 if(phase!=='flight')return;
 if(e.code==='Escape'){if(!e.repeat){if(flying())pause();else if(!overShown)closeModal()}return}
 if(e.code==='KeyM'&&!e.repeat){toggleChart();return}
 if(!flying())return;
 if(['Space','Tab'].includes(e.code))e.preventDefault();
 if(!e.repeat&&['KeyV','Space'].includes(e.code))switchView();
 if(!e.repeat&&e.code==='Tab')spec++;
 keys.add(e.code);controls();
});
addEventListener('keyup',e=>{keys.delete(e.code);controls()});
let audio,engine,gain,noise,windGain,windFilter;
function sound(){try{if(!audio){audio=new AudioContext();engine=audio.createOscillator();engine.type='sawtooth';gain=audio.createGain();gain.gain.value=0;const filter=audio.createBiquadFilter();filter.frequency.value=170;engine.connect(filter).connect(gain).connect(audio.destination);engine.start();const buf=audio.createBuffer(1,audio.sampleRate*.3,audio.sampleRate);const a=buf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;noise=buf;
 const wind=audio.createBufferSource(),windBuffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),samples=windBuffer.getChannelData(0);
 let pink=0;for(let i=0;i<samples.length;i++){pink=.86*pink+.14*(Math.random()*2-1);samples[i]=pink}
 wind.buffer=windBuffer;wind.loop=true;windFilter=audio.createBiquadFilter();windFilter.type='bandpass';windFilter.Q.value=.63;windGain=audio.createGain();windGain.gain.value=0;wind.connect(windFilter).connect(windGain).connect(audio.destination);wind.start()}audio.resume().catch(()=>{})}catch{}}
function pop(volume,length){if(!audio||!noise)return;const src=audio.createBufferSource(),g=audio.createGain();src.buffer=noise;g.gain.value=volume;g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+length);src.connect(g).connect(audio.destination);src.start();src.stop(audio.currentTime+length)}
let prev=performance.now(),acc=0,lastPop=0;
function frame(now){requestAnimationFrame(frame);const dt=Math.min(.075,(now-prev)/1000);prev=now;const playing=phase==='flight';
 if(local&&flying()){local.pilots[0].ctl=ctl;acc+=dt;while(acc>=1/60){local.step(1/60);acc-=1/60}}
 const s=playing?state:null,me=s?.pilots.find(p=>p.id===id);let p=me;
 if(s){
  const combat=s.cfg.mode!=='free';
  $('fireButton').hidden=!combat;$('missileButton').hidden=!combat||s.cfg.guns;
  $('spectate').hidden=!!me?.alive||s.cfg.mode!=='round'||!touch;
 }

 if(me&&!me.alive&&s.cfg.mode==='round'){let team=s.pilots.filter(q=>q.team===me.team&&q.alive);p=team[spec%team.length]||me}
 if(s)for(const e of s.events)if(e.n>lastEvent){lastEvent=e.n;graphics.burst(e);if(e.kind==='down'){note=e.by+'　›　'+e.who;noteEnd=now+2200;pop(.07,.24)}else if(e.who===id||e.by===id){note=e.by===id?'命中':'机体受击';noteEnd=now+480;pop(.045,.07)}}
 graphics.draw(dt,s,p?.id,view,model,activeMap());paint($('hud'),graphics,s,p,me,view,ctl,now<noteEnd?note:'',touch,destination);
 if(me&&$('chartCanvas')&&!$('modal').classList.contains('hide'))drawChart($('chartCanvas'),me,destination,activeMap());
 if(audio){const slip=activeMap()!=='orbit'&&me?.alive&&flying()?clamp((me.speed-80)/250,0,1)*(1+.65*clamp((65-me.y)/65,0,1)):0;
 windGain?.gain.setTargetAtTime(slip*(view==='cockpit'?.14:.33),audio.currentTime,.19);windFilter?.frequency.setTargetAtTime(380+slip*1400,audio.currentTime,.2);gain.gain.setTargetAtTime(me?.alive&&flying()?(me.boost?.052:me.velocity?(me.braking||me.strafe||me.throttle?.024:.002):.025):0,audio.currentTime,.2);if(me){engine.frequency.setTargetAtTime(30+me.speed*.19+(me.boost?15:0),audio.currentTime,.15);if(ctl.fire&&me.alive&&s.cfg.mode!=='free'&&!me.overheated&&now-lastPop>94){pop(.055,.045);lastPop=now}}}
 if(s?.phase==='over'&&!overShown)result()
}
try{graphics=new View($('scene'),stage);requestAnimationFrame(frame)}catch(e){console.error(e);modal('无法启动 3D 画面','<p>请使用启用硬件加速的新版 Chrome 或 Edge 浏览器。</p>',[])}

