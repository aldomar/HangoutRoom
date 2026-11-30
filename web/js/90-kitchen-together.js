'use strict';
/* =====================================================================
   90. 👯 COOKING TOGETHER + 🎁 DISH GIFTS (v1.97)
   The recipe book's 👯 button picks a partner (tgPick('kitchen'), section 43), then a way to cook (kcDuoMode):
   - 🤝 Together (mode 'coop'): one recipe, taking turns station by station (player 1 does the 1st, 3rd… step).
   - 🏁 Cook-off (mode 'off'): player 1 cooks the whole recipe, then player 2 cooks the same one (new numbers);
     a customer tastes both and gives each a different ribbon (KC_DUO_TITLES), so both always win something.
   KC.duo = {mode, players, round, res} lasts while the book is open (the 👯 banner's ✖ ends it, and so does leaving the
   Kitchen). kcStart copies it into KC.run.duo; kcNext shows whose turn it is (#kcTurn, kcDuoStep) and says the name
   before the prompt (kcDuoSay). kcFinish hands a two-player recipe to kcDuoFinish: like every two-player game it pays
   through tgPay only and never changes stars, bests, the Dish Book or stats.cooked. 🧸 Little mode hides the 👯 button.
   🎁 Dish gifts: a dish in 🍽️ My Dishes can be given (a copy) to another room on this tablet: a gift {kind:'decor',
   type:'dish', dish} in its inbox (section 32 opens it into a `dish` decoration). Gift codes can't carry a dish.
   ===================================================================== */
const KC_DUO_TITLES=[['🥇','Yummiest'],['🎀','Prettiest'],['🌈','Most colorful'],['💡','Most creative'],['✨','Neatest'],['🤪','Silliest'],['😋','Most delicious'],['🧡','Coziest']];

/* ---------- picking a partner and a way to cook ---------- */
function kcDuoMode(){
  const pl=tgPlayers(); if(!pl) return;
  modal('👯 How do you want to cook?',`<div class="kc-duopick">`
    +`<button class="btn pink kc-duom" data-duom="coop" aria-label="Take turns"><span class="kc-dm-i">🤝</span><b>Take turns</b><small>One recipe, a step each</small></button>`
    +`<button class="btn ghost kc-duom" data-duom="off" aria-label="Cook-off"><span class="kc-dm-i">🏁</span><b>Cook-off</b><small>You each make it, a friend tastes</small></button></div>`,
    [{text:'✖ Not now',cls:'ghost'}]);
}
$('#modal').addEventListener('click',e=>{
  const b=e.target.closest('[data-duom]'); if(!b) return;
  const pl=tgPlayers(); if(!pl) return;
  KC.duo={mode:b.dataset.duom,players:pl,round:0,res:[]}; closeModal(); SFX.happy(); kcBook();
});
const kcDuoName=(d,i)=>d.players[i].name;
// the banner at the top of the recipe book while cooking together
function kcDuoBanner(){
  const d=KC.duo; if(!d) return '';
  return `<div class="kc-duob">${tgFace(d.players[0])}<span>${d.mode==='coop'?'🤝':'🏁'}</span>${tgFace(d.players[1])}`
    +`<b>${esc(d.players[0].name)} + ${esc(d.players[1].name)}: ${d.mode==='coop'?'take turns':'cook-off'}</b>`
    +`<button class="btn ghost kc-duox" id="kcDuoOff" aria-label="Stop cooking together">✖</button></div>`;
}
const kcDuoBtn=()=>KC.duo?'':`<button class="btn ghost kc-dishbtn kc-duobtn" id="kcDuoBtn" aria-label="Cook together">👯 <span class="tn">Cook together</span></button>`;
$('#kcBook').addEventListener('click',e=>{
  if(KC.view!=='book') return;
  if(e.target.closest('#kcDuoBtn')){if(lockOn())return;tgPick('kitchen');return;}
  if(e.target.closest('#kcDuoOff')){SFX.click();KC.duo=null;kcBook();}
});

/* ---------- whose turn (called by kcStart / kcNext / ctx.say in section 79) ---------- */
const kcDuoOf=(R,i)=>R.duo?(R.duo.mode==='coop'?R.duo.players[i%2]:R.duo.players[R.duo.round]):null;
function kcDuoStep(R){
  let c=$('#kcTurn'); const pl=R&&R.duo?kcDuoOf(R,R.i):null;
  if(!pl){if(c)c.remove();return;}
  if(!c){c=document.createElement('span');c.id='kcTurn';c.className='kc-turn';$('#kcSteps').before(c);}
  c.style.setProperty('--tc',pl.color); c.innerHTML=`${tgFace(pl)}<b>${esc(pl.name)}</b>`;
  c.classList.remove('kc-turn-pop'); void c.offsetWidth; c.classList.add('kc-turn-pop');
}
// "Mia! Wash the peach…" (only when the line still fits in 20 words)
function kcDuoSay(R,spoken){
  const pl=R&&R.duo?kcDuoOf(R,R.i):null; if(!pl||!spoken) return spoken;
  const t=`${pl.name}! ${spoken}`; return t.split(/\s+/).length<=20?t:spoken;
}

