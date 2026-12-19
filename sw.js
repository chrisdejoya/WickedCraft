const base=self.registration.scope,storeName='wicked-36823-standalone-4:'+base,marker=base+'ready-36823'
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
let r=e.request,url=new URL(r.url)
if(r.method!=='GET'||!url.href.startsWith(base)||url.search||r.cache==='no-store')return
e.respondWith((async()=>{
let store=await caches.open(storeName)
if(!await store.match(marker))return fetch(r)
let res=await store.match(url.href===base?base+'index.html':url.href)
if(!res)return fetch(r)
let range=r.headers.get('range')
if(!range)return res
let m=/^bytes=(\d*)-(\d*)$/.exec(range),blob=await res.blob(),n=blob.size
if(!m)return res
let a=m[1]?+m[1]:Math.max(0,n-Number(m[2])),b=m[2]&&m[1]?Math.min(+m[2],n-1):n-1
if(a>b||a>=n)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${n}`}})
return new Response(blob.slice(a,b+1),{status:206,headers:{'Content-Range':`bytes ${a}-${b}/${n}`,'Content-Length':String(b-a+1),'Content-Type':blob.type||'video/webm','Accept-Ranges':'bytes'}})
})())
})
