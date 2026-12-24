const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=__dirname,server=http.createServer((req,res)=>{const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404);return res.end()}res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.svg')?'image/svg+xml':'text/html');res.end(buf)})});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 const url='http://127.0.0.1:'+server.address().port+'/';
 // Hold the module response to reproduce a user arriving before handlers exist.
 let releaseModule;const moduleGate=new Promise(resolve=>{releaseModule=resolve});
 await page.route('**/auditpilot/app.js',async route=>{await moduleGate;return route.continue()});
 try{
  await page.goto(url+'index.html');
  // Preserve the owner's standalone AuditPilot routing without visiting production.
  assert.equal(await page.getByRole('link',{name:'Open AuditPilot preview'}).getAttribute('href'),'https://auditpilot.efficiencylabs.ca/#demo');
  assert.equal(await page.getByRole('link',{name:'Use the free preview on this site'}).getAttribute('href'),'auditpilot/index.html#demo');
  assert.equal(await page.locator('a[href*="#pricing"]').count(),0);
  await page.goto(url+'auditpilot/index.html',{waitUntil:'commit'});
  await page.locator('#demo[inert][data-ready="false"]').waitFor({state:'attached'});
  assert.equal(await page.locator('#demo').evaluate(el=>el.inert),true);
  assert.equal(await page.locator('#demo').getAttribute('aria-busy'),'true');
 }finally{releaseModule()}
 await page.locator('#demo[data-ready="true"]:not([inert])').waitFor({state:'attached'});
 assert.equal(await page.locator('#auditpilot-loading').isVisible(),false);
 await page.locator('#load-sample').click();
 assert.equal(await page.locator('#rows tr').count(),5,'Sample must be loaded before running the audit');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Only the entries table should scroll horizontally on mobile');
 assert.ok(await page.locator('.table-scroll').evaluate(el=>el.scrollWidth>el.clientWidth));
 await page.locator('#run').click();await page.locator('#result').waitFor({state:'visible'});await page.locator('#run').waitFor({state:'visible'});
 assert.equal(await page.locator('#items').innerText(),'5');assert.equal(await page.locator('#score').innerText(),'59 / 100');
 assert.equal(await page.locator('#count-error').innerText(),'3');assert.equal(await page.locator('#count-warn').innerText(),'3');assert.equal(await page.locator('#count-info').innerText(),'8');
 await page.locator('[data-filter=error]').click();assert.equal(await page.locator('#findings article').count(),3);
 const csv=page.waitForEvent('download');await page.locator('#csv').click();assert.match((await csv).suggestedFilename(),/^AuditPilot-.*\.csv$/);
 await page.locator('[data-field=vendor]').first().fill('Revised sample supplier');assert.equal(await page.locator('#csv').isDisabled(),true);
 await page.reload();assert.equal(await page.locator('[data-field=vendor]').first().inputValue(),'Revised sample supplier');assert.equal(await page.locator('#csv').isDisabled(),true);
 await page.locator('.firm-tools summary').click();await page.locator('#client-name').fill('Test workspace');await page.locator('#client-save').click();
 assert.ok(await page.locator('#client-select').inputValue());await page.locator('[data-field=vendor]').first().fill('Changed again');await page.locator('#client-load').click();assert.equal(await page.locator('[data-field=vendor]').first().inputValue(),'Revised sample supplier');
 await page.evaluate(()=>localStorage.setItem('auditpilot_count','4'));
 await page.goto(url+'auditpilot/index.html?paid=pro#demo');
 assert.equal(await page.evaluate(()=>localStorage.getItem('auditpilot_pro')),null);
 assert.equal(await page.locator('[data-checkout],[data-billing],#gate,a[href*="stripe.com"],form#trial').count(),0);
 assert.equal(page.url(),url+'auditpilot/index.html#demo');
 const offers=await page.locator('script[type="application/ld+json"]').evaluate(el=>JSON.parse(el.textContent)['@graph'][1].offers);
 assert.deepEqual(offers.map(o=>o.price),['0']);
 await page.locator('#run').click();await page.locator('#result').waitFor({state:'visible'});await page.locator('#csv').waitFor({state:'visible'});
 assert.ok(await page.locator('#csv').isEnabled()&&await page.locator('#pdf').isEnabled());
 assert.deepEqual(errors,[]);console.log('AuditPilot browser workflow: sample, findings, filtering, CSV, stale report, persistence, workspaces, disabled payment all passed.');
 }finally{if(browser)await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
