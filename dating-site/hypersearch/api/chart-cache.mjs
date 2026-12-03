const freshFor=60000, keepFor=604800000;
const memory=new Map(), refreshing=new Map(), retryAt=new Map();
let trimAt=0, databaseRetryAt=0;
const time=()=>Date.now();

async function database(fn){
  if(!process.env.DATABASE_URL||databaseRetryAt>time())return;
  try {return await fn((await import('../db.js')).db)}
  catch {databaseRetryAt=time()+60000}
}
function remember(key,entry){
  memory.delete(key);
  if(memory.size>=240)memory.delete(memory.keys().next().value);
  memory.set(key,entry);
}
async function restore(key){
  return database(async db=>{
    const r=await db.query({text:'SELECT payload FROM public.hs_chart_cache WHERE chart_key=$1 AND observed_at > now() - interval \'7 days\'',values:[key],query_timeout:750});
    return r.rows[0]?.payload;
  });
}
async function persist(key,entry){
  await database(async db=>{
    await db.query({
      text:`INSERT INTO public.hs_chart_cache(chart_key,payload,observed_at) VALUES($1,$2::jsonb,to_timestamp($3/1000.0))
        ON CONFLICT(chart_key) DO UPDATE SET payload=excluded.payload,observed_at=excluded.observed_at
        WHERE hs_chart_cache.observed_at<=excluded.observed_at`,
      values:[key,JSON.stringify(entry),entry.observedAt],query_timeout:800
    });
    if(trimAt<=time()){
      trimAt=time()+3600000;
      await db.query({text:`DELETE FROM public.hs_chart_cache WHERE observed_at < now() - interval '7 days'
        OR chart_key IN (SELECT chart_key FROM public.hs_chart_cache ORDER BY observed_at DESC OFFSET 2000)`,query_timeout:800});
    }
  });
}
function merge(old,next){
  if(old?.pair!==next.pair||old?.tf!==next.tf)return next.candles;
  const rows=new Map(old.candles.map(row=>[row[0],row]));
  const lastOld=old.candles.at(-1)?.[0]??0;
  for(const row of next.candles){
    if(!rows.has(row[0])||!next.partial||old.partial||row[0]>=lastOld)rows.set(row[0],row);
  }
  return [...rows.values()].sort((a,b)=>a[0]-b[0]).slice(-160);
}
function refresh(key,tf,old,load){
  if(refreshing.has(key))return refreshing.get(key);
  if((retryAt.get(key)??0)>time()||refreshing.size>=14)return Promise.resolve({reason:'history_unavailable',candles:[]});
  const job=(async()=>{
    const result=await load().catch(()=>({reason:'history_unavailable',candles:[]}));
    if(!result.candles?.length||old?.tf===tf&&result.tf!==tf){
      if(retryAt.size>=400)retryAt.delete(retryAt.keys().next().value);
      retryAt.set(key,time()+45000);
      return result;
    }
    retryAt.delete(key);
    const entry={...result,candles:merge(old,result),observedAt:time()};
    remember(key,entry);
    await persist(key,entry);
    return entry;
  })().finally(()=>refreshing.delete(key));
  refreshing.set(key,job);
  return job;
}
export async function cachedChart(key,tf,load){
  let entry=memory.get(key);
  if(!entry)entry=await restore(key);
  if(entry?.candles?.length&&time()-entry.observedAt<keepFor){
    remember(key,entry);
    if(time()-entry.observedAt<freshFor)return {...entry,cache:'recent'};
    void refresh(key,tf,entry,load);
    return {...entry,cache:'snapshot'};
  }
  return refresh(key,tf,null,load);
}
