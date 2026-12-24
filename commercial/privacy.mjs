import {paidOrderSql} from './store.mjs';
import {HttpError} from './identity.mjs';
import {pilotControls} from './test-checkout.mjs';
const owner="EXISTS(SELECT 1 FROM memberships m JOIN identities i ON i.id=m.identity_id JOIN accounts a ON a.id=m.account_id WHERE m.account_id=? AND m.role='owner' AND m.status='active' AND a.status='active' AND i.issuer=? AND i.subject=?)";
const now=()=>Math.floor(Date.now()/1000);
export async function exportWorkspace(store,principal,account,mode='test'){
 await store.requireOwner(principal,account);
 const auth=[account,principal.issuer,principal.subject];
 // Static identifiers only. Check the owner inside the same D1 transaction as the data.
 const sections=[
  ['assurance_snapshots','id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at','created_at,id'],
  ['entitlements','sku,state,valid_from,valid_until','sku,valid_from,source_kind,source_id'],
  ['test_checkout_orders','sku,amount,currency,created_at,fulfilled_at','created_at,id'],
  ['privacy_requests','id,kind,state,created_at','created_at,id'],
  ['assurance_actions','project_code,control_id,snapshot_id,state,owner_role,due_date,evidence_ref,revision,updated_at','project_code,control_id']
 ];
 const counts=sections.map(([table])=>'(SELECT count(*) FROM '+table+' WHERE account_id=?) AS '+table);
 const batch=await store.db.batch([
  store.statement('SELECT '+counts.join(',')+' WHERE '+owner,...sections.map(()=>account),...auth),
  ...sections.map(([table,columns,order])=>store.statement(
   'SELECT '+columns+' FROM '+table+' WHERE account_id=? AND '+owner+' ORDER BY '+order,account,...auth))
 ]);
 await store.requireOwner(principal,account);
 const totals=batch[0]?.results?.[0];
 if(!totals||batch.length!==sections.length+1||batch.some(r=>r?.success===false))
  throw new HttpError(503,'export_incomplete');
 const [snapshots,entitlements,purchases,privacyRequests,improvementActions]=sections.map(([table],i)=>{
  const rows=batch[i+1]?.results;
  if(!Array.isArray(rows)||rows.length!==totals[table])throw new HttpError(503,'export_incomplete');
  return rows;
 });
 return {schema:'efficiency-labs-workspace-export-v1',exportedAt:now(),workspace:account,
  snapshots:snapshots.map(({controls_json,...r})=>({...r,controls:JSON.parse(controls_json)})),
  entitlements,...(mode==='live'?{purchases,mode:'live'}:{testPurchases:purchases}),
  privacyRequests,improvementActions,
  limitations:'Workspace data only. Identity-provider records, Stripe records, local browser data and other members’ identity details are not included.'};
}
export async function requestDeletion(store,principal,account,request){
 await store.requireOwner(principal,account);
 // A request is NOT deletion. Preserve records until billing, ownership and retention review.
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))throw new HttpError(415,'json_required');
 const reader=request.body?.getReader();if(!reader)throw new HttpError(400,'confirmation_required');
 let body='',n=0;const decoder=new TextDecoder();
 while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>128){await reader.cancel();throw new HttpError(413,'request_too_large')}body+=decoder.decode(value,{stream:true})}
 body+=decoder.decode();let value;try{value=JSON.parse(body)}catch{throw new HttpError(400,'confirmation_required')}
 if(!value||Object.keys(value).join(',')!=='confirm'||value.confirm!=='REQUEST DELETION')throw new HttpError(400,'confirmation_required');
 await store.statement("INSERT INTO privacy_requests(id,account_id,kind,created_at) SELECT ?,?,'deletion',? WHERE "+owner+" ON CONFLICT(account_id,kind) DO NOTHING RETURNING id",crypto.randomUUID(),account,now(),account,principal.issuer,principal.subject).first();
 const row=await store.statement("SELECT id,kind,state,created_at FROM privacy_requests WHERE account_id=? AND "+owner,account,account,principal.issuer,principal.subject).first();
 if(!row)throw new HttpError(403,'owner_required');
 return row;
}
export async function operationsSummary(store,principal,env){
 // Deny by default; platform operator is distinct from a customer account owner.
 if(env.OPERATIONS_ENABLED!=='true'||typeof env.OPERATOR_SUBJECT!=='string'||!/^user_[A-Za-z0-9_-]{1,180}$/.test(env.OPERATOR_SUBJECT)||principal.subject!==env.OPERATOR_SUBJECT||principal.issuer!==env.AUTH_ISSUER)throw new HttpError(403,'operator_required');
 // One snapshot of local exceptions. An early hold can precede fulfillment.
 // Count each affected workspace once and never return the matching identifiers.
 const row=await store.statement(`SELECT
  (SELECT count(*) FROM accounts WHERE status='active') AS active_accounts,
  (SELECT count(*) FROM test_checkout_orders) AS test_orders,
  (SELECT count(*) FROM test_checkout_orders WHERE fulfilled_at IS NOT NULL) AS fulfilled_orders,
  (SELECT count(*) FROM test_payment_holds) AS payment_holds,
  (SELECT count(*) FROM privacy_requests WHERE state='requested') AS deletion_requests,
  (SELECT count(*) FROM assurance_snapshots) AS snapshots,
  (SELECT count(*) FROM test_checkout_orders o
   WHERE o.fulfilled_at IS NULL AND o.created_at<=?
    AND NOT EXISTS(SELECT 1 FROM test_payment_holds h WHERE h.order_id=o.id)) AS overdue_checkouts,
  (SELECT count(*) FROM (
   SELECT o.account_id FROM test_checkout_orders o
    LEFT JOIN checkout_requests r ON r.id=o.id AND r.account_id=o.account_id AND r.sku=o.sku
    LEFT JOIN billing_customers c ON c.account_id=o.account_id
    LEFT JOIN test_payment_holds h ON h.order_id=o.id
    LEFT JOIN entitlements e ON e.account_id=o.account_id AND e.sku=o.sku
     AND e.source_kind='payment' AND e.source_id=o.payment_intent_id
   WHERE r.id IS NULL OR r.stripe_session_id IS NOT o.stripe_session_id
    OR (o.stripe_session_id IS NOT NULL AND
        (o.stripe_customer_id IS NULL OR c.stripe_customer_id IS NOT o.stripe_customer_id))
    OR (o.fulfilled_at IS NULL AND o.payment_intent_id IS NOT NULL)
    OR (o.fulfilled_at IS NOT NULL AND (
        o.stripe_session_id IS NULL OR e.valid_from IS NOT o.fulfilled_at
        OR (h.order_id IS NULL AND e.state IS NOT 'active')
        OR (h.order_id IS NOT NULL AND (h.payment_intent_id IS NOT o.payment_intent_id OR e.state IS NOT 'revoked'))))
   UNION
   SELECT e.account_id FROM entitlements e
   WHERE e.sku='assurance-professional' AND e.source_kind='payment' AND e.state='active'
    AND NOT EXISTS(SELECT 1 FROM test_checkout_orders o WHERE o.account_id=e.account_id
     AND o.sku=e.sku AND o.payment_intent_id=e.source_id AND o.fulfilled_at IS NOT NULL)
   ${env.DEPLOYMENT_MODE==='production'?`UNION SELECT e.account_id FROM entitlements e
    WHERE e.state='active' AND NOT ${paidOrderSql}`:''}
  )) AS payment_exceptions`,now()-3600).first();
 if(!row)throw new HttpError(503,'operations_unavailable');
 if(env.DEPLOYMENT_MODE==='production'){
  const {test_orders:pilot_orders,...counts}=row;
  return {mode:'production',summary:{...counts,pilot_orders},controls:pilotControls(env)};
 }
 return {mode:'staging',summary:row};
}
