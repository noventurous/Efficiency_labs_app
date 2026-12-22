import {paidOrderSql} from './store.mjs';
import {HttpError,authConfig} from './identity.mjs';
import {verifyStripeEvent} from './stripe-signature.mjs';
import {production} from './deployment-boundary.mjs';
const SKU='assurance-professional',AMOUNT=14900,CURRENCY='cad';
const now=()=>Math.floor(Date.now()/1000);
const sessionLifetime=3600,minCreationWindow=1800;
function canResume(createdAt,hasSession){
 // A bound open session can be reused until its original deadline. A new
 // session must have at least 30 minutes left at Stripe. Never reset the
 // deadline or change the idempotent parameters to bypass that constraint.
 const remaining=createdAt+sessionLifetime-now();
 return remaining>(hasSession?0:minCreationWindow);
}
function capturedCharge(ch,pi,order,cfg){
 return identifier(ch?.id,'ch_')&&ch.livemode===cfg.live&&ch.payment_intent===pi.id&&
  ch.customer===order.stripe_customer_id&&ch.currency===order.currency&&
  ch.paid===true&&ch.captured===true&&ch.amount===order.amount&&ch.amount_captured===order.amount;
}
const identifier=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]{5,200}$/.test(value);
function configuration(env,{webhook=false}={}){
 const live=production(env),prefix=live?'STRIPE_LIVE_':'STRIPE_TEST_',mode=live?'live':'test';
 if(live){
  // Separate webhook switch keeps refunds/disputes deliverable while new sales are paused.
  if(env.STRIPE_LIVE_WEBHOOKS_ENABLED!=='true'||(!webhook&&env.STRIPE_LIVE_ENABLED!=='true'))throw new HttpError(503,'live_checkout_disabled');
  if(env.STRIPE_LIVE_APPROVED_AMOUNT!=='14900'||env.STRIPE_LIVE_TAX_POLICY!=='approved_fixed_total')throw new HttpError(503,'live_offer_not_approved');
 }else if(env.STRIPE_TEST_ENABLED!=='true')throw new HttpError(503,'test_checkout_disabled');
 const key=env[prefix+'SECRET_KEY'],secret=env[prefix+'WEBHOOK_SECRET'],price=env[prefix+'PRICE_PROFESSIONAL'],product=env[prefix+'PRODUCT_PROFESSIONAL'];
 // Live accepts a full or restricted key; test accepts only a test key, so the
 // two modes can never consume each other's credential.
 const keyValid=live?(identifier(key,'sk_live_')||identifier(key,'rk_live_')):identifier(key,'sk_test_');
 if(!keyValid||typeof secret!=='string'||!secret.startsWith('whsec_')||secret.length<16||!identifier(price,'price_')||!identifier(product,'prod_'))throw new HttpError(503,'stripe_not_configured');
 return {key,secret,price,product,origin:authConfig(env).origin,live,mode,sessionPrefix:live?'cs_live_':'cs_test_',portal:env[prefix+'PORTAL_CONFIGURATION']};
}
// Internal operator view only. A switch cannot prove that Stripe has delivered
// events, or that a previously issued Checkout session has expired.
export function pilotControls(env){
 if(!production(env))return;
 const checkout=env.STRIPE_LIVE_ENABLED==='true'?'on':env.STRIPE_LIVE_ENABLED==='false'?'off':'unknown';
 let webhook=env.STRIPE_LIVE_WEBHOOKS_ENABLED==='false'?'off':'incomplete';
 try{
  configuration(env,{webhook:true});
  webhook='configured';
 }catch{ /* Report only the state. Never expose which credential is missing. */ }
 return {checkout,webhook};
}
async function stripe(cfg,fetcher,path,fields,key){
 const headers={Authorization:'Bearer '+cfg.key,'Stripe-Version':'2025-09-30.clover'};
 if(fields){headers['Content-Type']='application/x-www-form-urlencoded';headers['Idempotency-Key']=key}
 // Fixed operation names only; never emit URLs, credentials, raw Stripe errors or resource IDs.
 const stage=path.startsWith('prices/')?'price':path.startsWith('products/')?'product':path.startsWith('customers')?'customer':path.startsWith('checkout/sessions')?'checkout':path.startsWith('payment_intents/')?'payment':path.startsWith('billing_portal/')?'portal':'other';
 let res;
 try{res=await fetcher('https://api.stripe.com/v1/'+path,{method:fields?'POST':'GET',headers,body:fields?new URLSearchParams(fields).toString():undefined,redirect:'manual',signal:AbortSignal.timeout(10000)})}catch(e){
  const kind=e?.name==='TimeoutError'||e?.name==='AbortError'?'timeout':'network';
  throw new HttpError(503,'stripe_'+stage+'_'+kind)
 }
 // Never follow a redirect or forward the Stripe authorization header to another origin.
 if(res.status>=300&&res.status<400)throw new HttpError(503,'stripe_'+stage+'_redirect');
 if(!res.ok){
  const kind=res.status===401?'authentication':res.status===403?'permission':res.status===404?'not_found':res.status===400?'bad_request':res.status===429?'rate_limit':res.status>=500?'upstream':'rejected';
  throw new HttpError(503,'stripe_'+stage+'_'+kind);
 }
 let value;try{value=await res.json()}catch{throw new HttpError(503,'stripe_'+stage+'_invalid_response')}
 if(!value||typeof value!=='object'||Array.isArray(value))throw new HttpError(503,'stripe_'+stage+'_invalid_response');
 if(typeof value.livemode==='boolean'&&value.livemode!==cfg.live)throw new HttpError(503,'stripe_mode_mismatch');
 return value;
}
const ownerSql="EXISTS(SELECT 1 FROM memberships m JOIN identities i ON i.id=m.identity_id JOIN accounts a ON a.id=m.account_id WHERE m.account_id=? AND m.role='owner' AND m.status='active' AND a.status='active' AND i.issuer=? AND i.subject=?)";

