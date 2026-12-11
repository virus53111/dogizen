export const access = "public";
export const methods = ["GET"];
const origin = "https://murdilimax.com";
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function array(value) { try { const result=Array.isArray(value)?value:JSON.parse(value); return Array.isArray(result)?result:[]; } catch { return []; } }
async function orderBooks(market, labels, en) {
  const title = en ? "Order book" : "Торговый стакан";
  const unavailable = en ? "Quotes are currently unavailable." : "Котировки стакана сейчас недоступны.";
  const closed = en ? "This market is closed." : "Этот рынок закрыт.";
  const wrap = text => "<section><h2>" + title + "</h2>" + text + "</section>";
  if (market.closed || market.active === false) return wrap("<p>" + closed + "</p>");
  const ids = array(market.version === "v2" ? market.positionIds : market.clobTokenIds);
  const number = new Intl.NumberFormat(en ? "en-US" : "ru-RU", { maximumFractionDigits: 4 });
  const clean = levels => (Array.isArray(levels) ? levels : []).flatMap(level => {
    const price = Number(level.price), size = Number(level.size);
    return price > 0 && price < 1 && Number.isFinite(size) && size > 0 ? [{ price, size }] : [];
  });
  const books = await Promise.all(ids.slice(0, 2).map(async (id, index) => {
    if (!/^\d{1,78}$/.test(String(id))) return "";
    try {
      const response = await fetch("https://clob.polymarket.com/book?token_id=" + id, { signal: AbortSignal.timeout(2800) });
      if (!response.ok) return "";
      const data = await response.json();
      if (String(data.asset_id) !== String(id)) return "";
      const bids = clean(data.bids).sort((a,b) => b.price-a.price).slice(0, 5);
      const asks = clean(data.asks).sort((a,b) => a.price-b.price).slice(0, 5);
      const label = escape(labels[index] ?? (en ? "Outcome" : "Исход"));
      const cell = level => level ? "<td>" + number.format(level.price) + "</td><td>" + number.format(level.size) + "</td>" : "<td>—</td><td>—</td>";
      const rows = Array.from({ length: Math.max(bids.length, asks.length) }, (_, i) =>
        "<tr>" + cell(bids[i]) + cell(asks[i]) + "</tr>").join("");
      if (!rows) return "<h3>" + label + "</h3><p>" + (en ? "No open quotes." : "Открытых котировок нет.") + "</p>";
      const headings = en ? ["Bid", "Shares", "Ask", "Shares"] : ["Покупка", "Доли", "Продажа", "Доли"];
      const header = headings.map(x => '<th scope="col" style="padding:6px 12px;text-align:left">' + x + "</th>").join("");
      return "<h3>" + label + "</h3>" + '<table style="width:100%;max-width:640px;line-height:2;font-variant-numeric:tabular-nums"><thead><tr>' + header + "</tr></thead><tbody>" + rows + "</tbody></table>";
    } catch { return ""; }
  }));
  const present = books.filter(Boolean);
  return wrap(present.length ? "<p>Polymarket CLOB · " + (en ? "Read-only quotes" : "Котировки для просмотра") + "</p>" + present.join("") : "<p>" + unavailable + "</p>");
}

function availability(en) {
  const title = en ? 'Regional availability' : 'Доступность по региону';
  const button = en ? 'Check with Polymarket' : 'Проверить через Polymarket';
  const note = en ? 'Trading on MURDILIMAX is disabled.' : 'Торговля на MURDILIMAX пока отключена.';
  return '<section><h2>'+title+'</h2><p>'+note+'</p><button class="refresh" type="button" id="region-check">'+button+'</button><p id="region-result" role="status"></p></section>'+
    '<script>(()=>{const b=document.getElementById("region-check"),s=document.getElementById("region-result"),en=document.documentElement.lang==="en";b.addEventListener("click",async()=>{b.disabled=true;s.textContent=en?"Checking…":"Проверяем…";try{const r=await fetch("https://polymarket.com/api/geoblock",{credentials:"omit",cache:"no-store",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error();const v=await r.json();if(typeof v.blocked!=="boolean")throw Error();s.textContent=v.blocked?(en?"Polymarket restricts new orders from this region.":"Polymarket ограничивает новые ордера из этого региона."):(en?"Polymarket returned no IP block. This is not authorization to trade on MURDILIMAX.":"Polymarket не обнаружил блокировку по IP. Торговля на MURDILIMAX пока отключена.");}catch{s.textContent=en?"Could not verify regional availability.":"Не удалось проверить доступность для вашего региона."; }finally{b.disabled=false;}});})();</script>';
}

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
  const book=await orderBooks(m,labels,en);
  const q=escape(m.question), description=escape(String(m.description||"").slice(0,8000));
  const canonical=origin+path+(en?"?lang=en":"");
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Cache-Control","public, max-age=20");
  return res.send('<!doctype html><html lang="'+(en?"en":"ru")+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+q+' · MURDILIMAX</title><link rel="canonical" href="'+canonical+'"><link rel="alternate" hreflang="ru" href="'+origin+path+'"><link rel="alternate" hreflang="en" href="'+origin+path+'?lang=en"><meta property="og:title" content="'+q+'"><meta property="og:url" content="'+canonical+'"><link rel="stylesheet" href="/style.css"><main><p><a href="'+(en?"/en":"/") + '#events">← MURDILIMAX</a> · <a href="'+path+(en?"":"?lang=en")+'">'+(en?"RU":"EN")+'</a></p><article class="eventcard"><h1>'+q+'</h1><p>'+ (en?"Market-implied probabilities · Polymarket":"Рыночные вероятности · Polymarket")+'</p><ul>'+rows+'</ul>'+book+availability(en)+'<h2>'+(en?"Market rules":"Правила рынка")+'</h2><p style="white-space:pre-wrap">'+description+'</p><a class="marketlink" href="https://polymarket.com/market/'+slug+'">'+(en?"Original market":"Оригинал рынка")+' ↗</a></article></main></html>');
}

