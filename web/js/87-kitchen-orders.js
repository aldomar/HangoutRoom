'use strict';
/* =====================================================================
   87. 🍳 KITCHEN ORDERS (v1.95): 🛎️ customers at the order window and the 📅 Daily Special
   The Kitchen's order window (data-hot="order") opens the 'order' view of scr-kitchen: a customer at the window with a
   picture order card (a recipe + one thing it must have: KC_WANT) at the room's level, ▶ Cook it! and 🔄 Someone else.
   The order rides along in KC.run.order; stations read its `want` through kcWant(ctx) (section 79) and pass it to their
   maker (count {fruit}, pot {veg}, icecream {ice}, candles {n}, tops {things}/{first}) or use it themselves (the sandwich
   ticket's filling, the cookie cutter's shape). So the dish really has what the customer asked for.
   Serving (kcServe, called by kcFinish): the customer says a happy line, the dish keeps who it was for (dish.who), and the
   order pays KC_ORDER_COINS from p.kitchen.orders (KC_ORDER_DAILY a day, dailyPay). Stars and star coins work as usual.
   📅 The Daily Special: a card at the top of the recipe book. One recipe, customer and want a day (seeded by fpDay()), at
   the room's band level; +KC_SPECIAL_COINS the first time each day (p.kitchen.special = that day). No streak.
   Customers: the six Visitors friends (section 42) + 🐻 Honey and 🐉 Ember, drawn here the same way. Customer ids are saved in
   dishes (dish.who): never rename them. Nothing about a waiting order is saved: it comes from the date and stats.orders.
   ===================================================================== */
const KC_ORDER_COINS=3, KC_ORDER_DAILY=15, KC_SPECIAL_COINS=5;
NAV_PLACES.order={icon:'🛎️',name:'Orders'};
LOCK_HOTS.push('order'); // 🧸 Little mode: orders are Easy recipes with a friend (section 66)

/* ---------- the customers ---------- */
const KC_NEW_CUST={ // feet at 0,0, about 150 tall, like VISIT_FRIENDS
  honey:{name:'Honey',icon:'🐻',color:'#c98b52',d:()=>{const b='#c98b52', l='#f2d2a6';
    return vE(-18,-6,15,8,'#a8703c')+vE(18,-6,15,8,'#a8703c')+vE(-36,-50,11,18,b)+vE(36,-50,11,18,b)+vE(0,-44,36,36,b)+vE(0,-40,22,24,l)
      +`<path d="${heartPath(0,-46,9)}" fill="#ff8cc6"/>`
      +vC(-28,-124,13,b)+vC(28,-124,13,b)+`<circle cx="-28" cy="-124" r="6" fill="${l}"/><circle cx="28" cy="-124" r="6" fill="${l}"/>`
      +vC(0,-98,34,b)+vE(0,-84,17,12,l)+vFace(-104)+`<ellipse cx="0" cy="-89" rx="6" ry="4" fill="#2a1f33"/>`;}},
  ember:{name:'Ember',icon:'🐉',color:'#7ed9a8',d:()=>{const g='#7ed9a8', y='#ffe08a';
    return vP('M18 -20 Q60 -10 66 -42 Q70 -58 56 -62 Q56 -40 16 -36Z',g)+vP('M56 -62 L70 -70 L64 -54Z','#a97cff')
      +vMirror(vP('M-28 -72 Q-70 -104 -80 -68 Q-64 -72 -62 -58 Q-50 -68 -30 -56Z','#a97cff'))
      +vE(-16,-6,13,8,g)+vE(16,-6,13,8,g)+vE(0,-44,32,34,g)+vE(0,-40,19,24,y)
      +[-52,-40,-28].map(v=>`<path d="M-14 ${v} H14" stroke="#e0b84a" stroke-width="3" stroke-linecap="round"/>`).join('')
      +vE(-34,-46,8,14,g)+vE(34,-46,8,14,g)
      +vMirror(vP('M-16 -122 L-26 -146 L-6 -128Z','#ffd166'))+vP('M-7 -130 L0 -144 L7 -130Z','#a97cff')
      +vC(0,-100,30,g)+vE(0,-84,18,11,'#a8ecc6')+vFace(-106)
      +`<circle cx="-5" cy="-82" r="2.2" fill="#2a1f33"/><circle cx="5" cy="-82" r="2.2" fill="#2a1f33"/>`;}}
};
const KC_CUST_IDS=['mochi','boo','flap','hop','bolt','zip','honey','ember'];
const kcCust=id=>KC_NEW_CUST[id]||VISIT_FRIENDS[id]||VISIT_FRIENDS.mochi;
const kcCustSVG=id=>`<svg class="kc-cust" viewBox="-100 -152 200 162" aria-hidden="true"><ellipse cx="0" cy="0" rx="44" ry="9" fill="#00000030"/>${kcCust(id).d()}</svg>`;
// what each one says when the dish arrives (spoken: no emoji, 20 words at most)
const KC_CUST_YUM={
  mochi:['Purr-fect! Thank you!','Mmm, my favorite! Meow!','Yummy in my tummy!'],
  boo:['Boo-tiful! I love it!','So good I could float away!','Wooo, yummy!'],
  flap:['Flap-tastic! Thank you!','Yum! My wings are happy!','Best snack ever!'],
  hop:['Hop hop hooray! Yum!','Ribbit! So tasty!','I could jump for joy!'],
  bolt:['Beep boop! Delicious!','Taste test complete. One hundred percent yummy!','My circuits are so happy!'],
  zip:['Super speedy and super tasty!','Zoom! That was yummy!','Wow, you are a great chef!'],
  honey:['Mmm, so yummy! Big bear hug!','My tummy says thank you!','Yum yum yum!'],
  ember:['Roar! That is delicious!','Toasty and tasty! Thank you!','Yum! A happy little puff of smoke!']
};

