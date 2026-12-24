import * as THREE from 'three';

const colors = {
  bike:0x00d6cd, scooter:0x45eaff, energy:0xc5ff39, cashback:0x43ffb0,
  suitcase:0xffd65b, baursak:0xffbd39, kumys:0xf6edb4, asyk:0xffd36b, gift:0xff486d, outfit:0xbd8aff
};

// Физика курьера не зависит от частиц. Координата Z растёт при движении к камере.
export function createRunFx(scene, camera) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const capacity = 190;
  const particles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({transparent:true, opacity:.88, depthWrite:false}), capacity);
  particles.frustumCulled=false;
  particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const pool=Array.from({length:capacity},()=>({life:0,color:new THREE.Color()}));
  const dummy=new THREE.Object3D();
  let cursor=0, quality=0, rush=0, clock=0;
  const ring=new THREE.Mesh(new THREE.RingGeometry(.89,1,36),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  ring.rotation.x=-Math.PI/2;
  let ringLife=0;
  // Короткие клинья на периферии кадра. Середина свободна даже на узком экране.
  const strips=new THREE.BufferGeometry();
  const pos=new THREE.BufferAttribute(new Float32Array(16*9),3).setUsage(THREE.DynamicDrawUsage);
  strips.setAttribute('position',pos);
  const wind=new THREE.Mesh(strips,new THREE.MeshBasicMaterial({
    transparent:true,side:THREE.DoubleSide,depthWrite:false,depthTest:false,fog:false
  }));
  wind.frustumCulled=false;
  wind.renderOrder=50;
  scene.add(particles,ring,wind);
  // Салют: залпы в небе впереди. Каждый — шар искр, который раскрывается и гаснет.
  const shells=[];
  const SALUTE=[[0x22e6dc,0xffffff],[0xffc931,0xfff3b0],[0xff5d73,0xffd0d6],[0x6db4ff,0xffffff]];
  function fireworks(st,n=5){
    if(reduced.matches)return;
    for(let i=0;i<n;i++)shells.push({t:.1+i*.34,x:st.x*.5+(i%2?1:-1)*(2.2+(i*7%4)*.9),y:9.4+(i*5%3)*1.7,z:-19-(i%3)*2,c:SALUTE[i%SALUTE.length]});
  }
  function explode(q){
    const n=quality>=2?16:34;
    for(let i=0;i<n;i++){
      const p=pool[cursor++%capacity], u=1-2*(i+.5)/n, a=i*2.39996, r=Math.sqrt(1-u*u), v=4.6+(i%3)*.5;
      p.x=q.x;p.y=q.y;p.z=q.z;
      p.vx=Math.cos(a)*r*v;p.vy=u*v+1.1;p.vz=Math.sin(a)*r*v*.5;
      p.gravity=3.4;p.size=.21;p.stretch=2.2;p.far=true;
      p.life=p.duration=.95+(i%5)*.09;
      p.color.setHex(q.c[i%4?0:1]);
    }
  }
  function reset(){
    for(const p of pool)p.life=0;
    shells.length=0;
    particles.visible=ring.visible=wind.visible=false;
    rush=ringLife=clock=0;
  }
  reset();

  function burst(st,kind,winter=false,side=0){
    const pickup=colors[kind]!==undefined, hit=kind==='hit', land=kind==='land';
    const tint=pickup?colors[kind]:hit?0xff922b:winter?0xb5eaff:0xdcb998;
    const n=Math.ceil((pickup?22:hit?18:land?14:8)*(quality>=2 ? .55:1)*(reduced.matches ? .4:1));
    if((land||pickup)&&!reduced.matches){
      ringLife=1;
      ring.position.set(st.x,st.y+.045,0);
      ring.material.color.setHex(tint);
    }
    for(let i=0;i<n;i++){
      const p=pool[cursor++%capacity], angle=i*2.4+clock;
      const x=Math.cos(angle), z=Math.sin(angle);
      const radius=pickup ? .51:.22;
      p.x=st.x+x*radius+side*.32;
      p.y=st.y+(pickup ? .36+Math.random()*.82:hit ? .65:.1);
      p.z=z*radius+.15;
      p.vx=x*(hit?4:pickup?1.65:2.6);
      p.vy=pickup?2+Math.random()*2:hit?1+Math.random()*3:.6+Math.random()*1.35;
      p.vz=z*1.8;
      p.gravity=pickup?5:hit?14:11;
      p.size=(.035+Math.random()*.045)*(hit?1.2:1);
      p.stretch=hit?3:pickup?1.8:1;
      p.life=p.duration=(pickup ? .48:hit ? .32:.22)*(.75+Math.random()*.5);
      p.color.setHex(i%3===0?0xfff9e4:tint);
    }
  }

  // Два фонтана у краёв кадра. Не меняем случайную последовательность трассы.
  function celebrate(st){
    if(reduced.matches)return;
    const count=quality>=2?14:30;
    for(let i=0;i<count;i++){
      const p=pool[cursor++%capacity], side=i%2?1:-1; p.far=false;
      const k=(i*.618034)%1;
      p.x=st.x+side*(2.55+k*.65);
      p.y=.3+k*.65;
      p.z=-5-(i%5)*.52;
      p.vx=-side*(.55+k);
      p.vy=5.4+(i%7)*.49;
      p.vz=k-.5;
      p.gravity=12;
      p.size=.055+k*.044;
      p.stretch=1.9;
      p.life=p.duration=.77+k*.36;
      p.color.setHex(i%4<2?0x22e6dc:0xffc931);
    }
  }

  function update(dt,speed,boost,level){
    quality=level;
    clock+=dt;
    let count=0;
    for(let i=shells.length-1;i>=0;i--)if((shells[i].t-=dt)<=0)explode(shells.splice(i,1)[0]);
    for(const p of pool){
      if(p.life<=0)continue;
      p.life-=dt;
      if(p.life<=0)continue;
      p.x+=p.vx*dt;
      p.vy-=dt*p.gravity;
      p.y+=p.vy*dt;
      p.z+=(p.vz+(p.far?0:speed*.42))*dt;
      const r=p.size*Math.sqrt(p.life/p.duration);
      dummy.position.set(p.x,p.y,p.z);
      dummy.rotation.set(0,clock*5,-Math.atan2(p.vx,p.vy));
      dummy.scale.set(r,r*p.stretch,r);
      dummy.updateMatrix();
      particles.setMatrixAt(count,dummy.matrix);
      particles.setColorAt(count++,p.color);
    }
    particles.visible=count>0;
    if(count){
      particles.count=count;
      particles.instanceMatrix.needsUpdate=particles.instanceColor.needsUpdate=true;
    }
    ringLife=Math.max(0,ringLife-dt*3.8);
    ring.visible=ringLife>0;
    if(ring.visible){
      ring.position.z+=speed*dt*.48;
      ring.scale.setScalar(.28+.96*(1-ringLife*ringLife));
      ring.material.opacity=.64*ringLife;
    }
    const target=THREE.MathUtils.clamp((speed-14)/14+boost*.52,0,1);
    rush+=(target-rush)*(1-Math.exp(-dt*6));
    wind.visible=rush>.035 && !reduced.matches && level<3;
    if(!wind.visible)return;
    wind.position.copy(camera.position);
    wind.quaternion.copy(camera.quaternion);
    const depth=camera.near+.5, h=depth*Math.tan(camera.fov*Math.PI/360)/camera.zoom;
    wind.scale.set(h*camera.aspect,h,depth);
    wind.material.opacity=.32*rush;
    wind.material.color.setHex(boost>.1?0x83eeff:0xffffff);
    const total=level>=2?8:16;
    strips.setDrawRange(0,total*3);
    for(let i=0;i<total;i++){
      const t=(clock*(1.6+i%4*.27)+i*.618)%1;
      const x=(i%2?1:-1)*(.68+t*.54), y=((i*7%17)/8-1)*.94;
      const w=.009*Math.sin(t*Math.PI);
      const k=1-(.07+.18*rush)*Math.sin(t*Math.PI);
      pos.setXYZ(3*i,x,y*Math.abs(x)-w,-1);
      pos.setXYZ(3*i+1,x,y*Math.abs(x)+w,-1);
      pos.setXYZ(3*i+2,x*k,y*Math.abs(x)*k,-1);
    }
    pos.needsUpdate=true;
  }
  return {reset,burst,celebrate,fireworks,update};
}
