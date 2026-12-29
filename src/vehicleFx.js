import { uploadInstances } from './perf.js';
import { weatherState } from './weather.js';
// Общие для всего потока диски, огни и пятна света. Локальный перед машины — +Z.
import * as THREE from 'three';

function texture(draw) {
  const c=document.createElement('canvas');
  c.width=c.height=128;
  draw(c.getContext('2d'));
  const t=new THREE.CanvasTexture(c);
  t.colorSpace=THREE.SRGBColorSpace;
  return t;
}

function alloy(c) {
  const disc=(r,fill)=>{
    c.fillStyle=fill;
    c.beginPath(); c.arc(64,64,r,0,Math.PI*2); c.fill();
  };
  disc(64,'#20262e'); disc(57,'#d0dae2'); disc(51,'#27313c');
  c.translate(64,64);
  for(let i=0;i<5;i++) {
    c.rotate(Math.PI*2/5);
    c.fillStyle='#b5c3cf';
    c.beginPath(); c.moveTo(-10,0); c.lineTo(-5,-55); c.lineTo(12,-54); c.lineTo(6,0); c.fill();
    c.fillStyle='#eff5f7'; c.fillRect(1,-54,4,37);
  }
  c.translate(-64,-64); disc(18,'#748393'); disc(10,'#dce8f1');
}

function glow(c) {
  const grad=c.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff'); grad.addColorStop(0.21,'#ffffffbc');
  grad.addColorStop(0.55,'#ffffff30'); grad.addColorStop(1,'#ffffff00');
  c.fillStyle=grad; c.fillRect(0,0,128,128);
}

export function createVehicleFx(scene) {
  const halo=texture(glow);
  function batch(name,geo,map,size,additive) {
    const mat=new THREE.MeshBasicMaterial({map,transparent:additive,depthWrite:!additive,
      blending:additive?THREE.AdditiveBlending:THREE.NormalBlending,toneMapped:false});
    const mesh=new THREE.InstancedMesh(geo,mat,size);
    mesh.name=name; mesh.frustumCulled=false; mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  }
  const wheels=batch('Rolling rims',new THREE.CircleGeometry(1,24),texture(alloy),128,false);
  const lights=batch('Traffic lights FX',new THREE.PlaneGeometry(),halo,128,true);
  const beams=batch('Headlight pools',new THREE.PlaneGeometry().rotateX(-Math.PI/2),halo,96,true);
  const basis=new THREE.Matrix4(), m=new THREE.Matrix4(), spin=new THREE.Matrix4();
  const white=new THREE.Color(0xfff2ca), red=new THREE.Color(0xff1b0b);
  const amber=new THREE.Color(0xff970d), blue=new THREE.Color(0x1968ff);
  const pool=new THREE.Color(0xffe4aa).multiplyScalar(0.24);
  const dim=new THREE.Color(0xff210c).multiplyScalar(0.45);
  // Днём у встречных — узкие дневные ходовые огни; в дождь горит ближний свет.
  const drl=new THREE.Color(0xf4f8ff).multiplyScalar(0.62);
  const tailDay=new THREE.Color(0xff210c).multiplyScalar(0.28);
  const tailPool=new THREE.Color(0xff2a10).multiplyScalar(0.1);
  const redPool=new THREE.Color(0xff2a10).multiplyScalar(0.22);
  function insert(mesh,color) {
    if(mesh.count>=mesh.instanceMatrix.count) return;
    m.premultiply(basis);
    mesh.setMatrixAt(mesh.count,m);
    if(color) mesh.setColorAt(mesh.count,color);
    mesh.count++;
  }
  function lamp(x,y,z,w,h,color) {
    // Плоскость смотрит на камеру, в том числе у попутных машин.
    m.makeScale(w*basis.elements[0],h,1).setPosition(x,y,z);
    insert(lights,color);
  }
  let clock=0;
  function draw(obj,night,quality) {
    const fx=obj.userData.vehicle, z=obj.position.z;
    const fleet=obj.userData.fleet;
    if(fleet?.far) {
      const detail=z>-(quality>=2?17:32);
      fleet.near.visible=detail;
      fleet.far.visible=!detail;
    }
    const small=obj.userData.farParts;
    if(small){
      const near=z>-(quality>=2?24:44);
      if(obj.userData.nearNow!==near){obj.userData.nearNow=near;for(const o of small)o.visible=near;}
    }
    if(!fx || !obj.visible || z>5)return;
    const signal=obj.userData.turnSignal;
    const distant=z<-(quality>=2?29:55);
    if(distant && !signal)return;
    const front=Math.cos(obj.rotation.y)>0;
    basis.makeRotationY(obj.rotation.y).setPosition(obj.position);
    if(signal){
      const x=signal*(fx.lampX+.14);
      const y=front?fx.headY:fx.tailY;
      const zFace=(front?1:-1)*(fx.half+.115);
      lamp(x,y,zFace,distant?1.52:1.12,distant ? .9:.7,amber);
      lamp(x,y,zFace,.43,.24,amber);
    }
    if(distant)return;
    if(!fleet && z>-(quality>=2?12:24)) {
      spin.makeRotationX(fx.angle);
      for(const sign of [-1,1]) {
        for(const axle of fx.axles) {
          m.makeRotationY(sign*Math.PI/2).premultiply(spin);
          m.scale(fx.scale).setPosition(sign*fx.side,fx.radius,axle);
          insert(wheels);
        }
      }
    }
    const face=(front?1:-1)*(fx.half+0.105);
    const braking=fx.brake || obj.userData.stopped;
    const wet=weatherState.rain && !night, wetNight=weatherState.rain && night;
    for(const sign of [-1,1]) {
      const x=sign*fx.lampX;
      if(wet && !braking) lamp(x,front?fx.headY:fx.tailY,face,front?0.8:0.6,front?0.38:0.3,front?white:tailDay);
      else if(!night && front && z>-40) lamp(x*1.04,fx.headY+.02,face,0.62,0.14,drl);
      if(night || (!front && braking)) {
        lamp(x,front?fx.headY:fx.tailY,face,front?0.96:0.75,front?0.48:0.36,front?white:braking?red:dim);
      }
      if(night && z>-32) {
        m.makeScale(1.85,1,5.1).setPosition(x,0.027,fx.half+1.62);
        insert(beams,pool);
        // красный отсвет задних фонарей на асфальте, на мокром — длиннее
        m.makeScale(1.1,1,wetNight?3.4:1.7).setPosition(x,0.028,-(fx.half+(wetNight?1.5:0.7)));
        insert(beams,braking?redPool:tailPool);
      }
    }
    if(!front && braking) lamp(0,fx.tailY+0.29,face,0.66,0.13,red);
    if(!front && obj.userData.indicator) lamp(-1.15,1.45,face,0.54,0.48,amber);
    if(obj.userData.model==='govcar' && front && fx.moving) {
      const side=Math.sin(clock*12)>0?1:-1;
      lamp(side*.32,.68,face,.49,.22,side>0?blue:red);
    }
    if(fx.beacon && fx.moving) {
      const side=Math.sin(clock*10)>0?1:-1;
      if(obj.userData.truck==='ambulance'){
        lamp(side*(front?.46:.635),fx.beacon,front?1.16:-2.69,.86,.54,blue);
      }else if(obj.userData.truck==='fire'){
        lamp(side*(front?.558:.88),front?fx.beacon:2.91,front?3.91:-4.37,.92,.55,blue);
      }else lamp(side*0.4,fx.beacon,fleet?-0.06:0,1.2,0.68,side>0?blue:red);
    }
  }
  return (dt,objects,traffic,night,quality)=>{
    clock+=dt;
    wheels.count=lights.count=beams.count=0;
    for(const o of objects) draw(o.obj,night,quality);
    for(const c of traffic) draw(c.obj,night,quality);
    uploadInstances(wheels);
    uploadInstances(lights);
    uploadInstances(beams);
  };
}

