const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r/g,'')
const base=read('index.html')
const langs=read('languages.txt').trim().split(/\n\s*\n/).map(x=>x.split('\n').map(l=>l.split('|')))
const origin='https://murdilimax.com'
const slugs=['','budget/','prompts/','email/','week/']
const keys=['','budget','ideas','letters','week']
const route=(code,i)=>(code==='ru'?'/':'/'+code+'/')+slugs[i]
const urls=[]
const esc=t=>t.replaceAll('&','&amp;').replaceAll('"','&quot;')
const write=(name,body)=>{
 const file=path.join(__dirname,'public',name)
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,body)
}
const extra=`<style>
header{gap:14px}header .logo{flex-shrink:0} header nav{margin-left:auto} header .btn{white-space:nowrap} .grid2>*,.grid3>*{min-width:0} .hero>div{min-width:0} .tag{white-space:nowrap}nav{gap:1.6vw}header .btn{padding:12px 16px}
details{position:relative;margin-left:auto}
summary{list-style:none;cursor:pointer;font-size:15px;font-weight:800;border:1px solid #ddd9d2;padding:10px 14px;border-radius:28px;white-space:nowrap}
summary::-webkit-details-marker{display:none}
details div{position:absolute;right:0;top:110%;padding:10px;background:white;box-shadow:0 12px 45px #21150020;border-radius:22px;width:185px;max-height:65vh;overflow:auto}
details a{display:block;padding:7px 14px;border-radius:12px}details a:hover,details [aria-current]{background:#ffead9}
.story{width:min(100%,810px);margin:56px auto;padding:0 0 48px}
.story h1{font-size:clamp(34px,4.7vw,68px);line-height:1.1;letter-spacing:-.05em;text-wrap:balance}
.story p,.story blockquote{font-size:clamp(17px,1.4vw,20px);line-height:1.72}
.story .lead{font-size:1.22em;color:#262620}
.story .row{gap:16px;flex-wrap:wrap}
.story h3{margin-top:32px}
.story blockquote{background:#fff;border-left:4px solid #ff581b;box-shadow:0 7px 30px #4a2e1008}
.story blockquote button{color:#aa3507}
.related{border-top:1px solid #ddd;padding-top:26px;margin-top:50px}
.related a{display:block;padding:18px 0;border-bottom:1px solid #ddd;font-weight:700}
.related a:hover{color:#c74613}
h1,h2,h3,.btn{overflow-wrap:anywhere}
html:not([lang=ru]) .hero h1{font-size:clamp(44px,6.1vw,90px);line-height:1.04;letter-spacing:-.06em;hyphens:auto}
:lang(hi):is(h1,h2,h3,.eyebrow,.hero p,.simple,.tag){letter-spacing:normal!important;line-height:1.4!important}
@media(max-width:1200px){header nav{display:none}header nav.open{display:grid;position:absolute;top:100%;width:100%;background:white;padding:25px;border-radius:24px;box-shadow:0 15px 40px #0001}#menu{display:block;font-size:24px}header .btn{margin:0}}
@media(max-width:760px){header{gap:9px}summary{padding:8px 10px;font-size:13px}html:not([lang=ru]) .hero h1{font-size:clamp(40px,11vw,74px)}.story{margin-top:28px}.hero>div{min-width:0}.row,.actions{flex-wrap:wrap}.tag{font-size:11px}}
</style>`
const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="13" fill="#ff581b"/><g stroke="white" stroke-width="5">${[0,30,60,90,120,150].map(d=>`<path transform="rotate(${d} 24 24)" d="M24 6V42"/>`).join('')}</g></svg>`
write('favicon.svg',icon)
write('max.jpg',fs.readFileSync(path.join(__dirname,'max.jpg')))
write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
const affiliate=base.match(/href="(https:\/\/systeme.io\/ru\?sa=[^"]+)"/)[1]
const logo=base.match(/<a class="logo".*?<\/a>/)[0]
for(const rows of langs){
 const [code,name,headline,description,articles,free,wallet,mail,week,money,time,job,balance,copy,done,next,home]=rows[0]
 const ru=code==='ru'
 assert.equal(rows[0].length,17,code)
 if(!ru)assert.deepEqual(rows.slice(1).map(x=>x.length),[5,19,5,5,13],code)
 const [label,s1,s2,s3,p1,p2,p3,guide,download,project,offer,trial,how]=rows[5]||[]
 const url=i=>route(code,i),root=url(0)
 const cat=['',money,time,job,balance]
 const prompts=ru?[]:rows[2].slice(3,-1)
 const cards=[1,2,3,4].map(j=>`<a class="card" href="${url(j)}"><span class="row">0${j} / ${cat[j]} <b>↗</b></span><h3>${rows[j][0]}</h3></a>`).join('\n')
 const foot=`<footer>${logo.replace('#top',root)}<a href="${root}#articles">${articles}</a><a href="${root}#free">${free}</a><a href="#top" aria-label="${home}">↑</a></footer>`
 for(let i=0;i<5;i++){
 const [title,desc]=i?rows[i]:[headline,description]
 const canonical=origin+url(i)
 urls.push(canonical)
 const alternate=langs.map(([[k]])=>`<link rel="alternate" hreflang="${k}" href="${origin+route(k,i)}">`).join('\n')
 const picker=`<details><summary>◎ ${code.toUpperCase()} ⌄</summary><div>${langs.map(([[k,n]])=>`<a href="${route(k,i)}" lang="${k}" hreflang="${k}" ${code===k?'aria-current="page"':''}>${n}</a>`).join('')}</div></details>`
 const schema={'@context':'https://schema.org','@type':i?'Article':'WebSite',url:canonical,inLanguage:code,name:i?title:'murdilimax',description:desc,image:origin+'/max.jpg',...(i?{headline:title,author:{'@type':'Organization',name:'murdilimax',url:origin+'/'}}:{})}
 const meta=`<title>${title} | murdilimax</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
