import {lib} from '../libs.js';
import {validate} from '../contract.js';
import {openDialog, confirmDialog} from './dialog.js';
import {invalidateThreads} from '../views/threads.js';
import {ACT_TYPES, ADV_CATS, ADV_STATUS, CHANNELS, DEADREASONS, PRIORITIES, PTYPES, STAGES} from '../constants.js';
import {S, addTouch, allOrgs, cadenceOf, chanOf, deadCatOf, dispName, findRec, fixUml, isDeadSelf, isSysNote, newPerson, orgByDomain, orgDomain, orgPeople, personOrg, primaryOf, splitPhones, tType, whoName, touchList, touchTomb, lastTouch, meetMode, foldConv, withRenderCache} from '../state.js';
import {addDays, avatarHtml, photoOk, cleanPrev, isNoticeMail, esc, fmtAgo, fmtD, fmtDe, normDomain, normName, shortLoc, toast, today, uid} from '../util.js';
import {fld, gv, n1, selFld, starHtml, stagePill} from './ui.js';
import {letterBox} from './pipeline.js';
import {addrParts, setAddrPart} from '../addr.js';
import {landOf} from '../bundesland.js';
import {finCells, finSource, foundVia} from '../fin.js';
import {renderGlobalSearch} from './search.js';
import {countOpen} from './opens.js';
import {renderAll} from '../main.js';
import {save} from '../store/firebase.js';
import {shareHtml, sharedByRec, partnerMails} from '../shares.js';
import {logDone} from './actions.js';
import {openPromises} from './home.js';

// ═══════════════════════════════════════════════════════════════
// RECORD PAGE: one scrolling page per record, click-to-edit fields, autosave per field.
// Route #rec/{id}. Replaces the modal editor.
// ═══════════════════════════════════════════════════════════════
export let profRec=null;
export let profChart=null;
let prevTab='home',isNew=false;

const COUNTRIES=['Germany','United Kingdom','Switzerland','France','Netherlands','Luxembourg','Sweden','Denmark','Austria','United States','Other'];
const F=(key,label,type,opts)=>Object.assign({key,label,type:type||'text'},opts||{});
// Financials, score, verdict, ownership and flag live in MASTER Scoring (Leif 03.11.2026): the CRM shows them read-only.
// Corrections are made in the workbook and come back through the daily run. The patch file is no longer shown (Leif 29.12.2026).
const RO={ro:true};
const LAND=F('state','Bundesland','text',{get:landOf});
function fieldSpecs(r){
  const next=[F('nextAction','Next action','textarea'),F('nextDate','Due','date'),F('priority','Priority','select',{options:PRIORITIES})];
  if(r.kind==='target')return {
    sections:[
      ['Company',[F('name','Company name','text',{required:true}),F('industry','Business (1 to 3 words)'),F('phone','Phone (office)')].concat(r.mobile?[F('mobile','Mobile (not yet on a person)')]:[]).concat([F('domain','Website'),F('street','Street and number','text',{get:c=>addrParts(c).rawStreet,addr:true}),F('city','City','text',{get:c=>addrParts(c).city,addr:true}),LAND])],
      ['Deal',[F('stage','Stage','select',{options:STAGES}),F('channel','Channel','select',{options:CHANNELS,get:c=>chanOf(c)}),F('channelVia','Via (partner, fair, contact)')]
        .concat(r.stage==='Dead'?[F('deadCat','Dead category','select',{options:DEADREASONS,get:deadCatOf}),F('revisitDate','Revisit date','date'),F('deadReason','Dead reason (detail)','textarea')]:[])],
      ['Financials (€m) and scoring',[]],
      ['Profile',[F('description','Description','textarea'),F('ownership','Ownership','text',RO),F('flag','Key points','text',RO),F('notes','Research notes','textarea',{rows:6})]]
    ],next};
  if(r.kind==='advisor')return {
    sections:[
      ['Firm',[F('firm','Firm name','text',{required:true}),F('phone','Phone (office)')].concat(r.mobile?[F('mobile','Mobile (not yet on a person)')]:[]).concat([F('domain','Domain'),F('street','Street and number','text',{get:c=>addrParts(c).rawStreet,addr:true}),F('city','City','text',{get:c=>addrParts(c).city,addr:true}),LAND])],
      ['Relationship',[F('category','Category','select',{options:ADV_CATS}),F('status','Status','select',{options:ADV_STATUS}),F('introPath','Intro path'),F('relevantFor','Relevant for (sectors, products)'),F('notes','Notes','textarea')]]
    ],next};
  return {
    sections:[
      ['Person',[F('name','Full name','text',{required:true}),F('title','Title'),F('ptype','Type','select',{options:PTYPES}),F('firm','Organisation','org',{get:p=>{const o=personOrg(p);return o?dispName(o):p.firm}}),F('email','Email'),F('email2','Email 2','text',{hide:p=>!p.email2}),F('phone','Phone (office)'),F('mobile','Mobile'),F('linkedin','LinkedIn'),F('street','Office street and number','text',{get:c=>addrParts(c).rawStreet,addr:true,ph:'empty: organisation address'}),F('city','Office city','text',{get:c=>addrParts(c).city,addr:true}),LAND,F('homeStreet','Private street and number'),F('homeZip','Private postcode'),F('homeCity','Private city')]],
      ['Context',[F('relevantFor','Relevant for (sectors, products)'),F('career','Former companies (one per line: firm, role, years)','textarea'),F('angle','Angle / notes','textarea'),F('networkPath','Network path')]]
    ],next};
}
const getVal=(r,s)=>s.get?s.get(r):r[s.key];
// Where a contact value came from (legal notice, register, business card, mail signature, entered in the CRM) and when.
const SRC_FIELDS=['domain','email','email2','phone','mobile','street','zip','city','address','title','linkedin','name','homeStreet','homeZip','homeCity'];
function srcTip(r,k){const x=r.src&&r.src[k];return x?'Source: '+x.s+(x.d?', '+fmtDe(x.d):''):''}
// A target at Contacted or later needs its domain, otherwise its mails are not matched.
const needsDomain=r=>r.kind==='target'&&r.stage!=='Dead'&&STAGES.indexOf(r.stage)>=STAGES.indexOf('Contacted')&&!orgDomain(r);
function display(r,s){
  const v=getVal(r,s);
  if(!v&&s.key==='state'&&r.kind==='person'){const l=landOf(personOrg(r));if(l)return '<span class="muted" title="From the organisation address">'+esc(l)+' (organisation)</span>'}
  if((v===null||v===undefined||v==='')&&s.key==='domain'&&needsDomain(r))return '<span class="miss">missing, mails are not matched</span>';
  if((v===null||v===undefined||v==='')&&s.addr&&r.kind==='person'){const o=personOrg(r);const ov=o?(s.key==='street'?addrParts(o).rawStreet:addrParts(o)[s.key]):'';if(ov)return '<span class="muted" title="No own office: the organisation address">'+esc(fixUml(ov))+' (organisation)</span>'}
  // nothing entered: where the company was found; one field, not two that say the same (Leif 30.12.2026)
  if(!v&&s.key==='channelVia'&&foundVia(r))return '<span class="muted" title="Follows from channel and list">'+esc(fixUml(foundVia(r)))+'</span>';
  if(v===null||v===undefined||v==='')return '<span class="muted">-</span>';
  if(s.type==='date')return esc(fmtDe(v));
  if(s.type==='number')return esc(n1(v)===''?String(v):n1(v));
  if(s.key==='stage')return stagePill(v);
  if(s.key==='domain'||s.key==='linkedin'){const u=/^https?:/.test(v)?v:'https://'+v;return '<a href="'+esc(u)+'" target="_blank" data-click="!">'+esc(v)+'</a>'}
  if(s.type==='org'){const o=personOrg(r);return esc(fixUml(String(v)))+(o?' <a href="#rec/'+o.id+'" title="Open organisation">&#8599;</a>':' <span class="muted" title="Not linked to an organisation record">(not linked)</span>')}
  if(s.key==='email')return '<a href="mailto:'+esc(v)+'" data-click="!">'+esc(v)+'</a>';
  return esc(fixUml(String(v))).replace(/\n/g,'<br>');
}
function fieldHtml(r,s){return s.ro?'<div class="rf ro" data-f="'+s.key+'"><label>'+esc(s.label)+'</label><div class="rfv" title="Comes from the workbook or the detailed profile">'+display(r,s)+'</div></div>':'<div class="rf" data-f="'+s.key+'"><label>'+esc(s.label)+'</label><div class="rfv" tabindex="0" title="'+esc(srcTip(r,s.key)||'Click to edit')+'">'+display(r,s)+'</div></div>'}
function editorHtml(r,s){
  const v=getVal(r,s);const cur=v===null||v===undefined?'':String(v);
  if(s.type==='select'){const has=cur===''||s.options.includes(cur);return '<select class="rfe">'+s.options.map(o=>'<option value="'+esc(o)+'"'+(o===cur?' selected':'')+'>'+esc(o)+'</option>').join('')+(has?'':'<option selected>'+esc(cur)+'</option>')+'</select>'}
  if(s.type==='org')return '<input class="rfe" type="text" list="orgPick" autocomplete="off" placeholder="Type a company, advisor or domain" value="'+esc(cur)+'">'+orgPickList();
  if(s.key==='email'&&!cur&&domHint[r.id])return '<input class="rfe" type="text" value="@'+esc(domHint[r.id])+'" data-caret0="1">';
  if(s.type==='textarea')return '<textarea class="rfe" rows="'+(s.rows||3)+'">'+esc(cur)+'</textarea>';
  if(s.type==='date')return '<input class="rfe" type="date" value="'+esc(cur)+'">';
  if(s.type==='number'||s.type==='int')return '<input class="rfe" type="text" inputmode="decimal" value="'+esc(cur)+'">';
  return '<input class="rfe" type="text" value="'+esc(cur)+'">';
}
// Organisation picker: every live company and advisor, searchable by name and domain.
function orgPickList(){return '<datalist id="orgPick">'+allOrgs().filter(o=>!o.mergedInto&&dispName(o)).map(o=>'<option value="'+esc(dispName(o))+'" label="'+esc([orgDomain(o),o.kind==='target'?'Target':'Advisor'].filter(Boolean).join(' · '))+'">').join('')+'</datalist>'}
function pickOrg(v){v=(v||'').trim();if(!v)return null;const nn=normName(v);const live=allOrgs().filter(o=>!o.mergedInto);
  return live.find(o=>dispName(o)===v)||live.find(o=>normName(dispName(o)||'')===nn)||orgByDomain(v)||null}
