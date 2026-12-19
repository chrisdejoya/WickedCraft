const sim=D.simulation,simKey='wicked-simulation-'+D.build.BuildID,patchKey=simKey+'-patch',emptyProfile=()=>({level:1,upgrade:1,hp:null,stamina:sim.hero.MaxStamina,focus:sim.hero.MaxFocus,weapon:'',base:null,retaliation:null,crit:sim.hero.CriticalDamageChance*100,critBonus:sim.hero.CriticalDamage*100,weight:0,mit:0,bonus:0,elemental:0,distance:8.5,targets:1,lost:0,staggers:0,burning:0,bosses:0,bite:false,plate:0,rage:0,slip:0,savor:0,armor:0,backstab:0,bleeding:false,charged:false,ranged:false,perfect:false,primed:false,apply:true,model:false,hit:{},measure:{}})
const bounds={level:[1,30],upgrade:[1,40],hp:[1,100000],focus:[0,1e5],stamina:[0,1e5],base:[0,1e6],retaliation:[0,1e6],crit:[0,100],critBonus:[0,2000],weight:[0,1e4],bonus:[-100,5000],elemental:[-100,5000],mit:[0,100],distance:[0,100],targets:[1,100],lost:[0,100],staggers:[0,2],burning:[0,100],bosses:[0,100],rage:[0,sim.limits.rage],plate:[0,sim.limits.plate],slip:[0,sim.limits.slip],savor:[0,100],armor:[0,1e6],backstab:[0,1e6]}
const readLocal=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}},writeLocal=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{notify('Storage unavailable. Export your build to keep it.')}}
function cleanProfile(v){let p=emptyProfile();if(!v)return p;for(let k in bounds){let [a,b]=bounds[k];if(Number.isFinite(v[k])&&v[k]>=a&&v[k]<=b)p[k]=['level','upgrade','targets','staggers','burning','bosses','rage','plate','slip','savor'].includes(k)?Math.floor(v[k]):v[k]}for(let k in p)if(typeof p[k]==='boolean'&&typeof v[k]==='boolean')p[k]=v[k];if(sim.weapons.some(w=>w.id===v.weapon))p.weapon=v.weapon;for(let k of ['hit','measure'])for(let [id,n] of Object.entries(v[k]||{}))if(Object.hasOwn(items,id)&&Number.isFinite(n)&&n>0&&n<=(k==='hit'?100:1e6))p[k][id]=k==='hit'?Math.max(1,Math.floor(n)):n;return p}
let P=cleanProfile(readLocal(simKey)),lastPatch=readLocal(patchKey,null),pendingSim=null,videoSources={},previewRate=1,simView='profile',workItem=null
const fmt=n=>Number.isFinite(n)?Number(n.toFixed(2)).toLocaleString('en-US'):'—',pct=n=>fmt(n*100)+'%',clamp=(a,x,b)=>Math.min(b,Math.max(a,x)),mult=x=>'× '+fmt(x),codeName=t=>t.asset.split('.')[0],cleanText=s=>s.replace(/<[^>]+>|\[\w+\]/g,'').replace(/\s+/g,' ').trim()
function interp(points,x){for(let i=1;i<points.length;i++){let [a,b]=points[i-1],[u,v]=points[i];if(x<=u)return b+(v-b)*clamp(0,(x-a)/(u-a),1)}return points.at(-1)[1]}
function sheet(){let w=sim.weapons.find(w=>w.id===P.weapon)||sim.weapons.find(w=>w.classId===c().classId),power=interp(sim.levels.Power,P.level),hp=sim.hero.MaxHealth+interp(sim.levels.MaxHealth,P.level)
let result={w,power,hp:P.hp??hp,natural:hp,cores:sim.cores.filter(x=>x.ProgressLevel<=P.level).at(-1)}
for(let i of [0,1,6,7]){let curve=sim.scales[i],s=w.stats[i],growth=curve.curve.length?interp(curve.curve,P.upgrade):0,raw=(curve.base+s.offset)*s.type*s.item*(1+growth*s.growth);result[i]=s.ignored?0:raw}
result.calculated=result[7]*(1+power);result.base=P.base??result.calculated;return result}
const normalized=s=>s.toLowerCase().replace(/[^a-z]/g,'')
function compatibility(t,a){let f=t.compatibleWeapons?.filter(k=>k!=='None');return f?.length?(f.some(k=>normalized(k)===normalized(a.w.family))?'Listed for '+a.w.family:'Weapon class not listed'):'No weapon list in this record'}
function effects(p=P){let delta={damage:0,crit:0,critBonus:0,focus:0,health:0,stamina:0,armor:0,incoming:0,backstab:0,healing:0,barrier:0},logs=[],other=[]
return {delta,logs,other,compute(t){
let active=S.slots.filter(Boolean).map(id=>items[id]).filter(allowed),costs=t.actions?.[0]?.baseCosts||[],spell=costs.some(x=>x.resource==='Focus'),school=t.sim?.school,ice=school==='Cold',physical=school==='Physical'&&!/Retaliation damage/i.test(t.description),attacks=/damage/i.test(cleanText(t.description)),charge=p.charged||t.sim?.charged||/Counts as a Charged Attack\./i.test(cleanText(t.description))
function apply(tr,k,val,caption,cond=true){if(!cond||!val){logs.push([tr.title,caption+' · inactive']);return}delta[k]+=val;logs.push([tr.title,caption+' '+(val>0?'+':'')+pct(val)])}
for(let tr of active){if(!p.apply){other.push(tr.title);continue}
let add=(...x)=>apply(tr,...x)
switch(tr.asset){
case 'marauderReworkTraitWintersMantle.asset':add('damage',p.plate*.04,'Ice damage',ice);break
case 'berserkerTraitDoubleEdgedAxe.asset':add('damage',.15,'Physical damage',physical);break
case 'berserkerTraitBloodRage.asset':add('damage',.06*p.rage,'Damage');add('stamina',-.05*p.rage,'Stamina cost');break
case 'barbarianTraitBrawn.asset':add('stamina',-.15,'Attack Stamina',attacks);break
case 'archerTraitEagleEye.asset':add('damage',.1,'Perfect charge',p.perfect);break
case 'dragoonTraitSkybreaker.asset':add('damage',.05*p.slip,'Ranged damage',p.ranged);break
case 'sentinelTraitUnbrokenWatch.asset':add('armor',.15,'Armor');break
case 'knightTraitUnbreakable.asset':add('incoming',-.1,'Damage taken');break
case 'knightTraitAnsweringCut.asset':add('damage',.1,'Charged damage',charge||p.perfect);break
case 'clericTraitToll.asset':add('healing',.15,'Healing efficiency');break
case 'cutthroatTraitIronStomach.asset':add('healing',.1*Math.floor(p.savor/5),'Healing efficiency');add('incoming',-.05*Math.floor(p.savor/5),'Damage taken');break
case 'bruteTraitThickSkin.asset':add('incoming',-.05,'Damage taken');break
case 'bruteTraitHardenedShell.asset':add('barrier',.15,'Barrier gain');break
case 'warlordButcherTraitRecklessButcher.asset':add('damage',.1,'Against Bleeding',p.bleeding);break
case 'frostmageReworkTraitGlacierHoard.asset':add('focus',.10,'Spell Focus',spell);break
case 'plaguebearerTraitBloodletting.asset':add('focus',-.15,'Focus cost');add('health',.08,'Spell HP cost',spell);break
case 'assassinTraitKillingIntent.asset':add('backstab',.15,'Backstab');break
case 'wraithTraitLightTouch.asset':add('crit',.2,'Critical chance',p.weight<65);break
case 'rogueTraitDeepCuts.asset':add('critBonus',.2,'Critical damage');break
default:other.push(tr.title)
}}
}}}
function compute(t){
let a=sheet(),x=t.sim||{},fx=effects();fx.compute(t);let e=fx.delta,values={...x.params},rows=[],resource=[],math=[],est=[],status=[],text=cleanText(t.description),key=x.key,measure=P.measure[t.id],model=P.model&&!lastPatch?.stale
const row=(n,v)=>rows.push([n,v]),calc=(n,v)=>math.push([n,v])
let costs=t.actions?.[0]?.baseCosts||[],discount=text.match(/(Focus|Stamina) Cost is reduced to (\d+) after ([^.]+)/i)
for(let item of costs){let k=item.resource,v=item.amount,cost=v
if(discount&&P.primed&&discount[1]===k)cost=Number(discount[2])
if(k==='Health'&&item.mode===1){cost=a.hp*v/100;calc('Health paid',fmt(a.hp)+' × '+v+'% = '+fmt(cost))}
if(k==='Focus'&&['wrathfulScream','barbarianSavageReprisal','barbarianAftershock'].includes(key)){
let n=key==='wrathfulScream'?Math.floor(P.lost):key==='barbarianSavageReprisal'?Math.floor(P.lost/10):P.staggers,rate=key==='wrathfulScream'?1:key==='barbarianSavageReprisal'?5:50
cost=Math.max(50,v-n*rate);calc('Conditional Focus',v+' − '+n+' × '+rate+' = '+fmt(cost));if(key!=='barbarianAftershock')status.push('Assumes completed missing-health steps.')}
let adjusted=cost*(1+(k==='Stamina'?e.stamina:k==='Focus'?e.focus:0))
if(adjusted!==cost&&model){est.push([k+' after traits',fmt(Math.max(0,adjusted))]);cost=Math.max(0,adjusted)}
resource.push([k+' cost',fmt(cost)+' / '+fmt(k==='Health'?a.hp:P[k.toLowerCase()])]);if(k!=='Health'&&cost>P[k.toLowerCase()])status.push('Insufficient '+k)}
if(discount)status.push((P.primed?'Discount active':'Discount available')+' after '+discount[3]+'.')
if(model&&e.health)est.push(['Extra health cost',fmt(a.hp*e.health)+' HP'])
if(key==='clericResonance')calc('Duration',x.params[5]+' seconds')
if(key==='healAura'){row('Restored per second',fmt(a.hp*.125)+' HP');row('Full channel',fmt(a.hp*.75)+' HP');calc('Max Health',fmt(a.hp)+' × 12.5% × 6 ticks')}
if(key==='paladinLivingEffigy'){let r=.05+.1*P.burning+.3*P.bosses;row('Base restoration',fmt(a.hp*r)+' HP');calc('Max Health',fmt(a.hp)+' × (5% + '+P.burning+' × 10% + '+P.bosses+' × 30%)');status.push('Only count Burning targets within 8 units. Restoration is shown before the health cap.')}
if(key==='bruteHunker'||key==='bruteQuillStorm'||key==='bruteBarbedEdge'){
let pairs=key==='bruteHunker'?[['Release',1.2],['Hit while crouched',3.6]]:key==='bruteQuillStorm'?[['Per quill',.45]]:[['Additional per hit',.2]]
for(let [label,r] of pairs){calc(label,'Retaliation × '+pct(r));if(model&&P.retaliation!==null)est.push([label+' · before mitigation',fmt(P.retaliation*r)])}
if(P.retaliation===null)status.push('Enter Retaliation to estimate this effect.')}
if(x.heal){let val=a.hp*x.heal*(x.perEnemy?P.targets:1);row('Base restoration',fmt(val)+' HP');calc('Heal',fmt(a.hp)+' × '+pct(x.heal)+(x.perEnemy?' × '+P.targets+' targets':'')+' = '+fmt(val));if(e.healing&&model&&x.scaleHealing===true){est.push(['With Healing Efficiency',fmt(val*(1+e.healing))+' HP']);calc('Modified heal',fmt(val)+' × '+fmt(1+e.healing))}if(x.scaleHealing===false)status.push('This heal ignores the caster’s healing bonus.');if(key==='pulseOfHealth')status.push('Uses pre-buff Max Health. Order of effects is unverified.')}
if(x.barrier){row('Base barrier',fmt(a.hp*x.barrier)+' HP');calc('Barrier',fmt(a.hp)+' × '+pct(x.barrier));if(e.barrier&&model)est.push(['With barrier gain',fmt(a.hp*x.barrier*(1+e.barrier))])}
if(key==='tempestSurge'){row('Orbit radius','× 2');row('Angular speed','× 2')}
const steps=sim.thresholds[key],bonus=steps?steps.reduce((s,[r,b])=>s+(P.distance>=r?b:0),0):0
if(key==='stormbringerLightningBolt'||(x.school==='Heat'&&/Lightning damage/.test(text)))status.push('The action school and tooltip disagree. Element-specific effects are uncertain.')
if(steps){calc('Distance triggers',steps.map(([r,b])=>fmt(r)+' u  +'+pct(b)).join('  ·  '));row('At '+fmt(P.distance)+' units',steps.filter(([r])=>P.distance>=r).length+' of 4 triggers')}
let rates=x.stages||[],ret=key==='bruteNailDrop',base=ret?P.retaliation:a.base
let fixed=[]
if(!rates.length&&!t.modifier)for(let m of text.matchAll(/(\d+(?:\.\d+)?)%\s+(?:base )?(?:(?:Ice|Fire|Lightning|Physical|Bleed|Plague|Retaliation) )?damage\b/gi)){
 let prefix=text.slice(Math.max(0,m.index-18),m.index)
 if(/(?:for|deal|deals|dealing|up to|or)\s+$/i.test(prefix))fixed.push([prefix.trim().endsWith('up to')?'Maximum':'Listed damage',Number(m[1])/100])
}
let dmg=rates.length>0||fixed.length>0,coef=rates[0]?.[1],stages=(rates.length>1&&!steps)||(!rates.length&&fixed.length)||['bruteQuillStorm','bruteBarbedEdge','knightAdvance','knightNoQuarter','harbingerFrenziedCleave'].includes(key),canEstimate=dmg&&(!S.progress||compatible(t))&&!stages&&base!=null&&coef>0
if(t.modifier&&t.description.includes('{'))status.push('The exact conversion is unverified. See the modifier data in Calculations & sources.')
if(t.conditions)for(let [label,rate] of t.conditions)calc(label+' modifier',rate)

if(key==='marauderGlacierCharge')calc("Winter’s Bite",P.bite?'× 2 · spend one stack':'× 1 · no stacks')

if(dmg){
for(let [i,[label,r]] of [...rates,...fixed].entries()){
 let basis=/Retaliation/.test(label)||ret?'Retaliation':/base (?:\w+ )?damage/i.test(text)?'Base damage':'Rune base'
 let title=label==='Damage'&&rates.length===1?'Damage scaling':label
 let rate=Number(r.toFixed(4))
 calc(title,basis+' × '+pct(rate))
 if(!i&&rates.length===1&&Math.abs(r-1-x.mod)<.00001&&x.mod)calc('Action scaling','100% '+(x.mod>0?'+ ':'− ')+pct(Math.abs(x.mod))+' = '+pct(r))
}
if(x.windowCount)row('Contact windows',x.windows.length);else if(x.hitCount)row('Potential hits',x.hitCount)
if(stages)status.push('Separate stages are listed under Calculations & sources.')
if(ret&&base==null)status.push('Enter Retaliation in Additional stats to estimate this hit.')
if(canEstimate&&!model)calc('Estimated hit formula',(ret?'Retaliation':'Base')+' × '+String(Number(coef.toFixed(4)))+(steps?' × '+fmt(1+bonus):'')+(key==='marauderGlacierCharge'&&P.bite?' × 2':'')+' × bonuses × (1 − mitigation)')
if(canEstimate&&model){
let elemental=['Cold','Heat','Plague','Electric'].includes(x.school),mods=1+P.bonus/100+(elemental?P.elemental/100:0)+e.damage,conditional=key==="marauderGlacierCharge"&&P.bite?2:1,raw=conditional*base*coef*(1+bonus)*Math.max(0,mods),out=raw*(1-P.mit/100),rate=clamp(0,P.crit/100+e.crit,1),extra=P.critBonus/100+e.critBonus,n=P.hit[t.id]??(1)
est.push(['Normal hit',fmt(out)],['Critical hit',fmt(out*(1+extra))],['Mean over '+n+' hit'+(n===1?'':'s'),fmt(out*(1+extra*rate)*n)])
calc('Assumed base',fmt(base)+(ret?' Retaliation':P.base!==null?' entered':' modeled rune power'));calc('Normal hit',[fmt(base),String(Number(coef.toFixed(4))),...(conditional===2?[2]:[]),...(steps?[fmt(1+bonus)]:[]),fmt(Math.max(0,mods)),fmt(1-P.mit/100)].join(' × ')+' ≈ '+fmt(out));calc('Mean damage',fmt(out)+' × (1 + '+pct(rate)+' × '+pct(extra)+') × '+n)
if(measure)calc('Observed minus estimate',fmt(measure-out))
if(x.school==='None')status.push('The primary action does not specify a damage school. Projectile scaling may differ.')
if(steps)status.push('Distance bonuses are added. A return hit assumes the same distance.')
if(x.windowCount)status.push('A contact window may miss or overlap. Hits landed defaults to one.')
}}
if(measure)row('Observed hit · user input',fmt(measure))
if(t.modifier){
let y=t.stats||[]
for(let z of y){if(z.curve.length===1)calc(z.name+' · '+z.mode,z.mode==='Base'?fmt(z.curve[0][1]):pct(z.curve[0][1]))}
if(t.title==='Groundbreaker')status.push('Charge speed has a −0.33 base modifier. The conversion to wind-up time is unverified.')
if(t.title==='Veiled Presence')status.push('Suspicion decay has a flat +1 modifier. Its percentage depends on the starting rate.')
if(t.title==='Sentence')status.push('Several separate sneak-attack conditions apply. Their priority is unverified.')
}
return {a,x,fx,rows,math,est,resource,status,model,dmg,discount,canEstimate,values,bonus}}

