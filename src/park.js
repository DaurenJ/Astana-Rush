// Уличная мебель и озеленение. Для каждого объекта и сезона собираем
// одну общую сетку с цветом вершин. Геометрия не создаётся при смене кадра.
import * as THREE from 'three';

const ink=0x253747, brass=0xd6a656, granite=0xb6aba0, snow=0xf5faff;
const timber=[0x975331,0xba7140,0xc78955,0xab6237];
const bloom=[0xe63b45,0xffbd36,0xfff3d3,0xee6b87];
const greens=[0x367259,0x4f8842,0x6a9b4c,0x326e51];
const box=new THREE.BoxGeometry(), ball=new THREE.IcosahedronGeometry(1,0);
const leaf=new THREE.OctahedronGeometry(1);
const cache=new Map();
const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82});

function build(){
  const points=[],normals=[],colors=[],indices=[];
  const v=new THREE.Vector3(),col=new THREE.Color(),rot=new THREE.Quaternion(),angles=new THREE.Euler();
  function add(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const {position,normal}=geo.attributes;
    const base=points.length/3;
    rot.setFromEuler(angles.set(rx,ry,rz));
    col.setHex(color);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i);
      const shade=geo===ball ? .83+.22*v.y : 1;
      v.set(v.x*w,v.y*h,v.z*d).applyQuaternion(rot);
      points.push(v.x+x,v.y+y,v.z+z);
      v.fromBufferAttribute(normal,i);
      v.set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(rot);
      normals.push(v.x,v.y,v.z);
      colors.push(col.r*shade,col.g*shade,col.b*shade);
    }
    if(geo.index)for(const n of geo.index.array)indices.push(base+n);
    else for(let i=0;i<position.count;i++)indices.push(base+i);
  }
  function finish(){
    const g=new THREE.BufferGeometry();
    for(const [key,values] of [['position',points],['normal',normals],['color',colors]])
      g.setAttribute(key,new THREE.Float32BufferAttribute(values,3));
    g.setIndex(indices);
    g.userData.shared=true;
    return g;
  }
  return {add,finish};
}

// Бутоны тюльпанов с двумя загнутыми листьями.
function tulip(add,x,y,z,k,size=1){
  const h=(.13+.019*(k%3))*size;
  for(const s of [-1,1])
    add(leaf,greens[(k+(s+1))%4],x+s*.034*size,y+h*.36,z,.036*size,h*.65,.048*size,0,k*.8,s*-.48);
  add(ball,bloom[k%4],x,y+h,z,.066*size,.084*size,.066*size,.09,k,.12);
}

function border(add,winter){
  // Плиты по краю и грунт вокруг ствола. В центре остаётся место под дерево.
  add(box,winter?0xd3dfe8:0x423f2e,0,.047,0,1.06,.094,4.3);
  for(const side of [-1,1]){
    for(let i=-2;i<=2;i++)
      add(box,i%2?granite:0xccc2ae,side*.556,.065,i*.86,.085,.13,.848);
    add(box,granite,0,.066,side*2.15,1.08,.132,.086);
    // Две секции формованной изгороди и свободный край под цветник.
    add(box,0x345f42,0,.277,side*1.11,.61,.38,1.28);
    for(let j=0;j<4;j++){
      const z=side*(.61+j*.33);
      add(ball,greens[j],0,.438,z,.405,.221,.302,0,j*.61);
      if(winter) add(ball,snow,0,.584,z,.388,.145,.29,0,j*.61);
    }
    if(winter){
      add(ball,snow,0,.135,side*1.92,.54,.116,.27);
      add(ball,0xe0ebf6,side*.4,.141,0,.153,.095,2.12);
    } else {
      for(let i=0;i<9;i++) tulip(add,side*.42,.115,-1.76+i*.435,(i<3?0:i<6?2:1)+(side>0?0:4),.98);
      for(let i=0;i<3;i++) tulip(add,(i-1)*.245,.107,side*1.94,side>0?0:1,1.22);
    }
  }
}

