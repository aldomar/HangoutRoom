'use strict';
/* =====================================================================
   86. 🍳 KITCHEN STATIONS 4 (v1.94): pot, sort, blend, icecream, cutters, tray, candles + the 🍕 fraction toppings
   🍲 pot       the pot maker's recipe card (🐣/🌟 pictures, 🧠 words): tap the vegetables into the pot. Fruit or too many = a miss.
   🗂️ sort      the sort maker: one food at a time, tap its group.
   🥤 blend     press and hold to blend (a tap blends a bit); requestAnimationFrame only while held.
   🍨 icecream  the icecream maker: tap a tub to scoop into the bowl, tap a scoop to take it back (🧠 ✔ checks).
   ⭐ cutters   pick a cutter, tap the dough to cut a cookie (they snap to a 7 × 3 grid). How many comes from the tray's puzzle
                (the 🫐 tops maker with cookies: 🐣 N, 🌟 R rows of C, 🧠 N in R equal rows), kept in ctx.run.cookiePz.
   🍪 tray      put the cookies on the tray in rows (PC_SPOTS, like the 🥞 toppings).
   🕯️ candles   the candles maker: tap the spots on the cake, then tap the flames (or 💨) to blow them out.
   kcFracTops   🍕 🧠 Hard toppings: pick a topping, tap slices (the tops maker's half / quarter puzzle).
   ===================================================================== */
const KC_ICE_C=['#fff3d1','#8a5a3a','#ff9cc0','#9fe8c8'];
const KC_COOKIE_THING=[['cookie','cookies']];

/* ---------- 🍲 Into the pot ---------- */
KC_STATIONS.pot={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, W=kcWant(ctx), pz=kcMake('pot',L,r,W.veg?{veg:W.veg}:undefined), tray=pz.tray.map((id,i)=>({id,i,out:false})), inP=[];
  let alive=true, fixed=false;
  const have=k=>inP.filter(x=>x===k).length;
  const pos=i=>{const per=Math.ceil(tray.length/2), row=i<per?0:1, k=row?i-per:i, n=row?tray.length-per:per;return {x:400+(k-(n-1)/2)*Math.min(84,700/n),y:row?172:76};};
  function draw(){
    const pile=kcPile('pot:'+(ctx.run?ctx.run.seed:'x'),Math.max(1,inP.length));
    const svg=kcSvgIn(ctx,`<rect x="20" y="24" width="760" height="210" rx="26" fill="#ffffff14" stroke="#ffffff30" stroke-width="3"/>`
      +`<g transform="translate(400 478) scale(2.3)"><ellipse cx="0" cy="-70" rx="80" ry="20" fill="#6a6a80" ${kcL(4)}/><ellipse cx="0" cy="-68" rx="70" ry="14" fill="#ffb15c"/>`
      +inP.map((k,i)=>kcFood(k,pile[i].x*0.85,-66+(pile[i].y+70)*0.3,0.5)).join('')
      +`<path d="M-80 -70 L-74 -6 Q0 6 74 -6 L80 -70 Q40 -54 0 -54 Q-40 -54 -80 -70Z" fill="#8a8aa0" ${kcL(4)}/><rect x="-100" y="-62" width="22" height="10" rx="5" fill="#5a5a70" ${kcL(2)}/><rect x="78" y="-62" width="22" height="10" rx="5" fill="#5a5a70" ${kcL(2)}/></g>`
      +tray.map(t=>t.out?'':(p=>`<g class="kc-ti" data-ti="${t.i}" transform="translate(${p.x.toFixed(0)} ${p.y.toFixed(0)})"><circle r="38" fill="transparent"/>${kcFood(t.id,0,0,1.7)}</g>`)(pos(t.i))).join(''),[30,20,740,470]);
    kcPointer(svg,{down:(pt,e)=>{const g=e.target.closest&&e.target.closest('[data-ti]');if(g)put(+g.dataset.ti);ctx.touch();}});
    tools();
  }
  function tools(){
    const card=pz.need.map(nd=>{const F=KC_FOOD[nd.key];return pz.pics?`<span class="kc-pc">${`<svg viewBox="-22 -24 44 48" aria-hidden="true">${F.d()}</svg>`.repeat(nd.n)}<b>${have(nd.key)}/${nd.n}</b></span>`
      :`<span>${nd.n} ${kcPlural(nd.n,F)} <b>${have(nd.key)}</b></span>`;}).join('');
    ctx.tools.innerHTML=`<div class="kc-card kc-potcard" aria-label="Recipe card">🧾 ${card}</div>`;
  }
  function put(ti){
    const t=tray.find(x=>x.i===ti); if(!t||t.out||fixed) return; const F=KC_FOOD[t.id], nd=pz.need.find(n=>n.key===t.id);
    if(F.kind!=='veg'){ctx.miss(`${kcCap(F.many)} in soup? Silly! Only vegetables.`);kcPulse(ctx.stage.querySelector(`[data-ti="${ti}"]`));return;}
    if(!nd){ctx.miss(`The card doesn't say ${F.many}!`);return;}
    if(have(t.id)>=nd.n){if(!ctx.help())ctx.miss(`That's too many! The card says ${nd.n}.`);return;}
    t.out=true; inP.push(t.id); kcSplash(); SFX.pop(); draw();
    if(pz.need.every(n=>have(n.key)===n.n)){fixed=true;ctx.dish.f.push(...inP);ctx.done();}
  }
  ctx.say(pz.shown,pz.say); draw();
  return {need:()=>pz.need.map(n=>({key:n.key,n:n.n})),tray:()=>tray.map(t=>({id:t.id,i:t.i,out:t.out})),stop(){alive=false;},auto(){pz.need.forEach(nd=>{while(!fixed&&have(nd.key)<nd.n){const t=tray.find(x=>!x.out&&x.id===nd.key);if(!t)break;put(t.i);}});},
    hint(){const nd=pz.need.find(n=>have(n.key)<n.n);if(nd){const t=tray.find(x=>!x.out&&x.id===nd.key);if(t)kcPulse(ctx.stage.querySelector(`[data-ti="${t.i}"]`));}tell(pz.hint);}};
}};

