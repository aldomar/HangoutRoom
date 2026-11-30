'use strict';
/* =====================================================================
   89. 🎨 MESSY KITCHEN (v1.96): a sandbox at the stove, no goals, no coins, no wrong answers
   The cooktop (data-hot="messy") opens KC.view 'messy' (in #kcPlay, like the 🫧 sink). She picks something to cook on
   (MX_BASES: a bowl, a plate, pancakes, a pizza, toast or a cake), then taps any food on the tray (every KC_FOOD, KC_TOPS and
   KC_SILLY thing) to drop it on; with a food picked, a tap on the picture puts one right there. 🌀 Mix shuffles it,
   🔥 Cook makes it toasty (twice = extra crispy), ↩ takes the last thing off, 🔄 starts again. ✔ Serve: a random customer
   tastes the invention ("Pickle pancakes?!") with a funny face, on the end box (⬅ the room, 🔁 Again).
   Nothing is saved but stats.messy (a sticker and the pet). A dish with food on it that isn't served yet asks before
   leaving (kcMid, navigation rule 5). No main loop: plain SVG redraws on taps, CSS for the wobble.
   ===================================================================== */
const MX_MAX=40, MX_K=1.6;
LOCK_HOTS.push('messy'); // 🧸 good for the littlest: no goals, no wrong answers
// a base draws behind (b) and in front of (f) the food; food lands inside the ellipse a = [cx, cy, rx, ry]
const MX_BASES={
  bowl:{icon:'🥣',name:'Bowl',dish:'surprise bowl',a:[400,250,140,34],
    b:()=>`<g transform="translate(400 430) scale(2.6)">${kcBowlBack()}</g>`,f:()=>`<g transform="translate(400 430) scale(2.6)">${kcBowlFront()}</g>`},
  plate:{icon:'🍽️',name:'Plate',dish:'plate',a:[400,320,170,46],
    b:()=>`<ellipse cx="400" cy="340" rx="240" ry="78" fill="#fff" ${kcL(5)}/><ellipse cx="400" cy="334" rx="186" ry="54" fill="#f3ecff"/>`,f:()=>''},
  pancake:{icon:'🥞',name:'Pancakes',dish:'pancakes',a:[400,238,150,36],
    b:()=>`<ellipse cx="400" cy="380" rx="240" ry="66" fill="#fff" ${kcL(5)}/>`+[340,300,260].map(y=>`<ellipse cx="400" cy="${y+24}" rx="200" ry="44" fill="#c98a4a" ${kcL(4)}/><ellipse cx="400" cy="${y}" rx="200" ry="44" fill="#f2b766" ${kcL(4)}/>`).join(''),f:()=>''},
  pizza:{icon:'🍕',name:'Pizza',dish:'pizza',a:[400,300,180,88],
    b:()=>`<ellipse cx="400" cy="310" rx="250" ry="130" fill="#e3a85a" ${kcL(5)}/><ellipse cx="400" cy="300" rx="214" ry="104" fill="#e2483d"/><ellipse cx="400" cy="300" rx="190" ry="90" fill="#ffe08a" opacity=".55"/>`,f:()=>''},
  toast:{icon:'🍞',name:'Toast',dish:'toast',a:[400,290,110,96],
    b:()=>`<path d="M250 440 V200 Q250 110 400 110 Q550 110 550 200 V440Z" fill="#c98a4a" ${kcL(5)}/><path d="M272 420 V206 Q272 132 400 132 Q528 132 528 206 V420Z" fill="#ffe2a8"/>`,f:()=>''},
  cake:{icon:'🎂',name:'Cake',dish:'cake',a:[400,214,170,34],
    b:()=>`<ellipse cx="400" cy="450" rx="250" ry="36" fill="#fff" ${kcL(5)}/><path d="M200 220 V420 Q400 470 600 420 V220Z" fill="#ffd1ea" ${kcL(5)}/>`
      +`<path d="M200 330 Q400 380 600 330" fill="none" stroke="#ff8cc6" stroke-width="14"/><ellipse cx="400" cy="220" rx="200" ry="46" fill="#fff0f8" ${kcL(5)}/>`,f:()=>''}
};
const MX_BASE_IDS=Object.keys(MX_BASES);
// the tray: silly things first, then all the food and toppings (a topping with the same name as a food is left out)
function mxTray(){
  const seen=new Set(), out=[];
  const add=(k,n)=>{if(seen.has(n))return;seen.add(n);out.push(k);};
  KC_SILLY_IDS.forEach(k=>add('s:'+k,KC_SILLY[k].name));
  Object.keys(KC_FOOD).forEach(k=>add('f:'+k,KC_FOOD[k].name));
  Object.keys(KC_TOPS).forEach(k=>add('t:'+k,KC_TOPS[k].name));
  return out;
}
const mxName=k=>{const [t,id]=k.split(':');return (t==='s'?KC_SILLY[id]:t==='f'?KC_FOOD[id]:KC_TOPS[id]||{}).name||'surprise';};
function mxG(k,x,y,s){const [t,id]=k.split(':');s=s||1;
  return t==='s'?kcSilly(id,x,y,s):t==='f'?kcFood(id,x,y,s):kcTop(id,x,y,s*1.3);}
