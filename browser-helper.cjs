const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const types={'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.wasm':'application/wasm','.gz':'application/octet-stream'};
async function withBrowser(test,{root=__dirname,guidePolicy=null,mediaPolicy=null,launchArgs=[]}={}){
 root=path.resolve(root);
 const server=http.createServer((req,res)=>{
  const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');if(guidePolicy&&file===path.join(root,'field-guide-full.html'))res.setHeader('Content-Security-Policy',guidePolicy);if(mediaPolicy&&[path.join(root,'auditpilot/index.html'),path.join(root,'auditpilot/vendor/ocr/worker.min.js')].includes(file))res.setHeader('Content-Security-Policy',mediaPolicy);res.end(buf)})
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:launchArgs});
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[],failed=[];page.on('pageerror',e=>errors.push(e.message));page.on('requestfailed',r=>failed.push(r.url()+' '+r.failure()?.errorText));
  page.on('dialog',d=>d.accept());
  try{await test(page,'http://127.0.0.1:'+server.address().port+'/',assert);assert.deepEqual(errors,[]);}
  catch(e){console.error('Browser errors:',errors,'Failed requests:',failed);throw e;}
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
}
module.exports={withBrowser};
