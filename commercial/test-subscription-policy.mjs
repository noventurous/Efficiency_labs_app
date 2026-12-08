import assert from 'node:assert/strict';
import {subscriptionDecision as decide} from './subscription-policy.mjs';
const t=1765000000,start=t-10,end=t+30*86400;
const binding={subscriptionId:'sub_fixture',customerId:'cus_fixture',priceId:'price_fixture',productId:'prod_fixture',sku:'auditpilot-pro',currency:'cad',amount:9700,interval:'month'};
const price={id:binding.priceId,product:binding.productId,type:'recurring',currency:'cad',unit_amount:9700,recurring:{interval:'month',interval_count:1}};
const item={id:'si_fixture',quantity:1,current_period_start:start,current_period_end:end,price};
const sub={id:binding.subscriptionId,customer:binding.customerId,livemode:false,status:'active',pause_collection:null,ended_at:null,latest_invoice:'in_fixture',items:{has_more:false,data:[item]}};
const line={pricing:{price_details:{price:binding.priceId}},parent:{subscription_item_details:{subscription_item:item.id}},period:{start,end},quantity:1,amount:9700};
const inv={id:'in_fixture',customer:binding.customerId,livemode:false,parent:{subscription_details:{subscription:sub.id}},status:'paid',currency:'cad',amount_paid:9700,amount_remaining:0,lines:{has_more:false,data:[line]}};
assert.deepEqual(decide(binding,sub,inv,t),{state:'active',reason:'paid_period',validFrom:start,validUntil:end});
assert.equal(decide(binding,{...sub,cancel_at_period_end:true,cancel_at:end},inv,t).validUntil,end);
assert.equal(decide(binding,{...sub,cancel_at:t+10},inv,t).validUntil,t+10);
for(const status of ['past_due','unpaid','canceled','incomplete','incomplete_expired','trialing','paused'])assert.equal(decide(binding,{...sub,status},inv,t).state,'revoked');
for(const [b,s,i,n] of [
 [{...binding,riskHold:true},sub,inv,t],
 [binding,{...sub,customer:'cus_other'},inv,t],
 [binding,{...sub,livemode:true},inv,t],
 [binding,{...sub,pause_collection:{}},inv,t],
 [binding,{...sub,items:{has_more:true,data:[item]}},inv,t],
 [binding,{...sub,items:{has_more:false,data:[{...item,price:{...price,id:'price_other'}}]}},inv,t],
 [binding,sub,{...inv,status:'open'},t],
 [binding,sub,{...inv,amount_paid:0},t],
 [binding,sub,{...inv,customer:'cus_other'},t],
 [binding,sub,{...inv,lines:{has_more:false,data:[{...line,period:{start:start-100,end:start}}]}},t],
 [binding,sub,inv,end],
 [binding,{...sub,cancel_at:t},inv,t]
])assert.equal(decide(b,s,i,n).state,'revoked');
console.log('Subscription policy: paid period, cancellation, expiry, failed payment, wrong account/price/period and risk hold tests passed. No subscription creation or live reconciliation enabled.');
