// ═══════════════════════════════════════════════════════════════
// REPLY OWED and WAITING ON THEM (Leif 04.11.2026). The old Open Items tab repeated Today: every record with a
// next action counted as "my move". What Today could not see were mail threads without a next step:
//  - reply owed: the last real exchange is a mail TO Leif and he has not answered (shown as rows on Today)
//  - waiting: the last real exchange is Leif's own mail or letter and nobody answered (the Waiting tab), and
//    every next step that is itself waiting: warte auf, nachfassen, cadence, beim Partner nachfragen. Those carry
//    a date, and until 22.11.2026 any date took the thread off the tab.
// A meeting or call after a mail counts as the answer. Done-notes (✔), notes, calendar acceptances,
// auto-replies and sign-up confirmations are not an exchange.
// ═══════════════════════════════════════════════════════════════
import {S, allOrgs, dispName, fixUml, isDeadRec, isIgnoredRec, orgPeople, rowLabel, tType, touchList} from '../state.js';
import {addDays, daysAgo, fmtDe, isNoticeMail, today} from '../util.js';

export const NOISE_RE=/^(zugesagt|angenommen|abgelehnt|mit vorbehalt|accepted|declined|tentative|automatische antwort|automatic reply|auto(matic)?[- ]?reply|abwesenheit|out of office|undeliverable|unzustellbar|mail delivery|delivery status)\b|newsletter|anmeldebestätigung|bestätigen sie ihre|confirm your (subscription|email)|registrierungsbestätigung|lesebestätigung|read receipt|ihre [\w-]*anmeldung|seminaranmeldung/i;
// a mailing is no exchange (29.12.2026: a Christmas newsletter stood as unanswered): recognised by its opening text,
// because the subject reads like a personal mail; an invitation can still need an answer and stays
const BULK_RE=/ausgabe (unseres|des) newsletters|(nachricht|e-?mail|newsletter)[^.]{0,30}nicht (richtig|korrekt) (dargestellt|angezeigt)|^\W*im browser\b|(im|in ihrem) browser (ansehen|öffnen|anzeigen|lesen)|view (this |it )?(e-?mail |message |newsletter )?(online|in (your |the |a )?(web ?)?browser)|newsletter (abbestellen|abmelden)|unsubscribe|(?:[\u00ad\u034f\u200b-\u200d\u2060\ufeff]\s*){6,}/i;
export const isBulkMail=t=>!!t&&t.dir==='in'&&BULK_RE.test(String(t.prev||''))&&!/einladung|invitation|reminder/i.test(String(t.subject||''));
export const REPLY_DAYS=60, WAIT_MIN=7, WAIT_MAX=60;

export function realTouch(t){
  if(!t||t.src==='Note'||isNoticeMail(t)||isBulkMail(t))return false;
  const ty=tType(t);if(ty==='Note'||ty==='LinkedIn')return false;
  const s=String(t.subject||'').replace(/^[^\wÄÖÜäöü]+/,'').replace(/^((re|aw|wg|fw|fwd)\s*:\s*)+/i,'').trim();
  return !NOISE_RE.test(s)&&!NOISE_RE.test(String(t.subject||''));
}
// the organisation with its people, or a person without an organisation
// a target on hold is parked until its revisit date (Leif 13.11.2026, Oelde): no reply owed, no waiting
export const parked=r=>isIgnoredRec(r)||(r.kind==='target'&&r.stage==='On hold');
export function liveUnits(){return allOrgs().concat((S.people||[]).filter(p=>!p.orgId)).filter(r=>!r.archived&&!r.mergedInto&&!isDeadRec(r))}
function units(){return liveUnits().filter(r=>!parked(r))}
export function lastReal(u){
  const seen=new Set();const ts=[];
  const add=(t,who)=>{const k=(t.date||'')+'|'+(t.subject||'');if(seen.has(k))return;seen.add(k);ts.push(Object.assign({},t,{_rec:who}))};
  touchList(u).forEach(t=>add(t,u));
  if(u.kind!=='person')orgPeople(u).forEach(p=>touchList(p).forEach(t=>add(t,p)));
  ts.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  return ts.find(realTouch)||null;
}
// a next step on the organisation or on one of its people already covers the thread
// "Kein offener Punkt" closes the thread only up to the day it was set (nextSet): a mail after it counts again
// Leif's own unanswered question is never closed by an undated "Kein offener Punkt" (Leif 14.12.2026, Concentro:
// the call request of 11.12. vanished from Waiting); it shows after WAIT_MIN days until a dated step exists
const asks=t=>!!t&&t.dir==='out'&&/\?/.test(String(t.prev||''));
const planOf=(r,d,t)=>{const a=(r.nextAction||'').trim();if(r.nextDate)return true;if(!a)return false;
  if(/^kein offener punkt/i.test(a)&&asks(t)&&!/ohne antwort|kein weiteres nachfassen/i.test(a))return false;
  return !/^kein offener punkt/i.test(a)||!r.nextSet||r.nextSet>=d};
