// Owners spoken to (Leif 01.01.2027): target companies with a call or meeting in the week, once per company.
// A mail an owner or managing director wrote counts too (Leif 02.01.2027: "emails counts too"): only with a recorded role,
// no automatic replies and no mail he wrote to a partner. A mail nobody answered is no conversation.
// An owner or managing director counts. Anyone whose recorded title says otherwise (sales, assistant) does not.
// Without a recorded role the conversation counts and is marked. A talk with an adviser about a target is none.
import {S, foldConv, liveOnly, meetMode, orgPeople, tType, withRenderCache} from './state.js';
import {isNoticeMail, today} from './util.js';

const OWNER_RE=/gesch(ä|ae)ftsf(ü|ue)hr|gesch(ä|ae)ftsleitung|inhaber|gesellschafter|gr(ü|ue)nder|vertretungsberechtigt|\bvorstand(?!s?-?assist)|\bvorst(ä|ae)nd|\bceo\b|\bcoo\b|\bcfo\b|managing (director|partner)|general manager|\bowner\b|founder/i;
const STAFF_RE=/assist|sekret|secretary|referent/i;
const OTHER_RE=/vertrieb|sales|account manager|produktmanager|product manager|technischer leiter|einkauf|prokurist/i;
export function roleKind(title){
  const t=String(title||'').trim();
  if(!t||/rolle offen|unbekannt|unknown/i.test(t))return 'unknown';
  if(STAFF_RE.test(t))return 'other';
  return OWNER_RE.test(t)?'owner':'other';
}
export const AUTO_RE=/automatische antwort|abwesend|abwesenheit|out of office|automatic reply|auto-reply|autoreply|unzustellbar|undeliverable/i;
const ownerMail=t=>t.dir==='in'&&tType(t)==='Email'&&!AUTO_RE.test(t.subject||'')&&!/weitergeleitet|forwarded/i.test(t.subject||'')&&!isNoticeMail(t);
const low=s=>String(s||'').toLowerCase();
// one Granola note can lie on several records under the same id with a suffix
const noteId=k=>{const m=/^(granola_[0-9a-z]{6,}|gr_[0-9A-Za-z_-]{10,})/.exec(k);return m?m[1].replace(/^(granola_[0-9a-z]+)_.*$/,'$1'):k};
const bare=n=>low(n).replace(/\b(dr|prof|dipl|ing)\.?(?=[\s-])/g,'').replace(/\s+/g,' ').trim();

function adviserIndex(ws,we){
  const ids=new Set(),names=[];
  const advs=liveOnly(S.advisors||[]),advIds=new Set(advs.map(a=>a.id));
  const ppl=liveOnly(S.people||[]).filter(p=>advIds.has(p.orgId));
  [...advs,...ppl].forEach(r=>Object.entries(r.touches||{}).forEach(([k,t])=>{const d=String(t.date||'').slice(0,10);if(d>=ws&&d<we&&meetMode(t))ids.add(noteId(k))}));
  ppl.forEach(p=>{const n=bare(p.name);if(n.split(' ').length>1)names.push(n)});
  return {ids,names};
}
// the people of the company named in the text: full name, or the surname after mit / Herr / Frau
function namedIn(txt,ppl){
  const s=bare(txt);
  return ppl.filter(p=>{const n=bare(p.name),last=n.split(' ').pop();if(!n||last.length<3)return false;
    if(n.includes(' ')&&s.includes(n))return true;
    return ['mit ','herr ','herrn ','frau '].some(w=>{const i=s.indexOf(w+last);return i>=0&&!/[\p{L}-]/u.test(s[i+w.length+last.length]||'')})});
}
export function ownersSpoken(cos,ws,we){return withRenderCache(()=>spoken(cos,ws,we))}
function spoken(cos,ws,we){
  const out=[],end=today();let adv=null;
  cos.forEach(c=>{
    const ppl=orgPeople(c),days={};
    const add=(r,person)=>Object.entries(r.touches||{}).forEach(([k,t])=>{
      const d=String(t.date||'').slice(0,10);if(d<ws||d>=we||d>end||!meetMode(t))return;
      (days[d]=days[d]||[]).push({k,t,person});
    });
    add(c,null);ppl.forEach(p=>add(p,p));
    let best=null;
    Object.keys(days).sort().forEach(d=>{
      adv=adv||adviserIndex(ws,we);
      const who=new Set();let rest=days[d].filter(x=>{
        if(x.person){who.add(x.person);return true}
        if(adv.ids.has(noteId(x.k)))return false;
        const s=bare(x.t.subject);
        const own=namedIn(x.t.subject,ppl);own.forEach(p=>who.add(p));
        return own.length>0||!adv.names.some(n=>s.includes(n));
      });
      if(!rest.length)return;
      const kinds=[...who].map(p=>({p,k:roleKind(p.title)}));
      let hit=kinds.find(x=>x.k==='owner')||kinds.find(x=>x.k==='unknown');
      if(kinds.length&&!hit)return;
      // nobody recorded: a job title in the subject still tells who it was
      if(!hit){if(rest.every(x=>OTHER_RE.test(x.t.subject||'')&&!OWNER_RE.test(x.t.subject||'')))return;hit={p:null,k:rest.some(x=>OWNER_RE.test(x.t.subject||''))?'owner':'unknown'}}
      const t=foldConv(rest.map(x=>x.t))[0];
      const e={rec:c,date:t.date,unsure:hit.k!=='owner',text:(meetMode(t)==='meeting'?'Meeting':'Call')+(hit.p?': '+hit.p.name+(hit.p.title?', '+hit.p.title:''):': '+String(t.subject||'').replace(/^📞\s*/,''))+(hit.k==='owner'?'':' · role not recorded')};
      if(!best||(best.unsure&&!e.unsure)||(best.unsure===e.unsure))best=e;
    });
    if(!best)ppl.forEach(p=>{if(roleKind(p.title)!=='owner')return;Object.values(p.touches||{}).forEach(t=>{
      const d=String(t.date||'').slice(0,10);
      if(d>=ws&&d<we&&d<=end&&ownerMail(t)&&(!best||t.date>best.date))best={rec:c,date:t.date,unsure:false,text:'Email: '+p.name+', '+p.title};
    })});
    if(best)out.push(best);
  });
  return out;
}
