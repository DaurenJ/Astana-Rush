// Уличная мебель и озеленение. Для каждого объекта и сезона собираем
// одну общую сетку с цветом вершин. Геометрия не создаётся при смене кадра.
import * as THREE from 'three';
import { uploadInstances } from './perf.js';
import { flowerBushes, bushTones, bushReach } from './flora.js';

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
      // Объём в цвете вершин: низ темнее (тень от земли и соседей), верх светлее.
      // Кроны и шары — по высоте, ярусы хвои — к вершине конуса, плиты — снизу.
      const shade=geo===ball ? .8+.26*v.y : geo.parameters?.radialSegments ? .74+.32*(v.y+.5) : v.y<0 ? .86 : 1;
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

// Низкая клумба между деревьями. Светлая каменная кромка, тёмный цоколь,
// сверху два цветочных ромба или зимняя композиция с карликовыми елями.
function parterre(add,winter,violet){
  const end=1.12;
  function slab(color,r,y,h){
    add(box,color,0,y,0,r*2,h,end*2);
    for(const sign of [-1,1]) {
      // Полудиск без пересечения верхних граней прямой части.
      add(sign<0 ? backCap : frontCap,color,0,y,sign*end,r,h,r);
    }
  }
  slab(0x75797c,.68,.083,.166);
  slab(0xe6d5b9,.72,.19,.075);
  slab(winter?snow:0x235839,.635,.238,.04);
  for(const side of [-1,1]){
    for(let j=-2;j<=2;j++)add(box,0xaca18f,side*.716,.191,j*.51,.012,.074,.017);
  }
  if(winter){
    const fir=new THREE.ConeGeometry(1,1,8);
    for(let j=-2;j<=2;j++){
      const z=j*.63, h=j===0?.87:Math.abs(j)===1?.56:.34;
      for(let i=0;i<3;i++){
        const r=.34-i*.065, y=.26+h*(.25+i*.25);
        add(fir,greens[i===1?0:3],0,y,z,r,h*.61,r,0,i*.42);
        add(fir,snow,0,y+h*.093,z,r*.77,h*.47,r*.77,0,i*.42);
      }
      for(const side of [-1,1]) {
        add(ball,0x26574b,side*.4,.34,z*.9,.23,.175,.315);
        add(ball,snow,side*.4,.442,z*.9,.224,.108,.296);
        for(let i=-1;i<=1;i++)add(leaf,0xcd3544,side*.547,.418,z*.9+i*.081,.05,.055,.05);
      }
    }
    fir.dispose();
    return;
  }
  const petals=violet?[0xffcd38,0xfff3db,0x853ac2,0xb153df]:[0xffb41e,0xfff3c4,0xdb1438,0xff445a];
  // Небольшие перепады высоты сохраняют орнамент видимым с уровня дороги.
  for(let j=-9;j<=9;j++)for(let i=-3;i<=3;i++){
    const x=i*.174, z=j*.18;
    if(Math.hypot(x,Math.max(0,Math.abs(z)-end))>.595)continue;
    const d=Math.abs(i)+Math.abs(Math.abs(j)-5)*.72;
    const k=(j+9)*7+i+3;
    const y=.36+.12*(1-Math.abs(i)/3)+.023*Math.sin(k*7);
    add(leaf,greens[k%4],x,y-.096,z,.155,.16,.147,0,k);
    add(ball,petals[d<1.5?0:d<2.5?1:2+k%2],x,y,z,.116,.092,.124,0,k*.32);
  }
  for(let i=-2;i<=2;i++)tulip(add,i*.165,.399,0,violet?2:1,1.37-Math.abs(i)*.13);
}
const frontCap=new THREE.CylinderGeometry(1,1,1,10,1,false,-Math.PI/2,Math.PI);
const backCap=new THREE.CylinderGeometry(1,1,1,10,1,false,Math.PI/2,Math.PI);

