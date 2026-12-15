import {adminEmail,clearAdminCookie,hasAdminProof,serveAdmin} from './admin.mjs';
import {serveBoard} from './classifieds/api.mjs';
import {createServer} from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {openLedger} from './ledger.mjs';
import {categories} from './categories.mjs';
import {marketApi} from './market-api.mjs';
import {cryptoPay} from './crypto-pay.mjs';
import {googleAuth} from './google-auth.mjs';

let handleMarket,pool,payments;
if (process.env.MX_MARKET_DATABASE_URL) {
  const {default:pg} = await import('pg');
  pool = new pg.Pool({connectionString:process.env.MX_MARKET_DATABASE_URL,max:4,connectionTimeoutMillis:10000});
  pool.on('error',error=>console.error('Market connection:',error.code||error.name));
  if (process.env.MX_CRYPTO_PAY_TOKEN) payments=cryptoPay({token:process.env.MX_CRYPTO_PAY_TOKEN});
  handleMarket = marketApi(pool,{secure:Boolean(process.env.RENDER),payments});
}

const google=googleAuth(pool,{clientId:process.env.MX_GOOGLE_CLIENT_ID,clientSecret:process.env.MX_GOOGLE_CLIENT_SECRET});
const port = Number(process.env.PORT || 4178);
const sessions = new Map();
const lifetime = 60 * 60 * 1000;
const fixture = {advertiser:'advertiser', worker:'worker'};
const assets = new Map([
  ['/ads/', ['text/html', 'index.html']],
  ['/app.css', ['text/css', 'app.css']],
  ['/app.js', ['text/javascript', 'app.js']],
  ['/categories.mjs', ['text/javascript', 'categories.mjs']],
  ['/robots.txt', ['text/plain', 'robots.txt']],
  ['/sitemap.xml', ['application/xml', 'sitemap.xml']]
].map(([path,[type,file]]) => [path,[type,readFileSync(new URL(file,import.meta.url))]]));

function reply(res, code, payload) {
  res.writeHead(code, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(payload));
}
function getSession(req, res) {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.expires <= now) {
      session.ledger.close();
      sessions.delete(id);
    }
  }
  const id = /(?:^|;\s*)mx_sandbox=([a-f0-9-]{36})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  if (sessions.has(id)) return sessions.get(id);
  if (sessions.size >= 100) return null;
  const ledger = openLedger();
  ledger.issueTestCredit(fixture.advertiser, 1000000, randomUUID());
  const session = {ledger, tasks:[], expires:now + lifetime};
  const key = randomUUID();
  sessions.set(key, session);
  const secure = process.env.RENDER || req.socket.encrypted ? '; Secure' : '';
  res.setHeader('Set-Cookie', 'mx_sandbox=' + key + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=3600' + secure);
  return session;
}

