'use strict'
const labKey='wicked-theorycraft-saves-v2-'+build,armors=['Helm','Body','Gloves','Legs']
const slotName=k=>k==='w'?'Weapon':k[0]==='r'?'Rune '+(+k[1]+1):k[0]==='t'?cats[k[1]]:k
const byID=id=>Object.hasOwn(items,id)?items[id]:null
const icon=t=>img(t.tab==='traits'?classes[t.ci].emblem:t.icon)
const blank=(name='Untitled build')=>({name,plan:fresh(),simulation:{...emptyProfile(),model:true},tab:'runes',chosen:null})
function sanitize(x){
 let plan=restore({...x,version:x.version??2,build:x.build??build}),simulation=cleanProfile(x.simulation)
 plan.progress=false;plan.unlocked=[];plan.owners={};plan.found=[];plan.budget=classes.map(()=>0);plan.gates={}
 return {name:String(x.name||'Imported build').trim().slice(0,64),plan,simulation,tab:tabs.includes(x.tab)?x.tab:'runes',chosen:byID(x.chosen)?.id||null}
}
let savedLab=readLocal(labKey,{}),builds=[],which=0,historyLab=[],pendingImport=null
if(Array.isArray(savedLab.builds))for(let b of savedLab.builds)try{builds.push(sanitize(b))}catch{}
if(!builds.length)builds.push(blank())
if(Number.isInteger(savedLab.which)&&builds[savedLab.which])which=savedLab.which
historyLab=builds.map(()=>[])
const totals=Object.fromEntries(tabs.map(k=>[k,new Set(all.filter(t=>t.tab===k).map(t=>t.id)).size]))
let selected=null,across=savedLab.across===true,filter='All',target='',section='browser',editStart='',passiveIndex=-1
function activate(restorePage=false){
 let b=builds[which];S=b.plan;P=b.simulation
 if(restorePage){target='';passiveIndex=-1;resetQuery();ci=S.current||0;tab=b.tab;selected=c()[tab].find(t=>t.id===b.chosen)||c()[tab][0]}
}
function saveLab(){
 S.current=ci;builds[which].tab=tab;builds[which].chosen=selected?.id||null
 try{localStorage.setItem(labKey,JSON.stringify({builds,which,across}));$('#saveStatus').textContent='Saved'}
 catch{$('#saveStatus').textContent='Export to save';notify('Storage unavailable. Export this build to keep it.')}
}
function switchBuild(i){
 which=i;activate(true);render()
 for(let e of document.querySelectorAll('.scroll'))e.scrollTop=0
 $('#results .chosen')?.scrollIntoView({block:'nearest'});saveLab()
}
function buildForm(mode){
 let creating=mode!=='rename',b=builds[which],title={new:'New build',rename:'Rename build',duplicate:'Duplicate build',import:'Import build'}[mode]
 let name=mode==='new'?'':mode==='duplicate'?b.name+' copy':mode==='import'?pendingImport.name:b.name
 dialog(title,`<form id="nameForm"><label>Build name<input aria-label="Build name" name="title" required maxlength="64" placeholder="Name this build" value="${esc(name.slice(0,64))}"></label>
 <p id="nameHint">${mode==='new'?'Starts at level 1 with all slots empty.':mode==='import'?'This adds a separate saved build.':'Changes are saved in this browser.'}</p>
 <div class=wrap><button class="action primary">Save</button><button type=button class=action data-do=close>Cancel</button>${creating?'':'<button class="action danger" type=button data-do=delete>Delete build</button>'}</div></form>`)
 let input=$('#nameForm input');input.focus();input.select()
 $('#nameForm').onsubmit=e=>{
 e.preventDefault();let n=input.value.trim()
 if(!n||builds.some((v,i)=>(creating||i!==which)&&v.name.toLowerCase()===n.toLowerCase())){$('#nameHint').textContent=n?'That name is already in use.':'Enter a build name.';return}
 modal.close()
 if(!creating){b.name=n;chromeLab();saveLab();return}
 saveLab()
 let v=mode==='duplicate'?structuredClone(b):mode==='import'?pendingImport:blank()
 pendingImport=null;v.name=n;builds.push(v);historyLab.push([]);switchBuild(builds.length-1)
 }
}
activate(true)
function remember(snapshot=JSON.stringify(builds[which])){
 let h=historyLab[which];if(snapshot!==h.at(-1))h.push(snapshot);if(h.length>50)h.shift()
 $('#undo').disabled=false
}
function change(fn){remember();fn();activate();render();saveLab()}
function gearTotals(){
 let equipped=Object.values(S.armor).map(byID).filter(Boolean)
 return Object.fromEntries(['armor','weight','poise'].map(k=>[k,equipped.reduce((a,t)=>a+(t[k]??0),0)]))
}
function measureRune(t,i=which){
 let prevP=P,prevS=S
 try{
 S=builds[i].plan;let worn=gearTotals();P={...builds[i].simulation}
 P.weight+=worn.weight;P.armor+=worn.armor
 let ok=!!P.weapon&&compatible(t)
 if(!ok&&t.tab==='runes'&&(P.weapon||!t.sim?.heal))P.model=false
 let u=compute(t)

 if(t.tab==='runes'&&!ok&&(P.weapon||u.dmg))u.status.unshift(P.weapon?'Weapon mismatch. The rune can still be planned.':'Equip a weapon to estimate hit damage.')
 if(!ok&&t.tab==='runes'){u.canEstimate=false}
 if(lastPatch?.stale)u.status.unshift('Patch mismatch. Estimates are disabled.')
 u.physical=P.apply&&S.slots.some(id=>items[id]?.asset==='berserkerTraitDoubleEdgedAxe.asset') ? .10 : 0
 u.worn=worn;u.worn.armor=(worn.armor+builds[i].simulation.armor)*(1+u.fx.delta.armor)
 u.worn.weight=P.weight;u.ok=ok
 return u
 }finally{P=prevP;S=prevS}
}