/* ---------- 🗂️ Sort ---------- */
KC_STATIONS.sort={start(ctx){
  const pz=kcMake('sort',ctx.lvl,ctx.rnd), got={};
  let i=0, alive=true, fixed=false; pz.bins.forEach(b=>{got[b.id]=0;});
  const it=()=>pz.items[i];
  function draw(){
    const x=it(), pic=x?(KC_FOOD[x.id]?kcFood(x.id,400,240,5.5):`<text x="400" y="300" text-anchor="middle" font-size="170">${x.id}</text>`):'';
    kcSvgIn(ctx,`<circle cx="400" cy="240" r="170" fill="#ffffff14" stroke="#ffffff40" stroke-width="4"/><g class="kc-pop">${pic}</g>`
      +`<text x="400" y="470" text-anchor="middle" font-size="30" font-weight="900" fill="#fff">${Math.min(i+1,pz.items.length)} / ${pz.items.length}</text>`,[190,40,420,450]);
    ctx.tools.innerHTML=`<div class="kc-tops">`+pz.bins.map(b=>`<button class="btn ghost kc-topbtn kc-bin" data-bin="${b.id}" aria-label="${b.name}">${b.icon} <span class="tn">${b.name}</span> <b>${got[b.id]}</b></button>`).join('')+`</div>`;
    ctx.tools.querySelectorAll('[data-bin]').forEach(b=>b.onclick=()=>pick(b.dataset.bin));
  }
  function ask(){const x=it();if(x)ctx.say(`🗂️ ${x.name}: ${pz.bins.map(b=>b.icon).join(' or ')}?`,i?`Where does the ${x.name} go?`:`${pz.say} Where does the ${x.name} go?`);}
  function pick(b){
    if(fixed||!it()) return; ctx.touch();
    if(b!==it().bin){const n=ctx.miss(`Hmm! ${pz.hint}`);if(n<2&&!ctx.help())return;b=it().bin;}
    got[b]++; i++; SFX.pop(); tone(500+i*40,0.06,'sine',0.06);
    if(i>=pz.items.length){fixed=true;draw();ctx.done();return;}
    draw(); ask();
  }
  draw(); ask();
  return {stop(){alive=false;},auto(){while(!fixed)pick(it().bin);},hint(){kcPulse(ctx.tools.querySelector(`[data-bin="${it()?it().bin:''}"]`));tell(pz.hint);}};
}};

