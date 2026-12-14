import {categories} from './categories.mjs';
const $=id=>document.getElementById(id);
const state={account:null,mode:'worker',tasks:[],busy:false,legacyEnabled:false};
const auth=$('auth'),campaign=$('campaign');
const statusNames={open:'Доступно',occupied:'Зарезервировано другим участником',reserved:'В работе',revision:'На доработке',submitted:'На проверке',approved:'Подтверждено',rejected:'Отклонено',cancelled:'Отменено',closed:'Завершено'};
const make=(tag,text='',cls='')=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;return el};
const eur=n=>Number.isSafeInteger(Number(n))?(Number(n)/10000).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:4})+' €':'—';
const date=v=>v?new Date(v).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'}):'';
const setStatus=(id,message='')=>{$(id).textContent=message};
async function request(path,payload){
  const res=await fetch(path,{credentials:'same-origin',cache:'no-store',...(payload!==undefined?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})});
  const data=await res.json().catch(()=>({error:'Сервер не ответил в ожидаемом формате.'}));
  if(!res.ok)throw Error(data.error||'Ошибка сервера '+res.status);
  return data;
}
const api=(route,payload)=>request('/api/account/'+route,payload);
function showAccount(account){
  state.account=account||null;state.tasks=[];
  $('auth-box').hidden=Boolean(account);$('signed-in').hidden=!account;
  $('wallet').hidden=!account;$('market-body').hidden=!account;$('guest').hidden=Boolean(account);$('refresh').hidden=!account;
  $('account-name').textContent=account?account.displayName+' · '+account.email:'';
  $('nav-account').textContent=account?'Кабинет':'Войти';
  $('advertising').textContent='—';$('earnings').textContent='—';
  $('history').replaceChildren();$('task-list').replaceChildren();$('campaign-list').replaceChildren();
  $('legacy-invoices').hidden=true;$('legacy-invoices').replaceChildren();
  setMode(state.mode);setStatus('market-status');
  if(account){void refresh();if(state.legacyEnabled)void refreshInvoices();}
}
function authMode(register){
  auth.elements.action.value=register?'register':'login';
  $('auth-login').setAttribute('aria-pressed',String(!register));
  $('auth-register').setAttribute('aria-pressed',String(register));
  $('display-name').hidden=!register;auth.elements.displayName.required=register;
  auth.elements.password.autocomplete=register?'new-password':'current-password';
  auth.querySelector('button[type=submit]').textContent=register?'Создать аккаунт':'Войти';
  setStatus('auth-status');
}
$('auth-login').onclick=()=>authMode(false);$('auth-register').onclick=()=>authMode(true);
auth.onsubmit=async e=>{
  e.preventDefault();const button=auth.querySelector('button[type=submit]');button.disabled=true;setStatus('auth-status','Подключение…');
  try{const {action,...values}=Object.fromEntries(new FormData(auth));const result=await api(action,values);showAccount(result.account);auth.elements.password.value='';setStatus('auth-status','');}
  catch(error){setStatus('auth-status',error.message)}finally{button.disabled=false}
};
$('logout').onclick=async()=>{try{await api('logout',{});showAccount(null)}catch(error){setStatus('auth-status',error.message)}};
function focusAccount(){document.querySelector('.account').scrollIntoView({block:'start'});if(!state.account)auth.elements.email.focus({preventScroll:true})}
$('nav-account').onclick=focusAccount;$('guest-login').onclick=focusAccount;
function setMode(mode){state.mode=mode;$('mode-worker').setAttribute('aria-pressed',String(mode==='worker'));$('mode-ad').setAttribute('aria-pressed',String(mode==='advertiser'));$('worker-pane').hidden=mode!=='worker';$('advertiser-pane').hidden=mode!=='advertiser';renderTasks()}
function go(mode){setMode(mode);$('workspace').scrollIntoView({block:'start'});if(!state.account)focusAccount()}
$('hero-earn').onclick=()=>go('worker');$('hero-ad').onclick=()=>go('advertiser');$('mode-worker').onclick=()=>setMode('worker');$('mode-ad').onclick=()=>setMode('advertiser');
for(const [id,title] of Object.entries(categories)){for(const select of [$('category-filter'),$('campaign-category')]){const opt=make('option',title);opt.value=id;select.append(opt)}}
$('category-filter').onchange=renderTasks;$('search').oninput=renderTasks;
function updateBudget(){const reward=Math.round(Number(campaign.elements.reward.value)*10000);const fee=Math.ceil(reward*3/7);$('budget').textContent=reward>0&&reward<=700000?'Вознаграждение: '+eur(reward)+'\nКомиссия: '+eur(fee)+'\nОбщий тестовый бюджет: '+eur(reward+fee):'Введите допустимое вознаграждение.'}
campaign.elements.reward.oninput=updateBudget;updateBudget();
campaign.onsubmit=async e=>{e.preventDefault();const values=Object.fromEntries(new FormData(campaign));const reward=Math.round(Number(values.reward)*10000);if(await act({action:'create',title:values.title,instruction:values.instruction,category:values.category,reward})){campaign.reset();updateBudget()}};
function actionButton(label,action,style=''){const b=make('button',label,'btn compact '+style);b.type='button';b.disabled=state.busy;b.onclick=action;return b}
function taskCard(task){
  const card=make('article','','task'),top=make('div','','task-top');
  top.append(make('h4',task.title,'task-title'),make('span',eur(task.reward)+' тест','reward'));card.append(top);
  card.append(make('p',(categories[task.category]||'Другое')+' · '+(statusNames[task.state]||task.state)+' · '+(task.mine?'Моя кампания':task.owner||'Рекламодатель'),'meta'));
  card.append(make('p',task.instruction));
  if(task.deadline&&['reserved','revision'].includes(task.state))card.append(make('p','Срок: '+date(task.deadline),'meta'));
  if(task.mine)card.append(make('p','Стоимость: '+eur(task.reward+task.fee)+' · комиссия: '+eur(task.fee),'meta'));
  if(task.evidence)card.append(make('p','Отчёт: '+task.evidence));
  if(task.reviewNote)card.append(make('p','Комментарий: '+task.reviewNote));
  const actions=make('div','','task-actions');
  if(!task.mine&&task.state==='open')actions.append(actionButton('Взять задание',()=>act({action:'reserve',id:task.id})));
  if(!task.mine&&['reserved','revision'].includes(task.state)){
    const label=make('label','Отчёт о выполнении');const input=document.createElement('textarea');input.rows=3;input.maxLength=3000;input.placeholder='Опишите результат, не указывая пароли и личные данные';input.value=task.evidence||'';label.append(input);card.append(label);
    actions.append(actionButton('Отправить отчёт',()=>{if(!input.value.trim()){setStatus('market-status','Заполните отчёт.');return}void act({action:'submit',id:task.id,evidence:input.value})}));
  }
  if(task.mine&&task.state==='submitted'&&task.reportId){
    const label=make('label','Комментарий к проверке');const input=document.createElement('textarea');input.rows=2;input.maxLength=2000;label.append(input);card.append(label);
    for(const [text,action,style] of [['Принять','approve',''],['Доработка','revise','outline'],['Отклонить','reject','outline']])actions.append(actionButton(text,()=>{if(action!=='approve'&&!input.value.trim()){setStatus('market-status','Укажите причину.');return}void act({action,id:task.id,reportId:task.reportId,note:input.value})},style));
  }
  if(actions.children.length)card.append(actions);return card
}
function renderTasks(){
  const q=$('search').value.toLowerCase().trim(),cat=$('category-filter').value;
  const worker=state.tasks.filter(t=>!t.mine&&(!cat||t.category===cat)&&(!q||(t.title+' '+t.instruction).toLowerCase().includes(q)));
  const mine=state.tasks.filter(t=>t.mine);
  $('task-list').replaceChildren(...(worker.length?worker.map(taskCard):[make('p','Доступных заданий пока нет. Новые кампании появятся здесь.','hint')]));
  $('campaign-list').replaceChildren(...(mine.length?mine.map(taskCard):[make('p','У вас ещё нет кампаний. Создайте первое тестовое задание.','hint')]));
}
function applyMarket(result){if(!state.account||result.account?.id!==state.account.id)return;state.tasks=Array.isArray(result.tasks)?result.tasks:[];$('earnings').textContent=eur(result.earnings);$('advertising').textContent=eur(result.advertising);$('history').replaceChildren(...(result.history||[]).map(h=>make('p',date(h.createdAt)+' · '+(h.wallet==='earnings'?'Заработок':'Реклама')+' · '+(h.direction==='credit'?'+':'−')+eur(h.amount))));if(!$('history').children.length)$('history').append(make('p','Операций пока нет.'));renderTasks()}
async function refresh(){if(state.busy||!state.account)return;state.busy=true;$('refresh').disabled=true;try{applyMarket(await api('market'));setStatus('market-status')}catch(error){setStatus('market-status',error.message)}finally{state.busy=false;$('refresh').disabled=false;renderTasks()}}
async function act(payload){if(state.busy||!state.account)return false;state.busy=true;$('refresh').disabled=true;const submit=campaign.querySelector('button[type=submit]');submit.disabled=true;try{const result=await api('market',payload);applyMarket(result);setStatus('market-status','Действие выполнено в тестовом режиме.');return true}catch(error){setStatus('market-status',error.message);return false}finally{state.busy=false;$('refresh').disabled=false;submit.disabled=false;renderTasks()}}
$('refresh').onclick=refresh;
async function refreshPlacements(){try{const {items}=await request('/api/placements');$('legacy-list').replaceChildren(...items.map(item=>{const el=make('article');el.append(make('strong',item.title),make('p',item.description));return el}));if(!items.length)$('legacy-list').append(make('p','Действующих объявлений нет.','hint'))}catch(error){$('legacy-list').textContent='Архив объявлений временно недоступен.'}}
async function refreshInvoices(){try{const {items}=await api('placement');if(!state.account)return;const box=$('legacy-invoices');box.replaceChildren(make('h3','Ранее созданные счета'));for(const item of items){const row=make('p',item.title+' · '+(item.paidAt?'Оплачено':'Ожидает подтверждения'));if(!item.paidAt){row.append(' ',actionButton('Проверить оплату',async()=>{try{await api('placement',{action:'check',id:item.id});await refreshInvoices();await refreshPlacements()}catch(error){setStatus('auth-status',error.message)}},'outline'))}box.append(row)}box.hidden=!items.length}catch{}}
$('google-login').onclick=()=>location.assign('/api/google/start');
const googleResult=new URLSearchParams(location.search).get('google');
if(googleResult){history.replaceState(null,'',location.pathname+location.hash);if(googleResult!=='ok')setStatus('auth-status',googleResult==='existing'?'Этот email уже зарегистрирован. Войдите с паролем.':'Вход через Google не завершён. Попробуйте снова.')}
void refreshPlacements();void api('session').then(result=>{state.legacyEnabled=Boolean(result.cryptoPayments);if(result.googleAvailable){$('google-login').disabled=false;$('google-login').removeAttribute('title');$('google-hint').textContent='Вход через подтверждённый аккаунт Google.'}showAccount(result.account)}).catch(error=>setStatus('auth-status',error.message));
