(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentRenderer=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const names=['Sacro','Ápice','Fenda'];
 const order={A:['first','hook','gen'],B:['gen','hook','first']};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const num=(v,d,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(+v)?+v:d));
 const color=(v,d)=>/^#[\da-f]{6}$/i.test(v||'')?v:d;
 const short=(s,n)=>String(s||'').length>n?String(s).slice(0,n-1)+'…':String(s||'');
 function model(s={}){return {...s,overlayStyle:Math.round(num(s.overlayStyle,1,1,6)),bestOf:s.bestOf===3?3:5,accentColor:color(s.accentColor,'#facc15'),teamAColor:color(s.teamAColor,'#facc15'),teamBColor:color(s.teamBColor,'#facc15'),bgColor:color(s.bgColor,'#0c0f14'),bgColor2:color(s.bgColor2,'#303640'),nameSize:num(s.nameSize,30,20,40),statSize:num(s.statSize,28,20,40),iconSize:num(s.iconSize,36,26,46),scoreSize:num(s.scoreSize,48,34,62),titleSize:num(s.titleSize,15,10,22),markSize:num(s.markSize,17,12,26),glowColor:color(s.glowColor,'#ffffff'),glowIntensity:num(s.glowIntensity,30,0,100),glowRadius:num(s.glowRadius,15,2,24),gradientStrength:num(s.gradientStrength,18,0,45),portraitSize:num(s.portraitSize,112,76,148),fontFamily:['bebas','rajdhani','bahnschrift'].includes(s.fontFamily)?s.fontFamily:'bebas'};}
 const font=s=>({bebas:'Bebas Neue',rajdhani:'Rajdhani',bahnschrift:'Bahnschrift'}[s.fontFamily])+', sans-serif';
 function svg(input={},options={}){
  const s=model(input),style=(s.overlayStyle-1)%3+1,marked=s.overlayStyle>3,id=String(options.prefix||'tournament').replace(/[^a-zA-Z0-9_-]/g,''),asset=options.assetBase||'',opacity=num(s.bgOpacity,94,0,100)/100;
  const a=s.teamHighlights?s.teamAColor:s.accentColor,b=s.teamHighlights?s.teamBColor:s.accentColor;
  const dark=s.bgColor,secondary=s.bgColor2,gradient=s.overlayGradient!==false;
  const grad=(side,c)=>`<linearGradient id="${id}-${side}" x1="${side==='a'?'0':'1'}" x2="${side==='a'?'1':'0'}" y1="0" y2="0"><stop stop-color="${gradient?secondary:dark}"/><stop offset=".55" stop-color="${dark}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="${id}-wash-${side}" x1="${side==='a'?'0':'1'}" x2="${side==='a'?'1':'0'}"><stop stop-color="${c}" stop-opacity="${gradient?s.gradientStrength/100:0}"/><stop offset=".8" stop-color="${c}" stop-opacity="0"/></linearGradient>`;
  let out=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 1280 220" width="1280" height="220" role="img" aria-label="${names[style-1]} — ${marked?'marcações de vitórias':'placar numérico'}"><defs>${grad('a',a)}${grad('b',b)}<filter id="${id}-glow" x="-100%" y="-120%" width="300%" height="340%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="${s.glowRadius/4}" result="blur"/><feFlood flood-color="${s.glowColor}" flood-opacity="${s.glowIntensity/100}"/><feComposite in2="blur" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  function text(x,y,value,size=28,anchor='middle',kind='stats',fill='#f7f7f5',extra=''){
   const enabled=s.glowEnabled&&s['glow'+({names:'Names',scores:'Scores',stats:'Stats',title:'Title'}[kind])]!==false;
   return `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" fill="${fill}" stroke="#05070a" stroke-width="1.1" stroke-linejoin="round" paint-order="stroke" font-family="${esc(font(s))}" font-size="${size}" letter-spacing="${kind==='title'?1.8:.65}" ${enabled?`filter="url(#${id}-glow)"`:''} ${extra}>${esc(value)}</text>`;
  }
  function path(d,fill,stroke='none',width=1){return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;}
  function shape(side){const c=side==='a'?a:b,mirror=side==='b'?' transform="translate(1280 0) scale(-1 1)"':'';let d;
   if(style===1)d='M166 61 199 46 506 46 557 78 533 109 193 109 166 93Z';
   // Ápice uses a tall tower; Fenda is an open ribbon with detached stat plates.
   if(style===2)d='M180 38H517V149L487 181H180Z';
   if(style===3)d='M166 49H520L540 70 520 91H166L185 70Z';
   let p=`<g${mirror} opacity="${opacity}">`;
   p+=path(d,`url(#${id}-${side})`,'#76808c44');
   if(gradient)p+=path(d,`url(#${id}-wash-${side})`);
   if(style===1){p+=path('M166 62 199 47H504', 'none',c,2.4);p+=path('M198 115H469L500 109','none','#8a929b55',1);p+=path('M522 52 558 78 546 93 538 77Z',c);p+=path('M166 68V88','none',c,3);}
   if(style===2){
    p+=path('M180 38H517V45H180Z',c);
    p+=path('M194 85H503','none','#c2c9d02b');
    p+=path('M180 172H475L504 143V163L486 181H180Z',c);
    p+=path('M292 96V156M405 96V156','none','#c2c9d022');
    p+=path('M172 56V159','none',c,2);
   }
   if(style===3){
    p+=path('M182 43H514L548 70','none',c,2);
    p+=path('M166 49 185 70 166 91H176L195 70 176 49Z',c);
    p+=path('M195 97H485','none','#9ba4ae66');
    p+=path('M525 91 547 70 555 70 533 91Z',c);
   }
   return p+'</g>';
  }
  out+=shape('a')+shape('b');
  // No team emblem slot: optional killer portraits sit outside each silhouette.
  for(const side of ['A','B']){const file=s['killer'+side];if(s.showKillers&&/^[a-z0-9_-]+\.(png|webp)$/.test(file||'')){const w=s.portraitSize,h=w*1.12,x=side==='A'?160-w:1120,y=Math.max(0,(style===2?180:style===3?166:134)-h);out+=`<image class="killer-portrait" data-side="${side}" href="${esc(asset+'killers/'+file)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMax meet"/>`;}}
  const nameY=style===3?71:style===2?65:79;
  out+=text(350,nameY,short(s.teamA||'TIME A',27),s.nameSize,'middle','names');
  out+=text(930,nameY,short(s.teamB||'TIME B',27),s.nameSize,'middle','names');
  const statY=style===1?25:style===2?137:141;
  for(const side of ['A','B']){
   const teamColor=side==='A'?a:b,data=s[side.toLowerCase()]||{},centers=style===2?(side==='A'?[237,350,463]:[817,930,1043]):(side==='A'?[264,372,480]:[800,908,1016]);
   order[side].forEach((key,index)=>{
    const x=centers[index],value=Math.round(num(data[key],0,0,{first:4,hook:12,gen:5}[key])),sz=s.iconSize,first=key==='first';
    if(style===3){const d=`M${x-44} ${statY-27}H${x+34}L${x+47} ${statY-14}V${statY+20}H${x-44}L${x-33} ${statY-2}Z`;out+=path(d,`url(#${id}-${side==='A'?'a':'b'})`,'#8b939c3a');out+=path(`M${x-42} ${statY+20}H${x+31}`,'none',teamColor,2);}
    const iconX=style===2?x-sz/2:(side==='A'?x+4:x-sz-4),numberX=style===2?x:(side==='A'?x-12:x+12),iconY=style===2?statY-39-sz/2:statY-sz/2+(first?5:0);
    out+=`<g data-side="${side}" data-stat="${key}" aria-label="${side}: ${key} ${value}">`;
    // 1ST is deliberately larger than the old superscript and remains separate from the count.
    if(first)out+=text(style===2?x-28:iconX+sz*.46,style===2?statY-39:statY-sz*.47,'1ST',Math.max(14,Math.min(20,sz*.48)),style===2?'end':'middle','stats','#ffffff','font-weight="700"');
    out+=`<image href="${esc(asset+'assets/'+(key==='gen'?'generator':'hook')+'.png')}" x="${iconX}" y="${iconY}" width="${sz}" height="${sz}" preserveAspectRatio="xMidYMid meet"/>`;
    out+=text(numberX,statY+2,value,s.statSize,style===2?'middle':side==='A'?'end':'start','stats');out+='</g>';
   });
  }
  out+=text(640,15,short(s.championship||'CAMPEONATO',38),s.titleSize,'middle','title','#ecebe4');
  // Three central silhouettes, each distinct from the team silhouettes.
  if(!marked){
   if(style===1){out+=path('M587 54H693L711 78 693 110H587L569 78Z',dark,'#8c929c55');out+=path('M602 50H678','none',s.accentColor,2);}
   if(style===2){out+=`<circle cx="640" cy="105" r="70" fill="${dark}" stroke="#8c929c55"/>`;out+=path('M579 138A70 70 0 0 0 701 138','none',s.accentColor,3);out+=path('M606 47H674','none',s.accentColor,2);}
   if(style===3){out+=path('M610 42H670L693 65V150L640 179 587 150V65Z',dark,'#8c929c55');out+=path('M610 42H670L693 65','none',s.accentColor,2);out+=path('M614 156 640 170 666 156','none',s.accentColor,2);}
   const sy=style===2?99:style===3?94:80;
   out+=text(618,sy,Math.round(num(s.scoreA,0,0,(s.bestOf+1)/2)),s.scoreSize,'middle','scores',s.accentColor);
   out+=text(662,sy,Math.round(num(s.scoreB,0,0,(s.bestOf+1)/2)),s.scoreSize,'middle','scores',s.accentColor);
   out+=text(640,sy,':',25,'middle','scores','#959ca5');
  }else{
   if(style===2){out+=`<circle cx="640" cy="105" r="70" fill="${dark}" stroke="#8c929c55"/>`;out+=path('M579 138A70 70 0 0 0 701 138','none',s.accentColor,3);}
   else out+=path(style===3?'M610 42H670L693 65V150L640 179 587 150V65Z':'M612 62 640 47 668 62 640 81Z',dark,'#8c929c66');
   out+=path(style===1?'M634 59H646L640 70Z':style===2?'M627 63H653L640 82Z':'M631 61H649L640 79Z',s.accentColor);
   const count=(s.bestOf+1)/2,my=style===1?127:style===2?193:191;
   for(const side of ['A','B']){const points=side==='A'?[468,493,518]:[812,787,762],wins=Math.round(num(s['score'+side],0,0,count)),c=side==='A'?a:b;
    for(let i=0;i<count;i++){const x=points[i],h=s.markSize,w=h*.58,fill=i<wins?c:'#14191f';out+=`<path class="win ${i<wins?'filled':''}" data-win-side="${side}" d="M${x} ${my-h/2} ${x+w/2} ${my} ${x} ${my+h/2} ${x-w/2} ${my}Z" fill="${fill}" stroke="${i<wins?c:'#abb2bb'}" stroke-width="1.4"/>`;}
   }
  }
  const setY=style===1?140:style===2?145:marked?116:136;
  out+=text(640,setY,'SET '+Math.round(num(s.currentSet,1,1,s.bestOf)),12,'middle','title','#c5c8ce');
  out+='</svg>';return out;
 }
 return {svg,model,order,names};
});
