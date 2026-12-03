export const access='public';
export const methods=['GET'];
const dex='https://api.dexscreener.com',gecko='https://api.geckoterminal.com/api/v2',go='https://api.gopluslabs.io/api/v1';
const chains={solana:['solana',null],bsc:['bsc','56'],ethereum:['eth','1'],base:['base','8453'],arbitrum:['arbitrum','42161'],polygon:['polygon_pos','137']};
const cache=new Map(),pending=new Map();
async function request(url,ttl=60000){
 const old=cache.get(url);if(old&&Date.now()-old.at<ttl)return old.value;
 if(pending.has(url))return pending.get(url);
 if(pending.size>=12)throw Error('Busy');
 const task=(async()=>{const headers={accept:'application/json'};if(url.startsWith('https://api.jup.ag/')&&process.env.JUPITER_API_KEY)headers['x-api-key']=process.env.JUPITER_API_KEY;const r=await fetch(url,{headers,signal:AbortSignal.timeout(7000)});if(!r.ok)throw Error('Upstream '+r.status);const value=await r.json();if(cache.size>=300)cache.delete(cache.keys().next().value);cache.set(url,{at:Date.now(),value});return value;})();
 pending.set(url,task);try{return await task}finally{pending.delete(url)}
}
const num=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
const addr=(chain,a)=>chain==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a):/^0x[a-fA-F0-9]{40}$/.test(a);
const chainOf=n=>Object.keys(chains).find(c=>chains[c][0]===n)||n;
const str=v=>typeof v==='string'?v.slice(0,200):'';
const image=v=>{try{const u=new URL(v);return u.protocol==='https:'&&['cdn.dexscreener.com','static.datapi.jup.ag','coin-images.coingecko.com','assets.coingecko.com','www.geckoterminal.com'].includes(u.hostname)?u.href.slice(0,1200):null}catch{return null}};
const link=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href.slice(0,1000):null}catch{return null}};
const iconCache=new Map();
const keyOf=(chain,address)=>chain+':'+(chain==='solana'?address:address.toLowerCase());
const sameAddress=(chain,left,right)=>typeof left==='string'&&keyOf(chain,left)===keyOf(chain,right);
function rememberIcon(chain,address,url){const safe=image(url);if(!safe||!addr(chain,address))return;const key=keyOf(chain,address);iconCache.delete(key);if(iconCache.size>=3000)iconCache.delete(iconCache.keys().next().value);iconCache.set(key,{url:safe,at:Date.now()});}
async function enrichIcons(pairs){
 for(const p of pairs){if(p.icon)rememberIcon(p.chain,p.address,p.icon);else{const hit=iconCache.get(keyOf(p.chain,p.address));if(hit&&Date.now()-hit.at<86400000)p.icon=hit.url}}
 const missing=pairs.filter(p=>!p.icon),sol=[...new Set(missing.filter(p=>p.chain==='solana').map(p=>p.address))].slice(0,60);
 const tasks=[];
 for(let i=0;i<sol.length;i+=20){const chunk=sol.slice(i,i+20);tasks.push((async()=>{const rows=await request('https://api.jup.ag/tokens/v2/search?query='+encodeURIComponent(chunk.join(',')),300000);for(const v of Array.isArray(rows)?rows:[])if(chunk.includes(v.id))rememberIcon('solana',v.id,v.icon)})())}
 const groups={};for(const p of missing)(groups[p.chain]??=new Set()).add(p.chain==='solana'?p.address:p.address.toLowerCase());
 for(const [chain,set] of Object.entries(groups)){const addresses=[...set].slice(0,30);tasks.push((async()=>{const rows=await request(dex+'/tokens/v1/'+chain+'/'+addresses.join(','),300000);for(const v of Array.isArray(rows)?rows:[]){const raw=String(v.baseToken?.address||''),a=chain==='solana'?raw:raw.toLowerCase();if(v.chainId===chain&&addresses.includes(a))rememberIcon(chain,a,v.info?.imageUrl)}})())}
 await Promise.allSettled(tasks);
 for(const p of pairs){if(!p.icon){const hit=iconCache.get(keyOf(p.chain,p.address));if(hit&&Date.now()-hit.at<86400000)p.icon=hit.url}}
 return pairs;
}
const periods=(p)=>Object.fromEntries(['m5','h1','h6','h24'].map(k=>[k,num(p?.[k])]));
function market(p){return {chain:str(p.chainId),dex:str(p.dexId),pair:str(p.pairAddress),address:str(p.baseToken?.address),symbol:str(p.baseToken?.symbol),name:str(p.baseToken?.name),quote:str(p.quoteToken?.symbol),icon:image(p.info?.imageUrl),links:{website:link(p.info?.websites?.[0]?.url),twitter:link(p.info?.socials?.find(s=>s.type==='twitter')?.url),telegram:link(p.info?.socials?.find(s=>s.type==='telegram')?.url)},changes:periods(p.priceChange),marketCap:num(p.marketCap),price:num(p.priceUsd),liquidity:num(p.liquidity?.usd),volume:num(p.volume?.h24),change:num(p.priceChange?.h24),buys:num(p.txns?.h24?.buys),sells:num(p.txns?.h24?.sells),created:num(p.pairCreatedAt),marketCap:num(p.marketCap),fdv:num(p.fdv)}}
function pool(p,inc){
 const a=p.attributes||{},r=p.relationships||{},base=inc.get(r.base_token?.data?.id)?.attributes||{},quote=inc.get(r.quote_token?.data?.id)?.attributes||{};
 const chain=chainOf(r.network?.data?.id||p.id?.split('_')[0]||'');
 return {chain,dex:str(r.dex?.data?.id),pair:str(a.address),address:str(base.address||r.base_token?.data?.id?.split('_').slice(1).join('_')),symbol:str(base.symbol||a.name?.split(' / ')[0]),name:str(base.name||a.name),quote:str(quote.symbol||a.name?.split(' / ')[1]),icon:image(base.image_url),changes:periods(a.price_change_percentage),price:num(a.base_token_price_usd),liquidity:num(a.reserve_in_usd),volume:num(a.volume_usd?.h24),change:num(a.price_change_percentage?.h24),buys:num(a.transactions?.h24?.buys),sells:num(a.transactions?.h24?.sells),created:num(Date.parse(a.pool_created_at)),marketCap:num(a.market_cap_usd),fdv:num(a.fdv_usd)};
}
function jupToken(p){
 const d=p.stats24h||{}, volume=num(d.buyVolume)!=null&&num(d.sellVolume)!=null?num(d.buyVolume)+num(d.sellVolume):null;
 return {chain:'solana',dex:'Jupiter token data',pair:str(p.firstPool?.id),address:str(p.id),symbol:str(p.symbol),name:str(p.name),quote:'USD',icon:image(p.icon),links:{website:link(p.website),twitter:link(p.twitter),telegram:link(p.telegram)},mintAuthorityDisabled:typeof p.audit?.mintAuthorityDisabled==='boolean'?p.audit.mintAuthorityDisabled:null,freezeAuthorityDisabled:typeof p.audit?.freezeAuthorityDisabled==='boolean'?p.audit.freezeAuthorityDisabled:null,topHoldersPercentage:num(p.audit?.topHoldersPercentage),changes:{m5:num(p.stats5m?.priceChange),h1:num(p.stats1h?.priceChange),h6:num(p.stats6h?.priceChange),h24:num(d.priceChange)},holders:num(p.holderCount),organicScore:num(p.organicScore),price:num(p.usdPrice),liquidity:num(p.liquidity),volume,change:num(d.priceChange),buys:num(d.numBuys),sells:num(d.numSells),created:num(Date.parse(p.firstPool?.createdAt)),marketCap:num(p.mcap),fdv:num(p.fdv),decimals:Number.isInteger(p.decimals)&&p.decimals>=0&&p.decimals<=18?p.decimals:null,tokenWide:true};
}
async function jupFeed(mode,q){
 const path=mode==='search'?'search?query='+encodeURIComponent(q):mode==='trending'?'toptrending/24h':'recent';
 const rows=await request('https://api.jup.ag/tokens/v2/'+path,mode==='search'?45000:90000);
 if(!Array.isArray(rows))throw Error('Invalid Jupiter response');
 return {pairs:await enrichIcons(rows.map(jupToken).filter(x=>addr('solana',x.address)&&addr('solana',x.pair)).slice(0,60)),source:'Jupiter (Solana token-level data)',fallback:true,asOf:new Date().toISOString()};
}
async function listedEvmPairs(chain){
 const list=await request('https://tokens.uniswap.org',3600000);
 const networks=Object.entries(chains).filter(([name,[,id]])=>id&&(chain==='all'||name===chain));
 const results=await Promise.allSettled(networks.map(async ([name,[,id]])=>{
   const addresses=[...new Set((list.tokens||[]).filter(t=>t.chainId===Number(id)&&addr(name,t.address)).map(t=>t.address.toLowerCase()))].slice(0,30);
   if(!addresses.length)return [];
   const tracked=new Set(addresses);
   const rows=await request(dex+'/tokens/v1/'+name+'/'+addresses.join(','),120000);
   const best=new Map();
   for(const row of Array.isArray(rows)?rows:[]){
     const p=market(row),address=p.address.toLowerCase();
     if(p.chain!==name||!tracked.has(address)||!addr(name,p.pair))continue;
     if(!best.has(address)||(p.liquidity??0)>(best.get(address).liquidity??0))best.set(address,p);
   }
   return [...best.values()].sort((a,b)=>(b.volume??0)-(a.volume??0)).slice(0,20);
 }));
 return results.flatMap(result=>result.status==='fulfilled'?result.value:[]);
}
async function fallbackMarket(mode,chain,q){
 const [evm,jupiter]=await Promise.all([
   chain==='solana'?[]:listedEvmPairs(chain).catch(()=>[]),
   chain==='all'||chain==='solana'?jupFeed(mode,q).catch(()=>null):null
 ]);
 if(!evm.length&&jupiter)return jupiter;
 if(!evm.length)throw Error('Fallback empty');
 return {pairs:[...evm,...(jupiter?.pairs||[])],
   source:'Listed EVM tokens (DEX Screener)'+(jupiter?' + Jupiter Solana':''),
   fallback:true,asOf:new Date().toISOString()};
}
const evmFields=['is_honeypot','cannot_sell_all','is_blacklisted','is_mintable','owner_change_balance','hidden_owner','can_take_back_ownership','transfer_pausable','slippage_modifiable','is_proxy','is_open_source','buy_tax','sell_tax','holder_count'];
const solFields=['mintable','freezable','non_transferable','balance_mutable_authority','transfer_fee','transfer_hook','default_account_state','holder_count'];
export default async function handler(req,res){
 const mode=String(req.query.mode||'new'),chain=String(req.query.chain||'all'),q=String(req.query.q||'').trim();
 if(chain!=='all'&&!Object.hasOwn(chains,chain))return res.status(400).json({error:'Unsupported network'});
 try{
 if(mode==='new'||mode==='trending'){
 if(chain==='solana'){
 try{const j=await jupFeed(mode,q);if(j.pairs.length){res.set('Cache-Control','public,max-age=20');return res.json(j)}}catch(e){console.warn('DEX Jupiter feed',String(e.message).slice(0,100))}
 }
 const base=chain==='all'?gecko+'/networks':gecko+'/networks/'+chains[chain][0];
 const feedUrl=base+'/'+(mode==='new'?'new_pools':'trending_pools')+'?include=base_token,quote_token,network';
 let data;try{data=await request(feedUrl,60000)}catch{
 let profiles;try{profiles=await request(dex+(mode==='new'?'/token-profiles/latest/v1':'/token-boosts/top/v1'),90000)}catch{return res.json(await fallbackMarket(mode,chain,q))}
 const groups={};for(const p of (Array.isArray(profiles)?profiles:[])){if(!Object.hasOwn(chains,p.chainId)||(chain!=='all'&&p.chainId!==chain)||!addr(p.chainId,p.tokenAddress))continue;(groups[p.chainId]??=new Set()).add(p.tokenAddress)}
 const chunks=await Promise.allSettled(Object.entries(groups).map(([c,addresses])=>request(dex+'/tokens/v1/'+c+'/'+[...addresses].slice(0,20).join(','),90000)));
 const unique=new Map();for(const result of chunks){if(result.status!=='fulfilled'||!Array.isArray(result.value))continue;for(const p of result.value.map(market)){if(Object.hasOwn(chains,p.chain)&&addr(p.chain,p.address)&&addr(p.chain,p.pair))unique.set(p.chain+':'+p.pair,p)}}
 const pairs=[...unique.values()].sort((a,b)=>mode==='new'?(b.created||0)-(a.created||0):(b.volume||0)-(a.volume||0)).slice(0,60);
 if(!pairs.length)return res.json(await fallbackMarket(mode,chain,q));
 const source=mode==='new'?'DEX Screener: latest profiles (not new-pool feed)':'DEX Screener: paid boosts (not trending rank)';
 const [profilePairs,jupiter]=await Promise.all([
   enrichIcons(pairs),
   chain==='all'?jupFeed(mode,q).catch(()=>null):null
 ]);
 const seen=new Set(profilePairs.map(p=>keyOf(p.chain,p.address)));
 const extra=(jupiter?.pairs||[]).filter(p=>!seen.has(keyOf(p.chain,p.address)));
 return res.json({pairs:[...profilePairs,...extra],source:source+(extra.length?' + Jupiter Solana':''),fallback:true,asOf:new Date().toISOString()});
 }
 const more=await request(feedUrl+'&page=2',60000).catch(()=>null);
 const inc=new Map([...(data.included||[]),...(more?.included||[])].map(x=>[x.id,x]));
 const unique=new Map();
 for(const row of [...(data.data||[]),...(more?.data||[])]){
   const p=pool(row,inc);
   if(Object.hasOwn(chains,p.chain)&&addr(p.chain,p.address)&&addr(p.chain,p.pair))unique.set(keyOf(p.chain,p.pair),p);
 }
 const pairs=[...unique.values()];
 res.set('Cache-Control','public,max-age=20');return res.json({pairs:await enrichIcons(pairs),source:'GeckoTerminal',asOf:new Date().toISOString(),coverage:'Limited latest/trending pools, not every blockchain event'});
 }
 if(mode==='search'){
 if(q.length<2||q.length>100)return res.status(400).json({error:'Invalid query'});
 let data;try{data=await request(dex+'/latest/dex/search?q='+encodeURIComponent(q),30000)}catch(e){if(chain==='solana'||chain==='all')return res.json(await jupFeed('search',q));throw e}
 const pairs=(data.pairs||[]).map(market).filter(x=>Object.hasOwn(chains,x.chain)&&(chain==='all'||chain===x.chain)&&addr(x.chain,x.address)&&addr(x.chain,x.pair));
 return res.json({pairs:await enrichIcons(pairs.slice(0,60)),source:'DEX Screener',asOf:new Date().toISOString()});
 }
 if(mode==='icons'){
 const ids=q.split(',').filter(Boolean);if(chain==='all'||!ids.length||ids.length>20||ids.some(a=>!addr(chain,a)))return res.status(400).json({error:'Invalid icon request'});
 const pairs=await enrichIcons(ids.map(address=>({chain,address,icon:null})));
 res.set('Cache-Control','public,max-age=120');return res.json({icons:pairs.filter(p=>p.icon).map(p=>({address:p.address,icon:p.icon}))});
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
 const token=String(req.query.token||''),wide=req.query.wide==='1',tf=String(req.query.tf||'5m'),frames={'1m':['minute',1],'5m':['minute',5],'15m':['minute',15],'1h':['hour',1],'4h':['hour',4],'1d':['day',1]};
 if(!Object.hasOwn(frames,tf)||!addr(chain,token))return res.status(400).json({error:'Invalid chart request'});
 const [unit,aggregate]=frames[tf];let pair=wide?null:q,embedPair=wide?null:q;
 if(wide){
 try{
 const rows=await request(dex+'/token-pairs/v1/'+chain+'/'+encodeURIComponent(token),60000);
 const matches=(Array.isArray(rows)?rows:[]).filter(p=>p.chainId===chain&&addr(chain,p.pairAddress)&&
   (sameAddress(chain,p.baseToken?.address,token)||sameAddress(chain,p.quoteToken?.address,token)));
 const baseMatches=matches.filter(p=>sameAddress(chain,p.baseToken?.address,token));
 const candidates=baseMatches.length?baseMatches:matches;
 candidates.sort((a,b)=>(Number(b.liquidity?.usd)||0)-(Number(a.liquidity?.usd)||0));
 pair=candidates[0]?.pairAddress||null;
 embedPair=baseMatches.length?pair:null;
 }catch{}
 if(!pair){try{const d=await request(gecko+'/networks/'+chains[chain][0]+'/tokens/'+encodeURIComponent(token)+'/pools',60000);pair=(d.data||[]).map(x=>x.attributes?.address).find(a=>addr(chain,a))||null}catch{}}
 }
 if(!pair)return res.json({candles:[],source:null,pair:null,embedPair:null,reason:'pool_not_found'});
 try{const d=await request(gecko+'/networks/'+chains[chain][0]+'/pools/'+encodeURIComponent(pair)+'/ohlcv/'+unit+'?aggregate='+aggregate+'&limit=100&currency=usd&token='+encodeURIComponent(token),60000);
 const candles=(d.data?.attributes?.ohlcv_list||[]).map(v=>Array.isArray(v)?v.slice(0,6).map(Number):[]).filter(v=>v.length===6&&v.every(Number.isFinite)&&v[0]>0&&v[1]>0&&v[2]>=Math.max(v[1],v[4])&&v[3]>0&&v[3]<=Math.min(v[1],v[4])&&v[5]>=0).sort((a,b)=>a[0]-b[0]);return res.json({candles,source:'GeckoTerminal',pair,embedPair,tf});
 }catch{return res.json({candles:[],source:null,pair,embedPair,tf,reason:'history_unavailable'})}
 }
 return res.status(400).json({error:'Unknown mode'});
 }catch(e){console.warn('DEX provider failure',mode,chain,String(e.message).slice(0,120));return res.status(503).json({error:'Data provider unavailable. No fabricated data.',source:mode==='risk'?'GoPlus':mode==='search'?'DEX Screener':'GeckoTerminal'})}
}
