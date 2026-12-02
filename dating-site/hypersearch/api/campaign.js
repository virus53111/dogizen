import {db} from 'hatchable';
export const access='public';
export default async function(req,res){
 if(req.method!=='GET')return res.status(405).json({error:'Method'});
 const r=await db.query('SELECT wallet,enabled FROM mining_campaign WHERE id=1');
 return res.json(r.rows[0]||{wallet:'',enabled:false});
}