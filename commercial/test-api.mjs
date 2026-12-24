import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPair,SignJWT} from 'jose';
import {createWorker} from './worker.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');db.exec(readFileSync(new URL('./migrations/0001_foundation.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0002_assurance_snapshots.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0006_project_names.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0007_assurance_actions.sql',import.meta.url),'utf8'));
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Statement(this.sql,args)}
 async first(){return db.prepare(this.sql).get(...this.args)||null}
 async all(){return {results:db.prepare(this.sql).all(...this.args)}}
 run(){return db.prepare(this.sql).run(...this.args)}
}
const binding={prepare:s=>new Statement(s),async batch(list){db.exec('BEGIN');try{const res=list.map(s=>s.sql.startsWith('SELECT ')?{results:db.prepare(s.sql).all(...s.args)}:s.run());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}};
const {privateKey,publicKey}=await generateKeyPair('RS256');
const wrong=await generateKeyPair('RS256');
const env={AUTH_ISSUER:'https://identity.example.test',APP_ORIGIN:'https://app.example.test',AUTH_AUDIENCE:'efficiency-labs-api',ACCOUNTS_ENABLED:'true',DB:binding};
const t=Math.floor(Date.now()/1000);
const token=async (sub='user_alpha',over={},key=privateKey)=>new SignJWT({sub,sid:'sess_fixture',iss:env.AUTH_ISSUER,aud:env.AUTH_AUDIENCE,azp:env.APP_ORIGIN,iat:t,nbf:t-1,exp:t+60,...over}).setProtectedHeader({alg:'RS256',typ:'JWT'}).sign(key);
const app=createWorker({keyResolver:publicKey});
const request=async(path,{jwt,method='GET',origin=env.APP_ORIGIN,environment=env,base=env.APP_ORIGIN,body}={})=>{
 const headers={};if(jwt)headers.authorization='Bearer '+jwt;if(origin!==null)headers.origin=origin;
 if(body!==undefined)headers['content-type']='application/json';
 return app.fetch(new Request(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)}),environment);
};
const a=await token(),b=await token('user_beta');
// An unavailable D1 binding must not leak request data into the operator log.
const captured=[];
const originalError=console.error;
try{
 console.error=(...items)=>captured.push(items);
 const outage={...env,DB:undefined};
 const probe='/api/accounts/private-fixture?ref=customer-fixture';
 assert.equal((await request(probe,{jwt:a,environment:outage})).status,503);
 assert.equal(captured.length,0);
 assert.equal((await request(probe,{jwt:a,method:'POST',body:{note:'private fixture'},environment:{...outage,OPS_LOG_ENABLED:'true'}})).status,503);
 assert.equal(captured.length,1);
 assert.equal(captured[0].length,1);
 const logged=JSON.parse(captured[0][0]);
 assert.ok(Number.isSafeInteger(logged.durationMs)&&logged.durationMs>=0);
 assert.deepEqual(logged,{event:'el_api_failure',group:'account',status:503,durationMs:logged.durationMs});
 assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,OPS_LOG_ENABLED:'true'}})).status,200);
 assert.equal(captured.length,1);
}finally{console.error=originalError}
// Authenticated rate limits use distinct read/write buckets and stable verified identities.
const buckets=()=>{const counts=new Map();return {counts,async limit({key}){assert.match(key,/^[0-9a-f]{64}$/);const n=(counts.get(key)||0)+1;counts.set(key,n);return {success:n<=2}}}};
const reads=buckets(),writes=buckets();
const limited={...env,ACCOUNT_RATE_LIMIT_MODE:'required',ACCOUNT_READ_LIMIT:reads,ACCOUNT_WRITE_LIMIT:writes};
assert.equal((await request('/api/accounts',{environment:limited})).status,401);
assert.equal(reads.counts.size,0);
assert.equal((await request('/api/accounts',{jwt:a,environment:limited})).status,200);
assert.equal((await request('/api/unknown',{jwt:await token('user_alpha',{sid:'sess_rotated'}),environment:limited})).status,404);
const throttled=await request('/api/accounts',{jwt:a,environment:limited});
assert.equal(throttled.status,429);assert.equal(throttled.headers.get('retry-after'),'60');assert.equal(throttled.headers.get('cache-control'),'no-store');
assert.deepEqual(await throttled.json(),{error:'rate_limited'});
assert.equal((await request('/api/accounts',{jwt:b,environment:limited})).status,200);
for(let i=0;i<2;i++)assert.equal((await request('/api/unknown',{jwt:a,method:'POST',environment:limited})).status,404);
assert.equal((await request('/api/accounts/provision',{jwt:a,method:'POST',environment:limited})).status,429);
assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,0);
for(const environment of [{...limited,ACCOUNT_READ_LIMIT:undefined},{...limited,ACCOUNT_RATE_LIMIT_MODE:'typo'},{...limited,ACCOUNT_READ_LIMIT:{async limit(){throw Error('fixture failure')}}},{...limited,ACCOUNT_READ_LIMIT:{async limit(){return {}}}}]){
 assert.equal((await request('/api/accounts',{jwt:a,environment})).status,503);
}
assert.equal((await request('/api/health',{environment:limited})).status,200);
const health=await request('/api/health',{environment:{}});assert.equal(health.status,200);
assert.equal(health.headers.get('cache-control'),'no-store');assert.equal(health.headers.get('x-frame-options'),'DENY');assert.match(health.headers.get('content-security-policy'),/frame-ancestors 'none'/);
const unauth=await request('/api/accounts');assert.equal(unauth.status,401);assert.equal(unauth.headers.get('cache-control'),'no-store');assert.equal(unauth.headers.get('access-control-allow-origin'),null);
assert.deepEqual(await (await request('/api/config',{environment:{}})).json(),{enabled:false});
assert.equal((await request('/api/config',{environment:env})).status,503);
const publishable='pk_test_'+btoa('identity.example.test$');
// Simulate an origin-only edit to the customer-facing staging Worker.
for(const [base,issuer] of [['https://efficiencylabs.ca',env.AUTH_ISSUER],[env.APP_ORIGIN,'https://clerk.efficiencylabs.ca']]){
 const environment={...env,APP_ORIGIN:base,AUTH_ISSUER:issuer,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa(new URL(issuer).host+'$')};
 const jwt=await token('user_fixture',{azp:base,iss:issuer});
 assert.equal((await request('/api/config',{base,origin:base,environment})).status,503);
 assert.equal((await request('/api/accounts/provision',{method:'POST',base,origin:base,environment,jwt})).status,503);
}
const cfg=await request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:publishable}});
assert.deepEqual(await cfg.json(),{enabled:true,issuer:env.AUTH_ISSUER,publishableKey:publishable});
const uiHash='sha384-'+'A'.repeat(64),jsHash='sha384-'+'B'.repeat(64);
const configWithPins=pins=>request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:publishable,...pins}});
for(const pins of [{CLERK_JS_INTEGRITY:jsHash},{CLERK_UI_INTEGRITY:uiHash},{CLERK_UI_INTEGRITY:'',CLERK_JS_INTEGRITY:''},{CLERK_UI_INTEGRITY:uiHash,CLERK_JS_INTEGRITY:jsHash+' '+uiHash}])
 assert.equal((await configWithPins(pins)).status,503);
