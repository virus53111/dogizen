const $ = id => document.getElementById(id);
let account = null;
const auth = $('auth');
function node(tag,text) {
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
}
$('new-task').onclick=()=>{
  const section=account?$('placement-checkout'):$('signin');
  section.open=true;
  section.scrollIntoView({block:'nearest'});
  section.querySelector('input:not([type=hidden])')?.focus();
};
function showAccount(value) {
  account=value;
  $('placement-checkout').hidden=!value||!cryptoEnabled;
  $('placement-invoices').replaceChildren();
  if (value && cryptoEnabled) void refreshInvoices();
  $('signin').hidden=Boolean(value);
  $('signed-in').hidden=!value;
  $('account-name').textContent=value?.displayName||'';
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
  } catch(error) {$('auth-status').textContent=error.message;}
  finally {submit.disabled=false;}
};
$('logout').onclick=async()=>{
  try {
    showAccount(await authRequest('logout',{}));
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
    $('placement-list').replaceChildren(...items.map(item=>{
      const row=node('article','');
      row.append(node('strong',item.title),node('p',item.description));
      return row;
    }));
    if (!items.length) $('placement-list').append(node('p','Опубликованных объявлений пока нет.'));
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
}).catch(error=>{$('placement-list').replaceChildren(node('p',error.message));});

