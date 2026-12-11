export const access = "public";
export const methods = ["GET"];
const tags = { crypto: "crypto", sports: "sports", economy: "economics", tech: "tech" };
function array(value) {
  try { const result = Array.isArray(value) ? value : JSON.parse(value); return Array.isArray(result) ? result : []; }
  catch { return []; }
}
function normalize(m,eventEnd) {
      const outcomes = array(m.outcomes), prices = array(m.outcomePrices).map(p => p === "" || p === null ? NaN : Number(p));
      if (!/^[a-z0-9-]{1,250}$/.test(m.slug || "") || typeof m.question !== "string" || outcomes.length !== 2 ||
          outcomes.some(x => typeof x !== "string") || prices.length !== 2 || prices.some(p => !Number.isFinite(p) || p < 0 || p > 1)) return null;
      const end = m.endDate || eventEnd;
      return { id: String(m.id), slug: m.slug, question: m.question, outcomes, prices,
        end: Number.isFinite(Date.parse(end)) ? end : null, volume: Number(m.volume24hr) || null,
        duration: /-updown-(5m|15m)-/.exec(m.slug)?.[1] || null };
    
}
export default async function (req, res) {
  const category = req.query.category ?? "all";
  const cursor = req.query.cursor ?? "";
  if (typeof category !== "string" || (!["all","5m","15m"].includes(category) && !Object.hasOwn(tags, category)) ||
      typeof cursor !== "string" || !/^[A-Za-z0-9_=-]{0,2048}$/.test(cursor))
    return res.status(400).json({ error: "Invalid catalog filter" });
  try {
    if (category === "5m" || category === "15m") {
      const seconds = Number.parseInt(category,10)*60, now = Date.now(), start = Math.floor(now/1000/seconds)*seconds;
      const results = await Promise.all(["btc","eth","sol","xrp"].map(async asset => {
        const slug = asset+"-updown-"+category+"-"+start;
        try {
          const result = await fetch("https://gamma-api.polymarket.com/markets/slug/"+slug,{signal: AbortSignal.timeout(4500)});
          if (result.status===404) return null;
          if (!result.ok) throw Error();
          const m=await result.json();
          return !m.closed && m.active !== false && m.slug===slug && Date.parse(m.endDate)>now ? normalize(m) : null;
        } catch { return undefined; }
      }));
      if (results.every(item=>item===undefined)) throw Error("Short-term coin feeds unavailable");
      res.setHeader("Cache-Control","public, max-age=8");
      return res.json({items:results.filter(Boolean),cursor:null,source:"Polymarket Gamma API",checkedAt:new Date().toISOString()});
    }
    let tag = "";
    if (category !== "all") {
      const lookup = await fetch("https://gamma-api.polymarket.com/tags/slug/" + tags[category], { signal: AbortSignal.timeout(4500) });
      if (!lookup.ok) throw Error("Tag service unavailable");
      tag = String((await lookup.json()).id);
      if (!/^\d+$/.test(tag)) throw Error("Invalid upstream tag");
    }
    const query = "closed=false&limit=18&order=volume24hr&ascending=false" +
      (tag ? "&tag_id=" + tag : "") + (cursor ? "&after_cursor=" + encodeURIComponent(cursor) : "");
    const response = await fetch("https://gamma-api.polymarket.com/events/keyset?" + query, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw Error("Catalog unavailable");
    const page = await response.json();
    if (!Array.isArray(page.events)) throw Error("Invalid upstream response");
    const items = page.events.flatMap(e => array(e.markets).filter(m => !m.closed && m.active !== false).map(m => normalize(m,e.endDate)).filter(Boolean).slice(0,4));
    res.setHeader("Cache-Control", "public, max-age=30");
    return res.json({ items, cursor: page.next_cursor || null, source: "Polymarket Gamma API", checkedAt: new Date().toISOString() });
  } catch (e) {
    console.error("Gamma catalog unavailable", e.message);
    return res.status(503).json({ error: "Market data unavailable" });
  }
}

