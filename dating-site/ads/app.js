import {categories} from './categories.mjs';
const $ = id => document.getElementById(id);
let mode = 'worker';
let view = 'all';
let category = '';
let account = null;
let data;
let busy = false;
const money = v => new Intl.NumberFormat('ru-LV',{style:'currency',currency:'EUR',maximumFractionDigits:4}).format(v / 10000);
const states = {open:'Доступно',occupied:'Занято',reserved:'В работе',revision:'На доработке',submitted:'На проверке',approved:'Одобрено',rejected:'Отклонено',cancelled:'Отменено',completed:'Завершено'};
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
  $('list-title').textContent=buyer?'Мои кампании':'Задания';
  $('list-note').textContent=buyer?'Создавайте задания и проверяйте отчёты.':'Выберите задание и отправьте отчёт на проверку.';
  document.querySelectorAll('.switch button').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.mode===mode)));
  document.querySelectorAll('[data-category]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.category===category)));
  document.querySelectorAll('[data-view]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.view===view)));
  if (!data) return;
  $('earnings-balance').textContent=money(data.earnings);
  $('advertising-balance').textContent=money(data.advertising);
  $('operations').hidden=!account;
  const labels={signup:'Стартовый тестовый баланс',reserve:'Резерв кампании',reward:'Оплата задания',cancel:'Возврат резерва'};
  $('operation-list').replaceChildren(...(data.history||[]).map(entry=>{
    const item=node('li','');
    const name=labels[entry.id.split(':')[0]]||'Операция';
    const date=new Date(entry.createdAt).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
    item.append(node('strong',(entry.direction==='credit'?'+':'−')+money(entry.amount)),
      node('span',name),node('small',date));
    return item;
  }));
  if (account && !data.history?.length) $('operation-list').append(node('li','Операций пока нет.'));
  $('tasks').replaceChildren();
  const search=$('search').value.trim().toLocaleLowerCase('ru');
  const filter=$('filter').value;
  const tasks=data.tasks.filter(task=>{
    if (account && (buyer ? !task.mine : task.mine)) return false;
    const active=['reserved','revision'].includes(task.state);
    const state=active && new Date(task.deadline).getTime()<=Date.now()?'open':task.state==='revision'?'reserved':task.state;
    const inView=view==='all'||view===state||(view==='history'&&['approved','rejected','cancelled'].includes(state));
    return inView && (!category||task.category===category) && (!filter||state===filter) &&
      (task.title+' '+task.instruction).toLocaleLowerCase('ru').includes(search);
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
    if (data.tasks.length) empty.append(button('Сбросить фильтры',()=>{$('search').value=$('filter').value='';view='all';category='';render();}));
    else empty.append(button('Создать первое задание',openCampaign));
    $('tasks').append(empty);
  }
  for (const task of tasks) {
    const row=node('article','');
    row.className='task';
    const active=['reserved','revision'].includes(task.state);
    const expired=active && new Date(task.deadline).getTime()<=Date.now();
    const title=node('div','');
    title.className='task-title';
    title.append(node('strong',task.title),node('b',money(task.reward)));
    const badge=node('small',expired?'Резерв истёк':states[task.state]);
    badge.dataset.state=expired?'rejected':task.state;
    const meta=node('div','');
    meta.className='task-meta';
    meta.append(badge,node('span',categories[task.category]||categories.other));
    row.append(title,node('p',task.instruction),meta);
    if (task.reviewNote) row.append(node('p','Комментарий к проверке: '+task.reviewNote));
    const actions=node('div','');
    actions.className='task-actions';
    if (!account && buyer && (task.state==='open'||expired||task.state==='rejected')) {
      actions.append(button('Отменить и вернуть резерв',()=>update({action:'cancel',id:task.id})));
    }
    if (buyer && task.evidence) row.append(node('p','Отчёт: '+task.evidence));
    if (buyer && task.state==='submitted') {
      const review=node('form',''),label=node('label','Комментарий для исполнителя'),field=node('textarea','');
      field.maxLength=2000;
      label.append(field);
      review.onsubmit=e=>e.preventDefault();
      review.append(label);
      row.append(review);
      const decide=action=>{
        if (!field.value.trim()) {
          field.setCustomValidity('Укажите причину или что нужно исправить.');
          field.reportValidity();
          return;
        }
        update({action,id:task.id,reportId:task.reportId,note:field.value});
      };
      field.oninput=()=>field.setCustomValidity('');
      actions.append(button('Одобрить',()=>update({action:'approve',id:task.id,reportId:task.reportId})),
        button('На доработку',()=>decide('revise')),button('Отклонить',()=>decide('reject')));
    }
    if (!buyer && (task.state==='open'||expired)) actions.append(button('Взять задание',()=>update({action:'reserve',id:task.id})));
    if (!buyer && active&&!expired) {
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
    const response=await fetch(account?'/api/account/market':'/api/sandbox',payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:undefined);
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
for (const [id,label] of [['','Все категории'],...Object.entries(categories)]) {
  const el=button(label,()=>{category=id;render();});
  el.dataset.category=id;
  $('categories').append(el);
  if (id) form.elements.category.add(new Option(label,id));
}
document.querySelectorAll('[data-view]').forEach(el=>el.onclick=()=>{
  view=el.dataset.view;
  $('filter').value='';
  render();
});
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
  const {title,instruction,reward,category}=Object.fromEntries(new FormData(form));
  if (await update({action:'create',title,instruction,category,reward:Math.round(Number(reward)*10000)})) {form.reset();estimate();}
};
document.querySelectorAll('[data-mode]').forEach(el=>el.addEventListener('click',()=>{mode=el.dataset.mode;render();}));
estimate();
render();
const auth=$('auth');
function showAccount(value) {
  account=value;
  data=undefined;
  $('tasks').replaceChildren();
  $('earnings-balance').textContent=$('advertising-balance').textContent='—';
  $('operations').hidden=true;
  $('placement-checkout').hidden=!value||!cryptoEnabled;
  $('placement-invoices').replaceChildren();
  if (value && cryptoEnabled) void refreshInvoices();
  $('signin').hidden=Boolean(value);
  $('signed-in').hidden=!value;
  $('account-name').textContent=value?.displayName||'';
  $('session-note').textContent=value?
    'Задания и тестовый баланс сохраняются в аккаунте. Пополнения и выплаты отключены.':
    'Задания и баланс доступны в этом браузере до часа или до перезапуска сервера. Пополнения и выплаты отключены.';
  render();
}
function authMode(registering) {
  auth.elements.action.value=registering?'register':'login';
  $('auth-login').setAttribute('aria-pressed',String(!registering));
  $('auth-register').setAttribute('aria-pressed',String(registering));
  $('display-name').hidden=!registering;
  auth.elements.displayName.required=registering;
  auth.elements.password.autocomplete=registering?'new-password':'current-password';
  auth.querySelector('button').textContent=registering?'Создать аккаунт':'Войти';
}
$('auth-login').onclick=()=>authMode(false);
$('auth-register').onclick=()=>authMode(true);
async function authRequest(route,payload) {
  const response=await fetch('/api/account/'+route,payload?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
  }:undefined);
  const result=await response.json();
  if (!response.ok) throw Error(result.error);
  if (route==='session') cryptoEnabled=Boolean(result.cryptoPayments);
  return result.account;
}
auth.onsubmit=async e=>{
  e.preventDefault();
  const submit=auth.querySelector('button');
  submit.disabled=true;
  $('auth-status').textContent='Подключение…';
  try {
    const {action,...values}=Object.fromEntries(new FormData(auth));
    showAccount(await authRequest(action,values));
    auth.elements.password.value='';
    $('auth-status').textContent='';
    await update();
  } catch(error) {$('auth-status').textContent=error.message;}
  finally {submit.disabled=false;}
};
$('logout').onclick=async()=>{
  try {
    showAccount(await authRequest('logout',{}));
    await update();
  } catch(error) {$('auth-status').textContent=error.message;}
};
let cryptoEnabled=false;
async function placementRequest(payload) {
  const response=await fetch('/api/account/placement',payload?{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
  }:undefined);
  const result=await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
async function refreshPlacements() {
  try {
    const response=await fetch('/api/placements');
    if (!response.ok) return;
    const {items}=await response.json();
    $('placements').hidden=!items.length;
    $('placement-list').replaceChildren(...items.map(item=>{
      const row=node('article','');
      row.append(node('strong',item.title),node('p',item.description));
      return row;
    }));
  } catch {}
}
async function refreshInvoices() {
  try {
    const {items}=await placementRequest();
    if (!account) return;
    $('placement-invoices').replaceChildren(...items.filter(item=>item.checkoutUrl).map(item=>{
      const row=node('p','');
      row.append(node('strong',item.title+' · '));
      if (item.paidAt) row.append(node('span','Оплачено'));
      else {
        const link=node('a','Оплатить в Telegram');
        link.href=item.checkoutUrl;
        link.target='_blank';
        link.rel='noopener noreferrer';
        row.append(link);
      }
      return row;
    }));
  } catch(error) {$('placement-status').textContent=error.message;}
}
const placementForm=$('placement-form');
placementForm.onsubmit=async event=>{
  event.preventDefault();
  const submit=placementForm.querySelector('button');
  submit.disabled=true;
  try {
    await placementRequest(Object.fromEntries(new FormData(placementForm)));
    placementForm.reset();
    $('placement-status').textContent='Счёт готов. Нажмите «Оплатить в Telegram».';
    await refreshInvoices();
  } catch(error) {$('placement-status').textContent=error.message;}
  finally {submit.disabled=false;}
};
setInterval(()=>{
  if (cryptoEnabled && account && $('placement-checkout').open && !document.hidden) {
    void refreshInvoices();
    void refreshPlacements();
  }
},15000);
void refreshPlacements();
void authRequest('session').then(value=>{
  $('account-access').hidden=false;
  showAccount(value);
}).catch(()=>{}).finally(()=>update());
