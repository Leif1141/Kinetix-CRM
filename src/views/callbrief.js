// Call brief (Leif 30.11.2026): written the evening before every external call by the scheduled run
// "kinetix-call-brief" into callBriefs on the organisation (or the person without one) and shown here, on demand,
// so the app's start stays small. One entry: {at, title, with, lang, last[], facts[], news[], names[], questions[], built}
// and, once the call is held (Leif 04.12.2026), held (date), next[] (next steps, shown on top) and note (important note).
import {findRec} from '../state.js';
import {addDays, esc, fmtDe, today} from '../util.js';

export function briefsFor(r){
  if(!r)return [];
  const o=r.kind==='person'&&r.orgId?findRec(r.orgId):null;
  const all=[...(r.callBriefs||[]),...(o&&o.callBriefs||[])];
  // kept six months (Leif 04.12.2026, 08.12.2026: 183 days): upcoming ones first, past ones folded below
  const t=today(),from=addDays(t,-183);
  return all.filter(b=>b&&b.at&&String(b.at).slice(0,10)>=from).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}

// at is London time; shown as German time with its label (every time with CET/CEST)
function cetTime(at){
  try{
    const z=new Date(String(at).slice(0,16)+':00Z');
    const parts=(d,tz)=>{const q=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZoneName:'short'}).formatToParts(d);const v=k=>(q.find(x=>x.type===k)||{}).value||'';return {h:+v('hour'),m:+v('minute'),z:v('timeZoneName')}};
    const l=parts(z,'Europe/London'),off=(l.h*60+l.m)-(z.getUTCHours()*60+z.getUTCMinutes());
    const b=parts(new Date(z.getTime()-off*60000),'Europe/Berlin');
    return String(b.h).padStart(2,'0')+':'+String(b.m).padStart(2,'0')+' '+(b.z==='GMT+2'?'CEST':b.z==='GMT+1'?'CET':b.z);
  }catch(e){return String(at).slice(11,16)}
}
// currency as a sign, never as a code (Leif 04.12.2026): EUR 30-50m -> €30-50m, 10.000 EUR -> €10.000
export function curSign(x){return String(x).replace(/\b(EUR|USD|GBP)\s?(?=\d)/g,(m,c)=>({EUR:'€',USD:'$',GBP:'£'})[c])
  .replace(/(\d[\d.,]*(?:\s?(?:-|bis)\s?\d[\d.,]*)?)\s?(Mio\.|Mrd\.|m|bn|k)?\s?(EUR|USD|GBP)\b/g,(m,n,u,c)=>({EUR:'€',USD:'$',GBP:'£'})[c]+n+(u?(u==='Mio.'?'m':u==='Mrd.'?'bn':u):''))}
const sec=(h,l)=>l&&l.length?'<div style="margin-top:6px"><div style="font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#595959">'+h+'</div>'+
  l.map(x=>'<div style="font-size:12px;margin-top:2px">&bull; '+esc(curSign(x))+'</div>').join('')+'</div>':'';

export function fillBrief(r){
  const el=document.getElementById('callBrief');if(!el)return;
  const bs=briefsFor(r);if(!bs.length){el.remove();return}
  const de=b=>b.lang==='de';
  const t=today(),isPast=b=>!!b.held||String(b.at).slice(0,10)<t,up=bs.filter(b=>!isPast(b)).reverse(),past=bs.filter(isPast);
  const one=b=>{
    const when=String(b.at).slice(0,10),time=String(b.at).slice(11,16)?cetTime(b.at):'';
    return '<h4>Call brief &middot; '+fmtDe(when)+(time?' '+esc(time):'')+' &middot; '+esc(b.title||'')+'</h4>'+
      (b.held?'<div style="font-size:11px;font-weight:600">'+(de(b)?'Call geführt am ':'Call held on ')+fmtDe(String(b.held).slice(0,10))+'</div>':'')+
      (b.with?'<div style="font-size:11px" class="muted">'+esc(b.with)+'</div>':'')+
      (b.note?'<div style="font-size:12px;margin-top:6px;padding:4px 6px;border-left:3px solid #C00000;background:#FFF4F4"><b>'+(de(b)?'Wichtig: ':'Important: ')+'</b>'+esc(curSign(b.note))+'</div>':'')+
      sec(de(b)?'Nächste Schritte':'Next steps',b.next)+
      sec(de(b)?'Stand':'Where we left things',b.last)+
      sec(de(b)?'Unternehmen':'Company',b.facts)+
      sec(de(b)?'Aktuelles':'Recent news',b.news)+
      sec(de(b)?'Namen zum Ansprechen':'Names to raise',b.names)+
      sec(de(b)?'Drei Fragen':'Three questions',b.questions)+
      (b.built?'<div class="muted" style="font-size:10px;margin-top:6px">Built '+fmtDe(String(b.built).slice(0,10))+'</div>':'');
  };
  const hr='<hr style="border:0;border-top:1px solid var(--lgray);margin:10px 0">';
  el.innerHTML=(up.length?up.map(one).join(hr):'<h4>Call brief</h4><div class="muted" style="font-size:11px">No upcoming call.</div>')+
    (past.length?'<details style="margin-top:8px"><summary class="muted" style="font-size:11px;cursor:pointer">Earlier briefs ('+past.length+', kept 6 months)</summary>'+past.map(one).join(hr)+'</details>':'');
}
