import {archivedCuratedIds,curatedListings} from './curated.mjs';
import {readFileSync} from 'node:fs';

import {gunzipSync} from 'node:zlib';

const placesJson=gunzipSync(readFileSync(new URL('places.json.gz',import.meta.url)));
const places=JSON.parse(placesJson);
const cityAliases=[
  ['rīga','riga','рига'],['vilnius','вильнюс'],['tallinn','таллин','таллинн'],
  ['kaunas','каунас'],['daugavpils','даугавпилс'],['tartu','тарту'],
  ['liepāja','liepaja','лиепая'],['klaipėda','klaipeda','клайпеда'],['pärnu','parnu','пярну']
];
const aliasesFor=name=>cityAliases.find(group=>group.includes(name))||[name];
const assets=new Map([
  ['/board/places.json',['application/json','places.json']],
  ['/',['text/html','index.html']],
  ['/board/app.js',['text/javascript','app.js']],
  ['/board/style.css',['text/css','style.css']],
  ['/board/editorial.css',['text/css','editorial.css']],
  ['/board/editorial-hero.webp',['image/webp','editorial-hero.webp']],
  ...['property','electronics','home','fashion','services','vehicles','jobs','sport','free'].map(category=>{
    const file='editorial-'+category+'.webp';
    return ['/board/'+file,['image/webp',file]];
  }),
  ['/board/hero.webp',['image/webp','hero.webp']],
  ['/board/categories.webp',['image/webp','categories.webp']]
]);
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const valid=(value,min,max)=>typeof value==='string' && value.trim().length>=min && value.length<=max;