/* ---------- what an order can ask for, per recipe ----------
   of(lvl) = the wants that recipe and level can always make; say(w) = words for it; pic(w) = a small drawing (box -30..30). */
const kcCandleN=L=>L==='easy'?[1,2,3,4,5,6]:L==='medium'?[3,4,5,6,7,8]:[4,6,8];
const kcEmo=e=>`<text y="17" text-anchor="middle" font-size="46">${e}</text>`;
const KC_WANT={
  fruit:{of:()=>['strawberry','blueberry','cherry','kiwi'].map(k=>({fruit:k})),say:w=>`a fruit salad with ${KC_FOOD[w.fruit].many}`,pic:w=>kcFood(w.fruit,0,0,1.25)},
  pancakes:{of:()=>['blueberry','strawberry','chip','banana'].map(k=>({top:k})),say:w=>`pancakes with ${KC_TOPS[w.top].many}`,pic:w=>kcTop(w.top,0,0,2.2)},
  sandwich:{of:()=>KC_FILLINGS.map(k=>({fill:k})),say:w=>`a sandwich with ${KC_LAYERS[w.fill].name}`,pic:w=>kcEmo(KC_LAYERS[w.fill].icon)},
  pizza:{of:L=>(L==='hard'?['mushroom','olive','pepper','tomato','pineapple']:['pepperoni','mushroom','olive']).map(k=>({top:k})),
    say:w=>`a pizza with ${KC_TOPS[w.top].many}`,pic:w=>kcTop(w.top,0,0,2.2)},
  soup:{of:()=>KC_POT_VEG.map(k=>({veg:k})),say:w=>`soup with ${KC_FOOD[w.veg].many}`,pic:w=>kcFood(w.veg,0,0,1.25)},
  cookies:{of:()=>Object.keys(KC_COOKIES).map(k=>({shape:k})),say:w=>`${KC_COOKIES[w.shape].name} cookies`,pic:w=>kcCookie(w.shape,0,0,0.85)},
  sundae:{of:()=>KC_ICE.map(k=>({ice:k})),say:w=>`a sundae with ${KC_FOOD[w.ice].flavor} ice cream`,pic:w=>kcFood(w.ice,0,4,1.3)},
  cake:{of:L=>kcCandleN(L).map(n=>({candles:n})),say:w=>`a cake with ${w.candles} ${w.candles===1?'candle':'candles'}`,
    pic:w=>`<text y="-2" text-anchor="middle" font-size="30">🕯️</text><text y="26" text-anchor="middle" font-size="26" font-weight="900" fill="#3a2a3f">×${w.candles}</text>`}
};

/* ---------- making an order ---------- */
// the 📅 Special's level: the room's band (🧸/🐣 Easy, ⭐ Medium, 🔥 Hard), so it is the same all day
const kcSpecialLvl=p=>lockOn()?'easy':({little:'easy',easy:'easy',normal:'medium',challenge:'hard'})[bandOf(p)]||'easy';
function kcOrderMake(p,special){
  const day=fpDay(), lvl=special?kcSpecialLvl(p):kcLvl(p);
  const seed=special?`special:${day}`:`order:${day}:${p.stats.orders||0}:${KC.skip||0}`, r=brRand(seed);
  const rid=kcPick(r,KC_RECIPES.filter(x=>!x.soon&&KC_WANT[x.id])).id, who=kcPick(r,KC_CUST_IDS), want=kcPick(r,KC_WANT[rid].of(lvl));
  return {seed,rid,lvl,who,want,special:!!special};
}
const kcOrderSay=o=>KC_WANT[o.rid].say(o.want);
const kcOrderLine=o=>(o.special?"Today's special! ":'')+`${kcCust(o.who).name} would like ${kcOrderSay(o)}. Tap cook it!`;
const kcOrderLeft=p=>dayLeft(p.kitchen.orders,KC_ORDER_DAILY);

