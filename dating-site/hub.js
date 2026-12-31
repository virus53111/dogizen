const fs=require('fs')
const read=name=>fs.readFileSync(__dirname+'/'+name+'.txt','utf8').trim().split(/\r?\n/)
const catalog=read('catalog').map(row=>row.split('|').map(pair=>pair.split(' ')))
const lines=read('hub'),dict={}
for(let i=0;i<lines.length;i+=4){
 const [code,...ui]=lines[i].split('|')
 const topics=lines[i+1].split(','),tasks=lines[i+2].split('|'),rules=lines[i+3].split('|')
 if(ui.length!==21||topics.length*tasks.length*rules.length!==500)throw Error(code)
 dict[code]={ui,topics,tasks,rules}
}
exports.dict=dict
const css=`<style>
#lab{padding:42px 0 24px;min-height:75vh}
#lab h1{font-size:clamp(34px,5vw,70px);letter-spacing:-.045em;line-height:1.13;margin:0 0 24px;max-width:none}
#lab .tabs,.filters,.pages{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:24px}
#lab button,#lab .tabs a,#lab input,#lab select{font:inherit;font-weight:650;font-size:15px;cursor:pointer;background:white;border:1px solid #dedbd6;border-radius:16px;padding:12px 16px;max-width:100%;color:#211e19}
#lab .tabs a.active,#lab button:hover{background:#24221f;color:white}
#lab input{flex:1;min-width:120px;cursor:text}
#lab .gridbox{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:14px}
#lab .tile,#lab .calc{padding:22px;border-radius:23px;background:#fff;border:1px solid #e8e4de;overflow-wrap:anywhere;transition:box-shadow .2s}
#lab .tile:hover{box-shadow:0 14px 36px #3420000c}
#lab .tile strong{font-size:21px;letter-spacing:-.5px}
#lab .tile a:hover{text-decoration:underline}
#lab .tile small{display:block;color:#786556;margin-bottom:8px}
#lab .tile p,#lab .calc p{font-size:16px;line-height:1.6;margin:12px 0}
#lab button.star{float:right;padding:0;width:42px;height:42px;font-size:23px;margin-left:6px;color:#c04c13}
#lab .star[aria-pressed=true]{background:#ffdfc8}
#lab .pages{justify-content:center;margin:25px auto}
#lab .calc{background:linear-gradient(115deg,#231f1e,#40332f);color:#fff;padding:clamp(20px,4vw,55px)}
#lab label{flex:1;min-width:min(100%,180px)}
#lab label input{width:100%;display:block;margin:10px 0}
#lab output{display:block;color:#ffaf7a;font-size:clamp(26px,4vw,54px);font-weight:800;overflow-wrap:anywhere}
#lab .calc p{color:#efe6dc}
#lab .calc a{display:inline-block;margin-top:22px;color:#ffb583;font-weight:800}
#lab [hidden]{display:none}
</style>`
function client({ui:u,topics,tasks,rules},catalog,mag){
 const root=document.querySelector('#lab'),get=id=>root.querySelector('#'+id)
 const tabs=[...root.querySelectorAll('.tabs a')]
 const groups=u[20].split(',')
 const tools=catalog.flatMap((list,i)=>list.map(([name,host])=>({id:'s'+host,name:name.replaceAll('_',' '),group:groups[i],url:name==='Magnitude'?mag:'https://'+host})))
 const prompts=topics.flatMap((name,i)=>tasks.flatMap((task,j)=>rules.map((rule,k)=>({id:'p'+[i,j,k].join('-'),name,group:name,body:task+' '+rule}))))
 const key='mur-fav-v1'
 let saved=new Set()
 try{saved=new Set(JSON.parse(localStorage.getItem(key)||'[]'))}catch{}
 let mode=0,page=0
 const q=get('query'),cat=get('category'),grid=get('items')
 function draw(){
 const source=mode===0?tools:mode===1?prompts:[...tools,...prompts].filter(x=>saved.has(x.id))
 const matches=source.filter(x=>(!cat.value||cat.value===x.group)&&(x.name+' '+x.group+' '+(x.body||'')).toLowerCase().includes(q.value.trim().toLowerCase()))
 const pages=Math.max(1,Math.ceil(matches.length/12))
 page=Math.min(page,pages-1)
 get('count').textContent=matches.length+' / '+source.length
 grid.replaceChildren()
 for(const x of matches.slice(page*12,page*12+12)){
 const tile=document.createElement('div')
 tile.className='tile'
 const text=x.name+'. '+x.body
 tile.innerHTML=`<button class="star" aria-label="${u[5]} · ${x.name}"></button>${x.url?`<small>${x.group}</small><strong><a href="${x.url}" target="_blank" rel="noopener">${x.name} ↗</a></strong>`:`<strong>${x.name}</strong><p>${x.body}</p><button class="copy">${u[9]}</button>`}`
 const star=tile.firstChild
 function paint(){star.textContent=saved.has(x.id)?'★':'☆';star.setAttribute('aria-pressed',String(saved.has(x.id)))}
 paint()
 star.onclick=()=>{
 if(saved.has(x.id))saved.delete(x.id);else saved.add(x.id)
 try{localStorage.setItem(key,JSON.stringify([...saved]))}catch{}
 if(mode===4)draw();else paint()
 }
 if(!x.url)tile.querySelector('.copy').onclick=async e=>{
 const b=e.currentTarget
 try{await navigator.clipboard.writeText(text);b.textContent=u[10];setTimeout(()=>b.textContent=u[9],1400)}catch{window.prompt(u[9],text)}
 }
 grid.append(tile)
 }
 if(!matches.length)grid.textContent=source.length?'0 · '+u[7]:u[18]
 get('pager').hidden=pages===1
 get('position').textContent=(page+1)+' / '+pages
 get('prev').disabled=!page;get('next').disabled=page===pages-1
 }
 function reset(){page=0;draw()}
 q.oninput=cat.onchange=reset
 get('clear').onclick=()=>{cat.value=q.value='';reset()}
 for(const [id,n] of [['prev',-1],['next',1]])get(id).onclick=()=>{page+=n;draw();get('filters').scrollIntoView({block:'center'})}
 function calculate(){
 for(const id of ['money','pc']){
 const fields=[...get(id).querySelectorAll('input')]
 const [a,b,c]=fields.map(x=>x.valueAsNumber)
 const out=get(id).querySelector('output')
 if(fields.some(x=>!x.checkValidity())){out.textContent='—';continue}
 if(id==='money')out.textContent=(a*b-c).toLocaleString(document.documentElement.lang,{style:'currency',currency:'EUR'})
 else{
 const limit=Math.floor(Math.min(a*.5,b*.8,64))
 out.textContent=limit<1?'—':`≤ ${limit} GB · GGUF Q4 · ~${Math.max(1,Math.floor(limit/0.8))}B`
 }
 }
 }
 root.oninput=calculate
 function route(){
 mode=Math.max(0,tabs.findIndex(a=>a.hash===location.hash))
 tabs.forEach((a,i)=>a.classList.toggle('active',mode===i))
 get('view').textContent=u[mode+1]
 get('list').hidden=![0,1,4].includes(mode)
 get('money').hidden=mode!==2;get('pc').hidden=mode!==3;get('installApp').hidden=mode!==5
 cat.replaceChildren(new Option(u[8],''),...(mode===1?topics:groups).map(x=>new Option(x,x)))
 cat.hidden=mode===4;q.value='';reset();calculate()
 }
 window.addEventListener('hashchange',route);route()
 get('installBtn').onclick=async()=>{if(window.murInstall){await window.murInstall.prompt();window.murInstall=null;get('installBtn').hidden=true}}
 if(window.murInstall)get('installBtn').hidden=false
}
exports.page=(code,url,g)=>{
 const {ui:u}=dict[code]
 const field=(label,value,step=1)=>`<label>${label}<input type="number" value="${value}" min="0" max="10000000" step="${step}" required></label>`
 return css+`<main id="lab"><h1 id="view">${u[1]}</h1>
 <div class="tabs">${['catalog','prompts','income','computer','favorites','install'].map((hash,i)=>`<a href="#${hash}">${i===4?'★ ':''}${u[i+1]}</a>`).join('')}</div>
 <div id="list"><div class="filters" id="filters"><input type="search" id="query" placeholder="${u[7]}" aria-label="${u[7]}"><select id="category" aria-label="${u[8]}"></select><button id="clear">${u[19]}</button><span id="count" aria-live="polite"></span></div>
 <div class="gridbox" id="items"></div><div class="pages" id="pager"><button id="prev">←</button><span id="position"></span><button id="next">→</button></div></div>
 <div hidden class="calc" id="money"><div class="filters">${field(u[11],50,.01)+field(u[12],10)+field(u[13],40,.01)}</div>${u[14]}<output aria-live="polite"></output><a href="${url(6)}">systeme.io →</a></div>
 <div hidden class="calc" id="pc"><div class="filters">${field('RAM · GB',16)+field(u[15]+' · GB',50)}</div><output aria-live="polite"></output><p>${u[16]}</p><a href="${url(14)}">Magnitude ↓</a></div>
 <div hidden class="calc" id="installApp"><button id="installBtn" hidden>${u[6]}</button><p>${u[17]}</p></div>
 <a class="btn" style="margin-top:24px" href="${url(5)}">${g[1]} ↗</a>
 </main><script>(${client})(${JSON.stringify(dict[code])},${JSON.stringify(catalog)},'${url(14)}')</script>`
}
exports.setup=write=>{
 for(const size of [192,512])write('mur'+size+'.png',fs.readFileSync(__dirname+'/mur'+size+'.png'))
 for(const code of Object.keys(dict)){
 const prefix=code==='ru'?'/':'/'+code+'/'
 write(prefix+'app.webmanifest',JSON.stringify({name:'murdilimax',short_name:'murdilimax',id:'/',lang:code,start_url:prefix+'tools/',scope:'/',display:'standalone',background_color:'#faf9f6',theme_color:'#ff632d',icons:[192,512].map(size=>({src:'/mur'+size+'.png',sizes:size+'x'+size,type:'image/png'}))}))
 }
 write('sw.js',`const cacheName='mur-tools-v2'
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(['/', '/tools/','/more.css','/more-client.js', '/max-cat.webp','/mur192.png','/mur512.png'])).then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.delete('mur-tools-v1'),self.clients.claim()])))
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url)
 if(req.method==='GET'&&u.origin===location.origin&&['/more.css','/more-client.js','/max-cat.webp','/mur192.png','/mur512.png'].includes(u.pathname)){
 event.respondWith(fetch(req).catch(()=>caches.match(req)))
 return
 }
 if(req.method!=='GET'||u.origin!==location.origin||req.mode!=='navigate'||u.search)return
 event.respondWith((async()=>{
 const cache=await caches.open(cacheName)
 try{
 const response=await fetch(req)
 if(response.ok&&response.headers.get('Content-Type')?.includes('text/html'))await cache.put(req,response.clone())
 return response
 }catch{return (await cache.match(req))||await cache.match('/tools/')}
 })())
})`)
}
exports.mount=(html,code,url,i)=>{
 const title=dict[code].ui[0]
 const link=`<a href="${url(15)}">${title} ↗</a>`
 if(!i)html=html.replace('<div class="mrow">','<div class="mrow">'+link)
 return html.replace('<div id="options">','<div id="options">'+link).replace('<footer>','<footer>'+link).replace('</head>',`<link rel="manifest" href="${url(0)}app.webmanifest"><link rel="apple-touch-icon" href="/mur192.png"><meta name="theme-color" content="#ff632d">
 <script>
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
 window.addEventListener('beforeinstallprompt',e=>{window.murInstall=e;const b=document.getElementById('installBtn');if(b)b.hidden=false})
 </script></head>`)
}
