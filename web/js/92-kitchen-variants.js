'use strict';
/* =====================================================================
   92. 🍽️ RECIPE VARIANTS (v1.98): 3 new ways to make each recipe (24 in all), unlocked by her stars on that recipe:
   3 / 6 / 9 stars (🧸 Little rooms: 1 / 2 / 3, as they play Easy only). They share the recipe's stars and coins.
   A variant is {id, icon, name, say, a (its article: 'a ' or ''), want, spread?, ves?, sample}:
   - want: merged into kcWant (section 79) before a station makes its puzzle, through the hooks the 🛎️ orders use
     ({fruit}, {top}, {fill}, {veg}, {shape}, {ice}) and a few of its own: {pool} (the fruit the 🥣 count maker uses),
     {things} (the 🫐 tops maker's topping), {shapes} (the ⭐ cutters on the counter), {cake} (a flavor the 🎂 stack
     must have) and {layers} (how many).
   - spread: the 🖌️ spread's color, picture and word (kcVarSpread, section 85).
   - ves: its own bowl (KC_VES, section 93), drawn by the 🥣 bowl, ✨ plate and 🍨 ice cream stations.
   The dish remembers its variant (`v`), so KC_VAR_ART (section 93) draws it anywhere: the end box, 🍽️ My Dishes, the room, a gift.
   Tapping a recipe whose first variant is unlocked opens the picker (kcVarPick: Classic + 3, locked ones show 🔒 and the
   stars to go); before that the recipe starts straight away, as it always did. 🧊 Chef's Choice can roll an unlocked one
   (kcVarRoll); 🛎️ orders and the 📅 Daily Special are always the classic recipe.
   **Variant ids are saved (in dishes and kitchen.vars): never rename them.** The new foods (KC_FOOD, noSort:1, so the
   🗂️ sorting game never sees them) and the gingerbread cutter (`ginger`) are saved inside dishes too.
   ===================================================================== */

/* ---------- the variants' own food ---------- */
Object.assign(KC_FOOD,{
  raspberry:{name:'raspberry',many:'raspberries',kind:'fruit',col:'red',noSort:1,d:()=>`<path d="M0 15 C-12 12 -14 -4 -8 -12 C-4 -16 4 -16 8 -12 C14 -4 12 12 0 15Z" fill="#e8336b" ${kcL()}/>`
    +[[-5,-7],[3,-8],[-7,1],[1,-1],[7,0],[-3,8],[4,8]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="#ff5c8a"/>`).join('')+`<path d="M-5 -13 L0 -18 L5 -13" fill="#4caf50" ${kcL(2)}/>`},
  blackberry:{name:'blackberry',many:'blackberries',kind:'fruit',col:'purple',noSort:1,d:()=>`<ellipse rx="12" ry="14" fill="#4a2a6a" ${kcL()}/>`
    +[[-5,-7],[3,-8],[-7,1],[1,-1],[7,0],[-3,8],[4,8]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.4" fill="#6b3f99"/>`).join('')+`<circle cx="-4" cy="-6" r="1.6" fill="#fff" opacity=".6"/>`},
  melon:{name:'watermelon ball',many:'watermelon balls',kind:'fruit',col:'red',noSort:1,d:()=>`<circle r="13" fill="#ff5c7a" ${kcL()}/><circle cx="-4" cy="-4" r="3.5" fill="#fff" opacity=".4"/><ellipse cx="4" cy="4" rx="1.6" ry="2.6" fill="#2b2235"/>`},
  honeydew:{name:'honeydew ball',many:'honeydew balls',kind:'fruit',col:'green',noSort:1,d:()=>`<circle r="13" fill="#b9e88a" ${kcL()}/><circle cx="-4" cy="-4" r="3.5" fill="#fff" opacity=".5"/>`},
  cantaloupe:{name:'cantaloupe ball',many:'cantaloupe balls',kind:'fruit',col:'orange',noSort:1,d:()=>`<circle r="13" fill="#ffab5c" ${kcL()}/><circle cx="-4" cy="-4" r="3.5" fill="#fff" opacity=".45"/>`},
  tomato:{name:'tomato',many:'tomatoes',kind:'veg',col:'red',noSort:1,d:()=>`<circle r="15" fill="#ff4d4d" ${kcL()}/><path d="M-7 -13 L0 -9 L7 -13 L3 -16 L0 -20 L-3 -16Z" fill="#3f9a4d" ${kcL(2)}/><circle cx="-6" cy="-3" r="3" fill="#fff" opacity=".45"/>`},
  pumpkin:{name:'pumpkin chunk',many:'pumpkin chunks',kind:'veg',col:'orange',noSort:1,d:()=>`<path d="M-15 -8 Q0 -16 15 -8 L12 12 Q0 16 -12 12Z" fill="#ff8a1c" ${kcL()}/><path d="M-15 -8 Q0 -16 15 -8 Q0 -4 -15 -8Z" fill="#3f9a4d"/><path d="M-5 -6 v14 M5 -6 v14" stroke="#e06a10" stroke-width="2"/>`}
});
Object.assign(PC_TOP_OF,{'pineapple chunk':'pineapple'}); // the 🍍 Sunshine Pizza's topping (🐣 / 🌟)
// 🍪 the gingerbread friend's outline (kcCookie, section 84): head, arms, legs; about 50 × 56
const KC_GINGER='M-6 -10 A11 11 0 1 1 6 -10 H20 A5 5 0 0 1 20 0 H10 L16 22 A5 5 0 0 1 7 26 L0 14 L-7 26 A5 5 0 0 1 -16 22 L-10 0 H-20 A5 5 0 0 1 -20 -10Z';
const kcCookieName=k=>KC_COOKIES[k]?KC_COOKIES[k].name:k==='ginger'?'gingerbread friend':k;

