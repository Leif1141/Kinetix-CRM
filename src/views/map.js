import {S, allOrgs, dispName, allRecs, findRec, fixUml, lastTouch, liveOnly, orgPeople, personOrg, primaryName, withRenderCache} from '../state.js';
import {daysAgo, esc, normName, toast} from '../util.js';
import {save} from '../store/firebase.js';
import {addrParts} from '../addr.js';
import {lib} from '../libs.js';


// ═══════════════════════════════════════════════════════════════
// RENDER ALL + INIT
// ═══════════════════════════════════════════════════════════════
export function cleanCity(s){
  s=(s||'').trim(); if(!s)return '';
  s=s.split(/\s*[\/;,|]\s*| und | & | \+ /)[0].trim();
  s=s.replace(/^(Raum|Region|Großraum)\s+/i,'').replace(/\s*\(.*?\)\s*/g,' ')
     .replace(/\s+i\.?\s*d\.?\s+\S+$/i,'')
     .replace(/\s+(i\.|im)\s+\S+$/i,'')
     .replace(/\s{2,}/g,' ').trim();
  return s;
}
// A location field that holds the full address ("Max-Planck-Str. 36-46, 27283 Verden", 122 records on 23.11.2026)
// gives its place after the postcode; the postcode makes the lookup unambiguous (Leif 23.11.2026, Nachbarschaft run).
const PLZ_CITY=/\b(?:D-)?(\d{5})\s+([A-Za-zÄÖÜäöüß][^,;|\/()\d]*)/;
export function recCity(r){const raw=r.city||r.location||'';const m=/\d/.test(raw)&&raw.match(PLZ_CITY);return cleanCity(m?m[2]:raw)}
export function recZip(r){if(r.zip&&/^\d{5}$/.test(String(r.zip).trim()))return String(r.zip).trim();const m=[r.city,r.location,r.address].map(x=>(x||'').match(PLZ_CITY)).find(Boolean);return m?m[1]:''}
const GEO_CTRY={CH:'Switzerland',AT:'Austria',UK:'United Kingdom',FR:'France',NL:'Netherlands',LU:'Luxembourg',US:'USA'};
function isDE(r){return !r.geo||r.geo==='DE'||/^germany$/i.test(r.geo)}
// one key per place: München and Munich, Malmö and Malmo, "Landau" and "Landau in der Pfalz", "Ulm" and "Ulm-Einsingen"
const CITY_EN={munich:'munchen',cologne:'koln',nuremberg:'nurnberg',gothenburg:'goteborg'};
export function cityKey(c){
  const f=cleanCity(c).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ae/g,'a').replace(/oe/g,'o').replace(/ue/g,'u').replace(/ß/g,'ss');
  const t=f.split(/[\s\-.,()]+/).filter(Boolean);if(!t.length)return '';
  const k=/^(bad|st|sankt|neu)$/.test(t[0])&&t[1]?t[0]+' '+t[1]:t[0];
  return CITY_EN[k]||k;
}
export function locFocus(c){const g=cityLL(c);if(!g||!locMap){toast('No geocode for '+c);return}locMap.setView(g,12);document.getElementById('locMap').scrollIntoView({behavior:'smooth',block:'start'})}
export function cityLL(c){return (S.geoCache||{})[(c||'').toLowerCase()]||null}
export function addrKey(r){if(!r)return null;const a=(r.address||'').trim();if(!a||!/\d/.test(a))return null;const c=cleanCity(r.city||r.location||'');return ('addr:'+a+(c&&!a.toLowerCase().includes(c.toLowerCase())?', '+c:'')).toLowerCase().replace(/[.#$\/\[\]]/g,'_')}
export function addrQuery(r){let a=(r.address||'').split(/[;|]|\.\s*Weitere|\s+Weitere Standorte/i)[0].replace(/\(.*?\)/g,'').trim();const city=cleanCity(r.city||r.location||'');if(city&&!a.toLowerCase().includes(city.toLowerCase()))a+=', '+city;const ctry=(r.geo&&r.geo!=='DE')?({CH:'Switzerland',AT:'Austria',UK:'United Kingdom',FR:'France',NL:'Netherlands',LU:'Luxembourg',US:'USA'}[r.geo]||''):'Germany';return a+(ctry?', '+ctry:'')}
export function addrLL(r){const k=addrKey(r);return k?((S.geoCache||{})[k]||null):null}
export function distKm(a,b){const R=6371,t=x=>x*Math.PI/180;
  const dLat=t(b[0]-a[0]),dLon=t(b[1]-a[1]);
  const h=Math.sin(dLat/2)**2+Math.cos(t(a[0]))*Math.cos(t(b[0]))*Math.sin(dLon/2)**2;
  return 2*R*Math.asin(Math.sqrt(h));}
export const MEET_RE=/kaffee|coffee|treffen|pers[oö]nlich|vorbeikommen|besuch|vor ort|wenn ich (da|dort|in)\b|sobald ich|lunch|mittagessen|meet in person|come by|drop by|in t[oó]uch once/i;
export function meetSignal(r){return MEET_RE.test(((r.nextAction||'')+' '+(r.notes||'')+' '+(r.detail||'')+' '+(r.lastSummary||'')))}
export function nearRecords(city,km){return withRenderCache(()=>nearRecs(city,km))}
function nearRecs(city,km){
  const ll=cityLL(city); if(!ll)return null;
  const out=[];
  locGroups('').forEach(g=>{
    // distance = nearest of the org city and its people's cities
    const cities=[g.city].concat(g.people.map(recCity)).filter(Boolean);
    let best=null,bc='';
    cities.forEach(c=>{const ge=cityLL(c);if(!ge)return;const d=distKm(ll,ge);if(best===null||d<best){best=d;bc=c}});
    if(best===null||best>km)return;
    const r=g.rec;
    const open=!!((r.nextAction&&r.nextAction.trim())||g.people.some(p=>p.nextAction&&p.nextAction.trim()));
    const meet=meetSignal(r)||g.people.some(meetSignal);
    const lts=[lastTouch(r)].concat(g.people.map(lastTouch)).filter(Boolean).sort().reverse();
    out.push({r,g,city:bc,km:Math.round(best),open,meet,lt:lts[0]||null});
  });
  out.sort((a,b)=>(b.meet-a.meet)||(b.open-a.open)||(a.km-b.km));
  return out;
}
export function nearbyBriefing(){
  const city=cleanCity(document.getElementById('locNear').value);
  const km=+document.getElementById('locKm').value||75;
  const onlyOpen=document.getElementById('locOnlyOpen').checked;
  const box=document.getElementById('locNearOut');
  if(!city){box.innerHTML='<p class="muted" style="padding:12px">Ort eingeben.</p>';return}
  let rows=nearRecords(city,km);
  if(rows===null){box.innerHTML='<p class="muted" style="padding:12px">'+esc(city)+' ist noch nicht geocodiert. Erst auf "Geocode new cities" klicken.</p>';return}
  if(onlyOpen)rows=rows.filter(x=>x.open);
  if(!rows.length){box.innerHTML='<p class="muted" style="padding:12px">Nobody within '+km+' km.</p>';return}
  const GRP=x=>x.r.kind==='target'?'Targets':x.r.kind==='advisor'?'Advisers and partners':'Contacts';
  const g={};rows.forEach(x=>{(g[GRP(x)]=g[GRP(x)]||[]).push(x)});
  let html='',txt='Within '+km+' km of '+city+':\n';
  ['Targets','Advisers and partners','Contacts'].forEach(k=>{
    if(!g[k])return;
    html+='<div style="padding:8px 12px;border-bottom:1px solid #E8E8EC"><b>'+k+' ('+g[k].length+')</b></div>';
    txt+='\n'+k+':\n';
    g[k].forEach(x=>{
      const age=x.lt?daysAgo(x.lt)+' Tage her':'kein Kontakt';
      const na=(x.r.nextAction&&x.r.nextAction.trim())||(x.g.people.map(p=>p.nextAction||'').find(s=>s.trim()))||'';
      const ppl=x.g.people.map(p=>'<span style="cursor:pointer" data-click="openRec|'+p.id+'|$e">'+esc(fixUml(p.name))+(p.title?' <span class="muted">('+esc(fixUml(p.title))+')</span>':'')+'</span>').join(', ');
      const who=ppl||(x.g.contact?'<span class="muted">'+esc(fixUml(x.g.contact))+'</span>':'');
      html+='<div style="padding:7px 12px;border-bottom:1px solid #F2F2F5;border-left:4px solid '+x.g.cat[1]+'">'
        +'<span style="cursor:pointer;font-weight:600" data-click="openRec|'+x.r.id+'|$e">'+esc(x.g.name)+'</span>'
        +' <span class="chip" style="background:'+x.g.cat[1]+';color:#fff">'+esc(x.g.cat[0])+'</span>'
        +(who?' '+who:'')
        +' <span class="chip">'+esc(x.city)+' · '+x.km+' km</span>'
        +(x.meet?' <span class="chip" style="background:#C00000;color:#fff">Treffen offen</span>':'')
        +' <span class="muted" style="font-size:11px">'+age+'</span>'
        +(na?'<div class="muted" style="font-size:12px;margin-top:2px">'+esc(na.slice(0,170))+'</div>':'')
        +'</div>';
      const names=x.g.people.map(p=>fixUml(p.name)).join(', ')||fixUml(x.g.contact||'');
      txt+='- '+x.g.name+(names?' ('+names+')':'')+', '+x.city+', '+x.km+' km, '+age
        +(x.meet?' [Treffen offen]':'')+(na?'\n  offen: '+na.slice(0,170):'')+'\n';
    });
  });
  window.__brief=txt;
  box.innerHTML=html;
}
export function copyBriefing(){
  if(!window.__brief){toast('Click "Show" first');return}
  navigator.clipboard.writeText(window.__brief).then(()=>toast('Briefing copied'),()=>toast('Clipboard blocked'));
}
export function renderClusters(groups){
  const box=document.getElementById('locClusters'); if(!box)return;
  const km=+((document.getElementById('locKm')||{}).value)||75;
  // the places of every firm once, then plain distances: the full nearby search per town took seven seconds
  const all=(groups||locGroups('')).map(g=>({g,pts:[...new Set([g.city].concat(g.people.map(recCity)).filter(Boolean))].map(cityLL).filter(Boolean)})).filter(x=>x.pts.length);
  const seen={},rows=[],near=(ll,p)=>Math.abs(p[0]-ll[0])*111<=km&&distKm(ll,p)<=km;
  all.forEach(({g})=>{if(g.rec.kind!=='target')return;const c=recCity(g.rec),ll=cityLL(c);if(!ll||seen[c])return;seen[c]=1;
    const hit=all.filter(x=>x.pts.some(p=>near(ll,p)));
    const t=hit.filter(x=>x.g.rec.kind==='target');
    if(t.length>=3)rows.push({c,t:t.map(x=>x.g).sort((a,b)=>distKm(ll,cityLL(a.city)||ll)-distKm(ll,cityLL(b.city)||ll)),a:hit.length-t.length});
  });
  rows.sort((x,y)=>y.t.length-x.t.length);
  box.innerHTML=rows.length?rows.slice(0,10).map(x=>
    '<div style="padding:8px 12px;border-bottom:1px solid #E8E8EC"><b>'+esc(x.c)+'</b> '
    +'<span class="chip" style="background:#C00000;color:#fff">'+x.t.length+' targets</span> '
    +'<span class="chip">'+x.a+' contacts</span> '
    +'<button class="sm" data-click="nearbyFor|'+esc(x.c)+'">Briefing</button>'
    +'<div class="muted" style="font-size:12px;margin-top:3px">'+x.t.slice(0,6).map(g=>esc(g.name)).join(' · ')+(x.t.length>6?' …':'')+'</div></div>'
  ).join(''):'<p class="muted" style="padding:12px">No region with three or more targets within '+km+' km yet.</p>';
}
export let locMap=null;
let locPins=[]; // {m,gr,city} per marker, for the in-view list
// Colour and label per record category. Used by the map markers, the region list and the nearby briefing.
export function locParty(r){
  if(!r)return ['Contact','#434F80'];
  return r.kind==='target'?['Target','#C00000']:
    r.kind==='person'?['Contact','#434F80']:
    r.category==='M&A sourcing intermediaries'?['M&A advisor','#2E3C65']:
    r.category==='Financing partners'?['Financing','#2E7D32']:
    r.category==='Investors & family office'?['Investor / FO','#7030A0']:
    r.category==='DD advisors'?['DD / industry advisor','#C6943E']:
    r.category==='HR, universities & interns'?['HR / interns','#FFC000']:
    r.category==='Admin & infrastructure'?['Admin','#595959']:
    r.category==='Personal network'?['Personal','#A9A4C6']:['Other','#8C97B8'];
}
// Where an organisation sits: its own city, else the city of the first linked person who has one.
export function effCity(r){
  const c=recCity(r);if(c||r.kind==='person')return c;
  const p=orgPeople(r).find(x=>recCity(x));return p?recCity(p):'';
}
// One group per firm: a real org record with its people folded in, or the people who share a firm text, or a lone person.
// Each group: {key, rec (org or lead person), org, name, city, cat:[label,colour], contact, people:[person records]}
// Targets on hold or dead leave the map and its lists; they come back once the stage changes (Leif 01.12.2026).
const offTarget=o=>!!(o&&o.kind==='target'&&(['On hold','Dead'].includes(o.stage)||['On hold','Dead'].includes(o.status)));
export function locGroups(kindFilter){
  const groups={},order=[];
  const add=(key,g)=>{if(!groups[key]){groups[key]=g;order.push(key)}return groups[key]};
  const wantOrg=!kindFilter||kindFilter!=='person';
  const wantPerson=!kindFilter||kindFilter==='person';
  if(wantOrg)allOrgs().forEach(o=>{
    if(kindFilter&&o.kind!==kindFilter)return;
    if(offTarget(o))return;
    const c=effCity(o);if(!c)return;
    add('o:'+o.id,{key:'o:'+o.id,rec:o,org:o,name:dispName(o),city:c,cat:locParty(o),contact:primaryName(o),people:[]});
  });
  liveOnly(S.people||[]).forEach(p=>{
    const pc=recCity(p);
    const o=personOrg(p);
    if(offTarget(o))return;
    if(o&&wantOrg&&(!kindFilter||o.kind===kindFilter)){
      const oc=effCity(o);if(!pc&&!oc)return;
      // a person in another city than the organisation is its own pin there: "who do I meet in Frankfurt" finds them
      if(pc&&oc&&cityKey(pc)!==cityKey(oc)){
        const k='o:'+o.id+'@'+cityKey(pc);
        const g=add(k,{key:k,rec:o,org:o,office:pc,name:dispName(o)+' ('+pc+')',city:pc,cat:locParty(o),contact:'',people:[]});
        g.people.push(p);if(!g.contact)g.contact=p.name;if(!g.pin&&addrParts(p).street)g.pin=p;return;
      }
      const g=add('o:'+o.id,{key:'o:'+o.id,rec:o,org:o,name:dispName(o),city:oc||pc,cat:locParty(o),contact:primaryName(o),people:[]});
      g.people.push(p);if(!g.contact)g.contact=p.name;return;
    }
    if(!pc||!wantPerson)return;
    if(o)return; // belongs to an org of another kind than the filter
    const fn=normName(p.firm||'');
    const key=fn?'f:'+fn+'|'+pc.toLowerCase():'p:'+p.id;
    const g=add(key,{key,rec:p,org:null,name:p.firm?fixUml(p.firm):dispName(p),city:pc,cat:locParty(p),contact:'',people:[]});
    g.people.push(p);if(!g.contact)g.contact=p.name;
  });
  // An organisation shows only where Leif knows someone: an adviser's head-office pin goes when all its known people sit in other offices (Leif 22.11.2026).
  const elsewhere={};order.forEach(k=>{const g=groups[k];if(g.office&&g.org)elsewhere[g.org.id]=1});
  return order.map(k=>groups[k]).filter(g=>!(g.org&&g.org.kind!=='target'&&!g.office&&!g.people.length&&elsewhere[g.org.id])); // a target's own site always stays
}
export function groupLabel(g){const who=g.contact?fixUml(g.contact):'';return who&&who!==g.name?fixUml(g.name)+' · '+who:fixUml(g.name)}
export function groupChip(g){return '<span class="chip" title="'+esc(g.cat[0])+'" style="cursor:pointer;background:'+g.cat[1]+';color:#fff" data-click="openRec|'+g.rec.id+'|$e">'+esc(groupLabel(g))+'</span>'}

// One label for every record: the person and the organisation they belong to.
export function recLabel(r){
  if(r.kind==='person'){const o=r.orgId?findRec(r.orgId):null;const firm=(o?dispName(o):r.firm)||'';return firm?fixUml(firm)+' / '+fixUml(dispName(r)):fixUml(dispName(r))}
  const p=orgPeople(r)[0];
  const who=primaryName(r)||(p&&p.name)||'';
  return who?fixUml(dispName(r))+' / '+fixUml(who):fixUml(dispName(r));
}
// Cluster cities that sit within roughly `km` of each other so the list is regions, not 200 single entries.
export function clusterCities(byCity,km){
  const cache=S.geoCache||{};
  const inDE=g=>g&&g[0]>=47&&g[0]<=55.2&&g[1]>=5.5&&g[1]<=15.2;
  const pts=Object.keys(byCity).map(c=>({c,g:cache[c.toLowerCase()]}));
  const R=6371,rad=x=>x*Math.PI/180;
  const dist=(a,b)=>{const dLat=rad(b[0]-a[0]),dLon=rad(b[1]-a[1]);const h=Math.sin(dLat/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
  const clusters=[];const abroad={head:'Abroad',cities:[],geo:null};const unknown={head:'No location yet',cities:[],geo:null};
  pts.sort((a,b)=>byCity[b.c].length-byCity[a.c].length).forEach(p=>{
    if(!p.g){unknown.cities.push(p.c);return}
    if(!inDE(p.g)){abroad.cities.push(p.c);return}
    const hit=clusters.find(cl=>cl.geo&&dist(cl.geo,p.g)<=km);
    if(hit)hit.cities.push(p.c); else clusters.push({head:p.c,cities:[p.c],geo:p.g});
  });
  if(abroad.cities.length)clusters.push(abroad);
  if(unknown.cities.length)clusters.push(unknown);
  return clusters.map(cl=>({
    head:cl.head,
    cities:cl.cities,
    recs:cl.cities.reduce((a,c)=>a.concat(byCity[c]),[])
  })).sort((a,b)=>b.recs.length-a.recs.length);
}
export function setLocRadius(v){S.locRadius=+v;save();later(drawRegions)}
// Categories on the map: one switch each, All and None (Leif 29.12.2026: "pick category select deselect easily eg
// targets"). The choice stays in this browser. Every category has its own layer, so a switch only shows or hides it.
const CATS=[['Target','#C00000','Targets'],['M&A advisor','#2E3C65','M&A advisers'],['Financing','#2E7D32','Financing'],['Investor / FO','#7030A0','Investors / FO'],['DD / industry advisor','#C6943E','DD / industry'],['HR / interns','#FFC000','HR'],['Admin','#595959','Admin'],['Personal','#A9A4C6','Personal'],['Other','#8C97B8','Other'],['Contact','#434F80','Contacts without firm']];
let locOff=new Set((()=>{try{return JSON.parse(localStorage.getItem('kxMapOff')||'[]')}catch(e){return []}})());
let locAll=[],locCat={};
const catOn=g=>!locOff.has(g.cat[0]);
export function mapCat(k){
  const have=CATS.map(c=>c[0]);
  if(k==='all')locOff=new Set();else if(k==='none')locOff=new Set(have);
  else if(CATS[+k]){const c=CATS[+k][0];if(locOff.has(c))locOff.delete(c);else locOff.add(c)}
  try{localStorage.setItem('kxMapOff',JSON.stringify([...locOff]))}catch(e){}
  drawCats();applyCats();renderInView();later(()=>{drawRegions();});
}
function drawCats(){
  const el=document.getElementById('locCats');if(!el)return;
  const n={};locAll.forEach(g=>{n[g.cat[0]]=(n[g.cat[0]]||0)+1});
  el.innerHTML='<button class="sm mapall" data-click="mapCat|all">All</button><button class="sm mapall" data-click="mapCat|none">None</button>'
    +CATS.map(([c,col,t],i)=>n[c]?'<button class="mapcat'+(locOff.has(c)?'':' on')+'" aria-pressed="'+!locOff.has(c)+'" data-click="mapCat|'+i+'"><span style="background:'+col+'"></span>'+t+' '+n[c]+'</button>':'').join('');
  const on=locAll.filter(catOn),nP=on.reduce((a,g)=>a+g.people.length,0);
  document.getElementById('locCount').textContent=on.length+' of '+locAll.length+' firms and contacts shown ('+nP+' people in their firms)';
}
function applyCats(){if(!locMap)return;Object.entries(locCat).forEach(([c,l])=>{const on=!locOff.has(c);if(on&&!locMap.hasLayer(l))l.addTo(locMap);else if(!on&&locMap.hasLayer(l))l.remove()})}
let _later=0;function later(fn){clearTimeout(_later);_later=setTimeout(()=>withRenderCache(fn),40)}
function drawRegions(){
  const byCity={};locAll.filter(catOn).forEach(g=>{(byCity[g.city]=byCity[g.city]||[]).push(g)});
  const km=S.locRadius||100,groups=clusterCities(byCity,km);
  const ctl='<div style="padding:8px 12px;border-bottom:1px solid #E8E8EC;font-size:11px">Region size '
    +'<select data-change="setLocRadius|$v">'+[50,75,100,150,200].map(v=>'<option value="'+v+'"'+(km===v?' selected':'')+'>'+v+' km</option>').join('')+'</select>'
    +' <span class="muted">'+groups.length+' regions from '+Object.keys(byCity).length+' places</span></div>';
  const catOrder=g=>g.cat[0]==='Target'?0:g.cat[0]==='Contact'?9:1;
  document.getElementById('locList').innerHTML=ctl+(groups.map(g=>'<div class="locreg"><b style="cursor:pointer;text-decoration:underline dotted" title="Show on the map" data-click="locFocus|'+esc(g.head)+'">'+esc(g.head)+'</b> <span class="muted">('+g.recs.length+')</span>'+(g.cities.length>1?' <span class="muted" style="font-size:10px">incl. '+esc(g.cities.filter(c=>c!==g.head).join(', '))+'</span>':'')+'<br>'+g.recs.slice().sort((a,b)=>catOrder(a)-catOrder(b)||a.name.localeCompare(b.name)).map(groupChip).join(' ')+'</div>').join('')||'<p class="muted" style="padding:12px">No records with a city in this selection.</p>');
}
// The map as it was drawn last, when nothing changed since. False: it has to be drawn.
export function showMap(){if(!locMap||!locPins.length)return false;try{locMap.invalidateSize()}catch(e){}return true}
function popup(gr,city,pr,ex){
  const [lbl,col]=gr.cat,ppl=gr.people.map(p=>fixUml(p.name)).join(', ')||fixUml(gr.contact||'');
  const at=t=>'<br><span style="font-size:10px">'+t+'</span>';
  return '<b>'+esc(gr.name)+'</b><br><span style="color:'+col+';font-weight:700">'+lbl+'</span> · '+esc(city)+(ppl?'<br>'+esc(ppl):'')
    +(ex?at(esc(pr.address||'')):addrParts(pr).street?at(esc(pr.address||'')+' (pin at the city centre until the address is located)'):at('Only the city is known, no street address in the CRM'))
    +'<br><a href="#" data-click="openRec|'+gr.rec.id+'|$e">Open profile →</a>';
}
export function renderLocations(){
  locAll=locGroups('');drawCats();
  // the lists below the map follow once the map stands
  later(()=>{drawRegions();try{renderClusters(locAll)}catch(e){console.warn('clusters',e)}});
  if(typeof L==='undefined'){lib('leaflet').then(()=>{if(document.getElementById('p-locations').classList.contains('active'))withRenderCache(renderLocations)},()=>toast('Map could not be loaded, check the connection'));return}
  if(!locMap){
    // all pins on one canvas instead of one page element each
    locMap=L.map('locMap',{preferCanvas:true,renderer:L.canvas({padding:.4,tolerance:6})}).setView([51.1,10.3],6);
    locMap.setMaxBounds([[46.5,4.5],[55.5,16.5]]);locMap.setMinZoom(5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',keepBuffer:4,updateWhenIdle:false}).addTo(locMap);
    let raf=0;locMap.on('moveend',()=>{clearTimeout(raf);raf=setTimeout(renderInView,60)});
  }
  Object.values(locCat).forEach(l=>l.remove());locCat={};locPins=[];
  S.geoCache=S.geoCache||{};
  const byCity={};locAll.forEach(g=>{(byCity[g.city]=byCity[g.city]||[]).push(g)});
  let missing=0;
  Object.keys(byCity).forEach(c=>{
    const g=S.geoCache[c.toLowerCase()];if(!g){missing++;return}
    if(!(g[0]>=47&&g[0]<=55.2&&g[1]>=5.5&&g[1]<=15.2))return;
    const n=byCity[c].length,off=n>1?0.012:0;
    byCity[c].forEach((gr,i)=>{
      const ang=2*Math.PI*i/n,[lbl,col]=gr.cat;
      const pr=gr.pin||(gr.office?{}:gr.rec);const ex=addrLL(pr); // an office pin never takes the head-office address
      const pos=ex?ex:[g[0]+off*Math.sin(ang),g[1]+off*Math.cos(ang)];
      const m=L.circleMarker(pos,{radius:ex?7:8,color:ex?'#000':'#fff',weight:1.5,fillColor:col,fillOpacity:0.92}).bindPopup(()=>popup(gr,c,pr,ex));
      (locCat[lbl]=locCat[lbl]||L.layerGroup()).addLayer(m);
      locPins.push({m,gr,city:c,i:locPins.length});
    });
  });
  applyCats();
  if(missing)setTimeout(()=>geocodeMissing(true),1500); // new or changed places are geocoded in the background, one request per second
  // Always frame Germany. Foreign records are listed under Abroad, they do not widen the map.
  // framed once the map has a real size (a hidden tab has none, which left the whole of Europe in view)
  const frame=()=>{locMap.invalidateSize();if(!locMap._fitted&&locMap.getSize().x>0){locMap.fitBounds([[47.3,5.9],[55.1,15.0]],{padding:[10,10],animate:false});locMap._fitted=1}};
  try{frame()}catch(e){}renderInView();setTimeout(()=>{try{frame()}catch(e){}},120);
}
let _geoRun=false,_geoStop=0;
export async function geocodeMissing(quiet){
  if(_geoRun||(quiet&&Date.now()-_geoStop<36e5))return;
  S.geoCache=S.geoCache||{};S.geoMiss=S.geoMiss||{};
  const byCity={};allRecs().forEach(r=>{const c=recCity(r);if(!c||S.geoCache[c.toLowerCase()])return;const z=recZip(r),k=c.toLowerCase();if(!byCity[k]||(!byCity[k].zip&&z))byCity[k]={c,zip:isDE(r)?z:'',de:isDE(r),ctry:GEO_CTRY[r.geo]||''}});
  const cities=Object.values(byCity).map(x=>x.c);
  const addrs=[],seenA=new Set();allRecs().forEach(r=>{const k=addrKey(r);if(k&&!S.geoCache[k]&&!seenA.has(k)){seenA.add(k);addrs.push([k,addrQuery(r)])}});
  // a place Nominatim did not find is not asked again for 30 days
  // misses from before 23.11.2026 came from the broken ", Europe" query and are asked again
  const fresh=k=>{const t=S.geoMiss[k.replace(/[.#$\/\[\]]/g,'_')];return !t||t<'2026-11-23'||Date.now()-new Date(t).getTime()>30*864e5};
  const todo=[...cities.filter(c=>fresh(c.toLowerCase())),...addrs.filter(a=>fresh(a[0]))];
  if(!todo.length){if(!quiet)toast('All cities and addresses geocoded');return}
  _geoRun=true;if(!quiet)toast('Geocoding '+todo.length+' places…');let found=0;let refused=0;
  try{
    for(const c of todo){
      try{
        const isA=Array.isArray(c);const k=isA?c[0]:c.toLowerCase();const info=isA?null:byCity[k];
        const url=q=>'https://nominatim.openstreetmap.org/search?format=json&limit=1&'+q;
        const qs=isA?['q='+encodeURIComponent(c[1])]:[
          ...(info.zip?['postalcode='+info.zip+'&city='+encodeURIComponent(c)+'&countrycodes=de','postalcode='+info.zip+'&countrycodes=de']:[]),
          'q='+encodeURIComponent(c+(info.de?', Germany':info.ctry?', '+info.ctry:''))];
        let j=[];for(const q of qs){j=await (await fetch(url(q))).json();if(j[0])break;await new Promise(r=>setTimeout(r,1100))}
        refused=0;if(j[0]){S.geoCache[k]=[+j[0].lat,+j[0].lon];found++}else S.geoMiss[k.replace(/[.#$\/\[\]]/g,'_')]=new Date().toISOString().slice(0,10);
      }catch(e){if(++refused>=3){_geoStop=Date.now();break}} // the service refuses: stop, try again in an hour
      await new Promise(r=>setTimeout(r,1100));
    }
  }finally{_geoRun=false}
  save();if(document.getElementById('p-locations')?.classList.contains('active'))renderLocations();if(!quiet||found)toast(found+' of '+todo.length+' places geocoded');
}
export function nearbyFor(city){const el=document.getElementById('locNear');if(el)el.value=city;nearbyBriefing()}
// Below the map, like places on Google Maps: once zoomed in, every firm and contact whose pin is in view (Leif 22.11.2026).
const IN_VIEW_ZOOM=0,IN_VIEW_MAX=150; // listed from the first view on Germany (Leif 01.12.2026)
export function renderInView(){
  const el=document.getElementById('locInView');if(!el||!locMap)return;
  if(locMap.getZoom()<IN_VIEW_ZOOM){el.innerHTML='<p class="muted" style="padding:8px 12px;margin:0">Zoom in on a region to list who is in view.</p>';return}
  const b=locMap.getBounds();
  const rank=x=>x.gr.cat[0]==='Target'?0:x.gr.cat[0]==='Contact'?9:1;
  const vis=locPins.filter(x=>catOn(x.gr)&&b.contains(x.m.getLatLng())).sort((a,c)=>rank(a)-rank(c)||a.gr.name.localeCompare(c.gr.name));
  if(!vis.length){el.innerHTML='<p class="muted" style="padding:8px 12px;margin:0">Nobody in this part of the map.</p>';return}
  el.innerHTML='<div style="padding:6px 12px;font-size:11px" class="muted">'+vis.length+' in view'+(vis.length>IN_VIEW_MAX?', first '+IN_VIEW_MAX+' shown':'')+'</div>'+vis.slice(0,IN_VIEW_MAX).map(x=>{
    const g=x.gr,ppl=g.people.map(p=>fixUml(p.name)).join(', ')||fixUml(g.contact||'');
    return '<div class="inview-row" data-pin="'+x.i+'" style="padding:6px 12px;border-top:1px solid #E8E8EC;display:flex;gap:8px;align-items:baseline">'
      +'<span style="flex:none;display:inline-block;width:10px;height:10px;border-radius:50%;background:'+g.cat[1]+'"></span>'
      +'<span style="flex:1"><a href="#" data-click="openRec|'+g.rec.id+'|$e"><b>'+esc(g.name)+'</b></a>'+(ppl?' · '+esc(ppl):'')
      +'<br><span class="muted" style="font-size:11px">'+esc(g.cat[0])+' · '+esc(x.city)+(g.rec.nextAction?' · '+esc(String(g.rec.nextAction).slice(0,90)):'')+'</span></span>'
      +'<a href="#" style="flex:none;font-size:11px" data-click="showPin|'+x.i+'|$e">on map</a></div>';
  }).join('');
}
export function showPin(i,e){if(e&&e.preventDefault)e.preventDefault();const x=locPins[+i];if(!x)return;x.m.openPopup();document.getElementById('locMap').scrollIntoView({behavior:'smooth',block:'start'})}
