'use strict';
/* =====================================================================
   85. 🍳 KITCHEN STATIONS 3 (v1.94): spread, stack, slice, roll, oven, words, share, steps
   Same contract as section 81 (KC_STATIONS[id] = {start(ctx)} → {stop(), hint()}); a station reads which recipe it is in
   from ctx.run.r.id (kcRid) when it looks different per recipe. Every gesture also works with taps.
   🖌️ spread  rub to cover the bread / pizza / cake top (a tap paints a big blob); the bar fills to 70 / 80 / 88 %.
   🥪 stack   🥪 build the sandwich from the order ticket, bottom first (🐣 pictures, 🌟 pictures + words, 🧠 words only, the
              buttons are pictures); 🎂 stack the cake layers, biggest at the bottom.
   🍕 slice   🥪 a swipe (or a tap) through the middle cuts a straight line: 🐣 in half, 🌟 into 4 equal parts, 🧠 4 triangles.
              🍕 a swipe out from the middle (or a tap near the edge) cuts a slice line: 🌟 N on the dots (parts maker), 🧠 8 with no dots.
   📏 roll    roll the dough back and forth (or tap) until it fills the dotted shape.
   ⏲️ oven    the ⏲️ time maker: 🐣 tap the number on the dial, 🌟 set the digital timer with +1 +5 +10, 🧠 read the clock;
              then it bakes for a moment (one setTimeout).
   🌸 words / 🤝 share  a picked answer (kcQuiz): the sound-alike words maker, or sharing (the parts maker's 🧠 share).
   🔢 steps   the sequence maker: tap the steps in order (🧠 leave the silly one out).
   Each returns an auto() handle that plays it right through the same code a tap uses (the smoke test's play-throughs).
   ===================================================================== */
const kcRid=ctx=>ctx.run&&ctx.run.r?ctx.run.r.id:'';
const kcBar=(id,f)=>`<div class="pc-bar" aria-hidden="true">${id}<span><i style="width:${(Math.min(1,f)*100).toFixed(0)}%"></i></span>✨</div>`;

/* ---------- 🖌️ Spread ---------- */
const KC_SPREAD={sandwich:{base:'bread',col:'#d9385e',em:'🍓',what:'jam',on:'the bread'},pizza:{base:'pizza',col:'#e0443a',em:'🍅',what:'sauce',on:'the pizza'},
  cake:{base:'cake',col:'#ffb3d9',em:'🎂',what:'frosting',on:'the cake'},cookies:{base:'cookie',col:'#ffd1ea',em:'🍪',what:'icing',on:'the cookie'}};
KC_STATIONS.spread={start(ctx){
  const S=kcVarSpread(ctx)||KC_SPREAD[kcRid(ctx)]||KC_SPREAD.sandwich, // kcVarSpread: a 🍽️ variant's own spread (section 92)
    L=ctx.lvl, need=L==='easy'?0.7:L==='medium'?0.8:0.88;
  const round=S.base!=='bread', inside=(x,y)=>round?Math.hypot(x-400,y-250)<168:x>222&&x<578&&y>102&&y<398;
  const cells=[]; for(let x=210;x<=590;x+=20) for(let y=90;y<=410;y+=20) if(inside(x,y)) cells.push({x,y,on:false});
  let alive=true, fixed=false, n=0, buzz=0;
  const cov=()=>n/cells.length;
  const baseG=()=>S.base==='bread'?`<rect x="196" y="76" width="408" height="348" rx="60" fill="#c98b52" ${kcL(5)}/><rect x="216" y="96" width="368" height="308" rx="46" fill="#f8e3b8"/>`
    :S.base==='pizza'?`<circle cx="400" cy="250" r="196" fill="#d99a52" ${kcL(5)}/><circle cx="400" cy="250" r="176" fill="#f6dca6"/>`
    :`<circle cx="400" cy="250" r="196" fill="#fff6e8" ${kcL(5)}/><circle cx="400" cy="250" r="176" fill="${S.base==='cake'?'#fff1c9':'#e8b26a'}"/>`;
  function draw(){
    const svg=kcSvgIn(ctx,baseG()+`<g id="kcPaint">${cells.filter(c=>c.on).map(c=>`<circle cx="${c.x}" cy="${c.y}" r="17" fill="${S.col}"/>`).join('')}</g><g id="kcSpot"></g>`,[180,50,440,400]);
    kcPointer(svg,{down:pt=>{paint(pt,40);ctx.touch();},move:pt=>paint(pt,40),up:(pt,m)=>{if(m<14)paint(pt,64);}});
    tools();
  }
  function paint(pt,rad){
    if(fixed) return; const g=$('#kcPaint'); let got=0;
    cells.forEach(c=>{if(!c.on&&Math.hypot(c.x-pt.x,c.y-pt.y)<rad){c.on=true;n++;got++;if(g)g.insertAdjacentHTML('beforeend',`<circle cx="${c.x}" cy="${c.y}" r="17" fill="${S.col}"/>`);}});
    if(got){const t=Date.now();if(t-buzz>110){buzz=t;noise(0.06,0.04,1200,500);}tools();}
    if(cov()>=need) finish();
  }
  function tools(){ctx.tools.innerHTML=kcBar(S.em,cov()/need);}
  function finish(){
    if(fixed) return; fixed=true; cells.forEach(c=>{c.on=true;}); n=cells.length;
    const g=$('#kcPaint'); if(g) g.innerHTML=round?`<circle cx="400" cy="250" r="170" fill="${S.col}"/>`:`<rect x="222" y="102" width="356" height="296" rx="40" fill="${S.col}"/>`;
    tools(); SFX.pop(); ctx.done();
  }
  ctx.say(`${S.em} Spread the ${S.what} all over ${S.on}!`,`Spread the ${S.what} all over ${S.on}. Rub with your finger, or tap.`);
  draw();
  return {cov,stop(){alive=false;},auto(){cells.forEach(c=>{if(!c.on)paint(c,1);});},hint(){
    const c=cells.find(x=>!x.on); const g=$('#kcSpot'); if(c&&g){g.innerHTML=`<circle class="kc-pulse" cx="${c.x}" cy="${c.y}" r="34" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="8 6"/>`;}
    tell('Rub over the bare spots.');}};
}};