// New person from an organisation page: the org's domain is offered in the email field, never saved on its own.
const domHint={};
function ensureInState(r){
  if(r.kind==='target'&&!S.companies.find(c=>c.id===r.id))S.companies.push(r);
  if(r.kind==='advisor'&&!S.advisors.find(a=>a.id===r.id))S.advisors.push(r);
  if(r.kind==='person'&&!(S.people||[]).find(p=>p.id===r.id)){S.people=S.people||[];S.people.push(r)}
  isNew=false;
}
// One organisation per domain (and per name when creating): offer the record that already exists.
async function offerExisting(dup,what,isDom){
  const ok=await confirmDialog(dispName(dup)+' already has '+(isDom?'the domain ':'the name ')+what+'. A second organisation is not created.',{title:'Already in the CRM',ok:'Open '+dispName(dup)});
  if(ok)openProfile(dup);
}
export function commitField(r,s,raw){
  let v=(raw??'').toString();
  if(s.type!=='textarea')v=v.trim();
  if(s.type==='number'){if(v===''){v=null}else{const n=+v.replace(',','.');if(isNaN(n)){toast('Not a number: '+v);return false}v=n}}
  else if(s.type==='int'){const n=parseInt(v,10);v=isNaN(n)?(s.def??null):n}
  if(s.required&&(v===''||v===null)){toast(s.label+' cannot be empty');return false}
  if(s.set)v=s.set(v);
  if(s.key==='email'&&/^@/.test(v))v='';
  if(['email','email2','phone','mobile','nextDate','revisitDate'].includes(s.key)&&!validate(r.kind,s.key,v).ok){toast(s.label+': '+(/email/.test(s.key)?'not a mail address':/Date/.test(s.key)?'not a date':'one phone number per field'));return false}
  if(r.kind!=='person'&&v&&(s.key==='domain'||(isNew&&(s.key==='name'||s.key==='firm')))){
    const dup=s.key==='domain'?orgByDomain(v,{except:r.id}):allOrgs().find(o=>o.id!==r.id&&!o.mergedInto&&normName(dispName(o)||'')===normName(v));
    if(dup){offerExisting(dup,s.key==='domain'?normDomain(v):v,s.key==='domain');return false}
  }
  if(r.kind==='person'&&s.type==='org'){
    if((v||'')===(getVal(r,s)||''))return true;
    const o=pickOrg(v),was=r.orgId?findRec(r.orgId):null;
    if(o){r.orgId=o.id;r.firm=dispName(o)}else{r.orgId='';r.firm=v}
    if(was&&was!==o&&was.primaryId===r.id)delete was.primaryId;
    ensureInState(r);save();if(!o&&v)toast('No organisation record named "'+v+'": kept as text, not linked');return true;
  }
  const old=getVal(r,s);
  const same=(a,b)=>(a===null||a===undefined||a==='')&&(b===null||b===undefined||b==='')||a===b;
  if(same(old,v))return true;
  if(s.key==='stage'){r.stageLog=r.stageLog||[];r.stageLog.push({stage:v,date:today()})}
  if(s.key==='nextAction'){r.nextSet=today();invalidateThreads()}
  if(s.key==='deadCat'){r.deadCat=v}
  else if(s.key==='channel'){r.channel=v}
  else if(s.addr)setAddrPart(r,s.key,v);
  else r[s.key]=v;
  if(SRC_FIELDS.includes(s.key)){r.src=r.src||{};if(v===''||v===null)delete r.src[s.key];else r.src[s.key]={s:'Entered in the CRM',d:today()}}
  if((s.key==='stage'||s.key==='domain')&&needsDomain(r))setTimeout(()=>toast('No domain: mails from '+dispName(r)+' are not matched. Add the website.'),0);
  if(s.key==='phone')splitPhones(r);
  ensureInState(r);
  save();
  return true;
}