async function bytes(req, limit = 16000) {
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    if (length > limit) throw Error('Запрос слишком большой');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function body(req, limit) {
  return JSON.parse((await bytes(req,limit)).toString('utf8'));
}

export const server = createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  if (process.env.RENDER) res.setHeader('Strict-Transport-Security','max-age=31536000');
  if (['/admin','/admin/','/admin/app.js','/api/admin/overview','/api/admin/curated'].includes(path))
    return serveAdmin(req,res,{pool,handleMarket,body,secret:process.env.MX_GOOGLE_CLIENT_SECRET,reply,path});
  if (['/api/google/start','/api/google/callback'].includes(path) && req.method==='GET') {
    if (!google) return reply(res,503,{error:'Google OAuth не настроен.'});
    return google(req,res,path);
  }
  if ((path==='/'||path==='/board'||path.startsWith('/board/')) && await serveBoard(req,res,{pool,handleMarket,body,reply})) return;
  if (path === '/healthz') return reply(res,200,{ok:true,service:'murdilimax-ads'});
  if (path === '/campaign-collage.webp' && ['GET','HEAD'].includes(req.method)) {
    try {
      const art=readFileSync(new URL('campaign-collage.webp',import.meta.url));
      res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'public, max-age=86400'});
      return res.end(req.method==='HEAD'?undefined:art);
    } catch { return reply(res,404,{error:'Image unavailable'}); }
  }
  if ((req.method === 'GET' || req.method === 'HEAD') && assets.has(path)) {
    const [type,data] = assets.get(path);
    if (path === '/ads/') res.setHeader('X-Robots-Tag','noindex');
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-cache'});
    return res.end(req.method === 'HEAD' ? undefined : data);
  }
  if (path === '/api/crypto-pay/webhook' && req.method === 'POST' && payments) {
    let id;
    try { id=payments.invoiceFromWebhook(await bytes(req),req.headers['crypto-pay-api-signature']); }
    catch { return reply(res,403,{error:'Invalid notification'}); }
    if (!id) return reply(res,200,{ok:true});
    try {
      const {rows:[row]}=await pool.query('SELECT id,cents,paid_at FROM mx.placements WHERE invoice_id=$1',[id]);
      if (!row) return reply(res,503,{error:'Invoice unavailable'});
      if (!row.paid_at && await payments.verifyPayment({id,reference:row.id,cents:row.cents}))
        await pool.query('UPDATE mx.placements SET paid_at=now() WHERE id=$1 AND paid_at IS NULL',[row.id]);
      return reply(res,200,{ok:true});
    } catch { return reply(res,503,{error:'Verification unavailable'}); }
  }
  if (path === '/api/placements' && req.method === 'GET' && payments) {
    try {
      const {rows}=await pool.query(`SELECT title,description FROM mx.placements
        WHERE paid_at > now()-interval '7 days' ORDER BY paid_at DESC LIMIT 10`);
      return reply(res,200,{items:rows});
    } catch { return reply(res,503,{error:'Placements unavailable'}); }
  }
  if (path.startsWith('/api/account/')) {
    if (!handleMarket) return reply(res,503,{error:'Постоянные кабинеты пока недоступны.'});
    if (!['GET','POST'].includes(req.method)) return reply(res,405,{error:'Метод недоступен'});
    if (req.method === 'POST' && (!req.headers['content-type']?.startsWith('application/json') ||
      ['cross-site','same-site'].includes(req.headers['sec-fetch-site']) ||
      (req.headers.origin && !['https://'+req.headers.host,'http://'+req.headers.host].includes(req.headers.origin)))) return reply(res,403,{error:'Запрос отклонён'});
    let input;
    try { if (req.method === 'POST') input=await body(req); }
    catch { return reply(res,400,{error:'Некорректный запрос'}); }
    try {
      const route=path.slice('/api/account/'.length);
      if (req.method==='POST' && ['login','register'].includes(route) &&
          typeof input?.email==='string' && input.email.trim().toLowerCase()===adminEmail)
        return reply(res,403,{error:'Для этого адреса используйте вход через Google.'});
      // Marketplace is a test-only environment; no deposits or withdrawals.
      if (route==='placement' && req.method==='POST' && input?.action!=='check') return reply(res,403,{error:'Новые платные объявления отключены.'});
      const {cookie,...payload}=await handleMarket({
        method:req.method,route,input,cookies:req.headers.cookie
      });
      if (cookie) res.setHeader('Set-Cookie',route==='logout'?[cookie,clearAdminCookie]:cookie);
      const admin=route==='session'&&payload.account?.email?.toLowerCase()===adminEmail&&
        hasAdminProof(req.headers.cookie,process.env.MX_GOOGLE_CLIENT_SECRET);
      return reply(res,200,route==='session'?{...payload,admin,googleAvailable:Boolean(google)}:payload);
    } catch (error) {
      if (!error.status) console.error('Market request:',error.code||error.name);
      return reply(res,error.status||503,{error:error.status?error.message:'Сервис временно недоступен.'});
    }
  }
  if (path !== '/api/sandbox') return reply(res,404,{error:'Страница не найдена'});
  if (process.env.RENDER) return reply(res,404,{error:'Раздел заданий недоступен.'});
  if (req.method !== 'GET' && req.method !== 'POST') return reply(res,405,{error:'Метод недоступен'});
  if (req.method === 'POST' && (!req.headers['content-type']?.startsWith('application/json') ||
      req.headers['sec-fetch-site'] === 'cross-site')) return reply(res,403,{error:'Запрос отклонён'});
  let input;
  try { if (req.method === 'POST') input = await body(req); }
  catch { return reply(res,400,{error:'Некорректный запрос'}); }
  const session = getSession(req,res);
  if (!session) return reply(res,503,{error:'Все тестовые сеансы заняты. Повторите позже.'});
  const {ledger,tasks} = session;
  try {
    if (req.method === 'POST') {
      if (input?.action === 'create') {
        if (tasks.length >= 30) return reply(res,400,{error:'Лимит кампаний в тестовом сеансе'});
        const {title,instruction,reward,category = 'other'} = input;
        if (!Object.hasOwn(categories,category)) return reply(res,400,{error:'Выберите категорию задания.'});
        const {id,cost,fee} = ledger.create({advertiser:fixture.advertiser,title,instruction,reward,slots:1});
        tasks.unshift({id,title,instruction,reward,cost,fee,category,state:'open'});
      } else {
        const task = tasks.find(item => item.id === input?.id);
        if (!task) return reply(res,404,{error:'Задание не найдено'});
        if (input.action === 'reserve') {
          task.deadline = ledger.reserve(task.id,fixture.worker);
          task.state = 'reserved';
        } else if (input.action === 'cancel') {
          ledger.cancel(task.id,fixture.advertiser);
          task.state = 'cancelled';
        } else if (input.action === 'submit') {
          ledger.submit(task.id,fixture.worker,input.evidence);
          task.evidence = input.evidence;
          task.state = 'submitted';
        } else if (input.action === 'revise') {
          task.deadline = ledger.requestRevision(task.id,fixture.advertiser,fixture.worker,input.note);
          task.reviewNote = input.note;
          task.state = 'reserved';
        } else if (input.action === 'approve' || input.action === 'reject') {
          if (input.action === 'reject' && (typeof input.note !== 'string' || !input.note.trim() || input.note.length > 2000))
            return reply(res,400,{error:'Укажите причину отклонения.'});
          ledger.review(task.id,fixture.advertiser,fixture.worker,input.action === 'approve',input.note || '');
          task.reviewNote = input.note || '';
          task.state = input.action === 'approve' ? 'approved' : 'rejected';
        } else return reply(res,400,{error:'Действие недоступно'});
      }
    }
    return reply(res,200,{tasks,advertising:ledger.balances(fixture.advertiser).advertising,earnings:ledger.balances(fixture.worker).earnings});
  } catch (error) {
    const messages = {
      'Insufficient funds or account limit':'Недостаточно тестовых средств.',
      'Invalid amount':'Укажите корректную сумму.',
      'Invalid campaign text':'Проверьте название и инструкцию.',
      'Invalid report':'Добавьте отчёт.',
      'Invalid review note':'Укажите, что нужно доработать.',
      'No available slots':'Задание уже зарезервировано.',
      'Campaign cancelled':'Кампания отменена.',
      'Campaign has active reports':'Кампанию с активным резервом или отчётом отменить нельзя.',
      'No report awaiting review':'Этот отчёт уже обработан.',
      'Reservation expired or report already submitted':'Резерв истёк или отчёт уже отправлен.'
    };
    return reply(res,400,{error:messages[error.message] || 'Операцию выполнить не удалось.'});
  }
});
server.listen(port,'0.0.0.0');

