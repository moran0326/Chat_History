/* Fictional local prototype. Archive and chat render the same message objects. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id), data=window.CHAT_DATA, assets=window.CHAT_ASSETS;
 const svg=(name,cl='')=>`<svg class="${cl}"><use href="#${name}"/></svg>`;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const dateOf=e=>new Date(e.date+'T12:00:00'), dateLabel=(e,opts={month:'short',day:'numeric',year:'numeric'})=>dateOf(e).toLocaleDateString('en-US',opts);
 const people=[{id:'mark',name:'Mark Lee',initials:'ML',preview:data.at(-1).messages.at(-1).text,time:dateLabel(data.at(-1),{month:'short',day:'numeric'})},{id:'siyou',name:'Siyou',initials:'S',preview:'did you take the cake container',time:'12:18 PM'},{id:'ava',name:'Ava',initials:'A',preview:'saved you a seat',time:'11:52 AM'},{id:'group',name:'studio people',initials:'5',preview:'Nico: who has the paper cutter',time:'Yesterday'},{id:'lena',name:'Lena',initials:'L',preview:'he already ordered for you',time:'Yesterday'}];
 const otherChats={siyou:[['did you take the cake container','yes. giving it to mark'],['tell him i want that one back','i already told him'],['he still has my pan','i will investigate']],ava:[['saved you a seat','thank you. two minutes away']],group:[['who has the paper cutter','by the window last time i checked']],lena:[['are you coming for lunch','going to print first'],['he already ordered for you','no olives?'],['no olives','good man']]};
 let person='mark',archive=false,photoMode=false,trace=null,held=null,searchHits=[],hit=0,focus=data.length,zoom=1,velocity=0,raf=0,lastFrame=0,animating=false;
 let targetZoom=1,targetFocus=focus,zoomVelocity=0,focusVelocity=0,metrics=[],totalHeight=0,stageW=0,stageH=0,currentList=data,nodes=[],activeAudio=null;
 let albumZoom=1,albumYearMode=false,rhythmManual=false,rhythmDismissed=false,lensCurrent=0,lensTarget=0,lensVelocity=0,lensFrame=0,lensTime=0,lensHover=false,lensBoxes=[];
 let browsing=false,libraryOpen=false,libraryItems=[],libraryDate=null,chatOrigin=null,rhythmMode=false,rhythmMonths=[],rhythmSelection=null,activeMedia=null;
 let fullList=data,medium='all',browseIndex=data.length-1,calendarYear=2026,calendarMonth=10;
 const stage=$('stage'),canvas=$('message-canvas'),ctx=document.createElement('canvas').getContext('2d');
 ctx.font='15px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif';
 function announce(t){$('announce').textContent=t}
 function renderSidebar(query=''){
  const q=query.toLowerCase();$('pinned-contacts').innerHTML=people.slice(0,3).map(p=>`<button class="pin-contact ${person===p.id?'active':''}" data-contact="${p.id}" aria-label="${p.name}"><span class="avatar" data-person="${p.id}">${p.initials}</span><span>${p.name.split(' ')[0]}</span></button>`).join('');
  $('conversation-list').innerHTML=people.filter(p=>!q||p.name.toLowerCase().includes(q)||p.preview.toLowerCase().includes(q)).map(p=>`<button class="thread ${person===p.id?'active':''}" data-contact="${p.id}" ${person===p.id?'aria-current="true"':''}><span class="avatar" data-person="${p.id}">${p.initials}</span><span class="thread-content"><span class="thread-heading"><strong>${p.name}</strong><time>${p.time}</time></span><span class="thread-preview">${esc(p.preview)}</span></span></button>`).join('');
 }
 function selectPerson(id){
  if(!people.some(p=>p.id===id))return;clearContextReturn();closeHistoryStudy();stop();browsing=false;libraryOpen=false;libraryDate=null;$('media-library').hidden=true;stage.removeAttribute('aria-hidden');$('app').classList.remove('browsing','library-open','album-view');rhythmManual=false;rhythmDismissed=false;albumZoom=1;albumYearMode=false;person=id;archive=false;trace=null;held=null;photoMode=false;zoom=targetZoom=1;closeDetails();closeMenu();$('app').classList.remove('archive','photo-mode','show-sidebar');$('history-button').classList.remove('selected');$('held-panel').hidden=true;$('trace-bar').hidden=true;$('search-bar').hidden=true;
  const p=people.find(p=>p.id===id);$('contact-name').textContent=p.name;const av=$('contact-button').querySelector('.avatar');av.dataset.person=id;av.textContent=p.initials;renderSidebar($('contact-search').value);
  currentList=id==='mark'?data:(otherChats[id]||[]).map((messages,i)=>({id:id+i,date:'2026-11-18',time:'16:20',messages:messages.map((text,j)=>({id:id+i+'-'+j,text,mine:j%2===1,type:'text'}))}));
  fullList=currentList;medium='all';closeBrowsePopovers();$('app').classList.remove('filtered');$('stage-empty').hidden=true;focus=targetFocus=currentList.length;build();render();
 }
 function wordMarkup(text){return esc(text)}

 function content(m,heldMode=false){
  if(m.type==='photo'){const a=assets[m.text];return `<div class="photo-bubble${['sticker','animated-sticker'].includes(a?.format)?' sticker-bubble':''}"><img src="${a?.src||m.src}" alt="${esc(a?.alt||'Photo attachment')}" loading="lazy" decoding="async" draggable="false"></div>`}
  if(m.type==='voice'){return `<div class="bubble voice-bubble"><button class="voice-play" data-message="${m.id}" aria-label="Play simulated audio message">${svg('play')}</button><span class="waveform" aria-hidden="true">${Array.from({length:38},(_,i)=>`<i style="height:${4+Math.abs(Math.sin(i*1.9+m.text.length)*Math.cos(i*.4))*20}px"></i>`).join('')}</span><span class="voice-duration" title="Estimated duration · simulated audio">≈0:${String(Math.round(window.CHAT_AUDIO_DURATIONS?.[m.id]||m.text.split(' ').length/2.6)).padStart(2,'0')}</span></div>`}
  if(m.type==='file')return `<div class="bubble file-bubble"><svg viewBox="0 0 24 30"><path d="M3 1h11l7 7v21H3zM14 1v8h7"/><path d="M6 18h12M6 22h8"/></svg><span>${esc(m.text)}<small>Drawing · SVG</small></span></div>`;
  if(m.type==='link'){
   const a=m.media;if(!a)return `<div class="bubble">${esc(m.text)}</div>`;
   const image=a.image?`<div class="media-art"><img src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy">${a.kind==='video'?'<span class="media-play">▶</span>':''}</div>`:'';
   return `<a class="media-card media-${esc(a.kind)}" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" aria-label="Open ${esc(a.title)} on ${esc(a.provider)}">${image}<div class="media-caption"><small>${esc(a.provider)}</small><strong>${esc(a.title)}</strong><span>${esc(a.subtitle)}</span></div>${a.kind==='music'?'<span class="music-open">↗</span>':''}</a>`;
  }
  return `<div class="bubble"><span class="bubble-text">${heldMode?esc(m.text):wordMarkup(m.text)}</span></div>`;
 }
 function build(){
  canvas.innerHTML='';nodes=[];
  currentList.forEach((e,i)=>{
   const el=document.createElement('article');el.className='episode';el.dataset.episode=i;el.setAttribute('aria-label',dateLabel(e));
   const label=document.createElement('div');label.className='episode-date';el.append(label);if(medium!=='all'){const context=document.createElement('button');context.className='show-context';context.dataset.showContext=e.id;context.textContent='Show conversation';el.append(context)}
   const msgs=e.messages.map((m,j)=>{const n=document.createElement('div');n.className=`message ${m.mine?'mine':''} ${m.type} ${j===e.messages.length-1||e.messages[j+1].mine!==m.mine||e.messages[j+1].timeBreak?'tail':''}`;n.dataset.message=m.id;n.dataset.episode=i;n.setAttribute('aria-label',(m.mine?'You: ':'Mark: ')+(m.type==='text'?m.text:m.type==='photo'?'Photo':m.type==='voice'?'Audio message':(m.media?.title||m.text)));n.innerHTML=`<div class="compact-shape">${m.type==='photo'?`<img src="${assets[m.text]?.src||m.src}" alt="" loading="lazy" decoding="async">`:''}</div><div class="message-content">${m.timeBreak?`<time class="message-timestamp">${esc(m.timeBreak)}</time>`:''}${m.reaction?`<span class="tapback" aria-label="Reaction: ${esc(m.reaction)}">${esc(m.reaction)}</span>`:''}${content(m)}</div>`;el.append(n);return{el:n,m,full:n.querySelector('.message-content'),compact:n.firstElementChild}});
   const delivery=document.createElement('div');delivery.className='delivery';delivery.textContent='Delivered';el.append(delivery);const hold=document.createElement('button');hold.className='icon-button episode-hold';hold.title='Keep this exchange alongside';hold.setAttribute('aria-label','Hold exchange from '+dateLabel(e));hold.innerHTML=svg('pin');hold.addEventListener('click',ev=>{ev.stopPropagation();holdEpisode(i)});el.append(hold);
   canvas.append(el);nodes.push({el,label,msgs,hold,e,delivery,day:dateOf(e).getTime()});
  });
  measure();buildRail();
 }
 let layoutVersion=null,layoutWidth=0,measuredText=new Map();
 function measureTextBatch(maxW){
  const meter=document.createElement('div');
  meter.style.cssText='position:fixed;left:-10000px;top:0;visibility:hidden;width:'+maxW+'px;pointer-events:none';
  const samples=new Map();
  for(const node of nodes)for(const {m} of node.msgs){
   if(['photo','voice','file','link'].includes(m.type)||samples.has(m.text))continue;
   const bubble=document.createElement('div');
   bubble.className='bubble';
   bubble.style.minWidth='42px';
   bubble.innerHTML='<span class="bubble-text">'+wordMarkup(m.text)+'</span>';
   samples.set(m.text,bubble);
   meter.append(bubble);
  }
  document.body.append(meter);
  measuredText=new Map();
  for(const [text,bubble] of samples){
   const box=bubble.getBoundingClientRect();
   measuredText.set(text,{w:Math.ceil(box.width),h:Math.ceil(box.height)});
  }
  meter.remove();
 }
 function measure(){
  stageW=stage.clientWidth;stageH=stage.clientHeight;const maxW=Math.max(130,Math.min(380,Math.floor(stageW*.69)));
  if(layoutVersion===nodes&&layoutWidth===maxW)return;
  layoutVersion=nodes;layoutWidth=maxW;
  measureTextBatch(maxW);
  nodes.forEach(n=>{let y=34;n.msgs.forEach(({m,...rest},j)=>{const o=n.msgs[j];if(m.timeBreak)y+=30;if(m.reaction)y+=12;let size=m.type==='photo'&&['sticker','animated-sticker'].includes(assets[m.text]?.format)?{w:Math.min(148,maxW),h:Math.round(Math.min(148,maxW)/(assets[m.text].ratio||1))}:m.type==='photo'?{w:Math.min(276,maxW),h:Math.min(390,Math.round(Math.min(276,maxW)/(assets[m.text]?.ratio||1.5)))}:m.type==='voice'?{w:Math.min(240,maxW),h:44}:m.type==='file'?{w:Math.min(260,maxW),h:62}:m.type==='link'?{w:Math.min(284,maxW),h:({music:100,video:232,location:210,web:132}[m.media?.kind]||100)}:measuredText.get(m.text);o.w=size.w;o.h=size.h;o.y=y;const same=j< n.msgs.length-1&&n.msgs[j+1].m.mine===m.mine&&!n.msgs[j+1].m.timeBreak;y+=size.h+(same?4:9);o.full.style.width=size.w+'px';o.full.style.height=size.h+'px';if(m.type==='photo'){o.full.querySelector('.photo-bubble').style.width=size.w+'px';o.full.querySelector('.photo-bubble').style.height=size.h+'px'}if(m.type==='voice')o.full.firstElementChild.style.minWidth='0';});n.height=y+36;});
 }
 function calc(){
  const openness=smooth(.07,1,zoom),base=Math.max(4,(stageH-52)/Math.max(currentList.length,1));let y=24;metrics=[];
  const span=Math.max(1,(nodes.at(-1).day-nodes[0].day)/86400000);
  nodes.forEach((n,i)=>{metrics.push(y);const dateGap=i?Math.min(24,Math.log1p((n.day-nodes[i-1].day)/86400000)*3):0;const next=nodes[i+1],days=next?Math.max(1,(next.day-n.day)/86400000):16;const temporal=base*.48+(stageH-52)*.52*days/span;const condensed=temporal+zoom*26+dateGap*smooth(0,.28,zoom);y+=mix(condensed,n.height,openness)});metrics.push(y);totalHeight=y+12;
 }
 function at(index){const a=clamp(Math.floor(index),0,metrics.length-1),b=Math.min(metrics.length-1,a+1);return mix(metrics[a]||0,metrics[b]||0,index-a)}
 function inverse(y){if(y<metrics[0])return 0;for(let i=1;i<metrics.length;i++)if(y<metrics[i])return i-1+(y-metrics[i-1])/(metrics[i]-metrics[i-1]);return metrics.length-1}
 function viewOffset(){if(totalHeight<=stageH)return 0;const end=Math.max(0,totalHeight-stageH);return clamp(at(focus)-stageH*.45,0,end)}
 function matching(e){return !trace||e.messages.some(m=>m.text.toLowerCase().includes(trace.toLowerCase()))}
 function render(){
  if(!nodes.length){updateBrowseControls();return}calc();const offset=viewOffset(),read=smooth(.57,.68,zoom),spread=smooth(0,.68,zoom),margin=stageW>700?Math.min(74,stageW*.09):stageW<360?20:30;
  const center=stageW/2,full=smooth(.25,1,zoom),dateOpacity=zoom<.16?1:smooth(.18,.35,zoom);
  nodes.forEach((n,i)=>{
   const y=metrics[i]-offset,visible=y>-n.height-50&&y<stageH+80;n.el.style.visibility=visible?'visible':'hidden';if(!visible)return;n.el.style.transform=`translate3d(0,${y}px,0)`;n.el.style.height=Math.max(7,(metrics[i+1]||totalHeight)-metrics[i])+'px';
   const isYear=i===0||n.e.date.slice(0,4)!==nodes[i-1].e.date.slice(0,4);let label=zoom<.16?(isYear?n.e.date.slice(0,4):''):zoom<.65?dateLabel(n.e,{month:'short',day:'numeric'}):(i>0&&n.e.date===nodes[i-1].e.date?'':dateLabel(n.e)+'  ')+n.e.time;
   n.label.textContent=label;n.label.style.textAlign=zoom<.65?'left':'center';n.label.style.left=zoom<.65?'18px':'0';n.label.style.opacity=zoom<.16?1:dateOpacity;n.label.style.fontSize=zoom<.16?'13px':'11px';n.label.style.fontWeight=zoom<.16?'650':'550';
   n.hold.style.display=archive&&zoom>.65?'inline-flex':'none';n.delivery.style.display=i===nodes.length-1&&n.msgs.at(-1).m.mine&&zoom>.85?'block':'none';n.delivery.style.right=margin+'px';n.delivery.style.top=(n.msgs.at(-1).y+n.msgs.at(-1).h+5)+'px';
   const context=n.el.querySelector('.show-context');if(context)context.style.display=zoom>.7?'block':'none';const match=matching(n.e);
   n.msgs.forEach((o,j)=>{
    const {m,el,w,h}=o;const compactW=m.type==='photo'?24:Math.min(66,8+m.text.length*.6),compactH=m.type==='photo'?15:3.5;
    const side=m.mine?1:-1,smallX=center+side*(15+j*9)-(m.mine?0:compactW),bigX=m.mine?stageW-margin-w:margin;
    const x=mix(smallX,bigX,spread),localY=mix((j%3)*1.3+(m.mine?0:1),o.y,full),visualW=mix(compactW,w,full),visualH=mix(compactH,h,full);
    el.style.transform=`translate3d(${x}px,${localY}px,0)`;el.style.width=visualW+'px';el.style.height=visualH+'px';el.style.opacity=trace&&!match?String(mix(.32,.62,read)):'1';
    o.compact.style.opacity=1-smooth(.47,.6,zoom);o.compact.style.width=visualW+'px';o.compact.style.height=Math.max(compactH,visualH*(1-read))+'px';o.full.style.opacity=read;
    o.full.style.transform=`scale(${visualW/w})`;o.full.style.pointerEvents=read>.86?'auto':'none';
    el.querySelectorAll('button,a').forEach(b=>b.tabIndex=read>.86?0:-1);
   });
  });
  const active=clamp(Math.round(inverse(offset+stageH*.45)),0,nodes.length-1),first=clamp(Math.ceil(inverse(offset)),0,nodes.length-1),last=clamp(Math.floor(inverse(offset+stageH)),0,nodes.length-1);
  const e1=nodes[first].e,e2=nodes[last].e;$('range-title').textContent=zoom<.14?(currentList[0].date.slice(0,4)===currentList.at(-1).date.slice(0,4)?currentList[0].date.slice(0,4):currentList[0].date.slice(0,4)+'–'+currentList.at(-1).date.slice(0,4)):zoom<.56?(e1.date.slice(0,4)===e2.date.slice(0,4)?e1.date.slice(0,4):e1.date.slice(0,4)+'–'+e2.date.slice(0,4)):dateLabel(nodes[active].e,{month:'long',year:'numeric'});
  $('range-detail').textContent=zoom<.14?'':dateLabel(e1,{month:'short',day:'numeric'})+' – '+dateLabel(e2,{month:'short',day:'numeric'});
  $('scale').value=Math.round(zoom*100);$('scale-label').textContent=Math.round(zoom*100)+'%';
  updateRail(offset,active);updateBrowseControls(active);
  // Small screens keep the same data and reading order, rather than shrinking a desktop canvas.
 }
 function buildRail(){
  const years=[...new Set(currentList.map(e=>e.date.slice(0,4)))];$('year-rail').innerHTML=years.map(y=>`<button class="year" data-year="${y}" aria-label="Go to ${y}">${y}</button>`).join('')+'<div class="rail-indicator"></div>';
  $('year-rail').querySelectorAll('button').forEach(b=>b.onclick=()=>{const i=currentList.findIndex(e=>e.date.startsWith(b.dataset.year));go(Math.max(.37,zoom),i)});
 }
 function updateRail(offset,active){
  const h=$('year-rail').clientHeight,years=[...$('year-rail').querySelectorAll('.year')];years.forEach((b,j)=>{b.style.top=28+(h-56)*(j/Math.max(1,years.length-1))+'px';b.classList.toggle('active',nodes[active].e.date.startsWith(b.dataset.year))});
  const ind=$('year-rail').querySelector('.rail-indicator');if(ind){ind.style.top=24+(h-48)*(offset/Math.max(1,totalHeight))+'px';ind.style.height=clamp((h-48)*stageH/Math.max(1,totalHeight),8,h-48)+'px'}
 }
 function tick(t){
  const dt=Math.min(.032,(t-lastFrame)/1000||.016);lastFrame=t;
  if(!animating)return;
  const k=180,d=27;zoomVelocity+=(k*(targetZoom-zoom)-d*zoomVelocity)*dt;zoom+=zoomVelocity*dt;focusVelocity+=(k*(targetFocus-focus)-d*focusVelocity)*dt;focus+=focusVelocity*dt;
  zoom=clamp(zoom,0,1);focus=clamp(focus,0,nodes.length);render();
  if(Math.abs(targetZoom-zoom)<.0003&&Math.abs(zoomVelocity)<.004&&Math.abs(targetFocus-focus)<.004&&Math.abs(focusVelocity)<.015){zoom=targetZoom;focus=targetFocus;animating=false;render()}else raf=requestAnimationFrame(tick);
 }
 function stop(){animating=false;cancelAnimationFrame(raf);zoomVelocity=0;focusVelocity=0;velocity=0}
 function go(z=zoom,f=focus,instant=false){targetZoom=clamp(z,0,1);targetFocus=clamp(f,0,nodes.length);if(reduced||instant){stop();zoom=targetZoom;focus=targetFocus;render();return}if(!animating){animating=true;lastFrame=performance.now();raf=requestAnimationFrame(tick)}}
 function setArchive(on=true){
  
  closeDetails();closeMenu();archive=on;$('app').classList.toggle('archive',on);$('history-button').classList.toggle('selected',on);$('history-button').setAttribute('aria-pressed',String(on));$('archive-toolbar').setAttribute('aria-hidden',String(!on));$('archive-bottom').setAttribute('aria-hidden',String(!on));
  if(on){clearContextReturn();setBrowsing(true);announce('Browse history at your current position and scale.')}else{closeHistoryStudy();photoMode=false;$('app').classList.remove('photo-mode');clearTrace();$('held-panel').hidden=true;held=null;go(1,focus);announce('Conversation')}
  setTimeout(()=>{measure();render()},290);
 }

 function appear(el){if(reduced)return;const matrix=getComputedStyle(el).transform,base=matrix==='none'?'':matrix;el.animate([{opacity:0,transform:base+' translateY(4px) scale(.98)'},{opacity:1,transform:base+' translateY(0) scale(1)'}],{duration:190,easing:'cubic-bezier(.22,1,.36,1)'})}
 function closeMenu(){$('context-menu').hidden=true}
 function menuFor(i,m,x,y){
  closeMenu();const menu=$('context-menu');menu.innerHTML=`${m.type==='text'?`<button data-action="follow">${svg('search')}Follow a word…</button>`:''}<button data-action="hold">${svg('pin')}Keep alongside</button><button data-action="locate">${svg('history')}Show in conversation</button>${m.type==='voice'?`<button data-action="transcript">${svg('audio')}Show transcript</button>`:''}`;menu.hidden=false;menu.style.left=clamp(x,8,innerWidth-230)+'px';menu.style.top=clamp(y,8,innerHeight-menu.offsetHeight-10)+'px';appear(menu);
  menu.querySelectorAll('button').forEach(b=>b.onclick=()=>{closeMenu();if(b.dataset.action==='hold')holdEpisode(i);if(b.dataset.action==='locate')locate(i);if(b.dataset.action==='follow'){menu.innerHTML='<form id="follow-form"><label>Follow an expression<input id="follow-input" aria-label="Expression to follow" placeholder="Word, phrase, or emoji"></label><button type="submit">Follow</button></form>';menu.hidden=false;const input=menu.querySelector('input');input.value=window.getSelection()?.toString().trim()||'';input.focus();menu.querySelector('form').onsubmit=ev=>{ev.preventDefault();const term=input.value.trim();if(term){closeMenu();follow(term,i)}}}if(b.dataset.action==='transcript'){menu.innerHTML=`<p style="padding:4px 9px;font-size:13px;line-height:1.5">${esc(m.text)}</p>`;menu.hidden=false}});
 }
 function holdEpisode(i){
  if(!archive)setArchive(true);held=i;const e=currentList[i];$('held-date').textContent=dateLabel(e,{weekday:'short',month:'short',day:'numeric',year:'numeric'});$('held-time').textContent=e.time;$('held-messages').innerHTML=e.messages.map(m=>`<div class="held-message ${m.mine?'mine':''}">${content(m,true)}</div>`).join('');$('held-panel').hidden=false;appear($('held-panel'));$('held-locate').onclick=()=>locate(i);measure();render();announce('Exchange held alongside');
 }
 function releaseHeld(){held=null;$('held-panel').hidden=true;measure();render()}
 function locate(i){if(archive)setArchive(false);go(1,i);if(held!==null)releaseHeld()}
 function follow(term,i){
  if(!term.trim())return;if(!archive)setArchive(true);trace=term;const hits=currentList.map((e,j)=>matching(e)?j:-1).filter(j=>j>=0);$('trace-term').textContent=term;$('trace-count').textContent=hits.length+' exchanges';$('trace-glyph').textContent=/[☕😭😂]/.test(term)?term:'“';$('trace-bar').hidden=false;
  nodes.forEach(n=>n.msgs.forEach(o=>{if(o.m.type==='text')o.el.querySelector('.bubble-text').innerHTML=wordMarkup(o.m.text)}));
  hit=Math.max(0,hits.indexOf(i));searchHits=hits;go(0,i);measure();render();announce(`Following ${term}. ${hits.length} exchanges.`);
 }
 function clearTrace(){trace=null;$('trace-bar').hidden=true;nodes.forEach(n=>n.msgs.forEach(o=>o.el.querySelectorAll('.word').forEach(w=>w.classList.remove('traced'))));render()}
 function moveHit(direction){if(!searchHits.length)return;hit=(hit+direction+searchHits.length)%searchHits.length;go(trace ? .87 : 1,searchHits[hit]);if(trace)$('trace-count').textContent=(hit+1)+' of '+searchHits.length+' exchanges';else $('search-count').textContent=(hit+1)+' of '+searchHits.length}
 function performSearch(){const term=$('message-search').value.trim().toLowerCase();nodes.forEach(n=>n.msgs.forEach(o=>o.el.classList.remove('found')));searchHits=[];hit=0;if(term){nodes.forEach((n,i)=>{let found=false;n.msgs.forEach(o=>{if([o.m.text,o.m.media?.title,o.m.media?.subtitle,o.m.media?.provider].filter(Boolean).join(' ').toLowerCase().includes(term)){o.el.classList.add('found');found=true}});if(found)searchHits.push(i)})} $('search-count').textContent=term?(searchHits.length?'1 of '+searchHits.length:'No results'):'';if(searchHits.length)go(1,searchHits[0]);}
 function toggleSearch(){closeDetails();const bar=$('search-bar');bar.hidden=!bar.hidden;if(!bar.hidden){$('message-search').focus()}else{nodes.forEach(n=>n.msgs.forEach(o=>o.el.classList.remove('found')))}measure();render()}

 const mediumOptions=[['all','All messages','☰'],['text','Text','≡'],['photos','Photos','▧'],['memes','Memes','☺'],['music','Music','♫'],['videos','Videos','▷'],['links','Links','↗'],['locations','Locations','⌖']];
 const mediumMatches=(m,key)=>key==='all'||(key==='text'&&m.type==='text')||(key==='photos'&&m.type==='photo'&&assets[m.text]?.kind!=='meme')||(key==='memes'&&m.type==='photo'&&assets[m.text]?.kind==='meme')||(key==='music'&&m.media?.kind==='music')||(key==='videos'&&m.media?.kind==='video')||(key==='links'&&m.media?.kind==='web')||(key==='locations'&&m.media?.kind==='location');
 function closeBrowsePopovers(){for(const name of ['date','media']){$(name+'-popover').hidden=true;$(name+'-control').setAttribute('aria-expanded','false')}}
 function updateBrowseControls(index=browseIndex){
  browseIndex=clamp(index,0,Math.max(0,currentList.length-1));let e=currentList[browseIndex];if(libraryOpen&&libraryDate)e={date:libraryDate};$('date-control').disabled=!e;
  $('browse-date').textContent=e?dateLabel(e,{month:'short',day:'numeric',year:'numeric'}):'No dates';
  $('browse-media').textContent=historyStudy ? studyLabels[historyStudy] : mediumOptions.find(x=>x[0]===medium)[1];$('media-control').classList.toggle('filter-active',medium!=='all'||!!historyStudy);syncRhythmVisibility();if(rhythmMode)paintRhythmCursor();syncZoomControl();
 }

 function renderMediaMenu(){
  $('media-popover').innerHTML=mediumOptions.map(([key,label,icon])=>{const count=fullList.reduce((n,e)=>n+e.messages.filter(m=>mediumMatches(m,key)).length,0);return `<button role="menuitemradio" aria-checked="${medium===key}" data-medium="${key}"><span class="media-menu-icon">${icon}</span><span>${label}</span><small>${count}</small><span class="media-check">${medium===key?'✓':''}</span></button>`}).join('');
  $('media-popover').insertAdjacentHTML('beforeend', '<div role="presentation" class="history-study-options"><button role="menuitem" data-study="turns"><span class="media-menu-icon">⇆</span><span>How you took turns</span></button></div>');
  $('media-popover').querySelectorAll('[data-study]').forEach(b=>b.onclick=()=>openHistoryStudy(b.dataset.study));
  $('media-popover').querySelectorAll('[data-medium]').forEach(b=>b.onclick=()=>{applyMedium(b.dataset.medium);$('media-control').focus()});
 }
 function calendarPeriods(){return [...new Set(navigationRows().map(e=>e.date.slice(0,7)))].sort()}
 function renderCalendar(){
  const periods=calendarPeriods();if(!periods.length){$('calendar-days').innerHTML='<p class="calendar-empty">No dates available</p>';$('calendar-month').innerHTML='';$('calendar-year').innerHTML='';$('calendar-note').textContent='';return}
  let period=calendarYear+'-'+String(calendarMonth+1).padStart(2,'0');if(!periods.includes(period)){period=periods.find(x=>x.startsWith(String(calendarYear)))||periods.at(-1);calendarYear=+period.slice(0,4);calendarMonth=+period.slice(5)-1}
  const years=[...new Set(periods.map(x=>x.slice(0,4)))].reverse(),months=periods.filter(x=>x.startsWith(String(calendarYear))).map(x=>+x.slice(5)-1);
  $('calendar-year').innerHTML=years.map(y=>`<option value="${y}" ${+y===calendarYear?'selected':''}>${y}</option>`).join('');
  $('calendar-month').innerHTML=months.map(m=>`<option value="${m}" ${m===calendarMonth?'selected':''}>${new Date(2000,m,1).toLocaleDateString('en-US',{month:'long'})}</option>`).join('');
  const days=new Date(calendarYear,calendarMonth+1,0).getDate(),start=new Date(calendarYear,calendarMonth,1).getDay(),available=new Set(navigationRows().map(e=>e.date)),selected=libraryOpen?libraryDate:currentList[browseIndex]?.date;
  $('calendar-days').innerHTML=Array.from({length:start},()=>'<span></span>').join('')+Array.from({length:days},(_,i)=>{const day=i+1,date=period+'-'+String(day).padStart(2,'0'),enabled=available.has(date);return `<button ${enabled?'':'disabled'} class="${date===selected?'selected':''}" data-date="${date}" aria-label="${new Date(date+'T12:00:00').toLocaleDateString('en-US',{dateStyle:'long'})}" ${date===selected?'aria-current="date"':''}>${day}${enabled?'<i></i>':''}</button>`}).join('');
  const pi=periods.indexOf(period);$('calendar-prev').disabled=pi===0;$('calendar-next').disabled=pi===periods.length-1;
  $('calendar-note').textContent='Available dates';
  $('calendar-days').querySelectorAll('button:not(:disabled)').forEach(b=>b.onclick=()=>{travelToDate(b.dataset.date);closeBrowsePopovers();$('date-control').focus()});
 }
 $('date-control').onclick=()=>{const open=$('date-popover').hidden;closeBrowsePopovers();if(!open)return;const e=(libraryOpen&&libraryDate?{date:libraryDate}:currentList[browseIndex])||fullList.at(-1);if(e){calendarYear=+e.date.slice(0,4);calendarMonth=+e.date.slice(5,7)-1}setTimeView(false);$('date-popover').hidden=false;$('date-control').setAttribute('aria-expanded','true');appear($('date-popover'));$('calendar-month').focus()};
 $('media-control').onclick=()=>{const open=$('media-popover').hidden;closeBrowsePopovers();if(!open)return;renderMediaMenu();$('media-popover').hidden=false;$('media-control').setAttribute('aria-expanded','true');appear($('media-popover'));$('media-popover').querySelector('[aria-checked="true"]').focus()};
 $('calendar-year').onchange=e=>{calendarYear=+e.target.value;renderCalendar()};$('calendar-month').onchange=e=>{calendarMonth=+e.target.value;renderCalendar()};
 for(const direction of [-1,1])$('calendar-'+(direction<0?'prev':'next')).onclick=()=>{const periods=calendarPeriods(),p=calendarYear+'-'+String(calendarMonth+1).padStart(2,'0'),next=periods[periods.indexOf(p)+direction];if(next){calendarYear=+next.slice(0,4);calendarMonth=+next.slice(5)-1;renderCalendar()}};
 $('calendar-latest').onclick=()=>{closeBrowsePopovers();if(libraryOpen&&libraryItems.length)travelToDate(libraryItems.at(-1).e.date);else go(zoom,currentList.length)};
 document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.browse-popover,.browse-floating'))closeBrowsePopovers()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!$('date-popover').hidden||!$('media-popover').hidden)){e.preventDefault();e.stopImmediatePropagation();const target=!$('date-popover').hidden?'date':'media';closeBrowsePopovers();$(target+'-control').focus()}if(e.target.closest?.('#media-popover')&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const items=[...$('media-popover').querySelectorAll('button')],i=items.indexOf(document.activeElement);items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}},true);
 canvas.addEventListener('click',e=>{const b=e.target.closest?.('[data-show-context]');if(b){applyMedium('all',b.dataset.showContext);go(1,focus)}});
 function playVoice(button){
  const id=button.dataset.message;const m=currentList.flatMap(e=>e.messages).find(m=>m.id===id);if(!m)return;
  const was=activeAudio===id;stopAudio();if(was)return;activeAudio=id;button.innerHTML=svg('pause');button.setAttribute('aria-label','Pause audio message');
  if(m.simulated){if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(m.text);u.rate=.97;const voices=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'));const name=m.mine?'Samantha':'Daniel';u.voice=voices.find(v=>v.name===name)||voices[0]||null;u.onend=stopAudio;u.onerror=()=>{stopAudio();announce('Simulated audio unavailable')};speechSynthesis.speak(u);}else{stopAudio();announce('Simulated audio unavailable')};return;}
  const audio=new Audio(window.CHAT_AUDIO?.[id]||'assets/'+id+'.wav');window.currentAudio=audio;
  audio.onended=stopAudio;audio.onerror=()=>{if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(m.text);u.rate=.97;u.onend=stopAudio;speechSynthesis.speak(u)}else{stopAudio();announce(m.text)}};audio.play().catch(()=>{audio.onerror()});
 }
 function stopAudio(){window.currentAudio?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();document.querySelectorAll('.voice-play').forEach(b=>{b.innerHTML=svg('play');b.setAttribute('aria-label','Play simulated audio message')});activeAudio=null}
 function openPlaylist(){const el=$('details');el.innerHTML='<button class="icon-button details-close" aria-label="Close playlist">'+svg('close')+'</button><div class="link-art" style="border-radius:12px;margin-bottom:15px">♫</div><h2>For the microscopic kitchen</h2><p>Mark’s playlist</p><ol class="track-list"><li>Sunday Morning <small>The Velvet Underground</small></li><li>Dream a Little Dream of Me <small>Ella Fitzgerald & Louis Armstrong</small></li><li>This Must Be the Place <small>Talking Heads</small></li><li>Lovely Day <small>Bill Withers</small></li></ol>';el.hidden=false;el.querySelector('button').onclick=closeDetails;appear(el)}
 let previewTimer=0;
 function dismissPreview(){clearTimeout(previewTimer);$('exchange-preview').hidden=true}
 stage.addEventListener('pointermove',ev=>{if(!archive||zoom>.55||ev.buttons){dismissPreview();return}const ep=ev.target.closest?.('[data-episode]');if(!ep){dismissPreview();return}const i=+ep.dataset.episode;if($('exchange-preview').dataset.episode===String(i)&&!$('exchange-preview').hidden)return;clearTimeout(previewTimer);const x=ev.clientX,y=ev.clientY;previewTimer=setTimeout(()=>{const e=currentList[i],p=$('exchange-preview');p.dataset.episode=i;p.innerHTML='<header>'+dateLabel(e)+'</header><div>'+e.messages.slice(0,4).map(m=>'<div class="held-message '+(m.mine?'mine':'')+'">'+content(m,true)+'</div>').join('')+'</div><button class="preview-open">Open exchange '+svg('chevron')+'</button>';p.hidden=false;p.style.left=clamp(x+26,12,innerWidth-292)+'px';p.style.top=clamp(y-100,84,innerHeight-p.offsetHeight-20)+'px';p.querySelector('.preview-open').onclick=()=>{dismissPreview();go(.98,i)};},420)});
 stage.addEventListener('pointerleave',ev=>{if(!ev.relatedTarget?.closest?.('#exchange-preview'))dismissPreview()});$('exchange-preview').addEventListener('pointerleave',dismissPreview);stage.addEventListener('pointerdown',dismissPreview);stage.addEventListener('wheel',dismissPreview);
 // Direct manipulation: pointer tracking, pinch scale, and velocity carried into deceleration.
 const pointers=new Map();let downX=0,downY=0,lastY=0,lastT=0,moved=false,pinchDistance=0,pinchZoom=0,downEpisode=-1,downMessage=null;
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.target.closest?.('button,a'))return;if(e.pointerType==='mouse'&&zoom>.85&&e.target.closest?.('.bubble-text'))return;closeBrowsePopovers();stop();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);downX=e.clientX;downY=lastY=e.clientY;lastT=performance.now();moved=false;downEpisode=+(e.target.closest?.('[data-episode]')?.dataset.episode??-1);downMessage=e.target.closest?.('[data-message]')?.dataset.message||null;
  if(pointers.size===2&&browsing){const a=[...pointers.values()];pinchDistance=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);pinchZoom=zoom;moved=true}stage.classList.add('dragging');
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const now=performance.now();
  if(pointers.size===2&&browsing){const a=[...pointers.values()],d=Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);zoom=clamp(pinchZoom+Math.log(d/Math.max(1,pinchDistance))*.65,0,1);targetZoom=zoom;render();return}
  const dy=e.clientY-lastY;if(Math.hypot(e.clientX-downX,e.clientY-downY)>5)moved=true;if(moved){calc();const next=clamp(viewOffset()-dy,0,Math.max(0,totalHeight-stageH));focus=targetFocus=inverse(next+stageH*.45);velocity=-(dy/Math.max(8,now-lastT))*1000;render()}lastY=e.clientY;lastT=now;
 });
 function releasePointer(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);stage.classList.remove('dragging');if(!pointers.size&&moved&&Math.abs(velocity)>70){const projected=clamp(viewOffset()+velocity*.18,0,Math.max(0,totalHeight-stageH));go(zoom,inverse(projected+stageH*.45))}else if(!moved&&zoom<.85&&downEpisode>=0){go(.97,downEpisode)}else if(!moved){const message=downMessage;if(message&&downEpisode>=0){const i=downEpisode,m=currentList[i].messages.find(m=>m.id===message);if(!m)return;if(m.type==='photo')openPhoto(m,currentList[i]);if(m.type==='file')openPhoto({src:'assets/table-measurements.svg'},currentList[i]);if(m.type==='link')openPlaylist();}}}
 stage.addEventListener('pointerup',releasePointer);stage.addEventListener('pointercancel',()=>{pointers.clear();stage.classList.remove('dragging');stop()});
 stage.addEventListener('wheel',e=>{e.preventDefault();stop();if((e.ctrlKey||e.metaKey)&&browsing){const rect=stage.getBoundingClientRect(),py=e.clientY-rect.top;calc();const under=inverse(viewOffset()+py);zoom=targetZoom=clamp(zoom-e.deltaY*.006,0,1);calc();focus=targetFocus=inverse(clamp(at(under)-py,0,Math.max(0,totalHeight-stageH))+stageH*.45)}else{calc();const delta=e.deltaMode===1?e.deltaY*20:e.deltaY;const offset=clamp(viewOffset()+delta,0,Math.max(0,totalHeight-stageH));focus=targetFocus=inverse(offset+stageH*.45)}render()},{passive:false});

 stage.addEventListener('dblclick',e=>{if(e.target.closest?.('button,a')||!browsing)return;go(zoom>.8?.18:.97,+(e.target.closest?.('[data-episode]')?.dataset.episode??focus))});
 stage.addEventListener('click',e=>{const term=e.target.closest?.('[data-term]');if(term){follow(term.dataset.term,+term.closest('[data-episode]').dataset.episode);return}const voice=e.target.closest?.('.voice-play');if(voice)playVoice(voice)});
 $('held-messages').addEventListener('click',e=>{const voice=e.target.closest?.('.voice-play');if(voice)playVoice(voice)});
 $('sidebar').addEventListener('click',e=>{const b=e.target.closest?.('[data-contact]');if(b)selectPerson(b.dataset.contact)});
 $('contact-search').oninput=e=>renderSidebar(e.target.value);$('mobile-back').onclick=()=>$('app').classList.add('show-sidebar');
 $('history-button').onclick=()=>{if(browsing){if(archive)setArchive(false);setBrowsing(false)}else setArchive(true)};$('archive-done').onclick=()=>{setArchive(false);setBrowsing(false)};$('contact-button').onclick=openDetails;$('details-button').onclick=openDetails;$('search-button').onclick=toggleSearch;$('search-done').onclick=toggleSearch;
 $('message-search').oninput=performSearch;$('message-search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();moveHit(e.shiftKey?-1:1)}};$('search-prev').onclick=()=>moveHit(-1);$('search-next').onclick=()=>moveHit(1);
 $('scale').oninput=e=>setViewZoom(+e.target.value/100);$('zoom-out').onclick=()=>setViewZoom((isAlbumView()?albumZoom:zoom)-.15);$('zoom-in').onclick=()=>setViewZoom((isAlbumView()?albumZoom:zoom)+.15);$('jump-latest').onclick=()=>{if(libraryOpen&&libraryItems.length)travelToDate(libraryItems.at(-1).e.date);else go(zoom,currentList.length)};
 $('trace-close').onclick=()=>{clearTrace();measure();render()};$('trace-prev').onclick=()=>moveHit(-1);$('trace-next').onclick=()=>moveHit(1);$('release-held').onclick=releaseHeld;
 $('photos-button').onclick=()=>{photoMode=!photoMode;$('app').classList.toggle('photo-mode',photoMode);$('photos-button').setAttribute('aria-pressed',String(photoMode));render()};
 $('close-lightbox').onclick=()=>{$('lightbox').hidden=true;stage.focus()};$('lightbox').onclick=e=>{if(e.target===$('lightbox'))$('close-lightbox').click()};
 $('message-input').oninput=e=>{$('send-button').disabled=!e.target.value.trim()};
 $('composer').onsubmit=e=>{e.preventDefault();const text=$('message-input').value.trim();if(!text)return;const item=currentList.at(-1);item.messages.push({id:'local-'+Date.now(),mine:true,type:'text',text});$('message-input').value='';$('send-button').disabled=true;people.find(p=>p.id===person).preview=text;build();focus=targetFocus=currentList.length;zoom=targetZoom=1;render();renderSidebar();const last=nodes.at(-1).msgs.at(-1).el;if(!reduced)last.animate([{opacity:0,transform:last.style.transform+' scale(.9)'},{opacity:1,transform:last.style.transform+' scale(1)'}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});announce('Message sent locally')};
 $('add-button').onclick=()=>$('file-input').click();$('file-input').onchange=e=>{const file=e.target.files[0];if(!file)return;const src=URL.createObjectURL(file);currentList.at(-1).messages.push({id:'local-photo-'+Date.now(),mine:true,type:'photo',text:'local',src});build();focus=targetFocus=currentList.length;render()};
 $('new-chat').onclick=()=>{$('contact-search').focus();$('contact-search').placeholder='Name';$('app').classList.add('show-sidebar')};
 document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('#context-menu'))closeMenu();if(!e.target.closest?.('#details,#details-button,#contact-button,#lightbox,#context-menu'))closeDetails()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('lightbox').hidden){$('close-lightbox').click();return}if(!$('context-menu').hidden){closeMenu();return}if(!$('details').hidden){closeDetails();return}if(!$('search-bar').hidden){toggleSearch();return}if(browseReturn){returnFromContext();return}if(historyStudy==='repeats'){backFromShared();return}if(held!==null){releaseHeld();return}if(trace){clearTrace();return}if(archive||browsing){if(archive)setArchive(false);setBrowsing(false);$('history-button').focus();return}$('app').classList.remove('show-sidebar')}
  if((e.metaKey||e.ctrlKey)&&e.key==='k'){e.preventDefault();$('contact-search').focus();$('app').classList.add('show-sidebar')}
  if((e.metaKey||e.ctrlKey)&&e.key==='f'){e.preventDefault();if($('search-bar').hidden)toggleSearch();else $('message-search').focus()}
  if(e.target.matches?.('input'))return;if(browsing&&['+','=','-'].includes(e.key)){e.preventDefault();setViewZoom((isAlbumView()?albumZoom:zoom)+(e.key==='-'?-.15:.15))}
  if(e.target===stage&&['ArrowDown','ArrowUp','PageDown','PageUp','Home','End'].includes(e.key)){e.preventDefault();stop();if(e.key==='Home')focus=0;else if(e.key==='End')focus=nodes.length;else{calc();const d=(e.key.includes('Down')?1:-1)*(e.key.startsWith('Page')?stageH*.8:60);focus=inverse(clamp(viewOffset()+d,0,Math.max(0,totalHeight-stageH))+stageH*.45)}targetFocus=focus;render()}
 });
 // Recall keeps the conversation as the default surface and opens only by explicit request.
 function setBrowsing(on,restore=true){
  stop();closeDetails();closeBrowsePopovers();closeMenu();
  if(on){if(!browsing)chatOrigin={person,focus,zoom};browsing=true;$('app').classList.add('browsing');}
  else{closeHistoryStudy();browsing=false;libraryOpen=false;libraryDate=null;medium='all';$('app').classList.remove('browsing','library-open','filtered','album-view');rhythmManual=false;rhythmDismissed=false;albumZoom=1;albumYearMode=false;$('media-library').hidden=true;stage.removeAttribute('aria-hidden');if(currentList!==fullList){currentList=fullList;build()}zoom=targetZoom=1;if(restore&&chatOrigin?.person===person)focus=targetFocus=chatOrigin.focus;render();}
  measure();render();
 }
 $('browse-exit').onclick=()=>{if(archive)setArchive(false);setBrowsing(false);$('history-button').focus()};
 function closeDetails(){$('details').hidden=true;$('app').classList.remove('details-open')}
 function openDetails(){
  if(!$('details').hidden){closeDetails();return}
  closeBrowsePopovers();const p=people.find(x=>x.id===person),photos=fullList.flatMap(e=>e.messages.filter(m=>m.type==='photo'&&assets[m.text]?.kind!=='meme').map(m=>({m,e})));
  $('details').innerHTML=`<header class="inspector-header"><span>Details</span><button class="icon-button details-close" aria-label="Close details">${svg('close')}</button></header><div class="inspector-body"><span class="avatar inspector-avatar" data-person="${p.id}">${p.initials}</span><h2>${esc(p.name)}</h2><div class="inspector-group"><button class="inspector-row" id="enter-history">${svg('history')}<span>Browse History</span>${svg('chevron')}</button><button class="inspector-row" id="detail-search">${svg('search')}<span>Search Conversation</span>${svg('chevron')}</button></div><h3>Shared with You</h3><div class="inspector-media-list">${[['photos','Photos'],['music','Music'],['videos','Videos'],['links','Links'],['locations','Locations']].map(([key,label])=>{const count=fullList.reduce((n,e)=>n+e.messages.filter(m=>mediumMatches(m,key)).length,0);return `<button class="inspector-row" data-open-library="${key}"><span class="inspector-category-icon">${{photos:'▧',music:'♫',videos:'▷',links:'↗',locations:'⌖'}[key]}</span><span>${label}</span><small>${count}</small>${svg('chevron')}</button>`}).join('')}</div>${photos.length?`<div class="inspector-photos">${photos.slice(-6).reverse().map(({m,e})=>`<button data-inspector-photo="${m.id}" aria-label="Open shared photo"><img src="${assets[m.text].src}" alt="${esc(assets[m.text].alt)}"></button>`).join('')}</div>`:''}</div>`;
  $('details').hidden=false;$('app').classList.add('details-open');
  if(!reduced)$('details').animate([{transform:'translateX(35px)',opacity:0},{transform:'translateX(0)',opacity:1}],{duration:240,easing:'cubic-bezier(.22,1,.36,1)'});
  $('details').querySelector('.details-close').onclick=()=>{closeDetails();$('contact-button').focus()};
  $('enter-history').onclick=()=>setBrowsing(true);$('detail-search').onclick=()=>{closeDetails();if($('search-bar').hidden)toggleSearch()};
  $('details').querySelectorAll('[data-open-library]').forEach(b=>b.onclick=()=>{const key=b.dataset.openLibrary;setBrowsing(true);applyMedium(key)});
  $('details').querySelectorAll('[data-inspector-photo]').forEach(b=>b.onclick=()=>{const pair=photos.find(x=>x.m.id===b.dataset.inspectorPhoto);openPhoto(pair.m,pair.e)});
 }
 function navigationRows(){return libraryOpen?libraryItems.map(x=>x.e):currentList}
 function mediaPairs(key){return fullList.flatMap(e=>e.messages.filter(m=>mediumMatches(m,key)).map(m=>({m,e})))}
 function closestRecord(rows,date){const stamp=new Date(date||rows.at(-1)?.date).getTime();return rows.reduce((best,e,i)=>Math.abs(new Date(e.date).getTime()-stamp)<Math.abs(new Date(rows[best].date).getTime()-stamp)?i:best,0)}
 function applyMedium(key){
  closeHistoryStudy();
  if(!browsing)setBrowsing(true);
  const at=libraryOpen?{date:libraryDate}:currentList[clamp(Math.round(animating?targetFocus:focus),0,currentList.length-1)]||fullList.at(-1);stop();closeBrowsePopovers();closeMenu();medium=key;$('app').classList.toggle('album-view',['photos','memes'].includes(key));trace=null;held=null;searchHits=[];$('held-panel').hidden=true;$('trace-bar').hidden=true;$('search-bar').hidden=true;
  if(!['all','text'].includes(key)){
   libraryItems=mediaPairs(key);libraryOpen=true;libraryDate=libraryItems.length?libraryItems[closestRecord(libraryItems.map(x=>x.e),at?.date)].e.date:at?.date;currentList=fullList;$('app').classList.add('library-open');$('app').classList.remove('filtered');$('stage-empty').hidden=true;$('media-library').hidden=false;stage.setAttribute('aria-hidden','true');build();renderLibrary();render();if(libraryItems.length)travelToDate(libraryDate,false);
  }else{
   libraryOpen=false;libraryDate=null;$('media-library').hidden=true;stage.removeAttribute('aria-hidden');$('app').classList.remove('library-open');$('app').classList.toggle('filtered',key==='text');currentList=key==='all'?fullList:fullList.map(e=>({...e,messages:e.messages.filter(m=>m.type==='text')})).filter(e=>e.messages.length);$('stage-empty').hidden=!!currentList.length;$('stage-empty').textContent='No text in this conversation';build();focus=targetFocus=currentList.length?closestRecord(currentList,at?.date):0;render();
  }
  announce(mediumOptions.find(x=>x[0]===key)[1]);
 }
 function renderLibrary(){
  const lib=$('media-library'),label=mediumOptions.find(x=>x[0]===medium)[1];lib.className='media-library library-'+medium;
  if(!libraryItems.length){lib.innerHTML=`<div class="library-empty"><span>${mediumOptions.find(x=>x[0]===medium)[2]}</span><p>No ${label.toLowerCase()} shared yet</p></div>`;return}
  const groups=new Map();albumYearMode=isAlbumView()&&albumZoom<.55;libraryItems.forEach((pair,index)=>{const month=pair.e.date.slice(0,albumYearMode?4:7);if(!groups.has(month))groups.set(month,[]);groups.get(month).push({...pair,index})});
  lib.innerHTML=[...groups].map(([month,items])=>`<section class="library-month"><header><h2>${albumYearMode?month:new Date(month+'-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><span>${items.length}</span></header><div class="library-items">${items.map(({m,e,index})=>{
   const date=dateLabel(e,{month:'short',day:'numeric'}),sender=m.mine?'You':people.find(p=>p.id===person).name.split(' ')[0],attrs=`class="library-item" data-library-index="${index}" data-episode-id="${e.id}" tabindex="0"`;
   if(m.type==='photo')return `<button ${attrs} data-media-format="${esc(assets[m.text]?.format||'image')}" aria-label="${esc(assets[m.text]?.alt||'Photo')} · ${date}"><img src="${assets[m.text]?.src||m.src}" alt="${esc(assets[m.text]?.alt||'Photo')}" loading="lazy" draggable="false"></button>`;
   const a=m.media;
   if(a.kind==='music')return `<article ${attrs} role="group" aria-label="${esc(a.title)} · ${date}"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><img class="music-cover" src="${a.image}" alt="${esc(a.title)}"><div><strong>${esc(a.title)}</strong><span>${esc(a.subtitle)}</span><small>${sender} · ${date}</small></div><i>↗</i></a></article>`;
   if(a.kind==='video')return `<article ${attrs} role="group" aria-label="${esc(a.title)} · ${date}"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><div class="video-thumbnail"><img src="${a.image}" alt="${esc(a.title)}"><span>▶</span></div><strong>${esc(a.title)}</strong><span>${esc(a.subtitle)}</span><small>${sender} · ${date}</small></a></article>`;
   if(a.kind==='location')return `<article ${attrs} role="group" aria-label="${esc(a.title)} · ${date}"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><img class="location-preview" src="${a.image}" alt="Place preview"><div><strong>${esc(a.title)}</strong><span>${esc(a.subtitle)}</span><small>${sender} · ${date}</small></div></a></article>`;
   return `<article ${attrs} role="group" aria-label="${esc(a.title)} · ${date}"><a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer"><span class="link-globe">↗</span><div><small>${esc(a.provider)}</small><strong>${esc(a.title)}</strong><span>${sender} · ${date}</span></div><i>↗</i></a></article>`;
  }).join('')}</div></section>`).join('')+'<div class="library-end">'+libraryItems.length+' '+label.toLowerCase()+'</div>';updateAlbumColumns();
 }
 function travelToDate(date,animate=true){
  if(libraryOpen){if(!libraryItems.length)return;const pair=libraryItems[closestRecord(libraryItems.map(x=>x.e),date)];libraryDate=pair.e.date;const node=$('media-library').querySelector(`[data-episode-id="${pair.e.id}"]`);if(node){const lib=$('media-library'),top=node.getBoundingClientRect().top-lib.getBoundingClientRect().top+lib.scrollTop-50;lib.scrollTo({top:Math.max(0,top),behavior:animate&&!reduced?'smooth':'instant'})}updateBrowseControls();}
  else if(currentList.length){const i=closestRecord(currentList,date);if(animate)go(zoom,i);else{stop();focus=targetFocus=i;render()}}
 }
 $('media-library').addEventListener('scroll',()=>{if(!libraryOpen)return;const lib=$('media-library'),top=lib.getBoundingClientRect().top+54,items=[...lib.querySelectorAll('[data-library-index]')];const el=items.find(x=>x.getBoundingClientRect().bottom>top)||items.at(-1);if(el){libraryDate=libraryItems[+el.dataset.libraryIndex].e.date;updateBrowseControls()}});
 function jumpToMedia(pair){
  openOriginal(pair);
 }
 function menuForMedia(pair,x,y){
  closeMenu();
  const menu=$('context-menu');
  const key=shareKey(pair.m);
  const count=key?sharesFor(key).length-1:0;
  menu.innerHTML=`<div class="media-menu-date">${pair.m.mine?'You':esc(otherName())} · ${dateLabel(pair.e)}</div><button id="media-go-context">${svg('history')}Show in Conversation</button>${key?`<button id="media-shared-again">${svg('search')}Shared again <small>· ${count}</small></button>`:''}`;
  menu.hidden=false;
  menu.style.left=clamp(x,10,innerWidth-242)+'px';
  menu.style.top=clamp(y,10,innerHeight-menu.offsetHeight-16)+'px';
  appear(menu);
  $('media-go-context').onclick=()=>jumpToMedia(pair);
  if(key)$('media-shared-again').onclick=()=>showSharedAgain(pair,key);
  $('media-go-context').focus();
 }
 let holdTimer=0,holdPoint=null,longPressed=false;
 const lib=$('media-library');
 lib.addEventListener('pointerdown',ev=>{const item=ev.target.closest?.('[data-library-index]');if(!item||ev.button!==0)return;longPressed=false;holdPoint={x:ev.clientX,y:ev.clientY};holdTimer=setTimeout(()=>{longPressed=true;item.classList.add('media-lifted');menuForMedia(libraryItems[+item.dataset.libraryIndex],ev.clientX,ev.clientY);setTimeout(()=>item.classList.remove('media-lifted'),600)},520)});
 const cancelHold=()=>{clearTimeout(holdTimer);holdPoint=null};lib.addEventListener('pointermove',ev=>{if(holdPoint&&Math.hypot(ev.clientX-holdPoint.x,ev.clientY-holdPoint.y)>8)cancelHold()});lib.addEventListener('pointerup',cancelHold);lib.addEventListener('pointercancel',cancelHold);lib.addEventListener('scroll',cancelHold);
 lib.addEventListener('click',ev=>{if(longPressed){ev.preventDefault();ev.stopImmediatePropagation();longPressed=false;return}const item=ev.target.closest?.('[data-library-index]');if(!item)return;const pair=libraryItems[+item.dataset.libraryIndex];if(pair.m.type==='photo')openPhoto(pair.m,pair.e)},true);
 lib.addEventListener('contextmenu',ev=>{const item=ev.target.closest?.('[data-library-index]');if(item){ev.preventDefault();cancelHold();menuForMedia(libraryItems[+item.dataset.libraryIndex],ev.clientX,ev.clientY)}});
 lib.addEventListener('keydown',ev=>{const item=ev.target.closest?.('[data-library-index]');if(item&&(ev.key==='ContextMenu'||(ev.shiftKey&&ev.key==='F10'))){ev.preventDefault();const rect=item.getBoundingClientRect();menuForMedia(libraryItems[+item.dataset.libraryIndex],rect.left+20,rect.top+30)}});
 function openPhoto(m,e){activeMedia={m,e};const a=assets[m.text];$('lightbox-image').src=a?.src||m.src;$('lightbox-image').alt=a?.alt||'Photo attachment';$('lightbox-date').textContent=dateLabel(e);$('lightbox').hidden=false;appear($('lightbox'));$('close-lightbox').focus()}
 function photoSequence(){return libraryOpen&&['photos','memes'].includes(medium)?libraryItems:mediaPairs('all').filter(x=>x.m.type==='photo')}
 for(const dir of [-1,1])$('photo-'+(dir<0?'prev':'next')).onclick=()=>{const all=photoSequence(),i=all.findIndex(x=>x.m.id===activeMedia?.m.id),next=all[(i+dir+all.length)%all.length];if(next)openPhoto(next.m,next.e)};
 $('lightbox-menu').onclick=ev=>{if(activeMedia)menuForMedia(activeMedia,innerWidth-250,70)};
 $('lightbox-image').addEventListener('contextmenu',ev=>{ev.preventDefault();if(activeMedia)menuForMedia(activeMedia,ev.clientX,ev.clientY)});
 let photoHold=0;$('lightbox-image').addEventListener('pointerdown',ev=>{photoHold=setTimeout(()=>{if(activeMedia)menuForMedia(activeMedia,ev.clientX,ev.clientY)},520)});for(const event of ['pointerup','pointercancel','pointermove'])$('lightbox-image').addEventListener(event,()=>clearTimeout(photoHold));
 // A timeline that comes into view as the user changes viewing distance.
 let rhythmDragging=false,albumPinching=false,albumSuppressedUntil=0;
 function isAlbumView(){return libraryOpen&&['photos','memes'].includes(medium)}
 function syncZoomControl(){const z=isAlbumView()?albumZoom:zoom;$('scale').value=Math.round(z*100);$('scale-label').textContent=Math.round(z*100)+'%';$('scale').setAttribute('aria-label',isAlbumView()?'Photo size':'Conversation scale');$('app').classList.toggle('album-view',isAlbumView())}
 function setViewZoom(value){if(isAlbumView())setAlbumZoom(value);else{rhythmManual=false;go(clamp(value,0,1));}}
 function syncRhythmVisibility(){
  const z=isAlbumView()?albumZoom:libraryOpen?1:zoom;if(z>=.985)rhythmDismissed=false;
  const wanted=browsing&&!historyStudy&&!rhythmDismissed&&(rhythmManual||z<.985);if(wanted!==rhythmMode)setRhythmDock(wanted);
 }
 function setRhythmDock(on){
  rhythmMode=on;$('rhythm-dock').hidden=!on;$('rhythm-view').hidden=!on;$('app').classList.toggle('rhythm-visible',on);
  if(on){renderRhythm();if(!reduced)$('rhythm-dock').animate([{opacity:0,transform:'translateY(-6px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(.22,1,.36,1)'})}
  else{cancelAnimationFrame(lensFrame);lensFrame=0;lensHover=false;}
 }
 $('rhythm-hide').onclick=()=>{rhythmManual=false;rhythmDismissed=true;setRhythmDock(false);$('date-control').focus()};
 function setTimeView(rhythm){
  $('date-popover').getAnimations().forEach(a=>a.cancel());$('date-popover').classList.remove('rhythm-mode');
  if(rhythm){closeBrowsePopovers();rhythmManual=true;rhythmDismissed=false;setRhythmDock(true);return}
  $('calendar-view').hidden=false;$('calendar-tab').setAttribute('aria-selected','true');$('rhythm-tab').setAttribute('aria-selected','false');
  const date=libraryOpen?libraryDate:currentList[browseIndex]?.date;if(date){calendarYear=+date.slice(0,4);calendarMonth=+date.slice(5,7)-1}renderCalendar();
 }
 $('calendar-tab').onclick=()=>setTimeView(false);$('rhythm-tab').onclick=()=>setTimeView(true);
 function recordMonthIndex(){const date=libraryOpen?libraryDate:currentList[browseIndex]?.date;const i=rhythmMonths.findIndex(m=>m.key===date?.slice(0,7));return i<0?Math.max(0,rhythmMonths.length-1):i}
 function renderRhythm(){
  if(!fullList.length)return;const start=new Date(fullList[0].date.slice(0,7)+'-01T12:00:00'),end=new Date(fullList.at(-1).date.slice(0,7)+'-01T12:00:00');rhythmMonths=[];
  for(let d=new Date(start);d<=end;d.setMonth(d.getMonth()+1)){const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'),entries=fullList.filter(e=>e.date.startsWith(key));rhythmMonths.push({key,count:entries.reduce((n,e)=>n+e.messages.length,0),matches:entries.reduce((n,e)=>n+e.messages.filter(m=>mediumMatches(m,medium)).length,0)})}
  const max=Math.max(1,...rhythmMonths.map(m=>m.count));$('rhythm-bars').innerHTML=rhythmMonths.map(m=>`<span title="${m.key}: ${m.count} messages" style="height:${m.count?Math.max(5,Math.sqrt(m.count/max)*58):2}px" class="${medium!=='all'&&m.matches?'has-media':''}"></span>`).join('');
  $('rhythm-start').textContent=start.getFullYear();$('rhythm-end').textContent=end.getFullYear();$('rhythm-track').setAttribute('aria-valuemin','0');$('rhythm-track').setAttribute('aria-valuemax',String(rhythmMonths.length-1));rhythmSelection=null;lensCurrent=lensTarget=recordMonthIndex();lensVelocity=0;drawRhythmLens();
 }
 function drawRhythmLens(){
  if(!rhythmMode||!rhythmMonths.length)return;const width=$('rhythm-track').clientWidth;if(!width)return;
  const count=rhythmMonths.length,gap=width>600?2.5:1.2,weights=rhythmMonths.map((_,i)=>.7+2.5*Math.exp(-Math.pow((i-lensCurrent)/2.25,2)/2)),sum=weights.reduce((a,b)=>a+b,0),usable=Math.min(Math.max(count,width-gap*(count-1)),count<12?count*16:Infinity);let x=(width-(usable+gap*(count-1)))/2;
  const bars=[...$('rhythm-bars').children],selected=clamp(Math.round(lensCurrent),0,count-1);lensBoxes=[];
  bars.forEach((bar,i)=>{const w=usable*weights[i]/sum;lensBoxes.push({x,w});bar.style.width=w+'px';bar.style.transform=`translate3d(${x}px,0,0)`;bar.classList.toggle('rhythm-selected',i===selected);x+=w+gap});
  const box=lensBoxes[selected],center=box.x+box.w/2,month=rhythmMonths[selected],label=$('rhythm-focus-label');label.style.left=center+'px';label.style.transform=center<85?'translateX(0)':center>width-85?'translateX(-100%)':'translateX(-50%)';
  $('rhythm-date').textContent=new Date(month.key+'-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});$('rhythm-count').textContent=month.count+' messages';$('rhythm-start').style.opacity=selected<7?'0':'1';$('rhythm-end').style.opacity=selected>count-8?'0':'1';$('rhythm-cursor').style.left=center+'px';
  $('rhythm-track').setAttribute('aria-valuenow',String(selected));$('rhythm-track').setAttribute('aria-valuetext',$('rhythm-date').textContent+', '+month.count+' messages');
 }
 function lensTick(now){
  const dt=Math.min(.032,(now-lensTime)/1000||.016);lensTime=now;lensVelocity+=(420*(lensTarget-lensCurrent)-39*lensVelocity)*dt;lensCurrent=clamp(lensCurrent+lensVelocity*dt,0,Math.max(0,rhythmMonths.length-1));drawRhythmLens();
  if(Math.abs(lensTarget-lensCurrent)<.002&&Math.abs(lensVelocity)<.02){lensCurrent=lensTarget;lensVelocity=0;lensFrame=0;drawRhythmLens()}else lensFrame=requestAnimationFrame(lensTick);
 }
 function aimLens(index){lensTarget=clamp(index,0,Math.max(0,rhythmMonths.length-1));if(reduced){lensCurrent=lensTarget;drawRhythmLens();return}if(!lensFrame){lensTime=performance.now();lensFrame=requestAnimationFrame(lensTick)}}
 function paintRhythmCursor(){if(!rhythmMode)return;if(!lensHover&&!rhythmDragging)aimLens(rhythmSelection??recordMonthIndex());else if(!lensFrame)drawRhythmLens()}
 function pointerMonth(ev){
  const rect=$('rhythm-track').getBoundingClientRect(),width=Math.max(1,rect.width),x=clamp(ev.clientX-rect.left,0,width),n=rhythmMonths.length,gap=width>600?2.5:1.2,usable=Math.min(Math.max(n,width-gap*(n-1)),n<12?n*16:Infinity);
  const centerAt=f=>{const weights=rhythmMonths.map((_,i)=>.7+2.5*Math.exp(-Math.pow((i-f)/2.25,2)/2)),sum=weights.reduce((a,b)=>a+b,0);let left=(width-(usable+gap*(n-1)))/2,centers=[];for(let i=0;i<n;i++){const w=usable*weights[i]/sum;centers.push(left+w/2);left+=w+gap}const lo=Math.floor(f),hi=Math.min(n-1,lo+1);return mix(centers[lo],centers[hi],f-lo)};
  let lo=0,hi=Math.max(0,n-1);for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(centerAt(mid)<x)lo=mid;else hi=mid}return (lo+hi)/2;
 }
 function seekRhythm(ev){const pos=pointerMonth(ev);lensHover=true;rhythmSelection=Math.round(pos);aimLens(pos);travelToDate(rhythmMonths[rhythmSelection].key+'-15',false)}
 $('rhythm-track').addEventListener('pointerdown',ev=>{ev.preventDefault();rhythmDragging=true;lensHover=true;$('rhythm-track').setPointerCapture(ev.pointerId);seekRhythm(ev)});
 $('rhythm-track').addEventListener('pointermove',ev=>{if(rhythmDragging)seekRhythm(ev);else{lensHover=true;aimLens(pointerMonth(ev))}});
 $('rhythm-track').addEventListener('pointerleave',()=>{if(!rhythmDragging){lensHover=false;paintRhythmCursor()}});
 for(const event of ['pointerup','pointercancel'])$('rhythm-track').addEventListener(event,ev=>{rhythmDragging=false;if(ev.pointerType!=='mouse'){lensHover=false;paintRhythmCursor()}});
 $('rhythm-track').addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;ev.preventDefault();let i=rhythmSelection??recordMonthIndex();i=ev.key==='Home'?0:ev.key==='End'?rhythmMonths.length-1:clamp(i+(ev.key==='ArrowRight'?1:-1),0,rhythmMonths.length-1);rhythmSelection=i;lensHover=false;aimLens(i);travelToDate(rhythmMonths[i].key+'-15',false)});
 stage.addEventListener('wheel',()=>{rhythmSelection=null;lensHover=false;paintRhythmCursor()});stage.addEventListener('pointerdown',()=>{rhythmSelection=null;lensHover=false});
 // Album density changes keep time groups and the item under the user's attention.
 function updateAlbumColumns(){
  if(!isAlbumView())return;const lib=$('media-library'),mobile=lib.clientWidth<600,padding=mobile?40:84,available=Math.max(150,lib.clientWidth-padding),target=mobile?42+70*albumZoom:48+192*albumZoom,columns=clamp(Math.floor((available+5)/(target+5)),3,20);lib.style.setProperty('--album-columns',columns);lib.dataset.timeUnit=albumZoom<.55?'year':'month';
 }
 function setAlbumZoom(value,origin){
  if(!isAlbumView())return;cancelHold();const lib=$('media-library'),rect=lib.getBoundingClientRect(),items=[...lib.querySelectorAll('[data-library-index]')];let anchor=origin?document.elementFromPoint(origin.x,origin.y)?.closest?.('[data-library-index]'):null;
  if(!anchor||!lib.contains(anchor))anchor=items.find(x=>x.getBoundingClientRect().bottom>rect.top+54)||items.at(-1);
  const index=anchor?.dataset.libraryIndex,anchorY=anchor?.getBoundingClientRect().top,old=new Map(items.map(x=>[x.dataset.libraryIndex,x.getBoundingClientRect()])),oldYear=albumYearMode;albumZoom=clamp(value,0,1);
  if(oldYear!==(albumZoom<.55))renderLibrary();else updateAlbumColumns();
  const newAnchor=index?lib.querySelector(`[data-library-index="${index}"]`):null;if(newAnchor&&anchorY!==undefined)lib.scrollTop+=newAnchor.getBoundingClientRect().top-anchorY;
  if(!reduced){lib.querySelectorAll('[data-library-index]').forEach(el=>{const before=old.get(el.dataset.libraryIndex);if(!before)return;const after=el.getBoundingClientRect();el.getAnimations().forEach(a=>a.cancel());if(after.width&&after.height&&(Math.abs(before.width-after.width)>1||Math.abs(before.left-after.left)>1||Math.abs(before.top-after.top)>1))el.animate([{transform:`translate(${before.left-after.left}px,${before.top-after.top}px) scale(${before.width/after.width},${before.height/after.height})`},{transform:'translate(0,0) scale(1,1)'}],{duration:200,easing:'cubic-bezier(.22,1,.36,1)'})})}
  syncZoomControl();syncRhythmVisibility();if(rhythmMode)paintRhythmCursor();
 }
 const albumPointers=new Map();let albumPinchDistance=0,albumPinchZoom=1;
 lib.addEventListener('wheel',ev=>{if(!isAlbumView()||!(ev.ctrlKey||ev.metaKey))return;ev.preventDefault();setAlbumZoom(albumZoom-ev.deltaY*.004,{x:ev.clientX,y:ev.clientY})},{passive:false});
 lib.addEventListener('pointerdown',ev=>{if(!isAlbumView()||ev.pointerType==='mouse')return;albumPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(albumPointers.size===2){cancelHold();albumPinching=true;longPressed=true;const ps=[...albumPointers.values()];albumPinchDistance=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);albumPinchZoom=albumZoom;}});
 lib.addEventListener('pointermove',ev=>{if(!albumPointers.has(ev.pointerId))return;albumPointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});if(albumPointers.size===2&&albumPinching){ev.preventDefault();const ps=[...albumPointers.values()],distance=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);setAlbumZoom(albumPinchZoom+Math.log(distance/Math.max(1,albumPinchDistance))*.7,{x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2});}},{passive:false});
 for(const event of ['pointerup','pointercancel'])lib.addEventListener(event,ev=>{albumPointers.delete(ev.pointerId);if(albumPinching){albumSuppressedUntil=performance.now()+300;albumPinching=false;albumPointers.clear();cancelHold()}});
 document.addEventListener('click',ev=>{if(performance.now()<albumSuppressedUntil&&ev.target.closest?.('#media-library')){ev.preventDefault();ev.stopImmediatePropagation()}},true);
 lib.addEventListener('scroll',()=>{if(!rhythmDragging&&!lensHover&&!albumPinching){rhythmSelection=null;paintRhythmCursor()}});
 const studyLabels={turns:'How you took turns',repeats:'Shared again'};
 const study=$('history-study');
 let historyStudy=null,browseReturn=null,studyMonth='',repeatKey='',repeatSource='',studyFrom=null;
 let studyTargets=new Map();
 const monthLabel=month=>new Date(month+'-01T12:00:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
 const otherName=()=>people.find(p=>p.id===person).name.split(' ')[0];

 function say(m){
  if(m.type==='photo')return m.text==='sticker-fish'?'Fish sticker':(assets[m.text]?.alt||'Photo');
  return m.media?.title||(m.type==='voice'?'Voice message':m.text);
 }
 function closeHistoryStudy(){
  if(!historyStudy)return;
  historyStudy=null;
  study.hidden=true;
  stage.inert=false;
  $('app').classList.remove('study-open');
 }
 function openHistoryStudy(kind, restored){
  if(!browsing)setBrowsing(true);
  closeBrowsePopovers();
  closeMenu();
  historyStudy=kind;
  if(restored){
   ({studyMonth,repeatKey,repeatSource,studyFrom}=restored);
  }else{
   studyMonth='';
   repeatKey='';
   repeatSource='';
   studyFrom=null;
  }
  study.hidden=false;
  stage.inert=true;
  $('app').classList.add('study-open');
  renderHistoryStudy();
  updateBrowseControls();
  if(!restored)study.querySelector('h2').focus({preventScroll:true});
 }

 function senderRuns(exchange){
  const runs=[];
  for(const m of exchange.messages){
   const last=runs.at(-1);
   if(last?.mine===m.mine&&!m.timeBreak)last.messages.push(m);
   else runs.push({mine:m.mine,anchor:m.timeBreak,messages:[m]});
  }
  return runs;
 }
 function shareKey(m){
  if(m.type==='photo'&&assets[m.text])return 'image:'+m.text;
  if(m.type==='link'&&m.media?.url)return 'link:'+m.media.url;
  return null;
 }
 function sharesFor(key){
  return fullList.flatMap(e=>e.messages.filter(m=>shareKey(m)===key).map(m=>({m,e})));
 }
 function showSharedAgain(pair,key){
  const prior=historyStudy==='repeats'?studyFrom:{
   scroll:lib.scrollTop,medium,libraryOpen,browsing,
   message:pair.m.id,lightbox:!$('lightbox').hidden,
  };
  $('lightbox').hidden=true;
  openHistoryStudy('repeats',{studyMonth:'',repeatKey:key,repeatSource:pair.m.id,studyFrom:prior});
  const source=study.querySelector('[data-shared-source]');
  if(source){
   study.scrollTop+=Math.max(0,source.getBoundingClientRect().top-study.getBoundingClientRect().top-190);
   source.focus({preventScroll:true});
  }
 }
 function backFromShared(){
  const state=studyFrom;
  closeHistoryStudy();
  if(!state?.browsing)setBrowsing(false);
  updateBrowseControls();
  if(!state)return;
  if(state.libraryOpen){
   lib.scrollTop=state.scroll;
   const index=libraryItems.findIndex(item=>item.m.id===state.message);
   lib.querySelector('[data-library-index="'+index+'"]')?.focus({preventScroll:true});
  }else{
   stage.focus({preventScroll:true});
  }
  if(state.lightbox){
   const pair=fullList.flatMap(e=>e.messages.filter(m=>m.id===state.message).map(m=>({m,e})))[0];
   if(pair?.m.type==='photo')openPhoto(pair.m,pair.e);
  }
 }
 function turnStats(e){
  const runs=senderRuns(e);
  const changes=runs.slice(1).filter((run,i)=>run.mine!==runs[i].mine).length;
  const streaks=runs.filter(run=>run.messages.length>=4);
  return {e,runs,changes,streaks};
 }
 const shortMonth=month=>new Date(month+'-01T12:00:00').toLocaleDateString('en-US',{month:'short'});
 function turnsContent(){
  const byMonth=new Map();
  for(const e of fullList){
   const key=e.date.slice(0,7);
   if(!byMonth.has(key))byMonth.set(key,[]);
   byMonth.get(key).push(turnStats(e));
  }
  const years=[...new Set([...byMonth.keys()].map(month=>month.slice(0,4)))];
  const start=Number(years[0]);
  const end=Number(years.at(-1));
  const peak=Math.max(1,...[...byMonth.values()].map(rows=>rows.reduce((n,row)=>n+row.streaks.length,0)));
  const overview=Array.from({length:end-start+1},(_,i)=>{
   const year=start+i;
   const months=Array.from({length:12},(_,k)=>{
    const month=year+'-'+String(k+1).padStart(2,'0');
    const records=byMonth.get(month);
    if(!records)return '<span class="atlas-blank" title="No recorded exchanges"><span>'+shortMonth(month)+'</span></span>';
    const streaks=records.flatMap(row=>row.streaks);
    const left=streaks.filter(run=>!run.mine).length;
    const right=streaks.length-left;
    const height=n=>n?Math.round(7+26*Math.sqrt(n/peak)):2;
    const title=monthLabel(month)+' · '+otherName()+' '+left+' · You '+right+' runs of 4+';
    return '<button class="atlas-month" data-atlas-month="'+month+'" aria-pressed="'+(month===studyMonth)+'" title="'+esc(title)+'" aria-label="'+esc(title)+'"><span class="atlas-bars"><i style="height:'+height(left)+'px"></i><i style="height:'+height(right)+'px"></i></span><span>'+shortMonth(month)+'</span></button>';
   }).join('');
   return '<div class="atlas-year"><strong>'+year+'</strong><div>'+months+'</div></div>';
  }).join('');
  const legend='<div class="atlas-legend"><span><i></i>'+esc(otherName())+'</span><span><i></i>You</span><small>Bars show runs of 4+ consecutive messages. Choose a month to see individual exchanges.</small></div>';
  const options=[...byMonth.keys()].map(month=>'<option value="'+month+'"'+(studyMonth===month?' selected':'')+'>'+monthLabel(month)+'</option>');
  const chooser='<div class="study-controls atlas-select"><select id="study-month" aria-label="Month"><option value="">All years</option>'+options.join('')+'</select></div>';
  return legend+'<div class="atlas-years">'+overview+'</div>'+chooser+(studyMonth?atlasMonth(byMonth.get(studyMonth)||[]):'');
 }
 function atlasMonth(rows){
  const glyphs=rows.map(({e,runs,changes})=>{
   const m=e.messages[0];
   studyTargets.set(m.id,{m,e});
   const dots=runs.map(run=>{
    const sender=run.mine?'You':otherName();
    return '<span class="chat-turn '+(run.mine?'mine':'theirs')+'"><b aria-label="'+esc(sender)+' · '+run.messages.length+' messages">'+run.messages.length+'</b></span>';
   }).join('');
   const description=runs.map(run=>(run.mine?'You':otherName())+' '+run.messages.length).join(', ');
   return '<button class="atlas-exchange" data-study-message="'+esc(m.id)+'" aria-label="'+esc(dateLabel(e)+', '+e.messages.length+' messages, '+changes+' sender changes. '+description)+'"><span class="turn-card-date">'+dateLabel(e,{month:'short',day:'numeric'})+' <small>'+e.messages.length+' msg</small></span><span class="chat-turns" aria-hidden="true">'+dots+'</span><small class="study-snippet">'+esc(say(m))+'</small></button>';
  }).join('');
  const example='<div class="turn-example" aria-label="Example: Mark sends one, you send three, Mark sends one"><div class="turn-example-head"><span>'+esc(otherName())+'</span><span>You</span></div><span class="chat-turn theirs"><b>1</b></span><span class="chat-turn mine"><b>3</b></span><span class="chat-turn theirs"><b>1</b></span></div>';
  return '<section class="atlas-detail" aria-label="'+monthLabel(studyMonth)+'"><h3 tabindex="-1">'+monthLabel(studyMonth)+'</h3><div class="turn-reading">'+example+'<p>Read down, like chat. Each number counts the messages sent in a row by that person. Open a card to read the exchange.</p></div><div class="atlas-exchanges">'+glyphs+'</div></section>';
 }
 study.addEventListener('click',event=>{
  const month=event.target.closest('[data-atlas-month]');
  if(!month)return;
  studyMonth=month.dataset.atlasMonth;
  renderHistoryStudy();
  const detail=study.querySelector('.atlas-detail h3');
  detail?.focus({preventScroll:true});
  if(detail)study.scrollTop+=Math.max(0,detail.getBoundingClientRect().top-study.getBoundingClientRect().top-15);
 });

 function repeatThumb(m){
  const image=m.type==='photo'?assets[m.text]?.src:m.media?.image;
  return image?'<img class="repeat-thumb" src="'+esc(image)+'" alt="" draggable="false">':'<span class="repeat-thumb repeat-symbol" aria-hidden="true">↗</span>';
 }
 function repeatsContent(){
  const items=sharesFor(repeatKey);
  if(!items.length)return '<p class="study-empty">This item is unavailable.</p>';
  const first=items[0].m;
  const moments=items.map(({m,e},index)=>{
   studyTargets.set(m.id,{m,e});
   const position=e.messages.indexOf(m);
   const nearby=e.messages.slice(Math.max(0,position-1),position+4);
   const gap=index?Math.round((Date.parse(e.date)-Date.parse(items[index-1].e.date))/86400000):0;
   const context=nearby.map(line=>'<span class="repeat-line'+(line===m?' original':'')+'"><small>'+esc(line.mine?'You':otherName())+'</small><span>'+esc(say(line))+'</span></span>').join('');
   const interval=index?(gap===0?'Same day':gap===1?'Next day':gap+' days later'):'';
   return '<article class="repeat-moment">'+(interval?'<div class="repeat-gap">'+interval+'</div>':'')+
    '<button class="repeat-context"'+(m.id===repeatSource?' data-shared-source="true"':'')+' data-study-message="'+esc(m.id)+'"><span class="study-card-top"><strong>'+dateLabel(e)+' · '+esc(e.time)+'</strong><small>'+(m.id===repeatSource?'Selected send':'Open ↗')+'</small></span>'+context+'</button></article>';
  }).join('');
  return '<div class="study-controls repeat-control">'+repeatThumb(first)+'<div><strong>'+esc(say(first))+'</strong><div class="repeat-note">'+(items.length===1?'Only recorded send':(items.length-1)+' other '+(items.length===2?'send':'sends'))+'</div></div></div><div class="repeat-moments">'+moments+'</div>';
 }
 function renderHistoryStudy(){
  studyTargets=new Map();
  const turns=historyStudy==='turns';
  study.innerHTML='<div class="study-inner">'+(!turns?'<button class="subtle-button shared-back" id="shared-back">‹ Back to media</button>':'')+'<h2 tabindex="-1">'+studyLabels[historyStudy]+'</h2>'+
   (turns?turnsContent():repeatsContent())+'</div>';
  study.scrollTop=0;
  if(!turns)$('shared-back').onclick=backFromShared;
 }
 study.addEventListener('change',event=>{
  const control=event.target;
  if(control.id!=='study-month')return;
  studyMonth=control.value;
  renderHistoryStudy();
  $(control.id).focus({preventScroll:true});
 });

 function clearContextReturn(){
  browseReturn=null;
  $('context-return-bar').hidden=true;
 }
 function openOriginal(pair){
  const cardFocus=historyStudy?pair.m.id:null;
  if(browsing){
   browseReturn={archive,medium,focus,zoom,chatOrigin,libraryDate,albumZoom,studyScroll:study.scrollTop,libraryScroll:lib.scrollTop,
    kind:historyStudy,studyMonth,repeatKey,repeatSource,studyFrom,cardFocus,mediaFocus:libraryOpen?pair.m.id:null,rhythmManual,rhythmDismissed};
  }
  closeMenu();
  $('lightbox').hidden=true;
  if(archive)setArchive(false);
  if(browsing)setBrowsing(false,false);
  $('context-return-bar').hidden=!browseReturn;
  stop();
  const i=currentList.findIndex(e=>e.id===pair.e.id);
  if(i<0)return;
  zoom=targetZoom=1;
  measure();
  calc();
  const target=nodes[i].msgs.find(o=>o.m.id===pair.m.id);
  const y=metrics[i]+(target?.y||0)-Math.min(95,stageH*.2);
  focus=targetFocus=inverse(clamp(y,0,Math.max(0,totalHeight-stageH))+stageH*.45);
  render();
  if(target){
   target.el.classList.add('found','original-message');
   setTimeout(()=>target.el.classList.remove('found','original-message'),2400);
  }
  stage.focus({preventScroll:true});
  announce('Showing original conversation from '+dateLabel(pair.e));
 }
 function returnFromContext(){
  const state=browseReturn;
  if(!state)return;
  clearContextReturn();
  if(state.archive)setArchive(true);
  else setBrowsing(true);
  chatOrigin=state.chatOrigin;
  if(state.medium!=='all')applyMedium(state.medium);
  albumZoom=state.albumZoom;
  if(libraryOpen){
   libraryDate=state.libraryDate;
   renderLibrary();
   lib.scrollTop=state.libraryScroll;
  }
  rhythmManual=state.rhythmManual;
  rhythmDismissed=state.rhythmDismissed;
  go(state.zoom,state.focus,true);
  if(state.kind){
   openHistoryStudy(state.kind,state);
   study.scrollTop=state.studyScroll;
   const card=[...study.querySelectorAll('[data-study-message]')].find(b=>b.dataset.studyMessage===state.cardFocus);
   (card||study.querySelector('h2')).focus({preventScroll:true});
  }else{
   const index=libraryOpen?libraryItems.findIndex(item=>item.m.id===state.mediaFocus):-1;
   (lib.querySelector('[data-library-index="'+index+'"]')||$('media-control')).focus({preventScroll:true});
  }
  announce('Returned to browsing');
 }
 $('context-return').onclick=returnFromContext;
 let studyHold=0,studyPoint=null,heldStudyMessage=null;
 function studyTarget(event){return event.target.closest?.('[data-study-message]')}
 function cancelStudyHold(){clearTimeout(studyHold);studyPoint=null}
 study.addEventListener('pointerdown',event=>{
  const target=studyTarget(event);
  heldStudyMessage=null;
  if(!target||historyStudy!=='repeats'||event.button!==0)return;
  studyPoint=[event.clientX,event.clientY];
  studyHold=setTimeout(()=>{
   heldStudyMessage=target.dataset.studyMessage;
   menuForMedia(studyTargets.get(heldStudyMessage),event.clientX,event.clientY);
  },520);
 });
 study.addEventListener('pointermove',event=>{
  if(studyPoint&&Math.hypot(event.clientX-studyPoint[0],event.clientY-studyPoint[1])>8)cancelStudyHold();
 });
 for(const name of ['pointerup','pointercancel','scroll'])study.addEventListener(name,cancelStudyHold);
 study.addEventListener('click',event=>{
  const id=studyTarget(event)?.dataset.studyMessage;
  if(!id)return;
  if(id===heldStudyMessage){heldStudyMessage=null;return}
  openOriginal(studyTargets.get(id));
 });
 study.addEventListener('contextmenu',event=>{
  const id=studyTarget(event)?.dataset.studyMessage;
  if(!id)return;
  event.preventDefault();
  cancelStudyHold();
  menuForMedia(studyTargets.get(id),event.clientX,event.clientY);
 });
 study.addEventListener('keydown',event=>{
  const el=studyTarget(event);
  if(!el||!(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'))return;
  event.preventDefault();
  const box=el.getBoundingClientRect();
  menuForMedia(studyTargets.get(el.dataset.studyMessage),box.left+20,box.top+20);
 });

 new ResizeObserver(()=>{updateAlbumColumns();if(rhythmMode)drawRhythmLens()}).observe($('workspace'));
 document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('context-menu').hidden){ev.preventDefault();ev.stopImmediatePropagation();closeMenu()}},true);

 new ResizeObserver(()=>{measure();render()}).observe(stage);
 renderSidebar();build();render();
 // Expose read-only summaries for delivery verification, without UI-only debug labels.
 window.messagesStudy={getState:()=>({person,archive,zoom,focus,held,trace,episodes:currentList.length,messages:currentList.reduce((s,e)=>s+e.messages.length,0),photoMode,medium,browsing,libraryOpen,rhythmMode,albumZoom,albumTimeUnit:albumYearMode?'year':'month',currentDate:libraryOpen?libraryDate:currentList[browseIndex]?.date,totalHeight,stageH,stageW}),reset:()=>selectPerson('mark')};
})();
