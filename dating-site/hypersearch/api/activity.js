import {db} from 'hatchable';
export const access='public';
export const methods=['POST'];
export default async function(req,res){
 const b=req.body||{};
 if(b.action==='visit'||b.action==='click'){
  if(b.action==='click'){
   const r=await db.query('SELECT enabled,wallet FROM mining_campaign WHERE id=1');
   if(!r.rows[0]?.enabled||!r.rows[0]?.wallet)return res.status(403).json({error:'Closed'});
  }
  const v=b.action==='visit'?1:0,c=b.action==='click'?1:0;
  await db.query('INSERT INTO mining_daily(day,visits,clicks) VALUES(CURRENT_DATE,$1,$2) ON CONFLICT(day) DO UPDATE SET visits=mining_daily.visits+EXCLUDED.visits,clicks=mining_daily.clicks+EXCLUDED.clicks',[v,c]);
 }else if(b.action==='presence'||b.action==='leave'){
  if(typeof b.id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(b.id))return res.status(400).json({error:'Invalid session'});
  if(b.action==='leave')await db.query('UPDATE mining_presence SET left_at=now() WHERE id=$1',[b.id]);
  else {const label=typeof b.label==='string'?b.label.trim().slice(0,40):'';await db.query('INSERT INTO mining_presence(id,first_seen,label) VALUES($1,now(),$2) ON CONFLICT(id) DO UPDATE SET seen_at=now(),left_at=NULL,label=EXCLUDED.label',[b.id,label]);}
 }else return res.status(400).json({error:'Invalid action'});
 return res.json({ok:true});
}