import {ADV_CATS, ADV_STATUS, CHANNELS, DEADREASONS, OUTREACH, PTYPES, STAGES} from './constants.js';

// Patch contract as data (Leif 16.11.2026); exported in the backup and as KinetixCRM Contract.json. Version +1 on any change.
const SET_FIELDS=['metrics','namedOn','street','zip','homeStreet','homeZip','homeCity','notes','nextAction','nextDate','nextSet','angle','flag','description','contact','email','domain','title','city','address','networkPath','introPath','ptype','market','geo','status','category','ownership','location','priority','firm','cadence','orgId','linkedin','phone','mobile','detail','lastSummary','lastSummaryDate','deadReason','revisitDate','revenue','ebitda','ebit','gm','industry','tier','website','rationale','score','verdict','outreachChannel','stage','channel','channelVia','letterSent','letterStatus','fav','ignored','cadDone','archived','deadCat','primaryId','relevantFor','relevantCos','notShared','sharedWith','callBriefs','email2','channelDir','career','primaryHand','photo','photoSrc','state','gp','finSrc'];

export const CONTRACT={
  version:4,
  updated:'2026-12-30',
  ops:{
    upsertAdvisor:['match','set'],
    upsertCompany:['match','set'],
    upsertPerson:['match','set'],
    addTouch:['match','key','touch'],
    setStage:['match','stage'],
    thread:['id'],
    mapEmail:['match','email'],
    ignore:['email|domain'],
    setTouch:['match','key','fields'],
    setTouchLink:['match','link'],
    dismissUnmatched:['key'],
    setThread:['id','fields'],
    setField:['match','field','value'],
    noteDone:['match','at'],
    merge:['match','into'],
    unmerge:['match'],
    addList:['name'],
    addToList:['match','name'],
    removeFromList:['match','name'],
    setAnalysed:['items'],
    renameList:['from','to'],
    removeList:['name'],
    dashSet:['key','value'],
    dashAddProgress:['entry'],
    dashUpsertTodo:['id|set'],
    dashRemoveTodo:['id'],
    dashUpsertDecision:['decision'],
    dashDismiss:['decision'],
    dashRestore:['decision']
  },
  setFieldAllowed:{target:SET_FIELDS,advisor:SET_FIELDS,person:SET_FIELDS},
  threadFields:['r','a','o','e','due','p','cat','checked'],
  derived:['thread.a'],
  enums:{
    advisorCategory:ADV_CATS,
    advisorStatus:ADV_STATUS,
    personPtype:PTYPES,
    targetStage:STAGES,
    deadCat:DEADREASONS,
    channel:CHANNELS,
    outreachChannel:OUTREACH,
    threadVerdict:['OPEN_LEIF','OPEN_THEM','CLOSED','DEAD','UNCLEAR']
  },
  skipReasons:['unknown_op','no_match','field_rejected','archived_target','noop','fin_locked','ambiguous_match','personal_address_to_org','not_a_person'],
  redirectReasons:['contact_to_person']
};
// One check before a value is stored: patches (upserts and setField) and the edit form use it.
// An empty value always passes (it clears the field). Returns {ok, value}; value is the normalised form.
const V_DATE=['nextDate','revisitDate','letterSent'],V_NUM=['revenue','ebitda','ebit','gm','gp','score'],V_MAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export function validate(kind,field,value){
  if(value===null||value===undefined||value==='')return {ok:true,value};
  if(field==='finSrc')return {ok:typeof value==='object'&&['profile','master','adviser','leif'].includes(value.kind)&&/^\d{4}-\d{2}-\d{2}$/.test(value.date||''),value};
  if(field==='stage')return {ok:kind!=='target'||CONTRACT.enums.targetStage.includes(value),value};
  if(V_DATE.includes(field))return {ok:/^\d{4}-\d{2}-\d{2}$/.test(String(value))&&!isNaN(new Date(value+'T12:00:00')),value};
  if(V_NUM.includes(field)){const n=typeof value==='number'?value:+String(value).trim().replace(',','.');return {ok:!isNaN(n),value:n}}
  if(field==='email'||field==='email2'){const v=String(value).trim();return {ok:v.split(/[;,\s]+/).filter(Boolean).every(p=>V_MAIL.test(p)),value:v}}
  if(field==='phone'||field==='mobile'){
    // one number per field; 'office / M mobile' in phone is split by splitPhones after the write, so it passes here
    const v=String(value).trim(),dg=(v.match(/\d/g)||[]).length,two=/\d[\d\s\-()]{5,}\s*[\/;|,]\s*(?:M(?:obil|obile)?[.:]?\s*)?\+?\d[\d\s\-()]{6,}/i.test(v);
    return {ok:dg>=6&&dg<=(field==='phone'&&two?34:17)&&!(field==='mobile'&&two)&&!/[A-Za-zÄÖÜäöü]{4,}/.test(v.replace(/Mobile?|Zentrale|Durchwahl/gi,'')),value:v};
  }
  return {ok:true,value};
}
export function fieldAllowed(kind,field){return ((CONTRACT.setFieldAllowed[kind]||[])).includes(field)}