const integerKeys=['level','upgrade','targets','staggers','burning','bosses','plate','slip','rage','savor','hit']
const num=(k,label,placeholder='',symbol='',extra='')=>{
 let [min,max]=bounds[k]||[1,k==='hit'?100:1e6],val=['hit','measure'].includes(k)?P[k][selected?.id]:P[k]
 return `<label class="field ${extra}">${symbol?img('uiStat'+symbol+'Icon'):''}<span>${label}</span><input aria-label="${label}" data-input="${k}" min="${min}" max="${max}" step="${integerKeys.includes(k)?1:'any'}" type="number" inputmode="${integerKeys.includes(k)?'numeric':'decimal'}" placeholder="${placeholder}" value="${val??''}"></label>`
}
const toggle=(k,l)=>`<label class=toggle><input type=checkbox data-input="${k}" ${P[k]?'checked':''} ${k==='model'&&lastPatch?.stale?'disabled':''}>${l}</label>`
function keepDetails(node,html){
 let open=new Set([...node.querySelectorAll('details[open]')].map(e=>e.dataset.section||e.querySelector('summary').textContent))
 let top=node.scrollTop;node.innerHTML=html
 for(let d of node.querySelectorAll('details'))if(open.has(d.dataset.section||d.querySelector('summary').textContent))d.open=true
 node.scrollTop=top
}
function inputs(){
 $('#inputs').innerHTML=`<div class=twice>${num('level','Level','','','prominent')}${num('upgrade','Weapon Lv','','','prominent')}</div>
 <div class=resources>${num('hp','Max Health',sheet().natural,'Health')}${num('focus','Max Focus','','Focus')}${num('stamina','Max Stamina','','Stamina')}${num('base','Rune base',gear()?fmt(sheet().calculated):'Auto','Damage')}</div>`
 keepDetails($('#options'),`<details open data-section=combat><summary>Combat inputs</summary>
 ${num('crit','Critical Chance %')}${num('critBonus','Critical Damage %')}${num('bonus','Damage bonus %')}${num('elemental','Element bonus %')}${num('mit','Enemy mitigation %')}${num('distance','Distance')}<div id=runeInputs></div>
 <small>Hits and observations apply to the selected rune. Empty Health and Rune base fields use the level and weapon curves.</small></details>
 <details><summary>Conditions &amp; stacks</summary>${['charged','perfect','ranged','bleeding','bite','primed'].map((k,j)=>toggle(k,['Charged attack','Perfect charge','Ranged attack','Target bleeding',"Spend Winter’s Bite",'Cost condition met'][j])).join('')}
 ${[['targets','Enemies hit'],['lost','Health lost %'],['staggers','Staggers'],['burning','Burning enemies'],['bosses','Burning bosses'],['rage','Rage'],['plate','Frost plates'],['slip','Slipstream'],['savor','Savor']].map(x=>num(...x)).join('')}</details>
 <details><summary>Additional stats</summary>${num('retaliation','Retaliation','Optional')}${num('backstab','Backstab')}${num('armor','Extra armor')}${num('weight','Extra weight')}<small>Extra armor and weight add to the four armor slots. Include any other equipment here.</small></details>
 <div class=checks>${toggle('apply','Apply supported traits')}${toggle('model','Estimate damage and costs')}</div>`)
}