export function requireSandboxOperator(principal,env){
 if(production(env)){
  const cohort=typeof env.STRIPE_LIVE_COHORT==='string'?env.STRIPE_LIVE_COHORT.split(','):[];
  if(cohort.length<1||cohort.length>50||cohort.some(s=>!/^user_[A-Za-z0-9_-]{1,180}$/.test(s))||!cohort.includes(principal.subject)||principal.issuer!==env.AUTH_ISSUER)throw new HttpError(403,'pilot_cohort_required');
  return;
 }
 if(env.STRIPE_TEST_ENABLED!=='true')throw new HttpError(503,'test_checkout_disabled');
 // Sandbox checkout is restricted to the designated tester even if a public
 // staging account can register. A customer owner is not a platform operator.
 if(typeof env.STRIPE_TEST_SUBJECT!=='string'||!/^user_[A-Za-z0-9_-]{1,180}$/.test(env.STRIPE_TEST_SUBJECT)||principal.subject!==env.STRIPE_TEST_SUBJECT||principal.issuer!==env.AUTH_ISSUER)throw new HttpError(403,'test_operator_required');
}

// Only Stripe's authenticated API supplies this value. Never accept a browser-supplied destination.
export function hostedCheckoutURL(value){
 if(typeof value!=='string'||!value.trim())throw new HttpError(503,'checkout_url_missing');
 let u;try{u=new URL(value)}catch{throw new HttpError(503,'checkout_url_invalid')}
 if(u.origin!=='https://checkout.stripe.com'||u.username||u.password)throw new HttpError(503,'checkout_url_origin');
 return u.href;
}

// Supplied privately after review. Never include seller details in public config,
// event metadata, redirects, logs or the browser's checkout request.
async function pilotSeller(env,account){
 let seller;
 try{seller=JSON.parse(env.APPROVED_PILOT_SELLER)}catch{return null}
 const {name,contact}=seller??{};
 if(![name,contact].every(s=>typeof s==='string'&&s.trim()&&s.length<=500&&!/[<>\u0000-\u001f\u007f]/.test(s)))return null;
 const offer=JSON.stringify([account,SKU,env.STRIPE_LIVE_PRICE_PROFESSIONAL,AMOUNT,CURRENCY,name,contact]);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(offer));
 const version=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
 return {name,contact,version};
}

