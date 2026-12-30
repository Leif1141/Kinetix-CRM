// How often and how recently Leif opens a record, on this device only: search puts these first (Leif 30.12.2026).
const KEY='kxOpens';
let o=null;
const load=()=>{if(!o){try{o=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){o={}}}return o};
export function countOpen(id){
  const a=load(),x=a[id]||[0,0],now=Date.now();
  if(now-x[1]<60000)return; // a re-render or a reload is not a second look
  a[id]=[openScore(id)+1,now];
  const ks=Object.keys(a);if(ks.length>400)ks.sort((p,q)=>a[p][1]-a[q][1]).slice(0,100).forEach(k=>delete a[k]);
  try{localStorage.setItem(KEY,JSON.stringify(a))}catch(e){}
}
// halves every 30 days, so an old favourite makes room
export function openScore(id){const x=load()[id];return x?Math.round(x[0]*Math.pow(.5,(Date.now()-x[1])/2592e6)*100)/100:0}
export const resting=r=>r.kind==='target'&&['On hold','Dead','Closed'].includes(r.stage)?1:0;