// ---- page rendering ----
export function headHtml(r){
  const isT=r.kind==='target',isA=r.kind==='advisor';
  const kind=isT?'Target':isA?'Advisor':'Person';
  const status=isT?stagePill(r.stage):(isA?'<span class="chip">'+esc(r.status||'')+'</span>':(r.firm?'<span class="chip">'+esc(fixUml(r.firm))+'</span>':''));
  const org=r.kind==='person'?personOrg(r):null;
  // An organisation names its people under the title, main contact first (Leif 07.11.2026: the main contact only showed far down)
  const pr=r.kind!=='person'&&!isNew?primaryOf(r):null,others=pr?orgPeople(r).filter(p=>p!==pr&&!isDeadSelf(p)):[];
  const pLink=p=>'<a href="#rec/'+p.id+'">'+esc(fixUml(p.name||''))+'</a>';
  const pplLine=pr?' &middot; '+pLink(pr)+' (main contact)'+others.slice(0,2).map(p=>', '+pLink(p)).join('')+(others.length>2?' +'+(others.length-2):''):'';
  // A click on an existing photo shows it large (Leif 13.12.2026); changing it moves into that view
  const av=r.kind==='person'&&!isNew?(photoOk(r)?'<button class="av-edit av-btn" title="Foto vergrößern" data-click="showPhoto|'+r.id+'">'+avatarHtml(r,56)+'</button><button class="av-x" title="Foto entfernen" data-click="clearPhoto|'+r.id+'">&times;</button>':'<label class="av-edit" title="Foto hinzufügen">'+avatarHtml(r,56)+'<input type="file" accept="image/*" hidden data-change="setPhoto|'+r.id+'|$el"></label>'):'';
  return '<div class="rec-head"><button class="sm" id="recBack" title="Back (Esc)">&larr; Back</button>'+av
    +'<div class="rec-title"><h2>'+(isNew?'<span class="muted">New '+kind.toLowerCase()+'</span>':esc(fixUml(dispName(r))))+'</h2><div class="muted" style="font-size:11px">'+kind+(r.kind==='target'&&r.industry?' &middot; <b class="biz">'+esc(r.industry)+'</b>':'')+' &middot; '+status+(r.kind==='person'&&isDeadSelf(r)?' <span class="chip">Dead</span>':'')+(org?' &middot; <a href="#rec/'+org.id+'">'+esc(fixUml(dispName(org)))+'</a>':'')+pplLine+' &middot; last contact '+(lastTouch(r)?fmtAgo(lastTouch(r)):'never')+callNotesLink(r)+'</div></div>'
    +'<div class="rec-tools">'+(isNew?'':(isDeadSelf(r)?'<button class="sm" data-click="reviveRec|'+r.id+'|$e">Zurückholen</button> ':'<button class="sm" data-click="markDead|'+r.id+'|$e">Dead</button> '))+starHtml(r)+'</div></div>';
}
function promisesHtml(r){
  const lines=openPromises(r);
  const log=(r.actionLog||[]).slice(-5).reverse();
  let h='<div class="pbox" id="recNext"><h4>Next step</h4><div class="pgrid">'+fieldSpecs(r).next.slice(1).map(s=>fieldHtml(r,s)).join('')+'</div>'+fieldHtml(r,fieldSpecs(r).next[0]);
  // the letter cadence carries the follow-up of a target (Leif 23.11.2026, Lüberg): shown here, not only in the Deal box
  const cd=r.kind==='target'?cadenceOf(r):null;
  if(cd&&cd.next)h+='<div style="margin-top:8px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">Letter cadence</div><div class="promise"><button class="sm primary" data-click="sugAct|done|'+r.id+'|cdz_'+r.id+'_'+cd.next.k+'|$e">Done</button> <span>'+esc(cd.next.label)+' by '+fmtDe(cd.next.due)+(cd.next.due<today()?' (overdue)':'')+'</span></div></div>';
  if(lines.length)h+='<div style="margin-top:8px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">Open promises</div>'+lines.map((l,i)=>'<div class="promise"><button class="sm primary" data-promise="'+i+'">Done</button> <span>'+esc(l)+'</span></div>').join('')+'</div>';
  if(log.length)h+='<details style="margin-top:8px"><summary class="muted" style="font-size:11px;cursor:pointer">Completed ('+(r.actionLog||[]).length+')</summary>'+log.map(a=>'<div style="font-size:11px;margin-top:3px"><span class="muted">'+fmtD(a.done)+'</span> '+esc(fixUml(a.what||''))+'</div>').join('')+'</details>';
  return h+'</div>';
}
// Advisers who receive target names from Leif. Changing the category or person type re-renders the page,
// so the box appears or disappears as soon as the type is set.
const NAME_TAKERS=['M&A sourcing intermediaries'];
function givesNames(r){
  if(sharedByRec(r).length)return true;
  if(r.kind==='advisor')return NAME_TAKERS.includes(r.category);
  if(r.kind==='person'){if(NAME_TAKERS.includes(r.ptype))return true;const o=personOrg(r);return !!(o&&o.kind==='advisor'&&NAME_TAKERS.includes(o.category))}
  return false;
}
// Companies to raise with an expert or multiplier (Leif 28.11.2026, Führlbeck): written by the run from MASTER Scoring
// as relevantCos [{n,f,row,v,sl}] (name, file, row, verdict, shortlist status). Names never leave the CRM without Leif.
// Call brief box, filled from callbrief.js on demand (Leif 30.11.2026)
function briefSlot(r){const has=x=>(x&&x.callBriefs||[]).length;const o=r.kind==='person'&&r.orgId?findRec(r.orgId):null;if(!has(r)&&!has(o))return '';
  setTimeout(()=>import('./callbrief.js').then(m=>m.fillBrief(r)).catch(e=>console.warn('brief',e)),0);return '<div class="pbox" id="callBrief" style="border-left:3px solid #2E3C65"></div>'}
function insiderSlot(r){if(r.kind==='person'?!r.career:!(S.people||[]).some(p=>p.career))return '';
  setTimeout(()=>import('./insiders.js').then(m=>m.fillInsiders(r)).catch(e=>console.warn('insiders',e)),0);return '<div class="pbox" id="insiderBox"></div>'}
