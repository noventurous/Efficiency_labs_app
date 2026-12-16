import {HttpError} from './identity.mjs';
// Calendar months in UTC, with end-of-month clamping. No early deletion in leap years.
export function addMonths(timestamp,months){
 if(!Number.isSafeInteger(timestamp)||timestamp<0||!Number.isSafeInteger(months)||months<0)throw new Error('invalid_retention_date');
 const date=new Date(timestamp*1000),day=date.getUTCDate();
 if(!Number.isFinite(date.getTime()))throw new Error('invalid_retention_date');
 date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+months);
 const end=new Date(date);end.setUTCMonth(end.getUTCMonth()+1);end.setUTCDate(0);
 date.setUTCDate(Math.min(day,end.getUTCDate()));
 return Math.floor(date.getTime()/1000);
}
// Classification only. None of these states authorizes notice delivery or deletion.
export function retentionDecision(row,now){
 const review=state=>({state,noticeNotBefore:null,reviewAfter:null});
 if(!Number.isSafeInteger(now)||now<0)throw new Error('invalid_retention_clock');
 if(row.deletion_requested)return review('manual_deletion_request');
 if(row.status!=='active'||row.payment_hold||row.revoked_access||row.other_or_pending_access)return review('manual_review');
 if(row.paid_until!==null&&row.paid_until>now)return review('paid_access_active');
 if(!Number.isSafeInteger(row.last_activity_at)||row.last_activity_at<row.created_at||row.last_activity_at>now)return review('activity_unknown');
 if(row.paid_until===null){
  return review(row.entitlement_history||row.checkout_history||row.billing_history?'manual_billing_review':'free_account_policy_pending');
 }
 if(!Number.isSafeInteger(row.paid_until)||row.paid_until<0)return review('manual_review');
 const reviewAfter=addMonths(Math.max(row.paid_until,row.last_activity_at),12);
 const noticeNotBefore=reviewAfter-30*86400;
 return {state:now>=reviewAfter?'notice_and_legal_review_required':now>=noticeNotBefore?'notice_review_due':'retained',noticeNotBefore,reviewAfter};
}
export async function observeActivity(store,principal,account=null,now=Math.floor(Date.now()/1000)){
 if(!Number.isSafeInteger(now)||now<0)throw new Error('invalid_retention_clock');
 // Only verified active members of active accounts can affect activity; no backdating.
 const scope=account===null?'':' AND a.id=?';
 const args=[now,principal.issuer,principal.subject,...(account===null?[]:[account])];
 await store.statement("INSERT INTO retention_activity(account_id,last_activity_at) SELECT a.id,? FROM accounts a JOIN memberships m ON m.account_id=a.id JOIN identities i ON i.id=m.identity_id WHERE a.status='active' AND m.status='active' AND i.issuer=? AND i.subject=?"+scope+" ON CONFLICT(account_id) DO UPDATE SET last_activity_at=excluded.last_activity_at WHERE excluded.last_activity_at>retention_activity.last_activity_at RETURNING account_id",...args).all();
}
export async function retentionReview(store,principal,env,after){
 // Same independent operator identity check as operations summary. No customer access.
 if(env.OPERATIONS_ENABLED!=='true'||env.RETENTION_TRACKING_ENABLED!=='true'||typeof env.OPERATOR_SUBJECT!=='string'||!/^user_[A-Za-z0-9_-]{1,180}$/.test(env.OPERATOR_SUBJECT)||principal.subject!==env.OPERATOR_SUBJECT||principal.issuer!==env.AUTH_ISSUER)throw new HttpError(403,'operator_required');
 if(after!==null&&!/^[0-9a-f-]{36}$/.test(after))throw new HttpError(400,'invalid_cursor');
 const now=Math.floor(Date.now()/1000);
 const rows=(await store.statement("SELECT * FROM retention_review_facts WHERE account_id>? ORDER BY account_id LIMIT 101",after||'').all()).results||[];
 const page=rows.slice(0,100);
 return {asOf:now,records:page.map(row=>({account:row.account_id,...retentionDecision(row,now)})),next:rows.length>100?page[99].account_id:null,noticeSent:false,deletionEnabled:false};
}
