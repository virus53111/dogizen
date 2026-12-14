import {createHash, randomBytes, scrypt as derive, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {categories} from './categories.mjs';

const scrypt = promisify(derive);
const digest = value => createHash('sha256').update(value).digest('hex');
const randomToken = () => randomBytes(32).toString('base64url');
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const lifetime = 60 * 60 * 24;
const dummySalt = 'b7a24cb2bc1f26ed8de29816cafe7da9';
const sessionSql = `SELECT a.id,a.email,a.display_name AS "displayName"
  FROM mx.sessions s JOIN mx.accounts a ON a.id=s.account_id
  WHERE s.token_hash=$1 AND s.expires_at>now()`;

function failure(status,message) {
  return Object.assign(new Error(message),{status});
}
function details(input) {
  const email = typeof input?.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = input?.password;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof password !== 'string' || password.length < 12 || Buffer.byteLength(password) > 256)
    throw failure(400,'Проверьте адрес и пароль. Пароль должен содержать от 12 символов.');
  return {email,password};
}

export function marketApi(pool,{secure = true, payments} = {}) {
  let authenticating = 0;
  const cookie = (token,age=lifetime) =>
    'mx_account='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secure?'; Secure':'');
  return async function handle({method,route,input,cookies}) {
    const raw = /(?:^|;\s*)mx_account=([A-Za-z0-9_-]{43})(?:;|$)/.exec(cookies || '')?.[1];
    if (method === 'POST' && ['register','login'].includes(route)) {
      if (authenticating >= 4) throw failure(429,'Слишком много попыток. Повторите позже.');
      authenticating++;
      try {
        const {email,password} = details(input);
        const token = randomToken();
        let account;
        if (route === 'register') {
          const name = typeof input.displayName === 'string' ? input.displayName.trim() : '';
          if (name.length < 2 || name.length > 60) throw failure(400,'Имя должно содержать от 2 до 60 символов.');
          const salt = randomBytes(16).toString('hex');
          const key = await scrypt(password,salt,64);
          const client = await pool.connect();
          try {
            await client.query('BEGIN');
            const result = await client.query(`INSERT INTO mx.accounts(email,password_hash,display_name)
              VALUES($1,$2,$3) ON CONFLICT(email) DO NOTHING RETURNING id,email,display_name AS "displayName"`,
              [email,salt+':'+key.toString('hex'),name]);
            account = result.rows[0];
            if (!account) throw failure(409,'Регистрация с этим адресом недоступна.');
            await client.query(`INSERT INTO mx.transfers(id,debit,credit,amount)
              VALUES($1,'test-source',$2,1000000)`,['signup:'+account.id,'buyer:'+account.id]);
            await client.query(`INSERT INTO mx.sessions VALUES($1,$2,now()+interval '1 day')`,[digest(token),account.id]);
            await client.query('COMMIT');
          } catch(error) {
            await client.query('ROLLBACK');
            throw error;
          } finally {
            client.release();
          }
        } else {
          const result = await pool.query(`SELECT id,email,display_name AS "displayName",password_hash
            FROM mx.accounts WHERE email=$1`,[email]);
          const [salt,saved] = result.rows[0]?.password_hash.split(':') || [dummySalt,'0'.repeat(128)];
          const actual = await scrypt(password,salt,64);
          if (!timingSafeEqual(actual,Buffer.from(saved,'hex')) || !result.rows[0])
            throw failure(401,'Проверьте адрес и пароль.');
          const {password_hash,...record} = result.rows[0];
          account = record;
          await pool.query(`INSERT INTO mx.sessions VALUES($1,$2,now()+interval '1 day')`,[digest(token),account.id]);
        }
        return {account,cookie:cookie(token)};
      } finally {
        authenticating--;
      }
    }
    const account = raw ? (await pool.query(sessionSql,[digest(raw)])).rows[0] : null;
    if (method === 'GET' && route === 'session') return {account,cryptoPayments:Boolean(payments)};
    if (method === 'POST' && route === 'logout') {
      if (raw) await pool.query('DELETE FROM mx.sessions WHERE token_hash=$1',[digest(raw)]);
      return {account:null,cookie:cookie('',0)};
    }
    if (!account) throw failure(401,'Войдите в аккаунт.');
    if (route === 'placement' && payments) {
      if (method === 'GET') {
        const {rows}=await pool.query(`SELECT id,title,cents,invoice_id,created_at,checkout_url AS "checkoutUrl",paid_at AS "paidAt"
          FROM mx.placements WHERE owner_id=$1 ORDER BY created_at DESC LIMIT 20`,[account.id]);
        const recent=rows.filter(row=>row.invoice_id&&!row.paidAt&&Date.now()-new Date(row.created_at).getTime()<3600000).slice(0,3);
        await Promise.allSettled(recent.map(async row=>{
          if (await payments.verifyPayment({id:Number(row.invoice_id),reference:row.id,cents:row.cents})) {
            const result=await pool.query(`UPDATE mx.placements SET paid_at=coalesce(paid_at,now())
              WHERE id=$1 RETURNING paid_at`,[row.id]);
            row.paidAt=result.rows[0].paid_at;
          }
        }));
        return {items:rows.map(({invoice_id,created_at,...item})=>item)};
      }
      if (input?.action === 'check') {
        if (!uuid.test(input.id||'')) throw failure(400,'Некорректный счёт.');
        const row=(await pool.query('SELECT * FROM mx.placements WHERE id=$1 AND owner_id=$2',[input.id,account.id])).rows[0];
        if (!row?.invoice_id) throw failure(404,'Счёт не найден.');
        const paid=Boolean(row.paid_at)||await payments.verifyPayment({id:Number(row.invoice_id),reference:row.id,cents:row.cents});
        if (paid) await pool.query('UPDATE mx.placements SET paid_at=now() WHERE id=$1 AND paid_at IS NULL',[row.id]);
        return {paid};
      }
      const {title,description}=input||{};
      if (typeof title!=='string'||typeof description!=='string'||!title.trim()||!description.trim()||
          title.length>120||description.length>500) throw failure(400,'Укажите название и текст объявления.');
      const recent=await pool.query("SELECT count(*)::int AS total FROM mx.placements WHERE owner_id=$1 AND created_at>now()-interval '30 minutes'",[account.id]);
      if (recent.rows[0].total>=5) throw failure(429,'Слишком много счетов. Повторите позже.');
      const row=(await pool.query(`INSERT INTO mx.placements(owner_id,title,description,cents)
        VALUES($1,$2,$3,500) RETURNING id,cents`,[account.id,title.trim(),description.trim()])).rows[0];
      const invoice=await payments.createInvoice({reference:row.id,cents:row.cents});
      await pool.query('UPDATE mx.placements SET invoice_id=$1,checkout_url=$2 WHERE id=$3',[invoice.id,invoice.url,row.id]);
      return {id:row.id,checkoutUrl:invoice.url};
    }
    if (method === 'GET' && route === 'market') {
      const {rows} = await pool.query(`
        SELECT c.id,c.title,c.instruction,c.category,c.reward::int,c.fee::int,
          (c.owner_id=$1) AS mine,a.display_name AS owner,
          coalesce(r.state,CASE WHEN NOT (c.owner_id=$1) AND c.state='open' AND EXISTS (
            SELECT 1 FROM mx.reports busy WHERE busy.campaign_id=c.id AND
              (busy.state='submitted' OR (busy.state IN ('reserved','revision') AND busy.deadline>now()))
          ) THEN 'occupied' ELSE c.state END) AS state,
          r.id AS "reportId",r.deadline,r.evidence,r.review_note AS "reviewNote"
        FROM mx.campaigns c JOIN mx.accounts a ON a.id=c.owner_id
        LEFT JOIN LATERAL (
          SELECT rr.* FROM mx.reports rr WHERE rr.campaign_id=c.id AND
            (rr.worker_id=$1 OR (c.owner_id=$1 AND rr.state IN ('submitted','approved','revision')))
          ORDER BY (rr.state='submitted') DESC, rr.deadline DESC LIMIT 1
        ) r ON true
        WHERE c.state='open' OR c.owner_id=$1 OR r.worker_id=$1
        ORDER BY c.created_at DESC LIMIT 100`,[account.id]);
      const balances = (await pool.query('SELECT mx.balance($1)::int AS advertising,mx.balance($2)::int AS earnings',
        ['buyer:'+account.id,'worker:'+account.id])).rows[0];
      const history = (await pool.query(`
        SELECT id, amount::int, created_at AS "createdAt",
          CASE WHEN credit IN ($1,$2) THEN 'credit' ELSE 'debit' END AS direction,
          CASE WHEN $2 IN (debit,credit) THEN 'earnings' ELSE 'advertising' END AS wallet
        FROM mx.transfers WHERE debit IN ($1,$2) OR credit IN ($1,$2)
        ORDER BY created_at DESC,id DESC LIMIT 50`,['buyer:'+account.id,'worker:'+account.id])).rows;
      return {account,tasks:rows,history,...balances};
    }
    if (method !== 'POST' || route !== 'market') throw failure(404,'Действие недоступно.');
    try {
      if (input?.action === 'create') {
        const {title,instruction,reward,category} = input;
        if (typeof title !== 'string' || typeof instruction !== 'string' || !title.trim() || !instruction.trim() ||
          title.length>120 || instruction.length>3000 || !Number.isSafeInteger(reward) ||
          reward<1 || reward>700000 || !Object.hasOwn(categories,category)) throw failure(400,'Проверьте данные задания.');
        await pool.query('SELECT mx.publish($1,$2,$3,$4,$5)',[account.id,category,title,instruction,reward]);
      } else {
        if (!uuid.test(input?.id || '')) throw failure(400,'Выберите задание.');
        const {action,id,evidence,reportId,note} = input;
        if (action === 'reserve') await pool.query('SELECT mx.claim($1,$2)',[id,account.id]);
        else if (action === 'submit') {
          if (typeof evidence !== 'string' || !evidence.trim() || evidence.length>3000) throw failure(400,'Заполните отчёт.');
          await pool.query('SELECT mx.submit($1,$2,$3)',[id,account.id,evidence]);
        } else {
          const decision = {approve:'approved',reject:'rejected',revise:'revision'}[action];
          if (!decision || !uuid.test(reportId || '') || (note != null && typeof note !== 'string') || note?.length>2000)
            throw failure(400,'Проверьте данные отчёта.');
          await pool.query('SELECT mx.review($1,$2,$3,$4,$5)',[id,account.id,reportId,decision,note ?? null]);
        }
      }
    } catch (error) {
      if (error.code === 'P0001') throw failure(409,'Не удалось выполнить действие. Проверьте баланс и текущий статус задания.');
      throw error;
    }
    return handle({method:'GET',route:'market',cookies});
  };
}
