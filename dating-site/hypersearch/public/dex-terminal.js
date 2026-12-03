'use strict';
const en=document.documentElement.lang==='en', $=id=>document.getElementById(id);
const dict={markets:'Markets',radar:'Radar',mining:'Mining',refresh:'Refresh',title:'The onchain market, live.',subtitle:'Discover new pools, explore pairs and inspect contract risks in one terminal.',coverage:'Market sample, not the complete blockchain stream',pairs:'Pairs in sample',liq:'Sample liquidity',vol:'24h volume',networks:'Supported networks',new:'New pools',trending:'Trending',search:'Search',all:'All networks',find:'Find',minliq:'Min. liquidity',token:'Token',age:'Age',price:'Price',liqshort:'Liquidity',volshort:'Volume',disclaimer:'New tokens can lose all value. Paid promotion is not a quality check.',selected:'SELECTED PAIR',trades:'Buys / sells 24h',copy:'Copy',risk:'Contract risks',scan:'Check contract',risknote:'No detected risk is not proof of safety. Unknown data is not marked safe.',swap:'Token swap',buy:'Buy',sell:'Sell',fee:'Proposed Murdilimax fee: 0.3%. Not charged now.',swapnote:'Swaps disabled pending aggregator setup, security checks, fee recipient and legal review. No funds or keys requested.',externalswap:'Open third-party exchange ↗',footer:'Market data: GeckoTerminal and Jupiter. Risks: GoPlus. Not financial advice.'};
if(en){document.querySelectorAll('[data-i]').forEach(e=>{e.textContent=dict[e.dataset.i]||e.textContent});$('query').placeholder='Symbol / contract address'}
const t=(ru,eng)=>en?eng:ru, fmt=new Intl.NumberFormat(en?'en-US':'ru-RU',{notation:'compact',maximumFractionDigits:2}), money=n=>n==null?'—':'$'+fmt.format(n), price=n=>n==null?'—':'$'+Number(n).toLocaleString('en-US',{maximumSignificantDigits:6,useGrouping:false}), pct=n=>n==null?'—':(n>0?'+':'')+n.toFixed(2)+'%', age=n=>n==null?'—':(Date.now()-n<3600000?Math.max(0,Math.floor((Date.now()-n)/60000))+'m':Date.now()-n<86400000?Math.floor((Date.now()-n)/3600000)+'h':Math.floor((Date.now()-n)/86400000)+'d');
let mode='new',pairs=[],selected=null,loadId=0,detailId=0,manualSelection=0,loading=false;
let favorites={};try{const v=JSON.parse(localStorage.getItem('hs-favorites-v1')||'{}');if(v&&typeof v==='object'&&!Array.isArray(v))favorites=v}catch{}
const favoriteKey=p=>p.chain+':'+p.address;
function syncFavorite(){const b=$('favorite');if(!b)return;b.disabled=!selected;const active=Boolean(selected&&favorites[favoriteKey(selected)]);b.textContent=active?'★':'☆';b.setAttribute('aria-pressed',String(active));}
function storeFavorite(){if(!selected)return;const key=favoriteKey(selected);if(favorites[key])delete favorites[key];else{if(Object.keys(favorites).length>=100)return;favorites[key]=selected}try{localStorage.setItem('hs-favorites-v1',JSON.stringify(favorites))}catch{}syncFavorite();if(mode==='favorites')load()}

