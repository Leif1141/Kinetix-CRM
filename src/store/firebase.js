import {setOutlookToken} from '../sync/outlook.js';
import {FIREBASE_CONFIG} from '../config.js';
import {S, buildInitialState, setS, findRec} from '../state.js';
import {autoConnect, setGmailToken} from '../sync/google.js';
import {renderAll} from '../main.js';
import {cacheGet, cachePut, cacheClear} from './cache.js';
import {toast} from '../util.js';
import {invalidateThreads, ensureThreadSeed} from '../views/threads.js';
import {shard, unshard, diffTree, sameValue, encodeKeys, decodeKeys, encodePath, decodeKey, stableStringify, isLegacyBlob, ensureDefaults, REC_COLLS, DASH_LIST_NAMES, DASH_LISTS, META_MAPS, isObj, listFromKeyed, prune} from './shards.js';

// ═══════════════════════════════════════════════════════════════
// FIREBASE INIT
// ═══════════════════════════════════════════════════════════════
export let fbApp=null, db=null, auth=null, stateRef=null, currentUser=null;
export let _listenActive=false;
export let legacyMode=false;   // database still holds the pre-phase-1 blob: read-only until tools/migrate.html has run
let lastTree=null;             // the server tree as this client last knew it (decoded keys)

export function initFirebase(){
  if(!FIREBASE_CONFIG.apiKey){
    document.getElementById('authError').innerHTML='<b>Setup required:</b> fill in FIREBASE_CONFIG in src/config.js.';
    return false;
  }
  fbApp=firebase.initializeApp(FIREBASE_CONFIG);
  db=firebase.database();
  auth=firebase.auth();
  try{auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)}catch(e){console.warn('persistence',e)}
  stateRef=db.ref('crm');
  return true;
}

// ═══════════════════════════════════════════════════════════════
// AUTH
// ═══════════════════════════════════════════════════════════════
export function signIn(){
  const provider=new firebase.auth.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  // Popup straight from the tap: iPhone browsers (Safari and Chrome, both WebKit) block a popup opened after
  // an async step, and the redirect fallback then loses its state to tracking protection (Leif 20.12.2026).
  // Persistence LOCAL is already set in initFirebase().
  auth.signInWithPopup(provider)
    .catch(e=>{
      const c=(e&&e.code)||'';
      if(c.indexOf('popup-blocked')>-1){auth.signInWithRedirect(provider);return}
      if(c.indexOf('popup-closed')>-1||c.indexOf('cancelled-popup')>-1)return;
      document.getElementById('authError').textContent='Sign-in failed: '+e.message;
    });
}
export function signOut(){
  cacheClear();
  auth.signOut();
  setGmailToken(null);setOutlookToken(null);
  document.getElementById('appScreen').style.display='none';
  document.getElementById('authScreen').style.display='flex';
}
export function showApp(user){
  currentUser=user;
  document.getElementById('authScreen').style.display='none';
  document.getElementById('appScreen').style.display='block';
  document.getElementById('userName').textContent=user.displayName||user.email;
  // Drive, patches, mail and the backup work on fresh data only
  startListening();
  whenFresh().then(()=>setTimeout(autoConnect,900));
}

// ═══════════════════════════════════════════════════════════════
// FIREBASE REALTIME DB: per-record store (see shards.js for the layout)
// ═══════════════════════════════════════════════════════════════
export const fbEncode=encodeKeys;
export const fbDecode=decodeKeys;

