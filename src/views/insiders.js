// Former companies of a contact (Leif 03.12.2026, Peter M. Laube): the person's career, one firm per line
// ("Firm, role, years"), is matched against the CRM's organisations. The person page links the firms that are
// in the CRM; an organisation's page lists the contacts who worked there. Loaded on demand.
import {S, dispName, findRec, fixUml, liveOnly} from '../state.js';
import {esc, foldSearch, normName} from '../util.js';
import {shareTokens} from '../shares.js';

export const careerLines=p=>String(p&&p.career||'').split(/\r?\n|;/).map(x=>x.trim()).filter(Boolean);
const words=s=>new Set(foldSearch(normName(s)).split(/[^a-z0-9]+/).filter(Boolean));
function firmOf(line){return line.split(/[,(]/)[0].trim()}
export function orgMatches(line,o){
  const f=firmOf(line),a=foldSearch(normName(f)),b=foldSearch(normName(dispName(o)||''));
  if(!a||!b)return false;if(a===b)return true;
  const tok=shareTokens(o);if(!tok.length)return false;const w=words(f);return tok.every(k=>w.has(k));
}
const orgs=()=>liveOnly([...(S.companies||[]),...(S.advisors||[])]);
const link=r=>'<b style="cursor:pointer;text-decoration:underline dotted" data-click="openRec|'+r.id+'|$e">'+esc(fixUml(dispName(r)))+'</b>';
export function fillInsiders(r){
  const el=document.getElementById('insiderBox');if(!el)return;
  if(r.kind==='person'){
    const ls=careerLines(r);if(!ls.length){el.remove();return}
    const os=orgs();
    el.innerHTML='<h4>Former companies</h4>'+ls.map(l=>{const m=os.find(o=>orgMatches(l,o));
      return '<div style="font-size:11px;margin-bottom:2px">'+esc(fixUml(l))+(m?' &middot; in CRM: '+link(m)+(m.stage?' <span class="muted">'+esc(m.stage)+'</span>':''):'')+'</div>'}).join('');
    return;
  }
  const hits=[];liveOnly(S.people||[]).forEach(p=>{if(p.orgId===r.id)return;careerLines(p).forEach(l=>{if(orgMatches(l,r))hits.push({p,l})})});
  if(!hits.length){el.remove();return}
  el.innerHTML='<h4>Contacts who worked here</h4>'+hits.map(h=>{const o=h.p.orgId?findRec(h.p.orgId):null;
    return '<div style="font-size:11px;margin-bottom:2px">'+link(h.p)+(o?' <span class="muted">('+esc(fixUml(dispName(o)))+')</span>':'')+' &middot; '+esc(fixUml(h.l))+'</div>'}).join('');
}