// Look only at catalog and schema metadata. A production marker (0008)
// predates the required review tables, view and withdrawal guards (0009–0012).
// These checks gate new sales only. They never read or start a retention queue.
async function offerAvailable(store,live){
 const safeguards=live?`
  AND NOT EXISTS(SELECT 1 FROM products other WHERE other.sku<>p.sku AND other.enabled=1)
  AND (SELECT count(*) FROM sqlite_schema WHERE
    (type='table' AND name IN ('retention_activity','retention_review_evidence'))
    OR (type='view' AND name='retention_review_v3')
    OR (type='trigger' AND name IN ('retention_notice_withdrawn','retention_notice_boundary',
      'retention_clearance_changed','retention_owner_changed','retention_owner_removed',
      'retention_identity_changed','retention_privacy_opened','retention_privacy_changed','retention_suspension'))
  )=12`:'';
 const product=await store.statement('SELECT enabled,billing_mode FROM products p WHERE p.sku=?'+safeguards,SKU).first();
 return product?.enabled===1&&product.billing_mode==='payment';
}

async function unmatchedGrant(store,account){
 return Boolean(await store.statement(`SELECT 1 FROM entitlements e
  WHERE e.account_id=? AND e.state='active' AND NOT ${paidOrderSql} LIMIT 1`,account).first());
}

