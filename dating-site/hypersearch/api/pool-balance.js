import {collect} from '../lib/pool-monitor.js';
export const access='admin';export const methods=['GET'];
export default async function(req,res){try{return res.json(await collect())}catch(e){return res.status(502).json({error:'Pool response unavailable or invalid'})}}