/* ---------- 🥤 Blend ---------- */
KC_STATIONS.blend={start(ctx){
  const L=ctx.lvl, T=L==='easy'?2.2:L==='medium'?2.8:3.4;
  let p=0, hold=false, raf=0, last=0, alive=true, fixed=false;
  const fruit=['strawberry','banana','blueberry','kiwi','orange'];
  function draw(){
    const svg=kcSvgIn(ctx,`<g id="kcBlender" class="kc-blender"><path d="M300 60 L500 60 L470 340 H330Z" fill="#ffffff30" ${kcL(5)}/>`
      +`<path id="kcSmooth" d="M318 ${(330-250*Math.min(1,0.4+p*0.5)).toFixed(0)} L482 ${(330-250*Math.min(1,0.4+p*0.5)).toFixed(0)} L470 340 H330Z" fill="${pcMix('#ffd1a8','#ff8cc6',p)}"/>`
      +`<g id="kcFruitIn" opacity="${(1-p).toFixed(2)}">${fruit.map((k,i)=>kcFood(k,340+i*30,300-(i%2)*50,1.4)).join('')}</g>`
      +`<rect class="kc-lid" x="290" y="36" width="220" height="30" rx="12" fill="#a97cff" ${kcL(4)}/></g>`
      +`<path d="M300 340 H500 L520 440 H280Z" fill="#e9ddff" ${kcL(5)}/><circle cx="400" cy="395" r="26" fill="${hold?'#ff8cc6':'#a97cff'}" ${kcL(4)}/>`,[200,20,400,440]);
    kcPointer(svg,{down:()=>{if(fixed)return;hold=true;last=0;ctx.touch();const b=$('#kcBlender');if(b)b.classList.add('on');cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);},
      up:(pt,m)=>{hold=false;const b=$('#kcBlender');if(b)b.classList.remove('on');if(m<14)add(0.12);}});
    ctx.tools.innerHTML=kcBar('🥤',p);
  }
  function frame(now){if(!alive||!hold)return;const dt=last?Math.min(0.1,(now-last)/1000):0;last=now;if(!NAV_HOLD.on)add(dt/T);if(Math.random()<0.2)noise(0.1,0.04,300,200);if(!fixed)raf=requestAnimationFrame(frame);}
  function add(d){
    if(fixed) return; p=Math.min(1,p+d);
    const s=$('#kcSmooth'), y=(330-250*Math.min(1,0.4+p*0.5)).toFixed(0); if(s){s.setAttribute('d',`M318 ${y} L482 ${y} L470 340 H330Z`);s.setAttribute('fill',pcMix('#ffd1a8','#ff8cc6',p));}
    const f=$('#kcFruitIn'); if(f) f.setAttribute('opacity',(1-p).toFixed(2));
    const bar=ctx.tools.querySelector('.pc-bar i'); if(bar) bar.style.width=(p*100).toFixed(0)+'%';
    if(p>=1){fixed=true;hold=false;cancelAnimationFrame(raf);SFX.pop();ctx.done();}
  }
  ctx.say('🥤 Press and hold to blend the smoothie!','Press and hold to blend the smoothie. Let go to stop.');
  draw();
  return {p:()=>p,stop(){alive=false;hold=false;cancelAnimationFrame(raf);},auto(){while(!fixed)add(0.25);},hint(){kcPulse($('#kcBlender'));tell('Press and hold your finger down.');}};
}};

