import { build } from 'esbuild';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const localThree={
 name:'local-three',
 setup(build){
  build.onResolve({filter:/^three$/},()=>({path:resolve(root,'lib/three.module.min.js')}));
  build.onResolve({filter:/^three\/addons\//},args=>({path:resolve(root,'lib/jsm',args.path.slice('three/addons/'.length))}));
 }
};
await build({absWorkingDir:root,entryPoints:['src/entry-yandex.js'],outfile:'game.bundle.js',bundle:true,format:'iife',splitting:false,target:['es2020'],platform:'browser',minify:true,legalComments:'eof',plugins:[localThree]});
