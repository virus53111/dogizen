// Read-only token precision; never sign or relay transactions.
export const access='public';
export const methods=['GET'];
const rpc={bsc:'https://bsc-dataseed.bnbchain.org',ethereum:'https://ethereum-rpc.publicnode.com',base:'https://mainnet.base.org',arbitrum:'https://arb1.arbitrum.io/rpc',polygon:'https://polygon-bor-rpc.publicnode.com'};
const chainIds={bsc:56,ethereum:1,base:8453,arbitrum:42161,polygon:137};
const cache=new Map(),pending=new Map();
async function call(url,method,params){const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('RPC unavailable');const d=await r.json();if(d.error||typeof d.result!=='string')throw Error('Invalid RPC');return d.result}
export default async function handler(req,res){
 const chain=String(req.query.chain||''),address=String(req.query.address||'').toLowerCase();
 if(!Object.hasOwn(rpc,chain)||!/^0x[0-9a-f]{40}$/.test(address))return res.status(400).json({error:'Invalid network or address'});
 if(address==='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee')return res.json({decimals:18,source:'Native token'});
 const key=chain+':'+address,old=cache.get(key);
 if(old&&Date.now()-old.at<300000)return res.json(old.data);
 if(!pending.has(key)){
 if(pending.size>=6)return res.status(429).json({error:'Busy'});
 pending.set(key,(async()=>{const url=rpc[chain];const id=await call(url,'eth_chainId',[]);if(BigInt(id)!==BigInt(chainIds[chain]))throw Error('Wrong chain');
 const v=await call(url,'eth_call',[{to:address,data:'0x313ce567'},'latest']);if(!/^0x[0-9a-fA-F]{64}$/.test(v)||BigInt(v)>18n)throw Error('Unsupported precision');
 const data={decimals:Number(BigInt(v)),source:'Read-only blockchain RPC'};
 if(cache.size>=500)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),data});return data})());
 }
 try{const data=await pending.get(key);res.set('Cache-Control','public,max-age=60');return res.json(data)}catch{return res.status(503).json({error:'Token precision unavailable'})}finally{pending.delete(key)}
}
