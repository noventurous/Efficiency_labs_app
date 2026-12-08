const {withBrowser}=require('./browser-helper.cjs');
withBrowser(async(page,url,assert)=>{
 await page.route('**/api/config',r=>r.fulfill({json:{enabled:false}}));
 await page.goto(url+'customer.html');
 await page.getByText('Customer accounts are not activated in this preview.').waitFor();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 await page.unroute('**/api/config');
 const issuer='https://identity.example.test',key='pk_test_'+Buffer.from('identity.example.test$').toString('base64');
 await page.route('**/api/config',r=>r.fulfill({json:{enabled:true,issuer,publishableKey:key}}));
 await page.route(issuer+'/**',r=>r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:r.request().url().includes('/ui@')?'window.__internal_ClerkUICtor=function(){};':"window.Clerk={session:null,async load(){},addListener(cb){this.cb=cb},mountSignIn(el){const b=document.createElement('button');b.textContent='Fixture sign in';b.onclick=()=>{this.session={id:'sess_test',getToken:async()=> 'fixture'};this.cb()};el.append(b)},unmountSignIn(el){el.replaceChildren()},mountUserButton(el){el.textContent='Fixture user'},unmountUserButton(el){el.replaceChildren()},async signOut(){this.session=null;this.cb()}};"}));
 let provisioned=false,paid=false,billingEnabled=false,billingRequests=0;const history=[];await page.route(/\/api\/accounts(?:\/.*)?$/,r=>{
  assert.equal(r.request().headers().authorization,'Bearer fixture');
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/provision'))provisioned=true;
  if(path.endsWith('/test-checkout')){
   if(r.request().method()==='POST'){billingRequests++;return r.fulfill({json:{mode:'test',url:'https://malicious.example.invalid/c/pay/test'}})}
   return r.fulfill({json:{mode:'test',enabled:billingEnabled,canCheckout:billingEnabled&&!paid,status:paid?'paid':'not_started',purchase:paid?{amount:14900,currency:'cad',createdAt:1765000000,status:'paid'}:null}});
  }
  if(path.endsWith('/assurance-snapshots')){
   if(!paid)return r.fulfill({status:403,json:{error:'entitlement_required'}});
   if(r.request().method()==='POST'){const body=r.request().postDataJSON();assert.equal(body.projectCode,'AI-PILOT-01');assert.equal(body.controls.A01,'documented');assert.equal(Object.keys(body.controls).length,10);history.unshift({id:'fixture-'+history.length,project_code:body.projectCode,methodology:'EL-TRACK-1',controls:body.controls,score:history.length?50:12,gaps:9,critical_gaps:5,recommendation:'HOLD',created_at:1765000000+history.length});return r.fulfill({status:201,json:{snapshot:history[0]}})}
   return r.fulfill({json:{snapshots:history}});
  }
  return r.fulfill({json:path.includes('/access/')?{allowed:paid&&path.endsWith('/assurance-professional')}:{accounts:provisioned?[{id:'a0000000-0000-4000-8000-000000000001',role:'owner'}]:[]}});
 });
 await page.reload();await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.getByRole('button',{name:'Create my personal workspace'}).click();
 await page.getByText('Not activated',{exact:true}).first().waitFor();
 assert.equal(await page.getByText('Not activated',{exact:true}).count(),5);
 assert.equal(await page.locator('#billing').isVisible(),true);
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 billingEnabled=true;
 await page.getByRole('button',{name:'Refresh purchase status'}).click();
 await page.getByRole('button',{name:'Open Stripe test checkout'}).click();
 await page.getByText('Invalid checkout destination.',{exact:true}).waitFor();
 assert.equal(billingRequests,1);
 assert.ok(page.url().endsWith('customer.html'));
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('button',{name:'Fixture sign in'}).waitFor();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 assert.equal(await page.locator('#products article').count(),0);
 assert.equal(await page.locator('#decision-register').isVisible(),false);
 paid=true;await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.locator('#decision-register').waitFor({state:'visible'});
 await page.getByText(/Assurance Professional · .*149.*Payment verified/).waitFor();
 assert.equal(await page.locator('#checkout-start').isVisible(),false);
 await page.locator('#project-code').fill('AI-PILOT-01');await page.locator('#control-A01').selectOption('documented');
 await page.getByRole('button',{name:'Save decision snapshot'}).click();
 await page.getByText('Initial recorded snapshot',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Save decision snapshot'}).click();
 await page.getByText('Change from preceding snapshot: +38 percentage points',{exact:true}).waitFor();
 assert.equal(await page.locator('#snapshot-history article').count(),2);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();
 await page.getByRole('button',{name:'Fixture sign in'}).waitFor();
 assert.equal(await page.locator('#decision-register').isVisible(),false);
 assert.equal(await page.locator('#snapshot-history article').count(),0);
 assert.equal(await page.locator('#billing').isVisible(),false);
 assert.equal(await page.locator('#purchase-history').textContent(),'');
 assert.equal(await page.locator('#project-code').inputValue(),'');
 console.log('Customer dashboard: disabled preview, mocked sign-in, provisioning, product access and sign-out passed. No real Clerk tenant tested.');
}).catch(e=>{console.error(e);process.exitCode=1});
