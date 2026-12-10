import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync,readdirSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,join,dirname,sep} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import Babel from '@babel/standalone';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..'),out=join(root,'guide-candidate'),vendor=join(out,'vendor');
assert.ok(!existsSync(out),'Candidate directory already exists; use a fresh checkout or remove only this generated directory.');
mkdirSync(vendor,{recursive:true});
const source=readFileSync(join(root,'field-guide-full.html'),'utf8');
const jsx=[...source.matchAll(/<script type="text\/babel">([\s\S]*?)<\/script>/g)];
assert.equal(jsx.length,1,'Expected exactly one JSX script');
const transformed=Babel.transform(jsx[0][1],{presets:[['react',{runtime:'classic'}]],filename:'field-guide.jsx',sourceMaps:false,comments:true}).code;
writeFileSync(join(out,'field-guide.js'),transformed+'\n');
const replacements=new Map([
 ['<script src="https://cdn.tailwindcss.com"></script>','<link rel="stylesheet" href="field-guide.css">'],
 ['<script crossorigin src="https://unpkg.com/react@18.3.1/umd/react.production.min.js"></script>','<script src="vendor/react.production.min.js"></script>'],
 ['<script crossorigin src="https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js"></script>','<script src="vendor/react-dom.production.min.js"></script>'],
 ['<script src="https://unpkg.com/@babel/standalone@7.26.10/babel.min.js"></script>',''],
 ['<script src="https://unpkg.com/lucide@0.468.0"></script>','<script src="vendor/lucide.js"></script>'],
 [jsx[0][0],'<script src="field-guide.js"></script>']
]);
let html=source;
for(const [before,after] of replacements){assert.equal(html.split(before).length,2,'Source drift: '+before.slice(0,100));html=html.replace(before,()=>after)}
writeFileSync(join(out,'field-guide-full.html'),html);
copyFileSync(join(root,'site-navigation.css'),join(out,'site-navigation.css'));
const modules=join(here,'node_modules');
function packageFile(name,path){
 const base=realpathSync(join(modules,name));
 const file=realpathSync(join(base,path));
 assert.ok(file.startsWith(base+sep),'Package asset escaped package directory');
 return file;
}
copyFileSync(packageFile('react','umd/react.production.min.js'),join(vendor,'react.production.min.js'));
copyFileSync(packageFile('react-dom','umd/react-dom.production.min.js'),join(vendor,'react-dom.production.min.js'));
const lucide=JSON.parse(readFileSync(join(modules,'lucide/package.json'),'utf8'));
const entry=typeof lucide.unpkg==='string'?lucide.unpkg:lucide.main;
assert.equal(typeof entry,'string','Lucide browser entry missing');
copyFileSync(packageFile('lucide',entry),join(vendor,'lucide.js'));
for(const name of ['react','react-dom','lucide']){
 const base=join(modules,name), notices=readdirSync(base).filter(n=>/^(licen[sc]e|notice|copying)(\.|$)/i.test(n));
 assert.ok(notices.length,'Missing runtime licence text: '+name);
 for(const notice of notices)copyFileSync(packageFile(name,notice),join(vendor,name+'-'+notice));
}
// Scan original JSX and generated shell, not merely the compiled file, to preserve literal class variants.
execFileSync(process.execPath,[packageFile('tailwindcss','lib/cli.js'),'-i',join(here,'tailwind.css'),'-o',join(out,'field-guide.css'),'--content',join(root,'field-guide-full.html'),'--minify'],{cwd:here,stdio:'inherit'});
assert.ok(readFileSync(join(out,'field-guide.css'),'utf8').length>10000,'Unexpectedly small CSS output');
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
const files=['field-guide-full.html','field-guide.js','field-guide.css','site-navigation.css',...readdirSync(vendor).sort().map(x=>'vendor/'+x)];
writeFileSync(join(out,'build-evidence.json'),JSON.stringify({sourceSha256:sha(join(root,'field-guide-full.html')),lockSha256:sha(join(here,'package-lock.json')),files:files.map(path=>({path,sha256:sha(join(out,path))}))},null,2)+'\n');
console.log('Isolated Field Guide candidate generated; source and release pipeline unchanged.');