const valid=p=>p&&/^(solana|bsc|ethereum|base|arbitrum|polygon)$/.test(p.chain)&&typeof p.address==='string'&&typeof p.pair==='string'&&(p.chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(p.address)&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(p.pair):/^0x[a-fA-F0-9]{40}$/.test(p.address)&&/^0x[a-fA-F0-9]{40}$/.test(p.pair));
async function get(m,chain,q='',extra={},signal){
 const deadline=AbortSignal.timeout(m==='chart'?12000:6500);
 const r=await fetch('/api/dex-terminal?'+new URLSearchParams({mode:m,chain,q,...extra}),{signal:signal?AbortSignal.any([signal,deadline]):deadline});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
async function providerJson(url,signal){
 const r=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(4200)]),credentials:'omit'});
 if(!r.ok)throw Error('Market data unavailable');
 return r.json();
}
function setMode(m){mode=m;document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.mode===m))}
function el(tag,txt,cls){const x=document.createElement(tag);x.textContent=txt;if(cls)x.className=cls;return x}
const logoMemory=new Map(),logoHosts=new Set(['static.datapi.jup.ag','coin-images.coingecko.com','assets.coingecko.com','www.geckoterminal.com','assets.geckoterminal.com']);
const logoKey=p=>p.chain+':'+(p.chain==='solana'?p.address:p.address.toLowerCase());
function safeLogo(url){try{const u=new URL(url);if(u.protocol==='https:'&&logoHosts.has(u.hostname)&&!u.username&&!u.password&&!u.port&&u.href.length<=1200&&!/missing|placeholder/i.test(u.pathname))return u.href}catch{}return null}
try{const rows=JSON.parse(localStorage.getItem('hs-token-logos-v2')||'[]');if(Array.isArray(rows))for(const row of rows.slice(-300)){if(Array.isArray(row)&&typeof row[0]==='string'&&safeLogo(row[1]))logoMemory.set(row[0],row[1])}}catch{}
let saveLogosTimer;
function rememberLogo(key,url){if(logoMemory.get(key)===url)return;logoMemory.delete(key);logoMemory.set(key,url);while(logoMemory.size>300)logoMemory.delete(logoMemory.keys().next().value);clearTimeout(saveLogosTimer);saveLogosTimer=setTimeout(()=>{try{localStorage.setItem('hs-token-logos-v2',JSON.stringify([...logoMemory]))}catch{}},300)}
function logo(p,big=false){const initials=(p.symbol||'?').slice(0,2).toUpperCase(),box=el('div',initials,'token-icon'+(big?' big':'')),key=logoKey(p);
box.dataset.tokenIcon=key;box.dataset.logoState='placeholder';
box.style.setProperty('--token-hue',String([...key].reduce((n,c)=>(n*31+c.charCodeAt(0))%360,0)));
box.title=t('Нет подтверждённого логотипа','No verified token logo');
const urls=[...new Set([safeLogo(p.icon),safeLogo(logoMemory.get(key))].filter(Boolean))];let i=0;
function next(){if(i>=urls.length)return;const url=urls[i++],img=document.createElement('img');img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';if(!big)img.loading='lazy';let fallback=false;
img.onload=()=>{rememberLogo(key,url);box.replaceChildren(img);box.dataset.logoState='loaded';box.removeAttribute('title')};if(!big)box.append(img);
img.onerror=()=>{if(!fallback){fallback=true;img.src='/api/token-image?'+new URLSearchParams({url});return}img.remove();next()};
img.src=url;
}
next();return box}
const iconChecks=new Map();
async function hydrateLogos(items){
 const groups=new Map(),now=Date.now();
 for(const p of items){
   const key=logoKey(p);
   if(safeLogo(p.icon)||logoMemory.has(key)||(iconChecks.get(key)??0)>now)continue;
   if(!groups.has(p.chain))groups.set(p.chain,new Map());
   const group=groups.get(p.chain);
   if(group.size>=20)continue;
   group.set(key,p);
   if(iconChecks.size>=500)iconChecks.delete(iconChecks.keys().next().value);
   iconChecks.set(key,now+180000);
 }
 await Promise.allSettled([...groups].map(async([chain,group])=>{
  const addresses=[...group.values()].map(p=>p.address);
  let icons=[];
  try {const d=await get('icons',chain,addresses.join(','));icons=d.icons||[]}catch{}
  const found=new Map(icons.map(item=>[logoKey({chain,address:item.address}),safeLogo(item.icon)]));
  const missing=addresses.filter(address=>!found.get(logoKey({chain,address})));
  if(missing.length){
   try {
    const g=await import('/gecko-data.mjs?v=23'),controller=new AbortController();
    const d=await providerJson(g.tokenImagesUrl(chain,missing),controller.signal);
    for(const entry of g.tokenImages(d,chain,missing))found.set(logoKey({chain,address:entry.address}),safeLogo(entry.icon));
   }catch{}
  }
  for(const box of document.querySelectorAll('[data-token-icon][data-logo-state="placeholder"]')){
   const key=box.dataset.tokenIcon,p=group.get(key),icon=found.get(key);
   if(!p||!icon)continue;
   const replacement=logo({...p,icon},box.id==='detail-icon');
   if(box.id)replacement.id=box.id;
   box.replaceWith(replacement);
  }
 }));
}
function openToken(p){manualSelection++;select(p,true);window.dispatchEvent(new CustomEvent('hs-view',{detail:'token'}));if(!matchMedia('(max-width:650px)').matches)document.getElementById('token-panel').scrollIntoView({behavior:'smooth',block:'start'})}
const marketPeriods={m5:'5m',h1:'1h',h6:'6h',h24:'24h'};
function marketChange(p,period){return p.changes?.[period]??(period==='h24'?p.change:null)}
function render(){
 const min=Number($('minliq').value), minVolume=Number($('minvol').value);
 const period=$('market-period').value, rank=$('market-rank').value;
 $('market-change-label').textContent=marketPeriods[period]+' %';
 const qualifies=p=>(p.liquidity??0)>=min&&(p.volume??0)>=minVolume;
 const visible=pairs.filter(p=>{
   if(!qualifies(p))return false;
   const change=marketChange(p,period);
   if(rank==='gain')return change>0;
   if(rank==='loss')return change<0;
   return true;
 });
 const score=p=>{
   if(rank==='gain'||rank==='loss')return marketChange(p,period);
   if(rank==='txns')return Number.isFinite(p.buys)&&Number.isFinite(p.sells)?p.buys+p.sells:null;
   return p[rank];
 };
 if(rank!=='feed')visible.sort((a,b)=>{
   const x=score(a),y=score(b);
   if(!Number.isFinite(x))return Number.isFinite(y)?1:0;
   if(!Number.isFinite(y))return -1;
   return rank==='loss'?x-y:y-x;
 });
 $('rows').replaceChildren();for(const p of visible){const row=document.createElement('tr');row.tabIndex=0;row.setAttribute('aria-selected',String(selected?.pair===p.pair&&selected?.chain===p.chain));const name=document.createElement('td');const cell=el('div','','token-cell'),txt=el('div','','token-text');txt.append(el('strong',(p.symbol||'?')+' / '+(p.quote||'?')),el('small',p.chain+' · '+p.dex));cell.append(logo(p),txt);name.append(cell);const change=marketChange(p,period);row.append(name,el('td',age(p.created)),el('td',price(p.price)),el('td',pct(change),change>0?'up':change<0?'down':''),el('td',money(p.liquidity)),el('td',money(p.volume)));row.addEventListener('click',()=>openToken(p));row.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openToken(p)}});$('rows').append(row)}
