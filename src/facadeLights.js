import * as THREE from 'three';
import { skyReflection } from './lighting.js';

const night = { value: 0 };
export function setFacadeNight(on) { night.value = on ? 1 : 0; }

// Общая программа для всех домов. Свет добавляется до тональной коррекции и тумана.
function facadeShader(shader) {
  shader.uniforms.uFacadeNight = night;
  Object.assign(shader.uniforms, skyReflection);
  shader.vertexShader = 'attribute vec4 facadeCoord; varying vec4 vFacade;\n' +
    shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vFacade = facadeCoord;
    `);
  shader.fragmentShader = 'uniform float uFacadeNight; varying vec4 vFacade;\n' +
    'uniform vec3 uEnvTop, uEnvHorizon, uEnvGround, uSunDir, uSunColor; uniform float uEnvStrength, uSunGlint;\n' +
    shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      // Объём без лишних проходов: низ дома в мягкой тени тротуара и соседей,
      // верх чуть светлее от неба. Работает днём и ночью, только у домов.
      if (vFacade.w > 0.2 && vFacade.w < 0.8) {
        float hf = vFacade.y;
        diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 0.16, hf)) * (0.97 + 0.07 * smoothstep(0.55, 1.0, hf));
        // Стёкла отражают небо (днём голубое, на закате оранжевое) и ловят блик
        // солнца. Стекло узнаём по цвету: голубовато-серое, не светлое.
        #ifdef USE_MAP
        vec3 gc = mix(diffuseColor.rgb, diffuse * texture2D(map, vMapUv, 3.5).rgb, smoothstep(18.0, 50.0, length(vViewPosition)));
        #else
        vec3 gc = diffuseColor.rgb;
        #endif
        float gl = smoothstep(0.012, 0.06, gc.b - gc.r) * (1.0 - smoothstep(0.32, 0.55, dot(gc, vec3(0.2126, 0.7152, 0.0722))));
        gl *= 1.0 - smoothstep(55.0, 130.0, length(vViewPosition));   // вдали отражения в мелких окнах рябят
        if (gl > 0.0) {
          vec3 vd = normalize(vViewPosition);
          vec3 rw = inverseTransformDirection(reflect(-vd, normal), viewMatrix);
          float f1 = 1.0 - clamp(dot(normal, vd), 0.0, 1.0);
          vec3 skyR = mix(uEnvHorizon, uEnvTop, smoothstep(0.02, 0.7, rw.y));
          vec3 envR = mix(uEnvGround, skyR, smoothstep(-0.03, 0.03, rw.y));
          float glint = pow(max(dot(rw, uSunDir), 0.0), 80.0) * uSunGlint;
          totalEmissiveRadiance += gl * ((0.1 + 0.55 * f1 * f1 * f1) * uEnvStrength * envR + glint * uSunColor);
        }
      }
      if (uFacadeNight > 0.0 && vFacade.w > 0.2 && vFacade.w < 0.8) {
        float height01 = vFacade.y;
        float cool = vFacade.z;
        float axis = abs(fract(vFacade.x * 32.0 + 0.5) - 0.5);
        // Узкие пучки над цоколем расширяются и затухают к середине стены.
        float widthF = 0.09 + 0.64 * height01;
        float beam = (1.0 - smoothstep(0.0, widthF, axis))
                   * smoothstep(0.025, 0.115, height01)
                   * (1.0 - smoothstep(0.12, 0.72, height01));
        float crown = smoothstep(0.74, 0.97, height01);
        float rib = 1.0 - smoothstep(0.015, 0.105, axis);
        vec3 wash = mix(vec3(1.0,0.53,0.18), vec3(0.14,0.68,1.0), cool);
        vec3 trim = mix(vec3(1.0,0.79,0.44), vec3(0.52,0.86,1.0), cool);
        vec3 glow = wash * (0.95 * beam + 0.18 * rib + 0.26 * crown)
                  + trim * (0.42 * crown * rib + 0.22 * smoothstep(0.97,0.99,height01));
        float fadeF = 1.0 - smoothstep(85.0, 285.0, length(vViewPosition));
        totalEmissiveRadiance += glow * (0.2 + 1.05 * diffuseColor.rgb) * fadeF;
        #ifdef FACADE_WINDOWS
        // Окна в текстуре Meshy: голубовато-серое стекло на светлой или кирпичной
        // стене. Светим только стекло, по квартирам вразнобой, тёплым светом.
        float heightM = (vFacade.w - 0.25) * 800.0;
        vec2 gw = fwidth(vec2(vFacade.x * 95.0, vFacade.y * heightM / 2.4));
        // чем мельче окно на экране, тем более размытую копию текстуры берём: порог по цвету перестаёт рябить
        float sharp = 1.0 - smoothstep(0.12, 0.45, max(gw.x, gw.y));
        #ifdef USE_MAP
        vec3 base = diffuse * texture2D(map, vMapUv, mix(4.0, 1.2, sharp)).rgb;
        #else
        vec3 base = diffuseColor.rgb;
        #endif
        float lumW = dot(base, vec3(0.2126, 0.7152, 0.0722));
        float glass = smoothstep(0.012, 0.09, base.b - base.r) * (1.0 - smoothstep(0.32, 0.55, lumW)) * (1.0 - smoothstep(110.0, 210.0, length(vViewPosition)));
        float office = smoothstep(0.08, 0.2, base.g - base.r);
        vec2 grid = vec2(vFacade.x * mix(70.0, 120.0, office), vFacade.y * heightM / mix(3.1, 1.6, office));
        vec2 cell = floor(grid);
        float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float on = step(mix(0.5, 0.62, office), rnd) * smoothstep(0.03, 0.08, vFacade.y);
        vec3 tint = fract(rnd * 7.13) > 0.88 ? vec3(0.62, 0.78, 1.0) : mix(vec3(1.0, 0.68, 0.36), vec3(1.0, 0.86, 0.62), fract(rnd * 3.7));
        tint = mix(tint, vec3(0.78, 0.86, 0.95), office);
        totalEmissiveRadiance += mix(vec3(1.0, 0.77, 0.5) * glass * 0.05, tint * tint * glass * on * (0.24 + 0.2 * fract(rnd * 5.3)) * (0.7 + 2.0 * lumW), sharp) * mix(1.0, 0.13, office) * (0.35 + 0.65 * fadeF);
        #endif
      }
    `);
}

