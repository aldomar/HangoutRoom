'use strict';
/* =====================================================================
   94. ✨ KITCHEN POLISH (v1.99, the Kitchen plan's section 6)
   - 🧤 Oven Mitts: an Arm Warmers item (the owner's request), drawn over each paw like the Pack 5 gloves (p5Arms),
     with the 🧁 Cafe theme (through THEME_OF). Cooking a recipe with an ⏲️ oven step while wearing them adds a "Safe hands!" line to its
     end box (kcMittsHtml, called by kcFinish in section 79). Its id `ovenMitts` is saved (owned as `arms:ovenMitts`).
   - 🗣️ A recipe variant (section 92) says its own name before its first prompt (kcVarIntro, called by ctx.say), when
     the line still fits in 20 words.
   - 🐢 Reduce Motion follows the iPad's own setting (prefers-reduced-motion in app.css; no switch in the app). The
     Kitchen's animations all have a calm version there; the smoke test checks every station's buttons, text and hints.
   ===================================================================== */

/* ---------- 🧤 Oven Mitts ---------- */
// the thumb points out, away from the tummy (the left paw is drawn at x 38, the right at x 134)
CLOSET.arms.items.push({id:'ovenMitts',name:'Oven Mitts',price:15,d:()=>p5Arms(x=>
  `<rect x="${x-3}" y="160" width="34" height="38" rx="15" fill="#ff7a8a" ${st()}/>`
  +`<path d="M${x+2} 176 L${x+14} 194 M${x+6} 166 L${x+24} 192 M${x+16} 164 L${x+28} 180 M${x+26} 168 L${x+8} 192 M${x+14} 165 L${x+1} 184" stroke="#ffc2cb" stroke-width="2" fill="none"/>`
  +`<ellipse cx="${x<100?x-3:x+31}" cy="178" rx="7" ry="10" fill="#ff7a8a" ${st()}/>`
  +`<rect x="${x-4}" y="157" width="36" height="9" rx="4.5" fill="#fff6e8" ${st()}/>`
  +`<path d="${heartPath(x+13,183,4)}" fill="#fff6e8"/>`)});
CARD_TAGS.cute.push('arms:ovenMitts');
(THEME_OF['arms:ovenMitts']=THEME_OF['arms:ovenMitts']||[]).push('cafe'); // 🧁 its theme chip (section 33; not a Pack 5 piece)
const kcMitts=p=>!!p&&p.look&&p.look.arms==='ovenMitts';
// the end box: wearing the mitts for a recipe with an oven step
function kcMittsHtml(p,R){
  if(!kcMitts(p)||!R||!R.steps.includes('oven')) return '';
  return `<p class="kc-mitts">🧤 Safe hands! Oven mitts on for the hot oven. 👍</p>`;
}

/* ---------- 🗣️ a variant names itself first ---------- */
function kcVarIntro(R,spoken){
  if(!R||!R.v||R.vSaid||!spoken) return spoken;
  const V=KC_VAR_OF[R.v]; if(!V) return spoken; R.vSaid=true;
  const t=`${kcCap(V.say)}! ${spoken}`; return t.split(/\s+/).length<=20?t:spoken;
}