const MX_FACES=['😋','🤪','😝','🤩','😮'];
const MX_YUM=[n=>`${n}?! Weird and wonderful!`,n=>`${n}! I never tried that before. Yum!`,n=>`Wow, ${n.toLowerCase()}! So silly, so tasty!`,
  n=>`${n}! My taste buds are dancing!`,n=>`${n}? Can I have seconds?`];

let MX=null;
function kcMessyOpen(){KC.view='messy';show('kitchen');}
function kcMessyStart(){
  kcStop(); KC.run=null; kcViews('messy');
  $('#kcSteps').innerHTML=''; $('#kcStage').innerHTML=''; $('#kcTools').innerHTML='';
  const tok=++KC.tok; MX={tok,base:null,items:[],cooked:0,sel:null,served:false,rnd:brRand(window.KC_TEST_SEED?KC_TEST_SEED+':mx':'mx:'+Date.now())};
  KC.sink={stop(){},hint:mxHint};
  mxBasePick();
}
const mxLive=()=>MX&&KC.tok===MX.tok&&KC.view==='messy';
function mxSay(shown,spoken){$('#kcSay').textContent=shown;KC.line=spoken||spkClean(shown);KC.lineN++;setTimeout(spkCheck,0);}
function mxHint(){
  if(!MX) return;
  if(!MX.base){kcPulse($('#kcTools .mx-bases'));tell('Tap a bowl, a plate, pancakes, pizza, toast or a cake.');return;}
  kcPulse($(MX.items.length?'#mxServe':'#kcTools .mx-tray'));
  tell(MX.items.length?'Add more food, or tap serve to give it to a friend!':'Tap a food at the bottom to put it on.');
}
function mxBasePick(){
  MX.base=null; MX.items=[]; MX.cooked=0; MX.sel=null;
  $('#kcStage').innerHTML=`<div class="mx-empty" aria-hidden="true">🎨</div>`;
  $('#kcTools').innerHTML=`<div class="mx-bases">`+MX_BASE_IDS.map(b=>`<button class="btn ghost mx-base" data-base="${b}" aria-label="${MX_BASES[b].name}">${MX_BASES[b].icon}<span class="tn">${MX_BASES[b].name}</span></button>`).join('')+`</div>`;
  $('#kcTools').querySelectorAll('[data-base]').forEach(b=>b.onclick=()=>{SFX.click();mxBase(b.dataset.base);});
  mxSay('🎨 Messy Kitchen! What do you want to cook on?','Messy Kitchen! Pick a bowl, a plate, pancakes, pizza, toast or a cake.');
}
function mxBase(id){
  if(!mxLive()||!MX_BASES[id]) return; MX.base=id;
  const tray=mxTray();
  $('#kcTools').innerHTML=`<div class="mx-tray" role="group" aria-label="Food">`+tray.map(k=>`<button class="btn ghost mx-food" data-mx="${k}" aria-label="${esc(mxName(k))}"><svg viewBox="-24 -24 48 48" aria-hidden="true">${mxG(k,0,0,k[0]==='t'?0.85:1)}</svg></button>`).join('')+`</div>`
    +`<div class="mx-acts"><button class="btn ghost kc-tool" id="mxMix" aria-label="Mix">🌀<span class="tn">Mix</span></button>`
    +`<button class="btn ghost kc-tool" id="mxCook" aria-label="Cook">🔥<span class="tn">Cook</span></button>`
    +`<button class="btn ghost kc-tool" id="mxUndo" aria-label="Take one off">↩<span class="tn">Undo</span></button>`
    +`<button class="btn ghost kc-tool" id="mxNew" aria-label="Start again">🔄<span class="tn">New</span></button>`
    +`<button class="btn pink kc-tool" id="mxServe" aria-label="Serve">✔<span class="tn">Serve</span></button></div>`;
  const T=$('#kcTools');
  T.querySelectorAll('[data-mx]').forEach(b=>b.onclick=()=>{mxPick(b.dataset.mx);mxAdd(b.dataset.mx);});
  T.querySelector('#mxMix').onclick=mxMix; T.querySelector('#mxCook').onclick=mxCook; T.querySelector('#mxUndo').onclick=mxUndo;
  T.querySelector('#mxNew').onclick=()=>{SFX.click();mxBasePick();}; T.querySelector('#mxServe').onclick=mxServe;
  mxDraw(true);
  mxSay(`${MX_BASES[id].icon} Add any food you like! Then tap ✔ Serve.`,'Add any food you like. Then tap serve!');
}
function mxPick(k){MX.sel=k;$('#kcTools').querySelectorAll('[data-mx]').forEach(b=>b.classList.toggle('on',b.dataset.mx===k));}
// a spot inside the base's ellipse (pt = where she tapped, else a random one)
function mxSpot(pt){
  const [cx,cy,rx,ry]=MX_BASES[MX.base].a;
  if(pt){let dx=(pt.x-cx)/rx, dy=(pt.y-cy)/ry; const d=Math.hypot(dx,dy); if(d>1){dx/=d;dy/=d;} return {x:cx+dx*rx,y:cy+dy*ry};}
  const a=MX.rnd()*Math.PI*2, d=Math.sqrt(MX.rnd());
  return {x:cx+Math.cos(a)*rx*d,y:cy+Math.sin(a)*ry*d};
}
function mxAdd(k,pt){
  if(!mxLive()||!MX.base) return;
  if(MX.items.length>=MX_MAX){toast('🍽️ It\'s full! Tap ✔ Serve.');return;}
  const s=mxSpot(pt); MX.items.push({k,x:Math.round(s.x),y:Math.round(s.y),r:Math.round(MX.rnd()*60-30)});
  MX.served=false; SFX.pop(); vibrate(8); mxDraw();
}
function mxDraw(wire){
  const B=MX_BASES[MX.base], it=MX.items.slice().sort((a,b)=>a.y-b.y);
  const svg=kcSvgIn({stage:$('#kcStage')},`<g class="mx-dish${MX.cooked?' mx-c'+MX.cooked:''}"><g class="mx-bg">${B.b()}</g><g class="mx-items">`
    +it.map(o=>`<g transform="rotate(${o.r} ${o.x} ${o.y})">${mxG(o.k,o.x,o.y,MX_K)}</g>`).join('')+`</g>${B.f()}</g>`
    +(MX.cooked?`<text x="300" y="90" font-size="48" class="mx-steam">♨️</text><text x="480" y="80" font-size="40" class="mx-steam">♨️</text>`:''),[150,60,500,420]);
  kcPointer(svg,{up:(pt,moved)=>{if(moved<14&&MX.sel)mxAdd(MX.sel,pt);}});
}
function mxMix(){
  if(!mxLive()||!MX.items.length){mxHint();return;}
  SFX.click(); tone(330,0.12,'triangle',0.06);
  MX.items.forEach(o=>{const s=mxSpot();o.x=Math.round(s.x);o.y=Math.round(s.y);o.r=Math.round(MX.rnd()*60-30);});
  mxDraw(); const g=$('#kcStage svg'); if(g){g.classList.remove('mx-wob');void g.getBoundingClientRect();g.classList.add('mx-wob');}
}
function mxCook(){
  if(!mxLive()||!MX.base) return;
  MX.cooked=(MX.cooked+1)%3; SFX.pop(); mxDraw();
  if(MX.cooked) toast(MX.cooked===2?'🔥 Extra crispy!':'🔥 Nice and toasty!');
}
function mxUndo(){if(!mxLive())return;if(MX.items.pop()){SFX.click();mxDraw();}}
// the invention's name: the thing she used most + what it's on ("Pickle pancakes")
function mxDishName(){
  const n={}; MX.items.forEach(o=>{n[o.k]=(n[o.k]||0)+1;});
  const top=Object.keys(n).sort((a,b)=>n[b]-n[a])[0];
  return kcCap((MX.cooked===2?'extra crispy ':'')+`${mxName(top)} ${MX_BASES[MX.base].dish}`);
}
function mxServe(){
  const p=P(); if(!p||!mxLive()) return;
  if(!MX.items.length){SFX.locked();toast('🍽️ Put some food on first!');mxHint();return;}
  MX.served=true; p.stats.messy=(p.stats.messy||0)+1; save(); SFX.cheer(); checkStickers();
  const r=MX.rnd, who=kcPick(r,KC_CUST_IDS), C=kcCust(who), name=mxDishName(), face=kcPick(r,MX_FACES);
  const line=who==='ember'&&MX.cooked===2?'Extra crispy! My favorite! Roar!':MX.items.some(o=>/^f:ice/.test(o.k))&&MX.cooked?'Warm ice cream? So silly! I love it!':kcPick(r,MX_YUM)(name);
  const pic=$('#kcStage svg')?$('#kcStage svg').innerHTML:'';
  KC.line=`${C.name} says: ${line}`;
  endBox({title:`🎨 ${esc(name)}`,
    body:`<div class="kc-end"><svg class="mx-endpic" viewBox="150 60 500 420" aria-hidden="true">${pic}</svg>`
      +`<div class="kc-served">${kcCustSVG(who)}<span class="mx-face" aria-hidden="true">${face}</span><p class="kc-bub">💬 ${esc(line)}</p></div></div>`,
    back:{to:'room',on:()=>show('room')},
    go:{text:'🔁 Again',on:kcMessyStart}});
  tell(KC.line);
}
const kcMessyMid=()=>KC.view==='messy'&&!!MX&&MX.items.length>0&&!MX.served;

/* ---------- stickers (Room & Style page) + the pet notices ---------- */
STICKERS.push(
  stk('chefMessy','room','🎨','Messy Chef','heart','Invent a dish in 🎨 Messy Kitchen (tap the stove) and serve it',1,p=>p.stats.messy||0)
);
NT_LINES.push([ntS('messy'),1,n=>['What a silly dish! 🎨','Messy and marvelous! 🍳','I want to taste it! 🐾']]);
