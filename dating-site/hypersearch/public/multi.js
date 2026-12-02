'use strict';
// Adapters are fixed reviewed links, never executable code or URLs supplied by a market feed.
const miners=[
{id:'quantus-pool',coin:'quantus',ticker:'QTC',name:'Quantus Pool',algo:'QPoW',browser:'https://quantusminer.com/mine.html',native:'https://quantusminer.com/native',note:'Текущий пул HyperSearch. Нативный CUDA-клиент HyperSearch уже существует.',feeNote:'Уточни комиссии пула и клиента.'},
{id:'minequantus',coin:'quantus',ticker:'QTC',name:'MineQuantus / Quanpool',browserStatus:'offline',algo:'QPoW',browser:'https://minequantus.com/',native:'https://www.quantus.com/',note:'Подключение к пулу сейчас недоступно: сайт сообщает о тестовом режиме без реальных наград. Не используем для запуска или рейтинга.',feeNote:'Есть взнос MineQuantus: проверь процент перед Start.'},
{id:'cryptix',coin:'cryptix',ticker:'CPAY',name:'Cryptix',browserStatus:'unverified',algo:'Cryptix OX8',browser:'https://browserminer.cryptix-network.org/',native:'https://www.cryptix-network.org/downloads',note:'Страница браузерного майнера доступна; добыча ещё не проверена. В HyperSearch 0.1.28 есть встроенный NVIDIA CUDA, проверен на RTX 3060.',feeNote:'Проверь выбранный PPLNS / SOLO пул.'},
{id:'tenrai',coin:'tenrai',ticker:'TRAI',name:'Tenrai',algo:'TenQ',browser:'https://miner.tenrai-technologies.org/',native:'https://docs.tenrai-technologies.org/use/mining/start-mining/',note:'Добыча и выплата TRAI подтверждены на Android. HyperSearch 0.1.28 поддерживает встроенные окна CPU/GPU/HYBRID; без датчика CPU — до 50%, без таймера. WebGPU/HYBRID проверены пользователем, длительная стабильность ещё не подтверждена. Цена неизвестна.',feeNote:'Курс и ликвидность могут быть недоступны.'},
{id:'daler',coin:'daler',ticker:'DLR',name:'Daler / Ting',algo:'Ting SHA-256',browserStatus:'offline',native:'https://github.com/gacanga/crypto-connection-miner/releases',coinOnly:true,note:'Production 15d6549c; 100 DLR, 60 с, максимум 210 млн. Пул 4073, PPLNS 1%, минимум 100 DLR. В 0.1.28 DLR SMOOTH для RTX 3060: регулировка CUDA между пакетами, 30–75% нагрузки, соединение с пулом не закрывается при обычной регулировке, аварийный СТОП 82 °C. В 0.1.25 пользователь подтвердил 3127,35 MH/s и принятые shares; выплаты и длительная стабильность не подтверждены.',feeNote:'Пул 1%; указывайте фактическую комиссию.'},
{id:'bound',coin:'bound',ticker:'BOUND',name:'BOUND',algo:'BoundHash',browserStatus:'offline',native:'https://github.com/Sonic-Bound/Bound/releases',coinOnly:true,note:'Mainnet, 50 BOUND, 600 с. CPU/SOLO через ноду; сторонний пул обнаружен. Встроенный запуск не реализован.',feeNote:'Сторонний пул: 1%, минимум 10 BOUND; для SOLO комиссия зависит от режима.'},
{id:'quinvium',coin:'quinvium',ticker:'QU',name:'Quinvium',algo:'Ethash',browserStatus:'offline',native:'https://quinvium.com/download/',coinOnly:true,note:'Mainnet 52401, 4 QU / 15 с, максимум 64 млн. Официальный HTTPS-пул, PPLNS 1%; Claim в обозревателе. В Windows 0.1.32 добавлен майнер v2.16.3, интенсивность 30–90%, начальная 80%, свыше 80% только RTX 3060. Публичный адрес владельца уже заполнен; проверь или замени его. При 80% владелец подтвердил 11,77 MH/s, 113,3 Вт, 62,8 °C, 3 shares без отклонений; 90% и выплаты не проверены. Курс не подтверждён.',feeNote:'Пул 1%; дополнительные расходы газа по контракту. В коде v2.16.3 автовыплата от 0,1 QU, проверка каждые 5 мин; настройки живого сервера не подтверждены.'},
{id:'monzero',coin:'monzero',ticker:'XMZ',name:'Monzero',algo:'RandomX (rx/0)',browserStatus:'offline',native:'https://monzero.org/mining/',coinOnly:true,note:'Независимая экспериментальная сеть; 120 с. XMRig CPU, Pool/SOLO pool. Встроенный запуск не реализован.',feeNote:'Официальный пул 1%, минимум 1 XMZ.'},
{id:'quip',coin:'quip',ticker:'QP',name:'Quip Network (Testnet)',algo:'PoUW / Ising',browserStatus:'offline',native:'/quip.html',coinOnly:true,note:'Aglais testnet, кампания QP: 0,5 за участие в qblock, +20 за победу. Не ликвидный QUIP. Официальный внешний Node Manager v0.4.2: Docker/WSL2, CPU/CUDA. Настройка адреса и ноды в HyperSearch 0.1.32.',feeNote:'Курс конвертации QP и доля кампании неизвестны; не считать как EUR.'}
];
const guides={
 'quip':{wallet:'https://account.quip.network/points',pool:'https://account.quip.network/points',color:'mint',symbol:'QP'},
 'quantus-pool':{wallet:'https://www.quantus.com/wallet',pool:'https://quantusminer.com/',color:'violet',symbol:'Q'},
 'minequantus':{wallet:'https://www.quantus.com/wallet',pool:'https://minequantus.com/',color:'blue',symbol:'Q'},
 'cryptix':{wallet:'https://www.cryptix-network.org/use-cryptix-cpay',pool:'https://pool.cryptix-network.org/miner',color:'mint',symbol:'C'},
 'tenrai':{wallet:'https://wallet.tenrai-technologies.org/',pool:'https://pool.tenrai-technologies.org/',color:'orange',symbol:'T'},
 'daler':{wallet:'https://wallet.ting-project.com/',pool:'https://crypto-connection.net/coin/daler',color:'mint',symbol:'D'},
 'bound':{wallet:'https://github.com/Sonic-Bound/Bound/releases',pool:'https://explorer.bound.sarl/',color:'blue',symbol:'B'},
 'quinvium':{wallet:'https://quinvium.com/wallets/',pool:'https://explorer.quinvium.com/pools',color:'mint',symbol:'QU'},
 'monzero':{wallet:'https://monzero.org/',pool:'https://pool.monzero.org/',color:'violet',symbol:'M'}
};
// Owner-supplied public receiving addresses; visible and editable before every launch.
let personalWallets={};
const defaultWallets={quinvium:'0x8877FF0784883340B3D126c10fF175BDa947c1DC',daler:'94dcf83df30c716d483b4fde6473a1e9dcbcafd1bd6bbf6797302b852df98589',quantus:'qzkGSm6uiaVEKsDoncNdSMk2i1GCHmHAmLSKR2Ubv65k1YUYQ',cryptix:'cryptix:qq9dhzunkanvg3c6f98x0e2c76xs9z40u3qunk3kuy5knld4ktyjgj3nax9z8',tenrai:'trai1qyq44gxlpp0wv2wehu3ld83j8r68l97anqj9n9w69pdeq8zcm06m2q6v6s0n0nc0dstq5kqv0k'};
const $=id=>document.getElementById(id);
const readStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))||fallback}catch{return fallback}};
const store=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}};
let profiles=readStore('hypersearch-multi-profiles-v1',{}),prefs=readStore('hypersearch-multi-prefs-v1',{}),market={},marketStatus={},busy=false;
const fmt=(n,d=4)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d,minimumFractionDigits:2})+' €':'—';
const number=(id,min,max)=>{const s=$(id).value.trim(),v=Number(s);return s!==''&&Number.isFinite(v)&&v>=min&&v<=max?v:null};
const selected=()=>miners.find(m=>m.id===$('selected').value)||miners[0];
const profileKey=()=>JSON.stringify([$('hardware').value,$('custom').value.trim()]);
const mode=()=>$('mode').value;
const measurementKey=(id,m)=>id+':'+m;
function readMeasurement(){const rate=number('rate',0,1e15),unit=Number($('unit').value);return {rate,unit,hash:rate===null?null:rate*unit,watts:number('watts',0,20000),fee:number('fee',0,100),manual:number('manual',0,1e8),purchase:number('purchase',0,1e8)}}
function applyMeasurement(m={}){for(const id of ['rate','watts','fee','manual','purchase'])$(id).value=m[id]??'';$('unit').value=String(m.unit||1000000);render()}
function fresh(q){const age=(Date.now()-Date.parse(q?.observed))/1000;return Number.isFinite(age)&&age>=-60&&age<=(q?.maxAgeSeconds||0)}
// Per-coin formula, NOT interchangeable hash rates; whole-device watts and user-selected fees.
function calculate(m,measurement,allowManual=false){
 const h=number('hours',1,24),tariff=number('tariff',0,10),q=market[m.coin];
 const cost=h!==null&&tariff!==null&&measurement.watts!==null?measurement.watts*h/1000*tariff:null;
 let gross=null,source='Недостаточно свежих данных сети/курса или замера';
 let coinAmount=null;
 if(m.coinOnly){if(fresh(q)&&h!==null&&measurement.hash!==null&&measurement.hash<=q.networkHashrate&&q.networkHashrate>0&&Number.isFinite(q.coinsPerDay)&&q.coinsPerDay>0){coinAmount=q.coinsPerDay*measurement.hash/(q.networkHashrate+measurement.hash)*h/24;source=q.source+' · '+new Date(q.observed).toLocaleString('ru-RU');}return {gross:null,cost,net:null,source:source+' · Цена EUR не подтверждена',coinAmount};}
 if(allowManual&&measurement.manual!==null&&h!==null){gross=measurement.manual*h/24;source='Ручной сценарий (не текущий рейтинг)'}
 else if(fresh(q)&&h!==null&&measurement.hash!==null&&measurement.hash>=0&&measurement.hash<=q.networkHashrate){
 const total=q.networkRevenueEur??q.coinsPerDay*q.priceEur;
 if(Number.isFinite(total)&&total>0&&q.networkHashrate>0){gross=total*measurement.hash/(q.networkHashrate+measurement.hash)*h/24;source=q.source+' · '+new Date(q.observed).toLocaleString('ru-RU')}
 }
 const net=gross!==null&&cost!==null&&measurement.fee!==null?gross*(1-measurement.fee/100)-cost:null;
 return {gross,cost,net,source};
}
function loadMeasurement(){applyMeasurement(profiles[profileKey()]?.[measurementKey(selected().id,mode())]||{});$('permission').checked=false;$('payoutWallet').value=personalWallets[({quantus:'QTC',cryptix:'CPAY',tenrai:'TRAI',quinvium:'QU',daler:'DLR'})[selected().coin]]||'';render()}
function savePrefs(){return store('hypersearch-multi-prefs-v1',{hardware:$('hardware').value,custom:$('custom').value,tariff:$('tariff').value,hours:$('hours').value,selected:selected().id,mode:mode()})}
function render(){
 const m=selected(),x=readMeasurement(),c=calculate(m,x,true);
 $('gross').textContent=m.coinOnly?(Number.isFinite(c.coinAmount)?c.coinAmount.toLocaleString('ru-RU',{maximumFractionDigits:8})+' '+m.ticker:'—'):fmt(c.gross);$('manual').disabled=!!m.coinOnly;$('cost').textContent=fmt(c.cost);$('net').textContent=fmt(c.net);$('month').textContent=fmt(c.net===null?null:c.net*30,2);
 $('net').style.color=c.net===null?'':c.net>=0?'#73e8b3':'#ff9baf';
 $('calculationStatus').textContent=c.source+(c.net===null?' · Для чистого дохода нужны тариф, Вт и комиссии.':'');
 $('roi').textContent=x.purchase!==null&&x.purchase>0?(c.net>0?'Окупаемость при неизменных условиях: '+Math.ceil(x.purchase/c.net)+' дней.':'Окупаемость не подтверждена.'):'';
 $('profileHint').textContent=$('hardware').value+' / '+mode()+' · '+m.algo+' · '+m.feeNote;
 $('launchInfo').textContent=m.name+' · '+m.ticker+' · '+m.note;$('nativeDocs').textContent=(m.id==='quantus-pool'||m.id==='cryptix'||m.id==='daler'||m.id==='quinvium')?'↓ Скачать HyperSearch для Windows':'Официальный нативный клиент ↗';
 $('walletHelp').href=guides[m.id].wallet;$('poolHelp').href=guides[m.id].pool;
 $('launchBrowser').disabled=m.browserStatus==='offline'||!$('permission').checked||!walletOK(m,$('payoutWallet').value.trim());$('launchBrowser').textContent=m.browserStatus==='offline'?'Майнер недоступен':m.browserStatus==='unverified'?'Открыть внешний сайт (не проверен) ↗':'Открыть браузерный майнер ↗';
 const records=profiles[profileKey()]||{};
 const ranked=miners.map(v=>{const z=records[measurementKey(v.id,mode())];return {m:v,c:z&&v.id!=='minequantus'&&(mode()!=='browser'||!v.browserStatus)?calculate(v,z,false):null}}).sort((a,b)=>(b.c?.net??-Infinity)-(a.c?.net??-Infinity));
 const good=ranked.filter(r=>Number.isFinite(r.c?.net));const best=good[0];
 $('winner').textContent=best?best.m.name:'—';$('bestProfit').textContent=fmt(best?.c?.net);
 $('winnerNote').textContent=best?(good.length===1?'Только один вариант с данными':best.c.net>0?'Лучший из '+good.length+' проверяемых':'Даже лучший убыточен'):'Нет сопоставимых данных';
 const grid=$('minerCards');grid.replaceChildren();
 for(const r of ranked){const v=r.m,a=document.createElement('article');a.className='coin-card '+guides[v.id].color+(v.id===m.id?' chosen':'');
  const chip=document.createElement('div');chip.className='coin';const emblem=document.createElement('span');emblem.className='coin-emblem';emblem.textContent=guides[v.id].symbol;const ticker=document.createElement('span');ticker.textContent=v.ticker+' / '+v.algo;chip.append(emblem,ticker);
  const h=document.createElement('h3');h.textContent=v.name;
  const note=document.createElement('p');note.textContent=v.note;
  const money=document.createElement('p');money.className=Number.isFinite(r.c?.net)?(r.c.net>=0?'good':'muted'):'muted';money.textContent=Number.isFinite(r.c?.net)?'Чистыми: '+fmt(r.c.net)+' / сутки':'Чистая прибыль: неизвестна';
  const stamp=document.createElement('small');const quote=market[v.coin];stamp.textContent=fresh(quote)?quote.source+' · '+new Date(quote.observed).toLocaleString('ru-RU'):(marketStatus[v.coin]?.reason||'Нет свежих рыночных данных');
  if(fresh(quote)&&Number.isFinite(quote.priceEur)){const price=document.createElement('p');price.className='coin-quote';price.textContent='Курс: '+quote.priceEur.toLocaleString('ru-RU',{maximumFractionDigits:9})+' € / '+v.ticker+(Number.isFinite(quote.volumeEur)?' · оборот 24ч '+fmt(quote.volumeEur,2):'');if(Number.isFinite(quote.volumeEur)&&quote.volumeEur<10000)price.textContent+=' · низкая ликвидность';a.append(price)}
  const b=document.createElement('button');b.textContent=v.id===m.id?'Выбран':'Выбрать';b.disabled=v.id===m.id;b.onclick=()=>{$('selected').value=v.id;loadMeasurement();savePrefs();$('calculator').scrollIntoView({block:'start'})};
  a.prepend(chip,h,note,money,stamp);a.append(document.createElement('br'),b);grid.append(a);
 }
}
function walletOK(m,w){if(m.coin==='quip')return false;if(m.coin==='quinvium')return /^0x[0-9a-f]{40}$/i.test(w)&&!/^0x0{40}$/i.test(w);if(m.coin==='daler')return /^[0-9a-f]{64}$/i.test(w);if(m.coinOnly)return false;if(m.coin==='quantus')return /^qz[1-9A-HJ-NP-Za-km-z]{35,70}$/.test(w);if(m.coin==='cryptix')return /^cryptix:[a-z0-9]{20,150}$/i.test(w);return /^trai1[ac-hj-np-z02-9]{20,170}$/.test(w)}
async function refreshMarket(){if(busy)return;busy=true;$('refreshMarket').disabled=true;$('marketStatus').textContent='Проверяем рынок…';try{const r=await fetch('/api/mining-market',{credentials:'same-origin'});if(!r.ok)throw Error('HTTP '+r.status);const d=await r.json();market=d.coins||{};marketStatus=d.status||{};$('marketStatus').textContent='Обновлено '+new Date(d.observed).toLocaleTimeString('ru-RU')+' · '+Object.values(market).filter(fresh).length+'/6 сетей с данными'}catch{market={};marketStatus={};$('marketStatus').textContent='Рыночные API недоступны'}finally{busy=false;$('refreshMarket').disabled=false;render()}}
for(const m of miners){const o=document.createElement('option');o.value=m.id;o.textContent=m.name+' ('+m.ticker+')';$('selected').append(o)}
for(const id of ['hardware','custom','tariff','hours','selected','mode'])if(prefs[id]!==undefined)$(id).value=prefs[id];
const requestedMiner=new URLSearchParams(location.search).get('miner');
if(miners.some(m=>m.id===requestedMiner))$('selected').value=requestedMiner;
if(!$('selected').value)$('selected').value=miners[0].id;
$('capability').textContent=typeof navigator.gpu!=='undefined'?'WebGPU / CPU':typeof WebAssembly!=='undefined'?'WASM / CPU':'Не определено';$('capDetail').textContent='Потоков по браузеру: '+(navigator.hardwareConcurrency||'—')+' · фактическую совместимость проверяет внешний майнер';
for(const id of ['hardware','custom','selected','mode'])$(id).addEventListener('change',()=>{loadMeasurement();savePrefs()});
$('copyPayout').onclick=async()=>{const w=$('payoutWallet').value.trim();if(!walletOK(selected(),w)){$('launchMessage').textContent='Адрес не указан или неверный формат.';return}try{await navigator.clipboard.writeText(w);$('launchMessage').textContent='Адрес скопирован.'}catch{$('payoutWallet').select();$('launchMessage').textContent='Скопируй выделенный адрес вручную.'}};
$('payoutWallet').addEventListener('input',()=>{$('permission').checked=false;render()});
for(const id of ['tariff','hours','rate','unit','watts','fee','manual','purchase','permission'])$(id).addEventListener('input',render);
$('saveProfile').onclick=()=>{$('calculationStatus').textContent=savePrefs()?'Настройки профиля сохранены в браузере.':'Локальное сохранение недоступно.'};
$('saveMeasurement').onclick=()=>{const x=readMeasurement();if(x.hash===null||x.watts===null||x.fee===null){$('calculationStatus').textContent='Заполни хешрейт, мощность всей системы и комиссии.';return}const k=profileKey();profiles[k]??={};profiles[k][measurementKey(selected().id,mode())]=x;const ok=store('hypersearch-multi-profiles-v1',profiles);savePrefs();render();if(!ok)$('calculationStatus').textContent+=' · Замер хранится только до закрытия страницы.'};
$('example').onclick=()=>{$('hardware').value='RTX 3060 12 GB';$('custom').value='';$('selected').value='quantus-pool';$('mode').value='native';loadMeasurement();$('rate').value=110.9;$('unit').value='1000000';$('watts').value='';render();$('calculationStatus').textContent='Исторический замер RTX 3060 29.11.2026: 110,9 MH/s, GPU около 100 Вт. Введи потребление всего ПК, тариф и комиссии.'};
$('refreshMarket').onclick=refreshMarket;
$('launchBrowser').onclick=()=>{const m=selected(),w=$('payoutWallet').value.trim();if(m.browserStatus==='offline'||!$('permission').checked||!walletOK(m,w))return;window.open(m.browser,'_blank','noopener,noreferrer');if(!navigator.clipboard){$('launchMessage').textContent='Скопируй адрес вручную.';return}navigator.clipboard.writeText(w).then(()=>{$('launchMessage').textContent='Адрес скопирован. Вставь и проверь его в открытом майнере.'}).catch(()=>{$('launchMessage').textContent='Скопируй адрес вручную.'});};
$('nativeDocs').onclick=()=>{const m=selected();if(m.id==='quantus-pool'||m.id==='cryptix'||m.id==='daler'||m.id==='quinvium')location.href='/api/download-windows';else window.open(m.native,'_blank','noopener,noreferrer')};
$('checkDevice').onclick=async()=>{
 const b=$('checkDevice'),out=$('deviceCheck');b.disabled=true;out.textContent='Проверяем поддержку графики…';
 try{
 let gpu=false; if(navigator.gpu){const adapter=await navigator.gpu.requestAdapter();gpu=!!adapter}
 out.textContent=(gpu?'WebGPU: адаптер найден. ': 'WebGPU: адаптер не обнаружен, попробуй CPU. ')+(typeof WebAssembly!=='undefined'?'WASM доступен. ':'WASM недоступен. ')+ 'Логические потоки: '+(navigator.hardwareConcurrency||'неизвестно')+'. Это не тест хешрейта.';
 $('capability').textContent=gpu?'WebGPU + CPU':typeof WebAssembly!=='undefined'?'WASM / CPU':'Не определено';
 }catch{out.textContent='Проверка WebGPU не удалась. Попробуй CPU в актуальном браузере.'}finally{b.disabled=false}
};
loadMeasurement();refreshMarket();setInterval(()=>{if(!document.hidden)refreshMarket()},120000);
fetch('/api/account/me').then(r=>r.ok?r.json():null).then(a=>{if(!a)return;personalWallets=a.settings||{};if(!$('payoutWallet').value){$('payoutWallet').value=personalWallets[({quantus:'QTC',cryptix:'CPAY',tenrai:'TRAI',quinvium:'QU',daler:'DLR'})[selected().coin]]||'';$('permission').checked=false;render();}}).catch(()=>{});
