import {exportWorkspace,requestDeletion,operationsSummary} from './privacy.mjs';
import {retentionReview} from './retention.mjs';
import {createTestCheckout,fulfillTestCheckout,testBillingStatus,createTestPortal,purchaseReceipt} from './test-checkout.mjs';
import {listActions,saveAction} from './assurance-actions.mjs';
import {listSnapshots,saveSnapshot} from './assurance-snapshots.mjs';
import {authenticate,authConfig,HttpError} from './identity.mjs';
import {CustomerStore} from './store.mjs';
import {enforceAccountRateLimit} from './rate-limit.mjs';
import {identityKeyValid,verifyAccountSettings,verifyDeployment} from './deployment-boundary.mjs';
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'",'permissions-policy':'camera=(), microphone=(), geolocation=()'}});
const fail=(status,code)=>reply({error:code},status);
export function createWorker({keyResolver,stripeFetch=(input,init)=>globalThis.fetch(input,init)}={}){
 const route=async(request,env)=>{
  const url=new URL(request.url),path=url.pathname;
  if(path!=='/api'&&!path.startsWith('/api/')){
   if(env.ASSETS)return env.ASSETS.fetch(request);
   return fail(404,'not_found');
  }
  if(path==='/api/health'&&request.method==='GET'){
   // Liveness cannot establish purchase authorization or provider readiness.
   const configured=[env.STRIPE_LIVE_ENABLED,env.STRIPE_LIVE_WEBHOOKS_ENABLED,env.STRIPE_TEST_ENABLED].includes('true');
   return reply({service:'efficiency-labs',status:'ok',commerce:configured?'restricted':'disabled'});
  }
  if(path==='/api/config'&&request.method==='GET'){
   if(env.ACCOUNTS_ENABLED!=='true')return reply({enabled:false});
   try{
    verifyAccountSettings(env);
    const cfg=authConfig(env),key=env.CLERK_PUBLISHABLE_KEY;
    if(url.origin!==cfg.origin||!identityKeyValid(env,key,cfg.issuer))
     return fail(503,'identity_not_configured');
    const mode=await verifyDeployment(env);
    const ui=env.CLERK_UI_INTEGRITY,js=env.CLERK_JS_INTEGRITY;
    const pinned=ui!==undefined||js!==undefined;
    if(pinned&&![ui,js].every(value=>typeof value==='string'&&/^sha384-[A-Za-z0-9+/]{64}$/.test(value)))
     return fail(503,'identity_not_configured');
    return reply({enabled:true,...(pinned?{integrity:{ui,js}}:{}),issuer:cfg.issuer,publishableKey:key,...(mode==='production'?{mode:'production'}:{})});
   }catch{return fail(503,'identity_not_configured')}
  }
  try{
   if(env.ACCOUNTS_ENABLED!=='true')return fail(503,'accounts_disabled');
   const mode=await verifyDeployment(env),billingMode=mode==='production'?'live':'test';
   if(['/api/stripe/test-webhook','/api/stripe/live-webhook'].includes(path)){
    if(path!=='/api/stripe/'+billingMode+'-webhook')return fail(404,'not_found');
    if(request.method!=='POST'||url.origin!==authConfig(env).origin)return fail(403,'webhook_denied');
    return reply(await fulfillTestCheckout(new CustomerStore(env.DB),request,env,stripeFetch));
   }
   verifyAccountSettings(env);
   const cfg=authConfig(env);
   if(url.origin!==cfg.origin|| (request.headers.has('origin')&&request.headers.get('origin')!==cfg.origin))
    return fail(403,'origin_denied');
   if(!['GET','POST'].includes(request.method))return fail(405,'method_not_allowed');
   if(request.method==='POST'&&request.headers.get('origin')!==cfg.origin)return fail(403,'origin_required');
   const principal=await authenticate(request,env,keyResolver);
   await enforceAccountRateLimit(env,principal,request.method);
   const store=new CustomerStore(env.DB,{production:mode==='production',trackActivity:env.RETENTION_TRACKING_ENABLED==='true'});
   if(path==='/api/accounts'&&request.method==='GET')return reply({accounts:await store.accounts(principal)});
   if(path==='/api/accounts/provision'&&request.method==='POST')return reply({accounts:await store.provision(principal)},200);
   if(path==='/api/operations/summary'&&request.method==='GET')return reply(await operationsSummary(store,principal,env));
   if(path==='/api/operations/retention-review'&&request.method==='GET')return reply(await retentionReview(store,principal,env,url.searchParams.get('after')));
   const privacy=/^\/api\/accounts\/([0-9a-f-]{36})\/(workspace-export|deletion-request|test-portal|live-portal|test-receipt|live-receipt)$/.exec(path);
   if(privacy){
    if(privacy[2]==='workspace-export'&&request.method==='GET')return reply(await exportWorkspace(store,principal,privacy[1],billingMode));
    if(privacy[2]==='deletion-request'&&request.method==='POST')return reply({request:await requestDeletion(store,principal,privacy[1],request)},202);
    if(privacy[2]===billingMode+'-portal'&&request.method==='POST')return reply(await createTestPortal(store,principal,privacy[1],env,stripeFetch));
    if(privacy[2]===billingMode+'-receipt'&&request.method==='POST')return reply(await purchaseReceipt(store,principal,privacy[1],env,stripeFetch));
   }
   const checkout=/^\/api\/accounts\/([0-9a-f-]{36})\/(test-checkout|live-checkout)$/.exec(path);
   if(checkout&&checkout[2]!==billingMode+'-checkout')return fail(404,'not_found');
   if(checkout&&request.method==='GET')return reply(await testBillingStatus(store,principal,checkout[1],env));
   if(checkout&&request.method==='POST')return reply(await createTestCheckout(store,principal,checkout[1],env,stripeFetch,request.headers.get('x-offer-version')));
   const snapshots=/^\/api\/accounts\/([0-9a-f-]{36})\/assurance-snapshots$/.exec(path);
   if(snapshots&&request.method==='GET')return reply({snapshots:await listSnapshots(store,principal,snapshots[1])});
   if(snapshots&&request.method==='POST')return reply({snapshot:await saveSnapshot(store,principal,snapshots[1],request)},201);
   const actions=/^\/api\/accounts\/([0-9a-f-]{36})\/assurance-actions$/.exec(path);
   if(actions&&request.method==='GET')return reply({actions:await listActions(store,principal,actions[1])});
   if(actions&&request.method==='POST')return reply({action:await saveAction(store,principal,actions[1],request)});
   const members=/^\/api\/accounts\/([0-9a-f-]{36})\/members$/.exec(path);
   if(members&&request.method==='GET')return reply({members:await store.listMembers(principal,members[1])});
   const revoke=/^\/api\/accounts\/([0-9a-f-]{36})\/members\/([0-9a-f-]{36})\/revoke$/.exec(path);
   if(revoke&&request.method==='POST')return reply({member:await store.revokeMember(principal,revoke[1],revoke[2])});
   const m=/^\/api\/accounts\/([0-9a-f-]{36})\/access\/([a-z0-9-]{1,80})$/.exec(path);
   if(m&&request.method==='GET'){
    const grant=await store.activeGrant(principal,m[1],m[2]);
    const allowed=Boolean(grant);
    const historyAvailable=m[2]==='assurance-professional'&&!allowed&&await store.canReadHistory(principal,m[1]);
    const term=m[2]==='assurance-professional'&&Number.isSafeInteger(grant?.valid_until)
     ?{validUntil:grant.valid_until,serverTime:Math.floor(Date.now()/1000)}:{};
    return reply({sku:m[2],allowed,historyAvailable,...term});
   }
   return fail(404,'not_found');
  }catch(e){
   if(e instanceof HttpError){
    if(e.status===429){const response=fail(429,e.code);response.headers.set('retry-after','60');return response}
    return fail(e.status,e.code);
   }
   // Do not include tokens, request bodies, SQL diagnostics or customer identifiers in logs.
   return fail(503,'service_unavailable');
  }
 };
 return {async fetch(request,env){
  const start=Date.now();
  const response=await route(request,env);
  if(env.OPS_LOG_ENABLED==='true'&&response.status>=500){
   const path=new URL(request.url).pathname;
   // Fixed route categories only; never log URLs, query strings, account IDs,
   // bodies, credentials, IPs or upstream responses. No third-party collector.
   if(path==='/api'||path.startsWith('/api/')){
    const group=path.startsWith('/api/stripe/')?'payment-webhook':path.endsWith('-checkout')?'checkout':path.startsWith('/api/accounts')?'account':path==='/api/config'?'identity-config':'other';
    console.error(JSON.stringify({event:'el_api_failure',group,status:response.status,durationMs:Math.max(0,Date.now()-start)}));
   }
  }
  return response;
 }};
}
export default createWorker();
