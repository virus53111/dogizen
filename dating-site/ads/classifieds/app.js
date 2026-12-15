const $=id=>document.getElementById(id);
let account=null, category='', registering=false, afterLogin=null;
let categories=[];
let places={};
const searchForm=$('search');
const publishForm=$('publish');
const areaSelect=searchForm.elements.area;
const capitals={LV:['Рига','Rīga'],LT:['Вильнюс','Vilnius'],EE:['Таллин','Tallinn']};
function areaContains(area,row) {
  return !area||(area[3]===row[3]&&(area[2]==='ADM1'||area[4]===row[4]));
}
function placeOptions(listId,rows) {
  const values=[...new Set(rows.map(row=>row[1]))].sort((a,b)=>a.localeCompare(b));
  $(listId).replaceChildren(...values.map(name=>new Option(name,name)));
}
function updateSearchPlaces(resetArea=false) {
  const country=searchForm.elements.country.value;
  const rows=places[country]||Object.values(places).flat();
  if (resetArea) {
    areaSelect.replaceChildren(new Option('Все районы',''),...rows
      .filter(row=>country&&/^ADM[12]$/.test(row[2]))
      .sort((a,b)=>a[1].localeCompare(b[1]))
      .map(row=>new Option(row[1],row[0])));
    areaSelect.disabled=!country;
  }
  const area=rows.find(row=>row[0]===areaSelect.value);
  placeOptions('search-places',rows.filter(row=>areaContains(area,row)));
}
function updatePublishPlaces() {
  placeOptions('publish-places',places[publishForm.elements.country.value]||[]);
}
searchForm.elements.country.onchange=()=>{
  searchForm.elements.city.value='';
  updateSearchPlaces(true);
};
areaSelect.onchange=()=>{
  searchForm.elements.city.value='';
  updateSearchPlaces();
};
publishForm.elements.country.onchange=updatePublishPlaces;
searchForm.addEventListener('reset',()=>queueMicrotask(()=>updateSearchPlaces(true)));
request('/board/places.json').then(data=>{
  places=data;
  updateSearchPlaces(true);
  updatePublishPlaces();
}).catch(()=>{});

const money=new Intl.NumberFormat('ru',{style:'currency',currency:'EUR'});
const localePrice=value=>value===null?'Цена договорная':value===0?'Бесплатно':money.format(value/100);
const countries={LV:'Латвия',LT:'Литва',EE:'Эстония'};