assert.deepEqual((await (await configWithPins({CLERK_UI_INTEGRITY:uiHash,CLERK_JS_INTEGRITY:jsHash})).json()).integrity,{ui:uiHash,js:jsHash});
assert.equal((await request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa('other.example.test$')}})).status,503);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,ACCOUNTS_ENABLED:'false'}})).status,503);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,AUTH_ISSUER:undefined}})).status,503);
assert.equal((await request('/api/accounts')).status,401);
for(const bad of [await token('user_alpha',{exp:t-100,iat:t-160}),await token('user_alpha',{aud:'other'}),await token('user_alpha',{iss:'https://other.test'}),await token('user_alpha',{azp:'https://other.test'}),await token('user_alpha',{nbf:t+300}),await token('user_alpha',{exp:t+3600}),await token('user_alpha',{act:{sub:'other'}}),await token('user_alpha',{sts:'pending'}),await token('user_alpha',{},wrong.privateKey)]){
 assert.equal((await request('/api/accounts',{jwt:bad})).status,401);
}
assert.equal((await request('/api/accounts',{jwt:a,origin:'https://other.test'})).status,403);
assert.equal((await request('/api/accounts',{jwt:a,base:'https://other.test'})).status,403);
assert.equal((await request('/api/accounts/provision',{jwt:a,method:'POST',origin:null})).status,403);
assert.deepEqual(await (await request('/api/accounts',{jwt:a})).json(),{accounts:[]});
const provision=async jwt=>(await (await request('/api/accounts/provision',{jwt,method:'POST'})).json()).accounts;
const [aa,aa2]=await Promise.all([provision(a),provision(a)]);
assert.equal(aa.length,1);assert.deepEqual(aa,aa2);assert.deepEqual(await provision(a),aa);
const bb=await provision(b);assert.notEqual(aa[0].id,bb[0].id);assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
// Concurrent traffic through the Worker with deterministic, disposable limiter bindings.
{
 const environment={...env,ACCOUNT_RATE_LIMIT_MODE:'required',ACCOUNT_READ_LIMIT:buckets(),ACCOUNT_WRITE_LIMIT:buckets()};
 const burst=async(jwt,expected,method)=>{
  const path=method==='POST'?'/api/accounts/provision':'/api/accounts';
  const responses=await Promise.all(Array.from({length:16},()=>request(path,{jwt,method,environment})));
  assert.equal(responses.filter(r=>r.status===200).length,2);
  for(const response of responses){
   if(response.status===200)assert.deepEqual((await response.json()).accounts,expected);
   else{
    assert.equal(response.status,429);
    assert.equal(response.headers.get('retry-after'),'60');
    assert.deepEqual(await response.json(),{error:'rate_limited'});
   }
  }
 };
 await Promise.all([burst(a,aa,'GET'),burst(b,bb,'GET'),burst(a,aa,'POST'),burst(b,bb,'POST')]);
 // Simulate a new read window only. Writes must remain blocked.
 environment.ACCOUNT_READ_LIMIT.counts.clear();
 for(const [jwt,expected] of [[a,aa],[b,bb]]){
  const recovered=await request('/api/accounts',{jwt,environment});
  assert.equal(recovered.status,200);
  assert.deepEqual((await recovered.json()).accounts,expected);
  assert.equal((await request('/api/accounts/provision',{jwt,method:'POST',environment})).status,429);
 }
 assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
}

