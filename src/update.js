import {toast} from './util.js';

// Work in progress holds the reload back; a bar then says so and reloads on a click (Leif 30.12.2026: his tab showed the
// old record page for a day).
function bar(){
  if(document.getElementById('kxNew'))return;
  const d=document.createElement('div');d.id='kxNew';d.innerHTML='A new version of the CRM is ready. <button class="sm primary">Reload now</button>';
  d.querySelector('button').addEventListener('click',()=>refresh(true));document.body.appendChild(d);
}

// An open tab picks up a new version by itself (Leif 29.12.2026: his tab still showed the old record page after a
// push). GitHub Pages stamps every file with the deploy time; when it changes, all loaded files are fetched fresh and
// the page reloads, never while something is being typed or a dialog is open.
const EVERY=5*60e3;
let first='',last=0,ready=false;
const stamp=async()=>{const r=await fetch(location.pathname,{method:'HEAD',cache:'no-store'});return r.ok?(r.headers.get('last-modified')||''):''};
// The browser may start the page from files it kept from before the push (GitHub Pages allows ten minutes). Their stamps
// tell which version is really running; asking the server alone took such an old page for the newest one (30.12.2026).
export const outdated=(server,loaded)=>loaded.some(s=>s&&Date.parse(s)<Date.parse(server));
const ownFiles=()=>[...new Set(performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.startsWith(location.origin)&&/\.(js|css)(\?|$)/.test(u)))];
async function loadedStamps(){
  if(!/\.github\.io$/.test(location.hostname))return [];
  return Promise.all([location.origin+location.pathname,...ownFiles()].map(u=>fetch(u,{cache:'force-cache'}).then(r=>r.ok?r.headers.get('last-modified')||'':'').catch(()=>'')));
}
// One automatic reload per version in three minutes, so a slow server copy cannot cause a reload loop.
function reloadedJustNow(s){try{const [v,t]=JSON.parse(sessionStorage.kxReload||'[]');return v===s&&Date.now()-t<180e3}catch(e){return false}}
let newest='';
export function busy(doc=document){
  if(doc.querySelector('#kxDialog,#kxPhoto,#palette:not([hidden]),#p-record .rfe'))return true;
  const a=doc.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return true;
  return [...doc.querySelectorAll('textarea')].some(t=>t.offsetParent&&t.value.trim()&&t.value!==t.defaultValue);
}
async function refresh(now){
  if(!now&&busy()){bar();return}
  if(!now&&reloadedJustNow(newest))return;
  await Promise.all(ownFiles().map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
  const go=()=>{try{sessionStorage.kxReload=JSON.stringify([newest,Date.now()])}catch(e){}location.reload()};
  if(now){go();return}
  if(busy()){bar();return}
  toast('New version, reloading');setTimeout(()=>{if(busy())bar();else go()},900);
}
export async function checkVersion(force){
  if(!force&&Date.now()-last<60e3)return ready;
  last=Date.now();
  try{const s=await stamp();if(!s)return ready;newest=s;if(!first){first=s;if(outdated(s,await loadedStamps()))ready=true}else if(s!==first)ready=true}catch(e){}
  if(ready)await refresh();
  return ready;
}
export function watchVersion(){
  checkVersion(true);
  setInterval(()=>{if(!document.hidden)checkVersion(true)},EVERY);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
  window.addEventListener('focus',()=>checkVersion());
}
