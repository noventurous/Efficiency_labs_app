import {HttpError} from './identity.mjs';
const now=()=>Math.floor(Date.now()/1000);
export class CustomerStore{
 constructor(db){if(!db||typeof db.prepare!=='function'||typeof db.batch!=='function')throw new HttpError(503,'database_not_configured');this.db=db}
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
  return result.results||[];
 }
 async membership(principal,account){
  const row=await this.statement("SELECT m.role FROM identities i JOIN memberships m ON m.identity_id=i.id JOIN accounts a ON a.id=m.account_id WHERE i.issuer=? AND i.subject=? AND a.id=? AND m.status='active' AND a.status='active'",principal.issuer,principal.subject,account).first();
  if(!row)throw new HttpError(403,'account_access_denied');
  return row.role;
 }
 async access(principal,account,sku){
  await this.membership(principal,account);
  const product=await this.statement('SELECT sku FROM products WHERE sku=?',sku).first();
  if(!product)throw new HttpError(404,'unknown_product');
  const t=now();
  const row=await this.statement("SELECT 1 AS allowed FROM membership_entitlements v JOIN identities i ON i.id=v.identity_id WHERE i.issuer=? AND i.subject=? AND v.account_id=? AND v.sku=? AND v.valid_from<=? AND (v.valid_until IS NULL OR v.valid_until>?) LIMIT 1",principal.issuer,principal.subject,account,sku,t,t).first();
  return Boolean(row);
 }
 async requireAccess(principal,account,sku){
  if(!await this.access(principal,account,sku))throw new HttpError(403,'entitlement_required');
 }
}
