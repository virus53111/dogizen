const statusName={draft:'Черновик',active:'Опубликовано',sold:'Продано',archived:'Удалено'};
const summary=document.getElementById('summary');
const recent=document.getElementById('recent');
const date=new Intl.DateTimeFormat('ru',{dateStyle:'medium',timeStyle:'short'});

try {
  const response=await fetch('/api/admin/overview',{cache:'no-store'});
  const data=await response.json();
  if (!response.ok) throw Error(data.error);
  summary.textContent='Активных: '+data.stats.active+' · Удалённых: '+data.stats.archived;
  for (const item of data.items) {
    const row=document.createElement('li');
    const info=document.createElement('div');
    const title=document.createElement(item.status==='active'?'a':'strong');
    title.textContent=item.title;
    if (item.status==='active') title.href='/?id='+encodeURIComponent(item.id);
    const meta=document.createElement('small');
    meta.textContent=item.city+' · '+item.country+' · '+date.format(new Date(item.createdAt));
    info.append(title,meta);
    const state=document.createElement('span');
    state.textContent=statusName[item.status]||item.status;
    row.append(info,state);
    recent.append(row);
  }
  if (!data.items.length) recent.textContent='Объявлений пока нет.';
} catch(error) {
  summary.textContent=error.message||'Не удалось загрузить каталог.';
}
