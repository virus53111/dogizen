import https from 'node:https';
import http from 'node:http';
const upstream = new URL('https://qubic-hypersearch.hatchable.site');
const hop = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade']);
http.createServer((req,res)=>{
 console.log('request',req.method,req.headers.host,req.url?.split('?')[0]);
 if(req.url?.split('?')[0]==='/healthz'){res.writeHead(200,{'content-type':'text/plain'});return res.end('ok');}
 if(!req.url?.startsWith('/') || req.url.startsWith('//')){res.writeHead(400);return res.end();}
 const headers={};
 for(const [k,v] of Object.entries(req.headers)) if(!hop.has(k)&&!['host','cookie','authorization','referer','origin','forwarded'].includes(k)&&!k.startsWith('x-forwarded-')) headers[k]=v;
 headers.host=upstream.host;
 headers['x-forwarded-host']=upstream.host;
 headers['x-forwarded-proto']='https';
 if(req.headers.origin==='https://murdilimax.com'||req.headers.origin==='https://www.murdilimax.com') headers.origin=upstream.origin;
 const proxy=https.request({hostname:upstream.hostname,port:443,path:req.url,method:req.method,headers,timeout:30000},reply=>{
 const out={};
 for(const [k,v] of Object.entries(reply.headers)) if(!hop.has(k)&&k!=='set-cookie') out[k]=v;
 if(typeof out.location==='string' && out.location.startsWith(upstream.origin+'/')) out.location=out.location.slice(upstream.origin.length);
 console.log('upstream status',reply.statusCode); res.writeHead(reply.statusCode||502,out);reply.pipe(res);
 });
 proxy.on('timeout',()=>proxy.destroy(new Error('timeout')));
 proxy.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'content-type':'text/plain'});res.end('HyperSearch upstream unavailable');});
 req.on('aborted',()=>proxy.destroy());req.pipe(proxy);
}).listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('HyperSearch proxy listening'));