const path='/api/accounts/'+aa[0].id+'/access/auditpilot-pro';
assert.equal((await request(path,{jwt:b})).status,403);
assert.equal((await request(path.replace('auditpilot-pro','bad-sku'),{jwt:a})).status,404);
assert.equal((await (await request(path,{jwt:a})).json()).allowed,false);
db.prepare("INSERT INTO entitlements VALUES (?,'auditpilot-pro','subscription','sub_fixture','active',?,?,?)").run(aa[0].id,t-5,t+300,t);
assert.equal((await (await request(path,{jwt:a})).json()).allowed,false);
db.exec("UPDATE products SET enabled=1 WHERE sku='auditpilot-pro'");
assert.equal((await (await request(path,{jwt:a})).json()).allowed,true);


const snapshots='/api/accounts/'+aa[0].id+'/assurance-snapshots';
const controls=Object.fromEntries(['A01','A02','A03','A04','A05','A06','O01','O02','O03','O04'].map(id=>[id,'documented']));
const input={projectCode:'Customer service AI pilot – phase 1',controls};
assert.equal((await request(snapshots,{jwt:a})).status,403);
assert.equal((await request(snapshots,{jwt:b})).status,403);
db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment','pi_assurance','active',?,NULL,?)").run(aa[0].id,t-5,t);
assert.equal((await request(snapshots,{jwt:a})).status,403);
db.exec("UPDATE products SET enabled=1 WHERE sku='assurance-professional'");
assert.deepEqual(await (await request(snapshots,{jwt:a})).json(),{snapshots:[]});
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,score:100}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'   '}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,controls:{...controls,A01:'certified'}}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'X'.repeat(5000)}})).status,413);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'X'.repeat(81)}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'test\nname'}})).status,400);
assert.equal((await request(snapshots,{jwt:b,method:'POST',body:input})).status,403);
const first=await request(snapshots,{jwt:a,method:'POST',body:{...input,controls:{...controls,A01:'unknown'}}});
assert.equal(first.status,201);const f=(await first.json()).snapshot;assert.equal(f.project_code,input.projectCode);assert.equal(f.recommendation,'HOLD');assert.equal(f.critical_gaps,1);assert.equal(f.score,88);

const actionPath='/api/accounts/'+aa[0].id+'/assurance-actions';
const actionBody={snapshotId:f.id,controlId:'A01',state:'doing',ownerRole:'Security lead',dueDate:'2027-01-15',evidenceRef:'',revision:0};
const act=async(body,jwt=a,path=actionPath)=>request(path,{jwt,method:'POST',body});
assert.equal((await request(actionPath,{jwt:b})).status,403);
assert.equal((await act(actionBody,b)).status,403);
assert.equal((await act({...actionBody,state:'done'})).status,400);
assert.equal((await act({...actionBody,dueDate:'2027-02-30'})).status,400);
assert.equal((await act({...actionBody,ownerRole:'X'.repeat(81)})).status,400);
assert.equal((await act({...actionBody,controlId:'A02'})).status,409);
const added=await act(actionBody);assert.equal(added.status,200);const action=(await added.json()).action;assert.equal(action.revision,1);
assert.equal((await act(actionBody)).status,409);
const updated=await act({...actionBody,revision:1,state:'done',evidenceRef:'TEST-ACCESS-01'});assert.equal(updated.status,200);assert.equal((await updated.json()).action.revision,2);
assert.equal((await act({...actionBody,revision:1})).status,409);
assert.equal((await (await request(actionPath,{jwt:a})).json()).actions[0].evidence_ref,'TEST-ACCESS-01');
assert.equal(db.prepare('SELECT score FROM assurance_snapshots WHERE id=?').get(f.id).score,88);

