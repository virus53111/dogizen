export const access='public';
export const methods=['GET'];
const chains={bsc:56,ethereum:1,base:8453,arbitrum:42161,polygon:137};
const native='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',sol='So11111111111111111111111111111111111111112';
const address=(c,a)=>c==='solana'?/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a):/^0x[0-9a-fA-F]{40}$/.test(a);
const amt=v=>typeof v==='string'&&/^[0-9]{1,78}$/.test(v)&&BigInt(v)>0n;
const uint=v=>typeof v==='string'&&/^[0-9]{1,78}$/.test(v)?v:null;
let last=0,busy=false;
export default async function handler(req,res){
 res.set('Cache-Control','no-store');
 if(req.query.mode==='plugin'){const referral=process.env.JUPITER_REFERRAL_ACCOUNT||'';const enabled=process.env.DEX_LIVE_SWAPS==='true'&&address('solana',referral);return res.json({enabled,referralAccount:enabled?referral:null,referralFee:50})}
 if(req.query.mode==='status')return res.json({evm:{apiKeyConfigured:Boolean(process.env.ZEROX_API_KEY),recipientConfigured:address('bsc',process.env.DEX_FEE_WALLET||'')&&!/^0x0{40}$/i.test(process.env.DEX_FEE_WALLET||''),proposedFeeBps:30},solana:{ownerWalletConfigured:address('solana',process.env.SOL_FEE_OWNER_WALLET||''),referralConfigured:address('solana',process.env.JUPITER_REFERRAL_ACCOUNT||''),proposedFeeBps:50,estimatedOwnerShareBps:40},tradingEnabled:false});
 const c=String(req.query.chain||''),sell=String(req.query.sell||''),buy=String(req.query.buy||''),amount=String(req.query.amount||'');
 if(c!=='solana'&&!Object.hasOwn(chains,c))return res.status(400).json({error:'Unsupported network'});
 if(!address(c,sell)||!address(c,buy)||(c==='solana'?sell===buy:sell.toLowerCase()===buy.toLowerCase())||!amt(amount))return res.status(400).json({error:'Invalid token or amount'});
 if(BigInt(amount)>(c==='solana'?(1n<<64n)-1n:(1n<<256n)-1n))return res.status(400).json({error:'Amount out of range'});
 if(c!=='solana'&&!process.env.ZEROX_API_KEY)return res.status(503).json({error:'0x API key not configured',code:'KEY_REQUIRED'});
 if(busy||Date.now()-last<2200)return res.status(429).json({error:'Wait before requesting another estimate'});
 busy=true;last=Date.now();
 try{
 let url,headers={accept:'application/json'},feeConfigured=false;
 if(c==='solana'){
 const p=new URLSearchParams({inputMint:sell,outputMint:buy,amount});
 const ref=process.env.JUPITER_REFERRAL_ACCOUNT||'';
 if(address('solana',ref)){p.set('referralAccount',ref);p.set('referralFee','50');feeConfigured=true}
 url='https://api.jup.ag/swap/v2/order?'+p;
 if(process.env.JUPITER_API_KEY)headers['x-api-key']=process.env.JUPITER_API_KEY;
 }else{
 const p=new URLSearchParams({chainId:String(chains[c]),sellToken:sell,buyToken:buy,sellAmount:amount});
 const recipient=process.env.DEX_FEE_WALLET||'';
 if(address(c,recipient)&&!/^0x0{40}$/i.test(recipient)){p.set('swapFeeRecipient',recipient);p.set('swapFeeBps','30');p.set('swapFeeToken',sell.toLowerCase()===native?buy:sell);feeConfigured=true}
 url='https://api.0x.org/swap/allowance-holder/price?'+p;headers['0x-api-key']=process.env.ZEROX_API_KEY;headers['0x-version']='v2';
 }
 const r=await fetch(url,{headers,signal:AbortSignal.timeout(10000)});if(!r.ok)return res.status(503).json({error:'Quote provider unavailable',upstreamStatus:r.status});
 const d=await r.json();const output=uint(c==='solana'?d.totalOutputAmount||d.outAmount:d.buyAmount);
 if(!output||BigInt(output)===0n||d.liquidityAvailable===false||d.error)return res.status(422).json({error:'No available route'});
 // Only numerical estimates are exposed. No calldata, approvals, signatures or transaction objects.
 const fee=c==='solana'?d.platformFee:d.fees?.integratorFee;
 return res.json({provider:c==='solana'?'Jupiter':'0x',sellAmount:uint(c==='solana'?d.totalInputAmount||d.inAmount:d.sellAmount)||amount,buyAmount:output,minBuyAmount:uint(c==='solana'?d.otherAmountThreshold:d.minBuyAmount),priceImpact:c==='solana'?(typeof d.priceImpactPct==='string'?d.priceImpactPct:null):null,feeConfigured,proposedFeeBps:c==='solana'?50:30,integratorFee:c==='solana'?null:uint(fee?.amount),feeToken:c==='solana'?null:(address(c,String(fee?.token||''))?fee.token:null),providerFeeBps:c==='solana'&&Number.isFinite(d.feeBps)?d.feeBps:null,zeroExFee:c==='solana'?null:uint(d.fees?.zeroExFee?.amount),zeroExFeeToken:c==='solana'?null:(address(c,String(d.fees?.zeroExFee?.token||''))?d.fees.zeroExFee.token:null),estimatedGasNative:c==='solana'?null:uint(d.totalNetworkFee),preview:true,asOf:new Date().toISOString()});
 }catch{return res.status(503).json({error:'Quote provider unavailable'})}finally{busy=false}
}