/* ---------- 🥪 Stack (a sandwich from the ticket, or 🎂 cake layers by size) ---------- */
KC_STATIONS.stack={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, cake=kcRid(ctx)==='cake';
  let order, opts, i=0, alive=true, fixed=false;
  if(cake){const W=kcWant(ctx), ks=kcShuf(r,Object.keys(KC_CAKES)).slice(0,W.layers||(L==='hard'?4:3)); if(W.cake&&!ks.includes(W.cake)) ks[ks.length-1]=W.cake; // a 🍽️ variant's flavor and layers (92)
   order=ks.map((k,j)=>({k,w:200-j*34}));opts=kcShuf(r,order.map((o,j)=>j));}
  else{const W=kcWant(ctx), f=kcShuf(r,KC_FILLINGS).slice(0,L==='easy'?2:L==='medium'?3:4);
    if(W.fill&&!f.includes(W.fill)) f[Math.floor(r()*f.length)]=W.fill; // 🛎️ an order's filling (section 87)
   order=['bread'].concat(f,['bread']).map(k=>({k}));
    opts=kcShuf(r,[...new Set(['bread'].concat(f,kcShuf(r,KC_FILLINGS.filter(x=>!f.includes(x))).slice(0,2)))]);}
  const nameOf=o=>cake?KC_CAKES[o.k].name:KC_LAYERS[o.k].name;
  function stackG(){
    if(cake){let y=440,s='';for(let j=0;j<i;j++){const o=order[j];s+=`<rect x="${560-o.w}" y="${y-56}" width="${2*o.w}" height="56" rx="10" fill="${KC_CAKES[o.k].c}" ${kcL(4)}/><path d="M${560-o.w} ${y-44} h${2*o.w}" stroke="#fff6fb" stroke-width="6"/>`;y-=56;}
      return `<ellipse cx="560" cy="446" rx="230" ry="22" fill="#fff6e8" ${kcL(4)}/>`+s;}
    let y=440,s='';for(let j=0;j<i;j++){const [g,h]=kcLayer(order[j].k,0,120);s+=`<g transform="translate(560 ${y}) scale(2.2)">${g}</g>`;y-=(h-1)*2.2;}
    return `<ellipse cx="560" cy="446" rx="200" ry="20" fill="#fff6e8" ${kcL(4)}/><g class="${i?'pc-wobble':''}">${s}</g>`;
  }
  function ticketG(){
    if(cake) return `<g transform="translate(40 60)"><rect width="230" height="250" rx="18" fill="#fff6e8" stroke="#c98b52" stroke-width="4" stroke-dasharray="10 6"/>`
      +`<text x="115" y="60" text-anchor="middle" font-size="30" font-weight="900" fill="#3a2a3f">Biggest</text><text x="115" y="100" text-anchor="middle" font-size="30" font-weight="900" fill="#3a2a3f">at the</text>`
      +`<text x="115" y="140" text-anchor="middle" font-size="30" font-weight="900" fill="#3a2a3f">bottom!</text><path d="M60 190 h110 M75 210 h80 M90 230 h50" stroke="#a97cff" stroke-width="10" stroke-linecap="round"/></g>`;
    const pic=L!=='hard', word=L!=='easy', rows=order.slice().reverse(), lh=Math.min(54,330/rows.length);
    return `<g transform="translate(30 40)"><rect width="250" height="${rows.length*lh+60}" rx="18" fill="#fff6e8" stroke="#c98b52" stroke-width="4" stroke-dasharray="10 6"/>`
      +`<text x="125" y="36" text-anchor="middle" font-size="24" font-weight="900" fill="#8a6a4a">🧾 TOP</text>`
      +rows.map((o,j)=>{const idx=order.length-1-j, y=50+j*lh+lh*0.7, done=idx<i;
        return `<g opacity="${done?0.35:1}">${pic?`<text x="20" y="${y}" font-size="${lh*0.62}">${KC_LAYERS[o.k].icon}</text>`:''}`
          +(word?`<text x="${pic?76:24}" y="${y-4}" font-size="${Math.min(30,lh*0.55)}" font-weight="900" fill="#3a2a3f">${KC_LAYERS[o.k].name}</text>`:'')
          +(done?`<path d="M14 ${y-lh*0.25} h220" stroke="#3a5a46" stroke-width="4"/>`:'')+`</g>`;}).join('')+`</g>`;
  }
  function draw(){kcSvgIn(ctx,ticketG()+stackG(),[20,30,770,440]);tools();}
  function tools(){
    ctx.tools.innerHTML=`<div class="kc-tops">`+opts.map(x=>cake?`<button class="btn ghost kc-topbtn kc-layerbtn" data-lay="${x}" aria-label="${KC_CAKES[order[x].k].name} layer"${x<i?' disabled':''}>`
        +`<svg viewBox="-104 -20 208 40" aria-hidden="true"><rect x="${-order[x].w/2}" y="-14" width="${order[x].w}" height="28" rx="6" fill="${KC_CAKES[order[x].k].c}" stroke="#2b2235" stroke-width="3"/></svg></button>`
      :`<button class="btn ghost kc-topbtn" data-lay="${x}" aria-label="${KC_LAYERS[x].name}">${KC_LAYERS[x].icon}</button>`).join('')+`</div>`;
    ctx.tools.querySelectorAll('[data-lay]').forEach(b=>b.onclick=()=>pick(cake?+b.dataset.lay:b.dataset.lay));
  }
  function pick(x){
    if(fixed||i>=order.length) return; ctx.touch();
    const ok=cake?x===i:x===order[i].k;
    if(!ok){const n=ctx.miss(cake?'The biggest layer goes at the bottom!':`Look at the ticket! What comes next?`);
      if(n<2&&!ctx.help()){kcPulse(ctx.tools.querySelector(`[data-lay="${cake?i:order[i].k}"]`));return;}}
    i++; SFX.pop(); tone(420+i*50,0.07,'sine',0.07); vibrate(10); draw();
    if(i>=order.length){fixed=true;ctx.dish.f.push(...order.map(o=>o.k));ctx.done();}
  }
  if(cake) ctx.say('🎂 Stack the cake! Biggest layer at the bottom.','Stack the cake layers. The biggest one goes at the bottom.');
  else if(L==='hard') ctx.say('🧾 Read the ticket! Build it from the bottom up.','Read the order ticket, and build the sandwich from the bottom up.');
  else ctx.say('🧾 Make the sandwich on the ticket! Bottom first.','Make the sandwich on the ticket. Start at the bottom.');
  draw();
  return {order:()=>order.map(o=>o.k),stop(){alive=false;},auto(){while(!fixed&&i<order.length)pick(cake?i:order[i].k);},hint(){
    kcPulse(ctx.tools.querySelector(`[data-lay="${cake?i:order[i]&&order[i].k}"]`));
    tell(cake?'Find the biggest layer that is left.':`Next is the ${nameOf(order[i]||order[0])}.`);}};
}};

