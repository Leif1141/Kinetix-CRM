import {fold} from '../contacts.js';
import {dispName, orgPeople, personAddrs, touchList, whoName} from '../state.js';

// Adding someone from a mail comes with a suggestion where the CRM or the mail names the person (Leif 30.12.2026).
const TITLE=/^(dr|prof|dipl|ing|mba|med|jur)\b/i;
const STOP=new Set(['herr','herrn','frau','mail','mails','an','hallo','lieber','liebe','sehr','geehrter','geehrte','dear','call','mit','von','bei','geschäftsführer','inhaber','gf','the','best','regards','grüße','gruß','und','gmbh','kg','ag']);
const bare=n=>String(n||'').split(/\s+/).filter(w=>w&&!TITLE.test(w));
export const nameKey=n=>bare(n).map(fold).join(' ').replace(/[^a-z ]/g,'').trim();
// Does this first and last name fit the part before the @? m.muster, mmuster, muster, max.muster, muster.m
export function fitsAddr(addr,last,first){
  const p=fold(String(addr||'').split('@')[0]).split(/[._-]+/).map(x=>x.replace(/[^a-z]/g,'')).filter(Boolean);
  const L=fold(last).replace(/[^a-z]/g,''),F=fold(first).replace(/[^a-z]/g,'');if(L.length<3||!p.length)return false;
  if(p.length===1){const s=p[0];return s===L||(F?[F+L,F[0]+L,L+F,L+F[0]].includes(s):L.length>3&&s.slice(1)===L)}
  const a=p[0],b=p.slice(1).join('');return (b===L&&(!F||F.startsWith(a)))||(a===L&&(!F||F.startsWith(b)));
}
// The name in a running text: the word that fits the address, with the title and first name in front of it
function nameInText(text,addr){
  const w=String(text||'').split(/\s+/);let half='';
  for(let i=0;i<w.length;i++){
    const last=w[i].replace(/^[("'„]+|[)"'“.,;:!?]+$/g,'');if(!/^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]{2,}$/.test(last))continue;
    const front=[];
    for(let k=i-1;k>=0&&front.length<4;k--){
      const x=w[k].replace(/^[("'„]+/,''),ttl=/^(Dr|Prof|Dipl|Ing)\.?(-Ing\.?)?$/.test(x),ini=/^[A-ZÄÖÜ]\.$/.test(x);
      if(!ttl&&!ini&&(!/^[A-ZÄÖÜ][a-zäöüß]+(-[A-ZÄÖÜ][a-zäöüß]+)?$/.test(x)||STOP.has(x.toLowerCase())))break;
      front.unshift(x);
    }
    const first=front.find(x=>!TITLE.test(x))||'';
    if(!fitsAddr(addr,last,first))continue;
    if(first)return [...front,last].join(' ');
    if(!half&&i-1-front.length<0)half=[...front,last].join(' '); // the preview starts after "Hallo Herr"
    if(!half&&/^(Herrn?|Frau|Mr\.?|Ms\.?|Mrs\.?)$/.test(w[i-1-front.length]||''))half=[...front,last].join(' ');
  }
  return half;
}
export const samePerson=(org,name)=>{const k=nameKey(name);return k&&org?orgPeople(org).find(p=>nameKey(p.name)===k)||null:null};
// {name, person, from}: person when he is already on the organisation, without this address
export function suggestPerson(addr,org,mail){
  if(!addr)return {name:'',person:null,from:''};
  if(org){
    const free=orgPeople(org).filter(p=>!personAddrs(p).includes(addr));
    const hit=free.filter(p=>{const b=bare(p.name);return b.length>1&&fitsAddr(addr,b[b.length-1],b[0])});
    if(hit.length===1)return {name:hit[0].name,person:hit[0],from:'person'};
    const t=nameInText([org.nextAction,org.contact,org.lastSummary,org.ownership,org.notes,org.description,...touchList(org).slice(0,40).map(x=>x.subject+' '+(x.prev||''))].filter(Boolean).join(' \n '),addr);
    if(t&&bare(t).length>1)return {name:t,person:null,from:'record'};
  }
  const m=nameInText([mail&&mail.prev,mail&&mail.note,mail&&mail.subject].filter(Boolean).join(' \n '),addr);
  if(m)return {name:m,person:null,from:'mail'};
  const g=whoName(addr);return {name:g.includes('@')?'':g,person:null,from:g.includes('@')?'':'address'};
}
export const suggestText=(s,org)=>s.person?s.person.name+' is already at '+dispName(org)+'; the address is added there.':{record:'Suggestion: this name is on the record of '+(org?dispName(org):'')+'.',mail:'Suggestion: this name is in the mail.',address:'Suggestion: read from the address, please check.'}[s.from]||'No suggestion found. Enter the name, or cancel and use Assign for a general address.';
