import {HttpError} from './identity.mjs';
// Verification only. Not connected to a public endpoint or fulfillment yet.
// Use exact bytes, the endpoint-specific secret and Web Crypto's HMAC verification.
const encoder=new TextEncoder();
const MAX_BYTES=256*1024;
export async function verifyStripeEvent(request,secret,now=Math.floor(Date.now()/1000),live=false){
 if(typeof secret!=='string'||!secret.startsWith('whsec_')||secret.length<16)throw new HttpError(503,'stripe_not_configured');
 const sig=request.headers.get('stripe-signature')||'';
 if(!sig||sig.length>4096)throw new HttpError(400,'invalid_signature');
 const fields=sig.split(',').map(p=>p.trim());
 const times=fields.filter(p=>p.startsWith('t=')).map(p=>p.slice(2));
 const signatures=fields.filter(p=>p.startsWith('v1=')).map(p=>p.slice(3)).filter(p=>/^[0-9a-f]{64}$/i.test(p));
 if(times.length!==1||!/^\d{1,12}$/.test(times[0])||!signatures.length||signatures.length>10)throw new HttpError(400,'invalid_signature');
 const t=Number(times[0]);if(!Number.isSafeInteger(t)||Math.abs(now-t)>300)throw new HttpError(400,'signature_expired');
 if(Number(request.headers.get('content-length'))>MAX_BYTES)throw new HttpError(413,'request_too_large');
 const reader=request.body?.getReader();if(!reader)throw new HttpError(400,'invalid_event');
 let chunks=[],size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw new HttpError(413,'request_too_large')}chunks.push(value)}
 const prefix=encoder.encode(times[0]+'.'),message=new Uint8Array(prefix.length+size);message.set(prefix);let offset=prefix.length;
 for(const chunk of chunks){message.set(chunk,offset);offset+=chunk.byteLength}
 const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 const matches=await Promise.all(signatures.map(s=>crypto.subtle.verify('HMAC',key,Uint8Array.from(s.match(/../g),p=>parseInt(p,16)),message)));
 if(!matches.some(Boolean))throw new HttpError(400,'invalid_signature');
 let event;try{event=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(message.subarray(prefix.length)))}catch{throw new HttpError(400,'invalid_event')}
 if(!event||event.object!=='event'||typeof event.id!=='string'||!/^evt_[A-Za-z0-9_]{1,180}$/.test(event.id)||typeof event.type!=='string'||!Number.isSafeInteger(event.created)||event.created<0||event.livemode!==live||!event.data?.object)throw new HttpError(400,'invalid_test_event');
 return event;
}