export async function serveBoard(req,res,{pool,handleMarket,body,reply}) {
  const url=new URL(req.url,'http://localhost');
  const {pathname:path}=url;
  if ((path==='/board'||path==='/board/') && ['GET','HEAD'].includes(req.method)) {
    res.writeHead(308,{Location:'/'+url.search});res.end();return true;
  }
  if (assets.has(path) && ['GET','HEAD'].includes(req.method)) {
    const [type,file]=assets.get(path);
    try {
      const data=file==='places.json'?placesJson:readFileSync(new URL(file,import.meta.url));
      res.writeHead(200,{'Content-Type':type+(type.startsWith('text/')?'; charset=utf-8':''),'Cache-Control':'no-cache'});
      res.end(req.method==='HEAD'?undefined:data);
    } catch { reply(res,404,{error:'Файл не найден'}); }
    return true;
  }
  if (!path.startsWith('/board/api/')) return false;
  if (!pool) {reply(res,503,{error:'Каталог временно недоступен'});return true;}
  try {
    const endpoint=path.slice('/board/api/'.length);
    if (endpoint==='catalog' && req.method==='GET') {
      const q=(url.searchParams.get('q')||'').trim().slice(0,120);
      const requestedCountry=url.searchParams.get('country');
      const country=Object.hasOwn(places,requestedCountry)?requestedCountry:'';
      const areaId=url.searchParams.get('area');
      const area=country&&places[country].find(row=>row[0]===areaId&&/^ADM[12]$/.test(row[2]));
      const areaCities=area?places[country].filter(row=>row[3]===area[3]&&
        (area[2]==='ADM1'||row[4]===area[4])).flatMap(row=>aliasesFor(row[1].toLowerCase())):null;
      const city=(url.searchParams.get('city')||'').trim().slice(0,80);
      const category=(url.searchParams.get('category')||'').slice(0,40);
      const raw=url.searchParams.get('max')||'';
      const max=/^\d{1,7}$/.test(raw)?Number(raw)*100:null;
      const id=url.searchParams.get('id');
      if (id&&!uuid.test(id)) {reply(res,400,{error:'Неверный номер объявления'});return true;}
      const listings=await pool.query(`
        SELECT l.id,l.title,l.description,l.city,l.country,l.category,l.price_cents AS "priceCents",
          l.created_at AS "createdAt",a.display_name AS "seller",
          ARRAY(SELECT position FROM classifieds.photos p WHERE p.listing_id=l.id ORDER BY position) AS photos
        FROM classifieds.listings l JOIN mx.accounts a ON a.id=l.owner_id
        WHERE l.status='active' AND ($1='' OR to_tsvector('simple',l.title||' '||l.description) @@ plainto_tsquery('simple',$1))
          AND ($2='' OR lower(l.city)=ANY($8::text[])) AND ($3='' OR l.category=$3)
          AND ($4::int IS NULL OR l.price_cents <= $4) AND ($5::uuid IS NULL OR l.id=$5)
          AND ($6='' OR l.country=$6) AND ($7::text[] IS NULL OR lower(l.city)=ANY($7::text[]))
        ORDER BY l.created_at DESC,l.id LIMIT 40`,[q,city,category,max,id,country,areaCities,aliasesFor(city.toLowerCase())]);
      const categories=await pool.query('SELECT slug,names FROM classifieds.categories ORDER BY slug');
      const cityNames=aliasesFor(city.toLowerCase());
      const queryWords=q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const archived=await archivedCuratedIds(pool);
      const curated=curatedListings.filter(item=>{
        const itemCity=item.city.toLowerCase();
        const text=(item.title+' '+item.description).toLowerCase();
        return !archived.has(item.id)&&(!id||item.id===id)&&(!country||item.country===country)&&
          (!areaCities||areaCities.includes(itemCity))&&(!city||cityNames.includes(itemCity))&&
          (!category||item.category===category)&&(max===null||item.priceCents<=max)&&
          queryWords.every(word=>text.includes(word));
      });
      reply(res,200,{items:[...listings.rows,...curated].slice(0,40),categories:categories.rows});
      return true;
    }
    if (endpoint==='mine' && req.method==='GET') {
      res.setHeader('Cache-Control','private, no-store');
      const {account}=await handleMarket({method:'GET',route:'session',cookies:req.headers.cookie});
      if (!account) {reply(res,401,{error:'Войдите, чтобы увидеть свои объявления'});return true;}
      const {rows}=await pool.query(`
        SELECT id,title,city,country,price_cents AS "priceCents"
        FROM classifieds.listings WHERE owner_id=$1 AND status='active'
        ORDER BY created_at DESC,id`,[account.id]);
      reply(res,200,{items:rows});
      return true;
    }
    const photo=endpoint.match(/^photo\/([^/]+)\/([0-7])$/);
    if (photo && req.method==='GET' && uuid.test(photo[1])) {
      const curated=curatedListings.find(item=>item.id===photo[1]&&photo[2]==='0');
      if(curated){
        if((await archivedCuratedIds(pool)).has(curated.id)){
          reply(res,404,{error:'Фото не найдено'});return true;
        }
        const image=readFileSync(new URL('listing-'+curated.category+'.webp',import.meta.url));
        res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-store'});
        res.end(image);return true;
      }
      const {rows:[row]}=await pool.query(`SELECT p.image FROM classifieds.photos p JOIN classifieds.listings l
        ON l.id=p.listing_id WHERE p.listing_id=$1 AND p.position=$2 AND l.status='active'`,photo.slice(1));
      if (!row) reply(res,404,{error:'Фото не найдено'});
      else {res.writeHead(200,{'Content-Type':'image/webp','Cache-Control':'no-store'});res.end(row.image);}
      return true;
    }
    if (['publish','archive'].includes(endpoint) && req.method==='POST') {
      if (['cross-site','same-site'].includes(req.headers['sec-fetch-site']) ||
          !req.headers['content-type']?.startsWith('application/json') ||
          (req.headers.origin && !['https://'+req.headers.host,'http://'+req.headers.host].includes(req.headers.origin))) {
        reply(res,403,{error:'Запрос отклонён'});return true;
      }
      const {account}=await handleMarket({method:'GET',route:'session',cookies:req.headers.cookie});
      if (!account) {reply(res,401,{error:'Войдите, чтобы управлять объявлениями'});return true;}
      let form;
      try {form=await body(req,endpoint==='archive'?1024:780000);} catch {reply(res,400,{error:'Некорректные данные или слишком большие фото'});return true;}
      if (endpoint==='archive') {
        if (!uuid.test(form?.id||'')) {reply(res,400,{error:'Некорректное объявление'});return true;}
        const result=await pool.query(`UPDATE classifieds.listings SET status='archived',updated_at=now()
          WHERE id=$1 AND owner_id=$2 AND status IN ('active','archived')`,[form.id,account.id]);
        reply(res,result.rowCount?200:404,result.rowCount?{ok:true}:{error:'Объявление недоступно'});
        return true;
      }
      const {title,description,city,country,category,priceCents,photos}=form||{};
      if (!valid(title,4,120)||!valid(description,10,5000)||!valid(city,2,80)||
          !['LV','LT','EE'].includes(country)||!valid(category,2,40)||
          (priceCents!==null&&(!Number.isSafeInteger(priceCents)||priceCents<0||priceCents>999999999))||
          (category==='free'&&priceCents!==0)||!Array.isArray(photos)||photos.length>3) {
        reply(res,400,{error:'Проверьте поля и цену. Для категории «Отдам бесплатно» укажите 0.'});return true;
      }
      const {default:sharp}=await import('sharp');
      let optimized;
      try {
        optimized=[];
        for (const encoded of photos) {
          if (typeof encoded!=='string'||encoded.length>240000||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))
            throw Error('Invalid image');
          const input=Buffer.from(encoded,'base64');
          const result=await sharp(input,{limitInputPixels:4000000}).rotate()
            .resize({width:1000,height:1000,fit:'inside',withoutEnlargement:true})
            .webp({quality:72}).toBuffer({resolveWithObject:true});
          if (result.data.length>180000) throw Error('Image too large');
          optimized.push(result);
        }
      } catch {reply(res,400,{error:'Не удалось обработать фото. Выберите более компактное изображение.'});return true;}
      const client=await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT id FROM mx.accounts WHERE id=$1 FOR UPDATE',[account.id]);
        const quota=await client.query("SELECT count(*)::int AS total FROM classifieds.listings WHERE owner_id=$1 AND created_at>now()-interval '1 day'",[account.id]);
        if (quota.rows[0].total>=5) {await client.query('ROLLBACK');reply(res,429,{error:'Можно разместить до пяти объявлений в сутки.'});return true;}
        const {rows:[listing]}=await client.query(`INSERT INTO classifieds.listings(owner_id,category,title,description,country,city,price_cents,status)
          VALUES($1,$2,$3,$4,$5,$6,$7,'active') RETURNING id`,[account.id,category,title.trim(),description.trim(),country,city.trim(),priceCents]);
        for (const [position,{data,info}] of optimized.entries())
          await client.query('INSERT INTO classifieds.photos VALUES($1,$2,$3,$4,$5)',[listing.id,position,data,info.width,info.height]);
        await client.query('COMMIT');
        reply(res,201,listing);
      } catch(error) {
        await client.query('ROLLBACK');
        if (error.code==='23503') reply(res,400,{error:'Выберите категорию из списка.'});
        else throw error;
      } finally {client.release();}
      return true;
    }
    reply(res,404,{error:'Раздел не найден'});
  } catch(error) {
    console.error('Classifieds:',error.code||error.name);
    reply(res,503,{error:'Каталог временно недоступен. Повторите позже.'});
  }
  return true;
}
