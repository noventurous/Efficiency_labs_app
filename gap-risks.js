/* Potential consequences, not confirmed incidents or measured risk ratings. */
(function(root){
 const entries={
  "A01": [
    "Access risk",
    "Unauthorized access",
    "People or systems may see, change or misuse information or tools they should not have access to.",
    "This can damage trust and lead to unauthorized changes.",
    "M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4M12 15v3"
  ],
  "A02": [
    "Privacy risk",
    "Sensitive information exposure",
    "Private or confidential information may be exposed or handled inappropriately.",
    "Customers and staff could lose confidence, and the business may face privacy obligations.",
    "M12 3 21 7v5c0 5-5 8-9 10-4-2-9-5-9-10V7zM9 12l2 2 4-5"
  ],
  "A03": [
    "Information risk",
    "Wrong or unsupported answers",
    "People may make decisions using incorrect, outdated or unsupported information.",
    "Mistakes can spread into reports, decisions and customer communications.",
    "M12 3 22 20H2zM12 9v4m0 3v1"
  ],
  "A04": [
    "Automation risk",
    "Uncontrolled automated actions",
    "Automated actions may happen without the intended limits, checks or approvals.",
    "Unwanted changes can interrupt work and require costly recovery.",
    "M4 9h16v12H4zM12 9V4m-2 0h4M8 14h1m6 0h1M9 18h6M2 12v5m20-5v5"
  ],
  "A05": [
    "Service risk",
    "Slow or unreliable service",
    "Users may face delays, failures or rising operating costs.",
    "Poor service can reduce productivity, customer satisfaction and capacity.",
    "M12 8v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18"
  ],
  "A06": [
    "Detection risk",
    "Problems go unnoticed",
    "Errors, harmful outcomes or service problems may continue without being detected.",
    "Small issues can grow before anyone has the chance to respond.",
    "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"
  ],
  "O01": [
    "Accountability risk",
    "No clear decision owner",
    "Important decisions may move forward without someone clearly responsible.",
    "Unclear ownership can delay decisions and leave risks unresolved.",
    "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21v-3a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v3"
  ],
  "O02": [
    "Process risk",
    "Breakdowns in process",
    "Handoffs, escalation or fallback steps may fail when something goes wrong.",
    "Work may stop, incidents may last longer and customers may be affected.",
    "M4 8h15l-4-4m4 4-4 4M20 16H5l4-4m-4 4 4 4"
  ],
  "O03": [
    "People risk",
    "Low adoption or misuse",
    "People may avoid, misunderstand or use the new process in unintended ways.",
    "The change may fail to deliver its benefits or introduce avoidable mistakes.",
    "M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M17 4a4 4 0 0 1 0 8m1 2a5 5 0 0 1 4 5v2"
  ],
  "O04": [
    "Financial risk",
    "Poor return on investment",
    "The initiative may cost more time and money than the value it delivers.",
    "Budgets and staff capacity may be diverted from more worthwhile work.",
    "M12 2v20M17 6H9a3 3 0 0 0 0 6h6a3 3 0 0 1 0 6H7"
  ]
};
 const priorityIds=new Set(['A01','A02','A03','A04','A06','O01']);
 const notice='Risk indicators describe what could happen if a gap remains unresolved. High or moderate attention reflects the assessment’s control priority, not a measured likelihood or severity.';
 function info(id){const e=entries[id];if(!e)return null;return {type:e[0],title:e[1],consequence:e[2],why:e[3],path:e[4],priority:priorityIds.has(id)?'High':'Moderate'};}
 function node(tag,content,cls){const el=document.createElement(tag);if(content!==undefined)el.textContent=content;if(cls)el.className=cls;return el}
 function card(id){
  const r=info(id);if(!r)return node('p','Potential risk requires review.');
  const wrap=node('div',undefined,'gap-risk');wrap.dataset.riskControl=id;wrap.dataset.attention=r.priority.toLowerCase();
  const head=node('div',undefined,'gap-risk-head'),icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','22');icon.setAttribute('height','22');icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS(icon.namespaceURI,'path');path.setAttribute('d',r.path);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');icon.append(path);
  const text=node('div',undefined,'gap-risk-type');text.append(node('small','Risk if ignored'),node('strong',r.type));head.append(icon,text,node('span',r.priority+' attention','gap-risk-priority'));
  const consequence=node('p',undefined,'gap-risk-consequence');consequence.append(node('strong','What could happen: '),document.createTextNode(r.title+'. '+r.consequence));
  const why=node('p',undefined,'gap-risk-why');why.append(node('strong','Why it matters: '),document.createTextNode(r.why));
  wrap.append(head,consequence,why);return wrap;
 }
 root.ELRisk=Object.freeze({info,card,notice});
})(globalThis);
