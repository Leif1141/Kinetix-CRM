// Reads a mail signature into contact fields (Leif 07.11.2026: a reply with a full signature from a
// new firm sat unassigned in Inbox). Returns null unless the sender's full name stands on its own line and a phone
// number or a postal address follows it; the record it feeds is marked for review, never trusted blindly.
const norm=s=>String(s||'').toLowerCase().replace(/[^a-zäöüß ]+/g,' ').replace(/\s+/g,' ').trim();
const sp=s=>String(s||'').replace(/\s+/g,' ').trim();
const PH=/^(?:t|tel\.?|telefon|phone|fon|p|office|direct|durchwahl)\s*[:.]?\s*(\+?\d[\d\s()\/.-]{6,})$/i;
const MO=/^(?:m|mob\.?|mobil|mobile|handy|cell)\s*[:.]?\s*(\+?\d[\d\s()\/.-]{6,})$/i;
const FX=/^(?:f|fax)\s*[:.]?\s*\+?[\d\s()\/.-]{6,}$/i;
const ADR=/^(.*?[A-Za-zäöüß.]\s?\d+\s?[a-z]?(?:\s?-\s?\d+[a-z]?)?)\s*[,|·]?\s*(?:D-)?(\d{5})\s+([A-ZÄÖÜ][^\d,|·]+)$/;
const ZIPC=/^(?:D-)?(\d{5})\s+([A-ZÄÖÜ][^\d,|·]+)$/;
const STREETL=/^[A-ZÄÖÜ][^@:]*?\s?\d+\s?[a-z]?(?:\s?-\s?\d+[a-z]?)?$/;
const STOP=/^(haftungsausschluss|disclaimer|diese e-?mail|this e-?mail|ust|amtsgericht|registergericht|hrb\b|handelsregister|geschäftsführ(?:er|ung)\s*:|sitz der|am \d{1,2}\.\d{1,2}\.|von:|from:|-{2,}\s*original)/i;
const FIRMISH=/\b(gmbh|ag|kg|se|mbh|ug|e\.?\s?v\.?|partner|partners|consulting|beratung|group|gruppe|holding|capital|bank|kanzlei|& co)\b/i;
// A display name of a portal, team or department is no person's name (Leif 29.12.2026)
const NOPERSON=/\b(plat+form|portal|newsletter|matchmaker|team|support|service|redaktion|sekretariat|vertrieb|marketing|notifications?|kundenservice|debt|lending|office)\b/i;