function derived(){
 let t=selected?.tab==='runes'?selected:null,u=measureRune(t||c().traits[0]),a=u.a,e=u.fx.delta
 $('[data-input=hp]').placeholder=fmt(a.natural);$('[data-input=base]').placeholder=gear()?fmt(a.calculated):'Auto'
 let w=gear(),poise=(w?a[1]:0),defense=u.worn.poise
 const vitals=[['Health',fmt(a.hp)],['Health Regen',fmt(sim.hero.OutOfCombatHealthRegen*5)+'/5s'],['Healing Efficiency',pct(e.healing)],['Barrier Gain',pct(e.barrier)],['Focus',fmt(P.focus)],['Focus Gain on Parry',fmt(sim.parryFocus)],...(w?[['Focus Gain on Attack',fmt(w.focus)]]:[]),['Stamina',fmt(P.stamina)],['Stamina Regen',fmt(sim.hero.StaminaRegen)+'/s'],...(w?[['Attack Cost',fmt(w.stamina)]]:[])]
 let attack=[['Power',fmt(Math.round(100*(1+a.power)))]]
 if(w)attack.push(['Attack Damage',fmt(Math.round(a[0]*(1+a.power)))],['Poise Damage',fmt(Math.round(poise*10))],['Stagger Damage',fmt(Math.round(interp(sim.staggerCurve,poise)))],['Backstab Damage',fmt(P.backstab||a[6])],['Rune base',fmt(a.base)])
 attack.push(['Critical Chance',pct(clamp(0,P.crit/100+e.crit,1))],['Critical Damage',pct(P.critBonus/100+e.critBonus)])
 const lines=[['Armor',fmt(u.worn.armor)],['Poise Defense',fmt(defense)],['Stagger Resistance',pct(interp(sim.resistanceCurve,defense/10))],['Damage taken',pct(e.incoming)],['Weight',fmt(u.worn.weight)]]
 if(u.physical)lines.push(['Extra physical taken',pct(u.physical)])
 keepDetails($('#derived'),`<h3>Vitals</h3>${block(vitals)}<h3>Offense</h3>${block(attack)}<h3>Defense</h3>${block(lines)}<h3>Utility</h3>${block([['Hunger Limit',fmt(sim.hunger)]])}
 <details><summary>Stat calculations</summary><small>Base estimates before affixes. Health Regen uses the out-of-combat rate. Stamina starts at the hero base. Enter the current value from your character sheet to include bonuses.</small>
 <small>Power = 100 × (1 + ${pct(a.power)}). Health = ${fmt(sim.hero.MaxHealth)} + ${fmt(a.natural-sim.hero.MaxHealth)}${P.hp!=null?' (overridden)':''}.</small>
 ${w?`<small>Attack Damage ≈ ${fmt(a[0])} × ${fmt(1+a.power)}. Poise Damage ≈ ${fmt(poise)} × 10. Stagger Damage uses the poise curve. Backstab Damage uses the weapon base unless overridden.</small>`:''}
 <small>Poise Defense uses the armor records in display units (×10). Stagger Resistance uses the poise defense curve at ${fmt(defense/10)}. Attack Cost and Focus Gain use the base weapon values. Equipped effects and rounding can change the game display.</small></details>
 ${u.fx.logs.length||u.fx.other.length?`<div class=traitlog>${u.fx.logs.map(([l,r])=>`<small>${esc(l)} · ${esc(r)}</small>`).join('')}${u.fx.other.length?`<small>Listed only · ${u.fx.other.map(esc).join(', ')}</small>`:''}</div>`:''}`)
 let area=$('#runeInputs')
 if(area.dataset.id!==(t?.id||'')){
 area.dataset.id=t?.id||''
 area.innerHTML=t?`<h3>${esc(t.title)}</h3>${num('hit','Hits landed','1')}${num('measure','Observed hit','Optional')}`:''
 }
}
function slotItem(k){
 if(k==='w')return gear()
 return items[k[0]==='r'?S.runes[k[1]]:k[0]==='t'?S.slots[k[1]]:S.armor[k]]
}
function fits(k,t){return k==='w'?t.category==='Weapon':k[0]==='t'?t.category===cats[k[1]]:k[0]==='r'?t.tab==='runes':t.category==='Armor'&&k===t.type}
function dests(t){return t.tab==='runes'?[0,1,2,3,4,5].map(i=>'r'+i):t.tab==='traits'?cats.flatMap((k,i)=>k===t.category?['t'+i]:[]):[t.category==='Weapon'?'w':t.type]}
function assign(k,id){
 if(k==='w')P.weapon=id||''
 else if(k[0]==='t'||k[0]==='r'){let a=k[0]==='t'?S.slots:S.runes,j=a.indexOf(id);if(id&&j>=0)a[j]=a[k[1]];a[k[1]]=id||null}
 else if(id)S.armor[k]=id
 else delete S.armor[k]
}
function slotHTML(k){
 let t=slotItem(k),name=slotName(k),r=k[0]==='r',cat=k[0]==='t',bad=t&&r&&(!gear()||!compatible(t))
 let hint=bad?'Check weapon':t?(k==='w'?`${handed(t)} ${t.type} · Upgrade ${P.upgrade}`:cat?name+' · '+classes[t.ci].title:r?name:`${name} · ${fmt(t.armor)} armor`):cat?'Choose trait':r?'Bind rune':'Choose '+name.toLowerCase()
 return `<div class="slot ${k==='w'?'weapon':''} ${target===k?'targeted':''} ${bad?'bad':''} ${cat?name.toLowerCase():''}">
 <button data-do="slot:${k}" aria-label="${esc(name+' '+(t?.title||'empty'))}" title="${esc(name+' · '+(t?.title||'Choose an item'))}"><i>${t?icon(t):'+'}</i><span><b>${esc(t?.title||name)}</b><small class="${cat?name.toLowerCase():''}">${esc(hint)}</small></span></button>
 ${t?`<button data-do="remove:${k}" class=x title="Remove ${esc(t.title)}" aria-label="Remove ${esc(t.title)}">×</button>`:''}</div>`
}
function slots(){
 let w=gear(),n=S.runes.filter(Boolean).length,m=S.slots.filter(Boolean).length
 $('#slots').innerHTML=`<h3>Weapon</h3>${slotHTML('w')}
 ${w?`<div class=wline>${img('uiStatStaminaIcon')} ${w.stamina??'—'} Stamina Cost ${img('uiStatFocusIcon')} +${w.focus??'—'} Focus Gain <button data-do="related">Runes ↗</button></div>`:''}
 <h3>Armor <span>${Object.keys(S.armor).length} / 4</span></h3><div class=twice>${armors.map(slotHTML).join('')}</div>
 <h3>Rune bindings <span>${n} / 6</span></h3><div class=twice>${Array.from({length:6},(_,i)=>slotHTML('r'+i)).join('')}</div>
 <h3>Traits <span>${m} / 6</span></h3>
 <div class=twice>${cats.map((name,i)=>`<div><div class="category ${name.toLowerCase()}">${name}</div>${slotHTML('t'+i)}</div>`).join('')}</div>`
}
const titleCase=s=>s[0].toUpperCase()+s.slice(1)

