import {addrParts} from './addr.js';
import {allRecs} from './state.js';
import {BL_ABBR, shortLoc} from './util.js';

// Federal state (Bundesland) from the postcode (Leif 29.12.2026). RUNS: first postcode of each run in hex, then the
// index of the state; a run lasts until the next one starts. Built from openplzapi.org, a postcode shared by two
// states goes to the one with more places.
const LAND=['Baden-Württemberg','Bayern','Berlin','Brandenburg','Bremen','Hamburg','Hessen','Mecklenburg-Vorpommern','Niedersachsen','Nordrhein-Westfalen','Rheinland-Pfalz','Saarland','Sachsen','Sachsen-Anhalt','Schleswig-Holstein','Thüringen'];
const RUNS='42b.c;799.3;a41.c;be2.3;1007.c;11f8.f;1223.c;131f.3;17dc.d;199c.f;19da.d;1c96.f;1eef.c;1ef2.f;1f10.c;1f13.f;1f31.c;1f33.f;1f78.c;2783.2;30f1.3;310b.2;3883.3;3cd1.2;3d5f.3;4289.7;4374.3;439d.7;43ae.3;43b0.7;43b9.3;43c4.7;4b6d.3;4baa.7;4e7f.5;522f.e;5251.5;52e1.8;53d9.e;5412.8;5414.e;546e.8;5619.5;5661.e;5663.5;5681.e;5683.5;593c.e;5d73.7;5e27.e;6609.8;6b6a.e;6b6b.5;6bb0.4;6bd7.8;6e23.4;7076.8;72e2.d;72ff.8;7d31.9;7e69.8;7e71.9;8545.6;862a.8;8637.6;866e.9;8696.6;8e34.f;90d1.8;915d.6;91bc.f;9224.8;9327.9;933b.8;9340.9;9341.8;9656.d;9676.8;97a4.d;9d12.9;bd47.8;bd5d.9;bd60.8;bd65.9;bd68.8;bd6d.9;bd73.8;bdb5.9;bfb2.8;c145.9;c19d.8;c3ce.9;c98e.a;c9bb.9;d0b0.a;d164.9;d173.a;d187.9;d412.a;d7ce.6;d7d9.a;def0.9;e0ae.a;e2e9.9;eb96.6;f8fb.1;fb1b.6;fcf2.0;fcf4.6;10016.a;10035.6;10057.a;1005b.6;1005d.a;100b7.6;1023f.b;103b2.a;103ea.b;10521.a;10a3f.0;10ba7.6;10bae.0;10c0f.6;10c73.0;10e77.6;10e7a.0;10f24.6;10f33.0;10f6b.6;10f75.0;10f85.6;10f8a.0;10f8d.6;1121d.0;12bb6.a;12f54.0;139cb.1;157ed.0;15843.1;15853.0;15855.1;15894.0;15c8f.1;15dae.0;16122.1;17903.f;17b2e.1;17e55.0;17e64.1;17e68.0;17e6d.1;17e82.0;180df.f'.split(';').map(x=>{const [a,s]=x.split('.');return [parseInt(a,16),parseInt(s,16)]});
export function landOfZip(zip){
  if(!/^\d{5}$/.test(String(zip||'')))return '';
  const z=+zip;let s=-1;
  for(const [a,b] of RUNS){if(a>z)break;s=b}
  return s<0?'':LAND[s];
}
const HOME=/^(de|germany|deutschland|other)?$/i;
// A five-digit postcode abroad (Paris, New York) has no Bundesland: country field, phone prefix and address say so.
const abroad=r=>!/^(de|germany|deutschland)$/i.test(String(r.geo||'').trim())&&(!HOME.test(String(r.geo||'').trim())||/^(\+|00)(?!\s*49)\d/.test(String(r.phone||r.mobile||'').trim())||/\b(USA|France|Frankreich|Schweden|Sweden|Italy|Italien|Spain|Spanien)\b/i.test(r.address||'')||/, [A-Z]{2}$/.test(addrParts(r).city||''));
// No postcode: the state of other records in the same town, when they agree.
function landOfTown(r){
  const c=(addrParts(r).city||'').toLowerCase();if(c.length<3)return '';
  const seen=new Set();allRecs().forEach(x=>{if(x!==r&&!abroad(x)){const p=addrParts(x);if(p.zip&&(p.city||'').toLowerCase()===c){const l=landOfZip(p.zip);if(l)seen.add(l)}}});
  return seen.size===1?[...seen][0]:'';
}
// "Town, Bundesland" with the state written out (Leif 29.12.2026). A city state stands once; abroad keeps the country code.
const FULL={};LAND.forEach(l=>{const a=BL_ABBR[l.toLowerCase()];if(a)FULL[a]=l});
export function placeOf(r){
  const s=shortLoc(r),i=s.lastIndexOf(', '),town=(i<0?s:s.slice(0,i)).trim(),ab=i<0?'':s.slice(i+2);
  if(!town)return '';
  const land=r.state||(abroad(r)?'':landOfZip(addrParts(r).zip))||FULL[ab]||ab;
  return town+(land&&land!==town?', '+land:'');
}
export function landOf(r){return !r?'':r.state?r.state:abroad(r)?'':landOfZip(addrParts(r).zip)||(addrParts(r).zip?'':landOfTown(r))}
