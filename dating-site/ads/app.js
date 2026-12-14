const $ = id => document.getElementById(id);
let mode = 'worker';
let data;
let busy = false;
const money = v => new Intl.NumberFormat('ru-LV',{style:'currency',currency:'EUR',maximumFractionDigits:4}).format(v / 10000);
const states = {open:'Доступно',reserved:'В работе',submitted:'На проверке',approved:'Одобрено',rejected:'Отклонено'};
function node(tag,text) {
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}
function button(text,action) {
  const el=node('button',text);
  el.type='button';
  el.onclick=action;
  return el;
}
function render() {
  const buyer=mode==='buyer';
  $('create').hidden=!buyer;
  $('create').querySelector('button').disabled=busy || !data;
  $('balance-label').textContent=buyer?'Рекламный баланс':'Начислено исполнителю';
  $('list-title').textContent=buyer?'Мои кампании':'Задания';
  $('list-note').textContent=buyer?'Создавайте задания и проверяйте отчёты.':'Выберите задание и отправьте отчёт на проверку.';
  document.querySelectorAll('.switch button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.mode===mode)));
  if (!data) return;
  $('balance').textContent=money(buyer?data.advertising:data.earnings);
  $('tasks').replaceChildren();
  const search=$('search').value.trim().toLocaleLowerCase('ru');
  const filter=$('filter').value;
  const tasks=data.tasks.filter(task=>{
    const state=task.state==='reserved' && task.deadline<=Date.now()?'open':task.state;
    return (!filter||state===filter) && (task.title+' '+task.instruction).toLocaleLowerCase('ru').includes(search);
  });
  if ($('sort').value==='reward') tasks.sort((a,b)=>b.reward-a.reward);
  $('task-count').textContent=tasks.length+' из '+data.tasks.length;
  if (!tasks.length) {
    const empty=node('div','');
    empty.className='empty';
    const mark=node('span','≡');
    mark.className='empty-mark';
    mark.setAttribute('aria-hidden','true');
    empty.append(mark);
    empty.append(node('h2',data.tasks.length?'По вашему запросу ничего не найдено':'Заданий пока нет'));
    if (!data.tasks.length) empty.append(node('p','Создайте тестовое задание, чтобы пройти путь от публикации до проверки отчёта.'));
    if (data.tasks.length) empty.append(button('Сбросить фильтры',()=>{$('search').value=$('filter').value='';render();}));
    else empty.append(button('Создать первое задание',openCampaign));
    $('tasks').append(empty);
  }
  for (const task of tasks) {
    const row=node('article','');
    row.className='task';
    const expired=task.state==='reserved' && task.deadline<=Date.now();
    const title=node('div','');
    title.className='task-title';
    title.append(node('strong',task.title),node('b',money(task.reward)));
    const badge=node('small',expired?'Резерв истёк':states[task.state]);
    badge.dataset.state=expired?'rejected':task.state;
    row.append(title,node('p',task.instruction),badge);
    const actions=node('div','');
    actions.className='task-actions';
    if (buyer && task.evidence) row.append(node('p','Отчёт: '+task.evidence));
    if (buyer && task.state==='submitted') {
      actions.append(button('Одобрить',()=>update({action:'approve',id:task.id})),button('Отклонить',()=>update({action:'reject',id:task.id})));
    }
    if (!buyer && (task.state==='open'||expired)) actions.append(button('Взять задание',()=>update({action:'reserve',id:task.id})));
    if (!buyer && task.state==='reserved'&&!expired) {
      const form=node('form',''),label=node('label','Отчёт'),field=node('textarea',''),submit=node('button','Отправить отчёт');
      field.required=true;
      field.maxLength=3000;
      label.append(field);
      form.append(label,submit);
      form.onsubmit=e=>{e.preventDefault();update({action:'submit',id:task.id,evidence:field.value});};
      row.append(node('p','Резерв до '+new Date(task.deadline).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})),form);
    }
    row.append(actions);
    $('tasks').append(row);
  }
}
async function update(payload) {
  if (busy) return;
  busy=true;
  $('create').querySelector('button').disabled=true;
  $('status').textContent='Загрузка…';
  try {
    const response=await fetch('/api/sandbox',payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:undefined);
    const result=await response.json();
    if (!response.ok) throw Error(result.error);
    data=result;
    $('status').textContent=payload?'Изменения применены.':'';
    return true;
  } catch(error) {
    $('status').textContent=error.message||'Связь прервана.';
    return false;
  } finally {busy=false;if(data) render();}
}
const form=$('create');
function openCampaign() {
  mode='buyer';
  render();
  form.elements.title.focus();
}
$('new-task').onclick=openCampaign;
$('search').oninput=render;
$('filter').onchange=$('sort').onchange=render;
function estimate() {
  const reward=Math.round(Number(form.elements.reward.value)*10000);
  $('estimate').textContent=reward>0?'Резерв '+money(reward+Math.ceil(reward*3/7))+' · комиссия '+money(Math.ceil(reward*3/7)):'';
}
form.oninput=estimate;
form.onsubmit=async e=>{
  e.preventDefault();
  const {title,instruction,reward}=Object.fromEntries(new FormData(form));
  if (await update({action:'create',title,instruction,reward:Math.round(Number(reward)*10000)})) {form.reset();estimate();}
};
document.querySelectorAll('[data-mode]').forEach(el=>el.addEventListener('click',()=>{mode=el.dataset.mode;render();}));
estimate();
render();
void update();