export async function createTestCheckout(store,principal,account,env,fetcher=fetch,offerVersion=null){
 const cfg=configuration(env);requireSandboxOperator(principal,env);await store.requireOwner(principal,account);
 if(cfg.live){
  const seller=await pilotSeller(env,account);
  if(!seller)throw new HttpError(503,'live_checkout_disabled');
  if(offerVersion!==seller.version)throw new HttpError(412,'offer_refresh_required');
 }
 if(!await offerAvailable(store,cfg.live))throw new HttpError(403,'product_disabled');
 if(cfg.live&&await unmatchedGrant(store,account))throw new HttpError(409,'order_requires_review');
 if(await store.access(principal,account,SKU))throw new HttpError(409,'already_entitled');
 // No client-supplied price, amount, destination, account metadata or return URL.
 const p=await stripe(cfg,fetcher,'prices/'+cfg.price);
 if(p.id!==cfg.price||p.product!==cfg.product||p.livemode!==cfg.live||p.active!==true||p.type!=='one_time'||p.currency!==CURRENCY||p.unit_amount!==AMOUNT)throw new HttpError(503,'price_mismatch');
 const configuredProduct=await stripe(cfg,fetcher,'products/'+cfg.product);
 if(configuredProduct.id!==cfg.product||configuredProduct.livemode!==cfg.live||configuredProduct.active!==true)throw new HttpError(503,'product_mismatch');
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
 if(!order||order.price_id!==cfg.price||order.fulfilled_at!==null||!canResume(order.created_at,order.stripe_session_id))throw new HttpError(409,'order_requires_review');
 if(await store.statement('SELECT order_id FROM test_payment_holds WHERE order_id=?',order.id).first())throw new HttpError(409,'order_requires_review');
 await store.requireOwner(principal,account);
 let customer=await store.statement('SELECT stripe_customer_id FROM billing_customers WHERE account_id=?',account).first();
 if(!customer){
  const c=await stripe(cfg,fetcher,'customers',{'metadata[el_account]':account},'el-'+cfg.mode+'-customer-'+order.id);
  if(!identifier(c.id,'cus_')||c.livemode!==cfg.live||c.metadata?.el_account!==account)throw new HttpError(503,'customer_mismatch');
  await store.statement("INSERT INTO billing_customers(account_id,stripe_customer_id) SELECT ?,? WHERE "+ownerSql+" ON CONFLICT(account_id) DO NOTHING RETURNING account_id",account,c.id,account,principal.issuer,principal.subject).first();
  customer=await store.statement('SELECT stripe_customer_id FROM billing_customers WHERE account_id=?',account).first();
 }
 if(!customer||!identifier(customer.stripe_customer_id,'cus_'))throw new HttpError(503,'customer_mismatch');
 const cus=customer.stripe_customer_id;
 if(order.stripe_customer_id&&order.stripe_customer_id!==cus)throw new HttpError(409,'order_requires_review');
 const checked=await stripe(cfg,fetcher,'customers/'+cus);
 if(checked.id!==cus||checked.livemode!==cfg.live||checked.deleted===true||checked.metadata?.el_account!==account)throw new HttpError(503,'customer_mismatch');
 // Persist customer association before Stripe creates a session.
 const bound=await store.statement("UPDATE test_checkout_orders SET stripe_customer_id=? WHERE id=? AND (stripe_customer_id IS NULL OR stripe_customer_id=?) AND "+ownerSql+" RETURNING id",cus,order.id,cus,account,principal.issuer,principal.subject).first();
 if(!bound)throw new HttpError(403,'owner_required');
 let session;
 if(!canResume(order.created_at,order.stripe_session_id))throw new HttpError(409,'order_requires_review');
 if(order.stripe_session_id)session=await stripe(cfg,fetcher,'checkout/sessions/'+order.stripe_session_id);
 else session=await stripe(cfg,fetcher,'checkout/sessions',{
  mode:'payment',customer:cus,client_reference_id:order.id,'line_items[0][price]':cfg.price,'line_items[0][quantity]':'1','payment_method_types[0]':'card',
  'adaptive_pricing[enabled]':'false','automatic_tax[enabled]':'false',allow_promotion_codes:'false',
  'metadata[el_order]':order.id,'payment_intent_data[metadata][el_order]':order.id,
  success_url:cfg.origin+'/customer.html',cancel_url:cfg.origin+'/customer.html',
  expires_at:String(order.created_at+sessionLifetime)
 },'el-'+cfg.mode+'-checkout-'+order.id);
 if(!identifier(session.id,cfg.sessionPrefix)||session.livemode!==cfg.live||session.customer!==cus||session.client_reference_id!==order.id||session.metadata?.el_order!==order.id||session.mode!=='payment'||session.currency!==CURRENCY||session.amount_total!==AMOUNT||session.status!=='open'||session.payment_status!=='unpaid')throw new HttpError(409,'order_requires_review');
 // Persist the fully validated session even if its hosted URL cannot be used.
 await store.requireOwner(principal,account);
 await store.db.batch([
  store.statement("UPDATE test_checkout_orders SET stripe_session_id=? WHERE id=? AND (stripe_session_id IS NULL OR stripe_session_id=?) AND "+ownerSql,session.id,order.id,session.id,account,principal.issuer,principal.subject),
  store.statement("UPDATE checkout_requests SET stripe_session_id=? WHERE id=? AND EXISTS(SELECT 1 FROM test_checkout_orders WHERE id=? AND stripe_session_id=?)",session.id,order.id,order.id,session.id)
 ]);
 const saved=await store.statement("SELECT stripe_session_id FROM test_checkout_orders WHERE id=?",order.id).first();
 if(saved?.stripe_session_id!==session.id)throw new HttpError(409,'order_requires_review');
 await store.requireOwner(principal,account);
 return {mode:cfg.mode,sku:SKU,amount:AMOUNT,currency:CURRENCY,url:hostedCheckoutURL(session.url)};
}
export async function fulfillTestCheckout(store,request,env,fetcher=fetch){
 const cfg=configuration(env,{webhook:true});
 const event=await verifyStripeEvent(request,cfg.secret,undefined,cfg.live);
 if(!['checkout.session.completed','charge.refunded','charge.dispute.created'].includes(event.type))return {received:true,ignored:true};
 const duplicate=await store.statement('SELECT event_id FROM payment_events WHERE event_id=?',event.id).first();
 if(duplicate)return {received:true,duplicate:true};
 if(event.type!=='checkout.session.completed')return applyPaymentHold(store,event,cfg,fetcher);
 const id=event.data.object.id;
 if(!identifier(id,cfg.sessionPrefix))throw new HttpError(400,'invalid_test_session');
 const order=await store.statement("SELECT o.* FROM test_checkout_orders o JOIN checkout_requests r ON r.id=o.id AND r.stripe_session_id=o.stripe_session_id WHERE o.stripe_session_id=?",id).first();
 if(!order)throw new HttpError(409,'order_not_bound');
 const session=await stripe(cfg,fetcher,'checkout/sessions/'+id);
 if(session.id!==id||session.livemode!==cfg.live||session.mode!=='payment'||session.status!=='complete'||session.payment_status!=='paid'||session.customer!==order.stripe_customer_id||session.client_reference_id!==order.id||session.metadata?.el_order!==order.id||session.currency!==order.currency||session.amount_total!==order.amount||!identifier(session.payment_intent,'pi_'))throw new HttpError(409,'payment_not_verified');
 const items=await stripe(cfg,fetcher,'checkout/sessions/'+id+'/line_items?limit=2');
 if(items.has_more!==false||items.data?.length!==1||items.data[0].price?.id!==order.price_id||items.data[0].quantity!==1||items.data[0].amount_total!==order.amount)throw new HttpError(409,'price_mismatch');
 const pi=await stripe(cfg,fetcher,'payment_intents/'+session.payment_intent+'?expand%5B%5D=latest_charge');
 const ch=pi.latest_charge;
 if(pi.id!==session.payment_intent||pi.livemode!==cfg.live||pi.status!=='succeeded'||pi.customer!==order.stripe_customer_id||pi.currency!==order.currency||pi.amount_received!==order.amount||pi.metadata?.el_order!==order.id||!capturedCharge(ch,pi,order,cfg)||ch.refunded!==false||ch.disputed!==false||ch.amount_refunded!==0)throw new HttpError(409,'payment_not_verified');
 const t=now();
 // All three mutations succeed or roll back together. Duplicate IDs cause rollback.
 // A revoked entitlement is never reactivated by a late completion notification.
 try{
  await store.db.batch([
   store.statement("INSERT INTO payment_events(event_id,event_type,stripe_created_at,processed_at,outcome) VALUES (?,?,?,?,'applied')",event.id,event.type,event.created,t),
   store.statement("UPDATE test_checkout_orders SET payment_intent_id=?,fulfilled_at=COALESCE(fulfilled_at,?) WHERE id=?",pi.id,event.created,order.id),
   store.statement("INSERT INTO entitlements(account_id,sku,source_kind,source_id,state,valid_from,valid_until,updated_at) SELECT account_id,sku,'payment',payment_intent_id,CASE WHEN EXISTS(SELECT 1 FROM test_payment_holds h WHERE h.order_id=test_checkout_orders.id) THEN 'revoked' ELSE 'active' END,fulfilled_at,CAST(strftime('%s',datetime(fulfilled_at,'unixepoch','+12 months')) AS INTEGER),? FROM test_checkout_orders WHERE id=? AND payment_intent_id=? ON CONFLICT(source_kind,source_id,sku) DO UPDATE SET account_id=CASE WHEN entitlements.account_id=excluded.account_id THEN entitlements.account_id ELSE NULL END",t,order.id,pi.id)
  ]);
 }catch(e){if(await store.statement('SELECT event_id FROM payment_events WHERE event_id=?',event.id).first())return {received:true,duplicate:true};throw e}
 const entitlement=await store.statement("SELECT account_id,state FROM entitlements WHERE source_kind='payment' AND source_id=? AND sku=?",pi.id,SKU).first();
 if(entitlement?.account_id!==order.account_id)throw new HttpError(409,'fulfillment_requires_review');
 return {received:true,processed:true};
}

