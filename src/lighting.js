import { uploadInstances } from './perf.js';
// Свет степного неба. Один купол с текстурой, без полноэкранных фильтров.
import * as THREE from 'three';

const palettes = {
  day:    ['#1759ac','#388ad8','#85c6f0','#cae7fa','#e4f2fc'],
  snow:   ['#486fa6','#7898be','#a5c4df','#d5e4ed','#eef5f8'],
  dawn:   ['#385494','#737fc2','#c4afd0','#ffccae','#ffe8cd'],
  sunset: ['#283d88','#7267aa','#d58498','#ffad71','#ffe1a2'],
  night:  ['#050f29','#0c1b42','#1e3362','#454779','#786084'],
  polar:  ['#101c38','#1c2c4c','#344569','#565979','#89768a']
};
const W = 2048, H = 512, horizon = H * 0.8;

// Periodic value noise keeps the panorama seamless without consuming gameplay RNG.
function cloudField() {
  let seed = 711;
  const grid = Float32Array.from({length:256*256}, () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  });
  function noise(x,y,period) {
    const i = Math.floor(x), j = Math.floor(y);
    const u=x-i, v=y-j, a=u*u*(3-2*u), b=v*v*(3-2*v);
    const l=i&(period-1), r=(i+1)&(period-1), t=(j&255)*256, d=((j+1)&255)*256;
    return ((1-a)*grid[t+l]+a*grid[t+r])*(1-b)+((1-a)*grid[d+l]+a*grid[d+r])*b;
  }
  const field = new Uint8Array(1024*192);
  for(let y=0;y<192;y++) for(let x=0;x<1024;x++) {
    const altitude=(192-y)/192;
    let sum=0;
    for(let i=0;i<5;i++) {
      const scale=1<<i;
      sum+=noise(x/64*scale, (1-altitude)*scale*14 + i*23, 16*scale)/scale;
    }
    field[y*1024+x]=Math.round(sum*128);
  }
  return field;
}

function makeSky(scene) {
  const canvas=document.createElement('canvas');
  canvas.width=W; canvas.height=H;
  const ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=THREE.RepeatWrapping;
  texture.generateMipmaps=false;
  texture.minFilter=THREE.LinearFilter;
  const dome=new THREE.Mesh(
    new THREE.SphereGeometry(740,96,24,0,2*Math.PI,Math.PI*0.1,Math.PI*0.5),
    new THREE.MeshBasicMaterial({map:texture,side:THREE.BackSide,fog:false,toneMapped:false,depthWrite:false})
  );
  dome.renderOrder=-100;
  dome.name='Astana sky';
  scene.add(dome);
  const field=cloudField();
  const layer=document.createElement('canvas');
  layer.width=1024; layer.height=192;
  const lc=layer.getContext('2d'), pixels=lc.createImageData(1024,192);
  let previous='';
  return function paint(mode,winter) {
    const key=mode+String(winter);
    if(previous===key) return;
    previous=key;
    const colors=palettes[mode];
    const gradient=ctx.createLinearGradient(0,0,0,horizon);
    [0,0.52,0.79,0.95,1].forEach((p,i)=>gradient.addColorStop(p,colors[i]));
    ctx.fillStyle=gradient; ctx.fillRect(0,0,W,H);
    const dusk=mode==='sunset', warm=dusk||mode==='dawn';
    const dark=mode==='night'||mode==='polar';
    const x=W*(dusk?0.789:0.711), y=horizon-(dusk?36:62);
    if(warm) {
      const glow=ctx.createRadialGradient(x,y,6,x,y,156);
      glow.addColorStop(0,'#fffbe3'); glow.addColorStop(0.17,'#ffdc94df');
      glow.addColorStop(0.48,'#ffad614f'); glow.addColorStop(1,'#ffad6100');
      ctx.fillStyle=glow; ctx.fillRect(0,0,W,H);
      ctx.fillStyle='#fffee9'; ctx.beginPath(); ctx.arc(x,y,9,0,Math.PI*2); ctx.fill();
    }
    const base=dark?[56,68,105]:warm?[129,100,147]:[166,194,220];
    const lit=dark?[117,124,162]:warm?[255,213,174]:[255,255,252];
    const alpha=dark?(winter?0.56:0.17):winter?0.78:0.69;
    const data=pixels.data;
    for(let i=0;i<field.length;i++) {
      const row=i>>10, v=field[i];
      const density=THREE.MathUtils.smoothstep(v,winter?94:126,171);
      const light=THREE.MathUtils.clamp(0.82+(field[i>=2048?i-2048:i]-v)*0.022-(v-143)*0.006,0,1);
      for(let k=0;k<3;k++) data[4*i+k]=base[k]+(lit[k]-base[k])*light;
      data[4*i+3]=255*density*alpha*Math.min(1,row/28,(191-row)/22);
    }
    lc.putImageData(pixels,0,0);
    ctx.drawImage(layer,0,horizon-384,W,384);
    texture.needsUpdate=true;
  };
}