/* ---------- the order window view ---------- */
function kcOrderOpen(){KC.view='order';KC.skip=0;KC.order=null;show('kitchen');}
function kcOrderView(special){
  const p=P(); if(!p) return; kcStop(); KC.run=null; KC.order=kcOrderMake(p,special); kcViews('order');
  const o=KC.order, C=kcCust(o.who), r=kcRecipe(o.rid), lvl=kcLvl(p), done=p.kitchen.special===fpDay();
  const tabs=special?'':`<div class="tabs" id="kcTabs">`+KC_LVLS.map(l=>`<button class="tab${l===lvl?' on':''}" data-lvl="${l}">${KC_LV_ICON[l]} <span>${KC_LV_NAME[l]}</span></button>`).join('')+`</div>`;
  const note=special?(done?"✔ Done today! Cook it again just for fun.":`📅 +${KC_SPECIAL_COINS} 🪙 the first time today`)
    :(kcOrderLeft(p)?`🛎️ +${KC_ORDER_COINS} 🪙 for each order`:'🛎️ Order coins are done for today. Stars still pay!');
  $('#kcBook').innerHTML=tabs+`<div class="kc-order"><div class="kc-window">${kcCustSVG(o.who)}</div>`
    +`<div class="kc-ocard" aria-label="Order card"><b class="kc-oname">🧾 ${C.icon} ${esc(C.name)}</b>`
    +`<div class="kc-opics"><svg viewBox="-96 -132 192 140" aria-hidden="true">${kcDishG(r.sample||null)}</svg><span>+</span>`
    +`<svg class="kc-owant" viewBox="-30 -30 60 60" aria-hidden="true">${KC_WANT[o.rid].pic(o.want)}</svg></div>`
    +`<p>${r.icon} ${esc(kcCap(kcOrderSay(o)))}</p><span class="kc-olv">${KC_LV_ICON[o.lvl]} ${KC_LV_NAME[o.lvl]}</span></div></div>`
    +`<div class="kc-obtns"><button class="btn pink kc-cook" id="kcCook" aria-label="Cook it">▶ <span class="tn">Cook it!</span></button>`
    +(special?'':`<button class="btn ghost kc-tool" id="kcSkip" aria-label="Someone else">🔄 <span class="tn">Someone else</span></button>`)+`</div>`
    +`<p class="kc-onote">${note}</p>`;
}
$('#kcBook').addEventListener('click',e=>{
  if(e.target.closest('#kcCook')){const o=KC.order;if(!o)return;SFX.click();kcStart(o.rid,o.lvl,o);return;}
  if(e.target.closest('#kcSkip')){SFX.click();KC.skip=(KC.skip||0)+1;kcOrderView(false);return;}
  if(e.target.closest('[data-special]')){SFX.click();kcOrderView(true);}
});
// the 📅 card at the top of the recipe book (kcBook, section 79)
function kcSpecialCard(p){
  const o=kcOrderMake(p,true), r=kcRecipe(o.rid), done=p.kitchen.special===fpDay();
  return `<button class="kc-special${done?' done':''}" data-special="1" aria-label="Today's special: ${esc(r.name)}">`
    +`<span class="kc-sp-t">📅 Today's Special</span><svg viewBox="-96 -132 192 140" aria-hidden="true">${kcDishG(r.sample||null)}</svg>`
    +`<svg class="kc-owant" viewBox="-30 -30 60 60" aria-hidden="true">${KC_WANT[o.rid].pic(o.want)}</svg>`
    +`<span class="kc-sp-n">${kcCust(o.who).icon} ${KC_LV_ICON[o.lvl]}</span><b>${done?'✔':`+${KC_SPECIAL_COINS} 🪙`}</b></button>`;
}

/* ---------- serving (called by kcFinish) ---------- */
function kcServe(p,R,dish){
  const o=R.order, C=kcCust(o.who); dish.who=o.who;
  p.stats.orders=(p.stats.orders||0)+1;
  let c=0;
  if(o.special){p.stats.specials=(p.stats.specials||0)+1;if(p.kitchen.special!==fpDay()){p.kitchen.special=fpDay();c=KC_SPECIAL_COINS;}}
  else c=dailyPay(p.kitchen.orders,KC_ORDER_DAILY,KC_ORDER_COINS);
  if(c) earn(c,o.special?'📅':'🛎️',innerWidth/2,innerHeight/2-70);
  const yum=KC_CUST_YUM[o.who]||KC_CUST_YUM.mochi;
  const line=o.who==='ember'&&dish.f.includes('crispy')?'Extra crispy! My favorite! Roar!':yum[Math.floor(R.rnd()*yum.length)];
  return {c,line:`${C.name} says: ${line}`,
    html:`<div class="kc-served">${kcCustSVG(o.who)}<p class="kc-bub">💬 ${esc(line)}</p></div>`};
}

/* ---------- stickers (Room & Style page) + the pet notices ---------- */
STICKERS.push(
  stk('chefOrder','room','🛎️','Happy Customer','heart','Cook an order for a friend at the 🛎️ order window',1,p=>p.stats.orders||0),
  stk('chefSpecial','room','📅','Special of the Day','star',"Cook the 📅 Daily Special (it's at the top of the recipe book)",1,p=>p.stats.specials||0)
);
NT_LINES.push([ntS('orders'),1,n=>['You made a friend so happy! 🛎️','Order up! What a chef! 🍳','Can I order something too? 🐾']]);
