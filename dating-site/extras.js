const words = Object.fromEntries(`
ru|ИИ на вашем компьютере|Выберите модель в Explore, скачайте её и откройте Chat. После загрузки можно писать письма и составлять планы без интернета и оплаты за каждый запрос.|Скачать|Другие платформы|Скорость ответа|Мурзик|Мой план на 5 дней|Экономить время|Что вам ближе?|Разрешить аналитику посещений Google Analytics?|Да|Нет
en|AI on your computer|Choose a model in Explore, download it and open Chat. Draft emails and plans offline without paying per request.|Download|Other platforms|Response speed|Murzik|My five-day plan|Save time|Which suits you better?|Allow Google Analytics for site visits?|Yes|No
de|KI auf deinem Computer|Wähle unter Explore ein Modell, lade es herunter und öffne Chat. Schreibe E-Mails und Pläne offline ohne Kosten pro Anfrage.|Herunterladen|Weitere Plattformen|Antworttempo|Murzik|Mein Fünftageplan|Zeit sparen|Was passt besser zu dir?|Besuche mit Google Analytics messen?|Ja|Nein
es|IA en tu ordenador|Elige un modelo en Explore, descárgalo y abre Chat. Redacta correos y planes sin conexión y sin pagar por consulta.|Descargar|Otras plataformas|Velocidad de respuesta|Murzik|Mi plan de cinco días|Ahorrar tiempo|¿Qué prefieres?|¿Permites medir visitas con Google Analytics?|Sí|No
fr|L’IA sur votre ordinateur|Choisissez un modèle dans Explore, téléchargez-le et ouvrez Chat. Rédigez des e-mails et des plans hors ligne sans payer par requête.|Télécharger|Autres plateformes|Vitesse de réponse|Murzik|Mon plan sur cinq jours|Gagner du temps|Que préférez-vous ?|Autoriser Google Analytics à mesurer les visites ?|Oui|Non
et|Tehisaru sinu arvutis|Vali jaotisest Explore mudel, laadi see alla ja ava Chat. Koosta kirju ja plaane võrguühenduseta ilma päringutasuta.|Laadi alla|Muud platvormid|Vastamise kiirus|Murzik|Minu viie päeva plaan|Säästa aega|Kumb sobib sulle rohkem?|Kas lubad Google Analyticsil külastusi mõõta?|Jah|Ei
lv|MI tavā datorā|Izvēlies modeli sadaļā Explore, lejupielādē to un atver Chat. Raksti vēstules un plānus bezsaistē bez maksas par katru pieprasījumu.|Lejupielādēt|Citas platformas|Atbildes ātrums|Murziks|Mans piecu dienu plāns|Ietaupīt laiku|Kas tev der labāk?|Atļaut Google Analytics mērīt apmeklējumus?|Jā|Nē
lt|DI jūsų kompiuteryje|Skiltyje Explore pasirinkite modelį, atsisiųskite jį ir atverkite Chat. Rašykite laiškus ir planus be interneto ir mokesčio už užklausas.|Atsisiųsti|Kitos platformos|Atsakymo greitis|Murzikas|Mano penkių dienų planas|Taupyti laiką|Kas jums tinka labiau?|Leisti Google Analytics matuoti apsilankymus?|Taip|Ne
hi|आपके कंप्यूटर पर एआई|Explore से मॉडल चुनकर डाउनलोड करें और Chat खोलें। अब बिना इंटरनेट के ईमेल और योजनाएँ लिखें। हर सवाल के लिए शुल्क नहीं लगता।|डाउनलोड करें|अन्य प्लेटफ़ॉर्म|जवाब की गति|मुर्ज़िक|मेरी पाँच दिन की योजना|समय बचाएँ|आपको क्या पसंद है?|क्या Google Analytics को विज़िट गिनने दें?|हाँ|नहीं
`.trim().split('\n').map(l=>{const [key,...v]=l.split('|');return [key,v]}))
exports.words=words
const host='https://magnitude.dev'
const devices=[
 ['mac-mini-m4-pro.svg','Mac mini M5 Pro','48 GB · SSD',56],
 ['rtx-3090.webp','RTX 3090 · 24 GB','64 GB RAM · PCIe 4 SSD',79],
 ['dgx-spark.webp','DGX Spark','128 GB · SSD',46],
 ['rtx-5090.webp','RTX 5090 · 32 GB','64 GB RAM · PCIe 5 SSD',31]
]
const downloads=['windows x64 windows-exe','windows arm64 windows-exe','darwin arm64 dmg','darwin x64 dmg','linux x64 deb','linux arm64 deb','linux x64 rpm','linux arm64 rpm','linux x64 pacman']
const guides={
en:['Which model should I try?','In Models → Explore, check the speed estimate and choose Fits in memory. Larger supported models can read parts from SSD.','Is my chat private?','Local inference has no per-token charge. Connected services may send data online or charge fees.'],
de:['Welches Modell passt?','Prüfe unter Models → Explore die Geschwindigkeit und wähle Fits in memory. Größere Modelle können Daten von der SSD nachladen.','Bleibt der Chat privat?','Lokale Antworten kosten nichts pro Token. Verbundene Dienste können Daten übertragen oder Gebühren verlangen.'],
fr:['Quel modèle choisir ?','Dans Models → Explore, vérifiez la vitesse et cherchez Fits in memory. Certains modèles plus grands lisent des données sur le SSD.','Le chat est-il privé ?','En local, aucun coût par jeton. Les services connectés peuvent transmettre des données ou entraîner des frais.'],
es:['¿Qué modelo elijo?','En Models → Explore revisa la velocidad y busca Fits in memory. Algunos modelos grandes leen datos del SSD.','¿Es privado el chat?','El uso local no tiene coste por token. Los servicios conectados pueden transmitir datos o cobrar tarifas.'],
et:['Milline mudel valida?','Vaata Models → Explore all kiirust ja vali Fits in memory. Mõni suur mudel loeb andmeid SSD-lt.','Kas vestlus on privaatne?','Kohalikul kasutamisel puudub tokenitasu. Ühendatud teenused võivad andmeid edastada või tasu küsida.'],
lv:['Kuru modeli izvēlēties?','Sadaļā Models → Explore pārbaudi ātrumu un izvēlies Fits in memory. Daži lieli modeļi lasa datus no SSD.','Vai saruna ir privāta?','Lokāli nav jāmaksā par tokeniem. Pieslēgtie servisi var pārsūtīt datus vai iekasēt maksu.'],
lt:['Kurį modelį rinktis?','Skiltyje Models → Explore patikrinkite greitį ir rinkitės Fits in memory. Kai kurie dideli modeliai skaito duomenis iš SSD.','Ar pokalbis privatus?','Vietiniam naudojimui netaikomas mokestis už žetonus. Prijungtos paslaugos gali perduoti duomenis arba imti mokestį.'],
hi:['कौन सा मॉडल चुनें?','Models → Explore में गति देखें और Fits in memory चुनें। कुछ बड़े मॉडल SSD से डेटा पढ़ते हैं।','क्या चैट निजी है?','स्थानीय उपयोग में प्रति टोकन शुल्क नहीं लगता। जुड़ी सेवाएँ डेटा भेज सकती हैं या शुल्क ले सकती हैं।']
}
const faq=[
 ['Как выбрать модель?','Откройте Models → Explore. Программа оценит память, место на диске и скорость до загрузки. Для начала возьмите модель с отметкой Fits in memory. В поиске можно указать ссылку Hugging Face на поддерживаемую модель GGUF.'],
 ['Что делать, если памяти мало?','У некоторых моделей для каждого слова нужна только часть данных. Часто используемые части Magnitude держит в видеопамяти и оперативной памяти, остальные подгружает с SSD. Такой режим называется Streams from SSD.'],
 ['Подойдёт ли мой компьютер?','Программа поддерживает Apple Silicon, NVIDIA, AMD, Intel и работу на процессоре. Для больших моделей пригодится быстрый NVMe. На телефоне установщик не запустится.'],
 ['От чего зависит скорость?','Важны модель, её сжатие, память и длина диалога. Magnitude подстраивается под чип, повторно использует вычисления и может заранее предлагать несколько фрагментов ответа, которые затем проверяет основная модель.'],
 ['Какие приложения можно подключить?','В Connections выберите Pi, OpenCode, Hermes или Codex. Есть также интеграции с OpenClaw, Claude Code, Oh My Pi и Cline и локальный интерфейс, совместимый с OpenAI API. Для разработчиков доступны CLI и Docker.'],
 ['Изнашивается ли SSD?','При генерации программа в основном читает уже записанные данные. Чтение может замедлить другие задачи на диске. Если это мешает, выберите модель поменьше.'],
 ['Это бесплатно и приватно?','Движок открыт по лицензии Apache 2.0. Локальный чат обрабатывает запросы на компьютере. У моделей могут быть свои лицензии, а внешние инструменты могут передавать данные в сеть и брать плату.']
]
exports.page=(code,url,g)=>{
 const [title,desc,dl,other,speed]=words[code]
 const links=downloads.map(item=>{
 const [os,arch,pkg]=item.split(' ')
 return `<a class="get" href="${host}/api/installer?os=${os}&amp;arch=${arch}&amp;package=${pkg}">↓ ${os==='darwin'?'macOS':os==='linux'?'Linux':'Windows'} ${arch} · ${pkg.replace('windows-','')}</a>`
 })
 return `<main class="mag">
 <div class="bar"><a href="${host}">Magnitude ↗</a><a href="${host}/models">Models</a><a href="#bench">Benchmarks</a><a href="https://docs.magnitude.dev">Docs ↗</a></div>
 <h1>Magnitude<br><span>${title}</span></h1><p>${desc}</p>
 <div id="install">${links[0].replace('↓','↓ '+dl)}</div>
 <details><summary>${other}</summary><div class="bar">${links.slice(1).join('')}<a href="${host}/download">CLI ↗</a><a href="https://docs.magnitude.dev/installation/docker">Docker ↗</a></div></details>
 <a href="${host}/explore.webp"><img class="screen" src="${host}/explore.webp" alt="Magnitude · Models → Explore"></a>
 <div class="bar">Models → Explore → Download → Chat <a href="${url(5)}">${g[1]} ↗</a></div>
 <h2 id="bench">${speed}</h2>
 <div class="machines">${devices.map(([img,name,mem,n],j)=>`<div><img src="${host}/machines/${img}" alt="${name}"><strong>${name}</strong><br>${mem}<hr><b>${n}</b> tok/s<br>${j<2?'Qwen 3.8 Flash Next':'DeepSeek V4.1 Flash'}</div>`).join('')}</div>
 <p>2-bit · 4K · speculative decoding · <a href="${host}/benchmarks">Magnitude Benchmarks ↗</a></p>
 <h2>FAQ</h2>${(code==='ru'?faq:[guides[code].slice(0,2),guides[code].slice(2)]).map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}<a href="https://magnitude.dev/#faq">Magnitude FAQ ↗</a>
 <div class="bar"><a class="get" href="#install">↑ ${dl} Magnitude</a><a href="https://github.com/magnitudedev/magnitude">GitHub · Apache 2.0</a><a href="https://discord.gg/EHt48pPWdC">Discord</a></div></main>`
}
const css=`<style>
.mag{margin:28px auto;background:radial-gradient(ellipse at 50% 20%,#193956,transparent 47%),#0a1421;border-radius:26px;padding:3% 5%;color:#fff;text-align:center;overflow-wrap:anywhere}
.mag h1,.mag h2{color:white;max-width:none;margin:50px auto 22px;letter-spacing:-.045em;line-height:1.08;font-size:clamp(34px,6vw,80px)}
.mag h1 span,.mag h2{font-size:clamp(24px,4vw,48px)}
.mag p{color:#c3d3e6;max-width:680px;margin:20px auto;font-size:17px}
.mag a{color:#89eaff}.mag a:hover{text-decoration:underline}
.mag .bar,.mrow{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:18px;margin:24px auto}
.mag .get,.mrow a,.mrow button,#mur button:not(form button),#mur a{display:inline-block;background:#fff;color:#152336;padding:13px 18px;font-weight:750;border-radius:14px;cursor:pointer;transition:transform .2s}
.mag details a:hover{background:#acebff;color:#112}.mag .get:hover,.mrow>*:hover,#mur button:hover{transform:translateY(-2px)}
.mag details{position:static;text-align:left;border-bottom:1px solid #ffffff24;padding:18px 0}
.mag details .bar{position:static;width:auto;max-height:none;background:transparent;overflow:visible;box-shadow:none}.mag summary{white-space:normal;cursor:pointer;font-weight:700}
.mag #install+details summary{text-align:center}
.mag .screen{width:100%;margin:36px 0;border-radius:15px;box-shadow:0 20px 60px #0005}
.machines{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,202px),1fr));gap:16px;text-align:left}
.machines>div{background:#ffffff09;padding:16px;border:1px solid #ffffff1f;border-radius:18px;font-size:14px}
.machines img{height:104px;width:100%;object-fit:contain;margin-bottom:16px}
.machines b{font-size:38px;color:#74efff}.machines hr{margin:16px 0;opacity:.25}
#catguide{position:fixed;right:14px;bottom:16px;z-index:20;width:56px;padding:0;background:#ffe1bb;border:2px solid white;box-shadow:0 6px 26px #201c1833;border-radius:50%;cursor:pointer}
#catguide img{width:100%;aspect-ratio:1;object-fit:contain;transition:transform .25s}#catguide:hover img{transform:rotate(-9deg) scale(1.13)}
#mur{width:min(94%,510px);padding:16px 24px 28px}#mur form{padding:0 0 12px;justify-content:space-between}
#mur a,#mur button:not(form button){display:block;width:100%;margin-top:10px;text-align:left;border:1px solid #ddd}
#mur .orange,.mrow button{background:#ff632d;color:#181313}#mur p{margin:10px 0;font-size:16px}
#metrics{text-align:center;padding:12px 72px 40px;font-size:13px}#metrics button{cursor:pointer;padding:7px;text-decoration:underline}
</style>`
exports.enhance=(html,code,url,i,data,sales,g)=>{
 const [title,,,,,cat,plan,time,question,ask,yes,no]=words[code]
 const link=(n,label)=>`<a href="${url(n)}">${label} ↗</a>`
 const lessons=data.map((l,n)=>link(n+5,l[0]))
 const home=`<div class="mrow"><button data-mur>${cat} · ${plan}</button>${link(14,'Magnitude · '+title)}</div>`
 if(!i)html=html.replace('<section class="lessonBox" id="business"',home+'<section class="lessonBox" id="business"')
 const widget=`<button id="catguide" data-mur aria-label="${cat}"><img src="/max-cat.webp" alt="${cat}"></button>
 <dialog id="mur"><form class="row" method="dialog"><strong>${cat} ${code==='ru'?'· Мурза · Мурзахон':''}</strong><button aria-label="×">×</button></form>
 <div id="options"><button id="startplan" class="orange">${data[0][1]} · 5 →</button>${link(6,data[0][2])}${link(11,data[6][0])}${link(5,time)}${link(14,'Magnitude · '+title)}<button id="days">${plan}</button></div>
 <div id="steps"></div><div id="result" hidden>${sales.partner('quiz',data[0][6]+' ↗',true)}</div></dialog>
 <div id="metrics"><button id="settings">Google Analytics</button><div hidden>${ask} <button value="yes">${yes}</button><button value="no">${no}</button></div></div>
 <script>(()=>{
 const el=id=>document.getElementById(id), modal=el('mur'),steps=el('steps'),options=el('options')
 document.querySelectorAll('[data-mur]').forEach(b=>b.onclick=()=>{steps.replaceChildren();options.hidden=false;el('result').hidden=true;modal.showModal()})
 const lessons=${JSON.stringify(lessons)},titles=${JSON.stringify(data.map(l=>l[0]))}
 function finish(order){
 options.hidden=true
 steps.innerHTML='<strong>${plan}</strong>'+order.map((n,j)=>'<p>0'+(j+1)+lessons[n]+'</p>').join('')
 el('result').hidden=false
 }
 el('days').onclick=()=>finish([2,3,1,6,7])
 el('startplan').onclick=()=>{
 options.hidden=true
 const choices=[[2,3],[8,5],[1,4],[6,7],[2,8]],answers=[]
 const questions=${JSON.stringify(code==='ru'?[
 ['Что вы хотите предложить?','Услугу клиенту','Готовый цифровой продукт'],
 ['Чем вам интереснее заниматься?','Подбирать промпты','Объяснять и обучать'],
 ['Где показать предложение?','На одной странице','В магазине с каталогом'],
 ['Что хочется упростить?','Ответы покупателям','Путь от знакомства до заказа'],
 ['Что вы готовы сделать сегодня?','Написать первому клиенту','Собрать набор промптов']
 ]:[])}
 function next(){
 const n=answers.length
 if(n===5)return finish([...new Set([answers[4],answers[3],answers[2],answers[1],answers[0],3,1,6,7,5])].slice(0,5))
 steps.innerHTML='<p>'+(n+1)+' / 5 · '+(questions[n]?.[0]||'${question}')+'</p>'
 for(const id of choices[n]){
 const b=document.createElement('button');b.textContent=questions[n]?.[choices[n].indexOf(id)+1]||titles[id]
 b.onclick=()=>{answers.push(id);next()};steps.append(b)
 }
 }
 next()
 }
 const key='G-87PTY9JK62',settings=el('settings'),box=settings.nextElementSibling
 settings.onclick=()=>box.hidden=!box.hidden
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{localStorage.setItem('mur-ga',b.value);location.reload()})
 if(localStorage.getItem('mur-ga')!=='yes')return
 window.dataLayer=window.dataLayer||[]
 function track(){dataLayer.push(arguments)}
 track('js',new Date());track('config',key,{allow_google_signals:false,allow_ad_personalization_signals:false,page_location:location.origin+location.pathname})
 const script=document.createElement('script');script.src='https://www.googletagmanager.com/gtag/js?id='+key;document.head.append(script)
 })()</script>`
 return html.replace('</head>','<meta name="msvalidate.01" content="641F5C47888B9BFDD7E306C3801C6F65">'+css+'</head>').replace('</body>',()=>widget+'</body>')
}
