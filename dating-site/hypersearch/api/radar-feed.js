import {db} from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function(req,res){const items=await db.query('SELECT url,title,source,category,published_at FROM radar_items ORDER BY published_at DESC LIMIT 150');const checks=await db.query('SELECT * FROM radar_checks ORDER BY source');res.json({items:items.rows,checks:checks.rows});}