${alternate}
<link rel="alternate" hreflang="x-default" href="${origin+route('ru',i)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="${i?'article':'website'}">
<meta property="og:site_name" content="murdilimax">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${origin}/max.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(schema)}</script>`
 let html=base.replace('lang="ru"','lang="'+code+'"').replace(/<title>.*\n<meta name="description".*>/,meta).replace('</head>',extra+'</head>').replace('src="max.jpg"','src="/max.jpg"')
 const head=html.split('<header>')[0]+`<header>${logo.replace('#top',root)}<nav id="links"><a href="${root}#how">${ru?'Как это работает':how}</a><a href="${root}#articles">${articles}</a></nav>${picker}<a class="btn" href="${root}#free">${free} ↗</a><button id="menu" aria-label="${articles}" aria-expanded="false" aria-controls="links">☰</button></header>`
 const scripts=`<script>
 const menu=document.querySelector('#menu'),nav=document.querySelector('#links'),picker=document.querySelector('details');
 function closeMenus(){picker.open=false;nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});
 document.addEventListener('click',e=>{if(!picker.contains(e.target))picker.open=false;if(e.target!==menu){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}});
 menu.onclick=()=>menu.setAttribute('aria-expanded',String(nav.classList.toggle('open')));
 document.querySelectorAll('blockquote').forEach(box=>{
 const text=box.textContent.replace(/^\\d+\\. /,''),button=document.createElement('button');
 button.textContent=${JSON.stringify(copy)};
 button.onclick=async()=>{try{await navigator.clipboard.writeText(text);button.textContent='${done} ✓'}catch{prompt('${copy}',text)}};
 box.append(button);
 });
 </script></body></html>`
 if(i){
 const body=ru?base.split('<template id="'+keys[i]+'">')[1].split('</template>')[0]:`<p>${rows[i][2]}</p>${rows[i].slice(3,-1).map((q,k)=>`<blockquote>${i===2?(k+1)+'. ':''}${q}</blockquote>`).join('\n')}<p>${rows[i].at(-1)}</p>`
 html=head+`<main><article class="story"><div class="row"><a class="simple" href="${root}#articles">← ${articles}</a><div class="eyebrow">${cat[i]}</div></div><h1>${title}</h1><p class="lead">${desc}</p>${body}<aside class="related"><h3>${next}</h3>${[1,2,3,4].filter(j=>j!==i).map(j=>`<a href="${url(j)}">${rows[j][0]} ↗</a>`).join('')}</aside></article></main>`+foot+scripts
 }else if(ru){
 html=html.replace('</nav>','</nav>'+picker).replace(/<button class="card"[\s\S]*?<\/button>\s*(?=<\/div><\/section>)/,cards).replace('<button class="btn" data-read="ideas"><span>Выбрать запрос ↗</span></button>','<a class="btn" href="/prompts/">Выбрать запрос ↗</a>')
 .replace(/<template id="budget">[\s\S]*?<template id="ideas">/,'<template id="ideas">').replace(/<template id="letters">[\s\S]*?<template id="sample">/,'<template id="sample">')
 .replace('</body>',`<script>document.addEventListener('click',e=>{if(!e.target.closest('details')) document.querySelector('details').open=false})</script></body>`)
 }else{
 const art=html.slice(html.indexOf('<div class="art"'),html.indexOf('</section>')).replace('Свести бюджет',wallet).replace('Написать письмо',mail).replace('Составить план',week)
 const last=headline.lastIndexOf(' ')
 const file=[guide,p2,p3,...[0,1,6,11,10].map((n,k)=>(k+1)+'. '+prompts[n]),canonical].join('\n\n')
 html=head+`<main><section class="hero"><div><div class="eyebrow">${label}</div><h1>${headline.slice(0,last)} <em>${headline.slice(last+1)}.</em></h1><p>${desc}</p><div class="actions"><a class="btn orange" href="#articles">${articles} →</a><a class="simple" href="#how">${how} ↓</a></div></div>${art}</section>
 <section id="how"><h2>${how}</h2><div class="grid3">${[s1,s2,s3].map((t,k)=>`<div class="step"><svg><use href="#${['calendar','mail','wallet'][k]}"/></svg><h3>${t}</h3><p>${[p1,p2,p3][k]}</p></div>`).join('')}</div></section>
 <section id="articles"><h2>${articles}<em>.</em></h2><div class="grid2">${cards}</div></section>
 <section class="grid2"><div id="free" class="panel"><div class="eyebrow">${free}</div><h2>${guide}</h2><a class="btn" download="murdilimax-${code}.txt" href="data:text/plain;charset=utf-8,${encodeURIComponent('\ufeff'+file)}">${download} · TXT ↓</a></div>
 <div class="panel dark"><div class="eyebrow">${project}</div><h2>systeme.io</h2><p>${offer}</p><a class="btn orange" rel="sponsored noopener" target="_blank" href="${affiliate.replace('/ru?','/?')}">${trial} ↗</a></div></section></main>`+foot+scripts
 }
 assert.equal(html.match(/<h1>/g)?.length,1)
 assert.equal(html.match(/hreflang="x-default"/g)?.length,1)
 if(i===2)assert.equal(html.match(/<blockquote>/g).length,15)
 assert(!html.includes('>undefined<'))
 write(url(i)+'index.html',html)
 }
}
assert.equal(new Set(urls).size,45)
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+u+'</loc></url>').join('\n')+'\n</urlset>')
console.log(urls.length,'pages built')



