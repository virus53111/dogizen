const rows=[
  ['property','Двухкомнатная квартира в Риге','Рига','LV',520,'Светлая квартира с отдельной спальней и гостиной. Кухня оборудована плитой и холодильником. Двор тихий, рядом остановка трамвая и продуктовые магазины. Цена указана за месяц, коммунальные расходы отдельно.'],
  ['vehicles','Семейный универсал, 2016 год','Каунас','LT',6900,'Серый универсал с бензиновым двигателем и механической коробкой. Пробег 164 000 км. Складывающиеся задние сиденья, кондиционер и два комплекта колёс. На кузове есть небольшие следы эксплуатации.'],
  ['jobs','Бариста в небольшой кофейне','Таллин','EE',1350,'Работа за стойкой, приготовление эспрессо и напитков на молоке. Сменный график, обучение на месте. Оплата указана за месяц до вычета налогов при полной занятости.'],
  ['services','Покраска стен и потолков','Даугавпилс','LV',45,'Подготовка поверхности, защита мебели и пола, покраска в два слоя. Подходит для жилых комнат и небольших офисов. Цена указана за минимальный выезд, материалы рассчитываются отдельно.'],
  ['electronics','Ноутбук 14″, 16 ГБ / 512 ГБ','Вильнюс','LT',320,'Компактный ноутбук для учёбы и работы. Матовый экран, оперативная память 16 ГБ и SSD 512 ГБ. Корпус с небольшими следами использования, зарядное устройство в комплекте.'],
  ['home','Дубовый комод с четырьмя ящиками','Тарту','EE',95,'Комод шириной 82 см и глубиной 42 см. Все ящики свободно открываются. На верхней панели есть небольшой след от вазы. Подойдёт для спальни или прихожей.'],
  ['fashion','Непромокаемая куртка, размер M','Лиепая','LV',35,'Тёмно-синяя куртка с капюшоном, проклеенными швами и двумя карманами на молнии. Лёгкая подкладка, регулируемые манжеты. Длина по спинке 72 см.'],
  ['sport','Городской велосипед, 7 скоростей','Клайпеда','LT',145,'Голубой велосипед с удобной посадкой, колёсами 28 дюймов, крыльями и задним багажником. Подойдёт для роста примерно 160–178 см. На раме есть несколько небольших царапин.'],
  ['free','Коробка книг и керамическое кашпо','Пярну','EE',0,'Художественная литература и несколько иллюстрированных книг. В коробке также белое керамическое кашпо диаметром 16 см. Книги в хорошем состоянии, у кашпо есть небольшие следы использования.']
];

export const curatedListings=rows.map(([category,title,city,country,price,description],index)=>({
  id:'c1a551f1-0000-4000-8000-'+String(index+1).padStart(12,'0'),
  category,title,city,country,priceCents:price*100,description,
  seller:'Подборка MurdiliMax',photos:[0]
}));

const setupByPool=new WeakMap();
function prepare(pool) {
  if(!setupByPool.has(pool)){
    setupByPool.set(pool,pool.query(`CREATE TABLE IF NOT EXISTS classifieds.curated_archive (
      listing_id uuid PRIMARY KEY,
      archived_at timestamptz NOT NULL DEFAULT now()
    )`).catch(error=>{setupByPool.delete(pool);throw error;}));
  }
  return setupByPool.get(pool);
}

export async function archivedCuratedIds(pool) {
  await prepare(pool);
  const {rows}=await pool.query('SELECT listing_id FROM classifieds.curated_archive');
  return new Set(rows.map(row=>row.listing_id));
}

export async function setCuratedArchived(pool,id,archived) {
  await prepare(pool);
  if(archived){
    await pool.query('INSERT INTO classifieds.curated_archive(listing_id) VALUES($1) ON CONFLICT DO NOTHING',[id]);
  } else {
    await pool.query('DELETE FROM classifieds.curated_archive WHERE listing_id=$1',[id]);
  }
}