/* ---------- the 24 variants ---------- */
const kcVs=(icon,id,name,say,a,want,more)=>Object.assign({icon,id,name,say,a,want:want||{}},more||{});
const KC_VARIANTS={
  fruit:[
    kcVs('🍓','berryBowl','Berry Bowl','berry bowl','a ',{pool:['strawberry','blueberry','raspberry','blackberry']},{ves:'berry',sample:{f:['strawberry','blueberry','raspberry','blackberry','strawberry','raspberry','blueberry']}}),
    kcVs('🌴','tropical','Tropical Boat','tropical fruit boat','a ',{pool:['mango','pineapple','banana','kiwi']},{ves:'boat',sample:{f:['mango','pineapple','banana','kiwi','mango','pineapple','kiwi']}}),
    kcVs('🍉','melonBasket','Melon Basket','melon basket','a ',{pool:['melon','honeydew','cantaloupe']},{ves:'melon',sample:{f:['melon','honeydew','cantaloupe','melon','honeydew','cantaloupe','melon']}})],
  pancakes:[
    kcVs('🫐','pcBlue','Blueberry Pancakes','blueberry pancakes','',{top:'blueberry'},{sample:{f:['pancake','pancake','pancake'],c:[{k:'blueberry',x:-24,y:-2},{k:'blueberry',x:20,y:3},{k:'blueberry',x:0,y:-6}]}}),
    kcVs('🍫','pcChip','Chocolate Chip Pancakes','chocolate chip pancakes','',{top:'chip'},{sample:{f:['pancake','pancake','pancake'],c:[{k:'chip',x:-24,y:-2},{k:'chip',x:20,y:3},{k:'chip',x:0,y:-6},{k:'chip',x:-8,y:6}]}}),
    kcVs('😊','pcSmile','Smiley Pancakes','smiley pancakes','',{top:'banana'},{sample:{f:['pancake','pancake','pancake'],c:['banana','banana','blueberry','blueberry','blueberry','blueberry'].map(k=>({k,x:0,y:0}))}})],
  sandwich:[
    kcVs('🧀','grilled','Grilled Cheese','grilled cheese sandwich','a ',{fill:'cheese'},{spread:{col:'#ffe08a',em:'🧈',what:'butter'},sample:{f:['cheese','cheese','cut2']}}),
    kcVs('🌈','club','Rainbow Club','rainbow club sandwich','a ',{fill:'lettuce'},{sample:{f:['tomato','cheese','lettuce','cucumber','cut2']}}),
    kcVs('🐻','bear','Bear Bites','bear bite sandwiches','',{fill:'banana'},{spread:{col:'#f2a93b',em:'🍯',what:'honey'},sample:{f:['banana','cut2']}})],
  pizza:[
    kcVs('❤️','heartPizza','Heart Pizza','heart pizza','a ',{top:'pepperoni'},{sample:{f:[],c:[{k:'pepperoni',x:-26,y:-6},{k:'pepperoni',x:22,y:-8},{k:'pepperoni',x:-2,y:12},{k:'olive',x:4,y:-10}]}}),
    kcVs('🌿','veggiePizza','Veggie Patch Pizza','veggie patch pizza','a ',{top:'mushroom'},{spread:{col:'#6fbf4a',em:'🌿',what:'green pesto'},sample:{f:['cut8'],c:[{k:'mushroom',x:-30,y:-8},{k:'mushroom',x:24,y:10},{k:'pepper',x:30,y:-12},{k:'tomato',x:-10,y:12}]}}),
    kcVs('🍍','sunPizza','Sunshine Pizza','sunshine pizza','a ',{top:'pineapple',things:[['pineapple chunk','pineapple chunks']]},{sample:{f:['cut8'],c:[{k:'pineapple',x:-30,y:-8},{k:'pineapple',x:24,y:10},{k:'pineapple',x:30,y:-14},{k:'pineapple',x:-8,y:12}]}})],
  soup:[
    kcVs('🍅','tomatoSoup','Tomato Soup','tomato soup','',{veg:'tomato'},{sample:{f:['tomato','tomato','carrot','tomato','onion']}}),
    kcVs('🎃','pumpkinSoup','Pumpkin Soup','pumpkin soup','',{veg:'pumpkin'},{sample:{f:['pumpkin','pumpkin','carrot','pumpkin','potato']}}),
    kcVs('🍜','noodleSoup','Noodle Soup','noodle soup','',{veg:'carrot'},{sample:{f:['carrot','carrot','broccoli','onion']}})],
  cookies:[
    kcVs('🍬','sugarCookies','Sugar Cookies','sugar cookies','',{},{sample:{f:['heart','star','moon','circle','heart']}}),
    kcVs('🧑‍🍳','gingerFriends','Gingerbread Friends','gingerbread friends','',{shapes:['ginger'],shape:'ginger'},{sample:{f:['ginger','ginger','ginger','ginger','ginger']}}),
    kcVs('🎊','sprinkleCookies','Sprinkle Cookies','sprinkle cookies','',{},{sample:{f:['circle','star','circle','heart','circle']}})],
  sundae:[
    kcVs('🥤','shake','Milkshake','milkshake','a ',{ice:'iceChoc'},{ves:'glass',sample:{f:['iceChoc','iceChoc','iceVanilla'],c:[{k:'cream',x:0,y:-110},{k:'cherry',x:0,y:-122}]}}),
    kcVs('🍧','rainbowSundae','Rainbow Sundae','rainbow sundae','a ',{ice:'iceMint'},{ves:'rainbow',sample:{f:['iceMint','iceBerry','iceVanilla','iceChoc'],c:[{k:'cream',x:-10,y:-96},{k:'cherry',x:0,y:-110}]}}),
    kcVs('🍭','pops','Frozen Pops','frozen pops','',{ice:'iceBerry'},{ves:'mold',sample:{f:['iceBerry','iceMint','iceVanilla'],c:[]}})],
  cake:[
    kcVs('💗','berryCake','Strawberry Dream Cake','strawberry dream cake','a ',{cake:'berry'},{spread:{col:'#ff8fb8',em:'🍓',what:'strawberry frosting'},sample:{f:['berry','vanilla','berry','candle','candle','candle']}}),
    kcVs('🏰','tower','Tall Tower Cake','tall tower cake','a ',{cake:'choc',layers:4},{sample:{f:['choc','vanilla','berry','lemon','candle','candle']}}),
    kcVs('🐰','topper','Buddy Topper Cake','buddy topper cake','a ',{cake:'vanilla'},{sample:{f:['vanilla','lemon','candle','candle','candle','candle']}})]
};
const KC_VAR_IDS=[].concat(...Object.values(KC_VARIANTS).map(L=>L.map(v=>v.id)));
const KC_VAR_OF={}; Object.keys(KC_VARIANTS).forEach(rid=>KC_VARIANTS[rid].forEach((v,i)=>{v.rid=rid;v.i=i;KC_VAR_OF[v.id]=v;}));

