// Dashboard > Cadence: static weekly and monthly rhythm, loaded when the Dashboard renders, so the app's start stays small (28.11.2026).
import {dEsc} from './dash.js';

export function renderCadence(idx){const el=document.getElementById('dp'+idx);if(!el)return;
const wk=[['Monday','30 min weekly plan from Today: overdue down to zero, pick the 10 letter targets of the week (Pipeline, column "To contact")','Leif','Result: list of the 10 letters, appointments of the week checked'],
['Tuesday','Shortlist review, 1 h (calendar 16:00 CEST)','Leif, Tim, Tommy','Discuss new profiles, verdict per company, letter yes/no; Tim enters the result in MASTER Scoring'],
['Wednesday','Letter block: check and sign 5 letters, to Georg/Gabi; follow-up email day 10, call 14 days after it, short email 6 months after the call, annual letter (cadence on Today)','Leif','Record the letter as sent in the CRM, the cadence runs automatically'],
['Thursday','Shortlist review, 1 h (calendar 16:00 CEST); adviser and partner calls (sourcing partners, banks)','Leif, Tim, Tommy','Release the second half of the 10 letters; check partner names against the own list'],
['Friday','Numbers of the week: letters out (target 10), replies, meetings, channel rate (Pipeline, Channels); CRM hygiene (without next step = 0)','Leif, Tim','Short weekly update to Tommy; open promises from Granola checked']];
const mo=[['Week 1','Pipeline report and investor update (lead investor), funnel numbers of the month','Leif','Short update, funnel snapshot'],
['Week 2','Partner review: sourcing partners and banks; which names run through whom (Shared with)','Leif','No double approaches, fee questions settled'],
['Week 3','Trade fair and association planning (next 8 weeks), long list refill: next 500 companies in scoring','Leif, Tim','Fair shortlist, new MASTER Scoring file'],
['Week 4','Go through passed and on-hold companies: revisit dates, second letters after 6 months, lessons from the reasons','Leif','Cleaned pipeline, letter building blocks updated']];
const kp=[['Letters per week','10','Today scorecard, Pipeline tile "Letters this week"'],['Shortlist reviews per week','2','Tue and Thu, 1 h'],['Overdue items on Monday evening','0','Today'],['Live companies without next step','0','Today scorecard'],['Reply rate on letters after 30 days','from 20 %','Pipeline, Channels']];
let h='<div class="dsec"><div class="dsec-hdr" data-click="toggleSection|$el">Weekly rhythm (Leif, Tim, Tommy) <span class="chevron">&#9660;</span></div><div class="dsec-body" style="max-height:none"><table><tr><th style="width:90px">Day</th><th>Activity</th><th style="width:130px">Who</th><th>Result</th></tr>';
wk.forEach(([d,a,o,n])=>h+=`<tr><td style="font-weight:600">${dEsc(d)}</td><td>${dEsc(a)}</td><td>${dEsc(o)}</td><td style="color:var(--gray);font-size:11px">${dEsc(n)}</td></tr>`);
h+='</table></div></div><div class="dsec" style="margin-top:16px"><div class="dsec-hdr" data-click="toggleSection|$el">Monthly rhythm <span class="chevron">&#9660;</span></div><div class="dsec-body" style="max-height:none"><table><tr><th style="width:110px">When</th><th>Activity</th><th style="width:130px">Who</th><th>Result</th></tr>';
mo.forEach(([d,a,o,n])=>h+=`<tr><td style="font-weight:600">${dEsc(d)}</td><td>${dEsc(a)}</td><td>${dEsc(o)}</td><td style="color:var(--gray);font-size:11px">${dEsc(n)}</td></tr>`);
h+='</table></div></div><div class="dsec" style="margin-top:16px"><div class="dsec-hdr" data-click="toggleSection|$el">Targets <span class="chevron">&#9660;</span></div><div class="dsec-body" style="max-height:none"><table><tr><th>Measure</th><th class="r" style="width:90px">Target</th><th>Where to read it</th></tr>';
kp.forEach(([k,v,w])=>h+=`<tr><td>${dEsc(k)}</td><td class="num">${dEsc(v)}</td><td style="color:var(--gray);font-size:11px">${dEsc(w)}</td></tr>`);
h+='</table></div></div>';el.innerHTML=h}