/* ---------- 🍨 Ice cream ---------- */
KC_STATIONS.icecream={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, W=kcWant(ctx), pz=kcMake('icecream',L,r,W.ice?{ice:W.ice}:undefined), inB=[], pre=ctx.dish.f.slice();
  let alive=true, fixed=false;
  const have=k=>inB.filter(x=>x===k).length, total=()=>inB.length, cap=pz.need.reduce((s,n)=>s+n.n,0);
  function draw(){
    const all=pre.concat(inB), pile=kcPile('ice:'+(ctx.run?ctx.run.seed:'x'),Math.max(1,all.length));
    const svg=kcSvgIn(ctx,KC_ICE.map((k,i)=>`<g data-tub="${k}" class="pc-spot" transform="translate(${130+i*180} 110)"><path d="M-62 -40 H62 L52 50 H-52Z" fill="#fff6e8" ${kcL(4)}/>`
        +`<ellipse cy="-40" rx="62" ry="16" fill="${KC_ICE_C[i]}" ${kcL(3)}/>${kcFood(k,0,-46,1.6)}</g>`).join('')
      +`<g transform="translate(400 478) scale(2.3)">${kcBowlBack(kcVes(ctx))}`+all.map((k,i)=>kcFood(k,pile[i].x,pile[i].y,0.7,i>=pre.length?` data-bi="${i-pre.length}"`:'')).join('')+kcBowlFront(kcVes(ctx))+`</g>`,[30,20,740,470]);
    kcPointer(svg,{down:(pt,e)=>{const t=e.target.closest&&e.target.closest('[data-tub],[data-bi]');if(!t)return;ctx.touch();
      if(t.dataset.tub)add(t.dataset.tub);else take(+t.dataset.bi);}});
    tools();
  }
  function tools(){
    const c=pz.need.map(nd=>`<div class="kc-count${L!=='hard'&&have(nd.key)===nd.n?' ok':''}"><svg viewBox="-20 -22 40 44" aria-hidden="true">${kcFood(nd.key,0,0,0.9)}</svg><b>${have(nd.key)}${L!=='hard'?' / '+nd.n:''}</b></div>`).join('');
    ctx.tools.innerHTML=`<div class="kc-counts">${c}</div>`+(L==='hard'?`<button class="btn pink kc-done" id="kcIceDone" aria-label="Done">✔ <span class="tn">Done</span></button>`:'');
    const d=$('#kcIceDone'); if(d) d.onclick=check;
  }
  function add(k){
    if(fixed) return; const nd=pz.need.find(n=>n.key===k);
    if(L!=='hard'){
      if(!nd){ctx.miss(`We need ${kcAnd(pz.need.map(n=>KC_FOOD[n.key].flavor))}!`);return;}
      if(have(k)>=nd.n){if(!ctx.help())ctx.miss(`That's enough ${KC_FOOD[k].flavor}! We need ${nd.n}.`);return;}
    } else if(total()>=8){toast('The bowl is full! Tap a scoop to take it back.');return;}
    inB.push(k); SFX.pop(); tone(500+inB.length*50,0.07,'sine',0.07); draw();
    if(L!=='hard'&&pz.need.every(n=>have(n.key)===n.n)) finish();
  }
  function take(i){if(fixed||inB[i]==null)return;inB.splice(i,1);SFX.click();draw();}
  function check(){
    if(fixed) return; const bad=pz.need.find(n=>have(n.key)!==n.n)||(total()!==cap?{}:null);
    if(!bad){finish();return;}
    const n=ctx.miss(`You have ${total()} scoops. ${pz.hint}`);
    if(n>=2){inB.length=0;pz.need.forEach(nd=>{for(let i=0;i<nd.n;i++)inB.push(nd.key);});draw();fixed=true;toast('✨ Here they are!');setTimeout(()=>{if(alive)finish(true);},1300);}
  }
  function finish(){fixed=true;ctx.dish.f.push(...inB);ctx.done();}
  ctx.say(pz.shown,pz.say); draw();
  return {need:()=>pz.need.map(n=>({key:n.key,n:n.n})),stop(){alive=false;},auto(){pz.need.forEach(nd=>{while(!fixed&&have(nd.key)<nd.n)add(nd.key);});if(!fixed)check();},
    hint(){const nd=pz.need.find(n=>have(n.key)<n.n);if(nd)kcPulse(ctx.stage.querySelector(`[data-tub="${nd.key}"]`));tell(pz.hint);}};
}};

