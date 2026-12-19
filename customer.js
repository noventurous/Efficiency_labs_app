const $=id=>document.getElementById(id);
// Only the private acceptance site needs an Access cookie alongside the Clerk bearer token.
const accountCredentials=/^https:\/\/efficiency-labs-acceptance\.[a-z0-9-]+\.workers\.dev$/.test(location.origin)?'same-origin':'omit';
const catalog=[['assurance-practitioner','Assurance Practitioner'],['assurance-professional','Assurance Professional'],['assurance-transformation','Assurance Transformation'],['auditpilot-pro','AuditPilot Pro'],['auditpilot-firm','AuditPilot Firm']];
let clerk=null,accounts=[],sessionId=null,generation=0,billingMode=null;
function status(text){$('status').textContent=text}
function clearWorkspace(){clearOverview();clearOperations();clearPrivacy();clearBilling();clearSnapshots();generation++;accounts=[];$('workspace').hidden=true;$('account').replaceChildren();$('products').replaceChildren();$('role').textContent='';$('provision').hidden=true;syncNavigation()}
function script(src,key,integrity){
 return new Promise((resolve,reject)=>{
  const s=document.createElement('script');
  if(integrity)s.integrity=integrity;
  s.src=src;s.crossOrigin='anonymous';s.async=true;
  if(key)s.dataset.clerkPublishableKey=key;
  const cancel=()=>{s.remove();reject(Error('Sign-in could not be loaded.'))};
  const timer=setTimeout(cancel,15000);
  s.onload=()=>{clearTimeout(timer);resolve()};
  s.onerror=()=>{clearTimeout(timer);cancel()};
  document.head.append(s);
 });
}
async function waitForIdentity(promise){
 let timer;
 try{return await Promise.race([promise,new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Error('Sign-in could not be verified.')),20000);
 })])}finally{clearTimeout(timer)}
}
let sessionTimer;
const sessionMessage='Session could not be verified. Retry or sign out and sign in again.';
function lockWorkspace(message){
 clearWorkspace();$('user').hidden=true;$('signout').hidden=!clerk?.session;$('retry').hidden=false;status(message);
}
function sessionDeadline(session){
 const times=[session.expireAt,session.abandonAt].filter(d=>d instanceof Date).map(d=>d.getTime()).filter(Number.isFinite);
 return Math.min(...times);
}
function expiredSession(session){
 return !session||(session.status!==undefined&&session.status!=='active')||sessionDeadline(session)<=Date.now();
}
function watchSession(){
 clearTimeout(sessionTimer);
 const session=clerk?.session;
 if(!session)return;
 if(expiredSession(session)){lockWorkspace(sessionMessage);return}
 const ms=sessionDeadline(session)-Date.now();
 if(Number.isFinite(ms))sessionTimer=setTimeout(watchSession,Math.min(2147483647,Math.max(1,ms)));
}
async function api(path,method='GET',body,offerVersion){
 const active=clerk?.session,requestGeneration=generation;
 const current=()=>requestGeneration===generation&&clerk?.session?.id===active?.id;
 function denied(message=sessionMessage){
  if(current())lockWorkspace(message);
  throw Error(message);
 }
 if(expiredSession(active))denied();
 let token;
 try{token=await waitForIdentity(active.getToken())}catch{throw Error('Unable to reach sign-in. Check your connection and retry.')}
 if(!current())throw Error('Session or workspace changed.');
 if(!token||expiredSession(clerk.session))denied();
 const response=await fetch(path,{method,headers:{authorization:'Bearer '+token,...(offerVersion?{'x-offer-version':offerVersion}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,mode:'same-origin',credentials:accountCredentials,cache:'no-store',redirect:'error'});
 if(!response.ok){
  if(response.status===401)denied();
  let code;try{code=(await response.json()).error}catch{}
  if(response.status===403&&['account_access_denied','owner_required'].includes(code))
   denied('Workspace access changed. Retry to load your available workspaces.');
  if(response.status===403&&current()&&path.startsWith('/api/accounts/'+encodeURIComponent($('account').value)+'/assurance-')){
   clearSnapshots();syncNavigation();status('Paid access could not be verified. Refresh product access to check again.');
  }
  const match=typeof code==='string'&&/^stripe_(price|product|customer|checkout|payment|portal|other)_(timeout|network|authentication|permission|not_found|bad_request|rate_limit|upstream|rejected|invalid_response|redirect)$/.exec(code);
  if(match&&path.endsWith('/'+billingMode+'-checkout'))throw Error('Stripe '+match[1]+' request failed ('+match[2].replaceAll('_',' ')+'). Reference: '+code+'.');
  const actionErrors={invalid_action:'Check the task details and target date.',action_evidence_required:'Add an owner and an evidence reference before marking work done.',action_refresh_required:'This task or assessment changed in another window. Refresh the page before editing again.'};
  if(path.endsWith('/assurance-actions')&&Object.hasOwn(actionErrors,code))throw Error(actionErrors[code]);
  const checkoutErrors={offer_refresh_required:'Refresh purchase status and review the current seller and terms before checkout.',checkout_url_missing:'Stripe did not return a checkout URL.',checkout_url_invalid:'Stripe returned an invalid checkout URL.',checkout_url_origin:'Stripe returned a checkout domain that is not authorized.',order_requires_review:'Refresh purchase status. If the order still needs review, contact support. Do not pay again.',already_entitled:'This workspace already has access. Refresh purchase status.'};
  if(path.endsWith('/'+billingMode+'-checkout')&&Object.hasOwn(checkoutErrors,code))throw Error(checkoutErrors[code]+' Reference: '+code+'.');
  throw Error('The account service is unavailable or access was denied.');
 }
 const value=await response.json();
 if(!current())throw Error('Session or workspace changed.');
 if(expiredSession(clerk.session))denied();
 return value;
}
let termTimer;
function watchTerm(grant,run){
 if(!grant?.allowed||!Number.isSafeInteger(grant.validUntil)||!Number.isSafeInteger(grant.serverTime))return;
 const due=performance.now()+Math.max(1,grant.validUntil-grant.serverTime)*1000;
 const check=()=>{
  if(run!==generation)return;
  const remaining=due-performance.now();
  if(remaining>0){termTimer=setTimeout(check,Math.min(2147483647,Math.ceil(remaining)));return}
  // The clock only schedules a refresh. The Worker decides access on every request.
  void productAccess().catch(()=>status('Unable to verify product access.'));
 };
 check();
}
async function productAccess(){
 const run=++generation,account=$('account').value;clearOverview();clearPrivacy();clearBilling();clearSnapshots();$('products').replaceChildren();$('role').textContent='';
 syncNavigation();if(!account)return;
 $('role').textContent='Role: '+(accounts.find(a=>a.id===account)?.role||'unknown');
 const grants=await Promise.all(catalog.map(async([sku,name])=>{
  try{
   const r=await api('/api/accounts/'+encodeURIComponent(account)+'/access/'+sku);
   if(typeof r.allowed!=='boolean'||(r.sku!==undefined&&r.sku!==sku))throw Error();
   return {sku,name,allowed:r.allowed,historyAvailable:r.historyAvailable===true,
    validUntil:r.validUntil,serverTime:r.serverTime,label:r.allowed?'Access granted':r.historyAvailable===true?'Read-only history':'Not activated'};
  }
  catch{return {sku,name,label:'Unable to verify access'}}
 }));
 if(run!==generation||$('account').value!==account||!clerk?.session)return;
 // Show the launch product and any existing verified grants without advertising inactive tiers.
 const list=grants.filter(p=>p.sku==='assurance-professional'||p.allowed);
 watchTerm(list.find(p=>p.sku==='assurance-professional'),run);
 const writable=list.some(p=>p.allowed&&(p.sku==='assurance-professional'||p.sku==='assurance-transformation'));
 historyReadOnly=!writable;
 $('snapshot-form').hidden=historyReadOnly;
 $('snapshot-instructions').hidden=historyReadOnly;
 $('retained-history').hidden=!historyReadOnly;
 $('improve-instructions').hidden=historyReadOnly;
 if(writable||list.some(p=>p.historyAvailable)){$('decision-register').hidden=false;try{await loadSnapshots(account,run)}catch{if(run===generation)$('snapshot-status').textContent='Decision history unavailable.'}}
 if(run!==generation)return;
 if(accounts.find(a=>a.id===account)?.role==='owner'){
  $('privacy-controls').hidden=false;
  try{await loadBilling(account,run)}catch{
   if(run===generation){
    clearBilling();
    $('billing').hidden=false;
    $('billing-status').textContent='We could not verify your purchase status. Refresh or contact support. Do not pay again.';
   }
  }
 }
 if(run!==generation)return;drawOverview(list,account);for(const p of list)$('products').append(drawProduct(p));syncNavigation();
}
async function loadAccounts(){
 const run=++generation;const r=await api('/api/accounts');if(run!==generation)return;
 accounts=Array.isArray(r.accounts)?r.accounts:[];
 $('account').replaceChildren(...accounts.map((a,i)=>{const op=document.createElement('option');op.value=a.id;op.textContent='Workspace '+(i+1);return op}));
 $('workspace').hidden=false;$('retry').hidden=true;$('user').hidden=false;$('provision').hidden=accounts.length!==0;
 status(accounts.length?'Signed in. Product access is checked by the server.':'Signed in. Create a personal workspace to begin.');
 await productAccess();
}
async function changed(){
 const id=clerk?.session?.id||null;
 watchSession();
 if(id&&(expiredSession(clerk.session)||id===sessionId))return;
 sessionId=id;clearWorkspace();$('signout').hidden=!id;$('user').hidden=!id;
 if(id){
  if($('auth').hasChildNodes())clerk.unmountSignIn($('auth'));
  if($('user').hasChildNodes())clerk.unmountUserButton($('user'));
  $('auth').replaceChildren();clerk.mountUserButton($('user'));
  try{await loadAccounts()}catch(e){if(id===clerk?.session?.id){status(e.message);$('retry').hidden=false}return}
  if(id===clerk?.session?.id&&!$('workspace').hidden)await loadOperations();
 }else{
  if($('user').hasChildNodes())clerk.unmountUserButton($('user'));
  $('user').replaceChildren();$('retry').hidden=true;status('Sign in or register with our identity provider.');
  if(!$('auth').hasChildNodes())clerk.mountSignIn($('auth'),{routing:'hash',forceRedirectUrl:location.origin+'/customer.html',signUpForceRedirectUrl:location.origin+'/customer.html'});
 }
}


const productVisuals={
 'assurance-practitioner':['02','assessment','Structured readiness and control assessment.','M12 55V34h13v21m9 0V20h13v35m9 0V8h13v47'],
 'assurance-professional':['01','assessment','Saved reviews, improvement tasks and progress reports.','M9 18h60v38H9zM19 29h16m-16 9h34m-34 9h24m32-28 8-8'],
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
 body.className='product-content';h.textContent=p.name;description.className='product-description';description.textContent=visual[2];
 if(p.allowed&&Number.isSafeInteger(p.validUntil)&&p.validUntil>0&&p.validUntil<8640000000000){
  const time=document.createElement('time');
  time.dateTime=new Date(p.validUntil*1000).toISOString();
  time.textContent=' Editing ends '+time.dateTime.slice(0,16).replace('T',' ')+' UTC. No automatic renewal.';
  description.append(time);
 }
 state.className='product-status';state.textContent=p.label;const name=document.createElement('div'),category=document.createElement('span');name.className='product-name';name.append(h,description);category.className='product-category';category.textContent=visual[1]==='audit'?'Audit operations':'AI assurance';body.append(name,category,state);card.append(art,body);return card;
}
function clearOverview(){
 clearTimeout(termTimer);
 $('overview-stats').hidden=true;$('access-count').textContent='—';$('access-meter').replaceChildren();$('access-summary').textContent='Checking access…';$('billing-overview').textContent='—';$('role-overview').textContent='—';
}
function drawOverview(list,account){
 const active=list.filter(p=>p.allowed===true).length,unknown=list.filter(p=>p.allowed===undefined).length;
 $('access-count').textContent=active+' / '+list.length;
 $('access-summary').textContent=unknown?'Some access checks are unavailable.':list.some(p=>p.historyAvailable)&&!active?'Editing has ended. Retained history is available.':active===0?'No products activated.':active===1?'One product activated.':active+' products activated.';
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
 b.setAttribute('aria-current','true');
 const heading=target.querySelector('h2');
 if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}
 target.scrollIntoView({block:'start'});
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
 const gate=r.recommendation==='HOLD'?'Not ready to launch. Fix important gaps and check anything not yet assessed before making a new decision.':r.recommendation==='CONDITIONAL REVIEW'?'Some work remains. Assign the remaining tasks and get approval from the person responsible before launch.':'Ready for an evidence review, not approval to launch. Ask a responsible reviewer to check the evidence and confirm the decision.';
 container.append(reportNode('h4','Decision rationale'),reportNode('p',gate,'decision-rationale'));
 const metrics=reportNode('div',undefined,'decision-metrics');
 for(const [label,value] of [['Readiness score',r.score+'%'],['Critical gaps',r.critical_gaps+' / 6'],['Documented controls',(10-r.gaps)+' / 10'],['Not assessed',String(unknown)]]){
  const m=reportNode('div',undefined,'decision-metric');m.append(reportNode('span',label),reportNode('strong',value));metrics.append(m)
 }
 container.append(metrics);
 const meter=reportNode('div',undefined,'decision-meter');meter.setAttribute('role','img');meter.setAttribute('aria-label','Weighted reported readiness '+r.score+' percent');const fill=reportNode('span');fill.style.width=Math.max(0,Math.min(100,r.score))+'%';meter.append(fill);container.append(meter);
 container.append(reportNode('h4','Control coverage'));
 const coverage=reportNode('div',undefined,'control-coverage');
 for(const state of Object.keys(statusLabels)){const count=controls.filter(c=>c.status===state).length;const row=reportNode('div',undefined,'coverage-row'),track=reportNode('div',undefined,'coverage-track'),bar=reportNode('span');bar.dataset.status=state;bar.style.width=count*10+'%';track.append(bar);row.append(reportNode('span',statusLabels[state]),track,reportNode('strong',count+' / 10'));coverage.append(row)}
 container.append(coverage,reportNode('h4','Prioritized remediation plan'),reportNode('p',ELRisk.notice,'gap-risk-note'));
 if(!gaps.length)container.append(reportNode('p','No outstanding reported documentation gaps. Independently verify all ten controls before approval.'));
 for(const c of gaps){
  const row=reportNode('div',undefined,'remediation-row');
  const simple=plainControls[c.id][1];const action=c.status==='unknown'?'Check what is already in place. '+simple:c.status==='implemented'?'Gather and review evidence that the work is complete.':c.status==='planned'?'Finish the planned work. '+simple:simple;
  const learning=reportNode('a','Open '+c.id+' implementation cheat sheet','remediation-learn');learning.href=new URL('learn-cheatsheets.html#guide-'+c.id.toLowerCase(),location.href).href;learning.target='_blank';learning.rel='noopener noreferrer';
  row.append(reportNode('strong',(c.critical?'Important — address before launch':'Improvement opportunity')+' — '+plainControls[c.id][0]),reportNode('p','Reported status: '+statusLabels[c.status]),ELRisk.card(c.id),reportNode('p',action),reportNode('p','Evidence to request: '+c.evidence,'evidence-line'),learning);container.append(row)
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
function downloadDecision(r,body,filename='efficiency-labs-decision-brief.html',label='Assurance decision brief'){
 // Serialize DOM built exclusively with textContent. No external resources or scripts.
 const title=reportNode('h1',r.project_code+' — '+label);
 const summary=reportNode('p',r.recommendation+' · '+r.score+'% reported readiness · '+new Date(r.created_at*1000).toISOString()+' · Record '+r.id);
 const page='<!doctype html><html lang="en"><meta charset="utf-8"><title>'+label+'</title><style>body{font:15px/1.55 system-ui;color:#18352a;max-width:850px;margin:36px auto;padding:0 22px}h1,h4{color:#18352a}h4{border-bottom:1px solid #ccd7ce;padding-bottom:5px}.decision-metrics{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}.decision-metric{border:1px solid #ccd7ce;padding:12px}.decision-metric strong{display:block;font-size:24px}.remediation-row{border-bottom:1px solid #dce3dd;padding:10px 0;break-inside:avoid}.coverage-row{display:grid;grid-template-columns:140px 1fr 60px;gap:10px}.coverage-track,.decision-meter{background:#e4e9e4;height:10px;margin:6px 0}.coverage-track span,.decision-meter span{display:block;background:#47765d;height:100%}.fine-print{font-size:12px} .trend-bars{display:flex;gap:8px;align-items:end}.trend-column{flex:1;text-align:center;min-width:20px}.trend-track{height:96px;background:#e4e9e4;display:flex;align-items:end}.trend-track span{width:100%;background:#47765d;display:block}.trend-column small{display:block}.improve-evidence-row{border-bottom:1px solid #dce3dd;padding:8px 0;overflow-wrap:anywhere} .gap-risk{--risk-ink:#665225;--risk-line:#d9c9a5;background:#faf7ef;border:1px solid var(--risk-line);border-left:3px solid var(--risk-line);border-radius:6px;padding:10px;margin:9px 0;overflow-wrap:anywhere;min-width:0;color:#29392f;break-inside:avoid}.gap-risk[data-attention=high]{--risk-ink:#8d3d32;--risk-line:#d7a99d;background:#fbf3f0}.gap-risk-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;color:var(--risk-ink)}.gap-risk-head svg{flex:0 0 22px;width:22px;height:22px}.gap-risk-type{flex:1;min-width:70px}.gap-risk-type small,.gap-risk-type strong{display:block;color:inherit;line-height:1.3}.gap-risk-type small{font-size:10px}.gap-risk-type strong{font-size:13px}.gap-risk-priority{font-size:10px;font-weight:700;padding:3px 5px;border:1px solid var(--risk-line);border-radius:4px;white-space:normal}.gap-risk p,.customer-shell .gap-risk p{font-size:12px;line-height:1.45;margin:7px 0 0;color:#29392f}.gap-risk p strong{font-size:inherit}.gap-risk-note{font-size:12px;color:#53645a;margin:8px 0 12px;overflow-wrap:anywhere}@media print{.gap-risk{print-color-adjust:exact;-webkit-print-color-adjust:exact}} @media print{body{margin:0;max-width:none}}</style>'+title.outerHTML+summary.outerHTML+body.outerHTML+'</html>';
 const u=URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=u;if(filename)a.download=filename;else{a.target='_blank';a.rel='noopener noreferrer'}a.click();setTimeout(()=>URL.revokeObjectURL(u),filename?1000:60000);
}

const controlNames=[['A01','Identity and access'],['A02','Input safety and privacy'],['A03','Retrieval and source quality'],['A04','Agent permissions and recovery'],['A05','Inference performance'],['A06','Evaluation and observability'],['O01','Ownership and success criteria'],['O02','Process and escalation'],['O03','Adoption and training'],['O04','Costs and benefits']];

const plainControls={
 A01:['Keep access secure','Make sure people and systems can only access what they are allowed to.'],
 A02:['Protect sensitive information','Identify sensitive information and check how the system handles unsafe or unexpected inputs.'],
 A03:['Use trustworthy information','Check that answers use the right, up-to-date sources and identify unsupported claims.'],
 A04:['Keep automated actions under control','Limit what automation can do, approve important changes and test how to recover.'],
 A05:['Make the system fast and reliable','Test speed, capacity, reliability and costs under realistic workloads.'],
 A06:['Spot problems early','Define checks for quality and safety, monitor results and test the response to failures.'],
 O01:['Agree on goals and responsibilities','Choose a decision owner and define what success looks like.'],
 O02:['Prepare for problems and handoffs','Map the workflow, name the people responsible for exceptions and test a fallback.'],
 O03:['Help people adopt the change','Prepare training, support, feedback and checks that people can use the new process safely.'],
 O04:['Understand costs and benefits','Compare expected and actual costs and benefits using a clear baseline.']
};
const actionStates={todo:'To do',doing:'In progress',blocked:'Needs help',done:'Marked done'};
let historyReadOnly=false;
let improvement=null,improvementSeq=0;
function clearImprovements(){
 improvement=null;improvementSeq++;
 $('improvement-plan').removeAttribute('data-project');
 $('improvement-plan').hidden=true;$('improve-project').replaceChildren();$('improve-metrics').replaceChildren();$('improve-board').replaceChildren();$('improve-trend').replaceChildren();$('improve-evidence').replaceChildren();$('improve-comparison').replaceChildren();$('improve-status').textContent='';$('improve-edit').reset();$('improve-edit').hidden=true;
 delete $('improve-edit').dataset.snapshot;delete $('improve-edit').dataset.control;delete $('improve-edit').dataset.revision;
}
function improvementPath(account){return '/api/accounts/'+encodeURIComponent(account)+'/assurance-actions'}
function latestProjects(rows){const map=new Map();for(const row of rows)if(!map.has(row.project_code))map.set(row.project_code,row);return map}
function latestForProject(){return improvement?.projects.get($('improve-project').value)}
function taskList(snapshot){
 if(!snapshot)return [];
 return Object.entries(plainControls).filter(([id])=>snapshot.controls[id]!=='documented').map(([id,content])=>{
  const prior=improvement.actions.find(a=>a.project_code===snapshot.project_code&&a.control_id===id);
  return {id,title:content[0],description:content[1],critical:controlGuidance[id][2],prior,state:prior?.state||'todo'}
 }).sort((a,b)=>Number(b.critical)-Number(a.critical)||a.id.localeCompare(b.id));
}
function taskLink(id){const a=reportNode('a','How to fix this','remediation-learn');a.setAttribute('aria-label','How to fix this — '+plainControls[id][0]+' (opens in a new tab)');a.href=new URL('learn-cheatsheets.html#guide-'+id.toLowerCase(),location.href).href;a.target='_blank';a.rel='noopener noreferrer';return a}
function overdue(task){return !!task.prior?.due_date&&task.prior.due_date<new Date().toISOString().slice(0,10)&&task.state!=='done'}
function improvementMetrics(snapshot,tasks){
 const m=reportNode('div',undefined,'decision-metrics');
 for(const [label,value] of [['Latest readiness',snapshot.score+'%'],['Important gaps',snapshot.critical_gaps],['Tasks marked done',tasks.filter(t=>t.state==='done').length+' / '+tasks.length],['Past due (UTC)',tasks.filter(overdue).length]]){
  const d=reportNode('div',undefined,'decision-metric');d.append(reportNode('span',label),reportNode('strong',String(value)));m.append(d);
 }
 return m;
}
function trendGraphic(rows){
 const wrapper=reportNode('div',undefined,'improve-trend-graphic');
 if(!rows.length)return wrapper;
 const chronological=[...rows].reverse(),last=chronological.slice(-12),first=chronological[0],latest=chronological[chronological.length-1];
 const change=latest.score-first.score;
 wrapper.append(reportNode('p',rows.length===1?'One assessment on record. A trend requires two or more reviews.':'Since first assessment: '+(change>=0?'+':'')+change+' percentage points across '+rows.length+' reviews.'));
 const chart=reportNode('div',undefined,'trend-bars');chart.setAttribute('aria-label','Last '+last.length+' recorded readiness scores');
 last.forEach((r,i)=>{const col=reportNode('div',undefined,'trend-column'),track=reportNode('div',undefined,'trend-track'),bar=reportNode('span');bar.style.height=Math.max(0,Math.min(100,r.score))+'%';track.append(bar);col.append(reportNode('strong',r.score+'%'),track,reportNode('small',String(chronological.length-last.length+i+1)));col.title=new Date(r.created_at*1000).toISOString()+' · '+r.score+'%';chart.append(col)});
 wrapper.append(chart,reportNode('p','Review number (oldest to newest). Scores come only from saved assessments, not completed tasks.','fine-print'));
 return wrapper;
}
function evidenceList(snapshot){
 const wrap=reportNode('div',undefined,'improve-evidence-list');
 const list=improvement.actions.filter(a=>a.project_code===snapshot.project_code&&a.evidence_ref);
 if(!list.length){wrap.append(reportNode('p',historyReadOnly?'No evidence references on record.':'No evidence references saved yet. Add a document or test reference when editing a task.'));return wrap}
 for(const a of list){
  const line=reportNode('div',undefined,'improve-evidence-row');
  line.append(reportNode('strong',plainControls[a.control_id][0]),reportNode('p',a.evidence_ref),reportNode('small',(a.owner_role||'No owner recorded')+' · '+actionStates[a.state]+(snapshot.controls[a.control_id]==='documented'?' · Not flagged in latest review':' · Still flagged in latest review')));
  wrap.append(line)
 }
 wrap.append(reportNode('p','References only: no documents are uploaded or independently checked.','fine-print'));return wrap;
}
function comparisonGraphic(){
 const wrap=reportNode('div',undefined,'improve-comparison-list');
 if(!improvement.projects.size){wrap.append(reportNode('p','No saved projects to compare.'));return wrap}
 for(const [name,r] of improvement.projects){
  const row=reportNode('div',undefined,'improve-comparison-row'),track=reportNode('div',undefined,'coverage-track'),bar=reportNode('span');
  bar.style.width=r.score+'%';track.append(bar);
  const title=reportNode('button',name,'secondary');title.type='button';title.onclick=()=>{$('improve-project').value=name;renderImprovements()};
  row.append(title,track,reportNode('strong',r.score+'%'),reportNode('small',r.critical_gaps+' important gaps'));wrap.append(row);
 }
 wrap.append(reportNode('p','Compare the latest saved reviews. Projects may have different scope and risk; scores are not a ranking of business value.','fine-print'));return wrap;
}
function startTaskEdit(t,snapshot){
 const form=$('improve-edit');form.hidden=false;form.dataset.control=t.id;form.dataset.snapshot=snapshot.id;form.dataset.revision=String(t.prior?.revision||0);
 $('improve-edit-title').textContent=t.title;$('improve-owner').value=t.prior?.owner_role||'';$('improve-due').value=t.prior?.due_date||'';$('improve-state').value=t.state;$('improve-ref').value=t.prior?.evidence_ref||'';
 $('improve-status').textContent='';form.scrollIntoView({block:'nearest'});$('improve-owner').focus();
}
function renderImprovements(){
 if(!improvement)return;
 const snapshot=latestForProject();$('improve-edit').hidden=true;
 $('improvement-plan').toggleAttribute('data-project',Boolean(snapshot));
 for(const id of ['improve-metrics','improve-board','improve-trend','improve-evidence','improve-comparison'])$(id).replaceChildren();
 $('improve-comparison').append(comparisonGraphic());
 $('improve-report').disabled=!snapshot;$('improve-print').disabled=!snapshot;
 if(!snapshot){
  const board=$('improve-board');
  if(historyReadOnly){board.append(reportNode('p','No saved improvement plan.'));return}
  board.append(reportNode('p','For your first review, name a project such as “Help desk pilot”. Choose a status for each control. Leave “Not assessed” when you still need to check. Save the review to see your tasks here and a decision brief in Decision history.'));
  const start=reportNode('button','Start first review','secondary');
  start.type='button';start.onclick=()=>$('project-code').focus();board.append(start);
  return;
 }
 const tasks=taskList(snapshot),rows=improvement.rows.filter(r=>r.project_code===snapshot.project_code);
 $('improve-metrics').append(improvementMetrics(snapshot,tasks));$('improve-trend').append(trendGraphic(rows));$('improve-evidence').append(evidenceList(snapshot));
 if(!tasks.length)$('improve-board').append(reportNode('p','No outstanding gaps in the latest reported review. Confirm the supporting evidence before approving deployment.'));
 else for(const [state,label] of Object.entries(actionStates)){
  const lane=reportNode('section',undefined,'improve-lane');lane.dataset.state=state;
  const entries=tasks.filter(t=>t.state===state);
  lane.append(reportNode('h4',label+' · '+entries.length));
  if(!entries.length)lane.append(reportNode('p','No tasks here','fine-print'));
  for(const t of entries){
   const card=reportNode('div',undefined,'improve-task');card.dataset.control=t.id;
   card.append(reportNode('small',t.critical?'Important — address before launch':'Improvement opportunity'),reportNode('h4',t.title),ELRisk.card(t.id),reportNode('p',t.description));
   card.append(reportNode('p',(t.prior?.owner_role||'No owner yet')+' · '+(t.prior?.due_date||'No target date'),overdue(t)?'improve-overdue':'fine-print'));
   if(t.state==='done')card.append(reportNode('p','Marked done; still needs reassessment.','fine-print'));
   if(t.prior&&t.prior.snapshot_id!==snapshot.id)card.append(reportNode('p','Carried forward from a previous review.','fine-print'));
   const btn=reportNode('button','Edit task','secondary');btn.type='button';btn.setAttribute('aria-label','Edit task — '+t.title);btn.onclick=()=>startTaskEdit(t,snapshot);if(!historyReadOnly)card.append(btn);card.append(taskLink(t.id));lane.append(card);
  }
  $('improve-board').append(lane);
 }
}
async function loadImprovements(rows,account,run){
 const seq=++improvementSeq,selected=$('improve-project').value;
 try{
  const r=await api(improvementPath(account));if(run!==generation||seq!==improvementSeq||$('account').value!==account||!clerk?.session)return;
  if(!Array.isArray(r.actions))throw Error('Invalid improvement response');
  improvement={rows,actions:r.actions,projects:latestProjects(rows),account,run};
  $('improve-project').replaceChildren(...[...improvement.projects.keys()].map(name=>{const o=reportNode('option',name);o.value=name;return o}));
  if(improvement.projects.has(selected))$('improve-project').value=selected;
  $('improve-status').textContent='';$('improvement-plan').hidden=false;renderImprovements();syncNavigation();
 }catch{
  if(run!==generation||seq!==improvementSeq)return;
  clearImprovements();$('improvement-plan').hidden=false;$('improve-status').textContent='Your improvement plan could not be loaded. Refresh the page to try again.';syncNavigation();
 }
}
$('improve-project').onchange=()=>{if(improvement){$('improve-status').textContent='';renderImprovements()}};
function focusTask(id){
 const card=[...$('improve-board').querySelectorAll('.improve-task')].find(item=>item.dataset.control===id);
 card?.querySelector('button')?.focus();
}
$('improve-cancel').onclick=()=>{$('improve-edit').hidden=true;$('improve-status').textContent='';focusTask($('improve-edit').dataset.control)};
$('improve-edit').onsubmit=async e=>{
 e.preventDefault();const ctx=improvement,form=$('improve-edit'),save=$('improve-save');if(!ctx||form.hidden)return;
 const x={snapshotId:form.dataset.snapshot,controlId:form.dataset.control,revision:Number(form.dataset.revision),ownerRole:$('improve-owner').value,dueDate:$('improve-due').value,state:$('improve-state').value,evidenceRef:$('improve-ref').value};
 if(x.state==='done'&&(!x.ownerRole.trim()||!x.evidenceRef.trim())){
  $('improve-status').textContent='Add an owner and an evidence reference before marking work done.';
  $(x.ownerRole.trim()?'improve-ref':'improve-owner').focus();return;
 }
 save.disabled=true;
 try{
  const r=await api(improvementPath(ctx.account),'POST',x);
  if(improvement!==ctx||ctx.run!==generation||!clerk?.session)return;
  const a=r.action;ctx.actions=ctx.actions.filter(old=>old.project_code!==a.project_code||old.control_id!==a.control_id);ctx.actions.push(a);
  if(latestForProject()?.id!==x.snapshotId||(!form.hidden&&form.dataset.control!==x.controlId))return;
  const editing=!form.hidden;
  renderImprovements();$('improve-status').textContent='Task saved. Your assessment score has not changed.';
  if(editing)focusTask(x.controlId);
 }catch(err){if(improvement===ctx&&ctx.run===generation)$('improve-status').textContent=err.message}
 finally{save.disabled=false}
};
function managementReport(){
 const snapshot=latestForProject();if(!snapshot)return null;
 const rows=improvement.rows.filter(r=>r.project_code===snapshot.project_code),tasks=taskList(snapshot);
 const report=reportNode('div',undefined,'decision-report');
 report.append(reportNode('h2','Project progress and next steps'),improvementMetrics(snapshot,tasks),reportNode('h2','Readiness over time'),trendGraphic(rows),reportNode('h2','Open improvements and completed work'),reportNode('p',ELRisk.notice,'gap-risk-note'));
 if(!tasks.length)report.append(reportNode('p','No remaining reported gaps in this assessment.'));
 for(const t of tasks){const row=reportNode('div',undefined,'remediation-row');row.append(reportNode('strong',t.title+' — '+actionStates[t.state]),ELRisk.card(t.id),reportNode('p',t.description),reportNode('p','Owner: '+(t.prior?.owner_role||'Not assigned')+' · Target: '+(t.prior?.due_date||'Not set')),taskLink(t.id));report.append(row)}
 report.append(reportNode('h2','Evidence references'),evidenceList(snapshot),reportNode('h2','Assessment and next review'),decisionReport(snapshot,rows[1]));
 return {snapshot,report};
}
$('improve-report').onclick=()=>{const x=managementReport();if(x)downloadDecision(x.snapshot,x.report,'efficiency-labs-progress-report.html','Project progress report')};
$('improve-print').onclick=()=>{const x=managementReport();if(x)downloadDecision(x.snapshot,x.report,null,'Project progress report')};

function clearSnapshots(){
 clearImprovements();
 $('decision-register').hidden=true;$('snapshot-history').replaceChildren();$('snapshot-status').textContent='';$('snapshot-form').reset();$('project-names').replaceChildren();
}
for(const [id,name] of controlNames){
 const label=document.createElement('label'),select=document.createElement('select');label.textContent=plainControls[id][0];label.title=name;select.id='control-'+id;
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
  const brief=decisionReport(r,previous);const expanded=reportNode('details',undefined,'decision-details');expanded.open=i===0;expanded.append(reportNode('summary','Decision brief & action plan'),brief);const exportButton=reportNode('button','Download decision brief','secondary');exportButton.type='button';exportButton.setAttribute('aria-label','Download decision brief — '+h.textContent+' · review '+(rows.length-i));exportButton.onclick=()=>downloadDecision(r,brief);card.append(h,p,delta,expanded,exportButton,detail);container.insertBefore(card,heading.nextSibling);
 }
 if(!rows.length){const p=document.createElement('p');p.textContent='No snapshots saved yet.';container.append(p)}
 $('snapshot-save').disabled=rows.length>=100;
 await loadImprovements(rows,account,run);
}
$('snapshot-form').onsubmit=async e=>{
 e.preventDefault();const account=$('account').value,run=generation,b=$('snapshot-save');b.disabled=true;
 try{const controls=Object.fromEntries(controlNames.map(([id])=>[id,$('control-'+id).value]));
  await api('/api/accounts/'+encodeURIComponent(account)+'/assurance-snapshots','POST',{projectCode:$('project-code').value,controls});
  if(run!==generation)return;$('snapshot-status').textContent='Snapshot recorded. Your decision brief and remediation plan are available below.';await loadSnapshots(account,run);
 }catch(e){if(run===generation){$('snapshot-status').textContent=e.message;b.disabled=false}}
};


let pilotOfferVersion=null;
function clearSeller(){
 pilotOfferVersion=null;
 $('pilot-seller').textContent='';
 $('billing-terms').hidden=true;
 $('checkout-start').hidden=true;
}
function clearBilling(){
 clearSeller();
 $('billing-overview').textContent='Unavailable';$('billing').hidden=true;$('portal-start').hidden=true;$('checkout-start').disabled=false;$('billing-status').textContent='';$('purchase-history').replaceChildren();
}
async function loadBilling(account,run){
 const r=await api('/api/accounts/'+encodeURIComponent(account)+'/'+billingMode+'-checkout');
 if(run!==generation||$('account').value!==account||!clerk?.session)return;
 if(r.mode!==billingMode)throw Error('Unexpected billing mode.');
 const eligible=r.enabled===true&&r.canCheckout===true;
 $('billing-overview').textContent=billingMode==='live'?(eligible?'Checkout available':r.status==='paid'?'Purchase recorded':'Checkout unavailable'):(r.enabled?'Sandbox ready':'Sandbox off');$('billing').hidden=false;$('checkout-start').hidden=true;$('portal-start').hidden=r.canPortal!==true;
 if(r.canCheckout===true){
  const seller=r.seller;
  const missingSeller=billingMode==='live'&&(![seller?.name,seller?.contact].every(s=>typeof s==='string'&&s.trim())||
   typeof seller?.version!=='string'||!/^[0-9a-f]{64}$/.test(seller.version));
  if(missingSeller||r.enabled!==true||r.sku!=='assurance-professional'||r.amount!==14900||r.currency!=='cad'||!['not_started','reserved','checkout_pending'].includes(r.status)){
   $('billing-overview').textContent='Unavailable';
   $('billing-status').textContent='Purchase terms could not be verified. Checkout is unavailable.';
   return;
  }
  if(billingMode==='live'){
   $('pilot-seller').textContent='Sold by '+seller.name+' · '+seller.contact;
   pilotOfferVersion=seller.version;
  }
  $('billing-terms').hidden=false;
  $('checkout-start').textContent=r.status==='checkout_pending'?
   (billingMode==='live'?'Resume secure Stripe checkout':'Resume Stripe test checkout'):
   (billingMode==='live'?'Open secure Stripe checkout':'Open Stripe test checkout');
  $('checkout-start').hidden=false;
 }
 const labels={not_started:billingMode==='live'?'No purchase':'No test purchase',reserved:'Checkout reserved',checkout_pending:'Awaiting verified payment',paid:'Payment verified',review_required:'Payment requires review'};
 const availability=eligible?'Pilot checkout available. ':r.status==='paid'?'':'Checkout is unavailable for this workspace. ';
 let guidance='';
 if(r.status==='checkout_pending'){
  guidance=' If you already paid, refresh purchase status or contact support. Do not pay again.';
  if(eligible)guidance+=' If you left without paying, you can resume the same checkout while it is open.';
 }else if(r.status==='review_required'){
  guidance=' Contact support about this order. Do not pay again.';
 }else if(r.status==='paid'){
  guidance=' Choose Decision history to open your workspace. If access is missing, refresh or contact support.';
 }
 $('billing-status').textContent=(billingMode==='live'?availability:(r.enabled?'Sandbox available. ':'Sandbox disabled. '))+(labels[r.status]||'Status unavailable')+'.'+guidance;
 $('purchase-history').replaceChildren();
 if(r.purchase){
  const p=document.createElement('p');
  const recorded=Number.isSafeInteger(r.purchase.fulfilledAt);
  const when=new Date((recorded?r.purchase.fulfilledAt:r.purchase.createdAt)*1000);
  p.textContent='Assurance Professional · '+new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(r.purchase.amount/100)+' · '+(labels[r.purchase.status]||'Unknown')+(recorded?' · Paid ':' · Started ')+when.toISOString().slice(0,16).replace('T',' ')+' UTC';
  $('purchase-history').append(p);
  if(r.canReceipt===true&&Number.isSafeInteger(r.purchase.fulfilledAt)){
   const button=document.createElement('button');
   button.type='button';button.className='secondary';
   button.textContent=billingMode==='live'?'View receipt on Stripe':'View test receipt on Stripe';
   button.onclick=async()=>{
    button.disabled=true;
    try{
     const receipt=await api('/api/accounts/'+encodeURIComponent(account)+'/'+billingMode+'-receipt','POST');
     if(run!==generation||!clerk?.session||$('account').value!==account)return;
     const url=new URL(receipt.url);
     if(receipt.mode!==billingMode||url.origin!=='https://pay.stripe.com'||url.username||url.password||!/^\/receipts\/.+/.test(url.pathname))throw Error();
     location.assign(url.href);
    }catch{
     if(run===generation)$('billing-status').textContent='Receipt unavailable. Refresh purchase status or contact support. Do not pay again.';
    }finally{button.disabled=false}
   };
   $('purchase-history').append(button);
  }
 }
}
$('billing-refresh').onclick=()=>productAccess().catch(()=>status('Unable to refresh purchase status.'));
$('checkout-start').onclick=async()=>{
 const account=$('account').value,run=generation,b=$('checkout-start');b.disabled=true;
 try{
  if(billingMode==='live'&&!pilotOfferVersion)return;
  const r=await api('/api/accounts/'+encodeURIComponent(account)+'/'+billingMode+'-checkout','POST',undefined,pilotOfferVersion);
  if(run!==generation||!clerk?.session||$('account').value!==account)return;
  const u=new URL(r.url);if(r.mode!==billingMode||u.origin!=='https://checkout.stripe.com'||u.username||u.password)throw Error('Invalid checkout destination.');
  location.assign(u.href);
 }catch(e){
  if(run===generation){
   if(billingMode==='live')clearSeller();
   $('billing-status').textContent=e.message;
  }
 }
 finally{if(run===generation)b.disabled=false}
};


function clearPrivacy(){
 $('privacy-controls').hidden=true;$('deletion-confirm').value='';$('privacy-status').textContent='';
}
$('workspace-export').onclick=async()=>{
 const account=$('account').value,run=generation;
 try{const value=await api('/api/accounts/'+encodeURIComponent(account)+'/workspace-export');
  if(run!==generation||!clerk?.session||account!==$('account').value)return;
  const sections=['snapshots','entitlements','improvementActions','privacyRequests',billingMode==='live'?'purchases':'testPurchases'];
  if(value?.workspace!==account||value.schema!=='efficiency-labs-workspace-export-v1'||sections.some(key=>!Array.isArray(value[key])))
   throw Error('The workspace export could not be verified. Refresh and try again.');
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
 try{const r=await api('/api/accounts/'+encodeURIComponent(account)+'/'+billingMode+'-portal','POST');
  if(run!==generation||!clerk?.session)return;
  const u=new URL(r.url);if(r.mode!==billingMode||u.origin!=='https://billing.stripe.com'||u.username||u.password||u.pathname!=='/p/session')throw Error('Invalid billing destination.');
  location.assign(u.href);
 }catch(e){if(run===generation)$('billing-status').textContent=e.message}finally{if(run===generation)b.disabled=false}
};


let operationsRequest=0;
function clearOperations(){operationsRequest++;$('operations').hidden=true;$('operations-metrics').replaceChildren();syncNavigation()}
async function loadOperations(){
 const active=clerk?.session?.id,request=++operationsRequest;
 $('operations-metrics').replaceChildren();
 $('operator-notice').textContent='Checking current settings and counts…';
 try{const r=await api('/api/operations/summary');if(request!==operationsRequest||!active||clerk?.session?.id!==active)return;
 if(r.mode!==(billingMode==='live'?'production':'staging'))return clearOperations();
 const names={active_accounts:'Active workspaces',...(billingMode==='live'?{pilot_orders:'Pilot orders'}:{test_orders:'Test orders'}),fulfilled_orders:billingMode==='live'?'Fulfilled pilot orders':'Fulfilled test orders',payment_holds:'Payment holds',
 overdue_checkouts:'Unfulfilled checkouts after 1 hour without a hold',payment_exceptions:'Workspaces with payment record mismatches',
 deletion_requests:'Deletion review requests',snapshots:'Decision snapshots'};
 const metric=(label,value)=>{const card=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p');h.textContent=label;p.textContent=value;card.append(h,p);$('operations-metrics').append(card)};
 const live=billingMode==='live',checkout=r.controls?.checkout,webhook=r.controls?.webhook;
 if(live){
  metric('New checkout switch',checkout==='on'?'On':checkout==='off'?'Off':'Unconfirmed');
  metric('Signed Stripe webhook',webhook==='configured'?'Configured':webhook==='off'?'Off':'Incomplete');
 }
 for(const [key,label] of Object.entries(names))metric(label,Number.isSafeInteger(r.summary?.[key])?String(r.summary[key]):'Unavailable');
 const review=r.summary?.payment_exceptions,overdue=r.summary?.overdue_checkouts;
 const note=$('operator-notice');
 if(![review,overdue].every(n=>Number.isSafeInteger(n)&&n>=0))note.textContent='Payment checks unavailable. Verify records before making any changes.';
 else if(review>0)note.textContent='Escalate payment mismatches immediately. Reconcile Stripe events and workspace access before retrying.';
 else if(live&&(webhook!=='configured'||!['on','off'].includes(checkout)))note.textContent='Verify the sales switch and signed event configuration with the owner. Check refund and dispute delivery in Stripe.';
 else if(overdue>0)note.textContent='Review outstanding orders in Stripe before retrying. Preserve the original orders.';
 else note.textContent=live?'Worker settings only. Check existing sessions, event delivery and payouts in Stripe.':'Aggregate counts only. Test payments are not revenue.';
 $('operations').hidden=false;syncNavigation();
 }catch{if(request===operationsRequest&&clerk?.session?.id===active)clearOperations()}
}
$('operations-refresh').onclick=()=>loadOperations();

// Recheck on return to an open paid workspace without overwriting an unsaved form.
let accessCheckRunning=false;
async function recheckPaidAccess(){
 if(accessCheckRunning||!clerk?.session||$('decision-register').hidden||document.visibilityState!=='visible')return;
 const run=generation,account=$('account').value,session=clerk.session.id;
 accessCheckRunning=true;
 let allowed=false;
 try{
  const results=await Promise.all(['assurance-professional','assurance-transformation'].map(sku=>api('/api/accounts/'+encodeURIComponent(account)+'/access/'+sku)));
  allowed=historyReadOnly ? results.some(r=>r.historyAvailable)&&!results.some(r=>r.allowed) : results.some(r=>r.allowed===true);
 }catch{}
 finally{accessCheckRunning=false}
 if(run!==generation||clerk?.session?.id!==session||$('account').value!==account)return;
 if(!allowed){clearSnapshots();syncNavigation();status('Refreshing workspace access.');await productAccess().catch(()=>status('Unable to verify product access.'));}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')void recheckPaidAccess()});
window.addEventListener('focus',()=>{void recheckPaidAccess()});
$('refresh-access').onclick=()=>productAccess().catch(()=>status('Unable to verify product access.'));
$('account').onchange=()=>productAccess().catch(()=>status('Unable to verify product access.'));
$('provision').onclick=async()=>{const b=$('provision');b.disabled=true;try{await api('/api/accounts/provision','POST');await loadAccounts()}catch(e){status(e.message)}finally{b.disabled=false}};
$('retry').onclick=()=>{
 if(!clerk?.session||!sessionId){location.reload();return}
 $('retry').hidden=true;
 loadAccounts().then(()=>{if(!$('workspace').hidden)return loadOperations()}).catch(e=>{status(e.message);$('retry').hidden=false});
};
$('signout').onclick=async()=>{clearWorkspace();try{await clerk.signOut({redirectUrl:location.origin+'/customer.html'});await changed()}catch{status('Sign-out could not be confirmed. Close this tab or retry.')}};
window.addEventListener('pagehide',clearWorkspace);
window.addEventListener('pageshow',e=>{
 if(!e.persisted||!clerk)return;
 if(!clerk.session||clerk.session.id!==sessionId){changed().catch(()=>lockWorkspace(sessionMessage));return}
 watchSession();
 if(!expiredSession(clerk.session))loadAccounts().then(()=>{if(!$('workspace').hidden)return loadOperations()}).catch(()=>lockWorkspace(sessionMessage));
});
function showEnvironment(live){
 if(live){
  $('environment-label').textContent='Controlled production pilot';
  $('environment-detail').textContent='Payment availability is verified by the server';
  $('stage-label').textContent='PROFESSIONAL PILOT';
  $('stage-description').textContent='Purchases are limited to approved participants.';
  $('billing-detail').textContent='New purchases are limited to the approved pilot cohort.';
  $('operator-environment').textContent='OPERATOR ONLY / PRODUCTION';
 }else{
  $('environment-label').textContent='Sandbox environment';
  $('environment-detail').textContent='Real charges disabled';
  $('stage-label').textContent='TEST ENVIRONMENT';
  $('stage-description').textContent='Real payments disabled · fictional data only';
  $('billing-detail').textContent='Real charges are disabled.';
  $('billing-title').textContent='Test billing';
  $('billing-notice').textContent='Sandbox only. Do not use real payment details.';
  $('checkout-start').textContent='Open Stripe test checkout';
  $('portal-start').textContent='Manage test billing';
  $('operator-environment').textContent='OPERATOR ONLY / STAGING';
 }
 $('stage-note').hidden=false;
}
(async()=>{
 try{
  const res=await fetch('/api/config',{cache:'no-store',mode:'same-origin',credentials:accountCredentials,redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error();
  const cfg=await res.json();
  if(cfg.enabled===false){status('Customer sign-in is currently disabled. You can still use the free tools.');return}
  if(cfg.enabled!==true||(cfg.mode!==undefined&&!['staging','production'].includes(cfg.mode)))throw Error();
  const issuer=new URL(cfg.issuer),key=cfg.publishableKey;
  const live=cfg.mode==='production',prefix=live?'pk_live_':'pk_test_';
  if(location.origin==='https://efficiencylabs.ca'&&(!live||issuer.origin!=='https://clerk.efficiencylabs.ca'))throw Error();
  if(issuer.protocol!=='https:'||issuer.origin!==cfg.issuer||typeof key!=='string'||!key.startsWith(prefix)||!(/^[A-Za-z0-9_+=/-]+$/.test(key))||atob(key.slice(prefix.length)).replace(/\$$/,'')!==issuer.host)throw Error();
  const pins=cfg.integrity;
  if(pins!==undefined&&![pins?.ui,pins?.js].every(value=>typeof value==='string'&&/^sha384-[A-Za-z0-9+/]{64}$/.test(value)))throw Error();
  billingMode=live?'live':'test';
  showEnvironment(live);
  await script(issuer.origin+'/npm/@clerk/ui@1/dist/ui.browser.js',null,pins?.ui);
  await script(issuer.origin+'/npm/@clerk/clerk-js@6/dist/clerk.browser.js',key,pins?.js);
  clerk=window.Clerk;await waitForIdentity(clerk.load({telemetry:false,ui:{ClerkUI:window.__internal_ClerkUICtor}}));
  clerk.addListener(()=>changed().catch(()=>status('Unable to initialize the session.')),{skipInitialEmit:true});
  await changed();
 }catch{
  clearWorkspace();
  $('retry').hidden=false;
  status('Customer accounts are unavailable. Retry sign-in or contact support. The free tools remain available.');
 }
})();
