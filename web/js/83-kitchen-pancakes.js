'use strict';
/* =====================================================================
   83. 🥞 PANCAKE STACK (v1.93): recipe 2 and its new stations (the station contract is in section 79)
   🥚 crack  tap the egg twice, then pull it apart (or tap a third time). 🌟/🧠 bits of shell can fall in: tap them out.
             🧠 a double batch first: "Double it! 2 eggs becomes…?" (the ✖️ scale maker), then crack that many.
   🥄 scoop  drag a scoop to the bowl or tap it (the 🥄 scoop maker, flour). 🐣 1-cup scoops, it stops when it's right;
             🌟 ½-cup scoops, 🧠 ½ + ¼ cups: ✔ checks, ↩ empties the bowl.
   🥛 pour   press and hold to pour (a tap pours ¼ cup); let go at the line. 🧠 only: the cup has its ¼ marks and no target line.
   🌀 stir   draw circles in the bowl (a tap is a quarter turn); the lumps go and the batter turns golden.
   🍳 flip   wait for the bubbles, then tap the pancake when the smiley is on the ⭐. 🐣 never burns; 🌟 2 pancakes, 🧠 3 at once.
             Too late = "Extra crispy!" (a miss on 🌟/🧠; it still lands on the plate). requestAnimationFrame runs only while this
             station is on screen, and NAV_HOLD (the ⏸️ box) stops the heat.
   🫐 tops   tap a spot on the pancake to put a topping there, tap it again to take it off (the 🫐 tops maker):
             🐣 N of them; 🌟 R rows of C; 🧠 N in R equal rows. Toppings snap to a 5 × 3 grid of spots, so rows are rows.
   The dish: f = one 'pancake' or 'crispy' per pancake made, c = the toppings (KC_TOPS ids, in the stack's top coordinates);
   KC_DISH_ART.pancakes draws it. These ids are saved inside dishes: never rename them.
   ===================================================================== */
Object.assign(KC_ICON,{crack:'🥚',scoop:'🥄',pour:'🥛',stir:'🌀',flip:'🍳',tops:'🫐'});

/* ---------- pancake toppings (not on the ✨ plate's buttons: KC_TOP_IDS was made before these) ---------- */
Object.assign(KC_TOPS,{
  blueberry:{icon:'🫐',name:'blueberry',many:'blueberries',d:()=>`<circle r="10" fill="#4a5bd4" ${kcL(2)}/><path d="${starPath(0,-4,3.5)}" fill="#2a3590"/><circle cx="-3.5" cy="2" r="2.2" fill="#fff" opacity=".45"/>`},
  strawberry:{icon:'🍓',name:'strawberry',many:'strawberries',d:()=>`<path d="M0 11 C-11 4 -12 -6 -6 -9 C-2 -11 2 -11 6 -9 C12 -6 11 4 0 11Z" fill="#ff4d6d" ${kcL(2)}/>`
    +[[-4,-2],[3,-3],[0,3]].map(([x,y])=>`<ellipse cx="${x}" cy="${y}" rx="1.2" ry="1.8" fill="#ffe08a"/>`).join('')+`<path d="M-6 -9 L0 -6 L6 -9 L3 -12 H-3Z" fill="#4caf50"/>`},
  chip:{icon:'🍫',name:'chocolate chip',many:'chocolate chips',d:()=>`<path d="M0 -10 Q3 -3 9 4 Q9 9 0 9 Q-9 9 -9 4 Q-3 -3 0 -10Z" fill="#6b3f22" ${kcL(2)}/><path d="M-3 -1 Q-1 -4 0 -6" stroke="#a8724a" stroke-width="2" fill="none" stroke-linecap="round"/>`},
  banana:{icon:'🍌',name:'banana slice',many:'banana slices',d:()=>`<circle r="11" fill="#fff3b0" ${kcL(2)}/><circle r="6" fill="#fbe58a"/>`
    +[0,1,2].map(k=>`<circle cx="${(3*Math.cos(k*2.1)).toFixed(1)}" cy="${(3*Math.sin(k*2.1)).toFixed(1)}" r="1.2" fill="#a8892a"/>`).join('')}
});
const PC_TOP_OF={'blueberry':'blueberry','strawberry':'strawberry','chocolate chip':'chip','banana slice':'banana'};

/* ---------- helpers ---------- */
function pcMix(a,b,t){const h=x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)), A=h(a), B=h(b), k=Math.max(0,Math.min(1,t));
  return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*k).toString(16).padStart(2,'0')).join('');}
const PC_COOK=[[0,'#f7e3a6'],[0.6,'#f0b85a'],[0.9,'#d98f3a'],[1.15,'#8a5a2a']];
function pcCook(v){for(let i=1;i<PC_COOK.length;i++) if(v<=PC_COOK[i][0]) return pcMix(PC_COOK[i-1][1],PC_COOK[i][1],(v-PC_COOK[i-1][0])/(PC_COOK[i][0]-PC_COOK[i-1][0]));return PC_COOK[PC_COOK.length-1][1];}
const pcSizzle=()=>noise(0.6,0.05,4200,2600);
// the big mixing bowl, its rim around y 250; inner = what is in it (drawn between the back and the front)
function pcBowl(inner){
  return `<ellipse cx="400" cy="250" rx="210" ry="52" fill="#e9ddff" ${kcL(5)}/><ellipse cx="400" cy="256" rx="190" ry="40" fill="#c9b3ff"/>`+(inner||'')
    +`<path d="M190 250 Q196 420 320 446 H480 Q604 420 610 250 Q520 304 400 304 Q280 304 190 250Z" fill="#a97cff" ${kcL(5)}/>`
    +`<path d="M232 300 Q250 380 300 410" stroke="#fff" stroke-width="10" opacity=".3" fill="none" stroke-linecap="round"/>`
    +[330,400,470].map(x=>`<path d="${heartPath(x,372,12)}" fill="#ffd1ea"/>`).join('');
}
const pcCount=(label,n,of)=>`<div class="kc-count${of!=null&&n===of?' ok':''}"><span>${label}</span><b>${n}${of!=null?' / '+of:''}</b></div>`;

