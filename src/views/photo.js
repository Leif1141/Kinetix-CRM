import {findRec} from '../state.js';
import {toast, today} from '../util.js';
import {renderAll} from '../main.js';
import {save} from '../store/firebase.js';
// Photo upload (Leif 06.12.2026): cut to a centred square, 128 px, JPEG, about 5-10 KB on the record.
export function shrinkPhoto(file,px){px=px||128;return new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=rej;fr.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>{const s=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,px,px);g.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,px,px);res(c.toDataURL('image/jpeg',0.82))};im.src=fr.result};fr.readAsDataURL(file)})}
export async function setPhoto(id,el){const f=el&&el.files&&el.files[0];if(!f)return;const r=findRec(id);if(!r)return;
  try{r.photo=await shrinkPhoto(f);r.photoSrc='Upload '+today();r.updatedAt=new Date().toISOString();save();renderAll();toast('Foto gespeichert')}catch(e){toast('Bild nicht lesbar')}}
export function clearPhoto(id){const r=findRec(id);if(!r)return;r.photo='';r.photoSrc='';r.updatedAt=new Date().toISOString();save();renderAll()}