/* ---------- 🍕 Slice ---------- */
const KC_SQ_ANG=[0,45,90,135];
KC_STATIONS.slice={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, sq=kcRid(ctx)==='sandwich';
  const N=sq?(L==='easy'?1:2):(L==='hard'?8:kcMake('parts',L==='easy'?'medium':L,r,{what:'pizza'}).n);
  let cuts=[], start=null, alive=true, fixed=false, busy=false, guides=!sq&&L!=='hard', snap=guides;
  const gAng=i=>-90+360*i/N, aDiff=(a,b)=>{const d=Math.abs(((a-b)%360+540)%360-180);return d;};
  function baseG(){
    if(sq) return `<rect x="250" y="100" width="300" height="300" rx="30" fill="#c98b52" ${kcL(5)}/><rect x="266" y="116" width="268" height="268" rx="22" fill="#f8e3b8"/>`;
    const tops=kcArr(ctx.dish.c).filter(t=>t&&KC_TOPS[t.k]).map(t=>kcTop(t.k,400+t.x/66*160,250+t.y/26*160,2.2)).join('');
    return `<circle cx="400" cy="250" r="200" fill="#d99a52" ${kcL(5)}/><circle cx="400" cy="250" r="178" fill="#e0443a"/>`
      +[[-60,-50,60],[50,-30,70],[-30,60,66],[70,70,50]].map(([x,y,a])=>`<circle cx="${400+x}" cy="${250+y}" r="${a}" fill="#fff1a8" opacity=".85"/>`).join('')+tops;
  }
  function cutG(){
    if(sq) return cuts.map(a=>{const t=a*Math.PI/180, dx=Math.cos(t)*230, dy=Math.sin(t)*230;return `<path d="M${(400-dx).toFixed(0)} ${(250-dy).toFixed(0)} L${(400+dx).toFixed(0)} ${(250+dy).toFixed(0)}" stroke="#2b2235" stroke-width="6" stroke-linecap="round"/>`;}).join('');
    return cuts.map(a=>{const t=a*Math.PI/180;return `<path d="M400 250 L${(400+200*Math.cos(t)).toFixed(0)} ${(250+200*Math.sin(t)).toFixed(0)}" stroke="#2b2235" stroke-width="6" stroke-linecap="round"/>`;}).join('');
  }
  function guideG(){
    if(sq){if(!guides)return '';const want=L==='hard'?[45,135]:L==='medium'?[0,90]:[90];
      return want.filter(a=>!cuts.includes(a)).map(a=>{const t=a*Math.PI/180,dx=Math.cos(t)*200,dy=Math.sin(t)*200;return `<path class="kc-guide" d="M${(400-dx).toFixed(0)} ${(250-dy).toFixed(0)} L${(400+dx).toFixed(0)} ${(250+dy).toFixed(0)}" stroke="#fff" stroke-width="5" stroke-dasharray="10 9"/>`;}).join('');}
    if(!guides) return '';
    return Array.from({length:N},(_,i)=>{const t=gAng(i)*Math.PI/180;return cuts.some(c=>aDiff(c,gAng(i))<3)?'':`<circle class="kc-guide" cx="${(400+214*Math.cos(t)).toFixed(0)}" cy="${(250+214*Math.sin(t)).toFixed(0)}" r="11" fill="#fff"/>`
      +`<path class="kc-guide" d="M400 250 L${(400+190*Math.cos(t)).toFixed(0)} ${(250+190*Math.sin(t)).toFixed(0)}" stroke="#fff" stroke-width="4" stroke-dasharray="8 10" opacity=".7"/>`;}).join('');
  }
  function draw(){
    const svg=kcSvgIn(ctx,baseG()+guideG()+cutG(),[170,30,460,440]);
    kcPointer(svg,{down:pt=>{start=pt;ctx.touch();},up:(pt,m)=>{const s=start;start=null;if(!s||busy||fixed)return;
      if(m<14) cutAt(Math.atan2(pt.y-250,pt.x-400)*180/Math.PI,Math.hypot(pt.x-400,pt.y-250));
      else if(sq) swipe(s,pt); else cutAt(Math.atan2(pt.y-250,pt.x-400)*180/Math.PI,Math.hypot(pt.x-400,pt.y-250));}});
  }
  function swipe(a,b){ // a straight line: it must pass near the middle
    const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy); if(len<60) return;
    const dist=Math.abs(dx*(a.y-250)-dy*(a.x-400))/len; if(dist>90){toast('Cut through the middle!');return;}
    cutAt(Math.atan2(dy,dx)*180/Math.PI,999);
  }
  function cutAt(deg,far){
    if(sq){
      const a=((deg%180)+180)%180, s=KC_SQ_ANG.reduce((x,y)=>aDiff(2*y,2*a)<aDiff(2*x,2*a)?y:x,0);
      if(cuts.includes(s)) return;
      if(L==='hard'&&(s===0||s===90)){const n=ctx.miss('Triangles! Cut from corner to corner.');if(n>=2||ctx.help()){guides=true;draw();}else kcPulse(ctx.stage.querySelector('svg'));return;}
      cuts.push(s); kcChop(); vibrate(12); draw();
      if(cuts.length<N) return;
      if(N===2&&Math.abs(cuts[0]-cuts[1])!==90){busy=true;const n=ctx.miss('Those pieces are not the same size! Try again.');
        setTimeout(()=>{if(!alive)return;busy=false;cuts=[];if(n>=2){guides=true;}draw();},1100);return;}
      fixed=true; ctx.dish.f.push(L==='easy'?'cut2':L==='hard'?'cutX':'cut4'); ctx.done(); return;
    }
    if(far<40){toast('Swipe from the middle out to the edge!');return;}
    let a=deg;
    if(snap){const open=Array.from({length:N},(_,i)=>gAng(i)).filter(g=>!cuts.some(c=>aDiff(c,g)<3));
      const near=open.reduce((x,y)=>aDiff(y,a)<aDiff(x,a)?y:x,open[0]);
      if(aDiff(near,a)>28&&!ctx.help()){const n=ctx.miss('Cut on the dotted lines!');if(n<2){kcPulse(ctx.stage.querySelector('.kc-guide'));return;}}
      a=near;}
    else a=Math.round(a/5)*5;
    if(cuts.some(c=>aDiff(c,a)<12)){toast('Already cut there!');return;}
    cuts.push(a); kcChop(); vibrate(12); draw();
    if(cuts.length<N) return;
    const s=cuts.slice().sort((x,y)=>x-y), ok=snap||s.every((c,i)=>Math.abs(((s[(i+1)%N]-c+360)%360||360)-360/N)<=12);
    if(ok){fixed=true;ctx.dish.f.push('cut'+N);ctx.done();return;}
    busy=true; const n=ctx.miss('Some slices are bigger than others! Try again.');
    setTimeout(()=>{if(!alive)return;busy=false;cuts=[];if(n>=2){guides=true;snap=true;}draw();},1100);
  }
  if(sq) ctx.say(L==='easy'?'🔪 Cut the sandwich in half!':L==='medium'?'🔪 Cut the sandwich into 4 equal parts!':'🔪 Cut the sandwich into 4 triangles!',
    L==='easy'?'Cut the sandwich in half. Swipe across the middle, or tap an edge.':L==='medium'?'Cut the sandwich into 4 parts that are all the same size.':'Cut the sandwich into 4 triangles.');
  else ctx.say(`🍕 Cut the pizza into ${N} equal slices!`,`Cut the pizza into ${N} slices that are all the same size. Swipe from the middle out.`);
  draw();
  return {n:N,square:sq,stop(){alive=false;},auto(){
    if(sq){(L==='easy'?[90]:L==='medium'?[0,90]:[45,135]).forEach(a=>{if(!fixed)cutAt(a,999);});}
    else Array.from({length:N},(_,i)=>gAng(i)).forEach(a=>{if(!fixed)cutAt(a,150);});},
    hint(){if(!guides){guides=true;draw();} tell(sq?(L==='hard'?'Cut from corner to corner.':'Cut right through the middle.'):`Make ${N} slices the same size.`);}};
}};

