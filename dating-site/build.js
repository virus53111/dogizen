const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert')
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r/g,'')
const more=require('./more')
const base=read('index.html')
const langs=read('languages.txt').trim().split(/\n\s*\n/).map(x=>x.split('\n').map(l=>l.split('|')))
const origin='https://murdilimax.com'
const hub=require('./hub')
const extras=require('./extras')

const slugs=['','budget/','prompts/','email/','week/','generator/','website/','freelance/','downloads/','shop/','course/','automation/','funnel/','sell-prompts/','magnitude/','tools/','earn/','compare/','chatgpt/','grok/','gemini/','perplexity/','privacy/','donate/']
const keys=['','budget','ideas','letters','week']
const route=(code,i)=>(code==='ru'?'/':'/'+code+'/')+slugs[i]
const urls=[]
const esc=t=>t.replaceAll('&','&amp;').replaceAll('"','&quot;')
const write=(name,body)=>{
 const file=path.join(__dirname,'public',name)
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,body)
}
const extra=`<style>
header{gap:14px}header .logo{flex-shrink:0} header nav{margin-left:auto} header .btn{white-space:nowrap} .grid2>*,.grid3>*{min-width:0} .hero>div{min-width:0} .tag{white-space:nowrap}nav{gap:1.6vw}header .btn{padding:12px 16px}
details{position:relative;margin-left:auto}
summary{list-style:none;cursor:pointer;font-size:15px;font-weight:800;border:1px solid #ddd9d2;padding:10px 14px;border-radius:28px;white-space:nowrap}
summary::-webkit-details-marker{display:none}
details div{position:absolute;right:0;top:110%;padding:10px;background:white;box-shadow:0 12px 45px #21150020;border-radius:22px;width:185px;max-height:65vh;overflow:auto}
details a{display:block;padding:7px 14px;border-radius:12px}details a:hover,details [aria-current]{background:#ffead9}
.story{width:min(100%,810px);margin:56px auto;padding:0 0 48px}
.story h1{font-size:clamp(34px,4.7vw,68px);line-height:1.1;letter-spacing:-.05em;text-wrap:balance}
.story p,.story blockquote{font-size:clamp(17px,1.4vw,20px);line-height:1.72}
.story .lead{font-size:1.22em;color:#262620}
.story .row{gap:16px;flex-wrap:wrap}
.story h3{margin-top:32px}
.story blockquote{background:#fff;border-left:4px solid #ff581b;box-shadow:0 7px 30px #4a2e1008}
.story blockquote button{color:#aa3507}
.related{border-top:1px solid #ddd;padding-top:26px;margin-top:50px}
.related a{display:block;padding:18px 0;border-bottom:1px solid #ddd;font-weight:700}
.related a:hover{color:#c74613}
h1,h2,h3,.btn{overflow-wrap:anywhere}
html:not([lang=ru]) .hero h1{font-size:clamp(44px,6.1vw,90px);line-height:1.04;letter-spacing:-.06em;hyphens:auto}
:lang(hi):is(h1,h2,h3,.eyebrow,.hero p,.simple,.tag){letter-spacing:normal!important;line-height:1.4!important}
@media(max-width:1200px){header nav{display:none}header nav.open{display:grid;position:absolute;top:100%;width:100%;background:white;padding:25px;border-radius:24px;box-shadow:0 15px 40px #0001}#menu{display:block;font-size:24px}header .btn{margin:0}}
@media(max-width:760px){header{gap:9px}summary{padding:8px 10px;font-size:13px}html:not([lang=ru]) .hero h1{font-size:clamp(40px,11vw,74px)}.story{margin-top:28px}.hero>div{min-width:0}.row,.actions{flex-wrap:wrap}.tag{font-size:11px}}
</style>`
const icon=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="13" fill="#ff581b"/><g stroke="white" stroke-width="5">${[0,30,60,90,120,150].map(d=>`<path transform="rotate(${d} 24 24)" d="M24 6V42"/>`).join('')}</g></svg>`
hub.setup(write)
write('favicon.svg',icon)
write('max-cat.webp',fs.readFileSync(path.join(__dirname,'max-cat.webp')))
write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
const affiliate=base.match(/href="(https:\/\/systeme.io\/ru\?sa=[^"]+)"/)[1]
const logo=base.match(/<a class="logo".*?<\/a>/)[0]
const labels={
  "ru": [
    "ru",
    "Генератор промптов",
    "Бесплатно составьте запрос для ChatGPT, Grok или Gemini. Выберите задачу и добавьте детали. Готовый текст обновится сразу.",
    "Задача",
    "Ваши пожелания",
    "Пример",
    "Очистить",
    "Готовый промпт",
    "Текст остаётся в браузере. Вставьте результат в выбранный чат.",
    "Если данных не хватает, сначала задай до трёх вопросов. Не выдумывай факты. Ответь по-русски.",
    "Составь бюджет на указанный период. Раздели обязательные расходы и резерв, покажи остаток и расчёт дневного лимита в таблице.",
    "Напиши вежливое письмо клиенту. Дай тему, короткий текст и один конкретный вопрос в конце. Не обещай ничего сверх указанных условий.",
    "Составь реалистичный план недели по дням. Укажи длительность задач, оставь запас и отдельно перечисли, что стоит перенести.",
    "Придумай меню из доступных продуктов. Дай рецепты с количеством порций, временем приготовления и общим списком покупок.",
    "Объясни тему простыми словами. Приведи бытовой пример и три вопроса для самопроверки.",
    "Меню",
    "Объяснить тему",
    "На 14 дней есть 500 €. За жильё нужно отдать 200 €, хочу оставить 50 € в запасе.",
    "Нужно перенести сдачу макета со среды на пятницу. Сегодня могу прислать эскиз.",
    "К пятнице нужно подготовить доклад. Есть час утром каждый будний день.",
    "Три ужина на двоих из риса, овощей и яиц. До 25 минут на блюдо.",
    "Как работает облачное хранилище? Объясни новичку."
  ],
  "en": [
    "en",
    "Prompt generator",
    "Create a free prompt for ChatGPT, Grok or Gemini. Choose a task and add details to see your prompt update instantly.",
    "Task",
    "Your details",
    "Example",
    "Clear",
    "Your prompt",
    "Your text stays in this browser. Paste the result into your preferred chat.",
    "If information is missing, ask up to three questions first. Do not invent facts. Answer in English.",
    "Build a budget for the specified period. Separate fixed expenses and reserves. Show the balance and daily limit calculation in a table.",
    "Draft a polite client email with a subject, a short message and one closing question. Make no extra promises.",
    "Plan the week day by day. Estimate durations, allow buffer time and list tasks to postpone.",
    "Plan meals using available ingredients. Include recipes, servings, cooking times and a combined shopping list.",
    "Explain the topic in simple terms. Give an everyday example and three self-test questions.",
    "Meal plan",
    "Explain a topic",
    "I have $500 for 14 days. Rent is $200 and I want to save $50.",
    "Move delivery from Wednesday to Friday. I can send a sketch today.",
    "A talk is due Friday. I have an hour each weekday morning.",
    "Three dinners for two with rice, vegetables and eggs. Up to 25 minutes each.",
    "How does cloud storage work? Explain it to a beginner."
  ],
  "lv": [
    "lv",
    "Vaicājumu ģenerators",
    "Bezmaksas rīks ChatGPT, Grok un Gemini vaicājumiem. Izvēlies uzdevumu un pievieno detaļas. Teksts mainīsies uzreiz.",
    "Uzdevums",
    "Tavas vēlmes",
    "Piemērs",
    "Notīrīt",
    "Gatavais vaicājums",
    "Teksts paliek pārlūkā. Ielīmē rezultātu izvēlētajā tērzētavā.",
    "Ja trūkst datu, vispirms uzdod līdz trim jautājumiem. Neizdomā faktus. Atbildi latviski.",
    "Izveido budžetu norādītajam periodam. Nodali obligātos izdevumus un rezervi. Tabulā parādi atlikumu un dienas limita aprēķinu.",
    "Uzraksti pieklājīgu e-pastu klientam ar tematu, īsu tekstu un vienu jautājumu noslēgumā. Nesoli neko papildus.",
    "Saplāno nedēļu pa dienām. Norādi darbu ilgumu, atstāj laika rezervi un uzskaiti atliekamos darbus.",
    "Izplāno maltītes no pieejamajiem produktiem. Pievieno receptes, porciju skaitu, gatavošanas laiku un kopīgu iepirkumu sarakstu.",
    "Izskaidro tēmu vienkārši. Sniedz ikdienas piemēru un trīs pašpārbaudes jautājumus.",
    "Ēdienkarte",
    "Izskaidrot tēmu",
    "Man ir 500 € uz 14 dienām. Īre ir 200 €, rezervei gribu atstāt 50 €.",
    "Pārcelt termiņu no trešdienas uz piektdienu. Skici varu nosūtīt šodien.",
    "Līdz piektdienai jāsagatavo runa. Katru darba dienas rītu man ir stunda.",
    "Trīs vakariņas diviem no rīsiem, dārzeņiem un olām. Līdz 25 minūtēm katrai.",
    "Kā darbojas mākoņkrātuve? Izskaidro iesācējam."
  ],
  "lt": [
    "lt",
    "Užklausų generatorius",
    "Nemokamai sukurkite užklausą „ChatGPT“, „Grok“ ar „Gemini“. Pasirinkite užduotį ir įrašykite detales. Tekstas atsinaujins iškart.",
    "Užduotis",
    "Jūsų pageidavimai",
    "Pavyzdys",
    "Išvalyti",
    "Parengta užklausa",
    "Tekstas lieka naršyklėje. Įklijuokite rezultatą į pasirinktą pokalbį.",
    "Jei trūksta duomenų, pirmiausia užduok iki trijų klausimų. Neišgalvok faktų. Atsakyk lietuviškai.",
    "Sudaryk nurodyto laikotarpio biudžetą. Atskirk privalomas išlaidas ir rezervą. Lentelėje parodyk likutį ir dienos ribos skaičiavimą.",
    "Parašyk mandagų laišką klientui. Pateik temą, trumpą tekstą ir vieną klausimą pabaigoje. Nežadėk nieko papildomai.",
    "Suplanuok savaitę dienomis. Nurodyk darbų trukmę, palik laiko atsargą ir išvardyk atidėtinus darbus.",
    "Sudaryk valgiaraštį iš turimų produktų. Pateik receptus, porcijas, gaminimo laiką ir bendrą pirkinių sąrašą.",
    "Paaiškink temą paprastai. Pateik kasdienį pavyzdį ir tris savikontrolės klausimus.",
    "Valgiaraštis",
    "Paaiškinti temą",
    "Turiu 500 € 14 dienų. Nuoma 200 €, noriu atidėti 50 €.",
    "Terminą perkelti iš trečiadienio į penktadienį. Eskizą galiu atsiųsti šiandien.",
    "Iki penktadienio reikia parengti kalbą. Kasdien darbo dienomis ryte turiu valandą.",
    "Trys vakarienės dviem iš ryžių, daržovių ir kiaušinių. Iki 25 minučių kiekvienai.",
    "Kaip veikia debesijos saugykla? Paaiškink pradedančiajam."
  ],
  "et": [
    "et",
    "Päringugeneraator",
    "Koosta tasuta päring ChatGPT, Groki või Gemini jaoks. Vali ülesanne ja lisa üksikasjad. Tekst uueneb kohe.",
    "Ülesanne",
    "Sinu soovid",
    "Näide",
    "Tühjenda",
    "Valmis päring",
    "Tekst jääb brauserisse. Kleebi tulemus valitud vestlusse.",
    "Kui andmeid napib, esita esmalt kuni kolm küsimust. Ära mõtle fakte välja. Vasta eesti keeles.",
    "Koosta antud perioodi eelarve. Eralda püsikulud ja varu. Näita tabelis jääki ja päevalimiidi arvutust.",
    "Kirjuta kliendile viisakas e-kiri. Lisa teema, lühike tekst ja lõppu üks küsimus. Ära anna lisalubadusi.",
    "Planeeri nädal päevade kaupa. Hinda tööde kestust, jäta varuaega ja loetle edasi lükatavad tööd.",
    "Koosta menüü olemasolevatest toiduainetest. Lisa retseptid, portsjonid, valmistusaeg ja ühine ostunimekiri.",
    "Selgita teemat lihtsalt. Too argine näide ja kolm enesekontrolli küsimust.",
    "Menüü",
    "Selgita teemat",
    "Mul on 14 päevaks 500 €. Üür on 200 €, varuks tahan jätta 50 €.",
    "Tõsta tähtaeg kolmapäevalt reedele. Visandi saan saata täna.",
    "Reedeks on vaja kõnet. Igal tööpäeva hommikul on mul tund aega.",
    "Kolm õhtusööki kahele riisist, köögiviljadest ja munadest. Kuni 25 minutit korraga.",
    "Kuidas töötab pilvesalvestus? Selgita algajale."
  ],
  "de": [
    "de",
    "Prompt-Generator",
    "Erstelle kostenlos einen Prompt für ChatGPT, Grok oder Gemini. Wähle eine Aufgabe und ergänze Details. Der Text aktualisiert sich sofort.",
    "Aufgabe",
    "Deine Wünsche",
    "Beispiel",
    "Leeren",
    "Dein Prompt",
    "Dein Text bleibt im Browser. Füge das Ergebnis in den Chat deiner Wahl ein.",
    "Falls Angaben fehlen, stelle zuerst bis zu drei Fragen. Erfinde keine Fakten. Antworte auf Deutsch.",
    "Erstelle ein Budget für den genannten Zeitraum. Trenne Fixkosten und Rücklagen. Zeige Restbetrag und Berechnung des Tageslimits in einer Tabelle.",
    "Schreibe eine höfliche Kundenmail mit Betreff, kurzem Text und einer abschließenden Frage. Mache keine zusätzlichen Zusagen.",
    "Plane die Woche tageweise. Schätze die Dauer, lasse Puffer und liste auf, was warten kann.",
    "Plane Mahlzeiten mit den vorhandenen Zutaten. Gib Rezepte, Portionen, Kochzeiten und eine gemeinsame Einkaufsliste an.",
    "Erkläre das Thema einfach. Gib ein Alltagsbeispiel und drei Fragen zum Selbsttest.",
    "Speiseplan",
    "Thema erklären",
    "500 € für 14 Tage. Die Miete beträgt 200 €, ich möchte 50 € zurücklegen.",
    "Abgabe von Mittwoch auf Freitag verschieben. Heute kann ich eine Skizze schicken.",
    "Bis Freitag brauche ich einen Vortrag. Werktags habe ich morgens eine Stunde.",
    "Drei Abendessen für zwei mit Reis, Gemüse und Eiern. Jeweils maximal 25 Minuten.",
    "Wie funktioniert ein Cloudspeicher? Erkläre es für Anfänger."
  ],
  "fr": [
    "fr",
    "Générateur de prompts",
    "Créez gratuitement une consigne pour ChatGPT, Grok ou Gemini. Choisissez une tâche et ajoutez vos précisions. Le texte évolue en direct.",
    "Tâche",
    "Vos précisions",
    "Exemple",
    "Effacer",
    "Votre prompt",
    "Le texte reste dans votre navigateur. Collez le résultat dans la conversation de votre choix.",
    "Si des informations manquent, pose d’abord trois questions au maximum. N’invente rien. Réponds en français.",
    "Établis un budget pour la période indiquée. Sépare les charges et la réserve. Présente le solde et le calcul du plafond quotidien dans un tableau.",
    "Rédige un e-mail courtois à un client avec un objet, un texte bref et une question finale. Ne fais aucune promesse supplémentaire.",
    "Organise la semaine jour par jour. Estime les durées, garde une marge et liste les tâches à reporter.",
    "Prépare un menu avec les ingrédients disponibles. Donne les recettes, les portions, les temps de préparation et une liste de courses commune.",
    "Explique le sujet simplement. Donne un exemple du quotidien et trois questions pour vérifier ma compréhension.",
    "Menu",
    "Expliquer un sujet",
    "J’ai 500 € pour 14 jours. Loyer de 200 €, réserve souhaitée de 50 €.",
    "Reporter la livraison de mercredi à vendredi. Je peux envoyer un croquis aujourd’hui.",
    "Je dois préparer un exposé pour vendredi. J’ai une heure chaque matin en semaine.",
    "Trois dîners pour deux avec du riz, des légumes et des œufs. Maximum 25 minutes par repas.",
    "Comment fonctionne le stockage en ligne ? Explique-le à un débutant."
  ],
  "es": [
    "es",
    "Generador de prompts",
    "Crea gratis una petición para ChatGPT, Grok o Gemini. Elige una tarea y añade detalles. El texto se actualiza al instante.",
    "Tarea",
    "Tus indicaciones",
    "Ejemplo",
    "Borrar",
    "Tu prompt",
    "El texto se queda en el navegador. Pega el resultado en el chat que prefieras.",
    "Si faltan datos, haz primero hasta tres preguntas. No inventes hechos. Responde en español.",
    "Prepara un presupuesto para el período indicado. Separa los gastos fijos y la reserva. Muestra el saldo y el cálculo del límite diario en una tabla.",
    "Redacta un correo amable para un cliente con asunto, un mensaje breve y una pregunta final. No hagas promesas adicionales.",
    "Organiza la semana por días. Calcula la duración de las tareas, deja margen e indica qué se puede aplazar.",
    "Crea un menú con los ingredientes disponibles. Incluye recetas, raciones, tiempos de preparación y una lista de compras conjunta.",
    "Explica el tema con palabras sencillas. Da un ejemplo cotidiano y tres preguntas de autoevaluación.",
    "Menú",
    "Explicar un tema",
    "Tengo 500 € para 14 días. El alquiler es de 200 € y quiero reservar 50 €.",
    "Pasar la entrega del miércoles al viernes. Hoy puedo enviar un boceto.",
    "Tengo que preparar una charla para el viernes. Dispongo de una hora cada mañana de lunes a viernes.",
    "Tres cenas para dos con arroz, verduras y huevos. Máximo 25 minutos por cena.",
    "¿Cómo funciona el almacenamiento en la nube? Explícalo para principiantes."
  ],
  "hi": [
    "hi",
    "प्रॉम्प्ट जनरेटर",
    "ChatGPT, Grok या Gemini के लिए मुफ़्त प्रॉम्प्ट बनाएँ। काम चुनें और अपनी ज़रूरत लिखें। तैयार प्रॉम्प्ट तुरंत बदल जाएगा।",
    "काम",
    "आपकी ज़रूरत",
    "उदाहरण",
    "साफ़ करें",
    "आपका प्रॉम्प्ट",
    "आपका टेक्स्ट ब्राउज़र में रहता है। नतीजा अपनी पसंद की चैट में पेस्ट करें।",
    "जानकारी कम हो तो पहले तीन तक सवाल पूछो। तथ्य मत गढ़ो। हिन्दी में जवाब दो।",
    "दी गई अवधि का बजट बनाओ। ज़रूरी खर्च और बचत अलग रखो। बची रकम और रोज़ की सीमा का हिसाब तालिका में दिखाओ।",
    "ग्राहक को विनम्र ईमेल लिखो। विषय, छोटा संदेश और अंत में एक सवाल दो। कोई अतिरिक्त वादा मत करो।",
    "हफ़्ते की दिनवार योजना बनाओ। हर काम का समय बताओ, कुछ समय खाली रखो और टाले जा सकने वाले काम लिखो।",
    "उपलब्ध सामग्री से मेन्यू बनाओ। विधि, लोगों की संख्या, समय और एक संयुक्त खरीदारी सूची दो।",
    "विषय को आसान भाषा में समझाओ। रोज़मर्रा का एक उदाहरण और अभ्यास के लिए तीन सवाल दो।",
    "मेन्यू",
    "विषय समझाएँ",
    "14 दिनों के लिए ₹10,000 हैं। किराया ₹4,000 है और ₹1,000 बचाने हैं।",
    "डिज़ाइन बुधवार की जगह शुक्रवार को देना है। आज स्केच भेज सकता हूँ।",
    "शुक्रवार तक भाषण तैयार करना है। हर कार्यदिवस सुबह एक घंटा है।",
    "दो लोगों के लिए चावल, सब्ज़ियों और अंडों से तीन रातों का खाना। हर बार 25 मिनट तक।",
    "क्लाउड स्टोरेज कैसे काम करता है? शुरुआत से समझाओ।"
  ]
}
function promptTool(g,choices,copy,done){
 const [,title,desc,task,details,example,clear,result,hint]=g
 return `<main class="tool">
 <style>
 .tool{max-width:1120px;padding:52px 0 75px}
 .tool h1{font-size:clamp(36px,6vw,80px);letter-spacing:-.065em;line-height:1.13;margin:15px 0}
 .tool>p{max-width:68ch;margin-bottom:32px}
 .tool .grid2{align-items:stretch}
 .tool .panel{background:white;box-shadow:0 12px 45px #37230b08;border:1px solid #eeeae3;padding:clamp(20px,3vw,38px)}
 .tool label,.tool h2{display:block;font-weight:800;font-size:20px;letter-spacing:-.03em;margin:0 0 12px}
 .tool select,.tool textarea{display:block;width:100%;border-radius:16px;background:#faf9f6;border:1px solid #dbd9d3;padding:15px;font:inherit;color:#20201f;margin-bottom:22px}
 .tool textarea{resize:vertical;min-height:145px;margin-bottom:14px}
 .tool :focus-visible{outline:3px solid #ff732d;outline-offset:3px}
 .tool .dark{display:flex;flex-direction:column;background:radial-gradient(ellipse at 100% 0%,#51301f,transparent 58%),#201f1d;color:white}
 .tool .dark .row{margin-bottom:20px;gap:12px}
 .tool h2{margin:0}
 .tool output{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;flex:1;margin-bottom:28px}
 .tool .dark small{color:#d8d5cf}
 .tool .dark svg{color:#ff6722;width:38px;height:38px}
 .tool .row{gap:14px}
 .tool .simple{border:0;text-decoration:underline;text-underline-offset:4px}
 .tool .btn{font-size:16px;padding:14px 20px}
 @media(max-width:760px){.tool{padding-top:32px}.tool .btn{font-size:14px}}
 </style>
 <div class="eyebrow">ChatGPT · Grok · Gemini</div>
 <h1>${title}<em>.</em></h1><p>${desc}</p>
 <div class="grid2"><div class="panel">
 <label for="job"><em>01</em> &nbsp;${task}</label>
 <select id="job">${choices.map((c,k)=>`<option value="${k}">${c}</option>`).join('')}</select>
 <label for="notes"><em>02</em> &nbsp;${details}</label>
 <textarea id="notes" maxlength="2400" rows="5" autocomplete="off" placeholder="${esc(g[17])}"></textarea>
 <div class="row"><button id="sampleText" class="btn">+ ${example}</button><button id="erase" class="simple">${clear}</button></div>
 </div><div class="panel dark"><div class="row"><h2>${result}</h2><svg viewBox="0 0 40 40"><use href="#sun"/></svg></div>
 <output id="ready" for="job notes" aria-live="off">${g[10]} ${g[9]}</output>
 <button class="btn orange" id="copyText" aria-live="polite">${copy}</button><small>${hint}</small>
 </div></div></main>
 <script>
 (()=>{
 const find=id=>document.getElementById(id)
 const jobs=${JSON.stringify(g.slice(10,15))},examples=${JSON.stringify(g.slice(17))}
 const pick=find('job'),notes=find('notes'),out=find('ready'),button=find('copyText')
 const refresh=()=>{
   notes.placeholder=examples[pick.selectedIndex]
   out.textContent=[jobs[pick.selectedIndex],notes.value.trim(),${JSON.stringify(g[9])}].filter(Boolean).join('\\n\\n')
   button.textContent=${JSON.stringify(copy)}
 }
 pick.onchange=()=>{if(examples.includes(notes.value))notes.value='';refresh()}
 notes.oninput=refresh
 find('sampleText').onclick=()=>{notes.value=examples[pick.selectedIndex];refresh();notes.focus()}
 find('erase').onclick=()=>{notes.value='';refresh();notes.focus()}
 button.onclick=async()=>{
   const value=out.textContent
   try{await navigator.clipboard.writeText(value);if(value===out.textContent)button.textContent=${JSON.stringify(done)}+' ✓'}
   catch{window.prompt(${JSON.stringify(copy)},value)}
 }
 refresh()
 })()
 </script>`
}

const contextRows=`ru|Сделали таблицу бюджета? Покажите пример недели и предложите скачать пустой шаблон.|Поделитесь подборкой запросов через страницу подписки и автоматическое письмо.|Сохраните удачный ответ как шаблон приветственного письма для новых клиентов.|Предложите свой недельный план в обмен на подписку и отправляйте его автоматически.
en|Preview a week of your budget sheet and offer the blank template for download.|Share your prompt collection through a signup page and an automatic email.|Turn a useful draft into a welcome email for new clients.|Offer your weekly planner on a signup page and send it automatically.
lv|Parādi vienu budžeta nedēļu un piedāvā lejupielādēt tukšu veidni.|Piedāvā vaicājumus pierakstīšanās lapā un nosūti tos automātiski.|Pārveido melnrakstu par sveiciena vēstuli jaunajiem klientiem.|Pēc pieteikšanās automātiski nosūti nedēļas plānu.
lt|Parodykite vieną biudžeto savaitę ir pasiūlykite atsisiųsti tuščią šabloną.|Pasiūlykite užklausas registracijos puslapyje ir išsiųskite jas automatiškai.|Paverskite juodraštį sveikinimo laišku naujiems klientams.|Po registracijos automatiškai išsiųskite savaitės planą.
et|Näita üht eelarvenädalat ja paku tühja malli allalaadimiseks.|Paku päringuid liitumislehel ja saada need automaatselt.|Muuda mustand uute klientide tervituskirjaks.|Saada nädalaplaan pärast liitumist automaatselt.
de|Zeige eine Budgetwoche und biete die leere Vorlage zum Download an.|Teile deine Prompts über eine Anmeldeseite mit automatischer E-Mail.|Mach aus dem Entwurf eine Willkommensmail für neue Kunden.|Verschicke deinen Wochenplan nach der Anmeldung automatisch.
fr|Montrez une semaine de budget et proposez le modèle vierge à télécharger.|Partagez vos prompts via une page d’inscription et un e-mail automatique.|Transformez ce brouillon en message de bienvenue pour vos clients.|Envoyez votre planning automatiquement après inscription.
es|Muestra una semana de presupuesto y ofrece la plantilla vacía para descargar.|Comparte tus prompts con una página de registro y un correo automático.|Convierte el borrador en un correo de bienvenida para clientes nuevos.|Envía tu plan semanal automáticamente tras el registro.
hi|एक हफ़्ते का बजट दिखाएँ और खाली टेम्पलेट डाउनलोड करने दें।|पंजीकरण पेज और स्वचालित ईमेल से अपने प्रॉम्प्ट साझा करें।|इस मसौदे को नए ग्राहकों के स्वागत ईमेल में बदलें।|पंजीकरण के बाद साप्ताहिक योजना अपने आप भेजें।
`.trim().split(/\r?\n/).map(x=>x.split("|"))
const courses=Object.fromEntries(read('course.txt').trim().split(/\n\s*\n/).map(group=>{
 const data=group.split('\n').map(l=>l.split('|'))
 assert.equal(data.length,9)
 assert.equal(data[0].length,14)
 for(const lesson of data.slice(1))assert.equal(lesson.length,5)
 return [data[0][0],data]
}))
const salesStyle=`<style>
header .partnerTop{margin:0;display:flex;flex-direction:column;align-items:center;gap:3px;white-space:nowrap}
.partnerTop small{font-size:11px;color:#68635e;margin:0}
header .partnerTop .btn{display:flex;font-size:14px;padding:12px 18px}
.shortLabel{display:none}
header nav{gap:1.6vw} header .partnerTop small{margin:0} .lessonBox>*{min-width:0}
.lessonBox,.pitch{background:linear-gradient(120deg,#fff1db,#ffdbbf);padding:clamp(22px,4vw,48px);border-radius:30px}
.lessonBox{display:grid;grid-template-columns:1fr 1.15fr;gap:32px;align-items:center}
.lessonBox h2{margin-bottom:20px;font-size:clamp(32px,3.8vw,56px)}
.lessonBox .lessonList{display:grid;gap:8px;min-width:0}
.lessonList a,.lessonList summary{display:flex;gap:15px;align-items:center;font-size:16px;line-height:1.4;padding:16px;border-radius:16px;background:#ffffffc9;font-weight:700;white-space:normal;overflow-wrap:anywhere}
.lessonList a:hover{background:white;transform:translateY(-2px)}
.lessonList strong{color:#ae3a0c}
.lessonList details{margin:0;position:static}
.lessonList details a{margin-top:7px}
.lessonList summary{border:1px solid #2222;background:transparent;justify-content:space-between}
.lessonList summary:after{content:'+'}
.lessonList details[open] summary:after{content:'−'}
.pitch{margin:34px 0;display:flex;align-items:center;justify-content:space-between;gap:24px;flex-wrap:wrap}
.pitch h2,.pitch h3{margin:0;font-size:clamp(24px,3vw,34px);line-height:1.18}
.pitch p{margin:10px 0 0;font-size:17px;max-width:45ch;color:#44372e}
.pitch small,.courseNote{color:#634c3b;font-size:12px;margin:8px 0 0}
.story .pitch .btn,.lessonBox .btn{font-size:16px}
.story h2{font-size:clamp(24px,2.4vw,32px);margin:32px 0 14px;letter-spacing:-.04em}
.progressBar{margin:24px 0;display:flex;gap:5px}
.progressBar span{height:5px;border-radius:6px;flex:1;background:#e6e3df}
.progressBar .on{background:#ff591d}
.journey{display:flex;gap:14px;flex-wrap:wrap;justify-content:space-between;align-items:center}
.journey a{font-size:15px;font-weight:800;text-decoration:underline;text-underline-offset:5px}
.tool+.pitch{margin:0 auto 64px;max-width:1120px}
@media(max-width:850px){.lessonBox{grid-template-columns:1fr}.lessonBox .btn{white-space:normal}}
@media(max-width:760px){header{height:86px;gap:8px}header .partnerTop .btn{font-size:13px;padding:9px 12px}.longLabel{display:none}.shortLabel{display:inline}.partnerTop small{font-size:10px}header .logo{font-size:20px;gap:5px}header .logo svg{width:24px}header details summary{padding:7px 8px}header details div{right:-70px}.lessonList a{font-size:15px}}
@media(max-width:405px){header .logo svg{display:none}header .logo{font-size:18px}header .partnerTop .btn{padding:8px;font-size:12px}header{width:96%;gap:5px}header details summary{font-size:12px;padding:6px}}
</style>`
const tracking=`<script>
function countPartner(event){
 if(!event.isTrusted || (event.type==='auxclick' && event.button!==1)) return
 const link=event.target.closest('a[data-source]')
 if(!link)return
 try{navigator.sendBeacon('/events/click/'+link.dataset.source)}catch{}
}
document.addEventListener('click',countPartner)
document.addEventListener('auxclick',countPartner)
</script>`
function salesPage(data,i,code,url,affiliate,g){
 const [[,course,start,,heading,pitch,trial,first,exercise,check,next,all,share,free]]=data
 const source=code+'-'+(slugs[i].replace('/','')||'home')
 const partner=(position,label,orange=false)=>{
 const tag=source+'-'+position
 const href=(code==='ru'?affiliate:affiliate.replace('/ru?','/?'))+'&amp;tk='+tag
 return `<a href="${href}" data-source="${tag}" class="btn${orange?' orange':''}" target="_blank" rel="sponsored noopener">${label}</a>`
 }
 const top=`<div class="partnerTop">${partner('top','<span class="longLabel">'+start+' ↗</span><span class="shortLabel">systeme.io ↗</span>')}</div>`
 const cta=`<section class="pitch"><div><h3>${i===5?share:i<5?"systeme.io":heading}</h3><p>${i<5?contextRows.find(row=>row[0]===code)[i]:pitch}</p></div><div>${partner('body',trial+' ↗',true)}</div></section>`
 const item=n=>`<a href="${url(n+5)}"><strong>0${n}</strong> ${data[n][0]} ↗</a>`
 const index=`<section class="lessonBox" id="business"><div><div class="eyebrow">${free} · 8</div><h2>${course}</h2><p>${pitch}</p>${partner('course',trial+' ↗')}</div><div class="lessonList">${item(1)}<details id="lessons"><summary>${all}</summary>${data.slice(2).map((_,k)=>item(k+2)).join('')}</details></div></section>`
 let story=''
 if(i>=6&&i<14){
 const n=i-5,[title,lead,step,prompt,test]=data[n]
 story=`<main><article class="story">
 <div class="row"><a class="simple" href="${url(0)}#business">← ${course}</a><strong>0${n} / 08</strong></div>
 <div class="progressBar" aria-hidden="true">${Array.from({length:8},(_,k)=>'<span class="'+(k<n?'on':'')+'"></span>').join('')}</div>
 <h1>${title}</h1><p class="lead">${lead}</p>
 <h2>${first}</h2><p>${step}</p>
 <h2>${exercise}</h2><blockquote>${prompt}</blockquote>
 <h2>${check}</h2><p>${test}</p>
 ${cta}
 <div class="journey"><a href="${url(5)}">${g[1]}</a>${n<8?'<a href="'+url(i+1)+'">'+next+' →</a>':'<a href="'+url(0)+'#business">'+all+' →</a>'}</div>
 </article></main>`
 }
 return {top,cta,index,story,course,partner}
}

for(const rows of langs){
 const [code,name,headline,description,articles,free,wallet,mail,week,money,time,job,balance,copy,done,next,home]=rows[0]
 const ru=code==='ru'
 assert.equal(rows[0].length,17,code)
 if(!ru)assert.deepEqual(rows.slice(1).map(x=>x.length),[5,19,5,5,13],code)
 const [label,s1,s2,s3,p1,p2,p3,guide,download,project,offer,trial,how]=rows[5]||[]
 const url=i=>route(code,i),root=url(0)
 const cat=['',money,time,job,balance]
 const prompts=ru?[]:rows[2].slice(3,-1)
 const cards=[1,2,3,4].map(j=>`<a class="card" href="${url(j)}"><span class="row">0${j} / ${cat[j]} <b>↗</b></span><h3>${rows[j][0]}</h3></a>`).join('\n')
 const foot=`<footer>${logo.replace('#top',root)}<a href="${root}#articles">${articles}</a><a href="${root}#free">${free}</a><a href="#top" aria-label="${home}">↑</a></footer>`
 const g=labels[code]; assert.equal(g.length,22,code)
 for(let i=0;i<24;i++){
 const sales=salesPage(courses[code],i,code,url,affiliate,g)
 const [title,desc]=i>=16?more.meta(code,i):i===15?[hub.dict[code].ui[0]+' · '+hub.dict[code].ui[1],hub.dict[code].ui.slice(1,6).join(' · ')]:i===14?['Magnitude · '+extras.words[code][0],extras.words[code][1]]:i>=6?courses[code][i-5]:i===5?g.slice(1):i?rows[i]:[headline,description]
 const canonical=origin+url(i)
 urls.push(canonical)
 const alternate=langs.map(([[k]])=>`<link rel="alternate" hreflang="${k}" href="${origin+route(k,i)}">`).join('\n')
 const picker=`<details><summary>◎ ${code.toUpperCase()} ⌄</summary><div>${langs.map(([[k,n]])=>`<a href="${route(k,i)}" lang="${k}" hreflang="${k}" ${code===k?'aria-current="page"':''}>${n}</a>`).join('')}</div></details>`
 const schema={'@context':'https://schema.org','@type':i===5?'WebPage':i?'Article':'WebSite',url:canonical,inLanguage:code,name:i?title:'murdilimax',description:desc,image:origin+'/max-cat.webp',...(i&&i!==5?{headline:title,author:{'@type':'Organization',name:'murdilimax',url:origin+'/'}}:{})}
 const meta=`<title>${title} | murdilimax</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canonical}">
${alternate}
<link rel="alternate" hreflang="x-default" href="${origin+route('ru',i)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="${i&&i!==5?'article':'website'}">
<meta property="og:site_name" content="murdilimax">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${origin}/max-cat.webp">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(schema)}</script>`
 let html=base.replace('lang="ru"','lang="'+code+'"').replace(/<title>.*\n<meta name="description".*>/,meta).replace('</head>',extra+'</head>').replace('src="max-cat.webp"','src="/max-cat.webp"')
 const head=html.split('<header>')[0]+`<header>${logo.replace('#top',root)}<nav id="links"><a href="${root}#how">${ru?'Как это работает':how}</a><a href="${root}#articles">${articles}</a></nav>${picker}<a class="btn" href="${root}#free">${free} ↗</a><button id="menu" aria-label="${articles}" aria-expanded="false" aria-controls="links">☰</button></header>`
 const scripts=`<script>
 const menu=document.querySelector('#menu'),nav=document.querySelector('#links'),picker=document.querySelector('details');
 function closeMenus(){picker.open=false;nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenus()});
 document.addEventListener('click',e=>{if(!picker.contains(e.target))picker.open=false;if(e.target!==menu){nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}});
 menu.onclick=()=>menu.setAttribute('aria-expanded',String(nav.classList.toggle('open')));
 document.querySelectorAll('blockquote').forEach(box=>{
 const text=box.textContent.replace(/^\\d+\\. /,''),button=document.createElement('button');
 button.textContent=${JSON.stringify(copy)};
 button.onclick=async()=>{try{await navigator.clipboard.writeText(text);button.textContent='${done} ✓'}catch{prompt('${copy}',text)}};
 box.append(button);
 });
 </script></body></html>`
 if(i>=16){html=head+more.page(code,i,url,g)+sales.cta+foot+scripts}
 else if(i===15){html=head+hub.page(code,url,g)+sales.cta+foot+scripts}
 else if(i===14){html=head+extras.page(code,url,g)+sales.cta+foot+scripts}
 else if(i>=6){html=head+sales.story+foot+scripts}
 else if(i===5){html=head+promptTool(g,[wallet,mail,week,g[15],g[16]],copy,done)+foot+scripts}
 else if(i){
 const body=ru?base.split('<template id="'+keys[i]+'">')[1].split('</template>')[0]:`<p>${rows[i][2]}</p>${rows[i].slice(3,-1).map((q,k)=>`<blockquote>${i===2?(k+1)+'. ':''}${q}</blockquote>`).join('\n')}<p>${rows[i].at(-1)}</p>`
 html=head+`<main><article class="story"><div class="row"><a class="simple" href="${root}#articles">← ${articles}</a><div class="eyebrow">${cat[i]}</div></div><h1>${title}</h1><p class="lead">${desc}</p>${body}<aside class="related"><h3>${next}</h3>${[1,2,3,4].filter(j=>j!==i).map(j=>`<a href="${url(j)}">${rows[j][0]} ↗</a>`).join('')}</aside></article></main>`+foot+scripts
 }else if(ru){
 html=html.replace('</nav>','</nav>'+picker).replace(/<button class="card"[\s\S]*?<\/button>\s*(?=<\/div><\/section>)/,cards).replace('<button class="btn" data-read="ideas"><span>Выбрать запрос ↗</span></button>','<a class="btn" href="/prompts/">Выбрать запрос ↗</a>')
 .replace(/<template id="budget">[\s\S]*?<template id="ideas">/,'<template id="ideas">').replace(/<template id="letters">[\s\S]*?<template id="sample">/,'<template id="sample">')
 }else{
 const art=html.slice(html.indexOf('<div class="art"'),html.indexOf('</section>')).replace('Свести бюджет',wallet).replace('Написать письмо',mail).replace('Составить план',week)
 const last=headline.lastIndexOf(' ')
 const file=[guide,p2,p3,...[0,1,6,11,10].map((n,k)=>(k+1)+'. '+prompts[n]),canonical].join('\n\n')
 html=head+`<main><section class="hero"><div><div class="eyebrow">${label}</div><h1>${headline.slice(0,last)} <em>${headline.slice(last+1)}.</em></h1><p>${desc}</p><div class="actions"><a class="btn orange" href="#articles">${articles} →</a><a class="simple" href="#how">${how} ↓</a></div></div>${art}</section>
 <section id="how"><h2>${how}</h2><div class="grid3">${[s1,s2,s3].map((t,k)=>`<div class="step"><svg><use href="#${['calendar','mail','wallet'][k]}"/></svg><h3>${t}</h3><p>${[p1,p2,p3][k]}</p></div>`).join('')}</div></section>
 <section id="articles"><h2>${articles}<em>.</em></h2><div class="grid2">${cards}</div></section>
 <section class="grid2"><div id="free" class="panel"><div class="eyebrow">${free}</div><h2>${guide}</h2><a class="btn" download="murdilimax-${code}.txt" href="data:text/plain;charset=utf-8,${encodeURIComponent('\ufeff'+file)}">${download} · TXT ↓</a></div>
 <div class="panel dark"><div class="eyebrow">${project}</div><h2>systeme.io</h2><p>${offer}</p><a class="btn orange" rel="sponsored noopener" target="_blank" href="${affiliate.replace('/ru?','/?')}">${trial} ↗</a></div></section></main>`+foot+scripts
 }
 assert.equal(html.match(/<h1(?: [^>]*)?>/g)?.length,1)
 assert.equal(html.match(/hreflang="x-default"/g)?.length,1)
 if(i===2)assert.equal(html.match(/<blockquote>/g).length,15)
 assert(!html.includes('>undefined<'))
 if(i===0){
   html=html.replace(/<a class="btn orange" href="#articles">.*?<\/a><a class="simple" href="#how">.*?<\/a>/,'<a class="btn" href="'+url(5)+'">'+g[1]+' ↗</a><a class="simple" href="#articles">'+articles+' ↓</a>')
 }else if(i<5){
   html=html.replace('<aside class="related">','<a class="btn" href="'+url(5)+'">'+g[1]+' ↗</a><aside class="related">')
 }
 html=html.replace('</head>',salesStyle+'</head>').replace('</body>',tracking+'</body>')
 .replace(/<a class="btn" href="[^"]*#free">.*?<\/a>\s*<button id="menu"/,sales.top+'<button id="menu"')
 .replace(/<a href="#pack">Промпты<\/a><a href="#reviews">Отзывы<\/a>/,'')
 .replace('</nav>','<a href="'+root+'#business">'+sales.course+'</a></nav>')
 if(!i){
 html=html.replace('<section id="how">',sales.index+'<section id="how">')
 .replace(/<section class="panel partner row">[\s\S]*?<\/section>/,'')
 .replace(/<div class="panel dark"><div class="eyebrow">[^<]*<\/div><h2>systeme.io<\/h2>.*?<\/div><\/section>/,'<div class="panel dark"><div class="eyebrow">'+sales.course+'</div><h2>'+courses[code][7][0]+'</h2><p>'+courses[code][7][1]+'</p><a class="btn orange" href="'+url(12)+'">'+articles+' ↗</a></div></section>')
 .replace('<section id="reviews">','<section hidden id="reviews">')
 }else if(i===5)html=html.replace('</main>','</main>'+sales.cta)
 else if(i<5)html=html.replace('<aside class="related">',sales.cta+'<aside class="related">')
 assert.equal((html.match(/data-source="/g)||[]).length,2,canonical)
 if(i!==5)assert(html.includes('href="'+url(5)+'"'),canonical)
 write(url(i)+'index.html',more.decorate(hub.mount(extras.enhance(html,code,url,i,courses[code],sales,g),code,url,i),code,i,url,rows,courses[code]))
 }
}
assert.equal(new Set(urls).size,216)
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'<url><loc>'+u+'</loc></url>').join('\n')+'\n</urlset>')
console.log(urls.length,'pages built')







write('ceadb504fa974ea7810c53efc687091e.txt','ceadb504fa974ea7810c53efc687091e')

more.finish(write)
write('more.css',require('./design').replace(/^<style[^>]*>|<\/style>$/g,'')+'\n'+read('more.css'))
