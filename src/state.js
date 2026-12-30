import {FREEMAIL} from './constants.js';
import {CAD_STEPS, CHANNELS, CH_MAP, DEADREASONS, STAGE_ALIAS, STALE_DAYS, VERDICTS} from './constants.js';
import {addDays, daysAgo, daysBetween, isNoticeMail, normDomain, normName, toast, today, uid} from './util.js';
import {renderAll} from './main.js';
import {save} from './store/firebase.js';

export function migrateStages(){let n=0;(S.companies||[]).forEach(c=>{if(STAGE_ALIAS[c.stage]){c.stage=STAGE_ALIAS[c.stage];n++}(c.stageLog||[]).forEach(l=>{if(STAGE_ALIAS[l.stage])l.stage=STAGE_ALIAS[l.stage]})});return n}
// Each collection fixes its records' kind. On 10.11.2026 162 targets arrived as kind 'company' from outside the app,
// showed as people and fell out of every target rule (cadence, pipeline, record page). Runs on every load.
export function fixKinds(){let n=0;[['companies','target'],['advisors','advisor'],['people','person']].forEach(([c,k])=>(S[c]||[]).forEach(r=>{if(r&&r.kind!==k){r.kind=k;n++}}));if(n){console.warn('kind fixed on',n,'records');save()}return n}
export function migrateChannels(){if(S.chanMigV1)return;let n=0;(S.companies||[]).forEach(c=>{const old=c.channel||'';if(CHANNELS.includes(old)&&old)return;let ch='',via='';if(old){if(/rettig/i.test(old)){ch='Partner letter';via=old}else if(/fakuma|messe|fair/i.test(old)){ch='Trade fair';via=old}else if(/network/i.test(old)){ch='Network / referral'}else if(CH_MAP[old]){ch=CH_MAP[old]}else{ch='M&A house / advisor';via=old}}else if(c.outreachChannel){ch=CH_MAP[c.outreachChannel]||'Other'}if(ch){c.channel=ch;if(via&&!c.channelVia)c.channelVia=via;n++}});S.chanMigV1=today();if(n)save();return n}
export function chanOf(c){return c.channel||CH_MAP[c.outreachChannel]||''}
// Structured dead category: the explicit deadCat wins, else the free-text deadReason is classified by keyword.
export function deadCatOf(c){if(!c||c.stage!=='Dead')return '';if(DEADREASONS.includes(c.deadCat))return c.deadCat;if(DEADREASONS.includes(c.deadReason))return c.deadReason;const s=(c.deadReason||'').toLowerCase();if(!s)return 'Other';if(/falsches gesch|außerhalb der these|reiner handel|handel statt|projektgesch|marge zu niedrig|margin too low/.test(s))return 'Bad fit';if(/zu klein|too small|zu wenig/.test(s))return 'Too small';if(/zu gro|too large|too big/.test(s))return 'Too large';if(/nicht verk|not for sale|kein verkauf|unabh|nicht in frage|stiftung/.test(s))return 'Not for sale';if(/bewertung|valuation|preisvorstellung|price gap/.test(s))return 'Valuation gap';if(/verkauft|lost to|anderen k|family office|investorenholding|konzern|tochter|teil der/.test(s))return 'Lost to buyer';if(/keine antwort|no response|ohne antwort|nicht reagiert/.test(s))return 'No response';if(/falsch|fit|projektgesch|handel statt|b2c|sektor|dienstleistung|these/.test(s))return 'Bad fit';return 'Other'}
export function parseFlag(c){
  if(c.score==null||c.score===''){const m=/score\s+([\d]+(?:[.,][\d]+)?)/i.exec(c.flag||'');if(m)c.score=parseFloat(m[1].replace(',','.'))}
  if(!c.verdict){const f=(c.flag||'').toLowerCase();const hit=VERDICTS.slice(1).find(v=>f.includes(v));if(hit)c.verdict=hit}
  return c;
}
export function backfillScores(){let n=0;(S.companies||[]).forEach(c=>{const b=[c.score,c.verdict].join('|');parseFlag(c);if([c.score,c.verdict].join('|')!==b)n++});return n}
export let S=null;
export function setS(v){S=v}

