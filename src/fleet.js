import {taxiLook} from "./taxiLook.js";
import { skipHiddenTransforms } from './perf.js';
// Mobile GLBs retain the separate wheel pivots. The far meshes are pre-merged.
import * as THREE from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
// распаковка силами браузера, вне основного потока; старый браузер — прежним способом
async function gunzip(data) {
  if (typeof DecompressionStream === 'function') try {
    return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  } catch { /* ниже запасной путь */ }
  return gunzipSync(data);
}
import { equip } from './vehicleFx.js';
import { skyReflection } from './lighting.js';

// Length, roof height, rear deck length, hood length, front and rear lamp heights.
// Glass, rails, roof signs and mirrors are cosmetic. The solid body spans ~1.82 m.
const sizes = {
  camry:     [4.50,1.44,0.98,1.16,.67,.80],
  cobalt:    [4.28,1.52,0.90,1.06,.61,.76],
  taxi:      [4.28,1.52,0.90,1.06,.61,.76],
  sonata:    [4.50,1.42,0.87,1.14,.62,.81],
  k5:        [4.50,1.42,0.94,1.14,.62,.81],
  tucson:    [4.37,1.63,0.33,1.06,.56,.87],
  cruiser:   [4.50,1.77,0.24,1.07,.85,.89],
  crossover: [4.39,1.59,0.34,1.08,.75,.85],
  byd:       [4.50,1.61,0.39,1.12,.76,.86],
  changan:   [4.40,1.60,0.34,1.08,.84,.89],
  police:    [4.50,1.44,0.98,1.16,.67,.80],
  govcar:    [4.50,1.77,0.24,1.07,.85,.89],
  wcar:      [4.50,1.44,0.98,1.16,.67,.80],
  limo:      [7.00,1.46,0.98,1.16,.68,.81],
};
const colors = {
  camry: [[207,217,225],0x252934,0xadb4be],
  cobalt: [[137,151,165],0xf0f0eb,0x434e61],
  k5: [[97,5,12],0xe3e8ee,0x272d32],
  sonata: [[7,17,35],0xb6bfcb,0xf5f4ed],
  cruiser: [[4,5,7],0xf3f3ef],
  tucson: [[15,49,51],0x9ba2a7],
  crossover: [[63,81,97],0x2e405b],
  changan: [[67,113,171],0x5a6068,0xf1f2ef,0xb9c0c7],
};
const models = new Map(), distant = new Map();
const variants = new WeakMap();
const paint = new THREE.MeshStandardMaterial({
  vertexColors:true, roughness:0.34, metalness:0.19, side:THREE.DoubleSide,
});
// Лак и стёкла без карты окружения: отражаем градиент неба по вектору
// отражения, с резкой линией горизонта и эффектом Френеля. Одна программа
// на весь поток машин, несколько операций на пиксель, ни одной текстуры.
// Почти чёрные части (шины, решётки) почти не блестят.
function glossShader(shader) {
  Object.assign(shader.uniforms, skyReflection);
  shader.vertexShader='varying vec3 vCar;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCar=position;');
  shader.fragmentShader = 'varying vec3 vCar; uniform vec3 uEnvTop, uEnvHorizon, uEnvGround; uniform float uEnvStrength;\n' +
    shader.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      // стёкла — тёмные и гладкие, лак — полуглянец: в них отражается фото неба
      { vec3 c0 = diffuseColor.rgb; float mx = max(c0.r, max(c0.g, c0.b));
        float pane = step(mx,.075) * step(c0.r*1.25,c0.b) * smoothstep(.86,.95,vCar.y);
        roughnessFactor = mix(max(.2, roughnessFactor*.55), .04, pane);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.022,.032,.044), pane); }`).replace('#include <opaque_fragment>', `
      {
        vec3 viewDir = normalize(vViewPosition);
        vec3 ref = inverseTransformDirection(reflect(-viewDir, normal), viewMatrix);
        float f1 = 1.0 - clamp(dot(normal, viewDir), 0.0, 1.0); float f2 = f1 * f1; float fres = f2 * f2 * f1;
        vec3 sky = mix(uEnvHorizon, uEnvTop, smoothstep(0.02, 0.7, ref.y));
        vec3 env = mix(uEnvGround, sky, smoothstep(-0.03, 0.03, ref.y));
        float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float k = .45 * uEnvStrength * (0.03 + 0.7 * fres) * smoothstep(0.003, 0.03, lum);
        // стекло отражает небо сильнее лака и не бывает угольно-чёрным
        if (roughnessFactor < .06) {
          k = uEnvStrength * (.17 + .62 * fres);
          // в стекле видны мягкие облака и силуэт домов по сторонам улицы
          vec2 cl = ref.xz * 3.1 / (.35 + abs(ref.y));
          float cloud = .5 + .25 * sin(cl.x * 1.7 + 1.3 * sin(cl.y * 1.1)) + .25 * sin(cl.y * 2.3 + cl.x * .8);
          env *= .72 + .62 * smoothstep(.35, .85, cloud);
          float az = ref.x / (.25 + abs(ref.z)) * 5.0, hc = fract(sin(floor(az) * 12.98) * 43758.5);
          env *= 1.0 - .55 * (1.0 - smoothstep(-.02, .02, ref.y - (.08 + .26 * hc) * smoothstep(.12, .5, abs(ref.x))));
        }
        outgoingLight = outgoingLight * (1.0 - 0.3 * k) + env * k;
      }
      #include <opaque_fragment>`);
}
const glossKey = () => 'skyGloss9';
// Тот же блеск для кузовов из props.js (автобусы, грузовики, спецтехника).
export function skyGloss(material) {
  if (!material?.isMeshStandardMaterial || material.transparent) return material;
  if (material.onBeforeCompile === glossShader) return material;
  if (material.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return material;
  material.onBeforeCompile = glossShader;
  material.customProgramCacheKey = glossKey;
  return material;
}
skyGloss(paint);
const traffic = ['camry','cobalt','k5','sonata','byd','taxi','tucson','cruiser','crossover',
  'camry','cobalt','taxi','camry','byd','cruiser','sonata','changan','changan','changan'];
const bag = [];
export function nextCar() {
  if(!bag.length) {
    bag.push(...traffic);
    for(let i=bag.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [bag[i],bag[j]]=[bag[j],bag[i]];
    }
  }
  return bag.pop();
}

export async function loadFleet(loader,base=location.href) {
  const q=new URLSearchParams(location.search);
  if(q.get('carsprites')==='1'||q.get('carart')==='1') return;
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),12000);
  try {
    await Promise.all(['distant',...Object.keys(sizes)].map(async key=>{
      try {
        const url=new URL('assets/fleet45/'+key+'.glb.bin?v=3',base);
        const res=await fetch(url.href,{signal:abort.signal});
        if(!res.ok) throw Error('HTTP '+res.status);
        const data=new Uint8Array(await res.arrayBuffer());
        const raw=data[0]===31?await gunzip(data):data;
        const {scene}=await loader.parseAsync(raw.buffer,'');
        if(key==='distant') {
          for(const mesh of scene.children) {
            if(!mesh.isMesh || !mesh.geometry.attributes.color) continue;
            if(!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
            distant.set(mesh.name,mesh.geometry);
          }
          return;
        }
        const wheels=scene.children.filter(o=>o.name.startsWith('wheel'));
        const body=scene.children.find(o=>!wheels.includes(o));
        if(wheels.length!==4 || !body?.geometry?.attributes.color ||
            wheels.some(o=>!o.isMesh || o.position.y<=0)) throw Error('Invalid vehicle');
        for(const o of scene.children) {
          o.material=paint;
          o.castShadow=o===body;
          o.geometry.userData.shared=true;
        }
        body.geometry.computeBoundingBox();
        const bounds=body.geometry.boundingBox;
        const scale=sizes[key][0]/(bounds.max.z-bounds.min.z);
        models.set(key,{scene,bodyName:body.name,scale,offset:-(bounds.max.z+bounds.min.z)/2});
      } catch(e) { console.warn('Fleet fallback:',key,e.message); }
    }));
  } finally { clearTimeout(timer); }
}