async function applyPaymentHold(store,event,cfg,fetcher){
 const source=event.data.object;
 const piId=source.payment_intent;
 if(!identifier(piId,'pi_'))return {received:true,ignored:true};
 const pi=await stripe(cfg,fetcher,'payment_intents/'+piId+'?expand%5B%5D=latest_charge');
 if(pi.id!==piId||pi.livemode!==cfg.live)throw new HttpError(409,'payment_not_verified');
 // Fulfilled orders have a unique immutable intent binding. Later edits to
 // Stripe metadata must never make a matching refund or dispute disappear.
 let order=await store.statement('SELECT * FROM test_checkout_orders WHERE payment_intent_id=?',piId).first();
 if(!order){
  const orderId=pi.metadata?.el_order;
  if(typeof orderId!=='string'||!/^[0-9a-f-]{36}$/.test(orderId))return {received:true,ignored:true};
  order=await store.statement('SELECT * FROM test_checkout_orders WHERE id=?',orderId).first();
  if(!order)return {received:true,ignored:true};
 }
 const ch=pi.latest_charge;
 if(!order.stripe_session_id||pi.customer!==order.stripe_customer_id||pi.currency!==order.currency||pi.amount_received!==order.amount||!ch||ch.payment_intent!==piId||!identifier(ch.id,'ch_')||(order.payment_intent_id&&order.payment_intent_id!==piId))throw new HttpError(409,'payment_not_verified');
 // Before fulfillment there is no immutable local intent binding yet.
 if(!order.payment_intent_id){
  if(!identifier(order.stripe_session_id,cfg.sessionPrefix))throw new HttpError(409,'payment_not_verified');
  const session=await stripe(cfg,fetcher,'checkout/sessions/'+order.stripe_session_id);
  if(session.id!==order.stripe_session_id||session.livemode!==cfg.live||session.mode!=='payment'||
     session.customer!==order.stripe_customer_id||session.client_reference_id!==order.id||
     session.metadata?.el_order!==order.id||session.payment_intent!==piId||
     session.currency!==order.currency||session.amount_total!==order.amount)
   throw new HttpError(409,'payment_not_verified');
 }
 const reason=event.type==='charge.refunded'?'refund':'dispute';
 // Verify the adverse event relates to the current charge. A signed dispute-created
 // event is retained even if the dispute has since closed; restoration is manual.
 if(reason==='refund'&&(source.id!==ch.id||!(ch.amount_refunded>0||source.amount_refunded>0)))throw new HttpError(409,'refund_not_verified');
 if(reason==='dispute'&&(source.charge!==ch.id||!identifier(source.id,'dp_')))throw new HttpError(409,'dispute_not_verified');
 const t=now();
 try{await store.db.batch([
  store.statement("INSERT INTO payment_events(event_id,event_type,stripe_created_at,processed_at,outcome) VALUES (?,?,?,?,'applied')",event.id,event.type,event.created,t),
  store.statement("INSERT INTO test_payment_holds(order_id,payment_intent_id,reason,created_at) VALUES (?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET reason=CASE WHEN excluded.reason='dispute' THEN 'dispute' ELSE test_payment_holds.reason END,payment_intent_id=CASE WHEN test_payment_holds.payment_intent_id=excluded.payment_intent_id THEN test_payment_holds.payment_intent_id ELSE NULL END",order.id,piId,reason,t),
  store.statement("UPDATE entitlements SET state='revoked',updated_at=? WHERE account_id=? AND sku=? AND source_kind='payment' AND source_id=?",t,order.account_id,SKU,piId)
 ])}catch(e){if(await store.statement('SELECT event_id FROM payment_events WHERE event_id=?',event.id).first())return {received:true,duplicate:true};throw e}
 return {received:true,held:true};
}
export async function testBillingStatus(store,principal,account,env){
 await store.requireOwner(principal,account);
 const row=await store.statement(`SELECT o.amount,o.currency,o.created_at,o.fulfilled_at,
  o.stripe_session_id IS NOT NULL AS has_session,h.reason AS hold_reason,e.state AS entitlement_state,
  ${production(env)?paidOrderSql:'1'} AS matched
  FROM test_checkout_orders o LEFT JOIN test_payment_holds h ON h.order_id=o.id
  LEFT JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
   AND e.source_kind='payment' AND e.source_id=o.payment_intent_id
  WHERE o.account_id=? AND `+ownerSql,account,account,principal.issuer,principal.subject).first();
 let configured=false;const mode=production(env)?'live':'test';let portal;try{const cfg=configuration(env);requireSandboxOperator(principal,env);configured=true;portal=cfg.portal}catch{}
 let status='not_started';
 if(row){
  if(row.hold_reason||row.entitlement_state==='revoked')status='review_required';
  else if(row.fulfilled_at!==null)status=row.matched&&row.entitlement_state==='active'?'paid':'review_required';
  else if(!canResume(row.created_at,row.has_session))status='review_required';
  else status=row.has_session?'checkout_pending':'reserved';
 }
 if(mode==='live'&&await unmatchedGrant(store,account))status='review_required';
 const seller=configured&&mode==='live'?await pilotSeller(env,account):null;
 const enabled=configured&&(mode==='test'||seller!==null)&&await offerAvailable(store,mode==='live');
 const canCheckout=enabled&&['not_started','reserved','checkout_pending'].includes(status)&&!await store.access(principal,account,SKU);
 if(canCheckout&&seller)await store.requireOwner(principal,account);
 return {mode,enabled,sku:SKU,amount:AMOUNT,currency:CURRENCY,status,canPortal:configured&&Boolean(row?.has_session)&&identifier(portal,'bpc_'),canCheckout,
  canReceipt:configured&&Boolean(row?.has_session)&&row.fulfilled_at!==null,
  ...(canCheckout&&seller?{seller}:{}),purchase:row?{amount:row.amount,currency:row.currency,createdAt:row.created_at,fulfilledAt:row.fulfilled_at,status}:null};
}

