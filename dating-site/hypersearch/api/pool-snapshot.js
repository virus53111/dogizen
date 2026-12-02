import {collect} from '../lib/pool-monitor.js';
export const access='scheduler';export const methods=['POST'];
export default async function(req,res){try{const d=await collect();return res.json({ok:!d.historyError,workers:d.workerCount})}catch(e){return res.status(502).json({error:'Pool unavailable'})}}