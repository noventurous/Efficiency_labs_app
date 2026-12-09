import {HttpError} from './identity.mjs';

// Optional on existing staging deployments. Explicitly required when configured.
// Provider limits are approximate and local to a Cloudflare location, not global quotas.
export async function enforceAccountRateLimit(env,principal,method){
 const mode=env.ACCOUNT_RATE_LIMIT_MODE;
 if(mode===undefined||mode==='disabled')return;
 if(mode!=='required')throw new HttpError(503,'rate_limit_unavailable');
 const binding=method==='GET'?env.ACCOUNT_READ_LIMIT:env.ACCOUNT_WRITE_LIMIT;
 if(typeof binding?.limit!=='function')throw new HttpError(503,'rate_limit_unavailable');
 // Stable authenticated identity; token rotation and changing account/path cannot reset the bucket.
 // Hash the identifier to avoid exposing raw subjects to the limiter.
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([principal.issuer,principal.subject])));
 const key=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 let result;
 try{result=await binding.limit({key})}catch{throw new HttpError(503,'rate_limit_unavailable')}
 if(result?.success===false)throw new HttpError(429,'rate_limited');
 if(result?.success!==true)throw new HttpError(503,'rate_limit_unavailable');
}
