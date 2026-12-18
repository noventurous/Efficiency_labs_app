import assert from 'node:assert/strict';
import {backup,DatabaseSync} from 'node:sqlite';
import {mkdtemp,rm,chmod} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Synthetic database only; never accept a remote database or arbitrary path.
// Compare schema and every row before/after restoring a backup into an isolated database.
export async function recoveryExercise(source){
 const dir=await mkdtemp(join(tmpdir(),'el-recovery-'));
 await chmod(dir,0o700);
 let restored;
 const tables=source.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map(r=>r.name);
 const quote=name=>'"'+name.replaceAll('"','""')+'"';
 const state=db=>({
  schema:db.prepare("SELECT type,name,tbl_name,sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all(),
  data:tables.map(name=>[name,db.prepare('SELECT * FROM '+quote(name)).all().map(r=>JSON.stringify(r)).sort()])
 });
 try{
  const expected=state(source);
  for(const name of ['accounts','entitlements','payment_events','test_checkout_orders','test_payment_holds','assurance_snapshots','assurance_actions','privacy_requests','retention_activity','retention_review_evidence']){
   assert.ok(source.prepare('SELECT count(*) AS n FROM '+quote(name)).get().n>0,'Missing synthetic recovery fixture '+name);
  }
  const path=join(dir,'backup.sqlite');
  await backup(source,path);await chmod(path,0o600);
  restored=new DatabaseSync(':memory:');
  const disk=new DatabaseSync(path,{readOnly:true});
  try{assert.deepEqual(state(disk),expected);
   // A logical restore into a fresh in-memory database avoids overwriting any source.
   const schema=expected.schema;
   restored.exec('PRAGMA foreign_keys=OFF');
   for(const item of schema.filter(x=>x.type==='table'))restored.exec(item.sql);
   for(const name of tables){
    for(const row of disk.prepare('SELECT * FROM '+quote(name)).all()){
     const keys=Object.keys(row);
     restored.prepare('INSERT INTO '+quote(name)+' ('+keys.map(quote).join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')').run(...Object.values(row));
    }
   }
   for(const item of schema.filter(x=>x.type!=='table'&&x.sql))restored.exec(item.sql);
   restored.exec('PRAGMA foreign_keys=ON');
  }finally{disk.close()}
  assert.deepEqual(state(restored),expected);
  assert.deepEqual(restored.prepare('PRAGMA integrity_check').all().map(r=>r.integrity_check),['ok']);
  assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(),[]);
  assert.equal(restored.prepare("SELECT state FROM entitlements WHERE source_id='pi_fixture'").get().state,'revoked');
  // Check the restored review view and triggers, including the deployment barrier.
  const pending=restored.prepare('SELECT * FROM retention_review_v3 WHERE deletion_requested=1').get();
  assert.equal(pending.invalid_through,123);
  assert.equal(pending.legal_hold,1);
  assert.equal(pending.last_activity_at,pending.created_at);
  assert.throws(()=>restored.exec('UPDATE retention_review_evidence SET invalid_through=NULL'),/retention_boundary_regression/);
  assert.throws(()=>restored.exec("INSERT INTO deployment_boundary VALUES(1,'production','https://app.example.test','https://id.example.test')"),/production_requires_fresh_database/);
  assert.deepEqual(state(restored),expected);
  assert.deepEqual(state(source),expected);
  console.log('Recovery exercise PASS: isolated SQLite backup and restore, all schema/rows matched, foreign keys and integrity verified, refunded entitlement stayed revoked. No remote data accessed.');
 }finally{restored?.close();await rm(dir,{recursive:true,force:true})}
}
