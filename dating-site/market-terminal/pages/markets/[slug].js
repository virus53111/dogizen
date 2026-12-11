export const access = "public";
export const methods = ["GET"];
const origin = "https://murdilimax.com";
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function array(value) { try { const result=Array.isArray(value)?value:JSON.parse(value); return Array.isArray(result)?result:[]; } catch { return []; } }
export default async function (req, res) {
  const slug = req.params.slug;
  if (typeof slug !== "string" || !/^[a-z0-9-]{1,250}$/.test(slug)) return res.status(404).send("Market not found");
  const en = req.query.lang === "en";
  const path = "/markets/" + slug;
  let m;
  try {
    const response = await fetch("https://gamma-api.polymarket.com/markets/slug/" + slug, { signal: AbortSignal.timeout(6500) });
    if (response.status === 404) return res.status(404).send("Market not found");
    if (!response.ok) throw Error();
    m = await response.json();
    if (typeof m.question !== "string") throw Error();
  } catch { return res.status(503).send("Market data unavailable"); }
  const labels = array(m.outcomes), prices = array(m.outcomePrices);
  const rows = labels.map((label,i)=>{
    const price=prices[i], valid=price!==""&&price!=null&&Number.isFinite(Number(price))&&Number(price)>=0&&Number(price)<=1;
    return "<li>"+escape(label)+" · "+(valid?(Number(price)*100).toLocaleString(en?"en":"ru",{maximumFractionDigits:2})+"%":"—")+"</li>";
  }).join("");
  const q=escape(m.question), description=escape(String(m.description||"").slice(0,8000));
  const canonical=origin+path+(en?"?lang=en":"");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Cache-Control","public, max-age=45");
  return res.send('<!doctype html><html lang="'+(en?"en":"ru")+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+q+' · MURDILIMAX</title><link rel="canonical" href="'+canonical+'"><link rel="alternate" hreflang="ru" href="'+origin+path+'"><link rel="alternate" hreflang="en" href="'+origin+path+'?lang=en"><meta property="og:title" content="'+q+'"><meta property="og:url" content="'+canonical+'"><link rel="stylesheet" href="/style.css"><main><p><a href="'+(en?"/en":"/") + '#events">← MURDILIMAX</a> · <a href="'+path+(en?"":"?lang=en")+'">'+(en?"RU":"EN")+'</a></p><article class="eventcard"><h1>'+q+'</h1><p>'+ (en?"Market-implied probabilities · Polymarket":"Рыночные вероятности · Polymarket")+'</p><ul>'+rows+'</ul><h2>'+(en?"Market rules":"Правила рынка")+'</h2><p style="white-space:pre-wrap">'+description+'</p><a class="marketlink" href="https://polymarket.com/market/'+slug+'">'+(en?"Original market":"Оригинал рынка")+' ↗</a></article></main></html>');
}

