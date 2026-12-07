import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {generateKeyPair,SignJWT} from 'jose';
import {createWorker} from './worker.mjs';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');db.exec(readFileSync(new URL('./migrations/0001_foundation.sql',import.meta.url),'utf8'));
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
const request=async(path,{jwt,method='GET',origin=env.APP_ORIGIN,environment=env,base=env.APP_ORIGIN}={})=>{
 const headers={};if(jwt)headers.authorization='Bearer '+jwt;if(origin!==null)headers.origin=origin;
 return app.fetch(new Request(base+path,{method,headers}),environment);
};
const a=await token(),b=await token('user_beta');
assert.equal((await request('/api/health',{environment:{}})).status,200);
assert.deepEqual(await (await request('/api/config',{environment:{}})).json(),{enabled:false});
assert.equal((await request('/api/config',{environment:env})).status,503);
const publicKey='pk_test_'+btoa('identity.example.test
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
db.prepare("UPDATE memberships SET status='revoked' WHERE account_id=?").run(aa[0].id);
assert.equal((await request(path,{jwt:a})).status,403);
assert.deepEqual(await provision(a),[]);
assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
assert.equal((await request('/api/unknown',{jwt:a})).status,404);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,DB:null}})).status,503);
assert.equal((await request('/api/accounts',{jwt:b})).headers.get('cache-control'),'no-store');
console.log('JWT signature, issuer, audience, origin, expiration, provisioning, cross-account isolation, entitlement and fail-closed API tests passed (local SQLite adapter; not a real Clerk or D1 test).');
);
const cfg=await request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:publicKey}});
assert.deepEqual(await cfg.json(),{enabled:true,issuer:env.AUTH_ISSUER,publishableKey:publicKey});
assert.equal((await request('/api/config',{environment:{...env,CLERK_PUBLISHABLE_KEY:'pk_test_'+btoa('other.example.test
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
db.prepare("UPDATE memberships SET status='revoked' WHERE account_id=?").run(aa[0].id);
assert.equal((await request(path,{jwt:a})).status,403);
assert.deepEqual(await provision(a),[]);
assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
assert.equal((await request('/api/unknown',{jwt:a})).status,404);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,DB:null}})).status,503);
assert.equal((await request('/api/accounts',{jwt:b})).headers.get('cache-control'),'no-store');
console.log('JWT signature, issuer, audience, origin, expiration, provisioning, cross-account isolation, entitlement and fail-closed API tests passed (local SQLite adapter; not a real Clerk or D1 test).');
)}})).status,503);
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
db.prepare("UPDATE memberships SET status='revoked' WHERE account_id=?").run(aa[0].id);
assert.equal((await request(path,{jwt:a})).status,403);
assert.deepEqual(await provision(a),[]);
assert.equal(db.prepare('SELECT count(*) AS n FROM accounts').get().n,2);
assert.equal((await request('/api/unknown',{jwt:a})).status,404);
assert.equal((await request('/api/accounts',{jwt:a,environment:{...env,DB:null}})).status,503);
assert.equal((await request('/api/accounts',{jwt:b})).headers.get('cache-control'),'no-store');
console.log('JWT signature, issuer, audience, origin, expiration, provisioning, cross-account isolation, entitlement and fail-closed API tests passed (local SQLite adapter; not a real Clerk or D1 test).');
