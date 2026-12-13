import {findRec} from '../state.js';
import {esc, toast, today} from '../util.js';
import {renderAll} from '../main.js';
import {save} from '../store/firebase.js';
// Photo upload (Leif 06.12.2026): cut to a centred square, 128 px, JPEG, about 5-10 KB on the record.
export function shrinkPhoto(file,px){px=px||128;return new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=rej;fr.onload=()=>{const im=new Image();im.onerror=rej;im.onload=()=>{const s=Math.min(im.width,im.height),c=document.createElement('canvas');c.width=c.height=px;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,px,px);g.drawImage(im,(im.width-s)/2,(im.height-s)/2,s,s,0,0,px,px);res(c.toDataURL('image/jpeg',0.82))};im.src=fr.result};fr.readAsDataURL(file)})}
export async function setPhoto(id,el){const f=el&&el.files&&el.files[0];if(!f)return;const r=findRec(id);if(!r)return;
  try{r.photo=await shrinkPhoto(f);r.photoSrc='Upload '+today();r.updatedAt=new Date().toISOString();save();renderAll();toast('Foto gespeichert')}catch(e){toast('Bild nicht lesbar')}}
export function clearPhoto(id){const r=findRec(id);if(!r)return;r.photo='';r.photoSrc='';r.updatedAt=new Date().toISOString();save();renderAll()}

// Large view (Leif 13.12.2026): click on the photo opens it big, Escape, a click outside or the x closes it.
// The stored photo is 128 px, so it is shown at 320 px at most. "Foto ändern" uploads a new one from here.
export function closePhoto(){const o=document.getElementById('kxPhoto');if(o){o.remove();document.removeEventListener('keydown',_photoKey,true)}}
function _photoKey(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePhoto()}}
export function showPhoto(id){const r=findRec(id);if(!r||!r.photo)return;closePhoto();
  const o=document.createElement('div');o.id='kxPhoto';o.className='photo-lb';
  const src=r.photoSrc?String(r.photoSrc):'';const link=/^https?:\/\//.test(src)?'<a href="'+esc(src)+'" target="_blank" rel="noopener">Quelle</a>':esc(src);
  o.innerHTML='<div class="photo-lb-box"><button class="photo-lb-x" title="Schließen">&times;</button><img src="'+r.photo+'" alt=""><div class="photo-lb-cap"><b>'+esc(r.name||'')+'</b>'+(link?' <span class="muted">'+link+'</span>':'')+'</div><label class="photo-lb-chg">Foto ändern<input type="file" accept="image/*" hidden></label></div>';
  o.addEventListener('click',e=>{if(e.target===o||e.target.closest('.photo-lb-x'))closePhoto()});
  o.querySelector('input').addEventListener('change',e=>{closePhoto();setPhoto(id,e.target)});
  document.body.appendChild(o);document.addEventListener('keydown',_photoKey,true)}
