import {HttpError,authConfig} from './identity.mjs';
import {verifyStripeEvent} from './stripe-signature.mjs';
const SKU='assurance-professional',AMOUNT=14900,CURRENCY='cad';
const now=()=>Math.floor(Date.now()/1000);
const identifier=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]{5,200}$/.test(value);
function configuration(env){
 if(env.STRIPE_TEST_ENABLED!=='true')throw new HttpError(503,'test_checkout_disabled');
 if(!identifier(env.STRIPE_TEST_SECRET_KEY,'sk_test_')||typeof env.STRIPE_TEST_WEBHOOK_SECRET!=='string'||!env.STRIPE_TEST_WEBHOOK_SECRET.startsWith('whsec_')||!identifier(env.STRIPE_TEST_PRICE_PROFESSIONAL,'price_'))throw new HttpError(503,'stripe_not_configured');
 return {key:env.STRIPE_TEST_SECRET_KEY,price:env.STRIPE_TEST_PRICE_PROFESSIONAL,origin:authConfig(env).origin};
}
async function stripe(cfg,fetcher,path,fields,key){
 const headers={Authorization:'Bearer '+cfg.key,'Stripe-Version':'2026-11-18.endive'};
 if(fields){headers['Content-Type']='application/x-www-form-urlencoded';headers['Idempotency-Key']=key}
 let res;
 try{res=await fetcher('https://api.stripe.com/v1/'+path,{method:fields?'POST':'GET',headers,body:fields?new URLSearchParams(fields):undefined,redirect:'error',signal:AbortSignal.timeout(10000)})}catch{throw new HttpError(503,'stripe_unavailable')}
 if(!res.ok)throw new HttpError(503,'stripe_unavailable');
 const value=await res.json();
 if(value.livemode===true)throw new HttpError(503,'stripe_mode_mismatch');
 return value;
}
const ownerSql="EXISTS(SELECT 1 FROM memberships m JOIN identities i ON i.id=m.identity_id JOIN accounts a ON a.id=m.account_id WHERE m.account_id=? AND m.role='owner' AND m.status='active' AND a.status='active' AND i.issuer=? AND i.subject=?)";
export async function createTestCheckout(store,principal,account,env,fetcher=fetch){
 const cfg=configuration(env);await store.requireOwner(principal,account);
 const product=await store.statement("SELECT enabled,billing_mode FROM products WHERE sku=?",SKU).first();
 if(!product||product.enabled!==1||product.billing_mode!=='payment')throw new HttpError(403,'product_disabled');
 if(await store.access(principal,account,SKU))throw new HttpError(409,'already_entitled');
 // No client-supplied price, amount, destination, account metadata or return URL.
 const p=await stripe(cfg,fetcher,'prices/'+cfg.price);
 if(p.id!==cfg.price||p.livemode!==false||p.active!==true||p.type!=='one_time'||p.currency!==CURRENCY||p.unit_amount!==AMOUNT)throw new HttpError(503,'price_mismatch');
 let order=await store.statement('SELECT * FROM test_checkout_orders WHERE account_id=? AND sku=?',account,SKU).first();
 if(!order){
  const id=crypto.randomUUID(),t=now();
  // Atomic, race-safe reservation. Losing concurrent requests create no orphan row.
  await store.db.batch([
   store.statement("INSERT INTO checkout_requests(id,account_id,sku,created_at) SELECT ?,?,?,? WHERE "+ownerSql+" AND NOT EXISTS(SELECT 1 FROM test_checkout_orders WHERE account_id=? AND sku=?)",id,account,SKU,t,account,principal.issuer,principal.subject,account,SKU),
   store.statement("INSERT INTO test_checkout_orders(id,account_id,sku,price_id,amount,currency,created_at) SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM checkout_requests WHERE id=?)",id,account,SKU,cfg.price,AMOUNT,CURRENCY,t,id)
  ]);
  order=await store.statement('SELECT * FROM test_checkout_orders WHERE account_id=? AND sku=?',account,SKU).first();
 }
 if(!order||order.price_id!==cfg.price||order.fulfilled_at!==null||now()-order.created_at>=3600)throw new HttpError(409,'order_requires_review');
 await store.requireOwner(principal,account);
 let customer=await store.statement('SELECT stripe_customer_id FROM billing_customers WHERE account_id=?',account).first();
 if(!customer){
  const c=await stripe(cfg,fetcher,'customers',{'metadata[el_account]':account},'el-test-customer-'+order.id);
  if(!identifier(c.id,'cus_')||c.livemode!==false||c.metadata?.el_account!==account)throw new HttpError(503,'customer_mismatch');
  await store.statement("INSERT INTO billing_customers(account_id,stripe_customer_id) SELECT ?,? WHERE "+ownerSql+" ON CONFLICT(account_id) DO NOTHING RETURNING account_id",account,c.id,account,principal.issuer,principal.subject).first();
  customer=await store.statement('SELECT stripe_customer_id FROM billing_customers WHERE account_id=?',account).first();
 }
 if(!customer||!identifier(customer.stripe_customer_id,'cus_'))throw new HttpError(503,'customer_mismatch');
 const cus=customer.stripe_customer_id;
 if(order.stripe_customer_id&&order.stripe_customer_id!==cus)throw new HttpError(409,'order_requires_review');
 const checked=await stripe(cfg,fetcher,'customers/'+cus);
 if(checked.id!==cus||checked.livemode!==false||checked.deleted===true||checked.metadata?.el_account!==account)throw new HttpError(503,'customer_mismatch');
 // Persist customer association before Stripe creates a session.
 const bound=await store.statement("UPDATE test_checkout_orders SET stripe_customer_id=? WHERE id=? AND (stripe_customer_id IS NULL OR stripe_customer_id=?) AND "+ownerSql+" RETURNING id",cus,order.id,cus,account,principal.issuer,principal.subject).first();
 if(!bound)throw new HttpError(403,'owner_required');
 let session;
 if(order.stripe_session_id)session=await stripe(cfg,fetcher,'checkout/sessions/'+order.stripe_session_id);
 else session=await stripe(cfg,fetcher,'checkout/sessions',{
  mode:'payment',customer:cus,client_reference_id:order.id,'line_items[0][price]':cfg.price,'line_items[0][quantity]':'1','payment_method_types[0]':'card',
  'adaptive_pricing[enabled]':'false','automatic_tax[enabled]':'false',allow_promotion_codes:'false',
  'metadata[el_order]':order.id,'payment_intent_data[metadata][el_order]':order.id,
  success_url:cfg.origin+'/customer.html',cancel_url:cfg.origin+'/customer.html',
  expires_at:String(order.created_at+3600)
 },'el-test-checkout-'+order.id);
 if(!identifier(session.id,'cs_test_')||session.livemode!==false||session.customer!==cus||session.client_reference_id!==order.id||session.metadata?.el_order!==order.id||session.mode!=='payment'||session.currency!==CURRENCY||session.amount_total!==AMOUNT||session.status!=='open'||session.payment_status!=='unpaid')throw new HttpError(409,'order_requires_review');
 let u;try{u=new URL(session.url)}catch{throw new HttpError(503,'checkout_url_invalid')}
 if(u.origin!=='https://checkout.stripe.com'||u.username||u.password||!u.pathname.startsWith('/c/pay/'))throw new HttpError(503,'checkout_url_invalid');
 await store.requireOwner(principal,account);
 await store.db.batch([
  store.statement("UPDATE test_checkout_orders SET stripe_session_id=? WHERE id=? AND (stripe_session_id IS NULL OR stripe_session_id=?) AND "+ownerSql,session.id,order.id,session.id,account,principal.issuer,principal.subject),
  store.statement("UPDATE checkout_requests SET stripe_session_id=? WHERE id=? AND EXISTS(SELECT 1 FROM test_checkout_orders WHERE id=? AND stripe_session_id=?)",session.id,order.id,order.id,session.id)
 ]);
 const saved=await store.statement("SELECT stripe_session_id FROM test_checkout_orders WHERE id=?",order.id).first();
 if(saved?.stripe_session_id!==session.id)throw new HttpError(409,'order_requires_review');
 await store.requireOwner(principal,account);
 return {mode:'test',sku:SKU,amount:AMOUNT,currency:CURRENCY,url:u.href};
}
export async function fulfillTestCheckout(store,request,env,fetcher=fetch){
 const cfg=configuration(env);
 const event=await verifyStripeEvent(request,env.STRIPE_TEST_WEBHOOK_SECRET);
 if(event.type!=='checkout.session.completed')return {received:true,ignored:true};
 const duplicate=await store.statement('SELECT event_id FROM payment_events WHERE event_id=?',event.id).first();
 if(duplicate)return {received:true,duplicate:true};
 const id=event.data.object.id;
 if(!identifier(id,'cs_test_'))throw new HttpError(400,'invalid_test_session');
 const order=await store.statement("SELECT o.* FROM test_checkout_orders o JOIN checkout_requests r ON r.id=o.id AND r.stripe_session_id=o.stripe_session_id WHERE o.stripe_session_id=?",id).first();
 if(!order)throw new HttpError(409,'order_not_bound');
 const session=await stripe(cfg,fetcher,'checkout/sessions/'+id);
 if(session.id!==id||session.livemode!==false||session.mode!=='payment'||session.status!=='complete'||session.payment_status!=='paid'||session.customer!==order.stripe_customer_id||session.client_reference_id!==order.id||session.metadata?.el_order!==order.id||session.currency!==order.currency||session.amount_total!==order.amount||!identifier(session.payment_intent,'pi_'))throw new HttpError(409,'payment_not_verified');
 const items=await stripe(cfg,fetcher,'checkout/sessions/'+id+'/line_items?limit=2');
 if(items.has_more!==false||items.data?.length!==1||items.data[0].price?.id!==order.price_id||items.data[0].quantity!==1||items.data[0].amount_total!==order.amount)throw new HttpError(409,'price_mismatch');
 const pi=await stripe(cfg,fetcher,'payment_intents/'+session.payment_intent+'?expand%5B%5D=latest_charge');
 const ch=pi.latest_charge;
 if(pi.id!==session.payment_intent||pi.livemode!==false||pi.status!=='succeeded'||pi.customer!==order.stripe_customer_id||pi.currency!==order.currency||pi.amount_received!==order.amount||pi.metadata?.el_order!==order.id||!ch||ch.paid!==true||ch.refunded!==false||ch.disputed!==false||ch.amount_refunded!==0||ch.payment_intent!==pi.id)throw new HttpError(409,'payment_not_verified');
 const t=now();
 // All three mutations succeed or roll back together. Duplicate IDs cause rollback.
 // A revoked entitlement is never reactivated by a late completion notification.
 try{
  await store.db.batch([
   store.statement("INSERT INTO payment_events(event_id,event_type,stripe_created_at,processed_at,outcome) VALUES (?,?,?,?,'applied')",event.id,event.type,event.created,t),
   store.statement("UPDATE test_checkout_orders SET payment_intent_id=?,fulfilled_at=COALESCE(fulfilled_at,?) WHERE id=?",pi.id,t,order.id),
   store.statement("INSERT INTO entitlements(account_id,sku,source_kind,source_id,state,valid_from,valid_until,updated_at) SELECT account_id,sku,'payment',payment_intent_id,'active',?,NULL,? FROM test_checkout_orders WHERE id=? AND payment_intent_id=? ON CONFLICT(source_kind,source_id,sku) DO UPDATE SET account_id=CASE WHEN entitlements.account_id=excluded.account_id THEN entitlements.account_id ELSE NULL END",t,t,order.id,pi.id)
  ]);
 }catch(e){if(await store.statement('SELECT event_id FROM payment_events WHERE event_id=?',event.id).first())return {received:true,duplicate:true};throw e}
 const entitlement=await store.statement("SELECT account_id,state FROM entitlements WHERE source_kind='payment' AND source_id=? AND sku=?",pi.id,SKU).first();
 if(entitlement?.account_id!==order.account_id)throw new HttpError(409,'fulfillment_requires_review');
 return {received:true,processed:true};
}