/* ---------- 🥚 Crack the eggs ---------- */
const PC_EGG={x:400,y:118};
const PC_YOLK=[[-70,-6],[60,4],[-10,10],[90,-8],[-110,6]];
KC_STATIONS.crack={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, bitChance=L==='easy'?0:L==='medium'?0.5:0.6;
  let need=L==='easy'?1:2, egg=0, taps=0, yolks=0, bits=[], busy=false, alive=true, drag=null, open=false;
  let ask=L==='hard'?kcMake('scale','medium',r,{thing:['egg','eggs'],max:2}):null;
  const zig=[[0,-66],[8,-44],[-8,-22],[8,0],[-8,22],[8,44],[0,66]];
  const zBack=zig.slice(0,-1).reverse().map(p=>'L'+p.join(' ')).join(' ');
  function eggG(){
    if(open) return `<g transform="translate(${PC_EGG.x} ${PC_EGG.y})"><g class="pc-half pc-hl"><path d="M0 -66 A52 66 0 0 0 0 66 ${zBack}Z" fill="#fff4e0" ${kcL(4)}/></g>`
      +`<g class="pc-half pc-hr"><path d="M0 -66 A52 66 0 0 1 0 66 ${zBack}Z" fill="#fff4e0" ${kcL(4)}/></g></g>`;
    const line=taps?zig.slice(taps>1?0:2,taps>1?7:5).map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '):'';
    return `<g data-egg="1" transform="translate(${PC_EGG.x} ${PC_EGG.y})"><g class="pc-egg${taps?' pc-wob':''}"><circle r="90" fill="transparent"/>`
      +`<ellipse rx="52" ry="66" fill="#fff4e0" ${kcL(4)}/><ellipse cx="-18" cy="-26" rx="10" ry="16" fill="#fff" opacity=".7"/>`
      +(line?`<path d="${line}" stroke="#2b2235" stroke-width="4" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`:'')+`</g></g>`;
  }
  function draw(){
    const inner=Array.from({length:yolks},(_,i)=>{const [dx,dy]=PC_YOLK[i%PC_YOLK.length];return `<g transform="translate(${400+dx} ${252+dy})"><ellipse rx="40" ry="15" fill="#fffaf0" opacity=".95"/>`
      +`<ellipse cy="-2" rx="15" ry="9" fill="#ffc21a" ${kcL(2.5)}/><ellipse cx="-5" cy="-5" rx="4" ry="2.5" fill="#fff" opacity=".6"/></g>`;}).join('')
      +bits.map((b,i)=>b.out?'':`<g class="pc-bit" data-bit="${i}" transform="translate(${b.x} ${b.y}) rotate(${b.a})"><circle r="30" fill="transparent"/><path d="M-11 7 L0 -10 L12 6Z" fill="#fff4e0" ${kcL(3)}/></g>`).join('');
    const svg=kcSvgIn(ctx,pcBowl(inner)+(egg<need&&!ask?eggG():''),[180,20,440,440]);
    kcPointer(svg,{down:(pt,e)=>{const c=s=>e.target.closest&&e.target.closest(s);drag={x:pt.x,egg:!!c('[data-egg]'),bit:c('[data-bit]')};ctx.touch();},
      move:pt=>{if(drag&&drag.egg&&taps>=2&&!busy&&Math.abs(pt.x-drag.x)>50){drag=null;split();}},
      up:(pt,m)=>{const d=drag;drag=null;if(!d||m>=14)return;tapAt(d.bit);}});
    tools();
  }
  function tools(){
    if(ask){ctx.tools.innerHTML=`<div class="kc-tops">`+ask.choices.map(c=>`<button class="btn ghost kc-topbtn pc-ans" data-ans="${c}" aria-label="${c} eggs">${c} 🥚</button>`).join('')+`</div>`;
      ctx.tools.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>answer(b.dataset.ans));return;}
    ctx.tools.innerHTML=`<div class="kc-counts">${pcCount('🥚',egg,need)}</div>`;
  }
  function answer(a){
    if(!ask) return; ctx.touch();
    if(a!==ask.answer){const n=ctx.miss('Hmm, not quite! '+ask.hint);if(n<2&&!ctx.help())return;toast(`✨ ${ask.answer} eggs!`);}
    else SFX.happy();
    need=+ask.answer; ask=null; draw(); prompt();
  }
  function tapAt(b){ // b = the shell bit touched (found on pointerdown: the release goes to the svg)
    if(busy||ask) return;
    if(b){const k=+b.dataset.bit; if(bits[k]&&!bits[k].out){bits[k].out=true;SFX.pop();vibrate(8);draw();if(bits.every(x=>x.out))nextEgg();}return;}
    if(bits.some(x=>!x.out)){kcPulse(ctx.stage.querySelector('[data-bit]'));return;}
    if(egg>=need) return;
    taps++; tone(taps>1?260:340,0.05,'square',0.06,taps>1?140:220); vibrate(10);
    if(taps>=3){split();return;}
    draw();
    if(taps===2) ctx.say('🥚 Now pull it apart! ↔️ Or tap again.','Now pull the egg apart, or tap it again.');
  }
  function split(){
    busy=true; open=true; taps=0; draw(); noise(0.12,0.1,1400,500); SFX.whoosh();
    setTimeout(()=>{if(!alive)return; open=false; yolks++; tone(520,0.12,'sine',0.08,300);
      if(r()<bitChance){const n=1+Math.floor(r()*2);bits=Array.from({length:n},(_,i)=>({x:330+i*120+Math.floor(r()*30),y:238+Math.floor(r()*20),a:Math.floor(r()*80)-40,out:false}));}
      busy=false; draw();
      if(bits.some(x=>!x.out)) ctx.say('🥚 Oops, bits of shell! Tap them out.','Oops, bits of shell fell in! Tap them to take them out.');
      else nextEgg();},600);
  }
  function nextEgg(){
    bits=[]; egg++; draw();
    if(egg>=need){ctx.done();return;}
    ctx.say(`🥚 Egg ${egg+1} of ${need}! Tap, tap, pull.`,`Now crack egg number ${egg+1}. Tap it two times, then pull it apart.`);
  }
  function prompt(){
    if(ask){ctx.say(ask.shown,ask.say);return;}
    if(L==='easy') ctx.say('🥚 Crack the egg! Tap it, tap it, pull it apart.','Crack the egg into the bowl. Tap it two times, then pull it apart.');
    else ctx.say(`🥚 Crack ${need} eggs! Tap, tap, then pull apart.`,`Crack ${need} eggs into the bowl. Tap each one two times, then pull it apart.`);
  }
  draw(); prompt();
  return {need:()=>ask?0:need,ask:()=>ask?ask.answer:'',egg:()=>egg,bits:()=>bits.filter(x=>!x.out).length,stop(){alive=false;},
    auto(){if(ask)answer(ask.answer);const t=setInterval(()=>{if(!alive||egg>=need){clearInterval(t);return;}if(busy)return;
      const k=bits.findIndex(b=>!b.out);if(k>=0){bits[k].out=true;draw();if(bits.every(x=>x.out))nextEgg();return;}split();},120);},hint(){
    if(ask){kcPulse(ctx.tools.querySelector(`[data-ans="${ask.answer}"]`));tell(ask.hint);return;}
    if(bits.some(x=>!x.out)){kcPulse(ctx.stage.querySelector('[data-bit]'));tell('Tap the bits of shell.');return;}
    kcPulse(ctx.stage.querySelector('[data-egg]'));tell('Tap the egg two times, then pull it apart.');}};
}};

