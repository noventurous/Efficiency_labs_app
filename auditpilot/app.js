'use strict';
import {CONFIG} from './config.js';
import {RULES,runAudit,parseAmount,parseReceipt,sampleRows,csvReport,normalizeRows} from './demo.js';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KEY='auditpilot_state_v1', CLIENTS='auditpilot_clients_v1', QUEUE='auditpilot_signup_queue_v1';
let rows=[],report=null,stale=false,filter='all',billing='monthly',busy=false,fileCount=0,workerPromise=null,durations=[],syncing=false;
const blank=()=>({description:'',amount:'',date:'',vendor:'',tax_id:'',note:''});
function show(id,text){$(id).textContent=text;$(id).hidden=!text;}
function read(key,fallback){try{const s=localStorage.getItem(key);return s?JSON.parse(s):fallback;}catch{show('banner','Browser storage is unavailable or damaged. Export your report before closing this tab.');return fallback;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{show('banner','Could not save on this device. Your current session still works; export anything you need.');return false;}}
function count(){const c=read('auditpilot_count',0);return Number.isInteger(c)&&c>=0?c:0;}
function paid(){return false;}
function save(){write(KEY,{rows,report,stale,policy:policy(),durations});}
function policy(){return {limit:$('policy-limit').value,keywords:$('policy-keywords').value};}
function restore(){
 const s=read(KEY,null);
 try{rows=s?.rows?normalizeRows(s.rows):[blank()];}catch{rows=[blank()];}
 if(s?.policy){$('policy-limit').value=String(s.policy.limit||'').slice(0,50);$('policy-keywords').value=String(s.policy.keywords||'').slice(0,150);}
 durations=Array.isArray(s?.durations)?s.durations.filter(x=>Number.isFinite(x)&&x>=0).slice(-20):[];
 if(s?.report?.version===1&&Array.isArray(s.report.rows)&&Array.isArray(s.report.findings)&&s.report.findings.every(f=>['error','warn','info'].includes(f.severity)&&Number.isInteger(f.rowRef)&&f.rowRef>=0&&f.rowRef<s.report.rows.length)){
  try{normalizeRows(s.report.rows);report=s.report;stale=s.stale===true;}catch{report=null;}
 }
}
function setBusy(value,text='Working…'){busy=value;for(const el of document.querySelectorAll('#demo button,#demo input,#demo select'))el.disabled=value;$('run').textContent=value?text:'Run audit';$('demo').setAttribute('aria-busy',String(value));updateExport();}
function renderRows(){ $('rows').innerHTML=rows.map((r,i)=>'<tr id="entry-'+i+'"><td>'+String(i+1).padStart(2,'0')+'</td>'+['description','amount','date','vendor','tax_id','note'].map(k=>'<td><input data-index="'+i+'" data-field="'+k+'" aria-label="'+({tax_id:'Tax ID',note:'Context note'}[k]||k[0].toUpperCase()+k.slice(1))+' for row '+(i+1)+'" value="'+esc(r[k])+'" '+(k==='amount'?'inputmode="decimal"':'')+' maxlength="600"></td>').join('')+'<td><button type="button" data-remove="'+i+'" aria-label="Remove row '+(i+1)+'">×</button></td></tr>').join(''); }
function dirty(){stale=!!report;$('stale').hidden=!stale;updateExport();save();}
function gated(){return false;}
function quota(){const n=count();$('quota').textContent='Open preview · '+n+' local reviews run';}
function updateExport(){for(const id of ['pdf','csv'])$(id).disabled=busy||!report||stale||gated();}
function renderReport(){
 quota();$('result').hidden=!report;if(!report)return;
 $('result-date').textContent=report.today+' · '+(report.sample?'Fictional sample':'Entered records')+' · local review only';
 $('items').textContent=String(report.totalItems);
 $('total').textContent=Object.entries(report.totals).map(([currency,cents])=>(currency==='Unspecified'?'Unspecified ':currency+' ')+(cents/100).toFixed(2)).join(' / ');
 $('score').textContent=report.score+' / 100';$('score-meter').value=report.score;$('score-meter').textContent=String(report.score);
 for(const type of ['error','warn','info'])$('count-'+type).textContent=String(report.counts[type]);
 $('count-all').textContent=String(report.findings.length);$('stale').hidden=!stale;
 $('result').classList.toggle('gated',gated());$('gate').hidden=!gated();
 $('result-content').setAttribute('aria-hidden',String(gated()));$('result-content').inert=gated();
 renderFindings();updateExport();
 $('results-announcement').textContent=gated()?'Free demo limit reached. This result is blurred.':report.totalItems+' entries checked: '+report.counts.error+' errors, '+report.counts.warn+' warnings, '+report.counts.info+' information prompts.';
 if(durations.length){const a=durations.slice().sort((a,b)=>a-b),m=a[Math.floor(a.length/2)];$('speed-stat').textContent=m<1000?Math.max(1,Math.round(m))+' ms':(m/1000).toFixed(2)+' s';$('speed-label').textContent='median local rule run; excludes OCR';}
}
function renderFindings(){if(!report)return;const fs=report.findings.filter(f=>filter==='all'||f.severity===filter);
 $('findings').innerHTML=fs.length?fs.map(f=>'<article class="finding" data-severity="'+f.severity+'"><h4>'+esc(f.title)+'</h4><p>'+esc(f.detail)+'</p><p class="fix"><strong>Next step:</strong> '+esc(f.fix)+'</p><a href="#entry-'+f.rowRef+'" data-row-link="'+f.rowRef+'">Review row #'+(f.rowRef+1)+'</a></article>').join(''):'<div class="empty"><h4>'+(report.findings.length?'No findings in this filter':'No review flags in this batch')+'</h4><p>'+(report.findings.length?'Choose a different severity to see the other findings.':'The 14 demo checks found no flags. This does not certify the records or determine deductibility.')+'</p></div>';
 for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
}
function customFindings(data){const p=policy(),lim=parseAmount(p.limit).value,words=p.keywords.split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 const fs=[];data.forEach((r,i)=>{const n=parseAmount(r.amount).value;if(lim!==null&&lim>0&&n>lim)fs.push({id:'custom-limit',severity:'warn',title:'Custom amount limit exceeded',detail:'The amount exceeds your selected limit of '+lim.toFixed(2)+'.',rowRef:i,fix:'Review against your own expense policy.'});if(words.some(w=>(r.vendor+' '+r.description).toLowerCase().includes(w))&&!r.note.trim())fs.push({id:'custom-keyword',severity:'warn',title:'Custom keyword needs context',detail:'This entry matches a keyword in your local policy.',rowRef:i,fix:'Add a context note and verify the business purpose.'});});return fs;
}
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function audit(){
 if(busy)return;show('errors','');setBusy(true,'Checking entries…');
 try{
  await new Promise(requestAnimationFrame);
  const start=performance.now(),r=runAudit(rows);
  const extra=customFindings(r.rows);r.findings.push(...extra);r.counts.warn+=extra.length;r.score=Math.max(0,r.score-extra.length*3);r.sample=rows.length===5&&JSON.stringify(rows)===JSON.stringify(sampleRows());
  durations.push(performance.now()-start);durations=durations.slice(-20);report=r;stale=false;filter='all';
  write('auditpilot_count',count()+1);save();renderReport();$('run-state').textContent='Review complete. Verify findings against the original documents.';
  if(!gated())$('result').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
 }catch(e){show('errors',e.message||'The audit could not be completed. Check the entries and try again.');}
 finally{setBusy(false);}
}
async function getWorker(logger){
 if(!workerPromise){workerPromise=(async()=>{const mod=await import(CONFIG.OCR_MODULE),createWorker=mod.createWorker??mod.default?.createWorker;if(typeof createWorker!=='function')throw Error('The OCR library did not expose its worker API. Reload the page and try again.');return await createWorker('eng',1,{logger:m=>logger(m)});})();workerPromise.catch(()=>{workerPromise=null;});}
 return workerPromise;
}
function ocrDeadline(task){let timer;return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('OCR timed out. Try a smaller image or enter the fields manually.')),120000);})]).finally(()=>clearTimeout(timer));}
let activeProgress=()=>{};
async function handleFiles(list){
 if(busy)return;
 const files=Array.from(list);show('errors','');if(!files.length)return;
 if(fileCount+files.length>10){show('errors','Use at most 10 files per batch. Clear saved audit data to start a new batch.');return;}
 const allowed=['image/png','image/jpeg','application/pdf'];const errors=[];
 for(const f of files){if(f.size>5*1024*1024)errors.push(f.name+': exceeds 5 MB.');if(!allowed.includes(f.type))errors.push(f.name+': use a PNG, JPG, or PDF.');}
 if(errors.length){show('errors',errors.join(' '));return;}
 setBusy(true,'Reading files…');fileCount+=files.length;
 try{
 for(const file of files){
  const li=document.createElement('li'),title=document.createElement('strong'),message=document.createElement('span'),progress=document.createElement('progress');title.textContent=file.name;progress.max=100;progress.value=0;progress.setAttribute('aria-label','OCR progress for '+file.name);li.append(title,document.createTextNode(' · '),message,progress);$('file-progress').append(li);
  if(file.type==='application/pdf'){message.textContent='PDF ingestion is not available. Enter totals manually below.';progress.remove();continue;}
  try{
   const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer()),valid=file.type==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78:bytes[0]===255&&bytes[1]===216;
   if(!valid)throw Error('File contents do not match the image type.');
   activeProgress=m=>{const n=Math.round((m.progress||0)*100);progress.value=n;message.textContent=m.status+' '+n+'%';};
   message.textContent='Loading local OCR engine…';const worker=await ocrDeadline(getWorker(m=>activeProgress(m)));
   const res=await ocrDeadline(worker.recognize(file));
   if(rows.length>=100)throw Error('Maximum 100 entries. Start a separate audit for this receipt.');
   if(rows.length===1&&Object.values(rows[0]).every(v=>!v))rows=[];
   rows.push(parseReceipt(res.data.text));renderRows();dirty();progress.value=100;message.textContent='Draft fields added. Verify every value.';
  }catch(e){const previous=workerPromise;workerPromise=null;if(previous)previous.then(w=>w.terminate()).catch(()=>{});activeProgress=()=>{};message.textContent='Could not read this image: '+(e.message||'OCR unavailable.')+' Enter the fields manually.';progress.remove();}
 }
 }catch(e){show('errors','File processing stopped. '+e.message);}finally{setBusy(false);$('files').value='';}
}
function cleanPDF(s){return String(s??'').replace(/[\u2010-\u2015]/g,'-').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[^\x20-\x7e\n£€]/g,' ');}
async function exportPDF(){
 if(busy||!report||stale||gated())return;setBusy(true,'Preparing PDF…');show('errors','');
 try{
 const {jsPDF}=await import(CONFIG.PDF_MODULE);const doc=new jsPDF({unit:'mm',format:'a4'});let y=22;
 const line=(s,size=10,color=[30,45,55])=>{doc.setFontSize(size);doc.setTextColor(...color);const lines=doc.splitTextToSize(cleanPDF(s),174);for(const l of lines){if(y>268){doc.addPage();y=20;}doc.text(l,18,y);y+=size*.47+1;}y+=3;};
 line('AUDITPILOT / REVIEW REPORT',10,[124,54,23]);line('Receipt and expense review',21);line('Report date: '+report.today+' | '+(report.sample?'Fictional sample':'Entered records'));line('Items: '+report.totalItems+' | Review score: '+report.score+'/100');line('Errors: '+report.counts.error+' | Warnings: '+report.counts.warn+' | Information: '+report.counts.info);
 line('Amounts (no currency conversion): '+Object.entries(report.totals).map(([k,v])=>k+' '+(v/100).toFixed(2)).join(' / '));line('Score is a heuristic, not an assessment of legal or tax compliance.',9);line('Findings and next steps',14);
 if(!report.findings.length)line('No flags in the 14 standard checks.');
 report.findings.forEach((f,i)=>{line((i+1)+'. '+f.severity.toUpperCase()+' | Row '+(f.rowRef+1)+' | '+f.title,11);line(f.detail);line('Suggested fix: '+f.fix,9);});
 line('Source entries',14);report.rows.forEach((r,i)=>line('Row '+(i+1)+': '+r.vendor+' | '+r.date+' | '+r.amount+' | '+r.description+' | Tax ID: '+(r.tax_id||'not recorded')+' | Note: '+r.note,9));
 const pages=doc.getNumberOfPages();for(let i=1;i<=pages;i++){doc.setPage(i);doc.setFontSize(8);doc.setTextColor(90,90,90);doc.text('Not tax advice. Human review required. Page '+i+' of '+pages,18,285);}
 doc.save('AuditPilot-'+report.today+'.pdf');
 }catch(e){show('errors','PDF export could not load. Check your connection and try again, or download CSV. Your report is still here.');}
 finally{setBusy(false);}
}
function stripeURL(raw){try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname==='buy.stripe.com'&&u.pathname!=='/'?u.href:null;}catch{return null;}}
function pricing(){
 const yearly=billing==='yearly';
 for(const b of document.querySelectorAll('[data-billing]'))b.setAttribute('aria-pressed',String(b.dataset.billing===billing));
 $('price-pro').textContent=yearly?'CA$999':'CA$97';$('price-firm').textContent=yearly?'CA$1,499':'CA$149';
 $('period-pro').textContent=$('period-firm').textContent=yearly?'per year · billed annually':'per month';
 $('saving-pro').textContent=yearly?'Save '+Math.round((1-999/(97*12))*100)+'% vs 12 monthly payments.':'';
 $('saving-firm').textContent=yearly?'Save '+Math.round((1-1499/(149*12))*100)+'% vs 12 monthly payments.':'';
 let configured=0;
 for(const a of document.querySelectorAll('[data-checkout]')){
  const plan=a.dataset.checkout,key='STRIPE_'+plan+'_'+billing.toUpperCase(),url=stripeURL(CONFIG[key]);
  a.href=url||'#trial';a.dataset.ready=String(!!url);a.textContent=url?('Choose '+plan[0]+plan.slice(1).toLowerCase()+' · '+(yearly?'yearly':'monthly')):'Get '+plan[0]+plan.slice(1).toLowerCase()+' launch updates';if(url){a.target='_blank';configured++;}else a.removeAttribute('target');
 }
 $('checkout-state').hidden=configured>0;
}
function paidReturn(){const u=new URL(location.href);if(u.searchParams.has('paid')){u.searchParams.delete('paid');history.replaceState(null,'',u.pathname+u.search+u.hash);}}
function clients(){const c=read(CLIENTS,{});return c&&typeof c==='object'&&!Array.isArray(c)?c:{};}
function clientOptions(){const c=clients();$('client-select').innerHTML='<option value="">Choose a workspace</option>'+Object.keys(c).map(k=>'<option value="'+esc(k)+'">'+esc(c[k].name)+'</option>').join('');}
function clientSave(){const name=$('client-name').value.trim();if(!name){show('errors','Enter a workspace name.');return;}const c=clients();if(Object.keys(c).length>=20&&!Object.values(c).some(x=>x.name===name)){show('errors','Maximum 20 local workspaces. Export and remove an older one first.');return;}
 const key=Object.keys(c).find(k=>c[k].name===name)||crypto.randomUUID();if(c[key]&&!confirm('Replace the saved local workspace named '+name+'?'))return;c[key]={name,rows,policy:policy()};if(write(CLIENTS,c)){clientOptions();$('client-select').value=key;show('banner','Workspace saved on this device.');}}
