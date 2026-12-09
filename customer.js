const $=id=>document.getElementById(id);
const catalog=[['assurance-practitioner','Assurance Practitioner'],['assurance-professional','Assurance Professional'],['assurance-transformation','Assurance Transformation'],['auditpilot-pro','AuditPilot Pro'],['auditpilot-firm','AuditPilot Firm']];
let clerk=null,accounts=[],sessionId=null,generation=0;
function status(text){$('status').textContent=text}
function clearWorkspace(){clearOverview();clearOperations();clearPrivacy();clearBilling();clearSnapshots();generation++;accounts=[];$('workspace').hidden=true;$('account').replaceChildren();$('products').replaceChildren();$('role').textContent='';$('provision').hidden=true;syncNavigation()}
function script(src,key){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(key)s.dataset.clerkPublishableKey=key;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function api(path,method='GET',body){
 const active=clerk?.session;if(!active)throw Error('Sign in again.');
 const token=await active.getToken();
 if(!token||clerk.session?.id!==active.id)throw Error('Session changed. Sign in again.');
 const response=await fetch(path,{method,headers:{authorization:'Bearer '+token,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,credentials:'omit',cache:'no-store',redirect:'error'});
 if(!response.ok){
  if(response.status===401)throw Error('Session could not be verified. Sign out and sign in again.');
  let code;try{code=(await response.json()).error}catch{}
  const match=typeof code==='string'&&/^stripe_(price|product|customer|checkout|payment|portal|other)_(timeout|network|authentication|permission|not_found|bad_request|rate_limit|upstream|rejected|invalid_response|redirect)$/.exec(code);
  if(match&&path.endsWith('/test-checkout'))throw Error('Stripe '+match[1]+' request failed ('+match[2].replaceAll('_',' ')+'). Reference: '+code+'.');
  const checkoutErrors={checkout_url_missing:'Stripe did not return a checkout URL.',checkout_url_invalid:'Stripe returned an invalid checkout URL.',checkout_url_origin:'Stripe returned a checkout domain that is not authorized.',order_requires_review:'Existing test order requires reconciliation; do not create another purchase.'};
  if(path.endsWith('/test-checkout')&&Object.hasOwn(checkoutErrors,code))throw Error(checkoutErrors[code]+' Reference: '+code+'.');
  throw Error('The account service is unavailable or access was denied.');
 }
 const value=await response.json();if(clerk.session?.id!==active.id)throw Error('Session changed.');
 return value;
}
async function productAccess(){
 const run=++generation,account=$('account').value;clearOverview();clearPrivacy();clearBilling();clearSnapshots();$('products').replaceChildren();$('role').textContent='';
 syncNavigation();if(!account)return;
 $('role').textContent='Role: '+(accounts.find(a=>a.id===account)?.role||'unknown');
 const list=await Promise.all(catalog.map(async([sku,name])=>{
  try{const r=await api('/api/accounts/'+encodeURIComponent(account)+'/access/'+sku);return {sku,name,allowed:r.allowed===true,label:r.allowed===true?'Access granted':'Not activated'}}
  catch{return {sku,name,label:'Unable to verify access'}}
 }));
 if(run!==generation||$('account').value!==account||!clerk?.session)return;
 if(list.some(p=>p.allowed&&(p.sku==='assurance-professional'||p.sku==='assurance-transformation'))){$('decision-register').hidden=false;try{await loadSnapshots(account,run)}catch{if(run===generation)$('snapshot-status').textContent='Decision history unavailable.'}}
 if(accounts.find(a=>a.id===account)?.role==='owner'){$('privacy-controls').hidden=false;try{await loadBilling(account,run)}catch{if(run===generation)clearBilling()}}
 if(run!==generation)return;drawOverview(list,account);for(const p of list)$('products').append(drawProduct(p));syncNavigation();
}
async function loadAccounts(){
 const run=++generation;const r=await api('/api/accounts');if(run!==generation)return;
 accounts=Array.isArray(r.accounts)?r.accounts:[];
 $('account').replaceChildren(...accounts.map((a,i)=>{const op=document.createElement('option');op.value=a.id;op.textContent='Workspace '+(i+1);return op}));
 $('workspace').hidden=false;$('provision').hidden=accounts.length!==0;
 status(accounts.length?'Signed in. Product access is checked by the server.':'Signed in. Create a personal workspace to begin.');
 await productAccess();
}
async function changed(){
 const id=clerk?.session?.id||null;if(id===sessionId&&id!==null)return;
 sessionId=id;clearWorkspace();$('signout').hidden=!id;$('user').hidden=!id;
 if(id){
  if($('auth').hasChildNodes())clerk.unmountSignIn($('auth'));
  $('auth').replaceChildren();clerk.mountUserButton($('user'));
  try{await loadAccounts()}catch(e){status(e.message);$('retry').hidden=false}
  await loadOperations();
 }else{
  if($('user').hasChildNodes())clerk.unmountUserButton($('user'));
  $('user').replaceChildren();$('retry').hidden=true;status('Sign in or register with our identity provider.');
  if(!$('auth').hasChildNodes())clerk.mountSignIn($('auth'),{routing:'hash',forceRedirectUrl:location.origin+'/customer.html',signUpForceRedirectUrl:location.origin+'/customer.html'});
 }
}


const productVisuals={
 'assurance-practitioner':['01','assessment','Structured readiness and control assessment.','M12 55V34h13v21m9 0V20h13v35m9 0V8h13v47'],
 'assurance-professional':['02','assessment','Decision history and governance review.','M9 18h60v38H9zM19 29h16m-16 9h34m-34 9h24m32-28 8-8'],
 'assurance-transformation':['03','assessment','Transformation-level assurance and oversight.','M38 7 69 25 38 43 7 25zM7 37l31 18 31-18M7 49l31 18 31-18'],
 'auditpilot-pro':['04','audit','Receipt review and structured audit workflows.','M17 8h42v51l-7-5-7 5-7-5-7 5-7-5-7 5zM26 21h24m-24 10h24m-24 10h14'],
 'auditpilot-firm':['05','audit','Client workspace and audit review workflows.','M8 19h24l7 8h30v33H8zM18 40h18m-18 10h32M45 17h25v28']
};
function drawProduct(p){
 const card=document.createElement('article'),art=document.createElement('div'),index=document.createElement('span'),body=document.createElement('div'),h=document.createElement('h3'),description=document.createElement('p'),state=document.createElement('p');
 const visual=productVisuals[p.sku];card.className='product-card';card.dataset.family=visual[1];card.dataset.state=p.allowed===true?'active':p.allowed===false?'inactive':'unknown';
 art.className='product-art';index.className='product-index';index.textContent=visual[0];art.append(index);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 80 72');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d',visual[3]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.2');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');svg.append(path);art.append(svg);
 body.className='product-content';h.textContent=p.name;description.className='product-description';description.textContent=visual[2];state.className='product-status';state.textContent=p.label;const name=document.createElement('div'),category=document.createElement('span');name.className='product-name';name.append(h,description);category.className='product-category';category.textContent=visual[1]==='audit'?'Audit operations':'AI assurance';body.append(name,category,state);card.append(art,body);return card;
}
function clearOverview(){
 $('overview-stats').hidden=true;$('access-count').textContent='—';$('access-meter').replaceChildren();$('access-summary').textContent='Checking access…';$('billing-overview').textContent='—';$('role-overview').textContent='—';
}
function drawOverview(list,account){
 const active=list.filter(p=>p.allowed===true).length,unknown=list.filter(p=>p.allowed===undefined).length;
 $('access-count').textContent=active+' / '+list.length;
 $('access-summary').textContent=unknown?unknown+' access checks unavailable.':active===0?'No products activated.':active+' products activated.';
 $('access-meter').replaceChildren(...list.map(p=>{const s=document.createElement('span');s.className=p.allowed===true?'active':p.allowed===undefined?'unknown':'';return s}));
 $('role-overview').textContent=accounts.find(a=>a.id===account)?.role==='owner'?'Owner':accounts.find(a=>a.id===account)?.role==='member'?'Member':'Unknown';
 $('overview-stats').hidden=false;
}


function syncNavigation(){
 const shown=!$('workspace').hidden;
 $('workspace-nav').hidden=!shown;$('app-layout').classList.toggle('has-workspace',shown);
 const buttons=[...$('workspace-nav').querySelectorAll('[data-target]')];
 for(const b of buttons){const target=$(b.dataset.target);b.hidden=!shown||!target||target.hidden||(target.id==='catalog-section'&&$('account').value==='');if(b.hidden)b.removeAttribute('aria-current')}
 if(!buttons.some(b=>!b.hidden&&b.getAttribute('aria-current')==='true')&&shown)buttons[0].setAttribute('aria-current','true');
}
$('workspace-nav').addEventListener('click',event=>{
 const b=event.target.closest('[data-target]');if(!b||b.hidden)return;
 const target=$(b.dataset.target);if(!target||target.hidden)return;
 for(const item of $('workspace-nav').querySelectorAll('[data-target]'))item.removeAttribute('aria-current');
 b.setAttribute('aria-current','true');target.scrollIntoView({block:'start'});
});


// EL-TRACK-1 guidance: control-specific suggestions, not evidence of actual deficiencies.
const controlGuidance={
 A01:['Identity and access',3,true,'Define accountable access roles, enforce least privilege and test privileged access boundaries.','Access matrix, role approval and negative authorization test results.'],
 A02:['Input safety and privacy',3,true,'Classify inputs, minimize personal data and test sensitive-data handling and unsafe input scenarios.','Data inventory, retention rules, privacy assessment and redacted safety test results.'],
 A03:['Retrieval and source quality',2,true,'Define approved sources, test retrieval relevance and check unsupported or stale answers.','Source register, retrieval evaluation set and documented accuracy exceptions.'],
 A04:['Agent permissions and recovery',3,true,'Restrict tool permissions, require approval for consequential actions and exercise recovery.','Tool permission matrix, approval workflow and rollback or recovery test record.'],
 A05:['Inference performance',2,false,'Benchmark representative workloads against defined latency, throughput and reliability thresholds.','Load-test results, latency percentiles and capacity assumptions.'],
 A06:['Evaluation and observability',3,true,'Establish evaluation criteria, monitoring, escalation thresholds and regression tests.','Evaluation baseline, monitoring dashboard, alert routing and regression evidence.'],
 O01:['Ownership and success criteria',3,true,'Assign a decision owner, agree measurable acceptance criteria and document risk ownership.','Accountability matrix, approved success measures and decision authority.'],
 O02:['Process and escalation',2,false,'Map operating handoffs, incident escalation and exception resolution.','Process map, escalation matrix and exercised incident procedure.'],
 O03:['Adoption and training',2,false,'Prepare affected users, training, support and feedback channels.','Training plan, completion evidence and user acceptance feedback.'],
 O04:['Costs and benefits',2,false,'Baseline operating costs, quantify expected benefits and define variance review.','Cost model, benefits assumptions and measurement plan.']
};
const statusLabels={unknown:'Not assessed',absent:'Not in place',planned:'Planned',implemented:'Implemented',documented:'Documented'};
function reportNode(tag,content,cls){const el=document.createElement(tag);if(content!==undefined)el.textContent=content;if(cls)el.className=cls;return el}
function decisionReport(r,previous){
 const container=reportNode('div',undefined,'decision-report');
 const controls=Object.entries(controlGuidance).map(([id,g])=>({id,name:g[0],weight:g[1],critical:g[2],action:g[3],evidence:g[4],status:r.controls[id]}));
 const gaps=controls.filter(c=>c.status!=='documented'),unknown=controls.filter(c=>c.status==='unknown').length;
 const ranking={unknown:0,absent:1,planned:2,implemented:3,documented:4};
 gaps.sort((a,b)=>Number(b.critical)-Number(a.critical)||ranking[a.status]-ranking[b.status]||b.weight-a.weight||a.id.localeCompare(b.id));
 const gate=r.recommendation==='HOLD'?'Hold deployment. Resolve critical evidence gaps, assess unknown controls and address the readiness threshold before another decision.':r.recommendation==='CONDITIONAL REVIEW'?'Proceed to conditional review only. Assign remaining actions and obtain accountable approval before deployment.':'Ready for evidence review, not deployment approval. Independently validate reported evidence and obtain accountable sign-off.';
 container.append(reportNode('h4','Decision rationale'),reportNode('p',gate,'decision-rationale'));
 const metrics=reportNode('div',undefined,'decision-metrics');
 for(const [label,value] of [['Weighted readiness',r.score+'%'],['Critical gaps',r.critical_gaps+' / 6'],['Documented controls',(10-r.gaps)+' / 10'],['Not assessed',String(unknown)]]){
  const m=reportNode('div',undefined,'decision-metric');m.append(reportNode('span',label),reportNode('strong',value));metrics.append(m)
 }
 container.append(metrics);
 const meter=reportNode('div',undefined,'decision-meter');meter.setAttribute('role','img');meter.setAttribute('aria-label','Weighted reported readiness '+r.score+' percent');const fill=reportNode('span');fill.style.width=Math.max(0,Math.min(100,r.score))+'%';meter.append(fill);container.append(meter);
 container.append(reportNode('h4','Control coverage'));
 const coverage=reportNode('div',undefined,'control-coverage');
 for(const state of Object.keys(statusLabels)){const count=controls.filter(c=>c.status===state).length;const row=reportNode('div',undefined,'coverage-row'),track=reportNode('div',undefined,'coverage-track'),bar=reportNode('span');bar.dataset.status=state;bar.style.width=count*10+'%';track.append(bar);row.append(reportNode('span',statusLabels[state]),track,reportNode('strong',count+' / 10'));coverage.append(row)}
 container.append(coverage,reportNode('h4','Prioritized remediation plan'));
 if(!gaps.length)container.append(reportNode('p','No outstanding reported documentation gaps. Independently verify all ten controls before approval.'));
 for(const c of gaps){
  const row=reportNode('div',undefined,'remediation-row');
  const action=c.status==='unknown'?'Assess current state first. '+c.action:c.status==='implemented'?'Collect and review implementation evidence. '+c.evidence:c.status==='planned'?'Complete planned implementation. '+c.action:c.action;
  const learning=reportNode('a','Open '+c.id+' implementation cheat sheet','remediation-learn');learning.href=new URL('learn-cheatsheets.html#guide-'+c.id.toLowerCase(),location.href).href;learning.target='_blank';learning.rel='noopener noreferrer';
  row.append(reportNode('strong',(c.critical?'P1 · Decision blocker':'P2 · Improvement')+' — '+c.name),reportNode('p','Reported status: '+statusLabels[c.status]),reportNode('p',action),reportNode('p','Evidence to request: '+c.evidence,'evidence-line'),learning);container.append(row)
 }
 const library=reportNode('a','Browse all ten implementation cheat sheets','remediation-learn');library.href=new URL('learn-cheatsheets.html',location.href).href;library.target='_blank';library.rel='noopener noreferrer';container.append(library);
 container.append(reportNode('h4','Changes since preceding review'));
 if(previous){
  const changed=controls.filter(c=>previous.controls[c.id]!==c.status);
  container.append(reportNode('p',changed.length?changed.length+' control status changes; '+(r.critical_gaps-previous.critical_gaps)+' net change in critical gaps.':'No reported control status changes.'));
  for(const c of changed)container.append(reportNode('p',c.name+': '+statusLabels[previous.controls[c.id]]+' → '+statusLabels[c.status]))
 }else container.append(reportNode('p','Baseline recorded. Repeat the assessment after remediation using the same project name.'));
 container.append(reportNode('h4','Review and acceptance criteria'),reportNode('p','Reassess after action owners complete remediation and an accountable reviewer verifies the suggested evidence. Resolve all unknown and critical documentation gaps and reach the applicable readiness threshold. Obtain explicit approval outside this tool.'));
 container.append(reportNode('p','Methodology '+r.methodology+' · Weighted self-reported control maturity (0–3); unknown and absent score zero. A documented status is not independently verified. Recommendations are rules-based guidance, not certification, regulatory compliance or a guarantee of deployment safety.','fine-print'));
 return container;
}
function downloadDecision(r,body){
 // Serialize DOM built exclusively with textContent. No external resources or scripts.
 const title=reportNode('h1',r.project_code+' — assurance decision brief');
 const summary=reportNode('p',r.recommendation+' · '+r.score+'% reported readiness · '+new Date(r.created_at*1000).toISOString()+' · Record '+r.id);
 const page='<!doctype html><html lang="en"><meta charset="utf-8"><title>Assurance decision brief</title><style>body{font:15px/1.55 system-ui;color:#18352a;max-width:850px;margin:36px auto;padding:0 22px}h1,h4{color:#18352a}h4{border-bottom:1px solid #ccd7ce;padding-bottom:5px}.decision-metrics{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.decision-metric{border:1px solid #ccd7ce;padding:12px}.decision-metric strong{display:block;font-size:24px}.remediation-row{border-bottom:1px solid #dce3dd;padding:10px 0;break-inside:avoid}.coverage-row{display:grid;grid-template-columns:140px 1fr 60px;gap:10px}.coverage-track,.decision-meter{background:#e4e9e4;height:10px;margin:6px 0}.coverage-track span,.decision-meter span{display:block;background:#47765d;height:100%}.fine-print{font-size:12px} @media print{body{margin:0;max-width:none}}</style>'+title.outerHTML+summary.outerHTML+body.outerHTML+'</html>';
 const u=URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=u;a.download='efficiency-labs-decision-brief.html';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}

const controlNames=[['A01','Identity and access'],['A02','Input safety and privacy'],['A03','Retrieval and source quality'],['A04','Agent permissions and recovery'],['A05','Inference performance'],['A06','Evaluation and observability'],['O01','Ownership and success criteria'],['O02','Process and escalation'],['O03','Adoption and training'],['O04','Costs and benefits']];
function clearSnapshots(){
 $('decision-register').hidden=true;$('snapshot-history').replaceChildren();$('snapshot-status').textContent='';$('snapshot-form').reset();$('project-names').replaceChildren();
}
for(const [id,name] of controlNames){
 const label=document.createElement('label'),select=document.createElement('select');label.textContent=id+' · '+name;select.id='control-'+id;
 for(const value of ['unknown','absent','planned','implemented','documented']){const opt=document.createElement('option');opt.value=value;opt.textContent=statusLabels[value];select.append(opt)}
 label.append(select);$('snapshot-controls').append(label);
}
async function loadSnapshots(account,run){
 const r=await api('/api/accounts/'+encodeURIComponent(account)+'/assurance-snapshots');
 if(run!==generation||$('account').value!==account||!clerk?.session)return;
 const rows=Array.isArray(r.snapshots)?r.snapshots:[];const container=$('snapshot-history');container.replaceChildren();
 const heading=document.createElement('h3');heading.textContent='Server-recorded history ('+rows.length+'/100)';container.append(heading);
 $('project-names').replaceChildren(...[...new Set(rows.map(r=>r.project_code))].map(name=>{const o=document.createElement('option');o.value=name;return o}));
 const priorByProject=new Map();
 // Server returns newest first. Compare each entry with its next older entry.
 for(let i=rows.length-1;i>=0;i--){const r=rows[i],previous=priorByProject.get(r.project_code);priorByProject.set(r.project_code,r);const card=document.createElement('article');card.className='metric';
  const h=document.createElement('h3');h.textContent=r.project_code+' · '+new Date(r.created_at*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  const p=document.createElement('p');p.textContent=r.score+'% reported readiness · '+r.recommendation+' · '+r.critical_gaps+' critical gaps';
  const delta=document.createElement('p');delta.textContent=previous?'Change from preceding snapshot: '+(r.score-previous.score>=0?'+':'')+(r.score-previous.score)+' percentage points':'Initial recorded snapshot';
  const detail=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Control status and record reference';detail.append(summary);
  const body=document.createElement('p');body.textContent=controlNames.map(([id])=>id+': '+r.controls[id]).join(' · ')+' | '+r.methodology+' | '+r.id;detail.append(body);
  const brief=decisionReport(r,previous);const expanded=reportNode('details',undefined,'decision-details');expanded.open=i===0;expanded.append(reportNode('summary','Decision brief & action plan'),brief);const exportButton=reportNode('button','Download decision brief','secondary');exportButton.type='button';exportButton.onclick=()=>downloadDecision(r,brief);card.append(h,p,delta,expanded,exportButton,detail);container.insertBefore(card,heading.nextSibling);
 }
 if(!rows.length){const p=document.createElement('p');p.textContent='No snapshots saved yet.';container.append(p)}
 $('snapshot-save').disabled=rows.length>=100;
}
$('snapshot-form').onsubmit=async e=>{
 e.preventDefault();const account=$('account').value,run=generation,b=$('snapshot-save');b.disabled=true;
 try{const controls=Object.fromEntries(controlNames.map(([id])=>[id,$('control-'+id).value]));
  await api('/api/accounts/'+encodeURIComponent(account)+'/assurance-snapshots','POST',{projectCode:$('project-code').value,controls});
  if(run!==generation)return;$('snapshot-status').textContent='Snapshot recorded. Your decision brief and remediation plan are available below.';await loadSnapshots(account,run);
 }catch(e){if(run===generation){$('snapshot-status').textContent=e.message;b.disabled=false}}
};


function clearBilling(){
 $('billing-overview').textContent='Unavailable';$('billing').hidden=true;$('checkout-start').hidden=true;$('portal-start').hidden=true;$('checkout-start').disabled=false;$('billing-status').textContent='';$('purchase-history').replaceChildren();
}
async function loadBilling(account,run){
 const r=await api('/api/accounts/'+encodeURIComponent(account)+'/test-checkout');
 if(run!==generation||$('account').value!==account||!clerk?.session||r.mode!=='test')return;
 $('billing-overview').textContent=r.enabled?'Sandbox ready':'Sandbox off';$('billing').hidden=false;$('checkout-start').hidden=r.canCheckout!==true;$('portal-start').hidden=r.canPortal!==true;
 const labels={not_started:'No test purchase',reserved:'Checkout reserved',checkout_pending:'Awaiting verified payment',paid:'Payment verified',review_required:'Payment requires review'};
 $('billing-status').textContent=(r.enabled?'Sandbox available. ':'Sandbox disabled. ')+(labels[r.status]||'Status unavailable');
 $('purchase-history').replaceChildren();
 if(r.purchase){const p=document.createElement('p');p.textContent='Assurance Professional · '+new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(r.purchase.amount/100)+' · '+(labels[r.purchase.status]||'Unknown')+' · '+new Date(r.purchase.createdAt*1000).toISOString().slice(0,10);$('purchase-history').append(p)}
}
$('billing-refresh').onclick=()=>productAccess().catch(()=>status('Unable to refresh purchase status.'));
$('checkout-start').onclick=async()=>{
 const account=$('account').value,run=generation,b=$('checkout-start');b.disabled=true;
 try{
  const r=await api('/api/accounts/'+encodeURIComponent(account)+'/test-checkout','POST');
  if(run!==generation||!clerk?.session)return;
  const u=new URL(r.url);if(r.mode!=='test'||u.origin!=='https://checkout.stripe.com'||u.username||u.password)throw Error('Invalid checkout destination.');
  location.assign(u.href);
 }catch(e){if(run===generation)$('billing-status').textContent=e.message}
 finally{if(run===generation)b.disabled=false}
};


function clearPrivacy(){
 $('privacy-controls').hidden=true;$('deletion-confirm').value='';$('privacy-status').textContent='';
}
$('workspace-export').onclick=async()=>{
 const account=$('account').value,run=generation;
 try{const value=await api('/api/accounts/'+encodeURIComponent(account)+'/workspace-export');
  if(run!==generation||!clerk?.session)return;
  const u=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=u;a.download='efficiency-labs-workspace.json';a.click();URL.revokeObjectURL(u);
  $('privacy-status').textContent='Workspace export prepared.';
 }catch(e){if(run===generation)$('privacy-status').textContent=e.message}
};
$('deletion-send').onclick=async()=>{
 const account=$('account').value,run=generation,b=$('deletion-send');
 if($('deletion-confirm').value!=='REQUEST DELETION'){$('privacy-status').textContent='Enter the exact confirmation phrase.';return}
 b.disabled=true;
 try{const r=await api('/api/accounts/'+encodeURIComponent(account)+'/deletion-request','POST',{confirm:'REQUEST DELETION'});
  if(run!==generation)return;$('privacy-status').textContent='Deletion request '+r.request.state+'. Reference: '+r.request.id+'. No records have been erased by this request.';$('deletion-confirm').value='';
 }catch(e){if(run===generation)$('privacy-status').textContent=e.message}finally{b.disabled=false}
};
$('portal-start').onclick=async()=>{
 const account=$('account').value,run=generation,b=$('portal-start');b.disabled=true;
 try{const r=await api('/api/accounts/'+encodeURIComponent(account)+'/test-portal','POST');
  if(run!==generation||!clerk?.session)return;
  const u=new URL(r.url);if(r.mode!=='test'||u.origin!=='https://billing.stripe.com'||u.username||u.password||u.pathname!=='/p/session')throw Error('Invalid billing destination.');
  location.assign(u.href);
 }catch(e){if(run===generation)$('billing-status').textContent=e.message}finally{if(run===generation)b.disabled=false}
};


function clearOperations(){$('operations').hidden=true;$('operations-metrics').replaceChildren();syncNavigation()}
async function loadOperations(){
 const active=clerk?.session?.id;
 try{const r=await api('/api/operations/summary');if(!active||clerk?.session?.id!==active||r.mode!=='staging')return;
 const names={active_accounts:'Active workspaces',test_orders:'Test orders',fulfilled_orders:'Fulfilled test orders',payment_holds:'Payment holds',deletion_requests:'Deletion review requests',snapshots:'Decision snapshots'};
 $('operations-metrics').replaceChildren();
 for(const [key,label] of Object.entries(names)){const card=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=label;p.textContent=Number.isSafeInteger(r.summary?.[key])?String(r.summary[key]):'Unavailable';card.append(h,p);$('operations-metrics').append(card)}
 $('operations').hidden=false;syncNavigation();
 }catch{if(clerk?.session?.id===active)clearOperations()}
}
$('operations-refresh').onclick=()=>loadOperations();

$('account').onchange=()=>productAccess().catch(()=>status('Unable to verify product access.'));
$('provision').onclick=async()=>{const b=$('provision');b.disabled=true;try{await api('/api/accounts/provision','POST');await loadAccounts()}catch(e){status(e.message)}finally{b.disabled=false}};
$('retry').onclick=()=>loadAccounts().catch(e=>status(e.message));
$('signout').onclick=async()=>{clearWorkspace();try{await clerk.signOut({redirectUrl:location.origin+'/customer.html'});await changed()}catch{status('Sign-out could not be confirmed. Close this tab or retry.')}};
window.addEventListener('pagehide',clearWorkspace);
window.addEventListener('pageshow',e=>{if(e.persisted&&clerk?.session){loadAccounts().catch(()=>status('Session must be verified again.'));loadOperations()}});
(async()=>{
 try{
  const res=await fetch('/api/config',{cache:'no-store',credentials:'omit',redirect:'error'});
  if(!res.ok)throw Error();const cfg=await res.json();
  if(!cfg.enabled){status('Customer accounts are not activated in this preview.');return}
  const issuer=new URL(cfg.issuer),key=cfg.publishableKey;
  if(issuer.protocol!=='https:'||issuer.origin!==cfg.issuer||!/^pk_test_[A-Za-z0-9_+=/-]+$/.test(key)||atob(key.slice(8)).replace(/\$$/,'')!==issuer.host)throw Error();
  await script(issuer.origin+'/npm/@clerk/ui@1/dist/ui.browser.js');
  await script(issuer.origin+'/npm/@clerk/clerk-js@6/dist/clerk.browser.js',key);
  clerk=window.Clerk;await clerk.load({ui:{ClerkUI:window.__internal_ClerkUICtor}});
  clerk.addListener(()=>changed().catch(()=>status('Unable to initialize the session.')),{skipInitialEmit:true});
  await changed();
 }catch{clearWorkspace();status('Customer accounts are unavailable. No purchase or account data has been submitted.')}
})();