/* ---------- 📏 Roll the dough ---------- */
KC_STATIONS.roll={start(ctx){
  const L=ctx.lvl, round=kcRid(ctx)!=='cookies', need=L==='easy'?2400:L==='medium'?3200:4000;
  let p=0, last=null, alive=true, fixed=false, buzz=0;
  function doughG(){const k=0.42+0.58*Math.min(1,p);
    return round?`<circle id="kcDough" cx="400" cy="250" r="${(190*k).toFixed(1)}" fill="#f6dca6" ${kcL(4)}/>`:`<rect id="kcDough" x="${(400-290*k).toFixed(1)}" y="${(250-150*k).toFixed(1)}" width="${(580*k).toFixed(1)}" height="${(300*k).toFixed(1)}" rx="30" fill="#e8b26a" ${kcL(4)}/>`;}
  function draw(){
    const outline=round?`<circle cx="400" cy="250" r="190" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 10"/>`:`<rect x="110" y="100" width="580" height="300" rx="30" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 10"/>`;
    const svg=kcSvgIn(ctx,`<rect x="60" y="40" width="680" height="420" rx="30" fill="#d9a46d" opacity=".5"/>`+outline+`<g id="kcDoughG">${doughG()}</g>`
      +`<g id="kcPin" transform="translate(400 250)"><rect x="-200" y="-22" width="400" height="44" rx="22" fill="#e0b07a" ${kcL(4)}/><rect x="-250" y="-12" width="54" height="24" rx="10" fill="#c98b52" ${kcL(3)}/><rect x="196" y="-12" width="54" height="24" rx="10" fill="#c98b52" ${kcL(3)}/></g>`,[60,30,680,440]);
    kcPointer(svg,{down:pt=>{last=pt;pin(pt);ctx.touch();},move:pt=>{if(last){add((Math.abs(pt.x-last.x)+Math.abs(pt.y-last.y))/need);}last=pt;pin(pt);},up:(pt,m)=>{last=null;if(m<14)add(0.1);}});
    tools();
  }
  function pin(pt){const g=$('#kcPin');if(g)g.setAttribute('transform',`translate(${Math.max(250,Math.min(550,pt.x)).toFixed(0)} ${Math.max(90,Math.min(410,pt.y)).toFixed(0)})`);}
  function add(d){
    if(fixed) return; p=Math.min(1,p+d); const g=$('#kcDoughG'); if(g) g.innerHTML=doughG();
    const t=Date.now(); if(t-buzz>140){buzz=t;noise(0.08,0.03,500,300);} tools();
    if(p>=1){fixed=true;SFX.pop();ctx.done();}
  }
  function tools(){ctx.tools.innerHTML=kcBar('📏',p);}
  ctx.say(round?'📏 Roll the dough flat! Fill the dotted circle.':'📏 Roll the dough flat! Fill the dotted box.','Roll the dough back and forth until it fills the dotted shape.');
  draw();
  return {p:()=>p,stop(){alive=false;},auto(){while(!fixed)add(0.2);},hint(){kcPulse($('#kcPin'));tell('Move the rolling pin back and forth.');}};
}};

