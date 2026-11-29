'use strict';
/* =====================================================================
   84. 🍳 KITCHEN PANTRY (v1.94): the food, toppings and dish pictures for recipes 3-8
   (🥪 Sandwich Shop, 🍕 Pizza Party, 🍲 Garden Veggie Soup, 🍪 Cookie Bakery, 🍨 Smoothie & Sundae Bar, 🎂 Birthday Cake).
   KC_FOOD gets the ice cream scoops (kind 'ice', no color, so the 🗂️ sort maker never picks them).
   KC_TOPS gets the pizza toppings (after KC_TOP_IDS was made, so the ✨ plate's buttons stay the same).
   KC_LAYERS: sandwich fillings, KC_CAKES: cake layer flavors, KC_COOKIES: cutter shapes.
   Every one of these ids is saved inside dishes: never rename them.
   A dish keeps a few extra words in f (still plain ids): 'cut2' 'cut4' 'cutX' (how a sandwich was cut), 'cutN' (pizza slices),
   'candle' (one per candle). KC_DISH_ART[recipe] draws each dish standing on y = 0 inside -96 -132 192 140.
   ===================================================================== */
Object.assign(KC_ICON,{spread:'🖌️',stack:'🥪',slice:'🍕',roll:'📏',oven:'⏲️',words:'🌸',share:'🤝',steps:'🔢',pot:'🍲',sort:'🗂️',
  blend:'🥤',icecream:'🍨',cutters:'⭐',tray:'🍪',candles:'🕯️'});

/* ---------- 🍨 ice cream scoops (drawn about 40 across) ---------- */
const kcScoopD=(c,hi)=>()=>`<path d="M-17 8 Q-22 -14 0 -17 Q22 -14 17 8 Q10 3 4 9 Q-2 3 -8 9 Q-12 4 -17 8Z" fill="${c}" ${kcL()}/><ellipse cx="-6" cy="-8" rx="5" ry="3" fill="${hi}" opacity=".7"/>`;
Object.assign(KC_FOOD,{
  iceVanilla:{name:'vanilla scoop',many:'vanilla scoops',flavor:'vanilla',kind:'ice',col:'',d:kcScoopD('#fff3d1','#fff')},
  iceChoc:{name:'chocolate scoop',many:'chocolate scoops',flavor:'chocolate',kind:'ice',col:'',d:kcScoopD('#8a5a3a','#b88a66')},
  iceBerry:{name:'strawberry scoop',many:'strawberry scoops',flavor:'strawberry',kind:'ice',col:'',d:kcScoopD('#ff9cc0','#ffd6e6')},
  iceMint:{name:'mint scoop',many:'mint scoops',flavor:'mint',kind:'ice',col:'',d:kcScoopD('#9fe8c8','#e6fff4')}
});

/* ---------- 🍕 pizza toppings ---------- */
Object.assign(KC_TOPS,{
  pepperoni:{icon:'🍕',name:'pepperoni slice',many:'pepperoni slices',d:()=>`<circle r="10" fill="#d6453d" ${kcL(2)}/><circle cx="-3" cy="-3" r="1.6" fill="#9b2a24"/><circle cx="4" cy="2" r="1.6" fill="#9b2a24"/><circle cx="-1" cy="5" r="1.3" fill="#9b2a24"/>`},
  mushroom:{icon:'🍄',name:'mushroom',many:'mushrooms',d:()=>`<rect x="-3.5" y="-1" width="7" height="9" rx="2" fill="#f1e0c8" ${kcL(2)}/><path d="M-11 1 Q-11 -11 0 -11 Q11 -11 11 1Z" fill="#c9a27a" ${kcL(2)}/>`},
  olive:{icon:'🫒',name:'olive',many:'olives',d:()=>`<circle r="8" fill="#3b3346" ${kcL(2)}/><circle r="3.2" fill="#e9b04a"/>`},
  pepper:{icon:'🫑',name:'pepper',many:'peppers',d:()=>`<path d="M-10 0 A10 9 0 1 1 10 0 A10 9 0 1 1 -10 0Z" fill="none" stroke="#3f9a4d" stroke-width="5"/>`},
  tomato:{icon:'🍅',name:'tomato',many:'tomatoes',d:()=>`<circle r="10" fill="#ff4d6d" ${kcL(2)}/><circle r="6" fill="#ff8a8a"/><circle cx="-2" cy="-2" r="1.3" fill="#ffe08a"/><circle cx="2.5" cy="1.5" r="1.3" fill="#ffe08a"/>`},
  pineapple:{icon:'🍍',name:'pineapple',many:'pineapple',d:()=>`<path d="M-9 7 L-6 -8 L7 -8 L10 7Z" fill="#ffd23f" ${kcL(2)}/><path d="M-5 -1 l3 3 l3 -3 l3 3" stroke="#d9a41a" stroke-width="1.6" fill="none"/>`}
});
// the 🫐 tops maker's things for a pizza (🐣/🌟), and every thing name → its KC_TOPS id (🧠 uses KC_PIZZA_THINGS)
const KC_PIZZA_TOP_THINGS=[['pepperoni slice','pepperoni slices'],['mushroom','mushrooms'],['olive','olives']];
Object.assign(PC_TOP_OF,{'pepperoni slice':'pepperoni','mushroom':'mushroom','olive':'olive','mushrooms':'mushroom','olives':'olive',
  'peppers':'pepper','tomatoes':'tomato','pineapple':'pineapple'});

