import {db} from 'hatchable';
export const access='admin';
export default async function(req,res){
 if(req.method==='PUT'){
  const b=req.body||{};
  if(typeof b.wallet!=='string'||typeof b.enabled!=='boolean'||(b.wallet&&!/^qz[1-9A-HJ-NP-Za-km-z]{35,70}$/.test(b.wallet))||(b.enabled&&!b.wallet))return res.status(400).json({error:'Invalid wallet or settings'});
  await db.query('UPDATE mining_campaign SET wallet=$1,enabled=$2 WHERE id=1',[b.wallet,b.enabled]);
  return res.json({ok:true});
 }
 if(req.method!=='GET')return res.status(405).json({error:'Method'});
 const [settings,totals,online,history,sessions]=await Promise.all([
  db.query('SELECT wallet,enabled FROM mining_campaign WHERE id=1'),
  db.query('SELECT COALESCE(sum(visits),0) AS visits,COALESCE(sum(clicks),0) AS clicks FROM mining_daily'),
  db.query("SELECT count(*) AS count FROM mining_presence WHERE left_at IS NULL AND seen_at>now()-interval '90 seconds'"),
  db.query('SELECT day,visits,clicks FROM mining_daily ORDER BY day DESC LIMIT 30'),
  db.query("SELECT id,label,first_seen,seen_at,left_at,(left_at IS NULL AND seen_at>now()-interval '90 seconds') AS online FROM mining_presence ORDER BY seen_at DESC LIMIT 500")
 ]);
 await db.query("DELETE FROM mining_presence WHERE seen_at<now()-interval '30 days'");
 return res.json({settings:settings.rows[0],totals:totals.rows[0],online:online.rows[0].count,history:history.rows,sessions:sessions.rows});
}