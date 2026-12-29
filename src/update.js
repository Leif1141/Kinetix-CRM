import {toast} from './util.js';

// An open tab picks up a new version by itself (Leif 29.12.2026: his tab still showed the old record page after a
// push). GitHub Pages stamps every file with the deploy time; when it changes, all loaded files are fetched fresh and
// the page reloads, never while something is being typed or a dialog is open.
const EVERY=5*60e3;
let first='',last=0,ready=false;
const stamp=async()=>{const r=await fetch(location.pathname,{method:'HEAD',cache:'no-store'});return r.ok?(r.headers.get('last-modified')||''):''};
export function busy(doc=document){
  if(doc.querySelector('#kxDialog,#kxPhoto,#palette:not([hidden]),#p-record .rfe'))return true;
  const a=doc.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return true;
  return [...doc.querySelectorAll('textarea')].some(t=>t.offsetParent&&t.value.trim()&&t.value!==t.defaultValue);
}
async function refresh(){
  if(busy())return;
  const own=performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.startsWith(location.origin)&&/\.(js|css)(\?|$)/.test(u));
  await Promise.all([...new Set(own)].map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
  if(busy())return;
  toast('New version, reloading');setTimeout(()=>{if(!busy())location.reload()},900);
}
export async function checkVersion(force){
  if(!force&&Date.now()-last<60e3)return ready;
  last=Date.now();
  try{const s=await stamp();if(!s)return ready;if(!first)first=s;else if(s!==first)ready=true}catch(e){}
  if(ready)await refresh();
  return ready;
}
export function watchVersion(){
  checkVersion(true);
  setInterval(()=>{if(!document.hidden)checkVersion(true)},EVERY);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
  window.addEventListener('focus',()=>checkVersion());
}
