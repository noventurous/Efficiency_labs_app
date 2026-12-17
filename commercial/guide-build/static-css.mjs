// Regenerate with --write after installing the reviewed guide lockfile.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..');
const temp=mkdtempSync(join(tmpdir(),'el-static-css-'));
const modules=join(here,'node_modules');
const license=readFileSync(join(modules,'tailwindcss/LICENSE'),'utf8').trim();
const demo=readFileSync(join(root,'demo.html'),'utf8');
for(const [pkg,path] of [['react','umd/react.production.min.js'],['react-dom','umd/react-dom.production.min.js'],['@babel/standalone','babel.min.js']]){
 const version=JSON.parse(readFileSync(join(modules,pkg,'package.json'),'utf8')).version;
 const hash=createHash('sha384').update(readFileSync(join(modules,pkg,path))).digest('base64');
 assert.ok(demo.includes('src="https://unpkg.com/'+pkg+'@'+version+'/'+path+'" integrity="sha384-'+hash+'" crossorigin="anonymous"'),pkg);
}
try{
 for(const page of ['demo','readiness']){
  const output=join(temp,page+'.css');
  execFileSync(process.execPath,[join(modules,'tailwindcss/lib/cli.js'),'-i','tailwind.css','-o',output,
   '--config',page+'.config.cjs','--content',join(root,page+'.html'),'--minify'],{cwd:here,stdio:'inherit'});
  const css='/*!\n'+license+'\n*/\n'+readFileSync(output,'utf8').trim()+'\n';
  const target=join(root,page+'.css');
  if(process.argv[2]==='--write')writeFileSync(target,css);
  assert.ok(readFileSync(target,'utf8')===css,page+' CSS is stale');
 }
}finally{rmSync(temp,{recursive:true,force:true})}
console.log('Both stylesheets and three demo integrity pins match the locked packages.');
