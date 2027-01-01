// Checks of save() when the server rejects a write. Invented records only; each check makes its own and removes it.
// The stub holds every write until the check accepts or rejects it, so the order of the answers is fixed.
const tick=()=>new Promise(r=>setTimeout(r,20));
export async function saveChecks(t,A){
  const db=(id,f)=>window.__db.get('crm/companies/'+id+(f?'/'+f:''));
  const rec=id=>A.S.companies.find(c=>c.id===id);
  const answer=async(i,how)=>{window.__heldWrites()[i][how]();await tick()};
  let n=0;
  const check=(name,fn)=>t('Save: '+name,async()=>{
    const id='zz_save'+(++n);
    A.S.companies.push({id,kind:'target',name:'Musterwerk Speichertest',stage:'Identified',notes:'old',touches:{}});
    A.save();await tick();
    if(!db(id))return 'setup not written (the database must be in the new layout, mode=sharded)';
    window.__holdWrites();
    const err=console.error;console.error=()=>{};
    try{return await fn(id,rec(id))}
    finally{console.error=err;while(window.__heldWrites().length)await answer(0,'accept');window.__releaseWrites();A.S.companies=A.S.companies.filter(c=>c.id!==id);A.save();await tick()}
  });
  // what the next change brings to the server
  const next=async r=>{r.city='Musterstadt';A.save();while(window.__heldWrites().length)await answer(0,'accept')};

  await check('an edit rejected after a second save started is sent with the next change',async(id,r)=>{
    r.notes='first edit';A.save();r.priority='second edit';A.save();
    await answer(0,'reject');await answer(0,'accept');
    if(rec(id).notes!=='first edit')return 'gone from the screen: '+rec(id).notes;
    await next(r);const d=db(id);
    return d.notes==='first edit'&&d.priority==='second edit'&&d.city==='Musterstadt'||'on the server: '+JSON.stringify(d)});
  await check('a rejected edit stays on screen and is sent with the next change',async(id,r)=>{
    r.notes='first edit';A.save();await answer(0,'reject');
    if(rec(id).notes!=='first edit')return 'gone from the screen: '+rec(id).notes;
    await next(r);return db(id,'notes')==='first edit'||'on the server: '+db(id,'notes')});
  await check('the same field edited twice, both rejected: the newer value is sent',async(id,r)=>{
    r.notes='first edit';A.save();r.notes='newer edit';A.save();
    await answer(0,'reject');await answer(0,'reject');await next(r);
    return db(id,'notes')==='newer edit'&&rec(id).notes==='newer edit'||'on the server: '+db(id,'notes')});
  await check('a rejected new record arrives whole although a later edit on it was accepted',async(id)=>{
    const k=id+'_new',c={id:k,kind:'target',name:'Neuwerk Beispiel',stage:'Identified',touches:{}};
    A.S.companies.push(c);A.save();c.notes='later edit';A.save();
    try{await answer(0,'reject');await answer(0,'accept');await next(c);const d=db(k)||{};
      return d.name==='Neuwerk Beispiel'&&d.notes==='later edit'&&!!rec(k)||'on the server: '+JSON.stringify(d)}
    finally{A.S.companies=A.S.companies.filter(x=>x.id!==k)}});
  await check('Undo after a rejected save takes back only the last change',async(id,r)=>{
    r.notes='first edit';A.save();r.priority='second edit';A.save();
    await answer(0,'reject');await answer(0,'accept');
    A.undoLast();while(window.__heldWrites().length)await answer(0,'accept');const d=db(id);
    return d.notes==='first edit'&&d.priority===undefined||'on the server: '+JSON.stringify(d)});
  await check('a change from another device arrives although an own edit on the record was rejected',async(id,r)=>{
    r.notes='first edit';A.save();window.__remoteSet('crm/companies/'+id+'/city','Beispielhausen');
    await answer(0,'reject');const s=rec(id);if(s.city!=='Beispielhausen'||s.notes!=='first edit')return 'on screen: '+s.city+', '+s.notes;
    A.save();await answer(0,'accept');return db(id,'notes')==='first edit'&&db(id,'city')==='Beispielhausen'||'on the server: '+JSON.stringify(db(id))});
}
