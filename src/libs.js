// Outside libraries load when a view needs them, and in the background once the first page stands (Leif 29.12.2026,
// speed): the map and the charts no longer hold up the start.
const U={
  leaflet:['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css','https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'],
  chart:['https://cdn.jsdelivr.net/npm/chart.js@4.5.0/dist/chart.umd.js','https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2.2.0/dist/chartjs-plugin-datalabels.min.js']
};
const _p={};
const add=u=>new Promise((ok,no)=>{const css=/\.css$/.test(u),e=document.createElement(css?'link':'script');if(css){e.rel='stylesheet';e.href=u}else e.src=u;e.onload=ok;e.onerror=()=>{e.remove();no(new Error('Could not load '+u))};document.head.appendChild(e)});
export function lib(k){return _p[k]||(_p[k]=(async()=>{for(const u of U[k])await add(u)})().catch(e=>{delete _p[k];throw e}))}
export function preloadLibs(){setTimeout(()=>{lib('leaflet').catch(()=>{});lib('chart').catch(()=>{})},2500)}