/* ---------- ⏲️ Oven timer ---------- */
const KC_BAKE_MS=2200;
function kcClockG(cx,cy,R,hm){
  const [h,m]=hm.split(':').map(Number), ha=((h%12)+m/60)*30-90, ma=m*6-90, P=(a,l)=>[(cx+l*Math.cos(a*Math.PI/180)).toFixed(1),(cy+l*Math.sin(a*Math.PI/180)).toFixed(1)];
  return `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff6e8" ${kcL(5)}/>`+Array.from({length:12},(_,i)=>{const [x,y]=P(i*30-60,R*0.8);return `<text x="${x}" y="${(+y+10).toFixed(1)}" text-anchor="middle" font-size="${(R*0.2).toFixed(0)}" font-weight="900" fill="#3a2a3f">${i+1}</text>`;}).join('')
    +Array.from({length:60},(_,i)=>{const [x1,y1]=P(i*6,R*0.95),[x2,y2]=P(i*6,R*(i%5?0.91:0.86));return `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="#3a2a3f" stroke-width="${i%5?1.5:3}"/>`;}).join('')
    +`<path d="M${cx} ${cy} L${P(ha,R*0.5).join(' ')}" stroke="#2b2235" stroke-width="9" stroke-linecap="round"/><path d="M${cx} ${cy} L${P(ma,R*0.74).join(' ')}" stroke="#a97cff" stroke-width="6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="#2b2235"/>`;
}
// what the timer is for: the recipe's own food (each recipe on the oven step)
const KC_TIME_FOOD={pizza:['the pizza','takes'],soup:['the soup','takes'],cookies:['the cookies','take'],cake:['the cake','takes']};
KC_STATIONS.oven={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, rid=kcRid(ctx), pz=kcMake('time',L,r,KC_TIME_FOOD[rid]?{food:KC_TIME_FOOD[rid]}:undefined), soup=rid==='soup', R=kcRecipe(rid)||{icon:'🍳'};
  let alive=true, fixed=false, dial=0, val=0;
  function dialG(){
    return `<circle cx="400" cy="250" r="190" fill="#fff6e8" ${kcL(5)}/>`+Array.from({length:10},(_,i)=>{const a=(-90+i*36)*Math.PI/180,x=400+150*Math.cos(a),y=250+150*Math.sin(a), n=i+1;
      return `<g data-num="${n}" class="pc-spot"><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="34" fill="${n===dial?'#ffd166':'#f1e4ff'}" ${kcL(3)}/><text x="${x.toFixed(0)}" y="${(y+12).toFixed(0)}" text-anchor="middle" font-size="36" font-weight="900" fill="#3a2a3f">${n}</text></g>`;}).join('')
      +(dial?`<path d="M400 250 L${(400+100*Math.cos((-90+(dial-1)*36)*Math.PI/180)).toFixed(0)} ${(250+100*Math.sin((-90+(dial-1)*36)*Math.PI/180)).toFixed(0)}" stroke="#2b2235" stroke-width="12" stroke-linecap="round"/>`:'')
      +`<circle cx="400" cy="250" r="40" fill="#a97cff" ${kcL(4)}/>`;
  }
  function draw(){
    let inner;
    if(pz.kind==='dial') inner=dialG();
    else if(pz.kind==='digital') inner=`<rect x="200" y="110" width="400" height="200" rx="30" fill="#2b2235" stroke="#fff" stroke-width="5"/><text x="400" y="250" text-anchor="middle" font-size="120" font-weight="900" fill="#8ff0d0" font-family="monospace">${String(val).padStart(2,'0')}</text>`
      +`<text x="400" y="370" text-anchor="middle" font-size="34" font-weight="900" fill="#fff">minutes</text>`;
    else inner=kcClockG(400,250,190,pz.start);
    const svg=kcSvgIn(ctx,inner,[170,40,460,420]);
    if(pz.kind==='dial') kcPointer(svg,{down:(pt,e)=>{const g=e.target.closest&&e.target.closest('[data-num]');if(g)turn(+g.dataset.num);ctx.touch();}});
    tools();
  }
  function tools(){
    if(pz.kind==='digital'){ctx.tools.innerHTML=[1,5,10].map(n=>`<button class="btn ghost kc-tool" data-add="${n}" aria-label="Add ${n}">+${n}</button>`).join('')
      +`<button class="btn ghost kc-tool" id="kcClr" aria-label="Clear">↩</button><button class="btn pink kc-done" id="kcStartT" aria-label="Start">▶ <span class="tn">Start</span></button>`;
      ctx.tools.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{if(fixed)return;val=Math.min(60,val+(+b.dataset.add));SFX.click();draw();});
      $('#kcClr').onclick=()=>{if(fixed)return;val=0;SFX.click();draw();}; $('#kcStartT').onclick=check; return;}
    if(pz.kind==='clock'){ctx.tools.innerHTML=`<div class="kc-tops">`+pz.choices.map(c=>`<button class="btn ghost kc-topbtn pc-ans" data-t="${c}" aria-label="${c}">${c}</button>`).join('')+`</div>`;
      ctx.tools.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>pick(b.dataset.t)); return;}
    ctx.tools.innerHTML='';
  }
  function turn(n){if(fixed)return;dial=n;tone(500+n*40,0.05,'square',0.04);draw();
    if(n===pz.minutes){bake();return;}
    const k=ctx.miss(`That is ${n}. Find the number ${pz.minutes}.`); if(k>=2){dial=pz.minutes;draw();bake();}}
  function check(){if(fixed)return;if(val===pz.minutes){bake();return;}
    const k=ctx.miss(`That's ${val} minutes. We need ${pz.minutes}.`); if(k>=2){val=pz.minutes;draw();bake();}}
  function pick(t){if(fixed)return;ctx.touch();if(t===pz.answer){bake();return;}
    const k=ctx.miss(`Not quite! ${pz.hint}`); if(k>=2){toast(`✨ ${pz.answer}!`);bake();}}
  function bake(){
    if(fixed) return; fixed=true; SFX.happy(); ctx.tools.innerHTML='';
    kcSvgIn(ctx,`<rect x="190" y="60" width="420" height="380" rx="30" fill="#e9ddff" ${kcL(5)}/><rect x="230" y="150" width="340" height="230" rx="20" fill="#2b2235"/>`
      +`<rect class="kc-glow" x="240" y="160" width="320" height="210" rx="16" fill="#ffb347"/><text x="400" y="300" text-anchor="middle" font-size="110">${R.icon}</text>`
      +[260,330,400,470,540].map(x=>`<circle cx="${x}" cy="105" r="16" fill="#a97cff" ${kcL(3)}/>`).join(''),[170,40,460,420]);
    ctx.tools.innerHTML=`<div class="pc-bar" aria-hidden="true">⏲️<span><i class="kc-bake"></i></span>🔔</div>`;
    ctx.say(soup?'🍲 Simmer, simmer…':'🔥 Baking… the grown-up helper opens the oven!',soup?'The soup is cooking. Almost ready!':'It is baking. A grown-up helper will open the hot oven.');
    setTimeout(()=>{if(!alive)return;tone(1320,0.4,'sine',0.1);tone(1760,0.5,'sine',0.08,null,0.15);toast('🔔 Ding! Ready!');ctx.done();},KC_BAKE_MS);
  }
  ctx.say(pz.shown,pz.say); draw();
  return {pz:{kind:pz.kind,minutes:pz.minutes,answer:pz.answer},stop(){alive=false;},auto(){
    if(pz.kind==='dial') turn(pz.minutes); else if(pz.kind==='digital'){val=pz.minutes;check();} else pick(pz.answer);},
    hint(){if(pz.kind==='dial')kcPulse(ctx.stage.querySelector(`[data-num="${pz.minutes}"]`));tell(pz.hint);}};
}};