function bench(add,winter){
  for(const s of [-1,1]){
    const x=s*.59;
    add(box,ink,x,.189,0,.115,.078,.54);
    for(const end of [-1,1]) add(box,ink,x,.39,end*.176,.073,.39,.069,end*-.19);
    add(box,ink,x,.556,0,.098,.077,.53);
    add(box,ink,x,.786,-.223,.066,.537,.056,-.132);
    add(box,ink,x,.7,.18,.046,.24,.046);
    add(box,ink,x,.825,0,.065,.054,.45);
    add(box,brass,x,.855,0,.063,.012,.41);
    for(const y of [.76,.89,1.02]) add(box,brass,x,y,-.132-(y-.76)*.132,.026,.026,.013);
  }
  for(let i=0;i<5;i++)
    add(box,timber[i%4],0,.615,-.196+i*.105,1.49,.058,.092);
  for(let i=0;i<3;i++)
    add(box,timber[3-i],0,.76+i*.13,-.175-i*.017,1.49,.111,.047,-.132);
  for(let i=0;i<3;i++){
    add(box,0xd49b69,0,.807+i*.13,-.157-i*.017,1.48,.008,.006,-.132);
    add(box,0x6e3e27,0,.712+i*.13,-.145-i*.017,1.48,.01,.005,-.132);
  }
  if(winter){
    add(box,snow,0,1.084,-.219,1.47,.024,.072);
    for(const s of [-1,1])add(ball,snow,s*.425,.649,.018,.194,.036,.22);
  }
}

const bowl=new THREE.CylinderGeometry(1,.85,1,16);
const drum=new THREE.CylinderGeometry(1,1,1,16);
function planter(add,winter,bin){
  const top=bin?1.105:.84;
  if(bin){
    add(drum,ink,0,.592,0,.327,.884,.327);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      add(box,timber[i%4],.333*Math.sin(a),.466,.333*Math.cos(a),.112,.532,.025,0,a);
    }
    for(const y of [.193,.754,.982])add(drum,brass,0,y,0,.35,.032,.35);
    add(box,0x0d141a,0,.868,.321,.28,.113,.021);
    add(bowl,0xc7c3b7,0,1.041,0,.435,.13,.435);
  } else {
    add(box,ink,0,.207,0,.98,.114,.98);
    add(box,granite,0,.507,0,1.07,.5,1.07);
    for(const s of [-1,1]){
      for(let i=-3;i<=3;i++){
        add(box,timber[(i+3)%4],i*.144,.502,s*.546,.131,.398,.03);
        add(box,timber[(i+3)%4],s*.546,.502,i*.144,.03,.398,.131);
      }
    }
    add(box,ink,0,.737,0,1.14,.042,1.14);
    add(box,0xd3cabc,0,.79,0,1.18,.073,1.18);
    add(box,winter ? 0xe6eff7 : 0x4c3626,0,.83,0,1.04,.02,1.04);
  }
  if(bin && winter) add(drum,0xe6eff7,0,top+.005,0,.402,.017,.402);
  const size=bin ? .78 : 1.04;
  for(let i=0;i<13;i++){
    const a=i*2.4, r=.399*size*Math.sqrt(i/12);
    const x=r*Math.cos(a),z=r*Math.sin(a);
    add(ball,greens[i%4],x,top+.03,z,.15*size,.083,.15*size);
    if(winter) add(ball,snow,x,top+.106,z,.15*size,.067,.147*size);
    else tulip(add,x,top+(bin ? .042 : .052),z,i,bin ? .79 : .85);
  }
}

function geometry(kind,winter){
  const key=kind+(winter?'-winter':'-summer');
  if(!cache.has(key)){
    const {add,finish}=build();
    if(kind==='border') border(add,winter);
    else if(kind==='bench') bench(add,winter);
    else planter(add,winter,kind==='flowerbin');
    const geo=finish();
    // Порог прыжка отсчитывается от дороги, а низ предмета стоит на бордюре.
    if(kind!=='border') geo.translate(0,-.15,0).scale(1,.838,1).translate(0,.15,0);
    cache.set(key,geo);
  }
  return cache.get(key);
}

export function parkFurniture(kind){
  const obj=new THREE.Mesh(geometry(kind,false),surface);
  obj.name=kind;
  obj.castShadow=obj.receiveShadow=true;
  obj.userData.setSeason=on=>{obj.geometry=geometry(kind,on);};
  return obj;
}

export function createBorders(scene,rows){
  const batches=[false,true].map(winter=>{
    const batch=new THREE.InstancedMesh(geometry('border',winter),surface,rows.length);
    batch.name=winter?'Winter planting':'Street planting';
    batch.visible=!winter;
    batch.frustumCulled=false;
    batch.receiveShadow=true;
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(batch);
    return batch;
  });
  const transform=new THREE.Matrix4();
  let active=batches[0];
  function update(){
    active.count=0;
    for(const {obj} of rows){
      const {x,z}=obj.position;
      if(!obj.visible || z>7 || z< -68) continue;
      transform.makeTranslation(x,.15,z);
      active.setMatrixAt(active.count++,transform);
    }
    active.instanceMatrix.needsUpdate=true;
  }
  function season(on){
    active.visible=false;
    active.count=0;
    active=batches[on?1:0];
    active.visible=true;
    update();
  }
  return {update,season};
}
