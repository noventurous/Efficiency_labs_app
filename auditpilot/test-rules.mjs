import assert from 'node:assert/strict';
import {RULES,runAudit,sampleRows,parseDate,parseAmount,csvReport,parseReceipt} from './demo.js';
import {CONFIG} from './config.js';
const today='2026-12-06';
const base={vendor:'Example supplier',description:'Office supplies',amount:'$123.45',date:'2026-11-02',tax_id:'Example ID',note:'Verified example'};
const cases=[
 ['tax-id',[{...base,tax_id:''}]],
 ['duplicate',[base,{...base,date:'2026-11-03'}]],
 ['round-number',[{...base,amount:'$600.00'}]],
 ['description',[{...base,description:'Item',amount:'$601'}]],
 ['date',[{...base,date:'2026-02-30'}]],
 ['future',[{...base,date:'2027-01-01'}]],
 ['amount',[{...base,amount:'0'}]],
 ['policy',[{...base,vendor:'Gift House',amount:'$98.50'}]],
 ['cash',[{...base,description:'Cash advance'}]],
 ['weekend',[{...base,date:'2026-11-07',note:''}]],
 ['currency',[base,{...base,amount:'€123.45'}]],
 ['batch',Array.from({length:10},(_,i)=>({...base,vendor:'Example '+i}))],
 ['vendor',[{...base,vendor:''}]],
 ['precision',[{...base,amount:'12.345'}]]
];
assert.equal(RULES.length,14);
for(const [id,rows] of cases){assert.ok(runAudit(rows,today).findings.some(f=>f.id===id),id);console.log('PASS '+id);}
const a=runAudit(sampleRows(),today);assert.equal(a.totalItems,5);assert.equal(a.score,59);assert.deepEqual(a.counts,{error:3,warn:3,info:8});assert.equal(parseDate('2026-02-30'),null);assert.equal(parseAmount('12.345').decimals,3);assert.ok(csvReport(a).includes('Possible duplicate charge'));assert.equal(parseReceipt('Northline Studio\n2026-11-02\nTOTAL $600.00').amount,'$600.00');assert.throws(()=>runAudit([]));assert.equal(runAudit([{...base,description:'Refund',amount:'-20'}],today).findings.some(f=>f.id==='amount'),false);assert.equal(runAudit([base],today).score,100);
assert.ok(Object.entries(CONFIG).filter(([k])=>k.startsWith('STRIPE_')).every(([,v])=>v===''));
assert.equal(CONFIG.CODE_GS_URL,'');
console.log('27 assertions passed, including all 14 rules and disabled checkout.');
