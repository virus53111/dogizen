import {address,key,number} from '../public/gecko-data.mjs';
const origin='https://api.dexpaprika.com';
const matches=(chain,a,b)=>address(chain,a)&&key(chain,a)===key(chain,b);
const network=(chain)=>origin+'/networks/'+chain;

export async function resolveBackupPool(request,chain,token){
  const query=new URLSearchParams({token_address:token,limit:8,order_by:'liquidity_usd',sort:'desc'});
  const data=await request(network(chain)+'/pools/search?'+query,180000,2800);
  return (data.results||[]).find(p=>p.chain===chain&&address(chain,p.id)&&p.tokens?.some(t=>matches(chain,t.id,token)))?.id;
}

export async function backupCandles(request,chain,pair,token,tf){
  const base=network(chain)+'/pools/'+encodeURIComponent(pair);
  const detail=await request(base,900000,2800);
  if(!matches(chain,detail.id,pair)||detail.chain!==chain)return [];
  const isBase=matches(chain,detail.base_token_id,token), isQuote=matches(chain,detail.quote_token_id,token);
  if(isBase===isQuote)return [];
  const interval=tf==='1d'?'24h':'1h';
  const data=await request(base+'/ohlcv?'+new URLSearchParams({start:'-23h',interval,limit:24,inversed:String(isQuote)}),120000,2800);
  if(!Array.isArray(data))return [];
  const rows=data.map(c=>[Date.parse(c.time_open)/1000,number(c.open),number(c.high),number(c.low),number(c.close),number(c.volume)])
    .filter(v=>v.every(Number.isFinite)&&v[0]>0&&v[1]>0&&v[2]>=Math.max(v[1],v[4])&&v[3]>0&&v[3]<=Math.min(v[1],v[4])&&v[5]>=0)
    .sort((a,b)=>a[0]-b[0]);
  // The keyless provider serves hourly data, so build four-hour OHLCV from the hourly buckets.
  if(tf!=='4h')return rows;
  const buckets=new Map();
  for(const [time,open,high,low,close,volume] of rows){
    const at=Math.floor(time/14400)*14400, old=buckets.get(at);
    if(old){old[2]=Math.max(old[2],high);old[3]=Math.min(old[3],low);old[4]=close;old[5]+=volume}
    else buckets.set(at,[at,open,high,low,close,volume]);
  }
  return [...buckets.values()];
}
