import {address,key,number,poolUrl,tradeUrl,parseSpreads,parseTrades} from '../public/radar-data.mjs';
export const access = 'public';
export const methods = ['GET'];
const cache = new Map(), pending = new Map();
const networks = new Set(['solana','bsc','ethereum','base','arbitrum','polygon']);
const symbols = new Set(['BTCUSDT','ETHUSDT','SOLUSDT','BNBUSDT','XRPUSDT','DOGEUSDT','ADAUSDT','AVAXUSDT']);

async function get(url,ttl,body) {
  const cached = cache.get(url);
  if(cached && Date.now()-cached.at < ttl) return cached.value;
  if(pending.has(url)) return pending.get(url);
  if(pending.size >= 12) throw Error('Busy');
  const job = (async()=>{
    const request=body?{method:'POST',body:JSON.stringify(body),headers:{accept:'application/json','content-type':'application/json'}}:{headers:{accept:'application/json'}};
    const r = await fetch(url,{...request,signal:AbortSignal.timeout(6000),redirect:'error'});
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
    {name:'Binance',load:async()=>(await get('https://fapi.binance.com/fapi/v1/premiumIndex',45000)).map(r=>({symbol:r.symbol,rate:r.lastFundingRate,next:r.nextFundingTime}))},
    {name:'Bybit',load:async()=>{
      const d=await get('https://api.bybit.com/v5/market/tickers?category=linear',45000);
      if(d.retCode!==0)throw Error('Bybit unavailable');
      return d.result.list.map(r=>({symbol:r.symbol,rate:r.fundingRate,next:r.nextFundingTime,intervalHours:r.fundingIntervalHour}));
    }},
    {name:'Gate',load:async()=>(await get('https://api.gateio.ws/api/v4/futures/usdt/contracts',45000))
      .filter(r=>r.in_delisting!==true).map(r=>({symbol:r.name?.replace('_',''),rate:r.funding_rate,next:(number(r.funding_next_apply)||0)*1000,intervalHours:(number(r.funding_interval)||0)/3600}))},
    {name:'OKX',load:async()=>{
      const results=await Promise.allSettled(['BTC','ETH','SOL','XRP'].map(async base=>{
        const d=await get('https://openapi.okx.com/api/v5/public/funding-rate?instId='+base+'-USDT-SWAP',45000);
        const r=d.code==='0'&&d.data?.[0];
        if(!r)throw Error('OKX unavailable');
        const next=number(r.fundingTime), following=number(r.nextFundingTime);
        return {symbol:base+'USDT',rate:r.fundingRate,next,intervalHours:following>next&&next>0?(following-next)/3600000:null};
      }));
      return results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]);
    }},
    {name:'Hyperliquid',load:async()=>{
      const [meta,contexts]=await get('https://api.hyperliquid.xyz/info',45000,{type:'metaAndAssetCtxs'});
      return meta.universe.flatMap((asset,i)=>symbols.has(asset.name+'USDT')&&!asset.isDelisted?[{
        symbol:asset.name+'-PERP',rate:contexts[i]?.funding,intervalHours:1
      }]:[]);
    }}
  ];
  const results = await Promise.allSettled(markets.map(async market=>{
    const rows = await market.load();
    return rows.filter(r=>symbols.has(r.symbol)||market.name==='Hyperliquid').map(r=>({
      exchange:market.name,symbol:r.symbol,rate:number(r.rate),
      next:number(r.next),intervalHours:number(r.intervalHours)
    })).filter(r=>r.rate!==null);
  }));
  const rows = results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
  return {rows,unavailable:markets.filter((_,i)=>results[i].status==='rejected'||!results[i].value.length).map(m=>m.name)};
}

async function bybitListings(locale) {
  const d = await get('https://api.bybit.com/v5/announcements/index?type=new_crypto&limit=12&locale='+locale,180000);
  if(d.retCode!==0||!Array.isArray(d.result?.list)) throw Error('Invalid announcement feed');
  const rows=[];
  for(const item of d.result.list){
    if(item.type?.key!=='new_crypto'||typeof item.title!=='string') continue;
    let url;
    try { url = new URL(item.url); } catch { continue; }
    if(url.origin!=='https://announcements.bybit.com'||!url.pathname.includes('/article/')) continue;
    rows.push({exchange:'Bybit',title:item.title.slice(0,240),url:url.href,published:number(item.publishTime)??number(item.dateTimestamp)});
  }
  return rows;
}

async function okxListings() {
  const d=await get('https://openapi.okx.com/api/v5/support/announcements?annType=announcements-new-listings',180000);
  if(d.code!=='0'||!Array.isArray(d.data?.[0]?.details))throw Error('OKX unavailable');
  return d.data[0].details.flatMap(item=>{
    if(item.annType!=='announcements-new-listings'||typeof item.title!=='string')return [];
    let url;
    try {url=new URL(item.url)} catch {return []}
    if(url.origin!=='https://www.okx.com'||!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?help\//i.test(url.pathname))return [];
    return [{exchange:'OKX',title:item.title.slice(0,240),url:url.href,published:number(item.pTime)??number(item.businessPTime)}];
  }).slice(0,12);
}

async function listings(locale) {
  const sources=['Bybit','OKX'];
  const results=await Promise.allSettled([bybitListings(locale),okxListings()]);
  const rows=results.flatMap(r=>r.status==='fulfilled'?r.value:[]).sort((a,b)=>(b.published??0)-(a.published??0));
  return {rows,unavailable:sources.filter((_,i)=>results[i].status==='rejected'||!results[i].value.length)};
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
