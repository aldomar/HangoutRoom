'use strict';
/* =========================================================
   95. CONTENT PACK 7 (v1.100): Dog Friends (the children's requests)
   A Dino Pup squishy (the puppy in the dino costume, like the Dino Pup Plush in section 74), and two free framed
   photos of the family's own dogs for the wall.
   The photos are the only pictures in the app that aren't drawn in code: the owner's own, made cartoon-style, small (under 30 KB each) and
   with no camera or place details inside. They are kept as text (data: URLs) in sections 96 and 97, so they work
   offline, from file:// and in 📷 snapshots. A new one = a PHOTOS entry in its own file + a frame here.
   All ids below are saved: never rename them. Helpers use the p7 prefix.
   ========================================================= */
const PHOTOS={}; // name -> 'data:image/jpeg;base64,…' (filled by sections 96 and 97)

/* ---------- 🐶 the Dino Pup squishy: green hood and spikes, puppy face ---------- */
SQUISHIES.dinoPup={name:'Dino Pup',price:20,fill:'#7ccf7a',shade:'#58ad5c',line:'#2f6b3c',hi:'#c9f2c0',extra:'dinoPup',
  dentAt:(u,v)=>(u/.72)**2+((v-.1)/.6)**2<1?['#c99a68','#8a5e35']:null}; // on the face, a warm brown dent instead of a green one
SQ_EXTRAS.dinoPup={
  // orange spikes over the top, a little tail and two feet; they follow the outline, so they squash with it
  back(ctx,at,cx,cy,R,T){
    ctx.lineWidth=3; ctx.lineJoin='round'; ctx.strokeStyle=T.line; ctx.fillStyle=T.fill;
    const t=at(0.45); ctx.beginPath(); ctx.moveTo(t.x-R*.12,t.y-R*.2); ctx.quadraticCurveTo(t.x+R*.26,t.y-R*.06,t.x+R*.36,t.y-R*.36);
    ctx.quadraticCurveTo(t.x+R*.46,t.y+R*.14,t.x-R*.1,t.y+R*.2); ctx.closePath(); ctx.fill(); ctx.stroke();
    for(const a of [Math.PI/2-0.5,Math.PI/2+0.5]){const p=at(a); ctx.beginPath(); ctx.ellipse(p.x,p.y+R*.02,R*.2,R*.11,0,0,TAU); ctx.fill(); ctx.stroke();}
    ctx.fillStyle='#ffab7a'; ctx.strokeStyle='#b8643a';
    for(const [a,h] of [[-0.56,.24],[0,.32],[0.56,.24]]){const p=at(-Math.PI/2+a), dx=p.x-cx, dy=p.y-cy, l=Math.hypot(dx,dy)||1, ux=dx/l, uy=dy/l, w=R*.17;
      ctx.beginPath(); ctx.moveTo(p.x-uy*w-ux*R*.08,p.y+ux*w-uy*R*.08); ctx.lineTo(p.x+ux*R*h,p.y+uy*R*h); ctx.lineTo(p.x+uy*w-ux*R*.08,p.y-ux*w-uy*R*.08); ctx.closePath(); ctx.fill(); ctx.stroke();}
  },
  // the puppy's face in the hood: drawn on the body, under the finger dents
  skin(ctx,at,cx,cy,R,T,sx,sy){
    const X=u=>cx+u*R*sx, Y=v=>cy+v*R*sy;
    ctx.lineJoin='round'; ctx.lineWidth=3; ctx.strokeStyle='#8a5e35';
    ctx.fillStyle='#f2d2a8'; ctx.beginPath(); ctx.ellipse(X(0),Y(.1),R*.68*sx,R*.6*sy,0,0,TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle='#fff'; ctx.strokeStyle=T.line; // the hood's little teeth
    for(const u of [-.3,0,.3]){const v=.1-.6*Math.sqrt(1-(u/.68)**2); ctx.beginPath(); ctx.moveTo(X(u-.09),Y(v)); ctx.lineTo(X(u),Y(v+.16)); ctx.lineTo(X(u+.09),Y(v)); ctx.closePath(); ctx.fill(); ctx.stroke();}
    ctx.fillStyle='#b7835a'; ctx.strokeStyle='#7a4f2e';
    for(const sg of [-1,1]){ctx.beginPath(); ctx.ellipse(X(sg*.62),Y(.12),R*.15*sx,R*.32*sy,-sg*.22,0,TAU); ctx.fill(); ctx.stroke();}
    ctx.fillStyle='#fff3e0'; ctx.beginPath(); ctx.ellipse(X(0),cy+R*.17,R*.21*sx,R*.14,0,0,TAU); ctx.fill();
  },
  front(ctx,at,cx,cy,R){ctx.fillStyle='#2a1f33'; ctx.beginPath(); ctx.ellipse(cx,cy+R*.1,R*.075,R*.05,0,0,TAU); ctx.fill();}
};

/* ---------- 🖼️ the two dog photos (free, first in the Shop) ---------- */
const p7L='stroke="#2b2235" stroke-width="4" stroke-linejoin="round"';
const p7Paw=(x,y,c)=>`<g fill="${c}"><ellipse cx="${x}" cy="${y+2}" rx="5" ry="4"/><circle cx="${x-5}" cy="${y-3}" r="2"/><circle cx="${x}" cy="${y-5}" r="2"/><circle cx="${x+5}" cy="${y-3}" r="2"/></g>`;
// A frame w x h (the photo's own size in the room) with its bottom edge at y -12: colored wood, a cream edge, the photo, paw prints.
function p7Frame(photo,w,h,wood,paw){
  const x=-w/2, y=-26-h, o=14;
  return `<path d="M-26 ${y-o} L0 ${y-o-18} L26 ${y-o}" fill="none" stroke="#5b4a6b" stroke-width="3"/><circle cx="0" cy="${y-o-18}" r="5" fill="#ffd166" stroke="#2b2235" stroke-width="2.5"/>`
    +`<rect x="${x-o}" y="${y-o}" width="${w+o*2}" height="${h+o*2}" rx="8" fill="${wood}" ${p7L}/>`
    +`<rect x="${x-4}" y="${y-4}" width="${w+8}" height="${h+8}" rx="3" fill="#fff8ea"/>`
    +`<image href="${PHOTOS[photo]||''}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`
    +[[x-o,y-o],[x+w+o,y-o],[x-o,y+h+o],[x+w+o,y+h+o]].map(([a,b])=>`<circle cx="${a}" cy="${b}" r="11" fill="#fff8ea" stroke="#2b2235" stroke-width="3"/>`+p7Paw(a,b,paw)).join('');
}
Object.assign(DECOR,{
  photoHusky:{name:'Husky Photo',price:0,wall:1,first:1,box:'-84 -226 168 232',d:()=>p7Frame('husky',120,160,'#a97cff','#7b3fd0')},
  photoDogs:{name:'Dog Pals',price:0,wall:1,first:1,box:'-114 -176 228 182',d:()=>p7Frame('dogs',176,111,'#ff8cc6','#c8578f')}
});
for(const k of ['decor:photoHusky','decor:photoDogs']) (THEME_OF[k]=THEME_OF[k]||[]).push('cute');