/* ---------- 🌸 words, 🤝 share: pick the answer ---------- */
function kcQuiz(ctx,pz,art){
  let alive=true, fixed=false;
  kcSvgIn(ctx,art,[150,40,500,420]);
  const wide=pz.choices.some(c=>c.length>10);
  ctx.tools.innerHTML=`<div class="kc-tops${wide?' kc-wide':''}">`+pz.choices.map((c,i)=>`<button class="btn ghost kc-topbtn pc-ans" data-ch="${i}" aria-label="${esc(c)}">${pz.pics?pz.pics[i]:esc(c)}</button>`).join('')+`</div>`;
  ctx.tools.querySelectorAll('[data-ch]').forEach(b=>b.onclick=()=>pick(pz.choices[+b.dataset.ch]));
  function pick(c){
    if(fixed) return; ctx.touch();
    if(c===pz.answer){fixed=true;ctx.done();return;}
    const n=ctx.miss(`Hmm, not quite! ${pz.hint}`);
    if(n>=2){fixed=true;const b=ctx.tools.querySelector(`[data-ch="${pz.choices.indexOf(pz.answer)}"]`);kcPulse(b);toast(`✨ ${pz.pics?pz.pics[pz.choices.indexOf(pz.answer)]:pz.answer}`);setTimeout(()=>{if(alive)ctx.done();},1300);}
  }
  ctx.say(pz.shown,pz.say);
  return {answer:pz.answer,stop(){alive=false;},auto(){pick(pz.answer);},hint(){kcPulse(ctx.tools.querySelector('.kc-tops'));tell(pz.hint);}};
}
// the other lines on a 🧠 recipe card never name a dish (only the line with this recipe's word does)
const KC_DISH_WORDS=/pancake|pizza|soup|salad|cookie|sundae|cake|sandwich|smoothie/i;
const KC_WORD_OF={sundae:'sundae',soup:'thyme',cake:'flour',cookies:'eight',pizza:'whole',sandwich:'roll'};
const kcCardG=lines=>`<g transform="translate(160 70)"><rect width="480" height="${70+lines.length*62}" rx="22" fill="#fff6e8" stroke="#c98b52" stroke-width="5" stroke-dasharray="12 8"/>`
  +`<text x="240" y="48" text-anchor="middle" font-size="30" font-weight="900" fill="#8a6a4a">🧾 Recipe card</text>`
  +lines.map((t,i,a)=>{const fs=Math.max(22,Math.min(30,Math.floor(420/(Math.max(...a.map(x=>x.length))*0.56)))); // long lines: smaller letters (the same on the whole card) so they fit
    return `<text x="30" y="${108+i*62}" font-size="${fs}" font-weight="800" fill="#3a2a3f"${t.length*0.56*fs>420?' textLength="420" lengthAdjust="spacingAndGlyphs"':''}>${esc(t)}</text>`;}).join('')+`</g>`;
