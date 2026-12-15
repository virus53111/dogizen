const statusName={draft:'Черновик',active:'Опубликовано',sold:'Продано',archived:'Удалено'};
const $=id=>document.getElementById(id);
const date=new Intl.DateTimeFormat('ru',{dateStyle:'medium',timeStyle:'short'});
const dialog=$('curated-dialog');
const submit=$('curated-submit');
const cancel=$('curated-cancel');
let selected;

async function request(path,options){
  const response=await fetch(path,{cache:'no-store',...options});
  const data=await response.json();
  if(!response.ok) throw Error(data.error||'Запрос не выполнен.');
  return data;
}

function listingRow(item,metadata){
  const row=document.createElement('li');
  const info=document.createElement('div');
  const active=item.status==='active';
  const title=document.createElement(active?'a':'strong');
  title.textContent=item.title;
  if(active) title.href='/?id='+encodeURIComponent(item.id);
  const meta=document.createElement('small');
  meta.textContent=metadata;
  info.append(title,meta);
  const state=document.createElement('span');
  state.textContent=statusName[item.status]||item.status;
  row.append(info,state);
  return row;
}

function curatedRow(item){
  const row=listingRow({...item,status:item.archived?'archived':'active'},item.city+' · '+item.country);
  const button=document.createElement('button');
  const action=item.archived?'Восстановить':'Удалить';
  button.type='button';
  button.textContent=action;
  button.setAttribute('aria-label',action+' «'+item.title+'»');
  button.onclick=()=>{
    selected=item;
    $('curated-title').textContent=action+' объявление?';
    $('curated-item').textContent=item.title;
    $('curated-error').textContent='';
    submit.textContent=action;
    submit.className=item.archived?'accent':'danger';
    dialog.showModal();
  };
  row.lastElementChild.append(document.createElement('br'),button);
  return row;
}

async function refresh(){
  const data=await request('/api/admin/overview');
  $('summary').textContent='Активных: '+data.stats.active+' · Удалённых: '+data.stats.archived;
  $('curated').replaceChildren(...data.curated.map(curatedRow));
  $('recent').replaceChildren(...data.items.map(item=>
    listingRow(item,item.city+' · '+item.country+' · '+date.format(new Date(item.createdAt)))));
  if(!data.items.length) $('recent').textContent='Объявлений пользователей пока нет.';
}

cancel.onclick=()=>dialog.close();
dialog.addEventListener('cancel',event=>{if(submit.disabled) event.preventDefault();});
$('curated-form').onsubmit=async event=>{
  event.preventDefault();
  if(submit.disabled||!selected) return;
  const {id,archived}=selected;
  submit.disabled=true;
  cancel.disabled=true;
  $('curated-error').textContent='';
  try{
    await request('/api/admin/curated',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id,archived:!archived})
    });
    dialog.close();
    $('curated-status').textContent=archived?'Объявление восстановлено.':'Объявление удалено из каталога.';
    try{await refresh();}
    catch(error){$('curated-status').textContent+=' Список не обновился. Перезагрузите страницу.';}
  }catch(error){$('curated-error').textContent=error.message;}
  finally{submit.disabled=false;cancel.disabled=false;}
};

refresh().catch(error=>{$('summary').textContent=error.message||'Не удалось загрузить каталог.';});