/* ---------- 🥪 sandwich layers (side view, width w, standing on y) ---------- */
const KC_LAYERS={
  bread:{name:'bread',icon:'🍞',c:'#f3d29a',e:'#c98b52',h:18},
  cheese:{name:'cheese',icon:'🧀',c:'#ffd23f',e:'#e0a91a',h:8,drip:1},
  lettuce:{name:'lettuce',icon:'🥬',c:'#8bc34a',e:'#4f8a2a',h:9,wave:1},
  tomato:{name:'tomato',icon:'🍅',c:'#ff4d6d',e:'#c42d4a',h:9},
  cucumber:{name:'cucumber',icon:'🥒',c:'#c8e88a',e:'#3f8a3a',h:8},
  egg:{name:'egg',icon:'🥚',c:'#fffaf0',e:'#ffc21a',h:9},
  jam:{name:'jam',icon:'🍓',c:'#d9385e',e:'#a0203f',h:6},
  banana:{name:'banana',icon:'🍌',c:'#fff3b0',e:'#d9b84a',h:8}
};
const KC_FILLINGS=['cheese','lettuce','tomato','cucumber','egg','jam','banana'];
function kcLayer(id,y,w){ // one layer whose bottom is at y; returns [svg, its height]
  const L=KC_LAYERS[id]||KC_LAYERS.bread, h=L.h, x=-w/2;
  if(id==='bread') return [`<rect x="${x}" y="${y-h}" width="${w}" height="${h}" rx="${h/2}" fill="${L.c}" stroke="${L.e}" stroke-width="3"/>`,h];
  const top=L.wave?`M${x-6} ${y} `+Array.from({length:9},(_,i)=>`Q${(x-6+(i+0.5)*(w+12)/9).toFixed(1)} ${y-h-5} ${(x-6+(i+1)*(w+12)/9).toFixed(1)} ${y-h+2}`).join(' ')+` L${x+w+6} ${y}Z`
    :`M${x-4} ${y} L${x-2} ${y-h} H${x+w+2} L${x+w+4} ${y}Z`;
  return [`<path d="${top}" fill="${L.c}" stroke="${L.e}" stroke-width="2.5" stroke-linejoin="round"/>`+(L.drip?`<path d="M${x+20} ${y} q4 8 8 0 M${x+w-34} ${y} q4 10 8 0" fill="${L.c}" stroke="${L.e}" stroke-width="2"/>`:''),h];
}