const second=await request(snapshots,{jwt:a,method:'POST',body:input});assert.equal(second.status,201);
const history=(await (await request(snapshots,{jwt:a})).json()).snapshots;assert.equal(history.length,2);assert.equal(history[0].score,100);assert.equal(history[0].recommendation,'READY FOR EVIDENCE REVIEW');assert.equal(history[1].id,f.id);
assert.equal((await act({...actionBody,revision:2})).status,409);
assert.equal((await request(snapshots,{jwt:b})).status,403);
db.prepare("UPDATE entitlements SET valid_until=? WHERE source_id='pi_assurance'").run(t);
assert.deepEqual((await (await request(snapshots,{jwt:a})).json()).snapshots,history);
assert.equal((await request(actionPath,{jwt:a})).status,200);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:input})).status,403);
assert.equal((await act({...actionBody,revision:2})).status,403);
assert.equal((await request(snapshots,{jwt:b})).status,403);
db.exec("UPDATE entitlements SET state='revoked' WHERE source_id='pi_assurance'");
assert.equal((await request(snapshots,{jwt:a})).status,403);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:input})).status,403);
assert.equal((await request(actionPath,{jwt:a})).status,403);assert.equal((await act({...actionBody,revision:2})).status,403);
db.exec("UPDATE entitlements SET state='active' WHERE source_id='pi_assurance'");
console.log('Protected decision snapshot tests passed: fail closed, validation, server calculation, history, account isolation and revocation.');

const memberPath='/api/accounts/'+aa[0].id+'/members';
const betaIdentity=db.prepare("SELECT id FROM identities WHERE subject='user_beta'").get().id;
const alphaIdentity=db.prepare("SELECT id FROM identities WHERE subject='user_alpha'").get().id;
const revokePath=memberPath+'/'+betaIdentity+'/revoke';
// Owner of B is not an administrator of A.
assert.equal((await request(memberPath,{jwt:b})).status,403);
assert.equal((await request(revokePath,{jwt:b,method:'POST'})).status,403);
assert.equal((await request(memberPath+'/'+alphaIdentity+'/revoke',{jwt:a,method:'POST'})).status,404);
// Fixture adds a member; no public invitation or role-grant endpoint exists.
db.prepare("INSERT INTO memberships(account_id,identity_id,role) VALUES (?,?,'member')").run(aa[0].id,betaIdentity);
assert.equal((await request(memberPath,{jwt:b})).status,403);
assert.equal((await request(revokePath,{jwt:b,method:'POST'})).status,403);
const listed=await (await request(memberPath,{jwt:a})).json();
assert.equal(listed.members.length,2);
assert.ok(listed.members.every(m=>Object.keys(m).sort().join(',')==='id,role,status'));
assert.equal((await request(revokePath,{jwt:a,method:'POST',origin:'https://other.test'})).status,403);
assert.equal((await request(revokePath,{jwt:a,method:'POST'})).status,200);
assert.equal((await request(revokePath,{jwt:a,method:'POST'})).status,404);
assert.equal(db.prepare("SELECT status FROM memberships WHERE account_id=? AND identity_id=?").get(aa[0].id,betaIdentity).status,'revoked');
assert.equal(db.prepare("SELECT status FROM memberships WHERE account_id=? AND identity_id=?").get(bb[0].id,betaIdentity).status,'active');
assert.equal((await request(path,{jwt:b})).status,403);
assert.equal((await request('/api/accounts/'+bb[0].id+'/members',{jwt:b})).status,200);
console.log('Owner-only membership tests: cross-account denial, member denial, owner protection, origin check, revocation and isolation passed.');

db.prepare("UPDATE memberships SET status='revoked' WHERE account_id=?").run(aa[0].id);
assert.equal((await request(path,{jwt:a})).status,403);
assert.deepEqual(await provision(a),[]);
assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
assert.equal((await request('/api/unknown',{jwt:a})).status,404);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,DB:null}})).status,503);
assert.equal((await request('/api/accounts',{jwt:b})).headers.get('cache-control'),'no-store');
console.log('JWT signature, issuer, audience, origin, expiration, provisioning, cross-account isolation, entitlement and fail-closed API tests passed (local SQLite adapter; not a real Clerk or D1 test).');


