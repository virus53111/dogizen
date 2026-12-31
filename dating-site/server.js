require('./build.js')
const http=require('node:http'), fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'public')
const types={'.png':'image/png','.webmanifest':'application/manifest+json','.js':'text/javascript','.html':'text/html; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.xml':'application/xml'}
const files=new Map()
function load(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,entry.name)
    if(entry.isDirectory()) load(file)
    else files.set('/'+path.relative(root,file).split(path.sep).join('/').replace(/index\.html$/,''),file)
  }
}
load(root)
const sources=new Set()
for(const file of files.values()){
 if(!file.endsWith('.html'))continue
 for(const m of fs.readFileSync(file,'utf8').matchAll(/data-source="([a-z-]+)"/g))sources.add(m[1])
}
http.createServer((req,res)=>{
 const [route,query]=req.url.split('?')
 if(route.startsWith('/events/click/')){
   const tag=route.slice('/events/click/'.length)
   if(req.method!=='POST'||!sources.has(tag)||!['https://murdilimax.com','https://www.murdilimax.com'].includes(req.headers.origin))return res.writeHead(403).end()
   req.resume()
   console.log((req.headers['x-site-test']==='1'?'partner_test ':'partner_click ')+tag)
   return res.writeHead(204,{'Cache-Control':'no-store'}).end()
 }
 if(route==='/healthz')return res.end('ok')
 const canonical=route.endsWith('/index.html')?route.slice(0,-10):route+'/'
 if(files.has(canonical))return res.writeHead(301,{Location:canonical+(query?'?'+query:'')}).end()
 const file=files.get(route)
 if(!file)return res.writeHead(404).end('Not found')
 res.writeHead(200,{'Content-Type':types[path.extname(file)],'X-Content-Type-Options':'nosniff','Cache-Control':route==='/max-cat.webp'?'public, max-age=86400':'no-cache'})
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
}).listen(process.env.PORT||10000)