/* ---------- 🥄 Scoop the flour ---------- */
KC_STATIONS.scoop={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, pz=kcMake('scoop',L,r,{ing:'flour'}), used={};
  let alive=true, fixed=false, drag=null, puff=false, dip=0;
  pz.scoops.forEach(s=>{used[s]=0;});
  const total=()=>Object.entries(used).reduce((s,[k,n])=>s+(+k)*n,0);
  const scY=i=>pz.scoops.length>1?(i?340:150):230, scR=s=>s===4?50:s===2?40:32;
  function draw(){
    const f=Math.min(1,total()/Math.max(8,pz.q));
    const flour=total()?`<ellipse cx="400" cy="${(262-10*f).toFixed(0)}" rx="${(50+130*f).toFixed(0)}" ry="${(10+22*f).toFixed(0)}" fill="#fffdf6" ${kcL(3)}/>`
      +`<ellipse cx="${(380-20*f).toFixed(0)}" cy="${(254-14*f).toFixed(0)}" rx="${(16+30*f).toFixed(0)}" ry="${(5+6*f).toFixed(0)}" fill="#fff"/>`:'';
    const bag=`<g transform="translate(95 300)"><path d="M-78 -140 L78 -140 L92 160 H-92Z" fill="#f4ead8" ${kcL(4)}/><ellipse cy="-140" rx="78" ry="16" fill="#fffdf6" ${kcL(3)}/>`
      +`<path d="M-50 -20 Q0 -50 50 -20 Q0 10 -50 -20Z" fill="#e9c98f"/><path d="M0 -38 V-2" stroke="#c9a05e" stroke-width="3"/></g>`;
    const sc=pz.scoops.map((s,i)=>{const R=scR(s);return `<g data-sc="${s}" transform="translate(700 ${scY(i)})"><g class="pc-sc${dip===s?' pc-dip':''}"><circle r="${R+30}" fill="transparent"/>`
      +`<rect x="-9" y="${R-6}" width="18" height="74" rx="9" fill="#a97cff" ${kcL(3)}/><circle r="${R}" fill="#d9c7ff" ${kcL(4)}/><circle r="${R-8}" fill="#fffdf6"/>`
      +`<text y="11" text-anchor="middle" font-size="30" font-weight="900" fill="#3a2a3f">${kcCups(s).replace(/ cups?$/,'')}</text></g></g>`;}).join('');
    const svg=kcSvgIn(ctx,bag+pcBowl(flour)+(puff?`<g class="pc-puff"><circle cx="360" cy="214" r="30" fill="#fff"/><circle cx="420" cy="200" r="38" fill="#fff"/><circle cx="460" cy="226" r="26" fill="#fff"/></g>`:'')+sc,[180,40,600,430]);
    puff=false; dip=0;
    kcPointer(svg,{down:(pt,e)=>{const g=e.target.closest&&e.target.closest('[data-sc]');drag=g?{g,s:+g.dataset.sc,y:scY(pz.scoops.indexOf(+g.dataset.sc)),pt0:pt}:null;ctx.touch();},
      move:pt=>{if(drag)drag.g.setAttribute('transform',`translate(${(700+pt.x-drag.pt0.x).toFixed(0)} ${(drag.y+pt.y-drag.pt0.y).toFixed(0)})`);},
      up:(pt,m)=>{const d=drag;drag=null;if(!d)return;if(m<14||(pt.x>190&&pt.x<620&&pt.y<460))pour(d.s);else draw();}});
    tools();
  }
  function tools(){
    const cnt=L==='easy'?`<div class="kc-count"><span>🥄 ${kcCups(4)}</span><span class="kc-dots">${Array.from({length:pz.q/4},(_,i)=>`<i class="${i<used[4]?'on':''}"></i>`).join('')}</span></div>`
      :pz.scoops.map(s=>pcCount('🥄 '+kcCups(s),used[s])).join('');
    ctx.tools.innerHTML=`<div class="kc-counts">${cnt}</div>`+(L==='easy'?'':`<button class="btn ghost kc-tool" id="pcEmpty" aria-label="Empty the bowl">↩ <span class="tn">Empty</span></button>`
      +`<button class="btn pink kc-done" id="pcScoopDone" aria-label="Done">✔ <span class="tn">Done</span></button>`);
    const e=$('#pcEmpty'); if(e) e.onclick=()=>{if(fixed)return;SFX.click();pz.scoops.forEach(s=>{used[s]=0;});draw();};
    const d=$('#pcScoopDone'); if(d) d.onclick=check;
  }
  function pour(s){
    if(fixed||!pz.scoops.includes(s)) return;
    if(L==='easy'&&total()+s>pz.q){ctx.miss(`That's enough! ${kcCups(pz.q)} is just right.`);draw();return;}
    if(total()+s>Math.max(16,pz.q+4)){toast('The bowl is full! Tap ↩ to empty it.');draw();return;} // room for the biggest recipe (🐣 up to 5 cups)
    used[s]++; puff=true; dip=s; noise(0.25,0.07,900,400); tone(380+total()*20,0.06,'sine',0.06); vibrate(8); draw();
    if(L==='easy'&&total()===pz.q){fixed=true;ctx.done();}
  }
  function check(){
    if(fixed) return;
    if(kcScoopOk(pz,used)){fixed=true;ctx.done();return;}
    const t=total(), n=ctx.miss(t?`That's ${kcCups(t)}. We need ${kcCups(pz.q)}.`:`The bowl is empty! We need ${kcCups(pz.q)}.`);
    if(n>=2){fixed=true;Object.assign(used,pz.answer);draw();toast(`✨ Here is ${kcCups(pz.q)}!`);setTimeout(()=>{if(alive)ctx.done();},1300);}
  }
  ctx.say(pz.shown,pz.say); draw();
  return {q:pz.q,scoops:pz.scoops.slice(),answer:Object.assign({},pz.answer),used:()=>Object.assign({},used),stop(){alive=false;},
    auto(){if(fixed)return;pz.scoops.forEach(s=>{used[s]=0;});Object.entries(pz.answer).forEach(([s,n])=>{for(let i=0;i<n;i++)pour(+s);});if(!fixed)check();},hint(){
    kcPulse(ctx.stage.querySelector('[data-sc]')); tell(pz.hint);}};
}};

