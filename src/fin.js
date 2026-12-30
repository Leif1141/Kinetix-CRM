import {chanOf} from './state.js';
import {fmtDe} from './util.js';
import {cameFrom} from './shares.js';

// One home for how figures are shown (Leif 30.12.2026): value and margin in one ("5.5 (4.1%)"), gross profit instead
// of gross margin, where the figures come from in words, where the company was found. No file names anywhere.
const num=v=>{if(v==null||v==='')return null;const n=+v;return isNaN(n)?null:n};
const f1=v=>(Math.round(v*10)/10).toFixed(1);
export const pctOf=v=>v==null?null:f1(v*100)+'%';
export function amountPct(v,m){v=num(v);const p=pctOf(num(m));return v==null?(p||''):f1(v)+(p?' ('+p+')':'')}
const share=(v,rev)=>v==null||!rev?null:v/rev;
export function figures(c){
  const m=c.metrics||{},rev=num(c.revenue),ebitda=num(c.ebitda),ebit=num(c.ebit),gp=num(c.gp);
  return {rev,ebitda,ebit,gp,ebitdaM:mixed(c,'ebitda')?null:share(ebitda,rev),ebitM:mixed(c,'ebit')?null:share(ebit,rev),
    gpM:num(c.gm)!=null?num(c.gm):gp!=null&&num(m.gp)==null?share(gp,rev):num(m.gp),score:num(c.score)};
}
// finSrc.per says whether a figure is the family group or one company. A figure on another basis than revenue is
// marked and gets no margin on it (Leif 30.12.2026: "need to make that clear that its different sources").
const BASIS={group:'family group',single:'single company'};
export function mixed(c,k){const p=(c.finSrc||{}).per||{},b=p.revenue||p.ebitda;return k!=='revenue'&&p[k]&&b&&p[k]!==b?BASIS[p[k]]||'':''}
export function finCells(c){
  const x=figures(c),has=v=>v!=null;
  return [['revenue','Revenue',has(x.rev)?f1(x.rev):''],['ebitda','EBITDA',has(x.ebitda)?amountPct(x.ebitda,x.ebitdaM):''],
    ['ebit','EBIT',has(x.ebit)?amountPct(x.ebit,x.ebitM):''],['gp','Gross profit',amountPct(x.gp,x.gpM)],
    ['score','Score',has(x.score)?String(Math.round(x.score)):'not scored'],['verdict','Verdict',c.verdict||'']].filter(r=>r[2]!=='').map(r=>r.concat(mixed(c,r[0])));
}
// finSrc.kind: profile (detailed company profile), master (MASTER Scoring), adviser, leif. Older stamps are read by meaning.
const KIND={profile:'Detailed profile',master:'MASTER Scoring file',adviser:'Adviser or management',leif:'Leif'};
export function finSource(c){
  const s=c.finSrc||{},x=figures(c);
  if(x.rev==null&&x.ebitda==null&&x.ebit==null&&x.gp==null&&x.gpM==null)return '';
  const k=s.kind||(s.lock?(/profil/i.test(s.by||'')?'profile':/leif/i.test(s.by||'')?'leif':'adviser'):(c.metrics||{}).row?'master':'');
  return KIND[k]?KIND[k]+(s.date&&(s.kind||s.lock)?', '+fmtDe(s.date):'')+(BASIS[(s.per||{}).revenue]?', '+BASIS[s.per.revenue]:''):'';
}
export function foundVia(c){
  const ch=chanOf(c),via=c.channelVia||'',plus=(a,b)=>b&&!a.toLowerCase().includes(b.toLowerCase())?a+', '+b:a;
  if(ch==='Trade fair')return /^(messe|fair|trade fair)?$/i.test(via)?'Trade fair':plus('Trade fair',via);
  if(cameFrom(c))return plus(ch==='Bank'?'Bank':'Adviser',via);
  if(['Network / referral','Platform','Bank','Advertisement','Inbound','Tax adviser / auditor'].includes(ch))return plus(ch,via);
  const m=c.metrics||{},listed=m.row||m.list||num(c.score)!=null;
  if(ch==='Partner letter'&&!m.row&&via)return plus('Adviser',via);
  if(listed)return 'Long list';
  return via||c.channel==='M&A house / advisor'?plus('Adviser',via):'';
}