// Start-up (Leif 29.12.2026, speed): the app opens from the local copy of the last known tree and catches up with the
// server right after. Until the fresh data has arrived nothing is written: a change made meanwhile waits and goes out
// as a normal difference against the fresh tree. The data is read once, by the same listeners that stay on; the
// former read of the whole tree plus listeners loaded everything twice.
let _fresh=false,_saveWaits=false,_freshOk;
const _freshP=new Promise(r=>{_freshOk=r});
export function whenFresh(){return _freshP}
export function isFresh(){return _fresh}
function setFresh(){performance.mark('kx-fresh');_fresh=true;_freshOk();if(_saveWaits){_saveWaits=false;save()}cacheSoon(3000)}
window.addEventListener('beforeunload',e=>{if(_saveWaits||_inflight.length||Object.keys(_unsent).length){e.preventDefault();e.returnValue=''}});
const uidOf=()=>currentUser&&currentUser.uid;
let _cacheT=null;
function cacheSoon(ms){if(_cacheT||legacyMode)return;_cacheT=setTimeout(()=>{_cacheT=null;if(_fresh&&uidOf()&&lastTree)cachePut(uidOf(),lastTree)},ms||20000)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&_cacheT&&_fresh&&uidOf()){clearTimeout(_cacheT);_cacheT=null;cachePut(uidOf(),lastTree)}});

export async function startListening(){
  if(_listenActive)return;
  _listenActive=true;
  // the listeners go on first, so the server's answer is already on its way while the local copy is read
  let done=false;const served=attachListeners();served.catch(()=>{});
  const c=await cacheGet(uidOf());
  if(c&&c.tree&&isObj(c.tree.companies)&&!isLegacyBlob(c.tree)){
    lastTree=c.tree;setS(ensureDefaults(unshard(clone(lastTree))));_openBase=clone(shard(S));
    setSyncStatus('Updating…');renderAll();performance.mark('kx-open-local');
    setTimeout(()=>{if(!done)setSyncStatus('Not connected: data as of '+new Date(c.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+', changes are sent once connected')},20000);
  }
  let tree;
  try{tree=await served}catch(e){done=true;toast('Database read failed: '+e.message);setSyncStatus('Database read failed');console.error(e);return}
  done=true;
  if(!Object.keys(tree).length&&(await stateRef.once('value')).val()){toast('Database not readable, nothing was changed');setSyncStatus('Database not readable');return}
  if(!Object.keys(tree).length){
    setS(ensureDefaults(await buildInitialState()));
    lastTree=shard(S);
    await stateRef.set(encodeKeys(lastTree));
  }else if(isLegacyBlob(tree)){
    legacyMode=true;stopListeners();
    setS(ensureDefaults(decodeKeys((await stateRef.once('value')).val())));
    setSyncStatus('Database in old layout: read-only until the migration (tools/migrate.html) has run');
    renderAll();_fresh=true;_freshOk();
    return;
  }else if(S&&lastTree){
    const changed=catchUp(tree);
    setSyncStatus('Up to date');
    openGates();
    if(!S.threads||!S.threads.length){try{await ensureThreadSeed()}catch(e){console.warn('thread seed',e)}}
    if(changed)renderAll();
    setFresh();return;
  }else{
    // S and lastTree must never share objects: a shared touch map would be mutated in both at once and the
    // diff in save() would see no change, so the write would be skipped while this client believes it was sent.
    lastTree=tree;
    setS(ensureDefaults(unshard(clone(lastTree))));
  }
  openGates();
  if(!S.threads||!S.threads.length){try{await ensureThreadSeed()}catch(e){console.warn('thread seed',e)}}
  setFresh();
  renderAll();
}
function setSyncStatus(txt){const el=document.getElementById('syncStatus');if(el)el.textContent=txt}
// Bring the state opened from the local copy to the server's tree. Records are changed in place, so an open page or
// dialog keeps its record. Edits made meanwhile are the difference to _openBase and stay on top of the fresh data.
let _openBase=null;
function catchUp(tree){
  let n=0;const at=(t,p)=>p.split('/').reduce((o,k)=>isObj(o)?o[k]:undefined,t)||{};
  const edits=Object.entries(diffTree(_openBase||lastTree,shard(S)));
  for(const path of CHILD_COLLS){
    const a=at(lastTree,path),b=at(tree,path);
    for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
      if(sameValue(a[k],b[k]))continue;
      n++;const prev=a[k];treeSet(path+'/'+k,b[k]);
      try{applyRemote(path,k,b[k],prev)}catch(e){console.error('catch up',path,k,e)}
    }
  }
  lastTree=tree;_openBase=null;
  // what the state must be now: the server's tree plus those edits. An edit on a record deleted elsewhere is dropped.
  const want=clone(tree);
  for(const [p,v] of edits){const q=p.split('/');if(REC_COLLS[q[0]]&&q.length>2&&!at(tree,q[0])[q[1]])continue;treeApply(want,p,clone(v))}
  const should=ensureDefaults(unshard(want));
  if(Object.keys(diffTree(shard(should),shard(S))).length){setS(should);n++}
  return n;
}

