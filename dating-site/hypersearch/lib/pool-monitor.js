import {db} from 'hatchable';
function amount(v){if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0)return v/1e12; if(typeof v==='string'&&/^\d{1,20}$/.test(v))return Number(v)/1e12;throw Error('invalid amount')}
function number(v){if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('invalid number');return v}
export async function collect(){
 const c=await db.query('SELECT wallet FROM mining_campaign WHERE id=1');const a=c.rows[0]?.wallet;
 if(typeof a!=='string'||!/^qz[1-9A-HJ-NP-Za-km-z]{35,70}$/.test(a))throw Error('No wallet');
 const r=await fetch('https://quantusminer.com/api/miner/'+encodeURIComponent(a),{timeout_ms:5000});
 if(!r.ok)throw Error('Pool unavailable');
 const d=await r.json();if(d.address!==a||!Array.isArray(d.workers)||!Array.isArray(d.payouts))throw Error('unexpected schema');
 const workers=d.workers.slice(0,2000).map(w=>({name:String(w.name??'').slice(0,80),client:String(w.client??'').slice(0,80),hashrate:number(w.hashrate)/1e6,shares:number(w.shares_total),lastSeen:number(w.last_seen)}));
 const observed=new Date().toISOString(), pending=amount(d.pending_balance),flight=amount(d.in_flight),paid=amount(d.paid),shares=number(d.total_shares),hashrate=workers.reduce((s,w)=>s+w.hashrate,0),active=workers.filter(w=>w.hashrate>0&&Date.now()/1000-w.lastSeen<=300).length;
 let historyError=false, history=[], known=[];
 try{
  await db.query("INSERT INTO mining_pool_samples(wallet,bucket,observed_at,hashrate,shares,pending,flight,paid,active) VALUES($1,date_trunc('minute',now()),$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(wallet,bucket) DO UPDATE SET observed_at=EXCLUDED.observed_at,hashrate=EXCLUDED.hashrate,shares=EXCLUDED.shares,pending=EXCLUDED.pending,flight=EXCLUDED.flight,paid=EXCLUDED.paid,active=EXCLUDED.active",[a,observed,hashrate,shares,pending,flight,paid,active]);
  if(workers.length)await db.query("INSERT INTO mining_worker_observations(wallet,name,client,last_share,shares,hashrate) SELECT DISTINCT ON (w.name,w.client) $1,w.name,w.client,to_timestamp(w.last_seen),w.shares,w.hashrate FROM jsonb_to_recordset($2::jsonb) AS w(name text,client text,last_seen double precision,shares bigint,hashrate double precision) ORDER BY w.name,w.client,w.last_seen DESC ON CONFLICT(wallet,name,client) DO UPDATE SET observed_at=now(),last_share=EXCLUDED.last_share,shares=EXCLUDED.shares,hashrate=EXCLUDED.hashrate",[a,JSON.stringify(workers.map(w=>({...w,last_seen:w.lastSeen})))]);
  const [h,k]=await Promise.all([db.query("SELECT observed_at,hashrate,shares,pending,flight,paid,active FROM mining_pool_samples WHERE wallet=$1 AND bucket>now()-interval '24 hours' ORDER BY bucket DESC LIMIT 1440",[a]),db.query("SELECT name,client,first_seen,observed_at,last_share,shares,hashrate FROM mining_worker_observations WHERE wallet=$1 ORDER BY observed_at DESC LIMIT 2000",[a])]);
  history=h.rows.reverse();known=k.rows;
  await db.query("DELETE FROM mining_pool_samples WHERE bucket<now()-interval '30 days'");
 }catch(e){historyError=true;console.error('Pool history unavailable',String(e))}
 return {address:a,observed,pending,flight,paid,shares,hashrate,active,workers,workerCount:d.workers.length,payoutCount:d.payouts.length,payoutMinimum:0.01,history,known,historyError};
}