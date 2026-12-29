// node conv.mjs size tris normal(0/1) Name...
import { chromium } from '/tmp/t/node_modules/playwright-core/index.mjs';import fs from 'fs';import {execSync} from 'child_process';
const [size,tris,nor,...names]=process.argv.slice(2);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>/error/i.test(m.type())&&!/404/.test(m.text())&&console.log(m.text().slice(0,300)));
await p.goto('http://localhost:8140/conv.html');await p.waitForFunction(()=>window.ok,null,{timeout:60000});
for(const n of names){
 const dir=execSync(`find src -type d -name ${n}`).toString().trim(),T=fs.readdirSync(dir+'/Textures'),pick=k=>{const f=T.find(x=>x.endsWith(k+'.tga')||x.endsWith(k+'_a.tga'));if(!f)return null;const o=`out/tex/${n}_${k}.png`;fs.mkdirSync('out/tex',{recursive:true});if(!fs.existsSync(o))execSync(`python3 -c "from PIL import Image;im=Image.open('${dir}/Textures/${f}');im.resize((min(im.width,${size}),)*2,Image.LANCZOS).save('${o}')"`);return o};
 const r=await p.evaluate(o=>convert(o),{name:n,split:process.env.SPLIT==='1',prefix:process.env.PREFIX,fbx:`${dir}/Export/${n}.fbx`,size:+size,tris:+tris,color:[pick('body_color'),pick('head_color'),pick('opacity_color')],normal:+nor?[pick('body_normal'),pick('head_normal'),null]:null});
 fs.writeFileSync(`out/${n}.glb`,Buffer.from(r.b64,'base64'));console.log(n,r.tri,'→',r.after,'verts',r.verts,'h',r.h.toFixed(2),(fs.statSync(`out/${n}.glb`).size/1024|0)+'KB');
}
await b.close();
