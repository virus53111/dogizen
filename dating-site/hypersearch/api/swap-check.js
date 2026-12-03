// Read-only preflight for BNB Chain. No executable calldata or signing.
export const access='public';
export const methods=['POST'];
const native='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee';
const holder='0x0000000000001ff3684f28c67538d4d072c22734';
const addr=v=>typeof v==='string'&&/^0x[0-9a-fA-F]{40}$/.test(v)&&!/^0x0{40}$/i.test(v);
const uint=v=>typeof v==='string'&&/^[0-9]{1,78}$/.test(v)&&BigInt(v)<(1n<<256n)?v:null;
const lower=v=>typeof v==='string'?v.toLowerCase():'';
let last=0,busy=false;
export default async function handler(req,res){
 res.set('Cache-Control','no-store');
 if(!['https://murdilimax.com','https://www.murdilimax.com'].includes(req.headers.origin))return res.status(403).json({error:'Origin'});
 const {chain,sell,buy,amount,taker,slippageBps=100}=req.body||{};
 if(chain!=='bsc'||!addr(sell)||!addr(buy)||lower(sell)===lower(buy)||!addr(taker)||lower(taker)===native||!uint(amount)||BigInt(amount)===0n||!Number.isInteger(slippageBps)||slippageBps<10||slippageBps>100)return res.status(400).json({error:'Invalid inputs'});
 const recipient=process.env.DEX_FEE_WALLET;
 if(!process.env.ZEROX_API_KEY||!addr(recipient))return res.status(503).json({error:'Provider or fee not configured'});
 if(busy||Date.now()-last<2500)return res.status(429).json({error:'Retry later'});
 busy=true;last=Date.now();
 try{
 const feeToken=lower(sell)===native?buy:sell;
 const q=new URLSearchParams({chainId:'56',sellToken:sell,buyToken:buy,sellAmount:amount,taker,slippageBps:String(slippageBps),swapFeeRecipient:recipient,swapFeeBps:'30',swapFeeToken:feeToken});
 const r=await fetch('https://api.0x.org/swap/allowance-holder/quote?'+q,{headers:{'0x-api-key':process.env.ZEROX_API_KEY,'0x-version':'v2',accept:'application/json'},signal:AbortSignal.timeout(12000)});
 if(!r.ok)return res.status(422).json({error:'Firm quote unavailable',upstreamStatus:r.status});
 const d=await r.json(),i=d.issues||{},fee=d.fees?.integratorFee,output=uint(d.buyAmount),minimum=uint(d.minBuyAmount);
 if(!output||!minimum||BigInt(minimum)===0n||BigInt(minimum)>BigInt(output)||d.liquidityAvailable!==true||lower(d.sellToken)!==lower(sell)||lower(d.buyToken)!==lower(buy)||uint(d.sellAmount)!==amount)return res.status(422).json({error:'Route unavailable or quote mismatch'});
 const blockers=[];
 const balanceKnown=Object.hasOwn(i,'balance'),allowanceKnown=Object.hasOwn(i,'allowance');
 if(!balanceKnown||!allowanceKnown||typeof i.simulationIncomplete!=='boolean')blockers.push('validation_unknown');
 if(i.balance!==null&&balanceKnown)blockers.push('balance');
 if(i.allowance!==null&&allowanceKnown){blockers.push('allowance');if(lower(i.allowance?.spender)!==holder)blockers.push('unexpected_spender')}
 if(i.simulationIncomplete!==false)blockers.push('simulation_incomplete');
 if(!uint(fee?.amount)||BigInt(fee.amount)===0n||lower(fee?.token)!==lower(feeToken))blockers.push('fee_unverified');
 if(lower(d.transaction?.to)!==holder||!/^0x[0-9a-fA-F]+$/.test(d.transaction?.data||'')||!uint(d.transaction?.value))blockers.push('unexpected_transaction');
 return res.json({provider:'0x',chainId:56,readOnly:true,executionEnabled:false,sellAmount:amount,buyAmount:output,minBuyAmount:minimum,feeAmount:uint(fee?.amount),feeToken:addr(fee?.token)?fee.token:null,slippageBps,blockers,preflightClear:blockers.length===0,asOf:new Date().toISOString()});
 }catch{return res.status(503).json({error:'Preflight unavailable'})}finally{busy=false}
}