/* ---------- ⭐ Cookie cutters ---------- */
const KC_CUT_CELLS=[];for(let rw=0;rw<3;rw++)for(let c=0;c<7;c++)KC_CUT_CELLS.push({x:160+c*80,y:150+rw*100});
KC_STATIONS.cutters={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, R=ctx.run||{};
  const pz=R.cookiePz||(R.cookiePz=kcMake('tops',L,r,L==='hard'?{things:KC_COOKIE_THING,rows:1}:{things:KC_COOKIE_THING}));
  const W=kcWant(ctx), N=pz.n, cut=[], SH=W.shapes||Object.keys(KC_COOKIES); let shape=W.shape||'star', alive=true, fixed=false; // 🛎️ an order's shape (section 87); shapes: a 🍽️ variant's cutters (92)
  function draw(){
    const svg=kcSvgIn(ctx,`<rect x="100" y="90" width="600" height="320" rx="30" fill="#e8b26a" ${kcL(5)}/>`
      +KC_CUT_CELLS.map((c,i)=>{const k=cut.find(x=>x.i===i);return k?`<g opacity=".95">${kcCookie(k.s,c.x,c.y,1.05)}</g>`:'';}).join(''),[90,80,620,340]);
    kcPointer(svg,{down:pt=>{ctx.touch();stamp(pt);}});
    ctx.tools.innerHTML=`<div class="kc-tops">`+SH.map(k=>`<button class="btn ghost kc-topbtn${k===shape?' on':''}" data-cut="${k}" aria-label="${kcCookieName(k)} cutter">${KC_COOKIES[k]?KC_COOKIES[k].icon:`<svg viewBox="-32 -32 64 64" width="34" height="34" aria-hidden="true">${kcCookie(k,0,0,0.95)}</svg>`}</button>`).join('')+`</div>`
      +pcCount('🍪',cut.length,N);
    ctx.tools.querySelectorAll('[data-cut]').forEach(b=>b.onclick=()=>{shape=b.dataset.cut;SFX.click();draw();});
  }
  function stamp(pt){
    if(fixed) return;
    if(pt.x<100||pt.x>700||pt.y<90||pt.y>410) return;
    if(W.shape&&shape!==W.shape){if(!ctx.help()){ctx.miss(`${W.shapes?'Use the':'The order says'} ${kcCookieName(W.shape)} ${W.shapes?'cutter':'cookies'}!`);kcPulse(ctx.tools.querySelector(`[data-cut="${W.shape}"]`));return;}shape=W.shape;}
    const free=KC_CUT_CELLS.map((c,i)=>({c,i})).filter(o=>!cut.some(x=>x.i===o.i)); if(!free.length) return;
    const best=free.reduce((a,b)=>Math.hypot(b.c.x-pt.x,b.c.y-pt.y)<Math.hypot(a.c.x-pt.x,a.c.y-pt.y)?b:a);
    cut.push({i:best.i,s:shape}); noise(0.08,0.08,700,300); tone(300,0.06,'triangle',0.08,200); vibrate(10); draw();
    if(cut.length>=N){fixed=true;const sh=cut.map(x=>x.s);R.cookies=sh;ctx.dish.f.push(...sh.slice(0,7));ctx.done();}
  }
  if(W.shape) ctx.say(`${KC_COOKIES[W.shape]?KC_COOKIES[W.shape].icon:'🍪'} Cut out ${N} ${kcCookieName(W.shape)} cookies!`,`Cut out ${N} ${kcCookieName(W.shape)} cookies. Tap the dough.`);
  else ctx.say(`⭐ Cut out ${N} cookies! Pick a shape, then tap the dough.`,`Cut out ${N} cookies. Pick a cutter shape, then tap the dough.`);
  draw();
  return {n:N,stop(){alive=false;},auto(){if(W.shape)shape=W.shape;while(!fixed){const c=KC_CUT_CELLS.find((x,i)=>!cut.some(k=>k.i===i));stamp(c);}},hint(){kcPulse(ctx.stage.querySelector('svg'));tell(`Tap the dough ${N-cut.length} more times.`);}};
}};

