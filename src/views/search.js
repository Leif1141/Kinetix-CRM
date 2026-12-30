import {allRecs, dispName, fixUml, lastTouch, orgPeople, personOrg, rowLabel, primaryName, touchList} from '../state.js';
import {openScore, resting} from './opens.js';
import {esc, fmtAgo, foldSearch, termHas} from '../util.js';

// A phone number is found by its digits, in international and national form (+49 171 ... and 0171 ...).
function phoneKeys(v){const d=String(v||'').replace(/\(0\)/g,'').replace(/\D/g,'');if(d.length<6)return '';return d+(d.startsWith('49')?' 0'+d.slice(2):d.startsWith('0049')?' 0'+d.slice(4):'')}
export function digitQuery(raw){raw=String(raw||'').trim();return /^[\d\s+\/().-]{5,}$/.test(raw)&&/\d/.test(raw)?raw.replace(/\(0\)/g,'').replace(/\D/g,'').replace(/^00/,''):''}
export function searchHay(r){
  // second address, phone numbers, the open next step and the subjects of the last mails and calls are searchable too
  const tl=touchList(r);
  return foldSearch([dispName(r),r.name,r.firm,primaryName(r),r.email,r.email2,r.domain,r.city,r.location,r.title,r.category,r.ptype,r.stage,r.status,r.industry,(r.lists||[]).join(' '),r.description,(r.notes||'').slice(0,600),r.nextAction,tl.slice(0,8).map(t=>t.subject||'').join(' ')].filter(Boolean).join(' '))+' '+phoneKeys(r.phone)+' '+phoneKeys(r.mobile);
}
export function renderGlobalSearch(){
  const q=foldSearch((document.getElementById('gSearch')||{}).value||'');
  const wrap=document.getElementById('gSearchWrap');
  if(!wrap)return;
  if(q.length<2){wrap.style.display='none';return}
  wrap.style.display='';
  const dq=digitQuery((document.getElementById('gSearch')||{}).value);
  const terms=dq?[dq]:q.split(' ').filter(Boolean);
  const hitRecs=allRecs().filter(r=>{const h=searchHay(r);return terms.every(t=>termHas(h,t))});
  // One row per organisation. A person who belongs to an org (linked or by firm name) is folded into that org's row,
  // even when only the person matched. People without any org record keep their own row.
  const rows={},order=[];
  const add=(key,row)=>{if(!rows[key]){rows[key]=row;order.push(key)}return rows[key]};
  hitRecs.forEach(r=>{
    if(r.kind!=='person'){add(r.id,{r,people:[]});return}
    const o=personOrg(r);
    if(o){add(o.id,{r:o,people:[]}).people.push(r)}else add(r.id,{r,people:[]});
  });
  const hits=order.map(k=>rows[k]);
  // Contacts column (Leif 22.12.2026): the people who matched come first,
  // then the org's other people, up to five names; the rest as "+N".
  hits.forEach(x=>{if(x.r.kind==='person')return;const all=orgPeople(x.r);x.more=0;all.forEach(p=>{if(x.people.includes(p))return;if(x.people.length<5)x.people.push(p);else x.more++})});
  const kindRank={target:0,advisor:1,person:2};
  // ranking (Leif 04.12.2026): firm name first, then person name, then city, notes and the rest; for the same letters
  // companies on hold or dead go below, and what he opens often goes up (Leif 30.12.2026)
  const nm=r=>terms.every(t=>termHas(foldSearch(dispName(r)||''),t));
  const tier=x=>x.r.kind!=='person'&&nm(x.r)?0:[x.r].concat(x.people).some(r=>r.kind==='person'&&nm(r))?1:2;
  hits.forEach(x=>{x.t=tier(x);x.o=Math.max(openScore(x.r.id),...x.people.map(p=>openScore(p.id)))});
  hits.sort((a,b)=>(a.t-b.t)||(resting(a.r)-resting(b.r))||(b.o-a.o)||(kindRank[a.r.kind]-kindRank[b.r.kind])||((lastTouch(b.r)||'').localeCompare(lastTouch(a.r)||'')));
  document.getElementById('gCount').textContent=hits.length+' match'+(hits.length===1?'':'es');
  const kindLbl={target:'Target',advisor:'Organization',person:'Person'};
  document.getElementById('gSearchBody').innerHTML=hits.length
    ? '<table><tr><th style="width:78px">Type</th><th style="width:26%">Name</th><th style="width:26%">Contacts</th><th>Detail</th><th style="width:88px">Last contact</th></tr>'+hits.slice(0,80).map(x=>{
        const r=x.r;
        let contact;
        if(r.kind==='person'){const L=rowLabel(r);contact=L.sub?esc(fixUml(L.sub)):''}
        else{
          const names=[];const pn=primaryName(r);if(pn&&!x.people.some(p=>p.name===pn))names.push(esc(fixUml(pn)));
          x.people.forEach(p=>{const n=fixUml(p.name||'');if(!n||names.some(s=>s.indexOf(esc(n))>=0))return;names.push('<span data-click="!openRec|'+p.id+'|$e" style="cursor:pointer;text-decoration:underline dotted">'+esc(n)+'</span>')});
          contact=names.join(', ')+(x.more?' <span class="muted">+'+x.more+'</span>':'');
        }
        // Detail: role or type, a mail address, city. An organisation without its own address shows its main contact's (Leif 22.12.2026)
        const pr=r.kind!=='person'&&!r.email&&r.primaryId?allRecs().find(p=>p.id===r.primaryId):null;
        const detail=[r.kind==='person'?r.title:'',r.category||r.ptype||'',r.email||(pr&&pr.email)||'',r.city||r.location||''].filter(Boolean).map(v=>esc(v)).join(' &middot; ');
        return '<tr class="rowlink" data-click="openRec|'+r.id+'|$e"><td><span class="chip">'+kindLbl[r.kind]+'</span></td><td><b>'+esc(fixUml(rowLabel(r).top))+'</b>'+(r.kind==='target'&&r.industry?'<div class="biz">'+esc(r.industry)+'</div>':'')+'</td><td class="muted">'+contact+'</td><td class="muted">'+detail+'</td><td class="muted">'+fmtAgo(lastTouch(r))+'</td></tr>';
      }).join('')+'</table>'+(hits.length>80?'<p class="muted" style="padding:8px 12px">Showing the first 80.</p>':'')
    : '<p class="muted" style="padding:12px">Nothing found. Umlauts do not matter here - Koehler, Kohler and Köhler all match.</p>';
}
