// Pure, fail-closed entitlement policy for an explicitly bound test subscription.
// This module does not create subscriptions or grant access in the Worker.
const id=(value,prefix)=>typeof value==='string'&&value.startsWith(prefix)&&/^[A-Za-z0-9_]{5,200}$/.test(value);
const integer=Number.isSafeInteger;
export function subscriptionDecision(binding,sub,invoice,now){
 const denied=reason=>({state:'revoked',reason,validUntil:null});
 if(!integer(now)||!binding||!id(binding.subscriptionId,'sub_')||!id(binding.customerId,'cus_')||!id(binding.priceId,'price_')||!id(binding.productId,'prod_')||!['auditpilot-pro','auditpilot-firm'].includes(binding.sku))return denied('binding_invalid');
 if(!sub||sub.id!==binding.subscriptionId||sub.customer!==binding.customerId||sub.livemode!==false)return denied('subscription_mismatch');
 if(binding.riskHold===true)return denied('payment_review');
 if(sub.status!=='active'||sub.pause_collection!=null||sub.ended_at!=null)return denied('subscription_inactive');
 const items=sub.items;
 if(items?.has_more!==false||items.data?.length!==1)return denied('item_mismatch');
 const item=items.data[0],price=item.price;
 if(item.quantity!==1||price?.id!==binding.priceId||price.product!==binding.productId||price.type!=='recurring'||price.currency!==binding.currency||price.unit_amount!==binding.amount||price.recurring?.interval!==binding.interval||price.recurring?.interval_count!==1)return denied('price_mismatch');
 const start=item.current_period_start,end=item.current_period_end;
 if(!integer(start)||!integer(end)||start>now||end<=now||end<=start||end-start>367*86400)return denied('period_invalid');
 if(!invoice||invoice.livemode!==false||!id(invoice.id,'in_')||invoice.id!==sub.latest_invoice||invoice.customer!==binding.customerId||invoice.parent?.subscription_details?.subscription!==sub.id||invoice.status!=='paid'||invoice.currency!==binding.currency||invoice.amount_paid!==binding.amount||invoice.amount_remaining!==0)return denied('invoice_unverified');
 if(invoice.lines?.has_more!==false||invoice.lines.data?.length!==1)return denied('invoice_lines_unverified');
 const line=invoice.lines.data[0];
 if(line.pricing?.price_details?.price!==binding.priceId||line.parent?.subscription_item_details?.subscription_item!==item.id||line.period?.start!==start||line.period?.end!==end||line.quantity!==1||line.amount!==binding.amount)return denied('invoice_period_unverified');
 // Cancellation at period end keeps access only to the paid period. Immediate
 // cancellation, past_due, trialing, paused and unpaid states are denied.
 const until=sub.cancel_at==null?end:Math.min(end,sub.cancel_at);
 if(!integer(until)||until<=now)return denied('cancelled');
 return {state:'active',reason:'paid_period',validFrom:start,validUntil:until};
}
