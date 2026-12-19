import {HttpError} from './identity.mjs';
import {observeActivity} from './retention.mjs';
const now=()=>Math.floor(Date.now()/1000);
// This predicate always refers to an entitlement aliased as e. A recovery
// mismatch must never turn an active flag alone into production access.
export const paidOrderSql=`EXISTS (
 SELECT 1 FROM test_checkout_orders paid
 JOIN checkout_requests r ON r.id=paid.id AND r.account_id=paid.account_id
  AND r.sku=paid.sku AND r.stripe_session_id=paid.stripe_session_id
 JOIN billing_customers c ON c.account_id=paid.account_id AND c.stripe_customer_id=paid.stripe_customer_id
 WHERE paid.account_id=e.account_id AND paid.sku=e.sku AND paid.sku='assurance-professional'
  AND paid.stripe_session_id GLOB 'cs_live_?*' AND e.source_kind='payment'
  AND paid.payment_intent_id=e.source_id AND paid.fulfilled_at=e.valid_from
  AND e.valid_until=CAST(strftime('%s',datetime(paid.fulfilled_at,'unixepoch','+12 months')) AS INTEGER)
  AND NOT EXISTS(SELECT 1 FROM test_payment_holds h WHERE h.order_id=paid.id OR h.payment_intent_id=paid.payment_intent_id)
)`;
// The membership view enforces account, member, product and entitlement state.
// Its rows omit source IDs, so match the full grant and payment term as well.
const liveFilter=` AND EXISTS (
 SELECT 1 FROM entitlements e WHERE e.account_id=v.account_id AND e.sku=v.sku
  AND e.state='active' AND e.valid_from=v.valid_from AND e.valid_until=v.valid_until
  AND ${paidOrderSql}
)`;
const memberQuery=' FROM membership_entitlements v JOIN identities i ON i.id=v.identity_id WHERE i.issuer=? AND i.subject=? AND v.account_id=?';
export class CustomerStore{
 constructor(db,{trackActivity=false,production=false}={}){
  if(!db||typeof db.prepare!=='function'||typeof db.batch!=='function')throw new HttpError(503,'database_not_configured');
  this.db=db;
  this.trackActivity=trackActivity;
  this.memberSql=memberQuery+(production?liveFilter:'');
  // Recheck the same boundary inside reads and mutations. Only a normal
  // Professional expiry preserves access to saved history.
  this.historyAccessSql=`EXISTS (SELECT 1 ${this.memberSql} AND v.valid_from<=?
   AND (v.sku='assurance-professional' OR
       (v.sku='assurance-transformation' AND (v.valid_until IS NULL OR v.valid_until>?))))`;
  this.editAccessSql=`EXISTS (SELECT 1 ${this.memberSql} AND v.valid_from<=?
   AND v.sku IN ('assurance-professional','assurance-transformation')
   AND (v.valid_until IS NULL OR v.valid_until>?))`;
 }
 statement(sql,...args){return this.db.prepare(sql).bind(...args)}
 async identity(principal){
  return this.statement('SELECT id FROM identities WHERE issuer=? AND subject=?',principal.issuer,principal.subject).first();
 }
 async provision(principal){
  const prior=await this.identity(principal);
  if(!prior){
   const identityId=crypto.randomUUID(),accountId=crypto.randomUUID(),created=now();
   // D1 batch is atomic. If a concurrent request won the identity uniqueness race,
   // the generated identity ID will not exist; neither account nor membership is inserted.
   await this.db.batch([
    this.statement('INSERT INTO identities(id,issuer,subject,created_at) VALUES (?,?,?,?) ON CONFLICT(issuer,subject) DO NOTHING',identityId,principal.issuer,principal.subject,created),
    this.statement("INSERT INTO accounts(id,created_at) SELECT ?,? WHERE EXISTS(SELECT 1 FROM identities WHERE id=?)",accountId,created,identityId),
    this.statement("INSERT INTO memberships(account_id,identity_id,role) SELECT ?,?,'owner' WHERE EXISTS(SELECT 1 FROM identities WHERE id=?)",accountId,identityId,identityId)
   ]);
  }
  // Never recreate memberships for a suspended, revoked or closed existing identity.
  return this.accounts(principal);
 }
 async accounts(principal){
  const result=await this.statement("SELECT a.id,m.role FROM identities i JOIN memberships m ON m.identity_id=i.id JOIN accounts a ON a.id=m.account_id WHERE i.issuer=? AND i.subject=? AND m.status='active' AND a.status='active' ORDER BY a.id",principal.issuer,principal.subject).all();
  if(this.trackActivity)await observeActivity(this,principal);
  return result.results||[];
 }
 async membership(principal,account){
  const row=await this.statement("SELECT m.role FROM identities i JOIN memberships m ON m.identity_id=i.id JOIN accounts a ON a.id=m.account_id WHERE i.issuer=? AND i.subject=? AND a.id=? AND m.status='active' AND a.status='active'",principal.issuer,principal.subject,account).first();
  if(!row)throw new HttpError(403,'account_access_denied');
  if(this.trackActivity)await observeActivity(this,principal,account);
  return row.role;
 }
 async activeGrant(principal,account,sku){
  await this.membership(principal,account);
  const product=await this.statement('SELECT sku FROM products WHERE sku=?',sku).first();
  if(!product)throw new HttpError(404,'unknown_product');
  const t=now();
  return this.statement("SELECT v.valid_until"+this.memberSql+" AND v.sku=? AND v.valid_from<=? AND (v.valid_until IS NULL OR v.valid_until>?) ORDER BY v.valid_until IS NULL DESC,v.valid_until DESC LIMIT 1",principal.issuer,principal.subject,account,sku,t,t).first();
 }
 async access(principal,account,sku){
  return Boolean(await this.activeGrant(principal,account,sku));
 }