/* ---------- 🍪 The baking tray (rows, like the 🥞 toppings) ---------- */
function kcRowsOk(on,rows,cols){const per=[0,1,2].map(rw=>[...on].filter(i=>PC_SPOTS[i].rw===rw).length).filter(n=>n>0);return per.length===rows&&per.every(n=>n===cols);}
KC_STATIONS.tray={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, R=ctx.run||{};
  const pz=R.cookiePz||kcMake('tops',L==='easy'?'medium':L,r,L==='hard'?{things:KC_COOKIE_THING,rows:1}:{things:KC_COOKIE_THING});
  const sh=R.cookies&&R.cookies.length?R.cookies:['star','heart','moon','circle'];
  let on=[], alive=true, fixed=false;
  function draw(){
    const svg=kcSvgIn(ctx,`<rect x="190" y="110" width="420" height="300" rx="20" fill="#b9b9cc" ${kcL(5)}/><rect x="206" y="126" width="388" height="268" rx="12" fill="#d4d4e2"/>`
      +PC_SPOTS.map((s,i)=>{const k=on.indexOf(i);return k>-1?`<g data-on="${i}">${kcCookie(sh[k%sh.length],s.x,s.y+10,0.95)}</g>`
        :`<circle class="pc-spot" data-sp="${i}" cx="${s.x}" cy="${s.y+10}" r="24" fill="#ffffff40" stroke="#fff" stroke-width="2" stroke-dasharray="5 5"/>`;}).join(''),[180,90,440,340]);
    kcPointer(svg,{down:(pt,e)=>{ctx.touch();const t=e.target.closest&&e.target.closest('[data-on],[data-sp]');if(!t)return;
      if(t.dataset.on!=null){on=on.filter(x=>x!==+t.dataset.on);SFX.click();draw();}else put(+t.dataset.sp);}});
    ctx.tools.innerHTML=pcCount('🍪',on.length,pz.n)+`<button class="btn pink kc-done" id="kcTrayDone" aria-label="Done">✔ <span class="tn">Done</span></button>`;
    $('#kcTrayDone').onclick=check;
  }
  function put(i){if(fixed||on.includes(i))return;if(on.length>=pz.n){toast(`You only have ${pz.n} cookies!`);return;}on.push(i);SFX.pop();draw();}
  function check(){
    if(fixed) return;
    if(on.length===pz.n&&kcRowsOk(on,pz.rows,pz.cols)){fixed=true;ctx.done();return;}
    const n=ctx.miss(on.length!==pz.n?`Put all ${pz.n} cookies on the tray.`:`Make ${pz.rows} rows with the same number in each.`);
    if(n>=2){fixed=true;const c0=Math.floor((5-pz.cols)/2);on=[];PC_SPOTS.forEach((s,i)=>{if(s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols)on.push(i);});draw();
      toast(`✨ ${pz.rows} rows of ${pz.cols}!`);setTimeout(()=>{if(alive)ctx.done();},1300);}
  }
  ctx.say(L==='hard'?`🍪 Put the ${pz.n} cookies in ${pz.rows} equal rows!`:`🍪 Put the cookies in ${pz.rows} rows of ${pz.cols}!`,
    L==='hard'?`Put the ${pz.n} cookies on the tray in ${pz.rows} rows, with the same number in every row.`:`Put the cookies on the tray in ${pz.rows} rows, with ${pz.cols} in each row.`);
  draw();
  return {pz:{n:pz.n,rows:pz.rows,cols:pz.cols},stop(){alive=false;},auto(){const c0=Math.floor((5-pz.cols)/2);PC_SPOTS.forEach((s,i)=>{if(s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols)put(i);});check();},
    hint(){kcPulse(ctx.stage.querySelector('.pc-spot'));tell(L==='hard'?`Share ${pz.n} into ${pz.rows} rows.`:`${pz.rows} rows, ${pz.cols} in each.`);}};
}};

