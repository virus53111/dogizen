'use strict';
const $=id=>document.getElementById(id);
let verifyRun=0;
$('exe').addEventListener('change',async()=>{
 const run=++verifyRun,f=$('exe').files[0];
 if(!f){$('hashStatus').textContent='Выбери EXE.';return;}
 if(f.size>32*1024*1024){$('hashStatus').textContent='Файл больше 32 МБ; проверь версию на официальном сайте.';return;}
 $('hashStatus').textContent='Вычисляем SHA-256 локально…';
 try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');if(run!==verifyRun)return;$('hashStatus').textContent=(hash===$('expected').textContent.trim()?'SHA-256 совпадает. Теперь обязательно проверь minisign. ':'НЕ СОВПАДАЕТ. Не запускай файл. ')+hash;}catch{if(run===verifyRun)$('hashStatus').textContent='Не удалось вычислить. Используй PowerShell.';}
});
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText($(b.dataset.copy).textContent);$('copyStatus').textContent='Скопировано.';}catch{$('copyStatus').textContent='Скопируй текст вручную.';}});
const checks=Array.from(document.querySelectorAll('[data-step]'));const key='hypersearch-kaisar-checks-v1';
try{const saved=JSON.parse(localStorage.getItem(key)||'{}');checks.forEach(c=>c.checked=saved[c.dataset.step]===true);}catch{}
function progress(){const n=checks.filter(c=>c.checked).length;$('stepsProgress').value=n;$('stepsText').textContent=n+' из 6';try{localStorage.setItem(key,JSON.stringify(Object.fromEntries(checks.map(c=>[c.dataset.step,c.checked]))));}catch{}}
checks.forEach(c=>c.onchange=progress);$('resetSteps').onclick=()=>{checks.forEach(c=>c.checked=false);progress();};progress();
function num(id,min,max=Infinity){const s=$(id).value;if(!s.trim())return null;const n=Number(s);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
const fmt=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
function calc(){const n=num('nodes',1),d=num('days',1,365),h=num('hours',0,24),w=num('watts',0),t=num('tariff',0),a=num('actual',0);
const scenario=n!==null&&Number.isInteger(n)&&d!==null&&h!==null?225000/3.5*d/n*h/24:null;
const cost=d!==null&&h!==null&&w!==null&&t!==null?w/1000*h*d*t:null;
$('scenario').textContent=scenario===null?'—':fmt(scenario)+' vKAI';$('cost').textContent=cost===null?'—':fmt(cost)+' €';$('balance').textContent=a===null?'—':fmt(a,6)+' vKAI';}
['nodes','days','hours','watts','tariff','actual'].forEach(id=>$(id).addEventListener('input',calc));calc();