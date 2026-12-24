import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import {generateKeyPair,SignJWT} from 'jose';
import {createWorker} from './worker.mjs';
import {createAcceptanceWorker} from './acceptance-worker.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync(new URL('./migrations/',import.meta.url)).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL('./migrations/'+f,import.meta.url),'utf8'));
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async first(){return db.prepare(this.sql).get(...this.args)||null}async all(){return {results:db.prepare(this.sql).all(...this.args)}}run(){return db.prepare(this.sql).run(...this.args)}}
const binding={prepare:s=>new Statement(s),async batch(list){db.exec('SAVEPOINT batch');try{const res=list.map(s=>s.sql.startsWith('SELECT ')?{results:db.prepare(s.sql).all(...s.args)}:s.run());db.exec('RELEASE batch');return res}catch(e){db.exec('ROLLBACK TO batch; RELEASE batch');throw e}}};
const {privateKey,publicKey}=await generateKeyPair('RS256');
const issuer='https://production-id.example.test',origin='https://production-app.example.test';
const t=Math.floor(Date.now()/1000),jwt=await new SignJWT({sub:'user_pilot',sid:'sess_fixture',iss:issuer,aud:'efficiency-labs-api',azp:origin,iat:t,nbf:t-1,exp:t+90}).setProtectedHeader({alg:'RS256'}).sign(privateKey);
const outsider=await new SignJWT({sub:'user_outside',sid:'sess_other',iss:issuer,aud:'efficiency-labs-api',azp:origin,iat:t,nbf:t-1,exp:t+90}).setProtectedHeader({alg:'RS256'}).sign(privateKey);
const env={DEPLOYMENT_MODE:'production',AUTH_ISSUER:issuer,APP_ORIGIN:origin,AUTH_AUDIENCE:'efficiency-labs-api',CLERK_PUBLISHABLE_KEY:'pk_live_'+btoa('production-id.example.test$'),ACCOUNTS_ENABLED:'true',DB:binding,ACCOUNT_RATE_LIMIT_MODE:'required',ACCOUNT_READ_LIMIT:{async limit(){return {success:true}}},ACCOUNT_WRITE_LIMIT:{async limit(){return {success:true}}},STRIPE_LIVE_ENABLED:'true',STRIPE_LIVE_WEBHOOKS_ENABLED:'true',STRIPE_LIVE_APPROVED_AMOUNT:'14900',STRIPE_LIVE_TAX_POLICY:'approved_fixed_total',STRIPE_LIVE_SECRET_KEY:'sk_live_fixture_only',STRIPE_LIVE_WEBHOOK_SECRET:'whsec_live_fixture_not_real',STRIPE_LIVE_PRICE_PROFESSIONAL:'price_livefixture',STRIPE_LIVE_PRODUCT_PROFESSIONAL:'prod_livefixture'};
let expired=false,sessionCreates=0;
let chargeOverride={},removeOrderMetadata=false;
let calls=0,order=null,account=null,paid=false,refunded=false;
const stripeMock=async(url,opt)=>{
 calls++;assert.equal(new URL(url).origin,'https://api.stripe.com');assert.equal(opt.headers.Authorization,'Bearer sk_live_fixture_only');
 const path=new URL(url).pathname,body=new URLSearchParams(opt.body);
 if(path==='/v1/prices/price_livefixture')return Response.json({id:'price_livefixture',product:'prod_livefixture',livemode:true,active:true,type:'one_time',currency:'cad',unit_amount:14900});
 if(path==='/v1/products/prod_livefixture')return Response.json({id:'prod_livefixture',livemode:true,active:true});
 if(path==='/v1/customers'&&opt.method==='POST'){assert.match(opt.headers['Idempotency-Key'],/^el-live-customer-/);return Response.json({id:'cus_livefixture',livemode:true,metadata:{el_account:account}})}
 if(path==='/v1/customers/cus_livefixture')return Response.json({id:'cus_livefixture',livemode:true,metadata:{el_account:account}});
 if(path==='/v1/checkout/sessions'&&opt.method==='POST'){sessionCreates++;assert.match(opt.headers['Idempotency-Key'],/^el-live-checkout-/);order=body.get('client_reference_id');assert.equal(body.get('line_items[0][price]'),'price_livefixture');return Response.json({id:'cs_live_fixture',livemode:true,customer:'cus_livefixture',client_reference_id:order,metadata:{el_order:order},mode:'payment',currency:'cad',amount_total:14900,status:'open',payment_status:'unpaid',url:'https://checkout.stripe.com/pay/cs_live_fixture'})}
 if(path==='/v1/checkout/sessions/cs_live_fixture')return Response.json({id:'cs_live_fixture',livemode:true,customer:'cus_livefixture',client_reference_id:order,metadata:{el_order:order},mode:'payment',currency:'cad',amount_total:14900,status:paid?'complete':expired?'expired':'open',payment_status:paid?'paid':'unpaid',payment_intent:paid?'pi_livefixture':null});
 if(path==='/v1/checkout/sessions/cs_live_fixture/line_items')return Response.json({has_more:false,data:[{price:{id:'price_livefixture'},quantity:1,amount_total:14900}]});
 if(path==='/v1/payment_intents/pi_livefixture')return Response.json({id:'pi_livefixture',livemode:true,status:'succeeded',customer:'cus_livefixture',currency:'cad',amount_received:14900,metadata:removeOrderMetadata?{}:{el_order:order},latest_charge:{id:'ch_livefixture',captured:true,amount_captured:14900,paid:true,refunded,disputed:false,amount_refunded:refunded?14900:0,payment_intent:'pi_livefixture',
  livemode:true,customer:'cus_livefixture',currency:'cad',amount:14900,receipt_url:'https://pay.stripe.com/receipts/payment/fixture',...chargeOverride}});
 throw Error('Unexpected synthetic provider path');
};
const app=createWorker({keyResolver:publicKey,stripeFetch:stripeMock});
const req=(path,method='GET',environment=env,token=jwt,version)=>app.fetch(new Request(origin+path,{method,
 headers:{authorization:'Bearer '+token,origin,...(version?{'x-offer-version':version}:{})}}),environment);
