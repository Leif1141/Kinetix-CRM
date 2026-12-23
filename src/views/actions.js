import {openDialog, confirmDialog} from './dialog.js';
import {CAD_LABEL, DEADREASONS} from '../constants.js';
import {S, deadMail, dismissSugg, dispName, findRec, fixUml, isDeadSelf, orgPeople} from '../state.js';
import {addDays, fmtDe, toast, today, uid} from '../util.js';
import {renderAll} from '../main.js';
import {save} from '../store/firebase.js';
import {suggestionsRaw} from './home.js';
import {THREADS_LIVE} from './threads.js';


// ═══════════════════════════════════════════════════════════════
// RENDER: FOLLOW-UPS
// ═══════════════════════════════════════════════════════════════
export function logDone(r,what){
  if(!what)return;
  r.touches=r.touches||{};
  r.touches['done_'+uid()]={date:today()+'T12:00:00Z',dir:'out',src:'Note',subject:'\u2714 '+what,who:'',note:'Marked done '+today()};
  r.actionLog=r.actionLog||[];
  r.actionLog.push({done:today(),due:r.nextDate||'',set:r.nextSet||'',what:what});
}
// A target whose name went to a partner (adviser or partner letter) never ends without a step: when Leif ticks off
// a one-off step (e.g. a fair visit), the partner check-in comes back, 3 months after the name went out (Leif 23.11.2026, Barthel).
const PARTNER_CH=['M&A house / advisor','Partner letter'];
export function partnerFallback(r){
  if(!r||r.kind!=='target'||r.nextDate||!r.channelVia||!PARTNER_CH.includes(r.channel)||!['Identified','Contacted'].includes(r.stage))return;
  const since=((r.stageLog||[]).filter(l=>l.stage==='Contacted').map(l=>l.date).sort().pop())||today();
  let due=addDays(since,91);if(due<=today())due=addDays(today(),91);
  r.nextAction='Beim Partner ('+r.channelVia+') nachfragen, ob es zu '+dispName(r)+' etwas Neues gibt';r.nextDate=due;r.nextSet=today();
}
export function completeAction(id,ev){
  if(ev)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  // the same step copied onto a person of this organisation goes with it (Leif 28.11.2026, Rogalla)
  if(r.kind!=='person'){const a=String(r.nextAction||'').toLowerCase();orgPeople(r).forEach(p=>{const b=String(p.nextAction||'').trim();if(p.nextDate&&b&&a.includes(b.slice(0,40).toLowerCase())){p.nextDate='';p.nextAction='';p.nextSet=''}})}
  logDone(r,r.nextAction);
  r.nextDate='';r.nextAction='';r.nextSet='';
  partnerFallback(r);
  if(S.dismissed)delete S.dismissed['due_'+r.id];
  save();renderAll();toast('Logged as done');
  if(!r.nextDate&&!isDeadSelf(r))askNext(r);
}
// Done leaves no gap: the next step is asked for at once, ten days ahead by default; closing the box means nothing follows.
async function askNext(r){
  const v=await openDialog({title:'Done. What comes next?',text:dispName(r)+': leave empty if nothing follows.',fields:[{key:'a',label:'Next step',type:'textarea',value:''},{key:'d',label:'Due',type:'date',value:addDays(today(),10)}],ok:'Set'});
  if(!v||!String(v.a||'').trim()||r.nextDate)return;
  r.nextAction=v.a.trim();r.nextDate=/^\d{4}-\d{2}-\d{2}$/.test((v.d||'').trim())?v.d.trim():addDays(today(),10);r.nextSet=today();
  save();renderAll();
}
export async function quickSetAction(id,ev){
  if(ev)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  const def=addDays(today(),7);
  const v=await openDialog({title:'Next action',text:dispName(r),fields:[{key:'a',label:'Next action',type:'textarea',value:r.nextAction||'',required:true},{key:'d',label:'Due',type:'date',value:r.nextDate||def}],ok:'Set'});
  if(!v)return;
  r.nextAction=v.a.trim();
  r.nextDate=/^\d{4}-\d{2}-\d{2}$/.test((v.d||'').trim())?v.d.trim():def;
  r.nextSet=today();
  save();renderAll();
}
// Note for the next run (Leif 11.11.2026): Leif writes what he did in his own words ("Mail an Haag heute
// geschickt"); the daily run reads open notes from the backup, works them in (touch, stage, next action,
// cadence) and closes each with the op noteDone. The note itself is never changed or deleted by a run.
export async function noteForRun(id,ev){
  if(ev)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  const v=await openDialog({title:'Note for the next run',text:dispName(r)+': what did you do or decide? The next run reads it and updates the record.',fields:[{key:'t',label:'Note',type:'textarea',value:'',required:true}],ok:'Save'});
  if(!v||!v.t.trim())return;
  r.runNotes=(r.runNotes||[]).concat([{date:today(),at:new Date().toISOString(),text:v.t.trim()}]);
  save();renderAll();toast('Saved for the next run');
}
export function openRunNotes(r){return (r&&r.runNotes||[]).filter(n=>!n.done)}
export function snoozeAction(id,ev,days){
  if(ev)ev.stopPropagation();
  const r=findRec(id);if(!r)return;days=days||7;
  const d=new Date((r.nextDate&&r.nextDate>=today())?r.nextDate:today());d.setDate(d.getDate()+days);
  r.nextDate=d.toISOString().slice(0,10);
  save();renderAll();toast('Pushed to '+r.nextDate);
}
export function ignoreRec(id,ev){if(ev)ev.stopPropagation();const r=findRec(id);if(!r)return;r.ignored=today();save();renderAll();toast('Hidden until the next activity')}
export function unignoreRec(id,ev){if(ev)ev.stopPropagation();const r=findRec(id);if(!r)return;delete r.ignored;save();renderAll()}
// Open Items keeps its state under the thread id, which can differ from the record id (alias).
function threadIdOf(r){const t=THREADS_LIVE().find(x=>x.id===r.id||(x.alias||[]).includes(r.id));return t?t.id:r.id}
// Dead: one save, so one Undo takes back the record, its people and its Open Items state together.
export async function markDead(id,ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  // advisers, partners and people are never Dead, only On hold (Leif 15.11.2026)
  if(r.kind!=='target')return markHold(id);
  const fields=[{key:'why',label:'Reason (optional)',type:'text'}];
  if(r.kind==='target')fields.push({key:'cat',label:'Dead category',type:'select',options:[{value:'',label:'(not set)'}].concat(DEADREASONS),value:r.deadCat||''});
  const v=await openDialog({title:'Mark '+fixUml(dispName(r))+' as dead',fields,ok:'Mark dead'});
  if(!v)return;
  const clear=x=>{x.nextAction='';x.nextDate='';x.nextSet=''};
  if(r.kind==='target'){r.stage='Dead';r.stageLog=r.stageLog||[];r.stageLog.push({stage:'Dead',date:today()});if(v.cat)r.deadCat=v.cat;else delete r.deadCat}
  else r.status='Dead';
  const why=(v.why||'').trim(),day=today().split('-').reverse().join('.');
  r.deadReason='Leif '+day+(why?': '+why:'');
  r.deadAt=new Date().toISOString();delete r.deadSeen;delete r.ignored;
  if(r.revisitDate)r.revisitDate='';
  clear(r);
  if(r.kind!=='person')orgPeople(r).forEach(clear);
  const tid=threadIdOf(r);
  S.threadsState=S.threadsState||{};S.threadsDone=S.threadsDone||{};
  S.threadsState[tid]=Object.assign({},S.threadsState[tid],{v:'DEAD'});S.threadsDone[tid]=today();
  save();renderAll();toast(fixUml(dispName(r))+' is dead');
}
// On hold for an adviser, partner or person: next step cleared, a revisit date brings it back to Today.
export async function markHold(id,ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  const v=await openDialog({title:'Put '+fixUml(dispName(r))+' on hold',fields:[{key:'why',label:'Reason (optional)',type:'text'},{key:'rev',label:'Revisit on',type:'date',value:addDays(today(),182)}],ok:'On hold'});
  if(!v)return;
  const why=(v.why||'').trim(),day=today().split('-').reverse().join('.');
  r.status='On hold';r.holdReason='Leif '+day+(why?': '+why:'');
  if(v.rev)r.revisitDate=v.rev;
  r.nextAction='';r.nextDate='';r.nextSet='';delete r.ignored;
  save();renderAll();toast(fixUml(dispName(r))+' is on hold');
}
// Back to the previous stage, an adviser to In dialogue. A person has no status of their own.
export function reviveRec(id,ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  const r=findRec(id);if(!r)return;
  if(r.kind==='target'){const prev=[...(r.stageLog||[])].reverse().find(l=>l.stage!=='Dead');r.stage=prev?prev.stage:'Identified';r.stageLog=r.stageLog||[];r.stageLog.push({stage:r.stage,date:today()})}
  else if(r.kind==='advisor')r.status='In dialogue';
  else delete r.status;
  delete r.deadCat;delete r.holdReason;delete r.deadReason;delete r.deadAt;delete r.deadSeen;
  const tid=threadIdOf(r);
  if(S.threadsState&&S.threadsState[tid])delete S.threadsState[tid].v;
  if(S.threadsDone)delete S.threadsDone[tid];
  save();renderAll();toast(fixUml(dispName(r))+' is back');
}
// Ok on the Today line: this mail is seen, the next new one shows again.
export function deadMailOk(id,ev){
  if(ev&&ev.stopPropagation)ev.stopPropagation();
  const r=findRec(id),t=r&&deadMail(r);if(!t)return;
  r.deadSeen=t.date;save();renderAll();
}
export function sugKeysOf(id){const r=findRec(id);return r?suggestionsRaw(r).map(s=>s.key):[]}
export function sugAct(kind,id,key,ev){if(ev)ev.stopPropagation();const r=findRec(id);if(!r)return;
  if(kind==='done'){
    if(key.startsWith('cdz_')){const step=key.split('_').pop();r.cadDone=r.cadDone||{};r.cadDone[step]=today();logDone(r,'Cadence: '+(CAD_LABEL[step]||step));save();renderAll();toast('Cadence step done');return}
    if(r.nextAction){completeAction(id);return}
    S.dismissed=S.dismissed||{};sugKeysOf(id).forEach(k=>S.dismissed[k]=today());save();renderAll();toast('Done');return}
  if(kind==='ignore'){ignoreRec(id);return}
  const days=kind==='1m'?30:kind==='2w'?14:7;
  if(r.nextDate&&r.nextDate<=addDays(today(),days)){const d=new Date((r.nextDate>=today())?r.nextDate:today());d.setDate(d.getDate()+days);r.nextDate=d.toISOString().slice(0,10)}
  S.snoozeUntil=S.snoozeUntil||{};const until=addDays(today(),days);sugKeysOf(id).forEach(k=>S.snoozeUntil[k]=until);
  save();renderAll();toast('Pushed to '+fmtDe(until));
}
export function actBtns(id,key){key=key||('due_'+id);return '<span style="white-space:nowrap"><button class="sm primary" data-click="sugAct|done|'+id+'|'+key+'|$e" title="Log as done">Done</button> <button class="sm" data-click="sugAct|2w|'+id+'|'+key+'|$e" title="Push by two weeks">+2w</button> <button class="sm" data-click="sugAct|ignore|'+id+'|'+key+'|$e" title="bis zur nächsten Aktivität">Hide</button> <button class="sm" data-click="markDead|'+id+'|$e">Dead</button></span>'}
export function snoozeSugg(k,ev){if(ev)ev.stopPropagation();dismissSugg(k)}
