'use strict';
(()=>{
  const $ = id=>document.getElementById(id);
  const ru=document.documentElement.lang==='ru';
  const t=(r,e)=>ru?r:e;
  const date=value=>value>0&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleString():'—';
  const usd=value=>new Intl.NumberFormat(ru?'ru':'en',{style:'currency',currency:'USD',maximumSignificantDigits:6}).format(value);
  const pct=(value,digits=3)=>(value>0?'+':'')+value.toFixed(digits)+'%';
  const marks={Binance:'◆',Bybit:'B',Gate:'G',OKX:'▪',Hyperliquid:'≈'};
  let token, generation=0, feed=[];
  function node(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
  function link(label,url){const a=node('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a}
  function exchangeCard(exchange){
    const card=node('article',''), head=node('header',''), mark=node('span',marks[exchange]||'•');
    card.className='exchange-card';card.dataset.exchange=exchange;
    mark.className='exchange-mark';mark.setAttribute('aria-hidden','true');
    head.append(mark,node('strong',exchange));card.append(head);
    return card;
  }
  function cards(box,rows,append){
    const grid=node('div',''), groups=new Map();
    grid.className='exchange-grid';
    for(const row of rows){
      if(!groups.has(row.exchange)){
        const card=exchangeCard(row.exchange);
        groups.set(row.exchange,card);grid.append(card);
      }
      append(groups.get(row.exchange),row);
    }
    box.append(grid);
  }
  async function get(mode,params={}){
    const r=await fetch('/api/market-radar?'+new URLSearchParams({mode,...params}),{signal:AbortSignal.timeout(9000)});
    if(!r.ok)throw Error('Unavailable');
    return r.json();
  }
  async function providerJson(url){
    const r=await fetch(url,{signal:AbortSignal.timeout(6000),credentials:'omit'});
    if(!r.ok)throw Error('Provider unavailable');
    return r.json();
  }
  async function dexData(mode,p){
    const params={chain:p.chain,token:p.address,pair:p.pair,wide:p.tokenWide?'1':'0'};
    try {return await get(mode,params)} catch {
      const {key,poolUrl,tradeUrl,parseSpreads,parseTrades}=await import('/radar-data.mjs?v=15');
      const tokenAddress=key(p.chain,p.address);
      let pair=p.pair;
      if(mode==='spreads'||p.tokenWide){
        const pools=parseSpreads(p.chain,tokenAddress,await providerJson(poolUrl(p.chain,tokenAddress)));
        if(mode==='spreads')return pools;
        pair=pools.deepest?.pair;
      }
      if(!pair)return {rows:[],source:'GeckoTerminal'};
      return parseTrades(p.chain,tokenAddress,pair,await providerJson(tradeUrl(p.chain,pair)));
    }
  }
  function table(box,headers,rows) {
    const wrap=node('div',''), el=node('table',''), head=node('thead',''), header=node('tr',''), body=node('tbody','');
    wrap.className='radar-table';head.append(header);el.append(head,body);wrap.append(el);
    for(const label of headers){const th=node('th',label);th.scope='col';header.append(th)}
    for(const values of rows){
      const tr=node('tr','');
      for(const value of values){const td=node('td','');td.append(value);tr.append(td)}
      body.append(tr);
    }
    box.append(wrap);
  }
  function movement(){
    const box=$('radar-moves');
    box.replaceChildren();
    const moves=feed.filter(p=>Math.abs(p.changes?.h1??0)>=10&&p.liquidity>=10000)
      .sort((a,b)=>Math.abs(b.changes.h1)-Math.abs(a.changes.h1)).slice(0,8);
    if(!moves.length){box.append(node('p',t('В текущей выборке нет движений по этим условиям.','No moves meet these conditions in the current sample.')));return}
    table(box,[t('Токен','Token'), '1h', t('Ликвидность','Liquidity')],moves.map(p=>[p.symbol+' · '+p.chain,pct(p.changes.h1,1),usd(p.liquidity)]));
  }
  async function loadFunding(){
    const box=$('radar-funding');
    box.replaceChildren(node('p',t('Загрузка…','Loading…')));
    try {
      const d=await get('funding');
      box.replaceChildren();
      cards(box,d.rows,(card,r)=>{
        const row=node('div',''), rate=node('strong',pct(r.rate*100,4)+(r.intervalHours?' / '+r.intervalHours+'h':''));
        row.className='exchange-row';
        rate.className=r.rate>0?'up':r.rate<0?'down':'';
        row.append(node('span',r.symbol),rate,node('small',r.next?t('Расчёт ','Settlement ')+date(r.next):''));
        card.append(row);
      });
      if(d.unavailable.length) box.append(node('p',t('Нет данных: ','Unavailable: ')+d.unavailable.join(', ')));
    } catch {box.replaceChildren(node('p',t('Фандинг временно недоступен.','Funding is temporarily unavailable.')))}
  }
  async function loadListings(){
    const box=$('radar-listings');
    box.replaceChildren(node('p',t('Загрузка…','Loading…')));
    try {
      const d=await get('listings',{lang:ru?'ru':'en'});
      box.replaceChildren();
      cards(box,d.rows,(card,row)=>{
        const item=node('div','');item.className='listing-row';
        item.append(link(row.title,row.url),node('small',date(row.published)));card.append(item);
      });
      if(d.unavailable.length) box.append(node('p',t('Нет данных: ','Unavailable: ')+d.unavailable.join(', ')));
      if(!d.rows.length)box.append(node('p',t('Нет объявлений в выборке.','No announcements in the sample.')));
    } catch {box.replaceChildren(node('p',t('Объявления бирж временно недоступны.','Exchange announcements are temporarily unavailable.')))}
  }
  window.addEventListener('hs-market',e=>{feed=e.detail;movement()});
  window.addEventListener('hs-pair',e=>{
    token=e.detail;generation++;
    $('radar-spread').replaceChildren();
    $('radar-spread-go').disabled=false;
    if($('radar-trades-panel').open)loadTrades();
  });
  let tradeRequest=0;
  async function loadTrades(){
    const box=$('radar-trades'),id=++tradeRequest,p=token;
    if(!p){box.replaceChildren(node('p',t('Выберите токен.','Select a token.')));return}
    box.replaceChildren(node('p',t('Загрузка…','Loading…')));
    try {
      const d=await dexData('trades',p);
      if(id!==tradeRequest||p!==token)return;
      box.replaceChildren();
      if(!d.rows.length){box.append(node('p',t('Для выбранного пула нет сделок в выборке.','No trades in the sample for this pool.')));return}
      table(box,[t('Время','Time'),t('Сторона','Side'),t('Цена','Price'),t('Объём','Volume'),t('Транзакция','Transaction')],d.rows.map(r=>[
        date(r.time),r.side==='buy'?t('Покупка','Buy'):t('Продажа','Sell'),r.price==null?'—':usd(r.price),usd(r.volume),link('↗',r.url)
      ]));
    } catch {if(id===tradeRequest&&p===token)box.replaceChildren(node('p',t('История сделок временно недоступна.','Trade history is temporarily unavailable.')))}
  }
  $('radar-spread-go').onclick=async()=>{
    if(!token)return;
    const id=++generation,box=$('radar-spread'),button=$('radar-spread-go'),p=token;
    button.disabled=true;box.replaceChildren(node('p',t('Сверяем пулы…','Comparing pools…')));
    try {
      const d=await dexData('spreads',p);
      if(id!==generation)return;
      box.replaceChildren();
      if(d.delta===null){box.append(node('p',t('Нужно хотя бы два подходящих пула.','At least two matching pools are needed.')));return}
      box.append(node('strong',p.symbol+' · '+pct(d.delta,2)+' · '+d.source));
      table(box,[t('Пул','Pool'),t('Цена','Price'),t('Ликвидность','Liquidity')],[d.low,d.high].map(r=>[
        link(r.dex+' / '+r.quote,'https://dexscreener.com/'+p.chain+'/'+encodeURIComponent(r.pair)),usd(r.price),usd(r.liquidity)
      ]));
    } catch {if(id===generation)box.replaceChildren(node('p',t('Сравнение пулов временно недоступно.','Pool comparison is temporarily unavailable.')))}
    finally {if(id===generation)button.disabled=false}
  };
  for(const [id,load] of [['radar-funding-panel',loadFunding],['radar-listings-panel',loadListings],['radar-trades-panel',loadTrades]]){
    const panel=$(id);
    panel.addEventListener('toggle',()=>{if(panel.open)load()});
    panel.querySelector('button').onclick=load;
  }
  setInterval(()=>{if(!document.hidden&&$('radar-funding-panel').open)loadFunding()},60000);
  movement();
})();