function passiveText(k){
 if(!k.description)return 'No standalone description in this build. See the Brute traits and runes for Retaliation effects.'
 return rich(filled(k.description,k.values))
}
function drawBrowser(){
 let a=c(),k=a.keywords[passiveIndex]
 $('#hero').innerHTML=`${img(a.portrait,'portrait')}<div class=herotop>
 <img class=banner alt="${esc(a.factionName)} emblem" title="${esc(a.factionName)}" src="images/${a.banner}.png">
 <div class=identity><small>${esc(a.factionName)}</small>
 <div class=selector><img alt="${esc(a.title)} seal" class=seal src="images/${a.emblem}.png"><button data-do="cycle:-1" aria-label="Previous class">‹</button><select id="class" aria-label="Class">${classes.map((t,i)=>`<option value="${i}" ${i===ci?'selected':''}>${esc(t.title)}</option>`).join('')}</select><button data-do="cycle:1" aria-label="Next class">›</button></div><p>${esc(a.description)}</p></div></div>
 <div class=passives><span>Passives</span>${a.keywords.map((p,i)=>`<button data-do="passive:${i}" aria-expanded="${i===passiveIndex}" class="${i===passiveIndex?'on':''}">${esc(p.name)}</button>`).join('')}</div>
 ${k?`<div class="passiveText scroll"><button data-do="passive:${passiveIndex}" aria-label="Close passive">×</button>${passiveText(k)}</div>`:''}`
 $('#tabs').innerHTML=tabs.map(k=>`<button class="${tab===k?'on':''}" data-do="tab:${k}">${titleCase(k)} <span>${across?totals[k]:c()[k].length}</span></button>`).join('')
 let opts=tab==='gear'?['All','Weapon','Armor',...armors]:tab==='runes'?['All','Compatible','Cerim','Mainhand','Equipped']:['All',...new Set(cats),'Equipped']
 if(!opts.includes(filter))filter='All'
 $('#filter').innerHTML=opts.map(k=>`<option value="${k}" ${k===filter?'selected':''}>${k==='All'?'All types':k}</option>`).join('')
 $('#scope').setAttribute('aria-pressed',across);$('#scope').classList.toggle('on',across)
 $('#target').innerHTML=target?`<span>Choosing ${slotName(target)}${slotItem(target)?' · '+esc(slotItem(target).title):''}</span><button data-do="cancel">Cancel ×</button>`:''
}