// Запоминаем координаты до перемещения дома в пул. У копий GLB буфер общий.
// На посторонних объектах с тем же материалом отсутствующий атрибут имеет w=1.
export function lightFacades(root, style = 'warm') {
  const bounds = new THREE.Box3().setFromObject(root);
  if (bounds.isEmpty()) return root;
  const size = bounds.getSize(new THREE.Vector3());
  const p = new THREE.Vector3();
  const pack = n => Math.round(65535 * Math.min(1, Math.max(0, n)));
  const nx = Math.min(10, Math.max(2, Math.round(size.x / 5)));
  const nz = Math.min(10, Math.max(2, Math.round(size.z / 5)));
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position) return;
    const geo = o.geometry;
    let active = false;
    for (const m of [].concat(o.material)) {
      if (!m?.isMeshStandardMaterial || m.transparent || m.userData.led) continue;
      if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile && m.onBeforeCompile !== facadeShader) continue;
      m.onBeforeCompile = facadeShader;
      if (m.userData.meshyWindows && !('FACADE_WINDOWS' in (m.defines || {}))) { m.defines = { ...m.defines, FACADE_WINDOWS: '' }; m.needsUpdate = true; }
      active = true;
    }
    if (!active || geo.hasAttribute('facadeCoord')) return;
    const pos = geo.attributes.position;
    const data = new Uint16Array(pos.count * 4);
    for (let i=0; i<pos.count; i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
      // У Грации шаг света совпадает с шагом простенков на дуге.
      const phase = style === 'gracia'
        ? 9 + Math.atan2(p.x, p.z + 31) * 18 / 1.57
        : nx * (p.x - bounds.min.x) / (size.x || 1) + nz * (p.z - bounds.min.z) / (size.z || 1);
      data[i*4] = pack(phase / 32);
      data[i*4+1] = pack((p.y - bounds.min.y) / (size.y || 1));
      data[i*4+2] = style === 'cool' ? 65535 : 0;
      // w: метка фасада (0.25…0.5) и заодно высота дома для шага этажей в шейдере
      data[i*4+3] = pack(0.25 + Math.min(size.y, 200) / 800);
    }
    geo.setAttribute('facadeCoord', new THREE.BufferAttribute(data,4,true));
  });
  return root;
}
