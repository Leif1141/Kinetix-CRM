// The page never reloads by itself; a small note says that a new version is ready and Leif reloads when he wants
// (Leif 30.12.2026: "dont keep reloading the crm..i will do that whenever needed").
let hidden='';
function bar(){
  if(document.getElementById('kxNew')||hidden===newest)return;
  const d=document.createElement('div');d.id='kxNew';d.innerHTML='A new version of the CRM is ready. <button class="sm primary">Reload now</button><button class="sm kxLater" aria-label="Later">Later</button>';
  d.querySelector('button').addEventListener('click',refresh);d.querySelector('.kxLater').addEventListener('click',()=>{hidden=newest;d.remove()});document.body.appendChild(d);
}

// An open tab notices a new version (Leif 29.12.2026: his tab still showed the old record page after a push). GitHub Pages
// stamps every file with the deploy time; "Reload now" fetches all loaded files fresh, then reloads.
const EVERY=5*60e3;
let first='',last=0,ready=false;
const stamp=async()=>{const r=await fetch(location.pathname,{method:'HEAD',cache:'no-store'});return r.ok?(r.headers.get('last-modified')||''):''};
// The browser may start the page from files it kept from before the push (GitHub Pages allows ten minutes). Their stamps
// tell which version is really running; asking the server alone took such an old page for the newest one (30.12.2026).
// The servers of GitHub Pages stamp one and the same version up to some seconds apart: under a minute is no new version.
const newer=(a,b)=>Date.parse(a)-Date.parse(b)>60e3;
export const outdated=(server,loaded)=>loaded.some(s=>s&&newer(server,s));
const ownFiles=()=>[...new Set(performance.getEntriesByType('resource').map(e=>e.name).filter(u=>u.startsWith(location.origin)&&/\.(js|css)(\?|$)/.test(u)))];
async function loadedStamps(){
  if(!/\.github\.io$/.test(location.hostname))return [];
  return Promise.all([location.origin+location.pathname,...ownFiles()].map(u=>fetch(u,{cache:'force-cache'}).then(r=>r.ok?r.headers.get('last-modified')||'':'').catch(()=>'')));
}
// Right after a reload the server copy may still be the old one: no second note for the same version in three minutes.
function reloadedJustNow(s){try{const [v,t]=JSON.parse(sessionStorage.kxReload||'[]');return v===s&&Date.now()-t<180e3}catch(e){return false}}
let newest='';
async function refresh(){
  await Promise.all(ownFiles().map(u=>fetch(u,{cache:'reload'}).catch(()=>{})));
  try{sessionStorage.kxReload=JSON.stringify([newest,Date.now()])}catch(e){}
  location.reload();
}
export async function checkVersion(force){
  if(!force&&Date.now()-last<60e3)return ready;
  last=Date.now();
  try{const s=await stamp();if(!s)return ready;newest=s;if(!first){first=s;if(outdated(s,await loadedStamps()))ready=true}else if(newer(s,first))ready=true}catch(e){}
  if(ready&&!reloadedJustNow(newest))bar();
  return ready;
}
export function watchVersion(){
  checkVersion(true);
  setInterval(()=>{if(!document.hidden)checkVersion(true)},EVERY);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkVersion()});
  window.addEventListener('focus',()=>checkVersion());
}
