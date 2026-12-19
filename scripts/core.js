'use strict'
const $=s=>document.querySelector(s),app=$('#app'),modal=$('#modal'),classes=D.classes,build=D.build.BuildID,key='wicked-plan-'+build,cats=['Offensive','Offensive','Defensive','Defensive','Utility','Ascension'],tabs=['traits','runes','gear'],all=[],items={},available={}
for(let [i,c] of classes.entries())for(let k of tabs)for(let [j,t] of c[k].entries()){t.ci=i;t.index=j;t.tab=k;all.push(t);items[t.id]??=t;(available[t.id]??=[]).push(t)}
const fresh=()=>({slots:Array(6).fill(null),runes:Array(6).fill(null),unlocked:[],owners:{},current:0,budget:classes.map(()=>0),found:[],armor:{},gates:{},progress:false})
let S=fresh(),page='home',ci=0,tab='traits',pos=0,timer,offlineStatus='',deferredInstall=null
const c=()=>classes[ci],pick=()=>c()[tab][pos],esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),img=(n,cl='')=>n?`<img alt="" class="${cl}" src="images/${encodeURIComponent(n)}.png" draggable="false">`:'',btn=(cmd,label,cl='')=>`<button class="action ${cl}" data-do="${cmd}">${label}</button>`,money=n=>`<span class="money">${n===null?'∞':Number(n).toLocaleString('en-US')} ${img('uiInsightIcon')}</span>`
function rich(s){
let resources={StatHealth:'Health',StatMaxHealth:'Health',StatMaxFocus:'Focus',StatFocus:'Focus',StatFocusCost:'Focus',StatFocusGain:'Focus',StatStamina:'Stamina',StatStaminaCost:'Stamina',StatHealing:'Health',StatDamage:'Damage'}
return esc(s).replace(/&lt;style=(\w+)&gt;/g,'<span class="$1">').replace(/&lt;\/style&gt;/g,'</span>').replace(/&lt;.*?&gt;/g,'').replace(/\[!?([\w:]+)\]/g,(_,k)=>resources[k]?img('uiStat'+resources[k]+'Icon','stat '+resources[k]):'').replace(/[ \t\u00a0]+/g,' ').replace(/\r?\n/g,'<br>').replace(/\s+([,.])/g,'$1').replace(/\{\d+\}/g,'⟨unverified⟩').trim()
}
function notify(m){let el=$('#toast');el.textContent=m;el.hidden=false;clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,3400)}
function dialog(title,body){pauseClip();modal.innerHTML=`<div class=topline><h2>${esc(title)}</h2><button data-do=close aria-label="Close" class=close>×</button></div>`+body;if(!modal.open)modal.showModal();modal.scrollTop=0}
function persist(){S.current=ci;writeLocal(key,S);writeLocal(simKey,P)}
function restore(v){
if(!v||typeof v!=='object'||![build,36789].includes(v.build)||![1,2].includes(v.version))throw Error('Choose a build export from 36789 or 36823.')
let s=v.plan,n=fresh(),old=v.build!==build
if(![s.runes,s.slots,s.unlocked,s.budget].every(Array.isArray)||s.unlocked.length>2000||s.slots.length!==6||s.runes.length!==6||s.budget.length!==24)throw Error('Incomplete planner file.')
let map=i=>Number.isInteger(i)&&classes[i]?(old?classes.findIndex(k=>k.classId===D.previous[i]):i):0
n.current=map(s.current);n.progress=!old&&s.progress===true
for(let [i,b] of s.budget.entries())n.budget[map(i)]=Number.isInteger(b)&&b>=0&&b<=99999999?b:0
for(let id of new Set(s.unlocked)){let t=Object.hasOwn(items,id)?items[id]:null;if(!t||t.tab==='gear')continue;let i=map(s.owners?.[id]);n.unlocked.push(id);n.owners[id]=available[id].some(z=>z.ci===i)?i:t.ci}
for(let k of ['slots','runes'])for(let [i,id] of s[k].entries()){if(!Object.hasOwn(items,id)||n[k].includes(id)||items[id].category!==(k==='slots'?cats[i]:'Rune'))continue;n[k][i]=id}
n.found=all.filter(t=>t.tab==='gear'&&Array.isArray(s.found)&&s.found.includes(t.id)).map(t=>t.id)
for(let k of ['Helm','Body','Legs','Gloves']){let id=s.armor?.[k];if(Object.hasOwn(items,id)&&items[id].type===k)n.armor[k]=id}
for(let i=1;i<=6;i++)n.gates[i]=[1,2,3,4].includes(s.gates?.[i])?s.gates[i]:1
return n
}
function spent(i){return S.unlocked.reduce((a,id)=>a+(S.owners[id]===i?available[id].find(x=>x.ci===i).cost:0),0)}
function balance(i){return S.budget[i]-spent(i)}
function found(t){if(!S.progress)return true;if(t.tab==='gear')return S.found.includes(t.id);if(t.category==='Rune'&&!t.cerim&&t.from?.length)return t.from.some(i=>S.found.includes(i));return true}
const known=t=>!S.progress||S.unlocked.includes(t.id),gear=()=>P.weapon?items[P.weapon]:null
function lock(t){if(!S.progress)return '';if(!found(t))return t.tab==='gear'?'Mark this item as discovered.':'Discover a weapon with this rune.';if(t.level>P.level)return 'Required Level: '+t.level;if(t.tier>(S.gates[classes[t.ci].factionId]||1))return 'Requires faction progress · Tier '+t.tier;return ''}
function allowed(t){return !!t&&found(t)&&!lock(t)&&(t.tab==='gear'||known(t))}
function compatible(t){let w=gear();return !w||t.tab!=='runes'||w.runes.includes(t.id)||!t.compatibleWeapons.some(k=>k!=='None')||t.compatibleWeapons.some(k=>normalized(k)===normalized(w.family))}
function active(t){return t.tab==='traits'?S.slots.includes(t.id):t.tab==='runes'?S.runes.includes(t.id):t.category==='Weapon'?P.weapon===t.id:S.armor[t.type]===t.id}
function openEntry(t){showClass(t.ci,t.tab,t.index)}
function showClass(i,k='traits',j=0){page='detail';ci=i;tab=k;pos=j;persist();render();window.scrollTo(0,0)}
function primary(t){if(active(t))return 'Unequip';if(t.tab==='gear'&&!found(t))return 'Mark discovered';if(lock(t))return 'Progression';if(!known(t)&&t.tab!=='gear')return 'Unlock · '+money(t.cost);return t.category==='Rune'?'Bind rune':'Equip'}
