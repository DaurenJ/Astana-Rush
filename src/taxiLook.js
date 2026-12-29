// Astana Rush 57.63 • local taxi material study. Only the close-up body changes.
let finish;
export function taxiLook(body){
  if(!finish){
    finish=body.material.clone();
    const gloss=body.material.onBeforeCompile;
    finish.customProgramCacheKey=()=> 'taxiAmber1';
    finish.onBeforeCompile=function(shader,r){
      gloss.call(this,shader,r);
      shader.vertexShader='varying vec3 cabP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncabP=position;');
      shader.fragmentShader='varying vec3 cabP;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      {
        vec3 p=cabP;
        vec3 col=vColor.rgb;
        vec3 eye=normalize(vViewPosition);
        vec3 refl=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float rim=pow(1.-max(0.,dot(eye,normal)),3.);
        float h=refl.y+.12*refl.x;
        float line=smoothstep(.06,.12,h)-smoothstep(.14,.24,h);
        if(col.r>.95 && col.b<.02 && col.g>.4 && col.g<.6){
          float v=smoothstep(.17,1.15,p.y);
          vec3 base=mix(vec3(.43,.096,.012),vec3(1.,.39,.015),v);
          float edge=smoothstep(.88,.92,p.y)-smoothstep(.92,.95,p.y);
          outgoingLight=mix(outgoingLight*vec3(1.,.78,.65),base,.62)
            +vec3(.55,.36,.18)*(line*.6+rim+.30*edge);
          if(abs(p.x)>.83 && abs(p.z-.29)<.42 && abs(p.y-.745)<.12){
            if(mod(floor((p.z+.13)/.12)+floor((p.y-.625)/.12),2.)<1.) outgoingLight=vec3(.012,.016,.03);
          }
        }else if(col.r<.016 && col.g>.026 && col.g<.036 && p.y>.95){
          vec3 glass=mix(vec3(.012,.018,.046),vec3(.035,.069,.149),smoothstep(-.04,.86,h));
          float band=(p.y-1.)*1.55+.12*p.x+.12*refl.x+.034*sin(14.*p.x);
          glass+=vec3(.23,.102,.054)*(smoothstep(.25,.32,band)-smoothstep(.37,.51,band));
          outgoingLight=mix(outgoingLight,glass,.88)+vec3(.06,.09,.14)*rim;
        }else if(col.r>.34 && col.g<.02 && p.z< -1.65){
          float bar=1.-smoothstep(.012,.033,abs(p.y-.759));
          outgoingLight=vec3(.38,.006,.012)+bar*vec3(.98,.12,.035)+outgoingLight*.29;
        }
      }
      #include <opaque_fragment>`);
    }
  }
  body.material=finish;
}
