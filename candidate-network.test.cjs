const {withBrowser}=require('./browser-helper.cjs');
const fs=require('node:fs');
withBrowser(async(page,url,assert)=>{
 const files=fs.readdirSync('dist',{recursive:true}).filter(f=>f.endsWith('.html')).sort();
 assert.ok(files.includes('customer.html')&&files.includes('auditpilot/index.html'));
 const external=new Set();
 await page.route('**/*',route=>{
  const req=route.request(),target=new URL(req.url());
  if(target.origin===new URL(url).origin){
   if(target.pathname==='/api/config')return route.fulfill({json:{enabled:false}});
   return route.continue();
  }
  external.add(req.resourceType()+' '+target.origin);
  return route.abort();
 });
 for(const file of files){
  const res=await page.goto(url+file,{waitUntil:'load',timeout:10000});
  assert.equal(res.status(),200,file);
  assert.deepEqual([...external],[],file);
 }
 console.log(files.length+' candidate HTML pages loaded without external requests. Identity disabled.');
},{root:'dist'});
