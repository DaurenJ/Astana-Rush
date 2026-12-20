// A lightweight, playable overhead route preview for devices lacking WebGL 2.
import { SIZE,BLOCK,TURN_RADIUS,TURN_NOTICE,makeRoute,available,choose,advance,pose,same,world } from './route.js';
const $=id=>document.getElementById(id),view=$('view'),root=$('game');
const canvas=document.createElement('canvas');view.append(canvas);
const ctx=canvas.getContext('2d'),map=$('map'),mc=map.getContext('2d');
const r=makeRoute(), max=(SIZE-1)*BLOCK,buttons=[...document.querySelectorAll('[data-turn]')];
const goals=[{node:{x:1,z:2},name:'Байтерек'},{node:{x:2,z:1},name:'EXPO · Нұр Әлем'},{node:{x:0,z:1},name:'Хан Шатыр'},{node:{x:2,z:3},name:'Жилой квартал'}];
let paused=true,started=false,lane=2,lateral=-1.4,goal=0,money=0,visits=0,toastT=0,jump=0,slide=0;
const offsets=[-6.7,-4.2,-1.4,1.4,4.2,6.7];
let width=1,height=1;
function resize(){width=root.clientWidth;height=root.clientHeight;const dpr=Math.min(devicePixelRatio||1,2);canvas.width=width*dpr;canvas.height=height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);}
addEventListener('resize',resize);resize();
function line(x,z,X,Z,col,w,dash=[]){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.setLineDash(dash);ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(X,Z);ctx.stroke();ctx.setLineDash([]);}
function rect(x,z,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,z,w,h);}
function draw(p,dt){
 ctx.fillStyle='#c2d5dc';ctx.fillRect(0,0,width,height);
 const scale=Math.min(width/108,height/180);
 lateral+=(offsets[lane]-lateral)*Math.min(1,dt*12);
 ctx.save();ctx.translate(width/2,height*.67);ctx.scale(scale,scale);ctx.rotate(-Math.atan2(p.dx,-p.dz));ctx.translate(-p.x+p.dz*lateral,-p.z-p.dx*lateral);
 rect(-52,-52,max+104,max+104,'#dce8ef');
 for(let x=-1;x<SIZE;x++)for(let z=-1;z<SIZE;z++){
   const ax=x*BLOCK+9,az=z*BLOCK+9;
   for(const dx of [3,45])for(const dz of [3,45]){
     const xx=ax+dx,zz=az+dz;if(xx< -49||zz< -49||xx>max+30||zz>max+30)continue;
     rect(xx+2,zz+3,30,29,'#9da9b0');
     rect(xx,zz,30,28,['#aaacb3','#b9baa7','#91a9ba','#c0b6a7'][Math.abs(x+2*z+dx+dz)%4]);
     rect(xx+2,zz+2,26,24,'#e0e5e5');rect(xx+4,zz+4,22,20,'#b0bdc6');
   }
 }
 for(let i=0;i<SIZE;i++){
   const t=i*BLOCK;
   rect(t-8.6,-8.6,17.2,max+17.2,'#babccb');rect(-8.6,t-8.6,max+17.2,17.2,'#babccb');
   rect(t-5.6,-8.6,11.2,max+17.2,'#525c64');rect(-8.6,t-5.6,max+17.2,11.2,'#525c64');
   for(let j=0;j<SIZE-1;j++){
     const lo=j*BLOCK+9,hi=(j+1)*BLOCK-9;
     line(t,lo,t,hi,'#e5ca77',.22);line(lo,t,hi,t,'#e5ca77',.22);
     for(const v of [-2.8,2.8]){line(t+v,lo,t+v,hi,'#fff',.18,[3,4]);line(lo,t+v,hi,t+v,'#fff',.18,[3,4]);}
   }
 }
 for(const g of goals){const p=world(g.node);ctx.fillStyle='#f8c958';ctx.beginPath();ctx.arc(p.x,p.z,2.1,0,Math.PI*2);ctx.fill();}
 ctx.restore();
 const cy=height*.67-jump*8;ctx.save();ctx.translate(width/2,cy);
 ctx.fillStyle='#28394e';ctx.beginPath();ctx.ellipse(0,4,13,8,0,0,6.283);ctx.fill();
 ctx.fillStyle='#15283b';ctx.fillRect(-6,-6,12,slide?12:19);
 ctx.fillStyle='#32a9c9';ctx.fillRect(-9,-12,18,19);
 ctx.fillStyle='#ffd048';ctx.fillRect(-8,-5,16,17);
 ctx.fillStyle='#2b2925';ctx.beginPath();ctx.arc(0,-14,6,0,6.283);ctx.fill();
 ctx.restore();
}
function mini(p){
 const s=(map.width-28)/(SIZE-1),x=v=>14+v/BLOCK*s;
 mc.clearRect(0,0,map.width,map.height);mc.strokeStyle='#6b8699';mc.lineWidth=5;
 for(let i=0;i<SIZE;i++){mc.beginPath();mc.moveTo(14,14+i*s);mc.lineTo(map.width-14,14+i*s);mc.moveTo(14+i*s,14);mc.lineTo(14+i*s,map.height-14);mc.stroke();}
 const g=goals[goal].node;mc.fillStyle='#ffd35f';mc.beginPath();mc.arc(x(g.x*BLOCK),x(g.z*BLOCK),6,0,6.283);mc.fill();
 mc.save();mc.translate(x(p.x),x(p.z));mc.rotate(Math.atan2(p.dx,-p.dz));mc.fillStyle='#76ebd8';mc.beginPath();mc.moveTo(0,-8);mc.lineTo(6,6);mc.lineTo(-6,6);mc.closePath();mc.fill();mc.restore();
}
function hud(p){
 $('distance').textContent=Math.floor(r.total)+' м';$('money').textContent=money.toLocaleString('ru-RU')+' ₸';
 const g=goals[goal];$('goal').textContent='Доставка · '+g.name;$('goalDistance').textContent='До точки ~ '+Math.round(Math.abs(g.node.x*BLOCK-p.x)+Math.abs(g.node.z*BLOCK-p.z))+' м';
 mini(p);
 const show=!r.arc&&BLOCK-r.s<=TURN_NOTICE&&!paused;$('junction').hidden=!show;
 if(show){$('junctionHint').textContent='ПЕРЕКРЁСТОК · '+Math.max(0,Math.ceil(BLOCK-r.s-TURN_RADIUS))+' м';const opts=available(r.b,r.d);buttons.forEach(b=>{b.disabled=!opts.includes(b.dataset.turn);b.classList.toggle('selected',r.choice===b.dataset.turn);});}
}
function turn(c){if(!paused){choose(r,c);hud(pose(r));}}
buttons.forEach(b=>b.addEventListener('click',()=>turn(b.dataset.turn)));
function act(a){if(paused)return;if(a==='left')lane=Math.max(0,lane-1);if(a==='right')lane=Math.min(5,lane+1);if(a==='jump'&&!jump)jump=.65;if(a==='slide'&&!slide)slide=.8;}
let touch;
view.addEventListener('pointerdown',e=>{touch={x:e.clientX,y:e.clientY,id:e.pointerId};view.setPointerCapture(e.pointerId);});
view.addEventListener('pointercancel',()=>touch=null);
view.addEventListener('pointerup',e=>{if(!touch)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y;touch=null;if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;act(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'jump':'slide');});
function pause(){paused=true;$('junction').hidden=true;$('overlay').hidden=false;$('loading').textContent='2D-просмотр · пауза';$('start').textContent='ПРОДОЛЖИТЬ';}
$('pause').addEventListener('click',pause);
$('start').addEventListener('click',()=>{started=true;paused=false;$('overlay').hidden=true;});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started)pause();});
addEventListener('keydown',e=>{if(e.repeat)return;const a={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',ArrowDown:'slide',Space:'jump',KeyA:'left',KeyD:'right',KeyS:'slide'}[e.code],c={KeyQ:'left',KeyW:'straight',KeyE:'right'}[e.code];if(a){e.preventDefault();act(a);}if(c){e.preventDefault();turn(c);}if(e.code==='Escape'&&started)pause();});
$('loading').textContent='WebGL недоступен · 2D-просмотр маршрутов';$('start').disabled=false;$('start').textContent='ПОСМОТРЕТЬ КАРТУ';
$('hint').textContent='2D-просмотр · свайпы по линиям · стрелки на перекрёстках';
let last=performance.now(),hudT=0;
function frame(t){requestAnimationFrame(frame);const dt=Math.max(0,Math.min(.05,(t-last)/1000));last=t;
 const p=paused?pose(r):advance(r,10.5*dt);
 if(!paused){jump=Math.max(0,jump-dt);slide=Math.max(0,slide-dt);
 if(visits!==r.visits){visits=r.visits;if(same(r.lastNode,goals[goal].node)){money+=1500;goal=(goal+1)%goals.length;$('toast').textContent='Заказ доставлен · +1 500 ₸';$('toast').classList.add('show');toastT=2.5;}}
 if(toastT>0&&(toastT-=dt)<=0)$('toast').classList.remove('show');
 hudT+=dt;if(hudT>.09){hud(p);hudT=0;}}
 draw(p,dt);
}
hud(pose(r));requestAnimationFrame(frame);