// Collections listened to per child. Each event carries one record, one record's touch map, one thread,
// one inbox item, one dash item, one dash meta field or one meta map.
const CHILD_COLLS=['companies','advisors','people','touches','threads','inbox','dash/todos','dash/progress','dash/decisions','dash/meta','meta'];
// Resolves to the whole tree (decoded). Events before that belong to the first delivery and are part of it; an event
// that arrives while the other collections are still loading is kept and applied afterwards.
let _gate=[],_open=false;
function openGates(){_open=true;const q=_gate;_gate=[];q.forEach(a=>onRemote(...a))}
function stopListeners(){for(const p of CHILD_COLLS)stateRef.child(p).off();_gate=[]}
function attachListeners(){
  return Promise.all(CHILD_COLLS.map(path=>{
    const ref=stateRef.child(path);let here=false;
    const ev=(k,get)=>{if(!here)return;const a=[path,k,get()];if(_open)onRemote(...a);else _gate.push(a)};
    ref.on('child_added',s=>ev(s.key,()=>s.val()));
    ref.on('child_changed',s=>ev(s.key,()=>s.val()));
    ref.on('child_removed',s=>ev(s.key,()=>null));
    return ref.once('value').then(s=>{here=true;return [path,s.val()]});
  })).then(parts=>{
    const tree={};
    for(const [path,raw] of parts){
      if(raw===null||raw===undefined)continue;
      const v=decodeKeys(raw),ss=path.split('/');
      if(ss.length===1)tree[path]=v;else{tree[ss[0]]=tree[ss[0]]||{};tree[ss[0]][ss[1]]=v}
    }
    return tree;
  });
}
function treeGet(path,tree){let n=tree||lastTree;for(const s of path.split('/')){if(!isObj(n))return undefined;n=n[s]}return n}
function treeSet(path,value){
  const ss=path.split('/');let n=lastTree;
  for(let i=0;i<ss.length-1;i++){if(!isObj(n[ss[i]]))n[ss[i]]={};n=n[ss[i]]}
  if(value===null||value===undefined)delete n[ss[ss.length-1]];else n[ss[ss.length-1]]=value;
}
let _renderTimer=null;
function scheduleRender(){clearTimeout(_renderTimer);_renderTimer=setTimeout(()=>{try{renderAll()}catch(e){console.error(e)}},120)}