/* ---------- 🥛 Pour the milk ---------- */
const PC_CUP={x0:452,x1:648,bot:448,per:36,max:8}; // per = px per quarter cup
KC_STATIONS.pour={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, t=kcPick(r,L==='hard'?[2,3,5,6,7]:[2,4,6]), rate=L==='hard'?0.9:0.7;
  let lvl=0, hold=false, t0=0, at0=0, raf=0, last=0, alive=true, fixed=false, showLine=L!=='hard';
  const yOf=q=>PC_CUP.bot-q*PC_CUP.per;
  function draw(){
    const marks=Array.from({length:PC_CUP.max},(_,i)=>{const k=i+1,y=yOf(k);return `<path d="M${PC_CUP.x0+4} ${y} h${k%2?22:44}" stroke="#fff" stroke-width="${k%2?3:4}" stroke-linecap="round"/>`
      +(k%2?'':`<text x="${PC_CUP.x0-14}" y="${y+10}" text-anchor="end" font-size="30" font-weight="900" fill="#fff">${['½','1','1½','2'][k/2-1]}</text>`);}).join('');
    const line=showLine?`<path d="M${PC_CUP.x0} ${yOf(t)} H${PC_CUP.x1}" stroke="#ffd166" stroke-width="5" stroke-dasharray="12 8"/><path d="${starPath(PC_CUP.x1+26,yOf(t),16)}" fill="#ffd166" ${kcL(2)}/>`:'';
    const svg=kcSvgIn(ctx,`<defs><clipPath id="pcCupC"><path d="M${PC_CUP.x0} 140 L${PC_CUP.x0+8} ${PC_CUP.bot} Q550 462 ${PC_CUP.x1-8} ${PC_CUP.bot} L${PC_CUP.x1} 140Z"/></clipPath></defs>`
      +`<g transform="translate(250 150)"><g class="pc-carton" id="pcCarton"><path d="M-50 -40 L-50 110 H50 V-40 L0 -90Z" fill="#fff" ${kcL(4)}/><path d="M-50 10 H50 V60 H-50Z" fill="#7ab8ff"/>`
      +`<path d="M0 -90 L50 -40 L62 -52 L14 -100Z" fill="#e6f2ff" ${kcL(3)}/><path d="${heartPath(0,36,12)}" fill="#fff"/></g></g>`
      +`<path id="pcStream" class="pc-stream" d="" stroke="#fffaf0" stroke-width="14" fill="none" stroke-linecap="round"/>`
      +`<g clip-path="url(#pcCupC)"><rect id="pcMilk" x="${PC_CUP.x0}" y="${yOf(lvl)}" width="${PC_CUP.x1-PC_CUP.x0}" height="${lvl*PC_CUP.per+20}" fill="#fffaf0"/></g>`
      +`<path d="M${PC_CUP.x0} 140 L${PC_CUP.x0+8} ${PC_CUP.bot} Q550 462 ${PC_CUP.x1-8} ${PC_CUP.bot} L${PC_CUP.x1} 140" fill="#ffffff1c" ${kcL(5)}/>`
      +`<path d="M${PC_CUP.x1-2} 190 Q${PC_CUP.x1+60} 200 ${PC_CUP.x1+50} 270 Q${PC_CUP.x1+40} 330 ${PC_CUP.x1-6} 340" stroke="#2b2235" stroke-width="5" fill="none"/>`
      +marks+line,[160,40,560,430]);
    kcPointer(svg,{down:()=>{if(fixed)return;hold=true;t0=performance.now();at0=lvl;last=0;ctx.touch();$('#pcCarton').classList.add('on');cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);},
      up:(pt,m)=>{if(!hold)return;hold=false;stopPour();
        if(performance.now()-t0<260&&m<14){lvl=Math.min(PC_CUP.max,Math.floor(at0+0.001)+1);upd();tone(420+lvl*30,0.08,'sine',0.06);}}});
    tools();
  }
  function upd(){const m=$('#pcMilk');if(m){m.setAttribute('y',yOf(lvl).toFixed(1));m.setAttribute('height',(lvl*PC_CUP.per+20).toFixed(1));}
    const s=$('#pcStream');if(s)s.setAttribute('d',hold?`M312 96 Q520 70 548 ${(yOf(lvl)+4).toFixed(0)}`:'');}
  function stopPour(){cancelAnimationFrame(raf);const c=$('#pcCarton');if(c)c.classList.remove('on');upd();}
  function frame(now){
    if(!alive||!hold) return;
    const dt=last?Math.min(0.1,(now-last)/1000):0; last=now;
    if(!NAV_HOLD.on&&now-t0>200){lvl=Math.min(PC_CUP.max,lvl+rate*dt);if(Math.random()<0.15)noise(0.08,0.03,1800,900);}
    upd(); if(lvl>=PC_CUP.max){hold=false;stopPour();toast('The cup is full!');return;}
    raf=requestAnimationFrame(frame);
  }
  function tools(){
    ctx.tools.innerHTML=`<button class="btn ghost kc-tool" id="pcPourOut" aria-label="Pour it out">↩ <span class="tn">Pour out</span></button>`
      +`<button class="btn pink kc-done" id="pcPourDone" aria-label="Done">✔ <span class="tn">Done</span></button>`;
    $('#pcPourOut').onclick=()=>{if(fixed)return;SFX.click();lvl=0;upd();};
    $('#pcPourDone').onclick=check;
  }
  function check(){
    if(fixed) return;
    if(Math.abs(lvl-t)<=0.3){fixed=true;lvl=t;upd();ctx.done();return;}
    const n=ctx.miss(lvl<t?`A bit more! We need ${kcCups(t)}.`:`Too much! Pour out and try again. We need ${kcCups(t)}.`);
    if(n>=2){fixed=true;lvl=t;showLine=true;draw();toast(`✨ Here is ${kcCups(t)}!`);setTimeout(()=>{if(alive)ctx.done();},1300);}
  }
  if(L==='hard') ctx.say(`🥛 Pour ${kcCups(t)} of milk. Hold to pour!`,`Pour ${kcCupsSay(t)} of milk. Press and hold to pour, then let go.`);
  else ctx.say(`🥛 Pour the milk up to the ⭐ line. Hold to pour!`,'Pour the milk up to the star line. Press and hold to pour, then let go.');
  draw();
  return {t,lvl:()=>lvl,stop(){alive=false;hold=false;cancelAnimationFrame(raf);},auto(){lvl=t;upd();check();},hint(){
    showLine=L!=='hard'; kcPulse($('#pcPourDone')); tell('Look at the lines on the cup. Each small line is a quarter cup.');}};
}};