/* ---------- unlocking ---------- */
const kcVarNeed=(p,i)=>(bandOf(p)==='little'?[1,2,3]:[3,6,9])[i];
const kcRecStars=(p,rid)=>KC_LVLS.reduce((s,l)=>s+kcStars(p,rid,l),0);
const kcVarOpen=(p,V)=>kcRecStars(p,V.rid)>=kcVarNeed(p,V.i);
const kcVarGet=(rid,v)=>v&&KC_VAR_OF[v]&&KC_VAR_OF[v].rid===rid?KC_VAR_OF[v]:null;
const kcVarOf=ctx=>ctx&&ctx.run&&ctx.run.v?KC_VAR_OF[ctx.run.v]||null:null;
const kcVes=ctx=>{const V=kcVarOf(ctx);return V&&V.ves&&KC_VES[V.ves]||null;};
const kcVarSpread=ctx=>{const V=kcVarOf(ctx);return V&&V.spread?Object.assign({},KC_SPREAD[V.rid],V.spread):null;};
const kcVarSample=V=>({id:'s:'+V.id,r:V.rid,v:V.id,lv:'easy',f:V.sample.f.slice(),c:(V.sample.c||[]).map(t=>Object.assign({},t)),rim:[]});
// names: the run on screen, a saved dish, and what is said ("a tropical fruit boat", "blueberry pancakes")
const kcRunIcon=R=>{const V=R&&R.v&&KC_VAR_OF[R.v];return V?V.icon:R.r.icon;};
const kcRunName=R=>{const V=R&&R.v&&KC_VAR_OF[R.v];return V?V.name:R.r.name;};
const kcRunSay=R=>{const V=R&&R.v&&KC_VAR_OF[R.v];return V?V.a+V.say:'a '+R.r.say;};
const kcVarSay=(rid,v)=>{const V=kcVarGet(rid,v);return V?V.say:kcRecipe(rid).say;};
const kcDishIcon=d=>{const V=d&&d.v&&KC_VAR_OF[d.v];return V?V.icon:(kcRecipe(d&&d.r)||KC_RECIPES[0]).icon;};
const kcDishName=d=>{const V=d&&d.v&&KC_VAR_OF[d.v];return V?V.name:(kcRecipe(d&&d.r)||KC_RECIPES[0]).name;};
function kcVarCooked(p,v){if(KC_VAR_OF[v]&&!p.kitchen.vars.includes(v)) p.kitchen.vars.push(v);}

