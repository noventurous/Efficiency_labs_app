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
 let provisioned=false;await page.route(/\/api\/accounts(?:\/.*)?$/,r=>{
  assert.equal(r.request().headers().authorization,'Bearer fixture');
  const path=new URL(r.request().url()).pathname;
  if(path.endsWith('/provision'))provisioned=true;
  return r.fulfill({json:path.includes('/access/')?{allowed:false}:{accounts:provisioned?[{id:'a0000000-0000-4000-8000-000000000001',role:'owner'}]:[]}});
 });
 await page.reload();await page.getByRole('button',{name:'Fixture sign in'}).click();
 await page.getByRole('button',{name:'Create my personal workspace'}).click();
 await page.getByText('Not activated',{exact:true}).first().waitFor();
 assert.equal(await page.getByText('Not activated',{exact:true}).count(),5);
 await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('button',{name:'Fixture sign in'}).waitFor();
 assert.equal(await page.locator('#workspace').isVisible(),false);
 assert.equal(await page.locator('#products article').count(),0);
 console.log('Customer dashboard: disabled preview, mocked sign-in, provisioning, product access and sign-out passed. No real Clerk tenant tested.');
}).catch(e=>{console.error(e);process.exitCode=1});