KC_STATIONS.words={start(ctx){
  const L=ctx.lvl, rid=kcRid(ctx), pz=kcMake('words',L,ctx.rnd,{w:KC_WORD_OF[rid],not:KC_DISH_WORDS}); // the 🧠 card only names this dish
  const art=L==='hard'?kcCardG(pz.card):L==='medium'?kcCardG([pz.line]):`<circle cx="400" cy="250" r="150" fill="#f1e4ff" ${kcL(5)}/><text x="400" y="300" text-anchor="middle" font-size="150">👂</text>`;
  return kcQuiz(ctx,pz,art);
}};
KC_STATIONS.share={start(ctx){
  const pz=kcMake('parts','hard',ctx.rnd,{share:['cookie','cookies']}), sh=Object.keys(KC_COOKIES);
  const per=Math.min(pz.N,10), art=Array.from({length:pz.N},(_,i)=>kcCookie(sh[i%4],400+((i%per)-(per-1)/2)*66,140+Math.floor(i/per)*72,0.95)).join('')
    +Array.from({length:pz.friends},(_,i)=>{const x=400+(i-(pz.friends-1)/2)*150;return `<circle cx="${x}" cy="390" r="46" fill="#ffd1ea" ${kcL(4)}/><circle cx="${x-14}" cy="380" r="5" fill="#2b2235"/><circle cx="${x+14}" cy="380" r="5" fill="#2b2235"/><path d="M${x-14} 400 Q${x} 414 ${x+14} 400" stroke="#2b2235" stroke-width="4" fill="none" stroke-linecap="round"/>`;}).join('');
  return kcQuiz(ctx,pz,art);
}};

