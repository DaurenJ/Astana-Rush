import * as T from 'three';
import {bake} from './bake.js';
export const jersey={id:'bayterek',sweater:0xffb10a,collar:0xf09a04,pants:0x252536,shoes:0xfff5da};
export function tailor(rig,spine){
  const g=new T.Group();spine.add(g);g.scale.setScalar(rig.k);g.userData.keep=true;
  const gold=new T.MeshStandardMaterial({color:0xffb306,roughness:.92});
  const cuff=new T.MeshStandardMaterial({color:0xe58406});
  const strap=new T.MeshStandardMaterial({color:0x172334});
  function tube(points,r,mat,sx=1){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    const m=new T.Mesh(new T.TubeGeometry(path,24,r,8),mat);m.scale.x=sx;g.add(m)
  }
  for(let i=0;i<2;i++){
    const tor=new T.Mesh(new T.TorusGeometry(.093+i*.008,.032-i*.005,10,32),i?gold:cuff);
    tor.rotation.x=Math.PI/2-.28;tor.scale.set(1.22,1.1,1);
    tor.position.set(0,.166+i*.029,-.03);g.add(tor);
  }
  const hood=new T.Mesh(new T.SphereGeometry(1,24,14),gold);
  hood.scale.set(.159,.087,.075);hood.position.set(0,.143,-.114);g.add(hood);
  for(const s of [-1,1]){
    tube([[s*.079,.08,-.154],[s*.076,.166,-.06],[s*.074,.168,.04],[s*.073,.081,.12],[s*.074,-.04,.134],[s*.082,-.14,.07],[s*.073,-.14,-.1]],.014,strap,2);
    tube([[s*.047,.168,.09],[s*.038,.121,.125],[s*.044,.027,.158]],.004,cuff);
  }
  bake(g,{collapse:true});
  return g;
}
