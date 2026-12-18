import {verifyOCR} from './verify-ocr.mjs';
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'../..'),dist=join(root,'dist','auditpilot'),vendor=join(dist,'vendor');
assert.ok(existsSync(join(dist,'config.js')),'Build allowlisted preview first');
assert.ok(!existsSync(vendor),'Refusing to overwrite existing candidate assets');
const configPath=join(dist,'config.js'),original=readFileSync(configPath,'utf8');
const offline=process.env.AUDITPILOT_LOCAL_OCR==='1';
if(offline)verifyOCR();
const old="'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/+esm'";
assert.equal(original.split(old).length,2,'Unexpected PDF module source');
const lib=join(here,'node_modules','jspdf');
assert.equal(JSON.parse(readFileSync(join(lib,'package.json'),'utf8')).version,'4.2.1');
mkdirSync(vendor);
// The optional PDFSecurity extension includes md5.js with unresolved terms.
// These UTF-16 ranges come from the 4.2.1 source map and apply to this input
// only. Retain both the upstream digest here and the derived release digest.
function reportPDF(bytes){
 assert.equal(createHash('sha256').update(bytes).digest('hex'),
  'e6551fcdc32f09d6853b2c5126d18d01d9447e0da618a41a11ebeee0f6c20d54','Unreviewed jsPDF input');
 const lines=bytes.toString('utf8').split('\n');
 const core=lines[85];
 assert.ok(lines[57]==='/**'&&lines[62].includes('/md5.js'));
 assert.ok(core.startsWith('function C(',504)&&core.startsWith('I.prototype.lsbFirstWord=',53280)
  &&core.startsWith(',E.prototype.equals=',53913)&&core.includes('new I('));
 // Omit md5, rc4 and PDFSecurity (including its later prototype assignments).
 // Reject encryption requests instead of silently writing an unprotected PDF.
 const reject='function I(){throw new Error("PDF encryption is unavailable in the AuditPilot build")}';
 lines[85]=reject+core.slice(504,53280)+core.slice(53914);
 lines.splice(57,28,'/* Modified by Efficiency Labs for AuditPilot. PDF encryption modules omitted. */');
 assert.equal(lines.at(-2),'//# sourceMappingURL=jspdf.umd.min.js.map');
 lines.splice(-2,1);
 return lines.join('\n');
}
writeFileSync(join(vendor,'jspdf.umd.min.js'),reportPDF(readFileSync(join(lib,'dist','jspdf.umd.min.js'))));
const notices=readdirSync(lib).filter(n=>/^(licen[sc]e|notice|copying)(\.|$)/i.test(n));
assert.ok(notices.length,'Missing jsPDF license text');
for(const n of notices)copyFileSync(join(lib,n),join(vendor,n));
writeFileSync(join(vendor,'pdf-module.js'),"import './jspdf.umd.min.js';\nexport const jsPDF=globalThis.jspdf.jsPDF;\n");
let config=original.replace(old,"'./vendor/pdf-module.js'");
if(offline){
 const modules=join(here,'node_modules');
 const packages=[['tesseract.js','5.1.1'],['tesseract.js-core','5.1.1'],['@tesseract.js-data/eng','1.0.0']];
 const ocr=join(vendor,'ocr'),core=join(ocr,'core'),lang=join(ocr,'lang'),licenses=join(ocr,'licenses');
 for(const dir of [ocr,core,lang,licenses])mkdirSync(dir,{recursive:true});
 for(const [name,version] of packages){
  const base=join(modules,name),metadata=JSON.parse(readFileSync(join(base,'package.json'),'utf8'));
  assert.equal(metadata.version,version,name);
  const notices=readdirSync(base).filter(n=>/^(licen[sc]e|notice|copying)(\.|$)/i.test(n));
  // Keep package metadata for manual notice review, including packages without bundled licence files.
  writeFileSync(join(licenses,name.replaceAll('/','_')+'-metadata.json'),JSON.stringify({name,version,license:metadata.license??null,repository:metadata.repository??null},null,2)+'\n');
  for(const n of notices)copyFileSync(join(base,n),join(licenses,name.replaceAll('/','_')+'-'+n));
 }
 const t=join(modules,'tesseract.js','dist'),c=join(modules,'tesseract.js-core');
 // The ESM bundle retains the original tesseract.min.js notice filename.
 for(const name of ['tesseract.esm.min.js','worker.min.js','tesseract.min.js.LICENSE.txt','worker.min.js.LICENSE.txt'])
  copyFileSync(join(t,name),join(ocr,name));
 for(const variant of ['tesseract-core','tesseract-core-simd','tesseract-core-lstm','tesseract-core-simd-lstm']){
  const name=variant+'.wasm.js';
  copyFileSync(join(c,name),join(core,name));
  if(existsSync(join(c,variant+'.wasm')))copyFileSync(join(c,variant+'.wasm'),join(core,variant+'.wasm'));
 }
 copyFileSync(join(modules,'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'),join(lang,'eng.traineddata.gz'));
 writeFileSync(join(ocr,'ocr-module.js'),`import * as T from './tesseract.esm.min.js';
 const create=T.createWorker??T.default?.createWorker;
 if(typeof create!=='function')throw Error('Local OCR unavailable');
 export const createWorker=(langs,oem,options={})=>create(langs,oem,{
  ...options,workerPath:new URL('./worker.min.js',import.meta.url).href,
  corePath:new URL('./core/',import.meta.url).href,
  langPath:new URL('./lang',import.meta.url).href,
  workerBlobURL:false
 });
 `);
 const previous="'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js'";
 assert.equal(config.split(previous).length,2,'Unexpected OCR module source');
 config=config.replace(previous,"'./vendor/ocr/ocr-module.js'");
}
writeFileSync(configPath,config);
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const {statSync}=await import('node:fs');
function list(dir,prefix){return readdirSync(dir).sort().flatMap(n=>statSync(join(dir,n)).isDirectory()?list(join(dir,n),prefix+n+'/'):[prefix+n])}
const files=['config.js',...list(vendor,'vendor/')];
for(const path of files)assert.ok(statSync(join(dist,path)).size<=25*1024*1024,'Asset exceeds proposed 25 MiB hosting boundary: '+path);
writeFileSync(join(here,'candidate-evidence.json'),JSON.stringify({lockSha256:sha(join(here,'package-lock.json')),files:files.map(path=>({path,sha256:sha(join(dist,path))}))},null,2)+'\n');
console.log(offline?'Isolated local OCR and PDF candidate assembled. No deployment.':'Isolated PDF candidate assembled; OCR unchanged. No deployment.');