assert.equal((await req('/api/config')).status,503);assert.equal((await req('/api/accounts/provision','POST')).status,503);
// Exercise the isolation boundary on this empty schema before the pilot fixture.
{
 const edge=await generateKeyPair('RS256');
 const staging=createAcceptanceWorker({accessKeys:edge.publicKey,clerkKeys:publicKey});
 const host='https://efficiency-labs-acceptance.fixture.workers.dev',idp='fixture.clerk.accounts.dev';
 const team='https://fixture.cloudflareaccess.com',aud='a'.repeat(64);
 const settings={APP_ORIGIN:host,DEPLOYMENT_MODE:'staging',ACCEPTANCE_DB:binding,ACCOUNTS_ENABLED:'true',
  AUTH_ISSUER:'https://'+idp,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa(idp+'$'),ACCEPTANCE_ACCESS_ISSUER:team,ACCEPTANCE_ACCESS_AUDIENCE:aud,
  ACCOUNT_READ_LIMIT:env.ACCOUNT_READ_LIMIT,ACCOUNT_WRITE_LIMIT:env.ACCOUNT_WRITE_LIMIT,
  ASSETS:{fetch(r){assert.deepEqual([...r.headers],[]);return new Response('private')}}};
 const sign=(claims,key)=>new SignJWT({iat:t,nbf:t-1,exp:t+60,...claims}).setProtectedHeader({alg:'RS256'}).sign(key);
 const claims={iss:team,aud:[aud],sub:'fixture',type:'app'};
 const access=await sign(claims,edge.privateKey);
 const session=await sign({iss:settings.AUTH_ISSUER,azp:host,aud:env.AUTH_AUDIENCE,sub:'user_fixture',sid:'sess_fixture'},privateKey);
 const visit=(path,assertion,changes={},bearer)=>staging.fetch(new Request(host+path,{headers:{cookie:'CF_Authorization=fixture',
  ...(assertion?{'cf-access-jwt-assertion':assertion}:{}),...(bearer?{authorization:'Bearer '+bearer}:{})}}),{...settings,...changes});
 for(const invalid of [null,await sign(claims,privateKey),await sign({...claims,aud:['other']},edge.privateKey),await sign({...claims,exp:t-1},edge.privateKey)]){
  assert.equal((await visit('/customer.js',invalid)).status,403);
  assert.equal((await visit('/api/accounts',invalid,{},session)).status,403);
 }
 const asset=await visit('/customer.js',access,{},session);
 assert.equal(await asset.text(),'private');assert.equal(asset.headers.get('cache-control'),'private, no-store');
 assert.equal((await visit('/api/config',access)).status,503);
 const fixture=readFileSync(new URL('./acceptance-only.sql',import.meta.url),'utf8');
 db.exec('SAVEPOINT isolated');db.exec(fixture);
 assert.throws(()=>db.prepare("INSERT INTO deployment_boundary VALUES(1,'production',?,?)").run(origin,issuer),/fixture_database_only/);
 assert.equal((await visit('/api/config',access,{DB:binding})).status,503);
 assert.equal((await visit('/api/accounts',access)).status,401);
 assert.equal((await visit('/api/accounts',access,{},session)).status,200);
 assert.equal((await (await visit('/api/health',access,{STRIPE_TEST_ENABLED:'true'})).json()).commerce,'disabled');
 db.exec('ROLLBACK TO isolated; RELEASE isolated');
 db.exec("SAVEPOINT occupied; INSERT INTO accounts(id,created_at) VALUES('occupied',1)");
 assert.throws(()=>db.exec(fixture),/fresh_acceptance_database_required/);
 db.exec('ROLLBACK TO occupied; RELEASE occupied');
}
// Automated acceptance fixture lifecycle with two synthetic identities.
{
 const edge=await generateKeyPair('RS256');
 const acceptance=createAcceptanceWorker({accessKeys:edge.publicKey,clerkKeys:publicKey});
 const host='https://efficiency-labs-acceptance.fixture.workers.dev',team='https://fixture.cloudflareaccess.com',aud='c'.repeat(64),idp='fixture.clerk.accounts.dev';
 const settings={APP_ORIGIN:host,DEPLOYMENT_MODE:'staging',ACCEPTANCE_DB:binding,ACCOUNTS_ENABLED:'true',
  AUTH_ISSUER:'https://'+idp,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa(idp+'$'),ACCEPTANCE_ACCESS_ISSUER:team,ACCEPTANCE_ACCESS_AUDIENCE:aud,
  ACCOUNT_READ_LIMIT:env.ACCOUNT_READ_LIMIT,ACCOUNT_WRITE_LIMIT:env.ACCOUNT_WRITE_LIMIT,
  ASSETS:{fetch(){return new Response('private')}}};
 const access=await new SignJWT({iss:team,aud:[aud],sub:'fixture',type:'app',iat:t,nbf:t-1,exp:t+60}).setProtectedHeader({alg:'RS256'}).sign(edge.privateKey);
 const session=sub=>new SignJWT({iss:settings.AUTH_ISSUER,azp:host,aud:'efficiency-labs-api',sub,sid:'sess_'+sub,iat:t,nbf:t-1,exp:t+90}).setProtectedHeader({alg:'RS256'}).sign(privateKey);
 const one=await session('user_one'),two=await session('user_two');
 const call=(path,token,{method='GET',body}={})=>acceptance.fetch(new Request(host+path,{method,headers:{'cf-access-jwt-assertion':access,authorization:'Bearer '+token,origin:host,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}),settings);
 const provision=async token=>{
  const response=await call('/api/accounts/provision',token,{method:'POST'});
  const body=await response.json().catch(()=>({}));
  assert.equal(response.status,200,JSON.stringify({status:response.status,error:body.error}));
  return body.accounts[0].id;
 };
 const phase=value=>{const row=db.prepare("UPDATE acceptance_fixture SET phase=? WHERE worker='efficiency-labs-acceptance' RETURNING phase").get(value);assert.equal(row.phase,value)};
 db.exec('SAVEPOINT fixture_lifecycle');db.exec(readFileSync(new URL('./acceptance-only.sql',import.meta.url),'utf8'));
 const a=await provision(one);
 assert.equal((await (await call('/api/accounts/'+a+'/access/assurance-professional',one)).json()).allowed,false);
 phase('active');
 assert.equal(db.prepare("SELECT enabled FROM products WHERE sku='assurance-professional'").get().enabled,1);
 assert.equal(db.prepare('SELECT count(*) n FROM membership_entitlements').get().n,1);
 assert.equal((await (await call('/api/accounts/'+a+'/access/assurance-professional',one)).json()).allowed,true);
 const b=await provision(two);
 assert.notEqual(a,b);
 assert.equal((await call('/api/accounts/'+a+'/access/assurance-professional',two)).status,403);
 assert.equal((await call('/api/accounts/'+a+'/members',two)).status,403);
 assert.equal((await call('/api/accounts/'+a+'/workspace-export',two)).status,403);
 assert.equal((await call('/api/accounts/'+a+'/workspace-export',one)).status,200);
 phase('shared');
 assert.equal(db.prepare('SELECT count(*) n FROM membership_entitlements').get().n,2);
 assert.equal((await (await call('/api/accounts/'+a+'/access/assurance-professional',two)).json()).allowed,true);
 assert.equal((await call('/api/accounts/'+a+'/workspace-export',two)).status,403);
 assert.equal((await call('/api/accounts/'+a+'/members',two)).status,403);
 const members=await (await call('/api/accounts/'+a+'/members',one)).json();
 const member=members.members.find(m=>m.role==='member'&&m.status==='active');
 assert.ok(member);
 assert.equal((await call('/api/accounts/'+a+'/members/'+member.id+'/revoke',one,{method:'POST'})).status,200);
 assert.equal((await call('/api/accounts/'+a+'/access/assurance-professional',two)).status,403);
 phase('expired');
 const expired=await (await call('/api/accounts/'+a+'/access/assurance-professional',one)).json();
 assert.equal(expired.allowed,false);assert.equal(expired.historyAvailable,true);
 phase('revoked');
 assert.equal(db.prepare("SELECT enabled FROM products WHERE sku='assurance-professional'").get().enabled,0);
 assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,2);
 assert.equal(db.prepare('SELECT count(*) n FROM membership_entitlements').get().n,0);
 assert.equal((await (await call('/api/accounts/'+a+'/access/assurance-professional',one)).json()).allowed,false);
 db.exec('ROLLBACK TO fixture_lifecycle; RELEASE fixture_lifecycle');
 console.log('Automated acceptance fixture lifecycle passed: two synthetic identities, active grant, cross-workspace isolation, shared membership, owner-only export, member revocation, expiry and revoked shutdown.');
}
db.prepare("INSERT INTO deployment_boundary VALUES(1,'production',?,?)").run(origin,issuer);
assert.equal((await req('/api/config')).status,200);assert.equal((await (await req('/api/config')).json()).mode,'production');
assert.equal((await (await req('/api/health')).json()).commerce,'restricted');
for(const changes of [{AUTH_AUDIENCE:'different-api'},{ACCOUNT_READ_LIMIT:undefined},{ACCOUNT_WRITE_LIMIT:undefined},{ACCOUNT_WRITE_LIMIT:env.ACCOUNT_READ_LIMIT}]){
 const invalid={...env,...changes};
 assert.equal((await req('/api/config','GET',invalid)).status,503);
 assert.equal((await req('/api/accounts','GET',invalid)).status,503);
}
const opsEnv={...env,OPERATIONS_ENABLED:'true',OPERATOR_SUBJECT:'user_pilot'};
assert.equal((await req('/api/operations/summary','GET',opsEnv,outsider)).status,403);
const ops=await (await req('/api/operations/summary','GET',opsEnv)).json();
assert.equal(ops.mode,'production');
assert.deepEqual(ops.controls,{checkout:'on',webhook:'configured'});
const controlsFor=async changes=>(await (await req('/api/operations/summary','GET',{...opsEnv,...changes})).json()).controls;
assert.deepEqual(await controlsFor({STRIPE_LIVE_ENABLED:undefined,STRIPE_LIVE_WEBHOOK_SECRET:undefined}),{checkout:'unknown',webhook:'incomplete'});
// Restricted live keys are accepted, while test keys and restricted test keys stay out of live mode.
assert.deepEqual(await controlsFor({STRIPE_LIVE_SECRET_KEY:'rk_live_fixture'}),{checkout:'on',webhook:'configured'});
assert.deepEqual(await controlsFor({STRIPE_LIVE_SECRET_KEY:'rk_test_fixture'}),{checkout:'on',webhook:'incomplete'});
assert.deepEqual(await controlsFor({STRIPE_LIVE_SECRET_KEY:'sk_test_fixture'}),{checkout:'on',webhook:'incomplete'});
assert.deepEqual(await controlsFor({STRIPE_LIVE_SECRET_KEY:'rk_live_bad!'}),{checkout:'on',webhook:'incomplete'});
assert.equal(ops.summary.pilot_orders,0);
assert.equal(ops.summary.test_orders,undefined);
async function checkOperations(overdue,exceptions){
 const result=await (await req('/api/operations/summary','GET',opsEnv)).json();
 assert.equal(result.summary.overdue_checkouts,overdue);
 assert.equal(result.summary.payment_exceptions,exceptions);
 assert.ok(Object.values(result.summary).every(Number.isSafeInteger));
}
assert.equal((await req('/api/accounts','GET',{...env,DEPLOYMENT_MODE:'staging'})).status,503);
assert.equal((await req('/api/accounts','GET',{...env,STRIPE_TEST_ENABLED:'true'})).status,503);
assert.equal((await req('/api/accounts','GET',{...env,ACCOUNT_RATE_LIMIT_MODE:'disabled'})).status,503);
assert.equal((await req('/api/accounts','GET',{...env,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa('production-id.example.test$')})).status,503);
account=(await (await req('/api/accounts/provision','POST')).json()).accounts[0].id;
const outside=(await (await req('/api/accounts/provision','POST',env,outsider)).json()).accounts[0].id;
const path='/api/accounts/'+account+'/live-checkout';
const receipt=path.replace('live-checkout','live-receipt');
db.exec("UPDATE products SET enabled=1 WHERE sku='assurance-professional'");
assert.throws(()=>db.exec("DELETE FROM deployment_boundary"));
assert.equal((await req(path,'POST')).status,503);
assert.equal((await (await req(path)).json()).canCheckout,false);
env.APPROVED_PILOT_SELLER=JSON.stringify({name:'Fixture Seller',contact:'Fixture support'});
assert.doesNotMatch(await (await req('/api/config')).text(),/Fixture Seller/);
const otherOffer=await (await req('/api/accounts/'+outside+'/live-checkout','GET',env,outsider)).json();
assert.equal(otherOffer.canCheckout,true);
assert.equal(otherOffer.seller.name,'Fixture Seller');
assert.equal((await req('/api/accounts/'+outside+'/live-checkout','POST',env,outsider)).status,412);
const {seller}=await (await req(path)).json();
assert.equal(seller.name,'Fixture Seller');
assert.equal((await (await req(path,'GET',{...env,STRIPE_LIVE_COHORT:'user_not_included'})).json()).canCheckout,true);
// Deliberately incomplete schema or conflicting catalog in the in-memory fixture.
for(const change of ['DROP TRIGGER retention_notice_withdrawn',"UPDATE products SET enabled=1 WHERE sku='auditpilot-pro'"]){
 db.exec('SAVEPOINT unavailable');
 db.exec(change);
 assert.equal((await (await req(path)).json()).canCheckout,false);
 assert.equal((await req(path,'POST',env,jwt,seller.version)).status,403);
 db.exec('ROLLBACK TO unavailable; RELEASE unavailable');
}
assert.equal((await req(path,'POST')).status,412);
const changed={...env,APPROVED_PILOT_SELLER:JSON.stringify({name:'Fixture Seller',contact:'Updated support'})};
assert.equal((await req(path,'POST',changed,jwt,seller.version)).status,412);
assert.equal((await req(path,'POST',{...env,STRIPE_LIVE_ENABLED:'false'})).status,503);
assert.equal((await req(path,'POST',{...env,STRIPE_LIVE_TAX_POLICY:undefined})).status,503);
assert.equal((await req(path,'POST',{...env,STRIPE_LIVE_SECRET_KEY:'sk_test_fixture'})).status,503);
assert.equal((await req(path,'POST',env,outsider)).status,403);
assert.equal((await req(path.replace('live-checkout','test-checkout'),'POST')).status,404);
assert.equal((await req(receipt,'POST')).status,404);
assert.equal(calls,0);
// A reservation can outlive the minimum window for creating its first session.
db.exec('SAVEPOINT unbound');
db.prepare("INSERT INTO checkout_requests(id,account_id,sku,created_at) VALUES ('old',?,'assurance-professional',?)").run(account,t-1801);
db.prepare("INSERT INTO test_checkout_orders(id,account_id,sku,price_id,amount,currency,created_at) VALUES ('old',?,'assurance-professional','price_livefixture',14900,'cad',?)").run(account,t-1801);
const stale=await (await req(path)).json();
assert.equal(stale.status,'review_required');
assert.equal(stale.canCheckout,false);
assert.equal((await req(path,'POST',env,jwt,seller.version)).status,409);
assert.equal(db.prepare('SELECT count(*) n FROM billing_customers').get().n,0);
assert.equal(sessionCreates,0);
db.exec('ROLLBACK TO unbound; RELEASE unbound');
db.exec('SAVEPOINT orphan');
db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment','pi_unmatched','active',?,NULL,?)").run(account,t,t);
assert.equal((await (await req(path)).json()).status,'review_required');
assert.equal((await req(path,'POST',env,jwt,seller.version)).status,409);
assert.equal((await (await req('/api/accounts/'+account+'/access/assurance-professional')).json()).allowed,false);
assert.equal(sessionCreates,0);
db.exec('ROLLBACK TO orphan; RELEASE orphan');
const checkout=await req(path,'POST',env,jwt,seller.version);assert.equal(checkout.status,200);assert.equal((await checkout.json()).mode,'live');
const event=async(id,type='checkout.session.completed',obj={id:'cs_live_fixture'},live=true,environment=env)=>{
 const time=Math.floor(Date.now()/1000),body=JSON.stringify({id,object:'event',type,created:time,livemode:live,data:{object:obj}});
 const sign=createHmac('sha256',env.STRIPE_LIVE_WEBHOOK_SECRET).update(time+'.'+body).digest('hex');
 return app.fetch(new Request(origin+'/api/stripe/live-webhook',{method:'POST',headers:{'stripe-signature':'t='+time+',v1='+sign},body}),environment);
};
assert.equal((await event('evt_wrong_mode','checkout.session.completed',{id:'cs_live_fixture'},false)).status,400);
assert.equal((await event('evt_unpaid')).status,409);
const dispute={id:'dp_livefixture',charge:'ch_livefixture',payment_intent:'pi_livefixture'};
const held=()=>db.prepare('SELECT count(*) n FROM test_payment_holds').get().n;
const access=async()=> (await (await req('/api/accounts/'+account+'/access/assurance-professional')).json()).allowed;
expired=true;
for(const type of ['checkout.session.expired','checkout.session.async_payment_failed','payment_intent.payment_failed','payment_intent.canceled']){
 const response=await event('evt_'+type.replaceAll('.','_'),type,{id:type.startsWith('checkout')?'cs_live_fixture':'pi_livefixture'});
 assert.equal((await response.json()).ignored,true);
 assert.equal(await access(),false);
}
assert.equal((await req(path,'POST',env,jwt,seller.version)).status,409);
assert.equal(sessionCreates,1);
db.exec("SAVEPOINT overdue");
db.prepare("UPDATE test_checkout_orders SET created_at=?").run(t-3600);
await checkOperations(1,0);
db.exec("ROLLBACK TO overdue; RELEASE overdue");
assert.equal(db.prepare('SELECT count(*) n FROM payment_events').get().n,0);
expired=false;
// Matching metadata alone cannot tie a disputed intent to the bound checkout.
assert.equal((await event('evt_wrong_intent','charge.dispute.created',dispute)).status,409);
assert.equal(held(),0);
paid=true;
db.exec("SAVEPOINT before_hold");
const early=await event('evt_early','charge.dispute.created',dispute);
assert.equal((await early.json()).held,true);
assert.equal(held(),1);
await checkOperations(0,0);
assert.equal((await (await event('evt_early','charge.dispute.created',dispute)).json()).duplicate,true);
assert.equal((await event('evt_delayed')).status,200);
assert.equal(await access(),false);
assert.equal(db.prepare('SELECT state FROM entitlements WHERE account_id=?').get(account).state,'revoked');
db.exec("ROLLBACK TO before_hold; RELEASE before_hold");

