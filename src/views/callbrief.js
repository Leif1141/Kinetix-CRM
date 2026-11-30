// Call brief (Leif 30.11.2026): written the evening before every external call by the scheduled run
// "kinetix-call-brief" into callBriefs on the organisation (or the person without one) and shown here, on demand,
// so the app's start stays small. One entry: {at, title, with, lang, last[], facts[], news[], names[], questions[], built}.
import {findRec} from '../state.js';
import {addDays, esc, fmtDe, today} from '../util.js';

export function briefsFor(r){
  if(!r)return [];
  const o=r.kind==='person'&&r.orgId?findRec(r.orgId):null;
  const all=[...(r.callBriefs||[]),...(o&&o.callBriefs||[])];
  // kept three months (Leif 30.11.2026): upcoming ones first, past ones folded below
  const t=today(),from=addDays(t,-92);
  return all.filter(b=>b&&b.at&&String(b.at).slice(0,10)>=from).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}

const sec=(h,l)=>l&&l.length?'<div style="margin-top:6px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">'+h+'</div>'+
  l.map(x=>'<div style="font-size:12px;margin-top:2px">&bull; '+esc(String(x))+'</div>').join('')+'</div>':'';

export function fillBrief(r){
  const el=document.getElementById('callBrief');if(!el)return;
  const bs=briefsFor(r);if(!bs.length){el.remove();return}
  const de=b=>b.lang==='de';
  const t=today(),up=bs.filter(b=>String(b.at).slice(0,10)>=t).reverse(),past=bs.filter(b=>String(b.at).slice(0,10)<t);
  const one=b=>{
    const when=String(b.at).slice(0,10),time=String(b.at).slice(11,16);
    return '<h4>Call brief &middot; '+fmtDe(when)+(time?' '+esc(time):'')+' &middot; '+esc(b.title||'')+'</h4>'+
      (b.with?'<div style="font-size:11px" class="muted">'+esc(b.with)+'</div>':'')+
      sec(de(b)?'Stand':'Where we left things',b.last)+
      sec(de(b)?'Unternehmen':'Company',b.facts)+
      sec(de(b)?'Aktuelles':'Recent news',b.news)+
      sec(de(b)?'Namen zum Ansprechen':'Names to raise',b.names)+
      sec(de(b)?'Drei Fragen':'Three questions',b.questions)+
      (b.built?'<div class="muted" style="font-size:10px;margin-top:6px">Built '+fmtDe(String(b.built).slice(0,10))+'</div>':'');
  };
  const hr='<hr style="border:0;border-top:1px solid var(--lgray);margin:10px 0">';
  el.innerHTML=(up.length?up.map(one).join(hr):'<h4>Call brief</h4><div class="muted" style="font-size:11px">No upcoming call.</div>')+
    (past.length?'<details style="margin-top:8px"><summary class="muted" style="font-size:11px;cursor:pointer">Earlier briefs ('+past.length+', kept 3 months)</summary>'+past.map(one).join(hr)+'</details>':'');
}
