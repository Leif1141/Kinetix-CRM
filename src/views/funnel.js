// ═══════════════════════════════════════════════════════════════
// FUNNEL (Leif 29.12.2026): own tab next to Pipeline, was Dashboard > Outreach funnel. From the long list to the
// companies in discussion. Everything from "Approached" on is counted live, with the counting of the investor
// update: companies, not letters. Long list, scored and shortlist come from the workbooks: S.dash.funnel.counts, written
// by the daily run. Every number opens the companies behind it.
// ═══════════════════════════════════════════════════════════════
import {ACTIVE_STAGES} from '../constants.js';
import {S, chanOf, dispName, findRec, fixUml, orgTouches, tType} from '../state.js';
import {cameFrom, givenFor} from '../shares.js';
import {addDays, daysAgo, esc, fmtDe, fmtM, today} from '../util.js';
import {stagePill} from './ui.js';

const LIVE=['Replied','Meeting','NDA','LOI','Diligence'],DEEP=['Meeting','NDA','LOI','Diligence'],LATE=['LOI','Diligence'];
const RANK={Replied:1,Meeting:2,NDA:3,LOI:4,Diligence:5};
const ROUTES=[['letter','Personal letters to owners'],['fair','Trade fairs and industry events'],['direct','First contact by e-mail, LinkedIn or phone'],['partner','Partners on my behalf'],['process','Sale processes and offers']];
const PROCESS=['M&A house / advisor','Platform','Advertisement','Bank','Tax adviser / auditor','Inbound'];
let drill=null,groups={};

const cos=()=>(S.companies||[]).filter(c=>!c.archived&&!c.mergedInto);
const stagesOf=c=>[c.stage,...(c.stageLog||[]).map(l=>l.stage)];
const realT=t=>t&&tType(t)!=='Note'&&!/^✔/.test(String(t.subject||''));
const contacted=c=>!!c.letterSent||stagesOf(c).some(s=>ACTIVE_STAGES.includes(s))||orgTouches(c).some(realT);
// one route per company, '' = not approached. A name counts for a partner once it was handed over (a dated entry) or the company was contacted
export function routeOf(c){
  const ch=chanOf(c);
  if(c.letterSent&&ch!=='Partner letter')return 'letter';
  if(cameFrom(c))return 'process';
  const g=givenFor(c);
  if(g.length||ch==='Partner letter')return g.some(e=>e.date)||contacted(c)?'partner':'';
  if(PROCESS.includes(ch))return 'process';
  if(!ch||!contacted(c))return '';
  return ch==='Own letter'?'letter':ch==='Trade fair'?'fair':'direct';
}
// in discussion: a live stage, or parked with a visit still ahead (Leif 28.12.2026)
const visitAhead=c=>c.stage==='On hold'&&(c.nextDate||'')>=today()&&stagesOf(c).some(s=>DEEP.includes(s))&&/besuch|besichtigung|treffen|visit/i.test(c.nextAction||'');
export const inTalks=c=>LIVE.includes(c.stage)||visitAhead(c);
const deep=c=>DEEP.includes(c.stage)||visitAhead(c);
const minDate=a=>a.filter(Boolean).map(d=>String(d).slice(0,10)).sort()[0]||'';
function approachDate(c){return minDate([c.letterSent,...(c.stageLog||[]).filter(l=>ACTIVE_STAGES.includes(l.stage)).map(l=>l.date),...givenFor(c).map(e=>e.date)])}
const talkDate=c=>minDate((c.stageLog||[]).filter(l=>LIVE.includes(l.stage)).map(l=>l.date));
const dropDate=c=>['Dead','On hold'].includes(c.stage)&&!visitAhead(c)?String(((c.stageLog||[]).filter(l=>l.stage===c.stage).slice(-1)[0]||{}).date||'').slice(0,10):'';