function geometry(kind,winter){
  const key=kind+(winter?'-winter':'-summer');
  if(!cache.has(key)){
    const {add,finish}=build();
    if(kind==='border') border(add,winter);
    else if(kind==='rose'||kind==='violet') parterre(add,winter,kind==='violet');
    else if(kind==='bench') bench(add,winter);
    else planter(add,winter,kind==='flowerbin');
    const geo=finish();
    // Порог прыжка отсчитывается от дороги, а низ предмета стоит на бордюре.
    if(kind!=='border' && kind!=='rose' && kind!=='violet') geo.translate(0,-.15,0).scale(1,.838,1).translate(0,.15,0);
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

export function createBorders(scene,rows,gardens){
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
  // Общие буферы для всей улицы, включая снежный вариант.
  const beds=['rose','violet'].map(kind=>{
    const mesh=new THREE.InstancedMesh(geometry(kind,false),surface,gardens.length);
    mesh.name='Astana garden '+kind;
    mesh.count=0;
    mesh.frustumCulled=false;
    mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  });
  const transform=new THREE.Matrix4(), sizeV=new THREE.Vector3();
  let active=batches[0], blooming=true;
  const bushes=flowerBushes(scene,rows.length*6+gardens.length*4);
  // цветущий куст: место постоянное, оттенок и поворот зависят только от номера ряда
  function bush(x,z,k,size){
    if(z<bushReach.z||bushes.count>=bushes.instanceMatrix.count)return;
    transform.makeRotationY(k*1.7).scale(sizeV.set(size,size*1.05,size)).setPosition(x,.2,z);
    bushes.setMatrixAt(bushes.count,transform);bushes.setColorAt(bushes.count++,bushTones[k%4]);
  }
  function update(){
    bushes.count=0;
    active.count=0;
    for(let n=0;n<rows.length;n++){
      const {obj}=rows[n];
      const {x,z}=obj.position;
      if(!obj.visible || z>7 || z< -68) continue;
      transform.makeTranslation(x,.15,z);
      active.setMatrixAt(active.count++,transform);
      if(blooming)for(const side of [-1,1]){const k=n*3+(side>0?1:0);bush(x+.12*side,z+side*.62,k,.92);bush(x-.1,z+side*1.22,k+(k>>1),1.04);bush(x+.05,z+side*1.82,k,.86);}
    }
    uploadInstances(active);
    for(const bed of beds)bed.count=0;
    for(const gap of gardens){
      const z=gap.a.obj.position.z-gap.offset;
      if(!gap.open || z>8 || z< -78)continue;
      const bed=beds[gap.palette];
      transform.makeScale(gap.width,1,1).setPosition(gap.x,.15,z);
      bed.setMatrixAt(bed.count++,transform);
      if(blooming)for(let i=-1;i<=1;i++)bush(gap.x,z+i*.82,gap.palette*2+(i?0:1),.98);
    }
    for(const bed of beds)uploadInstances(bed);
    uploadInstances(bushes);bushes.visible=bushes.count>0;
  }
  function season(on){
    blooming=!on;
    active.visible=false;
    active.count=0;
    active=batches[on?1:0];
    beds[0].geometry=geometry('rose',on);
    beds[1].geometry=on?beds[0].geometry:geometry('violet',false);
    active.visible=true;
    update();
  }
  return {update,season};
}

// Дальний ряд за существующими придорожными деревьями. Все стволы, ярусы
// хвои и кусты одной группы используют одну сетку на сезон.
function grove(winter){
  const key='grove-'+winter;
  if(cache.has(key))return cache.get(key);
  const {add,finish}=build(),cone=new THREE.ConeGeometry(1,1,9);
  for(const [x,z,h] of [[1,4,7.6],[6,-4,10],[3,-8,5],[10,6,8.9],[.4,-2,5.6],[13,-1,11]]){
    add(box,0x624633,x,h*.23,z,.28,h*.46,.28);
    for(let k=0;k<4;k++){
      const r=h*(.233-k*.034),y=h*(.36+.15*k);
      add(cone,[0x1b483c,0x215b49,0x2b6c51,0x387b58][k],x,y,z,r,.39*h,r,0,k+.4*x);
      if(winter)add(cone,0xe1edf5,x,y+h*.044,z,r*.92,.34*h,r*.92,0,k+.4*x);
    }
  }
  // Лиственные (вяз, липа) между елями: круглая крона из трёх облаков.
  for(const [x,z,h] of [[7.5,2,6.4],[2.6,-5.6,5.2],[11.6,-6,7]]){
    add(box,0x6a5140,x,h*.25,z,.22,h*.5,.22);
    for(const [dx,dy,dz,r] of [[0,.62,0,.3],[.18,.52,.12,.22],[-.17,.55,-.1,.23]]){
      add(ball,winter?0x8a7d70:greens[(x|0)%4],x+dx*h,h*dy,z+dz*h,r*h,r*h*.86,r*h,0,x);
      if(winter)add(ball,snow,x+dx*h,h*dy+r*h*.42,z+dz*h,r*h*.82,r*h*.32,r*h*.82,0,x);
    }
  }
  for(let i=0;i<12;i++){
    const x=-1.4+Math.cos(i*2.5)*.55,z=-8+i*1.41;
    add(ball,greens[i%4],x,.44,z,1.13,.66,1.16,0,i);
    if(winter)add(ball,snow,x,.76,z,1,.43,1.07,0,i);
  }
  const geo=finish();cache.set(key,geo);cone.dispose();return geo;
}

function parkGate(){
  const {add,finish}=build(),gate=new THREE.Group();
  for(const s of [-1,1]){
    for(const z of [-.85,.85]){
      add(box,ink,s*5.35,3.4,z,.29,6.8,.31);
      add(box,granite,s*5.35,.5,z,.54,1,.54);
      for(const y of [1.04,5.8,6.37])add(box,brass,s*5.35,y,z,.37,.12,.4);
      add(box,timber[1],s*4.63,5.92,z,.21,2.2,.24,0,0,s*.76);
    }
    add(box,ink,0,6.75,s*.85,11.85,.31,.3);
    add(box,brass,0,6.92,s*.85,11.9,.06,.31);
  }
  for(let i=-11;i<=11;i++)add(box,timber[(i+12)%4],i*.52,7.04,0,.22,.21,2.75);
  gate.add(new THREE.Mesh(finish(),surface));
  const c=document.createElement('canvas');c.width=1024;c.height=192;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#0b493e';ctx.fillRect(0,0,1024,192);
  ctx.strokeStyle='#f5cc80';ctx.lineWidth=6;ctx.strokeRect(9,9,1006,174);
  ctx.textAlign='center';ctx.fillStyle='#fff3cb';ctx.font='bold 78px sans-serif';
  ctx.fillText('САЯБАҚ',512,94);ctx.font='bold 40px sans-serif';ctx.fillText('ПАРК   ·   PARK',512,150);
  for(const x of [114,910]){
    ctx.save();ctx.translate(x,96);ctx.rotate(Math.PI/4);
    for(const r of [37,23,9])ctx.strokeRect(-r,-r,2*r,2*r);
    ctx.restore();
  }
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(6.4,1.2),new THREE.MeshStandardMaterial({map,emissiveMap:map,emissive:0x888888}));
  sign.position.set(0,6.5,1.04);gate.add(sign);
  gate.name='Park entrance';gate.userData.noBake=true;return gate;
}

export function createParkPath({center,len,canvasTex,grain,meadow,addProp,scrollers}){
  const path=canvasTex(320,768,(g,w,h)=>{
    g.fillStyle='#9e7967';g.fillRect(0,0,w,h);
    for(let j=0;j<48;j++)for(let i=-1;i<10;i++){
      const x=i*32+(j%2)*16;
      g.fillStyle=['#c99879','#c38b72','#d2a183','#cb9476'][(i+3*j+4)%4];
      g.fillRect(x+1,j*16+1,31,15);
    }
    for(const x of [0,304]){
      g.fillStyle='#7a5449';g.fillRect(x,0,16,h);
      g.fillStyle='#ebd7a8';g.fillRect(x+6,0,4,h);
    }
    for(let j=0;j<h;j+=96){
      g.save();g.translate(160,j+48);g.rotate(Math.PI/4);
      g.fillStyle='#956452';g.fillRect(-11,-11,22,22);
      g.fillStyle='#efd4a1';g.fillRect(-6,-6,12,12);g.restore();
    }
    grain(g,w,h,19);
  },1,len/12);
  const grass=canvasTex(256,256,meadow,44/6,(len+70)/6);
  const winterGrass=canvasTex(256,256,(g,w,h)=>{
    g.fillStyle='#dce7f3';g.fillRect(0,0,w,h);grain(g,w,h,19);
  },44/6,(len+70)/6);
  scrollers.push({tex:path,tile:12},{tex:grass,tile:6},{tex:winterGrass,tile:6});
  const plants=[];
  for(const side of [-1,1])for(let j=0;j<Math.ceil(len/18);j++){
    const trees=new THREE.Mesh(grove(false),surface);
    trees.name='Park grove';trees.userData.noBake=true;
    trees.position.set(center+side*(11.6+(j%3)*.9),.14,0);
    trees.rotation.y=side<0?Math.PI:0;
    trees.scale.y=.82+.10*(j%4);
    addProp(trees,13-j*18+(side<0?4:0),18,side,'grove');
    plants.push(trees);
  }
  const gate=parkGate();gate.position.x=center;
  const entrance=addProp(gate,-32,320,1,'parkGate');
  return {path,grass,winterGrass,entrance,season(on){for(const p of plants)p.geometry=grove(on);}};
}