function node(tag,text) {
  const el=document.createElement(tag);
  if (text!==undefined) el.textContent=text;
  return el;
}
async function request(path,input) {
  const res=await fetch(path,input?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)}:undefined);
  const result=await res.json();
  if (!res.ok) throw Error(result.error||'Запрос не выполнен');
  return result;
}
function photo(item,position) {
  const img=node('img');
  img.src='/board/api/photo/'+item.id+'/'+position;
  img.alt=item.title;
  img.loading='lazy';
  return img;
}
function showListing(item) {
  const gallery=node('div');
  gallery.className='gallery';
  gallery.append(...item.photos.map(position=>photo(item,position)));
  const link=node('a','Ссылка на объявление');
  link.href='/?id='+item.id;
  $('preview').replaceChildren(node('h2',item.title),node('strong',localePrice(item.priceCents)),
    node('p',item.city+' · '+countries[item.country]+' · '+item.seller),gallery,node('p',item.description),link);
  if (!$('details').open) $('details').showModal();
}
function card(item) {
  const button=node('button');
  button.type='button';
  button.className='card';
  const copy=node('div');
  copy.append(node('span',localePrice(item.priceCents)),node('strong',item.title),node('small',item.city+' · '+countries[item.country]));
  const missing=node('div','Без фото');missing.className='no-photo';
  button.append(item.photos.length?photo(item,item.photos[0]):missing,copy);
  button.onclick=()=>showListing(item);
  return button;
}
function drawCategories() {
  $('categories').replaceChildren(...[['','Все'],...categories.map(c=>[c.slug,c.names.ru])].map(([key,title])=>{
    const b=node('button',title);
    b.type='button';
    b.setAttribute('aria-pressed',String(category===key));
    b.onclick=()=>{category=key;void load();};
    return b;
  }));
  $('publish').elements.category.replaceChildren(...categories.map(c=>new Option(c.names.ru,c.slug)));
}
let fetchNumber=0;
async function load(id) {
  const generation=++fetchNumber;
  const params=new URLSearchParams(new FormData($('search')));
  if (category) params.set('category',category);
  if (id) params.set('id',id);
  $('empty-publish').hidden=true;
  $('catalog-status').textContent='Загружаем объявления…';
  try {
    const result=await request('/board/api/catalog?'+params);
    if (generation!==fetchNumber) return;
    categories=result.categories;
    drawCategories();
    $('listings').replaceChildren(...result.items.map(card));
    const constrained=params.get('city')||params.get('q')||params.get('max')||params.get('country')||params.get('area')||category;
    $('catalog-status').textContent=result.items.length?'':constrained?
      'По этим условиям ничего не найдено. Попробуйте изменить поиск.':
      id?'Объявление недоступно.':'Объявлений пока нет. Можно бесплатно подать первое.';
    $('empty-publish').hidden=Boolean(result.items.length||constrained||id);
    if (id&&result.items.length) showListing(result.items[0]);
  } catch(error) {
    if (generation===fetchNumber) $('catalog-status').textContent=error.message;
  }
}
$('search').onsubmit=event=>{event.preventDefault();void load();$('catalog').scrollIntoView();};
document.querySelectorAll('[data-category]').forEach(tile=>tile.onclick=()=>{
  category=tile.dataset.category;
  $('search').reset();
  void load();
  $('catalog').scrollIntoView();
});
document.querySelectorAll('[data-city]').forEach(button=>button.onclick=()=>{
  const country=Object.keys(capitals).find(code=>capitals[code][0]===button.dataset.city);
  searchForm.elements.country.value=country;
  updateSearchPlaces(true);
  searchForm.elements.city.value=button.dataset.city;
  $('search').requestSubmit();
});
function updateAccount(value,admin=false) {
  account=value;
  document.querySelectorAll('[data-admin]').forEach(link=>{link.hidden=!admin;});
  $('account').textContent=value?'Выйти':'Войти';
  $('phone-account').textContent=value?'Выйти':'Войти';
}
function authMode(value) {
  registering=value;
  $('auth-heading').textContent=value?'Регистрация':'Вход';
  $('auth-submit').textContent=value?'Зарегистрироваться':'Войти';
  $('auth-mode').textContent=value?'Уже есть аккаунт':'Создать аккаунт';
  $('name-row').hidden=!value;
  $('auth').elements.displayName.required=value;
  $('auth').elements.password.autocomplete=value?'new-password':'current-password';
  $('auth-status').textContent='';
}
$('auth-mode').onclick=()=>authMode(!registering);
$('account').onclick=async()=>{
  if (!account) {$('auth-dialog').showModal();return;}
  try {await request('/api/account/logout',{});updateAccount(null);$('mine-items').replaceChildren();}
  catch(error) {$('catalog-status').textContent=error.message;}
};
$('phone-account').onclick=()=>$('account').click();
document.querySelectorAll('[data-publish]').forEach(button=>button.onclick=()=>{
  if (account) $('publish-dialog').showModal();
  else {afterLogin=()=>$('publish-dialog').showModal();$('auth-dialog').showModal();}
});
$('auth-dialog').addEventListener('close',()=>{afterLogin=null;});
let archiveId=null;
let mineRequest=0;
$('mine-dialog').addEventListener('close',()=>{mineRequest++;});
async function openMine() {
  const requestId=++mineRequest;
  $('mine-status').textContent='Загружаем объявления…';
  $('mine-items').replaceChildren();
  if (!$('mine-dialog').open) $('mine-dialog').showModal();
  try {
    const {items}=await request('/board/api/mine');
    if (requestId!==mineRequest) return;
    $('mine-status').textContent=items.length?'':'У вас пока нет активных объявлений.';
    for (const item of items) {
      const row=node('li');
      const info=node('div');
      info.append(node('strong',item.title),node('small',item.city+' · '+localePrice(item.priceCents)));
      const remove=node('button','Удалить');
      remove.type='button';
      remove.setAttribute('aria-label','Удалить объявление «'+item.title+'»');
      remove.onclick=()=>{
        archiveId=item.id;
        $('archive-item').textContent=item.title;
        $('archive-status').textContent='';
        $('archive-dialog').showModal();
      };
      row.append(info,remove);
      $('mine-items').append(row);
    }
  } catch(error) {
    if (requestId===mineRequest) $('mine-status').textContent=error.message;
  }
}
document.querySelectorAll('[data-mine]').forEach(button=>button.onclick=()=>{
  if (account) {void openMine();return;}
  afterLogin=openMine;
  $('auth-dialog').showModal();
});
$('archive-dialog').addEventListener('cancel',event=>{
  if ($('archive-form').querySelector('[type=submit]').disabled) event.preventDefault();
});
$('archive-form').onsubmit=async event=>{
  event.preventDefault();
  const button=event.currentTarget.querySelector('[type=submit]');
  if (button.disabled||!archiveId) return;
  const cancel=event.currentTarget.querySelector('[data-close]');
  button.disabled=true;
  cancel.disabled=true;
  $('archive-status').textContent='';
  try {
    await request('/board/api/archive',{id:archiveId});
    $('archive-dialog').close();
    await Promise.all([openMine(),load()]);
    $('mine-status').textContent=$('mine-status').textContent
      ? 'Объявление удалено. '+$('mine-status').textContent
      : 'Объявление удалено.';
  } catch(error) {$('archive-status').textContent=error.message;}
  finally {button.disabled=false;cancel.disabled=false;}
};
document.querySelectorAll('[data-close]').forEach(button=>button.onclick=()=>button.closest('dialog').close());
$('auth').onsubmit=async event=>{
  event.preventDefault();
  const button=$('auth-submit');
  button.disabled=true;
  try {
    const values=Object.fromEntries(new FormData(event.currentTarget));
    const result=await request('/api/account/'+(registering?'register':'login'),values);
    updateAccount(result.account);
    $('auth').reset();
    $('auth-dialog').close();
    const next=afterLogin;
    afterLogin=null;
    next?.();
  } catch(error) {$('auth-status').textContent=error.message;}
  finally {button.disabled=false;}
};
async function encode(file) {
  if (file.size>15000000) throw Error('Размер одного фото не должен превышать 15 МБ.');
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=node('canvas');
    const scale=Math.min(1,900/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
    for (const quality of [.78,.62,.48]) {
      const base64=canvas.toDataURL('image/webp',quality).split(',')[1];
      if (base64.length<=235000) return base64;
    }
    throw Error('Фото слишком большое после сжатия.');
  } finally {bitmap.close();}
}
$('publish').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const submit=form.querySelector('button.accent');
  submit.disabled=true;
  $('publish-status').textContent='Публикуем объявление…';
  try {
    const {title,description,city,country,category:kind,price}=Object.fromEntries(new FormData(form));
    const files=[...$('photos').files];
    if (files.length>3) throw Error('Выберите максимум три фото.');
    const photos=[];
    for (const file of files) photos.push(await encode(file));
    await request('/board/api/publish',{title,description,city,country,category:kind,photos,
      priceCents:price===''?null:Math.round(Number(price)*100)});
    form.reset();
    $('publish-status').textContent='';
    $('publish-dialog').close();
    $('search').reset();
    category='';
    await load();
    location.hash='catalog';
  } catch(error) {$('publish-status').textContent=error.message;}
  finally {submit.disabled=false;}
};
void request('/api/account/session').then(result=>{
  updateAccount(result.account,result.admin);
  $('google-entry').hidden=!result.googleAvailable;
}).catch(()=>{});
void load(new URLSearchParams(location.search).get('id'));



