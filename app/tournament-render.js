(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TournamentRenderer=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const names=['Sacro','Ápice','Fenda','Trilho','Fragmento','Véu'];
 const order={A:['first','hook','gen'],B:['gen','hook','first']};
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const num=(v,d,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(+v)?+v:d));
 const color=(v,d)=>/^#[\da-f]{6}$/i.test(v||'')?v:d;
 const short=(s,n)=>String(s||'').length>n?String(s).slice(0,n-1)+'…':String(s||'');
 function model(s={}){return {...s,overlayStyle:Math.round(num(s.overlayStyle,1,1,6)),bestOf:s.bestOf===3?3:5,accentColor:color(s.accentColor,'#facc15'),teamAColor:color(s.teamAColor,'#facc15'),teamBColor:color(s.teamBColor,'#facc15'),bgColor:color(s.bgColor,'#0c0f14'),bgColor2:color(s.bgColor2,'#303640'),nameSize:num(s.nameSize,28,20,40),statSize:num(s.statSize,26,20,40),iconSize:num(s.iconSize,32,26,46),scoreSize:num(s.scoreSize,42,34,62),titleSize:num(s.titleSize,14,10,22),markSize:num(s.markSize,16,12,26),glowColor:color(s.glowColor,'#ffffff'),glowIntensity:num(s.glowIntensity,30,0,100),glowRadius:num(s.glowRadius,15,2,24),gradientStrength:num(s.gradientStrength,18,0,45),portraitSize:num(s.portraitSize,92,76,148),fontFamily:['bebas','rajdhani','bahnschrift'].includes(s.fontFamily)?s.fontFamily:'bebas'};}
 const font=s=>({bebas:'Bebas Neue',rajdhani:'Rajdhani',bahnschrift:'Bahnschrift'}[s.fontFamily])+', sans-serif';
 function layout(input){const s=model(input),h=Math.max(s.iconSize+8,s.statSize+8),nameY=30+s.nameSize/2;return {statH:h,nameY:s.overlayStyle===2?nameY:s.overlayStyle===6?40:48,statY:s.overlayStyle===2?nameY+s.nameSize/2+8+h/2:s.overlayStyle===4?61:s.overlayStyle===6?86:96,centers:s.overlayStyle===4?[338,440,542]:[260,368,476]};}
 function svg(input={},options={}){
  const s=model(input),style=s.overlayStyle,marked=style>3,L=layout(s),id=String(options.prefix||'tournament').replace(/[^a-zA-Z0-9_-]/g,''),asset=options.assetBase||'',opacity=num(s.bgOpacity,94,0,100)/100;
  const a=s.teamHighlights?s.teamAColor:s.accentColor,b=s.teamHighlights?s.teamBColor:s.accentColor,dark=s.bgColor,gradient=s.overlayGradient!==false;
  function gradientDef(side,c,local){const left=side==='a'||local;const key=id+'-'+side+(local?'-local':'');return '<linearGradient id="'+key+'" x1="'+(left?'0':'1')+'" x2="'+(left?'1':'0')+'" y1="0" y2="0"><stop stop-color="'+(gradient?s.bgColor2:dark)+'"/><stop offset=".6" stop-color="'+dark+'"/><stop offset="1" stop-color="'+dark+'"/></linearGradient><linearGradient id="'+key+'-wash" x1="'+(left?'0':'1')+'" x2="'+(left?'1':'0')+'" y1="0" y2="0"><stop stop-color="'+c+'" stop-opacity="'+(gradient?s.gradientStrength/100:0)+'"/><stop offset=".7" stop-color="'+c+'" stop-opacity="0"/></linearGradient>';}
  const shadow='<feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#000000" flood-opacity=".95"/>';
  let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 180" width="1280" height="180" role="img" data-layout="'+style+'" aria-label="'+names[style-1]+' — '+(marked?'marcações de vitórias':'placar numérico')+'"><defs>'+gradientDef('a',a,false)+gradientDef('b',b,false)+gradientDef('a',a,true)+gradientDef('b',b,true)+'<filter id="'+id+'-shadow" x="-60%" y="-60%" width="220%" height="240%" color-interpolation-filters="sRGB">'+shadow+'</filter><filter id="'+id+'-glow" x="-100%" y="-120%" width="300%" height="340%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="'+s.glowRadius/4+'" result="blur"/><feFlood flood-color="'+s.glowColor+'" flood-opacity="'+s.glowIntensity/100+'"/><feComposite in2="blur" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>'+shadow+'</filter></defs>';
  function text(x,y,value,size=26,anchor='middle',kind='stats',fill='#f7f7f5',extra=''){
   const enabled=s.glowEnabled&&s['glow'+({names:'Names',scores:'Scores',stats:'Stats',title:'Title'}[kind])]!==false;
   const filter=enabled?'glow':kind==='stats'||kind==='scores'?'shadow':'';
   return '<text data-drag="1" x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" dominant-baseline="middle" fill="'+fill+'" stroke="#05070a" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke" font-family="'+esc(font(s))+'" font-size="'+size+'" letter-spacing="'+(kind==='title'?1.4:.45)+'" '+(filter?'filter="url(#'+id+'-'+filter+')"':'')+' '+extra+'>'+esc(value)+'</text>';
  }
  function path(d,fill,stroke='none',width=1,extra=''){return '<path data-drag="1" d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" '+extra+'/>';}
  function surface(d,side,local=true){const key=id+'-'+side+(local?'-local':'');return path(d,'url(#'+key+')','#8e98a43b')+(gradient?path(d,'url(#'+key+'-wash)'):'');}
  function teamShell(side){const c=side==='a'?a:b,mirror=side==='b'?' transform="translate(1280 0) scale(-1 1)"':'',bottom=L.statY+L.statH/2+8;let p='<g data-team-shell="'+side+'"'+mirror+' opacity="'+opacity+'">';
   if(style===1){p+=surface('M174 40 192 30H530L552 50 534 70H174Z',side);p+=path('M174 41 193 31H528','none',c,2);p+=path('M174 45V64','none',c,3);p+=path('M194 73H510','none','#c8ced438');}
   if(style===2){p+=surface('M172 31 183 20H564V'+bottom+'H183L172 '+(bottom-10)+'Z',side);p+=path('M183 20H564','none',c,3);p+=path('M172 35V'+(bottom-13),'none',c,2);}
   if(style===3){p+=surface('M176 32H550V63H534V72H176Z',side);p+=path('M176 32H550V41','none',c,2);p+=path('M176 63H187V72','none',c,2);}
   if(style===4){p+=surface('M174 30H596V87H198L174 71Z',side);p+=path('M174 30H596','none',c,1.8);p+=path('M174 39V67L199 87H288','none',c,3);p+=path('M282 40V76','none','#a4aebb44');}
   if(style===5){p+=surface('M202 30H541L526 66H186Z',side);p+=path('M201 26H537','none',c,2);p+=path('M184 30 170 66M192 30 178 66','none',c,3);p+=path('M203 70H507','none','#a1aab54d');}
   if(style===6){p+=surface('M180 24H553V'+bottom+'H180Z',side);p+=path('M205 24H180V'+bottom+'H205','none',c,2);p+=path('M553 35V'+(bottom-11),'none','#a4aebb77');p+=path('M221 62H519','none','#a4aebb22');}
   return p+'</g>';
  }
  out+=teamShell('a')+teamShell('b');
  if(style===3){for(const side of ['a','b']){const x=side==='a'?202:746,w=332,top=L.statY-L.statH/2-5,bot=L.statY+L.statH/2+5,c=side==='a'?a:b;out+='<g opacity="'+opacity+'">'+surface('M'+x+' '+top+'H'+(x+w)+'V'+bot+'H'+x+'Z',side,false)+path('M'+x+' '+bot+'H'+(x+w),'none',c,2)+'</g>';}}
  for(const side of ['A','B']){const file=s['killer'+side];if(s.showKillers&&/^[a-z0-9_-]+\.(png|webp)$/.test(file||'')){const w=s.portraitSize,h=w*1.12,x=side==='A'?162-w:1118,y=Math.max(0,125-h);out+='<image data-drag="1" class="killer-portrait" data-side="'+side+'" href="'+esc(asset+'killers/'+file)+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="xMidYMax meet"/>';}}
  const nameX=style===4?228:style===5?389:368,nameWidth=style===4?100:style===5?210:338;
  for(const side of ['A','B']){const value=short(s['team'+side]||'TIME '+side,27),x=side==='A'?nameX:1280-nameX,y=style===4?55:L.nameY,fit=value.length*s.nameSize*.49>nameWidth?'textLength="'+nameWidth+'" lengthAdjust="spacingAndGlyphs"':'';out+=text(x,y,value,s.nameSize,'middle','names','#f7f7f5',fit);}
  for(const side of ['A','B']){
   const data=s[side.toLowerCase()]||{},centers=side==='A'?L.centers:L.centers.map(x=>1280-x).reverse();
   order[side].forEach((key,index)=>{const x=centers[index],value=Math.round(num(data[key],0,0,{first:4,hook:12,gen:5}[key])),sz=s.iconSize,first=key==='first',y=L.statY,iconX=side==='A'?x+3:x-sz-3,numberX=side==='A'?x-7:x+7,iconY=y-sz/2+(first?6:0),iconH=sz-(first?6:0);
    out+='<g data-drag="1" data-side="'+side+'" data-stat="'+key+'" aria-label="'+side+': '+key+' '+value+'">';
    if(style===5)out+=path('M'+(x-36)+' '+(y+L.statH/2+2)+'H'+(x+36),'none',side==='A'?a:b,1.5);
    if(first)out+=text(iconX+sz*.5,y-sz/2+1,'1ST',Math.max(8,Math.min(11,sz*.28)),'middle','stats','#ffffff','font-weight="700"');
    out+='<image class="stat-symbol" data-drag="1" href="'+esc(asset+'assets/'+(key==='gen'?'generator':'hook')+'.png')+'" x="'+iconX+'" y="'+iconY+'" width="'+sz+'" height="'+iconH+'" filter="url(#'+id+'-shadow)" preserveAspectRatio="xMidYMid meet"/>';
    out+=text(numberX,y+1,value,s.statSize,side==='A'?'end':'start','stats');out+='</g>';
   });
  }
  out+=text(640,12,short(s.championship||'CAMPEONATO',38),s.titleSize,'middle','title','#ecebe4');
  if(!marked){
   let scoreY=53;
   if(style===1){out+=path('M592 30H688L702 50 688 72H592L578 50Z',dark,'#9da5b04c');out+=path('M603 27H677','none',s.accentColor,2);}
   if(style===2){scoreY=55;out+=path('M586 20H694V'+(L.statY+L.statH/2+8)+'H586Z',dark,'#9da5b04c');out+=path('M594 20H686','none',s.accentColor,3);}
   if(style===3){out+=path('M592 30H688V75H675V83H605V75H592Z',dark,'#9da5b04c');out+=path('M592 30H688','none',s.accentColor,2);}
   out+=text(618,scoreY,Math.round(num(s.scoreA,0,0,(s.bestOf+1)/2)),s.scoreSize,'middle','scores',s.accentColor)+text(662,scoreY,Math.round(num(s.scoreB,0,0,(s.bestOf+1)/2)),s.scoreSize,'middle','scores',s.accentColor)+text(640,scoreY,':',22,'middle','scores','#959ca5');
   out+=text(640,style===2?L.statY+4:99,'SET '+Math.round(num(s.currentSet,1,1,s.bestOf)),11,'middle','title','#c5c8ce');
  }else{
   if(style===4){out+=path('M608 30H672V87H608Z',dark,'#8c929c44');out+=path('M621 87H659','none',s.accentColor,2);}
   if(style===5){out+=path('M609 36H671L663 65H617Z',dark,'#8c929c55');out+=path('M618 32H662','none',s.accentColor,2);}
   if(style===6){out+=path('M584 24H619V115H584ZM661 24H696V115H661Z',dark,'#8c929c44');out+=path('M640 33V48M640 91V106','none',s.accentColor,1.5);}
   out+=text(640,style===5?51:61,'SET '+Math.round(num(s.currentSet,1,1,s.bestOf)),style===6?10:12,'middle','title','#ecebe4');
   const count=(s.bestOf+1)/2;
   for(const side of ['A','B']){const wins=Math.round(num(s['score'+side],0,0,count)),c=side==='A'?a:b;
    for(let i=0;i<count;i++){let x,y;if(style===4){x=side==='A'?207+i*22:1073-i*22;y=101;}else if(style===5){x=side==='A'?211+i*21:1069-i*21;y=49;}else{x=side==='A'?601.5:678.5;y=44+i*25;}
     const h=s.markSize,w=h*.58,fill=i<wins?c:'#14191f';out+=path('M'+x+' '+(y-h/2)+' '+(x+w/2)+' '+y+' '+x+' '+(y+h/2)+' '+(x-w/2)+' '+y+'Z',fill,i<wins?c:'#abb2bb',1.3,'class="win '+(i<wins?'filled':'')+'" data-win-side="'+side+'"');
    }
   }
  }
  return out+'</svg>';
 }
 return {svg,model,layout,order,names};
});
