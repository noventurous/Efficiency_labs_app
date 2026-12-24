const {withBrowser}=require('./browser-helper.cjs');
withBrowser(async(page,url,assert)=>{
 const neutral=async()=>assert.doesNotMatch(await page.locator('body').innerText(),/test environment|sandbox|staging|test billing|real charges disabled/i);
 let answerConfig;
 const waiting=new Promise(resolve=>{answerConfig=resolve});
 let unavailable=true;
 await page.route('**/api/config',async r=>{
  await waiting;
  return unavailable?r.fulfill({status:503,json:{error:'identity_not_configured'}}):r.fulfill({json:{enabled:false}});
 });
 await page.goto(url+'customer.html',{waitUntil:'domcontentloaded'});
 await neutral();
 await page.getByText('Checking availability…').waitFor();
 answerConfig();
 await page.getByText(/Customer accounts are unavailable/).waitFor();
 await neutral();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 unavailable=false;
 await page.getByRole('button',{name:'Retry'}).click();
 await page.getByText(/Customer sign-in is currently disabled/).waitFor();
 await neutral();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 await page.unroute('**/api/config');
 const issuer='https://identity.example.test',key='pk_test_'+Buffer.from('identity.example.test$').toString('base64');
 const ui='window.__internal_ClerkUICtor=function(){};';
 const sdk="window.Clerk={session:null,async load(options){this.telemetry=options.telemetry},addListener(cb){this.cb=cb},mountSignIn(el){const b=document.createElement('button');b.textContent='Fixture sign in';b.onclick=()=>{this.session={id:'sess_test',getToken:async()=> 'fixture'};this.cb()};el.append(b)},unmountSignIn(el){el.replaceChildren()},mountUserButton(el){el.textContent='Fixture user'},unmountUserButton(el){el.replaceChildren()},async signOut(){this.session=null;this.cb()}};";
 const digest=body=>'sha384-'+require('node:crypto').createHash('sha384').update(body).digest('base64');
 let integrity,requests=0;
 await page.route('**/api/config',r=>r.fulfill({json:{enabled:true,issuer,publishableKey:key,integrity}}));
 await page.route(issuer+'/**',r=>{
  requests++;
  return r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('/ui@')?ui:sdk});
 });
 await page.goto(url+'customer.html');
 await page.getByText('Fixture sign in').waitFor();
 await page.getByText('TEST ENVIRONMENT',{exact:true}).waitFor();
 await page.getByText(/fictional data only/).waitFor();
 assert.equal(await page.evaluate(()=>window.Clerk.telemetry),false);
 for(const [pins,count] of [[{ui:digest(ui)},0],[{ui:digest('changed'),js:digest(sdk)},1],[{ui:digest(ui),js:digest('changed')},2]]){
  integrity=pins;requests=0;
  await page.goto(url+'customer.html');
  await page.getByText('Customer accounts are unavailable.',{exact:false}).waitFor();
  assert.equal(requests,count);
  assert.equal(await page.evaluate(()=>typeof window.Clerk),'undefined');
  assert.equal(await page.locator('#workspace').isVisible(),false);
 }
 integrity={ui:digest(ui),js:digest(sdk)};
 let offerOverride={},denial=0,secondsLeft=86400;
 let exportCase="valid",provisioned=false,paid=false,expired=false,billingEnabled=false,billingRequests=0,operator=false,deletionRequests=0;
 await page.route('**/api/operations/summary',r=>r.fulfill(operator?{json:{mode:'staging',summary:{active_accounts:1,test_orders:0,fulfilled_orders:0,payment_holds:0,overdue_checkouts:0,payment_exceptions:1,deletion_requests:1,snapshots:2}}}:{status:403,json:{error:'operator_required'}}));const history=[],actions=[];await page.route(/\/api\/accounts(?:\/.*)?$/,r=>{
  assert.equal(r.request().headers().authorization,'Bearer fixture');
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/provision'))provisioned=true;
  if(denial&&path.endsWith('/workspace-export'))return r.fulfill({status:denial,json:{error:denial===401?'invalid_session':'account_access_denied'}});
  if(path.endsWith('/workspace-export'))return r.fulfill({json:{schema:'efficiency-labs-workspace-export-v1',workspace:exportCase==='wrong'?'different':path.split('/')[3],snapshots:history,entitlements:[],improvementActions:actions,privacyRequests:[],testPurchases:exportCase==='missing'?null:[]}});
  if(path.endsWith('/deletion-request')){assert.deepEqual(r.request().postDataJSON(),{confirm:'REQUEST DELETION'});deletionRequests++;return r.fulfill({status:202,json:{request:{id:'request-fixture',state:'requested'}}})}
  if(path.endsWith('/test-portal'))return r.fulfill({json:{mode:'test',url:'https://malicious.example.invalid/p/session'}});
  if(path.endsWith('/test-receipt'))return r.fulfill({json:{mode:'test',url:'https://pay.stripe.com.invalid/receipts/payment/fixture'}});
  if(path.endsWith('/test-checkout')){
   if(r.request().method()==='POST'){billingRequests++;return r.fulfill({json:{mode:'test',url:'https://malicious.example.invalid/c/pay/test'}})}
   return r.fulfill({json:{mode:'test',enabled:billingEnabled,canCheckout:billingEnabled&&!paid,canPortal:paid,canReceipt:paid,status:paid?'paid':'not_started',sku:'assurance-professional',amount:14900,currency:'cad',...offerOverride,purchase:paid?{amount:14900,currency:'cad',createdAt:1765000000,fulfilledAt:1765003600,status:'paid'}:null}});
  }
  if(path.endsWith('/assurance-actions')){
   if(!paid&&(!expired||r.request().method()!=='GET'))return r.fulfill({status:403,json:{error:'entitlement_required'}});
   if(r.request().method()==='POST'){const b=r.request().postDataJSON(),old=actions.find(x=>x.control_id===b.controlId);assert.equal(b.revision,old?.revision||0);const a={project_code:history[0].project_code,control_id:b.controlId,snapshot_id:b.snapshotId,state:b.state,owner_role:b.ownerRole,due_date:b.dueDate,evidence_ref:b.evidenceRef,revision:b.revision+1,updated_at:1765000000};if(old)actions.splice(actions.indexOf(old),1);actions.push(a);return r.fulfill({json:{action:a}})}
   return r.fulfill({json:{actions}});
  }
  if(path.endsWith('/assurance-snapshots')){
   if(!paid&&(!expired||r.request().method()!=='GET'))return r.fulfill({status:403,json:{error:'entitlement_required'}});
   if(r.request().method()==='POST'){const body=r.request().postDataJSON();assert.equal(body.projectCode,'Customer service AI pilot – phase 1');assert.equal(body.controls.A01,'documented');assert.equal(Object.keys(body.controls).length,10);history.unshift({id:'fixture-'+history.length,project_code:body.projectCode,methodology:'EL-TRACK-1',controls:body.controls,score:history.length?50:12,gaps:9,critical_gaps:5,recommendation:'HOLD',created_at:1765000000+history.length});return r.fulfill({status:201,json:{snapshot:history[0]}})}
   return r.fulfill({json:{snapshots:history}});
  }
  return r.fulfill({json:path.includes('/access/')?{allowed:paid&&path.endsWith('/assurance-professional'),...(paid&&path.endsWith('/assurance-professional')?{serverTime:1800000000,validUntil:1800000000+secondsLeft}:{}),historyAvailable:expired&&path.endsWith('/assurance-professional')}:{accounts:provisioned?[{id:'a0000000-0000-4000-8000-000000000001',role:'owner'}]:[]}});
 });
 await page.reload();await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.getByRole('button',{name:'Create my personal workspace'}).click();
 await page.getByText('Not activated',{exact:true}).first().waitFor();
 assert.equal(await page.getByText('Not activated',{exact:true}).count(),1);
 assert.doesNotMatch(await page.locator('#products').innerText(),/Practitioner|Transformation|AuditPilot/);
 assert.equal(await page.locator('#access-count').textContent(),'0 / 1');
 assert.equal(await page.locator('#products .product-card svg').count(),1);
 assert.equal(await page.locator('#billing-overview').textContent(),'Sandbox off');
 assert.equal(await page.locator('#role-overview').textContent(),'Owner');
 assert.equal(await page.locator('#workspace-nav').isVisible(),true);
 assert.equal(await page.locator('#workspace-nav [data-target="operations"]').isVisible(),false);
 assert.equal(await page.locator('#workspace-nav [data-target="decision-register"]').isVisible(),false);
 await page.locator('#workspace-nav [data-target="billing"]').press('Enter');
 assert.equal(await page.locator('#workspace-nav [data-target="billing"]').getAttribute('aria-current'),'true');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'billing-title');
 await page.keyboard.press('Tab');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'billing-refresh');
 assert.equal(await page.locator('#products .product-category').count(),1);
 for(const width of [1280,768,390,320]){
  await page.setViewportSize({width,height:900});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth), 'Horizontal overflow at '+width);
  assert.ok(await page.locator('#products .product-card').first().isVisible());
 }
 await page.setViewportSize({width:1280,height:900});
 assert.equal(await page.locator('#billing').isVisible(),true);
 assert.equal(await page.locator('#operations').isVisible(),false);
 assert.equal(await page.locator('#privacy-controls').isVisible(),true);
 await page.locator('#privacy-controls summary').click();
 await page.getByRole('button',{name:'Submit deletion request'}).click();
 await page.getByText('Enter the exact confirmation phrase.',{exact:true}).waitFor();
 assert.equal(deletionRequests,0);
 await page.locator('#deletion-confirm').fill('REQUEST DELETION');
 await page.getByRole('button',{name:'Submit deletion request'}).click();
 await page.getByText(/Deletion request requested.*No records have been erased/).waitFor();
 assert.equal(deletionRequests,1);
 let exportsSeen=0;
 page.on('download',()=>exportsSeen++);
 for(const invalid of ['wrong','missing']){
  exportCase=invalid;
  await page.locator('#privacy-status').evaluate(el=>el.textContent='');
  await page.getByRole('button',{name:'Download workspace data'}).click();
  await page.getByText('The workspace export could not be verified. Refresh and try again.').waitFor();
  assert.equal(exportsSeen,0);
 }
 exportCase='valid';
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download workspace data'}).click();assert.equal((await download).suggestedFilename(),'efficiency-labs-workspace.json');
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 billingEnabled=true;
 for(const invalid of [{enabled:false},{sku:'other'},{amount:14901},{currency:'usd'},{status:'review_required'}]){
  offerOverride=invalid;
  await page.getByRole('button',{name:'Refresh purchase status'}).click();
  await page.getByText('Purchase terms could not be verified. Checkout is unavailable.').waitFor();
  assert.equal(await page.locator('#checkout-start').isVisible(),false);
  assert.equal(billingRequests,0);
 }
 offerOverride={};
 await page.getByRole('button',{name:'Refresh purchase status'}).click();
 const terms=page.locator('#billing-terms');
 await terms.waitFor();
 assert.ok((await terms.innerText()).includes('CAD $149 once for 12 months. No automatic renewal.'));
 assert.ok((await terms.innerText()).includes('14 calendar days'));
 for(const width of [320,1280]){
  await page.setViewportSize({width,height:900});
  const link=terms.getByRole('link');
  assert.equal(await link.getAttribute('href'),'policies.html');
  await link.focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'checkout-start');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await page.getByRole('button',{name:'Open Stripe test checkout'}).click();
 await page.getByText('Invalid checkout destination.',{exact:true}).waitFor();
 assert.equal(billingRequests,1);
 assert.ok(page.url().endsWith('customer.html'));
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('button',{name:'Fixture sign in'}).waitFor();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 assert.equal(await page.locator('#products article').count(),0);
 assert.equal(await page.locator('#overview-stats').isVisible(),false);
 assert.equal(await page.locator('#workspace-nav').isVisible(),false);
 assert.equal(await page.locator('#decision-register').isVisible(),false);
 paid=true;operator=true;await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.locator('#decision-register').waitFor({state:'visible'});
 await page.getByText(/Assurance Professional · .*149.*Payment verified/).waitFor();
 assert.ok((await page.locator('#purchase-history').innerText()).includes('Paid '+new Date(1765003600000).toISOString().slice(0,16).replace('T',' ')+' UTC'));
 await page.getByText('Access granted',{exact:true}).waitFor();
 assert.equal(await page.locator('#access-count').textContent(),'1 / 1');
 assert.equal(await page.locator('#products time').getAttribute('datetime'),new Date(1800086400000).toISOString());
 await page.locator('#operations').waitFor({state:'visible'});
 assert.match(await page.locator('#operator-notice').textContent(),/Escalate payment mismatches/);
 assert.equal(await page.locator('#operations-metrics article').filter({hasText:'Workspaces with payment record mismatches'}).locator('p').textContent(),'1');
 assert.equal(await page.locator('#workspace-nav [data-target="operations"]').isVisible(),true);
 assert.equal(await page.locator('#workspace-nav [data-target="decision-register"]').isVisible(),true);
 await page.getByRole('button',{name:'Manage test billing'}).click();await page.getByText('Invalid billing destination.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'View test receipt on Stripe'}).click();
 await page.getByText(/Receipt unavailable/).waitFor();
 assert.ok(page.url().endsWith('customer.html'));
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 await page.getByRole('button',{name:'Start first review'}).press('Enter');
 assert.equal(await page.evaluate(()=>document.activeElement.id),'project-code');
 await page.locator('#project-code').fill('Customer service AI pilot – phase 1');await page.locator('#control-A01').selectOption('documented');
 await page.getByRole('button',{name:'Save decision snapshot'}).click();
 await page.getByText('Initial recorded snapshot',{exact:true}).waitFor();
 await page.getByText('Prioritized remediation plan',{exact:true}).waitFor();
 assert.equal(await page.locator('.remediation-row').count(),9);
 assert.equal(await page.locator('#snapshot-history .gap-risk').count(),9);
 const tags=await page.locator('#snapshot-history .gap-risk').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.riskControl,priority:n.dataset.attention,svg:n.querySelectorAll('svg').length})));
 assert.equal(new Set(tags.map(n=>n.id)).size,9);assert.equal(tags.filter(n=>n.priority==='high').length,5);assert.ok(tags.every(n=>n.svg===1));
 assert.ok(await page.getByText(/Evidence to request: Data inventory/).isVisible());
 const links=await page.locator('.remediation-row .remediation-learn').evaluateAll(items=>items.map(a=>({hash:new URL(a.href).hash,origin:new URL(a.href).origin,path:new URL(a.href).pathname,rel:a.rel})));
 assert.deepEqual(links.map(x=>x.hash).sort(),['#guide-a02','#guide-a03','#guide-a04','#guide-a05','#guide-a06','#guide-o01','#guide-o02','#guide-o03','#guide-o04']);
 assert.ok(links.every(x=>x.origin===new URL(url).origin&&x.path.endsWith('/learn-cheatsheets.html')&&x.rel==='noopener noreferrer'));
 const popupPromise=page.waitForEvent('popup');await page.getByRole('link',{name:'Open A02 implementation cheat sheet'}).click();const popup=await popupPromise;await popup.locator('#guide-a02').waitFor();assert.ok(popup.url().endsWith('#guide-a02'));await popup.close();
 const brief=page.waitForEvent('download');await page.getByRole('button',{name:'Download decision brief'}).click();const report=await brief;assert.equal(report.suggestedFilename(),'efficiency-labs-decision-brief.html');const exported=require('node:fs').readFileSync(await report.path(),'utf8');assert.ok(exported.includes(url+'learn-cheatsheets.html#guide-a02'));assert.ok(exported.includes('Sensitive information exposure')&&exported.includes('gap-risk-head')&&exported.includes('not a measured likelihood or severity'));
 await page.getByRole('button',{name:'Save decision snapshot'}).click();
 await page.getByText('Change from preceding snapshot: +38 percentage points',{exact:true}).waitFor();
 assert.equal(await page.locator('#project-names option').count(),1);
 assert.equal(await page.locator('#snapshot-history article').count(),2);
 await page.locator('#improvement-plan').waitFor({state:'visible'});
 assert.equal(await page.locator('#improve-board .gap-risk').count(),9);
 const task=page.locator('.improve-task[data-control="A02"]');assert.ok(await task.getByText('Privacy risk',{exact:true}).isVisible());assert.ok(await task.getByText('High attention',{exact:true}).isVisible());await task.getByRole('button',{name:'Edit task'}).click();
 await page.locator('#improve-owner').fill('Privacy lead');await page.locator('#improve-due').fill('2027-01-15');await page.locator('#improve-state').selectOption('done');
 await page.getByRole('button',{name:'Save task',exact:true}).click();await page.getByText('Add an owner and an evidence reference before marking work done.',{exact:true}).waitFor();assert.equal(actions.length,0);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'improve-ref');
 await page.locator('#improve-ref').fill('Review 02');await page.getByRole('button',{name:'Save task',exact:true}).click();await page.getByText('Task saved. Your assessment score has not changed.',{exact:true}).waitFor();
 assert.equal(await page.locator('.improve-lane[data-state="done"] .improve-task').count(),1);
 const edit=page.getByRole('button',{name:'Edit task — Protect sensitive information'});
 assert.ok(await edit.evaluate(b=>b===document.activeElement));
 await edit.press('Enter');await page.locator('#improve-cancel').press('Enter');
 assert.ok(await edit.evaluate(b=>b===document.activeElement));
 assert.ok(await page.locator('#improve-evidence').getByText('Review 02',{exact:true}).isVisible());
 assert.equal(await page.locator('#improve-trend .trend-column').count(),2);
 const progress=page.waitForEvent('download');await page.getByRole('button',{name:'Download progress report'}).click();const pdfSource=await progress;assert.equal(pdfSource.suggestedFilename(),'efficiency-labs-progress-report.html');const progressText=require('node:fs').readFileSync(await pdfSource.path(),'utf8');assert.ok(progressText.includes('Review 02')&&progressText.includes('Sensitive information exposure')&&progressText.includes('Why it matters:'));
 for(const width of [1280,390,320]){await page.setViewportSize({width,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Improvement plan overflow '+width)}
 await page.setViewportSize({width:1280,height:900});
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('button',{name:'Fixture sign in'}).click();await page.locator('.improve-lane[data-state="done"] .improve-task').waitFor();assert.equal(await page.locator('#improve-evidence').getByText('Review 02',{exact:true}).count(),1);
 // Server rejection must hide the whole workspace, even with the same SDK session.
 for(const code of [401,403]){
  denial=code;
  await page.locator('#workspace-export').click();
  await page.locator('#workspace').waitFor({state:'hidden'});
  for(const id of ['snapshot-history','purchase-history','operations-metrics','products','improve-board'])
   assert.equal(await page.locator('#'+id).textContent(),'');
  assert.equal(await page.locator('#privacy-controls').isVisible(),false);
  assert.equal(await page.locator('#user').isVisible(),false);
  denial=0;
  await page.getByRole('button',{name:'Retry'}).click();
  await page.locator('#products time').waitFor();
  await page.locator('#operations').waitFor();
 }
 await page.evaluate(()=>{window.Clerk.session.expireAt=new Date(Date.now()-1);window.Clerk.cb()});
 await page.locator('#workspace').waitFor({state:'hidden'});
 assert.equal(await page.locator('#snapshot-history').textContent(),'');
 await page.evaluate(()=>{window.Clerk.session.expireAt=new Date(Date.now()+60000);window.Clerk.cb()});
 secondsLeft=1;
 await page.getByRole('button',{name:'Retry'}).click();
 await page.locator('#products time').waitFor();
 paid=false;expired=true;
 // This term must expire without a focus change or a user action.
 await page.getByText('Read-only history',{exact:true}).waitFor();
 assert.equal(await page.locator('#snapshot-form').isVisible(),false);
 assert.equal(await page.locator('#retained-history').isVisible(),true);
 assert.equal(await page.locator('#improve-instructions').isVisible(),false);
 assert.equal(await page.getByRole('button',{name:'Edit task'}).count(),0);
 const archive=page.waitForEvent('download');await page.getByRole('button',{name:'Download progress report'}).click();
 assert.equal((await archive).suggestedFilename(),'efficiency-labs-progress-report.html');
 expired=false;
 // Simulated refund while the workspace is open: focus revalidation removes paid views.
 paid=false;await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
 await page.locator('#decision-register').waitFor({state:'hidden'});await page.locator('#improvement-plan').waitFor({state:'hidden'});
 await page.getByText('Not activated',{exact:true}).first().waitFor();
 assert.equal(await page.locator('#snapshot-history article').count(),0);assert.equal(await page.locator('.improve-task').count(),0);
 assert.equal(history.length,2);assert.equal(actions.length,1);
 assert.equal(await page.locator('#workspace').isVisible(),true);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await page.getByRole('button',{name:'Fixture sign in'}).waitFor();
 assert.equal(await page.locator('#decision-register').isVisible(),false);
 assert.equal(await page.locator('#snapshot-history article').count(),0);
 assert.equal(await page.locator('#improvement-plan').isVisible(),false);assert.equal(await page.locator('.improve-task').count(),0);
 assert.equal(await page.locator('#billing').isVisible(),false);
 assert.equal(await page.locator('#purchase-history').textContent(),'');
 assert.equal(await page.locator('#operations').isVisible(),false);
 assert.equal(await page.locator('#operations-metrics').textContent(),'');
 assert.equal(await page.locator('#privacy-controls').isVisible(),false);
 assert.equal(await page.locator('#project-code').inputValue(),'');
 // Live-mode UI fixture only. No provider, navigation or real seller information.
 const seller={name:'Fixture Seller',contact:'Fixture support',version:'a'.repeat(64)};
 let disclosure,submitted,eligible=false,orderStatus='not_started';
 await page.route('**/api/operations/summary',r=>r.fulfill({json:{mode:'production',controls:{checkout:'off',webhook:'configured'},summary:{overdue_checkouts:0,payment_exceptions:0}}}));
 await page.route('**/api/config',r=>r.fulfill({json:{enabled:true,issuer,mode:'production',publishableKey:key.replace('pk_test_','pk_live_'),integrity}}));
 await page.route('**/live-checkout',r=>{
  if(r.request().method()==='POST'){
   submitted=r.request().headers()['x-offer-version'];
   return r.fulfill({status:412,json:{error:'offer_refresh_required'}});
  }
  if(orderStatus==='unavailable')return r.fulfill({status:503,json:{error:'unavailable'}});
  return r.fulfill({json:{mode:'live',enabled:eligible,canCheckout:eligible,status:orderStatus,sku:'assurance-professional',amount:14900,currency:'cad',seller:disclosure}});
 });
 await page.reload();await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.getByText(/Checkout is unavailable for this workspace/).waitFor();
 await page.getByText('PROFESSIONAL PILOT',{exact:true}).waitFor();
 assert.doesNotMatch(await page.locator('body').innerText(),/approved pilot|approved participants|pilot cohort/i);
 await neutral();
 await page.locator('#operations').waitFor({state:'visible'});
 assert.equal(await page.locator('#operations-metrics article').filter({hasText:'New checkout switch'}).locator('p').textContent(),'Off');
 assert.equal(await page.locator('#operations-metrics article').filter({hasText:'Signed Stripe webhook'}).locator('p').textContent(),'Configured');
 eligible=true;
 await page.getByRole('button',{name:'Refresh purchase status'}).click();
 await page.getByText('Purchase terms could not be verified. Checkout is unavailable.').waitFor();
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 disclosure=seller;
 await page.getByRole('button',{name:'Refresh purchase status'}).click();
 await page.getByText('Sold by Fixture Seller · Fixture support').waitFor();
 await page.getByRole('button',{name:'Open secure Stripe checkout'}).click();
 await page.getByText(/Refresh purchase status and review/).waitFor();
 assert.equal(submitted,seller.version);
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 assert.equal(await page.locator('#pilot-seller').textContent(),'');
 orderStatus='checkout_pending';
 await page.locator('#billing-refresh').click();
 await page.getByRole('button',{name:'Resume secure Stripe checkout'}).waitFor();
 await page.getByText(/resume the same checkout/).waitFor();
 eligible=false;
 for(orderStatus of ['unavailable','review_required']){
  await page.locator('#billing-refresh').click();
  await page.getByText(orderStatus==='unavailable'?/could not verify your purchase status/:/Contact support about this order/).waitFor();
  assert.match(await page.locator('#billing-status').innerText(),/Do not pay again/);
  assert.equal(await page.locator('#checkout-start').isVisible(),false);
  assert.equal(await page.locator('#pilot-seller').textContent(),'');
 }
 console.log('Customer dashboard, simulated sign-in, session and membership denial, term refresh, retained exports and sign-out passed. No provider contacted.');
}).catch(e=>{console.error(e);process.exitCode=1});
