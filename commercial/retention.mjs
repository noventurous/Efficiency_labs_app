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
 if(row.status!=='active'||row.other_or_pending_access)return review('manual_review');
 const valid=t=>Number.isSafeInteger(t)&&t>=row.created_at&&t<=now;
 if(!Number.isSafeInteger(row.created_at)||row.created_at<0||row.created_at>now)return review('activity_unknown');
 const free=row.paid_until===null&&!row.entitlement_history&&!row.checkout_history&&!row.billing_history;
 const refund=row.payment_hold&&row.revoked_access&&valid(row.refunded_at)&&row.paid_until===null;
 if((row.payment_hold||row.revoked_access)&&!refund)return review('manual_review');
 if(row.paid_until!==null){
  if(!Number.isSafeInteger(row.paid_until)||row.paid_until<row.created_at)return review('manual_review');
  if(row.paid_until>now)return review('paid_access_active');
 }else if(!free&&!refund)return review('manual_billing_review');
 const activity=free&&row.last_activity_at===null&&row.never_used===1?row.created_at:row.last_activity_at;
 if(!valid(activity))return review('activity_unknown');
 const anchor=Math.max(activity,refund?row.refunded_at:row.paid_until??0);
 const anniversary=addMonths(anchor,12);
 const noticeNotBefore=anniversary-30*86400;
 const dates={noticeNotBefore,reviewAfter:anniversary};
 // Calendar dates alone never establish delivery, clearance or authority to erase.
 if(row.legal_hold===1||row.dispute_clear===0||row.privacy_clear===0||row.identity_verified===0)
  return review('manual_hold');
 if(row.notice_status==='undeliverable')return review('notice_blocked');
 const cleared=row.verified_owner_active===1&&row.identity_verified===1&&row.legal_hold===0&&row.dispute_clear===1&&row.privacy_clear===1;
 if(row.notice_status==='verified'){
  if(!valid(row.notice_at)||row.notice_at<=anchor||row.notice_at<noticeNotBefore)
   return {...dates,state:'notice_invalidated'};
  if(row.invalid_through!=null&&(!Number.isSafeInteger(row.invalid_through)||row.notice_at<=row.invalid_through))
   return {...dates,state:'notice_invalidated'};
  if(!cleared)
   return review('manual_hold');
  const reviewAfter=Math.max(anniversary,row.notice_at+30*86400);
  return {noticeNotBefore,reviewAfter,state:now<reviewAfter?'notice_wait':'final_manual_review'};
 }
 // A calendar deadline alone cannot place an unverified owner in the notice queue.
 if(now>=noticeNotBefore&&(!cleared||row.notice_status!=='none'))
  return {...dates,state:'clearance_required'};
 return {...dates,state:now>=anniversary?'notice_and_legal_review_required':now>=noticeNotBefore?'notice_review_due':'retained'};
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
 // The v3 view predates the withdrawal guards. A partially migrated database is unsafe.
 const guards=await store.statement("SELECT count(*) AS n FROM sqlite_schema WHERE type='trigger' AND name IN ('retention_notice_withdrawn','retention_notice_boundary','retention_clearance_changed','retention_owner_changed','retention_owner_removed','retention_identity_changed','retention_privacy_opened','retention_privacy_changed','retention_suspension')").first();
 if(guards?.n!==9)throw new HttpError(503,'retention_review_unavailable');
 const result=await store.statement("SELECT * FROM retention_review_v3 WHERE account_id>? ORDER BY account_id LIMIT 101",after||'').all();
 if(result?.success===false||!Array.isArray(result?.results))throw new HttpError(503,'retention_review_unavailable');
 const rows=result.results;
 const page=rows.slice(0,100);
 return {asOf:now,records:page.map(row=>({account:row.account_id,...retentionDecision(row,now)})),next:rows.length>100?page[99].account_id:null,noticeSent:false,deletionEnabled:false};
}
