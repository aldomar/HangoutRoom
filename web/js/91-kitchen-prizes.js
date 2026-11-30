'use strict';
/* =====================================================================
   91. 🏆 KITCHEN STAR PRIZES (v1.97): a prize every 6 stars
   Stars: the best of each recipe and level (p.kitchen.stars), 8 recipes × 3 levels × 3 = 72 in all. Every KC_PRIZE_STEP stars
   gives the next KC_PRIZES decoration (award:1, never in the Shop), once: kcPrizeCheck(p) puts each one that is due in the
   Kitchen (p.room6) and keeps its key in p.kitchen.prizes. kcFinish shows the new ones on its end box; the recipe book shows
   the next one (kcPrizeBar). Two-player recipes never change stars, so they never give prizes.
   Prize keys are saved (in kitchen.prizes and as room items): never rename them; new prizes go at the end.
   ===================================================================== */
const KC_PRIZE_STEP=6;
const kcTotalStars=p=>Object.values(p.kitchen.stars).reduce((a,s)=>a+KC_LVLS.reduce((b,l)=>b+(s[l]||0),0),0);
const kpL=w=>st('#2b2235',w||4);
Object.assign(DECOR,{
  kpWhisk:{name:'Golden Whisk',price:0,award:1,wall:1,box:'-70 -90 140 180',d:()=>`<rect x="-60" y="-80" width="120" height="160" rx="16" fill="#8a5a3a" ${kpL()}/><rect x="-48" y="-68" width="96" height="136" rx="10" fill="#fff6e8"/>`
    +`<path d="M0 50 V10" stroke="#e0a800" stroke-width="10" stroke-linecap="round"/><path d="M0 12 C-30 -10 -24 -56 0 -60 C24 -56 30 -10 0 12Z M0 12 C-14 -10 -12 -50 0 -60 C12 -50 14 -10 0 12Z" fill="none" stroke="#ffd166" stroke-width="5"/>`
    +`<path d="${starPath(30,46,9)}" fill="#ffd166" ${kpL(2.5)}/>`},
  kpHat:{name:'Chef Hat Stand',price:0,award:1,box:'-60 -190 120 196',d:()=>`<path d="M-8 0 V-90 H8 V0Z" fill="#c98b52" ${kpL()}/><ellipse cx="0" cy="0" rx="40" ry="8" fill="#8a5a3a" ${kpL()}/>`
    +`<rect x="-34" y="-112" width="68" height="26" rx="6" fill="#fff" ${kpL()}/><path d="M-34 -110 C-58 -116 -56 -160 -30 -152 C-24 -184 24 -184 30 -152 C56 -160 58 -116 34 -110Z" fill="#fff" ${kpL()}/>`
    +`<path d="${heartPath(0,-100,7)}" fill="#ff8cc6"/>`},
  kpPancakeRug:{name:'Pancake Rug',price:0,award:1,flat:1,box:'-170 -70 340 140',d:()=>`<ellipse cx="0" cy="0" rx="160" ry="58" fill="#f2b766" ${kpL()}/><ellipse cx="0" cy="-4" rx="130" ry="44" fill="#ffd08a"/>`
    +`<rect x="-26" y="-22" width="52" height="30" rx="6" fill="#fff6a8" ${kpL(3)}/><path d="M10 -22 q6 22 -4 36" stroke="#e0a800" stroke-width="6" fill="none" stroke-linecap="round"/>`
    +[[-90,-6],[80,10],[-50,24],[60,-24]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9" fill="#4a5bd4" ${kpL(2)}/>`).join('')},
  kpRibbon:{name:'Star Chef Ribbon',price:0,award:1,wall:1,box:'-60 -70 120 170',d:()=>`<path d="M-26 20 L-40 92 L-14 78 L-2 96 L4 24Z M26 20 L40 92 L14 78 L2 96 L-4 24Z" fill="#ff8cc6" ${kpL(3)}/>`
    +`<circle cx="0" cy="0" r="46" fill="#ffd166" ${kpL()}/><circle cx="0" cy="0" r="34" fill="#fff3c4" ${kpL(3)}/><path d="${starPath(0,0,20)}" fill="#ffd166" ${kpL(3)}/>`},
  kpFridge:{name:'Retro Fridge',price:0,award:1,box:'-80 -290 160 296',d:()=>`<rect x="-66" y="-280" width="132" height="276" rx="44" fill="#8ff0d0" ${kpL()}/><path d="M-66 -170 H66" stroke="#2b2235" stroke-width="4"/>`
    +`<rect x="44" y="-250" width="10" height="56" rx="5" fill="#d9fff4" ${kpL(3)}/><rect x="44" y="-150" width="10" height="70" rx="5" fill="#d9fff4" ${kpL(3)}/>`
    +`<path d="M-48 -262 q14 -8 28 0" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" opacity=".8"/><rect x="-56" y="-6" width="112" height="10" rx="4" fill="#2b2235"/>`
    +`<circle cx="-30" cy="-120" r="11" fill="#ff5a6e" ${kpL(2.5)}/><path d="${heartPath(-6,-100,9)}" fill="#ff8cc6" ${kpL(2.5)}/>`},
  kpCakeStand:{name:'Cake Stand',price:0,award:1,box:'-80 -170 160 176',d:()=>`<path d="M-10 0 H10 L6 -50 H-6Z" fill="#e9ddff" ${kpL()}/><ellipse cx="0" cy="0" rx="34" ry="7" fill="#e9ddff" ${kpL()}/>`
    +`<ellipse cx="0" cy="-52" rx="70" ry="12" fill="#fff" ${kpL()}/><path d="M-50 -60 V-110 Q0 -124 50 -110 V-60 Q0 -48 -50 -60Z" fill="#ffd1ea" ${kpL()}/>`
    +`<ellipse cx="0" cy="-110" rx="50" ry="12" fill="#fff0f8" ${kpL()}/><circle cx="0" cy="-126" r="10" fill="#e0244b" ${kpL(2.5)}/>`
    +`<path d="M-56 -58 Q0 -164 56 -58" fill="#ffffff40" stroke="#2b2235" stroke-width="3"/>`},
  kpPots:{name:'Copper Pot Rack',price:0,award:1,wall:1,box:'-150 -40 300 170',d:()=>`<rect x="-140" y="-24" width="280" height="14" rx="7" fill="#8a5a3a" ${kpL()}/>`
    +[[-92,30],[0,38],[92,26]].map(([x,r])=>`<path d="M${x} -10 V20" stroke="#2b2235" stroke-width="4"/><path d="M${x-r} 30 h${2*r} v${r*0.8} a${r} ${r*0.5} 0 0 1 ${-2*r} 0Z" fill="#d9894a" ${kpL()}/><path d="M${x-r+8} 40 h${r}" stroke="#ffc08a" stroke-width="5" stroke-linecap="round"/>`).join('')},
  kpJar:{name:'Cookie Jar',price:0,award:1,box:'-60 -130 120 136',d:()=>`<path d="M-44 0 Q-54 -50 -40 -96 H40 Q54 -50 44 0Z" fill="#e9f6ff" ${kpL()}/><rect x="-44" y="-112" width="88" height="20" rx="8" fill="#a97cff" ${kpL()}/>`
    +`<circle cx="0" cy="-120" r="9" fill="#a97cff" ${kpL(3)}/>`+[[-18,-30],[14,-46],[-6,-66],[20,-16]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="15" fill="#e0a060" ${kpL(3)}/><circle cx="${x-4}" cy="${y-3}" r="2.5" fill="#5a3a2a"/><circle cx="${x+5}" cy="${y+3}" r="2.5" fill="#5a3a2a"/>`).join('')},
  kpTeapot:{name:'Happy Teapot',price:0,award:1,box:'-90 -120 180 126',d:()=>`<path d="M48 -60 Q84 -70 78 -98" stroke="#2b2235" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M48 -60 Q84 -70 78 -98" stroke="#ffd1ea" stroke-width="6" fill="none" stroke-linecap="round"/>`
    +`<path d="M-50 -40 Q-84 -40 -78 -76 Q-70 -86 -52 -70" fill="none" stroke="#2b2235" stroke-width="10"/><ellipse cx="0" cy="-44" rx="58" ry="44" fill="#ff8cc6" ${kpL()}/>`
    +`<path d="M-26 -84 Q0 -100 26 -84Z" fill="#fff" ${kpL()}/><circle cx="0" cy="-100" r="8" fill="#fff" ${kpL(3)}/><ellipse cx="0" cy="0" rx="40" ry="6" fill="#00000030"/>`
    +`<circle cx="-16" cy="-48" r="4" fill="#2b2235"/><circle cx="16" cy="-48" r="4" fill="#2b2235"/><path d="M-12 -34 Q0 -24 12 -34" stroke="#2b2235" stroke-width="3" fill="none" stroke-linecap="round"/>`},
  kpClock:{name:'Muffin Clock',price:0,award:1,wall:1,box:'-70 -80 140 150',d:()=>`<path d="M-50 10 H50 L40 60 H-40Z" fill="#c98b52" ${kpL()}/><path d="M-56 14 Q-62 -50 0 -62 Q62 -50 56 14Z" fill="#ff9cc8" ${kpL()}/>`
    +`<circle cx="0" cy="-20" r="30" fill="#fff" ${kpL(3)}/><path d="M0 -20 V-40 M0 -20 H14" stroke="#2b2235" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="-70" r="8" fill="#e0244b" ${kpL(3)}/>`},
  kpMixer:{name:'Stand Mixer',price:0,award:1,box:'-80 -170 160 176',d:()=>`<rect x="-60" y="-14" width="120" height="18" rx="8" fill="#a97cff" ${kpL()}/><rect x="30" y="-120" width="28" height="110" rx="12" fill="#a97cff" ${kpL()}/>`
    +`<path d="M-60 -160 H50 Q66 -160 66 -140 V-110 H-50 Q-70 -110 -70 -136 Q-70 -160 -60 -160Z" fill="#a97cff" ${kpL()}/>`
    +`<path d="M-50 -60 H30 Q26 -14 -10 -14 Q-46 -14 -50 -60Z" fill="#e9f6ff" ${kpL()}/><path d="M-10 -110 V-70" stroke="#2b2235" stroke-width="5"/><ellipse cx="-10" cy="-66" rx="10" ry="14" fill="none" stroke="#2b2235" stroke-width="3"/>`},
  kpSpoon:{name:'Golden Spoon Trophy',price:0,award:1,box:'-70 -230 140 236',d:()=>`<rect x="-46" y="-26" width="92" height="26" rx="6" fill="#8a5a3a" ${kpL()}/><path d="M-26 -26 L-18 -48 H18 L26 -26Z" fill="#ffd166" ${kpL()}/>`
    +`<path d="M-7 -48 V-150 H7 V-48Z" fill="#ffd166" ${kpL()}/><ellipse cx="0" cy="-180" rx="30" ry="40" fill="#ffd166" ${kpL()}/><ellipse cx="-8" cy="-190" rx="10" ry="16" fill="#fff3c4"/>`
    +`<path d="${starPath(0,-12,8)}" fill="#ffd166" ${kpL(2)}/>`}
});
const KC_PRIZES=['kpWhisk','kpHat','kpPancakeRug','kpRibbon','kpFridge','kpCakeStand','kpPots','kpJar','kpTeapot','kpClock','kpMixer','kpSpoon'];
KC_PRIZES.forEach(k=>{(THEME_OF['decor:'+k]=THEME_OF['decor:'+k]||[]).push('cafe');});
// where each prize goes in the Kitchen (1000 × 700): wall ones up high, standing ones on the floor, the rug flat
const KC_PRIZE_SPOT={kpWhisk:{x:300,y:140},kpRibbon:{x:120,y:100},kpPots:{x:835,y:240},kpClock:{x:763,y:150},kpHat:{x:160,y:690},kpMixer:{x:240,y:615},
  kpPancakeRug:{x:500,y:650},kpTeapot:{x:680,y:640},kpJar:{x:760,y:690},kpCakeStand:{x:830,y:615},kpFridge:{x:925,y:690},kpSpoon:{x:620,y:690}};
Object.assign(TROPHY_SPOTS,KC_PRIZE_SPOT); // spot() uses them

// gives every prize now due; returns the keys given (in order)
function kcPrizeCheck(p){
  const due=Math.min(KC_PRIZES.length,Math.floor(kcTotalStars(p)/KC_PRIZE_STEP)), got=[];
  KC_PRIZES.slice(0,due).forEach(k=>{
    if(p.kitchen.prizes.includes(k)) return;
    p.kitchen.prizes.push(k); p.room6.items.push(Object.assign({uid:uid(),type:k,placed:true},spot(k))); got.push(k);
  });
  return got;
}
const kcPrizeHtml=got=>got.length?`<div class="kc-prize">🏆 ${got.map(k=>`<span><svg viewBox="${DECOR[k].box}" aria-hidden="true">${DECOR[k].d()}</svg><b>${esc(DECOR[k].name)}</b></span>`).join('')}<p>New prize! It's in your 🍳 Kitchen.</p></div>`:'';
// the recipe book's progress line: stars so far and the next prize
function kcPrizeBar(p){
  const n=kcTotalStars(p), all=KC_PRIZES.length*KC_PRIZE_STEP, next=KC_PRIZES.find(k=>!p.kitchen.prizes.includes(k));
  const at=next?(KC_PRIZES.indexOf(next)+1)*KC_PRIZE_STEP:all;
  return `<div class="kc-pbar" aria-label="${n} stars"><b>⭐ ${n} / ${all}</b><span class="kc-pfill"><i style="width:${Math.round(100*Math.min(1,n/all))}%"></i></span>`
    +(next?`<span class="kc-pnext">🏆 ${at}: <svg viewBox="${DECOR[next].box}" aria-hidden="true">${DECOR[next].d()}</svg></span>`:'<span class="kc-pnext">🏆 All 12! 🎉</span>')+`</div>`;
}

/* ---------- stickers (Room & Style page) ---------- */
STICKERS.push(
  stk('chefPrize','room','🏆','Prize Chef','star','Win a Kitchen prize (one for every 6 stars)',1,p=>p.kitchen.prizes.length),
  stk('chefAll','room','🥄','Golden Spoon','star','Win all 12 Kitchen prizes (72 stars)',12,p=>p.kitchen.prizes.length,2)
);