 async canReadHistory(principal,account){
  const time=now();
  const row=await this.statement('SELECT '+this.historyAccessSql+' AS allowed',principal.issuer,principal.subject,account,time,time).first();
  if(row.allowed&&this.trackActivity)await observeActivity(this,principal,account);
  return Boolean(row.allowed);
 }
 // Customer account owner is not a platform administrator. No role can be
 // granted or promoted using these routes; invitations remain out of scope.
 async requireOwner(principal,account){
  if(await this.membership(principal,account)!=='owner')
   throw new HttpError(403,'owner_required');
 }
 async listMembers(principal,account){
  await this.requireOwner(principal,account);
  const result=await this.statement(
   "SELECT target.identity_id AS id,target.role,target.status FROM memberships target WHERE target.account_id=? AND EXISTS(SELECT 1 FROM memberships actor JOIN identities i ON i.id=actor.identity_id JOIN accounts a ON a.id=actor.account_id WHERE actor.account_id=target.account_id AND actor.role='owner' AND actor.status='active' AND a.status='active' AND i.issuer=? AND i.subject=?) ORDER BY target.identity_id LIMIT 100",
   account,principal.issuer,principal.subject).all();
  return result.results||[];
 }
 async revokeMember(principal,account,target){
  await this.requireOwner(principal,account);
  // The owner authorization is checked again inside the atomic UPDATE.
  // Owners cannot be revoked by this endpoint; no cross-account mutation.
  const row=await this.statement(
   "UPDATE memberships SET status='revoked' WHERE account_id=? AND identity_id=? AND role='member' AND status='active' AND EXISTS(SELECT 1 FROM memberships actor JOIN identities i ON i.id=actor.identity_id JOIN accounts a ON a.id=actor.account_id WHERE actor.account_id=memberships.account_id AND actor.role='owner' AND actor.status='active' AND a.status='active' AND i.issuer=? AND i.subject=?) RETURNING identity_id AS id,status",
   account,target,principal.issuer,principal.subject).first();
  if(!row)throw new HttpError(404,'revocable_member_not_found');
  return row;
 }

 async requireAccess(principal,account,sku){
  if(!await this.access(principal,account,sku))throw new HttpError(403,'entitlement_required');
 }
}