function hasPlan(u,d,t){
  if(planOf(u,d,t))return true;
  return u.kind!=='person'&&orgPeople(u).some(p=>planOf(p,d,t));
}
// A thread can be split across records (Leif 12.11.2026, Projekt Horizon): the adviser's mail sits on the deal
// record, Leif's answer on the adviser. Records linked by channelVia (deal -> adviser, adviser -> its deals) count as
// one thread: a mail in the other direction on a linked record with the same subject (Re/AW stripped) after the
// date answers it.
export const nm=s=>String(s||'').toLowerCase().replace(/\s+/g,' ').trim();
const subj=s=>nm(String(s||'').replace(/^[^\wÄÖÜäöü]+/,'').replace(/^((re|aw|wg|fw|fwd)\s*:\s*)+/i,''));
function linked(u){
  if(u.kind==='person')return [];
  const own=nm(dispName(u)),via=nm(u.channelVia);
  return allOrgs().filter(r=>r!==u&&((via&&nm(dispName(r))===via)||(own&&nm(r.channelVia)===own)));
}
function answeredElsewhere(u,t,dir){
  const s=subj(t.subject);if(!s)return false;
  return linked(u).some(r=>[r].concat(orgPeople(r)).some(x=>touchList(x).some(o=>o.dir===dir&&tType(o)==='Email'&&(o.date||'')>(t.date||'')&&subj(o.subject)===s)));
}
// a ticked-off step "... liegt in Drafts: prüfen und senden" says the mail went out; the mail sync only sees it later
function sentByDone(u,t){
  return [u].concat(u.kind==='person'?[]:orgPeople(u)).some(x=>touchList(x).some(o=>/^✔.*in drafts/i.test(String(o.subject||''))&&(o.date||'').slice(0,10)>=(t.date||'').slice(0,10)));
}
function whoOf(t,u){
  const p=t._rec&&t._rec.kind==='person'?t._rec:null;
  return fixUml(p?dispName(p):(rowLabel(u).sub||String(t.who||'').replace(/<.*>/,'').trim()));
}
export function replyOwedItems(){
  const out=[];
  units().forEach(u=>{
    // a mail the daily run has read and found to need no answer (thanks, confirmation; Leif 28.11.2026, Board Advisors)
    const t=lastReal(u);if(!t||t.dir!=='in'||tType(t)!=='Email'||t.noReply)return;
    const d=(t.date||'').slice(0,10);if(!d||daysAgo(d)>REPLY_DAYS||hasPlan(u,d))return;
    if(answeredElsewhere(u,t,'out')||sentByDone(u,t))return;
    const key='reply_'+u.id+'_'+d;
    if(S.dismissed&&S.dismissed[key])return;
    if(S.snoozeUntil&&S.snoozeUntil[key]&&S.snoozeUntil[key]>today())return; // +2w on Today
    const who=whoOf(t,u);
    out.push({rec:u,kind:'reply',key,due:'',sort:'1'+d,
      text:(who?who+': ':'')+'"'+String(t.subject||'(no subject)').trim()+'" from '+fmtDe(d)+' is unanswered',link:t.link||''});
  });
  return out;
}
// older: the same threads past WAIT_MAX, listed folded at the foot of the tab instead of dropping out
export function waitingItems(older){
  const out=[];const snooze=S.snoozeUntil||{},t0=today();
  units().forEach(u=>{
    const t=lastReal(u);if(!t||t.dir!=='out')return;
    const ty=tType(t);if(ty!=='Email'&&ty!=='Letter')return;
    const d=(t.date||'').slice(0,10);const n=daysAgo(d);if(!d||n<WAIT_MIN||(older?n<=WAIT_MAX:n>WAIT_MAX)||hasPlan(u,d,t))return;
    if(answeredElsewhere(u,t,'in'))return;
    const key='wait_'+u.id+'_'+d;
    if(S.dismissed&&S.dismissed[key])return;
    if(snooze[key]&&snooze[key]>t0)return;
    out.push({rec:u,key,date:d,days:n,type:ty,subject:String(t.subject||'').trim(),who:whoOf(t,u),link:t.link||''});
  });
  return out.sort((a,b)=>a.date.localeCompare(b.date));
}
export function waitingCount(){return waitingItems().length}

// Follow up: puts the thread on Today now. +2w: back on this list in two weeks. Park: off the list until a new mail.
export async function waitAct(act,key,id){
  const {save}=await import('../store/firebase.js');const {renderAll}=await import('../main.js');const {toast}=await import('../util.js');
  if(act==='now'||act==='later')return (await import('./waitlist.js')).moveStep(act,key,{save,renderAll,toast});
  const i=waitingItems().concat(waitingItems(true)).find(x=>x.key===key);if(!i)return;
  if(act==='follow'){const r=i.rec;r.nextAction='Nachfassen: "'+i.subject+'" vom '+fmtDe(i.date)+' ist unbeantwortet'+(i.who?' ('+i.who+')':'');r.nextDate=today();r.nextSet=today();toast('On Today')}
  else if(act==='2w'){S.snoozeUntil=S.snoozeUntil||{};S.snoozeUntil[key]=addDays(today(),14);toast('Back on the list on '+fmtDe(addDays(today(),14)))}
  else {S.dismissed=S.dismissed||{};S.dismissed[key]=today();toast('Parked')}
  save();renderAll();
}
