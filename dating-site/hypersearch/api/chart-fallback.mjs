import {address,key,number} from '../public/gecko-data.mjs';
const origin='https://api.dexpaprika.com';
const matches=(chain,a,b)=>address(chain,a)&&key(chain,a)===key(chain,b);
const network=(chain)=>origin+'/networks/'+chain;

export async function resolveBackupPool(request,chain,token){
  const query=new URLSearchParams({token_address:token,limit:8,order_by:'liquidity_usd',sort:'desc'});
  const data=await request(network(chain)+'/pools/search?'+query,180000,2800);
  return (data.results||[]).find(p=>p.chain===chain&&address(chain,p.id)&&p.tokens?.some(t=>matches(chain,t.id,token)))?.id;
}
export async function searchBackupPools(request,chain,token){
  const query=new URLSearchParams({token_address:token,limit:8,order_by:'liquidity_usd',sort:'desc',detailed:'true'});
  const data=await request(network(chain)+'/pools/search?'+query,60000,2800);
  return (data.results||[]).flatMap(p=>{
    if(p.chain!==chain||!address(chain,p.id)||!Array.isArray(p.tokens))return [];
    const base=p.tokens.find(t=>matches(chain,t.id,token));
    if(!base)return [];
    const sameBase=matches(chain,p.base_token_id||p.tokens[0]?.id,token);
    const other=p.tokens.find(t=>address(chain,t.id)&&!matches(chain,t.id,token));
    const changes=sameBase?Object.fromEntries([['m5','5m'],['h1','1h'],['h6','6h'],['h24','24h']].map(([key,interval])=>[key,number(p['price_change_percentage_'+interval])])):{};
    return [{chain,pair:p.id,address:base.id,dex:String(p.dex_name||p.dex_id||'').slice(0,65),
      symbol:String(base.symbol||base.id.slice(0,6)).slice(0,50),name:String(base.name||base.symbol||base.id).slice(0,150),
      quote:String(other?.symbol||'').slice(0,25),liquidity:number(p.liquidity_usd),volume:number(p.volume_usd_24h),
      price:sameBase?number(p.price_usd):null,changes,change:changes.h24??null,created:number(Date.parse(p.created_at))}];
  });
}

export async function backupCandles(request,chain,pair,token,tf){
  const base=network(chain)+'/pools/'+encodeURIComponent(pair);
  const detail=await request(base,900000,2800);
  if(!matches(chain,detail.id,pair)||detail.chain!==chain)return [];
  const isBase=matches(chain,detail.base_token_id,token), isQuote=matches(chain,detail.quote_token_id,token);
  if(isBase===isQuote)return [];
  const data=await request(base+'/ohlcv?'+new URLSearchParams({start:'-23h',interval:'1h',limit:24,inversed:String(isQuote)}),120000,2800);
  if(!Array.isArray(data))return [];
  const rows=data.map(c=>[Date.parse(c.time_open)/1000,number(c.open),number(c.high),number(c.low),number(c.close),number(c.volume)])
    .filter(v=>v.every(Number.isFinite)&&v[0]>0&&v[1]>0&&v[2]>=Math.max(v[1],v[4])&&v[3]>0&&v[3]<=Math.min(v[1],v[4])&&v[5]>=0)
    .sort((a,b)=>a[0]-b[0]);
  const spacing={'4h':14400,'1d':86400}[tf];
  if(!spacing)return rows;
  const buckets=new Map();
  for(const [time,open,high,low,close,volume] of rows){
    const at=Math.floor(time/spacing)*spacing, old=buckets.get(at);
    if(old){old[2]=Math.max(old[2],high);old[3]=Math.min(old[3],low);old[4]=close;old[5]+=volume}
    else buckets.set(at,[at,open,high,low,close,volume]);
  }
  return [...buckets.values()];
}