/* ---------- 🌀 Stir the batter ---------- */
const PC_LUMPS=[[-130,-8],[-80,10],[-40,-14],[0,6],[40,-6],[80,12],[120,-4],[-100,-20],[60,-22],[-10,20]];
KC_STATIONS.stir={start(ctx){
  const L=ctx.lvl, turns=L==='easy'?2:L==='medium'?3:4, need=turns*2*Math.PI, soup=kcRid(ctx)==='soup'; // 🍲 since v1.94 the soup is stirred too
  const C0=soup?'#ffd9a0':'#f3e2b3', C1=soup?'#ff9f4a':'#ffd56b';
  let acc=0, lastA=null, alive=true, fixed=false, buzz=0;
  const frac=()=>Math.min(1,acc/need);
  function draw(){
    const inner=`<ellipse id="pcBatter" cx="400" cy="258" rx="186" ry="38" fill="${pcMix(C0,C1,frac())}"/>`
      +PC_LUMPS.map(([x,y],i)=>`<g class="pc-lump" data-lump="${i}" transform="translate(${400+x} ${258+y})"><ellipse rx="14" ry="8" fill="#fff8e6" ${kcL(2.5)}/></g>`).join('');
    const svg=kcSvgIn(ctx,pcBowl(inner)+`<g id="pcSpoon" transform="translate(520 236)"><g transform="rotate(-25)"><rect x="-8" y="-170" width="16" height="160" rx="8" fill="#c98b52" ${kcL(3)}/>`
      +`<ellipse rx="24" ry="32" fill="#c98b52" ${kcL(3)}/></g></g>`,[180,40,440,420]);
    kcPointer(svg,{down:pt=>{lastA=ang(pt);ctx.touch();},move:pt=>{if(fixed)return;const a=ang(pt);if(lastA!=null){let d=a-lastA;if(d>Math.PI)d-=2*Math.PI;if(d<-Math.PI)d+=2*Math.PI;if(Math.abs(d)<1.3)add(Math.abs(d));}lastA=a;spoon(pt);},
      up:(pt,m)=>{lastA=null;if(m<14&&!fixed){add(Math.PI/2);spoon(pt);}}});
    upd(); tools();
  }
  const ang=pt=>Math.atan2((pt.y-258)*3.5,pt.x-400);
  function spoon(pt){const s=$('#pcSpoon');if(s)s.setAttribute('transform',`translate(${Math.max(240,Math.min(560,pt.x)).toFixed(0)} ${Math.max(220,Math.min(290,pt.y)).toFixed(0)})`);}
  function add(d){
    acc+=d; const t=Date.now(); if(t-buzz>120){buzz=t;noise(0.07,0.04,700+frac()*900,300);}
    upd(); if(frac()>=1&&!fixed){fixed=true;SFX.pop();const b=$('#pcBatter');if(b)b.classList.add('kc-shine');ctx.done();}
  }
  function upd(){
    const f=frac(), b=$('#pcBatter'); if(b) b.setAttribute('fill',pcMix(C0,C1,f));
    ctx.stage.querySelectorAll('[data-lump]').forEach(g=>{const i=+g.dataset.lump;g.setAttribute('opacity',f>(i+1)/(PC_LUMPS.length+1)?'0':'1');});
    const bar=$('#pcStirBar'); if(bar) bar.style.width=(f*100).toFixed(0)+'%';
  }
  function tools(){ctx.tools.innerHTML=`<div class="pc-bar" aria-hidden="true">🌀<span><i id="pcStirBar"></i></span>✨</div>`;}
  if(soup) ctx.say('🌀 Stir the soup in big circles!','Stir the soup in big circles while it cooks. Tapping works too.');
  else ctx.say(`🌀 Stir in big circles! Get the lumps out.`,'Stir the batter in big circles until the lumps are gone. Tapping works too.');
  draw();
  return {turns,frac,stop(){alive=false;},auto(){while(!fixed)add(Math.PI/2);},hint(){kcPulse($('#pcSpoon'));tell('Move your finger round and round in the bowl.');}};
}};

