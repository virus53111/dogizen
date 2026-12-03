import {poolUrl,pairs as geckoPairs} from './gecko-data.mjs';
export {poolUrl};
export const geckoNetworks = {solana:'solana',bsc:'bsc',ethereum:'eth',base:'base',arbitrum:'arbitrum',polygon:'polygon_pos'};
export const explorers = {solana:'https://solscan.io/tx/',bsc:'https://bscscan.com/tx/',ethereum:'https://etherscan.io/tx/',base:'https://basescan.org/tx/',arbitrum:'https://arbiscan.io/tx/',polygon:'https://polygonscan.com/tx/'};
export const number = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
export const address = (chain,value) => typeof value === 'string' && (chain === 'solana' ? /^[1-9A-HJ-NP-Za-km-z]{32,44}$/ : /^0x[0-9a-f]{40}$/i).test(value);
export const key = (chain,value) => chain === 'solana' ? value : value.toLowerCase();

export function tradeUrl(chain,pair){return 'https://api.geckoterminal.com/api/v2/networks/'+geckoNetworks[chain]+'/pools/'+encodeURIComponent(pair)+'/trades'}
export function parseSpreads(chain,token,rows){
  const pools=new Map();
  for(const p of geckoPairs(rows,chain)){
    if(key(chain,p.address)!==key(chain,token)||!(p.price>0)||!(p.liquidity>=10000))continue;
    pools.set(key(chain,p.pair),p);
  }
  const ranked=[...pools.values()].sort((a,b)=>a.price-b.price);
  const low=ranked[0],high=ranked.at(-1),delta=ranked.length>1?(high.price/low.price-1)*100:null;
  const deepest=ranked.reduce((best,p)=>!best||p.liquidity>best.liquidity?p:best,null);
  return {pools:ranked.length,low,high,deepest,delta:Number.isFinite(delta)?delta:null,source:'GeckoTerminal'};
}
export function parseTrades(chain,token,pair,d){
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