// ═══════════════════════════════════════════════════════════════
// SEED + STATE
// ═══════════════════════════════════════════════════════════════
// Only for an empty database. No CRM data lives in the code (Leif 08.11.2026: the repository is public); an
// empty database starts empty and is filled by Import or a patch from the Drive.
export async function buildInitialState(){
  const st={seedVer:3,companies:[],advisors:[],people:[],unmatched:[],customLists:[],dismissed:{},senderMap:{},lastSync:null};
  S=st;
  return st;
}

// ═══════════════════════════════════════════════════════════════
// RECORD HELPERS
// ═══════════════════════════════════════════════════════════════
// Archived records stay in the database but disappear from every view, count,
// suggestion and search. Nothing is deleted. Data tab has the restore switch.
export function isArch(r){return !!(r&&r.archived)}
export function liveOnly(a){return S.showArchived?a:a.filter(r=>!isArch(r))}
export function allOrgs(){return liveOnly([...(S.companies||[]),...(S.advisors||[])])}
export function allRecs(){return liveOnly([...(S.companies||[]),...(S.advisors||[]),...(S.people||[])])}
export function rawRecs(){return [...(S.companies||[]),...(S.advisors||[]),...(S.people||[])]}
export function archiveRecs(recs,reason){
  let n=0;recs.forEach(r=>{if(!r.archived){r.archived=true;r.archivedAt=today();r.archivedReason=reason||'';n++}});
  return n;
}
export function unarchiveAll(){let n=0;rawRecs().forEach(r=>{if(r.archived){delete r.archived;delete r.archivedAt;delete r.archivedReason;n++}});save();renderAll();toast(n+' records restored');}
export function toggleArchived(on){S.showArchived=!!on;save();renderAll()}
// Lookup by id through an index that is rebuilt when a collection is replaced, grows or shrinks; a hit is checked, a
// miss falls back to the scan. The scan alone cost most of a page render (Leif 29.12.2026, speed).
let _ix=null;
const _ixSig=()=>['companies','advisors','people'].map(k=>{const a=S[k]||[];return [S[k],a.length,a[a.length-1]]}).flat();
export function findRec(id){
  const sig=_ixSig();
  if(!_ix||sig.some((v,i)=>v!==_ix.sig[i])){const m=new Map();rawRecs().forEach(r=>{if(r&&!m.has(r.id))m.set(r.id,r)});_ix={sig,m}}
  const hit=_ix.m.get(id);if(hit&&hit.id===id)return hit;
  if(id===undefined||id===null||id==='')return undefined;
  return rawRecs().find(r=>r.id===id);
}
export function dispName(r){return r.name||r.firm}
// Two-line label for lists (Leif 27.10.2026): the organisation on top, the person below. A person shows the
// organisation they belong to (linked record, else the firm field) on top and their own name below; a company
// or adviser firm shows its name on top and its contact below. A person without an organisation shows the name only.
export function rowLabel(r){
  if(!r)return {top:'',sub:''};
  // linked organisation or the firm field; no fuzzy name match here, the label is drawn for every queue row
  if(r.kind==='person'){const o=r.orgId?findRec(r.orgId):null;const firm=(o&&o!==r?dispName(o):r.firm)||'';return firm?{top:firm,sub:r.name||''}:{top:r.name||'',sub:''}}
  return {top:dispName(r)||'',sub:primaryName(r)};
}
// The primary person of an organisation (Leif 03.11.2026, phase 3 part A): the linked person named by primaryId,
// else the first linked person. Contact text from before the move to person records is still read as a fallback.
export function primaryOf(o){if(!o||o.kind==='person')return null;const ppl=orgPeople(o),set=o.primaryId&&ppl.find(p=>p.id===o.primaryId);
  if(o.kind==='target'||o.primaryHand||ppl.length<2)return set||ppl[0]||null; // a target's main contact is its owner
  // advisers and other organisations: the person Leif is in contact with, newest contact first (Leif 03.12.2026, Clairfield)
  const lt=p=>((touchList(p).find(t=>tType(t)!=='Note')||{}).date||'');
  if(set&&lt(set))return set;let best=null,bd='';ppl.forEach(p=>{const d=lt(p);if(d>bd){bd=d;best=p}});return best||set||ppl[0]||null}