db.exec(readFileSync(new URL('./migrations/0003_test_checkout.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0004_test_payment_holds.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0005_privacy_requests.sql',import.meta.url),'utf8'));
const {hostedCheckoutURL}=await import('./test-checkout.mjs');
assert.equal(hostedCheckoutURL('https://checkout.stripe.com/pay/cs_test_fixture#opaque'),'https://checkout.stripe.com/pay/cs_test_fixture#opaque');
assert.equal(hostedCheckoutURL('https://checkout.stripe.com/c/pay/cs_test_fixture'),'https://checkout.stripe.com/c/pay/cs_test_fixture');
for(const value of ['https://checkout.stripe.com.evil.invalid/pay','https://evil.invalid/','http://checkout.stripe.com/pay','https://evil@checkout.stripe.com/pay','https://checkout.stripe.com:444/pay'])assert.throws(()=>hostedCheckoutURL(value),e=>e.code==='checkout_url_origin');
assert.throws(()=>hostedCheckoutURL(null),e=>e.code==='checkout_url_missing');
assert.throws(()=>hostedCheckoutURL('not a URL'),e=>e.code==='checkout_url_invalid');
const checkoutEnv={...env,STRIPE_TEST_ENABLED:'true',STRIPE_TEST_SUBJECT:'user_beta',STRIPE_TEST_SECRET_KEY:'sk_test_fixture_only',STRIPE_TEST_PRICE_PROFESSIONAL:'price_fixture',STRIPE_TEST_PRODUCT_PROFESSIONAL:'prod_fixture',STRIPE_TEST_PORTAL_CONFIGURATION:'bpc_fixture',STRIPE_TEST_WEBHOOK_SECRET:'whsec_fixture_not_real'};
let allowPortalChanges=false,invalidHostedOrigin=false,mockPaid=false,wrongCustomer=false,wrongAmount=false,wrongPrice=false,refunded=false,failOnce=false,createdSession=null,customerCreates=0,sessionCreates=0;
const stripeMock=async(url,options)=>{
 const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com');assert.equal(options.headers.Authorization,'Bearer sk_test_fixture_only');assert.equal(options.redirect,'manual');
 const path=u.pathname,body=new URLSearchParams(options.body);
 if(path==='/v1/billing_portal/configurations/bpc_fixture')return Response.json({id:'bpc_fixture',livemode:false,active:true,login_page:{enabled:false},features:{invoice_history:{enabled:true},customer_update:{enabled:false},payment_method_update:{enabled:allowPortalChanges},subscription_update:{enabled:false},subscription_cancel:{enabled:false}}});
 if(path==='/v1/billing_portal/sessions')return Response.json({id:'bps_fixture',livemode:false,customer:body.get('customer'),configuration:body.get('configuration'),return_url:body.get('return_url'),url:'https://billing.stripe.com/p/session?secret=test_fixture'});
 if(path==='/v1/prices/price_fixture')return Response.json({id:'price_fixture',product:'prod_fixture',livemode:false,active:true,type:'one_time',currency:'cad',unit_amount:14900});
 if(path==='/v1/products/prod_fixture')return Response.json({id:'prod_fixture',livemode:false,active:true});
 if(path==='/v1/customers'&&options.method==='POST'){
  customerCreates++;assert.match(options.headers['Idempotency-Key'],/^el-test-customer-/);
  return Response.json({id:'cus_fixture',livemode:false,metadata:{el_account:body.get('metadata[el_account]')}});
 }
 if(path==='/v1/customers/cus_fixture')return Response.json({id:'cus_fixture',livemode:false,metadata:{el_account:bb[0].id}});
 if(path==='/v1/checkout/sessions'&&options.method==='POST'){
  sessionCreates++;assert.match(options.headers['Idempotency-Key'],/^el-test-checkout-/);assert.equal(body.get('line_items[0][price]'),'price_fixture');assert.equal(body.get('customer'),'cus_fixture');
  assert.equal(body.get('success_url'),env.APP_ORIGIN+'/customer.html');
  createdSession={id:'cs_test_fixture',livemode:false,customer:'cus_fixture',client_reference_id:body.get('client_reference_id'),metadata:{el_order:body.get('metadata[el_order]')},mode:'payment',currency:'cad',amount_total:14900,status:'open',payment_status:'unpaid',url:invalidHostedOrigin?'https://untrusted.invalid/pay':'https://checkout.stripe.com/pay/cs_test_fixture'};
  if(failOnce){failOnce=false;return new Response('',{status:500})}
  return Response.json(createdSession);
 }
 if(path==='/v1/checkout/sessions/cs_test_fixture')return Response.json({...createdSession,url:invalidHostedOrigin?'https://untrusted.invalid/pay':'https://checkout.stripe.com/pay/cs_test_fixture',customer:wrongCustomer?'cus_other':'cus_fixture',amount_total:wrongAmount?100:14900,status:mockPaid?'complete':'open',payment_status:mockPaid?'paid':'unpaid',payment_intent:mockPaid?'pi_fixture':null});
 if(path==='/v1/checkout/sessions/cs_test_fixture/line_items')return Response.json({has_more:false,data:[{price:{id:wrongPrice?'price_other':'price_fixture'},quantity:1,amount_total:14900}]});
 if(path==='/v1/payment_intents/pi_fixture')return Response.json({id:'pi_fixture',livemode:false,status:'succeeded',customer:'cus_fixture',currency:'cad',amount_received:14900,metadata:{el_order:createdSession.client_reference_id},latest_charge:{id:'ch_fixture',livemode:false,customer:'cus_fixture',amount:14900,currency:'cad',captured:true,amount_captured:14900,paid:true,refunded,disputed:false,amount_refunded:refunded?14900:0,payment_intent:'pi_fixture'}});
 throw Error('Unexpected Stripe path '+path);
};
const paymentApp=createWorker({keyResolver:publicKey,stripeFetch:stripeMock});
const paypath='/api/accounts/'+bb[0].id+'/test-checkout';
const pay=async(jwt=b,environment=checkoutEnv,origin=env.APP_ORIGIN)=>paymentApp.fetch(new Request(env.APP_ORIGIN+paypath,{method:'POST',headers:{authorization:'Bearer '+jwt,origin}}),environment);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_ENABLED:'false'})).status,503);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_SECRET_KEY:'sk_live_fixture'})).status,503);
assert.equal((await pay(a)).status,403);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_SUBJECT:undefined})).status,403);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_SUBJECT:'user_alpha'})).status,403);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_PRODUCT_PROFESSIONAL:'prod_wrong'})).status,503);
assert.equal((await pay(b,{...checkoutEnv,STRIPE_TEST_PRODUCT_PROFESSIONAL:undefined})).status,503);
assert.equal((await pay(b,checkoutEnv,'https://wrong.test')).status,403);

