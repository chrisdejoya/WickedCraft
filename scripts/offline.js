const siteBase=new URL('./',document.baseURI).href,localSite=location.protocol==='file:',cacheName='wicked-36823-standalone-4:'+siteBase,readyKey=siteBase+'ready-36823'
let saving=false,offlineReady=false,registered=false
function showStatus(){let e=$('#offlineStatus');if(e)e.textContent=offlineStatus}
function offlineDialog(){
let body=localSite?'<p>Local folder mode. Keep theorycraft.html, index.html, data, scripts, images, fonts and runeVideos together. You can use this copy without a connection.</p><p>On Android, if the file manager blocks nearby resources, open the same site over HTTPS in Chrome, then use Offline to save it on the tablet.</p>':`<p>Download the whole planner, including 256 previews, to this browser. Use Wi-Fi and allow about 300 MB of space. Keep this page open until the download finishes.</p><p id=offlineStatus>${esc(offlineStatus)}</p><div class=wrap>${registered&&!saving&&!offlineReady?btn('cache','Save for offline use','primary'):''}${deferredInstall?btn('install','Install app'):''}</div><p class=sub>Open this same address when offline, or add it to your home screen from the browser menu. Browser storage can be cleared. Use the upward arrow in the build toolbar to export your plan.</p>`
dialog('Offline access',body)
}
function refreshStatus(){if(modal.open&&$('#offlineStatus'))offlineDialog()}
async function installApp(){if(deferredInstall){let e=deferredInstall;deferredInstall=null;await e.prompt()}else offlineDialog()}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredInstall=e;refreshStatus()})
async function setupStorage(){
if(localSite)return
document.documentElement.classList.add('hosted')
offlineStatus='Use HTTPS or localhost in a browser with offline storage enabled.'
if(!window.isSecureContext||!navigator.serviceWorker||!window.caches)return
try{
offlineStatus='Checking storage…'
const existing=await navigator.serviceWorker.getRegistration(siteBase)
if(!existing?.active||existing.scope!==siteBase)await navigator.serviceWorker.register('./sw.js')
else if(navigator.onLine)existing.update().catch(()=>{})
await navigator.serviceWorker.ready
const store=await caches.open(cacheName);offlineReady=!!await store.match(readyKey);registered=true
offlineStatus=offlineReady?'Saved for offline use · build 36823.':'Ready to download.'
}catch{offlineStatus='Offline storage unavailable. Check your browser settings and the HTTPS host.'}
refreshStatus()
}
async function cacheApp(){
if(saving||!registered||offlineReady)return offlineDialog()
saving=true;offlineStatus='Reading file list…';offlineDialog()
let failure
try{
let store=await caches.open(cacheName),list=await (await fetch('data/cache.json',{cache:'no-store'})).json()
if(list.build!==build)throw Error('Different build on server. Reload before saving.')
if(navigator.storage?.persist)navigator.storage.persist().catch(()=>{})
let index=0,count=0,bytes=0
async function worker(){
while(index<list.files.length&&!failure){
const [file,size,hash]=list.files[index++],url=new URL(file,siteBase).href
try{
if(!await store.match(url)){
let response=await fetch(url,{cache:'no-store'})
if(response.status!==200)throw Error('HTTP '+response.status)
let data=await response.arrayBuffer()
if(data.byteLength!==size||await digest(new Blob([data]))!==hash)throw Error('File check failed')
await store.put(url,new Response(data,{headers:{'Content-Type':response.headers.get('Content-Type')||'application/octet-stream','Content-Length':String(size)}}))
}
bytes+=size;count++;offlineStatus=`${count} / ${list.files.length} files · ${Math.round(bytes/1e6)} of ${Math.ceil(list.bytes/1e6)} MB`;showStatus()
}catch(e){failure=Error(file+' · '+e.message)}
}
}
await Promise.all(Array.from({length:5},worker))
if(failure)throw failure
await store.put(readyKey,new Response('complete'));offlineReady=true;offlineStatus='Saved for offline use · build 36823.'
}catch(e){offlineStatus='Download paused. Check your connection and storage, then retry to resume. '+e.message}
saving=false;refreshStatus();if(!modal.open)notify(offlineStatus)
}
setupStorage()