/* ---------- 🕯️ Candles ---------- */
const KC_CANDLE_X=Array.from({length:8},(_,i)=>240+i*46);
KC_STATIONS.candles={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, W=kcWant(ctx), pz=kcMake('candles',L,r,W.candles?{n:W.candles}:undefined), lay=ctx.dish.f.filter(k=>KC_CAKES[k]);
  let on=[], lit=null, alive=true, fixed=false;
  const layers=lay.length?lay:['vanilla','berry'];
  function cakeG(){let y=460,s='';const H=Math.min(90,220/layers.length);layers.forEach((k,i)=>{const w=230-i*14;s+=`<rect x="${400-w}" y="${(y-H).toFixed(0)}" width="${2*w}" height="${H.toFixed(0)}" rx="14" fill="${KC_CAKES[k].c}" ${kcL(4)}/>`;y-=H;});
    const w=230-(layers.length-1)*14;return {g:s+`<ellipse cx="400" cy="${y.toFixed(0)}" rx="${w}" ry="26" fill="#ffd1ea" ${kcL(4)}/>`,top:y};}
  function draw(){
    const C=cakeG(), y=C.top;
    const svg=kcSvgIn(ctx,`<ellipse cx="400" cy="466" rx="280" ry="24" fill="#fff6e8" ${kcL(4)}/>`+C.g
      +KC_CANDLE_X.map((x,i)=>on.includes(i)?`<g data-cn="${i}"><rect x="${x-9}" y="${y-86}" width="18" height="78" rx="5" fill="${['#8ff0d0','#a97cff','#ffd166','#ff8cc6'][i%4]}" ${kcL(3)}/>`
        +(lit&&lit.includes(i)?`<path class="kc-flame" data-fl="${i}" d="M${x} ${y-128} Q${x+18} ${y-104} ${x} ${y-88} Q${x-18} ${y-104} ${x} ${y-128}Z" fill="#ffb347" stroke="#ff7a1a" stroke-width="3"/><circle data-fl="${i}" cx="${x}" cy="${y-106}" r="30" fill="transparent"/>`:'')+`</g>`
        :lit?'':`<circle class="pc-spot" data-cs="${i}" cx="${x}" cy="${y-20}" r="20" fill="#ffffff60" stroke="#fff" stroke-width="2" stroke-dasharray="5 4"/>`).join(''),[180,60,440,420]);
    kcPointer(svg,{down:(pt,e)=>{ctx.touch();const t=e.target.closest&&e.target.closest('[data-fl],[data-cn],[data-cs]');if(!t)return;
      if(lit){if(t.dataset.fl!=null)blow(+t.dataset.fl);return;}
      if(t.dataset.cs!=null)put(+t.dataset.cs);else if(t.dataset.cn!=null&&!fixed){on=on.filter(x=>x!==+t.dataset.cn);SFX.click();draw();}}});
    tools();
  }
  function tools(){
    if(lit){ctx.tools.innerHTML=`<button class="btn pink kc-done" id="kcBlow" aria-label="Blow">💨 <span class="tn">Blow!</span></button>`;$('#kcBlow').onclick=()=>[...lit].forEach(blow);return;}
    ctx.tools.innerHTML=pcCount('🕯️',on.length,L==='easy'?pz.n:null)+(L==='easy'?'':`<button class="btn pink kc-done" id="kcCanDone" aria-label="Done">✔ <span class="tn">Done</span></button>`);
    const d=$('#kcCanDone'); if(d) d.onclick=check;
  }
  function put(i){if(fixed||on.includes(i))return;if(L==='easy'&&on.length>=pz.n){ctx.miss(`That's enough! We need ${pz.n}.`);return;}
    on.push(i);SFX.pop();tone(600+on.length*50,0.06,'sine',0.06);draw();if(L==='easy'&&on.length===pz.n)light();}
  function check(){if(fixed)return;if(on.length===pz.n){light();return;}
    const n=ctx.miss(`You have ${on.length} candles. ${pz.hint}`); if(n>=2){on=Array.from({length:pz.n},(_,i)=>i);light();}}
  function light(){fixed=true;lit=on.slice();SFX.happy();draw();ctx.say('🎉 Make a wish! Tap the flames to blow them out.','Make a wish! Now tap the flames to blow them out.');}
  function blow(i){if(!lit||!lit.includes(i))return;lit=lit.filter(x=>x!==i);noise(0.25,0.06,600,300);draw();
    if(!lit.length){ctx.dish.f.push(...on.map(()=>'candle'));SFX.cheer();ctx.done();}}
  ctx.say(pz.shown,pz.say); draw();
  return {n:pz.n,stop(){alive=false;},auto(){for(let i=0;i<pz.n;i++)put(i);if(!lit)check();if(lit)[...lit].forEach(blow);},hint(){
    if(lit){kcPulse($('#kcBlow'));tell('Tap the flames to blow them out.');return;} kcPulse(ctx.stage.querySelector('.pc-spot'));tell(pz.hint);}};
}};