/* ---------- 🍳 Cook & flip ---------- */
const PC_FLIP={easy:{z0:0.45,z1:1.15,rate:0.17,cap:0.95},medium:{z0:0.55,z1:0.85,rate:0.22},hard:{z0:0.62,z1:0.84,rate:0.26}};
const PC_BURN=1.15, PC_TOSS=700, PC_PY=290, PC_PLATE={x:400,y:82};
const PC_BUBS=[[-0.45,-0.05],[0.4,-0.25],[0.05,0.2],[-0.15,-0.45],[0.6,0.2],[-0.6,0.35]];
KC_STATIONS.flip={start(ctx){
  const L=ctx.lvl, Z=PC_FLIP[L]||PC_FLIP.easy, three=L==='hard', N=L==='easy'?1:L==='medium'?2:3;
  const slots=three?[200,400,600]:[400], PR=three?92:120;
  const cakes=Array.from({length:N},(_,i)=>({i,slot:three?i:0,at:three?0.4+i*1.4:i===0?0.4:null,v:0,side:1,top:PC_COOK[0][1],toss:false,done:false,crispy:false,early:false,poured:false}));
  let T=0, last=0, raf=0, alive=true, plate=[];
  const xOf=c=>slots[c.slot], on=c=>c.at!=null&&T>=c.at&&!c.done, mx=v=>-PR*0.85+PR*1.7*Math.min(1,v/PC_BURN);
  function cakeG(c){
    const rx=PR*0.7, ry=PR*0.24;
    return `<g data-ck="${c.i}" transform="translate(${xOf(c)} ${PC_PY-4})"><g class="pc-cake${c.toss?' pc-toss':''}"><circle r="${PR}" fill="transparent"/>`
      +`<ellipse rx="${rx}" ry="${ry}" fill="#c98a3a" ${kcL(3)}/><ellipse class="pc-top" cy="-4" rx="${rx-3}" ry="${ry-4}" fill="${c.top}"/>`
      +PC_BUBS.map(([bx,by],k)=>`<circle class="pc-b" data-b="${k}" cx="${(bx*rx*0.8).toFixed(0)}" cy="${(-4+by*ry*0.8).toFixed(0)}" r="${(PR*0.05).toFixed(1)}" fill="#fff6d8" stroke="#c98a3a" stroke-width="2" opacity="0"/>`).join('')
      +`<text class="pc-spark" y="${-ry-14}" text-anchor="middle" font-size="34" opacity="0">✨</text></g></g>`;
  }
  function meterG(c){
    const W=PR*1.7, z0=mx(Z.z0), z1=mx(Math.min(Z.z1,PC_BURN));
    return `<g data-mt="${c.i}" transform="translate(${xOf(c)} ${PC_PY+132})"><rect x="${-W/2}" y="-11" width="${W}" height="22" rx="11" fill="#2b2235" stroke="#fff" stroke-width="3"/>`
      +`<rect x="${z0}" y="-11" width="${(z1-z0).toFixed(1)}" height="22" rx="8" fill="#ffd166"/><path d="${starPath((z0+z1)/2,-30,13)}" fill="#ffd166" ${kcL(2)}/>`
      +`<g class="pc-mk" transform="translate(${mx(c.v).toFixed(1)} 0)"><circle r="15" fill="#fff" ${kcL(3)}/><circle cx="-5" cy="-3" r="2.2" fill="#2b2235"/><circle cx="5" cy="-3" r="2.2" fill="#2b2235"/>`
      +`<path d="M-6 4 Q0 9 6 4" stroke="#2b2235" stroke-width="2" fill="none" stroke-linecap="round"/></g></g>`;
  }
  function draw(){
    const pans=slots.map(x=>`<g transform="translate(${x} ${PC_PY})"><path d="M${(-PR*0.2).toFixed(0)} 30 L${(-PR*0.12).toFixed(0)} 96 H${(PR*0.12).toFixed(0)} L${(PR*0.2).toFixed(0)} 30Z" fill="#2b2235"/>`
      +`<ellipse rx="${PR}" ry="${(PR*0.36).toFixed(0)}" fill="#3a3a48" ${kcL(4)}/><ellipse rx="${(PR*0.86).toFixed(0)}" ry="${(PR*0.29).toFixed(0)}" fill="#4a4a5c"/></g>`).join('');
    const stack=`<g transform="translate(${PC_PLATE.x} ${PC_PLATE.y})"><ellipse rx="86" ry="17" fill="#fff6e8" ${kcL(3)}/>`
      +plate.map((k,i)=>`<ellipse cy="${-6-i*11}" rx="62" ry="13" fill="${k==='crispy'?'#9a6232':'#e3a24a'}" ${kcL(2.5)}/>`).join('')+`</g>`;
    const live=cakes.filter(c=>on(c)||c.toss);
    const svg=kcSvgIn(ctx,`<rect x="30" y="${PC_PY+20}" width="740" height="70" rx="18" fill="#5a4a6a" opacity=".6"/>`+stack+pans
      +live.map(cakeG).join('')+cakes.filter(c=>on(c)&&!c.toss).map(meterG).join(''),three?[0,30,800,460]:[180,30,440,460]);
    kcPointer(svg,{down:()=>ctx.touch(),up:pt=>tap(pt)});
    cakes.forEach(upd);
  }
  function upd(c){
    if(!on(c)||c.toss) return;
    const g=ctx.stage.querySelector(`[data-ck="${c.i}"]`), m=ctx.stage.querySelector(`[data-mt="${c.i}"] .pc-mk`); if(!g) return;
    const ready=c.v>=Z.z0, nb=c.side===1?Math.floor(PC_BUBS.length*Math.max(0,Math.min(1,(c.v-0.2)/(Z.z0-0.2)))):0;
    g.querySelectorAll('.pc-b').forEach(b=>b.setAttribute('opacity',+b.dataset.b<nb?'1':'0'));
    const sp=g.querySelector('.pc-spark'); if(sp) sp.setAttribute('opacity',ready&&c.v<=Math.min(Z.z1,PC_BURN)?'1':'0');
    g.firstChild.classList.toggle('pc-ready',ready);
    if(m) m.setAttribute('transform',`translate(${mx(c.v).toFixed(1)} 0)`);
  }
  function frame(now){
    if(!alive) return;
    const dt=last?Math.min(0.1,(now-last)/1000):0; last=now;
    if(!NAV_HOLD.on) step(dt);
    raf=requestAnimationFrame(frame);
  }
  function step(dt){
    T+=dt; let fresh=false;
    cakes.forEach(c=>{
      if(!on(c)||c.toss) return;
      if(!c.poured){c.poured=true;fresh=true;pcSizzle();}
      c.v+=Z.rate*dt*(ctx.help()?0.75:1); if(Z.cap) c.v=Math.min(c.v,Z.cap);
      if(!Z.cap&&c.v>=PC_BURN){c.crispy=true;flipIt(c,true);}
    });
    if(fresh) draw(); else cakes.forEach(upd);
  }
  function tap(pt){
    const live=cakes.filter(c=>on(c)&&!c.toss&&c.poured); if(!live.length) return;
    const c=live.reduce((a,b)=>Math.abs(xOf(b)-pt.x)<Math.abs(xOf(a)-pt.x)?b:a);
    if(three&&Math.abs(xOf(c)-pt.x)>120) return;
    if(c.v<Z.z0-(ctx.help()?0.1:0)){
      if(L==='hard'&&!c.early){c.early=true;ctx.miss('Not yet! Wait for the bubbles and the star.');}
      else toast('Not yet! Wait for the bubbles 🫧');
      kcPulse(ctx.stage.querySelector(`[data-mt="${c.i}"]`)); return;
    }
    flipIt(c,false);
  }
  function flipIt(c,late){
    if(c.toss||c.done) return;
    if(c.side===1) c.top=pcCook(late?PC_BURN:c.v);
    if(late) ctx.miss('Extra crispy! Flip it when the smiley is on the star.');
    else if(!Z.cap&&c.v>Z.z1){c.crispy=true;toast('A little crispy! Yum 😄');}
    else {SFX.pop();if(c.side===2)toast(kcPick(Math.random,['🥞 Perfect flip!','⭐ Golden!','🥞 Yum, just right!']));}
    c.toss=true; SFX.whoosh(); vibrate(15); draw();
    setTimeout(()=>{if(!alive)return; c.toss=false;
      if(c.side===1){c.side=2;c.v=0.15;draw();if(!three)ctx.say('🍳 Now cook the other side!','Now cook the other side. Flip it again when the smiley is on the star.');return;}
      c.done=true; plate.push(c.crispy?'crispy':'pancake'); tone(600+plate.length*80,0.1,'sine',0.08);
      const nx=cakes.find(k=>k.at==null); if(nx){nx.at=T+0.8;ctx.say(`🍳 Pancake ${plate.length+1} of ${N}!`,`Here comes pancake number ${plate.length+1}.`);}
      draw();
      if(cakes.every(k=>k.done)){ctx.dish.f.push(...plate);ctx.done();}
    },PC_TOSS);
  }
  if(L==='easy') ctx.say('🍳 Cook the pancake! Wait for the bubbles, then tap it.','Wait for the bubbles, then tap the pancake to flip it.');
  else if(L==='medium') ctx.say(`🍳 Cook ${N} pancakes! Flip each one at the ⭐.`,`Cook ${N} pancakes. Wait for the bubbles, then tap to flip when the smiley is on the star.`);
  else ctx.say('🍳 Three pancakes at once! Flip each one at its ⭐.','Three pancakes at once! Tap each one to flip it when its smiley is on the star.');
  draw(); raf=requestAnimationFrame(frame);
  return {zone:[Z.z0,Z.z1],cakes:()=>cakes.map(c=>({i:c.i,x:xOf(c),y:PC_PY,v:c.v,side:c.side,on:on(c)&&!c.toss&&c.poured,done:c.done})),
    stop(){alive=false;cancelAnimationFrame(raf);},hint(){
      const c=cakes.filter(k=>on(k)&&!k.toss).sort((a,b)=>b.v-a.v)[0]; if(c) kcPulse(ctx.stage.querySelector(`[data-mt="${c.i}"]`));
      tell('Wait for the smiley to reach the star, then tap the pancake.');}};
}};

