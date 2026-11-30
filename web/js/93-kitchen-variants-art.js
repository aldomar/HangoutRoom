'use strict';
/* =====================================================================
   93. 🍽️ RECIPE VARIANTS: the pictures (v1.98)
   KC_VES: a variant's own bowl ({back(), front()} in the plain bowl's place: back at y -70, front down to y 0, the food
   piled between), drawn by the 🥣 bowl, ✨ plate and 🍨 ice cream stations through kcVes(ctx) (section 92) and by its dish.
   KC_VAR_ART[variant id] = d => the dish (standing on y = 0 inside -96 -132 192 140, like KC_DISH_ART), read by kcDishG
   (section 80) whenever a dish has a `v`. Each one draws what she really made: d.f (food, layers, shapes, scoops) and d.c
   (toppings), with the variant's look around it. Strict XML only (no repeated attributes).
   ===================================================================== */
const kcVcl=(v,a,b)=>Math.max(a,Math.min(b,+v||0));
const kcVf=d=>Array.isArray(d&&d.f)?d.f:[], kcVc=d=>(Array.isArray(d&&d.c)?d.c:[]).filter(t=>t&&KC_TOPS[t.k]);
// the plain bowl's front edge, half as wide at each height (78 at the rim, 36 at the bottom)
const kcVbw=y=>78-(y+70)*0.6;