for(const override of [{captured:false},{amount_captured:14899},{livemode:false},{customer:'cus_other'}]){
 chargeOverride=override;
 assert.equal((await event('evt_paid')).status,409);
 assert.equal(await access(),false);
}
chargeOverride={};
assert.equal((await event('evt_paid')).status,200);
assert.equal((await (await req('/api/accounts/'+account+'/access/assurance-professional')).json()).allowed,true);
assert.equal((await (await event('evt_paid')).json()).duplicate,true);
await checkOperations(0,0);
const paidStatus=await (await req(path)).json();
assert.equal(paidStatus.status,'paid');
assert.equal(paidStatus.seller,undefined);
// Use the real production-mode workspace routes against the synthetic purchase.
const workspace='/api/accounts/'+account;
const reviews=workspace+'/assurance-snapshots',tasks=workspace+'/assurance-actions';
const save=(route,body)=>app.fetch(new Request(origin+route,{method:'POST',body:JSON.stringify(body),
 headers:{authorization:'Bearer '+jwt,origin,'content-type':'application/json'}}),env);
const controls=Object.fromEntries(['A01','A02','A03','A04','A05','A06','O01','O02','O03','O04'].map(k=>[k,'unknown']));
const review=await save(reviews,{projectCode:'Synthetic workspace',controls});
assert.equal(review.status,201);
const snapshotId=(await review.json()).snapshot.id;
const task={snapshotId,controlId:'A01',state:'doing',ownerRole:'Test role',dueDate:'',evidenceRef:'',revision:0};
assert.equal((await save(tasks,task)).status,200);
assert.equal((await (await req(tasks)).json()).actions[0].snapshot_id,snapshotId);
db.exec("SAVEPOINT bad_term; UPDATE entitlements SET valid_until=NULL");
assert.equal(await access(),false);
assert.equal((await req(reviews)).status,403);
assert.equal((await (await req(path)).json()).status,'review_required');
await checkOperations(0,1);
db.exec("ROLLBACK TO bad_term; RELEASE bad_term");
// Keep a matching paid term while moving the complete order into the past.
db.exec(`SAVEPOINT past_term;
 UPDATE test_checkout_orders SET fulfilled_at=1609459200;
 UPDATE entitlements SET valid_from=1609459200,valid_until=1640995200`);