/* ---------- 🍕 🧠 Hard: toppings on a half and a quarter (called by the 🫐 tops station) ---------- */
function kcFracTops(ctx,pz){
  const S=pz.slices, have=Array(S).fill(null), ids=pz.parts.map(p=>PC_TOP_OF[p.thing]||'mushroom');
  let cur=0, alive=true, fixed=false;
  const mid=i=>(-90+360*(i+0.5)/S)*Math.PI/180;
  function draw(){
    const wedge=i=>{const a0=(-90+360*i/S)*Math.PI/180,a1=(-90+360*(i+1)/S)*Math.PI/180;return `M400 250 L${(400+178*Math.cos(a0)).toFixed(1)} ${(250+178*Math.sin(a0)).toFixed(1)} A178 178 0 0 1 ${(400+178*Math.cos(a1)).toFixed(1)} ${(250+178*Math.sin(a1)).toFixed(1)}Z`;};
    const svg=kcSvgIn(ctx,`<circle cx="400" cy="250" r="200" fill="#d99a52" ${kcL(5)}/>`
      +Array.from({length:S},(_,i)=>`<path data-sl="${i}" d="${wedge(i)}" fill="#e0443a" stroke="#7a4a2a" stroke-width="3"/>`
        +(have[i]!=null?[0.45,0.78].map(f=>kcTop(ids[have[i]],400+178*f*Math.cos(mid(i)),250+178*f*Math.sin(mid(i)),2.2)).join(''):'')).join(''),[170,30,460,440]);
    kcPointer(svg,{down:(pt,e)=>{ctx.touch();const t=e.target.closest&&e.target.closest('[data-sl]');if(t)tap(+t.dataset.sl);}});
    ctx.tools.innerHTML=`<div class="kc-tops">`+ids.map((k,j)=>`<button class="btn ghost kc-topbtn${j===cur?' on':''}" data-pk="${j}" aria-label="${KC_TOPS[k].many}">${KC_TOPS[k].icon} <b>${have.filter(x=>x===j).length}</b></button>`).join('')+`</div>`
      +`<button class="btn pink kc-done" id="kcFracDone" aria-label="Done">✔ <span class="tn">Done</span></button>`;
    ctx.tools.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{cur=+b.dataset.pk;SFX.click();draw();});
    $('#kcFracDone').onclick=check;
  }
  function tap(i){if(fixed)return;have[i]=have[i]===cur?null:cur;SFX.pop();draw();}
  function check(){
    if(fixed) return;
    if(pz.parts.every((p,j)=>have.filter(x=>x===j).length===p.slices)){finish();return;}
    const n=ctx.miss(`The pizza has ${S} slices. ${pz.hint}`);
    if(n>=2){have.fill(null);let k=0;pz.parts.forEach((p,j)=>{for(let q=0;q<p.slices;q++)have[k++]=j;});draw();fixed=true;toast('✨ Here it is!');setTimeout(()=>{if(alive)finish();},1300);}
  }
  function finish(){
    fixed=true; ctx.dish.c=[];
    have.forEach((j,i)=>{if(j==null)return;[0.45,0.78].forEach(f=>ctx.dish.c.push({k:ids[j],x:+(66*f*Math.cos(mid(i))).toFixed(1),y:+(26*f*Math.sin(mid(i))).toFixed(1)}));});
    ctx.dish.c=ctx.dish.c.slice(0,16); ctx.done();
  }
  ctx.say(pz.shown,pz.say); draw();
  return {pz:{kind:'frac',slices:S,parts:pz.parts.map(p=>p.slices)},stop(){alive=false;},auto(){let k=0;pz.parts.forEach((p,j)=>{cur=j;for(let q=0;q<p.slices;q++)tap(k++);});check();},
    hint(){tell(pz.hint);}};
}