// Failure classification must not disclose upstream response contents or write orders.
for(const [status,kind] of [[301,'redirect'],[302,'redirect'],[303,'redirect'],[307,'redirect'],[308,'redirect'],[400,'bad_request'],[401,'authentication'],[403,'permission'],[404,'not_found'],[429,'rate_limit'],[500,'upstream']]){
 let calls=0;
 const failureApp=createWorker({keyResolver:publicKey,stripeFetch:async(url,options)=>{calls++;assert.equal(new URL(url).origin,'https://api.stripe.com');assert.equal(options.redirect,'manual');return new Response('private fixture diagnostic',{status,headers:{Location:'https://untrusted.invalid/'}})}});
 const r=await failureApp.fetch(new Request(env.APP_ORIGIN+paypath,{method:'POST',headers:{authorization:'Bearer '+b,origin:env.APP_ORIGIN}}),checkoutEnv);
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'stripe_price_'+kind});assert.equal(calls,1);
}
for(const [error,kind] of [[new TypeError('private fixture'),'network'],[new DOMException('private fixture','TimeoutError'),'timeout']]){
 const failureApp=createWorker({keyResolver:publicKey,stripeFetch:async()=>{throw error}});
 const r=await failureApp.fetch(new Request(env.APP_ORIGIN+paypath,{method:'POST',headers:{authorization:'Bearer '+b,origin:env.APP_ORIGIN}}),checkoutEnv);
 assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'stripe_price_'+kind});
}
assert.equal(db.prepare('SELECT count(*) AS n FROM test_checkout_orders').get().n,0);

