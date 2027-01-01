import {unsaved, whenFresh} from './store/firebase.js';
import {findRec} from './state.js';
import {goTab} from './main.js';
import {openProfile} from './views/record.js';

// A new version loads by itself, unseen (Leif 01.01.2027: "i feel like im clicking new version for crm every 5mins..can u
// not push all updates automatically"). It waits until nobody has touched the page for ten minutes and nothing is open or
// unsaved, so it never reloads under his hands (Leif 30.12.2026: "dont keep reloading the crm"). Tab, record and scroll
// position come back. There is no note and no button.
// GitHub Pages stamps every file anew with each push, also when only voice/ or reps/ changed. A newer stamp is therefore
// only the reason to look: a new version is one where a file this page really uses has other content.
const LOOK=5*60e3, QUIET=10*60e3, GAP=30*60e3;
const stamps=[];
let looked='',last=0,ready=false,touched=Date.now(),used=false,busy=false;
const base=new Map(); // url -> fingerprint of the content this page started with
const newer=(a,b)=>Date.parse(a)-Date.parse(b)>60e3; // the servers stamp one version some seconds apart
export const outdated=(server,loaded)=>loaded.some(s=>s&&newer(server,s));
export const print=t=>{let h=5381;for(let i=0;i<t.length;i++)h=((h<<5)+h^t.charCodeAt(i))|0;return t.length+':'+h};
const page=()=>location.origin+location.pathname;
const ownFiles=()=>[page(),...new Set(performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.startsWith(location.origin)&&/\.(js|css)(\?|$)/.test(u)))];
const stamp=async()=>{const r=await fetch(location.pathname,{method:'HEAD',cache:'no-store'});return r.ok?(r.headers.get('last-modified')||''):''};

// what the page runs on, read from the browser's own copies; returns their stamps
async function remember(){
  return Promise.all(ownFiles().filter(u=>!base.has(u)).map(async u=>{
    try{const r=await fetch(u,{cache:'force-cache'});if(!r.ok)return '';base.set(u,print(await r.text()));return r.headers.get('last-modified')||''}catch(e){return ''}
  }));
}
export async function contentChanged(files,get){
  const now=await Promise.all([...files].map(async([u,p])=>{try{const t=await get(u);return t!=null&&print(t)!==p}catch(e){return false}}));
  return now.some(Boolean);
}
const fromServer=async u=>{const r=await fetch(u,{cache:'no-store'});return r.ok?r.text():null};

export function quiet(now=Date.now()){
  if(now-touched<QUIET)return false;
  if(document.querySelector('#kxDialog,#kxPhoto,#palette:not([hidden]),#p-record .rfe'))return false;
  if(location.hash==='#rec/new')return false;
  const b=document.getElementById('btnSync');if(b&&b.disabled)return false;
  // a text begun and not saved; a search term does not hold an update back
  if([...document.querySelectorAll('textarea,input')].some(f=>!/search/i.test(f.id)&&!/^(checkbox|radio|hidden|button|file)$/.test(f.type)&&f.value!==f.defaultValue&&f.getClientRects().length))return false;
  return !unsaved();
}
const reloads=()=>{try{return +sessionStorage.kxReloadAt||0}catch(e){return 0}};
async function load(check){
  if(busy||Date.now()-reloads()<GAP)return;
  busy=true;
  try{
    await Promise.all(ownFiles().map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
    if(!check())return; // he came back meanwhile
    const t=document.querySelector('#tabs .tab.active');
    sessionStorage.kxReloadAt=Date.now();
    sessionStorage.kxBack=JSON.stringify({at:Date.now(),tab:t?t.dataset.t:'home',rec:(location.hash.match(/^#rec\/(.+)$/)||[])[1]||'',y:window.scrollY});
    location.reload();
  }catch(e){console.warn('update',e)}finally{busy=false}
}
export async function checkVersion(force){
  if(!ready&&(force||Date.now()-last>60e3)){
    last=Date.now();
    try{
      const s=await stamp();
      if(s){
        const loaded=await remember();
        stamps.push(...loaded);
        const look=looked?newer(s,looked):outdated(s,stamps);
        if(look){if(await contentChanged(base,fromServer))ready=true;else if(Date.now()-Date.parse(s)>6*60e3)looked=s} // a few minutes until every server has the push
        else if(!looked)looked=s;
      }
    }catch(e){}
  }
  return ready;
}
async function restore(){
  let b=null;try{b=JSON.parse(sessionStorage.kxBack||'null');delete sessionStorage.kxBack}catch(e){}
  if(!b||Date.now()-b.at>120e3)return;
  await whenFresh();
  if(used)return;
  if(b.tab&&b.tab!=='home')goTab(b.tab);
  const r=b.rec&&findRec(b.rec);if(r)openProfile(r);
  if(b.y)setTimeout(()=>{if(!used)window.scrollTo(0,b.y)},600);
}
export function watchVersion(){
  ['pointerdown','keydown','wheel','touchstart','input'].forEach(e=>window.addEventListener(e,()=>{touched=Date.now();used=true},{capture:true,passive:true}));
  restore();
  // opened from files kept from before a push: take the new ones at once, as long as nothing was touched
  checkVersion(true).then(r=>{if(r)load(()=>!used&&!unsaved())});
  const tick=async()=>{if(await checkVersion(Date.now()-last>=LOOK)&&quiet())load(quiet)};
  setInterval(tick,60e3);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
}
