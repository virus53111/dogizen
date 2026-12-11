(() => {
  const en = document.documentElement.lang === 'en';
  const t = (ru, english) => en ? english : ru;
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {const e=document.createElement(tag); if (text) e.textContent=text; if (cls) e.className=cls; return e;};
  const coin = {btc:['₿','Bitcoin'],eth:['Ξ','Ethereum'],sol:['≋','Solana'],xrp:['×','XRP']};
  const number = new Intl.NumberFormat(en ? 'en-US' : 'ru-RU',{maximumFractionDigits:2});
  const price = new Intl.NumberFormat(en ? 'en-US' : 'ru-RU',{style:'currency',currency:'USD',maximumFractionDigits:4});
  let period='15m', items=[], cursor='', sequence=0, loading=false, failed=false, spotRequest=0, asset='BTC', saved={};
  try {const value=JSON.parse(localStorage.getItem('mm-market-watch')||'{}'); if(value && typeof value==='object'&&!Array.isArray(value))saved=value;}catch{}
  const slugOk = slug => typeof slug==='string' && /^[a-z0-9-]{1,250}$/.test(slug);
  const path = slug => '/markets/'+slug+(en?'?lang=en':'');
  function duration(time) {
    const seconds=Math.max(0,Math.floor((Date.parse(time)-Date.now())/1000));
    if(!seconds)return t('Завершён','Ended');
    if(seconds>=86400)return new Date(time).toLocaleDateString(en?'en-US':'ru-RU');
    const hours=Math.floor(seconds/3600), mins=Math.floor(seconds%3600/60);
    return (hours?hours+':':'')+String(mins).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  }
  function clocks(){document.querySelectorAll('#crypto-grid time[datetime]').forEach(e=>{e.textContent=duration(e.dateTime);});}
  function savedRows(){return Object.entries(saved).filter(([slug,v])=>slugOk(slug)&&v&&typeof v==='object'&&typeof v.question==='string').map(([slug,v])=>({...v,slug}));}
  function card(m) {
    const symbols=coin[m.slug.split('-')[0]];
    const article=el('article',null,'crypto-card'), bar=el('div',null,'crypto-card-bar');
    bar.append(el('span',symbols?symbols[0]:'↗','token-icon token-'+m.slug.split('-')[0]),el('span',symbols?symbols[1]:t('Криптовалюты','Crypto'),'token-label'));
    if(m.duration)bar.append(el('span',m.duration,'token-time'));
    const star=el('button',Object.hasOwn(saved,m.slug)?'★':'☆','crypto-star');star.type='button';
    star.setAttribute('aria-label',t('В избранное','Save market'));star.setAttribute('aria-pressed',String(Object.hasOwn(saved,m.slug)));
    star.addEventListener('click',()=>{if(Object.hasOwn(saved,m.slug))delete saved[m.slug];else if(Object.keys(saved).length<100)saved[m.slug]={question:m.question,duration:m.duration,end:m.end};try{localStorage.setItem('mm-market-watch',JSON.stringify(saved));}catch{}if(period==='saved')render();else{star.textContent=Object.hasOwn(saved,m.slug)?'★':'☆';star.setAttribute('aria-pressed',String(Object.hasOwn(saved,m.slug)));}});
    bar.append(star);article.append(bar);
    const heading=el('h2'), a=el('a',m.question);a.href=path(m.slug);heading.append(a);article.append(heading);
    if(Array.isArray(m.outcomes)&&Array.isArray(m.prices)){
      const sides=el('div',null,'outcome-pair');
      m.outcomes.slice(0,2).forEach((label,i)=>{
        const local={Up:t('Рост','Up'),Down:t('Падение','Down'),Yes:t('Да','Yes'),No:t('Нет','No')};
        const tile=el('div',null,'outcome outcome-'+i);
        tile.append(el('span',Object.hasOwn(local,label)?local[label]:label),el('strong',Number.isFinite(m.prices[i])?number.format(m.prices[i]*100)+'%':'—'));
        sides.append(tile);
      });
      article.append(sides);
    }
    const foot=el('div',null,'crypto-card-foot');
    if(m.end&&Number.isFinite(Date.parse(m.end))){const time=el('time');time.dateTime=m.end;foot.append(time);}
    if(m.volume)foot.append(el('span',t('24ч','24h')+' '+price.format(m.volume)));
    const book=el('a',t('Стакан и правила','Order book & rules')+' ↗');book.href=path(m.slug);foot.append(book);article.append(foot);
    return article;
  }
  function render() {
    const q=$('market-search').value.trim().toLowerCase();
    const pool=period==='saved'?savedRows():items;
    const list=pool.filter(x=>slugOk(x.slug)&&typeof x.question==='string'&&(x.question+' '+x.slug).toLowerCase().includes(q));
    const grid=$('crypto-grid');grid.replaceChildren(...list.map(card));clocks();
    const more=$('market-more');more.hidden=!cursor||period!=='crypto';more.disabled=loading;
    $('feed-status').textContent=loading?t('Загружаем рынки…','Loading markets…'):failed?t('Polymarket временно недоступен.','Polymarket is temporarily unavailable.'):list.length?number.format(list.length)+t(' рынков',' markets'):t('Рынки не найдены.','No markets found.');
  }
  async function load(append=false, silent=false) {
    if(period==='saved'){render();return;}
    const current=++sequence, selected=period;
    if(!append&&!silent){items=[];cursor='';}
    loading=!silent;failed=false;if(!silent)render();
    const query=new URLSearchParams({category:selected});
    if(append&&cursor)query.set('cursor',cursor);
    try {
      const r=await fetch('/api/markets?'+query,{signal:AbortSignal.timeout(10500)});
      if(!r.ok)throw Error();const v=await r.json();if(!Array.isArray(v.items))throw Error();
      if(current!==sequence)return;
      const seen=new Set(append?items.map(x=>x.slug):[]);
      items=(append?items:[]).concat(v.items.filter(x=>!seen.has(x.slug)));
      cursor=typeof v.cursor==='string'?v.cursor:'';
    }catch{if(current===sequence)failed=true;}
    finally{if(current===sequence){loading=false;render();}}
  }
  async function spot() {
    const request=++spotRequest;
    try{
      const r=await fetch('/api/prices?asset='+asset+'&range=1H',{signal:AbortSignal.timeout(8500)});
      if(!r.ok)throw Error(); const {points}=await r.json();
      const p=points.filter(x=>Number.isFinite(x.p)).map(x=>x.p);
      if(request!==spotRequest||p.length<2)return;
      $('spot-value').textContent=price.format(p.at(-1))+' · '+asset+'/USD';
      const min=Math.min(...p),move=Math.max(Math.max(...p)-min,min*.00001);
      const chart=$('spot-chart'); chart.replaceChildren();
      const ns='http://www.w3.org/2000/svg';
      [30,80,130].forEach(y=>{const line=document.createElementNS(ns,'path');line.setAttribute('d','M0 '+y+' H640');line.setAttribute('class','spot-gridline'); chart.append(line);});
      const line=document.createElementNS(ns,'path');line.setAttribute('d',p.map((v,i)=>(i?'L':'M')+(i*638/(p.length-1)+1)+' '+(146-132*(v-min)/move)).join(' '));line.setAttribute('class','spot-line');chart.append(line);
    }catch{if(request===spotRequest){$('spot-value').textContent=t('Котировки временно недоступны','Prices temporarily unavailable');$('spot-chart').replaceChildren();}}
  }
  document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{
    if(period===b.dataset.period)return;
    period=b.dataset.period;sequence++;loading=false;failed=false;
    document.querySelectorAll('[data-period]').forEach(other=>other.setAttribute('aria-pressed',String(other===b)));load();
  });
  document.querySelectorAll('[data-coin]').forEach(b=>b.onclick=()=>{
    if(asset===b.dataset.coin)return;asset=b.dataset.coin;$('spot-value').textContent='—';$('spot-chart').replaceChildren();
    document.querySelectorAll('[data-coin]').forEach(other=>other.setAttribute('aria-pressed',String(other===b)));spot();
  });
  $('market-search').oninput=render;$('market-more').onclick=()=>load(true);
  setInterval(clocks,1000);setInterval(()=>{if(!document.hidden&&!loading&&['5m','15m'].includes(period))load(false,true);},12000);
  setInterval(()=>{if(!document.hidden)spot();},60000);load();spot();
})();