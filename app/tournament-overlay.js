const $=s=>document.querySelector(s);
const viewParams=new URLSearchParams(location.search),desktop=viewParams.has('desktop');
window.setOverlayLocked=locked=>document.body.classList.toggle('unlocked',!locked);
if(desktop){document.addEventListener('pointerdown',event=>{
 const painted=event.target.closest('[data-drag]'),target=painted?.closest('#wrap');if(event.button!==0||!target||!document.body.classList.contains('unlocked'))return;
 event.preventDefault();const id=event.pointerId,startX=event.screenX,startY=event.screenY;let base=null,latest=null,sending=false,ended=false;
 const request=data=>fetch('/desktop',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
 async function flush(){if(!base||!latest||sending)return;sending=true;const delta=latest;latest=null;try{await request({action:'move',x:Math.round(base.x+delta.x*base.scale),y:Math.round(base.y+delta.y*base.scale)});}finally{sending=false;if(latest)flush();}}
 function move(e){if(e.pointerId!==id)return;latest={x:e.screenX-startX,y:e.screenY-startY};flush();}
 function end(e){if(e.pointerId!==id||ended)return;ended=true;move(e);target.removeEventListener('pointermove',move);target.removeEventListener('pointerup',end);target.removeEventListener('pointercancel',end);target.removeEventListener('lostpointercapture',end);if(target.hasPointerCapture(id))target.releasePointerCapture(id);}
 target.setPointerCapture(id);target.addEventListener('pointermove',move);target.addEventListener('pointerup',end);target.addEventListener('pointercancel',end);target.addEventListener('lostpointercapture',end);
 request({action:'drag'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(position=>{base=position;flush();}).catch(()=>end({pointerId:id,screenX:startX,screenY:startY}));
});}

let lastDraw='';
function draw(s){const raw=JSON.stringify(s);if(raw===lastDraw)return;lastDraw=raw;const unlocked=document.body.classList.contains('unlocked');document.body.className=(desktop?'desktop ':'')+(viewParams.has('preview')?'preview ':'')+(unlocked?'unlocked':'');const r=document.documentElement;r.style.setProperty('--scale',Math.max(.9,Math.min(1.1,(Number(s.hudScale)||100)/100)));r.style.setProperty('--width',Math.max(960,Math.min(1400,Number(s.overlayWidth)||1160))+'px');r.style.setProperty('--top',Math.max(6,Math.min(100,Number(s.hudTop??32)))+'px');$('#wrap').innerHTML=TournamentRenderer.svg(s);}
window.addEventListener('message',event=>{if(event.origin===location.origin&&event.source===parent&&event.data?.kind==='overlay-state')draw(event.data.state);});
const onlineId=location.pathname.match(/^\/overlay\/([a-f0-9]{32})\/?$/)?.[1];
if(onlineId){function connect(){const socket=new WebSocket(location.origin.replace(/^http/,'ws')+'/channel/'+onlineId+'/ws','tournament-viewer');let ping;socket.onopen=()=>{ping=setInterval(()=>{if(socket.readyState===1)socket.send('ping');},20000);};socket.onmessage=e=>{if(e.data==='pong')return;try{draw(JSON.parse(e.data));}catch{}};socket.onclose=()=>{clearInterval(ping);setTimeout(connect,1500);};socket.onerror=()=>socket.close();}connect();}else if(!viewParams.has('preview')){const events=new EventSource('/events');events.onmessage=e=>{try{draw(JSON.parse(e.data));}catch{}};}
