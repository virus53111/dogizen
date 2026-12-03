'use strict';
function createTerminalChart(canvas, controls, loadTrades, formatPrice, t) {
 const context=canvas.getContext('2d'), buttons=[...controls.querySelectorAll('button')];
 const status=controls.querySelector('.indicator-status'), legend=document.getElementById('chart-legend');
 const active=new Set(['volume']), pointers=new Map();
 const periods={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400,'1d':86400};
 let rows=[],times=[],sma=[],ema=[],markers=new Map(),length=0,start=0,pool,frame,markerJob,markerKey,markerResult,requested,hover=null,drag=null;
 const left=10,right=107;
 const plotWidth=()=>canvas.width-left-right;
 const clip=(x,min,max)=>Math.min(max,Math.max(min,x));

 function indicators(){
   let total=0,moving=0;
   sma=[];ema=[];times=rows.map(row=>row[0]);
   rows.forEach((row,i)=>{
     total+=row[4];
     if(i>=20)total-=rows[i-20][4];
     sma.push(i>=19?total/20:null);
     moving=i===0?row[4]:row[4]*.2+moving*.8;
     ema.push(i>=8?moving:null);
   });
 }
 function bucketTrades(){
   markers=new Map();
   if(!active.has('trades')||!markerResult||!periods[frame])return;
   const span=periods[frame];
   for(const trade of markerResult){
     const time=trade.time/1000,bucket=Math.floor(time/span)*span;
     if(!times.includes(bucket)||!['buy','sell'].includes(trade.side))continue;
     const counts=markers.get(bucket)||{buy:0,sell:0};
     counts[trade.side]++;markers.set(bucket,counts);
   }
 }
 function draw(){
   const w=canvas.width,h=canvas.height;
   context.clearRect(0,0,w,h);
   if(!length)return;
   const window=rows.slice(start,start+length);
   const shownLines=[['sma',sma,'#ffd56a'],['ema',ema,'#9b93ff']].filter(([name])=>active.has(name));
   const values=shownLines.flatMap(([,line])=>line.slice(start,start+length).filter(Number.isFinite));
   const lo=Math.min(...window.map(v=>v[3]),...values),hi=Math.max(...window.map(v=>v[2]),...values);
   const padding=(hi-lo||Math.max(Math.abs(hi)*.015,1e-12))*.07;
   const top=20, bottom=h-(active.has('volume')?82:36), high=hi+padding, low=lo-padding;
   const y=value=>top+(high-value)/(high-low)*(bottom-top);
   const step=plotWidth()/length, x=i=>left+(i+.5)*step;
   context.font='16px system-ui';context.textAlign='right';
   for(let i=0;i<5;i++){
     const py=top+i*(bottom-top)/4;
     context.strokeStyle='#352a4d';context.beginPath();context.moveTo(left,py);context.lineTo(w-right,py);context.stroke();
     context.fillStyle='#b7a8cb';context.fillText(formatPrice(high-(high-low)*i/4),w-5,py+5);
   }
   const maxVolume=active.has('volume')?Math.max(...window.map(v=>v[5])):0;
   window.forEach((v,i)=>{
     const px=x(i), color=v[4]>=v[1]?'#bafe4d':'#ff6ebc';
     const body=Math.min(21,Math.max(1,step*.63));
     context.strokeStyle=context.fillStyle=color;
     context.beginPath();context.moveTo(px,y(v[2]));context.lineTo(px,y(v[3]));context.stroke();
     context.fillRect(px-body/2,Math.min(y(v[1]),y(v[4])),body,Math.max(1,Math.abs(y(v[1])-y(v[4]))));
     if(maxVolume>0){const bar=v[5]/maxVolume*42;context.fillStyle=color+'88';context.fillRect(px-body/2,h-27-bar,body,bar)}
     const marks=markers.get(v[0]);
     if(marks){
       if(marks.buy)triangle(px,Math.min(bottom+8,y(v[3])+9),-1,'#50e4cb');
       if(marks.sell)triangle(px,Math.max(10,y(v[2])-9),1,'#ff84ca');
     }
   });
   for(const [,line,color] of shownLines){
     context.strokeStyle=color;context.lineWidth=1.75;context.beginPath();
     let drawn=false;
     for(let i=0;i<length;i++){
       const value=line[start+i];
       if(!Number.isFinite(value))continue;
       if(drawn)context.lineTo(x(i),y(value));else context.moveTo(x(i),y(value));
       drawn=true;
     }
     context.stroke();context.lineWidth=1;
   }
   const timeLabel=v=>new Date(v[0]*1000).toLocaleString([],['4h','1d'].includes(frame)?{month:'short',day:'numeric'}:{hour:'2-digit',minute:'2-digit'});
   context.fillStyle='#b7a8cb';context.textAlign='left';context.fillText(timeLabel(window[0]),left,h-7);
   if(length>1){context.textAlign='right';context.fillText(timeLabel(window.at(-1)),w-right,h-7)}
   if(hover!=null&&length){
     const i=clip(Math.floor((hover-left)/step),0,length-1), v=window[i];
     context.strokeStyle='#aaa1be';context.setLineDash([4,4]);context.beginPath();context.moveTo(x(i),top);context.lineTo(x(i),h-26);context.stroke();context.setLineDash([]);
     legend.textContent=timeLabel(v)+' · O '+formatPrice(v[1])+' · H '+formatPrice(v[2])+' · L '+formatPrice(v[3])+' · C '+formatPrice(v[4]);
   }else legend.textContent='';
   for(const button of buttons){
     if(button.dataset.chartAction==='in')button.disabled=length<=Math.min(rows.length,5);
     if(button.dataset.chartAction==='out')button.disabled=length>=rows.length;
     if(button.dataset.chartAction==='left')button.disabled=start===0;
     if(button.dataset.chartAction==='right')button.disabled=start+length>=rows.length;
   }
 }
 function triangle(x,y,dir,color){
   context.fillStyle=color;context.beginPath();context.moveTo(x,y+dir*6);
   context.lineTo(x-4,y-dir*2);context.lineTo(x+4,y-dir*2);context.closePath();context.fill();
 }
 function zoom(scale,anchor=.72){
   if(!length)return;
   const target=clip(Math.round(length*scale),Math.min(rows.length,5),rows.length);
   if(target===length)return;
   start=clip(Math.round(start+(length-target)*anchor),0,rows.length-target);length=target;
   draw();
 }
 function shift(amount){start=clip(start+amount,0,rows.length-length);draw()}
 function reset(){length=rows.length;start=0;hover=null;draw()}
 const position=e=>{
   const rect=canvas.getBoundingClientRect();
   return {x:(e.clientX-rect.left)*canvas.width/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height};
 };
 const pinch=()=>{
   const [a,b]=pointers.values();
   return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),center:(a.x+b.x)/2};
 };
 canvas.addEventListener('wheel',e=>{
   if(rows.length<=5||!e.deltaY)return;
   e.preventDefault();zoom(e.deltaY<0?.8:1.26,clip((position(e).x-left)/plotWidth(),0,1));
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{
   if(!length||(e.pointerType==='mouse'&&e.button!==0)||pointers.size>=2)return;
   canvas.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,position(e));hover=null;
   drag=pointers.size===2?pinch():{x:position(e).x,start};
   canvas.classList.add('chart-dragging');
 });
 canvas.addEventListener('pointermove',e=>{
   if(!length)return;
   const p=position(e);
   if(!pointers.has(e.pointerId)){if(!pointers.size&&e.pointerType==='mouse'){hover=p.x;draw()}return}
   pointers.set(e.pointerId,p);
   if(pointers.size===2){
     const next=pinch(),scale=drag.distance/next.distance;
     if(Math.abs(scale-1)>=.08){zoom(scale,clip((next.center-left)/plotWidth(),0,1));drag=next}
   }else{
     start=clip(drag.start+Math.round((drag.x-p.x)/(plotWidth()/length)),0,rows.length-length);
     draw();
   }
 });
 function release(e){
   pointers.delete(e.pointerId);
   if(pointers.size===1){const remaining=pointers.values().next().value;drag={x:remaining.x,start}}
   else if(!pointers.size){drag=null;canvas.classList.remove('chart-dragging')}
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,release);
 canvas.addEventListener('pointerleave',()=>{hover=null;draw()});
 const actions={in:()=>zoom(.75),out:()=>zoom(1.34),reset,left:()=>shift(-Math.max(1,Math.round(length/5))),right:()=>shift(Math.max(1,Math.round(length/5)))};
 canvas.addEventListener('keydown',e=>{
   const action={'+':'in','=':'in','-':'out',ArrowLeft:'left',ArrowRight:'right',Home:'reset'}[e.key];
   if(action){e.preventDefault();actions[action]()}
 });
 for(const button of buttons){
   if(button.dataset.chartAction){button.onclick=actions[button.dataset.chartAction];continue}
   const name=button.dataset.chartIndicator;
   button.onclick=()=>{
     if(active.has(name))active.delete(name);else active.add(name);
     button.setAttribute('aria-pressed',String(active.has(name)));
     if(name==='trades')syncMarkers();
     draw();
   };
 }
 async function syncMarkers(){
   if(!active.has('trades')||!pool){
     markerJob?.abort();markerJob=null;requested=null;
     markers=new Map();status.textContent='';draw();return;
   }
   const k=[pool.chain,pool.pair,pool.address].join(':');
   if(k===markerKey&&markerResult){
     bucketTrades();
     status.textContent=markers.size?t('▲ Покупка · ▼ Продажа','▲ Buy · ▼ Sell'):t('Сделок в показанном интервале нет','No trades in this chart history');
     draw();return;
   }
   if(requested===k)return;
   markerJob?.abort();const job=markerJob=new AbortController();requested=k;
   markers=new Map();status.textContent=t('Загрузка сделок…','Loading trades…');draw();
   try{
     const trades=await loadTrades(pool,job.signal);
     if(job.signal.aborted)return;
     markerKey=k;markerResult=trades;syncMarkers();
   } catch {
     if(!job.signal.aborted)status.textContent=t('Метки сделок временно недоступны','Trade markers are temporarily unavailable');
   } finally {if(markerJob===job){requested=null;markerJob=null}}
 }
 return {
   set(next,nextFrame,nextPool){
     const same=frame===nextFrame&&pool?.pair===nextPool?.pair&&pool?.chain===nextPool?.chain&&pool?.address===nextPool?.address;
     const zoomed=same&&length>0&&length<rows.length, anchored=start+length===rows.length;
     const firstVisible=zoomed?rows[start]?.[0]:null;
     rows=next;frame=nextFrame;pool=nextPool;indicators();
     if(zoomed){
       length=Math.min(length,rows.length);
       const first=times.findIndex(time=>time>=firstVisible);
       start=anchored?rows.length-length:clip(first,0,rows.length-length);
       draw();
     }else reset();
     controls.hidden=false;syncMarkers();
   },
   clear(){
     rows=[];pool=null;markers=new Map();controls.hidden=true;reset();syncMarkers();
   }
 };
}
