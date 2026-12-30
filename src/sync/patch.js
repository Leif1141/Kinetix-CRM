import {openDialog, confirmDialog} from '../views/dialog.js';
import {addrParts, composeAddress, setAddrPart} from '../addr.js';
import {S, addTouch, allRecs, dispName, findRec, newAdvisor, newCompany, newPerson, orgByDomain, personByAddress, rawRecs, splitPhones} from '../state.js';
import {CONTRACT, fieldAllowed, validate} from '../contract.js';
import {autoThread, invalidateThreads, seedThreads} from '../views/threads.js';
import {backfillPersonTouches, retriageUnmatched} from './triage.js';
import {dashApplyOp} from '../views/dash.js';
import {noPersonName} from './signature.js';
import {isGenericMail, isSystemMail, normName, toast, today, uid} from '../util.js';
import {renderAll} from '../main.js';
import {save} from '../store/firebase.js';


// ═══════════════════════════════════════════════════════════════
// CLAUDE PATCH FILES — merge updates without replacing state
// ═══════════════════════════════════════════════════════════════
// A record merged into another (mergedInto) passes every patch on to the kept record: a group merged into its
// operating company stays one project when a later run names the merged firm (Leif 16.12.2026, GTS and IDG).
export function patchFind(m){
  let r=patchFind0(m);
  // by name a merged record is not live: its exact name still leads to the kept record, so no new card is made
  if(!r&&m&&!m.id){const nn=normName(m.firm||m.name||'');if(nn)r=rawRecs().find(x=>x.mergedInto&&normName(dispName(x))===nn)||null}
  for(let i=0;r&&r.mergedInto&&i<5;i++)r=findRec(r.mergedInto)||r;
  return r;
}
const persName=s=>normName(String(s||'').replace(/\b(Dr|Prof|Dipl|Ing|h\.?c)\b\.?(-\S+)?/gi,' '));
function findPerson(m,set){
  m=m||{};set=set||{};
  if(m.id){const r=patchFind({id:m.id});if(r)return {rec:r}}
  const byAddr=personByAddress(m.email||set.email);if(byAddr)return {rec:byAddr};
  const nn=persName(m.name||set.name);if(!nn)return {rec:null};
  const merged=rawRecs().find(x=>x.kind==='person'&&x.mergedInto&&persName(x.name)===nn);
  const live=(S.people||[]).filter(p=>!p.archived&&!p.mergedInto&&!p.deleted&&persName(p.name)===nn);
  if(!live.length&&merged){let r=merged;for(let i=0;r&&r.mergedInto&&i<5;i++)r=findRec(r.mergedInto)||r;return {rec:r}}
  const firm=normName(set.firm||m.firm||''),orgId=set.orgId||m.orgId||'';
  if(!firm&&!orgId)return live.length>1?{ambiguous:true}:{rec:live[0]||null};
  const orgOf=p=>{const o=p.orgId?findRec(p.orgId):null;return o?normName(dispName(o)):''};
  const sameOrg=p=>(orgId&&p.orgId===orgId)||(firm&&(normName(p.firm||'')===firm||orgOf(p)===firm));
  const hit=live.filter(sameOrg);if(hit.length)return {rec:hit[0]};
  const free=live.filter(p=>!p.orgId&&!p.firm);
  return {rec:free.length===1?free[0]:null};
}
function patchFind0(m){
  if(!m)return null;
  if(m.id){const r=findRec(m.id);if(r)return r}
  const nn=normName(m.firm||m.name||'');
  if(!nn)return null;
  let pool=allRecs();
  const mk=m.kind==='company'?'target':m.kind; // runs write 'company' for a target
  if(mk)pool=pool.filter(r=>r.kind===mk);
  else if(m.firm)pool=pool.filter(r=>r.kind==='advisor');
  // Hardened 01.09.2026: plain substring matching merged one firm into another with a similar name
  // record because 'eura' sits inside 'eurazeo'. Require the shorter name's tokens to appear as
  // whole tokens in the longer one, and require some length, before treating it as the same firm.
  return pool.find(r=>normName(dispName(r))===nn)||pool.find(r=>{
    const rn=normName(dispName(r));if(!rn)return false;
    const A=rn.split(' ').filter(Boolean),B=nn.split(' ').filter(Boolean);
    const shortT=A.length<=B.length?A:B,longT=A.length<=B.length?B:A;
    if(!shortT.length)return false;
    if(shortT.join('').length<6)return false;
    return shortT.every(t=>longT.includes(t));
  })||null;
}
// finSrc says where the figures come from: {kind: profile|master|adviser|leif, date, lock}. Only a figure moves it, never a
// flag, verdict or score, and never the name of the patch file (Leif 30.12.2026).
const FIN_FIELDS=['revenue','ebitda','ebit','gm','gp'];
// Contact data carries its source (legal notice, register, business card, mail signature) and date: op.source, op.date.
// homeStreet/homeZip/homeCity: an owner's private address, on the person (Leif 11.11.2026); the business address stays on the organisation
const SRC_FIELDS=['domain','email','phone','mobile','street','zip','city','address','title','linkedin','contact','name','homeStreet','homeZip','homeCity'];
function stampSrc(r,k,src,d){if(src&&SRC_FIELDS.includes(k)){r.src=r.src||{};r.src[k]={s:String(src),d:d||today()}}}
// street, zip and city recompose the address line; a new address line replaces the parts it contains.
// On a person the address is their own office; empty means the organisation's address (Leif 05.11.2026).
// A title holds the person's own role; an assistant named in it is a person of their own (Leif 29.12.2026).
const ownTitle=v=>typeof v==='string'?v.replace(/\s*[;,|]\s*(sekretariat|assistenz|assistentin|assistent|vorzimmer|office|pa)\s*:\s*.+$/i,''):v;
// One home for the verdict (Leif 29.12.2026: verdict "watch" next to a flag "Profile: Pursue"): a flag that opens with
// "Profile <date>: Pursue, reason" sets the verdict field and keeps only the reason. A pass proposal on a company
// already in talks counts as watch; a Dead record keeps its verdict.
export function splitFlag(v){
  const m=/^"?\s*Profile?\b[^:]{0,60}:\s*(pursue|watch|pass(?:ed)?)\b\s*(?:\((?:Vorschlag|proposal)\))?\s*[,;:.-]*\s*/i.exec(typeof v==='string'?v:'');
  if(!m)return {verdict:'',flag:v};
  const w=m[1].toLowerCase(),rest=v.slice(m[0].length).replace(/^"+|"+$/g,'').trim();
  return {verdict:w.startsWith('pass')?'passed':w,flag:rest.charAt(0).toUpperCase()+rest.slice(1)};
}
function putVal(r,k,v){
  if(k==='flag'&&r.kind==='target'){const f=splitFlag(v);v=f.flag;if(f.verdict&&r.stage!=='Dead')r.verdict=f.verdict==='passed'&&!['','Identified','On hold'].includes(r.stage||'')?'watch':f.verdict}
  if(k==='title'&&r.kind==='person')v=ownTitle(v);
  if(k==='street'||k==='zip'||(k==='city'&&(r.street||r.zip))){setAddrPart(r,k,v==null?'':String(v));fillAddress(r);return}
  r[k]=v;
  if(k==='address'){delete r.street;delete r.zip;const p=addrParts(Object.assign({},r,{city:''}));if(p.rawStreet)r.street=p.rawStreet;if(p.zip)r.zip=p.zip;if(p.zip&&p.city)r.city=p.city}
  fillAddress(r);
}
// An organisation with street, zip and city but no address line gets one composed (Leif 16.11.2026).
export function fillAddress(r){if(r&&r.kind!=='person'&&r.street&&r.zip&&r.city&&!r.address){r.address=composeAddress({street:r.street,zip:r.zip,city:r.city});return true}return false}
// Two records of the same person or organisation become one: the kept record takes the touches and fills its
// empty contact fields, an organisation's people move over, the other record is archived with mergedInto.
const MERGE_FILL=['email','phone','mobile','title','linkedin','street','zip','city','address','domain'];
export function mergeRecs(dup,keep){
  if(!dup||!keep||dup===keep||(dup.kind==='person')!==(keep.kind==='person'))return false;
  keep.touches=keep.touches||{};Object.entries(dup.touches||{}).forEach(([k,t])=>{if(!keep.touches[k])keep.touches[k]=t});
  MERGE_FILL.forEach(f=>{if(!keep[f]&&dup[f]){keep[f]=dup[f];if(dup.src&&dup.src[f]){keep.src=keep.src||{};keep.src[f]=dup.src[f]}}});
  if(dup.kind!=='person'){(S.people||[]).forEach(p=>{if(p.orgId===dup.id)p.orgId=keep.id});if(!keep.primaryId&&dup.primaryId)keep.primaryId=dup.primaryId}
  const sm=S.senderMap||{};Object.keys(sm).forEach(k=>{if(sm[k]===dup.id)sm[k]=keep.id});
  dup.archived=true;dup.archivedAt=today();dup.archivedReason='Merged into '+dispName(keep);dup.mergedInto=keep.id;
  return true;
}
export function unmergeRecs(dup,keep,ids){
  delete dup.archived;delete dup.archivedAt;delete dup.archivedReason;delete dup.mergedInto;
  (S.people||[]).forEach(p=>{if(ids.includes(p.id)&&p.orgId===keep.id)p.orgId=dup.id});
  if(ids.includes(keep.primaryId)){if(!dup.primaryId)dup.primaryId=keep.primaryId;delete keep.primaryId}
  return true;
}
function stampFin(r,k){if(r.kind==='target'&&FIN_FIELDS.includes(k)&&!(r.finSrc&&r.finSrc.lock))r.finSrc={kind:'master',date:today()}}
// Figures from the adviser, management or Leif lock the record (finSrc.lock): a MASTER Scoring patch no longer
// overwrites revenue, EBITDA or EBIT (Leif 14.12.2026, Schüßler: filed KG figures replaced the group figure).
// An empty workbook cell arrives as null, never as 0 (23 records showed "EBIT 0.0").
const NUM_FIN=['revenue','ebitda','ebit','gp','gm'];
// a new detailed profile or a figure from Leif brings its own locked source and may replace a locked figure
const finLocked=(r,set)=>!!(r.finSrc&&r.finSrc.lock)&&!(set&&set.finSrc&&set.finSrc.lock);
export function patchSet(r,set,src,d,rej){
  if(!set)return;
  const locked=finLocked(r,set);
  for(const k of Object.keys(set)){
    if(['id','kind','touches','stageLog','stage'].includes(k))continue;
    const vd=validate(r.kind,k,set[k]);if(!vd.ok){if(rej)rej(k);continue}
    if(NUM_FIN.includes(k)){if(locked)continue;if(set[k]===''||set[k]===undefined)set[k]=null}
    if(k==='email'&&r.kind!=='person'&&set[k])continue; // addresses live on people only (Leif 10.11.2026)
    if(k==='notes'&&r.notes&&set.notes){if(!r.notes.includes(set.notes))r.notes=(r.notes+' | '+set.notes).trim();continue}
    if(k==='nextAction'&&set[k]!==r[k])r.nextSet=today();
    putVal(r,k,set[k]);if(!set.finSrc)stampFin(r,k);stampSrc(r,k,src,d);if(k==='phone')splitPhones(r);
  }
}
// Runs still write contact, email, mobile and title onto organisations (phase 3 part A). After every patch the
// same rules as the one-off migration move them to linked people, so the organisation keeps no contact text.
export async function normaliseContacts(){
  if(!S.contactsMigV1)return 0; // before the one-off move on the Data tab, patches behave as they always did
  const {planContacts,applyContactPlan}=await import('../contacts.js'); // loaded on demand, not at start
  const plan=planContacts(S,newPerson,uid);
  if(!plan.create.length&&!plan.link.length&&!plan.orgSet.length)return 0;
  applyContactPlan(S,plan);
  return plan.create.length+plan.link.length+plan.orgSet.length;
}
// Each op that did nothing is listed with a reason from CONTRACT.skipReasons (Leif 16.11.2026).
const isArchTarget=r=>!!(r&&r.kind==='target'&&r.archived);
const same=(a,b)=>{const n=v=>v===undefined||v===null?'':v;a=n(a);b=n(b);return typeof a==='object'||typeof b==='object'?JSON.stringify(a)===JSON.stringify(b):String(a)===String(b)};
export function applyPatchOps(ops){
  let made=0;const skippedList=[],redirected=[];
  (ops||[]).forEach((o,i)=>{
    o=o||{};
    const mid=o.match&&o.match.id;
    const skip=(reason,extra)=>{skippedList.push(Object.assign({i,op:o.op||''},mid?{id:mid}:{},extra||{},{reason}))};
    try{
      if(o.op&&String(o.op).indexOf('dash')===0){
        if(!CONTRACT.ops[o.op])skip('unknown_op');else if(dashApplyOp(o))made++;else skip('no_match');
        return;
      }
      if(o.op==='upsertAdvisor'){
        let r=patchFind(Object.assign({kind:'advisor'},o.match));
        if(!r&&o.set&&o.set.domain){const d=orgByDomain(o.set.domain);if(d&&d.kind==='advisor')r=d} // one organisation per domain
        if(!r){r=newAdvisor();r.firm=(o.match&&o.match.firm)||(o.set&&o.set.firm)||'';S.advisors.push(r)}
        patchSet(r,o.set,o.source,o.date,k=>skip('field_rejected',{id:r.id,field:k}));made++;
      }else if(o.op==='upsertCompany'){
        let r=patchFind(Object.assign({kind:'target'},o.match));
        if(!r&&o.set&&o.set.domain){const d=orgByDomain(o.set.domain);if(d&&d.kind==='target')r=d} // one organisation per domain
        if(!r){r=newCompany();r.name=(o.match&&o.match.name)||(o.set&&o.set.name)||'';S.companies.push(r)}
        patchSet(r,o.set,o.source,o.date,k=>skip('field_rejected',{id:r.id,field:k}));made++;
      }else if(o.op==='upsertPerson'){
        // A person is found by id, then by address, then by name within the organisation named in the op.
        // A namesake at another organisation is a new person; a name alone that fits several people is not applied.
        const pf=findPerson(o.match,o.set);
        if(pf.ambiguous){skip('ambiguous_match');return}
        let r=pf.rec;
        if(!r){
          const nm=(o.match&&o.match.name)||(o.set&&o.set.name)||'';
          // a portal, newsletter, team or company is no person (Leif 29.12.2026)
          if(!nm.trim()||noPersonName(nm)||isSystemMail(o.set&&o.set.email)){skip('not_a_person');return}
          r=newPerson();r.name=nm;S.people.push(r)}
        patchSet(r,o.set,o.source,o.date,k=>skip('field_rejected',{id:r.id,field:k}));made++;
      }else if(o.op==='addTouch'){
        const r=patchFind(o.match);
        if(!r)skip('no_match');else if(isArchTarget(r))skip('archived_target');else if(!o.key||!o.touch)skip('field_rejected');
        else{addTouch(r,o.key,o.touch);made++}
      }else if(o.op==='setStage'){
        const r=patchFind(Object.assign({kind:'target'},o.match));
        if(!r)skip('no_match');else if(isArchTarget(r))skip('archived_target');else if(!o.stage||!CONTRACT.enums.targetStage.includes(o.stage))skip('field_rejected');
        else if(r.stage===o.stage)skip('noop');
        else{r.stage=o.stage;r.stageLog=r.stageLog||[];r.stageLog.push({stage:o.stage,date:o.date||today()});made++}
      }else if(o.op==='thread'){
        if(o.id){S.threadsState=S.threadsState||{};S.threadsDone=S.threadsDone||{};const st=S.threadsState[o.id]||{};if(o.v)st.v=o.v;if(o.note){st.note=o.note;st.noteDate=o.date||today()}S.threadsState[o.id]=st;if(o.done)S.threadsDone[o.id]=o.date||today();made++}else skip('field_rejected');
      }else if(o.op==='mapEmail'){
        const r=patchFind(o.match);
        if(!r)skip('no_match');else if(!o.email)skip('field_rejected');
        // a personal address never maps to a firm (Leif 07.12.2026, FSG): it waits in addrNoPerson until its person exists
        else if(r.kind!=='person'&&!isGenericMail(o.email)){S.addrNoPerson=S.addrNoPerson||{};S.addrNoPerson[o.email.toLowerCase().replace(/\./g,'_')]={orgId:r.id,date:today()};skip('personal_address_to_org')}
        else{S.senderMap=S.senderMap||{};S.senderMap[o.email.toLowerCase().replace(/\./g,'_')]=r.id;made++}
      }else if(o.op==='ignore'){
        S.ignoredSenders=S.ignoredSenders||{};S.ignoredDomains=S.ignoredDomains||{};
        if(o.email){S.ignoredSenders[o.email.toLowerCase().replace(/\./g,'_')]=today();made++}
        else if(o.domain){S.ignoredDomains[o.domain.toLowerCase().replace(/\./g,'_')]=today();made++}
        else skip('field_rejected');
      }else if(o.op==='setTouch'){
        // corrects a logged touch: call or in-person meeting, subject, summary (06.11.2026)
        const r=o.match&&o.match.id?findRec(o.match.id):patchFind(o.match),t=r&&o.key&&(r.touches||{})[o.key],f=o.fields||{};let hit=0;
        if(t&&!isArchTarget(r)){['mode','subject','prev','who','link','noReply'].forEach(k=>{if(f[k]!=null&&t[k]!==f[k]){t[k]=f[k];hit++}})}
        if(!r||!t)skip('no_match');else if(isArchTarget(r))skip('archived_target');else if(hit)made++;else skip('noop');
      }else if(o.op==='setTouchLink'){
        const r=patchFind(o.match);let hit=0;
        if(r&&o.link&&!isArchTarget(r)){const tl=r.touches||{};Object.keys(tl).forEach(k=>{const t=tl[k];if(t&&(!t.link||o.force)&&(!o.key||k===o.key)&&(!o.date||String(t.date||'').slice(0,10)===o.date)&&(!o.subject||String(t.subject||'').toLowerCase().indexOf(String(o.subject).toLowerCase())>=0)){t.link=o.link;hit++}})}
        if(!r)skip('no_match');else if(isArchTarget(r))skip('archived_target');else if(!o.link)skip('field_rejected');else if(hit)made++;else skip('noop');
      }else if(o.op==='dismissUnmatched'){
        if(o.key){S.dismissedUnmatched=S.dismissedUnmatched||{};S.dismissedUnmatched[o.key.replace(/\./g,'_')]=today();S.unmatched=(S.unmatched||[]).filter(u=>u.key!==o.key);made++}else skip('field_rejected');
      }else if(o.op==='setThread'){
        seedThreads();let t=S.threads.find(x=>x.id===o.id||(x.alias||[]).includes(o.id));
        if(!t){const r=findRec(o.id);if(r){t=autoThread(r);delete t.auto;S.threads.push(t)}}
        if(!t)skip('no_match',{id:o.id});else if(!o.fields)skip('field_rejected',{id:o.id});
        else{CONTRACT.threadFields.forEach(k=>{if(o.fields[k]!==undefined)t[k]=o.fields[k]});invalidateThreads();made++}
      }else if(o.op==='setField'){
        const r=patchFind(o.match),f=o.field;
        if(!r)skip('no_match',{field:f});
        else if(isArchTarget(r)&&f!=='archived')skip('archived_target',{id:r.id,field:f});
        else if(!f||!fieldAllowed(r.kind,f)||(f==='email'&&r.kind!=='person'&&o.value))skip('field_rejected',{id:r.id,field:f});
        else if(!validate(r.kind,f,o.value).ok)skip('field_rejected',{id:r.id,field:f});
        else if(NUM_FIN.includes(f)&&r.finSrc&&r.finSrc.lock)skip('fin_locked',{id:r.id,field:f});
        else if(same(r[f],NUM_FIN.includes(f)&&(o.value===''||o.value==null)?null:o.value))skip('noop',{id:r.id,field:f});
        else{
          if(NUM_FIN.includes(f)&&(o.value===''||o.value===undefined))o.value=null;
          if(f==='nextAction'&&o.value&&o.value!==r.nextAction)r.nextSet=today();
          if(f==='stage'&&r.stage!==o.value){r.stageLog=r.stageLog||[];r.stageLog.push({stage:o.value,date:o.date||today()})}
          putVal(r,f,o.value);stampFin(r,f);stampSrc(r,f,o.source,o.date);if(f==='phone')splitPhones(r);
          // contact on an organisation becomes people (normaliseContacts): redirected, not applied
          if(f==='contact'&&r.kind!=='person'&&o.value&&S.contactsMigV1)redirected.push({i,op:'setField',field:'contact',id:r.id,reason:'contact_to_person',personIds:[],_value:String(o.value)});
          else made++;
        }
      }else if(o.op==='noteDone'){
        // closes one of Leif's run notes by its timestamp; result says what the run did with it
        const r=o.match&&o.match.id?findRec(o.match.id):patchFind(o.match),n=r&&(r.runNotes||[]).find(x=>x.at===o.at);
        if(!n)skip('no_match');else if(n.done)skip('noop');else{n.done=o.date||today();if(o.result)n.result=String(o.result);made++}
      }else if(o.op==='merge'){
        const dup=o.match&&o.match.id?findRec(o.match.id):patchFind(o.match),keep=o.into&&o.into.id?findRec(o.into.id):patchFind(o.into);
        if(mergeRecs(dup,keep))made++;else skip('no_match');
      }else if(o.op==='unmerge'){
        // undoes a wrong merge (Leif 16.12.2026, Schlösser Olpe merged into Schlösser Mengen): looked up by id without
        // following mergedInto; the record is live again and the named people go back to it
        const dup=o.match&&o.match.id?findRec(o.match.id):null,keep=dup&&dup.mergedInto?findRec(dup.mergedInto):null;
        if(!dup||!keep)skip('no_match');
        else{const ids=Array.isArray(o.people)?o.people:[];unmergeRecs(dup,keep,ids);made++}
      }else if(o.op==='addList'){
        S.customLists=S.customLists||[];
        if(!o.name)skip('field_rejected');else if(S.customLists.includes(o.name))skip('noop');else{S.customLists.push(o.name);made++}
      }else if(o.op==='addToList'||o.op==='removeFromList'){
        // a record joins or leaves one existing list (Leif 16.11.2026); unknown list names are skipped, never created here
        const r=patchFind(o.match);
        if(!r)skip('no_match');else if(isArchTarget(r))skip('archived_target');
        else if(!o.name||!(S.customLists||[]).includes(o.name))skip('field_rejected',{field:'lists'});
        else{
          const has=(r.lists||[]).includes(o.name);
          if(o.op==='addToList'&&!has){r.lists=(r.lists||[]).concat([o.name]);made++}
          else if(o.op==='removeFromList'&&has){r.lists=r.lists.filter(x=>x!==o.name);made++}
          else skip('noop');
        }
      }else if(o.op==='setAnalysed'){
        // analysed and dropped without an approach (red in MASTER Scoring); replaced as a whole on every refresh
        if(Array.isArray(o.items)){S.analysed={source:o.source||'',date:o.date||today(),items:o.items.filter(x=>x&&x.name).map(x=>({name:String(x.name),loc:x.loc||'',ebit:x.ebit??null,score:x.score??null,reason:x.reason||'',src:x.src||o.source||''}))};made++}else skip('field_rejected');
      }else if(o.op==='renameList'){
        if(o.from&&o.to&&(S.customLists||[]).includes(o.from)){S.customLists=S.customLists.map(x=>x===o.from?o.to:x);allRecs().forEach(r=>{if(r.lists)r.lists=r.lists.map(x=>x===o.from?o.to:x)});made++}else skip('no_match');
      }else if(o.op==='removeList'){
        if(o.name&&(S.customLists||[]).includes(o.name)){S.customLists=S.customLists.filter(x=>x!==o.name);allRecs().forEach(r=>{if(r.lists)r.lists=r.lists.filter(x=>x!==o.name)});made++}else skip('no_match');
      }else skip('unknown_op');
    }catch(e){skip('error',{message:String(e&&e.message||e)})}
  });
  return {made,skipped:skippedList.length,skippedList,redirected};
}
// The last 60 patch results, oldest dropped first.
const RESULTS_KEEP=60;
const resKey=name=>name||'(unnamed)';
function keepResult(name,ops,r){
  S.patchResults=S.patchResults||{};
  S.patchResults[resKey(name)]={at:new Date().toISOString(),contract:CONTRACT.version,ops:(ops||[]).length,applied:r.made,
    skipped:r.skippedList.slice(0,300),redirected:r.redirected.map(({_value,...x})=>x)};
  const ks=Object.keys(S.patchResults).sort((a,b)=>String(S.patchResults[a].at||'').localeCompare(String(S.patchResults[b].at||'')));
  while(ks.length>RESULTS_KEEP)delete S.patchResults[ks.shift()];
}
function fillRedirects(name,red){
  const res=(S.patchResults||{})[resKey(name)];if(!res||!red.length)return;
  res.redirected=red.map(x=>{const v=normName(x._value);const {_value,...rest}=x;
    rest.personIds=(S.people||[]).filter(p=>p.orgId===x.id&&!p.archived&&p.name&&v.includes(normName(p.name))).map(p=>p.id);return rest});
}
export function applyPatchObj(p,name,force){
  if(!p||!p.kinetixPatch)throw new Error('not a Kinetix patch file'); // accept 1 or true

  S.appliedPatchTitles=S.appliedPatchTitles||{};
  if(S.appliedPatchTitles[name]&&!force)return null;
  const r=applyPatchOps(p.ops);
  S.appliedPatchTitles[name]=today();
  keepResult(name,p.ops,r);
  try{backfillPersonTouches();const _rt=retriageUnmatched();r.made+=_rt.assigned}catch(e){console.warn('post-patch triage:',e)}
  r.done=normaliseContacts().then(n=>{fillRedirects(name,r.redirected);if(n||r.redirected.length){save();renderAll()}}).catch(e=>console.warn('contacts after patch:',e));
  return r;
}
export function applyPatchFile(ev){
  const f=ev.target.files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=async e=>{
    try{
      const p=JSON.parse(e.target.result);
      let force=true;
      if((S.appliedPatchTitles||{})[f.name]&&!(await confirmDialog(f.name+' was already applied on '+S.appliedPatchTitles[f.name]+'.',{title:'Apply again?',ok:'Apply again'}))){ev.target.value='';return}
      const r=applyPatchObj(p,f.name,force);
      save();renderAll();
      toast(r.made+' updates applied from '+f.name+(r.skipped?' ('+r.skipped+' skipped)':''));
    }catch(err){toast('Patch error: '+err.message)}
  };
  rd.readAsText(f);ev.target.value='';
}