/* ---------- 🔢 Steps in order ---------- */
const KC_SEQ_OF={sandwich:'a sandwich',cookies:'cookies',sundae:'a smoothie',pancakes:'pancakes',fruit:'fruit salad'};
KC_STATIONS.steps={start(ctx){
  const L=ctx.lvl, pz=kcMake('sequence',L,ctx.rnd,{name:KC_SEQ_OF[kcRid(ctx)]});
  let i=0, alive=true, fixed=false;
  function draw(){
    ctx.stage.innerHTML=`<div class="kc-seq"><div class="kc-slots">`+pz.order.map((t,j)=>`<div class="kc-slot2${j<i?' on':''}"><b>${j+1}</b>${j<i?`<span>${pz.pics?pz.pics[pz.cards.indexOf(t)]+' ':''}${esc(t)}</span>`:''}</div>`).join('')+`</div>`
      +`<div class="kc-cards">`+pz.cards.map((t,j)=>pz.order.indexOf(t)>-1&&pz.order.indexOf(t)<i?'':`<button class="btn ghost kc-card2" data-c="${j}" aria-label="${esc(t)}">${pz.pics?`<span class="kc-cpic">${pz.pics[j]}</span>`:''}<span>${esc(t)}</span></button>`).join('')+`</div></div>`;
    ctx.stage.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>pick(pz.cards[+b.dataset.c]));
  }
  function pick(t){
    if(fixed) return; ctx.touch();
    if(t!==pz.order[i]){const n=ctx.miss(t===pz.silly?'That step is silly! Leave it out.':'Not that one yet! What comes next?');
      if(n<2&&!ctx.help()) return; t=pz.order[i];}
    i++; SFX.pop(); tone(440+i*60,0.07,'sine',0.07); draw();
    if(i>=pz.order.length){fixed=true;ctx.done();}
  }
  ctx.tools.innerHTML=''; ctx.say(pz.shown,pz.say); draw();
  return {order:pz.order.slice(),stop(){alive=false;},auto(){while(!fixed)pick(pz.order[i]);},hint(){
    kcPulse(ctx.stage.querySelector(`[data-c="${pz.cards.indexOf(pz.order[i])}"]`));tell(i?'What happens next?':pz.hint);}};
}};