function relevantHtml(r){
  const cs=(r.kind==='target'?[]:r.relevantCos)||[];if(!cs.length)return '';
  const td=x=>'<td style="padding:2px 8px 2px 0">'+x+'</td>';
  return '<div class="pbox"><h4>Companies to raise ('+cs.length+')</h4>'+(r.relevantFor?'<div style="font-size:11px;margin-bottom:6px">Relevant for: '+esc(fixUml(r.relevantFor))+'</div>':'')+
    '<table style="font-size:11px;border-collapse:collapse"><tr>'+['Company','File / row','Verdict','Shortlist'].map(h=>'<th style="text-align:left;padding:2px 8px 2px 0">'+h+'</th>').join('')+'</tr>'+
    cs.map(c=>{const t=(S.companies||[]).find(x=>x.name&&c.n&&x.name.toLowerCase()===String(c.n).toLowerCase());
      return '<tr>'+td(t?'<span style="cursor:pointer;text-decoration:underline dotted" data-click="openRec|'+t.id+'|$e">'+esc(fixUml(c.n))+'</span>':esc(fixUml(c.n||'')))+td(esc((c.f||'')+(c.row?' #'+c.row:'')))+td(esc(c.v||''))+td(esc(c.sl||''))+'</tr>'}).join('')+'</table></div>';
}
export function renderRecordPage(){withRenderCache(drawRecordPage)}
function drawRecordPage(){
  const r=profRec;const el=document.getElementById('p-record');if(!r||!el)return;
  const spec=fieldSpecs(r);const isT=r.kind==='target',isP=r.kind==='person';
  const ppl=isP?[]:orgPeople(r);
  // The people sit in the first box with the firm (Leif 07.11.2026): main contact with numbers and email, the others by name
  const pplBox=isP?'':'<div class="pp-in"><div class="pp-hd">People <button class="sm" data-click="addPersonToOrg">+ Person</button></div>'+peopleBoxHtml(r,ppl)+'</div>';
  // Financials: one compact line, empty figures left out, the source in words (Leif 29. and 30.12.2026)
  const finBox=()=>{const src=finSource(r);return '<div class="finline" title="Edit these in the workbook or the detailed profile">'+finCells(r).map(([k,l,v,b])=>'<span data-f="'+k+'"><i>'+esc(l)+'</i> <span>'+esc(v)+'</span>'+(b?' <em>'+esc(b)+'</em>':'')+'</span>').join('')+'</div>'+(src?'<div class="finsrc">Figures: '+esc(src)+'</div>':'')};
  const details=spec.sections.map(([title,fs],i)=>/^Financials/.test(title)?'<div class="pbox finbox"><h4>'+esc(title)+'</h4>'+finBox()+'</div>':'<div class="pbox"><h4>'+esc(title)+'</h4>'+(i===0?pplBox:'')+'<div class="pgrid">'+fs.filter(s=>!(s.hide&&s.hide(r))).map(s=>s.type==='textarea'?'</div>'+fieldHtml(r,s)+'<div class="pgrid">':fieldHtml(r,s)).join('')+'</div></div>').join('');
  el.innerHTML=headHtml(r)
    +'<div class="rec-grid"><div class="rec-l">'
    +details
    +(isT?'<div class="pbox"><h4>Letter and cadence</h4>'+letterBox(r)+'</div>':'')
    // every target is on Targets by itself (Leif 29.12.2026), the lists are for advisers and people
    +(isT?'':'<div class="pbox"><h4>Lists</h4>'+listChips(r)+'</div>')
    +'<div class="pbox"><h4>Files <button class="sm" data-click="addLink">+ Link</button></h4>'+filesHtml(r)+'</div>'
    // Deal maths removed (Leif 16.11.2026)
    +'</div><div class="rec-r">'
    +briefSlot(r)
    +promisesHtml(r)
    +wrapUpHtml(r)
    +relevantHtml(r)
    +insiderSlot(r)
    +(isT||givesNames(r)?'<div class="pbox"><h4>'+(isT?'Shared with':'Names you gave them')+(isT?' <button class="sm" data-click="addShare">+ Add</button>':'')+'</h4>'+shareHtml(r)+'</div>':'')
    +'<div class="pbox"><h4>Log activity</h4><div class="inline">'+selFld('la_type','Type',ACT_TYPES,'Call')+fld('la_date','Date',today(),'date')+fld('la_txt','Subject','')+'</div><label>Note</label><textarea id="la_note" rows="2"></textarea><div class="inline" style="margin-top:4px">'+fld('la_owe','I promised (becomes an open promise)','')+fld('la_owe_by','By',addDays(today(),3),'date')+'</div><button class="sm primary" data-click="logActivity" style="margin-top:4px">Log</button></div>'
    +'<div class="pbox"><h4>Activity timeline <span class="muted" style="font-weight:400">'+Object.keys(r.touches||{}).length+' activities</span></h4>'
      +'<div class="tl-ctl">Period: <select data-change="setTlPeriod|$vn"><option value="13"'+(tlPeriod===13?' selected':'')+'>13 weeks</option><option value="26"'+(tlPeriod===26?' selected':'')+'>26 weeks</option><option value="52"'+(tlPeriod===52?' selected':'')+'>52 weeks</option></select> '
      +Object.keys(tlTypes).map(ty=>'<label><input type="checkbox" '+(tlTypes[ty]?'checked':'')+' data-change="toggleTlType|'+ty+'|$c"> '+ty+'</label>').join(' ')
      +'</div><div style="height:160px"><canvas id="profTl"></canvas></div></div>'
    +'<div class="pbox"><h4>Contact history</h4>'+tlHtml(r)+'</div>'
    +'<div class="pbox rec-danger"><h4>Danger zone</h4><button data-click="deleteRec" style="border-color:var(--red);color:var(--red)">Delete this record</button></div>'
    +'</div></div>';
  drawTimeline(r);
}
export function refreshRecordPage(){ // called from renderAll after remote changes; never while a field is being edited
  if(!profRec||!document.body.classList.contains('rec-open'))return;
  if(document.querySelector('#p-record .rfe'))return;
  if(profRec.id&&!findRec(profRec.id)&&!isNew){closeProfile();return}
  const fresh=profRec.id&&findRec(profRec.id);if(fresh&&fresh!==profRec)profRec=fresh; // state objects are replaced by undo and import
  const y=window.scrollY;renderRecordPage();window.scrollTo(0,y);
}
export function openProfile(rec){
  if(!rec)return;
  const open=document.body.classList.contains('rec-open');
  if(!open){const t=document.querySelector('.tab.active');prevTab=t?t.dataset.t:'home'}
  profRec=rec;isNew=!findRec(rec.id);if(!isNew)countOpen(rec.id);
  document.body.classList.add('rec-open');
  const want='#rec/'+(isNew?'new':rec.id);
  if(location.hash!==want){if(open)history.replaceState(null,'',want);else location.hash=want}
  renderRecordPage();
  window.scrollTo(0,0);
}
export function closeProfile(){
  if(!document.body.classList.contains('rec-open'))return;
  if(profChart){try{profChart.destroy()}catch(e){}profChart=null}
  profRec=null;isNew=false;
  document.body.classList.remove('rec-open');
  // back from a record is a fresh page: what was typed to find it goes too (Leif 30.12.2026)
  ['gSearch','homeSearch'].forEach(id=>{const f=document.getElementById(id);if(f&&f.value)f.value=''});renderGlobalSearch();
  const el=document.getElementById('p-record');if(el)el.innerHTML='';
  if(location.hash.startsWith('#rec/'))history.replaceState(null,'',location.pathname+location.search);
  renderAll();
}
export function initRecordPage(){
  const el=document.getElementById('p-record');if(!el||el._wired)return;el._wired=true;
  window.addEventListener('hashchange',()=>{
    const m=location.hash.match(/^#rec\/(.+)$/);
    if(!m){if(profRec)closeProfile();return}
    if(m[1]==='new')return;
    if(profRec&&profRec.id===m[1])return;
    const r=findRec(m[1]);if(r)openProfile(r);else{toast('Record not found');history.replaceState(null,'',location.pathname+location.search);closeProfile()}
  });
  el.addEventListener('click',e=>{
    if(e.target.closest('#recBack')){closeProfile();return}
    const pb=e.target.closest('button[data-promise]');if(pb){donePromise(+pb.dataset.promise);return}
    const fv=e.target.closest('.rfv');if(fv&&!e.target.closest('a'))startEdit(fv.parentElement);
  });
  el.addEventListener('keydown',e=>{
    const fv=e.target.closest&&e.target.closest('.rfv');
    if(fv&&(e.key==='Enter'||e.key===' ')){e.preventDefault();startEdit(fv.parentElement)}
  });
  // Escape is handled once in main.js: it does what a click on the active tab does
}
function specFor(r,key){const sp=fieldSpecs(r);return [...sp.sections.flatMap(x=>x[1]),...sp.next].find(s=>s.key===key)}
function startEdit(wrap){
  const r=profRec;if(!r||!wrap||wrap.querySelector('.rfe'))return;
  const s=specFor(r,wrap.dataset.f);if(!s||s.ro)return;
  const fv=wrap.querySelector('.rfv');fv.style.display='none';
  wrap.insertAdjacentHTML('beforeend',editorHtml(r,s));
  const ed=wrap.querySelector('.rfe');
  let done=false;
  const finish=(commit,moveNext)=>{
    if(done)return;done=true;
    let ok=true;
    if(commit)ok=commitField(r,s,ed.value);
    ed.remove();fv.style.display='';
    if(ok!==false){fv.innerHTML=display(r,s);fv.title=srcTip(r,s.key)||'Click to edit';afterCommit(s.key)}
    if(moveNext){const all=[...document.querySelectorAll('#p-record .rf')];const i=all.indexOf(wrap);const nx=all[i+1];if(nx)startEdit(nx)}
  };
  ed.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(false)}
    else if(e.key==='Enter'&&(s.type!=='textarea'||e.ctrlKey||e.metaKey)){e.preventDefault();finish(true)}
    else if(e.key==='Tab'){e.preventDefault();finish(true,!e.shiftKey)}
  });
  ed.addEventListener('blur',()=>setTimeout(()=>finish(true),0));
  if(s.type==='select'||s.type==='date')ed.addEventListener('change',()=>finish(true));
  ed.focus();if(ed.dataset.caret0){try{ed.setSelectionRange(0,0)}catch(e){}}else if(ed.select&&s.type!=='select')try{ed.select()}catch(e){}
}
let _rt=null;
function afterCommit(key){
  // header, dependent blocks and the other tabs, without tearing down the field being edited next
  const r=profRec;if(!r)return;
  const head=document.querySelector('#p-record .rec-head');if(head)head.outerHTML=headHtml(r);
  if(key==='stage'||key==='nextAction'||key==='nextDate'||key==='priority'||key==='category'||key==='ptype'){setTimeout(()=>{if(!document.querySelector('#p-record .rfe'))renderRecordPage()},50)}
  clearTimeout(_rt);_rt=setTimeout(renderAll,150);
}
function donePromise(i){
  const r=profRec;if(!r)return;
  const lines=(r.nextAction||'').split('|').map(s=>s.trim()).filter(Boolean);
  const prom=lines.filter(s=>/^Promised\b/.test(s));const line=prom[i];if(!line)return;
  logDone(r,line);
  const rest=lines.filter(s=>s!==line);
  r.nextAction=rest.join(' | ');
  if(!rest.length){r.nextDate='';r.nextSet=''}
  invalidateThreads();save();renderRecordPage();toast('Promise logged as kept');
}

