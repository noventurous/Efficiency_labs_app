import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {generateKeyPair,SignJWT} from 'jose';
import {createWorker} from './worker.mjs';
import {addMonths,retentionDecision,observeActivity} from './retention.mjs';
import {CustomerStore} from './store.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
const dir=new URL('./migrations/',import.meta.url);
for(const f of readdirSync(dir).filter(x=>x.endsWith('.sql')&&x<'0009').sort())db.exec(readFileSync(new URL(f,dir),'utf8'));
const stamp=s=>Date.parse(s)/1000;
const now=stamp('2026-12-15T00:00:00Z'),old=stamp('2025-11-30T00:00:00Z');
const owner='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
const issuer='https://identity.example.test',origin='https://app.example.test';
for(const [id,subject] of [[owner,'user_alpha'],[other,'user_beta']]){
 db.prepare('INSERT INTO accounts(id,created_at) VALUES (?,?)').run(id,old);
 db.prepare('INSERT INTO identities VALUES (?,?,?,?)').run(id,issuer,subject,old);
 db.prepare("INSERT INTO memberships(account_id,identity_id,role) VALUES (?,?,'owner')").run(id,id);
}
const before=db.prepare('SELECT * FROM accounts ORDER BY id').all();
db.exec(readFileSync(new URL('0009_retention_activity.sql',dir),'utf8'));
assert.deepEqual(db.prepare('SELECT * FROM accounts ORDER BY id').all(),before);
assert.equal(db.prepare('SELECT count(*) n FROM retention_activity').get().n,0);
class Statement{constructor(sql,args=[]){this.sql=sql;this.args=args}bind(...args){return new Statement(this.sql,args)}async first(){return db.prepare(this.sql).get(...this.args)||null}async all(){return {results:db.prepare(this.sql).all(...this.args)}}run(){return db.prepare(this.sql).run(...this.args)}}
const binding={prepare:s=>new Statement(s),async batch(list){db.exec('BEGIN');try{const result=list.map(s=>s.run());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
const store=new CustomerStore(binding);
const alpha={issuer,subject:'user_alpha'};
await observeActivity(store,alpha,other,old);
assert.equal(db.prepare('SELECT count(*) n FROM retention_activity').get().n,0);
await observeActivity(store,alpha,owner,old);
await observeActivity(store,alpha,owner,old-1);
assert.equal(db.prepare('SELECT last_activity_at n FROM retention_activity WHERE account_id=?').get(owner).n,old);
db.exec(readFileSync(new URL('0010_retention_review.sql',dir),'utf8'));
db.exec(readFileSync(new URL('0011_retention_notice_guard.sql',dir),'utf8'));
db.exec(readFileSync(new URL('0012_retention_withdrawal.sql',dir),'utf8'));
const facts=id=>db.prepare('SELECT * FROM retention_review_v3 WHERE account_id=?').get(id);
assert.equal(retentionDecision(facts(owner),now).state,'clearance_required');
assert.equal(retentionDecision(facts(other),now).state,'activity_unknown');
db.exec('SAVEPOINT synthetic');
db.prepare('INSERT INTO retention_review_evidence(account_id,never_used) VALUES (?,1)').run(other);
assert.equal(retentionDecision(facts(other),now).state,'manual_hold');
db.prepare('UPDATE retention_review_evidence SET identity_verified=1,legal_hold=0,privacy_clear=1,dispute_clear=1 WHERE account_id=?').run(other);
const free=facts(other);
assert.equal(retentionDecision(free,now).reviewAfter,addMonths(old,12));
const delivered={...free,verified_owner_active:1,invalid_through:null,notice_status:'verified',notice_at:now};
assert.equal(retentionDecision(delivered,now).state,'notice_wait');
assert.equal(retentionDecision(delivered,now+30*86400-1).state,'notice_wait');
assert.equal(retentionDecision(delivered,now+30*86400).state,'final_manual_review');
for(const [key,value] of Object.entries({legal_hold:1,identity_verified:0,privacy_clear:0,dispute_clear:0,identity_missing:null})){
 const field=key==='identity_missing'?'identity_verified':key;
 assert.equal(retentionDecision({...delivered,[field]:value},now).state,'manual_hold');
}
assert.equal(retentionDecision({...delivered,last_activity_at:now},now).state,'notice_invalidated');
assert.equal(retentionDecision({...delivered,notice_at:old},now).state,'notice_invalidated');
assert.equal(retentionDecision({...free,notice_status:'undeliverable'},now).state,'notice_blocked');
assert.equal(retentionDecision({...free,created_at:null},now).state,'activity_unknown');
db.prepare("INSERT INTO checkout_requests(id,account_id,sku,created_at) VALUES ('req',?,'assurance-professional',?)").run(owner,old);
db.prepare("INSERT INTO test_checkout_orders(id,account_id,sku,price_id,amount,currency,created_at,payment_intent_id) VALUES ('req',?,'assurance-professional','price_fixture',14900,'cad',?,'pi_fixture')").run(owner,old);
db.prepare("INSERT INTO test_payment_holds VALUES ('req','pi_fixture','refund',?)").run(old+100);
db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment','pi_fixture','revoked',?,NULL,?)").run(owner,old,old+200);
assert.equal(facts(other).refunded_at,null);
assert.equal(retentionDecision(facts(owner),now).reviewAfter,addMonths(old+200,12));
await observeActivity(store,alpha,owner,now);
assert.equal(retentionDecision(facts(owner),now).reviewAfter,addMonths(now,12));
db.exec("UPDATE test_payment_holds SET reason='dispute'");
assert.equal(retentionDecision(facts(owner),now).state,'manual_review');
db.exec('ROLLBACK TO synthetic; RELEASE synthetic');
db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment','pi_fixture','active',?,?,?)").run(owner,old-100,old,old);
let result=retentionDecision(facts(owner),now);
assert.equal(result.state,'clearance_required');
assert.equal(result.reviewAfter,stamp('2026-11-30T00:00:00Z'));
assert.equal(result.noticeNotBefore,result.reviewAfter-30*86400);
assert.equal(retentionDecision(facts(owner),result.noticeNotBefore-1).state,'retained');
assert.equal(retentionDecision(facts(owner),result.noticeNotBefore).state,'clearance_required');
const cleared={...facts(owner),identity_verified:1,verified_owner_active:1,legal_hold:0,dispute_clear:1,privacy_clear:1,notice_status:'none'};
assert.equal(retentionDecision(cleared,result.noticeNotBefore).state,'notice_review_due');
assert.equal(retentionDecision(cleared,now).state,'notice_and_legal_review_required');
for(const field of ['identity_verified','verified_owner_active','legal_hold','dispute_clear','privacy_clear','notice_status'])
 assert.equal(retentionDecision({...cleared,[field]:null},now).state,'clearance_required');
await observeActivity(store,alpha,owner,now);
assert.equal(retentionDecision(facts(owner),now).state,'retained');
assert.equal(retentionDecision(facts(owner),now).reviewAfter,stamp('2027-12-15T00:00:00Z'));
assert.equal(retentionDecision({...facts(owner),paid_until:now+100},now).state,'paid_access_active');
for(const field of ['payment_hold','revoked_access','other_or_pending_access'])assert.equal(retentionDecision({...facts(owner),[field]:1},now).state,'manual_review');
assert.equal(retentionDecision({...facts(owner),deletion_requested:1},now).state,'manual_deletion_request');
assert.equal(addMonths(stamp('2024-02-29T12:30:00Z'),12),stamp('2025-02-28T12:30:00Z'));
// No evidence can authorize erasure. Verify owner binding and hold transitions in SQL.
const reviewClock=now;
const late=reviewClock-31*86400;
const insertNotice=db.prepare("INSERT INTO retention_review_evidence(account_id,never_used,identity_verified,legal_hold,privacy_clear,dispute_clear,notice_status,notice_at,verified_owner_id) VALUES (?,1,1,0,1,1,'verified',?,?)");
db.exec('SAVEPOINT wrong_scope');
insertNotice.run(other,late,owner);
assert.equal(retentionDecision(facts(other),reviewClock).state,'manual_hold');
db.exec('ROLLBACK TO wrong_scope; RELEASE wrong_scope');
for(const change of [
 "UPDATE retention_review_evidence SET notice_status='none',notice_at=NULL",
 "UPDATE retention_review_evidence SET legal_hold=1; UPDATE retention_review_evidence SET legal_hold=0",
 "UPDATE retention_review_evidence SET dispute_clear=0; UPDATE retention_review_evidence SET dispute_clear=1",
 "UPDATE retention_review_evidence SET notice_status='undeliverable',notice_at=NULL",
 "UPDATE memberships SET status='revoked'; UPDATE memberships SET status='active'",
 "UPDATE memberships SET role='member'; UPDATE memberships SET role='owner'",
 "UPDATE identities SET subject='user_changed' WHERE subject='user_beta'",
 "UPDATE accounts SET status='suspended'; UPDATE accounts SET status='active'",
 "INSERT INTO privacy_requests(id,account_id,kind,created_at) VALUES ('review','"+other+"','deletion',1); UPDATE privacy_requests SET state='declined'"
]){
 db.exec('SAVEPOINT guard');
 insertNotice.run(other,late,other);
 assert.equal(retentionDecision(facts(other),reviewClock).state,'final_manual_review');
 db.exec(change);
 assert.notEqual(retentionDecision(facts(other),reviewClock).state,'final_manual_review');
 db.prepare("UPDATE retention_review_evidence SET identity_verified=1,verified_owner_id=?,privacy_clear=1,notice_status='verified',notice_at=? WHERE account_id=?").run(other,late,other);
 assert.equal(retentionDecision(facts(other),reviewClock).state,'notice_invalidated');
 for(const stale of [null,0]){
  assert.throws(()=>db.prepare('UPDATE retention_review_evidence SET invalid_through=? WHERE account_id=?').run(stale,other),/retention_boundary_regression/);
 }
 const fresh=Math.max(reviewClock,facts(other).invalid_through)+1;
 db.prepare("UPDATE retention_review_evidence SET notice_at=? WHERE account_id=?").run(fresh,other);
 assert.equal(retentionDecision(facts(other),fresh).state,'notice_wait');
 assert.equal(retentionDecision(facts(other),fresh+30*86400).state,'final_manual_review');
 db.exec('ROLLBACK TO guard; RELEASE guard');
}
const {privateKey,publicKey}=await generateKeyPair('RS256');
const env={AUTH_ISSUER:issuer,APP_ORIGIN:origin,AUTH_AUDIENCE:'efficiency-labs-api',ACCOUNTS_ENABLED:'true',DB:binding,RETENTION_TRACKING_ENABLED:'true',OPERATIONS_ENABLED:'true',OPERATOR_SUBJECT:'user_operator'};
const app=createWorker({keyResolver:publicKey});
async function req(path,subject,environment=env){
 const t=Math.floor(Date.now()/1000);
 const token=await new SignJWT({sub:subject,sid:'sess_fixture',iss:issuer,aud:env.AUTH_AUDIENCE,azp:origin,iat:t,nbf:t-1,exp:t+60}).setProtectedHeader({alg:'RS256'}).sign(privateKey);
 return app.fetch(new Request(origin+path,{headers:{authorization:'Bearer '+token,origin}}),environment);
}
assert.equal((await req('/api/operations/retention-review','user_alpha')).status,403);
assert.equal((await req('/api/operations/retention-review','user_operator',{...env,OPERATIONS_ENABLED:'false'})).status,403);
assert.equal((await req('/api/operations/retention-review','user_operator',{...env,RETENTION_TRACKING_ENABLED:'false'})).status,403);
assert.equal((await req('/api/operations/retention-review?after=invalid','user_operator')).status,400);
assert.equal((await req('/api/accounts','user_beta')).status,200);
assert.ok(facts(other).last_activity_at>=now);
db.exec('SAVEPOINT missing_guard; DROP TRIGGER retention_notice_withdrawn');
assert.equal((await req('/api/operations/retention-review','user_operator')).status,503);
db.exec('ROLLBACK TO missing_guard; RELEASE missing_guard');
db.exec('SAVEPOINT pagination');
for(let i=3;i<=101;i++)
 db.prepare('INSERT INTO accounts(id,created_at) VALUES (?,?)').run(owner.slice(0,-3)+String(i).padStart(3,'0'),old);
const firstPage=await (await req('/api/operations/retention-review','user_operator')).json();
assert.equal(firstPage.records.length,100);
assert.equal(firstPage.next,firstPage.records.at(-1).account);
const lastPage=await (await req('/api/operations/retention-review?after='+firstPage.next,'user_operator')).json();
assert.equal(lastPage.records.length,1);
assert.equal(lastPage.next,null);
assert.equal(new Set([...firstPage.records,...lastPage.records].map(row=>row.account)).size,101);
db.exec('ROLLBACK TO pagination; RELEASE pagination');
const reviewed=await req('/api/operations/retention-review','user_operator');
assert.equal(reviewed.status,200);const data=await reviewed.json();
assert.equal(data.records.length,2);assert.equal(data.noticeSent,false);assert.equal(data.deletionEnabled,false);
assert.equal(data.records.find(r=>r.account===other).state,'retained');
assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,2);
assert.equal(db.prepare('SELECT count(*) n FROM entitlements').get().n,1);
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
console.log('Retention activity, calendar boundaries, review holds, account isolation and operator-only non-destructive queue passed.');