export function primaryName(o){if(!o)return '';const p=primaryOf(o);return (p&&p.name)||o.contact||''}
// How a contact came about (Kontaktherstellung): the person's own entry, else the entry on their organisation.
export function introOf(r){if(!r)return '';const own=(r.networkPath||r.introPath||'').trim();if(own||r.kind!=='person')return own;const o=r.orgId?findRec(r.orgId):null;return o?((o.networkPath||o.introPath||o.channelVia||'').trim()):''} // channelVia: how the firm came in (Leif 12.11.2026, IHK-Inserat)
// The reverse: records whose intro text names this person (a contact who introduced Leif to someone). Needs at least
// two name parts, so a first name alone never matches. A firm and its own people are listed once, as the firm.
const _fold=x=>(x||'').toLowerCase().replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
let _introByTok=null;
export function resetIntroIndex(){_introByTok=null}
function introIndex(){
  if(_introByTok)return _introByTok;
  _introByTok=new Map();
  allRecs().forEach(r=>{const t=_fold(r.networkPath||r.introPath||'').split(/[^a-z]+/).filter(x=>x.length>=3);if(!t.length)return;const e={r,set:new Set(t)};e.set.forEach(k=>(_introByTok.get(k)||_introByTok.set(k,[]).get(k)).push(e))});
  return _introByTok;
}
export function introducedBy(p){
  if(!p||p.kind!=='person')return [];
  const toks=_fold(p.name).replace(/^(dr|prof)\.?\s+/g,'').split(/[^a-z]+/).filter(t=>t.length>=3);if(toks.length<2)return [];
  const hits=(introIndex().get(toks[toks.length-1])||[]).filter(e=>e.r!==p&&toks.every(k=>e.set.has(k))).map(e=>e.r);
  return hits.filter(r=>!(r.kind==='person'&&r.orgId&&hits.some(o=>o.id===r.orgId)));
}
export function touchList(r){return Object.values(r.touches||{}).sort((a,b)=>(b.date||'').localeCompare(a.date||''))}
export function isSysNote(t){return !!(t&&t.src==='Note'&&/^✔/.test(t.subject||''))}
export function orgTouches(o){
  // own touches plus the touches of every linked person, de-duplicated, newest first
  const seen=new Set();const out=[];
  const add=t=>{if(isSysNote(t))return;const k=(t.date||'')+'|'+(t.subject||'');if(seen.has(k))return;seen.add(k);out.push(t)};
  touchList(o).forEach(add);
  if(o.kind!=='person')orgPeople(o).forEach(p=>touchList(p).forEach(add));
  return out.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
// Render-scoped cache. Only active inside withRenderCache(), so code that changes a record and reads it
// back outside a render never sees a stale value.
let _rc=null;
export function withRenderCache(fn){const outer=_rc;if(!outer)_rc={last:new Map(),people:null};try{return fn()}finally{if(!outer)_rc=null}}
function lastTouchRaw(r){const t=(r.kind==='person'?touchList(r).filter(x=>!isSysNote(x)):orgTouches(r)).find(x=>!isNoticeMail(x));return t?t.date:null}
export function lastTouch(r){if(!_rc||!r)return lastTouchRaw(r);if(!_rc.last.has(r))_rc.last.set(r,lastTouchRaw(r));return _rc.last.get(r)}
// A Granola or calendar touch is a call or an in-person meeting. t.mode ('call'|'meeting') from a patch wins;
// otherwise in-person words decide (06.11.2026: a coffee in person was logged as a call).
const INPERSON_SUBJ=/(kaffee|coffee|lunch|mittag|abendessen|dinner|fr[üu]hst[üu]ck|breakfast|vor ort|besuch|visit|treffen|in person|pers[öo]nlich|messe)/i;
const INPERSON_NOTE=/(vor ort|in person|pers[öo]nlich getroffen|beim kaffee|beim mittagessen|in seinem b[üu]ro|in ihrem b[üu]ro)/i;
export function meetMode(t){
  if(!t)return '';if(t.mode==='meeting'||t.mode==='call')return t.mode;
  if(t.src==='Call')return 'call';if(t.src!=='Granola'&&t.src!=='Meeting')return '';
  return INPERSON_SUBJ.test(t.subject||'')||INPERSON_NOTE.test((t.prev||'')+' '+(t.note||''))?'meeting':'call';
}
// One conversation logged twice (Granola Drive note and the run's Meeting touch, same day) shows once:
// the entry with the summary stays, it takes the other's link, and in person wins over call.
// Unfolded touches come back as the stored objects; a folded one is a copy whose _orig is the stored touch kept.
export function foldConv(ts){
  const out=[],at={};
  ts.forEach(t=>{
    if(!meetMode(t)){out.push(t);return}
    const d=String(t.date||'').slice(0,10);
    if(!(d in at)){at[d]=out.length;out.push(t);return}
    const o=out[at[d]],oo=o._orig||o;
    const keep=(t.prev||t.note||'').length>(o.prev||o.note||'').length?t:oo;
    const mode=(meetMode(o)==='meeting'||meetMode(t)==='meeting')?'meeting':'call';
    out[at[d]]=Object.assign({},keep,{mode:mode,link:keep.link||o.link||t.link,_orig:keep});
  });
  return out;
}
export function tType(t){if(t.src==='Granola'||t.src==='Meeting')return meetMode(t)==='call'?'Call':'Meeting';if(t.src==='Call')return 'Call';if(t.src==='Kinetix'||t.src==='Gmail')return 'Email';if(t.src==='Note'||t.src==='Letter'||t.src==='LinkedIn')return t.src;return 'Email'}
export function lastOfType(r,ty){const t=touchList(r).find(x=>tType(x)===ty);return t?t.date:null}
export function isStale(c){const th=STALE_DAYS[c.stage];if(th==null)return false;const lt=lastTouch(c);return daysAgo(lt||(c.stageLog?.slice(-1)[0]?.date)||null)>th}
export function stageDate(c){return c.stageLog?.slice(-1)[0]?.date||null}
function orgPeopleRaw(o){const on=normName(o.firm||o.name||'');return liveOnly(S.people||[]).filter(p=>p.orgId===o.id||(!p.orgId&&on&&normName(p.firm||'')===on))}
function peopleIndex(){
  // people grouped by the org they hang off (orgId, else normalised firm name), keeping list order
  const byOrg=new Map(),byFirm=new Map();
  liveOnly(S.people||[]).forEach((p,i)=>{const e=[i,p];if(p.orgId){(byOrg.get(p.orgId)||byOrg.set(p.orgId,[]).get(p.orgId)).push(e)}else{const f=normName(p.firm||'');if(f)(byFirm.get(f)||byFirm.set(f,[]).get(f)).push(e)}});
  return {byOrg,byFirm};
}
export function orgPeople(o){
  if(!_rc)return orgPeopleRaw(o);
  if(!_rc.people)_rc.people=peopleIndex();
  const on=normName(o.firm||o.name||'');
  const a=_rc.people.byOrg.get(o.id)||[],b=on?(_rc.people.byFirm.get(on)||[]):[];
  return (b.length?a.concat(b).sort((x,y)=>x[0]-y[0]):a).map(e=>e[1]);
}
// A touch removed by hand stays out: no sync or patch can bring the same key back.
export function touchTomb(key){return String(key).replace(/\./g,'_')}
export function addTouch(rec,key,t){if((S.removedTouches||{})[touchTomb(key)])return;rec.touches=rec.touches||{};if(!rec.touches[key])rec.touches[key]=t}

export function dismissSugg(k){
  S.dismissed[k]=today();
  save();renderAll();toast('30 Tage verschoben');
}
export function isDismissed(k){if(S.snoozeUntil&&S.snoozeUntil[k]&&S.snoozeUntil[k]>today())return true;return !!(S.dismissed&&S.dismissed[k]&&daysAgo(S.dismissed[k])<30)}

// ═══════════════════════════════════════════════════════════════
// RENDER: PIPELINE
// ═══════════════════════════════════════════════════════════════
export function newCompany(){return {id:uid(),kind:'target',name:'',geo:'DE',revenue:null,ebitda:null,ebit:null,gm:null,stage:'Identified',channel:'',deadReason:'',revisitDate:'',stageLog:[{stage:'Identified',date:today()}],fav:false,lists:[],touches:{},nextDate:'',nextAction:'',priority:'',links:[],description:'',ownership:'',flag:'',location:''}}
export function newAdvisor(){return {id:uid(),kind:'advisor',firm:'',contact:'',email:'',domain:'',category:'M&A sourcing intermediary',geo:'',market:'',status:'Active',ptype:'',introPath:'',notes:'',detail:'',cadence:30,fav:false,lists:[],touches:{},nextDate:'',nextAction:'',priority:'',links:[]}}
export function newPerson(){return {id:uid(),kind:'person',name:'',title:'',firm:'',orgId:'',email:'',phone:'',mobile:'',linkedin:'',city:'',market:'',ptype:'',angle:'',networkPath:'',fav:false,lists:[],touches:{},nextDate:'',nextAction:'',priority:''}}
export function cadenceOf(c){
  if(!c||!c.letterSent)return null;
  const sent=c.letterSent.slice(0,10),done=c.cadDone||{};
  const ts=touchList(c).filter(t=>!isSysNote(t)&&(t.date||'').slice(0,10)>sent);
  const replied=ts.some(t=>t.dir==='in'&&tType(t)!=='Note')||['Replied','Meeting','NDA','LOI','Diligence','Closed','Dead'].includes(c.stage);
  // On hold is not a reply (Leif 16.11.2026): the cadence pauses, its due dates stay visible, nothing comes due
  const paused=!replied&&c.stage==='On hold';
  // a step is done by a click (cadDone) or by a matching touch after the previous step; the next step counts from that day
  const first=(f,from)=>{const t=ts.filter(t=>(t.date||'').slice(0,10)>=from&&f(t)).map(t=>(t.date||'').slice(0,10)).sort()[0];return t||''};
  const match={email:t=>t.dir==='out'&&tType(t)==='Email',call:t=>tType(t)==='Call',m6:t=>t.dir==='out'&&tType(t)==='Email',l12:t=>tType(t)==='Letter'&&daysBetween(sent,t.date)>330};
  let base=sent;const steps=CAD_STEPS.map((s,i)=>{const due=addDays(s.abs?sent:base,s.d);const from=i===0?sent:(s.k==='m6'?addDays(base,90):base);
    const doneOn=(typeof done[s.k]==='string'&&done[s.k])||(done[s.k]?due:'')||first(match[s.k],from);base=doneOn||due;
    return {k:s.k,label:s.label,due,done:!!doneOn}});
  // a partner letter (e.g. via a sourcing partner) is followed up by the partner: no follow-up steps in the CRM (Leif 27.10.2026).
  // The same once Leif has handed an own-letter target to a partner, by Via or a recorded share (Leif 16.12.2026, Schwer
  // Fittings: given to FalkenSteg, the follow-up email still came due); a partner who brought the deal in does not count.
  const pl=c.channel==='Partner letter';
  const sh=(c.sharedWith||[]).map(e=>findRec(e.recId)).find(Boolean);
  const viaOut=!!c.channelVia&&c.channelDir!=='in'&&!/^(trade fair|messe)/i.test(c.channel||'');
  const partner=pl||viaOut||!!sh;
  const next=(replied||partner||paused)?null:steps.find(s=>!s.done)||null;
  return {sent,via:partner?(c.channelVia||(sh?dispName(sh):'')):'',partner,handed:partner&&!pl,replied,paused,steps,next};
}
export function cadDue(c){const cd=cadenceOf(c);return !!(cd&&cd.next&&cd.next.due<=today())}
// A target whose letter went out on or after the date of its next step: the letter was that step and the
// cadence takes over (follow-up email after 10 days, call 14 days later). Covers letters recorded by the morning run.
export function letterDoneStep(r){return !!(r&&r.kind==='target'&&r.letterSent&&r.nextDate&&r.nextDate<=r.letterSent)}
// the date that is actually due: the next step, or the cadence step when the letter replaced it
export function effDue(r){if(!r)return '';if(!letterDoneStep(r))return r.nextDate||'';const cd=cadenceOf(r);return cd&&cd.next?cd.next.due:''}
export function isDue(c){const t=today();return !!(c.nextDate&&c.nextDate<=t&&!letterDoneStep(c))||cadDue(c)}
export // Hide lasts until real activity: a mail, call, meeting or letter. Notes (imports, system notes) do not end it (Leif 10.11.2026).
function isIgnoredRec(r){if(!r||!r.ignored)return false;if(r.nextSet&&r.nextSet>r.ignored)return false;const lt=touchList(r).find(t=>t.src!=='Note');return !(lt&&(lt.date||'').slice(0,10)>r.ignored)}
// A partner letter that has drawn no answer yet: the partner follows up, nothing is due from Leif (Leif 10.11.2026).
// A mail draft waiting in Outlook, read from the next step the morning run writes ("... liegt in Drafts"). Returns the recipient text or '' (Leif 10.11.2026).
export function draftTo(r){const a=(r&&r.nextAction)||'';if(!/\bDrafts?\b|Entwurf liegt/i.test(a))return null;const m=a.match(/Mail an (.+?)(?= zur | zum | liegt|\s*\(|:|,)/);return m?m[1].trim():''}
export function draftChip(r){const t=draftTo(r);if(t===null)return '';return '<span class="chch" style="background:#2E3C65;color:#fff" title="Draft waiting in Outlook Drafts">Draft ready'+(t?' &rarr; '+t.replace(/[<>&"]/g,''):'')+'</span> '}
export function partnerQuiet(c){return !!(c&&c.channel==='Partner letter'&&c.stage==='Contacted')}
// Dead (Leif 01.11.2026): for good, unlike Hide. A person hangs off their organisation: Dead there counts for them too.
export function isDeadSelf(r){return !!(r&&(r.stage==='Dead'||r.status==='Dead'))}
export function isDeadRec(r){if(isDeadSelf(r))return true;if(!r||r.kind!=='person'||!r.orgId)return false;return isDeadSelf(findRec(r.orgId))}
// The newest inbound mail on a Dead record that came after it went Dead and that Leif has not seen off with Ok.
// Records set Dead by a patch carry only a date, so a mail of that same day does not count. Older mail is not new.
const DEAD_MAIL_AFTER='2026-10-31';
export function deadMail(r){
  if(!isDeadSelf(r))return null;
  const log=[...(r.stageLog||[])].reverse().find(l=>l.stage==='Dead');
  const since=[r.deadAt||(log&&log.date)||(S.threadsDone||{})[r.id]||'',r.deadSeen||'',DEAD_MAIL_AFTER].sort().pop();
  return orgTouches(r).find(t=>t.dir==='in'&&tType(t)==='Email'&&(t.date||'').slice(0,since.length)>since)||null;
}

export const GRP_DEF=[
  {k:'Targets',t:'Targets',s:'Target',c:'#2E3C65'},
  {k:'Berater',t:'Advisers',s:'Adviser',c:'#2E7D32'},
  {k:'Finanzierung',t:'Financing',s:'Financing',c:'#C6943E'},
  {k:'Admin',t:'Admin & DD',s:'Admin & DD',c:'#595959'},
  {k:'Netzwerk',t:'Network',s:'Network',c:'#7030A0'},
  {k:'Sonstige',t:'Other',s:'Other',c:'#8C97B8'}
];
export function grpOf(r){
  if(!r)return 'Sonstige';
  if(r.kind==='target')return 'Targets';
  const s=((r.category||'')+' '+(r.ptype||'')).toLowerCase();
  if(/financ|investor|family office|equity|mezzanine|bank|sparkasse|debt|credit/.test(s))return 'Finanzierung';
  if(/m&a|intermedia|advis|compounder|broker|search/.test(s)&&!/dd /.test(s))return 'Berater';
  if(/^dd|dd advis|dd advi|legal|lawyer|accountant|tax|admin|infrastructure|notar|steuer/.test(s))return 'Admin';
  if(/chamber|association|network|event|operator|peer|industry|personal|target con|target contact|verband/.test(s))return 'Netzwerk';
  if(r.kind==='person'&&r.orgId){const o=findRec(r.orgId);if(o&&o!==r)return grpOf(o)}
  return 'Sonstige';
}
export function grpCol(r){const g=GRP_DEF.find(x=>x.k===grpOf(r));return g?g.c:'#8C97B8'}
export let _umlMap=null;
export function foldUml(w){return w.replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/Ä/g,'Ae').replace(/Ö/g,'Oe').replace(/Ü/g,'Ue').replace(/ß/g,'ss')}
export function umlMap(){
  if(_umlMap)return _umlMap;
  const out=[],seen=new Set();
  allRecs().forEach(r=>[r.contact,r.name,r.firm].forEach(v=>{
    if(!v||!/[äöüÄÖÜß]/.test(v))return;
    String(v).split(/[\s,\/()]+/).forEach(w=>{
      if(!/[äöüÄÖÜß]/.test(w)||w.length<4)return;
      const f=foldUml(w);
      if(f===w||seen.has(f))return;
      seen.add(f);out.push([f,w]);
    });
  }));
  out.sort((a,b)=>b[0].length-a[0].length);
  _umlMap=out;return out;
}
const _umlDone=new Map();
export function fixUml(s){if(!s)return s;s=String(s);let t=_umlDone.get(s);if(t!==undefined)return t;t=s;umlMap().forEach(p=>{if(t.indexOf(p[0])>=0)t=t.split(p[0]).join(p[1])});if(_umlDone.size>20000)_umlDone.clear();_umlDone.set(s,t);return t}
export function splitPhones(r){ // 22.10.2026 (Leif): one number per field. 'Festnetz / M Mobil' wird in phone und mobile getrennt.
  if(!r||!r.phone)return;const m=String(r.phone).match(/^(.+?)\s+[\/;|]\s+(?:M(?:obil|obile)?[.:]?\s*)?(\+?\d[\d\s\-()]+)$/i);
  const dg=x=>(x.match(/\d/g)||[]).length;
  if(m&&dg(m[1])>=7&&dg(m[2])>=7){r.phone=m[1].trim();if(!r.mobile)r.mobile=m[2].trim();}
}
// The organisation's own domain: website field first, else the domain of its general email (never a freemail one).
export function orgDomain(o){if(!o)return '';const d=normDomain(o.domain||o.website);if(d)return d;const e=normDomain((o.email||'').includes('@')?o.email:'');return e&&!FREEMAIL.has(e)?e:''}
// Live organisation that owns a domain. viaPeople also counts the mail domains of its linked people (Inbox).
export function orgByDomain(dom,o){dom=normDomain(dom);if(!dom||FREEMAIL.has(dom))return null;o=o||{};
  const orgs=[...(S.companies||[]),...(S.advisors||[])].filter(x=>!x.archived&&!x.mergedInto&&x.id!==o.except);
  const hit=orgs.find(x=>orgDomain(x)===dom);if(hit||!o.viaPeople)return hit||null;
  const p=(S.people||[]).find(p=>!p.archived&&p.orgId&&normDomain((p.email||'').includes('@')?p.email:'')===dom);
  return p?orgs.find(x=>x.id===p.orgId)||null:null}
// One answer to "whose address is this": every address field of a live person (email, email2, emails; several in one field).
export function personAddrs(p){return [p.email,p.email2,...(p.emails||[])].flatMap(x=>String(x||'').toLowerCase().split(/[;,\s]+/)).filter(x=>x.includes('@'))}
export function personByAddress(a){a=String(a||'').toLowerCase().trim();if(!a||!a.includes('@'))return null;return (S.people||[]).find(p=>!p.deleted&&!p.archived&&!p.mergedInto&&personAddrs(p).includes(a))||null}
// Who wrote or was written to, always as a name (Leif 30.12.2026: one line showed the address, the next the name): a known
// address becomes its person, "first.last@" is read as a name, anything else stays as it is.
export function whoName(w){
  const cap=x=>x.length===1?x.toUpperCase()+'.':x.split('-').map(y=>y.charAt(0).toUpperCase()+y.slice(1)).join('-');
  return [...new Set(String(w||'').split(/\s*[;,]\s*/).filter(Boolean).map(part=>{
    const m=part.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);if(!m)return part.trim();
    const p=personByAddress(m[0]);if(p&&p.name)return p.name;
    const own=part.replace(m[0],'').replace(/[<>()"']/g,'').trim();if(own)return own;
    const l=m[0].split('@')[0].toLowerCase();
    return /^[a-zäöüß-]+\.[a-zäöüß-]{2,}$/.test(l)?l.split('.').map(cap).join(' '):m[0].toLowerCase();
  }))].join(', ');
}
// The organisation a person belongs to: linked record, else a record whose name matches the firm text, else null.
export function personOrg(p){
  if(p.orgId){const o=findRec(p.orgId);if(o)return o}
  const fn=normName(p.firm||'');if(!fn)return null;
  return allOrgs().find(o=>normName(o.firm||o.name||'')===fn)||null;
}
