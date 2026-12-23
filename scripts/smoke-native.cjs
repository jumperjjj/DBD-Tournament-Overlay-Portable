const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs'),os=require('node:os');
const dataDir=fs.mkdtempSync(path.join(os.tmpdir(),'dbd-tournament-native-'));
const exe=path.resolve('src-tauri/target/release/dbd-tournament-overlay.exe');
const base='http://127.0.0.1:8766';
let child;
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){
 child=spawn(exe,[],{windowsHide:true,stdio:'ignore',env:{...process.env,DBD_TOURNAMENT_DATA_DIR:dataDir,...(process.env.DBD_TEST_ONLINE==='1'?{}:{DBD_TOURNAMENT_OFFLINE:'1'})}});
 let spawnError;child.on('error',e=>{spawnError=e;});
 for(let n=0;n<150;n++){
  if(spawnError)throw spawnError;
  if(child.exitCode!==null)throw Error('Native app exited: '+child.exitCode);
  try{const r=await fetch(base+'/state',{signal:AbortSignal.timeout(1000)});if(r.ok)return await r.json();}catch{}
  await delay(200);
 }
 throw Error('Native local server did not start');
}
async function stop(){if(!child)return;const running=child;child=null;if(running.exitCode!==null)return;await new Promise(r=>{running.once('exit',r);running.kill();});await delay(700);}
async function patch(value){const r=await fetch(base+'/state',{method:'PATCH',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify(value)});assert.equal(r.status,200);return r.json();}
async function desktopRequest(action,origin=base,extra={}){return fetch(base+'/desktop',{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify({action,...extra})});}
async function desktop(action){const r=await desktopRequest(action);assert.equal(r.status,200);return r.json();}
async function waitDesktop(){for(let n=0;n<150;n++){const response=await desktopRequest('status');if(response.ok)return response.json();await delay(200);}throw Error('Desktop window did not become ready');}
(async()=>{
 try{
  await start();
  const online=await fetch(base+'/online').then(r=>r.json());assert.match(online.url,/^https:\/\/dbd-tournament-overlay\.pages\.dev\/overlay\/[a-f0-9]{32}$/);assert.equal(Object.hasOwn(online,'secret'),false);
  const initialDesktop=await waitDesktop();assert.equal(initialDesktop.visible,true);assert.equal(initialDesktop.locked,true);
  assert.equal((await desktopRequest('drag')).status,409);
  assert.equal((await desktopRequest('move',base,{x:20,y:20})).status,409);
  assert.equal((await desktop('lock')).locked,false);
  const origin=await desktop('drag');assert.equal((await desktopRequest('move',base,{x:origin.x+12,y:origin.y+7})).status,200);
  const moved=await desktop('drag');assert.equal(moved.x,origin.x+12);assert.equal(moved.y,origin.y+7);
  assert.equal((await desktop('center')).locked,false);
  const centered=await desktop('drag');assert.equal(centered.x,origin.x);assert.equal(centered.y,origin.y);
  assert.equal((await desktop('lock')).locked,true);
  assert.equal((await desktop('center')).locked,true);
  assert.equal((await desktop('toggle')).visible,false);assert.equal((await desktop('toggle')).visible,true);
  assert.equal((await desktopRequest('toggle','https://example.com')).status,403);
  assert.equal((await desktop('status')).visible,true);assert.equal((await desktopRequest('invalid')).status,400);
  for(const url of ['/panel.html','/overlay.html','/app.js','/tournament-render.js','/killers.json','/killers/terrifier.png','/assets/BebasNeue-Regular.ttf','/assets/killer.png'])assert.equal((await fetch(base+url)).status,200);
  const changed=await patch({teamA:'Native Smoke A',bestOf:3,scoreA:99,currentSet:99,hudTop:42,overlayGradient:false,a:{gen:4,hook:7,first:2}});
  assert.equal(changed.scoreA,2);assert.equal(changed.currentSet,3);assert.equal(changed.hudTop,42);assert.equal(changed.overlayGradient,false);
  const partial=await patch({a:{gen:2}});assert.equal(partial.a.hook,7);assert.equal(partial.a.first,2);
  const denied=await fetch(base+'/state',{method:'PATCH',headers:{'Content-Type':'application/json',Origin:'https://example.com'},body:'{}'});assert.equal(denied.status,403);
  const controller=new AbortController();const events=await fetch(base+'/events',{signal:controller.signal});assert.equal(events.status,200);const reader=events.body.getReader();const initial=await reader.read();assert.match(new TextDecoder().decode(initial.value),/Native Smoke A/);controller.abort();
  if(process.env.DBD_TEST_ONLINE==='1'){let connected=false;for(let n=0;n<100;n++){const status=await fetch(base+'/online').then(r=>r.json());if(status.connected){try{const current=await fetch(online.url.replace('/overlay/','/channel/')+'/snapshot').then(r=>r.json());if(current.teamA==='Native Smoke A'&&current.a.hook===7){connected=true;break;}}catch{}}await delay(300);}assert.equal(connected,true);const snapshot=await fetch(online.url.replace('/overlay/','/channel/')+'/snapshot').then(r=>r.json());assert.equal(snapshot.teamA,'Native Smoke A');}
  await stop();const restored=await start();assert.equal(restored.teamA,'Native Smoke A');assert.equal(restored.hudTop,42);assert.equal(restored.a.hook,7);assert.equal(restored.overlayGradient,false);assert.equal((await fetch(base+'/online').then(r=>r.json())).url,online.url);
  console.log('Native smoke passed: startup, desktop visibility and locking, assets, validation, SSE, local origin guard and persistence.');
 }finally{await stop();fs.rmSync(dataDir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