// A one-time charge need not have an invoice. Resolve its private receipt only
// on request. Never store the URL, return it in billing history or send email.
export async function purchaseReceipt(store,principal,account,env,fetcher=fetch){
 const cfg=configuration(env);
 requireSandboxOperator(principal,env);
 await store.requireOwner(principal,account);
 const order=await store.statement(`SELECT o.id,o.payment_intent_id,o.stripe_customer_id,o.stripe_session_id,o.amount,o.currency
  FROM test_checkout_orders o
  JOIN billing_customers c ON c.account_id=o.account_id AND c.stripe_customer_id=o.stripe_customer_id
  JOIN checkout_requests r ON r.id=o.id AND r.account_id=o.account_id AND r.sku=o.sku AND r.stripe_session_id=o.stripe_session_id
  WHERE o.account_id=? AND o.sku=? AND o.amount=? AND o.currency=? AND o.fulfilled_at IS NOT NULL AND `+ownerSql,
  account,SKU,AMOUNT,CURRENCY,account,principal.issuer,principal.subject).first();
 if(!order||!identifier(order.payment_intent_id,'pi_')||!identifier(order.stripe_customer_id,'cus_')||!identifier(order.stripe_session_id,cfg.sessionPrefix))
  throw new HttpError(404,'receipt_unavailable');
 const pi=await stripe(cfg,fetcher,'payment_intents/'+order.payment_intent_id+'?expand%5B%5D=latest_charge');
 const ch=pi.latest_charge;
 if(pi.id!==order.payment_intent_id||pi.livemode!==cfg.live||pi.status!=='succeeded'||pi.metadata?.el_order!==order.id||
    pi.customer!==order.stripe_customer_id||pi.amount_received!==AMOUNT||pi.currency!==CURRENCY||
    !capturedCharge(ch,pi,order,cfg))
  throw new HttpError(409,'payment_not_verified');
 let url;
 try{url=new URL(ch.receipt_url)}catch{throw new HttpError(503,'receipt_unavailable')}
 if(url.origin!=='https://pay.stripe.com'||url.username||url.password||!/^\/receipts\/.+/.test(url.pathname))
  throw new HttpError(503,'receipt_unavailable');
 await store.requireOwner(principal,account);
 return {mode:cfg.mode,url:url.href};
}