// Existing API fixture enabled the Professional SKU but only account A has it.
invalidHostedOrigin=true;
const rejectedURL=await pay();assert.equal(rejectedURL.status,503);assert.deepEqual(await rejectedURL.json(),{error:'checkout_url_origin'});
assert.equal(db.prepare("SELECT stripe_session_id FROM test_checkout_orders").get().stripe_session_id,'cs_test_fixture');
invalidHostedOrigin=false;
// A cancelled return can still reuse a bound open session in its last 30 minutes.
db.prepare("UPDATE test_checkout_orders SET created_at=?").run(t-1801);
assert.equal((await pay()).status,200);
const retry=await pay();assert.equal(retry.status,200);assert.equal((await retry.json()).url,'https://checkout.stripe.com/pay/cs_test_fixture');
assert.equal(customerCreates,1);assert.equal(sessionCreates,1);
assert.equal(db.prepare('SELECT count(*) AS n FROM test_checkout_orders').get().n,1);
const notification=async(id,over={},secret=checkoutEnv.STRIPE_TEST_WEBHOOK_SECRET)=>{
 const time=Math.floor(Date.now()/1000);
 const body=JSON.stringify({id,object:'event',type:'checkout.session.completed',created:time,livemode:false,data:{object:{id:'cs_test_fixture'}},...over});
 const sig=createHmac('sha256',secret).update(time+'.'+body).digest('hex');
 return paymentApp.fetch(new Request(env.APP_ORIGIN+'/api/stripe/test-webhook',{method:'POST',headers:{'stripe-signature':'t='+time+',v1='+sig},body}),checkoutEnv);
};
const grants=()=>db.prepare("SELECT count(*) AS n FROM entitlements WHERE source_id='pi_fixture'").get().n;
assert.equal((await notification('evt_wrong_sig',{},'whsec_wrong_fixture')).status,400);
assert.equal((await notification('evt_unpaid')).status,409);assert.equal(grants(),0);
mockPaid=true;wrongCustomer=true;assert.equal((await notification('evt_wrong_customer')).status,409);wrongCustomer=false;
wrongAmount=true;assert.equal((await notification('evt_wrong_amount')).status,409);wrongAmount=false;
wrongPrice=true;assert.equal((await notification('evt_wrong_price')).status,409);wrongPrice=false;
refunded=true;assert.equal((await notification('evt_refunded')).status,409);refunded=false;
assert.equal(grants(),0);
assert.equal((await notification('evt_good')).status,200);assert.equal(grants(),1);
assert.equal(db.prepare("SELECT account_id FROM entitlements WHERE source_id='pi_fixture'").get().account_id,bb[0].id);
assert.equal((await (await notification('evt_good')).json()).duplicate,true);
assert.equal((await notification('evt_repeat_different_id')).status,200);assert.equal(grants(),1);
const term=db.prepare("SELECT valid_from,valid_until FROM entitlements WHERE source_id='pi_fixture'").get();
const paidAccess=paypath.replace('/test-checkout','/access/assurance-professional');
const currentGrant=await (await request(paidAccess,{jwt:b})).json();
assert.equal(currentGrant.allowed,true);
assert.equal(currentGrant.validUntil,term.valid_until);
assert.ok(currentGrant.serverTime<currentGrant.validUntil);
assert.equal((await request(paidAccess,{jwt:a})).status,403);
const anniversary=new Date(term.valid_from*1000);
anniversary.setUTCFullYear(anniversary.getUTCFullYear()+1);
assert.equal(term.valid_until,anniversary.getTime()/1000);
assert.equal((await notification('evt_delayed_replay',{created:term.valid_from+120})).status,200);
assert.deepEqual(db.prepare("SELECT valid_from,valid_until FROM entitlements WHERE source_id='pi_fixture'").get(),term);
db.exec("UPDATE entitlements SET state='revoked' WHERE source_id='pi_fixture'");
assert.equal('validUntil' in await (await request(paidAccess,{jwt:b})).json(),false);
assert.equal((await notification('evt_late')).status,200);
assert.equal(db.prepare("SELECT state FROM entitlements WHERE source_id='pi_fixture'").get().state,'revoked');
assert.throws(()=>db.exec("UPDATE test_checkout_orders SET payment_intent_id='pi_other'"));
assert.equal(db.prepare("SELECT count(*) AS n FROM payment_events WHERE event_id='evt_good'").get().n,1);
console.log('Test checkout and fulfillment: disabled mode, owner isolation, fixed price, retries, signed payment verification, event deduplication and non-reactivation passed.');


const billing=async(jwt=b,environment=checkoutEnv)=>paymentApp.fetch(new Request(env.APP_ORIGIN+paypath,{headers:{authorization:'Bearer '+jwt,origin:env.APP_ORIGIN}}),environment);
assert.equal((await billing(a)).status,403);
assert.equal((await (await billing()).json()).status,'review_required');
// Reproduce a refund event after prior fulfillment; duplicate and late completion cannot restore.
db.exec("UPDATE entitlements SET state='active' WHERE source_id='pi_fixture'");
refunded=true;
const refundData={type:'charge.refunded',data:{object:{id:'ch_fixture',payment_intent:'pi_fixture',amount_refunded:14900}}};
assert.equal((await notification('evt_refund',refundData)).status,200);
assert.equal(db.prepare("SELECT state FROM entitlements WHERE source_id='pi_fixture'").get().state,'revoked');
assert.equal((await (await notification('evt_refund',refundData)).json()).duplicate,true);
assert.equal((await (await billing()).json()).purchase.status,'review_required');
assert.equal((await pay()).status,409);
refunded=false;
assert.equal((await notification('evt_after_hold')).status,200);
assert.equal(db.prepare("SELECT state FROM entitlements WHERE source_id='pi_fixture'").get().state,'revoked');
const disputeData={type:'charge.dispute.created',data:{object:{id:'dp_fixture',charge:'ch_fixture',payment_intent:'pi_fixture'}}};
assert.equal((await notification('evt_dispute',disputeData)).status,200);
assert.equal(db.prepare('SELECT count(*) AS n FROM test_payment_holds').get().n,1);
assert.equal(db.prepare('SELECT reason FROM test_payment_holds').get().reason,'dispute');
refunded=true;
assert.equal((await notification('evt_refund_after_dispute',refundData)).status,200);
assert.equal(db.prepare('SELECT reason FROM test_payment_holds').get().reason,'dispute');
refunded=false;
assert.equal((await notification('evt_bad_dispute',{...disputeData,data:{object:{...disputeData.data.object,charge:'ch_other'}}})).status,409);
// Risk hold before completion: remove only fixture fulfillment and leave hold.
db.exec("DELETE FROM entitlements WHERE source_id='pi_fixture'");
assert.equal((await notification('evt_completion_after_hold')).status,200);
assert.equal(db.prepare("SELECT state FROM entitlements WHERE source_id='pi_fixture'").get().state,'revoked');
assert.equal((await (await billing(b,{...checkoutEnv,STRIPE_TEST_ENABLED:'false'})).json()).canCheckout,false);
console.log('Refund/dispute holds, late completion safety and owner-only purchase history passed.');

