// A reusable, compact parcel locker with real hinged doors and parcel slots.
// Local front faces -X, so the delivery root can mirror it on either sidewalk.
import * as THREE from 'three';
import { bake } from './bake.js';

export function createParcelLocker(){
  const root=new THREE.Group(),doors=[],slots=[],openLights=[];
  const mat=(color,roughness=.72)=>new THREE.MeshStandardMaterial({color,roughness});
  const body=mat(0x18485a),frame=mat(0x273746),panel=mat(0x0c6375),yellow=mat(0xeec349),dark=mat(0x10232c),silver=mat(0xbccdd2,.36);
  const glass=new THREE.MeshStandardMaterial({color:0x183847,emissive:0x24576b,emissiveIntensity:.4,roughness:.24});
  const ready=new THREE.MeshStandardMaterial({color:0x73edc9,emissive:0x32bb87,emissiveIntensity:.65});
  const full=new THREE.MeshStandardMaterial({color:0xffca56,emissive:0xc48418,emissiveIntensity:.55});
  function box(parent,m,x,y,z,w,h,d){
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
    mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  // Cabinet: separate depth and metal edges, inset door panels and visible gaps.
  box(root,frame,.08,.075,0,.83,.15,2.75);
  box(root,body,.23,1.13,0,.36,1.98,2.62);
  // Real recessed compartment volume behind the doors, rather than a solid face.
  for(const y of [.22,.71,1.19,1.67,2.15])box(root,frame,-.13,y,0,.35,.045,2.61);
  for(const z of [-1.29,-.765,-.25,.25,.765,1.29])box(root,frame,-.13,1.18,z,.35,1.94,.045);
  for(const z of [-1.33,1.33])box(root,panel,0,1.16,z,.77,2.16,.07);
  box(root,yellow,-.015,2.18,0,.82,.22,2.75);
  box(root,body,.015,2.33,0,.86,.08,2.79);
  box(root,frame,.015,.19,0,.82,.09,2.7);
  // Large branded header readable from both sides, not a real-world company logo.
  const c=document.createElement('canvas');c.width=512;c.height=96;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#ecc54b';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#173b49';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 40px sans-serif';
  ctx.fillText('POSTAMAT',256,33);ctx.font='700 21px sans-serif';ctx.fillText('СӘЛЕМДЕМЕ · ПОСЫЛКИ',256,74);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const fascia=new THREE.Mesh(new THREE.PlaneGeometry(2.57,.20),new THREE.MeshBasicMaterial({map}));
  fascia.rotation.y=-Math.PI/2;fascia.position.set(-.431,2.18,0);root.add(fascia);
  // Screen column, scan pad and status lamps.
  box(root,panel,-.277,1.13,0,.10,1.86,.41);
  box(root,frame,-.345,1.55,0,.048,.42,.34);
  box(root,glass,-.374,1.555,0,.016,.34,.27);
  for(let j=0;j<3;j++)box(root,ready,-.387,1.605-j*.048,0,.008,.015,.17-j*.035);
  box(root,frame,-.348,1.12,0,.04,.17,.22);
  box(root,silver,-.373,1.12,0,.012,.08,.13);
  box(root,frame,-.348,.72,0,.05,.17,.19);
  // Twelve cells: a pair of mid-height doors genuinely open, other cells stay shut.
  const zs=[-1.03,-.50,.50,1.03],ys=[.47,.95,1.43,1.91];
  for(let j=0;j<ys.length;j++)for(let i=0;i<zs.length;i++){
    const z=zs[i],y=ys[j],movable=j===2&&(i===1||i===2);
    const color=(i+j)%5===0?yellow:panel;
    if(movable){
      const door=new THREE.Group();
      door.position.set(-.309,y,z-.235);
      box(door,color,0,0,.235,.065,.435,.47);
      box(door,silver,-.039,0,.414,.025,.09,.028);
      bake(door,{collapse:true});
      door.userData.keep=true;root.add(door);doors.push(door);
      const slot=new THREE.Group();slot.userData.keep=true;
      slot.position.set(-.145,y,z);root.add(slot);slots.push(slot);
      box(root,dark,.028,y,z,.022,.44,.47);
      const light=box(root,ready,-.358,y+.155,z+.15,.016,.026,.045);
      light.userData.keep=true;openLights.push(light);
    }else{
      box(root,color,-.273,y,z,.07,.435,.47);
      box(root,silver,-.318,y,z+.179,.022,.09,.026);
      if((i+j)%3===0)box(root,full,-.315,y+.15,z+.15,.012,.026,.045);
    }
  }
  bake(root,{collapse:true});
  // The same physical parcel is moved from the courier's hand into the compartment.
  const parcel=new THREE.Group(),card=mat(0xc79352),tape=mat(0xe6c397),label=mat(0xf4f1e9),ink=mat(0x424c50);
  box(parcel,card,0,0,0,.21,.22,.32);
  box(parcel,tape,0,.115,0,.206,.012,.075);
  box(parcel,tape,-.11,0,0,.014,.218,.075);
  box(parcel,label,-.119,.028,.083,.008,.093,.106);
  for(let j=0;j<4;j++)box(parcel,ink,-.125,.028,.045+j*.016,.004,.054,j%2===0?.007:.011);
  bake(parcel,{collapse:true});
  let selected=0,angle=0,phase='closed',filled=false;
  function reset(index=0){
    selected=index%doors.length;phase='closed';angle=0;filled=false;
    parcel.removeFromParent();parcel.scale.setScalar(1);
    for(let i=0;i<doors.length;i++){doors[i].rotation.y=0;openLights[i].material=ready;}
  }
  function take(){
    phase='opening';parcel.removeFromParent();parcel.rotation.set(0,0,0);parcel.scale.setScalar(1);
    return parcel;
  }
  function target(out){return slots[selected].getWorldPosition(out);}
  function targetRotation(out){return slots[selected].getWorldQuaternion(out);}
  function insert(p){
    slots[selected].add(p);p.position.set(0,0,0);p.rotation.set(0,0,0);p.scale.setScalar(1);
    phase='closing';filled=true;openLights[selected].material=full;
  }
  function update(dt){
    const goal=phase==='opening'?-1.53:0;
    angle=THREE.MathUtils.lerp(angle,goal,Math.min(1,dt*(phase==='opening'?15:11)));
    doors[selected].rotation.y=angle;
    if(phase==='closing'&&Math.abs(angle)<.035){angle=doors[selected].rotation.y=0;phase='closed';}
  }
  root.visible=false;
  return {root,reset,take,target,targetRotation,insert,update,
    get stats(){return {selected,phase,filled,angle,parcelInside:parcel.parent===slots[selected]}}};
}
