'use strict';
const DAY = 86400000;
const note = r => String(r.note || '').trim();
const desc = r => String(r.description || '').trim();
const vendor = r => String(r.vendor || '').trim().toLowerCase().replace(/\s+/g,' ');
const credit = r => /\b(refund|credit)\b/i.test(desc(r));
const item = (id,severity,title,detail,rowRef,fix) => ({id,severity,title,detail,rowRef,fix});
/** Parse a date strictly; US numeric dates use MM/DD/YYYY. */
export function parseDate(value) {
 const s=String(value||'').trim(); let y,m,d;
 let a=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
 if(a){[,y,m,d]=a;}
 else if((a=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))){[,m,d,y]=a;}
 else if((a=/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(s))){d=a[1];m=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(a[2].toLowerCase())+1;y=a[3];}
 else return null;
 const n=Date.UTC(Number(y),Number(m)-1,Number(d)),t=new Date(n);
 return t.getUTCFullYear()===Number(y)&&t.getUTCMonth()===Number(m)-1&&t.getUTCDate()===Number(d)?n:null;
}
/** Parse amounts without rounding away evidence of extra decimal places. */
export function parseAmount(raw) {
 const s=String(raw??'').trim(); const symbol=(s.match(/[£€$]/)||[])[0]||'';
 const val=s.replace(/[£€$\s,]/g,'');
 if(!/^[+-]?\d+(?:\.\d+)?$/.test(val)) return {value:null,currency:symbol,decimals:0};
 const value=Number(val);return {value:Number.isFinite(value)&&Math.abs(value)<=1e12?value:null,currency:symbol,decimals:(val.split('.')[1]||'').length};
}
/** Missing vendor tax identifier is an information prompt, not a legal requirement. */
export function missingTaxId(r,i) {return r.tax_id?.trim()?[]:[item('tax-id','info','Tax identifier not recorded','Confirm whether a vendor tax ID is needed for this document and jurisdiction.',i,'Check the source document or ask your bookkeeper; not every receipt needs a tax ID.')];}
/** Find possible duplicates within three calendar days without asserting fraud. */
export function duplicateCharge(r,i,rows) {const x=parseAmount(r.amount),d=parseDate(r.date);if(!vendor(r)||x.value===null||d===null)return [];const earlier=rows.slice(0,i).findIndex(p=>vendor(p)===vendor(r)&&parseAmount(p.amount).value===x.value&&parseAmount(p.amount).currency===x.currency&&parseDate(p.date)!==null&&Math.abs(parseDate(p.date)-d)<=3*DAY);return earlier<0?[]:[item('duplicate','warn','Possible duplicate charge','Same vendor, amount and currency as row '+(earlier+1)+' within 3 days.',i,'Compare invoice/receipt numbers and payment references before removing either entry.')];}
/** Flag large round numbers for optional human review. */
export function roundNumber(r,i) {const n=parseAmount(r.amount).value;return n>500&&Math.abs(n%100)<1e-9?[item('round-number','info','Large round-number amount','Amount is a multiple of 100 above 500.',i,'Check the invoice total. A round amount alone is not evidence of an error.')]:[];}
/** Find high-value entries with an insufficient business description. */
export function shortDescription(r,i) {return parseAmount(r.amount).value>500&&desc(r).length<=5?[item('description','warn','High amount needs a clearer description','This amount exceeds 500 and the description has five or fewer characters.',i,'Add what was purchased and the business purpose.')]:[];}
/** Find missing or invalid transaction dates. */
export function missingDate(r,i) {return parseDate(r.date)===null?[item('date','error','Date is missing or invalid','The transaction date cannot be read reliably.',i,'Use YYYY-MM-DD, MM/DD/YYYY or DD Mon YYYY and verify the source.')]:[];}
/** Compare dates against a supplied audit date for deterministic testing. */
export function futureDate(r,i,rows,today) {const n=parseDate(r.date);return n!==null&&n>parseDate(today)?[item('future','warn','Future-dated transaction','The recorded date is after the report date.',i,'Verify the transaction date and document type.')]:[];}
/** Flag non-positive non-credit entries; zero remains invalid. */
export function nonpositiveAmount(r,i) {const n=parseAmount(r.amount).value;return n===null||n===0||(n<0&&!credit(r))?[item('amount','error','Amount needs correction',n===null?'Enter a finite numeric amount.':'A non-positive expense needs review; negative refunds or credits must be described.',i,'Verify the value; describe a genuine negative adjustment as a refund or credit.')]:[];}
/** Demonstration policy: gifts/entertainment above 75 require review. */
export function giftPolicy(r,i) {return /gift|entertainment/i.test(vendor(r))&&parseAmount(r.amount).value>75?[item('policy','warn','Gift or entertainment policy flag','Vendor wording and amount exceed this demo policy threshold of 75.',i,'Check your organization’s actual policy; this is not a tax ruling.')]:[];}
/** Cash movements need context before they are treated as business expenses. */
export function cashAdvance(r,i) {return /\b(atm|cash advance|cash withdrawal)\b/i.test(vendor(r)+' '+desc(r))?[item('cash','warn','Cash movement needs supporting detail','A cash advance or withdrawal is not enough to explain a business expense.',i,'Find the underlying purchase records and ask your bookkeeper to classify it.')]:[];}
/** Flag weekend entries lacking a note; weekends are not prohibited. */
export function weekendNote(r,i) {const n=parseDate(r.date);return n!==null&&[0,6].includes(new Date(n).getUTCDay())&&!note(r)?[item('weekend','info','Weekend entry has no note','This date falls on a weekend and no context is recorded.',i,'Add context if useful. Weekend spending may be legitimate.')]:[];}
/** Find mixed explicit currency symbols for one vendor without summing them. */
export function mixedCurrency(r,i,rows) {const c=parseAmount(r.amount).currency;if(!c||!vendor(r))return [];const set=new Set(rows.filter(p=>vendor(p)===vendor(r)).map(p=>parseAmount(p.amount).currency).filter(Boolean));return set.size>1?[item('currency','warn','Currency symbols differ for this vendor','This batch contains more than one explicit currency symbol for '+r.vendor+'.',i,'Confirm currencies. AuditPilot does not convert currencies.')]:[];}
/** Flag each row in a set of ten identical amounts in the same currency. */
export function repeatedAmounts(r,i,rows) {const n=parseAmount(r.amount);return n.value!==null&&rows.filter(p=>{const x=parseAmount(p.amount);return x.value===n.value&&x.currency===n.currency;}).length>=10?[item('batch','warn','Repeated amount across ten or more entries','This amount/currency repeats at least ten times in the batch.',i,'Check batch imports against the source; legitimate recurring entries may repeat.')]:[];}
/** Identify entries without an accountable vendor. */
export function missingVendor(r,i) {return vendor(r)?[]:[item('vendor','error','Vendor is missing','No supplier or payee is recorded.',i,'Enter the vendor exactly as shown on the document.')];}
/** Preserve and flag precision instead of silently rounding submitted values. */
export function extraDecimals(r,i) {return parseAmount(r.amount).decimals>2?[item('precision','error','Amount has more than two decimal places','The entered amount exceeds the supported precision.',i,'Verify the currency and value, then enter an amount with at most two decimals.')]:[];}
/** Registry of 14 independently testable checks. */
export const RULES=Object.freeze([missingTaxId,duplicateCharge,roundNumber,shortDescription,missingDate,futureDate,nonpositiveAmount,giftPolicy,cashAdvance,weekendNote,mixedCurrency,repeatedAmounts,missingVendor,extraDecimals]);
/** Normalize editable rows while bounding input size. */
export function normalizeRows(rows) {if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('Use between 1 and 100 entries per audit.');return rows.map(r=>Object.fromEntries(['description','amount','date','vendor','tax_id','note'].map(k=>[k,String(r?.[k]??'').trim().slice(0,600)])));}
/** Run deterministic review checks and keep different currencies in separate totals. */
export function runAudit(raw,today=new Date().toISOString().slice(0,10)) {
 const rows=normalizeRows(raw);if(parseDate(today)===null)throw Error('Report date is invalid.');
 const findings=rows.flatMap((r,i)=>RULES.flatMap(check=>check(r,i,rows,today)));
 const counts={error:0,warn:0,info:0};findings.forEach(f=>counts[f.severity]++);
 const totals={};for(const r of rows){const a=parseAmount(r.amount);if(a.value!==null){const k=a.currency||'Unspecified';totals[k]=(totals[k]||0)+Math.round(a.value*100);}}
 return {version:1,rows,findings,counts,totals,totalItems:rows.length,today,score:Math.max(0,100-counts.error*8-counts.warn*3-counts.info),createdAt:new Date().toISOString()};
}
/** Parse OCR text conservatively; users must verify every extracted field. */
export function parseReceipt(text) {
 const s=String(text),lines=s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const rawDate=(s.match(/\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{4}\b|\b\d{1,2} [A-Za-z]{3} \d{4}\b/)||[])[0]||'';
 const date=parseDate(rawDate);const totals=lines.filter(x=>/\b(total|amount due|balance due)\b/i.test(x)&&!/subtotal|tax total/i.test(x));
 const line=totals.at(-1)||s, matches=[...line.matchAll(/[£€$]\s*\d[\d,]*(?:\.\d{1,})?/g)];
 return {vendor:lines.find(x=>/[A-Za-z]/.test(x)&&!/^\W*\d/.test(x))?.slice(0,100)||'',description:'',amount:matches.at(-1)?.[0]||'',date:date===null?'':new Date(date).toISOString().slice(0,10),tax_id:'',note:'OCR draft: verify against the original.'};
}
/** Return a fictional batch which exercises the review workflow. */
export function sampleRows() {return [{vendor:'Northline Studio',description:'Design services',amount:'$600.00',date:'2026-11-02',tax_id:'',note:''},{vendor:'Northline Studio',description:'Design services',amount:'$600.00',date:'2026-11-04',tax_id:'',note:''},{vendor:'Gift House',description:'Client gift',amount:'$98.50',date:'2026-11-07',tax_id:'',note:''},{vendor:'',description:'Expense',amount:'12.345',date:'',tax_id:'',note:''},{vendor:'City ATM',description:'Cash advance',amount:'$200.00',date:'2026-11-09',tax_id:'',note:''}];}
/** Quote CSV cells and neutralize spreadsheet formula prefixes. */
export function csvReport(audit) {const cell=x=>'"'+String(x??'').replace(/^\s*([=+@-])/,"'$&").replaceAll('"','""')+'"';return [['ID','Severity','Finding','Detail','Row','Suggested fix'],...audit.findings.map(f=>[f.id,f.severity,f.title,f.detail,f.rowRef+1,f.fix])].map(r=>r.map(cell).join(',')).join('\r\n');}