export function setFunnelDrill(k){drill=drill===k?null:k;paintDrill()}
function paintDrill(){
  const el=document.getElementById('fnDrill');if(!el)return;const g=drill&&groups[drill];
  if(!g){el.hidden=true;el.innerHTML='';return}
  el.hidden=false;
  el.innerHTML='<div class="rp-dh"><b>'+esc(g.t)+'</b><span class="muted">'+g.rows.length+'</span><button class="sm" data-click="setFunnelDrill|">Close</button></div>'
    +(g.rows.length?g.rows.slice().sort((a,b)=>(RANK[b.stage]||0)-(RANK[a.stage]||0)||dispName(a).localeCompare(dispName(b))).map(c=>'<div class="rp-di" data-click="openRec|'+c.id+'|$e"><div><b>'+esc(fixUml(dispName(c)))+'</b> '+stagePill(c.stage)+'</div><div class="rp-dm">'+esc(fixUml(c.nextAction||c.deadReason||c.description||''))+'</div></div>').join(''):'<div class="rp-dn">No companies.</div>');
}
const num=(k,t,rows)=>{groups[k]={t,rows};return rows.length?'<b class="fn-n" data-click="setFunnelDrill|'+k+'">'+rows.length+'</b>':'-'};
const card=(t,sub,body)=>'<div class="rp-card"><div class="rp-ct"><span>'+t+'</span><span class="rp-cs">'+sub+'</span></div>'+body+'</div>';
const nf=n=>Number(n).toLocaleString('en-GB');