// Vary body paint only. All instances share positions, normals, indices and wheels.
function recolor(geo,key,tint) {
  if(!tint) return geo;
  let cache=variants.get(geo);
  if(!cache) variants.set(geo,cache=new Map());
  if(cache.has(tint)) return cache.get(tint);
  const result=new THREE.BufferGeometry();
  result.setIndex(geo.index);
  for(const [name,a] of Object.entries(geo.attributes)) result.setAttribute(name,a);
  const color=geo.attributes.color.clone(), a=color.array, base=colors[key][0];
  const c=new THREE.Color(tint);
  for(let i=0;i<a.length;i+=color.itemSize) {
    if(a[i]===base[0] && a[i+1]===base[1] && a[i+2]===base[2])
      color.setXYZ(i/color.itemSize,c.r,c.g,c.b);
  }
  result.setAttribute('color',color);
  result.userData.shared=true;
  cache.set(tint,result);
  return result;
}

export function makeFleetCar(key) {
  const asset=models.get(key);
  if(!asset) return null;
  const [len,roof,deck,hood,headY,tailY]=sizes[key];
  const palette=colors[key];
  const tint=palette && Math.random()<0.48 ? palette[1+Math.floor(Math.random()*(palette.length-1))] : 0;
  const root=new THREE.Group(), near=asset.scene.clone();
  const body=near.getObjectByName(asset.bodyName);
  body.geometry=recolor(body.geometry,key,tint);
  if(key==="taxi") taxiLook(body);
  const wheels=near.children.filter(o=>o!==body);
  const far=distant.has(key)?new THREE.Mesh(recolor(distant.get(key),key,tint),paint):null;
  root.scale.z=asset.scale;
  for(const o of [near,far]) if(o) {
    if (far && o === near) skipHiddenTransforms(o);
    o.position.z=asset.offset;
    o.userData.keep=true;
    root.add(o);
  }
  if(far) far.visible=false;
  root.userData.model=key;
  root.userData.fleet={near,far,wheels,tint};
  const top=[[0,deck,roof>1.7?1.10:1.0],[deck,len-hood,roof],[len-hood,len,roof>1.6?1.08:.91]];
  root.userData.p={len,w:1.82,y0:0,y1:roof,block:true,top};
  equip(root,len/2,[],wheels[0].position.y,0,.60,headY,tailY,key==='police'?1.62:0);
  return root;
}
