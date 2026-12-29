// The last known database tree, kept in this browser (IndexedDB) so the app opens at once and then catches up with the
// server (Leif 29.12.2026, speed). One entry per signed-in user, removed on sign-out. Never the source: nothing is
// written to the server from it before the fresh data has arrived (see startListening in firebase.js).
const DB='kxCache',ST='tree';
function open(){return new Promise((ok,no)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(ST);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)})}
async function run(mode,fn){const d=await open();try{return await new Promise((ok,no)=>{const t=d.transaction(ST,mode),r=fn(t.objectStore(ST));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>no(t.error)})}finally{d.close()}}
export async function cacheGet(uid){try{return (await run('readonly',s=>s.get(uid)))||null}catch(e){return null}}
export async function cachePut(uid,tree){try{await run('readwrite',s=>s.put({tree,at:Date.now()},uid))}catch(e){console.warn('local copy',e)}}
export async function cacheClear(){try{await run('readwrite',s=>s.clear())}catch(e){}}