// ---- pieces reused from the former modal ----
export function tlHtml(r){
  const ts=foldConv(touchList(r));
  const legend='<div style="font-size:10px;color:#595959;margin-bottom:6px;line-height:1.6"><span style="color:#2E3C65">●</span> Email sent &nbsp;<span style="color:#C6943E">●</span> Email received &nbsp;<span style="color:#008A3E">●</span> Meeting/Granola &nbsp;<span style="color:#7030A0">●</span> Call &nbsp;<span style="color:#8C97B8">●</span> Note/other</div>';
  return legend+'<div class="timeline">'+ts.slice(0,30).map(t=>{
    const k=Object.keys(r.touches||{}).find(k=>(r.touches||{})[k]===(t._orig||t));
    return '<div class="titem t'+tType(t)+(t.dir==='out'?' out':'')+'"><b>'+fmtD(t.date)+'</b> '+(t.link?'<a href="'+esc(t.link)+'" target="_blank" title="Open original">'+esc(fixUml(subjOf(t)))+'</a>':esc(fixUml(subjOf(t))))+' <span class="chip">'+esc(srcLabel(t))+'</span>'+(t.who?' <span class="muted">- '+esc(fixUml(whoName(t.who)))+'</span>':'')+(t.link?' <a href="'+esc(t.link)+'" target="_blank">↗</a>':'')+(k?'<br><button class="sm" data-click="editNote|'+r.id+'|'+k+'">Note</button> <button class="sm" data-click="removeTouch|'+r.id+'|'+k+'" title="Filed here by mistake">Remove</button>':'')+(t.note?'<div class="tnote">'+esc(fixUml(t.note))+'</div>':(t.prev?'<div class="tnote">'+esc(fixUml(cleanPrev(t.prev,400)))+'</div>':''))+'</div>'
  }).join('')+'</div>';
}
export async function editNote(recId,key){
  const r=findRec(recId);const t=(r.touches||{})[key];if(!t)return;
  const v=await openDialog({title:'Note',text:t.subject||'',fields:[{key:'n',label:'Note',type:'textarea',rows:4,value:t.note||''}]});
  if(v){t.note=v.n;save();if(profRec)renderRecordPage()}
}
// A wrongly filed entry goes from every record holding it (an organisation and its people share the key) and stays out.
export async function removeTouch(recId,key){
  const r=findRec(recId);const t=r&&(r.touches||{})[key];if(!t)return;
  if(!(await confirmDialog('"'+fixUml(t.subject||'(no subject)')+'" goes from this record and every linked one, and later syncs will not bring it back. Undo can restore it.',{title:'Remove this entry?',ok:'Remove',danger:true})))return;
  [...(S.companies||[]),...(S.advisors||[]),...(S.people||[])].filter(x=>(x.touches||{})[key]).forEach(x=>{
    const letter=tType(x.touches[key])==='Letter'&&x.touches[key].dir!=='in';
    delete x.touches[key];
    // letterSent follows the letters that remain, so the cadence does not run on a removed one
    if(letter&&x.letterSent)x.letterSent=Object.values(x.touches).filter(o=>tType(o)==='Letter'&&o.dir!=='in').map(o=>(o.date||'').slice(0,10)).sort()[0]||'';
  });
  S.removedTouches=S.removedTouches||{};S.removedTouches[touchTomb(key)]=today();
  save();renderAll();if(profRec)renderRecordPage();toast('Entry removed');
}
export function filesHtml(r){
  let h='';
  (r.links||[]).forEach((l,i)=>{h+='<div style="margin-bottom:4px"><a href="'+esc(l.url)+'" target="_blank">'+esc(l.title)+'</a> <button class="sm" data-click="removeLink|#'+i+'">×</button></div>'});
  (r.driveFiles||[]).forEach(f=>{h+='<div style="margin-bottom:4px"><a href="'+esc(f.link)+'" target="_blank">'+esc(f.name)+'</a> <span class="muted">'+esc(f.type||'')+'</span></div>'});
  const _seen=new Set();
  touchList(r).forEach(t=>{(t.att||[]).forEach(n=>{if(_seen.has(n)||CAL_FILE.test(n))return;_seen.add(n);h+='<div style="margin-bottom:4px">📎 '+esc(n)+' <span class="muted">'+fmtD(t.date)+(t.dir==='out'?' · sent':' · received')+'</span>'+(t.link?' <a href="'+esc(t.link)+'" target="_blank">↗</a>':'')+'</div>'})});
  if(r.kind==='person'){
    const o=personOrg(r);
    if(o)touchList(o).forEach(t=>{(t.att||[]).forEach(n=>{if(_seen.has(n)||CAL_FILE.test(n))return;_seen.add(n);h+='<div style="margin-bottom:4px">📎 '+esc(n)+' <span class="muted">'+fmtD(t.date)+(t.dir==='out'?' · sent':' · received')+' · via '+esc(dispName(o))+'</span>'+(t.link?' <a href="'+esc(t.link)+'" target="_blank">↗</a>':'')+'</div>'})});
  }
  return h||'<span class="muted">No files linked</span>';
}
export async function addLink(){const v=await openDialog({title:'Add a link',fields:[{key:'t',label:'Title',required:true},{key:'u',label:'URL',placeholder:'https://',required:true}],ok:'Add'});if(!v)return;const t=v.t.trim(),u=v.u.trim();profRec.links=profRec.links||[];profRec.links.push({title:t,url:u});ensureInState(profRec);save();renderRecordPage()}
export function listChips(r){return '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px 10px;align-items:start">'+(S.customLists||[]).map(l=>'<label style="font-size:11px;display:flex;align-items:flex-start;gap:6px;text-transform:none;margin:0;line-height:1.3;color:#000;text-align:left"><input type="checkbox" style="margin:1px 0 0" '+(((r.lists||[]).includes(l))?'checked':'')+' data-change="toggleList|'+r.id+'|'+esc(l)+'|$c"> '+esc(l)+'</label>').join('')+'</div>'}
export function toggleList(id,l,on){const r=findRec(id)||profRec;if(!r)return;r.lists=r.lists||[];if(on&&!r.lists.includes(l))r.lists.push(l);if(!on)r.lists=r.lists.filter(x=>x!==l);ensureInState(r);save()}

