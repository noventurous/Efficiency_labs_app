import {historyAccessSql} from './store.mjs';
import {HttpError} from './identity.mjs';
const defs=Object.freeze([['A01',3,true],['A02',3,true],['A03',2,true],['A04',3,true],['A05',2,false],['A06',3,true],['O01',3,true],['O02',2,false],['O03',2,false],['O04',2,false]]);
const allowed=new Set(['unknown','absent','planned','implemented','documented']);
const weights={unknown:0,absent:0,planned:1,implemented:2,documented:3};
export function scoreSnapshot(input){
 if(!input||Array.isArray(input)||typeof input!=='object'||Object.keys(input).sort().join(',')!=='controls,projectCode')throw new HttpError(400,'invalid_snapshot');
 const {projectCode:rawName,controls}=input;
 const projectCode=typeof rawName==='string'?rawName.normalize('NFC').trim():'';
 if(!projectCode||[...projectCode].length>80||/[\p{C}\p{Zl}\p{Zp}]/u.test(projectCode)||!/[\p{L}\p{N}]/u.test(projectCode)||!controls||Array.isArray(controls)||typeof controls!=='object'||Object.keys(controls).length!==defs.length)throw new HttpError(400,'invalid_snapshot');
 const clean={};let numerator=0,denominator=0,gaps=0,criticalGaps=0,unknown=0;
 for(const [id,weight,critical] of defs){
  const value=controls[id];if(!Object.hasOwn(controls,id)||!allowed.has(value))throw new HttpError(400,'invalid_control');
  clean[id]=value;numerator+=weights[value]*weight;denominator+=3*weight;
  if(value!=='documented'){gaps++;if(critical)criticalGaps++}
  if(value==='unknown')unknown++;
 }
 const score=Math.round(100*numerator/denominator);
 return {projectCode,methodology:'EL-TRACK-1',controls:clean,score,gaps,criticalGaps,recommendation:unknown||criticalGaps||score<50?'HOLD':gaps?'CONDITIONAL REVIEW':'READY FOR EVIDENCE REVIEW'};
}
export async function readSnapshotInput(request){
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))throw new HttpError(415,'json_required');
 if(Number(request.headers.get('content-length'))>4096)throw new HttpError(413,'request_too_large');
 const reader=request.body?.getReader();if(!reader)throw new HttpError(400,'invalid_snapshot');
 const decoder=new TextDecoder('utf-8',{fatal:true});let size=0,body='';
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>4096){await reader.cancel();throw new HttpError(413,'request_too_large')}body+=decoder.decode(value,{stream:true})}body+=decoder.decode();return scoreSnapshot(JSON.parse(body))}catch(e){if(e instanceof HttpError)throw e;throw new HttpError(400,'invalid_snapshot')}
}
const accessSql="EXISTS(SELECT 1 FROM membership_entitlements v JOIN identities i ON i.id=v.identity_id WHERE i.issuer=? AND i.subject=? AND v.account_id=? AND v.sku IN ('assurance-professional','assurance-transformation') AND v.valid_from<=? AND (v.valid_until IS NULL OR v.valid_until>?))";
function params(principal,account,now){return [principal.issuer,principal.subject,account,now,now]}
function decode(row){const {controls_json,...rest}=row;return {...rest,controls:JSON.parse(controls_json)}}
async function gate(store,principal,account){
 await store.membership(principal,account);
 if(!await store.access(principal,account,'assurance-professional')&&!await store.access(principal,account,'assurance-transformation'))throw new HttpError(403,'entitlement_required');
}
export async function listSnapshots(store,principal,account){
 if(!await store.canReadHistory(principal,account))throw new HttpError(403,'entitlement_required');
 const t=Math.floor(Date.now()/1000);
 const result=await store.statement("SELECT id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at FROM assurance_snapshots WHERE account_id=? AND "+historyAccessSql+" ORDER BY created_at DESC,rowid DESC LIMIT 100",account,...params(principal,account,t)).all();
 return (result.results||[]).map(decode);
}
export async function saveSnapshot(store,principal,account,request){
 await gate(store,principal,account);
 const data=await readSnapshotInput(request),t=Math.floor(Date.now()/1000),id=crypto.randomUUID();
 // Access is checked again within the INSERT. Account-wide cap prevents unbounded storage.
 const row=await store.statement("INSERT INTO assurance_snapshots(id,account_id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE "+accessSql+" AND (SELECT count(*) FROM assurance_snapshots WHERE account_id=?)<100 RETURNING id,project_code,methodology,controls_json,score,gaps,critical_gaps,recommendation,created_at",id,account,data.projectCode,data.methodology,JSON.stringify(data.controls),data.score,data.gaps,data.criticalGaps,data.recommendation,t,...params(principal,account,t),account).first();
 if(!row){await gate(store,principal,account);throw new HttpError(409,'snapshot_limit')}
 return decode(row);
}
