import http from 'node:http';
const upstream='https://qubic-hypersearch.hatchable.site';
http.createServer((req,res)=>{
 if(req.url?.split('?')[0]==='/healthz'){res.writeHead(200,{'content-type':'text/plain'});return res.end('ok');}
 if(req.url?.split('?')[0]==='/sw.js'){res.writeHead(200,{'content-type':'application/javascript','cache-control':'no-store'});return res.end("self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.registration.unregister()));");}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
 const path=req.url?.startsWith('/')&&!req.url.startsWith('//')?req.url:'/';
 res.writeHead(302,{'location':upstream+path,'cache-control':'no-store'});res.end();
}).listen(Number(process.env.PORT)||10000,'0.0.0.0');
