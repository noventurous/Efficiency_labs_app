import {createRemoteJWKSet,jwtVerify} from 'jose';
import {identityKeyValid} from './deployment-boundary.mjs';
import {createWorker} from './worker.mjs';

const privateCache='private, no-store';
const deny=status=>new Response(null,{status,headers:{'cache-control':privateCache}});
const originPattern=/^https:\/\/efficiency-labs-acceptance\.[a-z0-9-]+\.workers\.dev$/;
const developmentIssuer=/^https:\/\/[a-z0-9-]+\.clerk\.accounts\.dev$/;

// Observe the account page's dependencies privately during acceptance.
// No reporting endpoint is registered for this group.
function accountPolicy(issuer){
 return [
  "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'",
  "script-src 'self' "+issuer+" https://challenges.cloudflare.com https://*.protect.clerk.com",
  "connect-src 'self' "+issuer+" https://*.protect.clerk.com:*",
  "frame-src https://challenges.cloudflare.com https://*.protect.clerk.com",
  "style-src 'self' 'unsafe-inline'", "worker-src 'self' blob:",
  "img-src 'self' data: blob: https://img.clerk.com", "font-src 'self' data:",
  "form-action 'self' "+issuer, "report-to el-private-review"
 ].join('; ');
}

// Static Assets uses an internal router, so ctx.access is unavailable here.
// Trust only the configured team and application, never a URL supplied by a token.
export function createAcceptanceWorker({accessKeys,clerkKeys}={}){
 const app=createWorker({keyResolver:clerkKeys});
 let team,keys;
 return {async fetch(request,env){
  const url=new URL(request.url);
  if(env.DEPLOYMENT_MODE!=='staging'||url.origin!==env.APP_ORIGIN||!originPattern.test(url.origin))return deny(403);
  const issuer=env.ACCEPTANCE_ACCESS_ISSUER,audience=env.ACCEPTANCE_ACCESS_AUDIENCE;
  if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!/^[a-f0-9]{64}$/.test(audience))return deny(503);
  const token=request.headers.get('cf-access-jwt-assertion');
  if(!token||token.length>16384||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))return deny(403);
  try{
   if(!accessKeys&&team!==issuer){
    keys=createRemoteJWKSet(new URL('/cdn-cgi/access/certs',issuer),{timeoutDuration:5000});
    team=issuer;
   }
   const {payload}=await jwtVerify(token,accessKeys||keys,{
    algorithms:['RS256'],issuer,audience,requiredClaims:['exp','iat','nbf','sub','type']
   });
   if(payload.type!=='app'||typeof payload.sub!=='string'||!payload.sub||payload.common_name!==undefined)return deny(403);
  }catch{return deny(403)}

  const api=url.pathname==='/api'||url.pathname.startsWith('/api/');
  if(api&&env.ACCOUNTS_ENABLED==='true'&&!(url.pathname==='/api/health'&&request.method==='GET')){
   if(env.DB||!developmentIssuer.test(env.AUTH_ISSUER)||
      !identityKeyValid(env,env.CLERK_PUBLISHABLE_KEY,env.AUTH_ISSUER))return deny(503);
   try{
    const row=await env.ACCEPTANCE_DB.prepare("SELECT worker FROM acceptance_fixture WHERE worker='efficiency-labs-acceptance'").first();
    if(!row)return deny(503);
   }catch{return deny(503)}
  }
  // Edge credentials never authenticate a workspace. Keep payment, notification,
  // logging and retention settings outside this Worker even on misconfiguration.
  const headers=new Headers(request.headers);
  for(const header of [...headers.keys()]){
   const name=header.toLowerCase();
   if(name==='cookie'||name.startsWith('cf-access-')||(!api&&name==='authorization'))headers.delete(header);
  }
  const response=await app.fetch(new Request(request,{headers}),{
   DEPLOYMENT_MODE:'staging',APP_ORIGIN:env.APP_ORIGIN,ASSETS:env.ASSETS,DB:env.ACCEPTANCE_DB,
   ACCOUNTS_ENABLED:env.ACCOUNTS_ENABLED,AUTH_AUDIENCE:'efficiency-labs-api',AUTH_ISSUER:env.AUTH_ISSUER,
   CLERK_PUBLISHABLE_KEY:env.CLERK_PUBLISHABLE_KEY,CLERK_JS_INTEGRITY:env.CLERK_JS_INTEGRITY,CLERK_UI_INTEGRITY:env.CLERK_UI_INTEGRITY,
   ACCOUNT_RATE_LIMIT_MODE:'required',ACCOUNT_READ_LIMIT:env.ACCOUNT_READ_LIMIT,ACCOUNT_WRITE_LIMIT:env.ACCOUNT_WRITE_LIMIT,
   OPERATIONS_ENABLED:env.OPERATIONS_ENABLED,OPERATOR_SUBJECT:env.OPERATOR_SUBJECT
  });
  const result=new Response(response.body,response);
  result.headers.set('cache-control',privateCache);
  if(['/customer','/customer.html'].includes(url.pathname)&&result.ok&&
     env.ACCOUNTS_ENABLED==='true'&&developmentIssuer.test(env.AUTH_ISSUER)&&
     identityKeyValid(env,env.CLERK_PUBLISHABLE_KEY,env.AUTH_ISSUER)){
   result.headers.set('content-security-policy-report-only',accountPolicy(env.AUTH_ISSUER));
  }
  return result;
 }};
}
export default createAcceptanceWorker();