;
function filled(s,params){
 return (s||'').replace(/\{(\d+)\}/g,(_,i)=>params?.[i]??'⟨unverified⟩')
}
function tooltip(t,model){
 return rich(filled(t.description,model.x.params)).replaceAll('⟨unverified⟩','<span class="warning">⟨unverified⟩</span>')
}
function block(rows){return rows.map(([l,r])=>`<div class="sline"><span>${esc(l)}</span><b>${esc(r)}</b></div>`).join('')}
function valuePanel(t,u,full=false){
let {x,est,model,dmg,math,rows,resource,status,fx,a}=u
let info=x.sources?.length||t.template||x.action,hit=x.hitCount||1
return `<div class="calcbox"><div class="cap">Build ${D.build.BuildID} · ${t.modifier?'Trait':'Action'} data</div>${block([...rows,...(full||x.hpCost||u.discount||P.model?resource:[])])}
${!rows.length&&!resource.length&&!math.length?'<small>See the effect description above.</small>':''}
${est.length?`<div class="cap" style="margin-top:12px">Scenario estimate</div>${block(est)}<small>${dmg?'Before unmodeled effects. Critical hits use the modeled chance. Hits landed defaults to one.':'Includes supported trait adjustments.'}</small>`:''}
${u.canEstimate&&!model&&!lastPatch?.stale?'<div class="simnote">Damage estimates are off. Open Simulator to enter a base value or an observed hit.</div>':''}
${status.map(m=>`<div class="simnote">${esc(m)}</div>`).join('')}
${u.discount&&!full?`<small>${P.primed?'Condition enabled':'Condition disabled'}</small>`:''}
${math.length?`<details ${full?'open':''}><summary>Calculation</summary>${block(math)}</details>`:''}
${info?`<details><summary>Value sources</summary><small>${esc([x.action,...(x.sources||[]),...(sim.thresholds[x.key]?[x.key==='fireThrow'?'fireThrowDistanceBonus.asset':'iceThrowStatus.asset']:[])].filter(Boolean).join(' · ')||t.modifier?.asset)}${t.template?' · Inferred from modifier fields.':''}</small></details>`:''}
${!full?btn('simulate',t.modifier?'Inspect build':'Simulate','compact'):''}</div>`
}
const autoplayKey=simKey+'-autoplay';let autoPreview=readLocal(autoplayKey,!matchMedia('(prefers-reduced-motion: reduce)').matches)
async function locateVideos(files){let byFile=Object.fromEntries(Array.from(files).filter(f=>f.name.endsWith('.webm')).map(f=>[f.name,f])),sources={},count=0
for(let [id,v] of Object.entries(sim.videos)){let f=byFile[v.file];if(!f||f.size>25e6||await digest(f)!==v.sha256)continue;sources[id]=URL.createObjectURL(f);count++}
if(count){for(let x of Object.values(videoSources))URL.revokeObjectURL(x);videoSources=sources;render()}
notify(count+' matching clips linked for this session.')}
function formatProfile(a){let s=a.w.stats[7],curve=sim.scales[7],w=a.w.stats[0],wc=sim.scales[0]
return `${block([['Weapon',a.w.name],['Weapon type',a.w.type],['Database drop level',a.w.level],['Core slots / capacity',a.cores.Slots+' / '+a.cores.Capacity],['Max Health'+(P.hp===null?' · curve':' · entered'),fmt(a.hp)],['Health at level '+P.level,sim.hero.MaxHealth+' + '+fmt(a.natural-sim.hero.MaxHealth)],['Power growth · curve',pct(a.power)],['Weapon base · modeled',fmt(a[0])],['Rune base · modeled',fmt(a[7])],['Rune input',fmt(a.base)+(P.base===null?' · modeled':' · entered')]])}<details><summary>Scaling assumptions</summary><p>Linear interpolation between database keys. Character level and weapon upgrade are separate. Drop level is a database field, not a confirmed unlock requirement.</p><p>Weapon base ≈ (${fmt(wc.base)} + ${fmt(w.offset)}) × ${fmt(w.type)} × ${fmt(w.item)} × (1 + ${fmt(interp(wc.curve,P.upgrade))} × ${fmt(w.growth)}).</p><p>Rune base ≈ (${fmt(curve.base)} + ${fmt(s.offset)}) × ${fmt(s.type)} × ${fmt(s.item)} × (1 + ${fmt(interp(curve.curve,P.upgrade))} × ${fmt(s.growth)}). ${!s.growth?'This rune growth multiplier is zero. Upgrading the weapon leaves this particular modeled input unchanged.':''}</p><p>Modeled input ≈ ${fmt(a[7])} × (1 + ${fmt(a.power)}). Enter your own base to bypass this assumption. The game’s exact Power conversion, upgrade rules and rounding are unconfirmed.</p><p>Weapon ${esc(a.w.asset)} · ${esc(a.w.id)}</p></details>`
}
async function digest(f){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('')}
function badge(){return `<button data-do="patch" class="${lastPatch?.stale?'danger':'gold'}">${lastPatch?.stale?'Update detected':lastPatch?.checked?'Last check matched':'Check build'} · ${D.build.BuildID}</button>`}
function patchDialog(msg=''){
dialog('Build & updates',`<div class=cap>Offline snapshot · ${D.build.BuildID}</div><p>Build dated ${D.build.DateTime.split('T')[0]} · Revision ${D.build.SvnRevision}</p><p class="${lastPatch?.stale?'danger':'gold'}">${esc(msg||lastPatch?.message||'Installation has not been checked yet.')}</p>
${lastPatch?.time?`<small>${esc(lastPatch.time)}</small>`:''}
<p>After Steam updates, select <b>build_version.json</b> in NoRestForTheWicked_Data / StreamingAssets. For a detailed comparison, run <b>node Check-Patch.cjs</b> from the package’s tools folder on your PC and select its report here.</p>
<div class=wrap>${btn('patchFile','Check file','primary')}${btn('folder','Locate previews')}</div>
${lastPatch?.changes?.length?`<details open><summary>Changed records · first ${lastPatch.changes.length}</summary><div class=ledger>${lastPatch.changes.map(s=>`<p class=sub>${esc(s)}</p>`).join('')}</div></details>`:''}
<p class=sub>Checks are manual. Always use a fresh report. A different build disables estimates and flags the old data. A new extraction and formula review are needed before using new balance values. Your saved builds remain available. Checks use local files only.</p>`)
}
async function patchRead(file){if(!file)return
try{if(file.size>25e6)throw Error();let v=JSON.parse((await file.text()).replace(/^\uFEFF/,'')),report=v.kind==='wicked-patch-audit',actual=report?v.installed:v
if(!Number.isSafeInteger(actual?.BuildID)||!Number.isSafeInteger(actual?.SvnRevision)||!actual.DateTime)throw Error()
if(report&&(v.baseline!==D.build.BuildID||!Array.isArray(v.changes)||typeof v.matches!=='boolean'||v.sourceHash!==sim.checks['quantumDatabase.bin']))throw Error()
let stale=actual.BuildID!==D.build.BuildID||actual.SvnRevision!==D.build.SvnRevision||actual.DateTime!==D.build.DateTime||(report?!v.matches:await digest(file)!==sim.checks['build_version.json'])
if(lastPatch?.strongMismatch&&!report&&!stale){patchDialog('A previous database mismatch requires another full report.');return}
let message=stale?'Installed build '+actual.BuildID+' differs from this snapshot. Estimates are disabled.':report?'Build and tracked game files match.':'Build metadata matches. Game content was not compared.'
if(report)message+=' '+v.changes.length+' changed or missing records reported.'
lastPatch={stale,checked:true,strongMismatch:stale&&report,message,time:report&&v.checkedAt?'Report from '+new Date(v.checkedAt).toLocaleString():'Checked '+new Date().toLocaleString(),changes:report?v.changes.slice(0,25).map(x=>String(x.asset||'Unknown').slice(0,120)+' · '+String(x.status).slice(0,100)):[]}
if(stale){P.model=false;if(typeof saveLab==='function')saveLab();else writeLocal(simKey,P)}
writeLocal(patchKey,lastPatch);render();patchDialog()
}catch{patchDialog('Unreadable file. Choose the installed build_version.json or a compatible comparison report.')}}
$('#patchFile').onchange=e=>{patchRead(e.target.files[0]);e.target.value=''}
$('#clipsDir').onchange=e=>{locateVideos([...e.target.files]);e.target.value=''}
