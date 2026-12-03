export const access = 'public';
export const methods = ['GET'];
const cache = new Map(), pending = new Map();
const networks = new Set(['solana','bsc','ethereum','base','arbitrum','polygon']);
const geckoNetworks = {solana:'solana',bsc:'bsc',ethereum:'eth',base:'base',arbitrum:'arbitrum',polygon:'polygon_pos'};
const explorers = {solana:'https://solscan.io/tx/',bsc:'https://bscscan.com/tx/',ethereum:'https://etherscan.io/tx/',base:'https://basescan.org/tx/',arbitrum:'https://arbiscan.io/tx/',polygon:'https://polygonscan.com/tx/'};
const symbols = new Set(['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT']);
const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
const address = (chain,value) => typeof value === 'string' && (chain === 'solana' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ : /^0x[0-9a-f]{40}$/i).test(value);
const key = (chain,value) => chain === 'solana' ? value : value.toLowerCase();

async function get(url,ttl) {
  const cached = cache.get(url);
  if(cached && Date.now()-cached.at < ttl) return cached.value;
  if(pending.has(url)) return pending.get(url);
  if(pending.size >= 12) throw Error('Busy');
  const job = (async()=>{
    const r = await fetch(url,{headers:{accept:'application/json'},signal:AbortSignal.timeout(6000),redirect:'error'});
    if(!r.ok) throw Error('Upstream '+r.status);
    const value = await r.json();
    if(cache.size >= 160) cache.delete(cache.keys().next().value);
    cache.set(url,{value,at:Date.now()});
    return value;
  })();
  pending.set(url,job);
  try { return await job; } finally { pending.delete(url); }
}

async function funding() {
  const markets = [
    {name:'Binance',url:'https://fapi.binance.com/fapi/v1/premiumIndex',rows:d=>d,rate:r=>r.lastFundingRate},
    {name:'Bybit',url:'https://api.bybit.com/v5/market/tickers?category=linear',rows:d=>d.retCode===0?d.result?.list:null,rate:r=>r.fundingRate}
  ];
  const results = await Promise.allSettled(markets.map(async market=>{
    const rows = market.rows(await get(market.url,45000));
    if(!Array.isArray(rows)) throw Error('Invalid source');
    return rows.filter(r=>symbols.has(r.symbol)).map(r=>({
      exchange:market.name,symbol:r.symbol,rate:number(market.rate(r)),
      next:number(r.nextFundingTime),intervalHours:number(r.fundingIntervalHour)
    })).filter(r=>r.rate!==null);
  }));
  const rows = results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  return {rows,unavailable:markets.filter((_,i)=>results[i].status==='rejected'||!results[i].value.length).map(m=>m.name)};
}

async function listings(locale) {
  const d = await get('https://api.bybit.com/v5/announcements/index?type=new_crypto&limit=12&locale='+locale,180000);
  if(d.retCode!==0||!Array.isArray(d.result?.list)) throw Error('Invalid announcement feed');
  const rows=[];
  for(const item of d.result.list){
    if(item.type?.key!=='new_crypto'||typeof item.title!=='string') continue;
    let url;
    try { url = new URL(item.url); } catch { continue; }
    if(url.origin!=='https://announcements.bybit.com'||!url.pathname.includes('/article/')) continue;
    rows.push({title:item.title.slice(0,240),url:url.href,published:number(item.publishTime)??number(item.dateTimestamp)});
  }
  return {rows:rows.sort((a,b)=>(b.published??0)-(a.published??0)),source:'Bybit'};
}

async function spreads(chain,token) {
  const rows = await get('https://api.dexscreener.com/token-pairs/v1/'+chain+'/'+encodeURIComponent(token),45000);
  if(!Array.isArray(rows)) throw Error('Invalid pair feed');
  const pools=new Map();
  for(const r of rows){
    if(r.chainId!==chain||!address(chain,r.pairAddress)||!address(chain,r.baseToken?.address)||!address(chain,r.quoteToken?.address)) continue;
    if(key(chain,r.baseToken.address)!==key(chain,token)) continue;
    const price=number(r.priceUsd),liquidity=number(r.liquidity?.usd);
    if(!(price>0)||!(liquidity>=10000)) continue;
    pools.set(key(chain,r.pairAddress),{pair:r.pairAddress,price,liquidity,dex:String(r.dexId||'').slice(0,65),quote:String(r.quoteToken.symbol||'').slice(0,20)});
  }
  const ranked=[...pools.values()].sort((a,b)=>a.price-b.price);
  const low=ranked[0],high=ranked.at(-1),delta=ranked.length>1?(high.price/low.price-1)*100:null;
  const deepest=ranked.reduce((best,p)=>!best||p.liquidity>best.liquidity?p:best,null);
  return {pools:ranked.length,low,high,deepest,delta:Number.isFinite(delta)?delta:null,source:'DEX Screener'};
}

async function trades(chain,token,pair,wide) {
  if(wide) pair=(await spreads(chain,token)).deepest?.pair;
  if(!pair) return {rows:[],source:'GeckoTerminal'};
  const d=await get('https://api.geckoterminal.com/api/v2/networks/'+geckoNetworks[chain]+'/pools/'+encodeURIComponent(pair)+'/trades',30000);
  if(!Array.isArray(d.data)) throw Error('Invalid trade feed');
  const rows=[];
  for(const item of d.data){
    const r=item.attributes||{};
    const spend=address(chain,r.from_token_address)&&key(chain,r.from_token_address)===token;
    const receive=address(chain,r.to_token_address)&&key(chain,r.to_token_address)===token;
    if(spend===receive) continue;
    const time=Date.parse(r.block_timestamp), volume=number(r.volume_in_usd), price=number(spend?r.price_from_in_usd:r.price_to_in_usd);
    const hash=r.tx_hash, validHash=typeof hash==='string'&&(chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{64,100}$/:/^0x[0-9a-f]{64}$/i).test(hash);
    if(!Number.isFinite(time)||!validHash||!Number.isFinite(volume)||volume<0) continue;
    rows.push({time,volume,price,side:spend?'sell':'buy',url:explorers[chain]+hash});
  }
  return {rows:rows.sort((a,b)=>b.time-a.time).slice(0,30),pair,source:'GeckoTerminal'};
}

export default async function handler(req,res) {
  const {mode,chain,token}=req.query;
  try {
    let data;
    if(mode==='funding') data=await funding();
    else if(mode==='listings') data=await listings(req.query.lang==='ru'?'ru-RU':'en-US');
    else if(mode==='spreads'&&networks.has(chain)&&address(chain,token)) data=await spreads(chain,key(chain,token));
    else if(mode==='trades'&&networks.has(chain)&&address(chain,token)&&address(chain,req.query.pair)) data=await trades(chain,key(chain,token),req.query.pair,req.query.wide==='1');
    else return res.status(400).json({error:'Invalid radar request'});
    res.set('Cache-Control',mode==='listings'?'public, max-age=120':'public, max-age=25');
    return res.json(data);
  } catch {
    return res.status(503).json({error:'Radar source unavailable'});
  }
}