if(!visible.length){const tr=document.createElement('tr'),td=el('td',t('Нет данных по выбранному фильтру','No data for this filter'));td.colSpan=6;tr.className='empty';tr.append(td);$('rows').append(tr)}
$('count').textContent=visible.length;$('total-liq').textContent=money(visible.reduce((a,p)=>a+(p.liquidity||0),0));$('total-vol').textContent=money(visible.reduce((a,p)=>a+(p.volume||0),0));}
let marketRequest;
function applyMarket(data,chain,requestedMode,stored=false,keepSelection=false){
 const now=Date.now();
 const prior=new Map(pairs.filter(valid).map(p=>[logoKey(p),p]));
 pairs=(data.pairs||[]).filter(valid).filter(p=>(chain==='all'||p.chain===chain)&&(requestedMode!=='new'||Number.isFinite(p.created)&&p.created>=now-86400000&&p.created<=now))
   .map(p=>({...p,icon:safeLogo(p.icon)||safeLogo(prior.get(logoKey(p))?.icon)||safeLogo(logoMemory.get(logoKey(p)))||null}));
 if(!stored)window.dispatchEvent(new CustomEvent('hs-market',{detail:requestedMode==='search'?[]:pairs}));
 $('updated').textContent=stored?t('Сохранённая выборка','Saved snapshot'):new Date(data.asOf).toLocaleTimeString()+' · '+data.source;
 $('feedstatus').textContent=(stored?t('Сохранено ранее: ','Saved earlier: '):t('Получено: ','Received: '))+pairs.length;
 render();
 if(pairs.length)void hydrateLogos(pairs);
 if(!stored&&pairs.length&&(!selected||!keepSelection&&!pairs.some(p=>p.chain===selected.chain&&p.pair===selected.pair)))select(pairs[0]);
}
async function load(keepSelection=false){
 const id=++loadId,requestedMode=mode,chain=$('chain').value,q=$('query').value.trim(),choice=manualSelection;
 marketRequest?.abort();
 if(mode==='favorites'){
  loading=false;
  pairs=Object.values(favorites).filter(valid).filter(p=>chain==='all'||p.chain===chain);
  $('updated').textContent=t('Сохранённые данные, не текущие цены','Saved snapshots, not live prices');
  $('feedstatus').textContent=t('Избранное на этом устройстве','Watchlist on this device');
  render();return;
 }
 const controller=marketRequest=new AbortController();
 const cached=mode==='new'||mode==='trending',cacheKey='hs-market-v17:'+mode+':'+chain;
 if(cached){
  try{
   const data=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
   if(data&&Array.isArray(data.pairs)&&Date.now()-Date.parse(data.asOf)<300000&&!pairs.length)applyMarket(data,chain,requestedMode,true);
  }catch{}
 }
 loading=true;
 if(!pairs.length)$('feedstatus').textContent=t('Загрузка…','Loading…');
 try {
  let data;
  try {data=await get(requestedMode,chain,q,{},controller.signal)} catch (error) {if(controller.signal.aborted)throw error}
  if(!data?.pairs?.length||chain==='all'&&data.pairs.every(p=>p.chain==='solana')){
   if(data?.pairs?.length&&id===loadId)applyMarket(data,chain,requestedMode,false,keepSelection||choice!==manualSelection);
   try {
    const g=await import('/gecko-data.mjs?v=23');
    const direct=g.pairs(await providerJson(g.marketUrl(requestedMode,chain,q),controller.signal),chain);
    if(direct.length){
     const seen=new Set(direct.map(logoKey));
     data={pairs:[...direct,...(data?.pairs||[]).filter(p=>!seen.has(logoKey(p)))].slice(0,60),source:'GeckoTerminal'+(data?.pairs?.length?' + Jupiter':''),asOf:new Date().toISOString()};
    }
   } catch {}
  }
  if(id!==loadId)return;
  if(!data)throw Error('Market unavailable');
  applyMarket(data,chain,requestedMode,false,keepSelection||choice!==manualSelection);
  if(cached&&pairs.length){try{sessionStorage.setItem(cacheKey,JSON.stringify({...data,pairs}))}catch{}}
 }catch{
  if(id===loadId)$('feedstatus').textContent=t('Источник недоступен. Старые данные не обновлены.','Source unavailable. Previous data not refreshed.');
 }finally{if(id===loadId)loading=false}
}
let chartSeq=0,chartTf='1h';
async function markerTrades(p,signal){
 const q=new URLSearchParams({mode:'trades',chain:p.chain,token:p.address,pair:p.pair});
 try{
  const r=await fetch('/api/market-radar?'+q,{signal:AbortSignal.any([signal,AbortSignal.timeout(4800)])});
  if(!r.ok)throw Error('No server trade history');
  const d=await r.json();return d.rows||[];
 }catch(error){
  if(signal.aborted)throw error;
  const d=await import('/radar-data.mjs?v=17');
  return d.parseTrades(p.chain,d.key(p.chain,p.address),p.pair,await providerJson(d.tradeUrl(p.chain,p.pair),signal)).rows;
 }
}
const terminalChart=createTerminalChart($('chart'),$('chart-controls'),markerTrades,price,t);
let chartRequest;
const chartCache=new Map();
const snapshotPrefix='hs-chart-v1:';
function restoredChart(key){
 const current=chartCache.get(key);
 if(current&&Date.now()-current.at<604800000)return current;
 try{
  const saved=JSON.parse(localStorage.getItem(snapshotPrefix+key)||'null');
  if(saved&&saved.at<=Date.now()&&Date.now()-saved.at<604800000&&Array.isArray(saved.rows)&&saved.rows.length>0&&saved.rows.length<=160&&
     saved.rows.every(row=>Array.isArray(row)&&row.length===6&&row.every(Number.isFinite)))return saved;
 }catch{}
}
function saveChart(key,entry){
 if(chartCache.size>=24&&!chartCache.has(key))chartCache.delete(chartCache.keys().next().value);
 chartCache.set(key,entry);
 try{
  const keys=(JSON.parse(localStorage.getItem(snapshotPrefix+'order')||'[]')).filter(k=>typeof k==='string'&&k!==key);
  keys.push(key);
  for(const previous of keys.splice(0,Math.max(0,keys.length-12)))localStorage.removeItem(snapshotPrefix+previous);
  localStorage.setItem(snapshotPrefix+key,JSON.stringify(entry));
  localStorage.setItem(snapshotPrefix+'order',JSON.stringify(keys));
 }catch{}
}
async function loadChart(p,refreshOnly=false){
 chartObserver?.disconnect();
 chartRequest?.abort();
 const controller=chartRequest=new AbortController(),id=++chartSeq,tf=chartTf,canvas=$('chart'),message=$('chartstatus');
 const retry=$('chart-retry'),alternative=$('chart-other-pool'),cacheKey=p.chain+':'+p.pair+':'+p.address+':'+tf;
 const saved=restoredChart(cacheKey);
 const paint=(rows,actual,partial,pair,snapshot)=>{
   canvas.hidden=false;terminalChart.set(rows,actual,pair?{chain:p.chain,address:p.address,pair}:null);
   message.textContent=actual+' · '+(partial?t('Доступная часть истории','Available history only'):rows.length+' '+t('свечей','candles'))
     +(actual!==tf?' · '+t('Резервный интервал','Fallback interval'):'')
     +(snapshot?' · '+t('Последний сохранённый снимок: ','Last saved snapshot: ')+new Date(snapshot).toLocaleString():'');
 };
 retry.hidden=true;alternative.hidden=true;
 document.querySelectorAll('[data-tf]').forEach(b=>b.classList.toggle('selected',b.dataset.tf===tf));
 if(saved){
   const recent=!refreshOnly&&Date.now()-saved.at<45000;
   paint(saved.rows,saved.actual,saved.partial,saved.pair,recent?null:saved.at);
   if(recent)return;
 }else{
   canvas.hidden=true;terminalChart.clear();
   message.textContent=t('Загрузка свечей…','Loading candles…');
 }
 try{
  let rows,partial=false,actual=tf,resolvedPair,observedAt=Date.now(),snapshot=false,reason;
  try {
   const result=await get('chart',p.chain,p.pair,{token:p.address,wide:p.tokenWide?'1':'0',tf},controller.signal);
   rows=result.candles;partial=Boolean(result.partial);actual=result.tf||tf;resolvedPair=result.pair;
   observedAt=result.observedAt||Date.now();snapshot=result.cache==='snapshot';reason=result.reason;
  } catch(error){if(controller.signal.aborted)throw error}
  if(!rows?.length){
   const g=await import('/gecko-data.mjs?v=23');
   let pair=resolvedPair||p.pair;
   if(p.tokenWide&&!resolvedPair){
    const options=[g.poolUrl(p.chain,p.address)];
    if(g.key(p.chain,p.pair)!==g.key(p.chain,p.address))options.unshift(g.poolDetailsUrl(p.chain,p.pair));
    pair=await Promise.any(options.map(url=>providerJson(url,controller.signal).then(data=>{
     const candidate=g.resolvePool(data,p.chain,p.address);
     if(!candidate)throw Error('Pool unavailable');
     return candidate;
    }))).catch(()=>null);
   }
   resolvedPair=pair;
   rows=pair?await providerJson(g.chartUrl(p.chain,pair,p.address,tf),controller.signal).then(g.candles).catch(()=>[]):[];
   if(pair&&!rows.length&&!controller.signal.aborted){
    rows=g.tradeCandles(await providerJson(g.tradeUrl(p.chain,pair),controller.signal),p.chain,p.address,tf);
    partial=true;
   }
   observedAt=Date.now();snapshot=false;
  }
  if(id!==chartSeq)return;
  if(!rows.length){
   if(!saved)message.textContent=reason==='pool_not_found'||!resolvedPair?t('Источники пока не подтвердили пул для этого токена.','Providers have not confirmed a pool for this token yet.'):t('Для этого пула пока нет свечей.','No candles are available for this pool yet.');
   retry.hidden=false;alternative.hidden=false;return;
  }
  if(saved?.actual===tf&&actual!==tf){
    paint(saved.rows,saved.actual,saved.partial,saved.pair,saved.at);
  }else if(!saved||observedAt>=saved.at){
    saveChart(cacheKey,{at:observedAt,rows,actual,partial,pair:resolvedPair});
    paint(rows,actual,partial,resolvedPair,snapshot?observedAt:null);
  }
  if((actual!==tf||snapshot)&&resolvedPair){
   import('/gecko-data.mjs?v=23').then(async g=>{
    const exact=g.candles(await providerJson(g.chartUrl(p.chain,resolvedPair,p.address,tf),controller.signal));
    if(id!==chartSeq||!exact.length)return;
    saveChart(cacheKey,{at:Date.now(),rows:exact,actual:tf,partial:false,pair:resolvedPair});
    paint(exact,tf,false,resolvedPair);
   }).catch(()=>{});
  }
 }catch{if(id===chartSeq){if(!saved)message.textContent=t('Свечи временно недоступны.','Candles are temporarily unavailable.');retry.hidden=false;alternative.hidden=false}}
}
const chartObserver='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 if(entries.some(entry=>entry.isIntersecting)&&selected){chartObserver.disconnect();loadChart(selected)}
},{rootMargin:'120px'}):null;
function queueChart(p,immediate){
 chartRequest?.abort();chartSeq++;
 $('chart').hidden=true;terminalChart.clear();$('chart-retry').hidden=true;$('chart-other-pool').hidden=true;$('chartstatus').textContent='—';
 if(chartObserver&&!immediate){chartObserver.disconnect();chartObserver.observe($('chartstatus'))}else loadChart(p);
}
document.querySelectorAll('[data-tf]').forEach(b=>b.onclick=()=>{chartTf=b.dataset.tf;if(selected)loadChart(selected)});
$('chart-retry').onclick=()=>{if(selected)loadChart(selected,true)};
$('chart-other-pool').onclick=async()=>{
 const p=selected,id=chartSeq,chosen=$('chart-other-pool'),status=$('chartstatus');
 if(!p)return;
 chosen.disabled=true;
 status.textContent=t('Ищем другую пару этого токена…','Looking for another pair for this token…');
 try{
  const found=(await get('search',p.chain,p.address)).pairs||[];
  const next=found.filter(valid).filter(row=>!row.tokenWide&&logoKey(row)===logoKey(p)&&row.pair!==p.pair)
    .sort((a,b)=>(b.liquidity??0)-(a.liquidity??0))[0];
  if(id!==chartSeq)return;
  if(next)openToken(next);
  else status.textContent=t('Другой подтверждённый пул пока не найден.','No other verified pool was found.');
 }catch{if(id===chartSeq)status.textContent=t('Поиск других пулов временно недоступен.','Pool search is temporarily unavailable.')}
 finally{chosen.disabled=false}
};
const chartShortcuts={
 sol:{chain:'solana',address:'So11111111111111111111111111111111111111112',pair:'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',symbol:'SOL',name:'Wrapped SOL',quote:'USDC',dex:'Orca',decimals:9},
 eth:{chain:'base',address:'0x4200000000000000000000000000000000000006',pair:'0x6c561b446416e1a00e8e93e221854d6ea4171372',symbol:'WETH',name:'Wrapped Ether',quote:'USDC',dex:'Uniswap V3',decimals:18}
};
document.querySelectorAll('[data-chart-shortcut]').forEach(button=>button.onclick=()=>openToken(chartShortcuts[button.dataset.chartShortcut]));
async function select(p,immediateChart=false){selected=p;window.dispatchEvent(new CustomEvent('hs-pair',{detail:{chain:p.chain,address:p.address,symbol:p.symbol,decimals:p.decimals??null,pair:p.pair,tokenWide:Boolean(p.tokenWide)}}));const id=++detailId;render();syncFavorite();$('token-links').replaceChildren();for(const [key,label] of [['website',t('Сайт','Website')],['twitter','X'],['telegram','Telegram']]){try{const u=new URL(p.links?.[key]);if(u.protocol!=='https:'||u.username||u.password)continue;const a=el('a',label+' ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';$('token-links').append(a)}catch{}}$('token-audit').replaceChildren();for(const [field,label] of [['mintAuthorityDisabled',t('Эмиссия отключена','Mint disabled')],['freezeAuthorityDisabled',t('Заморозка отключена','Freeze disabled')]]){if(typeof p[field]!=='boolean')continue;$('token-audit').append(el('span',label+': '+(p[field]?t('Да','Yes'):t('Нет','No')),p[field]?'':'down'))}$('detail-icon').replaceWith(Object.assign(logo(p,true),{id:'detail-icon'}));$('mcap').textContent=money(p.marketCap);$('detail-age').textContent=age(p.created);$('holders').textContent=p.holders??'—';$('periods').replaceChildren();for(const [key,label] of [['m5','5m'],['h1','1h'],['h6','6h'],['h24','24h']]){const v=p.changes?.[key],block=el('div','');block.append(el('small',label),el('b',pct(v),v>0?'up':v<0?'down':''));$('periods').append(block)}$('fast-buy').disabled=false;$('fast-sell').disabled=false;$('token-name').textContent=(p.symbol||'?')+' / '+(p.quote||'?');$('token-meta').textContent=p.name+' · '+p.chain+' · '+p.dex+(p.tokenWide?t(' · показатели токена, не отдельного пула',' · token-wide metrics, not individual pool'):'');$('token-price').textContent=price(p.price);$('token-change').textContent=pct(p.change);$('token-change').className=p.change>0?'up':p.change<0?'down':'';$('detail-liq').textContent=money(p.liquidity);$('detail-vol').textContent=money(p.volume);$('fdv').textContent=money(p.fdv);$('trades').textContent=(p.buys??'—')+' / '+(p.sells??'—');$('address').textContent=p.address;$('address').title=p.address;$('copy').disabled=false;$('scan').disabled=false;$('riskfields').replaceChildren();$('riskstatus').textContent=t('Проверка не выполнена','Not scanned');queueChart(p,immediateChart);void hydrateLogos([p]);$('scan').click();}

function riskBadge(label,level){
 const badge=$('token-risk-badge');
 badge.textContent=label;
 badge.dataset.level=level;
}
function riskVerdict(fields={}){
 const yes=k=>[true,1,'1'].includes(fields[k]);
 const no=k=>[false,0,'0'].includes(fields[k]);
 if(['is_honeypot','cannot_sell_all','is_blacklisted','non_transferable'].some(yes))
   return [t('Высокий риск: ограничение торговли','High risk: transfer or trading restriction'),'high'];
 if(['mintable','freezable','is_mintable','transfer_pausable','owner_change_balance','can_take_back_ownership'].some(yes))
   return [t('Есть риск: полномочия контракта','Review: contract permissions detected'),'review'];
 if(no('is_honeypot')||no('non_transferable'))
   return [t('Критичные признаки не найдены','No critical flags found in checked fields'),'review'];
 return [t('Недостаточно данных','Insufficient data'),'unknown'];
}
const names={is_honeypot:['Honeypot','Honeypot'],cannot_sell_all:['Ограничение продажи','Sell restriction'],is_blacklisted:['Blacklist','Blacklist'],is_mintable:['Доп. эмиссия','Mintable'],owner_change_balance:['Владелец меняет баланс','Owner changes balance'],hidden_owner:['Скрытый владелец','Hidden owner'],can_take_back_ownership:['Возврат владения','Ownership recovery'],transfer_pausable:['Остановка переводов','Pausable transfers'],slippage_modifiable:['Изменяемые налоги','Modifiable tax'],is_proxy:['Прокси-контракт','Proxy'],is_open_source:['Открытый код','Open source'],buy_tax:['Налог покупки','Buy tax'],sell_tax:['Налог продажи','Sell tax'],holder_count:['Держатели','Holders'],mintable:['Доп. эмиссия','Mintable'],freezable:['Заморозка','Freezable'],non_transferable:['Непередаваемый','Non-transferable'],balance_mutable_authority:['Изменение баланса','Mutable balance'],transfer_fee:['Комиссия перевода','Transfer fee'],transfer_hook:['Transfer hook','Transfer hook'],default_account_state:['Состояние счёта','Account state']};
$('scan').addEventListener('click',async()=>{if(!selected)return;const id=detailId,p=selected;$('scan').disabled=true;$('riskfields').replaceChildren();$('riskstatus').textContent=t('Проверка…','Scanning…');riskBadge(t('Проверка…','Scanning…'),'unknown');try{const d=await get('risk',p.chain,p.address);if(id!==detailId)return;riskBadge(...riskVerdict(d.fields));const keys=p.chain==='solana'?['mintable','freezable','non_transferable','balance_mutable_authority','transfer_fee','transfer_hook','default_account_state','holder_count']:['is_honeypot','cannot_sell_all','is_blacklisted','is_mintable','owner_change_balance','hidden_owner','can_take_back_ownership','transfer_pausable','slippage_modifiable','is_proxy','is_open_source','buy_tax','sell_tax','holder_count'];for(const k of keys){const v=d.fields?.[k],binary=!['buy_tax','sell_tax','holder_count','transfer_fee','default_account_state'].includes(k),yes=v===1||v==='1'||v===true,no=v===0||v==='0'||v===false;let val=v==null||v===''?t('Неизвестно','Unknown'):binary&&(yes||no)?(yes?t('Да','Yes'):t('Нет','No')):String(v);if(['buy_tax','sell_tax'].includes(k)&&v!=null&&v!==''&&Number.isFinite(Number(v)))val=(Number(v)*100).toFixed(2)+'%';const row=el('div','','riskrow');row.append(el('span',names[k][en?1:0]),el('b',val,binary&&yes&&k!=='is_open_source'?'down':''));$('riskfields').append(row)}$('riskstatus').textContent=d.status==='reported'?t('Данные GoPlus. Не гарантия безопасности.','GoPlus data. Not a safety guarantee.'):t('Недостаточно данных','Insufficient data')}catch{if(id===detailId){$('riskstatus').textContent=t('Сервис недоступен. Риск неизвестен.','Service unavailable. Risk unknown.');riskBadge(t('Проверка недоступна','Risk check unavailable'),'unknown')}}finally{if(id===detailId)$('scan').disabled=false}});
$('copy').addEventListener('click',async()=>{if(!selected)return;try{await navigator.clipboard.writeText(selected.address);$('copy').textContent=t('Скопировано','Copied');setTimeout(()=>$('copy').textContent=t('Копировать','Copy'),1500)}catch{$('copy').textContent=t('Ошибка','Failed')}});
$('favorite').onclick=storeFavorite;$('fast-buy').onclick=()=>{$('quote-buy').click();window.dispatchEvent(new CustomEvent('hs-view',{detail:'swap'}));if(!matchMedia('(max-width:650px)').matches)$('swap-preview').scrollIntoView({behavior:'smooth'})};$('fast-sell').onclick=()=>{$('quote-sell').click();window.dispatchEvent(new CustomEvent('hs-view',{detail:'swap'}));if(!matchMedia('(max-width:650px)').matches)$('swap-preview').scrollIntoView({behavior:'smooth'})};document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{setMode(b.dataset.mode);if(mode!=='search'||$('query').value.trim().length>=2)load();else $('query').focus()}));$('searchform').addEventListener('submit',e=>{e.preventDefault();if($('query').value.trim().length<2)return;setMode('search');load()});$('chain').addEventListener('change',()=>{if(mode!=='search'||$('query').value.trim().length>=2)load()});$('minliq').addEventListener('change',render);$('refresh').addEventListener('click',()=>{if(mode!=='search'||$('query').value.trim().length>=2)load()});setInterval(()=>{if(!document.hidden&&!loading&&mode!=='search'&&mode!=='favorites')load(true)},60000);
setInterval(()=>{if(!document.hidden&&selected&&document.getElementById('chart').getClientRects().length)loadChart(selected,true)},75000);load();
