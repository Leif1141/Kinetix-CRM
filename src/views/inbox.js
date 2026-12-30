import {samePerson, suggestPerson, suggestText} from './suggest.js';
import {firmFromDomain} from '../sync/signature.js';
import {displayToName} from '../sync/signature.js';
import {openDialog, confirmDialog} from './dialog.js';
import {MY_ADDR} from '../constants.js';
import {PTYPES} from '../constants.js';
import {S, addTouch, allOrgs, dispName, findRec, newPerson, orgByDomain, orgPeople} from '../state.js';
import {cleanPrev, esc, fmtD, isGenericMail, normName, shortLoc, toast, today} from '../util.js';
import {looksName} from '../sync/signature.js';
import {renderAll} from '../main.js';
import {retriageUnmatched} from '../sync/triage.js';
import {save} from '../store/firebase.js';


// ═══════════════════════════════════════════════════════════════
// RENDER: INBOX
// ═══════════════════════════════════════════════════════════════
export function renderInbox(){
  const b=document.getElementById('inbBadge');
  b.style.display=(S.unmatched||[]).length?'inline-block':'none';b.textContent=(S.unmatched||[]).length;
  const opts='<option value="">Assign to…</option><optgroup label="Targets">'+(S.companies||[]).map(c=>'<option value="'+c.id+'">'+esc(c.name)+'</option>').join('')+'</optgroup><optgroup label="Advisors">'+(S.advisors||[]).map(a=>'<option value="'+a.id+'">'+esc(a.firm)+'</option>').join('')+'</optgroup>';
  const dl=document.getElementById('assignList')||(()=>{const d=document.createElement('datalist');d.id='assignList';document.body.appendChild(d);return d})();dl.innerHTML=[...(S.companies||[]).map(c=>[c.name,'Target']),...(S.advisors||[]).map(a=>[a.firm,'Advisor']),...(S.people||[]).map(p=>[p.name+(p.firm?' ('+p.firm+')':''),'Person'])].filter(x=>x[0]).map(x=>'<option value="'+esc(x[0])+'">'+x[1]+'</option>').join('');
  document.getElementById('inboxBody').innerHTML=(S.unmatched||[]).length?(S.unmatched||[]).map((u,i)=>'<div class="inbox-item"><div class="body" style="cursor:pointer" data-click="toggleInboxBody|#'+i+'"><b>'+esc(u.subject)+'</b>'+(u.link?' <a href="'+esc(u.link)+'" target="_blank" data-click="!" title="Open original">&#8599;</a>':'')+'<div id="inb_body_'+i+'" style="display:none;margin-top:6px;padding:8px;background:#F4F5F9;border:1px solid var(--lgray);border-radius:4px;font-size:11px;white-space:pre-wrap">'+esc(cleanPrev(u.prev||u.note||'',2000)||'No content captured for this message. Use the link to open the original.')+'</div><div class="snip">'+esc(u.dir==='out'?('to: '+(u.who||u.sender)):u.sender)+' · '+fmtD(u.date)+' · '+u.src+'</div></div>'+inboxOrgBtn(u,i)+'<input class="assign" id="asg_'+i+'" list="assignList" placeholder="Assign: type company or person…" data-enter="assignByName|#'+i+'|$el" style="min-width:220px"><button class="sm primary" data-click="assignByIndex|#'+i+'">Assign</button><button class="sm" data-click="ignoreUnmatched|#'+i+'|#0" title="Ignore this sender">Ignore</button><button class="sm" data-click="ignoreUnmatched|#'+i+'|#1" title="Ignore the whole domain">Ignore domain</button><button class="sm" data-click="dismissUnmatched|#'+i+'" title="Remove this item only">Dismiss</button></div>').join(''):'<p class="muted" style="padding:14px">No unmatched emails. Sync to pull new ones.</p>';
}
export async function assignByName(i,inp){const v=(inp.value||'').trim();if(!v)return;const nn=normName(v.replace(/\s*\(.*\)$/,''));let r=(S.companies||[]).find(c=>normName(c.name||'')===nn)||(S.advisors||[]).find(a=>normName(a.firm||'')===nn)||(S.people||[]).find(p=>normName(p.name||'')===nn);
  if(!r){const all=[...(S.companies||[]),...(S.advisors||[]),...(S.people||[])];const cands=all.filter(x=>normName(dispName(x)||'').includes(nn));if(cands.length===1)r=cands[0]}
  if(!r){const w=await openDialog({title:'New person',text:'"'+v+'" is not in the CRM. Create as a new person?',fields:[{key:'firm',label:'Firm (optional)',list:allOrgs().map(dispName).filter(Boolean)}],ok:'Create person'});if(!w){inp.value='';return}const firm=(w.firm||'').trim();const p=newPerson();p.name=v;p.firm=firm;const u=(S.unmatched||[])[i];const addr=((u&&(u.dir==='out'?(u.who||''):(u.sender||'')))||'').toLowerCase().match(/[\w.+-]+@[\w.-]+/);if(addr)p.email=addr[0];const o=firm?allOrgs().find(x=>normName(dispName(x))===normName(firm)):null;if(o)p.orgId=o.id;S.people=S.people||[];S.people.push(p);r=p}
  assignEmail(i,r.id)}
