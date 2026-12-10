import {HttpError,authConfig} from './identity.mjs';
export const production=env=>env.DEPLOYMENT_MODE==='production';
export function deploymentMode(env){
 if(env.DEPLOYMENT_MODE!==undefined&&!['staging','production'].includes(env.DEPLOYMENT_MODE))throw new HttpError(503,'deployment_mode_invalid');
 return production(env)?'production':'staging';
}
export function identityKeyValid(env,key,issuer){
 const prefix=production(env)?'pk_live_':'pk_test_';
 try{return typeof key==='string'&&key.startsWith(prefix)&&/^[A-Za-z0-9_+=/-]+$/.test(key)&&atob(key.slice(prefix.length)).replace(/\$$/,'')===new URL(issuer).host}catch{return false}
}
export async function verifyDeployment(env){
 const mode=deploymentMode(env),cfg=authConfig(env);
 const db=env.DB;
 if(!db?.prepare)throw new HttpError(503,'database_not_configured');
 // Existing staging databases may predate migration 0008; a marked production DB may never serve staging.
 const table=await db.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name='deployment_boundary'").first();
 const row=table?await db.prepare("SELECT mode,origin,issuer FROM deployment_boundary WHERE id=1").first():null;
 if(mode==='production'){
  if(!row||row.mode!==mode||row.origin!==cfg.origin||row.issuer!==cfg.issuer||!identityKeyValid(env,env.CLERK_PUBLISHABLE_KEY,cfg.issuer)||!cfg.origin.startsWith('https://')||env.ACCOUNT_RATE_LIMIT_MODE!=='required'||env.STRIPE_TEST_ENABLED==='true'||env.STRIPE_TEST_SECRET_KEY||env.STRIPE_TEST_WEBHOOK_SECRET)
   throw new HttpError(503,'production_boundary_denied');
 }else if(row||env.STRIPE_LIVE_ENABLED==='true'||env.STRIPE_LIVE_WEBHOOKS_ENABLED==='true'||env.STRIPE_LIVE_SECRET_KEY||env.STRIPE_LIVE_WEBHOOK_SECRET)throw new HttpError(503,'staging_boundary_denied');
 return mode;
}
