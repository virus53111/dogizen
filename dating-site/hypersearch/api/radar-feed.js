import {db} from '../db.js';
export const access = 'public';
export const methods = ['GET'];
export default async function(req,res){const items=await db.query('SELECT url,title,source,category,published_at FROM (SELECT url,title,source,category,published_at,row_number() OVER (PARTITION BY category ORDER BY published_at DESC) AS rn FROM radar_items) ranked WHERE rn<=100 ORDER BY published_at DESC');const checks=await db.query('SELECT * FROM radar_checks ORDER BY source');res.json({items:items.rows,checks:checks.rows});}