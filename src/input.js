// Один жест — одно действие. Горизонтальные команды не задерживают прыжки.
import { CFG } from './config.js';

export function createInput(el, onDouble = () => {}) {
  const queue = [];
  const lateral = a => a === 'left' || a === 'right';
  let sx=0, sy=0, id=null, fired=false, jumpLeft=0;

  function clear(){
    queue.length=0;
    jumpLeft=0;
    id=null;
  }
  function push(a){
    if (a==='slide') {jumpLeft=0;if(queue.includes('slide'))return;}
    // Разворот отменяет ещё не начатые шаги в прежнюю сторону.
    if (lateral(a)) {
      for(let i=queue.length-1;i>=0;i--)
        if(lateral(queue[i]) && queue[i]!==a) queue.splice(i,1);
    }
    // Прыжок и подкат должны пройти даже при серии из трёх боковых свайпов.
    if(queue.length===3 && !lateral(a)){
      for(let i=queue.length-1;i>=0;i--){
        if(lateral(queue[i])){queue.splice(i,1);break;}
      }
    }
    if(queue.length<3)queue.push(a);
  }
  const keys = {
    ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
    ArrowUp:'jump',KeyW:'jump',Space:'jump',ArrowDown:'slide',KeyS:'slide'
  };
  addEventListener('keydown',e=>{
    if((e.code==='ShiftLeft'||e.code==='ShiftRight') && !e.repeat && !e.target.closest?.('input,textarea')){onDouble();return;}
    const a=keys[e.code];
    if(!a || e.target.closest?.('input,textarea,select,[contenteditable=true]') ||
       (e.code==='Space' && e.target.closest?.('button')))return;
    e.preventDefault();
    if(!e.repeat)push(a);
  });

  // Двойное касание: два коротких нажатия почти в одном месте, без движения пальца.
  let threshold=CFG.swipeMin, downT=0, tapT=-1e9, tapX=0, tapY=0;
  el.addEventListener('pointerdown',e=>{
    if(id!==null || !e.isPrimary || e.button!==0 || e.target.closest('button,input,textarea,select'))return;
    id=e.pointerId; sx=e.clientX; sy=e.clientY; fired=false; downT=e.timeStamp;
    threshold=Math.max(16,Math.min(CFG.swipeMin,el.clientWidth*.056));
    el.setPointerCapture?.(id);
    e.preventDefault();
  });
  function read(e,final=false){
    if(id!==e.pointerId || fired)return;
    const dx=e.clientX-sx,dy=e.clientY-sy;
    const x=Math.abs(dx),y=Math.abs(dy),major=Math.max(x,y);
    if(major<threshold)return;
    // Диагональному жесту даём немного больше пути, чтобы определить направление.
    if(!final && major<1.45*threshold && major<1.22*Math.min(x,y))return;
    fired=true;
    push(x>y ? (dx<0?'left':'right') : (dy<0?'jump':'slide'));
  }
  el.addEventListener('pointermove',e=>read(e));
  el.addEventListener('pointerup',e=>{
    if(id!==e.pointerId)return;
    read(e,true);
    id=null;
    if(fired || e.timeStamp-downT>350){tapT=-1e9;return;}
    if(e.timeStamp-tapT<420 && Math.hypot(sx-tapX,sy-tapY)<90){tapT=-1e9;onDouble();}
    else{tapT=e.timeStamp;tapX=sx;tapY=sy;}
  });
  const cancel=e=>{if(id===e.pointerId)id=null;};
  el.addEventListener('pointercancel',cancel);
  el.addEventListener('lostpointercapture',cancel);
  addEventListener('blur',clear);

  function next(st){
    if(jumpLeft>0 && !st.air){jumpLeft=0;return 'jump';}
    for(let i=0;i<queue.length;i++){
      const a=queue[i];
      if(lateral(a) && st.laneT<1){
        const dir=a==='left'?-1:1;
        if((st.lane-st.prevLane)*dir>=0)continue;
      }
      queue.splice(i,1);
      const second=st.wings>0 && !st.airJump && st.railX==null;   // кумыс: прыжок в воздухе
      if(a==='jump' && st.air && st.edgeTime<=0 && !second){
        if(st.vy<0)jumpLeft=CFG.jumpBuffer;
        i--;
        continue;
      }
      if(a==='slide'){jumpLeft=0;if(st.air?st.dropping:st.slideT>0){i--;continue;}}
      return a;
    }
  }
  return {next,clear,tick(dt){jumpLeft=Math.max(0,jumpLeft-dt);}};
}