/* ---------- 🫐 Toppings ---------- */
const PC_TOP_C={x:400,y:250,r:196};
const PC_SPOTS=[];for(let rw=0;rw<3;rw++)for(let c=0;c<5;c++)PC_SPOTS.push({x:400+(c-2)*68,y:250+(rw-1)*84,rw,c});
KC_STATIONS.tops={start(ctx){
  const r=ctx.rnd, L=ctx.lvl, pizza=kcRid(ctx)==='pizza'; // 🍕 since v1.94: pizza toppings (🧠 Hard: a half and a quarter, section 86)
  const W=kcWant(ctx), wt=(list)=>W.top?list.filter(t=>PC_TOP_OF[t[0]]===W.top):[]; // 🛎️ an order's topping (section 87)
  if(pizza&&L==='hard'){const f=wt(KC_PIZZA_THINGS);return kcFracTops(ctx,kcMake('tops','hard',r,f.length?{first:f[0][0]}:undefined));}
  const own=W.things||(pizza?wt(KC_PIZZA_TOP_THINGS):wt(KC_TOP_THINGS)); // things: a 🍽️ variant's own topping (section 92)
  const pz=kcMake('tops',L,r,pizza?{things:own.length?own:KC_PIZZA_TOP_THINGS}:own.length?{rows:1,things:own}:{rows:1}), k=PC_TOP_OF[pz.thing]||'blueberry', T=KC_TOPS[k];
  let on=new Set(), alive=true, fixed=false, drag=null;
  const rowsOk=()=>{const per=[0,1,2].map(rw=>[...on].filter(i=>PC_SPOTS[i].rw===rw).length).filter(n=>n>0);return per.length===pz.rows&&per.every(n=>n===pz.cols);};
  function draw(){
    const C=PC_TOP_C;
    const svg=kcSvgIn(ctx,(pizza?`<circle cx="${C.x}" cy="${C.y}" r="${C.r+10}" fill="#d99a52" ${kcL(4)}/><circle cx="${C.x}" cy="${C.y}" r="${C.r-12}" fill="#e0443a"/>`
        +[[-60,-50,46],[50,40,52],[70,-70,30],[-50,80,38]].map(([x,y,q])=>`<circle cx="${C.x+x}" cy="${C.y+y}" r="${q}" fill="#fff1a8" opacity=".8"/>`).join('')
      :`<circle cx="${C.x}" cy="${C.y}" r="${C.r+34}" fill="#fff6e8" ${kcL(4)}/><circle cx="${C.x}" cy="${C.y}" r="${C.r}" fill="#e3a24a" ${kcL(4)}/>`
      +`<circle cx="${C.x}" cy="${C.y}" r="${C.r-16}" fill="#f2c06d"/>`)
      +PC_SPOTS.map((s,i)=>on.has(i)?`<g class="kc-tp" data-on="${i}" transform="translate(${s.x} ${s.y})"><circle r="34" fill="transparent"/>${kcTop(k,0,0,2.6)}</g>`
        :`<circle class="pc-spot" data-spot="${i}" cx="${s.x}" cy="${s.y}" r="20" fill="#ffffff26" stroke="#fff8" stroke-width="2" stroke-dasharray="5 5"/>`).join(''),[190,40,420,420]);
    kcPointer(svg,{down:(pt,e)=>{const g=e.target.closest&&e.target.closest('[data-on]');drag=g?{i:+g.dataset.on}:null;ctx.touch();},
      up:(pt,m)=>{const d=drag;drag=null;if(fixed)return;
        if(d&&m>=14){const j=near(pt,true);if(j>=0){on.delete(d.i);on.add(j);SFX.click();draw();}return;}
        const j=near(pt,false); if(j<0) return;
        if(on.has(j)){on.delete(j);SFX.click();draw();return;}
        put(j);}});
    tools();
  }
  function near(pt,freeOnly){let best=-1,bd=50;PC_SPOTS.forEach((s,i)=>{if(freeOnly&&on.has(i))return;const d=Math.hypot(s.x-pt.x,s.y-pt.y);if(d<bd){bd=d;best=i;}});return best;}
  function put(j){
    if(L==='easy'&&on.size>=pz.n){ctx.miss(`That's enough! We need ${pz.n}.`);return;}
    on.add(j); SFX.pop(); tone(500+on.size*40,0.06,'sine',0.06); draw();
    if(L==='easy'&&on.size===pz.n) finish();
  }
  function tools(){
    const ic=`<svg viewBox="-14 -14 28 28" aria-hidden="true">${T.d()}</svg>`;
    const cnt=`<div class="kc-count${L==='easy'&&on.size===pz.n?' ok':''}">${ic}<b>${on.size}${L==='easy'?' / '+pz.n:''}</b>`
      +(L==='easy'?`<span class="kc-dots">${Array.from({length:pz.n},(_,i)=>`<i class="${i<on.size?'on':''}"></i>`).join('')}</span>`:'')+`</div>`;
    ctx.tools.innerHTML=`<div class="kc-counts">${cnt}</div>`+(L==='easy'?'':`<button class="btn pink kc-done" id="pcTopsDone" aria-label="Done">✔ <span class="tn">Done</span></button>`);
    const d=$('#pcTopsDone'); if(d) d.onclick=check;
  }
  function check(){
    if(fixed) return;
    if(on.size===pz.n&&rowsOk()){finish();return;}
    const nr=[0,1,2].filter(rw=>[...on].some(i=>PC_SPOTS[i].rw===rw)).length;
    const n=ctx.miss(on.size!==pz.n?`You have ${on.size}. We need ${pz.n}.`:`${pz.n} is right! Now make ${pz.rows} rows, all the same.${nr!==pz.rows?' You have '+nr+'.':''}`);
    if(n>=2) arrange();
  }
  function arrange(){ // the second miss: put them in rows, and move on
    fixed=true; on=new Set(); const c0=Math.floor((5-pz.cols)/2);
    PC_SPOTS.forEach((s,i)=>{if(s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols)on.add(i);}); draw();
    toast(`✨ ${pz.rows} rows of ${pz.cols}!`); setTimeout(()=>{if(alive)finish();},1300);
  }
  function finish(){
    fixed=true;
    const sx=pizza?66:56, sy=pizza?26:13; // the dish's top: a pancake is 56 × 13 across, a pizza 66 × 26
    ctx.dish.c=[...on].map(i=>({k,x:+((PC_SPOTS[i].x-PC_TOP_C.x)/PC_TOP_C.r*sx).toFixed(1),y:+((PC_SPOTS[i].y-PC_TOP_C.y)/PC_TOP_C.r*sy).toFixed(1)}));
    ctx.done();
  }
  ctx.say(pizza?pz.shown.replace('🫐','🍕'):pz.shown,pz.say); draw();
  return {pz:{n:pz.n,rows:pz.rows||0,cols:pz.cols||0,kind:pz.kind,k},on:()=>[...on],stop(){alive=false;},
    auto(){const c0=Math.floor((5-(pz.cols||5))/2);PC_SPOTS.forEach((s,i)=>{if(fixed||on.size>=pz.n)return;if(pz.kind==='n'||(s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols))put(i);});if(!fixed)check();},hint(){
    tell(pz.hint); kcPulse(ctx.stage.querySelector('.pc-spot'));}};
}};

