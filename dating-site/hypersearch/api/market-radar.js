import {address,key,number,poolUrl,tradeUrl,parseSpreads,parseTrades} from '../public/radar-data.mjs';
export const access = 'public';
export const methods = ['GET'];
const cache = new Map(), pending = new Map();
const networks = new Set(['solana','bsc','ethereum','base','arbitrum','polygon']);
const symbols = new Set(['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT']);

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

async function spreads(chain,token){return parseSpreads(chain,token,await get(poolUrl(chain,token),45000))}
async function trades(chain,token,pair,wide){
  if(wide) pair=(await spreads(chain,token)).deepest?.pair;
  if(!pair) return {rows:[],source:'GeckoTerminal'};
  return parseTrades(chain,token,pair,await get(tradeUrl(chain,pair),30000));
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