export async function createTestPortal(store,principal,account,env,fetcher=fetch){
 const cfg=configuration(env);requireSandboxOperator(principal,env);await store.requireOwner(principal,account);
 const configId=cfg.portal;
 if(!identifier(configId,'bpc_'))throw new HttpError(503,'portal_not_configured');
 const binding=await store.statement('SELECT stripe_customer_id FROM billing_customers WHERE account_id=?',account).first();
 if(!binding||!identifier(binding.stripe_customer_id,'cus_'))throw new HttpError(404,'billing_customer_not_found');
 const cus=binding.stripe_customer_id,customer=await stripe(cfg,fetcher,'customers/'+cus);
 if(customer.id!==cus||customer.livemode!==cfg.live||customer.deleted===true||customer.metadata?.el_account!==account)throw new HttpError(403,'customer_mismatch');
 const config=await stripe(cfg,fetcher,'billing_portal/configurations/'+configId);
 if(config.id!==configId||config.livemode!==cfg.live||config.active!==true||config.features?.invoice_history?.enabled!==true||
    ['customer_update','payment_method_update','subscription_update','subscription_cancel'].some(feature=>config.features?.[feature]?.enabled!==false)||
    config.login_page?.enabled!==false)throw new HttpError(503,'portal_configuration_unsafe');
 await store.requireOwner(principal,account);
 const session=await stripe(cfg,fetcher,'billing_portal/sessions',{customer:cus,configuration:configId,return_url:cfg.origin+'/customer.html'},'el-'+cfg.mode+'-portal-'+crypto.randomUUID());
 if(!identifier(session.id,'bps_')||session.livemode!==cfg.live||session.customer!==cus||session.configuration!==configId||session.return_url!==cfg.origin+'/customer.html')throw new HttpError(503,'portal_session_mismatch');
 let u;try{u=new URL(session.url)}catch{throw new HttpError(503,'portal_url_invalid')}
 if(u.origin!=='https://billing.stripe.com'||u.username||u.password||u.pathname!=='/p/session')throw new HttpError(503,'portal_url_invalid');
 await store.requireOwner(principal,account);
 return {mode:cfg.mode,url:u.href};
}
