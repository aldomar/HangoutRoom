'use strict';
/* =====================================================================
   88. 🧊 CHEF'S CHOICE (v1.96): the Kitchen's fridge picks a recipe, a level and a twist
   The fridge (data-hot="fridge") opens KC.view 'choice' (drawn in #kcBook): a random recipe at a level near the room's band
   (kcChoiceLvl: mostly the band's level, sometimes one easier or harder; 🧸 Little mode always Easy) and one twist.
   🎲 Roll again picks another; ▶ Cook it plays the recipe through kcStart(rid, lvl, null, twist). The twists are just for fun:
   they never change stars or coins (a Chef's Choice recipe pays like any other, section 79).
   - 🌈 Silly: the food on the stage turns funny colors (one CSS hue-rotate per station, #kcPlay.silly; nothing redrawn).
   - ⏱️ Speed: a stopwatch counts UP while she cooks (never down, nothing is lost); the end box shows the time and her best
     (p.kitchen.fast[recipe][level], ms). It stops while ⏸️ paused, a box is open or the app is hidden. Not in 🧸 Little rooms.
   - 🤫 Mystery: the recipe gets two extra steps, 'secret' first (she picks a secret ingredient from KC_SILLY) and 'guess'
     last (a customer tastes and guesses; she answers 👍 / 👎). Neither step can be missed.
   KC_SILLY (also used by 🎨 Messy Kitchen, section 89): silly foods drawn in code, in the same box as KC_FOOD (about ±20).
   Their ids are not saved anywhere yet; twist ids ('silly' 'speed' 'mystery') are not saved either.
   ===================================================================== */
NAV_PLACES.fridge={icon:'🧊',name:"Chef's Choice"};
LOCK_HOTS.push('fridge'); // 🧸 Little mode: always Easy, and no ⏱️ stopwatch
KC_ICON.secret='🤫'; KC_ICON.guess='🤔';

