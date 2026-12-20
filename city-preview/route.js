// Fixed street graph. All distances are in metres. X/Z coordinates are in world space.
export const SIZE=4, BLOCK=96, TURN_RADIUS=8.6, TURN_NOTICE=32;
const node=(x,z)=>({x,z});
export const directions=[node(0,-1),node(1,0),node(0,1),node(-1,0)];
export const world=n=>({x:n.x*BLOCK,z:n.z*BLOCK});
const add=(a,b)=>node(a.x+b.x,a.z+b.z);
const sub=(a,b)=>node(a.x-b.x,a.z-b.z);
const mul=(a,k)=>node(a.x*k,a.z*k);
const inside=n=>n.x>=0&&n.x<SIZE&&n.z>=0&&n.z<SIZE;
export const same=(a,b)=>a.x===b.x&&a.z===b.z;
export const right=d=>node(-d.z,d.x);
export const left=d=>mul(right(d),-1);
const choiceDir=(d,choice)=>choice==='left'?left(d):choice==='right'?right(d):d;
export function available(next,d){
  return ['left','straight','right'].filter(c=>inside(add(next,choiceDir(d,c))));
}
export function makeRoute(){
  const a=node(1,SIZE-1),b=node(1,SIZE-2);
  return {a,b,d:sub(b,a),s:26,arc:null,choice:null,total:0,turns:0,lastNode:null,visits:0};
}
export function choose(route,c){
  if(route.arc||BLOCK-route.s>TURN_NOTICE||!available(route.b,route.d).includes(c))return false;
  route.choice=c;return true;
}
export function pose(r){
  if(!r.arc){const p=add(world(r.a),mul(r.d,r.s));return {...p,dx:r.d.x,dz:r.d.z};}
  const {start,d,out,s,len,straight}=r.arc;
  if(straight){const p=add(start,mul(d,s));return {...p,dx:d.x,dz:d.z};}
  const theta=Math.PI/2*s/len, c=Math.cos(theta), q=Math.sin(theta);
  const p=add(start,add(mul(out,TURN_RADIUS*(1-c)),mul(d,TURN_RADIUS*q)));
  const v=add(mul(d,c),mul(out,q));
  return {...p,dx:v.x,dz:v.z};
}
export function advance(r,metres){
  if(!Number.isFinite(metres)||metres<0)throw Error('Invalid distance');
  while(metres>1e-8){
    if(r.arc){
      const a=r.arc,step=Math.min(metres,a.len-a.s);a.s+=step;metres-=step;r.total+=step;
      if(a.s>=a.len-1e-8){
        r.lastNode=r.b;r.visits++;
        if(!a.straight)r.turns++;
        r.a=r.b;r.b=add(r.b,a.out);r.d=a.out;r.s=TURN_RADIUS;r.arc=null;r.choice=null;
      }
      continue;
    }
    const step=Math.min(metres,BLOCK-TURN_RADIUS-r.s);
    r.s+=step;r.total+=step;metres-=step;
    if(r.s>=BLOCK-TURN_RADIUS-1e-8){
      const opts=available(r.b,r.d);
      const c=opts.includes(r.choice)?r.choice:opts.includes('straight')?'straight':opts.includes('right')?'right':'left';
      const out=choiceDir(r.d,c),straight=c==='straight';
      r.arc={start:add(world(r.b),mul(r.d,-TURN_RADIUS)),d:r.d,out,s:0,len:straight?2*TURN_RADIUS:Math.PI*TURN_RADIUS/2,straight};
      r.choice=c;
    }
  }
  return pose(r);
}
