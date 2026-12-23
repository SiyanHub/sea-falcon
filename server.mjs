import http from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {networkInterfaces} from 'node:os';
import {randomBytes} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {Flight,config} from './public/engine.mjs';
import {models,clamp} from './public/world.mjs';
const local=existsSync(path.join(process.cwd(),'海隼.html'))?process.cwd():path.join(process.cwd(),'dist');
const page=readFileSync(path.join(local,'海隼.html'));
const server=http.createServer((req,res)=>{if(!['/','/index.html'].includes((req.url||'').split('?')[0])){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(page)});
const wss=new WebSocketServer({server,maxPayload:4096}),rooms=new Map();
const send=(s,o)=>{if(s.readyState===WebSocket.OPEN)s.send(JSON.stringify(o))};
function lobby(r){for(const [id,s] of r.peers)send(s,{type:'lobby',code:r.code,id,host:r.host,cfg:r.cfg,players:[...r.peers.values()].map(s=>s.info)})}
function leave(s){let r=s.room;if(!r)return;s.room=null;r.peers.delete(s.info.id);
 if(!r.peers.size){rooms.delete(r.code);return}
 if(r.host===s.info.id)r.host=r.peers.keys().next().value;
 if(r.game){let p=r.game.pilots.find(p=>p.id===s.info.id);if(p)p.bot=true;for(const sock of r.peers.values())send(sock,{type:'host',host:r.host})}else lobby(r)
}
wss.on('connection',s=>{s.on('error',()=>{});s.on('close',()=>leave(s));s.on('message',data=>{
 let m;try{m=JSON.parse(data)}catch{return}if(!m||typeof m!=='object')return;
 const err=message=>send(s,{type:'error',message});let r=s.room;
 if(m.type==='create'||m.type==='join'){
 if(r)return;const create=m.type==='create';if(create){
 let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(rooms.has(code));r={code,cfg:config(m.cfg),peers:new Map()};rooms.set(code,r)
 }else r=rooms.get(String(m.code).trim().toUpperCase());if(!r)return err('房间码不存在');if(r.game)return err('该房间正在飞行，等待房主返回准备区');
 if(r.peers.size>=(r.cfg.mode==='free'?6:r.cfg.size*2))return err('房间已满');
 let a=[...r.peers.values()].filter(v=>v.info.team===0).length;const id=randomBytes(5).toString('hex');s.info={id,name:String(m.name||'飞行员').slice(0,12),model:Object.hasOwn(models,m.model)?m.model:'j10',team:a<=r.peers.size-a?0:1};s.room=r;r.peers.set(id,s);if(create)r.host=id;lobby(r);return
 }
 if(!r)return;
 if(m.type==='model'&&Object.hasOwn(models,m.model)){
  s.info.model=m.model;if(r.game){const p=r.game.pilots.find(p=>p.id===s.info.id);if(p)p.nextModel=m.model}else lobby(r);return
 }
 if(m.type==='leave'){leave(s);return}
 if(m.type==='readyroom'&&r.host===s.info.id){r.game=null;lobby(r);return}
 if(m.type==='config'&&!r.game&&r.host===s.info.id){const cfg=config(m.cfg);if(cfg.mode!=='free'&&[0,1].some(t=>[...r.peers.values()].filter(p=>p.info.team===t).length>cfg.size))return err('请先调整队伍人数');r.cfg=cfg;lobby(r);return}
 if(m.type==='team'&&!r.game){const team=1-s.info.team;if(r.cfg.mode!=='free'&&[...r.peers.values()].filter(p=>p.info.team===team).length>=r.cfg.size)return err('该队已满');s.info.team=team;lobby(r);return}
 if(m.type==='start'&&r.host===s.info.id&&!r.game){r.game=new Flight(r.cfg,[...r.peers.values()].map(s=>s.info));for(const p of r.peers.values())send(p,{type:'start'});return}
 if(m.type==='input'&&r.game){const p=r.game.pilots.find(p=>p.id===s.info.id),v=m.ctl;if(p&&v){for(const k of ['mx','my','roll','power','strafe'])p.ctl[k]=clamp(Number(v[k])||0,-1,1);for(const k of ['boost','fire','missile','assist','level'])p.ctl[k]=!!v[k]}}
 })});
let ticks=0,last=performance.now(),acc=0;setInterval(()=>{const now=performance.now();acc+=Math.min(.2,(now-last)/1000);last=now;while(acc>=1/60){for(const r of rooms.values())r.game?.step(1/60);acc-=1/60}
 for(const r of rooms.values())if(r.game){let msg=JSON.stringify({type:'state',s:r.game.snapshot()});for(const s of r.peers.values())if(s.readyState===1&&s.bufferedAmount<100000)s.send(msg)}
},50);
const port=Number(process.env.PORT)||8137;server.listen(port,'0.0.0.0',()=>{console.log('Cape Flight: http://localhost:'+port);for(const a of Object.values(networkInterfaces()).flat())if(a.family==='IPv4'&&!a.internal)console.log('LAN: http://'+a.address+':'+port);if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',['http://localhost:'+port],{windowsHide:true,stdio:'ignore'}).unref()});