// A remote change (or the echo of our own write). Anything equal to what we already hold is ignored,
// so our own writes never re-render and never clobber unsaved local edits.
export function onRemote(path,rawKey,rawValue){
  if(!lastTree||!S)return;
  // While a write on this record is unanswered its events wait (see settle): the SDK takes a rejected write back
  // through these same listeners before it reports the error, which would wipe the edit off the screen.
  const at=path+'/'+decodeKey(rawKey);
  if(_inflight.some(w=>Object.keys(w.ops).some(p=>overlaps(p,at)))){_held.set(at,[path,rawKey,rawValue]);return}
  const key=decodeKey(rawKey);const value=rawValue===null?undefined:decodeKeys(rawValue);
  const prev=treeGet(path+'/'+key);
  if(sameValue(prev,value))return;
  cacheSoon();
  treeSet(path+'/'+key,value);
  if(_inflight.length)treeApply(_confirmed,path+'/'+key,clone(value));
  try{applyRemote(path,key,value,prev)}catch(e){console.error('applyRemote',path,key,e)}
  scheduleRender();
}
const clone=v=>(v&&typeof v==='object')?JSON.parse(JSON.stringify(v)):v;
function syncFields(target,prev,next,skip){
  // set the fields that differ between prev and next on target; leave everything else (local, unsaved) alone
  const keys=new Set([...Object.keys(prev||{}),...Object.keys(next||{})]);
  for(const k of keys){
    if(skip&&skip.includes(k))continue;
    const a=prev?prev[k]:undefined,b=next?next[k]:undefined;
    if(sameValue(a,b))continue;
    if(b===undefined)delete target[k];else target[k]=clone(b); // a copy, never the tree's own object
  }
}
function replaceInList(arr,idx,item){if(item===undefined){if(idx>=0)arr.splice(idx,1)}else if(idx>=0){syncFields(arr[idx],arr[idx],item)}else arr.push(clone(item))}
function applyRemote(path,key,value,prev){
  if(REC_COLLS[path]){
    const arr=S[path];const idx=arr.findIndex(r=>r&&r.id===key);
    if(value===undefined){if(idx>=0)arr.splice(idx,1);return}
    if(idx>=0){syncFields(arr[idx],prev,value,['touches']);return}
    const rec=clone(value);const tc=treeGet('touches/'+key);if(tc)rec.touches=clone(tc);
    if(!rec.touches)rec.touches={};
    arr.push(rec);return;
  }
  if(path==='touches'){
    const rec=findRec(key);if(!rec)return;   // record not here yet; its touches arrive with it
    rec.touches=rec.touches||{};
    syncFields(rec.touches,prev,value);
    return;
  }
  if(path==='threads'){
    S.threads=S.threads||[];
    replaceInList(S.threads,S.threads.findIndex(t=>t&&t.id===key),value);
    S.threads.sort((a,b)=>(a._ord??0)-(b._ord??0));invalidateThreads();return;
  }
  if(path==='inbox'){
    S.unmatched=S.unmatched||[];
    replaceInList(S.unmatched,S.unmatched.findIndex(u=>u&&(u.key||'')===key),value);return;
  }
  if(path.startsWith('dash/')){
    const name=path.slice(5);S.dash=S.dash||{};
    if(name==='meta'){if(value===undefined)delete S.dash[key];else S.dash[key]=clone(value);return}
    S.dash[name]=S.dash[name]||[];
    const keyFn=DASH_LISTS[name];
    replaceInList(S.dash[name],S.dash[name].findIndex(x=>x&&keyFn(x)===key),value);
    S.dash[name].sort((a,b)=>(a._ord??0)-(b._ord??0));return;
  }
  if(path==='meta'){
    if(key==='flags'||key==='lists'||key==='extra'){syncFields(S,prev,value);return}
    if(value===undefined)delete S[key];else{S[key]=S[key]&&isObj(S[key])?S[key]:{};syncFields(S[key],prev,value)}
    return;
  }
}

// Writes sent and not yet answered, oldest first. lastTree is the server tree with these on top; _confirmed is the
// tree without them, kept only while some are open. _unsent holds the edits of rejected writes until they go out again,
// _held the newest event per record that arrived while a write on that record was open.
let _inflight=[],_confirmed=null,_unsent={};
const _held=new Map();
const overlaps=(a,b)=>a===b||a.startsWith(b+'/')||b.startsWith(a+'/');
function withOps(tree,ops){for(const [p,v] of Object.entries(ops))treeApply(tree,p,clone(v));return tree}

