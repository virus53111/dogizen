(()=>{
 const el=id=>document.getElementById(id)
 const {base,tips,copy,done,rec}=JSON.parse(el('preferences').textContent)
 const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}
 const read=k=>{try{return localStorage.getItem(k)}catch{}}
 const root=document.documentElement
 function theme(mode){
 root.dataset.mode=mode
 el('scheme').textContent=mode==='dark'?'☀':'☾'
 el('scheme').setAttribute('aria-pressed',mode==='dark')
 }
 theme(root.dataset.mode)
 el('scheme').onclick=()=>{theme(root.dataset.mode==='dark'?'light':'dark');save('mur-mode',root.dataset.mode)}
 const now=new Date(),day=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000
 el('today').textContent=tips[day%tips.length]
 const languages=[...document.querySelectorAll('header a[hreflang]')]
 languages.forEach(a=>a.addEventListener('click',()=>save('mur-language','chosen')))
 const match=(navigator.languages||[navigator.language]).map(l=>languages.find(a=>a.hreflang===l.split('-')[0])).find(Boolean)
 if(match&&match.hreflang!==root.lang&&!read('mur-language')){
 const box=el('suggest'),close=document.createElement('button')
 box.hidden=false;box.append(match.cloneNode(true),close);close.textContent='×'
 box.onclick=()=>{save('mur-language','chosen');box.hidden=true}
 }
 async function put(text,b){
 try{await navigator.clipboard.writeText(text);const old=b.textContent;b.textContent=done+' ✓';setTimeout(()=>b.textContent=old,1600)}catch{window.prompt(copy,text)}
 }
 if(el('walletCopy'))el('walletCopy').onclick=e=>put(document.querySelector('.gift code').textContent,e.currentTarget)
 document.querySelectorAll('.rate').forEach(select=>select.onchange=()=>{
 const parent=select.closest('.job')
 parent.querySelector('output').textContent=[...parent.querySelectorAll('select')].reduce((s,x)=>s+Number(x.value),0)+' / 15'
 })
 const modal=el('lookup'),input=modal.querySelector('input'),hits=el('hits')
 let rows
 function show(){
 if(!rows)return
 hits.replaceChildren()
 const terms=input.value.toLowerCase().trim().split(/\s+/)
 const matches=rows.filter(([title,url,desc,group])=>terms.every(t=>(title+' '+desc+' '+group).toLowerCase().includes(t)))
 matches.sort((a,b)=>Number(b[0].toLowerCase().includes(terms[0]))-Number(a[0].toLowerCase().includes(terms[0])))
 const count=document.createElement('small');count.textContent=matches.length+' / '+rows.length;hits.append(count)
 let offset=0
 function batch(){
 for(const [title,url,desc,group] of matches.slice(offset,offset+20)){
 const line=document.createElement(url?'a':'button'),small=document.createElement('small')
 small.textContent=group+(url?' ↗':' · '+copy)
 line.textContent=title+(url?'':'. '+desc);line.prepend(small)
 if(url)line.href=url
 else line.onclick=()=>put(title+'. '+desc,line.lastChild)
 hits.append(line)
 }
 offset+=20
 if(matches.length>offset){
 const b=document.createElement('button');b.textContent='↓ +'+Math.min(20,matches.length-offset)
 b.onclick=()=>{b.remove();batch()};hits.append(b)
 }
 }
 batch()
 }
 input.oninput=show
 document.querySelector('[data-lookup]').onclick=async()=>{
 modal.showModal();input.focus()
 try{
 hits.textContent='…'
 if(!rows){const response=await fetch(base+'search.json');if(!response.ok)throw Error();rows=await response.json()}
 show()
 }catch{hits.textContent='⚠ Offline · ↻'}
 }
 const pitch=document.querySelector('.pitch')
 function suggest(n){
 if(!pitch)return
 pitch.querySelector('h3').textContent=rec[n][0]
 pitch.querySelector('p').textContent=rec[n][1]
 }
 if(el('lab')){
 const adjust=()=>suggest(({ '#prompts':4,'#income':3,'#computer':0,'#favorites':1 })[location.hash]??0)
 window.addEventListener('hashchange',adjust);adjust()
 el('lab').addEventListener('click',e=>{if(e.target.closest('.copy'))suggest(4)})
 el('money').addEventListener('input',()=>suggest(3))
 }
 if(el('copyText'))el('copyText').addEventListener('click',()=>suggest([0,2,2,1,4][el('job').selectedIndex]??0))
 const settings=el('settings'),consent=settings.nextElementSibling
 settings.textContent+=' · Cookies '+(read('mur-ga')==='yes'?'✓':'')
 if(location.hash==='#metrics')consent.hidden=false
 document.querySelectorAll('a[href="#metrics"]').forEach(a=>a.onclick=()=>consent.hidden=false)
 consent.querySelector('[value=no]').addEventListener('click',()=>{
 window['ga-disable-G-87PTY9JK62']=true
 for(const cookie of document.cookie.split(';')){
 const name=cookie.split('=')[0].trim()
 if(/^_ga($|_)/.test(name))for(const suffix of ['','; Domain=murdilimax.com'])document.cookie=name+'=; Max-Age=0; Path=/'+suffix
 }
 },true)
})()
