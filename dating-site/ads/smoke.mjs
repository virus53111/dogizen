import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

const remote = process.argv[2];
const root = remote || 'http://127.0.0.1:4197';
const child = remote ? null : spawn(process.execPath,['server.mjs'],{
  cwd:new URL('.',import.meta.url),env:{...process.env,PORT:'4197'},stdio:'inherit'
});
let cookie;
async function request(path,input) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  if (input) headers['Content-Type'] = 'application/json';
  return fetch(root + path,{headers,method:input?'POST':'GET',body:input?JSON.stringify(input):undefined});
}
async function call(input,status=200) {
  const response=await request('/api/sandbox',input);
  cookie=response.headers.get('set-cookie')?.split(';')[0] || cookie;
  const data=await response.json();
  assert.equal(response.status,status,JSON.stringify(data));
  return data;
}
try {
  if (child) for (let i=0;i<30;i++) {
    if (await request('/healthz').then(r=>r.ok,()=>false)) break;
    await delay(100);
  }
  assert.equal((await (await request('/healthz')).json()).service,'murdilimax-ads');
  for (const path of ['/','/app.js','/app.css']) assert.equal((await request(path)).status,200,path);
  assert.match(await (await request('/')).text(), /Рекламные объявления/);
  assert.equal((await call()).advertising,1000000);
  const created=await call({action:'create',title:'Проверка сайта',instruction:'Опишите меню',reward:7000});
  const {id}=created.tasks[0];
  assert.equal(created.advertising,990000);
  assert.equal((await call({action:'reserve',id})).tasks[0].state,'reserved');
  assert.equal((await call({action:'submit',id,evidence:'Меню открывается'})).tasks[0].state,'submitted');
  assert.equal((await call({action:'revise',id,note:'Уточните название пункта меню'})).tasks[0].state,'reserved');
  assert.equal((await call({action:'submit',id,evidence:'Пункт меню называется «Задания»'})).tasks[0].state,'submitted');
  assert.equal((await call({action:'approve',id})).earnings,7000);
  await call({action:'approve',id},400);
  assert.equal((await call()).earnings,7000);
  const second=await call({action:'create',title:'Отменяемая кампания',instruction:'Тест возврата',reward:7000,category:'ux'});
  assert.equal(second.tasks[0].category,'ux');
  const cancelled=await call({action:'cancel',id:second.tasks[0].id});
  assert.equal(cancelled.advertising,990000);
  assert.equal(cancelled.tasks[0].state,'cancelled');
  await call({action:'reserve',id:second.tasks[0].id},400);
  cookie=undefined;
  assert.equal((await call()).tasks.length,0);
  console.log('OK: pages, session isolation, campaign, reserve, submission, review and duplicate protection');
} finally {
  child?.kill();
}

