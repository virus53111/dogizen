import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {serveBoard} from './api.mjs';

const schema=readFileSync(new URL('schema.sql',import.meta.url),'utf8');
const categories=[...schema.matchAll(/\('([a-z-]+)','(\{[^']+\})'\)/g)]
  .map(([,slug,names])=>({slug,names:JSON.parse(names)}));

function reply(res,status,data) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
  res.end(JSON.stringify(data));
}
createServer(async (req,res)=>{
  const {pathname}=new URL(req.url,'http://127.0.0.1');
  if (pathname==='/board/api/catalog') return reply(res,200,{categories,items:[]});
  if (pathname==='/api/account/session') return reply(res,200,{account:null});
  if (!await serveBoard(req,res,{reply})) reply(res,404,{error:'Доступно на основном сайте'});
}).listen(4186,'127.0.0.1');
