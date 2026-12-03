export const networks={solana:'solana',bsc:'bsc',ethereum:'eth',base:'base',arbitrum:'arbitrum',polygon:'polygon_pos'};
const root='https://api.geckoterminal.com/api/v2';
const include='include=base_token,quote_token,network';
const intervals={'1m':['minute',1],'5m':['minute',5],'15m':['minute',15],'1h':['hour',1],'4h':['hour',4],'1d':['day',1]};
export const number=value=>value==null||value===''||!Number.isFinite(Number(value))?null:Number(value);
export const address=(chain,value)=>typeof value==='string'&&(chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value):/^0x[0-9a-f]{40}$/i.test(value));
export const key=(chain,value)=>chain==='solana'?value:value.toLowerCase();
export function marketUrl(mode,chain,query=''){
  if(mode==='search')return root+'/search/pools?'+new URLSearchParams({query,...(chain==='all'?{}:{network:networks[chain]}),include:'base_token,quote_token,network'});
  const net=chain==='all'?'':'/'+networks[chain];
  return root+'/networks'+net+'/'+(mode==='new'?'new_pools':'trending_pools')+'?'+include;
}
export const poolUrl=(chain,token)=>root+'/networks/'+networks[chain]+'/tokens/'+encodeURIComponent(token)+'/pools?'+include;
export const poolDetailsUrl=(chain,pool)=>root+'/networks/'+networks[chain]+'/pools/'+encodeURIComponent(pool)+'?'+include;
export const tokenImagesUrl=(chain,tokens)=>root+'/networks/'+networks[chain]+'/tokens/multi/'+tokens.map(encodeURIComponent).join(',');
export function tokenImages(data,chain,tokens){
  const expected=new Set(tokens.map(token=>key(chain,token)));
  return (Array.isArray(data.data)?data.data:[]).flatMap(({attributes:a={}})=>{
    if(!address(chain,a.address)||!expected.has(key(chain,a.address))||typeof a.image_url!=='string')return [];
    return [{address:a.address,icon:a.image_url}];
  });
}
export const tradeUrl=(chain,pair)=>root+'/networks/'+networks[chain]+'/pools/'+encodeURIComponent(pair)+'/trades';
export function chartUrl(chain,pair,token,tf){
  const [unit,aggregate]=intervals[tf];
  return root+'/networks/'+networks[chain]+'/pools/'+encodeURIComponent(pair)+'/ohlcv/'+unit+'?'+new URLSearchParams({aggregate,limit:100,currency:'usd',token});
}
export const validInterval=tf=>Object.hasOwn(intervals,tf);
export function pairs(data,chain='all'){
  const included=new Map((data.included||[]).map(item=>[item.id,item.attributes||{}]));
  const rows=[];
  for(const p of Array.isArray(data.data)?data.data:data.data?[data.data]:[]){
    const r=p.relationships||{},a=p.attributes||{};
    const network=r.network?.data?.id||Object.values(networks).find(id=>p.id?.startsWith(id+'_'));
    const c=Object.keys(networks).find(k=>networks[k]===network);
    if(!c||(chain!=='all'&&c!==chain))continue;
    const token=id=>included.get(id)||{address:id?.slice(network.length+1)};
    const base=token(r.base_token?.data?.id),quote=token(r.quote_token?.data?.id);
    if(!address(c,a.address)||!address(c,base.address))continue;
    const names=String(a.name||'').split(' / ');
    const changes=Object.fromEntries(['m5','h1','h6','h24'].map(k=>[k,number(a.price_change_percentage?.[k])]));
    rows.push({chain:c,dex:String(r.dex?.data?.id||'').slice(0,65),pair:a.address,address:base.address,quoteAddress:quote.address,
      symbol:String(base.symbol||names[0]||'').slice(0,65),name:String(base.name||names[0]||'').slice(0,160),
      quote:String(quote.symbol||names[1]||'').slice(0,30),icon:base.image_url||null,
      changes,change:changes.h24,price:number(a.base_token_price_usd),volume:number(a.volume_usd?.h24),
      liquidity:number(a.reserve_in_usd),created:number(Date.parse(a.pool_created_at)),fdv:number(a.fdv_usd),
      marketCap:number(a.market_cap_usd),buys:number(a.transactions?.h24?.buys),sells:number(a.transactions?.h24?.sells)});
  }
  return rows;
}
export function resolvePool(data,chain,token){
  const id=key(chain,token),match=value=>address(chain,value)&&key(chain,value)===id;
  return pairs(data,chain).filter(p=>match(p.address)||match(p.quoteAddress)).sort((a,b)=>(b.liquidity??0)-(a.liquidity??0))[0]?.pair;
}
export function candles(data){
  return (data.data?.attributes?.ohlcv_list||[]).filter(Array.isArray).map(row=>row.slice(0,6).map(number))
    .filter(v=>v.length===6&&v.every(Number.isFinite)&&v[0]>0&&v[1]>0&&v[2]>=Math.max(v[1],v[4])&&v[3]>0&&v[3]<=Math.min(v[1],v[4])&&v[5]>=0)
    .sort((a,b)=>a[0]-b[0]);
}
export function tradeCandles(data,chain,token,tf){
  const [unit,aggregate]=intervals[tf];
  const step={minute:60,hour:3600,day:86400}[unit]*aggregate;
  const matching=value=>address(chain,value)&&key(chain,value)===key(chain,token);
  const trades=(data.data||[]).flatMap(({attributes:r={}})=>{
    const from=matching(r.from_token_address),to=matching(r.to_token_address);
    if(from===to||r.is_anomalous===true)return [];
    const time=Date.parse(r.block_timestamp)/1000, price=number(from?r.price_from_in_usd:r.price_to_in_usd);
    const volume=number(r.volume_in_usd);
    return time>0&&price>0&&Number.isFinite(volume)&&volume>=0?[{time,price,volume}]:[];
  }).sort((a,b)=>a.time-b.time);
  const buckets=new Map();
  for(const {time,price,volume} of trades){
    const at=Math.floor(time/step)*step,current=buckets.get(at);
    if(current){current[2]=Math.max(current[2],price);current[3]=Math.min(current[3],price);current[4]=price;current[5]+=volume}
    else buckets.set(at,[at,price,price,price,price,volume]);
  }
  return [...buckets.values()];
}
