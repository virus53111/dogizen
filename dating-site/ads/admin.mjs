import {archivedCuratedIds,curatedListings,setCuratedArchived} from './classifieds/curated.mjs';
import {createHmac,timingSafeEqual} from 'node:crypto';
import {readFileSync} from 'node:fs';

export const adminEmail='dshtriters@gmail.com';
const cookieName='__Host-mx_admin';
const cookieFlags='; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=';
const lifetime=1800;
export const clearAdminCookie=cookieName+'='+cookieFlags+'0';
const signature=(secret,session,expires)=>createHmac('sha256',secret)
  .update('murdilimax-admin-v1:'+session+':'+expires).digest('base64url');

export function issueAdminCookie(secret,session,now=Date.now()) {
  const expires=Math.floor(now/1000)+lifetime;
  return cookieName+'='+expires+'.'+signature(secret,session,expires)+cookieFlags+lifetime;
}

export function hasAdminProof(cookies,secret,now=Date.now()) {
  if (!secret) return false;
  const session=/(?:^|;\s*)mx_account=([A-Za-z0-9_-]{43})(?:;|$)/.exec(cookies||'')?.[1];
  const proof=/(?:^|;\s*)__Host-mx_admin=(\d{10})\.([A-Za-z0-9_-]{43})(?:;|$)/.exec(cookies||'');
  if (!session||!proof||Number(proof[1])<=Math.floor(now/1000)) return false;
  return timingSafeEqual(Buffer.from(proof[2]),Buffer.from(signature(secret,session,proof[1])));
}

export async function isAdmin(cookies,secret,handleMarket) {
  if (!handleMarket||!hasAdminProof(cookies,secret)) return false;
  const {account}=await handleMarket({method:'GET',route:'session',cookies});
  return account?.email?.toLowerCase()===adminEmail;
}

export async function serveAdmin(req,res,{pool,handleMarket,body,secret,reply,path}) {
  res.setHeader('Cache-Control','private, no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  const editing=path==='/api/admin/curated';
  if (!(editing?req.method==='POST':['GET','HEAD'].includes(req.method))) {
    reply(res,405,{error:'Метод недоступен'});return;
  }
  try {
    if (!pool||!await isAdmin(req.headers.cookie,secret,handleMarket)) {
      reply(res,403,{error:'Для доступа войдите через Google под аккаунтом администратора.'});return;
    }
    if(editing){
      if(req.headers.origin!=='https://murdilimax.com'||
        ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])||
        !req.headers['content-type']?.startsWith('application/json')){
        reply(res,403,{error:'Запрос отклонён'});return;
      }
      let input;
      try{input=await body(req,1024);}catch{reply(res,400,{error:'Некорректный запрос'});return;}
      if(!curatedListings.some(item=>item.id===input?.id)||typeof input?.archived!=='boolean'){
        reply(res,400,{error:'Некорректное объявление'});return;
      }
      await setCuratedArchived(pool,input.id,input.archived);
      reply(res,200,{ok:true});return;
    }
    if (path==='/api/admin/overview') {
      const [archived,stats,recent]=await Promise.all([
        archivedCuratedIds(pool),
        pool.query("SELECT count(*) FILTER (WHERE status='active')::int AS active, count(*) FILTER (WHERE status='archived')::int AS archived FROM classifieds.listings"),
        pool.query('SELECT id,title,city,country,status,created_at AS "createdAt" FROM classifieds.listings ORDER BY created_at DESC,id LIMIT 50')
      ]);
      if (req.method==='HEAD') {res.writeHead(200);res.end();return;}
      const curated=curatedListings.map(({id,title,city,country})=>({id,title,city,country,archived:archived.has(id)}));
      const totals=stats.rows[0];
      reply(res,200,{stats:{active:totals.active+curated.length-archived.size,archived:totals.archived+archived.size},
        items:recent.rows,curated});return;
    }
    const script=path==='/admin/app.js';
    const file=readFileSync(new URL(script?'admin.js':'admin.html',import.meta.url));
    res.writeHead(200,{'Content-Type':(script?'text/javascript':'text/html')+'; charset=utf-8'});
    res.end(req.method==='HEAD'?undefined:file);
  } catch(error) {
    console.error('Admin request:',error.code||error.name);
    reply(res,503,{error:'Панель временно недоступна'});
  }
}