// the 3 little pictures under a recipe card's stars (faded until unlocked)
function kcVarStrip(p,r){
  const L=KC_VARIANTS[r.id]; if(!L) return '';
  return `<span class="kc-vars">`+L.map(V=>`<i class="${kcVarOpen(p,V)?'on':''}${p.kitchen.vars.includes(V.id)?' made':''}">${V.icon}</i>`).join('')+`</span>`;
}
// 🍽️ which way to make it: Classic + 3 (only once the first is unlocked; otherwise false and the recipe starts)
SPK_FIXED.kcVarPick='Which way do you want to make it? Pick one.';
function kcVarPick(p,r){
  const L=KC_VARIANTS[r.id]; if(!L||!L.some(V=>kcVarOpen(p,V))) return false;
  const pic=d=>`<svg viewBox="-96 -132 192 140" aria-hidden="true">${kcDishG(d)}</svg>`, st=kcRecStars(p,r.id);
  modal(`${r.icon} ${esc(r.name)}: which way?`,`<div class="kc-vpick">`
    +`<button class="kc-vbtn on" data-var="${r.id}:" aria-label="Classic ${esc(r.name)}">${pic(r.sample||null)}<b>⭐ Classic</b></button>`
    +L.map(V=>kcVarOpen(p,V)?`<button class="kc-vbtn on" data-var="${r.id}:${V.id}" aria-label="${esc(V.name)}">${pic(kcVarSample(V))}<b>${V.icon} ${esc(V.name)}</b>${p.kitchen.vars.includes(V.id)?'':'<span class="kc-vnew">✨ New</span>'}</button>`
      :`<button class="kc-vbtn lock" data-var="lock:${V.i}" aria-label="Locked: ${esc(V.name)}. ${kcVarNeed(p,V.i)-st} more stars"><span class="kc-vq">🔒</span><b>${esc(V.name)}</b><span class="kc-vneed">⭐ ${st} / ${kcVarNeed(p,V.i)}</span></button>`).join('')+`</div>`,
    [{text:'✖ Close',cls:'ghost'}]);
  tell(SPK_FIXED.kcVarPick); return true;
}
$('#modal').addEventListener('click',e=>{
  const b=e.target.closest('[data-var]'); if(!b) return;
  const [rid,v]=b.dataset.var.split(':'), p=P(); if(!p) return;
  if(rid==='lock'){SFX.locked();kcPulse(b);tell('Get more stars on this recipe to unlock it!');return;}
  if(!kcRecipe(rid)) return;
  const V=kcVarGet(rid,v); if(V&&!kcVarOpen(p,V)) return;
  closeModal(); SFX.click(); kcStart(rid,kcLvl(p),null,null,V?V.id:null);
});
// 🧊 Chef's Choice: half the time one of her unlocked variants of that recipe (its own random, so the rest stays the same)
function kcVarRoll(p,rid,rr){
  const L=(KC_VARIANTS[rid]||[]).filter(V=>kcVarOpen(p,V)); if(!L.length) return null;
  return rr()<0.5?L[Math.floor(rr()*L.length)].id:null;
}
// the end box: a variant that these stars just unlocked
function kcVarNewHtml(p,rid,fresh){
  if(!fresh) return ''; const now=kcRecStars(p,rid), was=now-fresh;
  const L=(KC_VARIANTS[rid]||[]).filter(V=>{const n=kcVarNeed(p,V.i);return n>was&&n<=now;}); if(!L.length) return '';
  return `<div class="kc-vunlock">🔓 <b>New way to make it!</b>`+L.map(V=>`<span>${V.icon} ${esc(V.name)}</span>`).join('')+`<small>Tap the recipe in the book to pick it.</small></div>`;
}

/* ---------- stickers (Room & Style page) ---------- */
STICKERS.push(
  stk('chefVar','room','🫐','New Way Chef','heart','Make a recipe a new way (they unlock with stars)',1,p=>p.kitchen.vars.length),
  stk('chefVarAll','room','📚','Recipe Explorer','star','Make all 24 new ways of the recipes',24,p=>p.kitchen.vars.length,2)
);
