import {openDialog, confirmDialog} from './views/dialog.js';
import {S, dispName, findRec, fixUml, isSysNote, liveOnly, touchList} from './state.js';
import {esc, fmtD, foldSearch, normName, toast, today} from './util.js';
import {openProfile, profRec, renderRecordPage} from './views/record.js';
import {save} from './store/firebase.js';
import {searchHay} from './views/search.js';



// NAME SHARING  -  which targets have I put in front of whom
// Avoids double-dipping: two advisors working the same name.
export function shareTokens(c){
  // distinctive tokens of a company name, legal forms stripped, umlaut-blind
  const base=foldSearch(normName(dispName(c)));
  const stop=new Set(['und','the','group','gruppe','deutschland','germany','technik','industrie','werke','sohn','sohne','co','gmbh','kg','ag','mbh','und','der','die','das','fur','for','von']);
  // distinctive words of 5+ letters, standing together as the name (Leif 28./29.11.2026, METZ CONNECT, KLEINER)
  const generic=new Set(['connect','systems','system','technology','technologies','solutions','engineering','international','holding','service','services','products','components','electronic','electronics','elektronik','maschinenbau','metall','kunststoff','kunststofftechnik','automation','energy','partner','partners','capital','management','consulting','industries','tools','werkzeug','antriebstechnik','verbindungstechnik','armaturen','pumpen','hydraulik','pneumatik','dichtungen','sensorik','messtechnik','steuerung','anlagenbau','handel','vertrieb','produktion','fertigung','robotik','geraete','gerate','service','form','werner']);
  const all=base.split(/[^a-z0-9]+/).filter(w=>w&&!stop.has(w)),long=all.filter(w=>w.length>=3&&!generic.has(w)&&!/^\d+$/.test(w));
  if(long.some(w=>w.length>=5))return long;
  const ph=all.filter(w=>w.length>=2);if(ph.length<2)return [];ph.phrase=true;return ph;
}
const LEGAL=new Set(['gmbh','ag','kg','se','ohg','mbh','co','kgaa','ug','gbr']);
const tokHit=(w,k)=>w===k||(k.length>=6&&w.length<=k.length+2&&w.startsWith(k));
// the name's words in a row; one word alone counts only capitalised or followed by its legal form
function nameAt(ow,tok){for(let i=0;i<ow.length;i++){if(!tok.every((k,j)=>ow[i+j]&&tokHit(ow[i+j].f,k)))continue;
  if(tok.length>1||(ow[i].u&&(tok[0].length>=5||LEGAL.has((ow[i+1]||{}).f))))return true}return false}
