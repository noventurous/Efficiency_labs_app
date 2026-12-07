const $=id=>document.getElementById(id);
const catalog=[['assurance-practitioner','Assurance Practitioner'],['assurance-professional','Assurance Professional'],['assurance-transformation','Assurance Transformation'],['auditpilot-pro','AuditPilot Pro'],['auditpilot-firm','AuditPilot Firm']];
let clerk=null,accounts=[],sessionId=null,generation=0;
function status(text){$('status').textContent=text}
function clearWorkspace(){generation++;accounts=[];$('workspace').hidden=true;$('account').replaceChildren();$('products').replaceChildren();$('role').textContent='';$('provision').hidden=true}
function script(src,key){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.crossOrigin='anonymous';s.async=true;if(key)s.dataset.clerkPublishableKey=key;s.onload=resolve;s.onerror=reject;document.head.append(s)})}
async function api(path,method='GET'){
 const active=clerk?.session;if(!active)throw Error('Sign in again.');
 const token=await active.getToken();
 if(!token||clerk.session?.id!==active.id)throw Error('Session changed. Sign in again.');
 const response=await fetch(path,{method,headers:{authorization:'Bearer '+token},credentials:'omit',cache:'no-store',redirect:'error'});
 if(!response.ok)throw Error(response.status===401?'Session could not be verified. Sign out and sign in again.':'The account service is unavailable or access was denied.');
 const value=await response.json();if(clerk.session?.id!==active.id)throw Error('Session changed.');
 return value;
}
async function productAccess(){
 const run=++generation,account=$('account').value;$('products').replaceChildren();$('role').textContent='';
 if(!account)return;
 $('role').textContent='Role: '+(accounts.find(a=>a.id===account)?.role||'unknown');
 const list=await Promise.all(catalog.map(async([sku,name])=>{
  try{const r=await api('/api/accounts/'+encodeURIComponent(account)+'/access/'+sku);return {name,label:r.allowed===true?'Access granted':'Not activated'}}
  catch{return {name,label:'Unable to verify access'}}
 }));
 if(run!==generation||$('account').value!==account||!clerk?.session)return;
 for(const p of list){const card=document.createElement('article'),h=document.createElement('h3'),t=document.createElement('p');h.textContent=p.name;t.textContent=p.label;card.append(h,t);$('products').append(card)}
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
 }else{
  if($('user').hasChildNodes())clerk.unmountUserButton($('user'));
  $('user').replaceChildren();$('retry').hidden=true;status('Sign in or register with our identity provider.');
  if(!$('auth').hasChildNodes())clerk.mountSignIn($('auth'),{routing:'hash',forceRedirectUrl:location.origin+'/customer.html',signUpForceRedirectUrl:location.origin+'/customer.html'});
 }
}
$('account').onchange=()=>productAccess().catch(()=>status('Unable to verify product access.'));
$('provision').onclick=async()=>{const b=$('provision');b.disabled=true;try{await api('/api/accounts/provision','POST');await loadAccounts()}catch(e){status(e.message)}finally{b.disabled=false}};
$('retry').onclick=()=>loadAccounts().catch(e=>status(e.message));
$('signout').onclick=async()=>{clearWorkspace();try{await clerk.signOut({redirectUrl:location.origin+'/customer.html'});await changed()}catch{status('Sign-out could not be confirmed. Close this tab or retry.')}};
window.addEventListener('pagehide',clearWorkspace);
window.addEventListener('pageshow',e=>{if(e.persisted&&clerk?.session)loadAccounts().catch(()=>status('Session must be verified again.'))});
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