// One instanced draw for contact shadows, including devices without shadow maps.
function makeContacts(scene) {
  const c=document.createElement('canvas'); c.width=c.height=64;
  const g=c.getContext('2d'), grad=g.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'#ffffff'); grad.addColorStop(0.48,'#ffffffc0'); grad.addColorStop(1,'#ffffff00');
  g.fillStyle=grad; g.fillRect(0,0,64,64);
  const geo=new THREE.PlaneGeometry(1,1); geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),color:0x101931,
    depthWrite:false,transparent:true,toneMapped:false,opacity:0.52});
  const batch=new THREE.InstancedMesh(geo,mat,48);
  batch.name='Contact shadows'; batch.count=0; batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(batch);
  const matrix=new THREE.Matrix4();
  function add(x,y,z,w,l) {
    matrix.makeScale(w,1,l).setPosition(x,y+0.018,z);
    batch.setMatrixAt(batch.count++,matrix);
  }
  const vehicles=new Set(['car','bus','truck','tow','plow','sweeper','police','govcar','wcar','limo']);
  return (st,objects,curb,quality) => {
    batch.count=0;
    const h=Math.max(0,st.y-st.ground);
    const scale=1/(1+h*0.24);
    add(st.x,Math.max(curb,st.ground),0,1.28*scale,1.04*scale);
    for(const o of objects) {
      if(batch.count>=48) break;
      const z=o.obj.position.z;
      if(!o.obj.visible || z>8 || z<-(quality>=2?32:62) || !vehicles.has(o.type)) continue;
      add(o.x,0,z,o.p.w*1.48,o.p.len*1.23);
    }
    uploadInstances(batch);
  };
}

export function createLighting(scene,sun,hemi,renderer,range) {
  const paint=makeSky(scene), contacts=makeContacts(scene);
  const direction=new THREE.Vector3();
  scene.fog=new THREE.Fog(0xe4f2fc,range*0.45,range);
  sun.shadow.normalBias=0.025;
  sun.shadow.camera.updateProjectionMatrix();
  function set(winter,night,period) {
    const warm=!night && (period==='dawn'||period==='sunset');
    const mode=night?(winter?'polar':'night'):warm?period:winter?'snow':'day';
    const horizonColor=palettes[mode][4];
    scene.background=new THREE.Color(horizonColor);
    scene.fog.color.set(horizonColor);
    scene.fog.near=range*(winter?0.36:night?0.4:0.48);
    paint(mode,winter);
    hemi.color.set(night?0x91a8e2:warm?0xffe7f2:winter?0xe7efff:0xdaeeff);
    hemi.groundColor.set(night?0x8b685c:winter?0xc7d8ed:warm?0xc18d75:0x91867b);
    hemi.intensity=night?1.1:warm?1.48:winter?1.27:1.18;
    sun.color.set(night?0xacc8ff:mode==='sunset'?0xffae68:warm?0xffd1a2:winter?0xfff5e9:0xffeed2);
    sun.intensity=night?0.66:warm?1.85:winter?1.42:2.32;
    renderer.toneMappingExposure=night?1.12:warm?1.08:winter?1.01:1.04;
    if(warm) direction.set(mode==='sunset'?-5:5,7,-12);
    else direction.set(-8,night?10:13,night?-6:6);
    return horizonColor;
  }
  function follow(x) {
    sun.target.position.set(x,0,-3);
    sun.position.copy(sun.target.position).add(direction);
  }
  return {set,follow,contacts};
}
