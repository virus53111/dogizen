import {adminEmail,clearAdminCookie,issueAdminCookie} from './admin.mjs';
import {randomBytes,createHash} from 'node:crypto';
import {createRemoteJWKSet,jwtVerify} from 'jose';
const origin='https://murdilimax.com';
const callback=origin+'/api/google/callback';
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const random=()=>randomBytes(32).toString('base64url');
const digest=s=>createHash('sha256').update(s).digest('hex');
const cookieName='__Host-mx_google';
const clear=cookieName+'=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
export function googleAuth(pool,{clientId,clientSecret}) {
  if(!pool||!clientId||!clientSecret)return null;
  let setup;
  async function prepare(){
    if(!setup)setup=pool.query('CREATE TABLE IF NOT EXISTS mx.google_identities(subject text PRIMARY KEY,account_id uuid UNIQUE NOT NULL REFERENCES mx.accounts(id) ON DELETE CASCADE)').catch(e=>{setup=null;throw e});
    await setup;
  }
  function redirect(res,url,cookies=[]){
    res.writeHead(303,{'Location':url,'Cache-Control':'no-store','Set-Cookie':cookies,'Referrer-Policy':'no-referrer'});res.end();
  }
  return async function handle(req,res,path){
    if(path==='/api/google/start'){
      const state=random(),verifier=random(),nonce=random();
      const challenge=createHash('sha256').update(verifier).digest('base64url');
      const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
      for(const [k,v] of Object.entries({client_id:clientId,redirect_uri:callback,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'}))url.searchParams.set(k,v);
      return redirect(res,url.href,[cookieName+'='+state+'.'+verifier+'.'+nonce+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600']);
    }
    try{
      const query=new URL(req.url,origin).searchParams;
      const match=/(?:^|;\s*)__Host-mx_google=([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})\.([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie||'');
      if(!match||query.get('state')!==match[1]||!query.get('code'))return redirect(res,'/?google=cancelled',[clear]);
      const tokenRes=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:query.get('code'),client_id:clientId,client_secret:clientSecret,redirect_uri:callback,grant_type:'authorization_code',code_verifier:match[2]}),signal:AbortSignal.timeout(10000)});
      if(!tokenRes.ok)throw Error('token');
      const tokens=await tokenRes.json();
      const {payload}=await jwtVerify(tokens.id_token,keys,{issuer:['https://accounts.google.com','accounts.google.com'],audience:clientId});
      if(payload.nonce!==match[3]||payload.email_verified!==true||typeof payload.email!=='string'||typeof payload.sub!=='string'||payload.sub.length>255)throw Error('identity');
      const email=payload.email.trim().toLowerCase();
      if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('email');
      const name=(typeof payload.name==='string'?payload.name.trim():'').slice(0,60)||'Google user';
      await prepare();
      const client=await pool.connect();const session=random();let linked=false;
      try{
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['google:'+payload.sub]);
        let account=(await client.query('SELECT account_id AS id FROM mx.google_identities WHERE subject=$1',[payload.sub])).rows[0];
        if(!account){
          const hash=randomBytes(16).toString('hex')+':'+randomBytes(64).toString('hex');
          account=(await client.query('INSERT INTO mx.accounts(email,password_hash,display_name) VALUES($1,$2,$3) ON CONFLICT(email) DO NOTHING RETURNING id',[email,hash,name])).rows[0];
          const created=Boolean(account);
          if(!account&&email===adminEmail){
            account=(await client.query('SELECT id FROM mx.accounts WHERE email=$1 FOR UPDATE',[email])).rows[0];
            if(account){
              await client.query('UPDATE mx.accounts SET password_hash=$1 WHERE id=$2',[hash,account.id]);
              await client.query('DELETE FROM mx.sessions WHERE account_id=$1',[account.id]);
            }
          }
          if(!account){await client.query('ROLLBACK');return redirect(res,'/?google=existing',[clear]);}
          await client.query('INSERT INTO mx.google_identities(subject,account_id) VALUES($1,$2)',[payload.sub,account.id]);
          if(created) await client.query("INSERT INTO mx.transfers(id,debit,credit,amount) VALUES($1,'test-source',$2,1000000)",['signup:'+account.id,'buyer:'+account.id]);
        }
        await client.query("INSERT INTO mx.sessions VALUES($1,$2,now()+interval '1 day')",[digest(session),account.id]);
        await client.query('COMMIT');linked=true;
      }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
      if(linked)return redirect(res,'/?google=ok',[clear,'mx_account='+session+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400',email===adminEmail?issueAdminCookie(clientSecret,session):clearAdminCookie]);
    }catch(error){console.error('Google sign-in:',error.code||error.name);return redirect(res,'/?google=error',[clear]);}
  };
}