// Counterparty address of an unmatched item: the sender of an incoming mail, the first other recipient of an outgoing one.
function counterAddr(u){const base=u.dir==='out'?(u.who||''):(u.sender||'');return ((base.toLowerCase().match(/[\w.+-]+@[\w.-]+/g))||[]).find(a=>!MY_ADDR.some(m=>a.includes(m)))||''}
// Sender's domain belongs to an organisation (its domain, general email or a linked person's address): offer it first.
function inboxOrgBtn(u,i){const o=orgByDomain(counterAddr(u),{viaPeople:true});return o?'<button class="sm primary" data-click="addToOrgFromInbox|#'+i+'|'+o.id+'" title="Create '+esc(counterAddr(u))+' as a person at '+esc(dispName(o))+' and file this mail">Add to '+esc(dispName(o))+'</button>':counterAddr(u)?'<button class="sm" data-click="addPersonFromInbox|#'+i+'" title="Create a person for '+esc(counterAddr(u))+' and file this mail">Add person</button>':''}
// Nobody in the CRM owns the domain: name and firm are suggested from the mail, the firm can be an existing one
export async function addPersonFromInbox(i){
  const u=(S.unmatched||[])[i];if(!u)return;const addr=counterAddr(u);if(!addr)return;
  const s=suggestPerson(addr,null,u),nm=personFromDisplay(u.sname)||s.name;
  const w=await openDialog({title:'Add person',text:addr+'. '+(personFromDisplay(u.sname)?'':suggestText(s,null)),fields:[{key:'name',label:'Full name',required:true,value:nm},{key:'firm',label:'Firm',value:isGenericDomain(addr)?'':firmFromDomain(addr.split('@')[1]),list:allOrgs().map(dispName).filter(Boolean)}],ok:'Add person'});if(!w)return;
  const firm=(w.firm||'').trim(),o=firm?allOrgs().find(x=>normName(dispName(x))===normName(firm)):null;
  let p=o?samePerson(o,w.name):null;
  if(p)giveAddr(p,addr);else{p=newPerson();p.name=w.name.trim();p.email=addr;p.firm=firm;if(o)p.orgId=o.id;S.people=S.people||[];S.people.push(p)}
  assignEmail((S.unmatched||[]).indexOf(u),p.id);toast(p.name+' added, mail filed');
}
const isGenericDomain=a=>/@(gmail|googlemail|gmx|web|t-online|outlook|hotmail|icloud|yahoo|live|aol|freenet)\./i.test(a);
const giveAddr=(p,addr)=>{if(!p.email)p.email=addr;else if(!p.email2)p.email2=addr;else p.emails=[...(p.emails||[]),addr]};
// "Muster, Max" -> "Max Muster"; quotes and role suffixes dropped. Returns '' when it is not a person's name.
function personFromDisplay(s){s=String(s||'').replace(/["']/g,'').replace(/\s*[\(\[].*?[\)\]]\s*/g,' ').trim();if(!s||s.includes('@'))return '';
  const m=s.match(/^([^,]+),\s*([^,]+)$/);if(m)s=m[2].trim()+' '+m[1].trim();
  const w=s.split(/\s+/);return w.length>=2&&w.length<=5&&w.every(x=>/^[A-Za-zÄÖÜäöüßÀ-ÿ][A-Za-zÄÖÜäöüßÀ-ÿ.\-]*$/.test(x))&&!/^(info|kontakt|contact|office|team|vertrieb|sales|service|support|noreply|no-reply)$/i.test(w[0])?s:''}
export async function addToOrgFromInbox(i,orgId){
  const u=(S.unmatched||[])[i],o=findRec(orgId);if(!u||!o)return;
  const addr=counterAddr(u);
  let name='',p=addr?(S.people||[]).find(x=>(x.email||'').toLowerCase()===addr):null;
  if(!p){
    name=personFromDisplay(u.sname);
    if(!name){const s=suggestPerson(addr,o,u);const w=await openDialog({title:'Add to '+dispName(o),text:(addr||'This sender')+' comes without a name. '+suggestText(s,o),fields:[{key:'name',label:'Full name',required:true,value:s.name||(String(u.sname||'').includes('@')?'':u.sname||'')}],ok:'Add person'});if(!w)return;name=w.name.trim()}
    p=samePerson(o,name); // already there without this address: no second record
    if(p)giveAddr(p,addr);
  }
  if(!p){
    p=newPerson();p.name=name;p.email=addr;p.orgId=o.id;p.firm=dispName(o);
    p.ptype=o.kind==='target'?'Target contact':(PTYPES.includes(o.category)?o.category:'');
    p.city=o.city||shortLoc(o).replace(/,.*$/,'')||'';
    S.people=S.people||[];S.people.push(p);
  }else if(!p.orgId){p.orgId=o.id;p.firm=dispName(o)}
  assignEmail(i,p.id);
  toast(p.name+' added to '+dispName(o)+', mail filed');
}
export function toggleInboxBody(i){const el=document.getElementById('inb_body_'+i);if(el)el.style.display=el.style.display==='none'?'':'none'}
export function ignoreUnmatched(i,dom){
  const u=(S.unmatched||[])[i];if(!u)return;
  const base=u.dir==='out'?(u.who||''):(u.sender||'');
  const a=((base.toLowerCase().match(/[\w.+-]+@[\w.-]+/))||[base.toLowerCase()])[0];
  if(!a){return}
  S.ignoredSenders=S.ignoredSenders||{};S.ignoredDomains=S.ignoredDomains||{};
  if(dom&&a.includes('@'))S.ignoredDomains[a.split('@')[1].replace(/\./g,'_')]=today();
  else S.ignoredSenders[a.replace(/\./g,'_')]=today();
  const r=retriageUnmatched();
  save();renderAll();
  toast('Ignored '+(dom&&a.includes('@')?'@'+a.split('@')[1]:a)+': '+r.dropped+' item'+(r.dropped===1?'':'s')+' cleared');
}
export function dismissUnmatched(i){
  const u=(S.unmatched||[])[i];if(!u||!u.key)return;
  S.dismissedUnmatched=S.dismissedUnmatched||{};S.dismissedUnmatched[u.key.replace(/\./g,'_')]=today();
  S.unmatched=(S.unmatched||[]).filter((_,j)=>j!==i);
  save();renderAll();toast('Hidden');
}
export function isDismissedUnmatched(k){return !!(k&&S.dismissedUnmatched&&S.dismissedUnmatched[k.replace(/\./g,'_')])}
export function assignEmail(i,val){
  const u=(S.unmatched||[])[i];if(!u||!val)return;
  const _base=u.dir==='out'?(u.who||''):(u.sender||'');
  const senderAddr=(_base.toLowerCase().match(/[\w.+-]+@[\w.-]+/))?.[0]||'';
  // map counterparty address for future auto-match (Firebase key-safe: replace dots)
  let rec;
  if(val.startsWith('r'))rec=findRec(val);
  if(!rec)return;
  // an address belongs to a person, never to the firm (Leif 10.11.2026, 07.12.2026 FSG): a personal address assigned
  // to a firm gets its person here, named from the mail's display name; without a name it waits for the daily run
  let mapTo=rec;
  if(senderAddr&&rec.kind!=='person'&&!isGenericMail(senderAddr)){
    const ex=(S.people||[]).find(p=>!p.deleted&&String(p.email||'').toLowerCase()===senderAddr);
    if(ex)mapTo=ex;
    else if(looksName(displayToName(u.sname))){const p=newPerson();Object.assign(p,{name:displayToName(u.sname).trim(),firm:dispName(rec),orgId:rec.id,email:senderAddr,ptype:(S.companies||[]).includes(rec)?'Target contact':'',notes:'Aus Inbox-Zuordnung angelegt am '+today()+'; prüfen'});S.people.push(p);mapTo=p}
    else{S.addrNoPerson=S.addrNoPerson||{};S.addrNoPerson[senderAddr.replace(/\./g,'_')]={orgId:rec.id,date:(u.date||'').slice(0,10)};mapTo=null}
  }
  if(senderAddr&&mapTo&&!MY_ADDR.some(m=>senderAddr.includes(m))){S.senderMap=S.senderMap||{};S.senderMap[senderAddr.replace(/\./g,'_')]=mapTo.id}
  if(mapTo&&mapTo!==rec)addTouch(mapTo,u.key,{date:u.date,dir:u.dir,subject:u.subject,link:u.link,src:u.src,who:u.who||u.sender,prev:u.prev||'',gid:u.gid});
  const t={date:u.date,dir:u.dir,subject:u.subject,link:u.link,src:u.src,who:u.who||u.sender,prev:u.prev||'',gid:u.gid};
  addTouch(rec,u.key,t);
  // also log to linked org
  if(rec.orgId){const org=findRec(rec.orgId);if(org)addTouch(org,u.key,t)}
  if(rec.kind!=='person'){const ppl=orgPeople(rec);ppl.forEach(p=>{if(senderAddr&&(p.email||'').toLowerCase()===senderAddr)addTouch(p,u.key,t)})}
  S.unmatched=(S.unmatched||[]).filter((_,j)=>j!==i);
  retriageUnmatched();
  save();renderAll();
}
export function assignByIndex(i){return assignByName(i,document.getElementById('asg_'+i))}
