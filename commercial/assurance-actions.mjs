import {historyAccessSql} from './store.mjs';
import {HttpError} from './identity.mjs';
const ids=new Set(['A01','A02','A03','A04','A05','A06','O01','O02','O03','O04']);
const states=new Set(['todo','doing','blocked','done']);
const access="EXISTS(SELECT 1 FROM membership_entitlements v JOIN identities i ON i.id=v.identity_id WHERE i.issuer=? AND i.subject=? AND v.account_id=? AND v.sku IN ('assurance-professional','assurance-transformation') AND v.valid_from<=? AND (v.valid_until IS NULL OR v.valid_until>?))";
const columns='project_code,control_id,snapshot_id,state,owner_role,due_date,evidence_ref,revision,updated_at';
const now=()=>Math.floor(Date.now()/1000);
const auth=(p,a,t)=>[p.issuer,p.subject,a,t,t];
async function gate(store,p,a){
 await store.membership(p,a);
 if(!await store.access(p,a,'assurance-professional')&&!await store.access(p,a,'assurance-transformation'))throw new HttpError(403,'entitlement_required');
}
function label(value,max){
 if(typeof value!=='string'||/[\p{C}\p{Zl}\p{Zp}]/u.test(value))throw new HttpError(400,'invalid_action');
 const s=value.normalize('NFC').trim();
 if([...s].length>max)throw new HttpError(400,'invalid_action');
 return s;
}
export function validateAction(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).sort().join(',')!=='controlId,dueDate,evidenceRef,ownerRole,revision,snapshotId,state')throw new HttpError(400,'invalid_action');
 const {snapshotId,controlId,state,revision,dueDate}=input;
 if(typeof snapshotId!=='string'||!/^[0-9a-f-]{36}$/.test(snapshotId)||!ids.has(controlId)||!states.has(state)||!Number.isSafeInteger(revision)||revision<0||revision>1000000||typeof dueDate!=='string')throw new HttpError(400,'invalid_action');
 if(dueDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)||!Number.isFinite(Date.parse(dueDate))||new Date(dueDate).toISOString().slice(0,10)!==dueDate))throw new HttpError(400,'invalid_action');
 const ownerRole=label(input.ownerRole,80),evidenceRef=label(input.evidenceRef,160);
 if(state==='done'&&(!ownerRole||!evidenceRef))throw new HttpError(400,'action_evidence_required');
 return {snapshotId,controlId,state,revision,dueDate,ownerRole,evidenceRef};
}
async function inputOf(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))throw new HttpError(415,'json_required');
 const reader=request.body?.getReader();if(!reader)throw new HttpError(400,'invalid_action');
 let n=0,body='';const decoder=new TextDecoder('utf-8',{fatal:true});
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>4096){await reader.cancel();throw new HttpError(413,'request_too_large')}body+=decoder.decode(value,{stream:true})}body+=decoder.decode();return validateAction(JSON.parse(body))}catch(e){if(e instanceof HttpError)throw e;throw new HttpError(400,'invalid_action')}
}
export async function listActions(store,p,a){
 if(!await store.canReadHistory(p,a))throw new HttpError(403,'entitlement_required');
 const rows=await store.statement('SELECT '+columns+' FROM assurance_actions WHERE account_id=? AND '+historyAccessSql+' ORDER BY project_code,control_id LIMIT 1000',a,...auth(p,a,now())).all();
 return rows.results||[];
}
export async function saveAction(store,p,a,request){
 await gate(store,p,a);
 const x=await inputOf(request),t=now();
 // Account, active entitlement, current assessment and its unresolved control are checked in the write.
 // Revisions prevent silent overwrites from two open tabs. No new assessment is written.
 const sql="INSERT INTO assurance_actions(account_id,project_code,control_id,snapshot_id,state,owner_role,due_date,evidence_ref,revision,updated_at) "+
 "SELECT s.account_id,s.project_code,?,s.id,?,?,?,?,1,? FROM assurance_snapshots s WHERE s.id=? AND s.account_id=? "+
 "AND s.id=(SELECT latest.id FROM assurance_snapshots latest WHERE latest.account_id=s.account_id AND latest.project_code=s.project_code ORDER BY latest.created_at DESC,latest.rowid DESC LIMIT 1) "+
 "AND json_extract(s.controls_json,?) IN ('unknown','absent','planned','implemented') AND "+access+
 " AND (?=0 OR EXISTS(SELECT 1 FROM assurance_actions old WHERE old.account_id=s.account_id AND old.project_code=s.project_code AND old.control_id=? AND old.revision=?)) "+
 "ON CONFLICT(account_id,project_code,control_id) DO UPDATE SET snapshot_id=excluded.snapshot_id,state=excluded.state,owner_role=excluded.owner_role,due_date=excluded.due_date,evidence_ref=excluded.evidence_ref,revision=assurance_actions.revision+1,updated_at=excluded.updated_at WHERE assurance_actions.revision=? RETURNING "+columns;
 const row=await store.statement(sql,x.controlId,x.state,x.ownerRole,x.dueDate,x.evidenceRef,t,x.snapshotId,a,'$.'+x.controlId,...auth(p,a,t),x.revision,x.controlId,x.revision,x.revision).first();
 if(!row){await gate(store,p,a);throw new HttpError(409,'action_refresh_required')}
 return row;
}