export function renderFunnelTab(){
  const el=document.getElementById('fnBody');if(!el||!S)return;
  groups={};
  const all=cos(),F=((S.dash||{}).funnel||{}).counts||{},route=new Map(all.map(c=>[c,routeOf(c)]));
  const appr=all.filter(c=>route.get(c)||inTalks(c)),talks=all.filter(inTalks),dp=talks.filter(deep),late=talks.filter(c=>LATE.includes(c.stage));
  // 1. funnel
  const pct=(a,b)=>b?(a/b*100<1?(a/b*100).toFixed(1):Math.round(a/b*100))+'% of ':'';
  const steps=[['Long list',F.universe,''],['Scored',F.scored,pct(F.scored,F.universe)+'long list'],['Shortlist',F.shortlist,pct(F.shortlist,F.scored)+'scored'],
    ['Approached',appr,'all routes, also outside the shortlist'],['In discussion',talks,pct(talks.length,appr.length)+'approached'],['Owner meeting or NDA',dp,pct(dp.length,talks.length)+'in discussion'],['LOI or diligence',late,late.length?pct(late.length,dp.length)+'owner meeting or NDA':'']];
  const fun='<div class="fn-fun">'+steps.map(([l,v,s],i)=>{const rows=Array.isArray(v),n=rows?v.length:v;if(rows)groups['s'+i]={t:l,rows:v};
    return '<div class="fn-l">'+l+'</div><div class="fn-b'+(i<3?' lt':'')+'" style="width:'+(100-i*12)+'%"'+(rows?' data-click="setFunnelDrill|s'+i+'" title="Show the companies"':'')+'>'+(n==null?'-':nf(n))+'</div><div class="fn-s">'+s+'</div>'}).join('')+'</div>';
  // 2. companies in discussion
  const via=c=>{const r=ROUTES.find(x=>x[0]===route.get(c));return esc(fixUml(c.channelVia&&route.get(c)!=='letter'?c.channelVia:r?r[1]:chanOf(c)||'-'))};
  const row=c=>{const over=c.nextDate&&c.nextDate<today();return '<tr class="fn-row" data-click="openRec|'+c.id+'|$e"><td><b>'+esc(fixUml(dispName(c)))+'</b><div class="fn-d">'+esc(fixUml(c.description||''))+'</div></td><td class="r fn-o" data-l="Sales €m">'+fmtM(c.revenue)+'</td><td class="r fn-o" data-l="EBITDA €m">'+fmtM(c.ebitda)+'</td><td>'+via(c)+'</td><td>'+stagePill(c.stage)+(visitAhead(c)?'<div class="fn-d">visit planned</div>':'')+'</td><td class="fn-nx"><div class="rp-clamp" title="'+esc(fixUml(c.nextAction||''))+'">'+esc(fixUml(c.nextAction||'-'))+'</div></td><td class="r'+(over?' rp-over':'')+'" data-l="Due">'+(c.nextDate?fmtDe(c.nextDate):'-')+'</td></tr>'};
  const ord=(a,b)=>(RANK[b.stage]||0)-(RANK[a.stage]||0)||(a.nextDate||'9').localeCompare(b.nextDate||'9');
  const block=(t,rows)=>rows.length?'<tr class="fn-g"><td colspan="7">'+t+' ('+rows.length+')</td></tr>'+rows.sort(ord).map(row).join(''):'';
  const tab='<div class="fn-scroll"><table class="rp-t fn-t"><tr><th>Company</th><th class="r">Sales €m</th><th class="r">EBITDA €m</th><th>Route</th><th>Stage</th><th>Next step</th><th class="r">Due</th></tr>'
    +block('LOI or diligence',late.slice())+block('Owner meeting or NDA',dp.filter(c=>!late.includes(c)))+block('First positive feedback',talks.filter(c=>!deep(c)))+'</table></div>';
  // 3. routes
  const rt='<div class="fn-scroll"><table class="rp-t"><tr><th>Route</th><th class="r">Companies</th><th class="r">In discussion</th><th class="r">Still open</th><th class="r">On hold / dead</th></tr>'+ROUTES.map(([k,t])=>{const r=appr.filter(c=>route.get(c)===k),out=r.filter(c=>!inTalks(c)&&['Dead','On hold'].includes(c.stage));
    return '<tr><td>'+t+'</td><td class="r">'+num('r'+k,t,r)+'</td><td class="r">'+num('t'+k,t+', in discussion',r.filter(inTalks))+'</td><td class="r">'+num('o'+k,t+', still open',r.filter(c=>!inTalks(c)&&!out.includes(c)))+'</td><td class="r">'+num('d'+k,t+', on hold or dead',out)+'</td></tr>'}).join('')+'</table></div>';
  // 4. partners
  const by=new Map();appr.filter(c=>route.get(c)==='partner').forEach(c=>givenFor(c).forEach(e=>{const p=by.get(e.recId)||{rows:[],last:''};p.rows.push(c);if((e.date||'')>p.last)p.last=e.date;by.set(e.recId,p)}));
  const pt='<div class="fn-scroll"><table class="rp-t"><tr><th>Partner</th><th class="r">Names</th><th class="r">In discussion</th><th class="r">Last handed over</th></tr>'+[...by].filter(([id])=>findRec(id)).sort((a,b)=>b[1].rows.length-a[1].rows.length).map(([id,p])=>{const n=fixUml(dispName(findRec(id))||'');return '<tr><td><span class="fn-p" data-click="openRec|'+id+'|$e">'+esc(n)+'</span></td><td class="r">'+num('p'+id,n,p.rows)+'</td><td class="r">'+num('q'+id,n+', in discussion',p.rows.filter(inTalks))+'</td><td class="r">'+(p.last?fmtDe(p.last):'-')+'</td></tr>'}).join('')+'</table></div>';
  // 5. months
  const ms=[];for(let d=today().slice(0,8)+'01',i=0;i<6;i++){ms.unshift(d.slice(0,7));d=addDays(d,-1).slice(0,8)+'01'}
  const mName=m=>new Date(m+'-15').toLocaleDateString('en-GB',{month:'short',year:'2-digit'});
  const line=(k,t,f,set)=>'<tr><td>'+t+'</td>'+ms.map(m=>'<td class="r">'+num(k+m,t+', '+mName(m),set.filter(c=>f(c).slice(0,7)===m))+'</td>').join('')+'</tr>';
  const mt='<div class="fn-scroll"><table class="rp-t"><tr><th>New per month</th>'+ms.map(m=>'<th class="r">'+mName(m)+'</th>').join('')+'</tr>'+line('ma','Approached',approachDate,appr)+line('mt','Into discussion',talkDate,all)+line('md','On hold or dead',dropDate,appr)+'</table></div>';
  const moved=all.flatMap(c=>(c.stageLog||[]).filter(l=>l.date&&l.stage!=='Identified'&&daysAgo(l.date)<=30&&(LIVE.includes(l.stage)||(['Dead','On hold'].includes(l.stage)&&talkDate(c)))).map(l=>({c,l}))).sort((a,b)=>String(b.l.date).localeCompare(String(a.l.date)));
  const mv=moved.length?'<div class="fn-mv">'+moved.map(({c,l})=>'<div class="fn-m" data-click="openRec|'+c.id+'|$e"><span>'+fmtDe(l.date)+'</span><b>'+esc(fixUml(dispName(c)))+'</b>'+stagePill(l.stage)+'</div>').join('')+'</div>':'<div class="rp-empty">No change of stage.</div>';
  el.innerHTML=card('From long list to deal','Workbooks '+(F.asOf?'as of '+fmtDe(F.asOf):'not read yet')+', from Approached on live',fun)
    +card('Companies in discussion',talks.length+' companies',tab)
    +'<div class="rp-g2">'+card('Routes','Companies, not letters',rt)+card('Partners','Names handed over',pt)+'</div>'
    +'<div class="rp-g2">'+card('Movement by month','Last six months',mt)+card('Changes in the last 30 days','In and out of discussion',mv)+'</div>';
  paintDrill();
}