// a mail text cut into words, kept per text: the texts hardly change between two renders (Leif 29.12.2026, speed)
const _cut=new Map();
function cutText(raw){
  let c=_cut.get(raw);if(c)return c;
  c={ow:raw.split(/[^A-Za-zÄÖÜäöüß0-9]+/).filter(w=>w.length>1).map(w=>({f:foldSearch(w),u:/^[A-ZÄÖÜ]/.test(w)})),wl:foldSearch(raw).split(/[^a-z0-9]+/)};
  if(_cut.size>12000)_cut.clear();_cut.set(raw,c);return c;
}
export let _shareIdx=null;
export function invalidateShares(){_shareIdx=null}
export function shareIndex(){
  if(_shareIdx)return _shareIdx;
  const idx={};                       // companyId -> [{recId,date,subject,auto}]
  const cos=(S.companies||[]).map(c=>({c,tok:shareTokens(c)})).filter(x=>x.tok.length);
  // companies by the first word of their name: a text is compared only with the companies whose first word it holds
  const byTok=new Map();cos.forEach((x,i)=>{x.i=i;const k=x.tok[0];(byTok.get(k)||byTok.set(k,[]).get(k)).push(x)});
  // archived records are internal or parked; they are not a third party holding the name
  liveOnly([...(S.advisors||[]),...(S.people||[])]).forEach(r=>{
    touchList(r).filter(t=>!isSysNote(t)&&t.dir==='out').forEach(t=>{
      const raw=(t.subject||'')+' '+(t.prev||'')+' '+(t.note||'');
      if(!raw.trim())return;
      const {ow,wl}=cutText(raw),cand=new Set();
      // a first word of 6+ letters also matches with up to two letters more (tokHit)
      const look=w=>{for(let n=0;n<3;n++){const k=n?w.slice(0,-n):w;if(n&&k.length<6)break;const l=byTok.get(k);if(l)l.forEach(x=>cand.add(x))}};
      ow.forEach(w=>look(w.f));wl.forEach(look);
      cand.forEach(x=>{
        if(x.tok.phrase?!wl.some((w,i)=>x.tok.every((k,j)=>wl[i+j]===k)):!nameAt(ow,x.tok))return;
        (idx[x.c.id]=idx[x.c.id]||[]).push({recId:r.id,date:(t.date||'').slice(0,10),subject:t.subject||'',auto:true,link:t.link||''});
      });
    });
  });
  // the partner a target runs through (channelVia) holds the name (Leif 29.11.2026)
  const advs=liveOnly(S.advisors||[]).map(a=>({a,k:foldSearch(dispName(a)||'')})).filter(x=>x.k.length>=4);
  (S.companies||[]).forEach(c=>{const v=foldSearch(c.channelVia||'');if(!v)return;const m=advs.find(x=>v.startsWith(x.k)||v.includes(x.k));
    if(m)(idx[c.id]=idx[c.id]||[]).push({recId:m.a.id,date:((c.stageLog||[]).find(l=>l.stage==='Contacted')||{}).date||'',subject:(cameFrom(c)?'brought in by ':'runs via ')+c.channelVia,auto:false,cv:true,inb:cameFrom(c)})});
  // fold in anything recorded by hand on the company
  (S.companies||[]).forEach(c=>(c.sharedWith||[]).forEach(e=>{
    (idx[c.id]=idx[c.id]||[]).push({recId:e.recId,date:e.date||'',subject:e.note||'recorded by hand',auto:false});
  }));
  // one row per organisation, earliest date wins; its people in brackets (Leif 16.11.2026)
  const orgKey=id=>{const r=findRec(id);return r&&r.kind==='person'&&r.orgId&&findRec(r.orgId)?r.orgId:id};
  Object.keys(idx).forEach(k=>{
    const best={};
    idx[k].forEach(e=>{
      const key=orgKey(e.recId),b=best[key],via=(b&&b.via)||[];
      if(key!==e.recId&&!via.includes(e.recId))via.push(e.recId);
      const n=(!b||(e.date&&(!b.date||e.date<b.date)))?Object.assign({},e,{recId:key}):b;
      n.via=via;if(b&&b.link&&!n.link)n.link=b.link;if((b&&!b.auto)||!e.auto)n.auto=false;if((b&&b.cv)||e.cv)n.cv=true;n.inb=!!(((b&&b.inb)||e.inb)&&!((b&&!b.auto&&!b.cv)||(!e.auto&&!e.cv)));if(!e.auto&&e.subject&&n.auto===false&&n!==e&&!(b&&!b.auto))n.subject=e.subject;best[key]=n;
    });
    // a name only mentioned to a partner is not a hand-over (Leif 29.11.2026, Böhmer to Rettig): notShared on the target
    const no=new Set(((findRec(k)||{}).notShared||[]).map(e=>e.recId));
    idx[k]=Object.values(best).filter(e=>!((e.auto||e.cv)&&no.has(e.recId))).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  });
  _shareIdx=idx;return idx;
}
// a deal the partner brought in is not a name given to them (Leif 03.12.2026, Möhling)
export function cameFrom(c){
  if(!c||!c.channelVia)return false;if(c.channelDir)return c.channelDir==='in';
  if(c.channel==='Partner letter'||c.channel==='Trade fair')return false;
  const f=(c.stageLog||[]).slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''))[0];
  return /^proje[ck]t/i.test(c.name||'')||!!(f&&['Replied','Meeting','NDA','LOI','Diligence'].includes(f.stage))||/vorgestellt von|vorgeschlagen von|introduced by/i.test(String(c.notes||'').slice(0,300));
}
export function sharesFor(c){return shareIndex()[c.id]||[]}
// given = the partner it runs via, or recorded by Leif or a run; a plain mention in a mail is only 'mentioned' (Leif 29.11.2026)
export function givenFor(c){return sharesFor(c).filter(e=>!e.auto&&!e.inb)}
export function sharedByRec(r){
  const out=[];const idx=shareIndex();
  (S.companies||[]).forEach(c=>{const e=(idx[c.id]||[]).find(x=>x.recId===r.id||(x.via||[]).includes(r.id));if(e)out.push({c,e})});
  return out.sort((a,b)=>(b.e.date||'').localeCompare(a.e.date||''));
}
export function shareHtml(rec){
  if(rec.kind==='target'){
    const all=sharesFor(rec),sh=all.filter(e=>!e.auto&&!e.inb),ment=all.filter(e=>e.auto),inb=all.filter(e=>e.inb);
    if(!all.length)return '<div class="muted" style="font-size:11px">Not shared with anyone yet.</div>';
    const warn=sh.length>1?'<div style="font-size:11px;margin-bottom:4px"><b>'+sh.length+' parties have this name.</b> Check before you promise exclusivity.</div>':(sh.length?'':'<div class="muted" style="font-size:11px">'+(inb.length?'Not given to anyone else.':'Not given to anyone.')+'</div>');
    const row=e=>{
      const r=findRec(e.recId);
      return '<div style="font-size:11px;margin-bottom:2px">'+(e.date?'<span class="muted">'+fmtD(e.date)+'</span> ':'')+'<b style="cursor:pointer" data-click="openRec|'+e.recId+'|$e">'+esc(fixUml(r?dispName(r):e.recId))+'</b>'+((e.via||[]).length?' ('+e.via.map(id=>{const p=findRec(id);return p?esc(fixUml(dispName(p))):''}).filter(Boolean).join(', ')+')':'')+(e.auto?' <button class="sm" title="Only mentioned, not handed over" data-click="notGiven|'+rec.id+'|'+e.recId+'|$e">not given</button>':(e.inb?' <span class="chip">brought it to you</span>':e.cv?' <span class="chip">runs via</span>':' <span class="chip">given</span>'))+(e.subject?' <span class="muted">'+esc(fixUml(e.subject.slice(0,70)))+'</span>':'')+'</div>';
    };
    return inb.map(row).join('')+warn+sh.map(row).join('')+(ment.length?'<details style="margin-top:4px"><summary class="muted" style="font-size:11px;cursor:pointer">Mentioned in mails, not recorded as given ('+ment.length+')</summary>'+ment.map(row).join('')+'</details>':'');
  }
  const all=sharedByRec(rec).filter(x=>!x.e.auto),names=all.filter(x=>!x.e.inb),brought=all.filter(x=>x.e.inb);
  const line=x=>'<div style="font-size:11px;margin-bottom:2px">'+(x.e.date?'<span class="muted">'+fmtD(x.e.date)+'</span> ':'')+'<b style="cursor:pointer" data-click="openRec|'+x.c.id+'|$e">'+esc(fixUml(dispName(x.c)))+'</b> <span class="muted">'+esc(x.c.stage||'')+'</span></div>';
  const br=brought.length?'<div style="font-size:11px;margin-top:8px;font-weight:700">They brought you</div>'+brought.map(line).join(''):'';
  if(!names.length)return '<div class="muted" style="font-size:11px">You have not given them any names yet.</div>'+br;
  return names.map(x=>'<div style="font-size:11px;margin-bottom:2px">'+(x.e.date?'<span class="muted">'+fmtD(x.e.date)+'</span> ':'')+'<b style="cursor:pointer" data-click="openRec|'+x.c.id+'|$e">'+esc(fixUml(dispName(x.c)))+'</b> <span class="muted">'+esc(x.c.stage||'')+'</span>'+(givenFor(x.c).length>1?' <span class="chip" style="background:#C6943E;color:#fff">also with '+(givenFor(x.c).length-1)+'</span>':'')+'</div>').join('')+br;
}
export async function addShare(){
  const rec=profRec;if(!rec||rec.kind!=='target')return;
  const pool=[...(S.advisors||[]),...(S.people||[])];
  const v=await openDialog({title:'Shared with a partner',text:'Who did you give '+dispName(rec)+' to?',fields:[{key:'who',label:'Partner (name or part of it)',list:pool.map(dispName).filter(Boolean),required:true},{key:'date',label:'Date shared',type:'date',value:today()}],ok:'Record'});
  if(!v)return;
  const who=v.who.trim(),q=foldSearch(who);
  let hits=pool.filter(r=>foldSearch(dispName(r)||'')===q);if(!hits.length)hits=pool.filter(r=>searchHay(r).includes(q));
  if(!hits.length){toast('No match for "'+who+'"');return}
  let pick=hits[0];
  if(hits.length>1){const w=await openDialog({title:'Several matches',text:hits.length+' records match "'+who+'".',fields:[{key:'i',label:'Partner',type:'select',options:hits.slice(0,60).map((h,i)=>({value:String(i),label:dispName(h)+(h.kind==='person'&&h.firm?' ('+h.firm+')':'')}))}],ok:'Use'});if(!w)return;pick=hits[+w.i]}
  if(!pick)return;
  const d=/^\d{4}-\d{2}-\d{2}$/.test(v.date||'')?v.date:today();
  rec.sharedWith=rec.sharedWith||[];
  rec.sharedWith.push({recId:pick.id,date:d,note:'recorded by hand'});
  _shareIdx=null;save();renderRecordPage();
}