export let tlPeriod=13,tlTypes={Email:true,Meeting:true,Call:true,Note:true,Letter:true};
export function drawTimeline(r){
  const el=document.getElementById('profTl');if(!el)return;
  if(profChart){try{profChart.destroy()}catch(e){}}
  const wks=tlPeriod;
  const labels=[],out=[],inn=[],mtg=[];
  const mon0=new Date();mon0.setHours(0,0,0,0);mon0.setDate(mon0.getDate()-((mon0.getDay()+6)%7));
  const all=touchList(r).filter(t=>t.date&&tlTypes[tType(t)]);
  for(let i=wks-1;i>=0;i--){
    const ws=new Date(mon0);ws.setDate(ws.getDate()-i*7);
    const we=new Date(ws);we.setDate(we.getDate()+7);
    labels.push('W/c '+ws.getDate()+' '+ws.toLocaleString('en-GB',{month:'short'}));
    const ts=all.filter(t=>{const d=new Date(t.date);return d>=ws&&d<we});
    const isMeet=t=>tType(t)==='Meeting'||tType(t)==='Call';
    mtg.push(ts.filter(isMeet).length);
    out.push(ts.filter(t=>!isMeet(t)&&t.dir==='out').length);
    inn.push(ts.filter(t=>!isMeet(t)&&t.dir==='in').length);
  }
  if(typeof Chart==='undefined'){lib('chart').then(()=>{if(profRec===r)drawTimeline(r)},()=>{});return}
  profChart=new Chart(el,{type:'bar',data:{labels,datasets:[{label:'Out (sent)',data:out,backgroundColor:'#2E3C65'},{label:'In (received)',data:inn,backgroundColor:'#FFC000'},{label:'Calls / meetings',data:mtg,backgroundColor:'#2E7D32'}]},options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:true,position:'bottom',labels:{font:{size:10}}}},scales:{x:{stacked:true},y:{stacked:true,beginAtZero:true}}}});
}
export function srcLabel(t){const s=t.src||'';if(s==='Granola'||s==='Meeting'||s==='Call')return meetMode(t)==='meeting'?'Meeting':'Call';if(s==='Kinetix'||s==='Gmail'||s==='Email')return 'Email';return s}
export function mailUrl(u){if(!u)return u;const m=String(u).match(/outlook\.office(?:365)?\.com\/owa\/\?ItemID=([^&]+)/i);if(m){const id=m[1];return 'https://outlook.cloud.microsoft/mail/deeplink/read/'+id}return u}
export function linkWrap(t,inner){if(!t.link)return inner;const u=mailUrl(t.link),isMail=u!==t.link||/outlook\.office/.test(u);return '<a href="'+esc(u)+'" target="'+(isMail?'kinetixmail':'_blank')+'" title="Open original">'+inner+'</a>'}
// Person page (Leif 14.11.2026): only exchanges with this person count, their own touches and the firm's touches
// whose sender or addressee is their address. Mails with others at the firm are listed apart and never set the ball.
const addrOf=w=>String(w||'').toLowerCase().replace(/.*</,'').replace(/>.*/,'').trim();
function personAddrs(r){return new Set([r.email,r.email2,...(r.emails||[])].filter(Boolean).map(x=>String(x).toLowerCase().trim()))}
function splitFirm(r){
  const own=touchList(r).filter(t=>!isSysNote(t)),other=[];
  const o=personOrg(r);if(!o)return {own,other};
  const mine=personAddrs(r),seen=new Set(own.map(t=>(t.date||'')+'|'+(t.subject||'')));
  touchList(o).forEach(t=>{if(isSysNote(t))return;const k=(t.date||'')+'|'+(t.subject||'');if(seen.has(k))return;seen.add(k);
    (mine.has(addrOf(t.who))?own:other).push(t)});
  const by=(a,b)=>(b.date||'').localeCompare(a.date||'');own.sort(by);other.sort(by);
  return {own,other,o};
}
// calendar invites and replies are not files (Leif 15.11.2026)
const CAL_FILE=/\.(ics|vcs)$/i;
// Call notes (Leif 15.11.2026): the newest call or meeting with notes behind a link, in the page header
function callNotesLink(r){
  if(!r||!r.id)return '';
  const pool=[...touchList(r),...(r.kind==='person'?[]:orgPeople(r).flatMap(p=>touchList(p)))];
  const t=pool.filter(t=>t.link&&(t.src==='Granola'||t.src==='Meeting'||t.src==='Call')&&!/outlook\.office|teams\.microsoft/i.test(t.link)).sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
  return t?' &middot; <a href="'+esc(t.link)+'" target="_blank" style="font-weight:700" title="'+esc(fixUml(subjOf(t)))+'">Call notes '+fmtDe(t.date)+' ↗</a>':'';
}
export function convTouches(r){
  if(r.kind==='person')return foldConv(splitFirm(r).own);
  return foldConv(touchList(r).filter(t=>!isSysNote(t)));
}
// one line on the newest exchange with someone else at the person's firm
function elsewhereHtml(r){
  if(r.kind!=='person')return '';
  const {other,o}=splitFirm(r);const t=other.find(x=>/@/.test(x.who||'')||meetMode(x));if(!t||!o)return '';
  const em=addrOf(t.who),p=em&&(S.people||[]).find(x=>personAddrs(x).has(em));
  const who=p?dispName(p):whoName(em);
  return '<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--lgray);font-size:11px"><span style="font-size:10px;text-transform:uppercase;letter-spacing:.4px">Elsewhere at '+esc(fixUml(dispName(o)))+'</span><br>'+fmtD(t.date)+' · '+(meetMode(t)?srcLabel(t).toLowerCase():(t.dir==='out'?'you wrote to ':'received from '))+esc(fixUml(who))+': '+linkWrap(t,esc(fixUml(subjOf(t)||'(no subject)')))+(other.length>1?' <span class="muted">and '+(other.length-1)+' more on the firm page</span>':'')+'</div>';
}
// A call or meeting has no direction for the purpose of "who owes the next move".
const isCallTouch=t=>!!meetMode(t);
const dirWord=t=>isCallTouch(t)?srcLabel(t):(t.dir==='out'?'Sent':'Received');
// The phone glyph the old Granola import put in front of every title says nothing about the conversation.
const subjOf=t=>String(t.subject||'').replace(/^📞\s*/,'');
// Calendar traffic and auto-replies are not the conversation (Leif 27.11.2026, BearingPoint: three "Angenommen:" mails
// with the legal footer as text pushed the real exchange out and said "they wrote last").
const CAL_RE=/^(?:\W{0,3}\s*)?(Angenommen|Akzeptiert|Zugesagt|Bestätigt|Abgelehnt|Abgesagt|Mit Vorbehalt angenommen|Neue vorgeschlagene Zeit|Vorgeschlagene Zeit|Ereignis angenommen|Accepted|Declined|Tentative|Tentatively accepted|New Time Proposed|Canceled event|Canceled|Updated invitation|Invitation)\s*:\s*/i;
const AUTO_RE=/^(Automatic reply|Automatische Antwort|Abwesenheitsnotiz|Out of office|OOO)\b/i;
export const isCalTouch=t=>!meetMode(t)&&(CAL_RE.test(String(t.subject||''))||(t.dir==='out'&&/^\s*(Teams-Einladung|Microsoft Teams|_{8,})/i.test(String(t.prev||''))));
const isAutoTouch=t=>AUTO_RE.test(String(t.subject||''))||isNoticeMail(t);
function calLine(c){
  if(!c.length)return '';const t=c[0],m=String(t.subject||'').match(CAL_RE);
  const w=m?m[1].toLowerCase():'',what=!m?(t.dir==='out'?'invitation sent':'invitation'):/ablehn|declin/.test(w)?'declined':/absag|cancel/.test(w)?'cancelled':/vorbehalt|tentat/.test(w)?'tentative':/zeit|time/.test(w)?'new time proposed':/invit/.test(w)?'invitation':'accepted';
  return '<div style="font-size:12px;margin-bottom:9px"><b>Appointment:</b> '+linkWrap(t,esc(fixUml(subjOf(t).replace(CAL_RE,'')||'(no subject)')))+' &middot; '+what+' &middot; '+fmtD(t.date)+(c.length>1?' <span class="muted">('+c.length+' calendar mails)</span>':'')+'</div>';
}
function partnerHtml(r){
  if(r.kind!=='target')return '';const ts=partnerMails(r).slice(0,6);if(!ts.length)return '';
  return '<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--lgray)"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">With '+esc(fixUml(r.channelVia||'the partner'))+' about this company</div>'+
    ts.map(t=>'<div style="font-size:11px;margin-top:5px">'+fmtD(t.date)+' <span class="muted">'+(t.dir==='out'?'sent':'received')+'</span> <b>'+linkWrap(t,esc(fixUml(String(t.subject||'').slice(0,80))))+'</b>'+(t.prev?'<div class="tnote" style="margin-top:2px">'+esc(fixUml(cleanPrev(t.prev,300)).slice(0,300))+'</div>':'')+'</div>').join('')+'</div>';
}
export function wrapUpHtml(r){
  const all=convTouches(r); // newest first
  const cals=all.filter(isCalTouch),ts=all.filter(t=>!isCalTouch(t)&&!isAutoTouch(t));
  const stand=(r.lastSummary||'').trim()?'<div style="font-size:12px;margin-bottom:9px;padding:6px 8px;background:#F4F5F9;border-radius:4px"><b>Status'+(r.lastSummaryDate?' '+fmtD(r.lastSummaryDate):'')+':</b> '+esc(fixUml(r.lastSummary.trim()))+'</div>':'';
  if(!ts.length&&(stand||cals.length))return '<div class="pbox"><h4>Where we left things</h4>'+stand+calLine(cals)+elsewhereHtml(r)+'</div>';
  if(!ts.length){const e=elsewhereHtml(r);return e?'<div class="pbox"><h4>Where we left things</h4><div style="font-size:12px">No exchange with this person yet.</div>'+e+'</div>':''}
  const newest=ts.find(t=>tType(t)!=='Note')||ts[0]; // a status note is not a message: the ball follows real mails and calls (29.11.2026)
  // "Kein offener Punkt: ..." is context, not a step of Leif's
  const open=(r.nextAction||'').trim()&&!/^kein offener punkt/i.test((r.nextAction||'').trim());
  const ball=(isCallTouch(newest)
      ? 'Last contact: '+srcLabel(newest).toLowerCase()+' '+fmtAgo(newest.date)
      : newest.dir==='in'
        ? 'Ball with you - they wrote last, '+fmtAgo(newest.date)
        : 'Ball with them - you wrote last, '+fmtAgo(newest.date))
    +(open?' <span class="muted" style="font-weight:400">&middot; your next step is set above</span>':'');
  const cut=(s,n)=>{s=(s||'').replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n)+' …':s};
  const blk=t=>!t?'':'<div style="margin-bottom:9px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">'+dirWord(t)+' &middot; '+fmtD(t.date)+' &middot; '+fmtAgo(t.date)+(isCallTouch(t)?'':' &middot; '+esc(srcLabel(t)))+(t.who?' &middot; '+esc(fixUml(whoName(t.who))):'')+'</div><b style="font-size:12px">'+linkWrap(t,esc(fixUml(subjOf(t)||'(no subject)')))+(t.link?' <span class="muted">&#8599;</span>':'')+'</b>'+((t.prev||t.note)?'<div class="tnote" style="margin-top:4px">'+esc(cut(fixUml(cleanPrev(t.prev||t.note,1200)),1200))+'</div>':'')+'</div>';
  const older=ts.slice(2,6);
  return '<div class="pbox" style="border-left:3px solid '+(!isCallTouch(newest)&&newest.dir==='in'?'#C6943E':'#2E3C65')+'">'+
    '<h4>Where we left things</h4>'+stand+calLine(cals)+
    '<div style="font-size:12px;font-weight:bold;margin-bottom:9px">'+ball+'</div>'+
    blk(ts[0])+blk(ts[1])+
    (older.length?'<div style="margin-top:8px;padding-top:6px;border-top:1px solid var(--lgray)"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">Earlier in this thread</div>'+older.map(t=>'<div style="font-size:11px;margin-top:5px">'+fmtD(t.date)+' <span class="muted">'+(isCallTouch(t)?srcLabel(t).toLowerCase():(t.dir==='out'?'sent':'received')+' &middot; '+esc(srcLabel(t)))+'</span> <b>'+linkWrap(t,esc(fixUml(subjOf(t))))+'</b>'+(t.prev?'<div class="tnote" style="margin-top:2px">'+esc(cut(fixUml(cleanPrev(t.prev,400)),400))+'</div>':'')+'</div>').join('')+'</div>':'')+elsewhereHtml(r)+partnerHtml(r)+
    '</div>';
}
export function setTlPeriod(w){tlPeriod=w;drawTimeline(profRec)}
export function toggleTlType(ty,on){tlTypes[ty]=on;drawTimeline(profRec)}
export async function deleteRec(){
  const r=profRec;if(!r)return;
  if(!(await confirmDialog('The record and its contact history are removed for both users. Undo can bring it back.',{title:'Delete '+dispName(r)+'?',ok:'Delete',danger:true})))return;
  S.companies=(S.companies||[]).filter(c=>c.id!==r.id);
  S.advisors=(S.advisors||[]).filter(a=>a.id!==r.id);
  S.people=(S.people||[]).filter(p=>p.id!==r.id);
  save();closeProfile();
}
// The primary person is a link (primaryId); nothing is copied onto the organisation.
export function setPrimary(recId,personId){
  const r=findRec(recId),p=findRec(personId);if(!r||!p)return;
  r.primaryId=p.id;r.primaryHand=true;if(p.orgId!==r.id)p.orgId=r.id; // chosen by hand: wins over the contact rule
  save();renderAll();if(profRec)renderRecordPage();toast(fixUml(p.name)+' is now primary');
}
// Photo upload lives in photo.js, loaded on first use (start-up budget)
export function setPhoto(id,el){import('./photo.js').then(m=>m.setPhoto(id,el))}
export function clearPhoto(id){import('./photo.js').then(m=>m.clearPhoto(id))}
export function showPhoto(id){import('./photo.js').then(m=>m.showPhoto(id))}
export function peopleBoxHtml(rec,ppl){
  // Everyone linked, one line each: star = main contact (primary), then role, email and numbers.
  const prim=primaryOf(rec);
  const list=prim?[prim,...ppl.filter(p=>p!==prim)]:ppl.slice();
  let out='';
  if(!prim&&rec.contact)out+='<div class="pp-row"><span class="pp-star on" title="Main contact (primary)">&#9733;</span><div><b>'+esc(fixUml(rec.contact))+'</b><div class="muted" style="font-size:10px">contact text, not yet moved to a person record</div></div></div>';
  out+=list.map(p=>{const on=p===prim;
    const nums=[p.phone,p.mobile].filter(Boolean).map(n=>'<a href="tel:'+esc(n.replace(/[^+\d]/g,''))+'" data-click="!">'+esc(n)+'</a>').join(' · ');
    return '<div class="pp-row" data-click="openRec|'+p.id+'|$e">'
      +(on?'<span class="pp-star on" title="Main contact (primary)">&#9733;</span>':'<span class="pp-star" data-click="!setPrimary|'+rec.id+'|'+p.id+'" title="Make main contact (primary)">&#9734;</span>')
      +(photoOk(p)?avatarHtml(p,20):'')+'<div><b>'+esc(fixUml(p.name))+'</b>'+(p.title?' <span class="muted">'+esc(fixUml(p.title))+'</span>':'')
      +(on&&(p.email||nums)?'<div style="font-size:11px">'+(p.email?'<a href="mailto:'+esc(p.email)+'" data-click="!">'+esc(p.email)+'</a>':'')+(p.email&&nums?' · ':'')+nums+'</div>':'')
      +'</div></div>'}).join('');
  return out||'<span class="muted">No people linked</span>';
}
export function addPersonToOrg(){
  const o=profRec;if(!o||o.kind==='person')return;
  const p=newPerson();p.orgId=o.id;p.firm=dispName(o);
  p.ptype=o.kind==='target'?'Target contact':(PTYPES.includes(o.category)?o.category:'');
  p.city=o.city||shortLoc(o).replace(/,.*$/,'')||'';
  const d=orgDomain(o);if(d)domHint[p.id]=d;
  openProfile(p);
}
export function logActivity(){
  const r=profRec;if(!r)return;
  const type=gv('la_type'),date=gv('la_date')||today(),txt=gv('la_txt'),note=gv('la_note');
  if(!txt){toast('Enter a subject');return}
  const key='man_'+uid();
  const t={date:date+'T12:00:00Z',dir:'out',subject:type+': '+txt,link:'',src:type,who:'',note:note||''};
  const owe=(gv('la_owe')||'').trim(),oweBy=gv('la_owe_by')||addDays(today(),3);
  if(owe){t.note=(t.note?t.note+' | ':'')+'Promised: '+owe}
  addTouch(r,key,t);
  if(r.orgId){const org=findRec(r.orgId);if(org)addTouch(org,key,t)}
  if(owe){const line='Promised ('+type+' '+fmtD(date)+'): '+owe;r.nextAction=r.nextAction&&r.nextAction.trim()?r.nextAction.trim()+' | '+line:line;if(!r.nextDate||oweBy<r.nextDate)r.nextDate=oweBy;r.nextSet=today();invalidateThreads()}
  ensureInState(r);
  save();renderRecordPage();toast(owe?'Logged, promise added as an open item':'Activity logged');
}
export function removeLink(i){if(!profRec||!profRec.links)return;profRec.links.splice(i,1);save();renderRecordPage()}
