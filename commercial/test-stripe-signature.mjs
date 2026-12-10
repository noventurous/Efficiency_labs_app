import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {verifyStripeEvent} from './stripe-signature.mjs';
const secret='whsec_fixture_not_a_real_key',now=1765000000;
const evt={id:'evt_fixture',object:'event',type:'checkout.session.completed',created:now-20,livemode:false,data:{object:{id:'cs_test_fixture'}}};
const raw=JSON.stringify(evt,null,2),sign=(body,t=now,key=secret)=>createHmac('sha256',key).update(t+'.').update(body).digest('hex');
const req=(body,header)=>new Request('https://fixture.invalid/api/stripe/webhook',{method:'POST',headers:{'stripe-signature':header,'content-type':'application/json'},body});
const header=(body,t=now,key=secret)=>'t='+t+',v1='+sign(body,t,key);
assert.deepEqual(await verifyStripeEvent(req(raw,header(raw)),secret,now),evt);
assert.deepEqual(await verifyStripeEvent(req(raw,'v0=old,t='+now+',v1='+'0'.repeat(64)+',v1='+sign(raw)+',future=ignored'),secret,now),evt);
for(const [body,h,status] of [
 [JSON.stringify(evt),header(raw),400],
 [raw,header(raw,now-301),400],
 [raw,header(raw,now+301),400],
 [raw,header(raw,now,'whsec_wrong_fixture'),400],
 [raw,'t='+now+',v0='+sign(raw),400],
 [raw,'t='+now+','+header(raw),400],
 ['not JSON',header('not JSON'),400],
 [JSON.stringify({...evt,livemode:true}),header(JSON.stringify({...evt,livemode:true})),400],
 ['X'.repeat(262145),header('X'.repeat(262145)),413]
])await assert.rejects(verifyStripeEvent(req(body,h),secret,now),e=>e.status===status);
await assert.rejects(verifyStripeEvent(req(raw,header(raw)),'',now),e=>e.status===503);
console.log('Stripe signature verification tests passed: raw-body integrity, signature rotation, timestamp tolerance, malformed events, live-mode rejection, and size cap.');

const liveRaw=JSON.stringify({...evt,livemode:true});
assert.equal((await verifyStripeEvent(req(liveRaw,header(liveRaw)),secret,now,true)).livemode,true);
await assert.rejects(verifyStripeEvent(req(raw,header(raw)),secret,now,true),e=>e.status===400);
