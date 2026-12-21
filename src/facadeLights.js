import * as THREE from 'three';

const night = { value: 0 };
export function setFacadeNight(on) { night.value = on ? 1 : 0; }

// Общая программа для всех домов. Свет добавляется до тональной коррекции и тумана.
function facadeShader(shader) {
  shader.uniforms.uFacadeNight = night;
  shader.vertexShader = 'attribute vec4 facadeCoord; varying vec4 vFacade;\n' +
    shader.vertexShader.replace('#include <project_vertex>', `
      #include <project_vertex>
      vFacade = facadeCoord;
    `);
  shader.fragmentShader = 'uniform float uFacadeNight; varying vec4 vFacade;\n' +
    shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      // Объём без лишних проходов: низ дома в мягкой тени тротуара и соседей,
      // верх чуть светлее от неба. Работает днём и ночью, только у домов.
      if (vFacade.w > 0.2 && vFacade.w < 0.8) {
        float hf = vFacade.y;
        diffuseColor.rgb *= mix(0.74, 1.0, smoothstep(0.0, 0.16, hf)) * (0.97 + 0.07 * smoothstep(0.55, 1.0, hf));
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
        totalEmissiveRadiance += glow * (0.13 + 0.67 * diffuseColor.rgb) * fadeF;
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
      data[i*4+3] = 32768;
    }
    geo.setAttribute('facadeCoord', new THREE.BufferAttribute(data,4,true));
  });
  return root;
}
