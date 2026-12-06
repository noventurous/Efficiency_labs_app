const controls=[
  {
    "id": "A01",
    "stage": "Semantic API Gateway & Auth",
    "plain": "The front desk and bouncer",
    "question": "Identity, tenant authorization and rate limits are tested.",
    "critical": true,
    "weight": 3,
    "action": "Test tenant claims, authorization boundaries and rate limits before launch."
  },
  {
    "id": "A02",
    "stage": "Parallel Input Guardrails & PII Scrubbing",
    "plain": "The safety screen and redaction pen",
    "question": "Sensitive data handling and prompt-injection defenses are evaluated.",
    "critical": true,
    "weight": 3,
    "action": "Document data flows, test redaction and adversarial inputs, and define residual risk."
  },
  {
    "id": "A03",
    "stage": "Hybrid Similarity Search & Reranking",
    "plain": "The smart reference librarian",
    "question": "Retrieval permissions, source quality and relevance are evaluated.",
    "critical": true,
    "weight": 2,
    "action": "Validate retrieval ACLs and measure relevance on a representative evaluation set."
  },
  {
    "id": "A04",
    "stage": "Stateful Agentic DAG Runtime",
    "plain": "The project manager with guardrails",
    "question": "Tool permissions, approval gates and failure recovery are tested.",
    "critical": true,
    "weight": 3,
    "action": "Restrict tool scopes, require approvals for consequential actions and test recovery."
  },
  {
    "id": "A05",
    "stage": "Distributed LLM Inference Cluster",
    "plain": "The high-speed writing engine",
    "question": "Workload-specific latency, cost and quality targets are measured.",
    "critical": false,
    "weight": 2,
    "action": "Benchmark representative workloads and document cost, latency and quality trade-offs."
  },
  {
    "id": "A06",
    "stage": "Continuous Evaluation & Observability",
    "plain": "The flight recorder and fact-checker",
    "question": "Evaluation, monitoring, rollback and incident ownership are established.",
    "critical": true,
    "weight": 3,
    "action": "Establish evaluation baselines, alerting, incident ownership and rollback tests."
  },
  {
    "id": "O01",
    "stage": "Operational readiness",
    "plain": "Clear ownership",
    "question": "The use case, accountable owner and success criteria are agreed.",
    "critical": true,
    "weight": 3,
    "action": "Agree scope, decision rights, measurable success criteria and ownership."
  },
  {
    "id": "O02",
    "stage": "Operational readiness",
    "plain": "Repeatable process",
    "question": "The current process, exceptions and escalation procedures are documented.",
    "critical": false,
    "weight": 2,
    "action": "Map the workflow, validate exception handling and identify escalation paths."
  },
  {
    "id": "O03",
    "stage": "Operational readiness",
    "plain": "People and adoption",
    "question": "Affected users, training and adoption measures are identified.",
    "critical": false,
    "weight": 2,
    "action": "Create a change impact assessment and adoption plan."
  },
  {
    "id": "O04",
    "stage": "Operational readiness",
    "plain": "Business case",
    "question": "Costs, benefits, dependencies and review dates are documented.",
    "critical": false,
    "weight": 2,
    "action": "Establish a financial baseline, accountable benefit owners and review dates."
  }
];
function assess(records){
 const entries=controls.map(c=>{const r=records[c.id]||{};const level=[0,1,2,3].includes(r.level)?r.level:null;const na=level===null&&r.na===true&&!!String(r.reason||"").trim()&&!c.critical;return {...c,...r,id:c.id,level,na,verified:level===3&&!!String(r.evidence||"").trim()&&["Documented record","Measured","Customer-validated","Independently verified"].includes(r.classification),weight:c.weight,critical:c.critical,action:c.action}});
 const relevant=entries.filter(r=>!r.na),den=relevant.reduce((s,r)=>s+r.weight*3,0);
 const score=den?Math.round(100*relevant.reduce((s,r)=>s+r.weight*(r.level===3&&!r.verified?2:(r.level??0)),0)/den):0;
 const missing=relevant.filter(r=>r.level===null),blockers=relevant.filter(r=>r.critical&&(!r.verified));
 const gaps=relevant.filter(r=>!r.verified);
 return {score,missing:missing.length,blockers,gaps,status:missing.length||blockers.length||score<50?"HOLD":score>=80&&gaps.length===0?"READY FOR REVIEW":"CONDITIONAL REVIEW"};
}
function economics(x){
 const keys=["volume","minutes","hourly","reduction","monthlyCost","investment","tokens","tokenPrice"]; const n={};for(const k of keys){n[k]=Number(x[k]);if(!Number.isFinite(n[k])||n[k]<0||x[k]===""||x[k]==null)return null}if(n.reduction>100)return null;
 const baseline=n.volume*n.minutes/60*n.hourly*12,capacity=baseline*n.reduction/100,tokenCost=n.tokens/1e6*n.tokenPrice*12,operating=n.monthlyCost*12+tokenCost,net=capacity-operating;
 return {baseline,capacity,tokenCost,operating,net,firstYear:net-n.investment,payback:net>0?n.investment/net*12:null};
}
function csvCell(v){let s=String(v??"");if(/^[\s]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
if(typeof module!=='undefined')module.exports={controls,assess,economics,csvCell};