const base='/api/accounts/'+bb[0].id;
const portalRequest=async(jwt=b,environment=checkoutEnv)=>paymentApp.fetch(new Request(env.APP_ORIGIN+base+'/test-portal',{method:'POST',headers:{authorization:'Bearer '+jwt,origin:env.APP_ORIGIN}}),environment);
assert.equal((await portalRequest(a)).status,403);
assert.equal((await portalRequest(b,{...checkoutEnv,STRIPE_TEST_PORTAL_CONFIGURATION:undefined})).status,503);
allowPortalChanges=true;
assert.equal((await (await portalRequest()).json()).error,'portal_configuration_unsafe');
allowPortalChanges=false;
const portalResponse=await portalRequest();assert.equal(portalResponse.status,200);assert.equal(new URL((await portalResponse.json()).url).origin,'https://billing.stripe.com');
const exportResponse=await request(base+'/workspace-export',{jwt:b});assert.equal(exportResponse.status,200);
const exported=await exportResponse.json();assert.equal(exported.workspace,bb[0].id);assert.equal(exported.testPurchases.length,1);assert.equal(exported.snapshots.length,0);assert.deepEqual(exported.improvementActions,[]);assert.ok(!JSON.stringify(exported).includes('cus_fixture'));
assert.equal((await request(base+'/workspace-export',{jwt:a})).status,403);
assert.equal((await request(base+'/deletion-request',{jwt:b,method:'POST',body:{confirm:'wrong'}})).status,400);
assert.equal((await request(base+'/deletion-request',{jwt:a,method:'POST',body:{confirm:'REQUEST DELETION'}})).status,403);
const deletion=async()=>request(base+'/deletion-request',{jwt:b,method:'POST',body:{confirm:'REQUEST DELETION'}});
const d1=await deletion();assert.equal(d1.status,202);const d2=await deletion();assert.equal(d2.status,202);assert.equal((await d1.json()).request.id,(await d2.json()).request.id);
assert.equal(db.prepare('SELECT count(*) AS n FROM privacy_requests').get().n,1);
assert.equal(db.prepare('SELECT status FROM accounts WHERE id=?').get(bb[0].id).status,'active');
assert.equal((await request('/api/operations/summary',{jwt:b})).status,403);
assert.equal((await request('/api/operations/summary',{jwt:b,environment:{...env,OPERATIONS_ENABLED:'true',OPERATOR_SUBJECT:'user_alpha'}})).status,403);
const op=await request('/api/operations/summary',{jwt:a,environment:{...env,OPERATIONS_ENABLED:'true',OPERATOR_SUBJECT:'user_alpha'}});
assert.equal(op.status,200);assert.equal((await op.json()).summary.deletion_requests,1);
console.log('Test billing portal, account export, idempotent deletion requests and deny-by-default aggregate operator controls passed.');

// Exercise recovery only against the populated synthetic in-memory fixture.
const migrations=new URL('./migrations/',import.meta.url);
for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')&&f>='0008').sort())
 db.exec(readFileSync(new URL(file,migrations),'utf8'));
db.prepare('INSERT INTO retention_activity SELECT id,created_at FROM accounts WHERE id=?').run(bb[0].id);
db.prepare('INSERT INTO retention_review_evidence(account_id,invalid_through) VALUES (?,?)').run(bb[0].id,123);
const {recoveryExercise}=await import('./recovery-exercise.mjs');
await recoveryExercise(db);

// Exports must be complete even beyond the previous 1000-row entitlement limit.
const insertGrant=db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment',?,'revoked',1,2,2)");
for(let i=0;i<1001;i++)insertGrant.run(bb[0].id,'export_fixture_'+i);
const large=await (await request(base+'/workspace-export',{jwt:b})).json();
assert.equal(large.entitlements.length,exported.entitlements.length+1001);
assert.ok(!JSON.stringify(large).includes('export_fixture_'));
const incomplete={...binding,async batch(list){
 const result=await binding.batch(list);
 result[2].results.pop();
 return result;
}};
const truncated=await request(base+'/workspace-export',{jwt:b,environment:{...env,DB:incomplete}});
assert.equal(truncated.status,503);
assert.deepEqual(await truncated.json(),{error:'export_incomplete'});
