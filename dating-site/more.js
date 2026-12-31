const fs=require('fs'),hub=require('./hub')
const lines=fs.readFileSync(__dirname+'/more.txt','utf8').trim().split(/\r?\n/)
const address='EjXomoeqsTuSBojd6i3yaduJdWtoFNuM28Vfp8yafCro'
const apps=['ChatGPT','Grok','Gemini','Perplexity']
const hosts=['chatgpt.com','grok.com','gemini.google.com','www.perplexity.ai']
const data={}
const samples=[
 ['Пишу клиенту о переносе доставки с 12 на 14 мая. Составь два варианта до 80 слов. Извинись за задержку, спроси, удобна ли новая дата. Не придумывай причину и не обещай скидку.', 'В первом варианте оставьте только факты, во втором добавьте тёплое обращение. Если ответ звучит слишком официально, попросите заменить канцелярские обороты простыми словами. Перед отправкой проверьте обе даты.'],
 ['Я веду страницу семейной пекарни. Предложи пять заголовков для ролика о том, как мы печём хлеб к открытию. Без кликбейта. Для лучшего варианта напиши три сцены по пять секунд.', 'Выберите заголовок, который можно подтвердить кадрами. Попросите заменить общие слова конкретным действием пекаря. Проверьте, помещается ли текст в 15 секунд при чтении вслух.'],
 ['У меня 6 свободных часов с понедельника по среду. Нужно подготовить доклад за 3 часа и ответить на письма за час. Во вторник свободно только 30 минут. Составь таблицу с запасом времени и итогом по дням.', 'Сложите часы в таблице. Для работы нужно четыре часа, ещё два остаются в запасе. Если во вторник оказалось больше получаса, попросите перенести лишние задачи на среду.'],
 ['Найди официальные правила провоза велосипеда в поездах Латвии на выбранную мной дату. Сначала спроси маршрут и дату. Затем укажи перевозчика, ссылку на его правила и дату проверки. Отдельно отметь, что выяснить не удалось.', 'Откройте ссылку на сайт перевозчика. Найдите упоминание нужного маршрута, проверьте срок действия правил и ограничения. Если страница недоступна, не считайте ответ подтверждённым.']
]
const cases=[
'Перепишите меню для доставки. Для каждого блюда укажите состав и порцию по данным кухни. Не угадывайте аллергены.',
'Составьте ответы на вопросы о брони и банкетах. Проверьте у администратора условия предоплаты.',
'Соберите календарь сезонных блюд и подготовьте подписи к семи фотографиям шефа.',
'Напишите серию писем о новом меню. В последнем дайте ссылку на бронь столика.',
'Превратите программу занятий в три предложения для разных уровней. Согласуйте с преподавателем критерии уровня.',
'Подготовьте памятку для родителей о переносах, домашней работе и пробном уроке.',
'Сделайте серию коротких упражнений с ответами. Попросите преподавателя проверить грамматику.',
'Соберите мини-курс по почте. Каждый день давайте одно задание и пример ответа.',
'Оформите прайс ремонта в виде пакетов. Отделите стоимость работ от запчастей.',
'Подготовьте анкету для приёма велосипеда. Добавьте поля для фото, модели и описания проблемы.',
'Соберите сценарии коротких роликов о работе мастерской. Для каждого укажите крупный план и реплику мастера.',
'Напишите напоминания о сезонном обслуживании для подписчиков. Оставьте место для даты и ссылки на запись.',
'Создайте карточки украшений из таблицы мастера. Не добавляйте неподтверждённые характеристики металлов.',
'Сделайте памятку о выборе размера по данным магазина. Проверьте единицы измерения.',
'Подготовьте подборку подарков по трём бюджетам. Сверьте цены и наличие перед публикацией.',
'Придумайте письма к запуску коллекции. Включите историю изделия и сроки изготовления.',
'Соберите портфолио в виде трёх пакетов съёмки. Укажите длительность и число готовых кадров.',
'Напишите инструкцию для семьи перед съёмкой. Добавьте запасной вариант на случай дождя.',
'Оформите историю одной съёмки для блога. Используйте фотографии и цитаты только с разрешения.',
'Составьте шаблоны для записи, подтверждения и отправки галереи. Оставьте даты и ссылки пустыми до подстановки.'
]
for(let i=0;i<lines.length;i+=5){
 const [code,...t]=lines[i].split('|'),privacy=lines[i+1].split('|'),clients=lines[i+2].split(','),jobs=lines[i+3].split('|'),guide=lines[i+4].split('|')
 const {topics,tasks,rules,ui}=hub.dict[code]
 const titles=[t[1],t[2]+' · ChatGPT vs Grok',...apps.map((a,j)=>a+' · '+guide[j*2]),t[3],t[4]+' · Solana']
 const descriptions=[t[14],t[11],...apps.map((a,j)=>guide[2*j+1]),privacy[0],t[8]]
 data[code]={t,privacy,clients,jobs,guide,titles,descriptions,ui,topics,tasks,rules}
}
exports.meta=(code,i)=>[data[code].titles[i-16],data[code].descriptions[i-16]]
exports.page=(code,i,url,g)=>{
 const {t,privacy,clients,jobs,guide,titles,descriptions,ui,topics,tasks,rules}=data[code]
 const ref=j=>`<a class="jump" href="${url(j+18)}">${apps[j]} ↗</a>`
 const test=code==='ru'?samples[0][0]:topics[16]+'. '+tasks[2]+' '+rules[2]
 let html=`<h1>${titles[i-16]}</h1>`
 if(i===16)html+=`<p>${t[14]}</p>`+clients.map((client,n)=>`<h2>${t[12]} · ${client}</h2>`+jobs.map((job,k)=>`<div class="job"><strong>${String(n*4+k+1).padStart(2,'0')} / ${t[13]}</strong><p>${code==='ru'?cases[n*4+k]:job}</p><a href="${url([7,8,6,11][k])}">${ui[0]} →</a></div>`).join('')).join('')
 if(i===17)html+=`<p>${t[11]}</p><blockquote>${test}</blockquote><div class="compare">${apps.map((a,j)=>`<div class="job">${ref(j)}<h3>${guide[j*2]}</h3><p>${guide[2*j+1]}</p><a href="https://${hosts[j]}/" target="_blank" rel="noopener">${a} ↗</a></div>`).join('')}</div>
 <h2>ChatGPT vs Grok</h2><p>${code==='ru'?'Откройте оба сервиса и отправьте один и тот же запрос выше. Сравните, сохранились ли даты и вопрос клиенту. Снизьте оценку, если появились выдуманные причины задержки. Оцените каждый ответ от 1 до 5 по трём критериям. Чем меньше правок и времени понадобилось, тем выше балл.':t[11]+' · 1–5'}</p>${[0,1].map(j=>`<div class="job"><b>${apps[j]}</b> ${(code==='ru'?['Точность','Готовность текста','Скорость']:['✓','✎','⏱']).map((sym,k)=>`<label>${sym} <select aria-label="${apps[j]} ${sym}" class="rate"><option value="0">–</option>${[1,2,3,4,5].map(x=>'<option>'+x+'</option>').join('')}</select></label>`).join('')} <output>0 / 15</output></div>`).join('')}`
 if(i>=18&&i<=21){
 const j=i-18
 const prompt=code==='ru'?samples[j][0]:[topics[16]+'. '+tasks[2],topics[24]+'. '+tasks[1],topics[17]+'. '+tasks[0],topics[9]+'. '+tasks[3]][j]
 html+=`<p class="lead">${guide[j*2+1]}</p><a class="btn" target="_blank" rel="noopener" href="https://${hosts[j]}/">01 · ${apps[j]} ↗</a><h2>02 · ${ui[2].replace('500 ','')}</h2><blockquote>${prompt} ${code==='ru'?'':rules[4]}</blockquote><h2>03 · ${guide[j*2]}</h2><p>${code==='ru'?samples[j][1]:guide[2*j+1]} ${t[10]}</p><a class="jump" href="${url(17)}">${t[2]} →</a>`
 }
 if(i===22)html+=privacy.map(p=>'<p>'+p+'</p>').join('')+'<a class="jump" href="#metrics">Google Analytics ↓</a>'
 if(i===23)html+=`<div class="job gift"><img width="100" height="100" src="/mur192.png" alt=""><p>${t[8]}</p><img width="240" height="240" src="/sol.png" alt="Solana QR"><code>${address}</code><button class="btn orange" id="walletCopy">${ui[9]} · SOL</button></div>`
 return `<main class="story more">${html}<p><a class="jump" href="${url(5)}">${g[1]} ↗</a></p></main>`
}
const index={}
exports.decorate=(html,code,i,url,rows,courses)=>{
 const {t,ui,topics,tasks,rules,guide}=data[code]
 const pageTitle=html.match(/<title>(.*?)<\/title>/)[1].split(' | ')[0]
 const body=html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1]||''
 ;(index[code]??=[]).push([pageTitle,url(i),body.replace(/<script[\s\S]*?<\/script>/g,'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').slice(0,6000),rows[0][4]])
 const a=n=>`<a href="${url(n)}">${t[n===16?1:n===17?2:n===22?3:4]}</a>`
 const encoded=encodeURIComponent('https://murdilimax.com'+url(i))
 const share=`<div class="extrashelf"><strong>${t[6]}</strong><a target="_blank" rel="noopener noreferrer" href="https://t.me/share/url?url=${encoded}">Telegram</a><a target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encoded}">WhatsApp</a><a target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/sharer/sharer.php?u=${encoded}">Facebook</a></div>`
 const search=`<button data-lookup><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 7 7"/></svg>${t[0]}</button>`
 const tips=[...tasks,...rules,guide[1],guide[3],guide[5],guide[7],t[10]]
 const bar=`<div class="extrashelf topbar">${search}<button id="scheme" aria-label="${t[5]}">☾</button><span id="suggest" hidden></span></div>`
 const dialog=`<dialog id="lookup"><form method="dialog"><button aria-label="×">×</button></form><input type="search" aria-label="${t[0]}" placeholder="${t[0]}" maxlength="100"><div id="hits" aria-live="polite"></div></dialog>`
 const rec=code==='ru'?[
 ['Соберите страницу для своей услуги','Опишите результат, добавьте пример работы и форму заявки в systeme.io.'],
 ['Соберите шаблоны в один файл','В systeme.io можно сделать страницу с описанием набора и отправлять файл по почте подписчикам.'],
 ['Автоматизируйте повторные письма','Сохраните проверенный текст как первое письмо в серии systeme.io. Проверьте его на своём адресе.'],
 ['Проверьте спрос на услугу','Укажите цену из своего расчёта на странице в systeme.io и добавьте форму заявки. Сравните число заявок с планом.'],
 ['Поделитесь подборкой промптов','Соберите удачные запросы в памятку и настройте её отправку после подписки в systeme.io.']
 ]:[1,3,6,7,8].map(n=>[courses[n][0],courses[n][1]])
 const conf={code,base:url(0),tips,copy:ui[9],done:ui[10],rec}
 return html.replace('</header>','</header>'+bar)
 .replace('<div id="options">',`<div id="options"><div class="daily"><b>${t[7]}</b><p id="today"></p></div>${a(23)}${a(16)}${a(17)}`)
 .replace('<footer>',share+'<footer>'+a(22)+a(23))
 .replace('<section class="lessonBox"',`<div class="extrashelf paths">${a(16)}${a(17)}${a(23)}</div><section class="lessonBox"`)
 .replace('</head>',`<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="/more.css"><script>try{document.documentElement.dataset.mode=localStorage.getItem('mur-mode')||'light'}catch{}</script></head>`)
 .replace('</body>',()=>dialog+`<script type="application/json" id="preferences">${JSON.stringify(conf).replaceAll('<','\\u003c')}</script><script defer src="/more-client.js"></script></body>`)
}
exports.finish=write=>{
 for(const file of ['sol.png','more-client.js'])write(file,fs.readFileSync(__dirname+'/'+file))
 const catalog=fs.readFileSync(__dirname+'/catalog.txt','utf8').trim().split(/\r?\n/)
 for(const [code,list] of Object.entries(index)){
 const {ui,topics,tasks,rules}=data[code]
 const groups=ui[20].split(',')
 catalog.forEach((row,n)=>row.split('|').forEach(pair=>{const [name,host]=pair.split(' ');list.push([name.replaceAll('_',' '),'https://'+host,groups[n],ui[1]])}))
 topics.forEach(topic=>tasks.forEach(task=>rules.forEach(rule=>list.push([topic,'',task+' '+rule,ui[2]]))))
 write((code==='ru'?'':code+'/')+'search.json',JSON.stringify(list))
 }
}
