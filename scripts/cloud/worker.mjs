const ID=/^[a-f0-9]{32}$/,TOKEN=/^[a-f0-9]{64}$/;
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
export class TournamentChannel {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.sql=ctx.storage.sql;this.sql.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)');}
 get(key){return this.sql.exec('SELECT value FROM meta WHERE key=?',key).toArray()[0]?.value;}
 async authorized(req){const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');return TOKEN.test(token)&&await digest(token)===this.get('owner');}
 async fetch(req){const action=new URL(req.url).pathname.split('/')[3];
  if(action==='register'&&req.method==='POST'){const token=(req.headers.get('Authorization')||'').replace(/^Bearer /,'');if(!TOKEN.test(token))return json({error:'Invalid credential'},401);this.sql.exec('INSERT OR IGNORE INTO meta(key,value) VALUES (?,?)','owner',await digest(token));return await this.authorized(req)?json({ready:true}):json({error:'Already registered'},409);}
  if(action==='state'&&req.method==='PUT'){if(!await this.authorized(req))return json({error:'Unauthorized'},401);const raw=await req.text();if(raw.length>64000)return json({error:'Snapshot too large'},413);let state;try{state=JSON.parse(raw);}catch{return json({error:'Invalid JSON'},400);}if(!state||typeof state!=='object'||!state.a||!state.b||!Number.isInteger(state.overlayStyle)||state.overlayStyle<1||state.overlayStyle>6)return json({error:'Invalid snapshot'},400);this.sql.exec('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)','snapshot',raw);for(const socket of this.ctx.getWebSockets('viewer'))try{socket.send(raw);}catch{}return json({ready:true});}
  if(action==='snapshot'&&req.method==='GET'){const snapshot=this.get('snapshot');return snapshot?new Response(snapshot,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}):json({waiting:true},404);}
  if(action==='ws'&&req.headers.get('Upgrade')?.toLowerCase()==='websocket'){if(req.headers.get('Sec-WebSocket-Protocol')!=='tournament-viewer')return json({error:'Invalid protocol'},400);const pair=new WebSocketPair();this.ctx.acceptWebSocket(pair[1],['viewer']);const snapshot=this.get('snapshot');if(snapshot)pair[1].send(snapshot);return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':'tournament-viewer'}});}
  return new Response('Not found',{status:404});
 }
 webSocketMessage(socket,message){if(message==='ping'){socket.send('pong');return;}socket.close(1008,'Read-only source');}
 webSocketClose(socket,code,reason){socket.close(code,reason);}
 webSocketError(socket){socket.close(1011,'Connection error');}
}
export default {async fetch(req,env){const url=new URL(req.url),parts=url.pathname.split('/').filter(Boolean);
 if(url.pathname==='/health')return json({ready:true,version:2});
 if(parts[0]==='channel'&&ID.test(parts[1]||''))return env.CHANNELS.get(env.CHANNELS.idFromName(parts[1])).fetch(req);
 if(parts[0]==='overlay'&&parts.length===2&&ID.test(parts[1]||'')){const source=await env.ASSETS.fetch(new Request(new URL('/app-assets/overlay',url),req));if(!source.ok)return new Response('Viewer unavailable',{status:503});const html=(await source.text()).replace('<head>','<head><base href="/app-assets/">');return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});}
 if(parts[0]==='app-assets')return env.ASSETS.fetch(req);
 return new Response('DBD Tournament Overlay — serviço de transmissão',{headers:{'Content-Type':'text/plain; charset=utf-8'}});
}};
