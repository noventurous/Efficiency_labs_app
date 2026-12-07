import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPair,SignJWT} from 'jose';
import {createWorker} from './worker.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');db.exec(readFileSync(new URL('./migrations/0001_foundation.sql',import.meta.url),'utf8'));
db.exec(readFileSync(new URL('./migrations/0002_assurance_snapshots.sql',import.meta.url),'utf8'));
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Statement(this.sql,args)}
 async first(){return db.prepare(this.sql).get(...this.args)||null}
 async all(){return {results:db.prepare(this.sql).all(...this.args)}}
 run(){return db.prepare(this.sql).run(...this.args)}
}
const binding={prepare:s=>new Statement(s),async batch(list){db.exec('BEGIN');try{const res=list.map(s=>s.run());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}};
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
assert.equal((await request('/api/health',{environment:{}})).status,200);
assert.deepEqual(await (await request('/api/config',{environment:{}})).json(),{enabled:false});
assert.equal((await request('/api/config',{environment:env})).status,503);
const publishable='pk_test_'+btoa('identity.example.test$');
const cfg=await request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:publishable}});
assert.deepEqual(await cfg.json(),{enabled:true,issuer:env.AUTH_ISSUER,publishableKey:publishable});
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
const input={projectCode:'AI-PILOT-01',controls};
assert.equal((await request(snapshots,{jwt:a})).status,403);
assert.equal((await request(snapshots,{jwt:b})).status,403);
db.prepare("INSERT INTO entitlements VALUES (?,'assurance-professional','payment','pi_assurance','active',?,NULL,?)").run(aa[0].id,t-5,t);
assert.equal((await request(snapshots,{jwt:a})).status,403);
db.exec("UPDATE products SET enabled=1 WHERE sku='assurance-professional'");
assert.deepEqual(await (await request(snapshots,{jwt:a})).json(),{snapshots:[]});
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,score:100}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'private customer name'}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,controls:{...controls,A01:'certified'}}})).status,400);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:{...input,projectCode:'X'.repeat(5000)}})).status,413);
assert.equal((await request(snapshots,{jwt:b,method:'POST',body:input})).status,403);
const first=await request(snapshots,{jwt:a,method:'POST',body:{...input,controls:{...controls,A01:'unknown'}}});
assert.equal(first.status,201);const f=(await first.json()).snapshot;assert.equal(f.recommendation,'HOLD');assert.equal(f.critical_gaps,1);assert.equal(f.score,88);
const second=await request(snapshots,{jwt:a,method:'POST',body:input});assert.equal(second.status,201);
const history=(await (await request(snapshots,{jwt:a})).json()).snapshots;assert.equal(history.length,2);assert.equal(history[0].score,100);assert.equal(history[0].recommendation,'READY FOR EVIDENCE REVIEW');assert.equal(history[1].id,f.id);
assert.equal((await request(snapshots,{jwt:b})).status,403);
db.exec("UPDATE entitlements SET state='revoked' WHERE source_id='pi_assurance'");
assert.equal((await request(snapshots,{jwt:a})).status,403);
assert.equal((await request(snapshots,{jwt:a,method:'POST',body:input})).status,403);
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
