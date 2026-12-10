const {withBrowser}=require('./browser-helper.cjs');
const fs=require('node:fs/promises');
const candidate=process.env.GUIDE_CANDIDATE==='1';
const enforce=process.env.GUIDE_CSP_ENFORCE==='1';
const guidePolicy=enforce?require('node:fs').readFileSync(require('node:path').join(__dirname,'commercial/guide-build/csp.txt'),'utf8').trim():null;
if(enforce&&!candidate)throw Error('CSP test requires compiled guide');
withBrowser(async(page,url,assert)=>{
 const external=[];
 if(enforce)await page.addInitScript(()=>{window.__guideViolations=[];document.addEventListener('securitypolicyviolation',e=>window.__guideViolations.push({directive:e.effectiveDirective,blocked:e.blockedURI,disposition:e.disposition}));});
 if(candidate)await page.route('**/*',route=>{const target=route.request().url();if(target.startsWith(url)||target.startsWith('blob:')||target.startsWith('data:'))return route.continue();external.push(target);return route.abort()});
 await page.goto(url+'field-guide-full.html',{waitUntil:'domcontentloaded',timeout:90000});
 await page.getByText('Educational simulation:',{exact:true}).waitFor();
 await page.getByRole('tab',{name:/End-to-End AI Blueprint/}).waitFor({timeout:90000});
 if(candidate){
  assert.equal(await page.locator('script[type="text/babel"]').count(),0);
  assert.equal(await page.locator('script[src^="https:"]').count(),0);
  assert.equal(await page.evaluate(()=>typeof window.Babel),'undefined');
  assert.equal(await page.locator('#root .min-h-screen').first().evaluate(el=>getComputedStyle(el).minHeight),await page.evaluate(()=>window.innerHeight+'px'));
  assert.ok(await page.locator('#root svg').count()>0,'Expected local Lucide icons');
 }
 const ids=['architecture','translators','sandbox','scale','leadership','cheatsheet'];
 assert.equal(await page.getByRole('tab').count(),6);
 for(const id of ids){
  const tab=page.locator('#tab-'+id);
  await tab.click();await page.locator('#panel-'+id).waitFor({state:'visible'});
  assert.equal(await tab.getAttribute('aria-selected'),'true');
  assert.ok((await page.locator('#panel-'+id).innerText()).length>200,id);
 }
 const sv=page.waitForEvent('download',{timeout:30000});await page.getByRole('button',{name:'Download Vector SVG'}).click();const svg=await sv;
 assert.match(svg.suggestedFilename(),/\.svg$/);const markup=await fs.readFile(await svg.path(),'utf8');assert.match(markup,/<svg/);assert.match(markup,/illustrative|modeled|fictional/i);
 const pn=page.waitForEvent('download',{timeout:30000});await page.getByRole('button',{name:'Download PNG Infographic'}).click();const png=await pn;
 const bytes=await fs.readFile(await png.path());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');assert.ok(bytes.length>10000);
 if(candidate)assert.deepEqual(external,[],'Unexpected network dependency');
 if(enforce){
  assert.deepEqual(await page.evaluate(()=>window.__guideViolations),[],'Legitimate guide triggered CSP violation');
  // Harmless negative probe: an injected inline script must not execute.
  await page.evaluate(()=>{const s=document.createElement('script');s.textContent='window.__guideInlineProbe=true';document.head.appendChild(s);});
  await page.waitForFunction(()=>window.__guideViolations.some(v=>v.directive.startsWith('script-src')&&v.blocked==='inline'&&v.disposition==='enforce'));
  assert.equal(await page.evaluate(()=>window.__guideInlineProbe),undefined);
  console.log('Enforced CSP allowed normal guide and exports, blocked inline script probe.');
 }
 console.log('All six full Field Guide modules rendered; SVG and PNG downloads passed.');
},candidate?{root:require('node:path').join(__dirname,process.env.GUIDE_TEST_ROOT||'guide-candidate'),guidePolicy}:{}).catch(e=>{console.error(e);process.exitCode=1});