// Центры осей и наружные плоскости дисков измерены на моделях assets/cars.glb.
const axles={
  camry:[-1.11,1.20], cobalt:[-1.07,1.16], cruiser:[-1.16,1.24],
  tucson:[-0.92,1.25], taxi:[-1.15,1.23]
};
export function equipCar(obj,m,kind,glb) {
  const h=m.L/2;
  const original=glb && axles[kind];
  equip(obj,h,original || [0.92-h,h-0.98],original?0.367:m.r,
    original?0.751:(m.W/2-0.06)*1.02+0.154,m.W/2-0.31,m.nose-0.065,m.tail-0.113);
}
export function equip(obj,half,axles,radius,side,lampX,headY,tailY,beacon=0) {
  const scale=new THREE.Vector3().setScalar(radius*0.64);
  obj.userData.vehicle={half,axles,radius,side,lampX,headY,tailY,beacon,scale,
    angle:0,travel:0,moving:false,brake:false};
}
export function roll(obj,meters,brake=false) {
  const f=obj.userData.vehicle;
  if(!f) return;
  f.moving=meters>0;
  f.brake=brake;
  f.travel=(f.travel+meters)%10000;
  f.angle=(f.angle+meters/f.radius)%(Math.PI*2);
  const fleet=obj.userData.fleet;
  if(fleet?.near.visible) for(const wheel of fleet.wheels) wheel.rotation.x=f.angle;
  obj.position.y=f.moving?0.009*Math.sin(f.travel*1.6):0;
  obj.rotation.x=f.moving?0.002*Math.sin(f.travel*0.9)+(brake?0.006:0):0;
}

