import { build } from 'esbuild';
import { resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const localThree={
 name:'local-three',
 setup(build){
  // Preserve the platform-first startup and top-level async asset loading in a classic bundle.
  build.onLoad({filter:/[\\/]src[\\/]main\.js$/},async args=>{
   const source=await readFile(args.path,'utf8');
   const imports=[];
   const body=source.replace(/^import[^\n]*;[ \t]*$/gm,line=>{imports.push(line);return '';});
   return {contents:imports.join('\n')+'\nexport async function runGame(){\n'+body+'\n}\n',loader:'js',resolveDir:resolve(root,'src')};
  });
  build.onResolve({filter:/^three$/},()=>({path:resolve(root,'lib/three.module.min.js')}));
  build.onResolve({filter:/^three\/addons\//},args=>({path:resolve(root,'lib/jsm',args.path.slice('three/addons/'.length))}));
 }
};
await build({absWorkingDir:root,entryPoints:['src/entry-yandex.js'],outfile:'game.bundle.js',bundle:true,format:'iife',splitting:false,target:['es2020'],platform:'browser',minify:true,legalComments:'eof',plugins:[localThree]});