/* ---------- the bowls ---------- */
const KC_VES={
  berry:{back:()=>`<ellipse cx="0" cy="-70" rx="78" ry="20" fill="#ffe0ec" ${kcL(4)}/><ellipse cx="0" cy="-68" rx="68" ry="14" fill="#ffb3cf"/>`,
    front:()=>`<path d="M-78 -70 Q-74 -10 -36 -4 L-30 0 H30 L36 -4 Q74 -10 78 -70 Q40 -50 0 -50 Q-40 -50 -78 -70Z" fill="#ff6fa8" ${kcL(4)}/>`
      +`<path d="M-62 -52 Q-56 -26 -34 -18" stroke="#fff" stroke-width="6" opacity=".35" fill="none" stroke-linecap="round"/>`
      +[[-40,-30,'#e8336b'],[0,-28,'#4a5bd4'],[40,-30,'#6b3f99']].map(([x,y,c])=>`<circle cx="${x}" cy="${y}" r="6" fill="${c}"/><circle cx="${x-2}" cy="${y-2}" r="1.6" fill="#fff" opacity=".6"/>`).join('')},
  boat:{back:()=>`<path d="M56 -78 Q70 -110 60 -126 Q72 -106 80 -118 Q80 -98 90 -102 Q84 -86 70 -74Z" fill="#4caf50" ${kcL(3)}/>`
      +`<ellipse cx="0" cy="-68" rx="86" ry="18" fill="#c98a1a" ${kcL(4)}/><ellipse cx="0" cy="-67" rx="78" ry="13" fill="#fff3b0"/>`,
    front:()=>`<path d="M-86 -68 Q-80 -8 -30 -4 H30 Q80 -8 86 -68 Q40 -52 0 -52 Q-40 -52 -86 -68Z" fill="#f0b429" ${kcL(4)}/>`
      +`<path d="M-62 -54 L-34 -12 M-30 -50 L0 -6 M2 -50 L32 -8 M34 -52 L58 -20 M62 -54 L36 -10 M30 -50 L4 -6 M-2 -50 L-30 -8 M-34 -52 L-58 -18" stroke="#b8801a" stroke-width="2.5" fill="none"/>`},
  melon:{back:()=>`<path d="M-66 -72 Q0 -150 66 -72" stroke="#2e7d32" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M-66 -72 Q0 -150 66 -72" stroke="#8bc34a" stroke-width="4" fill="none" stroke-linecap="round"/>`
      +`<ellipse cx="0" cy="-70" rx="78" ry="20" fill="#8bc34a" ${kcL(4)}/><ellipse cx="0" cy="-68" rx="70" ry="15" fill="#ff8a9a"/>`,
    front:()=>`<path d="M-78 -70 L-65 -60 L-52 -70 L-39 -60 L-26 -70 L-13 -60 L0 -70 L13 -60 L26 -70 L39 -60 L52 -70 L65 -60 L78 -70 Q74 -10 -6 -2 L-30 0 Q-74 -10 -78 -70Z" fill="#4caf50" ${kcL(4)}/>`
      +[-50,-20,10,40].map(x=>`<path d="M${x} -58 Q${x+6} -30 ${x+2} -8" stroke="#2e7d32" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')},
  glass:{back:()=>`<path d="M14 -70 L40 -130" stroke="#ff8cc6" stroke-width="9" stroke-linecap="round"/><path d="M18 -78 L22 -86 M28 -98 L32 -106 M36 -118 L38 -122" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`
      +`<ellipse cx="0" cy="-70" rx="62" ry="14" fill="#e6f6ff" ${kcL(4)}/>`,
    front:()=>`<path d="M-62 -70 L-44 -4 Q0 4 44 -4 L62 -70 Q0 -56 -62 -70Z" fill="#d9f2ff" opacity=".8" ${kcL(4)}/><path d="M-48 -58 L-36 -14" stroke="#fff" stroke-width="6" opacity=".6" stroke-linecap="round"/>`},
  rainbow:{back:()=>kcBowlBack(),
    front:()=>`<path d="M-78 -70 Q-74 -10 -36 -4 L-30 0 H30 L36 -4 Q74 -10 78 -70 Q40 -50 0 -50 Q-40 -50 -78 -70Z" fill="#fff6e8" ${kcL(4)}/>`
      +[['#ff4d6d',-56],['#ff9f1c',-46],['#ffd23f',-36],['#4caf50',-26],['#4a5bd4',-16]].map(([c,y])=>{const w=kcVbw(y)-7;return `<path d="M${-w} ${y} Q0 ${y+12} ${w} ${y}" stroke="${c}" stroke-width="7" fill="none" stroke-linecap="round"/>`;}).join('')},
  mold:{back:()=>`<ellipse cx="0" cy="-66" rx="84" ry="16" fill="#cfefff" ${kcL(4)}/>`,
    front:()=>`<rect x="-84" y="-66" width="168" height="62" rx="16" fill="#9fd8ff" ${kcL(4)}/>`
      +[-50,0,50].map(x=>`<rect x="${x-18}" y="-58" width="36" height="46" rx="16" fill="#e6f6ff" stroke="#6fb8e8" stroke-width="3"/>`).join('')}
};

/* ---------- 🥗 fruit in its own bowl (the plain dish, with the variant's bowl) ---------- */
function kcVarBowl(d,ves){
  const f=kcVf(d).filter(k=>KC_FOOD[k]).slice(0,18), pile=kcPile(d.id||'x',f.length);
  return kcBowlBack(ves)+f.map((k,i)=>kcFood(k,pile[i].x,pile[i].y,0.62)).join('')+kcBowlFront(ves)
    +(Array.isArray(d.rim)?d.rim:[]).map((k,i)=>k&&KC_TOPS[k]?kcTop(k,kcRimPt(i).x,kcRimPt(i).y+14,0.7):'').join('')
    +kcVc(d).slice(0,16).map(t=>kcTop(t.k,kcVcl(t.x,-80,80),kcVcl(t.y,-120,-40),0.8)).join('');
}
Object.assign(KC_VAR_ART,{
  berryBowl:d=>kcVarBowl(d,KC_VES.berry),
  tropical:d=>kcVarBowl(d,KC_VES.boat),
  melonBasket:d=>kcVarBowl(d,KC_VES.melon),
  rainbowSundae:d=>kcVarBowl(d,KC_VES.rainbow)
    +[[-40,-100,'#ff4d6d',20],[-18,-112,'#ffd23f',-30],[6,-104,'#4caf50',50],[30,-112,'#4a5bd4',-10],[44,-98,'#a97cff',30],[-30,-86,'#ff9f1c',70],[20,-90,'#ff8cc6',-60]]
      .map(([x,y,c,a])=>`<rect x="${x-5}" y="${y-1.8}" width="10" height="3.6" rx="1.8" fill="${c}" transform="rotate(${a} ${x} ${y})"/>`).join('')
});

/* ---------- 🥞 pancakes ---------- */
const kcPcN=d=>Math.max(1,Math.min(4,kcVf(d).filter(k=>k==='pancake'||k==='crispy').length||3));
function kcPcDots(d,col){
  const n=kcPcN(d), top=-20-(n-1)*14; let s='';
  for(let i=0;i<n;i++){const y=-20-i*14;[-58,-34,30,54].forEach((x,j)=>{s+=`<ellipse cx="${x+(i%2)*6}" cy="${y+13-Math.abs(x)/12}" rx="3.4" ry="2.4" fill="${col}"/>`;});}
  return s+[[-52,top-6],[-40,top+3],[46,top-2],[56,top-9]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="${col}"/>`).join('');
}
KC_VAR_ART.pcBlue=d=>KC_DISH_ART.pancakes(d)+kcPcDots(d,'#4a5bd4');
KC_VAR_ART.pcChip=d=>KC_DISH_ART.pancakes(d)+kcPcDots(d,'#5a3a22');
KC_VAR_ART.pcSmile=d=>{ // the toppings make a face on the top pancake: 2 eyes, the rest a smile
  const n=kcPcN(d), top=-20-(n-1)*14, c=kcVc(d).slice(0,16), plain=Object.assign({},d,{c:[]}), eyes=c.slice(0,2), rest=c.slice(2);
  let s=KC_DISH_ART.pancakes(plain);
  s+=eyes.length?eyes.map((t,i)=>kcTop(t.k,i?20:-20,top-10,0.62)).join(''):`<circle cx="-20" cy="${top-10}" r="5" fill="#5a3a22"/><circle cx="20" cy="${top-10}" r="5" fill="#5a3a22"/>`;
  if(rest.length) s+=rest.map((t,i)=>{const u=rest.length===1?0:-1+2*i/(rest.length-1), x=u*38;return kcTop(t.k,x.toFixed(1),(top-2+11*(1-u*u)).toFixed(1),0.5);}).join('');
  else s+=`<path d="M-30 ${top} Q0 ${top+14} 30 ${top}" stroke="#5a3a22" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  return s;
};

/* ---------- 🥪 sandwiches ---------- */
KC_VAR_ART.grilled=d=>KC_DISH_ART.sandwich(d).split('#f3d29a').join('#e3a24f').split('#c98b52').join('#9a5a24')
  +[-60,-30,0,30,60].map(x=>`<path d="M${x-6} -24 l12 -4" stroke="#7a4214" stroke-width="2.5" opacity=".6" stroke-linecap="round"/>`).join('');
KC_VAR_ART.club=d=>{ // a triple-decker: bread, fillings, bread, the fillings again, bread, and a pick with a star
  const f=kcVf(d), m=f.filter(k=>KC_FILLINGS.includes(k)).slice(0,4), cut=f.find(k=>/^cut/.test(k))||'';
  const mid=m.length?m:['tomato','lettuce'], layers=['bread'].concat(mid,['bread'],mid.slice().reverse(),['bread']);
  const H=layers.reduce((s,k)=>s+(KC_LAYERS[k]||KC_LAYERS.bread).h-1,0), k=Math.min(1,100/H);
  const half=dx=>{let y=0,s='';layers.forEach(id=>{const [g,h]=kcLayer(id,y,cut?60:124);s+=g;y-=h-1;});
    return `<g transform="translate(${dx} -14) scale(1 ${k.toFixed(3)})">${s}</g><path d="M${dx} ${(-14-H*k+6).toFixed(1)} v-16" stroke="#c98b52" stroke-width="3"/>`
      +`<path d="${starPath(dx,-14-H*k-14,8)}" fill="#ffd166" ${kcL(2)}/>`;};
  return kcPlateG()+(cut?half(-34)+half(34):half(0));
};
KC_VAR_ART.bear=d=>{ // two bear faces seen from above, the filling peeking out round the edge
  const m=kcVf(d).find(k=>KC_FILLINGS.includes(k))||'jam', col=KC_LAYERS[m].c;
  const bear=x=>`<circle cx="${x-28}" cy="-80" r="13" fill="#f3d29a" ${kcL(3)}/><circle cx="${x+28}" cy="-80" r="13" fill="#f3d29a" ${kcL(3)}/>`
    +`<circle cx="${x-28}" cy="-80" r="6" fill="${col}"/><circle cx="${x+28}" cy="-80" r="6" fill="${col}"/>`
    +`<circle cx="${x}" cy="-50" r="41" fill="${col}" ${kcL(3)}/><circle cx="${x}" cy="-52" r="37" fill="#f3d29a" ${kcL(3)}/><circle cx="${x}" cy="-52" r="29" fill="#f8e3b8"/>`
    +`<circle cx="${x-12}" cy="-60" r="4" fill="#3a2a3f"/><circle cx="${x+12}" cy="-60" r="4" fill="#3a2a3f"/>`
    +`<ellipse cx="${x}" cy="-44" rx="12" ry="9" fill="#e8c48a"/><ellipse cx="${x}" cy="-48" rx="4.5" ry="3.5" fill="#3a2a3f"/>`
    +`<circle cx="${x-22}" cy="-44" r="4" fill="#ff8cc6" opacity=".5"/><circle cx="${x+22}" cy="-44" r="4" fill="#ff8cc6" opacity=".5"/>`;
  return kcPlateG()+bear(-44)+bear(44);
};

/* ---------- 🍕 pizzas ---------- */
const kcVPzTops=(d,cx,cy,ax,ay)=>kcVc(d).slice(0,16).map(t=>kcTop(t.k,kcVcl(t.x,-ax,ax),cy+kcVcl(t.y,-ay,ay),0.55)).join('');
KC_VAR_ART.heartPizza=d=>`<g transform="translate(0 -38) scale(1.12 0.56)"><path d="${heartPath(0,4,70)}" fill="#c98b52" ${kcL(5)}/><path d="${heartPath(0,2,58)}" fill="#e0443a"/>`
  +[[-34,-30,20,14],[30,-30,20,14],[0,10,24,14],[-16,-8,14,10],[18,-6,14,10]].map(([x,y,a,b])=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff1a8" opacity=".85"/>`).join('')+`</g>`
  +kcVPzTops(d,0,-36,48,16);
KC_VAR_ART.veggiePizza=d=>KC_DISH_ART.pizza(d).split('#e0443a').join('#6fbf4a')
  +[[-54,-30,-30],[-20,-50,20],[48,-36,60],[10,-14,-50],[-40,-14,40]].map(([x,y,a])=>`<ellipse cx="${x}" cy="${y}" rx="7" ry="3.5" fill="#2f8a3a" transform="rotate(${a} ${x} ${y})"/>`).join('');
KC_VAR_ART.sunPizza=d=>{
  let rays=''; for(let i=0;i<14;i++){const a=2*Math.PI*i/14, b=0.16, P=(r,ry,t)=>`${(r*Math.cos(t)).toFixed(1)} ${(-30+ry*Math.sin(t)).toFixed(1)}`;
    rays+=`<path d="M${P(86,36,a-b)} L${P(100,52,a)} L${P(86,36,a+b)}Z" fill="#ffd23f" stroke="#e0a91a" stroke-width="2" stroke-linejoin="round"/>`;}
  return `<g transform="translate(0 -30) scale(0.86) translate(0 30)">${rays}${KC_DISH_ART.pizza(d)}</g>`;
};

/* ---------- 🍲 soups ---------- */
function kcVSoup(d,o){ // the Veggie Soup's bowl, with its own broth, bowl color and extras
  const f=kcVf(d).filter(k=>KC_FOOD[k]&&KC_FOOD[k].kind==='veg').slice(0,10), pile=kcPile(d.id||'x',f.length);
  return `<path d="M-60 -110 q-8 -12 0 -22 M0 -114 q-8 -12 0 -22 M60 -110 q-8 -12 0 -22" stroke="#fff" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>`
    +(o.stem||'')+`<ellipse cx="0" cy="-70" rx="78" ry="20" fill="${o.rim||'#fff6e8'}" ${kcL(4)}/><ellipse cx="0" cy="-68" rx="68" ry="14" fill="${o.broth}"/>`
    +(o.under||'')+f.map((k,i)=>kcFood(k,pile[i].x*0.9,-68+((pile[i].y+70)*0.25),0.45)).join('')
    +`<path d="M-78 -70 Q-74 -10 -36 -4 L-30 0 H30 L36 -4 Q74 -10 78 -70 Q40 -54 0 -54 Q-40 -54 -78 -70Z" fill="${o.bowl||'#7ab8ff'}" ${kcL(4)}/>`+(o.front||'');
}
KC_VAR_ART.tomatoSoup=d=>kcVSoup(d,{broth:'#e8473a',front:[-40,0,40].map(x=>`<path d="${heartPath(x,-30,7)}" fill="#fff" opacity=".8"/>`).join('')});
KC_VAR_ART.pumpkinSoup=d=>kcVSoup(d,{broth:'#ffa94d',bowl:'#ff8a1c',rim:'#ffc47a',
  stem:`<path d="M64 -84 q4 -18 16 -22" stroke="#3f9a4d" stroke-width="8" fill="none" stroke-linecap="round"/>`,
  front:[-44,-16,16,44].map(x=>`<path d="M${x} -56 Q${x+(x<0?-6:6)} -30 ${x*0.6} -6" stroke="#d9600f" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')});
KC_VAR_ART.noodleSoup=d=>kcVSoup(d,{broth:'#ffd76a',
  under:[-74,-70,-66,-62].map((y,i)=>`<path d="M${-56+i*6} ${y} q8 -6 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" stroke="#fff3c4" stroke-width="4" fill="none" stroke-linecap="round"/>`).join(''),
  front:`<path d="M30 -92 L64 -60 M40 -96 L72 -62" stroke="#8a5a3a" stroke-width="4" stroke-linecap="round"/>`});

/* ---------- 🍪 cookies ---------- */
const KC_VCK_SPOTS=[[-50,-26],[0,-24],[50,-26],[-26,-48],[26,-48],[0,-70],[-60,-56]];
const kcVCk=(d,ok,def)=>{const f=kcVf(d).filter(ok).slice(0,7);return f.length?f:def;};
KC_VAR_ART.sugarCookies=d=>kcPlateG()+kcVCk(d,k=>KC_COOKIES[k],['heart','star','circle']).map((k,i)=>{const [x,y]=KC_VCK_SPOTS[i];
  return kcCookie(k,x,y,0.72,['#ffffff','#ffd1ea','#d9f2ff','#fff3b0'][i%4]).split('#e8b26a').join('#f8e0b8').split('#a8692a').join('#d9a86a')
    +[[-8,-6],[7,-8],[-2,8],[9,5]].map(([a,b])=>`<circle cx="${x+a*0.72}" cy="${y+b*0.72}" r="1.4" fill="#fff"/>`).join('');}).join('');
KC_VAR_ART.gingerFriends=d=>kcPlateG()+kcVCk(d,k=>k==='ginger'||KC_COOKIES[k],['ginger','ginger','ginger']).map((k,i)=>kcCookie(k,KC_VCK_SPOTS[i][0],KC_VCK_SPOTS[i][1],0.72,['#ff8cc6','#8ff0d0','#ffd166'][i%3])).join('');
KC_VAR_ART.sprinkleCookies=d=>kcPlateG()+kcVCk(d,k=>KC_COOKIES[k],['circle','star','heart']).map((k,i)=>{const [x,y]=KC_VCK_SPOTS[i];
  return kcCookie(k,x,y,0.72,'#fff6fb')+[['#ff4d6d',-7,-5,30],['#ffd23f',5,-7,-40],['#4caf50',-3,6,70],['#4a5bd4',8,4,10],['#a97cff',-9,3,-60],['#ff9f1c',2,-1,45]]
    .map(([c,a,b,r])=>`<rect x="${(x+a*0.72-2.6).toFixed(1)}" y="${(y+b*0.72-1).toFixed(1)}" width="5.2" height="2" rx="1" fill="${c}" transform="rotate(${r} ${(x+a*0.72).toFixed(1)} ${(y+b*0.72).toFixed(1)})"/>`).join('');}).join('');

/* ---------- 🍨 milkshake + frozen pops ---------- */
const kcVIce=d=>{const f=kcVf(d).filter(k=>KC_ICE.includes(k)).slice(0,8);return f.length?f:['iceVanilla'];};
const kcVIceC=k=>KC_ICE_C[KC_ICE.indexOf(k)]||'#fff3d1';
KC_VAR_ART.shake=d=>{ // a tall glass, the shake in stripes of her scoops' flavors, cream, her toppings and a straw
  const f=kcVIce(d), n=f.length, top=-96, bot=-6, h=(bot-top)/n, X=y=>46-(y-top)*(14/(bot-top));
  let s=`<path d="M8 -96 L34 -130" stroke="#ff8cc6" stroke-width="8" stroke-linecap="round"/><path d="M12 -102 l3 -5 M20 -113 l3 -5 M28 -124 l2 -3" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`;
  s+=f.map((k,i)=>{const y0=top+i*h, y1=y0+h;return `<path d="M${-X(y0)+3} ${y0.toFixed(1)} L${(-X(y1)+3).toFixed(1)} ${y1.toFixed(1)} H${(X(y1)-3).toFixed(1)} L${X(y0)-3} ${y0.toFixed(1)}Z" fill="${kcVIceC(k)}"/>`;}).join('');
  s+=`<path d="M-46 ${top} L-32 ${bot} Q0 ${bot+6} 32 ${bot} L46 ${top}" fill="#d9f2ff" fill-opacity=".25" ${kcL(4)}/><path d="M-36 ${top+10} L-28 ${bot-10}" stroke="#fff" stroke-width="5" opacity=".6" stroke-linecap="round"/>`
    +[-30,-12,8,26,0,-20,18].map((x,i)=>`<circle cx="${x}" cy="${top-4-(i>3?10:0)}" r="${i>3?11:13}" fill="#fffaf5" ${kcL(2)}/>`).join('');
  return s+kcVc(d).slice(0,8).map((t,i)=>kcTop(t.k,(-24+i*7).toFixed(1),(top-14-(i%3)*6).toFixed(1),0.6)).join('');
};
KC_VAR_ART.pops=d=>{ // a pop for each flavor (up to 4) in a little stand, her toppings dotted on them
  const f=[...new Set(kcVIce(d))].concat(kcVIce(d)).slice(0,Math.min(4,Math.max(3,new Set(kcVIce(d)).size))), n=f.length, gap=150/n;
  let s=`<rect x="-84" y="-30" width="168" height="26" rx="10" fill="#a97cff" ${kcL(3)}/>`;
  const xs=f.map((k,i)=>-75+gap*(i+0.5));
  s=f.map((k,i)=>{const x=xs[i];return `<rect x="${x-4}" y="-44" width="8" height="26" rx="3" fill="#e8c48a" ${kcL(2)}/>`
    +`<rect x="${(x-gap*0.36).toFixed(1)}" y="-118" width="${(gap*0.72).toFixed(1)}" height="78" rx="${(gap*0.3).toFixed(1)}" fill="${kcVIceC(k)}" ${kcL(3)}/>`
    +`<path d="M${(x-gap*0.24).toFixed(1)} -106 v40" stroke="#fff" stroke-width="5" opacity=".5" stroke-linecap="round"/>`;}).join('')+s;
  return s+kcVc(d).slice(0,12).map((t,i)=>kcTop(t.k,(xs[i%n]+((i/n|0)%2?8:-6)).toFixed(1),(-102+((i/n|0)*20)%60).toFixed(1),0.45)).join('');
};

/* ---------- 🎂 cakes ---------- */
function kcVCake(d,o){ // the Birthday Cake's drawing, with its own flavors, frosting, height and extras on top
  const f=kcVf(d), lay=f.filter(k=>KC_CAKES[k]).slice(0,4), n=Math.min(8,f.filter(k=>k==='candle').length);
  const L=lay.length?lay:o.def, H=Math.min(o.hmax||26,(o.total||64)/L.length);
  let s=kcPlateG(), y=-14;
  L.forEach((k,i)=>{const w=74-i*6;s+=`<rect x="${-w}" y="${(y-H).toFixed(1)}" width="${2*w}" height="${H.toFixed(1)}" rx="6" fill="${KC_CAKES[k].c}" ${kcL(2.5)}/>`
    +`<path d="M${-w} ${(y-H+5).toFixed(1)} h${2*w}" stroke="${o.cream||'#fff6fb'}" stroke-width="4"/>`;y-=H;});
  const w=74-(L.length-1)*6;
  s+=`<path d="M${-w-2} ${y+2} Q${-w} ${y-10} 0 ${y-10} Q${w} ${y-10} ${w+2} ${y+2} Q${w*0.6} ${y+12} ${w*0.3} ${y+4} Q0 ${y+14} ${-w*0.4} ${y+5} Q${-w*0.7} ${y+12} ${-w-2} ${y+2}Z" fill="${o.frost||'#ffd1ea'}" ${kcL(2.5)}/>`;
  if(o.extra) s+=o.extra(y,w);
  for(let i=0;i<n;i++){let x=(n===1?(o.mid?-w*0.5:0):-w*0.7+1.4*w*i/(n-1)); if(o.mid&&Math.abs(x)<18) x+=x<0?-18:18;
    s+=`<rect x="${(x-3).toFixed(1)}" y="${y-32}" width="6" height="24" rx="2" fill="${['#8ff0d0','#a97cff','#ffd166','#ff8cc6'][i%4]}" ${kcL(1.5)}/>`
    +`<path d="M${x.toFixed(1)} ${y-44} Q${(x+6).toFixed(1)} ${y-36} ${x.toFixed(1)} ${y-32} Q${(x-6).toFixed(1)} ${y-36} ${x.toFixed(1)} ${y-44}Z" fill="#ffb347"/>`;}
  return s+(o.over?o.over(y,w):'');
}
KC_VAR_ART.berryCake=d=>kcVCake(d,{def:['berry','vanilla','berry'],frost:'#ff8fb8',cream:'#ffd6e6',
  extra:(y,w)=>[-0.8,-0.4,0,0.4,0.8].map(u=>kcFood('strawberry',(u*w).toFixed(1),(y+9-Math.abs(u)*4).toFixed(1),0.42)).join('')});
KC_VAR_ART.tower=d=>kcVCake(d,{def:['choc','vanilla','berry','lemon'],total:76,hmax:22,frost:'#6b3f22',
  extra:(y,w)=>[-0.7,-0.3,0.15,0.55].map((u,i)=>`<path d="M${(u*w).toFixed(1)} ${y+6} v${10+(i%2)*8}" stroke="#6b3f22" stroke-width="7" stroke-linecap="round"/>`).join('')});
KC_VAR_ART.topper=d=>kcVCake(d,{def:['vanilla','lemon'],total:44,mid:1,
  over:y=>`<path d="M0 ${y-4} v-24" stroke="#c98b52" stroke-width="3"/>`
    +`<ellipse cx="-8" cy="${y-58}" rx="5" ry="12" fill="#fff6fb" ${kcL(2)} transform="rotate(-14 -8 ${y-58})"/><ellipse cx="8" cy="${y-58}" rx="5" ry="12" fill="#fff6fb" ${kcL(2)} transform="rotate(14 8 ${y-58})"/>`
    +`<path d="${starPath(0,y-38,16,8)}" fill="#ffd166" ${kcL(2)}/>`
    +`<circle cx="-5" cy="${y-40}" r="2" fill="#3a2a3f"/><circle cx="5" cy="${y-40}" r="2" fill="#3a2a3f"/><path d="M-4 ${y-35} Q0 ${y-32} 4 ${y-35}" stroke="#3a2a3f" stroke-width="1.6" fill="none" stroke-linecap="round"/>`});