/* ---------- the dish: a stack on a plate (KC_DISH_ART, section 80) ---------- */
KC_DISH_ART.pancakes=d=>{
  const f=(Array.isArray(d.f)?d.f:[]).filter(k=>k==='pancake'||k==='crispy').slice(0,4); if(!f.length) f.push('pancake','pancake','pancake');
  const n=f.length, top=-20-(n-1)*14, cl=(v,a,b)=>Math.max(a,Math.min(b,+v||0));
  let s=`<ellipse cx="0" cy="-8" rx="90" ry="15" fill="#fff6e8" ${kcL(3)}/><ellipse cx="0" cy="-9" rx="70" ry="10" fill="#f1e4ff"/>`;
  f.forEach((k,i)=>{const y=-20-i*14, side=k==='crispy'?'#9a6232':'#d9923a', face=k==='crispy'?'#b5793f':'#f2c06d';
    s+=`<path d="M-70 ${y-4} Q-72 ${y+8} -60 ${y+11} Q0 ${y+20} 60 ${y+11} Q72 ${y+8} 70 ${y-4}Z" fill="${side}" ${kcL(2.5)}/><ellipse cx="0" cy="${y-4}" rx="70" ry="14" fill="${face}" ${kcL(2.5)}/>`;});
  s+=`<path d="M-48 ${top-8} Q-52 ${top+4} -38 ${top+5} Q-32 ${top+18} -27 ${top+5} Q0 ${top+11} 30 ${top+5} Q34 ${top+20} 41 ${top+4} Q54 ${top} 48 ${top-8} Q0 ${top-20} -48 ${top-8}Z" fill="#c27a2c" opacity=".8"/>`;
  s+=(Array.isArray(d.c)?d.c:[]).filter(t=>t&&KC_TOPS[t.k]).slice(0,16).map(t=>kcTop(t.k,cl(t.x,-58,58),top-4+cl(t.y,-12,12),0.62)).join('');
  return s+`<rect x="-11" y="${top-17}" width="22" height="11" rx="3" fill="#fff1a8" ${kcL(2)}/>`;
};
