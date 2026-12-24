const {withBrowser}=require('./browser-helper.cjs');
const path=require('node:path');
const modules=path.join(__dirname,'commercial/guide-build/node_modules');
const packages=new Map([
 ['https://unpkg.com/react@18.3.1/umd/react.production.min.js','react/umd/react.production.min.js'],
 ['https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js','react-dom/umd/react-dom.production.min.js'],
 ['https://unpkg.com/@babel/standalone@7.26.10/babel.min.js','@babel/standalone/babel.min.js']
]);
withBrowser(async(page,url,assert)=>{
 const unexpected=[],errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{
  const src=route.request().url();
  if(src.startsWith(url))return route.continue();
  if(packages.has(src))return route.fulfill({path:path.join(modules,packages.get(src)),
   contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}});
  if(!src.startsWith('https://fonts.googleapis.com/')&&!src.startsWith('https://fonts.gstatic.com/'))unexpected.push(src);
  return route.abort();
 });
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:850});
  await page.goto(url+'demo.html');
  const run=page.getByRole('button',{name:/Run Workflow/});
  await run.waitFor();
  const unnamed=()=>page.evaluate(()=>[...document.querySelectorAll('input,select,textarea')].filter(e=>{
   const s=getComputedStyle(e);
   if(s.display==='none'||['hidden','submit','button','reset'].includes(e.type))return false;
   return !(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||(e.id&&document.querySelector(`label[for="${CSS.escape(e.id)}"]`))||e.closest('label'));
  }).length);
  assert.equal(await unnamed(),0,'demo form controls need accessible names');
  assert.equal(await run.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(16, 185, 129)');
  assert.equal(await page.locator('header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(56, 51, 47)');
  await page.getByRole('button',{name:/Consultant: Client Intake/}).click();
  await page.getByText('1. Typeform Submission',{exact:true}).first().waitFor();
  await page.goto(url+'readiness.html');
  const scores=[];
  for(const label of ['Broken Pilot','Mid-Tier Ops','Pilot-Ready']){
   await page.getByRole('button',{name:'Load: '+label}).click();
   scores.push(parseInt(await page.locator('#overallScoreDisplay').textContent(),10));
  }
  assert.ok(scores[0]<scores[1]&&scores[1]<scores[2]);
  assert.equal(await unnamed(),0,'readiness form controls need accessible names');
  assert.equal(await page.locator('#clipboardFallback').getAttribute('aria-hidden'),null);
  const levels=await page.evaluate(()=>[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(e=>getComputedStyle(e).display!=='none').map(e=>+e.tagName[1]));
  assert.equal(levels[0],1);
  assert.ok(levels.every((l,i)=>i===0||l<=levels[i-1]+1),'heading levels must not skip');
  await page.getByRole('button',{name:'Load: Mid-Tier Ops'}).click();
  const amber=await page.evaluate(()=>[...document.querySelectorAll('button')].filter(b=>getComputedStyle(b).backgroundColor==='rgb(217, 119, 6)').map(b=>getComputedStyle(b).color));
  assert.ok(amber.length>0&&amber.every(c=>c==='rgb(24, 26, 31)'),'amber score buttons need readable text');
  assert.equal(await page.locator('#verdictCard').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(24, 26, 31)');
  assert.equal(await page.evaluate(()=>typeof window.tailwind),'undefined');
 }
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(errors,[]);
 console.log('Demo and readiness styles, presets and interactions passed at 390 and 1280 pixels.');
},{root:path.join(__dirname,'dist')}).catch(e=>{console.error(e);process.exitCode=1});
