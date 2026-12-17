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
  assert.equal(await page.locator('#verdictCard').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(24, 26, 31)');
  assert.equal(await page.evaluate(()=>typeof window.tailwind),'undefined');
 }
 assert.deepEqual(unexpected,[]);
 assert.deepEqual(errors,[]);
 console.log('Demo and readiness styles, presets and interactions passed at 390 and 1280 pixels.');
},{root:path.join(__dirname,'dist')}).catch(e=>{console.error(e);process.exitCode=1});
