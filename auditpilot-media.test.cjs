const {withBrowser}=require('./browser-helper.cjs');
const fs=require('node:fs/promises');
const candidate=process.env.AUDITPILOT_LOCAL_PDF==='1';
const offline=process.env.AUDITPILOT_LOCAL_OCR==='1';
if(offline&&!candidate)throw Error('Local OCR test requires candidate');
const netlog=process.env.AUDITPILOT_NETLOG;
const enforce=process.env.AUDITPILOT_CSP_ENFORCE==='1';
if(enforce&&!offline)throw Error('CSP requires local media');
const mediaPolicy=enforce?require('node:fs').readFileSync(require('node:path').join(__dirname,'commercial/auditpilot-build/csp.txt'),'utf8').trim():null;
withBrowser(async(page,url,assert)=>{
 const externalPDF=[];
 if(enforce)await page.addInitScript(()=>{window.__mediaViolations=[];document.addEventListener('securitypolicyviolation',e=>window.__mediaViolations.push({directive:e.effectiveDirective,blocked:e.blockedURI}));});
 let pdfPhase=true;
 if(candidate)await page.route('**/*',route=>{
  const target=route.request().url();
  if((pdfPhase||offline)&&!target.startsWith(url)&&!target.startsWith('blob:')&&!target.startsWith('data:')){
   externalPDF.push(target);return route.abort();
  }
  return route.continue();
 });
 await page.goto(url+'auditpilot/index.html');
 await page.locator('#load-sample').click();await page.locator('#run').click();await page.locator('#result').waitFor({state:'visible'});
 const pdf=page.waitForEvent('download',{timeout:90000});await page.locator('#pdf').click();const report=await pdf;
 const data=await fs.readFile(await report.path());assert.equal(data.subarray(0,5).toString(),'%PDF-');assert.ok(data.length>2000);
 if(candidate){assert.deepEqual(externalPDF,[],'Local PDF attempted an external request');assert.equal(await page.evaluate(()=>typeof globalThis.jspdf?.jsPDF),'function');}
 pdfPhase=false;
 console.log('PDF export generated a valid PDF header and nonempty report.');
 // Only synthetic receipt data is used; external libraries are loaded as in production.
 await page.locator('#forget').click();
 const base64=await page.evaluate(()=>{
  const c=document.createElement('canvas');c.width=1100;c.height=560;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='52px Arial';['NORTHLINE STUDIO','2026-11-02','OFFICE SUPPLIES','TOTAL $600.00'].forEach((s,i)=>x.fillText(s,55,90+i*110));return c.toDataURL('image/png').split(',')[1];
 });
 await page.locator('#files').setInputFiles({name:'fictional-receipt.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')});
 await page.getByText('Draft fields added. Verify every value.',{exact:true}).waitFor({timeout:180000});
 assert.match(await page.locator('[data-field=vendor]').first().inputValue(),/northline/i);
 assert.equal(await page.locator('[data-field=date]').first().inputValue(),'2026-11-02');
 assert.match(await page.locator('[data-field=amount]').first().inputValue(),/600\.00/);
 await page.locator('#run').click();await page.locator('#result').waitFor({state:'visible'});assert.equal(await page.locator('#items').innerText(),'1');
 if(offline)assert.deepEqual(externalPDF,[],'Local media attempted external requests');
 if(enforce)assert.deepEqual(await page.evaluate(()=>window.__mediaViolations),[],'Legitimate media violated CSP');
 console.log('Real OCR library recognized the synthetic receipt; verified vendor, date and total.');
},{...(candidate?{root:require('node:path').join(__dirname,'dist')}:{}),mediaPolicy,launchArgs:netlog?['--log-net-log='+require('node:path').resolve(netlog)]:[]}).catch(e=>{console.error(e);process.exitCode=1});