/* ---------- silly foods ---------- */
const KC_SILLY={
  pickle:{icon:'🥒',name:'pickle',many:'pickles',d:()=>`<path d="M-8 -16 Q4 -22 9 -10 Q14 6 6 16 Q-4 22 -9 10 Q-14 -4 -8 -16Z" fill="#7fbf4a" ${kcL()}/>`
    +[[-2,-10],[3,-2],[-3,5],[2,11]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.8" fill="#4f8a2a"/>`).join('')},
  chili:{icon:'🌶️',name:'chili pepper',many:'chili peppers',d:()=>`<path d="M-14 -10 Q0 -6 8 4 Q14 12 10 18 Q-2 14 -10 2 Q-16 -6 -14 -10Z" fill="#e8343c" ${kcL()}/>`
    +`<path d="M-14 -10 Q-18 -14 -14 -18 Q-10 -16 -10 -12Z" fill="#4caf50" ${kcL(2)}/>`},
  marshmallow:{icon:'☁️',name:'marshmallow',many:'marshmallows',d:()=>`<rect x="-12" y="-12" width="24" height="24" rx="8" fill="#fff" ${kcL()}/><path d="M-12 -4 H12" stroke="#ffd1ea" stroke-width="3"/>`},
  popcorn:{icon:'🍿',name:'popcorn',many:'popcorn',d:()=>[[-6,-4,8],[6,-6,8],[0,5,9],[-8,7,6],[8,6,6]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fff6d8" ${kcL(2)}/>`).join('')
    +`<circle cx="0" cy="5" r="3" fill="#ffd166"/>`},
  worm:{icon:'🪱',name:'gummy worm',many:'gummy worms',d:()=>`<path d="M-16 6 Q-10 -10 -2 2 Q6 14 14 -4" fill="none" stroke="#2b2235" stroke-width="10" stroke-linecap="round"/>`
    +`<path d="M-16 6 Q-10 -10 -2 2 Q6 14 14 -4" fill="none" stroke="#ff8cc6" stroke-width="6" stroke-linecap="round"/><path d="M-6 -2 Q-2 4 2 8" fill="none" stroke="#8ff0d0" stroke-width="6" stroke-linecap="round"/>`},
  lemon:{icon:'🍋',name:'lemon slice',many:'lemon slices',d:()=>`<circle r="14" fill="#ffe14d" ${kcL()}/><circle r="10" fill="#fff6a8"/>`
    +[0,60,120,180,240,300].map(a=>`<path d="M0 0 L${(10*Math.cos(a*Math.PI/180)).toFixed(1)} ${(10*Math.sin(a*Math.PI/180)).toFixed(1)}" stroke="#ffe14d" stroke-width="2"/>`).join('')},
  donut:{icon:'🍩',name:'tiny donut',many:'tiny donuts',d:()=>`<circle r="14" fill="#e0a060" ${kcL()}/><circle r="11" fill="#ff9cc8"/><circle r="4.5" fill="#fff6e8" ${kcL(2)}/>`
    +[[-7,-5,'#8ff0d0'],[6,-7,'#ffd166'],[7,5,'#a97cff'],[-6,7,'#fff']].map(([x,y,c])=>`<rect x="${x-3}" y="${y-1}" width="6" height="2.4" rx="1.2" fill="${c}"/>`).join('')},
  fishy:{icon:'🐟',name:'fish cracker',many:'fish crackers',d:()=>`<path d="M-14 0 Q-4 -12 8 -4 L16 -10 L14 0 L16 10 L8 4 Q-4 12 -14 0Z" fill="#ffb347" ${kcL()}/><circle cx="-6" cy="-2" r="2" fill="#2b2235"/>`}
};
const KC_SILLY_IDS=Object.keys(KC_SILLY);
function kcSilly(id,x,y,k){const F=KC_SILLY[id]||KC_SILLY.pickle;return `<g transform="translate(${x} ${y}) scale(${k||1})">${F.d()}</g>`;}

/* ---------- the twists ---------- */
const KC_TWISTS={
  silly:{icon:'🌈',name:'Silly Colors',say:'The food comes in silly colors!',line:'The food comes in funny colors!'},
  speed:{icon:'⏱️',name:'Speed Round',say:'How fast can you cook it?',line:'A stopwatch counts how fast you cook. No rush!'},
  mystery:{icon:'🤫',name:'Mystery Ingredient',say:'Add a secret ingredient!',line:'Pick a secret ingredient. Can a friend guess it?'}
};
const KC_TWIST_IDS=Object.keys(KC_TWISTS);
const kcTwistsFor=p=>bandOf(p)==='little'||lockOn()?['silly','mystery']:KC_TWIST_IDS; // no stopwatch for the littlest

// a level near the room's band: 🐣 / 🌟 / 🧠, sometimes one step easier or harder
function kcChoiceLvl(p,r){
  const L=KC_LVLS, i=L.indexOf(kcSpecialLvl(p)); if(lockOn()) return 'easy';
  const x=r(), j=x<0.6?i:x<0.8?i-1:i+1; return L[Math.max(0,Math.min(2,j))];
}
function kcChoiceMake(p){
  KC.rolls=(KC.rolls||0)+1;
  const r=brRand(window.KC_TEST_SEED?`${KC_TEST_SEED}:choice:${KC.rolls}`:`choice:${Date.now()}:${Math.random()}`);
  const last=KC.choice&&KC.choice.rid, list=KC_RECIPES.filter(x=>!x.soon&&x.id!==last);
  const c={rid:kcPick(r,list).id,lvl:kcChoiceLvl(p,r),twist:kcPick(r,kcTwistsFor(p))};
  c.v=kcVarRoll(p,c.rid,brRand((window.KC_TEST_SEED||Date.now())+':var:'+KC.rolls)); // 🍽️ sometimes one of her variants (section 92)
  return c;
}
const kcChoiceLine=c=>`Chef's choice! ${kcCap(kcVarSay(c.rid,c.v))} on ${KC_LV_NAME[c.lvl]}. ${KC_TWISTS[c.twist].say} Tap cook it!`;

/* ---------- the fridge view ---------- */
function kcChoiceOpen(){KC.view='choice';KC.choice=null;show('kitchen');}
function kcChoiceView(roll){
  const p=P(); if(!p) return; kcStop(); KC.run=null;
  if(roll||!KC.choice) KC.choice=kcChoiceMake(p);
  kcViews('choice');
  const c=KC.choice, r=kcRecipe(c.rid), V=kcVarGet(c.rid,c.v), T=KC_TWISTS[c.twist];
  $('#kcBook').innerHTML=`<div class="kc-fridge">`
    +`<div class="kc-ocard kc-ccard"><b class="kc-oname">${V?V.icon:r.icon} ${esc(V?V.name:r.name)}</b>`
    +`<svg class="kc-cpic" viewBox="-96 -132 192 140" aria-hidden="true">${kcDishG(V?kcVarSample(V):r.sample||null)}</svg>`
    +`<span class="kc-olv">${KC_LV_ICON[c.lvl]} ${KC_LV_NAME[c.lvl]}</span></div>`
    +`<div class="kc-twist"><span class="kc-tw-i" aria-hidden="true">${T.icon}</span><b>${esc(T.name)}</b><p>${esc(T.line)}</p></div></div>`
    +`<div class="kc-obtns"><button class="btn pink kc-cook" id="kcChCook" aria-label="Cook it">▶ <span class="tn">Cook it!</span></button>`
    +`<button class="btn ghost kc-tool" id="kcChRoll" aria-label="Roll again">🎲 <span class="tn">Roll again</span></button></div>`
    +`<p class="kc-onote">🧊 Twists are just for fun: stars and coins work the same.</p>`;
}
$('#kcBook').addEventListener('click',e=>{
  if(KC.view!=='choice') return;
  if(e.target.closest('#kcChCook')){const c=KC.choice;if(!c)return;SFX.click();kcStart(c.rid,c.lvl,null,c.twist,c.v);return;}
  if(e.target.closest('#kcChRoll')){SFX.pop();kcChoiceView(true);}
});

/* ---------- 🌈 silly colors + ⏱️ the stopwatch (called by kcNext / kcStart / kcStop / kcFinish in section 79) ---------- */
function kcTwistStep(R){
  const pl=$('#kcPlay'); pl.classList.toggle('silly',R.twist==='silly');
  if(R.twist==='silly') pl.style.setProperty('--kc-hue',Math.round(60+brRand(R.seed+':hue:'+R.i)()*240)+'deg');
  kcClockShow(R);
}
const kcClockText=ms=>{const s=Math.floor(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;};
function kcClockShow(R){
  let c=$('#kcClock');
  if(!R||R.twist!=='speed'){if(c)c.remove();return;}
  if(!c){c=document.createElement('span');c.id='kcClock';c.className='kc-clock';c.setAttribute('aria-label','Stopwatch');$('#kcHint').before(c);}
  c.textContent='⏱️ '+kcClockText(R.ms||0);
}
function kcClockStart(R){
  clearInterval(KC.clock); if(!R||R.twist!=='speed') return; R.ms=0;
  KC.clock=setInterval(()=>{
    if(KC.run!==R||R.done||cur!=='kitchen'){clearInterval(KC.clock);return;}
    if(NAV_HOLD.on||document.hidden||!$('#modal').classList.contains('hidden')) return; // paused: the clock waits too
    R.ms+=250; if(R.ms%1000===0) kcClockShow(R);
  },250);
}
function kcClockStop(){clearInterval(KC.clock);}
// the end box line for a twist (and the ⏱️ best, saved per recipe and level)
function kcTwistEnd(p,R){
  if(!R.twist) return '';
  p.stats.choice=(p.stats.choice||0)+1;
  const T=KC_TWISTS[R.twist];
  if(R.twist!=='speed') return `<p class="kc-twend">${T.icon} ${esc(T.name)}!</p>`;
  const F=p.kitchen.fast[R.r.id]=Object.assign({},p.kitchen.fast[R.r.id]), was=F[R.lvl]||0, ms=Math.max(1000,R.ms||0);
  const best=!was||ms<was; if(best) F[R.lvl]=ms;
  return `<p class="kc-twend">⏱️ ${kcClockText(ms)}${best?(was?' · ⚡ New best!':' · ⚡ Your first time!'):` · Best: ${kcClockText(was)}`}</p>`;
}

/* ---------- 🤫 the mystery steps ---------- */
KC_STATIONS.secret={start(ctx){
  const R=ctx.run, r=brRand(R.seed+':secret'), opts=kcShuf(r,KC_SILLY_IDS).slice(0,4); let fixed=false;
  R.secretOpts=opts;
  kcSvgIn(ctx,`<g transform="translate(400 300)"><ellipse cx="0" cy="150" rx="140" ry="16" fill="#00000022"/>`
    +`<rect x="-110" y="-120" width="220" height="260" rx="40" fill="#e9f6ff" ${kcL(5)}/><rect x="-80" y="-150" width="160" height="40" rx="12" fill="#a97cff" ${kcL(5)}/>`
    +`<text x="0" y="40" text-anchor="middle" font-size="120">❓</text></g>`,[200,120,400,360]);
  ctx.tools.innerHTML=`<div class="kc-tops">`+opts.map(k=>`<button class="btn ghost kc-topbtn kc-sillybtn" data-sec="${k}" aria-label="${esc(KC_SILLY[k].name)}"><svg viewBox="-24 -24 48 48" aria-hidden="true">${kcSilly(k,0,0,1)}</svg></button>`).join('')+`</div>`;
  const pick=k=>{if(fixed)return;fixed=true;ctx.touch();R.secret=k;SFX.pop();
    ctx.stage.querySelector('text').textContent='🤫';ctx.done();};
  ctx.tools.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>pick(b.dataset.sec));
  ctx.say('🤫 Pick a secret ingredient! Shh, don\'t tell!','Pick a secret ingredient! Shh, do not tell anyone!');
  return {stop(){},auto(){pick(opts[0]);},hint(){kcPulse(ctx.tools.querySelector('.kc-tops'));tell('Tap one silly food. It is your secret!');}};
}};
KC_STATIONS.guess={start(ctx){
  const R=ctx.run, r=brRand(R.seed+':guess'), who=kcPick(r,KC_CUST_IDS), C=kcCust(who), sec=R.secret||'pickle';
  const opts=kcShuf(r,(R.secretOpts||[sec]).filter(k=>k!==sec)).slice(0,2); opts.splice(kcInt(r,0,opts.length),0,sec); // the secret is guess 1, 2 or 3
  let n=0, fixed=false; R.guessWho=who;
  const draw=(face,words)=>{
    kcSvgIn(ctx,`<g transform="translate(270 470) scale(2.2)">${kcCust(who).d()}</g><text x="130" y="170" font-size="70" text-anchor="middle">${face}</text>`
      +`<g transform="translate(560 150)"><rect x="-200" y="-70" width="400" height="140" rx="30" fill="#fff" ${kcL(4)}/><path d="M-170 60 L-210 110 L-120 66Z" fill="#fff" ${kcL(4)}/>`
      +`<rect x="-196" y="-66" width="392" height="132" rx="28" fill="#fff"/>`
      +(words?'':`<g transform="translate(0 0) scale(2.2)">${kcSilly(opts[n],0,0,1)}</g><text x="90" y="24" font-size="64" text-anchor="middle" font-weight="900" fill="#3a2a3f">?</text>`)
      +(words?`<text x="0" y="12" font-size="30" font-weight="800" text-anchor="middle" fill="#3a2a3f">${esc(words)}</text>`:'')+`</g>`,[150,40,600,440]);
  };
  const ask=()=>{draw('🤔');const F=KC_SILLY[opts[n]];
    ctx.tools.innerHTML=`<div class="kc-obtns"><button class="btn pink kc-cook" data-yes="1" aria-label="Yes">👍 <span class="tn">Yes!</span></button><button class="btn ghost kc-tool" data-yes="0" aria-label="No">👎 <span class="tn">No!</span></button></div>`;
    ctx.tools.querySelectorAll('[data-yes]').forEach(b=>b.onclick=()=>answer(b.dataset.yes==='1'));
    ctx.say(`🤔 ${C.name}: "Mmm… is it a ${F.name}?"`,`${C.name} tastes it. Is the secret a ${F.name}? Tap yes or no.`);};
  const answer=yes=>{
    if(fixed) return; ctx.touch();
    if(yes){fixed=true;SFX.cheer();draw('🤩',`I guessed it! ${kcCap(KC_SILLY[opts[n]].name)}!`);ctx.tools.innerHTML='';
      ctx.say(`🤩 ${C.name} guessed it!`,`${C.name} guessed it! Yay!`);setTimeout(()=>{if(ctx.live())ctx.done();},900);return;}
    SFX.pop(); n++;
    if(n>=opts.length){fixed=true;draw('😲','You fooled me! What a secret!');ctx.tools.innerHTML='';
      ctx.say(`😲 ${C.name}: "You fooled me!"`,`${C.name} says: You fooled me! What a secret!`);setTimeout(()=>{if(ctx.live())ctx.done();},900);return;}
    draw('🤪','Hmm, no? Let me taste again!'); setTimeout(()=>{if(ctx.live()&&!fixed)ask();},800);
  };
  ask();
  return {stop(){fixed=true;},auto(){if(fixed)return;n=opts.indexOf(sec);ask();answer(true);},hint(){kcPulse(ctx.tools.querySelector('.kc-obtns'));tell(`Was your secret a ${KC_SILLY[opts[n]].name}? Tap yes or no.`);}};
}};

/* ---------- stickers (Room & Style page) ---------- */
STICKERS.push(
  stk('chefChoice','room','🧊','Chef\'s Choice','circle','Cook a recipe from the 🧊 fridge, with a twist',1,p=>p.stats.choice||0)
);