/* ---------- 🎂 cake layers + 🍪 cookie shapes ---------- */
const KC_CAKES={vanilla:{name:'vanilla',c:'#fff1c9'},choc:{name:'chocolate',c:'#8a5a3a'},berry:{name:'strawberry',c:'#ffb3cf'},lemon:{name:'lemon',c:'#ffe680'}};
const KC_COOKIES={star:{name:'star',icon:'⭐'},heart:{name:'heart',icon:'💗'},moon:{name:'moon',icon:'🌙'},circle:{name:'circle',icon:'🟤'}};
function kcCookie(sh,x,y,k,ice){
  const s=k||1, gb=sh==='ginger', fill=gb?'#b8743a':'#e8b26a', st2=`stroke="${gb?'#6b3f22':'#a8692a'}" stroke-width="${(3/s).toFixed(1)}"`;
  if(gb) return `<g transform="translate(${x} ${y}) scale(${s})"><path d="${KC_GINGER}" fill="${fill}" ${st2} stroke-linejoin="round"/>` // 🍪 a gingerbread friend (v1.98, section 92)
    +`<circle cx="-4.5" cy="-22" r="2.2" fill="#3a2a3f"/><circle cx="4.5" cy="-22" r="2.2" fill="#3a2a3f"/><path d="M-4.5 -16 Q0 -12.5 4.5 -16" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    +(ice?`<circle cy="2" r="3" fill="${ice}"/><circle cy="11" r="3" fill="${ice}"/>`:`<circle cy="2" r="2.5" fill="#fff"/><circle cy="11" r="2.5" fill="#fff"/>`)+`</g>`;
  const d=sh==='star'?`<path d="${starPath(0,0,30,14)}" fill="${fill}" ${st2} stroke-linejoin="round"/>`
    :sh==='heart'?`<path d="${heartPath(0,4,22)}" fill="${fill}" ${st2}/>`
    :sh==='moon'?`<path d="M8 -26 A27 27 0 1 0 8 26 A20 20 0 1 1 8 -26Z" fill="${fill}" ${st2}/>`
    :`<circle r="25" fill="${fill}" ${st2}/>`;
  return `<g transform="translate(${x} ${y}) scale(${s})">${d}`+(ice?`<circle r="8" fill="${ice}"/>`:`<circle cx="-7" cy="-4" r="2.5" fill="#6b3f22"/><circle cx="6" cy="5" r="2.5" fill="#6b3f22"/>`)+`</g>`;
}

/* ---------- the dishes ---------- */
const kcPlateG=()=>`<ellipse cx="0" cy="-8" rx="90" ry="15" fill="#fff6e8" ${kcL(3)}/><ellipse cx="0" cy="-9" rx="70" ry="10" fill="#f1e4ff"/>`;
const kcArr=a=>Array.isArray(a)?a:[];
KC_DISH_ART.sandwich=d=>{
  const f=kcArr(d.f), mid=f.filter(k=>KC_FILLINGS.includes(k)).slice(0,6), cut=f.find(k=>/^cut/.test(k))||'';
  const layers=['bread'].concat(mid.length?mid:['cheese','lettuce'],['bread']);
  const half=(dx)=>{let y=-14, s='';layers.forEach(k=>{const [g,h]=kcLayer(k,y,cut?60:124);s+=g;y-=h-1;});return `<g transform="translate(${dx} 0)">${s}</g>`;};
  return kcPlateG()+(cut?half(-34)+half(34)+(cut==='cutX'?`<path d="M-4 -20 L4 -60" stroke="#fff" stroke-width="3" opacity=".5"/>`:''):half(0));
};
KC_DISH_ART.pizza=d=>{
  const f=kcArr(d.f), n=+((f.find(k=>/^cut\d$/.test(k))||'cut0').slice(3)), cl=(v,a,b)=>Math.max(a,Math.min(b,+v||0));
  let s=`<ellipse cx="0" cy="-30" rx="92" ry="40" fill="#c98b52" ${kcL(3)}/><ellipse cx="0" cy="-32" rx="78" ry="32" fill="#e0443a"/>`
    +[[-30,-40,22,10],[20,-26,26,11],[34,-46,16,7],[-10,-22,20,8]].map(([x,y,a,b])=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff1a8" opacity=".85"/>`).join('');
  s+=kcArr(d.c).filter(t=>t&&KC_TOPS[t.k]).slice(0,16).map(t=>kcTop(t.k,cl(t.x,-66,66),-32+cl(t.y,-26,26),0.55)).join('');
  for(let i=0;i<n;i++){const a=2*Math.PI*i/n-Math.PI/2;s+=`<path d="M0 -32 L${(80*Math.cos(a)).toFixed(1)} ${(-32+34*Math.sin(a)).toFixed(1)}" stroke="#7a4a2a" stroke-width="2.5" opacity=".7"/>`;}
  return s;
};
KC_DISH_ART.soup=d=>{
  const f=kcArr(d.f).filter(k=>KC_FOOD[k]&&KC_FOOD[k].kind==='veg').slice(0,10), pile=kcPile(d.id||'x',f.length);
  return `<path d="M-60 -110 q-8 -12 0 -22 M0 -114 q-8 -12 0 -22 M60 -110 q-8 -12 0 -22" stroke="#fff" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>`
    +`<ellipse cx="0" cy="-70" rx="78" ry="20" fill="#fff6e8" ${kcL(4)}/><ellipse cx="0" cy="-68" rx="68" ry="14" fill="#ffb15c"/>`
    +f.map((k,i)=>kcFood(k,pile[i].x*0.9,-68+((pile[i].y+70)*0.25),0.45)).join('')
    +`<path d="M-78 -70 Q-74 -10 -36 -4 L-30 0 H30 L36 -4 Q74 -10 78 -70 Q40 -54 0 -54 Q-40 -54 -78 -70Z" fill="#7ab8ff" ${kcL(4)}/>`
    +[-40,0,40].map(x=>`<path d="${starPath(x,-30,7)}" fill="#fff" opacity=".8"/>`).join('');
};
KC_DISH_ART.cookies=d=>{
  const f=kcArr(d.f).filter(k=>KC_COOKIES[k]).slice(0,7), sp=[[-50,-26],[0,-24],[50,-26],[-26,-48],[26,-48],[0,-70],[-60,-56]];
  return kcPlateG()+(f.length?f:['star','heart','circle']).map((k,i)=>kcCookie(k,sp[i][0],sp[i][1],0.72,['#ff8cc6','#8ff0d0','#fff','#ffd166'][i%4])).join('');
};
KC_DISH_ART.cake=d=>{
  const f=kcArr(d.f), lay=f.filter(k=>KC_CAKES[k]).slice(0,4), n=Math.min(8,f.filter(k=>k==='candle').length);
  const L=lay.length?lay:['vanilla','berry'], H=Math.min(26,64/L.length);
  let s=kcPlateG(), y=-14;
  L.forEach((k,i)=>{const w=74-i*6;s+=`<rect x="${-w}" y="${(y-H).toFixed(1)}" width="${2*w}" height="${H.toFixed(1)}" rx="6" fill="${KC_CAKES[k].c}" ${kcL(2.5)}/>`
    +`<path d="M${-w} ${(y-H+5).toFixed(1)} h${2*w}" stroke="#fff6fb" stroke-width="4"/>`;y-=H;});
  const w=74-(L.length-1)*6;
  s+=`<path d="M${-w-2} ${y+2} Q${-w} ${y-10} 0 ${y-10} Q${w} ${y-10} ${w+2} ${y+2} Q${w*0.6} ${y+12} ${w*0.3} ${y+4} Q0 ${y+14} ${-w*0.4} ${y+5} Q${-w*0.7} ${y+12} ${-w-2} ${y+2}Z" fill="#ffd1ea" ${kcL(2.5)}/>`;
  for(let i=0;i<n;i++){const x=(n===1?0:-w*0.7+1.4*w*i/(n-1));s+=`<rect x="${(x-3).toFixed(1)}" y="${y-32}" width="6" height="24" rx="2" fill="${['#8ff0d0','#a97cff','#ffd166','#ff8cc6'][i%4]}" ${kcL(1.5)}/>`
    +`<path d="M${x.toFixed(1)} ${y-44} Q${(x+6).toFixed(1)} ${y-36} ${x.toFixed(1)} ${y-32} Q${(x-6).toFixed(1)} ${y-36} ${x.toFixed(1)} ${y-44}Z" fill="#ffb347"/>`;}
  return s;
};
// 🍨 the sundae uses the plain bowl (kcDishG): its scoops are KC_FOOD ids, its toppings and rim pattern come from ✨ plate.
