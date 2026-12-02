// Official pool: validated address-specific accounting and current payout settings. Read-only.
export const access='admin';export const methods=['GET'];
const address='trai1qyq44gxlpp0wv2wehu3ld83j8r68l97anqj9n9w69pdeq8zcm06m2q6v6s0n0nc0dstq5kqv0k',base='https://pool.tenrai-technologies.org/api/v1/';
const num=v=>{if(typeof v!=='string'||!/^\d+(\.\d{1,8})?$/.test(v)||!Number.isFinite(Number(v)))throw Error('Invalid amount');return Number(v)};
export default async function(req,res){try{
 const r=await fetch(base+'pool',{timeout_ms:4000});if(!r.ok)throw Error('Pool unavailable');const p=await r.json();if(p.network!=='mainnet'||p.host!=='pool.tenrai-technologies.org')throw Error('Wrong pool');const minimum=num(p.payouts.threshold),interval=p.payouts.interval_minutes;if(minimum<=0||!Number.isInteger(interval)||interval<1)throw Error('Invalid config');
 const config={minimum,interval,enabled:p.payouts.enabled===true,observed:new Date().toISOString()};
 const m=await fetch(base+'miners/'+encodeURIComponent(address),{timeout_ms:4000});
 if(m.status===404)return res.json({...config,status:'not_found',pending:null,paid:null});
 if(!m.ok)return res.json({...config,status:'unavailable',pending:null,paid:null});
 const d=await m.json();if(d.address!==address)throw Error('Wrong address');
 const rate=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
 const workers=(Array.isArray(d.workers)?d.workers:[]).slice(0,200).map(w=>({name:String(w.name||'').slice(0,80),agent:String(w.agent||'').slice(0,100),online:w.online===true,hashrate:rate(w.hashrate),accepted:rate(w.accepted),rejected:rate(w.rejected),stale:rate(w.stale),lastShare:rate(w.last_share)}));
 const payouts=(Array.isArray(d.payouts)?d.payouts:[]).slice(0,20).map(v=>({status:String(v.status||''),amount:num(v.amount),created:rate(v.created_at),transaction:typeof v.transaction==='string'&&/^[a-f0-9]{64,128}$/i.test(v.transaction)?v.transaction:null}));
 return res.json({...config,status:'ok',minimum:num(d.payout_threshold.amount),pending:num(d.unpaid),paid:num(d.paid),unconfirmed:num(d.pending),hashrate:rate(d.hashrate),workersOnline:rate(d.workers_online),workers,payouts});
 }catch{return res.json({status:'unavailable',minimum:null,pending:null,paid:null});}}