/* ---------- the end of a two-player recipe ---------- */
function kcDuoFinish(p,R){
  const d=R.duo, D=KC.duo||d, dish={id:uid(),r:R.r.id,lv:R.lvl,f:R.dish.f.slice(0,18),c:R.dish.c.slice(0,16),rim:R.dish.rim.slice(0,KC_RIM_N),at:Date.now(),...(R.v?{v:R.v}:{})};
  const stars=kcStarsFor(R.lvl,R.miss), pic=x=>`<svg viewBox="-96 -132 192 140" aria-hidden="true">${kcDishG(x)}</svg>`;
  const st=n=>`<div class="kc-endst">${[1,2,3].map(k=>`<i class="${n>=k?'on':''}">⭐</i>`).join('')}</div>`;
  SFX.cheer();
  if(d.mode==='coop'){
    const pay=tgPay(d.players,'kitchen');
    KC.line=`Great teamwork, ${d.players[0].name} and ${d.players[1].name}! You made ${kcRunSay(R)} together!`;
    endBox({title:`🤝 ${esc(kcRunName(R))}`,
      body:`<div class="kc-end">${pic(dish)}${st(stars)}<div class="kc-duoend">${tgFace(d.players[0])}<span>🤝</span>${tgFace(d.players[1])}</div>`
        +`<p class="kc-fact">Great teamwork, you two! 🎉</p>${pay}</div>`,
      back:{to:'recipes',on:kcBook},mid:[{text:'🍽️ Put it out',on:()=>{kcPutOut(dish);kcBook();}}],
      go:{text:'🔁 Again',on:()=>kcStart(R.r.id,R.lvl,null,null,R.v)}});
    tell(KC.line); return;
  }
  // 🏁 cook-off
  D.res=(D.round?D.res:[]).concat([{dish,stars}]);
  if(!D.round){
    const n2=kcDuoName(D,1);
    KC.line=`${kcDuoName(D,0)} is done! Now it is ${n2}'s turn to make the same recipe.`;
    endBox({title:`🏁 ${esc(kcDuoName(D,0))} is done!`,
      body:`<div class="kc-end">${pic(dish)}${st(stars)}<p class="kc-fact">Now it's ${tgFace(D.players[1])} <b>${esc(n2)}</b>'s turn! Same recipe, new numbers.</p></div>`,
      back:{to:'recipes',on:()=>{D.round=0;D.res=[];kcBook();}},
      go:{text:`▶ ${esc(n2)}`,on:()=>{D.round=1;kcStart(R.r.id,R.lvl,null,null,R.v);}}});
    tell(KC.line); return;
  }
  const rr=brRand(R.seed+':judge'), who=kcPick(rr,KC_CUST_IDS), C=kcCust(who), T=kcShuf(rr,KC_DUO_TITLES).slice(0,2), pay=tgPay(D.players,'kitchen');
  KC.line=`${C.name} tasted both! ${D.players[0].name}'s is the ${T[0][1].toLowerCase()}, and ${D.players[1].name}'s is the ${T[1][1].toLowerCase()}!`;
  endBox({title:'🏁 Cook-off!',
    body:`<div class="kc-off">`+D.players.map((pl,i)=>`<div class="kc-offc" style="--tc:${pl.color}">${tgFace(pl)}<b>${esc(pl.name)}</b>${pic(D.res[i].dish)}${st(D.res[i].stars)}`
        +`<span class="kc-ribbon">${T[i][0]} ${esc(T[i][1])}</span></div>`).join('')+`</div>`
      +`<div class="kc-served">${kcCustSVG(who)}<p class="kc-bub">💬 Both are yummy! You're both chefs!</p></div>${pay}`,
    back:{to:'recipes',on:()=>{D.round=0;D.res=[];kcBook();}},
    go:{text:'🔁 Again',on:()=>{D.round=0;D.res=[];kcStart(R.r.id,R.lvl,null,null,R.v);}}});
  D.round=0;
  tell(KC.line);
}

/* ---------- 🎁 giving a dish (from 🍽️ My Dishes) ---------- */
function kcDishGive(d){
  const p=P(); if(!p||!d) return; const qs=others(p); if(!qs.length) return; SFX.click();
  modal('🎁 Who is it for?',`<div class="gv-who" id="kcGiveWho">`+qs.map(q=>`<button class="btn ghost" data-to="${q.id}" style="border-color:${ROOM_COLORS[q.color]||'var(--line)'}"><span>${esc(q.badge||'🐰')}</span>${esc(q.name)}</button>`).join('')+`</div>`,
    [{text:'✖ Not now',cls:'ghost'}]);
  $('#kcGiveWho').onclick=e=>{const b=e.target.closest('[data-to]');if(!b)return;const q=DB.profiles.find(x=>x.id===b.dataset.to);if(!q)return;SFX.click();
    modal(`Give your ${esc(kcDishName(d))} to ${esc(q.name)}?`,`<div class="gv-ask"><svg viewBox="-96 -132 192 140">${kcDishG(d)}</svg><span>➜</span>${esc(q.badge||'🐰')}</div>`,
      [{text:'✖ No',cls:'ghost'},{text:'✔ Give it!',cls:'pink',on:()=>kcDishSend(p,q,d)}]);};
}
function kcDishSend(p,q,d){
  const dish={id:uid(),r:d.r,lv:d.lv,f:d.f.slice(),c:d.c.map(t=>Object.assign({},t)),rim:(d.rim||[]).slice(),at:Date.now(),...(d.v?{v:d.v}:{})};
  q.gifts.push({id:uid(),from:p.name,badge:p.badge||'🐰',kind:'decor',type:'dish',dish,at:Date.now()});
  p.stats.gifts++; p.stats.dishGifts=(p.stats.dishGifts||0)+1; save(); SFX.buy(); checkStickers();
  toast(`🎁 Sent to ${q.name}! They'll find it in their room. You still have yours.`);
}

/* ---------- stickers (Room & Style page) ---------- */
STICKERS.push(
  stk('chefDuo','room','👯','Kitchen Team','heart','Cook together with a friend (👯 in the recipe book)',1,p=>(p.duo&&p.duo.kitchen)||0),
  stk('chefGift','room','🎁','Sharing Chef','scallop','Give a dish from 🍽️ My Dishes to another room',1,p=>p.stats.dishGifts||0)
);
