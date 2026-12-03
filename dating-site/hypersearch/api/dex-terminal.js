import {cachedChart} from './chart-cache.mjs';
import {marketUrl,poolUrl,poolDetailsUrl,tokenImagesUrl,tokenImages,chartUrl,tradeUrl,validInterval,pairs as geckoPairs,resolvePool,candles,tradeCandles} from '../public/gecko-data.mjs';
import {resolveBackupPool,backupCandles,searchBackupPools} from './chart-fallback.mjs';
export const access='public';
export const methods=['GET'];
const go='https://api.gopluslabs.io/api/v1';
const chains={solana:['solana',null],bsc:['bsc','56'],ethereum:['eth','1'],base:['base','8453'],arbitrum:['arbitrum','42161'],polygon:['polygon_pos','137']};
const cache=new Map(),pending=new Map(),cooldown=new Map();
async function request(url,ttl=60000,timeout=4200){
 const old=cache.get(url);if(old&&Date.now()-old.at<ttl)return old.value;
 if(pending.has(url))return pending.get(url);
 const provider=new URL(url).hostname;
 if((cooldown.get(provider)??0)>Date.now())throw Error('Provider cooling down');
 if(pending.size>=12)throw Error('Busy');
 const task=(async()=>{const headers={accept:'application/json'};if(url.startsWith('https://api.jup.ag/')&&process.env.JUPITER_API_KEY)headers['x-api-key']=process.env.JUPITER_API_KEY;const r=await fetch(url,{headers,signal:AbortSignal.timeout(timeout)});if(r.status===429){const retry=Number(r.headers?.get('retry-after'))||30;cooldown.set(provider,Date.now()+Math.min(120,Math.max(10,retry))*1000)}if(!r.ok)throw Error('Upstream '+r.status);const value=await r.json();if(cache.size>=300)cache.delete(cache.keys().next().value);cache.set(url,{at:Date.now(),value});return value;})();
 pending.set(url,task);try{return await task}finally{pending.delete(url)}
}
const num=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
const addr=(chain,a)=>chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a):/^0x[a-fA-F0-9]{40}$/.test(a);
const str=v=>typeof v==='string'?v.slice(0,200):'';
const image=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!/missing|placeholder/i.test(u.pathname)&&['static.datapi.jup.ag','coin-images.coingecko.com','assets.coingecko.com','www.geckoterminal.com','assets.geckoterminal.com'].includes(u.hostname)?u.href.slice(0,1200):null}catch{return null}};
const link=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href.slice(0,1000):null}catch{return null}};
const iconCache=new Map();
const keyOf=(chain,address)=>chain+':'+(chain==='solana'?address:address.toLowerCase());
function rememberIcon(chain,address,url){const safe=image(url);if(!safe||!addr(chain,address))return;const key=keyOf(chain,address);iconCache.delete(key);if(iconCache.size>=3000)iconCache.delete(iconCache.keys().next().value);iconCache.set(key,{url:safe,at:Date.now()});}
async function enrichIcons(pairs){
 for(const p of pairs){if(p.icon)rememberIcon(p.chain,p.address,p.icon);else{const hit=iconCache.get(keyOf(p.chain,p.address));if(hit&&Date.now()-hit.at<86400000)p.icon=hit.url}}
 const missing=pairs.filter(p=>!p.icon),sol=[...new Set(missing.filter(p=>p.chain==='solana').map(p=>p.address))].slice(0,60);
 const tasks=[];
 for(let i=0;i<sol.length;i+=20){const chunk=sol.slice(i,i+20);tasks.push((async()=>{const rows=await request('https://api.jup.ag/tokens/v2/search?query='+encodeURIComponent(chunk.join(',')),300000,2400);for(const v of Array.isArray(rows)?rows:[])if(chunk.includes(v.id))rememberIcon('solana',v.id,v.icon)})())}
 const groups=new Map();
 for(const p of missing){
  if(!groups.has(p.chain))groups.set(p.chain,new Set());
  groups.get(p.chain).add(p.address);
 }
 for(const [chain,group] of groups){
  const addresses=[...group].slice(0,20);
  tasks.push(request(tokenImagesUrl(chain,addresses),300000,2400).then(data=>{
   for(const v of tokenImages(data,chain,addresses))rememberIcon(chain,v.address,v.icon);
  }));
 }
 await Promise.allSettled(tasks);
 for(const p of pairs){if(!p.icon){const hit=iconCache.get(keyOf(p.chain,p.address));if(hit&&Date.now()-hit.at<86400000)p.icon=hit.url}}
 return pairs;
}
function jupToken(p){
 const d=p.stats24h||{}, volume=num(d.buyVolume)!=null&&num(d.sellVolume)!=null?num(d.buyVolume)+num(d.sellVolume):null;
 return {chain:'solana',dex:'Jupiter token data',pair:str(p.firstPool?.id),address:str(p.id),symbol:str(p.symbol),name:str(p.name),quote:'USD',icon:image(p.icon),links:{website:link(p.website),twitter:link(p.twitter),telegram:link(p.telegram)},mintAuthorityDisabled:typeof p.audit?.mintAuthorityDisabled==='boolean'?p.audit.mintAuthorityDisabled:null,freezeAuthorityDisabled:typeof p.audit?.freezeAuthorityDisabled==='boolean'?p.audit.freezeAuthorityDisabled:null,topHoldersPercentage:num(p.audit?.topHoldersPercentage),changes:{m5:num(p.stats5m?.priceChange),h1:num(p.stats1h?.priceChange),h6:num(p.stats6h?.priceChange),h24:num(d.priceChange)},holders:num(p.holderCount),organicScore:num(p.organicScore),price:num(p.usdPrice),liquidity:num(p.liquidity),volume,change:num(d.priceChange),buys:num(d.numBuys),sells:num(d.numSells),created:num(Date.parse(p.firstPool?.createdAt)),marketCap:num(p.mcap),fdv:num(p.fdv),decimals:Number.isInteger(p.decimals)&&p.decimals>=0&&p.decimals<=18?p.decimals:null,tokenWide:true};
}
async function jupFeed(mode,q){
 const path=mode==='search'?'search?query='+encodeURIComponent(q):mode==='trending'?'toptrending/24h':'recent';
 const rows=await request('https://api.jup.ag/tokens/v2/'+path,mode==='search'?45000:90000);
 if(!Array.isArray(rows))throw Error('Invalid Jupiter response');
 return {pairs:rows.map(jupToken).filter(x=>addr('solana',x.address)&&addr('solana',x.pair)).slice(0,60),source:'Jupiter (Solana token-level data)',fallback:true,asOf:new Date().toISOString()};
}
async function marketData(mode,chain,q){
 const sol=chain==='all'||chain==='solana'?jupFeed(mode,q).catch(()=>null):null;
 const pools=request(marketUrl(mode,chain,q),mode==='search'?30000:60000)
   .then(data=>geckoPairs(data,chain).map(p=>({...p,icon:image(p.icon)}))).catch(()=>null);
 const [primary,jupiter]=await Promise.all([pools,sol]);
 if(mode==='search'&&!primary?.length&&!jupiter?.pairs?.length){
  const candidates=(chain==='all'?Object.keys(chains):[chain]).filter(name=>addr(name,q));
  if(candidates.length){
   const matches=await Promise.allSettled(candidates.map(name=>searchBackupPools(request,name,q)));
   const pairs=matches.flatMap(result=>result.status==='fulfilled'?result.value:[]);
   if(pairs.length)return {pairs,source:'On-chain pool index',fallback:true,asOf:new Date().toISOString()};
  }
 }
 if(!primary?.length&&jupiter)return jupiter;
 if(!primary||!primary.length&&mode!=='search')throw Error('Market feed unavailable');
 const seen=new Set(primary.map(p=>keyOf(p.chain,p.address)));
 const extra=(jupiter?.pairs||[]).filter(p=>!seen.has(keyOf(p.chain,p.address)));
 return {pairs:[...primary,...extra].slice(0,60),source:extra.length?'GeckoTerminal + Jupiter':'GeckoTerminal',asOf:new Date().toISOString()};
}
const evmFields=['is_honeypot','cannot_sell_all','is_blacklisted','is_mintable','owner_change_balance','hidden_owner','can_take_back_ownership','transfer_pausable','slippage_modifiable','is_proxy','is_open_source','buy_tax','sell_tax','holder_count'];
const solFields=['mintable','freezable','non_transferable','balance_mutable_authority','transfer_fee','transfer_hook','default_account_state','holder_count'];
async function fetchChart(chain,token,q,tf,wide){
 let pair=q;
 const backupPool=wide?resolveBackupPool(request,chain,token).catch(()=>null):null;
 if(wide){
   const candidates=[
     request(poolUrl(chain,token),60000,2500).then(d=>resolvePool(d,chain,token)||Promise.reject(Error('Pool missing'))),
     backupPool.then(p=>p||Promise.reject(Error('Pool missing')))
   ];
   if(keyOf(chain,q)!==keyOf(chain,token))candidates.push(request(poolDetailsUrl(chain,q),180000,2200)
     .then(d=>{
       const verified=resolvePool(d,chain,token);
       return verified&&keyOf(chain,verified)===keyOf(chain,q)?verified:Promise.reject(Error('Pool does not match token'));
     }));
   pair=await Promise.any(candidates).catch(()=>null);
 }
 if(!pair)return {candles:[],pair:null,reason:'pool_not_found'};
 const effective=['1m','5m','15m'].includes(tf)?'1h':tf;
 const primary=request(chartUrl(chain,pair,token,tf),60000,2400).then(candles).catch(()=>[]);
 const history=await primary;
 if(history.length)return {candles:history,pair,tf};
 const backup=backupCandles(request,chain,pair,token,effective).catch(()=>[]).then(async rows=>{
   if(rows.length||!wide)return {rows,pool:pair};
   const next=await backupPool;
   return next&&next!==pair?{rows:await backupCandles(request,chain,next,token,effective),pool:next}:{rows,pool:pair};
 }).catch(()=>({rows:[],pool:pair}));
 const derived=request(tradeUrl(chain,pair),30000,2000).then(d=>tradeCandles(d,chain,token,tf)).catch(()=>[]);
 const [fallback,sample]=await Promise.all([backup,derived]);
 if(sample.length>=3||sample.length&&!fallback.rows.length)return {candles:sample,pair,tf,partial:true};
 if(fallback.rows.length)return {candles:fallback.rows,pair:fallback.pool,tf:effective,partial:effective==='1d'||effective==='4h'};
 return {candles:[],pair,reason:'history_unavailable'};
}
export default async function handler(req,res){
 const mode=String(req.query.mode||'new'),chain=String(req.query.chain||'all'),q=String(req.query.q||'').trim();
 if(chain!=='all'&&!Object.hasOwn(chains,chain))return res.status(400).json({error:'Unsupported network'});
 try{
 if(mode==='new'||mode==='trending'||mode==='search'){
 if(mode==='search'&&(q.length<2||q.length>100))return res.status(400).json({error:'Invalid query'});
 const data=await marketData(mode,chain,q);
 res.set('Cache-Control','public,max-age=20,stale-while-revalidate=40');
 return res.json(data);
 }
 if(mode==='icons'){
 const ids=q.split(',').filter(Boolean);if(chain==='all'||!ids.length||ids.length>20||ids.some(a=>!addr(chain,a)))return res.status(400).json({error:'Invalid icon request'});
 const pairs=await enrichIcons(ids.map(address=>({chain,address,icon:null})));
 const icons=pairs.filter(p=>p.icon).map(p=>({address:p.address,icon:p.icon}));
 if(icons.length)res.set('Cache-Control','public,max-age=120');
 return res.json({icons});
 }
 if(mode==='metadata'){
 if(chain!=='solana'||!addr(chain,q))return res.status(400).json({error:'Unsupported token metadata request'});
 const list=await request('https://api.jup.ag/tokens/v2/search?query='+encodeURIComponent(q),300000);
 const token=Array.isArray(list)?list.find(x=>x.id===q):null;
 const decimals=token?.decimals;
 return res.json({decimals:Number.isInteger(decimals)&&decimals>=0&&decimals<=18?decimals:null,source:'Jupiter'});
 }
 if(mode==='risk'){
 if(chain==='all'||!addr(chain,q))return res.status(400).json({error:'Invalid token address'});
 const token=chain==='solana'?q:q.toLowerCase(),path=chain==='solana'?'/solana/token_security':'/token_security/'+chains[chain][1];
 const data=await request(go+path+'?contract_addresses='+encodeURIComponent(token),300000);
 const result=data.result?.[token];
 if(!result||typeof result!=='object'||!Object.keys(result).length)return res.json({status:'unknown',source:'GoPlus',fields:{}});
 const keys=chain==='solana'?solFields:evmFields,fields={};
 for(const k of keys){const v=result[k];if(typeof v==='string'||typeof v==='number'||typeof v==='boolean')fields[k]=v;else if(v&&typeof v==='object'&&Object.hasOwn(v,'status'))fields[k]=v.status;}
 return res.json({status:Object.keys(fields).length?'reported':'unknown',source:'GoPlus',fields,asOf:new Date().toISOString()});
 }
 if(mode==='chart'){
 if(chain==='all'||!addr(chain,q))return res.status(400).json({error:'Invalid pair address'});
 const token=String(req.query.token||''),tf=String(req.query.tf||'5m');
 if(!validInterval(tf)||!addr(chain,token))return res.status(400).json({error:'Invalid chart request'});
 const wide=req.query.wide==='1',normalize=value=>chain==='solana'?value:value.toLowerCase();
 const cacheKey=[chain,normalize(token),wide?'token':normalize(q),tf].join(':');
 const result=await cachedChart(cacheKey,tf,()=>fetchChart(chain,token,q,tf,wide));
 if(result.candles.length)res.set('Cache-Control',result.cache==='snapshot'?'public,max-age=5':'public,max-age=25');
 return res.json(result);
 }
 return res.status(400).json({error:'Unknown mode'});
 }catch(e){console.warn('DEX provider failure',mode,chain,String(e.message).slice(0,120));return res.status(503).json({error:'Data provider unavailable. No fabricated data.',source:mode==='risk'?'GoPlus':'GeckoTerminal / Jupiter'})}
}
