import {mountAccounts,account} from './accounts.js';
import express from 'express';
import {readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const app=express();app.disable('x-powered-by');
app.use(express.json({limit:'32kb'}));
mountAccounts(app);
app.get('/healthz',(_req,res)=>res.send('ok'));
const chartBundle = new URL('./lightweight-charts.standalone.production.js', import.meta.resolve('lightweight-charts'));
app.get('/trade/chart-library.js', (req, res) => {
 const options = req.query.v === '530' ? { maxAge: '1y', immutable: true } : {};
 res.sendFile(fileURLToPath(chartBundle), options);
});
function tradePolicy(_req, res, next) {
 res.set('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://data-api.binance.vision wss://data-stream.binance.vision wss://stream.bybit.com; frame-ancestors 'none'; base-uri 'none'");
 next();
}
app.use('/trade', tradePolicy);
app.get('/', tradePolicy, (_req, res) => {
 res.set('Cache-Control', 'no-store');
 res.sendFile(fileURLToPath(new URL('./public/trade/index.html', import.meta.url)));
});
app.get('/dex', (_req, res) => {
 res.set('Cache-Control', 'no-cache');
 res.sendFile(fileURLToPath(new URL('./public/index.html', import.meta.url)));
});
const jobs=[];
for(const file of await readdir(new URL('./api/',import.meta.url))){
 if(!file.endsWith('.js'))continue;
 const mod=await import('./api/'+file);
 if(mod.access==='scheduler'){jobs.push({file,mod});continue;}
 app.all('/api/'+file.slice(0,-3),async(req,res)=>{
  if(mod.access!=='public'&&mod.access!=='admin')return res.status(403).json({error:'Restricted'});
  if(mod.methods&&!mod.methods.includes(req.method))return res.status(405).json({error:'Method'});
  try{if(mod.access==='admin'){res.set('Cache-Control','no-store');const a=await account(req);if(!a?.is_admin)return res.status(403).json({error:'Restricted'});if(req.method!=='GET'&&req.headers.origin!=='https://murdilimax.com')return res.status(403).json({error:'Origin'});}await mod.default(req,res);}catch(e){console.error(file,e.message);if(!res.headersSent)res.status(503).json({error:'Service unavailable'});}
 });
}
app.use('/api',(_req,res)=>res.status(404).json({error:'Not found'}));
app.get('/index.html',(_req,res)=>res.redirect(301,'/'));
app.use(express.static(fileURLToPath(new URL('./public/',import.meta.url)),{
 setHeaders(res,path){
  if(path.endsWith('.html'))res.setHeader('Cache-Control','public,max-age=0,must-revalidate');
  else if(/\.(css|m?js)$/.test(path)&&typeof res.req.query.v==='string'&&/^\d+$/.test(res.req.query.v))res.setHeader('Cache-Control','public,max-age=31536000,immutable');
  else if(/\.(png|jpe?g|webp|svg|ico)$/i.test(path))res.setHeader('Cache-Control','public,max-age=604800');
 }
}));
let busy=false;
async function refresh(){
 if(busy||!process.env.DATABASE_URL)return;
 busy=true;
 try{for(const {file,mod} of jobs){try{let status=200,body;await mod.default({method:'POST'},{status(n){status=n;return this},json(v){body=v;return this}});if(status>=400)throw Error('HTTP '+status);const results=Array.isArray(body?.results)?body.results:null;console.log('Scheduled job finished',file,results?JSON.stringify({working:results.filter(x=>!x.error).length,total:results.length}):'');}catch(e){console.error('Scheduled job failed',file,e.message);}}}finally{busy=false;}
}
setTimeout(refresh,15000).unref();
setInterval(refresh,3600000).unref();
app.listen(Number(process.env.PORT)||10000,'0.0.0.0');