// Write only what changed: the in-memory state is sharded and diffed against the last known server tree,
// and the differing fields go out as one multi-location update.
export function save(){
  if(!stateRef)return;
  if(!_fresh){_saveWaits=true;return}
  if(legacyMode){toast('Read-only: the database is still in the old layout. Run tools/migrate.html first.');return}
  const next=shard(S);
  const ops=diffTree(lastTree||{},next);
  const paths=Object.keys(ops);
  if(!paths.length){_unsent={};return}
  // an edit that is only sent again already has its undo entry
  const resend=Object.keys(_unsent).length>0,before=resend?withOps(clone(lastTree),_unsent):lastTree;
  recordUndo(resend?diffTree(before,next):ops,before);
  const enc={};for(const p of paths)enc[encodePath(p)]=encodeKeys(ops[p]);
  window.__lastOps=ops;cacheSoon();
  if(!_inflight.length)_confirmed=lastTree||{};
  const w={ops:clone(ops)};_inflight.push(w);lastTree=next;_unsent={};
  const ok=()=>{window.__lastSaveOk=new Date().toISOString();settle(w,true)};
  const fail=e=>{settle(w,false);window.__lastSaveError=String(e&&e.message||e);console.error('save rejected',paths,e);toast('Save failed: '+(e&&e.message||e)+'. It is sent again with the next change.')};
  try{Promise.resolve(stateRef.update(enc)).then(ok,fail)}catch(e){fail(e)}
}
// The server answered one write. Accepted: it becomes part of the confirmed tree. Rejected (rules, invalid data): only
// this write leaves the tree, whatever was sent after it stays, so the next save finds its edits missing and sends
// them again.
function settle(w,accepted){
  _inflight=_inflight.filter(x=>x!==w);
  if(accepted)withOps(_confirmed,w.ops);
  else{
    const sent=withOps(clone(lastTree),_unsent);
    let t=clone(_confirmed);for(const x of _inflight)withOps(t,x.ops);
    lastTree=prune(t)||{};
    _unsent=diffTree(lastTree,sent);
  }
  if(!_inflight.length)_confirmed=null;
  const q=[..._held.values()];_held.clear();q.forEach(a=>onRemote(...a));
}
// Read one path straight from the server, bypassing the local tree. Used to confirm that a write landed.
export async function serverGet(path){if(!stateRef)return undefined;const v=(await stateRef.child(encodePath(path)).once('value')).val();return v===null?undefined:decodeKeys(v)}

// Debounced save for rapid edits
export let _saveTimer=null;
export function saveDebounced(){
  clearTimeout(_saveTimer);
  _saveTimer=setTimeout(save,300);
}
// ── Undo: before each save the fields about to change are stored with their previous values (from the last
// known server tree). An undo writes those values back as one small update instead of rewriting the state. ──
export const _undoStack=[];let _undoBusy=false;
// One plain Undo button, always shown: a click takes back the last change (Leif 10.11.2026).
function updateUndoBtn(){const b=document.getElementById('undoBtn');if(!b)return;b.textContent='Undo';b.style.display='inline-block'}
function recordUndo(ops,before){try{if(_undoBusy)return;const paths=Object.keys(ops);if(!paths.length)return;const inv={};for(const p of paths){const v=treeGet(p,before);inv[p]=v===undefined?null:JSON.parse(JSON.stringify(v))}_undoStack.push(inv);if(_undoStack.length>25)_undoStack.shift();updateUndoBtn()}catch(e){}}
function treeApply(tree,path,value){const parts=path.split('/');let n=tree;for(const s of parts.slice(0,-1)){if(!isObj(n[s]))n[s]={};n=n[s]}const last=parts[parts.length-1];if(value===null||value===undefined)delete n[last];else n[last]=value}
export function pushUndo(){} // kept for callers; undo entries are recorded inside save()
export function undoLast(){if(!_undoStack.length){toast('Nothing to undo');return}const inv=_undoStack.pop();_undoBusy=true;try{const tree=withOps(clone(lastTree||{}),_unsent);for(const [p,v] of Object.entries(inv))treeApply(tree,p,v);const prev=ensureDefaults(unshard(tree));Object.keys(S).forEach(k=>delete S[k]);Object.assign(S,prev);save();renderAll();toast('Last change undone')}finally{_undoBusy=false}updateUndoBtn()}
export function lastKnownTree(){return lastTree}