function groupName(t){
 if(t.tab==='traits')return 'Tier '+t.tier
 if(t.tab==='runes')return t.cerim?'Cerim':'Mainhand'
 return t.category==='Weapon'?'Weapons · '+t.type:t.type
}
function results(reset=false){
 let box=$('#results'),top=box.scrollTop,r=records(),groups=new Map()
 for(let t of r){let k=groupName(t);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t)}
 const order=k=>tab==='gear'?(armors.includes(k)?1+armors.indexOf(k):0):tab==='runes'?Number(k==='Mainhand'):0
 let keys=[...groups.keys()].sort((a,b)=>order(a)-order(b)||a.localeCompare(b))
 if(!r.includes(selected))selected=r.find(t=>t.id===selected?.id)||r.find(t=>t.ci===ci)||(r.length?groups.get(keys[0])[0]:null)
 if(across&&selected&&selected.ci!==ci){ci=selected.ci;passiveIndex=-1;drawBrowser()}
 box.innerHTML=r.length?keys.map(k=>`<h3 class="groupTitle">${esc(k)}<span>${groups.get(k).length}</span></h3>${groups.get(k).map(entry).join('')}`).join(''):`<div class=empty>No matches${filter==='Compatible'&&!gear()?' · Equip a weapon first':''}. <button data-do="resetFilter">Clear filters</button></div>`
 box.scrollTop=reset?0:top
}
function queryText(s){return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function records(){
 let q=queryText($('#search').value),pool=across?all.filter(t=>t.tab===tab):c()[tab],seen=new Set()
 return pool.filter(t=>{
 if(target&&!fits(target,t)||seen.has(t.id))return false
 if(filter!=='All'&&!(filter==='Compatible'?gear()&&compatible(t):filter==='Equipped'?active(t):filter==='Cerim'?t.cerim:filter==='Mainhand'?!t.cerim:filter===t.category||filter===t.type))return false
 if(q&&!queryText([t.title,t.arch,t.kind,t.type,t.category,classes[t.ci].title,cleanText(filled(t.description,t.sim?.params))].join(' ')).includes(q))return false
 seen.add(t.id);return true
 })
}
const costText=t=>(t.actions?.[0]?.baseCosts||[]).map(v=>`${fmt(v.amount)}${v.mode===1?'%':''} ${v.resource}`).join(' + ')
function entry(t){
 let extra=t.tab==='gear'?(t.category==='Armor'?t.type+' · '+fmt(t.armor)+' armor':handed(t)||t.type):t.tab==='traits'?t.category+' · T'+t.tier:costText(t)||t.kind
 let reason=active(t)?'✓':t.tab==='runes'&&!compatible(t)?'!':''
 return `<button data-do="entry:${t.ci}:${t.index}" class="entry ${t===selected?'chosen':''} ${reason==='!'?'warn':''}" title="${esc(t.title)}" aria-pressed="${t===selected}">${icon(t)}<span><b>${esc(t.title)}</b><small class="${t.category.toLowerCase()}">${across?esc(classes[t.ci].title)+' · ':''}${esc(extra)}</small></span><em>${reason}</em></button>`
}

function equipLabel(t){
 if(target)return slotItem(target)?.id===t.id?'Unequip':(slotItem(target)?'Replace':'Equip')+' '+slotName(target)
 if(active(t))return 'Unequip'
 let keys=dests(t)
 if(keys.length===1)return slotItem(keys[0])?'Replace '+slotName(keys[0]):'Equip'
 return keys.some(k=>!slotItem(k))?(t.tab==='runes'?'Bind rune':'Equip trait'):'Replace slot…'
}

let currentClip='',resumeAfterDialog=false
function inlinePreview(t){
 let mount=$('#player'),clip=t&&sim.videos[t.id],src=clip?(videoSources[t.id]||'runeVideos/'+clip.file):''
 if(src===currentClip&&t&&clip)return
 currentClip=src
 let v=mount.querySelector('video')
 if(v){v.pause();v.removeAttribute('src');v.load()}
 if(!t){mount.innerHTML='';return}
 if(!src){mount.innerHTML='<small>No matching preview for this rune.</small>';return}
 mount.innerHTML=`<video controls muted playsinline loop preload="auto" aria-label="${esc(t.title)} ability preview" src="${esc(src)}"></video>
 <div class=playbar><button data-do="auto" aria-pressed="${autoPreview}">Auto ${autoPreview?'on':'off'}</button><button data-do="rate">${previewRate===1?'1×':'½×'}</button><button data-do="full">Expand</button></div>`
 v=mount.querySelector('video');v.playbackRate=previewRate;v.muted=true
 v.onerror=()=>{if(v.isConnected)mount.innerHTML='<small>Preview unavailable. Keep the runeVideos folder beside the page.</small>'}
 if(autoPreview&&!document.hidden&&!modal.open)v.play().catch(()=>{})
}
function pauseClip(){
 let v=$('#player video')
 if(v&&!v.paused){resumeAfterDialog=true;v.pause()}
}
function chromeLab(){
 $('#library').innerHTML=builds.map((b,i)=>`<option value="${i}" ${which===i?'selected':''}>${esc(b.name)}</option>`).join('')
 $('#undo').disabled=!historyLab[which].length
 $('#version').textContent=lastPatch?.stale?'⚠ '+build:build
 $('#version').setAttribute('aria-label',lastPatch?.stale?'Patch mismatch · Check build':'Build '+build+' · Check for updates')
 $('#version').classList.toggle('warning',!!lastPatch?.stale)
}
function confirmDelete(){
 const last=builds.length===1
 dialog('Delete build?',`<p>Delete <strong>“${esc(builds[which].name)}”</strong> and its saved loadout? This cannot be undone.${last?' An empty build will take its place.':''}</p>
 <div class="wrap">${btn('close','Cancel')}${btn('drop','Delete build','destructive')}</div>`)
 $('#modal [data-do=close].action').focus()
}
function ask(cmd,title,body){dialog(title,`<p>${esc(body)}</p><div class=wrap>${btn(cmd,'Confirm','primary')}${btn('close','Cancel')}</div>`)}
function loadPlan(x){
 if(!x||![build,36789].includes(x.build)||![1,2].includes(x.version)||!x.plan||!x.simulation)throw Error()
 pendingImport=sanitize(x)
 if(!x.theorycraft){pendingImport.simulation.armor=0;pendingImport.simulation.weight=0}
 buildForm('import')
}
function handed(t){if(t.category!=='Weapon')return '';return ({1:'One-handed',2:'Two-handed',5:'Ranged'})[t.hand]||''}
function requirement(t){
 if(t.requiredLevel!=null)return '<div class="requirement '+(t.requiredLevel>P.level?'locked':'')+'">Required Level: '+t.requiredLevel+'</div>'
 if(t.tab==='runes')return t.from?.length?'<div class="requirement">Mainhand · '+t.from.map(id=>esc(byID(id)?.title)).filter(Boolean).join(' / ')+'</div>':''
 return '<div class="requirement">Drop Level: '+t.dropLevel+'</div>'
}
function inspect(reset=false){
 let t=selected,box=$('#inspect'),r=t?.tab==='runes'
 box.hidden=!t;box.classList.toggle('gear',t?.tab==='gear');box.classList.toggle('rune',r);inlinePreview(r?t:null);derived()
 if(!t){$('#readout').innerHTML='';$('#itemHead').innerHTML='';return}
 let g=t.tab==='gear',u=g?null:measureRune(t),tags=g?[[handed(t),t.type].filter(Boolean).join(' | '),classes[t.ci].title]:[classes[t.ci].title,r?t.kind:t.category,r?t.arch:'Tier '+t.tier]
 let body=g?rich(t.description):tooltip(t,u)
 let info=g?(t.category==='Armor'?[['Armor',fmt(t.armor)],['Poise defense',fmt(t.poise)],['Weight',fmt(t.weight)]]:[['Stamina Cost',fmt(t.stamina)],['Base Focus Gain',fmt(t.focus)]])
 :[...u.est,...u.resource,...u.rows].filter(x=>!x[0].includes('modifier'))
 let extra='',warnings=[]
 if(g){

 $('#player').innerHTML=img(t.icon,'gearArtwork')
 if(t.runes?.length)extra+=`<div class=links>Weapon runes ${t.runes.map(i=>byID(i)?btn('reveal:'+i,esc(items[i].title)):'').join('')}</div>`
 if(t.requiredLevel==null)extra+='<small>The drop level does not establish the equip requirement.</small>'
 if(t.fallback)warnings.push('Working name from the asset file.')
 }else{
 warnings=u.status
 if(t.cost!=null)tags.push(fmt(t.cost)+' Insight')
 if(t.title==='Living Shrine'||(t.title==='Offering'&&!S.slots.some(id=>items[id]?.title==='Living Shrine'))){
 let shrine=t.title==='Living Shrine'
 info.push(['5 stacks',fmt(P.focus*(shrine ? .25 : .2))+' HP'],['10 stacks',fmt(P.focus*(shrine ? .6 : .5))+' HP'])
 extra+='<small>Based on Max Focus over 5 seconds, before healing modifiers.</small>'
 }
 let linked=classes[t.ci].keywords.filter(k=>body.toLowerCase().includes(k.name.toLowerCase()))
 extra+=linked.map(k=>`<details><summary>${esc(k.name)}</summary><p>${passiveText(k)}</p></details>`).join('')
 if(r)extra+=`<details><summary>Weapon compatibility</summary><p>${esc(t.compatibleWeapons.filter(w=>w!=='None').join(' · ')||'No restriction listed')}</p><div class=links>${(t.from||[]).map(i=>byID(i)?btn('reveal:'+i,esc(items[i].title)):'').join('')}</div></details>`
 extra+=`<details><summary>Calculations &amp; sources</summary>${valuePanel(t,u,true).replace('Open Simulator to enter a base value or an observed hit.','Enable estimates in the Character panel to model this hit.')}${gear()?formatProfile(u.a):''}<small>${esc(t.asset)}</small>${r&&t.description.includes('{')&&!t.sim?.confirmed?'<small>Game text with calculated values from build 36823. Individual percentages and hit counts may differ at runtime.</small>':''}${t.cerim?'<small>Cerim tier '+t.tier+' · CharacterClassConfigData · tier requirement. Additional faction conditions may apply.</small>':r?'<small>Weapon discovery and purchase conditions can apply. A source weapon’s drop level does not establish a rune unlock level.</small>':''}</details>`
 }
 
 $('#itemHead').innerHTML=`${g?'':icon(t)}<div><h2>${esc(t.title)}</h2><small>${tags.filter(Boolean).map(esc).join(' · ')}</small></div><button class=primary data-do="equip">${esc(equipLabel(t))}</button>`
 let readout=$('#readout')
 if(reset)readout.replaceChildren()
 keepDetails(readout,`${g?'':'<p>'+body+'</p>'}${requirement(t)}${t.sim?.notes?.length?'<small class="warning">Estimated stage or effect values · check in game</small>':''}
 ${u?.est.length?'<small class="estimateLabel">Scenario estimate · before unmodeled effects</small>':''}
 ${info.length?`<div class=values>${info.map(([a,b])=>`<div><small>${esc(a)}</small><strong>${esc(b)}</strong></div>`).join('')}</div>`:''}
 ${g&&body?'<p>'+body+'</p>':''}
 ${warnings.map(s=>`<small class=warning>${esc(s)}</small>`).join('')}

 ${extra}`)
 if(reset){readout.scrollTop=0;$('#itemContent').scrollTop=0}
}
function mobile(k){section=k;document.body.dataset.panel=k;for(let b of document.querySelectorAll('#mobile button'))b.classList.toggle('on',b.dataset.do==='panel:'+k)}
function render(){chromeLab();inputs();slots();drawBrowser();results();inspect();mobile(section)}
function resetQuery(){filter='All';$('#search').value=''}
function browse(k,i=ci,t=null){
 passiveIndex=-1;target='';ci=i;tab=k;selected=t||c()[tab][0];resetQuery();drawBrowser();results(true);inspect(true);slots();mobile('browser')
 if(t||across)$('#results .chosen')?.scrollIntoView({block:'nearest'})
 saveLab()
}
function slotBrowse(k){
 target=k;tab=k[0]==='r'?'runes':k[0]==='t'?'traits':'gear';selected=slotItem(k)||null
 if(selected)ci=selected.ci
 resetQuery();drawBrowser();results(true);inspect(true);slots();mobile('browser')
 $('#results .chosen')?.scrollIntoView({block:'nearest'})
}
function equip(k){
 let t=selected;if(!t)return
 let keys=dests(t)
 if(!k)k=target||keys.find(n=>slotItem(n)?.id===t.id)||keys.find(n=>!slotItem(n))||(keys.length===1?keys[0]:'')
 if(!k)return dialog('Replace a slot',`<p>Equip ${esc(t.title)} in place of</p><div class=choices>${keys.map(n=>btn('put:'+n,slotName(n)+' · '+esc(slotItem(n).title))).join('')}</div>`)
 if(!fits(k,t))return
 let remove=slotItem(k)?.id===t.id
 change(()=>{assign(k,remove?null:t.id);target=''})
 notify(t.title+(remove?' removed':' equipped'))
}

$('#importer').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>1e6)throw Error();loadPlan(JSON.parse(await f.text()))}catch{notify('Select a valid build export from 36789 or 36823.')}}
function download(){
 let a=document.createElement('a'),plan={...S,current:ci}
 let data={version:2,build,plan,simulation:P,name:builds[which].name,tab,chosen:selected?.id,theorycraft:true}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.download=`Wicked-${build}-${builds[which].name.replace(/[^a-z0-9_-]+/gi,'-')}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
function execute(s){
 let [op,x,y]=s.split(':'),t=selected
 if(modal.open)modal.close()
 switch(op){
 case 'close':return
 case 'panel':return mobile(x)


 case 'new':case 'rename':case 'duplicate':return buildForm(op)
 case 'delete':return confirmDelete()
 case 'drop':{
 builds.splice(which,1);historyLab.splice(which,1)
 const last=!builds.length
 if(last){builds.push(blank());historyLab.push([])}
 switchBuild(Math.min(which,builds.length-1))
 $('#library').focus()
 return notify(last?'Build deleted. Started a blank build.':'Build deleted.')
 }
 case 'undo':if(historyLab[which].length){let old=JSON.parse(historyLab[which].pop());S=builds[which].plan=old.plan;P=builds[which].simulation=old.simulation;target='';render();saveLab()}return
 case 'export':return download()
 case 'import':return $('#importer').click()
 case 'passive':passiveIndex=passiveIndex===+x?-1:+x;drawBrowser();return
 case 'auto':autoPreview=!autoPreview;writeLocal(autoplayKey,autoPreview);$('#player button').textContent='Auto '+(autoPreview?'on':'off');$('#player button').setAttribute('aria-pressed',autoPreview);if(autoPreview)$('#player video').play().catch(()=>{});else $('#player video').pause();return
 case 'rate':previewRate=previewRate===1 ? .5 : 1;$('#player video').playbackRate=previewRate;$('#player [data-do=rate]').textContent=previewRate===1?'1×':'½×';return
 case 'full':{let v=$('#player video');if(v.requestFullscreen)v.requestFullscreen().catch(()=>notify('Use the video controls to expand.'));else v.webkitEnterFullscreen?.();return}

 case 'resetStats':return change(()=>{builds[which].simulation={...emptyProfile(),model:true,weapon:P.weapon}})
 case 'clear':return ask('empty','Clear loadout?','Remove the weapon, armor, runes and traits. Character inputs stay unchanged.')
 case 'empty':return change(()=>{builds[which].plan=fresh();P.weapon='';target=''})

 case 'slot':return slotBrowse(x)
 case 'remove':return change(()=>{assign(x,null);target=''})
 case 'cancel':case 'resetFilter':return browse(tab)
 case 'tab':return browse(x)
 case 'cycle':return browse(tab,(ci+classes.length+Number(x))%classes.length)
 case 'scope':across=!across;drawBrowser();results(true);inspect(true);saveLab();return
 case 'related':browse('runes',gear().ci);filter='Compatible';drawBrowser();results(true);inspect(true);return
 case 'reveal':{let v=items[x];return browse(v.tab,v.ci,v)}
 case 'entry':selected=classes[x][tab][y];if(across&&ci!==+x){ci=+x;passiveIndex=-1;drawBrowser()}for(let b of document.querySelectorAll('#results .entry')){let active=b.dataset.do===s;b.classList.toggle('chosen',active);b.setAttribute('aria-pressed',active)}inspect(true);saveLab();return
 case 'put':return equip(x)
 case 'equip':return equip()

 case 'patch':return patchDialog()
 case 'patchFile':return $('#patchFile').click()
 case 'offline':return offlineDialog()
 case 'cache':return cacheApp()
 case 'install':return installApp()
 case 'folder':return $('#clipsDir').click()
 }
}

modal.addEventListener('close',()=>{if(!modal.open&&resumeAfterDialog){$('#player video')?.play().catch(()=>{});resumeAfterDialog=false}})
document.addEventListener('pointerdown',e=>{
 if(passiveIndex!==-1&&!e.target.closest('#hero')){
 passiveIndex=-1;$('#hero .passiveText')?.remove()
 for(let b of document.querySelectorAll('.passives button')){b.classList.remove('on');b.setAttribute('aria-expanded','false')}
 }
})
let tapKey='',tapTime=0
function quickAssign(b){
 if(!b||!b.isConnected||modal.open)return
 let [,x,y]=b.dataset.do.split(':'),t=classes[x][tab][y]
 if(selected!==t)execute(b.dataset.do)
 if(active(t)&&(!target||slotItem(target)?.id===t.id))return notify(t.title+' is already equipped')
 equip()
}
document.addEventListener('click',e=>{
 let b=e.target.closest('[data-do]');if(!b)return
 if(b.classList.contains('entry')&&(e.pointerType==='touch'||e.pointerType==='pen')){
 let now=performance.now(),id=tab+b.dataset.do
 if(tapKey===id&&now-tapTime<400){tapKey='';return quickAssign(b)}
 tapTime=now;tapKey=id
 }else tapKey=''
 execute(b.dataset.do)
})
document.addEventListener('dblclick',e=>quickAssign(e.target.closest('.entry')))
document.addEventListener('change',e=>{if(e.target.id==='library'){saveLab();switchBuild(+e.target.value)}})
document.addEventListener('visibilitychange',()=>{if(document.hidden)$('#player video')?.pause()})
document.addEventListener('focusin',e=>{if(e.target.dataset.input)editStart=JSON.stringify(builds[which])})
document.addEventListener('input',e=>{
 let el=e.target,k=el.dataset.input
 if(el.id==='search'){results(true);inspect(true);return}
 if(!k)return
 let check=el.type==='checkbox',optional=['hp','base','retaliation','hit','measure'].includes(k)
 if(!el.validity.valid||(!check&&el.value===''&&!optional)){el.setAttribute('aria-invalid','true');return}
 el.removeAttribute('aria-invalid')
 if(check||!editStart)remember()
 else if(editStart!=='changed'){remember(editStart);editStart='changed'}
 let val=check?el.checked:el.value===''?null:+el.value
 if(k==='hit'||k==='measure'){if(val==null)delete P[k][selected?.id];else P[k][selected?.id]=val}
 else P[k]=val
 inspect();if(k==='upgrade')slots();saveLab()
})
document.addEventListener('focusout',e=>{
 let el=e.target,k=el.dataset.input
 if(!k)return
 editStart=''
 if(el.hasAttribute('aria-invalid')){el.value=(k==='hit'||k==='measure'?P[k][selected?.id]:P[k])??'';el.removeAttribute('aria-invalid');notify('Use a value from '+el.min+' to '+el.max+'.')}
})
document.addEventListener('change',e=>{
 if(e.target.id==='class')browse(tab,+e.target.value)
 if(e.target.id==='filter'){filter=e.target.value;results(true);inspect(true)}
})
document.addEventListener('keydown',e=>{
 if(modal.open||e.target.matches('input,select,textarea,video'))return
 if(e.key==='Escape'&&passiveIndex>=0){passiveIndex=-1;drawBrowser();return}
 if(e.key==='Escape'&&target)execute('cancel')
 if(e.key==='/'){e.preventDefault();mobile('browser');$('#search').focus()}
 if(e.ctrlKey&&e.key.toLowerCase()==='z'){e.preventDefault();execute('undo')}
})
render()
$('#results .chosen')?.scrollIntoView({block:'nearest'})

saveLab()