// "Königer, Michael" (Outlook display name, surname first) is matched as "Michael Königer" (Leif 14.12.2026)
// Two full names ("Ronny Unger, Heiko Unger") stay as they are; only "Surname, First name(s)" turns round.
export function displayToName(n){const t=String(n||'').trim(),m=t.match(/^([^,@]+),\s*([^,@]+)$/);if(!m)return t;const w=x=>x.trim().split(/\s+/).length;if(/^(jr|sr|ii|iii|phd|mba)\.?$/i.test(m[2].trim()))return t;return w(m[1])>1&&w(m[2])>1?t:m[2].trim()+' '+m[1].trim()}
export function parseSignature(text,name){
  const nn=norm(displayToName(name));
  if(!nn||nn.indexOf(' ')<0)return null;
  const lines=String(text||'').split(/\r?\n/).map(l=>{let x=l.replace(/ /g,' ');try{x=decodeURIComponent(x)}catch(e){}return x.trim()}).filter(Boolean);
  const i=lines.findIndex((l,n)=>n>0&&(norm(l)===nn||norm(l).startsWith(nn+' ')));
  if(i<0)return null;
  const out={name:sp(displayToName(name))},other=[];
  const tail=lines.slice(i+1,i+18);
  for(let j=0;j<tail.length;j++){
    const l=tail[j];let m;
    if(STOP.test(l))break;
    const li=l.match(/https?:\/\/(?:[a-z]+\.)?linkedin\.com\/in\/[^\s<>&"\/]+\/?/i);
    if(li){out.linkedin=li[0];continue}
    if((m=l.match(MO))){if(!out.mobile)out.mobile=sp(m[1]);continue}
    if(FX.test(l))continue;
    if((m=l.match(PH))){if(!out.phone)out.phone=sp(m[1]);continue}
    if((m=l.match(ADR))&&!out.zip){out.street=sp(m[1]);out.zip=m[2];out.city=sp(m[3]);continue}
    if((m=l.match(ZIPC))&&!out.zip){out.zip=m[1];out.city=sp(m[2]);const prev=other[other.length-1];if(prev&&STREETL.test(prev)){out.street=prev;other.pop()}continue}
    if(/@|www\.|https?:/i.test(l))continue;
    // an image placeholder (logo file, cid:) is never a title or a firm (Leif 26.11.2026, Raab)
    if(/^\[.*\]$|cid:|\.(?:jpe?g|png|gif|bmp|svg|webp)\b/i.test(l))continue;
    if(/[a-zäöü]/i.test(l)&&l.length<90)other.push(l);
  }
  if(!(out.phone||out.mobile||out.zip))return null;
  if(other.length>=2){out.title=other[0];out.firm=other[1]}
  else if(other.length===1){if(FIRMISH.test(other[0]))out.firm=other[0];else out.title=other[0]}
  if(out.firm)out.firm=out.firm.replace(/[.\s]+$/,'');
  return out;
}
// A sender whose display name is only the address (s.koenig@...): the signature line whose surname matches the
// address, and whose first name fits the initial if the address gives one, is the name (Leif 07.12.2026, FSG).
const fold=s=>norm(s).replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/ß/g,'ss');
export function noPersonName(s){return FIRMISH.test(String(s||''))||NOPERSON.test(String(s||''))}
export function looksName(s){const t=String(s||'').trim();return !!t&&!/@|\d/.test(t)&&/^[A-ZÄÖÜ][^\s,]+(?:\s+[A-ZÄÖÜa-zäöü.'-]+){1,3}$/.test(t)&&!FIRMISH.test(t)&&!NOPERSON.test(t)}
export function signatureByAddress(text,addr){
  const lp=fold(String(addr||'').split('@')[0].replace(/[._-]+/g,' '));if(!lp)return null;
  const parts=lp.split(' ').filter(Boolean),sur=parts[parts.length-1],ini=parts.length>1?parts[0]:'';
  if(sur.length<3)return null;
  const lines=String(text||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  for(const l of lines){
    if(!looksName(l))continue;
    const w=fold(l).split(' ').filter(x=>!/^(dr|prof|ing|dipl)$/.test(x));
    if(w[w.length-1]!==sur)continue;
    if(ini&&!w[0].startsWith(ini))continue;
    const sig=parseSignature(text,l);if(sig)return sig;
  }
  return null;
}
// "mittelstand-denken.de" -> "Mittelstand Denken", the name used when the signature names no firm
export function firmFromDomain(dom){
  const base=String(dom||'').split('.').slice(0,-1).join(' ').replace(/[-_]+/g,' ');
  return base.replace(/\b\w/g,c=>c.toUpperCase());
}

// Before a signature fills an existing person: a "title" that is the name, the firm, a bank or chamber, a
// greeting, an address line or only a degree is dropped; "Firma | Straße 1" keeps the street; "München • Germany"
// keeps the city; a mobile number read as office phone moves to mobile (Leif 14.12.2026, backfill of 70 contacts).
const BADT=/(gmbh|\bag\b|\bkg\b|bank|sparkasse|kammer|\bihk\b|deutschland|germany|standort|^team\b|gruß|gruss|regards|fragen|durchwahl|floor|avenue|straße|strasse|unternehmensservice|unternehmerbörse|\bdub\b|^notar\b|^(dipl|diplom|bachelor|master|b\.?\s?sc|b\.?\s?a\.?|m\.?\s?sc|mba|phd|dr\.?-?ing)\b|^dr\.)/i;
const MOB=/^\s*(\+49\s*\(?0?\)?\s*|0)1[5-7]\d/;
export function cleanSig(sig,name){
  if(!sig)return sig;
  const s={...sig},sur=String(name||'').trim().split(/\s+/).pop().toLowerCase();
  if(s.title){let t=s.title.replace(/^[\s\-\u200b(]+|[\s\-\u200b)]+$/g,'').split('|')[0].trim();
    if(!t||(sur&&t.toLowerCase().includes(sur))||BADT.test(t)||/^(B\.?Sc\.?|MBA|PhD|[ \/.])+$/i.test(t))delete s.title;else s.title=t}
  if(s.street)s.street=s.street.split('|').pop().trim();
  if(s.city)s.city=s.city.split(/\s*[●•·]\s*/)[0].trim();
  if(s.phone&&MOB.test(s.phone)){if(!s.mobile)s.mobile=s.phone;delete s.phone}
  return s;
}