function clientLoad(){const c=clients()[$('client-select').value];if(!c){show('errors','Choose a saved workspace.');return;}let next;try{next=normalizeRows(c.rows);}catch{show('errors','That saved workspace is invalid.');return;}if(!confirm('Replace the current entries with this saved workspace?'))return;rows=next;report=null;stale=false;$('client-name').value=c.name;$('policy-limit').value=c.policy?.limit||'';$('policy-keywords').value=c.policy?.keywords||'';renderRows();renderReport();save();}
function queue(){const q=read(QUEUE,[]);return Array.isArray(q)?q.slice(0,20):[];}
async function sync(){
 if(syncing||!navigator.onLine||!CONFIG.CODE_GS_URL||!queue().length)return;
 syncing=true;
 try{const u=new URL(CONFIG.CODE_GS_URL);if(u.protocol!=='https:'||u.hostname!=='script.google.com')throw Error('Signup service is not configured correctly.');
 const q=queue(),entry=q[0],controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 let res;try{res=await fetch(u.href,{method:'POST',body:JSON.stringify(entry),headers:{'Content-Type':'text/plain;charset=utf-8'},signal:controller.signal});}finally{clearTimeout(timer);}
 const data=await res.json();if(!res.ok||data.ok!==true)throw Error(data.error||'Signup not confirmed.');
 write(QUEUE,queue().filter(x=>x.requestId!==entry.requestId));$('signup-state').textContent='Your interest is registered. Thank you.';
 if(queue().length)setTimeout(sync,11000);
 }catch{$('signup-state').textContent='Saved locally — we’ll sync when connection returns. If the service stays unavailable, contact us by email.';}finally{syncing=false;}
}
async function signup(e){
 e.preventDefault();const email=$('email').value.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!$('email-consent').checked)return;
 const q=queue();if(q.length>=20){$('signup-state').textContent='The local signup queue is full. Contact us by email.';return;}
 const entry={email,source:'auditpilot-trial',auditCount:count(),userAgent:navigator.userAgent.slice(0,300),requestId:crypto.randomUUID()};
 if(!q.some(x=>x.email.toLowerCase()===email.toLowerCase()))q.push(entry);
 if(!write(QUEUE,q)){ $('signup-state').textContent='Could not save your signup. Contact us by email; nothing was sent.';return;}
 $('signup-state').textContent=CONFIG.CODE_GS_URL?'Saved locally — we’ll sync when connection returns.':'Saved on this device only. The signup service is not connected yet; contact us by email if you need a response.';
 await sync();
}
$('rule-stat').textContent=String(RULES.length);
restore();paidReturn();renderRows();renderReport();pricing();clientOptions();
$('load-sample').addEventListener('click',()=>{if(rows.some(r=>Object.values(r).some(v=>v))&&!confirm('Replace current entries with the fictional sample?'))return;rows=sampleRows();report=null;stale=false;renderRows();renderReport();save();show('errors','');show('banner','Fictional sample loaded. Select Run audit to see the findings.');});
$('add-row').addEventListener('click',()=>{if(rows.length>=100){show('errors','Maximum 100 entries per batch.');return;}rows.push(blank());renderRows();dirty();$('rows').lastElementChild.querySelector('input').focus();});
$('rows').addEventListener('input',e=>{const el=e.target;if(!el.dataset.field)return;rows[Number(el.dataset.index)][el.dataset.field]=el.value;if(el.dataset.field==='amount'){const a=parseAmount(el.value);el.setAttribute('aria-invalid',String(a.value===null||a.decimals>2||a.value===0));}dirty();});
$('rows').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(!b)return;rows.splice(Number(b.dataset.remove),1);if(!rows.length)rows=[blank()];renderRows();dirty();});
$('run').addEventListener('click',audit);$('pdf').addEventListener('click',exportPDF);
$('csv').addEventListener('click',()=>{if(!report||gated()||stale||busy)return;try{download('AuditPilot-'+report.today+'.csv',csvReport(report),'text/csv;charset=utf-8');}catch{show('errors','CSV could not be downloaded. Try again.');}});
$('files').addEventListener('change',e=>handleFiles(e.target.files));
const dz=$('dropzone');for(const t of ['dragenter','dragover'])dz.addEventListener(t,e=>{e.preventDefault();dz.classList.add('drag-over');});for(const t of ['dragleave','drop'])dz.addEventListener(t,e=>{e.preventDefault();dz.classList.remove('drag-over');if(t==='drop')handleFiles(e.dataTransfer.files);});
dz.addEventListener('keydown',e=>{if(e.target===dz&&['Enter',' '].includes(e.key)){e.preventDefault();$('files').click();}});
$('findings').addEventListener('click',e=>{const a=e.target.closest('[data-row-link]');if(!a)return;e.preventDefault();document.querySelectorAll('.target-row').forEach(r=>r.classList.remove('target-row'));const row=$('entry-'+a.dataset.rowLink);if(!row)return;row.classList.add('target-row');row.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});row.querySelector('input')?.focus({preventScroll:true});});
for(const b of document.querySelectorAll('[data-filter]'))b.addEventListener('click',()=>{filter=b.dataset.filter;renderFindings();});
for(const b of document.querySelectorAll('[data-billing]'))b.addEventListener('click',()=>{billing=b.dataset.billing;pricing();});
$('forget').addEventListener('click',()=>{if(!confirm('Remove the saved audit and all local client workspaces from this device? The free audit count is kept.'))return;try{localStorage.removeItem(KEY);localStorage.removeItem(CLIENTS);}catch{}rows=[blank()];report=null;stale=false;fileCount=0;durations=[];$('file-progress').replaceChildren();renderRows();renderReport();clientOptions();show('banner','Saved audit data and client workspaces cleared from this device.');});
$('client-save').addEventListener('click',clientSave);$('client-load').addEventListener('click',clientLoad);$('client-delete').addEventListener('click',()=>{const key=$('client-select').value,c=clients();if(!c[key]||!confirm('Delete this saved local client workspace?'))return;delete c[key];write(CLIENTS,c);clientOptions();});
for(const id of ['policy-limit','policy-keywords'])$(id).addEventListener('input',dirty);
$('trial').addEventListener('submit',signup);window.addEventListener('online',sync);
document.querySelector('.nav-menu nav').addEventListener('click',e=>{if(e.target.closest('a'))document.querySelector('.nav-menu').open=false;});
if(CONFIG.SITE_URL){try{const u=new URL(CONFIG.SITE_URL);if(u.protocol==='https:'){document.querySelector('link[rel=canonical]').href=u.href;document.querySelector('[property="og:url"]').content=u.href;document.querySelector('[property="og:image"]').content=new URL('assets/og-image.png',u).href;}}catch{}}
if(queue().length)$('signup-state').textContent='An interest registration is saved on this device. It will retry when the signup service is connected.';
// Only make controls interactive after state restoration and all handlers are installed.
$('demo').dataset.ready='true';
$('demo').setAttribute('aria-busy','false');
$('demo').inert=false;
$('auditpilot-loading').hidden=true;
sync();
