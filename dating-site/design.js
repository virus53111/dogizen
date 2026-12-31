// Decorative artwork only. No handlers, text or navigation changes.
const svg=(body,view='0 0 160 120')=>{
 const xml=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${view}" fill="none">${body}</svg>`
 return 'url("data:image/svg+xml;base64,'+Buffer.from(xml).toString('base64')+'")'
}
const orbit=svg(`<g stroke="#ec8652" stroke-width="1.25">
 <circle cx="320" cy="320" r="290" opacity=".27"/>
 <circle cx="320" cy="320" r="315" opacity=".45" stroke-dasharray="1 9" stroke-linecap="round"/>
 <ellipse cx="320" cy="320" rx="340" ry="208" transform="rotate(-38 320 320)" opacity=".46"/>
 </g><g fill="#ff702f"><circle cx="320" cy="30" r="6"/><circle cx="30" cy="320" r="4"/>
 <path d="M555 449q2 21 21 23-19 2-21 23-2-21-21-23 19-2 21-23"/></g>
 <circle cx="117" cy="527" r="8" fill="#9875fa"/><circle cx="589" cy="212" r="9" stroke="#fff" stroke-width="4" fill="#ffb074"/>`,'0 0 640 640')
const stroke=svg('<path d="M4 13Q114 -3 254 9Q135 5 35 17" stroke="#ff7940" stroke-width="4" stroke-linecap="round"/>','0 0 260 22')
const waves=svg(Array.from({length:16},(_,i)=>`<path d="M-20 ${80+i*9} C140 ${290-i*7} 240 ${-100+i*9} 440 ${i*11}" stroke="white" opacity=".47" stroke-width="1.3"/>`).join(''),'0 0 400 240')
const art=[
 // Wallet with two notes and a clasp
 `<g transform="rotate(-10 80 64)"><rect x="28" y="33" width="100" height="67" rx="16" fill="url(#ink)"/>
 <rect x="43" y="22" width="72" height="46" rx="6" fill="#fff5ce" transform="rotate(-12 79 45)"/>
 <rect x="40" y="28" width="74" height="46" rx="6" fill="#fff" transform="rotate(9 77 51)"/>
 <path d="M28 46h92q12 0 12 12v30q0 15-15 15H43q-15 0-15-15Z" fill="url(#face)"/>
 <path d="M40 56h78" stroke="white" stroke-dasharray="3 4" opacity=".75"/>
 <rect x="97" y="64" width="40" height="21" rx="10" fill="url(#ink)"/><circle cx="109" cy="74" r="5" fill="#fff6da"/></g>`,
 // Stopwatch
 `<g transform="rotate(13 80 60)"><rect x="74" y="9" width="12" height="22" fill="url(#ink)"/><rect x="65" y="5" width="30" height="11" rx="5" fill="url(#face)"/>
 <circle cx="80" cy="67" r="45" fill="url(#ink)"/><circle cx="78" cy="63" r="44" fill="url(#face)"/>
 <circle cx="78" cy="63" r="34" fill="#fffbff"/><path d="M78 34a29 29 0 0 1 29 29H78Z" fill="#e1ceff"/>
 <path d="M78 40v23l-16 11" stroke="url(#ink)" stroke-width="6" stroke-linecap="round"/><circle cx="78" cy="63" r="5" fill="url(#ink)"/></g>`,
 // Envelope
 `<g transform="rotate(-9 80 62)"><path d="M26 50 80 12l54 38v48H26Z" fill="url(#ink)"/>
 <rect x="43" y="19" width="74" height="68" rx="9" fill="#fff"/>
 <path d="M55 34h47M55 45h32" stroke="#9bc5ff" stroke-width="5" stroke-linecap="round"/>
 <path d="M26 49l54 32 54-32v43q0 12-12 12H38q-12 0-12-12Z" fill="url(#face)"/>
 <path d="M29 100 80 66l51 34q-3 5-10 5H39q-7 0-10-5" fill="url(#face)" stroke="#ffffff85"/></g>`,
 // Calendar
 `<g transform="rotate(9 80 60)"><rect x="32" y="23" width="98" height="86" rx="16" fill="url(#ink)"/>
 <rect x="29" y="19" width="98" height="85" rx="15" fill="#fffef2"/>
 <path d="M29 46V34q0-15 15-15h68q15 0 15 15v12Z" fill="url(#face)"/>
 <path d="M52 13v17m52-17v17" stroke="url(#ink)" stroke-width="9" stroke-linecap="round"/>
 <path d="M58 73l14 13 25-26" stroke="url(#ink)" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/></g>`
]
const palettes=[
 ['#fff0dd','#ffd2b2','#ff8745','#b33914'],
 ['#f2edff','#dbceff','#a47afe','#5931a1'],
 ['#edf7ff','#c6e1ff','#5ca8fa','#245399'],
 ['#f3f8dc','#d6eabb','#8bb958','#396436']
]
const cards=art.map((drawing,i)=>{
 const [light,deep,tone,ink]=palettes[i]
 const picture=svg(`<defs>
 <linearGradient id="face" x2=".7" y2="1"><stop stop-color="white"/><stop offset=".46" stop-color="${tone}"/><stop offset="1" stop-color="${ink}"/></linearGradient>
 <linearGradient id="ink" x2="1" y2=".6"><stop stop-color="${tone}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
 <circle cx="79" cy="60" r="55" fill="white" opacity=".32"/>${drawing}
 <path d="M138 14q1 10 11 11-10 1-11 11-1-10-11-11 10-1 11-11" fill="white"/><circle cx="17" cy="81" r="4" fill="${tone}"/>`)
 return `#articles .card:nth-child(${i+1}){--light:${light};--deep:${deep};--tone:${tone};--ink:${ink};--picture:${picture}}`
}).join('\n')
module.exports=`<style id="atelier">
body{overflow-x:clip;background:radial-gradient(ellipse 52vw 640px at 85% 188px,#ffebdc88,transparent),linear-gradient(#fffcf8,#f8f6f1 1300px,#fcfaf7);color:#211e1c}
header{border-color:#39241015}
.logo svg{transition:transform .65s cubic-bezier(.2,.8,.2,1)}
.logo:hover svg{transform:rotate(90deg)}
nav a,footer a:not(.logo),.simple{transition:color .25s,background-size .3s;background:linear-gradient(#ff6523,#ff6523) left bottom/0 2px no-repeat}
nav a:hover,footer a:not(.logo):hover,.simple:hover{background-size:100% 2px}
:focus-visible{outline:3px solid #8653dd;outline-offset:4px}
.hero{position:relative;isolation:isolate}
.hero>div:first-child{position:relative;z-index:1;min-width:0}
.hero h1{text-wrap:balance;overflow-wrap:break-word}
.hero h1 em{position:relative;color:#f65319}
.hero h1 em:after{content:'';position:absolute;inset:auto 0 -.07em 2%;height:.18em;background:${stroke} center/100% 100% no-repeat;pointer-events:none}
.hero p{margin:28px 0 32px;line-height:1.6}
.hero .eyebrow:before{animation:lit 4s ease infinite}
.art{background:none}
.art:before,.art:after{content:'';position:absolute;pointer-events:none;z-index:-1}
.art:before{inset:1%;border-radius:50%;background:radial-gradient(circle at 28% 22%,#fff5cd,transparent 42%),radial-gradient(circle at 82% 71%,#e0cafa,transparent 42%),linear-gradient(140deg,#ffe4c3,#ffab76);box-shadow:0 12px 90px #ff8c4838;animation:bloom 9s ease-in-out infinite}
.art:after{inset:-6%;background:${orbit} center/contain no-repeat;animation:turn 72s linear infinite}
.art .tag{background:linear-gradient(120deg,#fffffff5,#fffaf0db);border-color:#fff;box-shadow:inset 0 1px 2px white,0 16px 40px #52240b18,0 3px 6px #52240b0d;transition:scale .35s}
.tag:hover{scale:1.06}
.tag svg{padding:5px;width:32px;height:32px;border-radius:10px;background:#ffe8d9;color:#dc4815}
.tag.two svg{background:#eee6ff;color:#7751be}
.tag.three svg{background:#e8f3da;color:#4b7829}
@keyframes lit{50%{box-shadow:0 0 0 9px #ff601007,0 0 18px #ff824298}}
@keyframes bloom{50%{transform:scale(.94) translateY(1.5%)}}
@keyframes turn{to{transform:rotate(360deg)}}
.btn,.mrow>*{position:relative;isolation:isolate;overflow:hidden;box-shadow:inset 0 1px 1px #ffffff38,0 6px 16px #28130813;transition:transform .32s,box-shadow .32s,background-color .32s}
.btn:after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(108deg,transparent 30%,#ffffff38,transparent 70%);transform:translateX(-115%);transition:transform .62s}
.btn:hover:after{transform:translateX(115%)}
.btn:hover,.mrow>*:hover{transform:translateY(-3px);box-shadow:0 12px 24px #39190824}
.btn:active,.mrow>*:active{transform:scale(.975)}
.btn.orange,.mrow button{background:linear-gradient(120deg,#ff762f,#ed460e);box-shadow:inset 0 1px 1px #fff6,0 8px 20px #ec561326}
.mrow{gap:10px;margin:0 auto 36px}
.mrow>*{border:1px solid #4326050c}
.lessonBox,.pitch,.panel,.step,.story blockquote,#lab .tile,#lab .calc{box-shadow:inset 0 1px 0 #ffffff78,0 16px 48px #46240708,0 2px 6px #46240706}
.lessonBox,.pitch,#free{background:radial-gradient(ellipse at 87% 14%,#fff6dd,transparent 50%),linear-gradient(118deg,#ffe8d2,#ffc099)}
.lessonBox,.panel,.pitch{position:relative;isolation:isolate}
.lessonBox:before,.panel:before,.pitch:before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;background:${waves} right bottom/55% auto no-repeat;opacity:.48}
.panel.dark{background:radial-gradient(ellipse at 95% 0%,#503e49,transparent 60%),#222021}
.step{background:linear-gradient(140deg,#fff,#fffdfa);border:1px solid #5a310c0d;transition:transform .35s,box-shadow .35s}
.step svg{box-sizing:border-box;width:58px;height:58px;padding:13px;border-radius:18px;background:#ffebdb;transition:transform .4s}
.step:nth-child(2) svg{background:#eee7ff;color:#794cca}
.step:nth-child(3) svg{background:#e3efff;color:#2864ac}
.step:hover svg{transform:rotate(-8deg) scale(1.08)}
${cards}
#articles .card{position:relative;isolation:isolate;overflow:hidden;gap:26px;justify-content:space-between;background:linear-gradient(125deg,var(--light),var(--deep));box-shadow:inset 0 1px 1px #fff,0 6px 18px #33140008;transition:transform .4s,box-shadow .4s}
#articles .card:before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:${waves} right bottom/58% auto no-repeat;opacity:.62}
#articles .card:after{content:'';position:absolute;pointer-events:none;width:27%;aspect-ratio:4/3;bottom:9%;right:3%;background:var(--picture) center/contain no-repeat;filter:drop-shadow(0 10px 9px #3a16311f);transition:transform .55s cubic-bezier(.2,.85,.25,1.3)}
#articles .card h3{width:72%;overflow-wrap:anywhere;text-wrap:pretty}
#articles .card .row{color:var(--ink);gap:10px}
#articles .card b{display:grid;place-items:center;flex:none;padding:0;width:42px;height:42px;box-shadow:0 4px 14px #2712060c}
#articles .card:hover b{background:var(--ink);color:white}
#articles .card:hover:after{transform:translateY(-6px) rotate(6deg) scale(1.06)}
@media(hover:hover){
 #articles .card:hover,.step:hover,#lab .tile:hover{transform:translateY(-5px);box-shadow:0 18px 34px #49220212}
}
#lab .tile,#lab .tabs a,#lab button,#mur #options>*{transition:transform .28s,box-shadow .28s,background-color .28s}
#lab .tabs a:hover,#mur #options>*:hover{transform:translateY(-2px);box-shadow:0 6px 14px #31100010}
#lab .tile small{color:#99502a;font-weight:700}
#lab .tile:has(.copy){background:linear-gradient(145deg,#fff,#fff5e9)}
#lab #items .tile button.star:hover{background:#ffe5cb}
#lab .tile button.star:active{transform:scale(.86)}
.story blockquote{background:linear-gradient(115deg,#fff,#fff7ed)}
dialog[open]{box-shadow:0 28px 90px #24190633;animation:appear .32s ease-out}
@keyframes appear{from{opacity:0;transform:translateY(12px)}}
@media(min-width:761px) and (max-width:1020px){
 #articles .card h3{width:74%;font-size:21px}
 .art .tag{padding:10px;font-size:12px}
}
@media(max-width:760px){
 .art:after{inset:-4%}
 .art .tag{max-width:65%;gap:6px}
 .tag svg{width:25px;height:25px;flex-shrink:0}
 .hero p{margin:22px 0 25px}
 .mrow{gap:8px;font-size:14px}
 .mrow>*{width:100%;text-align:center}
 #articles .card{padding:22px;gap:22px;border-radius:25px}
 #articles .card h3{width:74%;font-size:clamp(20px,5vw,25px)}
 #articles .card:after{width:26%;right:2%;bottom:12%}
 #articles .card b{width:36px;height:36px}
}
@supports(animation-timeline:view()){
 @media(prefers-reduced-motion:no-preference){
 .hero .art:before{animation:recede linear both;animation-timeline:view();animation-range:exit 0% exit 100%}
 @keyframes recede{to{transform:scale(.85) translateY(8%);opacity:.5}}
 }
}
@media(prefers-reduced-motion:reduce){*,*:before,*:after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
</style>`