assert.equal(await access(),false);
assert.equal((await (await req(reviews)).json()).snapshots[0].id,snapshotId);
assert.equal((await req(tasks)).status,200);
assert.equal((await save(tasks,{...task,revision:1})).status,403);
assert.equal((await (await req(workspace+'/workspace-export')).json()).improvementActions.length,1);
db.exec('ROLLBACK TO past_term; RELEASE past_term');
assert.equal(paidStatus.canReceipt,true);
assert.doesNotMatch(JSON.stringify(paidStatus),/pay\.stripe\.com/);
const callsBeforeReceipt=calls;
assert.equal((await req(receipt,'POST',env,outsider)).status,403);
assert.equal((await req(receipt.replace('live-receipt','test-receipt'),'POST')).status,404);
assert.equal(calls,callsBeforeReceipt);
const link=await req(receipt,'POST');
assert.equal(link.headers.get('cache-control'),'no-store');
assert.deepEqual(await link.json(),{mode:'live',url:'https://pay.stripe.com/receipts/payment/fixture'});
for(const override of [{customer:'cus_other'},{receipt_url:'https://pay.stripe.com.invalid/receipts/payment/fixture'},{receipt_url:null}]){
 chargeOverride=override;
 const rejected=await req(receipt,'POST');
 assert.equal(rejected.status,override.customer?409:503);
 assert.doesNotMatch(await rejected.text(),/cus_other|https/);
}
chargeOverride={};
// Refund delivery must still revoke access if mutable metadata has been cleared.
removeOrderMetadata=true;
refunded=true;const paused={...env,STRIPE_LIVE_ENABLED:'false',APPROVED_PILOT_SELLER:undefined};
assert.deepEqual(await controlsFor(paused),{checkout:'off',webhook:'configured'});
assert.equal((await req(receipt,'POST',paused)).status,503);
assert.equal((await event('evt_refund','charge.refunded',{id:'ch_livefixture',payment_intent:'pi_livefixture',amount_refunded:14900},true,{...paused,ACCOUNT_READ_LIMIT:undefined})).status,200);
assert.equal((await (await req('/api/accounts/'+account+'/access/assurance-professional','GET',paused)).json()).allowed,false);
await checkOperations(0,0);
db.exec("SAVEPOINT mismatch");
db.exec("UPDATE entitlements SET state='active'");
await checkOperations(0,1);
// The hold, even if a stale grant reads active after recovery, must still deny access.
assert.equal(await access(),false);
for(const route of ['assurance-snapshots','assurance-actions']){
 const target='/api/accounts/'+account+'/'+route;
 assert.equal((await req(target)).status,403);
 assert.equal((await req(target,'POST')).status,403);
}
db.exec("ROLLBACK TO mismatch; RELEASE mismatch");
removeOrderMetadata=false;
refunded=false;assert.equal((await event('evt_late','checkout.session.completed',{id:'cs_live_fixture'},true,paused)).status,200);
assert.equal((await (await req('/api/accounts/'+account+'/access/assurance-professional','GET',paused)).json()).allowed,false);
assert.equal((await req('/api/stripe/test-webhook','POST')).status,404);
console.log('Production pilot synthetic tests: fresh database boundary, mode isolation, open owner checkout without a subject allowlist, fixed total, signed payment, refund while sales paused, duplicate and late-event safety passed. No provider contacted.');

const retained=await (await req('/api/accounts/'+account+'/workspace-export','GET',paused)).json();
assert.equal(retained.workspace,account);
assert.equal(retained.purchases.length,1);
assert.doesNotMatch(JSON.stringify(retained),/pay\.stripe\.com/);
assert.equal(retained.entitlements[0].state,'revoked');
assert.ok(!('testPurchases' in retained));
assert.equal((await req('/api/accounts/'+account+'/workspace-export','GET',paused,outsider)).status,403);
