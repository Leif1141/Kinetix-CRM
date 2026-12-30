import {MY_ADDR} from '../constants.js';
import {S, addTouch, allRecs, tType, touchList} from '../state.js';
import {cleanPrev, fmtD, foldSearch} from '../util.js';
import {isDismissedUnmatched} from '../views/inbox.js';
import {matchRecords} from './match.js';
import {save} from '../store/firebase.js';

export function migratePrevClean(){
  if(S.prevCleanV1)return;
  [...(S.companies||[]),...(S.advisors||[]),...(S.people||[])].forEach(r=>{
    Object.values(r.touches||{}).forEach(t=>{if(t.prev)t.prev=cleanPrev(t.prev)});
  });
  (S.unmatched||[]).forEach(u=>{if(u.prev)u.prev=cleanPrev(u.prev)});
  S.prevCleanV1=1;save();
}
// second pass (Leif 09.12.2026): image placeholders, banner lines and legal boilerplate leave the stored previews;
// the length a preview already has stays the limit, so full mail texts are not cut to 200 characters
export function migratePrevClean2(){
  if(S.prevCleanV2)return;
  const fix=t=>{if(t&&t.prev){const c=cleanPrev(t.prev,t.prev.length);if(c!==t.prev)t.prev=c}};
  [...(S.companies||[]),...(S.advisors||[]),...(S.people||[])].forEach(r=>Object.values(r.touches||{}).forEach(fix));
  (S.unmatched||[]).forEach(fix);
  S.prevCleanV2=1;save();
}
export function backfillPersonTouches(){
  const map={};
  (S.people||[]).forEach(p=>{const e=(p.email||'').toLowerCase();if(e){(map[e]=map[e]||[]).push(p)}});
  const nk=x=>String(x||'').toLowerCase().replace(/\b(dr|prof)\.?\s*/g,'').replace(/\s+/g,' ').trim(),byName={};
  (S.people||[]).forEach(p=>{const n=nk(p.name);if(!p.deleted&&p.orgId&&/\s/.test(n)){(byName[p.orgId+'|'+n]=byName[p.orgId+'|'+n]||[]).push(p)}});
  let n=0;
  [...(S.companies||[]),...(S.advisors||[])].forEach(o=>{
    Object.keys(o.touches||{}).forEach(k=>{
      const t=o.touches[k];
      (((t.who||'').toLowerCase().match(/[\w.+-]+@[\w.-]+/g))||[]).forEach(a=>{
        (map[a]||[]).forEach(p=>{if(!(p.touches||{})[k]){addTouch(p,k,t);n++}});
      });
      // a touch that names the person instead of the address belongs to that person too (Leif 07.12.2026, FSG Christian Schulz)
      const w=nk(t.who);if(w&&!/@/.test(w))(byName[o.id+'|'+w]||[]).forEach(p=>{if(!(p.touches||{})[k]){addTouch(p,k,t);n++}});
    });
  });
  return n;
}
export function isIgnoredAddr(a){
  a=(a||'').toLowerCase();if(!a)return false;
  if((S.ignoredSenders||{})[a.replace(/\./g,'_')])return true;
  const d=a.split('@')[1]||'';
  return !!(d&&(S.ignoredDomains||{})[d.replace(/\./g,'_')]);
}
export function retriageUnmatched(){
  let assigned=0,dropped=0;
  S.unmatched=(S.unmatched||[]).filter(u=>{
    if(allRecs().some(r=>r.touches&&r.touches[u.key])){dropped++;return false}
    if(isDismissedUnmatched(u.key)){dropped++;return false}
    const addrs=u.dir==='out'?(((u.who||'').toLowerCase().match(/[\w.+-]+@[\w.-]+/g))||[]):[((u.sender||'').toLowerCase())];
    const real=addrs.filter(a=>a&&a.includes('@')&&!MY_ADDR.some(m=>a.includes(m)));
    if(u.src!=='Granola'&&!real.length){dropped++;return false}
    if(real.length&&real.every(isIgnoredAddr)){dropped++;return false}
    let recs=[];
    real.forEach(a=>{matchRecords((u.subject||'')+' '+(u.who||''),a,true).forEach(x=>{if(!recs.includes(x))recs.push(x)})});
    if(recs.length){
      const t={date:u.date,dir:u.dir,subject:u.subject,link:u.link||'',src:u.src,who:u.who||u.sender,prev:u.prev||''};
      recs.forEach(r=>addTouch(r,u.key,t));assigned++;return false;
    }
    return true;
  });
  return {assigned,dropped};
}
export function reconcileDraftActions(){
  let n=0;
  allRecs().forEach(r=>{
    // A promise made on a call is never closed by itself, and only a mail counts as sent: the call's own
    // Meeting or Granola touch closed the promise it had created (30.10.2026).
    if(!r.nextAction||!/entwurf|draft/i.test(r.nextAction)||/(^|\|\s*)Promised\b/.test(r.nextAction))return;
    const lo=touchList(r).find(t=>t.dir==='out'&&t.src!=='Note'&&tType(t)==='Email');
    if(!lo)return;
    if(!r.nextSet)return; // only auto-complete actions with a known set-date
    const since=r.nextSet;
    if((lo.date||'').slice(0,10)>=since){
      addTouch(r,'auto_'+r.id+'_'+(lo.date||'').slice(0,10),{date:new Date().toISOString(),dir:'out',subject:'\u2714 Auto-completed: '+r.nextAction.slice(0,90)+' (email sent '+fmtD(lo.date)+')',src:'Note'});
      r.nextAction='';r.nextDate='';r.nextSet='';n++;
    }
  });
  // A mail to the adviser about a company is written on the adviser's record; the step on the company closes with it
  // (Leif 30.12.2026: "Entwurf liegt in Outlook" stood for weeks after the mail had gone out).
  (S.companies||[]).forEach(c=>{
    if(c.archived||!c.nextAction||!c.nextSet||!c.channelVia||!/entwurf|draft/i.test(c.nextAction)||/(^|\|\s*)Promised\b/.test(c.nextAction))return;
    const via=foldSearch(c.channelVia),adv=(S.advisors||[]).filter(a=>!a.archived&&!a.mergedInto&&foldSearch(a.firm||a.name||'').length>2&&via.includes(foldSearch(a.firm||a.name||'')));
    if(!adv.length)return;
    const ids=new Set(adv.map(a=>a.id)),key=foldSearch(c.name||'').split(' ').find(w=>w.length>2)||'';if(!key)return;
    const lo=adv.concat((S.people||[]).filter(p=>ids.has(p.orgId))).flatMap(r=>touchList(r)).filter(t=>t.dir==='out'&&t.src!=='Note'&&tType(t)==='Email'&&(t.date||'').slice(0,10)>=c.nextSet&&foldSearch(t.subject||'').split(' ').includes(key)).sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
    if(!lo)return;
    addTouch(c,'auto_'+c.id+'_'+(lo.date||'').slice(0,10),{date:new Date().toISOString(),dir:'out',subject:'\u2714 Auto-completed: '+c.nextAction.slice(0,90)+' (email sent '+fmtD(lo.date)+')',src:'Note'});
    c.nextAction='';c.nextDate='';c.nextSet='';n++;
  });
  return n;
}