// Mark an automatically found hand-over as only mentioned (Leif 29.11.2026)
export function notGiven(cid,rid,ev){if(ev&&ev.stopPropagation)ev.stopPropagation();const c=findRec(cid);if(!c)return;
  c.notShared=(c.notShared||[]).filter(e=>e.recId!==rid).concat([{recId:rid,date:today(),note:'marked by hand'}]);_shareIdx=null;save();renderRecordPage();toast('Marked as not given')}

// Mails with the partner a target runs via that name it (or its code name) belong on the target page too
// (Leif 29.11.2026, Schmid & Wezel: Rettig's status mails of 16. to 28.11. sat only on Rettig).
export function partnerMails(c){
  const v=foldSearch(c&&c.channelVia||'');if(!v)return [];
  const m=liveOnly(S.advisors||[]).find(a=>{const k=foldSearch(dispName(a)||'');return k.length>=4&&(v.startsWith(k)||v.includes(k))});if(!m)return [];
  const tok=shareTokens(c);const short=tok.length?'':(foldSearch(normName(dispName(c)))||'').split(/[^a-z0-9]+/).find(w=>w.length>=3)||'';const txt=[c.notes,c.lastSummary,c.nextAction].concat(touchList(c).map(t=>t.subject||'')).join(' ');
  const codes=[...new Set((txt.match(/Projekt\s+([A-ZÄÖÜ][a-zäöüß]{3,})/g)||[]).map(x=>foldSearch(x.split(/\s+/)[1])))];
  const own=new Set(touchList(c).map(t=>(t.date||'').slice(0,10)+'|'+(t.subject||'')));
  const seen=new Set(own),out=[];[m].concat((S.people||[]).filter(p=>p.orgId===m.id)).forEach(r=>touchList(r).forEach(t=>{
    const key=(t.date||'').slice(0,10)+'|'+(t.subject||'');if(isSysNote(t)||seen.has(key))return;
    const raw=(t.subject||'')+' '+(t.prev||'')+' '+(t.note||'');const hay=foldSearch(raw);
    const ow=raw.split(/[^A-Za-zÄÖÜäöüß0-9]+/).filter(w=>w.length>1).map(w=>({f:foldSearch(w),u:/^[A-ZÄÖÜ]/.test(w)}));
    const wl=hay.split(/[^a-z0-9]+/);
    const hit=(tok.length&&(tok.phrase?wl.some((w,i)=>tok.every((k,j)=>wl[i+j]===k)):nameAt(ow,tok)))||(short&&ow.some(w=>w.u&&w.f===short))||codes.some(k=>wl.includes(k));
    if(hit){seen.add(key);out.push(Object.assign({},t,{_rec:r}))}}));
  return out.sort((a,b)=>(b.date||'').localeCompare(a.date||''));
}
