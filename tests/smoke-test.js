// Smoke test for Hangout Room. Run from the repo folder:   node tests/smoke-test.js
// Needs only Node 22+ (built-in WebSocket) and an installed Chrome or Edge. Nothing to install.
// It starts a hidden (headless) browser with a fresh, empty profile, so it never touches real saves.
// It makes a test room, uses every screen and the Art Desk, and fails on any console error.
// Screenshots go to tests/shots/ (not committed) so you can look at the layouts.
// If the browser isn't found, set CHROME to its path, e.g.  CHROME="C:/path/to/chrome.exe" node tests/smoke-test.js
const {spawn}=require('child_process'), fs=require('fs'), path=require('path'), os=require('os'), {pathToFileURL}=require('url');
const OUT=path.join(__dirname,'shots'); fs.mkdirSync(OUT,{recursive:true});
const CHROME=[process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  path.join(process.env.LOCALAPPDATA||'','Google/Chrome/Application/chrome.exe'),
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'
].find(p=>p&&fs.existsSync(p));
if(!CHROME){console.error('Could not find Chrome or Edge. Set CHROME to the browser path.');process.exit(2);}
const URL=pathToFileURL(path.join(__dirname,'..','index.html')).href;
const prof=fs.mkdtempSync(path.join(os.tmpdir(),'hangout-test-'));
const ch=spawn(CHROME,['--headless=new','--remote-debugging-port=9333','--user-data-dir='+prof,'--no-first-run','--window-size=1180,820','about:blank']);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,id=0; const pend={}; const errors=[];
function send(method,params={}){return new Promise((res,rej)=>{const i=++id;pend[i]={res,rej};ws.send(JSON.stringify({id:i,method,params}));});}
async function ev(expr){const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error('eval: '+JSON.stringify(r.exceptionDetails).slice(0,400));return r.result.value;}
async function shot(name){const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(OUT+'/'+name+'.png',Buffer.from(r.data,'base64'));}
async function mouse(type,x,y){await send('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1});}
async function stroke(pts){await mouse('mousePressed',pts[0][0],pts[0][1]);for(const [x,y] of pts.slice(1))await mouse('mouseMoved',x,y);const l=pts[pts.length-1];await mouse('mouseReleased',l[0],l[1]);}
async function padRect(){return ev(`(()=>{const r=document.querySelector('#artCv').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);}
function wave(r,fy,amp){const p=[];for(let i=0;i<=30;i++){const t=i/30;p.push([r.x+r.w*(0.1+0.8*t),r.y+r.h*fy+Math.sin(t*12)*amp]);}return p;}
let ok=0,bad=0; function check(name,cond,extra){if(cond){ok++;console.log('  ok  '+name);}else{bad++;console.log('  FAIL '+name+(extra!==undefined?' -> '+JSON.stringify(extra):''));}}

(async()=>{
  let tabs; for(let i=0;i<40;i++){try{tabs=await (await fetch('http://127.0.0.1:9333/json')).json();if(tabs.find(t=>t.type==='page'))break;}catch(e){}await sleep(250);}
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise(r=>ws.onopen=r);
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){d.error?pend[d.id].rej(new Error(JSON.stringify(d.error))):pend[d.id].res(d.result);delete pend[d.id];}
    if(d.method==='Runtime.exceptionThrown')errors.push(d.params.exceptionDetails.exception?d.params.exceptionDetails.exception.description:d.params.exceptionDetails.text);
    if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error')errors.push(d.params.args.map(a=>a.value||a.description).join(' '));
    if(d.method==='Log.entryAdded'&&d.params.entry.level==='error'&&d.params.entry.source==='network'&&!/web\/about-local\.js$/.test(d.params.entry.url||''))errors.push(d.params.entry.text+' '+(d.params.entry.url||''));}; // e.g. a web/ file that is missing (the git-ignored web/about-local.js may be missing on purpose)
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  // stickers pay coins, so they are paused (also after a reload) until their own checks; other games' exact coin checks still add up
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'window.STK_TEST_PAUSE=true'});
  // (v1.59) no built-in voices, like most browsers the app runs in: the iPad + iPhone checks fake a device voice themselves
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'if(window.speechSynthesis)try{window.speechSynthesis.getVoices=()=>[];}catch(e){}'});
  await send('Page.navigate',{url:URL}); await sleep(1200);
  // a cold start (e.g. right after files changed) can be slow: wait until the page has fully loaded
  for(let i=0;i<60&&!(await ev('document.readyState==="complete"'));i++) await sleep(250);

  console.log('The page and its web/ files');
  const jsFiles=fs.readdirSync(path.join(__dirname,'..','web','js')).filter(f=>f.endsWith('.js')).sort();
  const allSrc=await ev(`[...document.scripts].map(s=>s.getAttribute('src'))`), loaded=allSrc.filter(s=>s.startsWith('web/js/'));
  check('index.html loads every web/js file, in number order', JSON.stringify(loaded)===JSON.stringify(jsFiles.map(f=>'web/js/'+f)), [loaded,jsFiles]);
  check('the personal About file (git-ignored) is loaded after 25-about.js, before startup', allSrc.indexOf('web/about-local.js')===allSrc.indexOf('web/js/25-about.js')+1&&allSrc.indexOf('web/js/99-startup.js')>allSrc.indexOf('web/about-local.js'), allSrc.slice(-3));
  { // (v1.59) iPad/iPhone: the offline file list, the manifest and the icon
    const R=path.join(__dirname,'..'), swTxt=fs.readFileSync(path.join(R,'sw.js'),'utf8');
    const swFiles=[...(swTxt.match(/const FILES=\[([\s\S]*?)\];/)||['',''])[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
    const want=['./','index.html','manifest.webmanifest','web/app.css','web/icon-180.png',...loaded];
    check('sw.js keeps every file the page loads, in order (add a new web/js file there too)', JSON.stringify(swFiles)===JSON.stringify(want), [want.filter(x=>!swFiles.includes(x)),swFiles.filter(x=>!want.includes(x))]);
    check('sw.js lists only files that exist (and never the git-ignored about-local.js)', swFiles.every(x=>x==='./'||fs.existsSync(path.join(R,x)))&&!swFiles.some(x=>/about-local/.test(x)));
    const swV=(swTxt.match(/const VERSION='([^']+)'/)||[])[1];
    check('sw.js VERSION is APP_VERSION, so every update gets fresh files', swV===await ev('APP_VERSION'), swV);
    check('sw.js only answers for its own site and names no web address', /origin!==location\.origin\) return/.test(swTxt)&&!/https?:\/\//.test(swTxt));
    let man=null; try{man=JSON.parse(fs.readFileSync(path.join(R,'manifest.webmanifest'),'utf8'));}catch(e){}
    check('the app manifest: name, starts here, full screen, its icons exist', !!man&&man.name==='Hangout Room'&&man.start_url==='./'&&man.display==='standalone'&&man.icons.length>0&&man.icons.every(i=>fs.existsSync(path.join(R,i.src))));
    const ico=await ev(`(l=>l?l.getAttribute('href'):'')(document.querySelector('link[rel=apple-touch-icon]'))`);
    check('the Home Screen icon is a small PNG (under 60 KB)', !!ico&&fs.existsSync(path.join(R,ico))&&fs.statSync(path.join(R,ico)).size<60000, ico);
    check('.nojekyll is there, so GitHub Pages serves the files as they are', fs.existsSync(path.join(R,'.nojekyll')));
    check('from file:// there is no manifest link and no service worker (only the hosted copy uses them)', await ev(`!document.querySelector('link[rel=manifest]')&&!(navigator.serviceWorker&&navigator.serviceWorker.controller)`));
  }
  check('the CSS loaded', await ev(`getComputedStyle(document.body).backgroundColor==='rgb(35, 27, 46)'`));
  check('the last file ran (startup)', await ev(`cur==='profiles'&&document.querySelector('#scr-profiles').classList.contains('on')`));

  check('a brand-new device opens the grown-up setup (v1.69)', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('Hi, grown-up')`));
  console.log('Make a profile + open the Art Desk');
  await ev(`(()=>{document.querySelector('#newProfBtn').click();document.querySelector('#npName').value='Testy';[...document.querySelectorAll('#modalBtns button')].pop().click();})()`);
  await sleep(900);
  check('desk sign is unlocked', await ev(`!document.querySelector('[data-hot=desk]').textContent.includes('🔒')`));
  await shot('01-room');
  await ev(`handleHot('desk')`); await sleep(400);
  check('art screen shown', await ev(`cur==='art'`));
  const r=await padRect(); check('pad has 10:7 shape', Math.abs(r.w/r.h-800/560)<0.02, r);
  const coins0=await ev('P().coins');

  console.log('Draw with every tool');
  const tools=['pen','marker','glitter','neon','eraser'];
  for(let k=0;k<tools.length;k++){
    await ev(`document.querySelector('[data-tool=${tools[k]}]').click()`);
    if(k===3) await ev(`document.querySelector('[data-col=rainbow]').click()`);
    await stroke(wave(await padRect(),0.15+k*0.16,25));
  }
  await ev(`document.querySelector('[data-tool=stamp]').click()`); await sleep(100);
  check('stamp row visible', await ev(`!document.querySelector('#artStampRow').classList.contains('hidden')`));
  const r2=await padRect();
  for(const [i,s] of ['star','heart','bat','ghost','moon','ball'].entries()){await ev(`document.querySelector('[data-stamp=${s}]').click()`);await stroke([[r2.x+r2.w*(0.12+i*0.15),r2.y+r2.h*0.8]]);}
  check('canvas not blank', await ev('!artBlank()'));
  check('undo stack has steps', await ev('ART.undo.length'), await ev('ART.undo.length'));
  await shot('02-drawing');
  await ev(`document.querySelector('[data-act=undo]').click()`);
  await ev(`document.querySelector('[data-act=clear]').click()`); check('clear empties', await ev('artBlank()'));
  await ev(`document.querySelector('[data-act=undo]').click()`); check('undo brings it back', await ev('!artBlank()'));
  await ev(`document.querySelector('[data-act=paper]').click()`); check('paper is dark', await ev(`ART.paper==='dark'`));

  console.log('Save + coins');
  await ev(`document.querySelector('[data-act=save]').click()`); await sleep(600);
  check('+5 coins for new drawing', (await ev('P().coins'))===coins0+5, [coins0, await ev('P().coins')]);
  check('stats.drawings = 1', (await ev('P().stats.drawings'))===1);
  check('not dirty after save', await ev('!ART.dirty'));
  await ev(`document.querySelector('[data-act=save]').click()`); await sleep(500);
  check('re-save is an update (no coins)', (await ev('P().coins'))===coins0+5);
  check('store uses IndexedDB', (await ev('ArtStore.mode'))==='idb', await ev('ArtStore.mode'));

  console.log('Gallery + poster');
  await ev(`document.querySelector('#artGalBtn').click()`); await sleep(500);
  for(let i=0;i<30&&!(await ev(`document.querySelectorAll('#artGrid [data-art]').length`));i++) await sleep(100); // the gallery loads in the background
  check('gallery has 1 drawing', (await ev(`document.querySelectorAll('#artGrid [data-art]').length`))===1);
  await shot('03-gallery');
  await ev(`document.querySelector('#artGrid [data-art]').click()`); await sleep(200);
  await shot('04-art-modal');
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Hang')).click()`); await sleep(300);
  check('poster item added', (await ev(`P().room.items.filter(i=>i.type==='poster').length`))===1);
  await ev(`artBack()`); await sleep(500);
  check('back to room (clean pad, no prompt)', await ev(`cur==='room'&&document.querySelector('#modal').classList.contains('hidden')`));
  check('poster image drawn in room', await ev(`!!document.querySelector('#roomSvg image')`));
  await sleep(700);
  check('first-drawing bonus pops up in the room', (await ev(`document.querySelector('#modalTitle').textContent`)).includes('Bonus'));
  await shot('05b-bonus-in-room'); await ev(`closeModal()`);
  await shot('05-room-poster');
  await ev(`enterDecorate()`); await sleep(200); await shot('06-decorate'); await ev(`exitDecorate()`);

  console.log('Unsaved drawing asks before leaving');
  await ev(`handleHot('desk')`); await sleep(200);
  await ev(`document.querySelector('#artNewBtn')&&setArtView('pad')`);
  await ev(`(()=>{document.querySelector('#artGalBtn').click();document.querySelector('#artNewBtn').click();})()`); await sleep(300);
  check('new drawing is blank', await ev('artBlank()&&!ART.editId'));
  await ev(`document.querySelector('[data-tool=pen]').click()`);
  await stroke(wave(await padRect(),0.5,30));
  check('androidBack handled', await ev('window.androidBack()'));
  check('save prompt shown', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('Save')`));
  await shot('07-save-prompt');
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes("Don't")).click()`); await sleep(200);
  check('discarded, in room', await ev(`cur==='room'`));

  console.log('Draft survives going to the background');
  await ev(`handleHot('desk')`); await sleep(200);
  for(const f of [0.3,0.5,0.7]) await stroke(wave(await padRect(),f,30));
  await ev(`saveDraft()`); await sleep(400);
  await send('Page.reload'); await sleep(1500);
  for(let i=0;i<60&&!(await ev('document.readyState==="complete"&&!!document.querySelector(".pcard")'));i++) await sleep(250); // a slow reload (e.g. the first run after a restart)
  await ev(`(()=>{document.querySelector('.pcard').click();})()`); await sleep(700);
  check('poster still in room after reload', await ev(`!!document.querySelector('#roomSvg image')`));
  await ev(`handleHot('desk')`); await sleep(800);
  check('draft restored into pad', await ev('!artBlank()&&ART.dirty'));
  await ev(`setArtView('gal')`); await sleep(500);
  check('gallery still has 1 after reload (draft hidden)', (await ev(`document.querySelectorAll('#artGrid [data-art]').length`))===1);

  console.log('Backup + restore');
  await ev(`setArtView('pad')`); await ev(`document.querySelector('[data-act=save]').click()`); await sleep(600);
  check('second drawing saved (+5, plus the +10 first-drawing bonus)', (await ev('P().coins'))===coins0+5+5+10, [coins0, await ev('P().coins')]);
  await ev(`closeModal();backupModal()`); await sleep(500);
  const info=await ev(`document.querySelector('#modalBody').textContent`);
  check('backup says 2 drawings', info.includes('2 drawings'), info);
  await shot('08-backup');
  const code=await ev(`ArtStore.all().then(l=>JSON.stringify(Object.assign({},DB,{artwork:l.filter(r=>!r.draft)})))`);
  const oldCode=await ev(`JSON.stringify(Object.assign({},DB,{version:1}))`); // a v1.2-style backup (no drawings)
  await ev(`ArtStore.replaceAll([])`); await ev(`localStorage.removeItem('hangoutRoom.v1')`);
  await ev(`doRestore(${JSON.stringify(code)})`); await sleep(800);
  check('restore brings back 2 drawings', (await ev(`ArtStore.all().then(l=>l.length)`))===2);
  check('artwork not saved into localStorage', await ev(`!JSON.parse(localStorage.getItem('hangoutRoom.v1')).artwork`));
  check('DB version is DB_VERSION', (await ev('DB.version'))===(await ev('DB_VERSION')));
  await ev(`doRestore(${JSON.stringify(oldCode)})`); await sleep(800);
  check('old backup restores and keeps drawings', (await ev(`ArtStore.all().then(l=>l.length)`))===2 && (await ev('DB.profiles.length'))===1);
  await ev(`DB.settings.backupArt=false;backupModal()`); await sleep(400);
  check('backup switch off says NOT', (await ev(`document.querySelector('#modalBody').textContent`)).includes('NOT in this backup'));
  await ev(`DB.settings.backupArt=true;closeModal()`);

  console.log('Delete drawing takes poster down');
  await ev(`document.querySelector('.pcard').click()`); await sleep(500);
  await ev(`handleHot('desk')`); await sleep(300); await ev(`setArtView('gal')`); await sleep(500);
  const hungId=await ev(`P().room.items.find(i=>i.type==='poster').art`);
  await ev(`artModal(galList.find(r=>r.id===${JSON.stringify(hungId)}))`);
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Delete')).click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Delete')).click()`); await sleep(600);
  check('poster removed with drawing', (await ev(`P().room.items.filter(i=>i.type==='poster').length`))===0);
  check('1 drawing left', (await ev(`ArtStore.all().then(l=>l.filter(r=>!r.draft).length)`))===1);

  console.log('Photocard Wall');
  const btn=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
  await ev(`closeModal();show('room')`); await sleep(1300); await ev(`closeModal()`);
  check('photocard sign is unlocked', await ev(`!document.querySelector('[data-hot=photo]').textContent.includes('🔒')`));
  check('first-drawing bonus card given', await ev(`P().bonusGot.includes('draw1')&&P().cards.some(c=>c.bonus==='draw1'&&c.stage==='gold'&&c.frame==='holo')`));
  await ev(`handleHot('photo')`); await sleep(400);
  check('cards screen shown', await ev(`cur==='cards'&&!!document.querySelector('#cardBig svg')`));
  await shot('20-card-maker');
  const cBonus=await ev('P().coins');
  await ev(`P().stats.flips=1;show('cards')`); await sleep(700);
  check('flip bonus: modal + 10 coins', (await ev(`document.querySelector('#modalTitle').textContent`)).includes('Bonus') && (await ev('P().coins'))===cBonus+10);
  await shot('21-bonus-modal');
  await ev(`closeModal();show('cards')`); await sleep(500);
  check('bonus is given only once', (await ev(`P().cards.filter(c=>c.bonus==='flip1').length`))===1 && (await ev('P().coins'))===cBonus+10);
  const cSnap=await ev('P().coins');
  await ev(`document.querySelector('#snapBtn').click()`); await sleep(700);
  check('snap makes a card (free)', (await ev(`P().cards.filter(c=>!c.bonus).length`))===1 && (await ev('P().stats.cards'))===1 && (await ev('P().coins'))===cSnap);
  check('new card modal shown', (await ev(`document.querySelector('#modalTitle').textContent`)).includes('Card #'));
  check('card stats come from outfit', JSON.stringify(await ev(`P().cards[P().cards.length-1].s`))===JSON.stringify(await ev(`cardStats(P().look)`)));
  await shot('22-new-card');
  await ev(`${btn('Pin')}.click()`); await sleep(200);
  check('card pinned', (await ev('P().cardPins.length'))===1);
  await ev(`document.querySelector('[data-ct=stage]').click()`); await sleep(100);
  await ev(`document.querySelector('[data-stage=pitch]').click()`); await sleep(150);
  await ev(`${btn('Yes')}.click()`); await sleep(200);
  check('bought Soccer Pitch stage', await ev(`P().owned.includes('stage:pitch')&&CARD.stage==='pitch'`) && (await ev('P().coins'))===cSnap-10);
  await ev(`document.querySelector('[data-ct=frame]').click()`); await sleep(100);
  await ev(`document.querySelector('[data-frame=hearts]').click()`); await sleep(100);
  check('free frame picked', await ev(`CARD.frame==='hearts'`));
  await shot('23-card-frames');
  await ev(`document.querySelector('[data-ct=title]').click()`); await sleep(100);
  await ev(`document.querySelector('[data-title="Team Captain"]').click()`);
  check('title picked', await ev(`CARD.title==='Team Captain'&&document.querySelector('#cardBig').textContent.includes('Team Captain')`));
  for(let i=0;i<9;i++){await ev(`closeModal();document.querySelector('#snapBtn').click()`);await sleep(420);}
  await ev(`closeModal()`);
  check('10 cards made', (await ev('P().stats.cards'))===10);
  await ev(`show('cards')`); await sleep(500); await ev(`closeModal()`);
  check('Card Collector bonus at 10 cards', await ev(`P().bonusGot.includes('cards10')`));
  await ev(`setCardView('binder')`); await sleep(300);
  check('binder page shows 6', (await ev(`document.querySelectorAll('#binderGrid .bcard').length`))===6);
  check('3 pages (10 made + 3 bonus)', (await ev(`document.querySelector('#pgInfo').textContent`)).includes('of 3'), await ev(`document.querySelector('#pgInfo').textContent`));
  await shot('24-binder');
  await ev(`document.querySelector('#pgNext').click();document.querySelector('#pgNext').click()`); await sleep(200);
  check('last page shows 1', (await ev(`document.querySelectorAll('#binderGrid .bcard').length`))===1);
  await ev(`document.querySelector('#binderGrid .bcard').click()`); await sleep(200);
  await shot('25-card-modal');
  await ev(`closeModal();CARD.page=0;renderBinder()`);
  for(let i=0;i<4;i++){await ev(`document.querySelectorAll("#binderGrid .bcard")[${i}].click()`);await ev(`${btn("Pin")}.click()`);await sleep(120);}
  check('only 3 pins (oldest pin replaced)', (await ev('P().cardPins.length'))===3, await ev('JSON.stringify([P().cardPins,binderList(P()).slice(0,4).map(c=>c.id)])'));
  await ev(`show('room')`); await sleep(500);
  check('3 cards on the corkboard', (await ev(`document.querySelectorAll('[data-hot=photo] svg[viewBox="0 0 300 420"]').length`))===3);
  check('corkboard cards have no fuzz filter', await ev(`!document.querySelector('[data-hot=photo] [filter="url(#fuzz)"]')`));
  await shot('26-room-corkboard');
  await ev(`show('cards');setCardView('binder')`); await sleep(200);
  const pinId=await ev('P().cardPins[0]');
  await ev(`cardModal(P().cards.find(c=>c.id===${JSON.stringify(pinId)}))`); await ev(`${btn('Delete')}.click()`); await sleep(100); await ev(`${btn('Delete')}.click()`); await sleep(200);
  check('deleting a pinned card unpins it', (await ev('P().cardPins.length'))===2 && !(await ev(`P().cards.some(c=>c.id===${JSON.stringify(pinId)})`)));
  check('androidBack from cards goes to room', await ev(`window.androidBack()&&cur==='room'`));

  console.log('Photocards in backups');
  const nCards=await ev('P().cards.length');
  const cardCode=await ev('JSON.stringify(DB)');
  const v13Code=await ev(`JSON.stringify(Object.assign({},DB,{version:2,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));['cards','cardPins','bonusGot','cardNo'].forEach(k=>delete q[k]);delete q.stats.cards;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v13Code)})`); await sleep(500);
  check('v1.3 backup restores with empty card lists', await ev(`DB.version===DB_VERSION&&DB.profiles[0].cards.length===0&&DB.profiles[0].cardPins.length===0&&DB.profiles[0].stats.cards===0`));
  await ev(`doRestore(${JSON.stringify(cardCode)})`); await sleep(500);
  check('backup brings cards and pins back', (await ev('DB.profiles[0].cards.length'))===nCards && (await ev('DB.profiles[0].cardPins.length'))===2);
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal()`);
  check('no repeat bonus after restore', (await ev(`P().cards.filter(c=>c.bonus).length`))===3);
  await ev(`cardModal(P().cards.find(c=>c.bonus))`);
  check('a bonus card has no Delete button (it can never be won again, v1.33)', await ev(`![...document.querySelectorAll('#modalBtns button')].some(b=>b.textContent.includes('Delete'))`));
  await ev(`closeModal();delCard(P().cards.find(c=>c.bonus))`);
  check('…and delCard leaves it alone', await ev(`P().cards.filter(c=>c.bonus).length===3&&!document.querySelector('#modalTitle').textContent.includes('Delete')`));
  await ev(`closeModal()`);

  console.log('Soccer Field');
  // The keeper guesses with Math.random. 0.99 = "guess a side, the right one" (dives to u=+0.32), so tests are repeatable.
  await ev(`window._rand=Math.random;Math.random=()=>0.99`);
  check('the Backyard has the soccer goal (the way to Soccer since v1.40)', await ev(`yardFurniture().includes('data-hot="goal"')`));
  await ev(`handleHot('goal')`); await sleep(500);
  check('soccer screen shown', await ev(`cur==='soccer'&&!!SOC.g&&document.querySelectorAll('#socScore .dot').length===5`));
  check('starts on Easy with Mochi', await ev(`P().soccer.level==='easy'&&document.querySelector('#socTip').textContent.includes('Mochi')`));
  await shot('40-soccer-easy');
  const sc0=await ev('P().coins');
  const kickWait=2700; // 0.95 s flight + 1.5 s before the next kick
  await ev(`socShoot(-0.35,0.5,1,0)`); await sleep(500); await shot('41-soccer-flying'); await sleep(700);
  check('goal on the left (keeper dived right)', await ev(`SOC.kicks[0]===true&&P().stats.goals===1`));
  check('+1 coin per goal on Easy', (await ev('P().coins'))===sc0+1, [sc0, await ev('P().coins')]);
  await shot('42-soccer-goal'); await sleep(kickWait-1200);
  check('ready for kick 2', await ev(`SOC.state==='aim'`));
  await ev(`socShoot(0.3,0.3,1,0)`); await sleep(1200);
  check('saved by the keeper', await ev(`SOC.kicks[1]===false&&SOC.shot.res==='saved'`));
  await shot('43-soccer-saved'); await sleep(kickWait-1200);
  const tapAt=await ev(`(()=>{const r=socCv.getBoundingClientRect(),p=toScr(SOC.g,-0.38,0.6);return [r.left+p.x,r.top+p.y];})()`);
  await mouse('mousePressed',tapAt[0],tapAt[1]); await mouse('mouseReleased',tapAt[0],tapAt[1]); await sleep(1200);
  check('tapping the goal shoots there (goal)', await ev(`SOC.kicks[2]===true&&Math.abs(SOC.shot.u+0.38)<0.02`), await ev('JSON.stringify(SOC.shot)'));
  await sleep(kickWait-1200);
  const ball=await ev(`(()=>{const r=socCv.getBoundingClientRect();return [r.left+SOC.g.bx,r.top+SOC.g.by];})()`);
  // Like a child: touch the ball, wait a moment, then flick hard. The pause must not make the kick weak.
  // (Sent from inside the page so the 10 ms gaps are exact: about 3.6 px per ms, a real quick flick.)
  await ev(`(async()=>{const pe=(t,x,y)=>socCv.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,pointerId:7,bubbles:true}));
    const [x,y]=${JSON.stringify(ball)}; pe('pointerdown',x,y); await new Promise(r=>setTimeout(r,600));
    for(let i=1;i<=6;i++){await new Promise(r=>setTimeout(r,10)); pe('pointermove',x-i*8,y-i*35);}
    pe('pointerup',x-48,y-210);})()`); await sleep(100);
  check('swiping up kicks the ball (aimed left)', await ev(`SOC.kicks.length===3&&SOC.state==='fly'&&SOC.shot.u<0`), await ev('JSON.stringify(SOC.shot)'));
  check('a hard flick after a pause is a strong shot that stays under the bar', await ev(`SOC.shot.T<0.7&&SOC.shot.v>0.5&&SOC.shot.v<=0.9`), await ev('JSON.stringify(SOC.shot)'));
  for(let i=0;i<60&&!(await ev(`SOC.state==='aim'`));i++) await sleep(100);
  await ev(`socShoot(0.8,0.4,1,0)`); await sleep(1200);
  check('a wide shot misses', await ev(`SOC.shot.res==='wide'`));
  await sleep(1700);
  check('match ends after 5 kicks', (await ev(`document.querySelector('#modalTitle').textContent`)).includes('/ 5 goals') && (await ev('P().stats.matches'))===1);
  check('best score saved', (await ev('P().soccer.best.easy'))>=2);
  await shot('44-soccer-result');
  check('First Goal! bonus card', await ev(`P().bonusGot.includes('goal1')`));
  await ev(`closeModal()`); await sleep(100);
  check('tap after the match starts a new one', await ev(`(()=>{socCv.dispatchEvent(new PointerEvent('pointerdown',{clientX:5,clientY:5}));return SOC.state==='aim'&&SOC.kicks.length===0;})()`));

  console.log('Team kit bonus + harder keepers');
  const look0=await ev('JSON.stringify(P().look)');
  await ev(`P().look.top='jersey';P().look.bottom='shorts';renderSoccer()`); await sleep(300);
  check('kit badge shows with 2 soccer items', await ev(`!document.querySelector('#kitBadge').classList.contains('hidden')`));
  const sc1=await ev('P().coins');
  await ev(`socShoot(-0.35,0.5,1,0)`); await sleep(1300);
  check('+1 kit bonus (2 coins per goal on Easy)', (await ev('P().coins'))===sc1+2, [sc1, await ev('P().coins')]);
  await shot('45-soccer-kit');
  await ev(`document.querySelector('[data-lvl=medium]').click()`); await sleep(400);
  check('Medium has Boo', await ev(`P().soccer.level==='medium'&&document.querySelector('#socTip').textContent.includes('Boo')`));
  await shot('46-soccer-medium');
  await ev(`P().look=JSON.parse(${JSON.stringify(look0)});document.querySelector('[data-lvl=hard]').click()`); await sleep(400);
  check('Hard has Flap, kit badge gone', await ev(`P().soccer.level==='hard'&&document.querySelector('#socTip').textContent.includes('Flap')&&document.querySelector('#kitBadge').classList.contains('hidden')`));
  await shot('47-soccer-hard');
  const sc2=await ev('P().coins');
  // each kick waits until the field is ready again (a slow run could otherwise shoot while the last kick is still showing)
  for(let i=0;i<5;i++){for(let w=0;w<60&&!(await ev(`SOC.state==='aim'`));w++) await sleep(100);await ev(`socShoot(-0.35,0.5,1.2,0)`);await sleep(1300);}
  for(let w=0;w<60&&!(await ev(`SOC.state==='done'`));w++) await sleep(100);
  await sleep(300);
  check('perfect 5/5 on Hard: 5×3 + 5 coins, +10 for the bonus card', (await ev('P().coins'))===sc2+30 && (await ev('P().stats.perfects'))===1, [sc2, await ev('P().coins')]);
  check('Perfect 5/5 bonus card', await ev(`P().bonusGot.includes('perfect1')`));
  check('perfect on Hard wins the Gold Trophy (in the room)', await ev(`P().soccer.trophies.includes('hard')&&P().room.items.filter(i=>i.type==='trophyGold'&&i.placed).length===1`));
  check('trophy stands in its own spot, not behind Fuzzy', await ev(`(()=>{const t=P().room.items.find(i=>i.type==='trophyGold');return t.x===TROPHY_SPOTS.trophyGold.x&&Object.entries(TROPHY_SPOTS).every(([k,p])=>p.x+70<420||p.x-70>580||p.y>604||DECOR[k].wall&&p.y<=360);})()`));
  check('result box shows the trophy', (await ev(`document.querySelector('#modalBody').textContent`)).includes('Gold Trophy'));
  await shot('48-soccer-perfect');
  await ev(`closeModal()`);
  check('androidBack from soccer goes to room', await ev(`window.androidBack()&&cur==='room'`));
  await ev(`P().soccer.best.medium=5;show('room')`); await sleep(300);
  check('an earlier perfect on Medium gives the Silver Trophy', await ev(`P().soccer.trophies.includes('medium')&&P().room.items.some(i=>i.type==='trophySilver')`));
  await ev(`show('soccer')`); await sleep(200); await ev(`show('room')`); await sleep(300);
  check('trophies are given only once', await ev(`P().room.items.filter(i=>/^trophy/.test(i.type)).length===2&&!P().soccer.trophies.includes('easy')`));
  await ev(`closeModal()`); await shot('51-room-trophies');
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`);
  check('trophies are not in the Shop', await ev(`!document.querySelector('#decoGrid [data-buy^=trophy]')`)); await ev(`exitDecorate()`);
  await ev(`Math.random=window._rand`);

  console.log('Soccer in backups');
  const v14Code=await ev(`JSON.stringify(Object.assign({},DB,{version:3,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.soccer;['goals','kicks','matches','perfects'].forEach(k=>delete q.stats[k]);return q;})}))`);
  const socCode=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(v14Code)})`); await sleep(400);
  check('v1.4 backup restores with soccer defaults', await ev(`DB.version===DB_VERSION&&DB.profiles[0].soccer.level==='easy'&&DB.profiles[0].soccer.best.hard===0&&DB.profiles[0].stats.goals===0&&DB.profiles[0].soccer.trophies.length===0`));
  await ev(`doRestore(${JSON.stringify(socCode)})`); await sleep(400);
  check('backup keeps soccer progress', await ev(`DB.profiles[0].soccer.best.hard===5&&DB.profiles[0].stats.perfects===1&&DB.profiles[0].soccer.trophies.length===2`));
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal()`);
  check('no duplicate trophies after restore', await ev(`P().room.items.filter(i=>/^trophy/.test(i.type)).length===2`));

  console.log('Stage (rhythm game)');
  // stAll() taps every note still to come exactly on time; stSkip() jumps to the end of the song.
  await ev(`window.stAll=()=>STG.notes.forEach(n=>{if(!n.r)stTap(n.lane,n.t);});window.stSkip=()=>{STG.t0-=STG.end+2;}`);
  await ev(`show('room');goRoom(1)`); await sleep(300);
  check('no stage marquee in her first room (moved to the Loft in v1.12)', await ev(`!document.querySelector('[data-hot=stage]')`));
  await ev(`goRoom(2)`); await sleep(300);
  check('stage marquee on the Loft wall', await ev(`(()=>{const m=document.querySelector('[data-hot=stage] rect');if(!m)return false;const r=m.getBoundingClientRect(),w=document.querySelector('[data-hot=stage]').ownerSVGElement.getBoundingClientRect();return r.width>50&&r.left>w.left&&r.right<w.right&&r.top>w.top;})()`));
  await shot('69-loft-stage');
  await ev(`document.querySelector('[data-hot=stage] rect').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(400);
  check('marquee opens the Stage on Easy with every song', await ev(`cur==='stage'&&STG.state==='pick'&&P().stage.level==='easy'&&document.querySelectorAll('#stgSongs [data-song]').length===SONG_IDS.length&&SONG_IDS.length===8`));
  check('Back from the song list goes to the Loft', await ev(`window.androidBack()&&cur==='room'&&roomNo===2`));
  await ev(`goRoom(1);show('stage')`); await sleep(300);
  await shot('70-stage-songs');
  const charts=await ev(`(()=>{const out=[];for(const s of SONG_IDS)for(const l of ['easy','medium','hard']){const a=buildSong(s,l),b=buildSong(s,l),L=STG_LEVELS[l];
    let gap=99;for(let i=1;i<a.notes.length;i++)gap=Math.min(gap,(a.notes[i].t-a.notes[i-1].t)/a.beat);
    out.push({s,l,n:a.notes.length,gap:+gap.toFixed(3),len:Math.round(a.end),same:JSON.stringify(a.notes)===JSON.stringify(b.notes),
      lanes:a.notes.every(n=>n.lane>=0&&n.lane<L.lanes),used:new Set(a.notes.map(n=>n.lane)).size===L.lanes,inSong:a.notes.every(n=>n.t>=a.first&&n.t<a.end-a.bar)});}return out;})()`);
  check('every chart is fixed (same every time), in its lanes, inside the song', charts.every(c=>c.same&&c.lanes&&c.used&&c.inSong), charts);
  check('notes are never too close (Easy 1 beat, Medium 1 beat, Hard half a beat)', charts.every(c=>c.gap>=(c.l==='hard'?0.499:0.999)), charts.map(c=>c.s+'/'+c.l+':'+c.gap));
  check('harder levels have more notes', charts.filter(c=>c.l==='easy').every(e=>{const m=charts.find(c=>c.s===e.s&&c.l==='medium'),h=charts.find(c=>c.s===e.s&&c.l==='hard');return e.n<m.n&&m.n<h.n;}), charts.map(c=>c.s+'/'+c.l+':'+c.n));
  check('songs are about a minute long', charts.every(c=>c.len>=55&&c.len<=75), charts.map(c=>c.len));
  await ev(`document.querySelector('[data-late="20"]').click()`);
  check('"Sound late?" + adds 20 ms', await ev(`DB.settings.stageOffset===20&&document.querySelector('#stgLate').textContent==='+20 ms'`));
  await ev(`document.querySelector('[data-late="-20"]').click()`);
  check('"Sound late?" − goes back to 0', await ev(`DB.settings.stageOffset===0`));

  const st0=await ev('P().coins');
  await ev(`document.querySelector('[data-song=starlight]').click()`); await sleep(300);
  check('tapping a song starts it', await ev(`STG.state==='play'&&STG.song==='starlight'&&!document.querySelector('#stgPlay').classList.contains('hidden')&&!!document.querySelector('#stgMascot svg')`));
  await ev(`DB.settings.music=true;document.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);
  check('background music stays off during a song', await ev(`!musicTimer`)); await ev(`DB.settings.music=false`);
  await sleep(1200); await shot('71-stage-countin');
  // a real tap on the pad, sent exactly when the first note arrives
  const tap1=await ev(`new Promise(r=>setTimeout(()=>{const c=stgCv.getBoundingClientRect(),g=STG.g;stgCv.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:c.left+g.xs[0],clientY:c.top+g.yh}));r(STG.counts.slice(0,3).reduce((a,b)=>a+b));},Math.max(0,(STG.notes[0].t-stSongT())*1000)))`);
  check('a tap on time hits the first note', tap1===1, await ev('JSON.stringify(STG.counts)'));
  await sleep(300); await shot('72-stage-hit');
  await sleep(Math.max(0,await ev(`(STG.notes[1].t-stSongT())*1000`))+500);
  check('a note that goes past is an Oops and ends the combo', await ev(`STG.notes[1].r===4&&STG.counts[3]>=1&&STG.combo===0`), await ev('JSON.stringify(STG.counts)'));
  check('a tap between notes does nothing', await ev(`stTap(0,STG.notes[2].t-0.45)===-1&&STG.counts[3]===STG.notes.filter(n=>n.r===4).length`));
  await ev('stAll()'); await sleep(200); await shot('73-stage-playing'); await ev('stSkip()'); await sleep(500);
  check('the song ends with the result box', await ev(`STG.state==='done'&&document.querySelector('#modalTitle').textContent.includes('Starlight Pop')`));
  await shot('74-stage-result');
  const b1=await ev('P().stage.best.starlight.easy');
  check('best stars and score saved', b1&&b1.stars>=2&&b1.score>0, b1);
  check('coins: stars × 2 on Easy, +10 for the First Show! card', (await ev('P().coins'))===st0+b1.stars*2+10, [st0, await ev('P().coins'), b1]);
  check('First Show! bonus card (not yet a Full Combo)', await ev(`P().bonusGot.includes('show1')&&!P().bonusGot.includes('combo1')&&P().stats.shows===1`));
  const st1=await ev('P().coins');
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('Play again starts the song again', await ev(`STG.state==='play'&&STG.counts.every(x=>x===0)`));
  await ev('stAll()'); await ev('stSkip()'); await sleep(500);
  check('every note Perfect = 3 stars and a Full Combo', await ev(`P().stage.best.starlight.easy.stars===3&&P().stats.fullCombos===1&&P().bonusGot.includes('combo1')`));
  check('coins: 3 × 2, +10 for the Full Combo card', (await ev('P().coins'))===st1+16, [st1, await ev('P().coins')]);

  await ev(`[...document.querySelectorAll('#modalBtns button')][0].click()`); await sleep(200);
  check('Songs button goes back to the song list', await ev(`STG.state==='pick'&&!document.querySelector('#stgPick').classList.contains('hidden')`));
  check('song list shows the stars', await ev(`document.querySelectorAll('[data-song=starlight] .ss span:not(.off)').length===3`));
  await ev(`document.querySelector('#stgTabs [data-lvl=hard]').click()`); await sleep(200);
  check('Hard tab picked (saved)', await ev(`P().stage.level==='hard'&&document.querySelector('#stgTabs .on').dataset.lvl==='hard'`));
  check('Hard has no stars yet', await ev(`document.querySelectorAll('[data-song=starlight] .ss span:not(.off)').length===0`));
  const st2=await ev('P().coins');
  await ev(`stStart('bats')`); await sleep(4500); await shot('75-stage-hard');
  check('Hard has 3 lanes', await ev(`STG.g.n===3`));
  // three fingers: one tap on each lane's pad (the lane comes from where she taps)
  check('each pad taps its own lane', await ev(`(()=>{const c=stgCv.getBoundingClientRect(),g=STG.g,got=[];const o=window.stTap;window.stTap=(l,t)=>{got.push(l);return -1;};
    try{g.xs.forEach(x=>stgCv.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:c.left+x,clientY:c.top+g.yh})));}finally{window.stTap=o;}return got.join();})()`)==='0,1,2');
  await ev('stAll()'); await ev('stSkip()'); await sleep(500);
  check('3 stars on Hard wins the Golden Mic (in the room)', await ev(`P().stage.mic&&P().room.items.filter(i=>i.type==='goldenMic'&&i.placed).length===1`));
  check('result box shows the Golden Mic', (await ev(`document.querySelector('#modalBody').textContent`)).includes('Golden Mic'));
  check('Superstar bonus card', await ev(`P().bonusGot.includes('superstar')`));
  check('coins: 3 × 4 on Hard, +10 for Superstar', (await ev('P().coins'))===st2+22, [st2, await ev('P().coins')]);
  await shot('76-stage-golden-mic');
  await ev(`closeModal();P().stage.level='medium';stgPickView();stStart('sugar')`); await ev('stSkip()'); await sleep(500);
  check('a song with no taps gives no stars or coins', await ev(`P().stats.shows===3&&!((P().stage.best.sugar||{}).medium||{}).stars&&!P().bonusGot.includes('encore')`));
  await ev(`closeModal();stStart('sugar')`); await ev(`STG.notes.forEach((n,i)=>{if(i%2)stTap(n.lane,n.t+0.08);})`); await ev('stSkip()'); await sleep(500);
  check('half the notes = 1 star', await ev(`P().stage.best.sugar.medium.stars===1`), await ev('JSON.stringify(P().stage.best.sugar)'));
  check('Encore! card after playing all 3 songs', await ev(`P().bonusGot.includes('encore')`));
  await ev(`closeModal();stStart('starlight')`); await sleep(200);
  check('Back during a song pauses it (⏸️, v1.87), and Back again goes to the song list', await ev(`window.androidBack()&&STG.paused==='wait'&&window.androidBack()&&cur==='stage'&&STG.state==='pick'`));
  check('Back again goes to the room', await ev(`window.androidBack()&&cur==='room'`));
  await ev(`show('stage');show('room')`); await sleep(300);
  check('the Golden Mic is given only once', await ev(`P().room.items.filter(i=>i.type==='goldenMic').length===1`));
  check('the Golden Mic is drawn in the room', await ev(`!!document.querySelector('#roomSvg .deco [fill="url(#gGold)"]')`));
  await shot('77-room-stage');
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Golden Mic is not in the Shop', await ev(`!document.querySelector('#decoGrid [data-buy=goldenMic]')`)); await ev(`exitDecorate()`);
  check('Concert photocard stage is free', await ev(`cardOwned(P(),'stage','concert')`));

  console.log('Stage in backups');
  const v16Code=await ev(`JSON.stringify(Object.assign({},DB,{version:4,settings:{sound:true,music:false,backupArt:true},profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.stage;delete q.stats.shows;delete q.stats.fullCombos;return q;})}))`);
  const stgCode=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(v16Code)})`); await sleep(400);
  check('v1.6 backup restores with stage defaults', await ev(`DB.version===DB_VERSION&&DB.settings.stageOffset===0&&DB.profiles[0].stage.level==='easy'&&Object.keys(DB.profiles[0].stage.best).length===0&&DB.profiles[0].stats.shows===0&&DB.profiles[0].stage.mic===false`));
  await ev(`doRestore(${JSON.stringify(stgCode)})`); await sleep(400);
  check('backup keeps stage progress', await ev(`DB.profiles[0].stage.best.bats.hard.stars===3&&DB.profiles[0].stage.mic===true&&DB.profiles[0].stats.fullCombos>=2`));
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal()`);
  check('no second Golden Mic after restore', await ev(`P().room.items.filter(i=>i.type==='goldenMic').length===1`));

  console.log('Squishy: press anywhere, knead, slow rise, poke, two fingers');
  // Finger events are sent from inside the page. sq(type,id,u,v) presses at body position u,v (-1..1 across the toy).
  await ev(`window.sq=(t,id,u,v)=>{const r=sqc.getBoundingClientRect(),g=SQ.geo;sqc.dispatchEvent(new PointerEvent(t,{pointerId:id,bubbles:true,clientX:r.left+g.cx+u*g.R*g.sx,clientY:r.top+g.cy+v*g.R*g.sy}));}`);
  await ev(`show('fidget');setFidTab('squish')`); await sleep(500);
  const sq0=await ev('P().stats.squish');
  await ev(`sq('pointerdown',11,0,0)`); await sleep(700);
  check('pressing the middle makes a deep dent', await ev(`SQ.touches.size===1&&SQ.touches.get(11).d>0.5`), await ev('JSON.stringify([...SQ.touches.values()])'));
  check('pressing the middle squashes the toy', await ev('SQ.s>0.08'), await ev('SQ.s'));
  await shot('60-squish-press-middle');
  await ev(`sq('pointermove',11,0.45,0.1)`); await sleep(200);
  check('the dent follows the finger (kneading)', await ev('SQ.touches.get(11).u>0.3'));
  await ev(`sq('pointerup',11,0.45,0.1)`); await sleep(300);
  check('a squeeze counts as one squish', (await ev('P().stats.squish'))===sq0+1);
  check('the dent stays after letting go', await ev('SQ.touches.size===0&&SQ.dents.length===1&&SQ.dents[0].d>0.4'), await ev('JSON.stringify(SQ.dents)'));
  await shot('61-squish-slow-rise');
  await sleep(1500);
  check('...and is still rising slowly', await ev('SQ.dents.length===1&&SQ.dents[0].d>0.05&&SQ.dents[0].d<0.6'), await ev('JSON.stringify(SQ.dents)'));
  await sleep(4000);
  check('...until it is smooth again', await ev('SQ.dents.length===0'));
  await ev(`sq('pointerdown',12,-0.3,-0.3)`); await sleep(50); await ev(`sq('pointerup',12,-0.3,-0.3)`); await sleep(60);
  check('a quick poke jiggles', await ev('Math.abs(SQ.wob)>0.005'), await ev('SQ.wob'));
  check('a quick poke is not counted as a squish', (await ev('P().stats.squish'))===sq0+1);
  await sleep(800);
  await ev(`sq('pointerdown',21,-0.6,0);sq('pointerdown',22,0.6,0)`); await sleep(700);
  check('two fingers make two dents', await ev('SQ.touches.size===2'));
  check('squeezing both sides makes it narrower and taller', await ev('SQ.geo.sx<0.92&&SQ.geo.sy>1.05'), await ev('JSON.stringify(SQ.geo)'));
  await shot('62-squish-two-fingers');
  await ev(`sq('pointerup',21,-0.6,0)`); await sleep(50); await ev(`sq('pointerup',22,0.6,0)`); await sleep(100);
  check('a two-finger squeeze counts once', (await ev('P().stats.squish'))===sq0+2);
  await sleep(5500);
  await ev(`sq('pointerdown',23,0,-0.6)`); await sleep(700);
  check('pressing the top makes it flatter and wider', await ev('SQ.geo.sx>1.05&&SQ.geo.sy<0.9'), await ev('JSON.stringify(SQ.geo)'));
  await shot('62b-squish-top'); await ev(`sq('pointerup',23,0,-0.6)`); await sleep(100);
  await ev(`sqc.dispatchEvent(new PointerEvent('pointerdown',{pointerId:31,bubbles:true,clientX:sqc.getBoundingClientRect().left+4,clientY:sqc.getBoundingClientRect().top+4}))`);
  check('pressing outside the toy does nothing', await ev('SQ.touches.size===0'));
  await ev(`sqc.dispatchEvent(new PointerEvent('pointerup',{pointerId:31,bubbles:true}))`);
  for(const k of await ev('Object.keys(SQUISHIES)')){
    await ev(`P().fid.squish='${k}';sq('pointerdown',40,0.4,0.15)`); await sleep(450);
    await shot('63-squish-'+k); await ev(`sq('pointerup',40,0.4,0.15)`); await sleep(50);
  }
  check('every squishy design draws with dents', await ev("cur==='fidget'"));
  await ev(`P().fid.squish='mochi';show('room')`);

  console.log('Little-sister polish: room color + badge, Easy mode, grown-up PIN');
  const mbtn=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
  const title=()=>ev(`document.querySelector('#modal').classList.contains('hidden')?'':document.querySelector('#modalTitle').textContent`);
  const pinType=async s=>{for(const k of s)await ev(`document.querySelector('#pinPad [data-k="${k}"]').click()`);await sleep(300);};
  const prices=sel=>ev(`[...document.querySelectorAll('${sel}')].map(t=>{const p=t.querySelector('.tp');return p?Number(p.textContent.replace(/\\D/g,'')):0;})`);
  const sorted=a=>a.every((v,i)=>!i||a[i-1]<=v);
  check('every room has a color and a badge', await ev(`DB.profiles.every(p=>ROOM_COLORS[p.color]&&ROOM_BADGES.includes(p.badge)&&p.easy===false)`));
  await ev(`settingsModal()`); await shot('90-settings-easy-pin');
  await ev(`document.querySelector('#sBand').click();document.querySelector('#stBand [data-band=easy]').click();${mbtn('Save')}.click()`); await sleep(150);
  check('Settings → Level → 🐣 Easy turns Easy mode on', await ev(`P().easy===true&&document.body.classList.contains('easy')`));
  check('Settings button says Easy', (await ev(`document.querySelector('#sBand').textContent`)).includes('Level: Easy'));
  check('room labels show in Easy mode', await ev(`(()=>{const L=[...document.querySelectorAll('#roomSvg .sign, svg .sign')];return L.length>=5&&L.every(g=>getComputedStyle(g).display!=='none');})()`));
  await ev(`closeModal()`); await shot('91-easy-room');
  await ev(`show('fidget');setFidTab('popit')`); await sleep(200);
  check('Easy mode hides the tips', await ev(`getComputedStyle(document.querySelector('#fid-popit .fid-tip')).display==='none'`));
  const btnH=await ev(`document.querySelector('#scr-fidget [data-back]').getBoundingClientRect().height`);
  check('Easy mode buttons are big (52+ px)', btnH>=52, btnH);
  await ev(`P().coins=5;show('closet');document.querySelector('[data-cat=top]').click()`); await sleep(200);
  const cp=await prices('#closetGrid .tile');
  check('Easy closet: owned first, then cheapest first', sorted(cp), cp);
  check('Easy closet: too-dear items are dimmed with a lock', await ev(`[...document.querySelectorAll('#closetGrid .tile.poor')].length>0&&[...document.querySelectorAll('#closetGrid .tile.poor .tp')].every(t=>t.textContent.includes('🔒'))`));
  await shot('92-easy-closet');
  await ev(`document.querySelector('#closetGrid .tile.poor').click()`); await sleep(100);
  check('tapping a too-dear item says how many more coins', (await ev(`document.querySelector('#toast').textContent`)).includes('Need') && !(await title()));
  await ev(`P().coins=100;renderCloset();document.querySelector('#closetGrid .tile.locked').click()`); await sleep(100);
  check('Easy buy box: short, with ✔ Yes / ✖ No', await ev(`!!${mbtn('✔ Yes')}&&!!${mbtn('✖ No')}`));
  await shot('93-easy-buy'); await ev(`${mbtn('✖ No')}.click()`);
  check('saying No buys nothing', (await ev('P().coins'))===100);
  await ev(`show('room');enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  const dp=await prices('#decoGrid .tile'); check('Easy decorate shop is cheapest first', sorted(dp), dp);
  await ev(`document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  const wp=await prices('#decoGrid .tile'); check('Easy walls: owned first, then cheapest', sorted(wp), wp);
  await shot('94-easy-decorate'); await ev(`exitDecorate()`);
  await ev(`show('cards');setCardView('make');CARD.tab='stage';renderMaker()`); await sleep(200);
  const sp=await prices('#cardGrid .tile'); check('Easy photocard stages: cheapest first', sorted(sp), sp);
  await ev(`P().soccer.level='hard';P().stage.level='hard';show('soccer')`); await sleep(200);
  check('Easy mode opens Soccer on Easy', await ev(`P().soccer.level==='easy'`));
  await ev(`show('stage')`); await sleep(200);
  check('Easy mode opens the Stage on Easy', await ev(`P().stage.level==='easy'&&getComputedStyle(document.querySelector('.stg-late')).display==='none'`));
  await shot('95-easy-stage');
  await ev(`show('profiles')`); await sleep(200);
  check('no Easy mode on the profile screen; card shows 🐣', await ev(`!document.body.classList.contains('easy')&&document.querySelector('.pcard').textContent.includes('🐣')`));
  await ev(`document.querySelector('.pcard').click()`); await sleep(300); await ev(`closeModal()`);
  check('opening the room turns Easy mode back on', await ev(`document.body.classList.contains('easy')`));
  await ev(`settingsModal();document.querySelector('#sBand').click();document.querySelector('#stBand [data-band=normal]').click();${mbtn('Save')}.click();closeModal()`);
  check('Easy mode off again', await ev(`!P().easy&&!document.body.classList.contains('easy')`));
  check('room labels hidden when Easy mode is off', await ev(`(()=>{const L=[...document.querySelectorAll('svg .sign')];return L.length>=5&&L.every(g=>getComputedStyle(g).display==='none');})()`));
  await ev(`show('closet')`); await sleep(150);
  check('normal closet keeps its usual order', JSON.stringify(await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id)`))===JSON.stringify(await ev(`CLOSET.top.items.map(i=>i.id)`)));

  console.log('Grown-up PIN');
  await ev(`show('room');settingsModal();document.querySelector('#sPin').click()`); await sleep(100);
  check('PIN pad opens', (await title()).includes('Pick'));
  await shot('96-pin-pad');
  await pinType('1234'); check('asks to type it again', (await title()).includes('again'));
  await pinType('9999'); check('a mismatch starts over', (await title()).includes('Pick') && (await ev('DB.settings.pin'))==='');
  await pinType('1234'); await pinType('1234');
  check('PIN is set', (await ev('DB.settings.pin'))==='1234' && (await title()).includes('Settings'));
  check('Settings shows PIN: ON', (await ev(`document.querySelector('#sPin').textContent`)).includes('ON'));
  await ev(`closeModal();show('profiles')`); await sleep(200);
  await ev(`document.querySelector('.pcard [data-act=del]').click()`); await sleep(100);
  check('delete asks for the PIN', (await title()).includes('PIN'));
  await pinType('0000');
  check('a wrong PIN does nothing', (await title()).includes('PIN') && (await ev(`document.querySelectorAll('#pinDots .on').length`))===0 && (await ev('DB.profiles.length'))===1);
  await pinType('1234'); check('the right PIN opens the delete box', (await title()).includes('Delete'));
  await ev(`${mbtn('Keep it')}.click()`); check('room kept', (await ev('DB.profiles.length'))===1);
  await ev(`document.querySelector('#newProfBtn').click()`); await sleep(100);
  check('making a room asks for the PIN', (await title()).includes('PIN'));
  await ev(`closeModal();document.querySelector('.pcard [data-act=edit]').click()`); await sleep(100);
  check('changing a room asks for the PIN', (await title()).includes('PIN'));
  await pinType('1234'); check('...then opens Change Room', (await title()).includes('Change Room'));
  await ev(`document.querySelector('#npCol [data-col=mint]').click();document.querySelector('#npBadge [data-badge="⚽"]').click()`);
  await shot('97-change-room');
  await ev(`${mbtn('Save')}.click()`); await sleep(150);
  check('new color and badge saved', await ev(`DB.profiles[0].color==='mint'&&DB.profiles[0].badge==='⚽'`));
  check('profile card shows the badge', (await ev(`document.querySelector('.pcard .pbadge').textContent`))==='⚽');
  await shot('98-profiles-badge');
  await ev(`document.querySelector('.pcard').click()`); await sleep(300); await ev(`closeModal();backupModal()`); await sleep(400);
  await ev(`${mbtn('Restore')}.click()`); await sleep(100);
  check('restore asks for the PIN', (await title()).includes('PIN'));
  await ev(`closeModal()`);
  const pinCode=await ev(`JSON.stringify(Object.assign({},DB,{settings:Object.assign({},DB.settings,{pin:'9999'})}))`);
  await ev(`doRestore(${JSON.stringify(pinCode)})`); await sleep(400);
  check('restoring keeps this device\'s PIN', (await ev('DB.settings.pin'))==='1234');
  const v17Code=await ev(`JSON.stringify(Object.assign({},DB,{version:5,settings:{sound:true,music:false,backupArt:true,stageOffset:0},profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));['easy','color','badge'].forEach(k=>delete q[k]);return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v17Code)})`); await sleep(400);
  check('v1.7 backup restores with a color, a badge and Easy mode off', await ev(`DB.version===DB_VERSION&&ROOM_COLORS[DB.profiles[0].color]&&DB.profiles[0].badge==='🐰'&&DB.profiles[0].easy===false&&DB.settings.pin==='1234'`));
  await ev(`window._ok=0;askPin(()=>window._ok=1)`); await ev(`${mbtn('Forgot')}.click()`); await sleep(100);
  check('Forgot PIN asks a grown-up sum', (await title()).includes('Grown-up'));
  await shot('99-forgot-pin');
  const [fa,fb]=(await ev(`document.querySelector('#modalBody b').textContent`)).split('×').map(s=>Number(s.trim()));
  await ev(`document.querySelector('#fpAns').value='7';${mbtn('Remove')}.click()`); await sleep(100);
  check('a wrong answer keeps the PIN', (await ev('DB.settings.pin'))==='1234');
  await ev(`document.querySelector('#fpAns').value='${fa*fb}';${mbtn('Remove')}.click()`); await sleep(100);
  check('the right answer removes the PIN', (await ev('DB.settings.pin'))==='' && !(await title()));
  await ev(`document.querySelector('.pcard').click()`); await sleep(300); await ev(`closeModal();show('room')`);

  console.log('Cozy Loft (second room)');
  await ev(`P().coins=400;save()`);
  check('her room has a ⬆️ tab to the Loft', await ev(`!!document.querySelector('#roomTabs .rt-up[data-go="2"]')`));
  await ev(`document.querySelector('#roomTabs [data-go="2"]').click()`); await sleep(200);
  check('the Loft opens', await ev(`roomNo===2&&document.querySelector('#roomTitle').textContent.includes('Loft')&&!!document.querySelector('#roomSvg [fill="url(#gMoonSky)"]')`));
  check('the Loft has its own free Attic wall', await ev(`P().room2.wall==='attic'&&!!document.querySelector('#gdefs #pBoards')`));
  check('Fuzzy is in the Loft too', await ev(`!!document.querySelector('#mascotG')`));
  await shot('A0-loft');
  check('Back from the Loft goes to her room', await ev(`window.androidBack()&&cur==='room'&&roomNo===1&&!!document.querySelector('#roomTabs [data-go="2"]')`));
  await ev(`goRoom(2);enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  const r1n=await ev('P().room.items.length');
  await ev(`document.querySelector('#decoGrid [data-buy=disco]').click()`); await ev(`${mbtn('Buy')}.click()`); await sleep(150);
  check('buying in the Loft puts it in the Loft', await ev(`P().room2.items.some(i=>i.type==='disco'&&i.placed)`) && (await ev('P().room.items.length'))===r1n);
  await ev(`document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  check('the Loft shows its own wall as picked', await ev(`!!document.querySelector('#decoGrid .tile.on[data-surf=attic]')`));
  await ev(`document.querySelector('#decoGrid [data-surf=peachStripe]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('changing the Loft wall leaves her room alone', await ev(`P().room2.wall==='peachStripe'&&P().room.wall!=='peachStripe'`));
  await shot('A1-loft-decorate');
  // My Stuff is shared: put the plant away in her room, then place it in the Loft
  await ev(`P().room.items.find(i=>i.type==='plant').placed=false;save();renderDecoGrid();document.querySelector('[data-dt=mine]').click()`); await sleep(100);
  check('My Stuff in the Loft shows things put away in her room', await ev(`!!document.querySelector('#decoGrid [data-place=plant]')`));
  await ev(`document.querySelector('#decoGrid [data-place=plant]').click()`); await sleep(100);
  check('placing it moves it into the Loft', await ev(`P().room2.items.some(i=>i.type==='plant'&&i.placed)&&!P().room.items.some(i=>i.type==='plant')`));
  // posters: 4 per room
  await ev(`for(let k=0;k<4;k++)P().room2.items.push({uid:'tp'+k,type:'poster',art:'fake'+k,placed:true,x:200,y:250});P().room.items.push({uid:'tp9',type:'poster',art:'fake9',placed:false,x:0,y:0});save();renderDecoGrid()`);
  await ev(`document.querySelector('#decoGrid [data-place-uid=tp9]').click()`); await sleep(100);
  check('a 5th poster does not fit in the Loft', await ev(`P().room.items.find(i=>i.uid==='tp9').placed===false`) && (await ev(`document.querySelector('#toast').textContent`)).includes('posters'));
  await ev(`exitDecorate();goRoom(1);enterDecorate();document.querySelector('[data-dt=mine]').click()`); await sleep(100);
  await ev(`document.querySelector('#decoGrid [data-place-uid=tp9]').click()`); await sleep(100);
  check('...but it fits in her room', await ev(`P().room.items.find(i=>i.uid==='tp9').placed===true`));
  await ev(`exitDecorate();[P().room,P().room2].forEach(R=>{R.items=R.items.filter(i=>i.type!=='poster'||!String(i.art).startsWith('fake'));});save();renderRoom()`);
  check('the Golden Mic and trophies stay in her room', await ev(`P().room.items.some(i=>i.type==='goldenMic')&&!P().room2.items.some(i=>DECOR[i.type].award)`));

  console.log('Content Pack 1');
  await ev(`show('closet')`);
  const newClothes=[['top','batSweater'],['bottom','galaxySkirt'],['legs','mintFuzz'],['arms','rainbow'],['shoes','slippers'],['acc','flowers'],['acc','heartShades']];
  for(const [c,i] of newClothes){await ev(`document.querySelector('[data-cat=${c}]').click()`);
    check(`closet has ${c}:${i}`, await ev(`!!document.querySelector('#closetGrid [data-id=${i}] svg')`));}
  await ev(`document.querySelector('[data-cat=top]').click();document.querySelector('#closetGrid [data-id=batSweater]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought and wearing the Bat Sweater', await ev(`P().look.top==='batSweater'&&P().owned.includes('top:batSweater')`));
  check('new clothes count on photocard stats (spooky)', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{fur:'white',hair:'tuft',top:'batSweater',bottom:'tutu',legs:'none',arms:'none',shoes:'none',acc:'none'}))[1]`))===2);
  await ev(`P().look=Object.assign({},P().look,{hair:'swoopBlack',hairColor:'candy',bottom:'galaxySkirt',legs:'mintFuzz',arms:'rainbow',shoes:'slippers',acc:'flowers'});renderCloset()`); await sleep(100);
  await shot('A2-pack-outfit');
  await ev(`P().look.acc='heartShades';renderCloset()`); await sleep(80); await shot('A3-pack-shades');
  await ev(`show('room');enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Shop has all 8 new decorations', await ev(`['bookNook','disco','cushions','batGarland','eggChair','cloudShelf','starMirror','checkerRug'].every(k=>document.querySelector('#decoGrid [data-buy='+k+']'))`));
  await shot('A4-pack-shop');
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(100);
  check('new floors in the Shop', await ev(`!!document.querySelector('#decoGrid [data-surf=mintTiles]')&&!!document.querySelector('#decoGrid [data-surf=cloudCarpet]')`));
  await ev(`exitDecorate();goRoom(2);for(const k of ['bookNook','cushions','batGarland','eggChair','cloudShelf','starMirror','checkerRug'])P().room2.items.push(Object.assign({uid:uid(),type:k,placed:true},spot(k)));P().room2.floor='cloudCarpet';save();renderRoom()`); await sleep(200);
  await shot('A5-loft-furnished');
  check('every new decoration draws in the Loft', (await ev(`document.querySelectorAll('#roomSvg .deco').length`))>=9);
  await ev(`goRoom(1)`);

  console.log('Pop-it shapes, Ghosty, Batwing');
  await ev(`show('fidget');setFidTab('popit')`); await sleep(200);
  check('board shapes are listed after the themes', await ev(`!!document.querySelector('#skinRow [data-shape=heart]')&&!!document.querySelector('#skinRow [data-shape=star]')&&!!document.querySelector('#skinRow .skin-sep')`));
  await ev(`document.querySelector('#skinRow [data-shape=heart]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(200);
  check('bought the Heart Board', await ev(`P().fid.popShape==='heart'&&P().owned.includes('popshape:heart')&&document.querySelector('#popBoard').classList.contains('shaped')`));
  const heartN=await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`);
  check('the heart has a sensible number of bubbles', heartN>=16&&heartN<36, heartN);
  await shot('A6-pop-heart');
  const flips0=await ev('P().stats.flips');
  await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').forEach(b=>popAt(b))`); await sleep(1300);
  check('popping every heart bubble flips the board', (await ev('P().stats.flips'))===flips0+1 && (await ev(`document.querySelectorAll('#popBoard .bub.down').length`))===0);
  check('...and the heart shape stays after the flip', (await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`))===heartN);
  await ev(`P().fid.pop='emo';document.querySelector('#skinRow [data-shape=star]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(200);
  const starN=await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`);
  check('the star has a sensible number of bubbles', starN>=12&&starN<36, starN);
  await shot('A7-pop-star');
  await ev(`document.querySelector('#skinRow [data-shape=classic]').click()`); await sleep(100);
  check('back to the square board (36 bubbles)', (await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`))===36);
  await ev(`P().fid.pop='rainbow';P().fid.squish='ghost';setFidTab('squish')`); await sleep(100);
  await ev(`sq('pointerdown',50,0.3,0.1)`); await sleep(500); await shot('A8-squish-ghosty'); await ev(`sq('pointerup',50,0.3,0.1)`);
  check('Ghosty squishy is listed', await ev(`!!document.querySelector('#skinRow [data-skin=ghost]')`));
  await ev(`P().fid.squish='mochi';P().fid.spin='batwing';setFidTab('spin');SP.w=20`); await sleep(400); await shot('A9-spin-batwing');
  check('Batwing spinner is listed', await ev(`!!document.querySelector('#skinRow [data-skin=batwing]')`));
  await ev(`P().fid.spin='galaxy';save();show('room')`);

  console.log('Loft + pack in backups');
  const v19Code=await ev(`JSON.stringify(Object.assign({},DB,{version:6,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.room2;delete q.fid.popShape;return q;})}))`);
  const v110Code=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(v19Code)})`); await sleep(400);
  check('v1.9 backup restores with an empty Loft and the square board', await ev(`DB.version===DB_VERSION&&DB.profiles[0].room2.wall==='attic'&&DB.profiles[0].room2.items.length===0&&DB.profiles[0].fid.popShape==='classic'`));
  await ev(`doRestore(${JSON.stringify(v110Code)})`); await sleep(400);
  check('v1.10 backup keeps the Loft and pop-it shape', await ev(`DB.profiles[0].room2.wall==='peachStripe'&&DB.profiles[0].room2.items.some(i=>i.type==='eggChair')&&DB.profiles[0].owned.includes('popshape:star')`));
  await ev(`document.querySelector('.pcard').click()`); await sleep(300); await ev(`closeModal();show('room')`);

  console.log('Wall shelves');
  // dragDeco(uid,x,y): a real drag (pointer events) of a room item so its bottom-center ends at room point x,y
  await ev(`window.dragDeco=(uid,x,y)=>{const g=roomSvg.querySelector('.deco[data-uid="'+uid+'"]'), it=allItems(P()).find(i=>i.uid===uid), m=roomSvg.getScreenCTM();
    const S=(a,b)=>({clientX:m.a*a+m.e,clientY:m.d*b+m.f,bubbles:true,pointerId:7}), A=S(it.x,it.y-10), B=S(x,y-10);
    g.dispatchEvent(new PointerEvent('pointerdown',A));roomSvg.dispatchEvent(new PointerEvent('pointermove',B));roomSvg.dispatchEvent(new PointerEvent('pointerup',B));}`);
  await ev(`P().coins=500;goRoom(1);enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('both shelves are in the Shop', await ev(`!!document.querySelector('#decoGrid [data-buy=shelfS]')&&!!document.querySelector('#decoGrid [data-buy=shelfL]')`));
  for(const k of ['shelfL','shelfS','lava','lights']){await ev(`document.querySelector('#decoGrid [data-buy=${k}]').click()`);await ev(`${mbtn('Buy')}.click()`);await sleep(120);}
  const uidOf=k=>ev(`P().room.items.filter(i=>i.type==='${k}').pop().uid`);
  const [shL,shS,lava,lights]=[await uidOf('shelfL'),await uidOf('shelfS'),await uidOf('lava'),await uidOf('lights')];
  await ev(`(()=>{const f=u=>P().room.items.find(i=>i.uid===u);Object.assign(f('${shL}'),{x:560,y:300});Object.assign(f('${shS}'),{x:150,y:420});renderRoom();})()`);
  await ev(`dragDeco('${lava}',600,245)`); await sleep(100);
  const lavaAt=()=>ev(`(()=>{const i=P().room.items.find(i=>i.uid==='${lava}');return [Math.round(i.x),Math.round(i.y)];})()`);
  check('a lamp dropped near the shelf snaps onto its top', JSON.stringify(await lavaAt())===JSON.stringify([600,256]), await lavaAt());
  check('the lamp is drawn in front of the shelf', await ev(`(()=>{const k=[...roomSvg.children];return k.indexOf(roomSvg.querySelector('.deco[data-uid="${shL}"]'))<k.indexOf(roomSvg.querySelector('.deco[data-uid="${lava}"]'));})()`));
  await ev(`dragDeco('${shL}',400,330)`); await sleep(100);
  check('moving the shelf takes the lamp along', JSON.stringify(await lavaAt())===JSON.stringify([440,286]), await lavaAt());
  await ev(`dragDeco('${lights}',420,300)`); await sleep(100);
  check('wall things do not snap onto shelves', (await ev(`Math.round(P().room.items.find(i=>i.uid==='${lights}').y)`))===300, await ev(`JSON.stringify(P().room.items.find(i=>i.uid==='${lights}'))`));
  await ev(`dragDeco('${lava}',150,390)`); await sleep(100);
  check('the lamp can move to the little shelf', JSON.stringify(await lavaAt())===JSON.stringify([150,376]), await lavaAt());
  await ev(`dragDeco('${shL}',600,250)`); await sleep(100);
  check('...and then stays put when the long shelf moves', JSON.stringify(await lavaAt())===JSON.stringify([150,376]), await lavaAt());
  await shot('B0-shelves');
  await ev(`dragDeco('${lava}',520,650)`); await sleep(100);
  check('a lamp dropped on the floor stays on the floor', (await ev(`Math.round(P().room.items.find(i=>i.uid==='${lava}').y)`))===650);
  await ev(`exitDecorate()`);

  console.log('Hair styles + colors');
  await ev(`P().coins=500;show('closet');document.querySelector('[data-cat=hair]').click()`); await sleep(150);
  check('hair tab shows 12 styles (8, 3 short ones since v1.20, Idol Buns since v1.35)', (await ev(`document.querySelectorAll('#closetGrid .tile').length`))===12, await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id)`));
  check('and 10 color swatches', await ev(`!document.querySelector('#hairCols').classList.contains('hidden')&&document.querySelectorAll('#hairCols [data-hc]').length===10`));
  check('no old colored swoops in the closet', await ev(`!document.querySelector('#closetGrid [data-id=swoopPurple]')&&!document.querySelector('#closetGrid [data-id=swoopCandy]')`));
  await ev(`document.querySelector('#hairCols [data-hc=pink]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('buying Pink colors the hair', await ev(`P().look.hairColor==='pink'&&P().owned.includes('hairc:pink')&&document.querySelector('#closetMascot').innerHTML.includes('#ff6fae')`));
  await ev(`document.querySelector('#hairCols [data-hc=brown]').click()`); await sleep(100);
  check('Brown is free (no buy box)', await ev(`P().look.hairColor==='brown'&&document.querySelector('#modal').classList.contains('hidden')`));
  await ev(`P().look.hairColor='pink';renderCloset()`);
  for(const id of ['bob','pigtails','waves','spikes','twinTails']){
    await ev(`document.querySelector('#closetGrid [data-id=${id}]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
    check(`bought and wearing ${id}`, await ev(`P().look.hair==='${id}'&&P().owned.includes('hair:${id}')`));
    await shot('B1-hair-'+id);
  }
  await ev(`document.querySelector('#hairCols [data-hc=candy]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('two-tone colors draw a streak', await ev(`document.querySelector('#closetMascot').innerHTML.includes('#ff9fd0')`));
  await shot('B2-hair-twin-candy');
  check('pigtails in pink count as Cute', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{fur:'black',hair:'pigtails',hairColor:'pink',top:'none',bottom:'none',legs:'none',arms:'none',shoes:'none',acc:'none'}))[0]`))===2);
  check('Emo Spikes count as Spooky', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{fur:'white',hair:'spikes',hairColor:'blonde',top:'none',bottom:'none',legs:'none',arms:'none',shoes:'none',acc:'none'}))[1]`))===2);
  let surpriseOk=true; for(let k=0;k<12;k++){const ok=await ev(`document.querySelector('#randomBtn').click(),hcOwned(P(),P().look.hairColor)&&isOwned(P(),'hair',itemOf('hair',P().look.hair))`);if(!ok)surpriseOk=false;}
  check('Surprise me only picks owned styles and colors', surpriseOk);
  check('an old photocard with Purple Swoop still draws purple hair', await ev(`cardSVG(Object.assign({no:1,at:Date.now(),stage:'pastel',frame:'classic',title:'Superstar',name:'Fuzzy'},{look:Object.assign({},DEFAULT_LOOK,{hair:'swoopPurple',hairColor:undefined})})).includes('#7c4ddb')`));
  const hairCode=await ev('JSON.stringify(DB)');
  const v110Hair=await ev(`JSON.stringify(Object.assign({},DB,{version:7,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));q.look.hair='swoopPurple';delete q.look.hairColor;q.owned=q.owned.filter(k=>!k.startsWith('hairc:')).concat(['hair:swoopPink','hair:swoopCandy']);return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v110Hair)})`); await sleep(400);
  check('a v1.10 backup turns Purple Swoop into Emo Swoop + Purple', await ev(`DB.version===DB_VERSION&&DB.profiles[0].look.hair==='swoopBlack'&&DB.profiles[0].look.hairColor==='purple'`));
  check('...and owned Pink Swoop / Cotton Candy become owned colors', await ev(`['hairc:pink','hairc:candy'].every(k=>DB.profiles[0].owned.includes(k))&&DB.profiles[0].owned.includes('hair:swoopPink')`));
  await ev(`doRestore(${JSON.stringify(hairCode)})`); await sleep(400);
  check('a v1.11 backup keeps style and color', await ev(`DB.profiles[0].owned.includes('hair:twinTails')&&HAIR_COLORS[DB.profiles[0].look.hairColor]`));
  await ev(`document.querySelector('.pcard').click()`); await sleep(300); await ev(`closeModal();show('room')`);

  console.log('Code Lab (coding puzzles)');
  // clSolve(level, n) loads a puzzle's own answer and runs it; steps are sped up so the test is quick.
  await ev(`window.clSolve=(l,i)=>{const q=CODE_PUZZLES[l][i];clOpen(l,i);CL.prog=[...q.sol];CL.move=[...(q.move||'')];clProg();clGo();};CODE_STEP=40`);
  await ev(`closeModal();P().easy=false;show('room');goRoom(2)`); await sleep(300);
  check('the Loft computer desk is the Code Lab spot', await ev(`!!document.querySelector('[data-hot=code]')`));
  await ev(`document.querySelector('[data-hot=code] rect').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(300);
  check('the desk opens the Code Lab on Easy with 6 puzzles', await ev(`cur==='code'&&CL.view==='pick'&&P().code.level==='easy'&&document.querySelectorAll('#clList [data-pz]').length===6`));
  await shot('A20-code-list');
  const pzs=await ev(`(()=>{const out=[];for(const l of CODE_LVL_IDS)CODE_PUZZLES[l].forEach(q=>{const g=codeParse(q),all=q.map.join('');
    out.push({id:q.id,l,rect:q.map.every(r=>r.length===q.map[0].length),one:all.split('F').length===2&&all.split('C').length===2,
      fits:q.sol.length<=codeMax(l,q)&&(q.move||'').length<=(q.moveMax||CODE_LEVELS[l].moveMax||0),
      palette:[...q.sol+(q.move||'')].every(t=>CODE_LEVELS[l].blocks.includes(t))&&!(q.move||'').includes('M'),
      win:codeSim(q,[...q.sol],q.move?[...q.move]:null).end==='win',
      extras:(!all.includes('#')||!['easy','medium'].includes(l))&&(!all.includes('*')||['hard','challenge'].includes(l))&&(!all.includes('~')||['if','challenge'].includes(l)),far:Math.abs(g.goal.x-g.start.x)+Math.abs(g.goal.y-g.start.y)>codeMax(l,q)});});return out;})()`);
  check('every puzzle has one Fuzzy and one carrot, is a rectangle, uses only its level\'s blocks; no walls on Easy or Medium, stars only on Hard and Challenge, puddles only on If and Challenge', pzs.every(q=>q.rect&&q.one&&q.palette&&q.extras), pzs);
  check('every puzzle can be solved within its block limit (its answer wins)', pzs.every(q=>q.win&&q.fits), pzs.filter(q=>!q.win||!q.fits));
  check('puzzle ids are all different', new Set(pzs.map(q=>q.id)).size===pzs.length);
  // My Move puzzles must need ✨ and If puzzles must need ❓: try every program without that block (up to the block limit).
  const need=await ev(`(()=>{const out={};for(const [l,tok] of [['move','M'],['if','Q']])CODE_PUZZLES[l].forEach(q=>{
    const pal=[...CODE_LEVELS[l].blocks.replace(tok,'')], max=codeMax(l,q); let found=null;
    const rec=p=>{if(found)return;if(p.length&&codeSim(q,p,null).end==='win'){found=p.join('');return;}if(p.length>=max)return;for(const t of pal){p.push(t);rec(p);p.pop();}};
    rec([]); out[q.id]=found;});return out;})()`);
  check('My Move puzzles need ✨ and If puzzles need ❓ (no answer without them fits)', Object.values(need).every(v=>v===null)&&Object.keys(need).length===12, need);
  check('Medium needs 🔁 (plain arrows would not fit)', pzs.filter(q=>q.l==='medium').every(q=>q.far), pzs.filter(q=>q.l==='medium'));
  const cl0=await ev('P().coins');
  await ev(`document.querySelector('#clList [data-pz="0"]').click()`); await sleep(200);
  check('puzzle 1 opens: board, Fuzzy, arrows only', await ev(`CL.view==='play'&&!!document.querySelector('#clFz svg')&&document.querySelectorAll('#clPal [data-add]').length===4&&!document.querySelector('#clPal [data-add=S]')`));
  await ev(`document.querySelector('#clRun').click()`); await sleep(100);
  check('Run with no blocks asks for some (nothing happens)', await ev(`CL.state==='edit'&&document.querySelector('#clMsg').textContent.length>0`));
  await ev(`document.querySelector('[data-add=L]').click();document.querySelector('#clRun').click()`); await sleep(400);
  check('a bump is a gentle oops: the block glows, no coins', await ev(`CL.state==='oops'&&CL.end==='bump'&&!!document.querySelector('#clProg .clb.oops')&&P().coins===${cl0}`));
  await shot('A21-code-oops');
  await ev(`document.querySelector('#clProg [data-at="0"]').click()`);
  check('tapping a block takes it out; Fuzzy goes back to the start', await ev(`CL.prog.length===0&&CL.state==='edit'&&document.querySelector('#clFz').style.transform==='translate(0px, 100px)'`), await ev(`document.querySelector('#clFz').style.transform`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('#clRun').click()`); await sleep(400);
  check('running out of blocks says "add more"', await ev(`CL.end==='short'&&CL.state==='oops'&&!document.querySelector('#clProg .clb.oops')`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('#clRun').click()`); await sleep(1400);
  check('reaching the carrot solves it: +3 coins', await ev(`P().code.solved.includes('e1')&&P().coins===${cl0}+3+BONUS_COINS`), await ev('P().coins-'+cl0));
  check('result box shows, and the "First Program!" bonus card is given', await ev(`document.querySelector('#modalTitle').textContent.includes('solved')&&P().bonusGot.includes('code1')`));
  await shot('A22-code-solved');
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Next')).click()`); await sleep(200);
  check('Next opens puzzle 2', await ev(`CL.view==='play'&&CL.idx===1&&CL.prog.length===0`));
  await ev(`clSolve('easy',0)`); await sleep(1300); await ev(`closeModal()`);
  check('solving a puzzle again pays nothing', (await ev('P().coins'))===cl0+3+(await ev('BONUS_COINS')));
  for(let i=1;i<6;i++){await ev(`clSolve('easy',${i})`);await sleep(1500);await ev(`closeModal()`);}
  check('every Easy puzzle solved: 3 coins each + 5 level bonus', await ev(`CODE_PUZZLES.easy.every(q=>P().code.solved.includes(q.id))&&P().coins===${cl0}+BONUS_COINS+6*CODE_COINS+CODE_LEVEL_BONUS`), await ev('P().coins-'+cl0));
  await ev(`clPickView()`); await sleep(100);
  check('the list ticks solved puzzles', await ev(`document.querySelectorAll('#clList .clp.done').length===6`));
  await ev(`document.querySelector('#clTabs [data-lvl=medium]').click()`); await sleep(100);
  check('Medium tab is saved and shows its puzzles', await ev(`P().code.level==='medium'&&document.querySelectorAll('#clList .clp.done').length===0`));
  await ev(`document.querySelector('#clList [data-pz="0"]').click()`); await sleep(150);
  check('Medium adds 🔁 ×2 ×3 ×4', await ev(`['2','3','4'].every(t=>document.querySelector('#clPal [data-add="'+t+'"]'))`));
  await ev(`document.querySelector('[data-add="4"]').click();document.querySelector('#clRun').click()`); await sleep(300);
  check('a 🔁 with nothing after it is an oops', await ev(`CL.end==='lonely'&&!!document.querySelector('#clProg .clb.oops')`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('[data-add=R]').click()`);
  check('the block limit (2 here) stops a 3rd block', await ev(`CL.prog.join('')==='4R'&&document.querySelectorAll('#clProg .clslot').length===0`));
  await ev(`document.querySelector('#clRun').click()`); await sleep(500);
  check('🔁 4 ➡️ walks 4 squares and solves it', await ev(`CL.state==='win'&&P().code.solved.includes('m1')`));
  await sleep(900); await shot('A23-code-medium'); await ev(`closeModal()`);
  await ev(`P().code.level='hard';clOpen('hard',0)`); await sleep(150);
  check('Hard adds 🌟 and draws the stars', await ev(`!!document.querySelector('#clPal [data-add=S]')&&document.querySelectorAll('#clBoard .clstar').length===1`));
  await ev(`CL.prog=['R','R','R','R'];clProg();clGo()`); await sleep(500);
  check('the carrot without the star is not a win', await ev(`CL.end==='stars'&&!P().code.solved.includes('h1')`));
  await ev(`CL.prog=['R','S'];clEdited();clGo()`); await sleep(400);
  check('🌟 where there is no star is an oops', await ev(`CL.end==='nostar'&&!!document.querySelector('#clProg .clb.oops')`));
  await ev(`clOpen('hard',3);CL.prog=[...CODE_PUZZLES.hard[3].sol];clProg();clGo()`); await sleep(400); await shot('A24-code-hard-running');
  await sleep(1400);
  check('a Hard maze with 2 stars solves (stars picked up)', await ev(`P().code.solved.includes('h4')&&document.querySelectorAll('#clBoard .clstar.got').length===2`));
  await shot('A25-code-hard-solved'); await ev(`closeModal()`);
  await ev(`CODE_STEP=400;clSolve('hard',5)`); await sleep(200); await ev(`show('room')`); await sleep(900);
  check('leaving during a run stops it (nothing paid)', await ev(`CL.state!=='run'&&!P().code.solved.includes('h6')`));
  await ev(`CODE_STEP=40;show('code')`); await sleep(600); await ev(`closeModal()`); // a 🤖 prize box (v1.77) may pop up first
  await ev(`clOpen('hard',0)`); await sleep(100);
  check('Back from a puzzle goes to the list, then the Loft', await ev(`window.androidBack()&&cur==='code'&&CL.view==='pick'&&window.androidBack()&&cur==='room'&&roomNo===2`));
  await ev(`P().easy=true;P().code.level='hard';show('code')`); await sleep(200);
  check('Easy mode opens the Code Lab on Easy', await ev(`P().code.level==='easy'&&document.querySelector('#clTabs .tab.on').dataset.lvl==='easy'`));
  await ev(`clOpen('easy',1)`); await sleep(100); await shot('A26-code-easy-mode');
  check('Easy mode: big blocks (64 px+), no tip text', await ev(`document.querySelector('#clPal .clb').getBoundingClientRect().width>=64&&getComputedStyle(document.querySelector('#clMsg')).display==='none'`));
  await ev(`P().easy=false;show('room')`);

  console.log('Code Lab in backups');
  const v112Code=await ev(`JSON.stringify(Object.assign({},DB,{version:8,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.code;return q;})}))`);
  const clCode=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(v112Code)})`); await sleep(400);
  check('a v1.12 backup (no Code Lab) restores with nothing solved', await ev(`DB.version===DB_VERSION&&DB.profiles[0].code.level==='easy'&&DB.profiles[0].code.solved.length===0`));
  await ev(`doRestore(${JSON.stringify(clCode)})`); await sleep(400);
  check('a v1.13 backup keeps solved puzzles', await ev(`DB.profiles[0].code.solved.includes('h4')&&DB.profiles[0].code.solved.length===8`));
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal();show('room')`);

  console.log('Code Lab: My Move and If levels (v1.14)');
  await ev(`P().easy=false;P().code.level='easy';show('code')`); await sleep(200);
  check('level tabs start Easy, Medium, Hard, My Move, If', await ev(`[...document.querySelectorAll('#clTabs [data-lvl]')].map(b=>b.dataset.lvl).join().startsWith('easy,medium,hard,move,if')`));
  await ev(`document.querySelector('#clTabs [data-lvl=move]').click()`); await sleep(150);
  check('My Move tab is saved and shows 6 puzzles', await ev(`P().code.level==='move'&&document.querySelectorAll('#clList [data-pz]').length===6`));
  const mv0=await ev('P().coins');
  await ev(`document.querySelector('#clList [data-pz="0"]').click()`); await sleep(150);
  check('My Move puzzle: the ✨ row shows and is picked first; ✨ in the palette', await ev(`!document.querySelector('#clMove').classList.contains('hidden')&&document.querySelector('#clMove').classList.contains('on')&&!!document.querySelector('#clPal [data-add=M]')&&document.querySelectorAll('#clMove .clslot').length===4`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('[data-add=U]').click()`);
  check('arrows go into ✨ My Move', await ev(`CL.move.join('')==='RU'&&CL.prog.length===0&&document.querySelectorAll('#clMove .clb').length===2`));
  await ev(`document.querySelector('#clRun').click()`); await sleep(100);
  check('Run with an empty program asks for blocks', await ev(`CL.state==='edit'&&document.querySelector('#clMsg').textContent.length>0`));
  await ev(`document.querySelector('[data-add="3"]').click()`);
  check('🔁 also goes in the ✨ row while it is picked', await ev(`CL.move.join('')==='RU3'`));
  await ev(`document.querySelector('#clUndo').click()`);
  check('↩️ takes the last block off the picked row', await ev(`CL.move.join('')==='RU'`));
  await ev(`document.querySelector('[data-add=M]').click()`);
  check('tapping ✨ puts it in the program and picks the program row', await ev(`CL.prog.join('')==='M'&&CL.row==='main'&&document.querySelector('#clProg').classList.contains('on')`));
  await ev(`document.querySelector('#clMove').click();document.querySelector('#clPal [data-add=M]').click()`);
  check('✨ never goes inside My Move', await ev(`CL.move.join('')==='RU'&&CL.prog.join('')==='MM'`));
  await ev(`document.querySelector('#clProg [data-at="1"]').click()`);
  check('tapping a block in the program takes it out', await ev(`CL.prog.join('')==='M'`));
  await ev(`document.querySelector('#clProg').click();document.querySelector('#clProg [data-at="0"]').click();document.querySelector('[data-add="3"]').click();document.querySelector('[data-add=M]').click()`);
  check('the program is now 🔁3 ✨', await ev(`CL.prog.join('')==='3M'&&CL.move.join('')==='RU'`));
  await ev(`CODE_STEP=300;document.querySelector('#clRun').click()`); await sleep(500);
  check('while it runs, ✨ and the My Move block it is doing both light up', await ev(`CL.state==='run'&&!!document.querySelector('#clProg .clb.fn.lit')&&document.querySelectorAll('#clMove .clb.lit').length===1`));
  await shot('A30-code-mymove-running');
  await sleep(2600); await ev(`CODE_STEP=40`);
  check('🔁 3 ✨ (✨ = ➡️ ⬆️) climbs the stairs and solves it: +3 coins', await ev(`P().code.solved.includes('f1')&&P().coins===${mv0}+3`), await ev('P().coins-'+mv0));
  await sleep(600); await shot('A31-code-mymove-solved'); await ev(`closeModal()`);
  await ev(`clOpen('move',1);document.querySelector('#clProg').click();document.querySelector('[data-add=M]').click();document.querySelector('#clRun').click()`); await sleep(300);
  check('✨ with an empty My Move is an oops (✨ glows)', await ev(`CL.end==='nomove'&&!!document.querySelector('#clProg .clb.fn.oops')`));
  await ev(`CL.move=['U'];CL.prog=['M'];clEdited();clGo()`); await sleep(400);
  check('a bump inside My Move makes that My Move block glow', await ev(`CL.end==='bump'&&!!document.querySelector('#clMove .clb.oops')`));
  await ev(`document.querySelector('#clClear').click()`);
  check('🗑️ clears both rows and picks the ✨ row again', await ev(`!CL.prog.length&&!CL.move.length&&CL.row==='move'`));
  for(let i=1;i<6;i++){await ev(`clSolve('move',${i})`);await sleep(1600);await ev(`closeModal()`);}
  check('every My Move puzzle solved: 3 coins each + 5 level bonus', await ev(`CODE_PUZZLES.move.every(q=>P().code.solved.includes(q.id))&&P().coins===${mv0}+6*CODE_COINS+CODE_LEVEL_BONUS`), await ev('P().coins-'+mv0));
  await ev(`clPickView();document.querySelector('#clTabs [data-lvl=if]').click()`); await sleep(150);
  check('If tab shows 6 puzzles with puddles in the little pictures', await ev(`P().code.level==='if'&&document.querySelectorAll('#clList [data-pz]').length===6&&!!document.querySelector('#clList rect[fill="#5fb4ff"]')`));
  const if0=await ev('P().coins');
  await ev(`document.querySelector('#clList [data-pz="0"]').click()`); await sleep(150);
  check('If puzzle: ❓ in the palette, a puddle on the board, no ✨ row', await ev(`!!document.querySelector('#clPal [data-add=Q]')&&!document.querySelector('#clPal [data-add=M]')&&document.querySelector('#clMove').classList.contains('hidden')&&!!document.querySelector('#clBoard path[fill="#5fb4ff"]')`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('#clRun').click()`); await sleep(300);
  check('walking into a puddle is a gentle splash oops (no coins)', await ev(`CL.end==='splash'&&CL.state==='oops'&&!!document.querySelector('#clProg .clb.oops')&&P().coins===${if0}`));
  await shot('A32-code-if-splash');
  await ev(`document.querySelector('#clClear').click();document.querySelector('[data-add=Q]').click();document.querySelector('#clRun').click()`); await sleep(300);
  check('❓ with no arrow after it is an oops', await ev(`CL.end==='noarrow'&&!!document.querySelector('#clProg .clb.cond.oops')`));
  await ev(`document.querySelector('[data-add=R]').click();document.querySelector('#clRun').click()`); await sleep(700);
  check('❓ ➡️ hops over the puddle (2 squares) and solves it', await ev(`CL.ev[0].k==='hop'&&CL.ev[0].x===2&&P().code.solved.includes('i1')`));
  await sleep(500); await shot('A33-code-if-solved'); await ev(`closeModal()`);
  check('❓ ➡️ just walks when no puddle is next (🔁 3 ❓ ➡️: hop, step, step)', await ev(`codeSim(CODE_PUZZLES.if[1],[...'3QR']).ev.map(e=>e.k).join()==='hop,move,move'`));
  check('a hop that would land in a toy block is a bump', await ev(`codeSim({map:['F~#C']},['Q','R']).end==='bump'`));
  for(let i=1;i<6;i++){await ev(`clSolve('if',${i})`);await sleep(1600);await ev(`closeModal()`);}
  check('every If puzzle solved: 3 coins each + 5 level bonus', await ev(`CODE_PUZZLES.if.every(q=>P().code.solved.includes(q.id))&&P().coins===${if0}+6*CODE_COINS+CODE_LEVEL_BONUS`), await ev('P().coins-'+if0));
  await ev(`clOpen('if',4)`); await sleep(200); await shot('A34-code-if-board');
  const lvCode=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(lvCode)})`); await sleep(400);
  check('a v1.14 backup keeps the If level and the new solved puzzles', await ev(`DB.profiles[0].code.level==='if'&&DB.profiles[0].code.solved.includes('f6')&&DB.profiles[0].code.solved.includes('i6')`));
  const oddCode=await ev(`JSON.stringify(Object.assign({},DB,{profiles:DB.profiles.map(p=>Object.assign({},p,{code:{level:'later',solved:['e1']}}))}))`);
  await ev(`doRestore(${JSON.stringify(oddCode)})`); await sleep(400);
  check('an unknown Code Lab level in a backup falls back to Easy', await ev(`DB.profiles[0].code.level==='easy'`));
  await ev(`doRestore(${JSON.stringify(lvCode)})`); await sleep(400);
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal();show('room')`);

  console.log('Code Lab: Challenge level (v1.15)');
  // Every Challenge puzzle must need ✨, and the ones with puddles must need ❓: search every program (and My Move row) without it.
  const chNeed=await ev(`(()=>{
    const strs=(pal,n)=>{const o=[];const r=p=>{if(p.length)o.push(p.slice());if(p.length>=n)return;for(const t of pal){p.push(t);r(p);p.pop();}};r([]);return o;};
    const search=(q,pal,max,mm)=>{const moves=pal.includes('M')?strs(pal.filter(t=>t!=='M'),mm):[];
      for(const p of strs(pal,max)){if(!p.includes('M')){if(codeSim(q,p,null).end==='win')return p.join('');continue;}
        for(const m of moves)if(codeSim(q,p,m).end==='win')return p.join('')+' / '+m.join('');}return null;};
    const L=CODE_LEVELS.challenge, out={};
    CODE_PUZZLES.challenge.forEach(q=>{const max=codeMax('challenge',q), mm=q.moveMax||L.moveMax;
      out[q.id+' without ✨']=search(q,[...L.blocks.replace('M','')],max,mm);
      if(q.map.join('').includes('~')) out[q.id+' without ❓']=search(q,[...L.blocks.replace('Q','')],max,mm);});
    return out;})()`);
  check('every Challenge puzzle needs ✨ (and ❓ when it has puddles): no answer without them fits', Object.values(chNeed).every(v=>v===null)&&Object.keys(chNeed).length>=14, chNeed);
  check('Challenge puzzles mix ideas: every answer puts 🌟 or ❓ inside ✨ My Move, except one pattern puzzle', await ev(`CODE_PUZZLES.challenge.filter(q=>/[SQ]/.test(q.move)).length>=7`));
  check('c4 has a second answer: ✨, 🔁2 ➡️, 🔁2 ✨ (My Move = ⬆️ ➡️) also wins', await ev(`codeSim(CODE_PUZZLES.challenge[3],[...'M2R2M'],[...'UR']).end==='win'`));
  await ev(`P().easy=false;P().code.level='if';show('code')`); await sleep(200);
  check('6 level tabs, the last is 🧠 Challenge', await ev(`[...document.querySelectorAll('#clTabs [data-lvl]')].map(b=>b.dataset.lvl).join()==='easy,medium,hard,move,if,challenge'`));
  await ev(`document.querySelector('#clTabs [data-lvl=challenge]').click()`); await sleep(150);
  check('Challenge tab is saved and shows all 14 puzzles (8 + 6 since v1.37)', await ev(`P().code.level==='challenge'&&CODE_PUZZLES.challenge.length===14&&document.querySelectorAll('#clList [data-pz]').length===14`));
  await shot('A40-code-challenge-list');
  const ch0=await ev('P().coins');
  await ev(`document.querySelector('#clList [data-pz="0"]').click()`); await sleep(150);
  check('Challenge puzzle: every block in the palette (arrows, 🔁, 🌟, ✨, ❓) and the ✨ row', await ev(`[...'ULRD234SMQ'].every(t=>document.querySelector('#clPal [data-add="'+t+'"]'))&&!document.querySelector('#clMove').classList.contains('hidden')`));
  await ev(`['R','U','S'].forEach(t=>document.querySelector('[data-add='+t+']').click());document.querySelector('#clProg').click();document.querySelector('[data-add="3"]').click();document.querySelector('[data-add=M]').click()`);
  check('built by tapping: My Move = ➡️ ⬆️ 🌟, program = 🔁3 ✨', await ev(`CL.move.join('')==='RUS'&&CL.prog.join('')==='3M'`));
  await ev(`document.querySelector('#clRun').click()`); await sleep(1300);
  check('🌟 inside My Move picks up both stars and solves it: +5 coins', await ev(`P().code.solved.includes('c1')&&document.querySelectorAll('#clBoard .clstar.got').length===2&&P().coins===${ch0}+5`), await ev('P().coins-'+ch0));
  await ev(`closeModal()`);
  for(let i=1;i<14;i++){await ev(`clSolve('challenge',${i})`);await sleep(i===7||i===13?2600:2000);if(i===7)await shot('A41-code-challenge-final');if(i===13)await shot('A41b-code-challenge-c14');await ev(`closeModal()`);}
  check('every Challenge puzzle solved: 5 coins each + 10 level bonus', await ev(`CODE_PUZZLES.challenge.every(q=>P().code.solved.includes(q.id))&&P().coins===${ch0}+14*5+10`), await ev('P().coins-'+ch0));
  check('the other levels still pay 3 a puzzle and 5 a level', await ev(`codeCoins('easy')===3&&codeBonus('if')===5&&codeCoins('challenge')===5&&codeBonus('challenge')===10`));
  await ev(`clOpen('challenge',7);CL.move=[...'QRQUS'];CL.prog=['4','M'];clProg()`); await sleep(200); await shot('A42-code-challenge-board');
  const chCode=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(chCode)})`); await sleep(400);
  check('a v1.15 backup keeps the Challenge level and its solved puzzles', await ev(`DB.profiles[0].code.level==='challenge'&&DB.profiles[0].code.solved.includes('c8')`));
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal();show('room')`);

  console.log('New fidgets (v1.16): slime, clicker cube, marble maze');
  await ev(`closeModal();show('fidget');setFidTab('slime')`); await sleep(400);
  check('the Fidget Shelf has 6 tabs', await ev(`document.querySelectorAll('#fidTabs .tab').length===6`));
  // sl(type,id,x,y) touches the slime at x,y in units of its size, from its resting middle
  await ev(`window.sl=(t,id,x,y)=>{const r=slc.getBoundingClientRect(),g=SL.geo;slc.dispatchEvent(new PointerEvent(t,{pointerId:id,bubbles:true,clientX:r.left+g.cx+x*g.R,clientY:r.top+g.cy+y*g.R}));}`);
  const fzslPull=async(id,x0,x1)=>{await ev(`sl('pointerdown',${id},${x0},0)`);for(let k=1;k<=6;k++){await ev(`sl('pointermove',${id},${x0+(x1-x0)*k/6},0)`);await sleep(30);}};
  const slSt0=await ev('P().stats.stretches'), fzsc0=await ev('P().coins');
  check('a new fidget starts with no stretches', slSt0===0, slSt0);
  await fzslPull(51,0.5,2.2); await sleep(500);
  check('pulling stretches the slime out after the finger', await ev(`Math.max(...SL.pts.map(q=>q.x))>1.8`), await ev(`Math.max(...SL.pts.map(q=>q.x))`));
  check('...and the rest of it gets thinner', await ev(`SL.pts[Math.round(SL.N*3/4)].y>-0.58`), await ev(`SL.pts[Math.round(SL.N*3/4)].y`));
  await shot('B1-slime-stretch');
  await ev(`sl('pointerup',51,2.2,0)`); await sleep(100);
  check('letting go counts one stretch', (await ev('P().stats.stretches'))===1);
  await sleep(1600);
  check('it snaps back to a round blob', await ev(`Math.max(...SL.pts.map(q=>q.x))<1.15`), await ev(`Math.max(...SL.pts.map(q=>q.x))`));
  await ev(`sl('pointerdown',52,-0.2,-0.2)`); await sleep(40); await ev(`sl('pointerup',52,-0.2,-0.2)`); await sleep(80);
  check('a quick poke leaves a dimple', await ev('SL.dimples.length===1'));
  check('a poke is not a stretch', (await ev('P().stats.stretches'))===1);
  await shot('B2-slime-poke');
  await sleep(1600); check('the dimple fills back in', await ev('SL.dimples.length===0'));
  await ev(`sl('pointerdown',53,-0.5,0);sl('pointerdown',54,0.5,0)`);
  for(let k=1;k<=6;k++){await ev(`sl('pointermove',53,${-0.5-k*0.25},0);sl('pointermove',54,${0.5+k*0.25},0)`);await sleep(30);}
  await sleep(400); await shot('B3-slime-two-fingers');
  check('two fingers stretch both sides', await ev(`Math.max(...SL.pts.map(q=>q.x))>1.5&&Math.min(...SL.pts.map(q=>q.x))<-1.5`));
  await ev(`sl('pointerup',53,-2,0)`); await sleep(40); await ev(`sl('pointerup',54,2,0)`); await sleep(100);
  check('a two-finger stretch counts once', (await ev('P().stats.stretches'))===2);
  for(let i=0;i<3;i++){await fzslPull(55,0.3,1.4);await ev(`sl('pointerup',55,1.4,0)`);await sleep(80);}
  check('5 stretches pay 1 coin', (await ev('P().stats.stretches'))===5&&(await ev('P().coins'))===fzsc0+1, [await ev('P().stats.stretches'),await ev('P().coins')-fzsc0]);
  await ev(`slc.dispatchEvent(new PointerEvent('pointerdown',{pointerId:56,bubbles:true,clientX:slc.getBoundingClientRect().left+4,clientY:slc.getBoundingClientRect().top+4}))`);
  check('touching outside the slime does nothing', await ev('SL.touches.size===0'));
  for(const k of await ev('Object.keys(SLIMES)')){await ev(`P().fid.slime='${k}'`);await fzslPull(57,0.4,1.6);await sleep(300);await shot('B4-slime-'+k);await ev(`sl('pointerup',57,1.6,0)`);await sleep(60);}
  check('every slime design draws', await ev(`cur==='fidget'&&fidTab==='slime'`));
  await ev(`P().fid.slime='grape'`);

  await ev(`setFidTab('cube')`); await sleep(300); await shot('B5-cube');
  const fzcb=sel=>`document.querySelector('#cube ${sel}')`;
  await ev(`window.cbp=(el,t,x,y,id)=>{const r=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(t,{pointerId:id||61,bubbles:true,clientX:r.left+r.width/2+(x||0),clientY:r.top+r.height/2+(y||0)}));}`);
  check('clicker cube: buttons are big enough to tap', await ev(`[...document.querySelectorAll('#cube .cb-btn')].every(b=>b.getBoundingClientRect().width>=48)`), await ev(`${fzcb('.cb-btn')}.getBoundingClientRect().width`));
  check('the cube fits in the shelf', await ev(`(()=>{const c=document.querySelector('#cube').getBoundingClientRect(),s=document.querySelector('.fid-stage').getBoundingClientRect();return c.top>=s.top&&c.bottom<=s.bottom&&c.left>=s.left&&c.right<=s.right;})()`));
  const fzk0=await ev('P().stats.clicks'), fzkc0=await ev('P().coins');
  await ev(`cbp(${fzcb('.cb-btn')},'pointerdown')`);
  check('a button goes down when pressed', await ev(`${fzcb('.cb-btn')}.classList.contains('down')`));
  await ev(`cbp(${fzcb('.cb-btn')},'pointerup')`);
  check('...and comes back up: 1 click', await ev(`!${fzcb('.cb-btn')}.classList.contains('down')&&P().stats.clicks===${fzk0}+1`));
  await ev(`cbp(${fzcb('.cb-sw')},'pointerdown');cbp(${fzcb('.cb-sw')},'pointerup')`);
  check('the switch flips on (1 click)', await ev(`${fzcb('.cb-sw')}.classList.contains('on')&&P().stats.clicks===${fzk0}+2`));
  await ev(`cbp(${fzcb('.cb-sw')},'pointerdown');cbp(${fzcb('.cb-sw')},'pointerup')`);
  check('...and off again', await ev(`!${fzcb('.cb-sw')}.classList.contains('on')&&P().stats.clicks===${fzk0}+3`));
  await ev(`{const j=${fzcb('.cb-joy')};cbp(j,'pointerdown');cbp(j,'pointermove',60,0);}`); await sleep(50);
  check('pushing the joystick moves the knob and clicks', await ev(`${fzcb('.cb-joy i')}.style.transform.includes('translate')&&P().stats.clicks===${fzk0}+4`));
  await ev(`{const j=${fzcb('.cb-joy')};cbp(j,'pointermove',0,-60);cbp(j,'pointerup',0,-60)}`);
  check('a new direction clicks again, and letting go springs back', await ev(`${fzcb('.cb-joy i')}.style.transform===''&&P().stats.clicks===${fzk0}+5`));
  await ev(`(()=>{const b=${fzcb('.cb-ball')};cbp(b,'pointerdown',40,0);for(let i=1;i<=24;i++){const a=i/24*Math.PI*2;cbp(b,'pointermove',Math.cos(a)*40,Math.sin(a)*40);}cbp(b,'pointerup',40,0);})()`);
  check('one turn of the ball: 12 ticks = 3 clicks', (await ev('P().stats.clicks'))===fzk0+8, await ev(`P().stats.clicks-${fzk0}`));
  await ev(`(()=>{const r=${fzcb('.cb-roll')};cbp(r,'pointerdown');for(let i=1;i<=16;i++)cbp(r,'pointermove',0,i*parseFloat(cubeEl.style.fontSize));cbp(r,'pointerup',0,0);})()`);
  check('rolling the roller ticks (16 ticks = 4 clicks)', (await ev('P().stats.clicks'))===fzk0+12, await ev(`P().stats.clicks-${fzk0}`));
  await ev(`(()=>{const b=document.querySelectorAll('#cube .cb-btn')[1];for(let i=0;i<13;i++){cbp(b,'pointerdown');cbp(b,'pointerup');}})()`);
  check('25 clicks pay 1 coin', (await ev('P().stats.clicks'))===fzk0+25&&(await ev('P().coins'))===fzkc0+1, [await ev(`P().stats.clicks-${fzk0}`),await ev(`P().coins-${fzkc0}`)]);
  for(const k of await ev('Object.keys(CUBES)')){await ev(`P().fid.cube='${k}';renderCube()`);await sleep(80);await shot('B6-cube-'+k);}
  check('every cube color draws', await ev(`getComputedStyle(cubeEl).getPropertyValue('--f').trim()===CUBES[Object.keys(CUBES).pop()].face`));
  await ev(`P().fid.cube='pastel';renderCube()`);

  await ev(`setFidTab('maze')`); await sleep(300); await shot('B7-maze');
  check('the maze screen shows 12 maze buttons (6 + 6 since v1.37)', await ev(`MAZES.length===12&&document.querySelectorAll('#mazeBar [data-mz]').length===12`));
  check('the tilt sensor is listened to only while the maze is on screen', await ev('MZ.listening'));
  // a path search over each maze: one start, one star hole, all 9 x 6, and the star can be reached
  await ev(`window.mzPath=i=>{const m=MAZES[i].map,R=m.length,C=m[0].length,key=(c,r)=>r*C+c;let s,g;m.forEach((row,r)=>[...row].forEach((ch,c)=>{if(ch==='S')s=[c,r];if(ch==='G')g=[c,r];}));
    const prev={};prev[key(...s)]=-1;const q=[s];while(q.length){const [c,r]=q.shift();for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const nc=c+dc,nr=r+dr;if(nc<0||nr<0||nc>=C||nr>=R||'#o'.includes(m[nr][nc]))continue;const k=key(nc,nr);if(k in prev)continue;prev[k]=key(c,r);q.push([nc,nr]);}}
    const path=[];let k=key(...g);if(!(k in prev))return [];while(k!==-1){path.unshift([k%C+0.5,Math.floor(k/C)+0.5]);k=prev[k];}return path;}`);
  check('every maze is 9 x 6 with one start and one star hole', await ev(`MAZES.every(z=>z.map.length===6&&z.map.every(r=>r.length===9)&&z.map.join('').split('S').length===2&&z.map.join('').split('G').length===2)`));
  check('every maze can be solved', await ev(`MAZES.every((z,i)=>mzPath(i).length>4)`));
  check('maze ids are unique', await ev(`new Set(MAZES.map(z=>z.id)).size===MAZES.length`));
  check('no tilt button until a tilt sensor is found', await ev(`!document.querySelector('#mzTilt')`));
  const fzx0=await ev('MZ.x');
  await ev(`(()=>{const r=mzc.getBoundingClientRect(),G=MZ.geo;mzc.dispatchEvent(new PointerEvent('pointerdown',{pointerId:71,bubbles:true,clientX:r.left+G.mx+G.short*0.4,clientY:r.top+G.my-G.short*0.4}));})()`);
  await sleep(500); await shot('B8-maze-finger');
  check('holding a finger to the right rolls the marble right', await ev(`MZ.x>${fzx0}+0.3&&MZ.vx>0`), await ev('MZ.x'));
  await ev(`mzc.dispatchEvent(new PointerEvent('pointerup',{pointerId:71,bubbles:true}))`);
  check('letting go stops the push', await ev('MZ.fing===null'));
  await ev(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:30,gamma:0}))`); await sleep(50);
  check('a tilt reading shows the 📱 Tilt button', await ev(`!!document.querySelector('#mzTilt')&&MZ.tilt.seen`));
  await ev(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:30,gamma:-25}))`); await sleep(30);
  check('how she held it at first counts as flat; tilting left pushes left', await ev(`MZ.tilt.x===-1&&MZ.tilt.y===0`), await ev('JSON.stringify(MZ.tilt)'));
  // autopilot: follows the path by sending tilt readings (like a real tablet would), checking the marble never enters a wall
  await ev(`window.mzAuto=()=>new Promise(res=>{const path=mzPath(MZ.i);let k=1,bad=0,n=0;const send=(x,y)=>window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:y,gamma:x}));
    const iv=setInterval(()=>{n++;if(mzCell(Math.floor(MZ.x),Math.floor(MZ.y))==='#')bad++;
      if(!document.querySelector('#modal').classList.contains('hidden')||n>900){clearInterval(iv);res({bad,n,done:MZ.done});return;}
      if(!MZ.tilt.base){send(0,0);return;}
      const t=path[k];let dx=t[0]-MZ.x,dy=t[1]-MZ.y;const d=Math.hypot(dx,dy);if(d<0.3&&k<path.length-1){k++;return;}
      const s=Math.min(2.5,d*3+0.4);const ax=(dx/(d||1)*s-MZ.vx)*6,ay=(dy/(d||1)*s-MZ.vy)*6;
      send(clamp(ax/MZ_ACC,-1,1)*MZ_TILT,clamp(ay/MZ_ACC,-1,1)*MZ_TILT);},30);})`);
  const fzmc0=await ev('P().coins');
  for(let i=0;i<12;i++){
    await ev(`closeModal();mzStart(${i})`);
    const r=await ev('mzAuto()');
    check(`maze ${i+1} solved by tilting, never inside a wall`, r.done&&r.bad===0&&(await ev(`P().maze.solved.includes(MAZES[${i}].id)`)), r);
    if(i===3) await shot('B9-maze-bumpers-done');
  }
  await sleep(900);
  check('each new maze pays 3, and all 12 pay 5 more', (await ev('P().coins'))===fzmc0+12*3+5, await ev(`P().coins-${fzmc0}`));
  check('the done box offers Again and Next', (await ev(`document.querySelector('#modalBtns').textContent`)).includes('Again'));
  await shot('B10-maze-done');
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
  check('after the last maze, Next goes back to maze 1', await ev(`MZ.i===0&&!MZ.done`));
  const fzrc0=await ev('P().coins'); const fzrr=await ev('mzAuto()'); await sleep(300);
  check('a replay pays 1', fzrr.done&&(await ev('P().coins'))===fzrc0+1&&(await ev('P().stats.mazes'))===13, [fzrr,await ev(`P().coins-${fzrc0}`)]);
  check('solved mazes get a ⭐ on their button', await ev(`[...document.querySelectorAll('#mazeBar [data-mz]')].every(b=>b.textContent.includes('⭐'))`));
  await ev(`closeModal();document.querySelector('#mzTilt').click()`);
  check('the Tilt button turns tilt off', await ev(`!MZ.tilt.on&&document.querySelector('#mzTilt').textContent.includes('OFF')`));
  await ev(`window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{alpha:0,beta:0,gamma:30}));document.querySelector('#mzTilt').click()`);
  check('...and on again', await ev(`MZ.tilt.on`));
  for(const k of await ev('Object.keys(MARBLES)')){await ev(`P().fid.marble='${k}';mzStart(4)`);await sleep(150);await shot('B11-marble-'+k);}
  await ev(`P().fid.marble='pearl';setFidTab('popit')`); await sleep(100);
  check('leaving the maze stops listening to the tilt sensor', await ev('!MZ.listening'));

  console.log('New fidgets: buying designs, backups');
  await ev(`P().coins+=100;updateCoins();setFidTab('slime')`);
  const fzbc0=await ev('P().coins');
  for(const [tab,id,key] of [['slime','mint','slime'],['cube','emo','cube'],['maze','galaxy','marble']]){
    await ev(`setFidTab('${tab}');document.querySelector('#skinRow [data-skin=${id}]').click()`); await sleep(100);
    await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
    check(`buying the ${id} ${tab} owns it as ${key}:${id} and uses it`, await ev(`P().owned.includes('${key}:${id}')&&P().fid.${key}==='${id}'`));
  }
  check('the three designs cost 10 + 10 + 15', (await ev('P().coins'))===fzbc0-35, await ev(`${fzbc0}-P().coins`));
  check('a bought cube color shows straight away', await ev(`getComputedStyle(cubeEl).getPropertyValue('--f').trim()===CUBES.emo.face`));
  const fzfCode=await ev('JSON.stringify(DB)');
  const fzv115=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.version=9;d.profiles.forEach(p=>{delete p.maze;['slime','cube','marble'].forEach(k=>delete p.fid[k]);['stretches','clicks','mazes'].forEach(k=>delete p.stats[k]);p.owned=p.owned.filter(o=>!/^(slime|cube|marble):/.test(o));});return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(fzv115)})`); await sleep(400);
  check('a v1.15 backup restores with the new fidgets at their defaults', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>Array.isArray(p.maze.solved)&&p.maze.solved.length===0&&p.fid.slime==='grape'&&p.fid.cube==='pastel'&&p.fid.marble==='pearl'&&p.stats.clicks===0)`));
  await ev(`doRestore(${JSON.stringify(fzfCode)})`); await sleep(400);
  check('a v1.16 backup keeps solved mazes, designs and counts', await ev(`(()=>{const p=DB.profiles.find(q=>q.maze.solved.length===12);return !!p&&p.fid.slime==='mint'&&p.owned.includes('marble:galaxy')&&p.stats.stretches>=5&&p.stats.clicks>=25;})()`));
  await ev(`closeModal();document.querySelector('.pcard').click()`); await sleep(1300); await ev(`closeModal();show('room')`);

  console.log('Seasons (v1.17): seasonal decorations, walls and windows');
  await ev(`closeModal();P().easy=false;seasonTest=null;show('room');goRoom(1);applyEasy()`); await sleep(150);
  check('the season comes from the date (Nov = autumn, Dec/Jan = winter, Mar = spring, Jul = summer, Sep = autumn)', await ev(`[[10,'autumn'],[11,'winter'],[0,'winter'],[2,'spring'],[6,'summer'],[8,'autumn']].every(([m,s])=>seasonNow(new Date(2026,m,15))===s)`));
  check('4 seasonal decorations and 1 wall for each season', await ev(`Object.keys(SEASONS).every(s=>Object.values(DECOR).filter(d=>d.season===s).length===4&&Object.values(WALLS).filter(w=>w.season===s).length===1)`));
  check('all 16 seasonal decorations exist', await ev(`['pumpkin','ghostGarland','leafPile','owlPlush','snowBunny','snowGarland','giftStack','pineTree','tulipPot','rainbowArch','eggBasket','butterflies','beachBall','donutFloat','lemonade','sunLamp'].every(k=>DECOR[k]&&DECOR[k].season)`));
  await ev(`P().coins=500;updateCoins();enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('seasonal things are not in the normal Shop', await ev(`!Object.keys(DECOR).filter(k=>DECOR[k].season).some(k=>document.querySelector('#decoGrid [data-buy='+k+']'))`));
  for(const s of ['autumn','winter','spring','summer']){
    await ev(`seasonTest='${s}';document.querySelector('[data-dt=season]').click()`); await sleep(120);
    check(`${s}: the Seasons tab lists ${s} first, marked "In season!"`, await ev(`(()=>{const h=document.querySelector('#decoGrid .grid-head');return h.classList.contains('now')&&h.textContent.includes(SEASONS['${s}'].name)&&h.textContent.includes('In season')&&document.querySelectorAll('#decoGrid .grid-head.now').length===1;})()`));
    check(`${s}: the Seasons tab shows the ${s} icon`, await ev(`document.querySelector('[data-dt=season]').textContent.startsWith(SEASONS['${s}'].icon)`));
    await shot('C1-seasons-tab-'+s);
  }
  check('the Seasons tab has all 16 decorations and 4 walls, all year', await ev(`document.querySelectorAll('#decoGrid [data-buy]').length===16&&document.querySelectorAll('#decoGrid [data-surf][data-kind=wall]').length===4&&document.querySelectorAll('#decoGrid .grid-head').length===4`));
  await ev(`seasonTest='autumn';document.querySelector('[data-dt=season]').click()`); await sleep(100);
  const ssc0=await ev('P().coins');
  await ev(`document.querySelector('#decoGrid [data-buy=pumpkin]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('buying the Smiley Pumpkin puts it in the room for 15 coins', (await ev(`P().room.items.some(i=>i.type==='pumpkin'&&i.placed)`))&&(await ev('P().coins'))===ssc0-15, await ev('P().coins'));
  await ev(`document.querySelector('#decoGrid [data-surf=winterSnow]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('a seasonal wall bought in the Seasons tab is owned and goes up', await ev(`P().owned.includes('wall:winterSnow')&&P().room.wall==='winterSnow'`));
  check('the wall in use is marked in the Seasons tab', await ev(`document.querySelector('#decoGrid [data-surf=winterSnow]').classList.contains('on')`));
  await ev(`document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  check('seasonal walls are in the Walls tab too', await ev(`['autumnLeaves','winterSnow','springBloom','summerWaves'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`document.querySelector('#decoGrid [data-surf=lavender]').click()`); await sleep(100);
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(100);
  await ev(`document.querySelector('#decoGrid [data-surf=wood]').click()`); await sleep(100);
  check('the Walls and Floors tabs still change the right thing', await ev(`P().room.wall==='lavender'&&P().room.floor==='wood'`));
  await ev(`P().easy=true;applyEasy();document.querySelector('[data-dt=season]').click()`); await sleep(100);
  check('Easy mode: the Seasons tab still lists every season and item', await ev(`document.querySelectorAll('#decoGrid .grid-head').length===4&&document.querySelectorAll('#decoGrid [data-buy]').length===16`));
  await shot('C1-seasons-tab-easy');
  await ev(`P().easy=false;applyEasy();exitDecorate()`);
  for(const s of ['autumn','winter','spring','summer']){
    await ev(`seasonTest='${s}';goRoom(1)`); await sleep(120);
    check(`${s}: her room's window shows ${s}`, await ev(`document.querySelectorAll('#roomSvg [data-hot=window] [data-season=${s}]').length===2`));
    await shot('C2-window-'+s);
    await ev(`goRoom(2)`); await sleep(120);
    check(`${s}: the Loft's round window shows ${s}`, await ev(`document.querySelectorAll('#roomSvg [data-season=${s}]').length===1`));
    await shot('C3-loft-window-'+s);
  }
  await ev(`goRoom(1)`); await sleep(100);
  await ev(`document.querySelector('#roomSvg [data-hot=window] [data-season]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(150);
  check('tapping the seasonal window goes out to the Backyard (v1.40)', await ev(`cur==='room'&&roomNo===3`));
  await ev(`show('room');goRoom(2);{const R=P().room2;R.items=R.items.filter(i=>!DECOR[i.type].season);for(const k of Object.keys(DECOR).filter(k=>DECOR[k].season))R.items.push(Object.assign({uid:uid(),type:k,placed:true},spot(k)));}save();renderRoom()`); await sleep(200);
  check('every seasonal decoration draws in the room', await ev(`Object.keys(DECOR).filter(k=>DECOR[k].season).every(k=>{const i=P().room2.items.find(x=>x.type===k);const g=document.querySelector('#roomSvg .deco[data-uid="'+i.uid+'"]');return g&&g.getBBox().width>20;})`));
  check('the Donut Float lies flat; the garlands and rainbow hang on the wall', await ev(`!!DECOR.donutFloat.flat&&['ghostGarland','snowGarland','rainbowArch','butterflies'].every(k=>DECOR[k].wall)`));
  await shot('C4-loft-all-seasonal');
  await ev(`{const R=P().room2;R.items=R.items.filter(i=>!DECOR[i.type].season);}seasonTest=null;save();goRoom(1)`);
  const ssCode=await ev('JSON.stringify(DB)'), ssId=await ev('P().id');
  await ev(`doRestore(${JSON.stringify(ssCode)})`); await sleep(400);
  check('a backup keeps seasonal decorations and walls', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${ssId}');return !!p&&p.owned.includes('wall:winterSnow')&&p.room.items.some(i=>i.type==='pumpkin');})()`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${ssId}"]').click()`); await sleep(1300); await ev(`closeModal();show('room')`);

  console.log('Sticker Book (v1.18)');
  await ev(`closeModal();P().easy=false;show('room');goRoom(1);applyEasy()`); await sleep(500);
  check('164 stickers on 8 pages (2 for 🍽️ recipe variants since v1.98, 4 for 👯 together, 🎁 dish gifts and 🏆 prizes since v1.97, 2 for 🧊 Chef\'s Choice and 🎨 Messy Kitchen since v1.96, 2 for 🛎️ orders since v1.95, 2 for the Kitchen since v1.91, 2 for Word Search since v1.90, 3 for Pack 6 since v1.82, 1 for 🪜 the Basement since v1.79, 2 for 🛠️ the level maker since v1.78, 1 for 🎯 the Derby since v1.62, 1 for 🧤 Catch since v1.61, 3 for the Ball Field since v1.60, 3 for Pack 5 since v1.58, 4 for the pet since v1.19, 4 for Pack 2 since v1.21, 2 for the Backyard since v1.23, 3 for the keeper since v1.24, 4 for Brain Games since v1.25, 4 for songs since v1.26, 2 for looks since v1.27, 2 for gifts and layouts since v1.28, 1 for big dreams since v1.29, 1 for snapshots since v1.30, 2 for Brain Games 3 since v1.33, 2 for Brain Games 4 since v1.34, 4 for Pack 3 since v1.35, 4 for Pack 4 since v1.36, 3 for Extras since v1.37, 1 for the Music Maker since v1.38, 1 for the Studio since v1.40, 6 on the Friends page since v1.41, 3 more for playing together since v1.42, 3 for Free Play since v1.43, 6 on the 🧸 Play page since v1.46, 3 for the Dance Maker since v1.47, 4 for the Garden since v1.48, 3 for I Spy since v1.49, 3 for new things to buy since v1.50, 3 for the Runway since v1.51, 3 for the Stage Jam since v1.52, 3 for Trick Shots since v1.53, 4 for pet play since v1.54, 3 for pet walks since v1.55), ids all different, 6 or more per page', await ev(`STICKERS.length===164&&new Set(STICKERS.map(s=>s.id)).size===164&&Object.keys(STK_PAGES).length===8&&Object.keys(STK_PAGES).every(k=>STICKERS.filter(s=>s.page===k).length>=6)`));
  check('every sticker draws and can measure progress', await ev(`STICKERS.every(s=>STK_SHAPES[s.shape]&&/<svg[^>]*>.*<path/.test(stickerSVG(s))&&Number.isFinite(stkHave(P(),s))&&stkNeed(s)>0)`));
  check('stickers are given only through the book code (none yet while paused)', await ev(`P().stickers.length===0`));
  const sk0=await ev('P().coins'), skWant=await ev(`STICKERS.filter(s=>stkDone(P(),s)).length`);
  await ev(`stkPaused=false;show('room')`); await sleep(900);
  const skGot=await ev('P().stickers.length');
  check('stickers she already earned arrive the first time (many, from all the games played)', skGot===skWant&&skGot>=10, [skGot,skWant]);
  check('+2 coins for each one', (await ev('P().coins'))===sk0+2*skGot, [sk0,await ev('P().coins'),skGot]);
  check('several at once in the room get one happy box', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('new stickers')&&document.querySelectorAll('#modalBody .stk-few svg').length>=3`));
  await shot('D1-stickers-welcome');
  await ev(`closeModal()`);
  const sk1=await ev('P().coins');
  check('never given twice', (await ev('checkStickers().length'))===0&&(await ev('P().coins'))===sk1);
  check('the 📒 button has a dot for new stickers', await ev(`!document.querySelector('#stkDot').classList.contains('hidden')`));
  await ev(`document.querySelector('#stkBtn').click()`); await sleep(250);
  check('📒 opens the Sticker Book on the Fidgets page', await ev(`cur==='stickers'&&document.querySelectorAll('#stkPage .stk').length===STICKERS.filter(s=>s.page==='fidget').length`));
  check('the count shows stickers got / all', await ev(`document.querySelector('#stkCount').textContent===P().stickers.length+' / '+STICKERS.length`));
  check('earned stickers are in color with their name; the rest are gray with a hint and a bar', await ev(`[...document.querySelectorAll('#stkPage .stk')].every(b=>{const s=STICKERS.find(x=>x.id===b.dataset.stk), got=P().stickers.includes(s.id);return got?!b.classList.contains('locked')&&b.querySelector('.sn').textContent===s.name:b.classList.contains('locked')&&b.querySelector('.sn').textContent===s.hint&&!!b.querySelector('.sbar');})`));
  check('new stickers sparkle', await ev(`document.querySelectorAll('#stkPage .stk.new').length>0`));
  await shot('D2-stickers-fidgets');
  check('stickers on a page count as seen once it is open', await ev(`!P().stickerNew.some(id=>STICKERS.find(s=>s.id===id).page==='fidget')`));
  check('other pages with new stickers show a dot on their tab', await ev(`P().stickerNew.length===0||!!document.querySelector('#stkTabs .stk-dot')`));
  for(const pg of ['art','soccer','stage','code','room']){await ev(`document.querySelector('#stkTabs [data-page=${pg}]').click()`); await sleep(120); await shot('D3-stickers-'+pg);}
  check('after every page is seen, the dot goes away', await ev(`P().stickerNew.length===0&&document.querySelector('#stkDot').classList.contains('hidden')`));
  const skLocked=await ev(`(STICKERS.find(s=>!P().stickers.includes(s.id))||{}).id`);
  if(skLocked){
    await ev(`stkPage=STICKERS.find(s=>s.id==='${skLocked}').page;renderStickers();document.querySelector('#stkPage [data-stk=${skLocked}]').click()`); await sleep(150);
    check('tapping a gray sticker says what to do and how far she is', await ev(`(()=>{const s=STICKERS.find(x=>x.id==='${skLocked}');const t=document.querySelector('#modalBody').textContent;return document.querySelector('#modalTitle').textContent.includes('Not yet')&&t.includes(s.hint)&&t.includes(stkHave(P(),s).toLocaleString()+' / '+stkNeed(s).toLocaleString());})()`));
    await shot('D4-sticker-locked'); await ev(`closeModal()`);
  }
  check('Back goes from the Sticker Book to the room', await ev(`window.androidBack()&&cur==='room'`));
  // the daily gift is counted (a plain count, never lost), and the 7th one gives a sticker
  await ev(`P().stickers=P().stickers.filter(x=>x!=='daily7');P().stats.dailies=6;P().lastDaily='';save()`);
  const sk2=await ev('P().coins');
  await ev(`enterRoom()`); await sleep(1100);
  check('opening the daily gift counts it', (await ev('P().stats.dailies'))===7);
  check('the 7th daily gift gives the Gift Box sticker (+10 gift, +2 sticker), with a message, not a box', (await ev(`P().stickers.includes('daily7')&&document.querySelector('#modal').classList.contains('hidden')`))&&(await ev('P().coins'))===sk2+12, [sk2,await ev('P().coins')]);
  // a sticker earned in the middle of a game: a short message only
  await ev(`P().stickers=P().stickers.filter(x=>x!=='click500');P().stats.clicks=Math.max(P().stats.clicks,500);show('fidget');setFidTab('cube')`); await sleep(2600);
  check('a sticker earned while playing shows a message (no box over the game)', await ev(`P().stickers.includes('click500')&&document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#toast').textContent.includes('Click Click')`));
  await ev(`show('room')`); await sleep(200);
  check('a new sticker brings the dot back', await ev(`!document.querySelector('#stkDot').classList.contains('hidden')`));
  await ev(`P().easy=true;openStickers('room')`); await sleep(200); await shot('D5-stickers-easy');
  check('Easy mode: big stickers, no hint text on gray ones', await ev(`document.querySelector('#stkPage .stk svg').getBoundingClientRect().width>=104&&[...document.querySelectorAll('#stkPage .stk.locked .sn')].every(e=>getComputedStyle(e).display==='none')`));
  await ev(`P().easy=false;show('room')`);
  console.log('Stickers in backups');
  const skCode=await ev('JSON.stringify(DB)'), skId=await ev('P().id'), skN=await ev('P().stickers.length');
  const sk117=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.version=10;d.profiles.forEach(p=>{delete p.stickers;delete p.stickerNew;delete p.stats.dailies;});return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(sk117)})`); await sleep(400);
  check('a v1.17 backup restores with an empty sticker book', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>Array.isArray(p.stickers)&&p.stickers.length===0&&p.stickerNew.length===0&&p.stats.dailies===0)`));
  await ev(`doRestore(${JSON.stringify(skCode)})`); await sleep(400);
  check('a v1.18 backup keeps the stickers', await ev(`DB.profiles.find(p=>p.id==='${skId}').stickers.length===${skN}`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${skId}"]').click()`); await sleep(1300);
  const sk3=await ev('P().coins'); await ev(`closeModal()`); await sleep(2200);
  check('no stickers (or coins) are given again after restoring', (await ev('P().stickers.length'))===skN&&(await ev('P().coins'))===sk3);
  await ev(`closeModal();show('room')`);

  console.log('Pet (v1.19)');
  await ev(`closeModal();stkPaused=true;P().easy=false;P().coins=100;show('room');goRoom(1);applyEasy()`); await sleep(300);
  check('4 pets, 5 things to wear, 5 tricks (Wiggle from the start, then 10 / 30 / 60 / 100 hearts)', await ev(`Object.keys(PETS).length===4&&Object.keys(PET_ACC).length===5&&PET_TRICKS.map(t=>t.at).join()==='0,10,30,60,100'`));
  check('every pet draws with every thing to wear', await ev(`Object.keys(PETS).every(k=>['none',...Object.keys(PET_ACC)].every(a=>/<path|<ellipse|<circle/.test(petArt(k,a))))`));
  check('before she picks a pet, an empty bed with a 🐾 ? waits by Fuzzy', await ev(`P().pet.kind===''&&!!document.querySelector('#roomSvg #petG .pet-ask')&&!document.querySelector('#petBody')`));
  await shot('E1-pet-bed');
  await ev(`document.querySelector('#petG .pet-ask').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(150);
  check('tapping the bed opens "Pick a pet!" with all 4 pets', await ev(`document.querySelector('#modalTitle').textContent.includes('Pick a pet')&&document.querySelectorAll('#modalBody [data-pet]').length===4`));
  await shot('E2-pet-pick');
  const pc0=await ev('P().coins');
  await ev(`document.querySelector('#modalBody [data-pet=ghostCat]').click()`); await sleep(300);
  check('picking the Ghost Kitten is free and she sits in the bed', (await ev(`P().pet.kind==='ghostCat'&&P().pet.hearts.ghostCat===0&&!!document.querySelector('#roomSvg #petBody')&&document.querySelector('#modal').classList.contains('hidden')`))&&(await ev('P().coins'))===pc0);
  check('her default name is Misty', await ev(`petName(P())==='Misty'&&document.querySelector('#bubble').textContent.includes('Misty')`));
  await ev(`document.querySelector('#petBody').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(150);
  check('tapping the pet opens her menu: Pet, Treat, Dress, Name, Change', await ev(`document.querySelector('#modalTitle').textContent.includes('Misty')&&['pat','treat','dress','name','change'].every(a=>document.querySelector('#modalBody [data-pa='+a+']'))`));
  await shot('E3-pet-menu');
  await ev(`PET.last=0;document.querySelector('#modalBody [data-pa=pat]').click()`); await sleep(100);
  check('🤚 Pet: +1 heart, a heart floats up and she does a trick', await ev(`P().pet.hearts.ghostCat===1&&!!document.querySelector('#roomSvg .pet-heart')&&/t-/.test(document.querySelector('#petBody').getAttribute('class'))&&document.querySelector('#modal').classList.contains('hidden')`));
  await shot('E4-pet-pat');
  await ev(`petPat()`); await sleep(100);
  check('patting again straight away still does a trick but gives no extra heart', await ev(`P().pet.hearts.ghostCat===1&&/t-/.test(document.querySelector('#petBody').getAttribute('class'))`));
  check('the pet never earns coins', (await ev('P().coins'))===pc0);
  await ev(`P().pet.hearts.ghostCat=9;PET.last=0;petPat()`); await sleep(900);
  check('the 10th heart teaches Spin, and she shows it', await ev(`P().pet.hearts.ghostCat===10&&document.querySelector('#petBody').classList.contains('t-spin')&&document.querySelector('#bubble').textContent.includes('Spin')`));
  await ev(`petMenu()`); await sleep(100);
  check('the menu shows the hearts and the next trick', await ev(`document.querySelector('#modalBody .pet-h').textContent.includes('10')&&document.querySelector('#modalBody .pet-sub').textContent.includes('30')&&document.querySelectorAll('#modalBody .pet-tricks span.on').length===2`));
  await ev(`document.querySelector('#modalBody [data-pa=treat]').click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('🍪 Treat costs 2 coins and gives 3 hearts', (await ev('P().pet.hearts.ghostCat'))===13&&(await ev('P().coins'))===pc0-2&&(await ev(`!!document.querySelector('#roomSvg .pet-cookie')`)));
  await ev(`P().coins=1;updateCoins();petTreat()`); await sleep(100);
  check('no treat without enough coins (and no hearts)', await ev(`P().pet.hearts.ghostCat===13&&P().coins===1&&document.querySelector('#modal').classList.contains('hidden')`));
  await ev(`P().coins=100;updateCoins();petDress()`); await sleep(100);
  check('🎀 Dress shows Nothing + 5 things to wear, on her own pet', await ev(`document.querySelectorAll('#modalBody [data-acc]').length===6&&document.querySelector('#modalBody [data-acc=none]').classList.contains('on')`));
  await shot('E5-pet-dress');
  await ev(`document.querySelector('#modalBody [data-acc=crown]').click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('buying the Little Crown (15) puts it on her', await ev(`P().owned.includes('petacc:crown')&&P().pet.acc==='crown'&&P().coins===85&&!!document.querySelector('#petBody circle[fill="#ff4fa3"][r="3"]')`));
  check('the Dress-up box stays open with the crown ticked', await ev(`!!document.querySelector('#modalBody [data-acc=crown].on')`));
  await ev(`document.querySelector('#modalBody [data-acc=none]').click()`); await sleep(100);
  await ev(`document.querySelector('#modalBody [data-acc=crown]').click()`); await sleep(100);
  check('taking it off and putting it back on is free', await ev(`P().pet.acc==='crown'&&P().coins===85&&document.querySelector('#modalTitle').textContent.includes('Dress')`));
  await ev(`closeModal()`); await shot('E6-pet-crown');
  await ev(`petRename()`); await sleep(100);
  await ev(`document.querySelector('#rnName').value='Wisp';[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('✏️ Name: she becomes Wisp (the menu opens again)', await ev(`P().pet.names.ghostCat==='Wisp'&&document.querySelector('#modalTitle').textContent.includes('Wisp')`));
  await ev(`document.querySelector('#modalBody [data-pa=change]').click()`); await sleep(100);
  check('🔄 Change shows all 4, with her hearts on the Ghost Kitten', await ev(`document.querySelectorAll('#modalBody [data-pet]').length===4&&document.querySelector('#modalBody [data-pet=ghostCat]').classList.contains('on')&&document.querySelector('#modalBody [data-pet=ghostCat]').textContent.includes('13')`));
  await ev(`document.querySelector('#modalBody [data-pet=starHam]').click()`); await sleep(200);
  check('switching to the Star Hamster: Twinkle, 0 hearts, still wearing the crown', await ev(`P().pet.kind==='starHam'&&petName(P())==='Twinkle'&&petHearts(P())===0&&!!document.querySelector('#petBody circle[fill="#ff4fa3"][r="3"]')`));
  await shot('E7-pet-hamster');
  await ev(`petChoose();document.querySelector('#modalBody [data-pet=ghostCat]').click()`); await sleep(200);
  check('switching back: Wisp still has her 13 hearts', await ev(`P().pet.kind==='ghostCat'&&petName(P())==='Wisp'&&petHearts(P())===13`));
  for(const k of ['bat','cloudPup','starHam','ghostCat']){await ev(`P().pet.kind='${k}';renderRoom()`); await sleep(80); await shot('E8-pet-'+k);}
  await ev(`goRoom(2)`); await sleep(150);
  check('the pet is by Fuzzy in the Loft too', await ev(`!!document.querySelector('#roomSvg #petBody')`));
  await shot('E9-pet-loft'); await ev(`goRoom(1)`);
  await ev(`enterDecorate()`); await sleep(100);
  check('while decorating, tapping the pet does nothing', await ev(`getComputedStyle(document.querySelector('#petG')).pointerEvents==='none'`));
  await ev(`exitDecorate();petMenu()`); await sleep(100);
  check('Back closes the pet menu', await ev(`window.androidBack()&&document.querySelector('#modal').classList.contains('hidden')&&cur==='room'`));
  // stickers for the pet (Room & Style page)
  const pc1=await ev('P().coins');
  await ev(`stkPaused=false;checkStickers()`); const pGot=await ev(`P().stickers.filter(id=>/^pet/.test(id)).sort().join()`);
  check('pet stickers: New Friend and Pet Stylist (+2 each)', pGot==='pet1,petDress'&&(await ev('P().coins'))===pc1+4, pGot);
  await ev(`P().pet.hearts.ghostCat=99;PET.last=0;petPat()`); await sleep(100);
  await ev('checkStickers()'); const pGot2=await ev(`P().stickers.filter(id=>/^pet/.test(id)&&!['pet1','petDress'].includes(id)).sort().join()`);
  check('100 hearts: Dance, and the Best Buddies and Trick Star stickers', pGot2==='petLove,petTricks'&&(await ev(`petKnows(petHearts(P())).length===5`)), pGot2);
  await ev(`closeModal()`); await sleep(100);
  console.log('Pet in backups');
  const ptCode=await ev('JSON.stringify(DB)'), ptId=await ev('P().id');
  const pt118=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.version=11;d.profiles.forEach(p=>{delete p.pet;p.owned=p.owned.filter(o=>!/^petacc:/.test(o));});return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(pt118)})`); await sleep(400);
  check('a v1.18 backup restores with no pet yet (save version 12+)', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.pet.kind===''&&p.pet.acc==='none'&&Object.keys(p.pet.hearts).length===0)`));
  const ptBad=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.profiles[0].pet={kind:'dragon',acc:'cape',names:{bat:7,ghostCat:'Wisp'},hearts:{bat:-5,ghostCat:'12'}};return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(ptBad)})`); await sleep(400);
  check('odd pet data is made safe (unknown pet = the empty bed)', await ev(`(()=>{const p=DB.profiles[0];return p.pet.hearts.bat===0&&p.pet.hearts.ghostCat===12&&!('bat' in p.pet.names)&&petKind(p)===''&&petAcc(p)==='none';})()`));
  await ev(`doRestore(${JSON.stringify(ptCode)})`); await sleep(400);
  check('a v1.19 backup keeps the pet, her name, hearts and crown', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${ptId}');return p.pet.kind==='ghostCat'&&p.pet.names.ghostCat==='Wisp'&&p.pet.hearts.ghostCat===100&&p.pet.acc==='crown'&&p.owned.includes('petacc:crown');})()`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${ptId}"]').click()`); await sleep(1300); await ev(`closeModal();show('room')`);
  await ev(`P().easy=true;applyEasy();petMenu()`); await sleep(150); await shot('E10-pet-menu-easy');
  check('Easy mode: the pet menu buttons are big', await ev(`[...document.querySelectorAll('#modalBody [data-pa]')].every(b=>b.getBoundingClientRect().height>=52)`));
  await ev(`closeModal();P().easy=false;applyEasy()`);

  console.log('Buddies (v1.20): animal buddies, faces, starter looks, room color tints');
  await ev(`stkPaused=true`);
  check('5 buddies, 3 faces, 6 starter looks', await ev(`Object.keys(BUDDIES).join()==='bunny,bear,puppy,dino,fox'&&Object.keys(FACES).join()==='sparkle,bright,cheeky'&&Object.keys(STARTERS).length===6`));
  check('every buddy draws with every face and fur', await ev(`Object.keys(BUDDIES).every(k=>Object.keys(FACES).every(fc=>Object.keys(FUR).every(fu=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,face:fc,fur:fu}));return s.length>2000&&!/undefined|NaN/.test(s);})))`));
  check('every starter look uses real closet items', await ev(`Object.keys(STARTERS).every(k=>{const L=starterLook(k);return Object.keys(CLOSET).every(c=>CLOSET[c].items.some(i=>i.id===L[c]))&&FUR[STARTERS[k].fur];})`));
  check('an old look (no buddy, no face) draws exactly like before: a bunny with the Sparkly face', await ev(`(()=>{const o=Object.assign({},DEFAULT_LOOK);delete o.kind;delete o.face;return mascotSVG(o)===mascotSVG(DEFAULT_LOOK)&&mascotSVG(Object.assign({},o,{kind:'dragon',face:'x'}))===mascotSVG(DEFAULT_LOOK);})()`));
  check('the new short hair, tee, shorts, high-tops and cap draw', await ev(`['hair:buzz','hair:messy','hair:sidePart','top:stripeTee','bottom:cargo','shoes:hightops','acc:capBack'].every(k=>{const [c,i]=k.split(':');return CLOSET[c].items.some(x=>x.id===i)&&!/undefined|NaN/.test(mascotSVG(Object.assign({},DEFAULT_LOOK,{[c]:i})));})`));
  check('hair colors work on the new hair', await ev(`mascotSVG(Object.assign({},DEFAULT_LOOK,{hair:'messy',hairColor:'streak'})).includes('#ff6fae')`));
  // the Closet: 🐾 Buddy is the first tab, and buddies and faces are free
  await ev(`closeModal();show('closet')`); await sleep(200);
  check('the Closet starts with 🐾 Buddy and has a 😊 Face tab', await ev(`(()=>{const t=[...document.querySelectorAll('#closetTabs [data-cat]')].map(b=>b.dataset.cat);return t[0]==='kind'&&t.includes('face');})()`));
  const bc0=await ev('P().coins'), bLook=await ev('JSON.stringify(P().look)');
  await ev(`document.querySelector('#closetTabs [data-cat=kind]').click()`); await sleep(150);
  check('the Buddy tab shows 5 buddies, all free', await ev(`document.querySelectorAll('#closetGrid .tile').length===5&&!document.querySelector('#closetGrid .tile.locked')`));
  await ev(`document.querySelector('#closetGrid [data-id=dino]').click()`); await sleep(150);
  await ev(`document.querySelector('#closetTabs [data-cat=face]').click()`); await sleep(150);
  await ev(`document.querySelector('#closetGrid [data-id=cheeky]').click()`); await sleep(150); await shot('F1-closet-dino');
  check('picking Little Dino and Cheeky Grin: free, and the rest of the outfit stays', await ev(`(()=>{const L=P().look,o=${bLook};return L.kind==='dino'&&L.face==='cheeky'&&L.top===o.top&&L.hair===o.hair&&P().coins===${bc0};})()`));
  check('the Closet picture is a dino now', await ev(`document.querySelector('#closetMascot').innerHTML.includes('M89 45 L100 10')`));
  await ev(`document.querySelector('#randomBtn').click()`); await sleep(100);
  check('Surprise me keeps the buddy, face and fur', await ev(`P().look.kind==='dino'&&P().look.face==='cheeky'&&P().look.fur===${JSON.stringify(JSON.parse(bLook).fur)}`));
  for(const k of Object.keys(await ev('BUDDIES'))){await ev(`P().look.kind='${k}';renderCloset()`); await sleep(80); await shot('F2-buddy-'+k);}
  await ev(`P().look.kind='dino';save();show('room')`); await sleep(250); await shot('F3-room-dino');
  check('the room shows the dino too', await ev(`document.querySelector('#mascotG').innerHTML.includes('M89 45 L100 10')`));
  check('the pet still sits by the dino', await ev(`!!document.querySelector('#petG')`));
  check('a room with no furniture colors has the classic pink desk, purple wardrobe and curtains', await ev(`(()=>{const k=P().furn;P().furn={};const f=furniture();P().furn=k;return ['#ffb3d9','#e48fbf','#6b46b8','#7d58cc','#a97cff','#ff8cc6'].every(c=>f.includes(c));})()`));
  check('the Loft has its classic wood beams and lavender desk', await ev(`(()=>{const k=P().furn;P().furn={};const f=loftFurniture();P().furn=k;return ['#9b6a42','#c9a7ff','#5b3a99'].every(c=>f.includes(c));})()`));
  check('rooms from before v1.20 get the tint OFF (save step 13)', await ev(`(()=>{const d={profiles:[{},{tint:true}]};MIGRATIONS[13](d);return d.profiles[0].tint===false&&d.profiles[1].tint===true;})()`));
  // make a new room from a starter look
  const nRooms=await ev('DB.profiles.length'), prevId=await ev('P().id');
  await ev(`show('profiles')`); await sleep(150);
  check('the profile screen shows three buddies', await ev(`document.querySelectorAll('#profHero svg').length===3`));
  await ev(`roomModal(null)`); await sleep(150); await shot('F4-new-room');
  check('the New Room box shows 6 buddy pictures (no words), the classic bunny picked', await ev(`(()=>{const b=[...document.querySelectorAll('#npStart [data-start]')];return b.length===6&&b.every(x=>x.children.length===1&&x.firstElementChild.tagName==='svg')&&b[0].classList.contains('on')&&b[0].dataset.start==='emo';})()`));
  check('every buddy picture is at least 48 px', await ev(`[...document.querySelectorAll('#npStart button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=48&&r.height>=48;})`));
  await ev(`document.querySelector('#npStart [data-start=dino]').click()`); await sleep(100);
  check('picking the dino picks Mint fur', await ev(`document.querySelector('#npFur .on').dataset.fur==='mint'`));
  await ev(`document.querySelector('#npFur [data-fur=sky]').click()`); await sleep(100);
  check('picking Sky fur shows every buddy in Sky, the dino still picked', await ev(`document.querySelector('#npStart .on').dataset.start==='dino'&&document.querySelector('#npStart').innerHTML.split('#c4e2ff').length>6`));
  await ev(`document.querySelector('#npCol [data-col=green]').click();document.querySelector('#npName').value='Rexy';[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(700);
  check('the new room has the dino starter look in Sky', await ev(`(()=>{const p=P(),L=p.look;return p.name==='Rexy'&&L.kind==='dino'&&L.face==='cheeky'&&L.fur==='sky'&&L.top==='hoodie'&&L.bottom==='cargo'&&L.shoes==='hightops';})()`));
  check('the starter clothes are hers for free (no coins spent, hoodie owned)', await ev(`[25,35].includes(P().coins)&&P().owned.includes('top:hoodie')`));
  check('a new room is tinted: green buttons and bars', await ev(`P().tint===true&&document.body.classList.contains('tint')&&document.body.style.getPropertyValue('--pink')==='#7ee08a'`));
  check('a green room starts with the Leafy Green wall (given free) and green furniture', await ev(`(()=>{const p=P();return p.room.wall==='leafDots'&&p.owned.includes('wall:leafDots')&&['desk','closet','shelf','curtain','desk2','window2','lamp'].every(k=>p.furn[k]==='green')&&!p.furn.beams&&p.room2.wall==='attic';})()`));
  check('the green furniture is drawn in the room', await ev(`document.querySelector('#roomSvg').innerHTML.includes('#62c470')&&!furniture().includes('#6b46b8')`));
  check('the room labels take the room color', await ev(`(()=>{const r=document.querySelector('#roomSvg .sign rect');return r&&(r.getAttribute('style')||'').includes('var(--pink)')&&getComputedStyle(r).fill==='rgb(126, 224, 138)';})()`));
  await ev(`enterDecorate();document.querySelector('[data-dt=colors]').click()`); await sleep(150); await shot('F9-colors-tab');
  check('Decorate has a 🎨 Colors tab: 4 pieces, 11 swatches each (Classic + 10)', await ev(`document.querySelectorAll('#decoGrid .furn-row').length===4&&[...document.querySelectorAll('#decoGrid .furn-row')].every(r=>r.querySelectorAll('[data-fc]').length===11)`));
  const fcc0=await ev('P().coins');
  await ev(`document.querySelector('[data-furn=desk][data-fc=sky]').click()`); await sleep(100);
  check('tapping Sky paints the desk sky blue, free', await ev(`P().furn.desk==='sky'&&document.querySelector('#roomSvg').innerHTML.includes('#c6e6ff')&&document.querySelector('[data-furn=desk][data-fc=sky]').classList.contains('on')&&P().coins===${fcc0}`));
  await ev(`document.querySelector('[data-furn=closet][data-fc=classic]').click()`); await sleep(100);
  check('Classic gives the wardrobe its old purple back', await ev(`!('closet' in P().furn)&&furniture().includes('#6b46b8')`));
  check('every swatch is at least 48 px', await ev(`[...document.querySelectorAll('#decoGrid [data-fc]')].every(b=>b.getBoundingClientRect().width>=48)`));
  await ev(`goRoom(2)`); await sleep(200); await ev(`decorating||enterDecorate();document.querySelector('[data-dt=colors]').click()`); await sleep(150);
  check('in the Loft the Colors tab lists the Loft pieces', await ev(`[...document.querySelectorAll('#decoGrid [data-fc=classic]')].map(b=>b.dataset.furn).join()==='desk2,beams,window2,lamp'`));
  await ev(`document.querySelector('[data-furn=beams][data-fc=white]').click()`); await sleep(100); await shot('F10-loft-colors');
  check('white beams in the Loft', await ev(`P().furn.beams==='white'&&loftFurniture().includes('#ddd5e8')`));
  await ev(`exitDecorate();goRoom(1)`); await sleep(150);
  check('a tinted button really is green', await ev(`(()=>{const b=document.createElement('button');b.className='btn pink';document.body.appendChild(b);const c=getComputedStyle(b).backgroundColor;b.remove();return c==='rgb(126, 224, 138)';})()`));
  await shot('F5-green-room'); await ev(`show('closet')`); await sleep(200); await shot('F6-green-closet');
  await ev(`show('profiles')`); await sleep(150);
  check('the profile screen is never tinted', await ev(`!document.body.classList.contains('tint')&&!document.body.style.getPropertyValue('--pink')`));
  // switch the tint off (✏️ under the room) and back
  const rexId=await ev('P().id');
  await ev(`roomModal(P())`); await sleep(150);
  check('the Change Room box has the tint switch (ON) and no buddy pictures', await ev(`document.querySelector('#npTint b').textContent==='ON'&&!document.querySelector('#npStart')`));
  await ev(`document.querySelector('#npTint').click();[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  await ev(`document.querySelector('.pcard[data-id="${rexId}"]').click()`); await sleep(500); await ev(`closeModal();show('room')`);
  check('tint OFF: the classic pink and purple', await ev(`P().tint===false&&!document.body.classList.contains('tint')`));
  await ev(`P().tint=true;P().color='pink';applyEasy()`);
  check('a pink room with the tint on looks classic', await ev(`!document.body.classList.contains('tint')`));
  for(const c of ['mint','gold','sky','peach','green','blue']){await ev(`P().color='${c}';applyEasy()`); await sleep(60); await shot('F7-tint-'+c);}
  check('every room color tints', await ev(`Object.keys(ROOM_COLORS).filter(c=>c!=='pink'&&c!=='purple').every(c=>TINTS[c])`));
  await ev(`P().color='green';applyEasy();P().easy=true;applyEasy()`);
  check('Easy mode and the tint work together', await ev(`document.body.classList.contains('tint')&&document.body.classList.contains('easy')`));
  await ev(`P().easy=false;applyEasy()`);
  // photocards: an old card (no buddy in its look) still draws a bunny; a new card shows the dino
  check('an old photocard look draws a bunny; a dino card draws a dino', await ev(`(()=>{const o=Object.assign({},DEFAULT_LOOK);delete o.kind;delete o.face;const old=cardSVG({no:1,at:0,look:o,stage:'spot',frame:'sparkle',title:'Best Bunny',name:'Test'}),dn=cardSVG({no:2,at:0,look:P().look,stage:'spot',frame:'sparkle',title:'Best Bunny',name:'Test'});return old.includes('rotate(-14 74 70)')&&dn.includes('M89 45 L100 10');})()`));
  console.log('Buddies in backups');
  const bdCode=await ev('JSON.stringify(DB)');
  const bd119=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.version=12;d.profiles.forEach(p=>{delete p.tint;delete p.furn;delete p.look.kind;delete p.look.face;});return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(bd119)})`); await sleep(400);
  check('a v1.19 backup restores as bunnies, Sparkly faces, no tint (save version 13 and up)', await ev(`DB.version===DB_VERSION&&DB_VERSION>=13&&DB.profiles.every(p=>p.look.kind==='bunny'&&p.look.face==='sparkle'&&p.tint===false&&Object.keys(p.furn).length===0)`));
  const bdBad=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.profiles[0].look.kind='dragon';d.profiles[0].look.face=7;d.profiles[0].tint='yes';d.profiles[0].furn={desk:'rainbow',closet:5};return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(bdBad)})`); await sleep(400);
  check('odd buddy data is made safe', await ev(`(()=>{const p=DB.profiles[0];return p.look.kind==='bunny'&&p.look.face==='sparkle'&&p.tint===true&&p.furn.desk==='rainbow'&&!('closet' in p.furn)&&furniture().length>1000;})()`));
  await ev(`doRestore(${JSON.stringify(bdCode)})`); await sleep(400);
  check('a v1.20 backup keeps the dino and the tint', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${rexId}');return p&&p.look.kind==='dino'&&p.look.face==='cheeky'&&p.tint===true&&p.furn.desk==='sky'&&p.furn.beams==='white';})()`));
  // tidy up: remove the test room and go back to the earlier one
  await ev(`closeModal();DB.profiles=DB.profiles.filter(p=>p.id!=='${rexId}');DB.activeId='${prevId}';P().look.kind='bunny';P().look.face='sparkle';save();show('room')`); await sleep(200);
  check('back to the earlier room', await ev(`DB.profiles.length===${nRooms}&&P().id==='${prevId}'`));

  console.log('Content Pack 2 (v1.21): dinosaurs, space, vehicles, robots/sharks/heroes');
  await ev(`closeModal();stkPaused=true;P().easy=false;P().coins=500;applyEasy();show('room');goRoom(1)`); await sleep(200);
  const p2Wall=await ev('P().room.wall');
  const p2Clothes=JSON.parse(await ev(`JSON.stringify(Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p2).map(i=>[c,i.id])))`));
  check('16 new clothes, each with a theme', p2Clothes.length===16&&await ev(`Object.values(CLOSET).every(c=>c.items.filter(i=>i.p2).every(i=>P2_THEMES[i.p2]))`), p2Clothes.length);
  check('nothing in the pack says "boy" or "girl"', await ev(`![...Object.values(CLOSET).flatMap(c=>c.items),...Object.values(DECOR),...Object.values(WALLS),...Object.values(FLOORS),...Object.values(POP_THEMES),...Object.values(POP_SHAPES),...Object.values(SQUISHIES),...Object.values(SPINS),...Object.values(SLIMES),...Object.values(CUBES),...Object.values(MARBLES),...STICKERS].some(x=>/\\b(boy|girl)s?\\b/i.test((x.name||'')+' '+(x.hint||'')))`));
  check('every new piece of clothing draws on every buddy, with no broken numbers', await ev(`(()=>{const items=Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p2).map(i=>[c,i.id]));return items.every(([c,id])=>Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return s.length>500&&!/NaN|undefined/.test(s);}));})()`));
  await ev(`show('closet')`);
  for(const [c,i] of p2Clothes){await ev(`document.querySelector('[data-cat=${c}]').click()`);
    check(`closet has ${c}:${i}`, await ev(`!!document.querySelector('#closetGrid [data-id=${i}] svg')`));}
  await ev(`document.querySelector('[data-cat=top]').click();document.querySelector('#closetGrid [data-id=dinoHoodie]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought and wearing the Dino Spike Hoodie (20)', await ev(`P().look.top==='dinoHoodie'&&P().owned.includes('top:dinoHoodie')&&P().coins===480`), await ev('P().coins'));
  check('new clothes count on photocard stats (sporty)', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{top:'heroSuit',bottom:'racePants',legs:'none',arms:'none',shoes:'rocketBoots',acc:'hardHat'}))[2]`))===5);
  await ev(`P().look=Object.assign({},P().look,{kind:'dino',bottom:'dinoShorts',legs:'dinoSocks',arms:'none',shoes:'dinoFeet',acc:'none'});renderCloset()`); await sleep(100); await shot('G1-pack2-dino');
  await ev(`P().look=Object.assign({},P().look,{kind:'puppy',top:'rocketTee',bottom:'cargo',legs:'spaceSocks',shoes:'rocketBoots',acc:'spaceHelmet'});renderCloset()`); await sleep(100); await shot('G2-pack2-space');
  await ev(`P().look=Object.assign({},P().look,{kind:'bear',top:'robotTop',bottom:'racePants',legs:'none',arms:'robotArms',shoes:'hightops',acc:'antennae'});renderCloset()`); await sleep(100); await shot('G3-pack2-robot');
  await ev(`P().look=Object.assign({},P().look,{kind:'fox',top:'heroSuit',bottom:'cargo',arms:'none',acc:'heroMask'});renderCloset()`); await sleep(100); await shot('G4-pack2-hero');
  await ev(`P().look=Object.assign({},P().look,{kind:'bunny',top:'stripeTee',acc:'sharkHat'});renderCloset()`); await sleep(100); await shot('G5-pack2-shark');
  await ev(`P().look=Object.assign({},P().look,{top:'tee',bottom:'plaid',legs:'stripeBP',arms:'none',shoes:'boots',acc:'hardHat'});renderCloset()`); await sleep(100); await shot('G6-pack2-hardhat');
  await ev(`P().look=Object.assign({},P().look,{kind:'bunny',acc:'stars'});save();show('room')`);
  const p2Decor=['dinoPlush','dinoNest','volcano','toyRocket','planetMobile','telescope','trainRug','dumpTruck','trafficLight','robotPal','sharkBean','heroBadge'];
  check('12 new decorations, each with a theme', (await ev(`Object.entries(DECOR).filter(([k,d])=>d.p2).map(([k])=>k).join()`))===p2Decor.join());
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Shop has all 12 new decorations', await ev(`${JSON.stringify(p2Decor)}.every(k=>document.querySelector('#decoGrid [data-buy='+k+']'))`));
  await shot('G7-pack2-shop');
  await ev(`document.querySelector('#decoGrid [data-buy=dinoPlush]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('buying the Dino Plush (20) puts it in her room', await ev(`P().room.items.some(i=>i.type==='dinoPlush'&&i.placed)&&P().coins===460`), await ev('P().coins'));
  await ev(`document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  check('4 new walls', await ev(`['jungle','outerSpace','ocean','robotPanels'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`document.querySelector('#decoGrid [data-surf=outerSpace]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('bought and put up the Outer Space wall', await ev(`P().room.wall==='outerSpace'&&P().owned.includes('wall:outerSpace')`));
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(100);
  check('3 new floors', await ev(`['road','moon','dinoDig'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`exitDecorate();renderRoom()`); await sleep(150); await shot('G7b-pack2-space-room');
  await ev(`goRoom(2);for(const k of ${JSON.stringify(p2Decor)})P().room2.items.push(Object.assign({uid:'p2'+k,type:k,placed:true},spot(k)));P().room2.floor='road';P().room2.wall='ocean';save();renderRoom()`); await sleep(200);
  await shot('G8-pack2-loft');
  check('every new decoration draws in the Loft, with no broken numbers', await ev(`(()=>{const h=document.querySelector('#roomSvg').innerHTML;return ${JSON.stringify(p2Decor)}.every(k=>P().room2.items.some(i=>i.type===k))&&document.querySelectorAll('#roomSvg .deco').length>=12&&!/NaN|undefined/.test(h);})()`));
  for(const [w,f] of [['jungle','dinoDig'],['robotPanels','moon']]){await ev(`P().room2.wall='${w}';P().room2.floor='${f}';renderRoom()`); await sleep(100); await shot('G9-pack2-'+w);}
  await ev(`P().room2.items=P().room2.items.filter(i=>!String(i.uid).startsWith('p2'));P().room2.wall='attic';save();goRoom(1)`);

  console.log('Content Pack 2: fidget designs');
  await ev(`show('fidget');setFidTab('popit')`); await sleep(200);
  check('3 new pop-it colors and 2 new board shapes', await ev(`['dino','space','traffic'].every(k=>document.querySelector('#skinRow [data-skin='+k+']'))&&['rocket','dino'].every(k=>document.querySelector('#skinRow [data-shape='+k+']'))`));
  for(const sh of ['rocket','dino']){
    await ev(`P().fid.pop='${sh==='rocket'?'space':'dino'}';document.querySelector('#skinRow [data-shape=${sh}]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(200);
    const n=await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`);
    check(`the ${sh} board has a sensible number of bubbles`, n>=12&&n<36, n); await shot('G10-pop-'+sh);
    const fl=await ev('P().stats.flips'); await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').forEach(b=>popAt(b))`); await sleep(1300);
    check(`popping every ${sh} bubble flips the board`, (await ev('P().stats.flips'))===fl+1);
  }
  await ev(`P().fid.pop='traffic';P().fid.popShape='classic';renderPop()`); await sleep(100); await shot('G11-pop-traffic');
  await ev(`P().fid.pop='rainbow';renderPop()`);
  check('every squishy extra has a drawing', await ev(`Object.values(SQUISHIES).every(T=>!T.extra||['ears','wings','berry','leaf','cloud','ghost'].includes(T.extra)||SQ_EXTRAS[T.extra])`));
  check('every spinner and slime picture exists', await ev(`Object.values(SPINS).every(T=>['star','bat','heart','pent'].includes(T.deco)||FID_ICONS[T.deco])&&Object.values(SLIMES).every(T=>['glitter','fluff','stars','bats'].includes(T.deco)||FID_ICONS[T.deco])`));
  for(const [tab,ids] of [['squish',['dino','shark','planet']],['spin',['rocket','gear','dino']],['slime',['dino','rocket']],['cube',['robot','dino']],['maze',['earth','wheel']]]){
    await ev(`setFidTab('${tab}')`); await sleep(150);
    check(`new ${tab} designs are listed`, await ev(`${JSON.stringify(ids)}.every(k=>document.querySelector('#skinRow [data-skin='+k+']'))`));
    for(const id of ids){await ev(`P().fid[FID['${tab}'].key]='${id}';fid2Open('${tab}');${tab==='spin'?'SP.w=12;':''}`);
      if(tab==='squish'){await ev(`sq('pointerdown',51,0.2,0.1)`); await sleep(450); await shot(`G12-${tab}-${id}`); await ev(`sq('pointerup',51,0.2,0.1)`);}
      else {await sleep(350); await shot(`G12-${tab}-${id}`);}}
  }
  await ev(`P().fid.spin='galaxy';setFidTab('spin');document.querySelector('#skinRow [data-skin=rocket]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought the Rocket spinner (owned as spin:rocket)', await ev(`P().fid.spin==='rocket'&&P().owned.includes('spin:rocket')`));
  await ev(`P().fid.squish='mochi';P().fid.spin='galaxy';P().fid.slime='grape';P().fid.cube='pastel';P().fid.marble='pearl';save();show('room')`);

  console.log('Content Pack 2: stickers');
  check('the 4 pack stickers come just before the Backyard ones, on the Room & Style page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='yard5')-4,STICKERS.findIndex(s=>s.id==='yard5')).every(s=>s.page==='room'&&/^p2/.test(s.id))`));
  check('pack stickers count what she has: 3 dino things (hoodie, plush, dino board), 3 space (wall, spinner, rocket board), 0 vehicle', await ev(`p2Have(P(),'dino')===3&&p2Have(P(),'space')===3&&p2Have(P(),'ride')===0`), await ev(`[p2Have(P(),'dino'),p2Have(P(),'space'),p2Have(P(),'ride'),p2Have(P(),'hero')]`));
  await ev(`P().owned.push('legs:dinoSocks');P().room.items.push({uid:'p2nest',type:'dinoNest',placed:false})`);
  check('socks and a decoration in My Stuff count too (5 dino things)', await ev(`p2Have(P(),'dino')===5`));
  const p2c0=await ev('P().coins');
  await ev(`stkPaused=false`); const p2Got=await ev(`checkStickers().map(s=>s.id).filter(id=>/^p2/.test(id)).join()`); const p2c1=await ev('P().coins'); await ev(`stkPaused=true;closeModal()`);
  check('3+ dino and 3 space things give Dino Fan and Space Cadet, not the other two', p2Got==='p2dino,p2space', p2Got);
  check('...and they pay +2 each (with any other sticker that came at the same time)', p2c1>=p2c0+4&&(p2c1-p2c0)%2===0, [p2c0,p2c1]);
  await ev(`P().room.items=P().room.items.filter(i=>i.uid!=='p2nest');save()`);

  console.log('Content Pack 2 in backups');
  const p2Id=await ev('P().id'), p2Code=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(p2Code)})`); await sleep(400);
  check('a backup keeps the pack clothes, wall, spinner, plush and sticker', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${p2Id}');return !!p&&p.owned.includes('top:dinoHoodie')&&p.owned.includes('wall:outerSpace')&&p.owned.includes('spin:rocket')&&p.stickers.includes('p2dino')&&p.room.items.some(i=>i.type==='dinoPlush');})()`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${p2Id}"]').click()`); await sleep(1300); await ev(`closeModal();P().room.wall='${p2Wall}';save();show('room')`);

  console.log('Phone portrait + other screens');
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await send('Emulation.setTouchEmulationEnabled',{enabled:true});
  await ev(`show('art');setArtView('pad');document.querySelector('[data-tool=stamp]').click()`); await sleep(300);
  const pr=await padRect(); check('phone pad visible', pr.w>200&&pr.h>140, pr);
  await shot('09-phone-pad');
  await ev(`setArtView('gal')`); await sleep(400); await shot('10-phone-gallery');
  await ev(`show('cards');setCardView('make')`); await sleep(300); await shot('27-phone-card-maker');
  const big=await ev(`(()=>{const r=document.querySelector('#cardBig svg').getBoundingClientRect();return {w:r.width,h:r.height};})()`);
  check('phone card preview visible', big.h>150, big);
  await ev(`setCardView('binder')`); await sleep(300); await shot('28-phone-binder');
  await ev(`show('soccer')`); await sleep(400); await shot('49-phone-soccer');
  check('phone soccer canvas visible', await ev(`SOC.g&&SOC.g.GW>200`), await ev('SOC.g&&SOC.g.GW'));
  await ev(`show('stage')`); await sleep(300); await shot('78-phone-stage-songs');
  await ev(`P().stage.level='hard';stStart('starlight')`); await sleep(4600); await shot('79-phone-stage-play');
  check('phone stage: 3 pads fit on screen', await ev(`STG.g.xs[0]-STG.g.pr>0&&STG.g.xs[2]+STG.g.pr<innerWidth`), await ev('JSON.stringify(STG.g)'));
  await ev(`show('code');clOpen('hard',3)`); await sleep(300); await shot('A27-phone-code');
  check('phone: Code Lab board and Run button both on screen', await ev(`(()=>{const b=document.querySelector('#clBoard').getBoundingClientRect(),r=document.querySelector('#clRun').getBoundingClientRect();return b.height>150&&r.bottom<=innerHeight&&r.height>=48;})()`));
  await ev(`clPickView()`); await sleep(150); await shot('A35-phone-code-tabs');
  check('phone: all 7 Code Lab tabs (6 levels + 🛠️ Make) fit without scrolling', await ev(`(()=>{const t=document.querySelector('#clTabs');return t.scrollWidth<=t.clientWidth&&[...t.children].every(b=>b.getBoundingClientRect().height>=44);})()`));
  await ev(`clOpen('challenge',7);CL.move=[...'QRQUS'];CL.prog=['4','M'];clProg()`); await sleep(200); await shot('A43-phone-code-challenge');
  check('phone: Challenge puzzle (10 palette blocks, both rows) fits with ▶️ Run on screen', await ev(`(()=>{const r=document.querySelector('#clRun').getBoundingClientRect(),b=document.querySelector('#clBoard').getBoundingClientRect();return r.bottom<=innerHeight&&b.height>120;})()`));
  await ev(`clOpen('move',4);CL.move=[...'2R2U'];CL.prog=['2','M'];clProg()`); await sleep(200); await shot('A36-phone-code-mymove');
  check('phone: My Move puzzle shows both rows, the board and ▶️ Run', await ev(`(()=>{const r=document.querySelector('#clRun').getBoundingClientRect(),m=document.querySelector('#clMove').getBoundingClientRect(),b=document.querySelector('#clBoard').getBoundingClientRect();return r.bottom<=innerHeight&&m.height>40&&b.height>120;})()`));
  await ev(`show('room')`); await sleep(200); await shot('A10-phone-room-topbar');
  check('phone: the 🗺️ Map button fits in the top bar', await ev(`(()=>{const r=document.querySelector('#mapBtn').getBoundingClientRect(), d=document.querySelector('#setBtn').getBoundingClientRect();return r.width>=48&&d.right<=innerWidth;})()`));
  await ev(`show('room');enterDecorate();document.querySelector('[data-dt=season]').click()`); await sleep(200); await shot('C5-phone-seasons');
  check('phone: all 7 Decorate tabs and ✔ Done fit without scrolling', await ev(`(()=>{const t=document.querySelector('#decoTabs'),d=document.querySelector('#decoDone').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&d.right<=innerWidth&&[...t.children].every(b=>b.getBoundingClientRect().height>=44);})()`), await ev(`(()=>{const t=document.querySelector('#decoTabs');return [t.scrollWidth,t.clientWidth,document.querySelector('#decoDone').getBoundingClientRect().right,[...t.children].map(b=>Math.round(b.getBoundingClientRect().height))];})()`));
  await ev(`exitDecorate()`);
  check('phone: the 📒 Sticker Book button and ⚙️ fit in the room top bar', await ev(`(()=>{const b=document.querySelector('#stkBtn').getBoundingClientRect(),s=document.querySelector('#setBtn').getBoundingClientRect(),t=document.querySelector('#roomTitle').getBoundingClientRect();return b.width>=44&&s.right<=innerWidth&&t.width>=60;})()`));
  await ev(`openStickers('fidget')`); await sleep(250); await shot('D6-phone-stickers');
  check('phone: the sticker page tabs fit (two rows since v1.46), and 3 stickers fit across', await ev(`(()=>{const t=document.querySelector('#stkTabs'),g=[...document.querySelectorAll('#stkPage .stk')].slice(0,3).map(b=>b.getBoundingClientRect());return t.scrollWidth<=t.clientWidth&&g[2].top===g[0].top&&g[2].right<=innerWidth;})()`));
  await ev(`show('room');petMenu()`); await sleep(200); await shot('E11-phone-pet-menu');
  check('phone: the whole pet menu fits on screen', await ev(`[...document.querySelectorAll('#modalBody [data-pa],#modalBtns button')].every(b=>{const r=b.getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth&&r.left>=0&&(r.height>=48||!b.dataset.pa);})`));
  await ev(`petDress()`); await sleep(150); await shot('E12-phone-pet-dress');
  check('phone: the Dress-up tiles and Done fit', await ev(`(()=>{const d=[...document.querySelectorAll('#modalBtns button')].pop().getBoundingClientRect();return d.bottom<=innerHeight&&[...document.querySelectorAll('#modalBody [data-acc]')].every(b=>b.getBoundingClientRect().right<=innerWidth);})()`));
  await ev(`closeModal();show('profiles');roomModal(null)`); await sleep(200); await shot('F8-phone-new-room');
  check('phone: the New Room buddy pictures fit across', await ev(`[...document.querySelectorAll('#npStart button')].every(b=>{const r=b.getBoundingClientRect();return r.right<=innerWidth&&r.left>=0&&r.height>=48;})`));
  await ev(`closeModal();show('room')`);
  await ev(`show('fidget');setFidTab('cube')`); await sleep(300); await shot('B12-phone-cube');
  check('phone: all 6 fidget tabs fit without scrolling', await ev(`(()=>{const t=document.querySelector('#fidTabs');return t.scrollWidth<=t.clientWidth&&[...t.children].every(b=>b.getBoundingClientRect().height>=44);})()`));
  check('phone: the clicker cube fits and its buttons are 48 px or more', await ev(`(()=>{const c=cubeEl.getBoundingClientRect(),s=document.querySelector('.fid-stage').getBoundingClientRect(),b=document.querySelector('#cube .cb-btn').getBoundingClientRect();return c.top>=s.top&&c.bottom<=s.bottom&&c.right<=innerWidth&&b.width>=48;})()`));
  await ev(`setFidTab('maze')`); await sleep(300); await shot('B13-phone-maze');
  check('phone: the maze board is big enough to play', await ev('MZ.geo.cs>=36'), await ev('MZ.geo.cs'));
  await ev(`setFidTab('slime')`); await sleep(300); await shot('B14-phone-slime');
  await ev(`show('art')`); await sleep(200);
  await send('Emulation.setDeviceMetricsOverride',{width:860,height:412,deviceScaleFactor:1,mobile:true});
  await ev(`setArtView('pad')`); await sleep(300); await shot('11-phone-landscape');
  await ev(`show('cards');setCardView('make')`); await sleep(300); await shot('29-phone-landscape-cards');
  await ev(`setCardView('binder')`); await sleep(300); await shot('30-phone-landscape-binder');
  await ev(`show('soccer')`); await sleep(400); await shot('50-phone-landscape-soccer');
  await ev(`show('stage');stStart('bats')`); await sleep(4500); await shot('80-phone-landscape-stage');
  check('landscape stage: pads below Fuzzy', await ev(`STG.g.yh-STG.g.pr>stgCv.clientHeight*0.4&&stgCv.clientHeight>200`), await ev('JSON.stringify(STG.g)'));
  await ev(`show('code');clOpen('hard',3)`); await sleep(300); await shot('A28-phone-landscape-code');
  check('landscape: Code Lab board and Run button both on screen', await ev(`(()=>{const b=document.querySelector('#clBoard').getBoundingClientRect(),r=document.querySelector('#clRun').getBoundingClientRect();return b.height>150&&r.bottom<=innerHeight&&r.right<=innerWidth;})()`));
  await ev(`clOpen('challenge',7);CL.move=[...'QRQUS'];CL.prog=['4','M'];clProg()`); await sleep(200); await shot('A44-phone-landscape-challenge');
  check('landscape: Challenge puzzle fits with ▶️ Run on screen', await ev(`(()=>{const r=document.querySelector('#clRun').getBoundingClientRect(),b=document.querySelector('#clBoard').getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth&&b.height>120;})()`));
  await ev(`clOpen('move',4);CL.move=[...'2R2U'];CL.prog=['2','M'];clProg()`); await sleep(200); await shot('A37-phone-landscape-mymove');
  check('landscape: My Move puzzle shows both rows and ▶️ Run', await ev(`(()=>{const r=document.querySelector('#clRun').getBoundingClientRect(),m=document.querySelector('#clMove').getBoundingClientRect();return r.bottom<=innerHeight&&r.right<=innerWidth&&m.height>40;})()`));
  await ev(`show('fidget');setFidTab('cube')`); await sleep(300); await shot('B15-landscape-cube');
  check('landscape: all 6 fidget tabs fit without scrolling', await ev(`(()=>{const t=document.querySelector('#fidTabs');return t.scrollWidth<=t.clientWidth;})()`));
  check('landscape: the clicker cube fits and its buttons are 48 px or more', await ev(`(()=>{const c=cubeEl.getBoundingClientRect(),s=document.querySelector('.fid-stage').getBoundingClientRect(),b=document.querySelector('#cube .cb-btn').getBoundingClientRect();return c.top>=s.top&&c.bottom<=s.bottom&&c.right<=innerWidth&&b.width>=48;})()`));
  await ev(`setFidTab('maze')`); await sleep(300); await shot('B16-landscape-maze');
  check('landscape: the maze board is big enough to play', await ev('MZ.geo.cs>=24'), await ev('MZ.geo.cs'));
  await ev(`setFidTab('slime')`); await sleep(300); await shot('B17-landscape-slime');
  await ev(`show('art')`);

  console.log('Every other screen (tablet size)');
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`); await sleep(250);
  for(const t of ['popit','squish','spin','slime','cube','maze']){await ev(`show('fidget');setFidTab('${t}')`);await sleep(400);await shot('12-fidget-'+t);}
  check('fidget shelf shown', await ev(`cur==='fidget'`));
  const cats=await ev(`Object.keys(CLOSET)`);
  await ev(`show('closet')`);
  for(const c of cats){await ev(`document.querySelector('[data-cat=${c}]').click()`);await sleep(120);}
  await shot('13-closet'); check('closet has items', (await ev(`document.querySelectorAll('#closetGrid .tile').length`))>0);
  await ev(`show('room');enterDecorate()`);
  for(const t of ['mine','shop','wall','floor','season']){await ev(`document.querySelector('[data-dt=${t}]').click()`);await sleep(150);}
  check('shop has no poster for sale', await ev(`!document.querySelector('#decoGrid [data-buy=poster]')`));
  await shot('14-decorate-floors'); await ev(`exitDecorate()`);
  await ev(`settingsModal()`); await shot('15-settings');
  const appV=await ev('APP_VERSION');
  const gradleV=(fs.readFileSync(path.join(__dirname,'..','android','app','build.gradle.kts'),'utf8').match(/versionName\s*=\s*"([^"]+)"/)||[])[1];
  check('settings shows APP_VERSION', (await ev(`document.querySelector('.about').textContent`)).includes(appV));
  check('APP_VERSION matches Android versionName', appV===gradleV, [appV,gradleV]);
  // Every version check reads APP_VERSION, never a fixed number, so the next version bump doesn't break an old section (v1.85).
  const gradleC=+(fs.readFileSync(path.join(__dirname,'..','android','app','build.gradle.kts'),'utf8').match(/versionCode\s*=\s*(\d+)/)||[])[1];
  check('Android versionCode is the minor version + 1 (so it went up with versionName)', gradleC===+appV.split('.')[1]+1, [appV,gradleC]);
  await ev(`closeModal();show('profiles')`); await sleep(200); await shot('16-profiles');

  console.log('Backyard (v1.23)');
  await ev(`closeModal();stkPaused=true;P().easy=false;P().coins=500;applyEasy();show('room');goRoom(1)`); await sleep(200);
  const goBtns=()=>ev(`[...document.querySelectorAll('#roomTabs [data-go]')].map(b=>b.className.split('rt-')[1]+':'+b.dataset.go).join('|')`);
  check('her room has ⬆️ Loft, ➡️ Studio, ⬇️ Basement and ⬅️ Kitchen tabs (the Backyard is past the Kitchen since v1.91)', (await goBtns())==='up:2|right:4|down:5|left:6', await goBtns());
  await ev(`document.querySelector('#roomTabs [data-go="6"]').click()`); await sleep(250);
  await ev(`document.querySelector('#roomTabs [data-go="3"]').click()`); await sleep(250); await shot('F01-backyard');
  check('🌳 Yard opens the Backyard', await ev(`roomNo===3&&cur==='room'&&document.querySelector('#roomTitle').textContent.endsWith("'s Backyard")`));
  check('the Backyard has one ➡️ tab back to the Kitchen', (await goBtns())==='right:6', await goBtns());
  check('a new Backyard: White Picket fence, Grass, nothing placed', await ev(`P().room3.wall==='picket'&&P().room3.floor==='grass'&&document.querySelector('[data-fence=picket]')&&!P().room3.items.length`));
  check('the tree, goal, shed, easel, Fuzzy and the pet are drawn', await ev(`!!(document.querySelector('[data-tree]')&&document.querySelector('[data-hot=goal]')&&document.querySelector('[data-piece=shed]')&&document.querySelector('[data-piece=easel]')&&document.querySelector('#mascotG')&&document.querySelector('[data-hot=pet]'))`));
  await ev(`document.querySelector('#mapBtn').click()`); await sleep(150);
  await ev(`document.querySelector('[data-map="2"]').click()`); await sleep(200);
  check('the 🗺️ map takes her from the Backyard to the Loft', (await ev('roomNo'))===2);
  check('…and the Loft has one ⬇️ tab back', (await goBtns())==='down:1', await goBtns());
  await ev(`goRoom(3)`); await sleep(150);
  check('Android Back from the Backyard goes to her room', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===1`));
  await ev(`goRoom(3)`); await sleep(150);
  await ev(`handleHot('goal')`); await sleep(300);
  check('tapping the goal opens Soccer', await ev(`cur==='soccer'`));
  await ev(`document.querySelector('#scr-soccer [data-back]').click()`); await sleep(200);
  check('Back from Soccer returns to the Backyard', await ev(`cur==='room'&&roomNo===3`));
  for(const s of ['autumn','winter','spring','summer']){await ev(`seasonTest='${s}';renderRoom()`);await sleep(80);
    check(`${s}: the sky, the tree and the ground show the season`, await ev(`document.querySelector('#roomSvg [data-season="${s}"]')&&document.querySelector('#roomSvg [data-tree="${s}"]')&&document.querySelector('#roomSvg [data-ground]')`)); await shot('F02-yard-'+s);}
  await ev(`seasonTest=null;renderRoom()`);
  // Decorate: fences and ground only outside, indoor walls and floors only inside
  await ev(`enterDecorate();document.querySelector('[data-dt=wall]').click()`); await sleep(150);
  check('Walls tab in the Backyard: the 5 fences only', await ev(`(()=>{const k=[...document.querySelectorAll('#decoGrid [data-surf]')].map(t=>t.dataset.surf);return k.length===5&&k.every(id=>WALLS[id].yard);})()`));
  await ev(`document.querySelector('#decoGrid [data-surf=hedge]').click()`); await sleep(150); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('buying the Garden Hedge (15) puts it up in the Backyard only', await ev(`P().room3.wall==='hedge'&&P().owned.includes('wall:hedge')&&P().coins===485&&P().room.wall!=='hedge'&&!!document.querySelector('[data-fence=hedge]')`));
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(150);
  check('Floors tab in the Backyard: the 5 grounds only', await ev(`(()=>{const k=[...document.querySelectorAll('#decoGrid [data-surf]')].map(t=>t.dataset.surf);return k.length===5&&k.every(id=>FLOORS[id].yard);})()`));
  await ev(`document.querySelector('#decoGrid [data-surf=sand]').click()`); await sleep(150); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('buying the Sandy Beach (15) changes the ground', await ev(`P().room3.floor==='sand'&&P().coins===470`)); await shot('F03-yard-hedge-sand');
  await ev(`document.querySelector('[data-dt=season]').click()`); await sleep(150);
  check('Seasons tab in the Backyard: decorations, but no indoor walls', await ev(`document.querySelectorAll('#decoGrid [data-buy]').length>=16&&!document.querySelector('#decoGrid [data-kind=wall]')`));
  await ev(`document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  const yardFirst=await ev(`[...document.querySelectorAll('#decoGrid [data-buy]')].slice(0,8).map(t=>t.dataset.buy)`);
  check('the Shop in the Backyard lists the 8 outdoor things first', yardFirst.length===8&&(await ev(`${JSON.stringify(yardFirst)}.every(k=>DECOR[k].yard)`)), yardFirst);
  await ev(`document.querySelector('#decoGrid [data-buy=trampoline]').click()`); await sleep(150); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('buying the Trampoline (30) puts it in the Backyard', await ev(`P().room3.items.some(i=>i.type==='trampoline'&&i.placed)&&P().coins===440`));
  await ev(`document.querySelector('#decoGrid [data-buy=stringLights]').click()`); await sleep(150); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('String Lights hang on the fence, not up in the sky', await ev(`(()=>{const i=P().room3.items.find(i=>i.type==='stringLights');return i&&i.y>=340&&i.y<=420;})()`));
  await ev(`document.querySelector('[data-dt=colors]').click()`); await sleep(150);
  check('Colors tab in the Backyard: the shed, the chalkboard and (since v1.60) the bat rack', await ev(`[...document.querySelectorAll('#decoGrid [data-furn]')].every(b=>['shed','easel','rack'].includes(b.dataset.furn))&&document.querySelectorAll('#decoGrid .furn-row').length===3`));
  await ev(`document.querySelector('#decoGrid [data-furn=shed][data-fc=sky]').click()`); await sleep(150);
  check('painting the shed Sky is free and shows', await ev(`P().furn.shed==='sky'&&P().coins===425&&yardFurniture().includes(FURN_COLORS.sky.l)`));
  await ev(`exitDecorate();goRoom(1);enterDecorate();document.querySelector('[data-dt=wall]').click()`); await sleep(150);
  check('her room\'s Walls tab has no fences', await ev(`document.querySelectorAll('#decoGrid [data-surf]').length>5&&![...document.querySelectorAll('#decoGrid [data-surf]')].some(t=>WALLS[t.dataset.surf].yard)`));
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(150);
  check('her room\'s Floors tab has no grounds', await ev(`![...document.querySelectorAll('#decoGrid [data-surf]')].some(t=>FLOORS[t.dataset.surf].yard)`));
  // My Stuff is shared by all three rooms
  await ev(`exitDecorate();P().room3.items.find(i=>i.type==='trampoline').placed=false;save();goRoom(2);enterDecorate();document.querySelector('[data-dt=mine]').click()`); await sleep(150);
  await ev(`document.querySelector('#decoGrid [data-place=trampoline]').click()`); await sleep(150);
  check('a trampoline put away in the Backyard can be placed in the Loft (it moves there)', await ev(`P().room2.items.some(i=>i.type==='trampoline'&&i.placed)&&!P().room3.items.some(i=>i.type==='trampoline')`));
  await ev(`exitDecorate();goRoom(3)`);
  // every outdoor decoration draws
  const yardKeys=await ev(`Object.keys(DECOR).filter(k=>DECOR[k].yard)`);
  check('12 outdoor decorations (8, the Hay Bale and Toy Tractor since v1.36, the Ball Bucket and Ball Scoreboard since v1.60), priced 10-30, not in the Seasons tab', yardKeys.length===12&&(await ev(`Object.keys(DECOR).filter(k=>DECOR[k].yard).every(k=>DECOR[k].price>=10&&DECOR[k].price<=30&&!DECOR[k].season)`)), yardKeys);
  await ev(`{const R=P().room3;R.items=R.items.filter(i=>!DECOR[i.type].yard);for(const k of ${JSON.stringify(yardKeys)})R.items.push(Object.assign({uid:'yd'+k,type:k,placed:true},spot(k)));}save();renderRoom()`); await sleep(200); await shot('F04-yard-all');
  check('every outdoor decoration draws in the Backyard', await ev(`${JSON.stringify(yardKeys)}.every(k=>{const g=document.querySelector('#roomSvg .deco[data-uid="yd'+k+'"]');return g&&g.getBBox().width>20;})`));
  for(const w of ['picket','hedge','stoneWall','rainbowFence','batFence']){await ev(`P().room3.wall='${w}';renderRoom()`);check(`the ${w} fence draws`, await ev(`(()=>{const g=document.querySelector('[data-fence=${w}]');return g&&g.getBBox().width>900;})()`));}
  await shot('F05-yard-batfence');
  // stickers
  check('Yard Life and Happy Camper come just before the keeper stickers, on the Room & Style page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='save1')-2,STICKERS.findIndex(s=>s.id==='save1')).map(s=>s.id+':'+s.page).join()==='yard5:room,camper:room'`));
  check('5 things in the Backyard earn Yard Life; 3 outdoor things earn Happy Camper', await ev(`(()=>{const f=id=>stkDone(P(),STICKERS.find(s=>s.id===id));return f('yard5')&&f('camper');})()`));
  // save data
  const v22=await ev(`JSON.stringify(Object.assign({},DB,{version:13,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.room3;return q;})}))`);
  const v23=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(v22)})`); await sleep(300);
  check('a v1.22 backup restores with an empty Backyard (save version 14 or newer)', await ev(`DB_VERSION>=14&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.room3&&p.room3.wall==='picket'&&p.room3.floor==='grass'&&p.room3.items.length===0)`));
  await ev(`doRestore(${JSON.stringify(v23)})`); await sleep(300);
  check('a v1.23 backup keeps the Backyard\'s fence, ground and things', await ev(`(()=>{const p=DB.profiles.find(p=>p.room3.items.length);return p&&p.room3.floor==='sand'&&p.room3.items.some(i=>i.type==='slide')&&p.owned.includes('wall:hedge');})()`));
  await ev(`closeModal();{const p=DB.profiles[0];p.room3='oops';normalize(p);DB.profiles[0].room3.wall='lavender';DB.profiles[0].room3.floor='nope';}DB.activeId=DB.profiles[0].id;enterRoom();goRoom(3)`); await sleep(200);
  check('odd Backyard data is made safe (an indoor wall or unknown ground draws the picket fence and grass)', await ev(`typeof P().room3==='object'&&Array.isArray(P().room3.items)&&!!document.querySelector('[data-fence=picket]')&&document.querySelector('#roomSvg').innerHTML.includes('pGrass')`));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300); await shot('F06-phone-yard');
  check('phone: the room bar fits the 🗺️ Map button (icon only)', await ev(`(()=>{const t=document.querySelector('#scr-room .topbar');const a=document.querySelector('#mapBtn').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&a.right<=innerWidth&&a.width>=48;})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`goRoom(1)`); await sleep(200);

  console.log('Be the Keeper (v1.24)');
  // kpTo(state) skips the pauses (and the run-up, unless we want to dive during it) until the match reaches that state
  const kpTo=async st=>{const skip=st==='wind'?['ready','result']:['ready','wind','result'];
    // check and skip in one step: two separate calls let a frame slip in between and skip a result (a flaky test before v1.42)
    for(let i=0;i<120;i++){if(await ev(`KP.state==='${st}'||(${JSON.stringify(skip)}.includes(KP.state)&&(KP.timer=99),false)`))break;await sleep(50);}return ev('KP.state');};
  const kpTap=async(u,v)=>{const p=await ev(`(()=>{const r=socCv.getBoundingClientRect(),p=toScr(KP.g,${u},${v});return [r.left+p.x,r.top+p.y];})()`);
    await mouse('mousePressed',p[0],p[1]); await mouse('mouseReleased',p[0],p[1]); await sleep(50);};
  await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();P().coins=100;save();show('room');goRoom(1)`); await sleep(200);
  const kickLvl=await ev('P().soccer.level');
  await ev(`handleHot('goal')`); await sleep(400);
  check('Soccer still opens in ⚽ Kick mode, with ⚽ Kick and 🧤 Keep buttons', await ev(`cur==='soccer'&&P().soccer.mode==='kick'&&document.querySelector('[data-mode=kick]').classList.contains('on')&&!!document.querySelector('[data-mode=keep]')`));
  check('Kick mode: Mochi, Boo and Flap on the level tabs', await ev(`[...document.querySelectorAll('#socTabs [data-lvl] i')].map(i=>i.textContent).join('')==='😺👻🦇'`));
  await ev(`document.querySelector('[data-mode=keep]').click()`); await sleep(300);
  check('🧤 Keep: saved, the title changes, Hop / Bolt / Zip on the tabs, the kicker is hidden', await ev(`P().soccer.mode==='keep'&&document.querySelector('#socTitle').textContent.includes('Keeper')&&[...document.querySelectorAll('#socTabs [data-lvl] i')].map(i=>i.textContent).join('')==='🐸🤖🦊'&&document.querySelector('#socMascot').classList.contains('hidden')&&document.querySelector('#socTip').textContent.includes('Hop')`));
  for(let i=0;i<30&&!(await ev(`KP.img&&KP.img!=='none'`));i++) await sleep(100);
  check('the buddy in goal is a picture of her own buddy and outfit', await ev(`KP.img instanceof HTMLCanvasElement&&KP.imgKey===JSON.stringify(P().look)`));
  check('15 fixed shots per level, all inside the goal; Zip has some fakes', await ev(`['easy','medium','hard'].every(l=>KEEP_SHOTS[l].length===15&&KEEP_SHOTS[l].every(([u,v])=>Math.abs(u)<=0.42&&v>0.05&&v<0.95))&&KEEP_SHOTS.hard.some(s=>s[3])`));
  check('every shot is saved by diving to it', await ev(`['easy','medium','hard'].every(l=>KEEP_SHOTS[l].every(([u,v])=>{const x=clamp(u,-0.42,0.42),lift=clamp(v-0.5,0,0.35);return Math.abs(u-x)<STRIKERS[l].reach+0.035&&v>lift-0.035&&v<lift+KEEP_H2+0.035;}))`));
  check('on Medium and Hard, standing still saves at most 2 of 15 shots', await ev(`['medium','hard'].every(l=>KEEP_SHOTS[l].filter(([u,v])=>Math.abs(u)<STRIKERS[l].reach+0.035&&v<KEEP_H2+0.035).length<=2)`));
  check('Easy shots are slow (Hop), Hard shots are fast (Zip)', await ev(`STRIKERS.easy.T>2*STRIKERS.hard.T&&STRIKERS.easy.ballTap&&!STRIKERS.hard.ballTap`));
  const kc0=await ev('P().coins');
  await kpTo('fly');
  check('shot 1 is the first Easy shot', await ev(`KP.shot.u===KEEP_SHOTS.easy[0][0]&&KP.shot.v===KEEP_SHOTS.easy[0][1]`));
  await sleep(600);
  const bp=await ev(`(()=>{const r=socCv.getBoundingClientRect(),b=ballPos(KP.g,KP.shot,KP.t);return [r.left+b.x,r.top+b.y];})()`);
  await mouse('mousePressed',bp[0],bp[1]); await mouse('mouseReleased',bp[0],bp[1]); await sleep(150);
  check('Easy: tapping the flying ball dives right to it', await ev(`!!KP.tgt&&KP.tgt.x===KP.shot.u`)); await shot('G01-keep-easy-dive');
  await kpTo('result'); await sleep(150); await shot('G02-keep-saved');
  check('a save: a 🧤 dot, +1 coin and a saves count', await ev(`KP.saves[0]===true&&P().stats.saves===1&&document.querySelector('#socScore .dot').textContent==='🧤'&&P().coins===${kc0+1}`), await ev('P().coins'));
  await kpTo('fly'); await kpTo('result');
  check('no dive: Hop scores, and nothing is lost', await ev(`KP.saves[1]===false&&KP.shot.res==='goal'&&P().coins===${kc0+1}&&P().stats.saves===1`));
  await kpTo('wind'); const n3=await ev('JSON.stringify(KP.next)'); const N3=JSON.parse(n3);
  await kpTap(-N3.u-0.1,0.3);
  check('Easy: tapping the goal dives there', await ev(`!!KP.tgt&&Math.abs(KP.tgt.x-clamp(${-N3.u-0.1},-0.42,0.42))<0.02`));
  await kpTap(N3.u,N3.v);
  check('Easy: she can change her mind (a second tap moves the dive)', await ev(`Math.abs(KP.tgt.x-(${N3.u}))<0.02`));
  await kpTo('result');
  check('…and that saves it', await ev(`KP.saves[2]===true`));
  // dive on the first frame the ball flies (waiting inside the page, so a busy PC can't miss the short flight)
  const kpDiveInFlight=()=>ev(`new Promise(r=>{let n=0;const f=()=>{if(KP.state==='fly'){kpDive(KP.shot.u,KP.shot.v);r(1);return;}if(['ready','wind','result'].includes(KP.state))KP.timer=99;if(++n>900){r(0);return;}requestAnimationFrame(f);};f();})`);
  for(let i=3;i<5;i++){await kpDiveInFlight();await kpTo('result');}
  await kpTo('done'); await sleep(200); await shot('G03-keep-result');
  check('after 5 shots: the result box, best saves, a match counted', await ev(`document.querySelector('#modalTitle').textContent.includes('4 / 5 saves')&&P().soccer.keep.best.easy===4&&KP.round.easy===1`));
  check('+1 coin for each of the 4 saves', (await ev('P().coins'))===kc0+4, await ev('P().coins'));
  await ev(`closeModal();socCv.dispatchEvent(new PointerEvent('pointerdown',{clientX:5,clientY:5}))`);
  check('a tap after the match starts a new one, with the next 5 shots', await ev(`KP.state==='ready'&&KP.saves.length===0&&KP.next.u===KEEP_SHOTS.easy[5][0]&&KP.next.v===KEEP_SHOTS.easy[5][1]`));
  // Medium: one dive per shot, the team kit adds +1
  await ev(`document.querySelector('[data-lvl=medium]').click()`); await sleep(300);
  check('Medium has Bolt; the Kick level is untouched', await ev(`P().soccer.keep.level==='medium'&&P().soccer.level==='${kickLvl}'&&document.querySelector('#socTip').textContent.includes('Bolt')`));
  const kLook=await ev('JSON.stringify(P().look)');
  await ev(`P().look.top='jersey';P().look.bottom='shorts';renderSoccer()`); await sleep(200);
  const kc1=await ev('P().coins');
  await kpTo('wind'); await sleep(700); await shot('G04-keep-medium-hint');
  check('Medium: the first dive counts, a second one is ignored', await ev(`kpDive(KP.next.u,KP.next.v)===true&&kpDive(-KP.next.u,0.2)===false`));
  await kpTo('result');
  check('a Medium save with the team kit pays 2 + 1', await ev(`KP.saves[0]===true&&P().coins===${kc1+3}`), await ev('P().coins'));
  await ev(`P().look=JSON.parse(${JSON.stringify(kLook)});save()`);
  // Hard: a perfect 5/5 wins the Gold Glove (in the Backyard)
  await ev(`document.querySelector('[data-lvl=hard]').click()`); await sleep(300);
  check('Hard has Zip', await ev(`P().soccer.keep.level==='hard'&&document.querySelector('#socTip').textContent.includes('Zip')`));
  await kpTo('wind'); await sleep(500); await shot('G05-keep-hard');
  await ev(`P().soccer.keep.pay={day:'',n:0}`); // a fresh daily allowance (v1.67), so the full 5×3 is paid
  const kc2=await ev('P().coins'), perf0=await ev('P().stats.perfects');
  for(let i=0;i<5;i++){await kpTo('wind');await ev(`kpDive(KP.next.u,KP.next.v)`);await kpTo('result');}
  await kpTo('done'); await sleep(300); await shot('G06-keep-perfect');
  check('perfect 5/5 on Hard: 5×3 + 5 coins', (await ev('P().coins'))===kc2+20&&(await ev('P().stats.perfects'))===perf0+1, [kc2, await ev('P().coins')]);
  check('…wins the Gold Glove, shown in the result box', await ev(`P().soccer.keep.gloves.includes('hard')&&document.querySelector('#modalBody').textContent.includes('Gold Glove')`));
  check('the Gold Glove stands in the Backyard, in its own spot', await ev(`(()=>{const g=P().room3.items.filter(i=>i.type==='gloveGold');return g.length===1&&g[0].placed&&g[0].x===TROPHY_SPOTS.gloveGold.x&&!P().room.items.some(i=>/^glove/.test(i.type));})()`));
  check('no trophy or glove spot is behind the buddy (wall prizes like the pennants may hang above its head)', await ev(`Object.entries(TROPHY_SPOTS).every(([k,p])=>p.x+70<420||p.x-70>580||p.y>604||DECOR[k].wall&&p.y<=360)`));
  await ev(`closeModal()`);
  check('Android Back from Keep goes to the room', await ev(`window.androidBack()===true&&cur==='room'`));
  await ev(`P().soccer.keep.best.medium=5;show('room')`); await sleep(300);
  check('an earlier 5/5 on Medium gives the Silver Glove', await ev(`P().soccer.keep.gloves.includes('medium')&&P().room3.items.some(i=>i.type==='gloveSilver')`));
  await ev(`show('soccer')`); await sleep(200); await ev(`show('room')`); await sleep(200);
  check('gloves are given only once', await ev(`P().room3.items.filter(i=>/^glove/.test(i.type)).length===2&&!P().soccer.keep.gloves.includes('easy')`));
  await ev(`closeModal();goRoom(3)`); await sleep(300); await shot('G07-yard-gloves');
  check('both gloves draw in the Backyard', await ev(`P().room3.items.filter(i=>/^glove/.test(i.type)).every(i=>{const g=document.querySelector('#roomSvg .deco[data-uid="'+i.uid+'"]');return g&&g.getBBox().width>40;})`));
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`);
  check('gloves are not in the Shop', await ev(`!document.querySelector('#decoGrid [data-buy^=glove]')`)); await ev(`exitDecorate();goRoom(1)`);
  await ev(`show('soccer')`); await sleep(300);
  check('Soccer remembers Keep mode', await ev(`P().soccer.mode==='keep'&&document.querySelector('[data-mode=keep]').classList.contains('on')&&KP.state!=='off'`));
  await ev(`P().easy=true;applyEasy();P().soccer.keep.level='hard';show('room');show('soccer')`); await sleep(200);
  check('Easy mode opens Keep on Easy', await ev(`P().soccer.keep.level==='easy'&&document.querySelector('#socTip').textContent.includes('Hop')`));
  await ev(`P().easy=false;applyEasy();renderSoccer()`);
  // stickers
  check('3 keeper stickers come before the Brain Games ones, on the Soccer page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='snack8')-3,STICKERS.findIndex(s=>s.id==='snack8')).map(s=>s.id+':'+s.page).join()==='save1:soccer,save25:soccer,gloves:soccer'`));
  check('First Save is earned; Glove Case shows 2 of 3', await ev(`(()=>{const f=id=>STICKERS.find(s=>s.id===id);return stkDone(P(),f('save1'))&&stkHave(P(),f('gloves'))===2&&!stkDone(P(),f('gloves'));})()`));
  // phone
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(500); await shot('G08-phone-keep');
  check('phone: Kick, Keep, 👯 Duel and the 3 level tabs fit (icons only on the levels and Duel)', await ev(`(()=>{const t=document.querySelector('#socTabs');return t.scrollWidth<=t.clientWidth&&getComputedStyle(document.querySelector('#socTabs [data-lvl] span')).display==='none'&&document.querySelector('[data-mode=keep]').getBoundingClientRect().height>=40;})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
  await ev(`document.querySelector('[data-mode=kick]').click()`); await sleep(300);
  check('back to ⚽ Kick: the kicker shows and the keeper is Mochi, Boo or Flap again', await ev(`P().soccer.mode==='kick'&&!document.querySelector('#socMascot').classList.contains('hidden')&&document.querySelector('#socTip').textContent.includes(KEEPERS[P().soccer.level].name)&&document.querySelector('#socTitle').textContent.includes('Soccer Field')`));
  // save data
  const kv23=await ev(`JSON.stringify(Object.assign({},DB,{version:14,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.soccer.keep;delete q.soccer.mode;delete q.stats.saves;return q;})}))`);
  await ev(`P().soccer.mode='keep';save()`); const kv24=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(kv23)})`); await sleep(300);
  check('a v1.23 backup restores with Kick mode and no keeper record (save version 15 or newer)', await ev(`DB_VERSION>=15&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.soccer.mode==='kick'&&p.soccer.keep.level==='easy'&&p.soccer.keep.best.hard===0&&p.soccer.keep.gloves.length===0&&p.stats.saves===0)`));
  await ev(`doRestore(${JSON.stringify(kv24)})`); await sleep(300);
  check('a v1.24 backup keeps Keep mode, best saves, gloves and the saves count', await ev(`(()=>{const p=DB.profiles.find(p=>p.soccer.keep.gloves.length);return p&&p.soccer.mode==='keep'&&p.soccer.keep.best.hard===5&&p.soccer.keep.gloves.length===2&&p.stats.saves>=10;})()`));
  await ev(`closeModal();{const p=DB.profiles[0];p.soccer.keep='oops';p.soccer.mode=7;normalize(p);p.soccer.keep.best.hard=99;p.soccer.keep.gloves=['hard','hard','x'];normalize(p);}`);
  check('odd keeper data is made safe', await ev(`(()=>{const k=DB.profiles[0].soccer;return k.mode==='kick'&&k.keep.level==='easy'&&k.keep.best.hard===5&&k.keep.gloves.join()==='hard';})()`));
  await ev(`DB.activeId=DB.profiles[0].id;enterRoom();show('room')`); await sleep(200);

  console.log('Brain Games (v1.25)');
  await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();P().coins=100;save();show('room');goRoom(3)`); await sleep(250);
  check('the Backyard chalkboard is now a hotspot', await ev(`!!document.querySelector('#roomSvg [data-hot=brain][data-piece=easel]')`));
  await ev(`handleHot('brain')`); await sleep(300); await shot('H01-brain-menu');
  check('it opens the Brain Games menu with 8 games (2 more since v1.33, 2 more since v1.34, 🔎 since v1.90), 0 / 24 each', await ev(`cur==='brain'&&BR.view==='menu'&&[...document.querySelectorAll('#brMenu [data-game]')].map(b=>b.dataset.game).join()==='snack,memory,pop,train,word,bake,facts,search'&&[...document.querySelectorAll('#brMenu .br-n')].every(n=>n.textContent.includes('0 / 24'))`));
  // the puzzle recipes
  check('every game has 8 puzzles on each level, with different ids', await ev(`Object.keys(BRAIN_GAMES).every(g=>BRAIN_LVLS.every(l=>BRAIN_GAMES[g].puzzles[l].length===8))&&new Set(Object.keys(BRAIN_GAMES).flatMap(g=>BRAIN_LVLS.flatMap(l=>BRAIN_GAMES[g].puzzles[l].map((z,i)=>brId(g,l,i))))).size===192`));
  check('Snack Stand: every answer is one of the choices; choices are different whole numbers (3 on Easy, 4 after)', await ev(`BRAIN_LVLS.every(l=>BRAIN_GAMES.snack.puzzles[l].every((z,i)=>{const o=BRAIN_GAMES.snack.options(z,l,i),a=BRAIN_GAMES.snack.answer(z,l);return o.includes(a)&&new Set(o).size===o.length&&o.every(n=>Number.isInteger(n)&&n>=1)&&o.length===(l==='easy'?3:4);}))`));
  check('Snack Stand: Easy counts up to 10; the answer is not always in the same place', await ev(`BRAIN_GAMES.snack.puzzles.easy.every(z=>z.n>=1&&z.n<=10)&&BRAIN_LVLS.every(l=>new Set(BRAIN_GAMES.snack.puzzles[l].map((z,i)=>BRAIN_GAMES.snack.options(z,l,i).indexOf(BRAIN_GAMES.snack.answer(z,l)))).size>=2)`));
  check('Snack Stand: the Hard answers are right (boxes, change, prices)', await ev(`BRAIN_GAMES.snack.puzzles.hard.map(z=>z.a).join()==='18,7,28,14,48,19,63,6'`));
  check('Memory Match: 3 / 6 / 10 different pictures; every picture draws; her own buddy never sits with the other buddies', await ev(`BRAIN_LVLS.every((l,k)=>MEM_SETS[l].every(s=>s.length===[3,6,10][k]&&new Set(s).size===s.length&&s.every(id=>memPic(id).length>60)&&!(s.includes('me')&&s.some(x=>x.startsWith('b:')))))`));
  check('Memory Match: each board is the same every time (fixed shuffle) and holds every picture twice', await ev(`BRAIN_LVLS.every(l=>MEM_SETS[l].every((s,i)=>{const a=memDeck(l,i),b=memDeck(l,i);return a.join()===b.join()&&a.length===s.length*2&&s.every(id=>a.filter(x=>x===id).length===2);}))&&memDeck('easy',0).join()!==[...MEM_SETS.easy[0],...MEM_SETS.easy[0]].join()`));
  check('Number Pop: Easy has 3+ bubbles to pop; Hard has every factor and nothing bigger than the number', await ev(`POP_SETS.easy.every(z=>popNeed(z,'easy')>=3)&&POP_SETS.hard.every(z=>z.b.every(n=>n<=z.t)&&popNeed(z,'hard')>=6&&popNeed(z,'hard')===Array.from({length:z.t},(_,i)=>i+1).filter(n=>z.t%n===0).length)`));
  check('Number Pop: Medium pairs always work out (a lone decoy never has a partner), 2+ pairs each', await ev(`POP_SETS.medium.every(z=>{const c={};z.b.forEach(n=>c[n]=(c[n]||0)+1);return popNeed(z,'medium')>=4&&Object.keys(c).every(k=>{const n=+k,m=z.t-n;return n===m?c[n]%2===0||c[n]===1:!c[m]||c[m]===c[n];});})`));
  // Snack Stand: Easy
  await ev(`document.querySelector('#brMenu [data-game=snack]').click()`); await sleep(250); await shot('H02-snack-easy');
  check('Snack Stand opens on Easy puzzle 1 with 8 puzzle buttons and 3 answers', await ev(`BR.view==='play'&&BR.game==='snack'&&BR.lvl==='easy'&&BR.idx===0&&document.querySelectorAll('#brDots [data-pz]').length===8&&document.querySelectorAll('.br-ch').length===3&&document.querySelector('#brQ').textContent.includes('How many')`));
  const sc0b=await ev('P().coins');
  const snackRight=`document.querySelector('.br-ch[data-n="'+BRAIN_GAMES.snack.answer(BRAIN_GAMES.snack.puzzles[BR.lvl][BR.idx],BR.lvl)+'"]')`;
  await ev(`document.querySelector('.br-ch:not([data-n="'+BRAIN_GAMES.snack.answer(BRAIN_GAMES.snack.puzzles.easy[0],'easy')+'"])').click()`); await sleep(150);
  check('a wrong answer wobbles and says try again (nothing lost)', await ev(`!BR.won&&document.querySelector('.br-ch.wob')&&document.querySelector('#brMsg').textContent.includes('Try again')&&P().coins===${sc0b}`));
  await ev(`${snackRight}.click()`); await sleep(150);
  check('the right answer solves it: +2 coins, the puzzle button turns green', await ev(`BR.won&&P().brain.solved.includes('snack:e1')&&P().coins===${sc0b+2}&&document.querySelector('#brDots [data-pz="0"]').classList.contains('done')`));
  await sleep(1000); await shot('H03-snack-solved');
  check('then a box with Next', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('Puzzle 1 solved')`));
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(200);
  check('Next opens puzzle 2', await ev(`BR.idx===1&&!BR.won`));
  for(let i=1;i<8;i++){await ev(`${snackRight}.click()`);await sleep(80);if(i<7){await ev(`brPuzzle('snack','easy',${i+1})`);await sleep(60);}}
  check('all 8 Easy puzzles: 8 × 2 + the 5 level bonus', (await ev('P().coins'))===sc0b+21, await ev('P().coins'));
  await sleep(1000);
  check('the last box says every Easy puzzle is solved', await ev(`document.querySelector('#modalBody').textContent.includes('Every Easy puzzle solved')`));
  await ev(`closeModal();brPuzzle('snack','easy',0)`); await sleep(100); await ev(`${snackRight}.click()`); await sleep(100);
  check('replaying a solved puzzle is free practice (no coins)', (await ev('P().coins'))===sc0b+21);
  // Snack Stand: Medium and Hard
  await ev(`document.querySelector('#brTabs [data-lvl=medium]').click()`); await sleep(200); await shot('H04-snack-medium');
  check('the Medium tab: an order to add up, 4 answers, saved as this game\'s level', await ev(`BR.lvl==='medium'&&P().brain.level.snack==='medium'&&document.querySelectorAll('.br-ch').length===4&&document.querySelectorAll('#brQ .br-grp').length===2`));
  await ev(`document.querySelector('#brTabs [data-lvl=hard]').click()`); await sleep(200); await shot('H05-snack-hard');
  check('the Hard tab: a word problem', await ev(`BR.lvl==='hard'&&document.querySelector('#brQ').textContent.includes('boxes of 6')`));
  // Memory Match
  await ev(`brMenu()`); await sleep(150);
  check('the menu shows Snack Stand\'s Easy level done', await ev(`document.querySelector('[data-game=snack] .br-pips i').classList.contains('on')&&document.querySelector('[data-game=snack] .br-n').textContent.includes('8 / 24')`));
  await ev(`document.querySelector('#brMenu [data-game=memory]').click()`); await sleep(250);
  check('Memory Match Easy: 6 cards face down', await ev(`BR.game==='memory'&&document.querySelectorAll('.mem-card').length===6&&!document.querySelector('.mem-card.open')`));
  const pairOf=`(i=>MEM.cards.findIndex((c,k)=>k!==i&&c.id===MEM.cards[i].id))`;
  const notPair=await ev(`MEM.cards.findIndex(c=>c.id!==MEM.cards[0].id)`);
  await ev(`document.querySelector('.mem-card[data-c="0"]').click();document.querySelector('.mem-card[data-c="${notPair}"]').click()`); await sleep(150); await shot('H06-memory-miss');
  check('two different cards stay open for a moment…', await ev(`document.querySelectorAll('.mem-card.open').length===2&&MEM.lock`));
  await ev(`document.querySelector('.mem-card[data-c="${notPair===1?2:1}"]').click()`);
  check('…(a third tap waits)…', await ev(`document.querySelectorAll('.mem-card.open').length===2`));
  await sleep(1000);
  check('…then turn back over', await ev(`!document.querySelector('.mem-card.open')&&!MEM.lock`));
  const mc1=await ev('P().coins');
  await ev(`(()=>{for(let i=0;i<MEM.cards.length;i++){if(MEM.cards[i].got)continue;const j=${pairOf}(i);document.querySelector('.mem-card[data-c="'+i+'"]').click();document.querySelector('.mem-card[data-c="'+j+'"]').click();}})()`); await sleep(150); await shot('H07-memory-done');
  check('finding all 3 pairs solves it (+2)', await ev(`BR.won&&P().brain.solved.includes('memory:e1')&&P().coins===${mc1+2}&&document.querySelectorAll('.mem-card.got').length===6`));
  await ev(`closeModal();document.querySelector('#brTabs [data-lvl=hard]').click()`); await sleep(300); await shot('H08-memory-hard');
  check('Memory Hard: 20 cards in 5 columns', await ev(`document.querySelectorAll('.mem-card').length===20&&getComputedStyle(document.querySelector('.mem-grid')).gridTemplateColumns.split(' ').length===5`));
  // Number Pop
  await ev(`brMenu();document.querySelector('#brMenu [data-game=pop]').click()`); await sleep(250); await shot('H09-pop-easy');
  check('Number Pop Easy: pop every 2 (shown with dots)', await ev(`BR.game==='pop'&&document.querySelector('.pop-target b').textContent==='2'&&document.querySelectorAll('.nbub').length===7&&!!document.querySelector('.nbub .br-dots')`));
  await ev(`[...document.querySelectorAll('.nbub')].find(b=>b.querySelector('b').textContent!=='2').click()`); await sleep(100);
  check('a wrong bubble wobbles and stays', await ev(`!!document.querySelector('.nbub.wob:not(.popped)')&&POP.popped===0`));
  const pcb0=await ev('P().coins');
  await ev(`[...document.querySelectorAll('.nbub')].filter(b=>b.querySelector('b').textContent==='2').forEach(b=>b.click())`); await sleep(150);
  check('popping all four 2s solves it (+2)', await ev(`BR.won&&POP.popped===4&&P().brain.solved.includes('pop:e1')&&P().coins===${pcb0+2}`));
  await ev(`closeModal();document.querySelector('#brTabs [data-lvl=medium]').click()`); await sleep(250);
  const bub=v=>`[...document.querySelectorAll('.nbub:not(.popped)')].find(b=>b.querySelector('b').textContent==='${v}')`;
  await ev(`${bub(3)}.click()`);
  check('Medium: the first bubble is picked (glows)', await ev(`document.querySelectorAll('.nbub.sel').length===1`));
  await ev(`${bub(6)}.click()`); await sleep(100);
  check('3 + 6 isn\'t 10: both wobble, the sum is shown, nothing pops', await ev(`POP.popped===0&&!document.querySelector('.nbub.sel')&&document.querySelector('#brMsg').textContent.includes('3 + 6 = 9')`));
  await ev(`${bub(3)}.click();${bub(7)}.click()`); await sleep(100);
  check('3 + 7 = 10 pops both', await ev(`POP.popped===2&&!BR.won`));
  await ev(`${bub(6)}.click();${bub(4)}.click()`); await sleep(100); await shot('H10-pop-medium');
  check('6 + 4 pops the last pair and solves it (the lone 5 is a decoy)', await ev(`BR.won&&P().brain.solved.includes('pop:m1')`));
  await ev(`closeModal();document.querySelector('#brTabs [data-lvl=hard]').click()`); await sleep(250);
  await ev(`${bub(5)}.click()`); await sleep(100);
  check('Hard: 5 is not a factor of 12 (it says what is left over)', await ev(`POP.popped===0&&document.querySelector('#brMsg').textContent.includes('leaves 2 over')`));
  await ev(`[...document.querySelectorAll('.nbub')].filter(b=>12%Number(b.querySelector('b').textContent)===0).forEach(b=>b.click())`); await sleep(150); await shot('H11-pop-hard');
  check('popping 1, 2, 3, 4, 6 and 12 solves it', await ev(`BR.won&&POP.popped===6&&P().brain.solved.includes('pop:h1')`));
  // back, Easy mode, stickers
  await ev(`closeModal()`);
  check('Android Back: puzzle → menu', await ev(`window.androidBack()===true&&cur==='brain'&&BR.view==='menu'`));
  check('…→ the Backyard', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===3`));
  await ev(`show('brain');document.querySelector('#brMenu [data-game=pop]').click()`); await sleep(150);
  await ev(`document.querySelector('#brBack').click()`); await sleep(100);
  check('⬅ Games goes back to the menu, ⬅ Room to the room', await ev(`BR.view==='menu'&&document.querySelector('#brBack').dataset.place==='room'`)&&await ev(`(document.querySelector('#brBack').click(),cur==='room')`));
  await ev(`P().easy=true;applyEasy();show('brain')`); await sleep(200);
  check('Easy mode: every game opens on Easy, with no reading needed', await ev(`Object.values(P().brain.level).every(l=>l==='easy')`)&&await ev(`(document.querySelector('#brMenu [data-game=snack]').click(),BR.lvl==='easy'&&!document.querySelector('#brQ').textContent.includes('How many'))`));
  await shot('H12-brain-easy-mode');
  await ev(`P().easy=false;applyEasy();show('room')`);
  check('4 Brain Games stickers before the song ones, on the Code & Brain page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='songDino')-4,STICKERS.findIndex(s=>s.id==='songDino')).map(s=>s.id+':'+s.page).join()==='snack8:code,memory8:code,pop8:code,brainChamp:code'&&STK_PAGES.code.name==='Code & Brain'`));
  check('8 Snack Stand puzzles earn Snack Shop; Brain Champ shows 1 of 9 levels', await ev(`(()=>{const f=id=>STICKERS.find(s=>s.id===id);return stkDone(P(),f('snack8'))&&!stkDone(P(),f('pop8'))&&stkHave(P(),f('brainChamp'))===1;})()`));
  // phone
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await ev(`show('brain')`); await sleep(400); await shot('H13-phone-brain-menu');
  check('phone: the 3 games fit (no sideways scroll)', await ev(`(()=>{const m=document.querySelector('#brMenu');return m.scrollWidth<=m.clientWidth&&[...document.querySelectorAll('.br-game')].every(b=>b.getBoundingClientRect().right<=innerWidth);})()`));
  await ev(`P().brain.level.memory='hard';brOpen('memory')`); await sleep(300); await shot('H14-phone-memory-hard');
  check('phone: 20 Memory cards and the puzzle buttons fit the width; buttons are 48 px', await ev(`(()=>{const s=document.querySelector('.br-scroll');return s.scrollWidth<=s.clientWidth&&[...document.querySelectorAll('.mem-card')].every(c=>c.getBoundingClientRect().right<=innerWidth&&c.getBoundingClientRect().width>=56)&&document.querySelector('.br-dot').getBoundingClientRect().width>=48;})()`));
  await ev(`P().brain.level.snack='easy';brOpen('snack')`); await sleep(200); await shot('H15-phone-snack');
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room')`); await sleep(200);
  // save data
  const bv24=await ev(`JSON.stringify(Object.assign({},DB,{version:15,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.brain;return q;})}))`);
  const bv25=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(bv24)})`); await sleep(300);
  check('a v1.24 backup restores with Brain Games at the start (save version 16 or later)', await ev(`DB_VERSION>=16&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.brain&&p.brain.game==='snack'&&p.brain.solved.length===0&&Object.values(p.brain.level).every(l=>l==='easy')&&Object.keys(p.brain.level).length===Object.keys(BRAIN_GAMES).length)`));
  await ev(`doRestore(${JSON.stringify(bv25)})`); await sleep(300);
  check('a v1.25 backup keeps the puzzles solved and the levels', await ev(`(()=>{const p=DB.profiles.find(p=>p.brain.solved.length);return p&&p.brain.solved.length===12&&p.brain.solved.includes('pop:h1')&&p.brain.level.memory==='hard';})()`));
  await ev(`closeModal();{const p=DB.profiles[0];p.brain={game:'chess',level:{snack:'super',pop:7},solved:['snack:e1','snack:e1',5]};normalize(p);}`);
  check('odd Brain Games data is made safe', await ev(`(()=>{const b=DB.profiles[0].brain;return b.game==='snack'&&b.level.snack==='easy'&&b.level.pop==='easy'&&b.level.memory==='easy'&&b.solved.join()==='snack:e1';})()`));
  await ev(`DB.activeId=DB.profiles[0].id;enterRoom();show('room')`); await sleep(200);

  console.log('Stage song pack (v1.26)');
  check('8 songs: the first 3, then Neon Hearts, Stadium Clap, Dino Stomp, Rocket Launch, Moon Lullaby', await ev(`SONG_IDS.join()==='starlight,bats,sugar,neon,clap,dino,rocket,lullaby'&&SONG_IDS.every(id=>{const S=SONGS[id];return S.name&&S.icon&&S.desc&&S.scale.length===10&&S.mel.A.length===32&&S.mel.B.length===32&&/^[AB]+$/.test(S.form);})`));
  await ev(`closeModal();P().stage.level='easy';show('stage')`); await sleep(400); await shot('S01-stage-8-songs');
  check('the song list shows all 8, with no scrolling on the tablet; every button is big', await ev(`(()=>{const b=[...document.querySelectorAll('#stgSongs [data-song]')],k=document.querySelector('#stgPick');return b.length===8&&k.scrollHeight<=k.clientHeight&&b.every(x=>x.getBoundingClientRect().height>=80&&x.getBoundingClientRect().width>=180);})()`));
  const sp0=await ev('P().coins'), spb0=await ev('P().bonusGot.length');
  await ev(`document.querySelector('[data-song=dino]').click()`); await sleep(300);
  check('tapping a new song starts it', await ev(`STG.state==='play'&&STG.song==='dino'`));
  await sleep(1500); await shot('S02-stage-dino');
  await ev('stAll()'); await ev('stSkip()'); await sleep(500);
  check('Dino Stomp: every note Perfect = 3 stars, 3 × 2 coins (+10 per new card)', await ev(`P().stage.best.dino.easy.stars===3&&document.querySelector('#modalTitle').textContent.includes('Dino Stomp')`)&&(await ev('P().coins'))===sp0+6+10*((await ev('P().bonusGot.length'))-spb0), [sp0, spb0, await ev('P().coins')]);
  await ev(`closeModal();P().stage.level='hard';stStart('rocket')`); await sleep(200);
  check('Hard Rocket Launch has 3 lanes', await ev(`STG.g.n===3`));
  await ev('stAll()'); await ev('stSkip()'); await sleep(500);
  check('3 stars on Hard on a new song is saved (the Golden Mic stays one)', await ev(`P().stage.best.rocket.hard.stars===3&&allItems(P()).filter(i=>i.type==='goldenMic').length===1`));
  await ev(`closeModal();P().stage.level='medium';stStart('lullaby')`); await sleep(200); await ev('stAll()'); await ev('stSkip()'); await sleep(500);
  await ev(`closeModal();show('stage')`); await sleep(200);
  check('the song list shows the new stars', await ev(`document.querySelectorAll('[data-song=lullaby] .ss span:not(.off)').length===3&&document.querySelectorAll('[data-song=neon] .ss span:not(.off)').length===0`));
  check('Encore! still means the first 3 songs (not all 8)', await ev(`(()=>{const e=BONUS.find(b=>b.id==='encore'),one={easy:{stars:1}};return e.ok({stage:{best:{starlight:one,bats:one,sugar:one}}})&&!e.ok({stage:{best:{starlight:one,bats:one}}});})()`));
  check('4 song stickers after the Brain Games ones, on the Stage page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='songDino'),STICKERS.findIndex(s=>s.id==='songDino')+4).map(s=>s.id+':'+s.page).join()==='songDino:stage,songRocket:stage,songMoon:stage,setlist:stage'`));
  check('Dino Stomper, Lift-off! and Sweet Dreams are earned; Whole Setlist needs 3 stars on all 8', await ev(`(()=>{const f=id=>STICKERS.find(s=>s.id===id),p=P();return ['songDino','songRocket','songMoon'].every(id=>stkDone(p,f(id)))&&stkNeed(f('setlist'))===8&&!stkDone(p,f('setlist'))&&stkHave(p,f('setlist'))>=3;})()`));
  check('Whole Setlist is earned with 3 stars on every song', await ev(`(()=>{const q={stage:{best:{}}};SONG_IDS.forEach(id=>q.stage.best[id]={hard:{stars:3,score:1}});return stkDone(q,STICKERS.find(s=>s.id==='setlist'));})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await ev(`stgPickView()`); await sleep(300); await shot('S03-phone-songs');
  check('phone: the songs are 2 across and fit the width', await ev(`(()=>{const b=[...document.querySelectorAll('#stgSongs [data-song]')].map(x=>x.getBoundingClientRect());return b[0].top===b[1].top&&b[1].top<b[2].top&&b.every(r=>r.right<=innerWidth&&r.height>=48);})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room')`); await sleep(200);

  console.log('About & Gift Story (v1.22)');
  check('a new device (no rooms at the start) noted the version without a What\'s New box', await ev(`DB.settings.seenNew===APP_VERSION`));
  await ev(`show('room');settingsModal()`);
  check('Settings has a 💌 About button', await ev(`!!document.querySelector('#sAbout')`));
  await ev(`document.querySelector('#sAbout').click()`); await sleep(300);
  check('it opens the About screen and closes Settings', await ev(`cur==='about'&&document.querySelector('#modal').classList.contains('hidden')`));
  const realLocal=await ev(`JSON.stringify(window.ABOUT_LOCAL||null)`);
  check('the example About file is in the repo', fs.existsSync(path.join(__dirname,'..','web','about-local.example.js')));
  await ev(`window.ABOUT_LOCAL=undefined;renderAbout()`); await sleep(150); await shot('C01-about-generic');
  check('with no local file: the default names (or greeting), letter and signature, "made just for"', await ev(`(()=>{const t=document.querySelector('#abPage').textContent,c=document.querySelector('#abCert').textContent,N=ABOUT_DEFAULT.names;return t.includes(N.length?'Dear '+joinNames(N,'and')+',':ABOUT_DEFAULT.greeting)&&t.includes(ABOUT_DEFAULT.from)&&t.includes(ABOUT_DEFAULT.letter[0])&&c.includes('made just for')&&c.includes(N.length?joinNames(N,'&'):'you');})()`));
  const tl=await ev(`GIFT_TIMELINE.map(t=>t.v)`);
  check('the gift timeline has every version from 1.0 to APP_VERSION, in order', tl[0]==='1.0'&&tl[tl.length-1]===appV&&tl.every((v,i)=>v==='1.'+i), tl);
  check('every timeline entry has a date, icon, name and why line', await ev(`GIFT_TIMELINE.every(t=>/^\\d{4}-\\d\\d-\\d\\d$/.test(t.d)&&t.i&&t.n&&t.why)`));
  check('this version has What\'s New news', await ev(`!!(GIFT_TIMELINE[GIFT_TIMELINE.length-1].news||[]).length`));
  check('the timeline shows one row per version; this version is highlighted', await ev(`document.querySelectorAll('.ab-row').length===GIFT_TIMELINE.length&&document.querySelector('.ab-row.now').dataset.v===APP_VERSION`));
  check('the certificate shows Edition 1 of 1, the version and the start date', await ev(`(()=>{const t=document.querySelector('#abCert').textContent;return t.includes('Edition 1 of 1')&&t.includes('version '+APP_VERSION)&&t.includes('14 Nov 2026');})()`));
  await ev(`window.ABOUT_LOCAL={names:['Zip','Bean','Moss'],from:'Love, Test Cousin',letter:['Hello from the test.'],why:{'1.5':'For Zip ⚽'}};renderAbout()`); await sleep(150); await shot('C02-about-local');
  check('a local file\'s nicknames, letter and signature are used', await ev(`(()=>{const t=document.querySelector('#abPage').textContent;return t.includes('Dear Zip, Bean and Moss,')&&document.querySelector('#abCert').textContent.includes('Zip, Bean & Moss')&&t.includes('Hello from the test.')&&!t.includes(ABOUT_DEFAULT.letter[0])&&t.includes('Love, Test Cousin');})()`));
  check('a local why line replaces only its own update', await ev(`document.querySelector('.ab-row[data-v="1.5"]').textContent.includes('For Zip')&&document.querySelector('.ab-row[data-v="1.3"]').textContent.includes('Because you love to draw')`));
  await ev(`window.ABOUT_LOCAL={names:'oops',letter:[3,''],from:'  ',why:null};renderAbout()`); await sleep(100);
  check('odd local words fall back to the generic ones', await ev(`(()=>{const t=document.querySelector('#abPage').textContent,N=ABOUT_DEFAULT.names;return t.includes(N.length?'Dear '+joinNames(N,'and')+',':ABOUT_DEFAULT.greeting)&&t.includes(ABOUT_DEFAULT.letter[0])&&t.includes(ABOUT_DEFAULT.from);})()`));
  const tapBuddy=async()=>{for(let i=0;i<5;i++){await ev(`document.querySelector('#abBuddy').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`);await sleep(60);}};
  await tapBuddy();
  check('with no secret, tapping the buddy 5 times shows nothing', await ev(`document.querySelector('#abSecret').classList.contains('hidden')`));
  await ev(`window.ABOUT_LOCAL={secret:'Boop the snoot!'};renderAbout()`); await sleep(100); await tapBuddy(); await sleep(100);
  check('with a secret, tapping the buddy 5 times shows it', await ev(`!document.querySelector('#abSecret').classList.contains('hidden')&&document.querySelector('#abSecret').textContent==='Boop the snoot!'`));
  await shot('C03-about-secret');
  await ev(`window.ABOUT_LOCAL=${realLocal}||undefined;renderAbout()`);
  check('Android Back from About goes back to ⚙️ Settings, in the room (v1.86)', await ev(`window.androidBack()===true&&cur==='room'&&!!document.querySelector('#sSwitch')`));
  await ev(`closeModal()`);
  await ev(`show('about')`); await ev(`document.querySelector('#scr-about [data-back]').click()`);
  check('⬅ ⚙️ Settings from About goes back to Settings, in the room (v1.86)', await ev(`cur==='room'&&!!document.querySelector('#sSwitch')`));
  await ev(`closeModal()`);
  await ev(`show('profiles');whatsNew.wait=0;DB.settings.seenNew='1.21';whatsNew()`); await sleep(200); await shot('C04-whats-new');
  check('after an update, What\'s New shows the news once (the last 3 updates at most, the newest included)', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('New')&&document.querySelectorAll('#modalBody .wn').length===Math.min(3,GIFT_TIMELINE.filter(t=>verNum(t.v)>verNum('1.21')).length)&&document.querySelector('#modalBody').textContent.includes(GIFT_TIMELINE[GIFT_TIMELINE.length-1].n)&&DB.settings.seenNew===APP_VERSION`));
  await ev(`closeModal();whatsNew()`);
  check('it does not show again', await ev(`document.querySelector('#modal').classList.contains('hidden')`));
  await ev(`DB.settings.seenNew='';whatsNew()`); await sleep(100);
  check('an old save with no seenNew sees only this version\'s news', await ev(`document.querySelectorAll('#modalBody .wn').length===1&&document.querySelector('#modalBody').textContent.includes('v'+APP_VERSION)`));
  await ev(`closeModal()`);
  await ev(`(()=>{const b=JSON.parse(JSON.stringify(DB));b.settings.seenNew='1.0';doRestore(JSON.stringify(b));})()`); await sleep(300);
  check('restoring a backup keeps this device\'s What\'s New (no repeat)', await ev(`DB.settings.seenNew===APP_VERSION`));
  await ev(`closeModal();DB.activeId=DB.profiles[0].id;show('about')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300); await shot('C05-phone-about');
  check('phone: the certificate and letter fit the width (no sideways scroll)', await ev(`(()=>{const pg=document.querySelector('#abPage'),c=document.querySelector('#abCert').getBoundingClientRect();return pg.scrollWidth<=pg.clientWidth&&c.right<=innerWidth&&c.left>=0&&c.width>300;})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`);

  console.log('Looks, emotes & night mode (v1.27)');
  await ev(`closeModal();DB.activeId=DB.profiles[0].id;{const p=P();p.looks=[null,null,null,null];p.night={};p.stats.nights=0;p.easy=false;}show('closet')`); await sleep(200);
  check('save version 17 or later: every room has 4 empty look slots and the lights on', await ev(`DB_VERSION>=17&&DB.version===DB_VERSION&&DB.profiles.every(p=>Array.isArray(p.looks)&&p.looks.length===4&&p.night&&typeof p.night==='object')`));
  check('the Closet shows ⭐ My Looks: 4 slots and a 💾 button, all big enough', await ev(`(()=>{const s=[...document.querySelectorAll('#looksRow .lk-slot')],b=document.querySelector('#lookSave');return s.length===4&&!!b&&s.concat(b).every(x=>{const r=x.getBoundingClientRect();return r.width>=48&&r.height>=48;});})()`));
  await ev(`P().look.kind='bunny';document.querySelector('[data-look="0"]').click()`); await sleep(100);
  check('tapping an empty slot keeps the outfit there (not the buddy, face or fur)', await ev(`(()=>{const p=P(),L=p.looks[0];return !!L&&L.top===p.look.top&&L.hair===p.look.hair&&!('kind' in L)&&!('face' in L)&&!('fur' in L);})()`));
  const top0=await ev(`P().looks[0].top`);
  const otherTop=await ev(`(()=>{const p=P(),it=CLOSET.top.items.find(i=>i.id!==p.look.top);if(!p.owned.includes('top:'+it.id))p.owned.push('top:'+it.id);return it.id;})()`);
  await ev(`P().look.top=${JSON.stringify(otherTop)};P().look.kind='dino';renderCloset()`);
  await ev(`document.querySelector('[data-look="0"]').click()`); await sleep(100);
  check('tapping a full slot wears that look; the buddy stays the same', await ev(`P().look.top===${JSON.stringify(top0)}&&P().look.kind==='dino'`));
  await shot('L01-closet-looks');
  await ev(`P().look.top=${JSON.stringify(otherTop)};renderCloset();document.querySelector('#lookSave').click()`); await sleep(50);
  check('💾 makes the slots ready to save', await ev(`document.querySelector('#looksRow').classList.contains('saving')`));
  await ev(`document.querySelector('[data-look="0"]').click()`); await sleep(100);
  check('saving over a full slot asks first', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&P().looks[0].top===${JSON.stringify(top0)}`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(100);
  check('✔ Yes replaces the look', await ev(`P().looks[0].top===${JSON.stringify(otherTop)}&&!document.querySelector('#looksRow').classList.contains('saving')`));
  await ev(`P().looks[1]={top:'noSuchTop',hairColor:'noSuchColor'};window._lk=[P().look.top,P().look.hairColor];renderCloset();document.querySelector('[data-look="1"]').click()`);
  check('a look with things that do not exist changes nothing', await ev(`P().look.top===window._lk[0]&&P().look.hairColor===window._lk[1]`));
  await ev(`P().looks[1]=null;renderCloset();[1,2,3].forEach(i=>document.querySelector('[data-look="'+i+'"]').click())`);
  check('Fashionista is earned with 4 looks kept', await ev(`P().looks.every(Boolean)&&stkDone(P(),STICKERS.find(s=>s.id==='looks4'))`));
  check('2 looks stickers after the song ones, on the Room & Style page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='looks4'),STICKERS.findIndex(s=>s.id==='looks4')+2).map(s=>s.id+':'+s.page).join()==='looks4:room,night1:room'`));
  await ev(`P().look.kind='bunny';roomNo=1;show('room')`); await sleep(200);
  await ev(`mascotTap()`); await sleep(100);
  check('tapping the buddy shows 4 big emote buttons', await ev(`(()=>{const b=[...document.querySelectorAll('#emoteBar [data-emote]')];return !document.querySelector('#emoteBar').classList.contains('hidden')&&b.map(x=>x.dataset.emote).join()==='wave,dance,laugh,nap'&&b.every(x=>x.getBoundingClientRect().height>=48&&x.getBoundingClientRect().width>=48);})()`));
  await ev(`document.querySelector('[data-emote=dance]').click()`); await sleep(150); await shot('L02-emote-dance');
  check('💃 Dance makes the buddy dance and say so', await ev(`document.querySelector('#mascotG').classList.contains('em-dance')&&document.querySelector('#bubble').textContent.includes('Dance')&&!!document.querySelector('#emoteFx')`));
  await ev(`document.querySelector('[data-emote=nap]').click()`); await sleep(100);
  check('💤 Nap switches to the nap (one emote at a time)', await ev(`(()=>{const c=document.querySelector('#mascotG').classList;return c.contains('em-nap')&&!c.contains('em-dance');})()`));
  await sleep(3400);
  check('the emote ends by itself', await ev(`![...document.querySelector('#mascotG').classList].some(c=>c.startsWith('em-'))`));
  // 💃 her saved dances in the room (v1.80, section 48)
  const rmOn=`[...document.querySelector('#mascotG').classList].filter(c=>c.startsWith('rm-')).join()`;
  await ev(`P().dance.slots=['hhbchhbj',null,'swwwpcjo'];P().dance.music='beat';RD.n=0;mascotTap();document.querySelector('[data-emote=dance]').click()`); await sleep(120);
  check('💃 with saved dances: the buddy dances 💾 1 (its first move, no old wiggle)', await ev(`${rmOn}==='rm-h'&&!document.querySelector('#mascotG').classList.contains('em-dance')&&document.querySelector('#bubble').textContent.includes('Dance 1')&&RD.t.length===9`), await ev(rmOn));
  check('the room move really animates (2D, on the SVG buddy)', await ev(`getComputedStyle(document.querySelector('#mascotG')).animationName==='rmHop'`), await ev(`getComputedStyle(document.querySelector('#mascotG')).animationName`));
  await ev(`document.querySelector('[data-emote=dance]').click()`); await sleep(120);
  check('the next 💃 dances the next saved one (skipping the empty slot)', await ev(`${rmOn}==='rm-s'&&document.querySelector('#bubble').textContent.includes('Dance 3')`), await ev(rmOn));
  await sleep(1250);
  check('…and moves on with the beat (beat 3 = Wiggle)', await ev(`${rmOn}==='rm-w'`), await ev(rmOn));
  await ev(`renderRoom()`); await sleep(650);
  check('a redraw of the room keeps the dance going', await ev(`RD.t.length===9&&/^rm-/.test(${rmOn})`), await ev(rmOn));
  await ev(`document.querySelector('[data-emote=wave]')||mascotTap();document.querySelector('[data-emote=wave]').click()`); await sleep(100);
  check('another emote stops the dance at once', await ev(`RD.t.length===0&&${rmOn}===''&&document.querySelector('#mascotG').classList.contains('em-wave')`), await ev(rmOn));
  await ev(`RD.n=0;mascotTap();document.querySelector('[data-emote=dance]').click();show('closet')`); await sleep(100);
  check('leaving the room stops the dance', await ev(`RD.t.length===0`));
  await ev(`show('room')`); await sleep(150);
  await ev(`DB.settings.sound=false;RD.n=0;mascotTap();document.querySelector('[data-emote=dance]').click()`); await sleep(120);
  check('with the sound off she still dances', await ev(`${rmOn}==='rm-h'`), await ev(rmOn));
  await ev(`DB.settings.sound=true`); await sleep(8*577+300);
  check('the dance ends by itself after 8 beats', await ev(`RD.t.length===0&&${rmOn}===''`), await ev(rmOn));
  { // read from the file: a file:// page can't read its own CSS rules
    const ks=fs.readFileSync(__dirname+'/../web/app.css','utf8').match(/@keyframes rm\w+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g)||[];
    check('the room moves are 2D with no % (SVG): no rotateX/rotateY', ks.length===9&&ks.every(k=>!/rotate[XY3]|translate[XY]?\([^)]*%/.test(k)), ks.length);
  }
  await ev(`P().dance.music='starlight';RD.n=0;mascotTap();document.querySelector('[data-emote=dance]').click()`); await sleep(120);
  check('with a Stage song picked: the dance goes at the song\'s speed, and the 8 beats after the intro have melody notes', await ev(`(()=>{const b=buildSong('starlight','easy');
    return document.querySelector('#mascotG').style.getPropertyValue('--bt')===b.beat.toFixed(3)+'s'&&b.first===8*b.beat&&b.notes.some(n=>n.t>=b.first&&n.t<b.first+8*b.beat);})()`));
  await ev(`P().dance.music='beat'`);
  await ev(`RD.n=0;mascotTap();document.querySelector('[data-emote=dance]').click()`); await sleep(80);
  await ev(`enterDecorate()`);
  check('decorating stops a dance', await ev(`RD.t.length===0&&${rmOn}===''`), await ev(rmOn));
  await ev(`P().dance.slots=[null,null,null];RD.n=0`);
  check('decorating hides the emote buttons and the 🌙 button', await ev(`document.querySelector('#emoteBar').classList.contains('hidden')&&document.querySelector('#nightBtn').classList.contains('hidden')`));
  await ev(`exitDecorate()`);
  check('the 🌙 button is in the room corner, big enough', await ev(`(()=>{const r=document.querySelector('#nightBtn').getBoundingClientRect();return !document.querySelector('#nightBtn').classList.contains('hidden')&&r.width>=48&&r.height>=48;})()`));
  await ev(`{const p=P();p.room.items.push({uid:'lavaT',type:'lava',x:700,y:560,placed:true});}document.querySelector('#nightBtn').click()`); await sleep(200); await shot('L03-night-room');
  check('🌙 turns the lights off in this room only, and is saved', await ev(`P().night[1]===true&&!P().night[2]&&JSON.parse(localStorage.getItem(SAVE_KEY)).profiles.find(q=>q.id===P().id).night[1]===true`));
  check('the room is dimmed, with the window at night and a lamp glowing', await ev(`!!document.querySelector('#roomSvg .night mask')&&!!document.querySelector('#roomSvg .night [fill="url(#ngGlow-pink)"]')&&document.querySelector('#nightBtn').textContent==='☀️'`));
  check('the dark layer lets taps through to the room', await ev(`getComputedStyle(document.querySelector('#roomSvg .night')).pointerEvents==='none'`));
  check('Night Owl is earned', await ev(`P().stats.nights===1&&stkDone(P(),STICKERS.find(s=>s.id==='night1'))`));
  await ev(`goRoom(2)`); await sleep(150);
  check('the Loft still has the lights on', await ev(`!document.querySelector('#roomSvg .night')&&document.querySelector('#nightBtn').textContent==='🌙'`));
  await ev(`document.querySelector('#nightBtn').click()`); await sleep(150); await shot('L04-night-loft');
  check('the Loft at night: its pendant lamp glows', await ev(`!!document.querySelector('#roomSvg .night [fill="url(#ngGlow-warm)"]')`));
  await ev(`goRoom(3);document.querySelector('#nightBtn').click()`); await sleep(150); await shot('L05-night-yard');
  check('the Backyard at night has the moon and stars', await ev(`!!document.querySelector('#roomSvg .night')&&P().night[3]===true`));
  await ev(`goRoom(1)`); await sleep(100);
  check('back in her room, it is still night', await ev(`!!document.querySelector('#roomSvg .night')`));
  await ev(`enterDecorate()`);
  check('decorating turns the dark off while moving things', await ev(`!document.querySelector('#roomSvg .night')`));
  await ev(`exitDecorate();document.querySelector('#nightBtn').click()`); await sleep(100);
  check('☀️ turns the lights back on', await ev(`!P().night[1]&&!document.querySelector('#roomSvg .night')`));
  await ev(`{const p=P();p.room.items=p.room.items.filter(i=>i.uid!=='lavaT');}save()`);
  const bv26=await ev(`JSON.stringify(Object.assign({},DB,{version:16,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.looks;delete q.night;return q;})}))`);
  const bv27=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(bv26)})`); await sleep(300);
  check('a v1.26 backup restores with empty looks and the lights on (save version 17 or later)', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.looks.length===4&&p.looks.every(l=>l===null)&&Object.keys(p.night).length===0)`));
  await ev(`closeModal();doRestore(${JSON.stringify(bv27)})`); await sleep(300);
  check('a v1.27 backup keeps the looks and the night rooms', await ev(`(()=>{const p=DB.profiles[0];return p.looks.every(Boolean)&&p.night[2]===true&&p.night[3]===true;})()`));
  await ev(`closeModal();{const p=DB.profiles[0];p.looks='lots';p.night={1:'yes',2:true,7:true};normalize(p);}`);
  check('odd looks and night data are made safe', await ev(`(()=>{const p=DB.profiles[0];return p.looks.length===4&&p.looks.every(l=>l===null)&&JSON.stringify(p.night)==='{"2":true}';})()`));
  await ev(`DB.activeId=DB.profiles[0].id;roomNo=1;show('closet')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300); await shot('L06-phone-closet');
  check('phone: the looks row fits the width', await ev(`[...document.querySelectorAll('#looksRow > *')].every(x=>{const r=x.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})`));
  await ev(`show('room');mascotTap()`); await sleep(200); await shot('L07-phone-emotes');
  check('phone: the emote buttons and 🌙 fit on the screen', await ev(`[...document.querySelectorAll('#emoteBar .em-btn'),document.querySelector('#nightBtn')].every(x=>{const r=x.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=48;})`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`);

  console.log('Gifts & room layouts (v1.28)');
  await ev(`closeModal();if(DB.profiles.length<2){const q=newProfile('Gifty');normalize(q);DB.profiles.push(q);}
    {const A=DB.profiles[0],B=DB.profiles[1];DB.activeId=A.id;[A,B].forEach(p=>{p.gifts=[];p.stats.gifts=0;p.presets={1:[null,null,null],2:[null,null,null],3:[null,null,null]};p.easy=false;});A.coins=30;}
    save();roomNo=1;show('room')`); await sleep(200);
  const nmA=await ev(`DB.profiles[0].name`), idB=await ev(`DB.profiles[1].id`), coinsB=await ev(`DB.profiles[1].coins`);
  check('save version 18: every room has a gift inbox and 3 layout slots per room', await ev(`DB_VERSION>=18&&DB.version===DB_VERSION&&DB.profiles.every(p=>Array.isArray(p.gifts)&&[1,2,3].every(k=>p.presets[k].length===3))`));
  await ev(`settingsModal()`);
  check('Settings has 🎁 Give a gift', await ev(`!!document.querySelector('#sGift')`));
  await ev(`document.querySelector('#sGift').click()`); await sleep(100); await shot('GF01-give-what');
  check('it shows 5 / 10 / 20 coins', await ev(`[...document.querySelectorAll('#gvGrid [data-gk^="coins:"]')].map(b=>b.dataset.gk).join()==='coins:5,coins:10,coins:20'`));
  check('posters and prizes can not be given', await ev(`!giftable({type:'poster',placed:false})&&!giftable({type:'trophyGold',placed:false})&&!giftable({type:'gloveGold',placed:false})&&giftable({type:'plant',placed:false})&&!giftable({type:'plant',placed:true})`));
  await ev(`document.querySelector('[data-gk="coins:10"]').click()`); await sleep(100);
  check('then it asks who: every other room, not this one', await ev(`(()=>{const w=[...document.querySelectorAll('#gvWho [data-to]')].map(b=>b.dataset.to);return w.length===DB.profiles.length-1&&!w.includes(P().id)&&w.includes(${JSON.stringify(idB)})&&[...document.querySelectorAll('#gvWho .btn')].every(b=>b.getBoundingClientRect().height>=48);})()`));
  await ev(`document.querySelector('[data-to="${idB}"]').click()`); await sleep(100);
  check('then ✔ / ✖ to be sure (nothing sent yet)', await ev(`document.querySelector('#modalTitle').textContent.includes('Give')&&P().coins===30&&DB.profiles[1].gifts.length===0`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(100);
  check('✔ sends 10 coins: they leave this room and wait in the other room\'s inbox', await ev(`(()=>{const B=DB.profiles[1],g=B.gifts[0];return P().coins===20&&B.gifts.length===1&&g.kind==='coins'&&g.n===10&&g.from===${JSON.stringify(nmA)}&&B.coins===${coinsB};})()`));
  check('Kind Heart is earned', await ev(`P().stats.gifts===1&&stkDone(P(),STICKERS.find(s=>s.id==='gift1'))`));
  await ev(`P().coins=3;giveModal();document.querySelector('[data-gk="coins:5"]').click()`); await sleep(100);
  check('coins she does not have can not be given', await ev(`!document.querySelector('#gvWho')&&P().coins===3`));
  await ev(`closeModal();P().coins=20;P().room.items.push({uid:'gvT',type:'plant',placed:false});enterDecorate();decoTab='mine';renderDecoGrid()`);
  check('My Stuff starts with a 🎁 Give a gift tile', await ev(`document.querySelector('#decoGrid .tile').dataset.give==='1'`));
  await ev(`document.querySelector('#decoGrid [data-give]').click()`); await sleep(100);
  await ev(`document.querySelector('[data-gk="decor:gvT"]').click()`); await sleep(50); await ev(`document.querySelector('[data-to="${idB}"]').click()`); await sleep(50);
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(100);
  check('a decoration from My Stuff is given: it leaves her stuff', await ev(`!allItems(P()).some(i=>i.uid==='gvT')&&DB.profiles[1].gifts[1].kind==='decor'&&DB.profiles[1].gifts[1].type==='plant'`));
  await ev(`exitDecorate();DB.activeId=${JSON.stringify(idB)};roomNo=1;show('room')`); await sleep(200); await shot('GF02-gift-waiting');
  check('the other room shows a wrapped gift pile with a 2 on it', await ev(`(()=>{const g=document.querySelector('#roomSvg [data-hot=gift]');return !!g&&g.textContent.trim()==='2';})()`));
  await ev(`document.querySelector('#roomSvg [data-hot=gift] rect').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(150); await shot('GF03-gift-open');
  check('tapping it opens the first gift: from who, with confetti, coins added', await ev(`document.querySelector('#modalTitle').textContent.includes(${JSON.stringify(nmA)})&&!!document.querySelector('.confetti')&&P().coins===${coinsB}+10&&P().gifts.length===1`));
  await ev(`closeModal();giftOpen()`); await sleep(100);
  check('the decoration gift goes into the room; no gifts left', await ev(`P().gifts.length===0&&P().room.items.some(i=>i.type==='plant'&&i.placed)&&!document.querySelector('#roomSvg [data-hot=gift]')`));
  await ev(`closeModal();P().gifts=[{id:'zz',kind:'decor',type:'fromTheFuture',from:'Z',badge:'⭐'}];renderRoom()`);
  check('a gift from a newer app waits, unopened and not shown', await ev(`!document.querySelector('#roomSvg [data-hot=gift]')&&P().gifts.length===1`));
  // layouts
  await ev(`{const p=P();p.gifts=[];p.room.items=p.room.items.filter(i=>i.placed);p.room.items.push({uid:'lyA',type:'lava',x:700,y:560,placed:true},{uid:'lyB',type:'beanbag',x:300,y:600,placed:true});p.room.wall='lavender';}enterDecorate();decoTab='layouts';renderDecoGrid()`); await sleep(100);
  check('Decorate has a 🏠 Layouts tab with 3 empty slots', await ev(`!!document.querySelector('#decoTabs [data-dt=layouts]')&&document.querySelectorAll('#decoGrid [data-lay-save]').length===3&&!document.querySelector('#decoGrid [data-lay-load]')`));
  const placedN=await ev(`P().room.items.filter(i=>i.placed).length`);
  await ev(`document.querySelector('#decoGrid [data-lay-save="0"]').click()`); await sleep(100); await shot('GF04-layouts');
  check('saving keeps the wall, floor and every placed thing with its spot', await ev(`(()=>{const L=P().presets[1][0];return !!L&&L.wall==='lavender'&&L.items.length===${placedN}&&L.items.some(i=>i.uid==='lyA'&&i.x===700&&i.y===560);})()`));
  check('the slot now has a picture and 📂 Load', await ev(`!!document.querySelector('#decoGrid [data-lay-load="0"]')&&!!document.querySelector('#decoGrid .tile.lay svg')`));
  check('Interior Designer is earned', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='layout1'))`));
  await ev(`{const p=P(),a=p.room.items.find(i=>i.uid==='lyA');a.x=200;a.y=650;const b=p.room.items.find(i=>i.uid==='lyB');p.room.items=p.room.items.filter(i=>i!==b);p.room2.items.push(b);if(!p.owned.includes('wall:midnight'))p.owned.push('wall:midnight');p.room.wall='midnight';p.room.items.push({uid:'lyC',type:'plant',x:500,y:650,placed:true});}renderRoom();renderDecoGrid()`);
  await ev(`document.querySelector('#decoGrid [data-lay-load="0"]').click()`); await sleep(50);
  check('loading asks first', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&P().room.wall==='midnight'`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(100);
  check('✔ puts the room back: spots, the wall, and a thing moved to the Loft comes back', await ev(`(()=>{const p=P(),a=p.room.items.find(i=>i.uid==='lyA'),b=p.room.items.find(i=>i.uid==='lyB');return a.x===700&&a.y===560&&a.placed&&!!b&&b.placed&&!p.room2.items.some(i=>i.uid==='lyB')&&p.room.wall==='lavender';})()`));
  check('things added since go to My Stuff', await ev(`P().room.items.find(i=>i.uid==='lyC').placed===false`));
  await ev(`{const p=P();p.room.items=p.room.items.filter(i=>i.uid!=='lyA');}layoutLoad(P(),0)`); await sleep(100);
  check('a thing given away since is skipped (and she is told)', await ev(`P().room.items.some(i=>i.uid==='lyB'&&i.placed)&&document.querySelector('#toast').textContent.includes('not here')`));
  await ev(`document.querySelector('#decoGrid [data-lay-save="0"]').click()`); await sleep(50);
  check('saving over a layout asks first', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('Save over')`));
  await ev(`closeModal();goRoom(2)`); await sleep(100);
  check('each room has its own layouts', await ev(`document.querySelectorAll('#decoGrid [data-lay-save]').length===3&&!document.querySelector('#decoGrid [data-lay-load]')`));
  await ev(`exitDecorate();goRoom(1)`);
  check('the Kind Heart and Interior Designer stickers come after the looks ones, on the Room & Style page', await ev(`STICKERS.slice(STICKERS.findIndex(s=>s.id==='gift1'),STICKERS.findIndex(s=>s.id==='gift1')+2).map(s=>s.id+':'+s.page).join()==='gift1:room,layout1:room'`));
  // save data
  await ev(`DB.profiles[1].gifts=[{id:'g1',kind:'coins',n:5,from:'Test',badge:'⭐',at:1}]`);
  const gv27=await ev(`JSON.stringify(Object.assign({},DB,{version:17,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.gifts;delete q.presets;return q;})}))`);
  const gv28=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(gv27)})`); await sleep(300);
  check('a v1.27 backup restores with no gifts and empty layouts (save version 18 or later)', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.gifts.length===0&&[1,2,3].every(k=>p.presets[k].every(l=>l===null)))`));
  await ev(`closeModal();doRestore(${JSON.stringify(gv28)})`); await sleep(300);
  check('a v1.28 backup keeps waiting gifts and layouts', await ev(`DB.profiles[1].gifts.length===1&&DB.profiles[1].presets[1][0]!==null`));
  await ev(`closeModal();{const p=DB.profiles[0];p.gifts=[{id:'a',kind:'coins',n:'7',from:5},{kind:'coins',n:5},{id:'b',kind:'decor'},{id:'c',kind:'coins',n:-3},'x',{id:'d',kind:'coins',n:500}];p.presets={1:'no',2:[{wall:'x',floor:'y',items:[{uid:'u',type:'plant',x:'9'},null]},7],9:[]};normalize(p);}`);
  check('odd gift and layout data is made safe', await ev(`(()=>{const p=DB.profiles[0];return p.gifts.map(g=>g.id+g.n).join()==='a7,d100'&&p.gifts[0].from==='5'&&p.presets[1].every(l=>l===null)&&p.presets[2][0].items.length===1&&p.presets[2][0].items[0].x===9&&p.presets[2][1]===null&&!('9' in p.presets);})()`));
  await ev(`DB.activeId=DB.profiles[0].id;roomNo=1;show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  await ev(`giveModal()`); await sleep(150); await shot('GF05-phone-give');
  check('phone: the gift box fits the screen', await ev(`(()=>{const r=document.querySelector('#gvGrid').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})()`));
  await ev(`closeModal();enterDecorate();decoTab='layouts';renderDecoGrid();document.querySelector('#decoTabs [data-dt=layouts]').scrollIntoView()`); await sleep(150); await shot('GF06-phone-layouts');
  check('phone: the 🏠 Layouts tab can be reached and the slots fit', await ev(`(()=>{const t=document.querySelector('#decoTabs [data-dt=layouts]').getBoundingClientRect();return t.right<=innerWidth&&t.width>=44&&[...document.querySelectorAll('#decoGrid .tile.lay')].every(x=>x.getBoundingClientRect().right<=innerWidth);})()`));
  await ev(`exitDecorate()`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`);

  console.log('Shop filters & big dreams (v1.29)');
  await ev(`closeModal();DB.activeId=DB.profiles[0].id;{const p=P();p.easy=false;p.dream='';}roomNo=1;closetCat='top';themePick.closet='all';themePick.shop='all';show('closet')`); await sleep(200);
  check('save version 19: every room has a dream goal (none yet)', await ev(`DB_VERSION>=19&&DB.version===DB_VERSION&&DB.profiles.every(p=>typeof p.dream==='string')`));
  check('every theme in the list names a real item', await ev(`Object.keys(THEME_OF).every(k=>{const [c,id]=k.split(':');return c==='decor'?!!DECOR[id]:!!(CLOSET[c]&&CLOSET[c].items.some(i=>i.id===id));})`));
  check('Closet tops show theme chips (All first, Emo and Dino among them, no Dreams), all big enough', await ev(`(()=>{const c=[...document.querySelectorAll('#closetGrid [data-theme]')].map(b=>b.dataset.theme);return c[0]==='all'&&c.includes('emo')&&c.includes('dino')&&!c.includes('dream')&&document.querySelector('#closetGrid [data-theme=all]').classList.contains('on')&&[...document.querySelectorAll('#closetGrid .chip')].every(b=>b.getBoundingClientRect().height>=48);})()`));
  const allTops=await ev(`document.querySelectorAll('#closetGrid .tile').length`);
  await ev(`document.querySelector('#closetGrid [data-theme=emo]').click()`); await sleep(100); await shot('H01-closet-emo');
  check('🦇 Emo shows only the emo tops', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()==='batSweater,tee,zip'&&document.querySelector('#closetGrid [data-theme=emo]').classList.contains('on')`), await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).join()`));
  await ev(`document.querySelector('#closetGrid [data-theme=dino]').click()`); await sleep(50);
  check('🦕 Dino shows the dino hoodie (Pack 2) and the Dino Nugget Tee (Pack 4)', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()==='dinoHoodie,nuggetTee'`));
  // 🐮 Farm has a top but no arm warmers (Dino has Claw Mitts since v1.58)
  await ev(`document.querySelector('#closetGrid [data-theme=farm]').click()`); await sleep(50);
  await ev(`[...document.querySelectorAll('#closetTabs [data-cat]')].find(b=>b.dataset.cat==='arms').click()`); await sleep(50);
  check('a tab with nothing of that theme goes back to All', await ev(`themePick.closet==='all'&&document.querySelectorAll('#closetGrid .tile').length===CLOSET.arms.items.length`));
  await ev(`closetCat='top';themePick.closet='all';renderCloset()`);
  check('✨ All shows every top again', await ev(`document.querySelectorAll('#closetGrid .tile').length===${allTops}&&${allTops}===CLOSET.top.items.length`));
  await ev(`show('room');enterDecorate();decoTab='shop';renderDecoGrid()`); await sleep(100);
  check('the Shop has chips too, with ⭐ Dreams and 🌳 Outdoor', await ev(`(()=>{const c=[...document.querySelectorAll('#decoGrid [data-theme]')].map(b=>b.dataset.theme);return c[0]==='all'&&c.includes('dream')&&c.includes('yard')&&c.includes('stage');})()`));
  await ev(`document.querySelector('#decoGrid [data-theme=dream]').click()`); await sleep(100); await shot('H02-shop-dreams');
  check('⭐ Dreams shows the 5 big dreams, 60–100 coins, with a star', await ev(`(()=>{const t=[...document.querySelectorAll('#decoGrid [data-buy]')];return t.map(x=>x.dataset.buy).join()==='canopyBed,arcade,castleBunk,rocketHouse,aquarium'&&t.every(x=>x.classList.contains('dream'))&&t.every(x=>{const d=DECOR[x.dataset.buy];return d.price>=60&&d.price<=100;});})()`));
  check('only big dreams cost more than 40', await ev(`Object.values(DECOR).filter(d=>d.price>40).every(d=>d.dream)&&Object.values(DECOR).filter(d=>d.dream).length===5`));
  check('every big dream draws (no broken numbers)', await ev(`['canopyBed','arcade','castleBunk','rocketHouse','aquarium'].every(k=>{const s=DECOR[k].d();return s.length>200&&!/NaN|undefined/.test(s);})`));
  check('the arcade and the aquarium glow at night', await ev(`!!NIGHT_GLOW.arcade&&!!NIGHT_GLOW.aquarium`));
  await ev(`P().coins=10;document.querySelector('#decoGrid [data-buy=canopyBed]').click()`); await sleep(100);
  check('tapping a dream she can not afford offers ⭐ Save up', await ev(`document.querySelector('#modalTitle').textContent.includes('Save up for Canopy Bed')&&P().coins===10`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(100); await shot('H03-saving-for');
  check('the chips are not squashed under the bar', await ev(`[...document.querySelectorAll('#decoGrid .chip')].every(c=>{const r=c.getBoundingClientRect(),g=document.querySelector('#decoGrid .chips').getBoundingClientRect();return r.height>=48&&g.height>=r.height;})`));
  check('⭐ Save up! sets the goal; the Shop shows a Saving for bar (10 / 100)', await ev(`P().dream==='canopyBed'&&(()=>{const b=document.querySelector('#decoGrid .dream-bar');return !!b&&b.textContent.includes('Canopy Bed')&&b.textContent.includes('10 / 100')&&b.textContent.includes('90 more');})()`));
  await ev(`document.querySelector('#decoGrid [data-buy=canopyBed]').click()`); await sleep(100);
  check('tapping the same dream again just says how many more', await ev(`document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#toast').textContent.includes('90')`));
  await ev(`document.querySelector('#decoGrid [data-dream-stop]').click()`); await sleep(50);
  check('✖ stops saving for it', await ev(`P().dream===''&&!document.querySelector('#decoGrid .dream-bar')`));
  await ev(`P().dream='arcade';P().coins=200;renderDecoGrid()`);
  check('with enough coins the bar says she can get it now', await ev(`document.querySelector('#decoGrid .dream-bar').textContent.includes('get it now')`));
  await ev(`document.querySelector('#decoGrid [data-buy=arcade]').click()`); await sleep(100);
  check('then tapping it is a normal buy', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalTitle').textContent.includes('Arcade')`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].pop().click()`); await sleep(150);
  check('buying it puts it in the room, costs 80 and clears the goal', await ev(`P().coins===120&&curRoom(P()).items.some(i=>i.type==='arcade'&&i.placed)&&P().dream===''`));
  check('Dream Come True is earned (Room & Style page)', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='dream1'))&&STICKERS.find(s=>s.id==='dream1').page==='room'`));
  await ev(`exitDecorate()`); await sleep(100); await shot('H04-arcade-room');
  await ev(`P().easy=true;applyEasy();enterDecorate();decoTab='shop';renderDecoGrid()`); await sleep(100);
  check('Easy mode: chips are icons only, 56 px', await ev(`(()=>{const c=document.querySelector('#decoGrid .chip');return getComputedStyle(c.querySelector('span')).display==='none'&&c.getBoundingClientRect().height>=56;})()`));
  await ev(`exitDecorate();P().easy=false;applyEasy()`);
  const hv28=await ev(`JSON.stringify(Object.assign({},DB,{version:18,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.dream;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(hv28)})`); await sleep(300);
  check('a v1.28 backup restores with no dream goal (save version 19 or later)', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.dream==='')`));
  await ev(`closeModal();{const p=DB.profiles[0];p.dream=5;normalize(p);window._d1=p.dream;p.dream='noSuchThing';}`);
  check('odd dream data is made safe', await ev(`window._d1===''&&dreamOf(DB.profiles[0])===''`));
  await ev(`DB.profiles[0].dream='aquarium';DB.activeId=DB.profiles[0].id;show('room');enterDecorate();decoTab='shop';renderDecoGrid()`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300); await shot('H05-phone-shop');
  check('phone: the chips and the Saving for bar fit the width', await ev(`(()=>{const c=document.querySelector('#decoGrid .chips').getBoundingClientRect(),b=document.querySelector('#decoGrid .dream-bar').getBoundingClientRect();return c.right<=innerWidth&&b.right<=innerWidth&&b.left>=0;})()`));
  await ev(`exitDecorate();DB.profiles[0].dream=''`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`);

  console.log('Grown-up helpers (v1.30)');
  await ev(`closeModal();delete window.AndroidBridge;DB.activeId=DB.profiles[0].id;{const p=P();p.easy=false;p.speak=null;p.stats.snaps=0;}DB.settings.lastBackup=0;save();roomNo=1;show('room')`); await sleep(200);
  check('save version 20 or newer: Read to me follows Easy mode everywhere; the device has a last-backup time', await ev(`DB_VERSION>=20&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.speak===null||typeof p.speak==='boolean')&&typeof DB.settings.lastBackup==='number'`));
  await ev(`settingsModal()`);
  check('Settings shows "Last backup: never" for the grown-up', await ev(`document.querySelector('#bkLast').textContent==='💾 Last backup: never'`));
  check('in this browser there is no Read to me switch (no Android voice and no voice built into the device)', await ev(`!document.querySelector('#sSpeak')`));
  await ev(`closeModal();downloadFile('{}')`); await sleep(200);
  check('saving a backup file notes the time', await ev(`Date.now()-DB.settings.lastBackup<5000`));
  await ev(`settingsModal()`);
  check('…and Settings says today', await ev(`document.querySelector('#bkLast').textContent==='💾 Last backup: today'`));
  await ev(`closeModal();DB.settings.lastBackup=Date.now()-12*86400000-1000;settingsModal()`);
  check('12 days later it says 12 days ago', await ev(`document.querySelector('#bkLast').textContent==='💾 Last backup: 12 days ago'`));
  await ev(`closeModal();DB.settings.lastBackup=Date.now()-86400000-1000;settingsModal()`);
  check('one day later it says yesterday', await ev(`document.querySelector('#bkLast').textContent.endsWith('yesterday')`));
  const lb=await ev(`DB.settings.lastBackup`);
  await ev(`closeModal();(()=>{const b=JSON.parse(JSON.stringify(DB));b.settings.lastBackup=5;doRestore(JSON.stringify(b));})()`); await sleep(300);
  check('restoring a backup keeps the last-backup time of this device', await ev(`DB.settings.lastBackup===${lb}`));
  // a pretend Android wrapper
  await ev(`closeModal();window._said=[];window._img=null;window._bk=null;window.AndroidBridge={speak(t){window._said.push(t);},saveImage(b,n){window._img={b,n};},saveBackup(t,n){window._bk=n;}};DB.settings.lastBackup=0;DB.activeId=DB.profiles[0].id;show('room')`); await sleep(150);
  await ev(`downloadFile('{}')`);
  check('on Android, the backup time waits until the file is really saved', await ev(`window._bk&&DB.settings.lastBackup===0`));
  await ev(`backupSaved()`);
  check('…and is noted when the wrapper says it was saved', await ev(`DB.settings.lastBackup>0`));
  await ev(`settingsModal()`);
  check('on Android, Settings has 🔊 Read to me; off when Easy mode is off', await ev(`document.querySelector('#sSpeak').textContent.includes('OFF')`));
  await ev(`closeModal();P().easy=true;applyEasy();settingsModal()`);
  check('Read to me is on by default in Easy mode', await ev(`document.querySelector('#sSpeak').textContent.includes('ON')&&readOn(P())`));
  await ev(`window._said=[];document.querySelector('#sSpeak').click()`); await sleep(50);
  check('the switch turns it off (and stays off in Easy mode)', await ev(`P().speak===false&&!readOn(P())&&document.querySelector('#sSpeak').textContent.includes('OFF')`));
  await ev(`document.querySelector('#sSpeak').click()`); await sleep(50);
  check('…and on again', await ev(`P().speak===true&&readOn(P())`));
  await ev(`closeModal();P().easy=false;applyEasy();window._said=[];document.querySelector('#decoBtn').click()`); await sleep(50);
  check('with it on, tapping 🛋️ Decorate says "Decorate" (no emoji)', await ev(`window._said[window._said.length-1]==='Decorate'`), await ev(`JSON.stringify(window._said)`));
  await ev(`decoTab='shop';themePick.shop='all';renderDecoGrid();document.querySelector('#decoGrid [data-buy=plant]').click()`); await sleep(50);
  check('a Shop tile says its name', await ev(`window._said.includes('Happy Plant')`));
  await ev(`closeModal();exitDecorate();window._said=[];document.querySelector('#roomSvg [data-hot=closet]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
  check('a room hotspot that opens a screen says what to do there (v1.70: the Closet\'s line, not just "Closet")', await ev(`window._said[0]===spkClean(SPK_FIXED.closet)`), await ev(`JSON.stringify(window._said)`));
  await ev(`show('room');document.body.insertAdjacentHTML('beforeend','<button id="tSpk">✨ Hello</button>');window._said=[];window._s0=STG.state;cur='stage';STG.state='play';document.querySelector('#tSpk').click()`); await sleep(50);
  check('it never talks during a song', await ev(`window._said.length===0`));
  await ev(`STG.state=window._s0;cur='room';spkLast=''`);
  await ev(`document.querySelector('#tSpk').click();document.querySelector('#tSpk').click()`); await sleep(50);
  check('a double tap says it once', await ev(`window._said.join()==='Hello'`));
  await ev(`P().speak=false;window._said=[];document.querySelector('#tSpk').click();document.querySelector('#tSpk').remove()`); await sleep(50);
  check('with it off, nothing is said', await ev(`window._said.length===0`));
  // snapshots
  check('the 📷 button sits under 🌙, big enough', await ev(`(()=>{const a=document.querySelector('#nightBtn').getBoundingClientRect(),b=document.querySelector('#roomSnapBtn').getBoundingClientRect();return b.top>=a.bottom&&b.width>=48&&b.height>=48&&!document.querySelector('#roomSnapBtn').classList.contains('hidden');})()`));
  await ev(`enterDecorate()`);
  check('decorating hides 📷', await ev(`document.querySelector('#roomSnapBtn').classList.contains('hidden')`));
  await ev(`exitDecorate();mascotTap()`);
  await ev(`document.querySelector('#roomSnapBtn').click()`); for(let i=0;i<40&&!(await ev(`!!window._img`));i++) await sleep(100);
  const img=await ev(`window._img&&{n:window._img.n,len:window._img.b.length,head:window._img.b.slice(0,8)}`);
  check('📷 saves the room as a PNG picture through the wrapper', !!img&&img.head==='iVBORw0K'&&img.len>20000&&/^hangout-.+-room-\d{4}-\d\d-\d\d\.png$/.test(img.n), img&&[img.n,img.len,img.head]);
  check('the picture really shows the room (not blank), 1500 × 1050', await ev(`new Promise(r=>{const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(750,200,1,1).data,w=g.getImageData(30,30,1,1).data;r(i.width===1500&&i.height===1050&&!(d[0]===35&&d[1]===27&&d[2]===46)&&!(w[0]===35&&w[1]===27&&w[2]===46));};i.onerror=()=>r(false);i.src='data:image/png;base64,'+window._img.b;})`));
  fs.writeFileSync(OUT+'/I02-room-snapshot.png',Buffer.from(await ev(`window._img.b`),'base64')); // the saved picture itself
  check('Say Cheese! is earned', await ev(`P().stats.snaps===1&&stkDone(P(),STICKERS.find(s=>s.id==='snap1'))&&STICKERS[71].id==='snap1'&&STICKERS[71].page==='art'`));
  await ev(`window._img=null;{const p=P();if(!p.cards.length){p.cards.push({id:'tc1',no:1,at:Date.now(),look:Object.assign({},p.look),stage:'spot',frame:'sparkle',title:'',name:'Fuzzy'});}cardModal(p.cards[0]);}`); await sleep(100);
  check('a photocard has 📷 Save picture', await ev(`[...document.querySelectorAll('#modalBtns .btn')].some(b=>b.textContent.includes('Save picture'))`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>b.textContent.includes('Save picture')).click()`); for(let i=0;i<40&&!(await ev(`!!window._img`));i++) await sleep(100);
  check('…which saves the card as a PNG, and the card stays open', await ev(`!!window._img&&window._img.b.startsWith('iVBORw0K')&&/^hangout-card-\\d{3}-/.test(window._img.n)&&!document.querySelector('#modal').classList.contains('hidden')`), await ev(`window._img&&window._img.n`));
  await ev(`closeModal();delete window.AndroidBridge`);
  // save data
  const hv29=await ev(`JSON.stringify(Object.assign({},DB,{version:19,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.speak;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(hv29)})`); await sleep(300);
  check('a v1.29 backup restores with Read to me following Easy mode (save version 20 or newer)', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.speak===null)`));
  await ev(`closeModal();{const p=DB.profiles[0];p.speak='yes';normalize(p);}`);
  check('odd Read to me data is made safe', await ev(`DB.profiles[0].speak===null`));
  await ev(`DB.activeId=DB.profiles[0].id;show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  await ev(`settingsModal()`); await sleep(100); await shot('I01-phone-settings');
  check('phone: the 📷 button and the last-backup line fit', await ev(`(()=>{const b=document.querySelector('#roomSnapBtn').getBoundingClientRect(),t=document.querySelector('#bkLast').getBoundingClientRect();return b.right<=innerWidth&&b.bottom<=innerHeight&&t.right<=innerWidth;})()`));
  await ev(`closeModal()`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`show('room')`);

  console.log('Room tweaks (v1.31)');
  // two standing things and two wall things, overlapping; the one touched last must come to the front
  await ev(`(()=>{const p=P(),R=p.room;p.coins=500;goRoom(1);R.items.push({uid:'tfA',type:'plant',x:300,y:600,placed:true},{uid:'tfB',type:'lava',x:310,y:600,placed:true},
    {uid:'tfC',type:'lights',x:300,y:200,placed:true},{uid:'tfD',type:'lights',x:310,y:205,placed:true});enterDecorate();})()`); await sleep(150);
  const decoOrder=()=>ev(`[...roomSvg.querySelectorAll('.deco')].map(g=>g.dataset.uid).filter(u=>/^tf/.test(u)).join()`);
  check('things start in list order', (await decoOrder())==='tfC,tfD,tfA,tfB', await decoOrder());
  await ev(`dragDeco('tfA',300,600)`); await sleep(100);
  check('touching the back thing brings it to the front (drawn last, saved last)', (await decoOrder())==='tfC,tfD,tfB,tfA'&&await ev(`P().room.items[P().room.items.length-1].uid==='tfA'&&JSON.parse(localStorage.getItem('hangoutRoom.v1')).profiles.find(q=>q.id===DB.activeId).room.items.pop().uid==='tfA'`), await decoOrder());
  await ev(`dragDeco('tfC',300,200)`); await sleep(100);
  check('…and a wall thing too (still behind the standing things)', (await decoOrder())==='tfD,tfC,tfB,tfA', await decoOrder());
  check('the buddy is drawn in front of decorations standing behind it', await ev(`(()=>{const k=[...roomSvg.children];return k.indexOf(document.querySelector('#mascotG').closest('.fixed'))>k.indexOf(roomSvg.querySelector('.deco[data-uid="tfA"]'));})()`));
  // put tfB away and move it to the start of the list, so My Stuff's lava tile finds it first
  await ev(`(()=>{const R=P().room,it=R.items.find(i=>i.uid==='tfB');it.placed=false;R.items.splice(R.items.indexOf(it),1);R.items.unshift(it);renderRoom();document.querySelector('[data-dt=mine]').click();})()`); await sleep(100);
  await ev(`document.querySelector('#decoGrid [data-place="lava"]').click()`); await sleep(100);
  check('placing from My Stuff puts it last in the list, and it is drawn by where it stands (v1.39)', await ev(`(()=>{const R=P().room,b=R.items.find(i=>i.uid==='tfB');return R.items[R.items.length-1]===b;})()`)&&(await decoOrder())===(await ev(`P().room.items.find(i=>i.uid==='tfB').y>=600`)?'tfD,tfC,tfA,tfB':'tfD,tfC,tfB,tfA'), await decoOrder());
  await ev(`exitDecorate();P().room.items=P().room.items.filter(i=>!/^tf/.test(i.uid));save();renderRoom()`);
  for(const [w,h,easy] of [[360,740,false],[360,740,true],[412,860,false]]){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
    await ev(`P().easy=${easy};P().name='Testy';goRoom(2);applyEasy()`); await sleep(300);
    const bar=await ev(`(()=>{const t=document.querySelector('#roomTitle'),bs=[...document.querySelectorAll('#scr-room .topbar .btn')].map(b=>b.getBoundingClientRect()).filter(r=>r.width>0);return {tw:Math.round(t.getBoundingClientRect().width),full:t.scrollWidth<=t.clientWidth,minB:Math.round(Math.min(...bs.map(b=>b.width))),fit:bs.every(b=>b.right<=innerWidth)};})()`);
    check(`phone ${w}px${easy?' (Easy)':''}: the room name shows in full and the buttons are 48 px+`, bar.full&&bar.tw>=150&&bar.minB>=48&&bar.fit, bar);
    if(w===360&&!easy) await shot('J01-phone-room-bar');
  }
  await ev(`P().easy=false;goRoom(1);applyEasy()`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  check('tablet: the room bar is still one row', await ev(`(()=>{const t=document.querySelector('#roomTitle').getBoundingClientRect(),b=document.querySelector('#setBtn').getBoundingClientRect();return Math.abs(t.top+t.height/2-(b.top+b.height/2))<8;})()`));

  console.log('Speed check (v1.32)');
  // A busy test room: 30 things in each room, with every moving decoration, so the numbers are a worst case.
  await ev(`(()=>{const p=P();p.easy=false;p.night={};const keys=Object.keys(DECOR).filter(k=>!DECOR[k].art&&!DECOR[k].award);
    rooms(p).forEach((R,ri)=>{for(let i=0;i<30;i++){const k=i<4?['lava','lights','lightstick','speaker'][i]:keys[(i*7+ri*11)%keys.length];
      R.items.push({uid:'sp'+ri+'_'+i,type:k,x:100+(i*29)%800,y:DECOR[k].wall?200:560,placed:true});}});save();show('room');goRoom(1);})()`); await sleep(300);
  check('no decoration or room uses SVG <animate> (it redraws the whole room every frame)',
    await ev(`Object.keys(DECOR).every(k=>!/<animate/.test(DECOR[k].d({})))&&!/<animate/.test(furniture()+loftFurniture()+yardFurniture())&&!roomSvg.querySelector('animate,animateTransform,animateMotion')`));
  const idleAnims=`document.getAnimations().filter(a=>a.effect&&a.effect.getComputedTiming().iterations===Infinity&&a.effect.target&&roomSvg.contains(a.effect.target))`;
  // (the separate rotate/scale/translate properties make Chrome redraw every frame even when stepped: use transform)
  check('every endless animation in the room moves in steps (only a few redraws a second), with transform or opacity',
    await ev(`(()=>{const A=${idleAnims};return A.length>=6&&A.every(a=>/^steps\\(/.test(getComputedStyle(a.effect.target).animationTimingFunction)
      &&a.effect.getKeyframes().every(k=>!('rotate' in k||'scale' in k||'translate' in k)));})()`),
    await ev(`${idleAnims}.map(a=>a.animationName+':'+getComputedStyle(a.effect.target).animationTimingFunction)`));
  const blob=()=>ev(`getComputedStyle(roomSvg.querySelector('.an-lava1')).transform`);
  const lava1=await blob(); await sleep(1000);
  check('…and the lava lamp still bubbles', lava1!==await blob(), lava1);
  check('Shop tiles stay still (no moving pictures in the grid)', await ev(`(enterDecorate(),decoTab='shop',renderDecoGrid(),!document.getAnimations().some(a=>document.querySelector('#decoGrid').contains(a.effect&&a.effect.target)))`));
  await ev(`$('#decoGrid').firstElementChild.dataset.mark='1'`);
  await ev(`dragDeco('sp0_5',420,520)`); await sleep(100);
  check('moving a thing while the Shop is open does not rebuild the Shop', await ev(`$('#decoGrid').firstElementChild.dataset.mark==='1'&&Math.round(P().room.items.find(i=>i.uid==='sp0_5').x)===420`));
  await ev(`exitDecorate()`); await sleep(100);
  check('the main loop rests on the room screen', await ev(`loopOn===false`));
  await ev(`show('soccer')`); await sleep(150);
  check('…and runs again on a game screen', await ev(`loopOn===true`));
  await ev(`show('room')`); await sleep(150);
  check('…and rests again after it', await ev(`loopOn===false`));
  await ev(`closetCat='top';show('closet')`); await sleep(150);
  const wearId=await ev(`(()=>{const p=P();const it=CLOSET.top.items.find(i=>isOwned(p,'top',i)&&i.id!==p.look.top);return it&&it.id;})()`);
  await ev(`$('#closetGrid').querySelector('.tile').dataset.mark='1';$('#closetGrid').querySelector('[data-id="${wearId}"]').click()`); await sleep(100);
  check('wearing something you own only redraws the buddy (not every tile)', await ev(`P().look.top==='${wearId}'&&$('#closetGrid').querySelector('.tile').dataset.mark==='1'&&$('#closetGrid').querySelector('.tile.on').dataset.id==='${wearId}'&&$('#closetMascot').innerHTML===Object.assign(document.createElement('div'),{innerHTML:mascotSVG(P().look)}).innerHTML`));
  await ev(`show('room')`);
  // Timings with the CPU slowed 6× (about a modest tablet). Each is the middle of 5 tries, from the call to the next
  // drawn frame. The limits are loose on purpose: they catch a big slowdown, not small changes between runs.
  await send('Performance.enable'); await send('Emulation.setCPUThrottlingRate',{rate:6});
  await ev(`window.__t=async f=>{const t=performance.now();f();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));return performance.now()-t;}`);
  const timed=[['Room',`goRoom(1)`,`goRoom(2)`],['Loft',`goRoom(2)`,`goRoom(1)`],['Backyard',`goRoom(3)`,`goRoom(1)`],
    ['Closet (open)',`show('closet')`,`show('room')`],['Closet (change tab)',`closetCat=closetCat==='top'?'legs':'top';renderCloset()`,`show('closet')`],
    ['Closet (wear an item)',`$('#closetGrid').querySelector('.tile:not(.on):not(.locked)').click()`,`show('closet')`],
    ['Shop (open Decorate)',`decoTab='shop';enterDecorate()`,`show('room');exitDecorate()`],['Shop (change tab)',`decoTab=decoTab==='shop'?'mine':'shop';renderDecoGrid()`,`show('room');if(!decorating)enterDecorate()`],
    ['Sticker Book',`show('stickers')`,`exitDecorate();show('room')`]];
  const speed=[];
  for(const [name,run,setup] of timed){const ts=[];for(let i=0;i<5;i++){await ev(setup);await sleep(80);ts.push(await ev(`__t(()=>{${run}})`));}
    ts.sort((a,b)=>a-b);speed.push([name,Math.round(ts[2])]);}
  const busy=async setup=>{await ev(setup);await sleep(700);const m=async()=>(await send('Performance.getMetrics')).metrics.find(x=>x.name==='TaskDuration').value;
    const a=await m();await sleep(2500);return Math.round((await m()-a)*1000/2.5);};
  const idleRoom=await busy(`show('room');goRoom(1)`);
  // what keeps the page busy, shown if the check below fails
  const idleWhy=await ev(`({music:!!DB.settings.music,loop:loopOn,anims:document.getAnimations().filter(a=>a.playState==='running').map(a=>(a.animationName||a.constructor.name)+'@'+(a.effect&&a.effect.target?(a.effect.target.id||a.effect.target.getAttribute('class')||a.effect.target.tagName):'?'))})`);
  const idleCloset=await busy(`show('closet')`);
  await send('Emulation.setCPUThrottlingRate',{rate:1}); await ev(`show('room')`);
  console.log('     CPU slowed 6×:'); speed.forEach(([n,t])=>console.log(`       ${n.padEnd(24)} ${t} ms`));
  console.log(`       Room, doing nothing      ${idleRoom} ms of work per second`); console.log(`       Closet, doing nothing    ${idleCloset} ms of work per second`);
  check('every screen above opens in under 1.5 s with the CPU slowed 6×', speed.every(([n,t])=>t<1500), speed);
  check('a room doing nothing keeps the CPU mostly free (under 500 ms of work per second, slowed 6×)', idleRoom<500&&idleCloset<500, {idleRoom,idleCloset,idleWhy});
  await ev(`(()=>{const p=P();rooms(p).forEach(R=>{R.items=R.items.filter(i=>!/^sp\\d_/.test(i.uid));});save();goRoom(1);})()`);

  console.log('Pattern Train + Word Builder (v1.33)');
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`P().easy=false;applyEasy();show('brain')`); await sleep(200);
  check('Pattern Train: every wagon is a known color / shape / number, one ❓ per train, the answer is a choice, choices are different',
    await ev(`BRAIN_LVLS.every(l=>TR_PUZ[l].every(z=>{const q=trList(z.s),o=trList(z.o);const ok=t=>l==='easy'?!!TR_COLORS[t]:l==='medium'?t.length===2&&!!TR_SHAPES[t[0]]&&!!TR_COLORS[t[1]]:/^\\d+$/.test(t);
      return q.filter(t=>t==='?').length===1&&q.every(t=>t==='?'||ok(t))&&o.every(ok)&&o.includes(z.a)&&new Set(o).size===o.length&&o.length>=3;}))`));
  check('Pattern Train: on Easy and Medium only the answer makes the train repeat', await ev(`['easy','medium'].every(l=>TR_PUZ[l].every(z=>{const q=trList(z.s);
    const per=a=>{const f=q.map(t=>t==='?'?a:t);for(let p=1;p<=f.length/2;p++)if(f.every((t,i)=>i<p||t===f[i-p]))return p;return 0;};
    return per(z.a)>0&&trList(z.o).filter(a=>a!==z.a).every(a=>!per(a));}))`));
  check('Pattern Train: the Hard answers are right, 4 choices each, each has a hint', await ev(`TR_PUZ.hard.map(z=>z.a).join()==='10,10,18,32,36,18,13,6'&&TR_PUZ.hard.every(z=>z.h&&trList(z.o).length===4)`));
  check('Word Builder: Easy shows the first letter among 3; Medium words have 3 letters; Hard 5 or more; every picture draws',
    await ev(`WB_PUZ.easy.every(z=>{const o=trList(z.o);return o.length===3&&new Set(o).size===3&&o.includes(z.w[0]);})&&WB_PUZ.medium.every(z=>z.w.length===3)&&WB_PUZ.hard.every(z=>z.w.length>=5)
      &&BRAIN_LVLS.every(l=>WB_PUZ[l].every(z=>/^[A-Z]+$/.test(z.w)&&wbPic(z.pic).length>(/^[a-z]:/.test(z.pic)?80:20)))`));
  check('Word Builder: the tiles hold every letter of the word plus the extras, the same order every time',
    await ev(`['medium','hard'].every(l=>WB_PUZ[l].every((z,i)=>{const t=wbTiles(z,l,i);return t.join()===wbTiles(z,l,i).join()&&t.length===z.w.length+z.x.length&&[...z.w].every(c=>t.filter(x=>x===c).length>=[...z.w].filter(x=>x===c).length);}))`));
  // play Pattern Train Easy 1: a wrong wagon, then the right one
  await ev(`document.querySelector('#brMenu [data-game=train]').click()`); await sleep(200);
  const tc0=await ev('P().coins');
  check('Pattern Train opens on Easy puzzle 1 with a train and 3 wagons to pick', await ev(`BR.game==='train'&&BR.lvl==='easy'&&BR.idx===0&&!!document.querySelector('#brQ .tr-train')&&document.querySelectorAll('#brBoard .tr-ch').length===3&&document.querySelector('.tr-ch[data-t=b]').getAttribute('aria-label')==='blue'`));
  await shot('K01-pattern-train-easy');
  await ev(`document.querySelector('.tr-ch[data-t=y]').click()`); await sleep(100);
  check('a wrong wagon only wobbles', await ev(`!BR.won&&!P().brain.solved.includes('train:e1')`));
  await ev(`document.querySelector('.tr-ch[data-t=b]').click()`); await sleep(150);
  check('the right wagon solves it (+2) and fills the gap', await ev(`BR.won&&P().brain.solved.includes('train:e1')&&P().coins===${tc0+2}&&!document.querySelector('#brQ .tr-train').textContent.includes('?')`));
  await ev(`closeModal();brPuzzle('train','medium',6)`); await sleep(150); await shot('K02-pattern-train-medium');
  await ev(`brPuzzle('train','hard',3)`); await sleep(150);
  await ev(`document.querySelector('.br-ch[data-t="24"]').click()`); await sleep(100);
  check('Hard: a wrong number shows a hint', await ev(`document.querySelector('#brMsg').textContent.includes('double')`));
  await shot('K03-pattern-train-hard');
  // Word Builder
  await ev(`show('brain');document.querySelector('#brMenu [data-game=word]').click()`); await sleep(200);
  const wc0=await ev('P().coins');
  check('Word Builder opens on Easy: a picture and 3 letters', await ev(`BR.game==='word'&&BR.lvl==='easy'&&document.querySelectorAll('#brBoard .wb-tile').length===3&&document.querySelector('#brQ .wb-pic').getAttribute('aria-label')==='apple'`));
  await shot('K04-word-easy');
  await ev(`document.querySelector('.wb-tile[data-c=M]').click()`); await sleep(80);
  await ev(`document.querySelector('.wb-tile[data-c=A]').click()`); await sleep(150);
  check('the first letter solves it (+2) and shows the word', await ev(`BR.won&&P().brain.solved.includes('word:e1')&&P().coins===${wc0+2}&&document.querySelector('.wb-word').textContent==='Apple'`));
  await ev(`closeModal();brPuzzle('word','medium',0)`); await sleep(150);
  check('Medium: 3 slots and 5 tiles', await ev(`document.querySelectorAll('.wb-slot').length===3&&document.querySelectorAll('.wb-tile').length===5`));
  await ev(`document.querySelector('.wb-tile[data-c=A]').click()`); await sleep(80);
  check('a letter out of order wobbles and fills nothing', await ev(`WB.got===0&&!document.querySelector('.wb-slot.on')`));
  for(const c of 'CAT'){await ev(`document.querySelector('.wb-tile[data-c=${c}]:not(.used)').click()`); await sleep(60);}
  check('C-A-T spells it and solves it', await ev(`BR.won&&P().brain.solved.includes('word:m1')&&[...document.querySelectorAll('.wb-slot')].map(x=>x.textContent).join('')==='CAT'`));
  await shot('K05-word-medium');
  await ev(`closeModal();brPuzzle('word','hard',5)`); await sleep(150);
  for(const c of 'SOCCER'){await ev(`document.querySelector('.wb-tile[data-c=${c}]:not(.used)').click()`); await sleep(60);}
  check('Hard: SOCCER (two Cs) spells and solves', await ev(`BR.won&&P().brain.solved.includes('word:h6')`));
  await ev(`closeModal();brPuzzle('word','hard',7)`); await sleep(150); await shot('K06-word-hard');
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`brPuzzle('train','easy',7)`); await sleep(200); await shot('K07-phone-train');
  check('phone: the train fits the screen', await ev(`document.querySelector('#brQ .tr-train').getBoundingClientRect().right<=innerWidth`));
  await ev(`brPuzzle('word','hard',7)`); await sleep(200); await shot('K08-phone-word');
  check('phone: no tile spills off the screen', await ev(`[...document.querySelectorAll('.wb-tile')].every(b=>b.getBoundingClientRect().right<=innerWidth)`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  check('2 new stickers on the Code & Brain page', await ev(`(a=>a.slice(a.indexOf('train8'),a.indexOf('train8')+2).join())(STICKERS.filter(s=>s.page==='code').map(s=>s.id))==='train8,word8'`));
  check('Brain Champ still counts only the first 3 games', await ev(`(()=>{const p=JSON.parse(JSON.stringify(P()));p.brain.solved=[];BRAIN_LVLS.forEach(l=>['train','word'].forEach(g=>BRAIN_GAMES[g].puzzles[l].forEach((z,i)=>p.brain.solved.push(brId(g,l,i)))));return stkHave(p,STICKERS.find(s=>s.id==='brainChamp'))===0;})()`));
  await ev(`{const p=DB.profiles[0];p.brain={game:'word',level:{snack:'hard',train:'medium',word:'nope'},solved:['word:e1']};normalize(p);}`);
  check('saved game and levels for the new games are kept; odd ones are made safe', await ev(`(()=>{const b=DB.profiles[0].brain;return b.game==='word'&&b.level.train==='medium'&&b.level.word==='easy'&&b.level.snack==='hard';})()`));
  await ev(`show('room')`);

  console.log('Fraction Bakery + Fact Cards (v1.34)');
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`closeModal();P().easy=false;applyEasy();show('brain')`); await sleep(200);
  check('the menu shows 8 games and a 📇 My Fact Cards button (0 / 24)', await ev(`[...document.querySelectorAll('#brMenu [data-game]')].map(b=>b.dataset.game).join()==='snack,memory,pop,train,word,bake,facts,search'&&document.querySelector('#factsBtn').textContent.includes('0 / 24')`));
  check('Fraction Bakery Easy: the answer is a choice, 3 different choices, each treat has the right number of pieces, and the uneven ones really are uneven',
    await ev(`FB_PUZ.easy.every(z=>{const o=fbOpts(z);return o.length===3&&new Set(o).size===3&&o.includes(String(z.n))&&o.every(x=>(fbTreat(z.k,parseInt(x,10),!x.endsWith('u')).match(/data-sl=/g)||[]).length===parseInt(x,10));})
      &&[2,3,4].every(n=>{const a=FB_UNEVEN.round[n],s=a.map((x,i)=>(i+1<n?a[i+1]:a[0]+360)-x),c=[0,...FB_UNEVEN.bar[n],1],w=c.slice(1).map((x,i)=>x-c[i]);
        return a.length===n&&s.every(x=>x>0)&&s.reduce((p,x)=>p+x,0)===360&&new Set(s).size>1&&w.length===n&&w.every(x=>x>0)&&new Set(w.map(x=>x.toFixed(3))).size>1;})`));
  check('Fraction Bakery Medium: a/b of n pieces is always a whole number of pieces; Hard answers are right',
    await ev(`FB_PUZ.medium.every(z=>z.a>0&&z.a<z.b&&Number.isInteger(z.a*z.n/z.b))&&FB_PUZ.hard.map(z=>z.a).join()==='5,3,6,12,6,2,12,25'`));
  check('Fact Cards: every puzzle has a topic, 3 different answers (in a fixed order) and a full card; the answer moves around',
    await ev(`BRAIN_LVLS.every(l=>FACT_PUZ[l].every((z,i)=>{const o=factOpts(z,l,i);return FACT_TOPICS[z.t]&&o.length===3&&new Set(o).size===3&&o.includes(z.a)&&o.join()===factOpts(z,l,i).join()&&z.card.i&&z.card.n&&z.card.f.length>20;})
      &&new Set(FACT_PUZ[l].map((z,i)=>factOpts(z,l,i).indexOf(z.a))).size>=2)&&FACT_PUZ.easy.every((z,i)=>factOpts(z,'easy',i).every(x=>factPic(x).length>20))`));
  check('…all 3 topics appear on every level', await ev(`BRAIN_LVLS.every(l=>Object.keys(FACT_TOPICS).every(t=>FACT_PUZ[l].some(z=>z.t===t)))`));
  // Fraction Bakery Easy 1
  await ev(`document.querySelector('#brMenu [data-game=bake]').click()`); await sleep(200);
  const fb0=await ev('P().coins');
  check('Fraction Bakery opens on Easy with 2 bunnies and 3 treats', await ev(`BR.game==='bake'&&BR.lvl==='easy'&&document.querySelector('.fb-friends').textContent==='🐰🐰'&&document.querySelectorAll('.fb-ch').length===3`));
  await shot('L01-bakery-easy');
  await ev(`document.querySelector('.fb-ch[data-o=\"2u\"]').click()`); await sleep(100);
  check('the uneven treat wobbles and says why', await ev(`!BR.won&&document.querySelector('#brMsg').textContent.includes('not the same size')`));
  await ev(`document.querySelector('.fb-ch[data-o=\"2\"]').click()`); await sleep(150);
  check('the even halves solve it (+2)', await ev(`BR.won&&P().brain.solved.includes('bake:e1')&&P().coins===${fb0+2}`));
  // Medium 3: toppings on 3/4
  await ev(`closeModal();brPuzzle('bake','medium',2)`); await sleep(150);
  check('Medium: a pizza in 4 pieces and ✔ Done', await ev(`document.querySelectorAll('.fb-big [data-sl]').length===4&&!!document.querySelector('#fbDone')`));
  const tapSl=i=>ev(`document.querySelector('.fb-big [data-sl="${i}"] path').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
  await tapSl(0); await tapSl(1); await ev(`document.querySelector('#fbDone').click()`); await sleep(100);
  check('2 of 4 is not ¾: it asks for a little more', await ev(`!BR.won&&document.querySelector('#brMsg').textContent.includes('3/4')`));
  await tapSl(1); await tapSl(1); await tapSl(3); await sleep(50); await shot('L02-bakery-medium');
  check('tapping a piece twice takes the topping off again; the counter shows 3 / 4', await ev(`FB.on.filter(Boolean).length===3&&document.querySelector('.fb-count').textContent==='34'`));
  await ev(`document.querySelector('#fbDone').click()`); await sleep(150);
  check('3 of 4 pieces solves ¾', await ev(`BR.won&&P().brain.solved.includes('bake:m3')`));
  await ev(`closeModal();brPuzzle('bake','medium',7)`); await sleep(150); await shot('L03-bakery-medium-8');
  await ev(`brPuzzle('bake','hard',2)`); await sleep(150);
  await ev(`document.querySelector('.br-ch[data-n="6"]').click()`); await sleep(150);
  check('Hard: ⅔ of 9 is 6', await ev(`BR.won&&P().brain.solved.includes('bake:h3')`));
  // Fact Cards
  await ev(`closeModal();show('brain');document.querySelector('#brMenu [data-game=facts]').click()`); await sleep(200);
  const fc0=await ev('P().coins');
  check('Fact Cards opens on Easy: a topic, a question and 3 pictures', await ev(`BR.game==='facts'&&BR.lvl==='easy'&&!!document.querySelector('.fc-topic')&&document.querySelectorAll('.fc-pic').length===3`));
  await shot('L04-facts-easy');
  const factBtn=right=>ev(`(()=>{const z=FACT_PUZ[BR.lvl][BR.idx],o=factOpts(z,BR.lvl,BR.idx);const i=o.findIndex(x=>${right?'x===z.a':'x!==z.a'});document.querySelector('#brBoard [data-i="'+i+'"]').click();})()`);
  await factBtn(false); await sleep(100);
  check('a wrong answer wobbles', await ev(`!BR.won`));
  await factBtn(true); await sleep(1200);
  check('the right answer pays +2 and the win box shows the new fact card', await ev(`BR.won&&P().brain.solved.includes('facts:e1')&&P().coins===${fc0+2}&&document.querySelector('#modalBody .fc-card')&&document.querySelector('#modalBody').textContent.includes('Octopus')`));
  await shot('L05-facts-win');
  await ev(`closeModal();brPuzzle('facts','medium',1)`); await sleep(150);
  check('Medium: 3 word answers', await ev(`document.querySelectorAll('.fc-ans').length===3`)); await shot('L06-facts-medium');
  await factBtn(true); await sleep(150);
  await ev(`closeModal();show('brain')`); await sleep(150);
  check('the menu button now says 2 / 24', await ev(`document.querySelector('#factsBtn').textContent.includes('2 / 24')`));
  await ev(`document.querySelector('#factsBtn').click()`); await sleep(200);
  check('📇 the binder: 3 topics, 24 slots, 2 cards found', await ev(`BR.view==='facts'&&document.querySelectorAll('.fc-sec').length===3&&document.querySelectorAll('.fc-slot').length===24&&document.querySelectorAll('.fc-slot:not(.fc-none)').length===2`));
  await shot('L07-facts-binder');
  await ev(`document.querySelector('.fc-slot[data-fc="facts:m2"]').click()`); await sleep(150);
  check('tapping a found card shows it', await ev(`document.querySelector('#modalBody').textContent.includes('Jupiter')`));
  await ev(`closeModal();document.querySelector('.fc-slot[data-fc="facts:h1"]').click()`); await sleep(150);
  check('tapping a missing card offers ▶ Play it…', await ev(`document.querySelector('#modalTitle').textContent.includes('Not found')`));
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Play')).click()`); await sleep(200);
  check('…which opens that puzzle', await ev(`BR.view==='play'&&BR.game==='facts'&&BR.lvl==='hard'&&BR.idx===0`));
  await ev(`show('brain');factBinder()`); await sleep(100);
  check('Android Back: binder → menu', await ev(`window.androidBack()===true&&BR.view==='menu'`));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`factBinder()`); await sleep(200); await shot('L08-phone-binder');
  await ev(`brPuzzle('bake','medium',7)`); await sleep(200); await shot('L09-phone-bakery');
  check('phone: the pizza and ✔ fit the screen', await ev(`[...document.querySelectorAll('.fb-big,#fbDone')].every(e=>e.getBoundingClientRect().right<=innerWidth)`));
  await ev(`brPuzzle('facts','hard',5)`); await sleep(200); await shot('L10-phone-facts-hard');
  check('phone: long answers fit', await ev(`[...document.querySelectorAll('.fc-ans')].every(e=>e.getBoundingClientRect().right<=innerWidth&&e.scrollWidth<=e.clientWidth+1)`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  check('2 new stickers on the Code & Brain page', await ev(`(a=>a.slice(a.indexOf('bake8'),a.indexOf('bake8')+2).join())(STICKERS.filter(s=>s.page==='code').map(s=>s.id))==='bake8,facts12'`));
  await ev(`{const p=DB.profiles[0];p.brain={game:'facts',level:{bake:'hard',facts:'medium'},solved:['facts:e1']};normalize(p);}`);
  check('saved game and levels for the new games are kept', await ev(`(()=>{const b=DB.profiles[0].brain;return b.game==='facts'&&b.level.bake==='hard'&&b.level.facts==='medium'&&b.level.train==='easy';})()`));
  await ev(`closeModal();show('room')`);

  console.log('Content Pack 3 (v1.35): stage, cozy, cafe, ocean');
  await ev(`closeModal();stkPaused=true;P().easy=false;P().coins=500;applyEasy();show('room');goRoom(1)`); await sleep(200);
  const p3Wall=await ev('P().room.wall'), p3Look=await ev('JSON.stringify(P().look)');
  const p3Clothes=JSON.parse(await ev(`JSON.stringify(Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p3).map(i=>[c,i.id])))`));
  check('18 new clothes (one a hair style), each with a theme', p3Clothes.length===18&&p3Clothes.some(([c])=>c==='hair')&&await ev(`Object.values(CLOSET).every(c=>c.items.filter(i=>i.p3).every(i=>P3_THEMES[i.p3]&&!i.p2))`), p3Clothes.length);
  check('every new piece of clothing draws on every buddy, with no broken numbers', await ev(`(()=>{const items=Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p3).map(i=>[c,i.id]));return items.every(([c,id])=>Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return s.length>500&&!/NaN|undefined/.test(s);}));})()`));
  check('nothing in the pack says "boy" or "girl", and every price is 10–40', await ev(`(()=>{const L=[...Object.values(CLOSET).flatMap(c=>c.items),...Object.values(DECOR),...Object.values(WALLS),...Object.values(FLOORS),...Object.values(POP_THEMES),...Object.values(POP_SHAPES),...Object.values(SQUISHIES),...Object.values(SPINS),...Object.values(SLIMES),...Object.values(CUBES),...Object.values(MARBLES)].filter(x=>x.p3);return L.length>=50&&L.every(x=>!/\\b(boy|girl)s?\\b/i.test(x.name)&&x.price>=10&&x.price<=40);})()`));
  check('every new item is on a photocard row (cute, spooky or sporty)', await ev(`Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p3).map(i=>c+':'+i.id)).every(k=>Object.values(CARD_TAGS).some(t=>t.includes(k)))`));
  check('Cozy, Cafe and Ocean chips sit before Outdoor and Dreams', await ev(`(()=>{const k=Object.keys(THEMES);return k.slice(-2).join()==='yard,dream'&&['cozy','cafe','ocean'].every(t=>k.indexOf(t)>=0&&k.indexOf(t)<k.indexOf('yard'));})()`));
  await ev(`show('closet')`);
  for(const [c,i] of p3Clothes){await ev(`document.querySelector('[data-cat=${c}]').click()`);
    check(`closet has ${c}:${i}`, await ev(`!!document.querySelector('#closetGrid [data-id=${i}] svg')`));}
  await ev(`document.querySelector('[data-cat=top]').click()`); await sleep(100);
  check('Closet tops show the 🎤 Stage, 🍵 Cozy, 🧁 Cafe and 🐚 Ocean chips', await ev(`['stage','cozy','cafe','ocean'].every(t=>document.querySelector('#closetGrid [data-theme='+t+']'))`));
  await ev(`document.querySelector('#closetGrid [data-theme=cozy]').click()`); await sleep(100);
  check('🍵 Cozy shows the sweater and the sailor top', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()==='bigSweater,sailorTop'`), await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).join()`));
  await ev(`document.querySelector('#closetGrid [data-theme=stage]').click()`); await sleep(100);
  check('🎤 Stage shows the old Idol Stage Jacket and the new Sparkle Stage Top', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()==='idolCrop,stage'`));
  await ev(`themePick.closet='all';renderCloset();document.querySelector('#closetGrid [data-id=scaleTop]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought and wearing the Mermaid Scale Top (20)', await ev(`P().look.top==='scaleTop'&&P().owned.includes('top:scaleTop')&&P().coins===480`), await ev('P().coins'));
  check('new clothes count on photocard stats (cute)', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{hair:'idolBuns',top:'cafeApron',bottom:'mermaidTail',legs:'knitSocks',arms:'pearlBands',shoes:'berryShoes',acc:'shellCrown'}))[0]`))===5);
  await ev(`P().look=Object.assign({},P().look,{kind:'bunny',hair:'idolBuns',hairColor:'pink',top:'idolCrop',bottom:'starPleats',legs:'none',arms:'sparkleGloves',shoes:'glitterBoots',acc:'headsetMic'});renderCloset()`); await sleep(100); await shot('M1-pack3-stage');
  await ev(`P().look=Object.assign({},P().look,{kind:'bear',hair:'messy',top:'bigSweater',bottom:'cargo',legs:'knitSocks',arms:'none',shoes:'slippers',acc:'catBeret'});renderCloset()`); await sleep(100); await shot('M2-pack3-cozy');
  await ev(`P().look=Object.assign({},P().look,{kind:'fox',hair:'bob',top:'sailorTop',bottom:'plaid',legs:'none',shoes:'maryjanes',acc:'none'});renderCloset()`); await sleep(100); await shot('M3-pack3-sailor');
  await ev(`P().look=Object.assign({},P().look,{kind:'puppy',hair:'tuft',top:'cafeApron',bottom:'shorts',legs:'none',shoes:'berryShoes',acc:'chefHat'});renderCloset()`); await sleep(100); await shot('M4-pack3-cafe');
  await ev(`P().look=Object.assign({},P().look,{kind:'dino',hair:'waves',hairColor:'sky',top:'scaleTop',bottom:'mermaidTail',arms:'pearlBands',shoes:'none',acc:'shellCrown'});renderCloset()`); await sleep(100); await shot('M5-pack3-ocean');
  await ev(`P().look=Object.assign({},P().look,{kind:'bunny',hair:'swoopBlack',hairColor:'black',top:'tee',bottom:'plaid',arms:'none',shoes:'boots',acc:'cupcakeClip'});renderCloset()`); await sleep(100); await shot('M6-pack3-clip');
  await ev(`P().look=${p3Look};P().look.top='scaleTop';save();show('room')`);
  const p3Decor=['idolVanity','micStand','cheerBanner','kotatsu','paperLantern','catCushion','cafeCounter','cafeTable','cupcakeTower','menuBoard','shellBed','shellChair','coralLamp','starfishRug'];
  check('14 new decorations in 4 matching sets, each with a theme', (await ev(`Object.entries(DECOR).filter(([k,d])=>d.p3).map(([k])=>k).join()`))===p3Decor.join());
  check('the 3 new lamps glow at night', await ev(`['idolVanity','paperLantern','coralLamp'].every(k=>NIGHT_GLOW[k]&&NIGHT_COLS[NIGHT_GLOW[k].c])`));
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Shop has all 14 new decorations', await ev(`${JSON.stringify(p3Decor)}.every(k=>document.querySelector('#decoGrid [data-buy='+k+']'))`));
  await ev(`document.querySelector('#decoGrid [data-theme=ocean]').click()`); await sleep(100);
  check('🐚 Ocean in the Shop shows the seashell set (+ the Axolotl Plush since v1.82)', await ev(`[...document.querySelectorAll('#decoGrid [data-buy]')].map(b=>b.dataset.buy).sort().join()==='axolotlPlush,coralLamp,shellBed,shellChair,starfishRug'`), await ev(`[...document.querySelectorAll('#decoGrid [data-buy]')].map(b=>b.dataset.buy).join()`));
  await shot('M7-pack3-shop-ocean');
  await ev('checkBonus()'); await sleep(100); const p3Bed0=await ev('P().coins'); // a bonus photocard (+10) may be due from the closet buys
  await ev(`document.querySelector('#decoGrid [data-buy=shellBed]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('buying the Seashell Bed (40) puts it in her room', await ev(`P().room.items.some(i=>i.type==='shellBed'&&i.placed)&&P().coins===${p3Bed0-40}`), [p3Bed0,await ev('P().coins')]);
  await ev(`themePick.shop='all';document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  check('4 new walls', await ev(`['stageLights','blossom','cafeStripe','underSea'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`document.querySelector('#decoGrid [data-surf=underSea]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('bought and put up the Under the Sea wall', await ev(`P().room.wall==='underSea'&&P().owned.includes('wall:underSea')`));
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(100);
  check('4 new floors', await ev(`['stageFloor','wovenMat','cafeTiles','seaFloor'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`exitDecorate();P().room.floor='seaFloor';renderRoom()`); await sleep(150); await shot('M8-pack3-ocean-room');
  await ev(`goRoom(2);for(const k of ${JSON.stringify(p3Decor)})P().room2.items.push(Object.assign({uid:'p3'+k,type:k,placed:true},spot(k)));P().room2.floor='cafeTiles';P().room2.wall='cafeStripe';save();renderRoom()`); await sleep(200);
  await shot('M9-pack3-loft');
  check('every new decoration draws in the Loft, with no broken numbers', await ev(`(()=>{const h=document.querySelector('#roomSvg').innerHTML;return ${JSON.stringify(p3Decor)}.every(k=>P().room2.items.some(i=>i.type===k))&&document.querySelectorAll('#roomSvg .deco').length>=14&&!/NaN|undefined/.test(h);})()`));
  for(const [w,f] of [['stageLights','stageFloor'],['blossom','wovenMat']]){await ev(`P().room2.wall='${w}';P().room2.floor='${f}';renderRoom()`); await sleep(100); await shot('M10-pack3-'+w);}
  await ev(`P().night={2:true};renderRoom()`); await sleep(150); await shot('M11-pack3-night');
  await ev(`P().night={};P().room2.items=P().room2.items.filter(i=>!String(i.uid).startsWith('p3'));P().room2.wall='attic';save();goRoom(1)`);

  console.log('Content Pack 3: fidget designs');
  await ev(`show('fidget');setFidTab('popit')`); await sleep(200);
  check('3 new pop-it colors and 2 new board shapes', await ev(`['idol','macaron','sea'].every(k=>document.querySelector('#skinRow [data-skin='+k+']'))&&['shell','cupcake'].every(k=>document.querySelector('#skinRow [data-shape='+k+']'))`));
  for(const sh of ['shell','cupcake']){
    await ev(`P().fid.pop='${sh==='shell'?'sea':'macaron'}';document.querySelector('#skinRow [data-shape=${sh}]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(200);
    const n=await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`);
    check(`the ${sh} board has a sensible number of bubbles`, n>=12&&n<36, n); await shot('M12-pop-'+sh);
    const fl=await ev('P().stats.flips'); await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').forEach(b=>popAt(b))`); await sleep(1300);
    check(`popping every ${sh} bubble flips the board`, (await ev('P().stats.flips'))===fl+1);
  }
  await ev(`P().fid.pop='idol';P().fid.popShape='classic';renderPop()`); await sleep(100); await shot('M13-pop-idol');
  await ev(`P().fid.pop='rainbow';renderPop()`);
  check('every new squishy extra, spinner and slime picture has a drawing', await ev(`['frosting','tentacles','nori'].every(k=>SQ_EXTRAS[k]&&(SQ_EXTRAS[k].front||SQ_EXTRAS[k].back))&&['shell','note','boba'].every(k=>typeof FID_ICONS[k]==='function')`));
  for(const [tab,ids] of [['squish',['cupcake','jelly','riceBall']],['spin',['seashell','idolNote']],['slime',['milkTea','mermaid']],['cube',['macaron','idol']],['maze',['seaBubble','boba']]]){
    await ev(`setFidTab('${tab}')`); await sleep(150);
    check(`new ${tab} designs are listed`, await ev(`${JSON.stringify(ids)}.every(k=>document.querySelector('#skinRow [data-skin='+k+']'))`));
    for(const id of ids){await ev(`P().fid[FID['${tab}'].key]='${id}';fid2Open('${tab}');${tab==='spin'?'SP.w=12;':''}`);
      if(tab==='squish'){await ev(`sq('pointerdown',51,0.2,0.1)`); await sleep(450); await shot(`M14-${tab}-${id}`); await ev(`sq('pointerup',51,0.2,0.1)`); await sleep(400); await shot(`M14-${tab}-${id}-rest`);}
      else {await sleep(350); await shot(`M14-${tab}-${id}`);}}
  }
  await ev(`P().fid.marble='pearl';setFidTab('maze');document.querySelector('#skinRow [data-skin=seaBubble]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought the Sea Bubble marble (owned as marble:seaBubble)', await ev(`P().fid.marble==='seaBubble'&&P().owned.includes('marble:seaBubble')`));
  await ev(`P().fid.squish='mochi';P().fid.spin='galaxy';P().fid.slime='grape';P().fid.cube='pastel';P().fid.marble='pearl';save();show('room')`);

  console.log('Content Pack 3: stickers');
  check('4 new stickers on the Room & Style page', await ev(`['p3stage','p3cozy','p3cafe','p3ocean'].every(id=>STICKERS.some(s=>s.id===id&&s.page==='room'))`));
  check('ocean things count: the top, the bed, the wall, the marble and the shell board (5); cafe: the cupcake board (1)', await ev(`p3Have(P(),'ocean')===5&&p3Have(P(),'cafe')===1`), await ev(`[p3Have(P(),'stage'),p3Have(P(),'cozy'),p3Have(P(),'cafe'),p3Have(P(),'ocean')]`));
  check('older stage things (Idol Stage Jacket, Idol Tiara) count for Stage Star too', await ev(`p3Have(Object.assign({},P(),{owned:['top:stage','acc:tiara']}),'stage')-p3Have(Object.assign({},P(),{owned:[]}),'stage')===2`));
  await ev(`P().owned.push('slime:milkTea','squish:cupcake');P().room.items.push({uid:'p3cc',type:'cupcakeTower',placed:false})`);
  check('fidgets and a decoration in My Stuff count too (4 cafe things)', await ev(`p3Have(P(),'cafe')===4`));
  const p3c0=await ev('P().coins'), p3Had=await ev(`JSON.stringify(P().stickers.filter(id=>/^p3/.test(id)))`);
  await ev(`stkPaused=false`); const p3Got=await ev(`checkStickers().map(s=>s.id).filter(id=>/^p3/.test(id)).sort().join()`); const p3c1=await ev('P().coins'); await ev(`stkPaused=true;closeModal()`);
  check('3+ ocean and 3 cafe things give Mermaid Friend and Cafe Owner, not Cozy Day', p3Got.split(',').includes('p3ocean')&&p3Got.split(',').includes('p3cafe')&&!p3Got.includes('p3cozy'), [p3Had,p3Got]);
  check('...and they pay +2 each (with any other sticker that came at the same time)', p3c1>=p3c0+4&&(p3c1-p3c0)%2===0, [p3c0,p3c1]);
  await ev(`P().room.items=P().room.items.filter(i=>i.uid!=='p3cc');save()`);

  console.log('Content Pack 3 in backups');
  const p3Id=await ev('P().id'), p3Code=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(p3Code)})`); await sleep(400);
  check('a backup keeps the pack top, wall, marble, bed and sticker', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${p3Id}');return !!p&&p.owned.includes('top:scaleTop')&&p.owned.includes('wall:underSea')&&p.owned.includes('marble:seaBubble')&&p.stickers.includes('p3ocean')&&p.room.items.some(i=>i.type==='shellBed');})()`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${p3Id}"]').click()`); await sleep(1300);
  await ev(`closeModal();{const p=P();p.room.wall='${p3Wall}';p.room.items=p.room.items.filter(i=>i.type!=='shellBed');p.look=${p3Look};}save();show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`closetCat='top';themePick.closet='all';show('closet')`); await sleep(250); await shot('M15-phone-closet');
  check('phone: the closet has its chips and nothing makes the page scroll sideways', await ev(`!!document.querySelector('#closetGrid .chips')&&document.documentElement.scrollWidth<=innerWidth+1`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`closeModal();show('room')`);

  console.log('Content Pack 4 (v1.36): sport, farm, trucks, space and the dino nugget');
  await ev(`closeModal();stkPaused=true;P().easy=false;P().coins=600;applyEasy();show('room');goRoom(1)`); await sleep(200);
  const p4Wall=await ev('P().room.wall'), p4Look=await ev('JSON.stringify(P().look)');
  const p4Clothes=JSON.parse(await ev(`JSON.stringify(Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p4).map(i=>[c,i.id])))`));
  check('17 new clothes, each with a theme', p4Clothes.length===17&&await ev(`Object.values(CLOSET).every(c=>c.items.filter(i=>i.p4).every(i=>P4_THEMES[i.p4]&&!i.p2&&!i.p3))`), p4Clothes.length);
  check('every new piece of clothing draws on every buddy, with no broken numbers', await ev(`(()=>{const items=Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p4).map(i=>[c,i.id]));return items.every(([c,id])=>Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return s.length>500&&!/NaN|undefined/.test(s);}));})()`));
  check('nothing in the pack says "boy" or "girl", and every price is 10–40', await ev(`(()=>{const L=[...Object.values(CLOSET).flatMap(c=>c.items),...Object.values(DECOR),...Object.values(WALLS),...Object.values(FLOORS),...Object.values(POP_THEMES),...Object.values(POP_SHAPES),...Object.values(SQUISHIES),...Object.values(SPINS),...Object.values(SLIMES),...Object.values(CUBES),...Object.values(MARBLES)].filter(x=>x.p4);return L.length>=50&&L.every(x=>!/\\b(boy|girl)s?\\b/i.test(x.name)&&x.price>=10&&x.price<=40);})()`));
  check('every new item is on a photocard row', await ev(`Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p4).map(i=>c+':'+i.id)).every(k=>Object.values(CARD_TAGS).some(t=>t.includes(k)))`));
  check('the 🐮 Farm chip sits before Outdoor and Dreams (and 🏛️ Museum since v1.50)', await ev(`Object.keys(THEMES).slice(-4).join()==='farm,museum,yard,dream'`));
  await ev(`show('closet')`);
  for(const [c,i] of p4Clothes){await ev(`document.querySelector('[data-cat=${c}]').click()`);
    check(`closet has ${c}:${i}`, await ev(`!!document.querySelector('#closetGrid [data-id=${i}] svg')`));}
  await ev(`document.querySelector('[data-cat=top]').click()`); await sleep(100);
  await ev(`document.querySelector('#closetGrid [data-theme=sport]').click()`); await sleep(100);
  check('⚽ Sport tops: the soccer jersey, Hoops Jersey, Karate Gi and (since v1.60) the Baseball Tee', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()==='ballTee,hoopJersey,jersey,karateGi'`), await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).join()`));
  await ev(`document.querySelector('#closetGrid [data-theme=farm]').click()`); await sleep(100);
  check('🐮 Farm tops: the overalls', await ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).join()==='overalls'`));
  await ev(`themePick.closet='all';renderCloset();document.querySelector('#closetGrid [data-id=nuggetTee]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought and wearing the Dino Nugget Tee (15)', await ev(`P().look.top==='nuggetTee'&&P().owned.includes('top:nuggetTee')&&P().coins===585`), await ev('P().coins'));
  check('new clothes count on photocard stats (sporty)', (await ev(`cardStats(Object.assign({},DEFAULT_LOOK,{top:'hoopJersey',bottom:'hoopShorts',legs:'kneePads',arms:'wristbands',shoes:'skateShoes',acc:'skateHelmet'}))[2]`))===5);
  await ev(`P().look=Object.assign({},P().look,{kind:'bear',hair:'buzz',top:'hoopJersey',bottom:'hoopShorts',legs:'kneePads',arms:'wristbands',shoes:'skateShoes',acc:'sportBand'});renderCloset()`); await sleep(100); await shot('N1-pack4-hoops');
  await ev(`P().look=Object.assign({},P().look,{kind:'fox',hair:'messy',top:'karateGi',bottom:'none',legs:'none',arms:'none',shoes:'none',acc:'skateHelmet'});renderCloset()`); await sleep(100); await shot('N2-pack4-karate');
  await ev(`P().look=Object.assign({},P().look,{kind:'puppy',hair:'pigtails',top:'overalls',bottom:'jeans',shoes:'rainBoots',acc:'strawHat'});renderCloset()`); await sleep(100); await shot('N3-pack4-farm');
  await ev(`P().look=Object.assign({},P().look,{kind:'dino',hair:'none',top:'fireTop',bottom:'cargo',shoes:'hightops',acc:'fireHelmet'});renderCloset()`); await sleep(100); await shot('N4-pack4-fire');
  await ev(`P().look=Object.assign({},P().look,{kind:'bunny',hair:'swoopBlack',top:'alienTee',bottom:'plaid',shoes:'boots',acc:'starVisor'});renderCloset()`); await sleep(100); await shot('N5-pack4-alien');
  await ev(`P().look=Object.assign({},P().look,{top:'nuggetTee',acc:'chickClip'});renderCloset()`); await sleep(100); await shot('N6-pack4-nugget');
  await ev(`P().look=${p4Look};P().look.top='nuggetTee';save();show('room')`);
  const p4Decor=['dinoNugget','hoop','skateRamp','karateMat','skateRack','barn','cowPlush','sheepPlush','hayBale','tractor','fireTruck','carBed','ufoLamp','alienPlush'];
  check('14 new decorations, each with a theme', (await ev(`Object.entries(DECOR).filter(([k,d])=>d.p4).map(([k])=>k).join()`))===p4Decor.join());
  await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Shop has all 14 new decorations', await ev(`${JSON.stringify(p4Decor)}.every(k=>document.querySelector('#decoGrid [data-buy='+k+']'))`));
  await ev(`document.querySelector('#decoGrid [data-theme=farm]').click()`); await sleep(100);
  check('🐮 Farm in the Shop shows the farm set', await ev(`[...document.querySelectorAll('#decoGrid [data-buy]')].map(b=>b.dataset.buy).sort().join()==='barn,cowPlush,hayBale,sheepPlush,tractor'`), await ev(`[...document.querySelectorAll('#decoGrid [data-buy]')].map(b=>b.dataset.buy).join()`));
  await shot('N7-pack4-shop-farm');
  await ev(`themePick.shop='dino';renderDecoGrid()`); await sleep(100);
  await ev('checkBonus()'); await sleep(100); const p4c0=await ev('P().coins');
  await ev(`document.querySelector('#decoGrid [data-buy=dinoNugget]').click()`); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
  check('buying the Dino Nugget Plush (15) puts it in her room', await ev(`P().room.items.some(i=>i.type==='dinoNugget'&&i.placed)&&P().coins===${p4c0-15}`), [p4c0,await ev('P().coins')]);
  // 🦖 it sits on a Little Shelf: put a shelf up, drop the plush just above its top, and it snaps on
  await ev(`{const R=P().room;R.items.push({uid:'p4shelf',type:'shelfS',placed:true,x:820,y:330});const n=R.items.find(i=>i.type==='dinoNugget');n.x=826;n.y=330-44-18;snapToShelf(n);save();renderRoom();}`); await sleep(150);
  check('🦖 the plush snaps onto a Little Shelf and rides along with it', await ev(`(()=>{const R=P().room,n=R.items.find(i=>i.type==='dinoNugget'),s=R.items.find(i=>i.uid==='p4shelf');return n.y===s.y-44&&onShelf(s).includes(n);})()`));
  check('...and fits on it (narrower than the shelf)', await ev(`(()=>{const b=DECOR.dinoNugget.box.split(' ').map(Number);return b[2]<=DECOR.shelfS.shelf.w;})()`));
  await ev(`exitDecorate();renderRoom()`); await sleep(150); await shot('N8-pack4-nugget-shelf');
  await ev(`enterDecorate();themePick.shop='all';document.querySelector('[data-dt=wall]').click()`); await sleep(100);
  check('3 new walls', await ev(`['gymWall','barnWood','nebula'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`document.querySelector('[data-dt=floor]').click()`); await sleep(100);
  check('3 new floors', await ev(`['court','hayFloor','roadMat'].every(k=>document.querySelector('#decoGrid [data-surf='+k+']'))`));
  await ev(`exitDecorate()`);
  await ev(`goRoom(2);for(const k of ${JSON.stringify(p4Decor)})P().room2.items.push(Object.assign({uid:'p4'+k,type:k,placed:true},spot(k)));P().room2.floor='court';P().room2.wall='gymWall';save();renderRoom()`); await sleep(200);
  await shot('N9-pack4-loft');
  check('every new decoration draws in the Loft, with no broken numbers', await ev(`(()=>{const h=document.querySelector('#roomSvg').innerHTML;return ${JSON.stringify(p4Decor)}.every(k=>P().room2.items.some(i=>i.type===k))&&document.querySelectorAll('#roomSvg .deco').length>=14&&!/NaN|undefined/.test(h);})()`));
  for(const [w,f] of [['barnWood','hayFloor'],['nebula','roadMat']]){await ev(`P().room2.wall='${w}';P().room2.floor='${f}';renderRoom()`); await sleep(100); await shot('N10-pack4-'+w);}
  await ev(`P().night={2:true};renderRoom()`); await sleep(150); await shot('N11-pack4-night');
  await ev(`P().night={};P().room2.items=P().room2.items.filter(i=>!String(i.uid).startsWith('p4'));P().room2.wall='attic';save();goRoom(3)`); await sleep(150);
  await ev(`for(const k of ['hayBale','tractor','barn'])P().room3.items.push(Object.assign({uid:'p4y'+k,type:k,placed:true},spot(k)));renderRoom()`); await sleep(150); await shot('N12-pack4-yard');
  await ev(`P().room3.items=P().room3.items.filter(i=>!String(i.uid).startsWith('p4y'));save();goRoom(1)`);

  console.log('Content Pack 4: fidget designs');
  await ev(`show('fidget');setFidTab('popit')`); await sleep(200);
  check('3 new pop-it colors and 2 new board shapes', await ev(`['hoops','farm','nebula'].every(k=>document.querySelector('#skinRow [data-skin='+k+']'))&&['bball','nugget'].every(k=>document.querySelector('#skinRow [data-shape='+k+']'))`));
  for(const sh of ['bball','nugget']){
    await ev(`P().fid.pop='${sh==='bball'?'hoops':'farm'}';document.querySelector('#skinRow [data-shape=${sh}]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(200);
    const n=await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').length`);
    check(`the ${sh} board has a sensible number of bubbles`, n>=12&&n<36, n); await shot('N13-pop-'+sh);
    const fl=await ev('P().stats.flips'); await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').forEach(b=>popAt(b))`); await sleep(1300);
    check(`popping every ${sh} bubble flips the board`, (await ev('P().stats.flips'))===fl+1);
  }
  await ev(`P().fid.pop='nebula';P().fid.popShape='classic';renderPop()`); await sleep(100); await shot('N14-pop-nebula');
  await ev(`P().fid.pop='rainbow';renderPop()`);
  check('every new squishy extra and picture has a drawing', await ev(`['nugget','chick','seams'].every(k=>SQ_EXTRAS[k]&&(SQ_EXTRAS[k].front||SQ_EXTRAS[k].back))&&['ufo','flower'].every(k=>typeof FID_ICONS[k]==='function')`));
  for(const [tab,ids] of [['squish',['nugget','chick','bball']],['spin',['hoops','ufo']],['slime',['meadow','nebula']],['cube',['hoops','farm']],['maze',['bball','egg']]]){
    await ev(`setFidTab('${tab}')`); await sleep(150);
    check(`new ${tab} designs are listed`, await ev(`${JSON.stringify(ids)}.every(k=>document.querySelector('#skinRow [data-skin='+k+']'))`));
    for(const id of ids){await ev(`P().fid[FID['${tab}'].key]='${id}';fid2Open('${tab}');${tab==='spin'?'SP.w=12;':''}`);
      if(tab==='squish'){await ev(`sq('pointerdown',51,0.2,0.1)`); await sleep(450); await shot(`N15-${tab}-${id}`); await ev(`sq('pointerup',51,0.2,0.1)`); await sleep(400); await shot(`N15-${tab}-${id}-rest`);}
      else {await sleep(350); await shot(`N15-${tab}-${id}`);}}
  }
  await ev(`P().fid.squish='mochi';setFidTab('squish');document.querySelector('#skinRow [data-skin=nugget]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
  check('bought the Dino Nugget squishy (owned as squish:nugget)', await ev(`P().fid.squish==='nugget'&&P().owned.includes('squish:nugget')`));
  await ev(`P().fid.squish='mochi';P().fid.spin='galaxy';P().fid.slime='grape';P().fid.cube='pastel';P().fid.marble='pearl';save();show('room')`);

  console.log('Content Pack 4: stickers');
  check('4 new stickers on the Room & Style page', await ev(`['p4sport','p4farm','p4go','p4nug'].every(id=>STICKERS.some(s=>s.id===id&&s.page==='room'))`));
  check('Nugget Buddy counts the plush and the squishy (2 of 2)', await ev(`p4Nuggets(P())===2`));
  check('no farm things bought yet (0)', await ev(`p4Have(P(),'farm')===0`), await ev(`[p4Have(P(),'sport'),p4Have(P(),'farm'),p4Have(P(),'ride'),p4Have(P(),'space'),p4Have(P(),'dino')]`));
  check('older soccer things count for All-Star (Soccer Jersey, Soccer Socks)', await ev(`p4Have(Object.assign({},P(),{owned:['top:jersey','legs:soccer']}),'sport')-p4Have(Object.assign({},P(),{owned:[]}),'sport')===2`));
  await ev(`P().owned.push('wall:barnWood','marble:egg');P().room.items.push({uid:'p4cow',type:'cowPlush',placed:false})`);
  check('a wall, a marble and a plush in My Stuff make 3 farm things', await ev(`p4Have(P(),'farm')===3`));
  const p4s0=await ev('P().coins');
  await ev(`stkPaused=false`); const p4Got=await ev(`checkStickers().map(s=>s.id).filter(id=>/^p4/.test(id)).sort().join()`); const p4s1=await ev('P().coins'); await ev(`stkPaused=true;closeModal()`);
  check('Farm Friend and Nugget Buddy arrive', p4Got.split(',').includes('p4farm')&&p4Got.split(',').includes('p4nug'), p4Got);
  check('...and they pay +2 each (with any other sticker that came at the same time)', p4s1>=p4s0+4&&(p4s1-p4s0)%2===0, [p4s0,p4s1]);
  await ev(`P().room.items=P().room.items.filter(i=>i.uid!=='p4cow');save()`);

  console.log('Content Pack 4 in backups');
  const p4Id=await ev('P().id'), p4Code=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(p4Code)})`); await sleep(400);
  check('a backup keeps the tee, the squishy, the plush on its shelf and the sticker', await ev(`(()=>{const p=DB.profiles.find(q=>q.id==='${p4Id}');return !!p&&p.owned.includes('top:nuggetTee')&&p.owned.includes('squish:nugget')&&p.stickers.includes('p4nug')&&p.room.items.some(i=>i.type==='dinoNugget')&&p.room.items.some(i=>i.uid==='p4shelf');})()`));
  await ev(`closeModal();document.querySelector('.pcard[data-id="${p4Id}"]').click()`); await sleep(1300);
  await ev(`closeModal();{const p=P();p.room.wall='${p4Wall}';p.room.items=p.room.items.filter(i=>i.type!=='dinoNugget'&&i.uid!=='p4shelf');p.look=${p4Look};}save();show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`closetCat='acc';themePick.closet='all';show('closet')`); await sleep(250); await shot('N16-phone-closet');
  check('phone: nothing makes the closet scroll sideways', await ev(`document.documentElement.scrollWidth<=innerWidth+1`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`closeModal();show('room')`);

  console.log('Fidget allowance (v1.36): 30 fidget coins a day');
  await ev(`closeModal();show('room');{const p=P();p.fidPay={day:'',n:0};p.coins=100;fidToldDay='';}`); await sleep(100);
  check('fidget coins share an allowance of 30 a day', await ev(`FID_DAILY===30`));
  await ev(`for(let k=0;k<6;k++)fidEarn(5)`); await sleep(100);
  check('the first 30 fidget coins are paid as usual', await ev(`P().coins===130&&P().fidPay.n===30&&P().fidPay.day===fpDay()`), await ev('[P().coins,P().fidPay.n]'));
  check('…and a gentle note says they are full for today (no countdown)', await ev(`/full for today/.test(document.querySelector('#toast')?.textContent||document.body.textContent)&&!/tomorrow|hours|minutes/i.test(document.querySelector('#toast')?.textContent||'')`));
  await ev(`fidEarn(1);fidEarn(5)`); await sleep(100);
  check('after that, fidgets pay nothing more today', await ev(`P().coins===130&&P().fidPay.n===30`));
  await ev(`P().fidPay={day:fpDay(),n:28};fidEarn(5)`); await sleep(100);
  check('a flip bonus near the limit pays only what is left (2 of 5)', await ev(`P().coins===132&&P().fidPay.n===30`));
  await ev(`P().fidPay={day:'Mon Jan 01 2001',n:30};fidEarn(1)`); await sleep(100);
  check('a new day refills it quietly', await ev(`P().coins===133&&P().fidPay.n===1`));
  // a real pop-it board when the allowance is used up: it still pops and flips, it just pays nothing
  await ev(`P().fidPay={day:fpDay(),n:30};P().fid.pop='rainbow';P().fid.popShape='classic';show('fidget');setFidTab('popit')`); await sleep(250);
  const fa0=await ev('P().coins'), ff0=await ev('P().stats.flips'), fp0=await ev('P().stats.pops');
  await ev(`document.querySelectorAll('#popBoard .bub:not(.gone)').forEach(b=>popAt(b))`); await sleep(1300);
  check('with the allowance used, the pop-it still pops and flips (counted for stickers) but pays nothing', await ev(`P().stats.flips===${ff0}+1&&P().stats.pops>${fp0}&&P().coins===${fa0}`), [fa0,await ev('P().coins')]);
  check('the marble maze and games are not part of the allowance', await ev(`!/fidEarn/.test(String(mzWin||''))&&typeof earn==='function'`));
  await ev(`{const p=DB.profiles[0];p.fidPay='odd';normalize(p);}`);
  check('odd saved fidPay is made safe', await ev(`(()=>{const f=DB.profiles[0].fidPay;return f&&f.day===''&&f.n===0;})()`));
  check('save version 21 adds fidPay to older saves', await ev(`DB_VERSION>=21&&(()=>{const d={profiles:[{name:'Old'}]};MIGRATIONS[21](d);return d.profiles[0].fidPay.n===0;})()`));
  await ev(`P().fidPay={day:'',n:0};save();show('room')`);

  console.log('Extras (v1.37): Challenge puzzles, marble mazes, stickers');
  check('6 new Challenge puzzles c9-c14, added at the end', await ev(`CODE_PUZZLES.challenge.map(q=>q.id).join()==='c1,c2,c3,c4,c5,c6,c7,c8,c9,c10,c11,c12,c13,c14'`));
  check('Code Lab puzzle ids are all different (44 puzzles)', await ev(`(()=>{const ids=CODE_LVL_IDS.flatMap(l=>CODE_PUZZLES[l].map(q=>q.id));return ids.length===44&&new Set(ids).size===44;})()`));
  check('every new answer fits its block limits and wins', await ev(`CODE_PUZZLES.challenge.slice(8).every(q=>q.sol.length<=codeMax('challenge',q)&&q.move.length<=(q.moveMax||CODE_LEVELS.challenge.moveMax)&&codeSim(q,[...q.sol],[...q.move]).end==='win')`));
  check('the new puzzles use new ideas: ⬅️/⬇️, 🔁 inside ✨, and ✨ mixed with other blocks', await ev(`(()=>{const c=CODE_PUZZLES.challenge;return /L/.test(c[8].move)&&/[234]/.test(c[9].move)&&c[12].sol.length>2&&/[234]Q/.test(c[13].move);})()`));
  check('6 new mazes m7-m12, added at the end, each 9 x 6', await ev(`MAZES.map(z=>z.id).join()==='m1,m2,m3,m4,m5,m6,m7,m8,m9,m10,m11,m12'&&MAZES.every(z=>z.map.length===6&&z.map.every(r=>r.length===9))`));
  check('the new mazes are longer than the first one', await ev(`MAZES.slice(6).every((z,i)=>mzPath(6+i).length>=mzPath(0).length)`), await ev(`MAZES.map((z,i)=>mzPath(i).length).join()`));
  check('3 new stickers: Marble Marathon (Fidgets), Level Collector and Code Master (Code & Brain)', await ev(`(a=>a.slice(a.indexOf('maze25:fidget'),a.indexOf('maze25:fidget')+3).join())(STICKERS.map(s=>s.id+':'+s.page))==='maze25:fidget,codeLevels:code,codeAll:code'`));
  check('Code Master needs every Code Lab puzzle; unknown ids in a save do not count', await ev(`(()=>{const s=STICKERS.find(x=>x.id==='codeAll'),p=JSON.parse(JSON.stringify(P()));p.code.solved=['e1','zz9','c99'];return stkNeed(s)===44&&stkHave(p,s)===1;})()`));
  check('Level Collector counts finished levels', await ev(`(()=>{const s=STICKERS.find(x=>x.id==='codeLevels'),p=JSON.parse(JSON.stringify(P()));p.code.solved=[...CODE_PUZZLES.easy,...CODE_PUZZLES.if].map(q=>q.id);return stkHave(p,s)===2&&!stkDone(p,s);})()`));
  check('Marble Marathon counts every maze rolled in, replays too', await ev(`(()=>{const s=STICKERS.find(x=>x.id==='maze25'),p=JSON.parse(JSON.stringify(P()));p.stats.mazes=25;return stkDone(p,s);})()`));
  // a v1.36 player who finished all 8 Challenge puzzles and all 6 mazes: the new ones pay, and the level bonus once more
  await ev(`P().code.solved=P().code.solved.filter(id=>!/^c(9|1[0-4])$/.test(id));P().maze.solved=MAZES.slice(0,6).map(z=>z.id);P().easy=false;save();show('code')`); await sleep(200);
  check('an old full Challenge level shows 8 of 14 solved', await ev(`P().code.level==='challenge'&&document.querySelector('#clHint').textContent.includes('8 of 14')`));
  await shot('X01-extras-challenge-list');
  const ex0=await ev('P().coins');
  for(let i=8;i<14;i++){await ev(`clSolve('challenge',${i})`);await sleep(2000);if(i===10)await shot('X02-extras-c11');await ev(`closeModal()`);}
  check('the 6 new puzzles pay 5 each, and finishing the level again pays its +10 once', await ev(`P().coins===${ex0}+6*5+10`), await ev('P().coins-'+ex0));
  await ev(`show('fidget');setFidTab('maze');closeModal();mzStart(6)`); await sleep(300); await shot('X03-extras-maze7');
  for(const i of [8,11]){await ev(`closeModal();mzStart(${i})`);await sleep(250);await shot('X0'+(i===8?4:5)+'-extras-maze'+(i+1));}
  const exm0=await ev('P().coins');
  for(let i=6;i<12;i++){await ev(`closeModal();mzStart(${i})`);const r=await ev('mzAuto()');check(`new maze ${i+1} (${await ev(`MAZES[${i}].name`)}) solved by tilting, never inside a wall`,r.done&&r.bad===0,r);}
  await sleep(900);
  check('the 6 new mazes pay 3 each, and every maze solved pays +5 once more', (await ev('P().coins'))===exm0+6*3+5, await ev(`P().coins-${exm0}`));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`closeModal();mzStart(11)`); await sleep(300); await shot('X06-phone-maze12');
  check('phone: 12 maze buttons still leave a big board', await ev('MZ.geo.cs>=36'), await ev('MZ.geo.cs'));
  await send('Emulation.setDeviceMetricsOverride',{width:860,height:412,deviceScaleFactor:1,mobile:true});
  await ev(`mzStart(11)`); await sleep(300); await shot('X07-landscape-maze12');
  check('landscape: 12 maze buttons still leave a playable board', await ev('MZ.geo.cs>=24'), await ev('MZ.geo.cs'));
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`show('code');clOpen('challenge',10)`); await sleep(200); await shot('X08-phone-c11');
  check('phone: the 7-wide c11 board fits the screen', await ev(`document.querySelector('#clBoard').getBoundingClientRect().right<=innerWidth`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  const exB=await ev('JSON.stringify(DB)');
  await ev(`doRestore(${JSON.stringify(exB)})`); await sleep(400);
  check('a v1.37 backup keeps the new puzzles and mazes', await ev(`DB.profiles.some(p=>p.code.solved.includes('c14')&&p.maze.solved.includes('m12'))`));
  await ev(`closeModal();show('room')`);

  console.log('Music Maker (v1.38): the Loft keyboard');
  await ev(`closeModal();P().easy=false;show('room');goRoom(2)`); await sleep(400);
  check('the Loft has a 🎹 keyboard hotspot', await ev(`!!document.querySelector('#roomSvg [data-hot=music]')&&HOT_WORDS.music==='Music Maker'`));
  await shot('M01-loft-keyboard');
  await ev(`document.querySelector('#roomSvg [data-hot=music] rect').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(300);
  check('tapping the keyboard opens the Music Maker', await ev(`cur==='music'`));
  check('9 rows x 8 steps, with a label for each row', await ev(`document.querySelectorAll('#muGrid .mc').length===72&&document.querySelectorAll('#muGrid .mu-lab').length===9`));
  check('a new room starts with an empty grid, Soft sound, medium speed and 3 empty slots', await ev(`P().music.cur===MU_EMPTY&&muKit(P())==='soft'&&muSpeed(P())===1&&P().music.slots.every(s=>s===null)`));
  check('the melody notes are C D E G A only (they always sound nice together)', await ev(`MU_ROWS.filter(r=>r.m).map(r=>r.m%12).sort((a,b)=>a-b).join()==='0,2,4,7,9'`));
  check('the main loop rests while no loop is playing', await ev('!loopOn'));
  await ev(`window.muCell=(r,c)=>document.querySelector('#muGrid .mc[data-r="'+r+'"][data-c="'+c+'"]');
    window.muPt=(type,el,id)=>{const b=el.getBoundingClientRect();el.dispatchEvent(new PointerEvent(type,{pointerId:id,bubbles:true,clientX:b.left+b.width/2,clientY:b.top+b.height/2}));};
    window.muTap=(r,c)=>{const e=muCell(r,c);muPt('pointerdown',e,5);muPt('pointerup',e,5);}`);
  await ev(`muTap(8,0)`);
  check('tapping a square turns it on and saves it', await ev(`muCell(8,0).classList.contains('on')&&P().music.cur[64]==='1'`));
  await ev(`muTap(8,0)`);
  check('tapping it again turns it off', await ev(`!muCell(8,0).classList.contains('on')&&P().music.cur===MU_EMPTY`));
  // slide a finger along the drum row: every square it passes turns on
  await ev(`(()=>{const a=muCell(8,0);muPt('pointerdown',a,6);for(let c=1;c<4;c++){const b=muCell(8,c).getBoundingClientRect();a.parentNode.dispatchEvent(new PointerEvent('pointermove',{pointerId:6,bubbles:true,clientX:b.left+b.width/2,clientY:b.top+b.height/2}));}muPt('pointerup',a,6);})()`);
  check('sliding a finger paints a row (4 drums)', await ev(`P().music.cur.slice(64,72)==='11110000'`), await ev(`P().music.cur.slice(64,72)`));
  await ev(`muTap(2,0);muTap(1,4);muTap(0,6)`);
  const mu0=await ev('P().coins');
  await ev(`document.querySelector('#muPlay').click()`); await sleep(100);
  check('▶️ Play starts the loop and wakes the main loop', await ev(`MU.playing&&loopOn&&document.querySelector('#muPlay').textContent.includes('Stop')`));
  await ev(`DB.settings.music=true;startMusic()`);
  check('the room music stays quiet while her loop plays', await ev(`musicTimer===null`));
  const seen=await ev(`new Promise(res=>{const s=new Set();const iv=setInterval(()=>s.add(MU.shown),40);setTimeout(()=>{clearInterval(iv);res([...s].filter(x=>x>=0).length);},2600);})`);
  check('the light moves along all 8 steps while it plays', seen===8, seen);
  await shot('M02-music-playing');
  check('only one step is lit at a time', await ev(`new Set([...document.querySelectorAll('#muGrid .mc.now')].map(e=>e.dataset.c)).size<=1`));
  await ev(`document.querySelector('#muSpeed [data-speed="2"]').click();document.querySelector('#muKit [data-kit=dreamy]').click()`);
  check('speed and sound kit are saved', await ev(`P().music.speed===2&&P().music.kit==='dreamy'&&document.querySelector('#muKit [data-kit=dreamy]').classList.contains('on')`));
  await ev(`document.querySelector('#muPlay').click()`); await sleep(150);
  check('⏹️ Stop stops it, clears the light and lets the main loop rest', await ev(`!MU.playing&&!document.querySelector('#muGrid .mc.now')&&!loopOn`));
  await ev(`DB.settings.music=false;stopMusic()`);
  await ev(`document.querySelector('#muPlay').click()`); await sleep(100); await ev(`show('room')`); await sleep(100);
  check('leaving the screen stops the loop', await ev(`!MU.playing`));
  await ev(`show('music')`); await sleep(150);
  check('the grid is still there when she comes back', await ev(`document.querySelectorAll('#muGrid .mc.on').length===7`));
  // saving loops: +3 for a new loop, 3 times a day
  await ev(`P().music.pay={day:'',n:0};muUse(MU_EMPTY);muTap(8,0);document.querySelector('#muSlots [data-slot="0"]').click()`); await sleep(100);
  check('a loop with fewer than 3 notes is not saved', await ev(`P().music.slots[0]===null`));
  await ev(`muTap(8,2);muTap(3,1);document.querySelector('#muSlots [data-slot="0"]').click()`); await sleep(150);
  check('saving a new loop in an empty slot pays 3 coins', await ev(`!!P().music.slots[0]&&P().music.slots[0].g===P().music.cur&&P().coins===${mu0}+3&&P().music.pay.n===1`), await ev(`P().coins-${mu0}`));
  check('a saved slot shows a little picture of the loop', await ev(`!!document.querySelector('#muSlots [data-slot="0"].full svg')`));
  await ev(`document.querySelector('#muSlots [data-slot="0"]').click()`); await sleep(100);
  check('tapping a full slot offers Load and Save', await ev(`(t=>t.includes('Load')&&t.includes('Save'))(document.querySelector('#modalBtns').textContent)`));
  await shot('M03-music-slot');
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Save')).click()`); await sleep(100);
  check('saving the same loop again pays nothing', await ev(`P().coins===${mu0}+3`));
  await ev(`muTap(4,5);document.querySelector('#muSlots [data-slot="1"]').click()`); await sleep(100);
  await ev(`muTap(4,6);document.querySelector('#muSlots [data-slot="2"]').click()`); await sleep(100);
  check('3 new loops pay 3 each', await ev(`P().coins===${mu0}+9&&P().music.pay.n===3`), await ev(`P().coins-${mu0}`));
  await ev(`muTap(4,7);document.querySelector('#muSlots [data-slot="2"]').click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Save')).click()`); await sleep(100);
  check('after 3 a day, saving still works but pays nothing (with a gentle note)', await ev(`P().coins===${mu0}+9&&P().music.slots[2].g===P().music.cur&&document.querySelector('#toast').textContent.includes('done for today')`));
  await ev(`P().music.pay.day='Mon Jan 01 2001';muTap(0,0);document.querySelector('#muSlots [data-slot="1"]').click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Save')).click()`); await sleep(100);
  check('a new day pays again', await ev(`P().coins===${mu0}+12&&P().music.pay.n===1`));
  const slot0=await ev(`JSON.stringify(P().music.slots[0])`);
  await ev(`document.querySelector('#muClear').click()`); await sleep(100); await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
  check('🗑️ Clear empties the grid (saved loops stay)', await ev(`P().music.cur===MU_EMPTY&&!document.querySelector('#muGrid .mc.on')&&P().music.slots.every(Boolean)`));
  await ev(`P().music.kit='chip';P().music.speed=0;document.querySelector('#muSlots [data-slot="0"]').click()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Load')).click()`); await sleep(100);
  check('▶ Load puts a saved loop back, with its sound and speed', await ev(`(s=>P().music.cur===s.g&&P().music.kit===s.kit&&P().music.speed===s.speed&&document.querySelectorAll('#muGrid .mc.on').length===(s.g.match(/1/g)||[]).length)(${slot0})`));
  await ev(`muTap(5,7);document.querySelector('#muIdeas').click()`); await sleep(100);
  check('🎁 Ideas offers 3 ready-made loops', await ev(`MU_IDEAS.length===3&&MU_IDEAS.every(z=>z.rows.length===9&&z.rows.every(r=>/^[01]{8}$/.test(r))&&MU_KITS[z.kit]&&MU_SPEEDS[z.speed])&&document.querySelectorAll('#modalBtns button').length===4`));
  await shot('M04-music-ideas');
  await ev(`document.querySelector('#modalBtns button').click()`); await sleep(100);
  check('loading over a loop that is not saved asks first', await ev(`document.querySelector('#modalTitle').textContent.includes('not saved')&&P().music.cur[5*8+7]==='1'`));
  await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
  check('…and Load anyway loads the idea (Bat Bop, Chip, fast)', await ev(`P().music.cur===MU_IDEAS[0].rows.join('')&&P().music.kit==='chip'&&P().music.speed===2`));
  await ev(`P().music.slots[0]={g:P().music.cur,kit:'chip',speed:2};document.querySelector('#muIdeas').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[2].click()`); await sleep(100);
  check('an idea loads straight away when nothing would be lost', await ev(`P().music.cur===MU_IDEAS[2].rows.join('')`));
  await shot('M05-music-idea');
  check('Read to me knows the Play and slot buttons', await ev(`speakLabel(document.querySelector('#muPlay'))==='Play'&&/Loop 1/.test(speakLabel(document.querySelector('#muSlots [data-slot="0"]')))`), await ev(`speakLabel(document.querySelector('#muPlay'))`));
  check('the 🎹 Beat Maker sticker for saving a loop', await ev(`(s=>stkDone(P(),s)&&s.page==='stage'&&!stkDone(Object.assign({},P(),{music:{slots:[null,null,null]}}),s))(STICKERS.find(s=>s.id==='beat1'))`));
  await ev(`closeModal()`);
  check('Android Back goes from the Music Maker to the room', await ev(`androidBack()&&cur==='room'`));
  await ev(`show('music');document.querySelector('#muPlay').click()`); await sleep(100);
  await ev(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))`); await sleep(100);
  check('switching away from the app stops the loop', await ev(`!MU.playing`));
  // phone sizes
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
  await ev(`renderMusic()`); await sleep(250); await shot('M06-phone-music');
  check('phone: the whole grid fits on screen with squares 36 px or more', await ev(`(()=>{const g=document.querySelector('#muGrid').getBoundingClientRect(),c=muCell(0,0).getBoundingClientRect();return g.right<=innerWidth&&g.bottom<=innerHeight&&c.width>=36;})()`), await ev(`muCell(0,0).getBoundingClientRect().width`));
  check('phone: the controls fit below the grid', await ev(`document.querySelector('#muIdeas').getBoundingClientRect().bottom<=innerHeight`));
  await send('Emulation.setDeviceMetricsOverride',{width:860,height:412,deviceScaleFactor:1,mobile:true});
  await ev(`renderMusic()`); await sleep(250); await shot('M07-landscape-music');
  check('landscape: the grid fits on screen', await ev(`(()=>{const g=document.querySelector('#muGrid').getBoundingClientRect();return g.right<=innerWidth&&g.bottom<=innerHeight&&g.top>=0;})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
  await ev(`renderMusic()`); await sleep(200);
  check('tablet: squares are big (60 px or more)', await ev(`muCell(0,0).getBoundingClientRect().width>=60`), await ev(`muCell(0,0).getBoundingClientRect().width`));
  // save data
  check('save version 22 adds music to older saves', await ev(`DB_VERSION>=22&&(()=>{const d={profiles:[{name:'Old'}]};MIGRATIONS[22](d);return typeof d.profiles[0].music==='object';})()`));
  await ev(`{const p=DB.profiles[0];p.music={kit:5,speed:9,cur:'012',slots:[{g:'1'},'x',{g:MU_EMPTY.replace('0','1'),kit:'chip',speed:0},7],pay:'odd'};normalize(p);}`);
  check('odd saved music is made safe', await ev(`(m=>m.kit==='soft'&&m.speed===1&&m.cur===MU_EMPTY&&m.slots.length===3&&m.slots[0]===null&&m.slots[1]===null&&m.slots[2].kit==='chip'&&m.pay.n===0)(DB.profiles[0].music)`));
  const muOld=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.version=21;d.profiles.forEach(p=>delete p.music);return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(muOld)})`); await sleep(400);
  check('a v1.37 backup restores with an empty Music Maker', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.music.cur===MU_EMPTY&&p.music.slots.every(s=>s===null))`));
  await ev(`closeModal()`);
  const muNew=await ev(`(()=>{const d=JSON.parse(JSON.stringify(DB));d.profiles[0].music.slots[1]={g:MU_IDEAS[1].rows.join(''),kit:'soft',speed:1};return JSON.stringify(d);})()`);
  await ev(`doRestore(${JSON.stringify(muNew)})`); await sleep(400);
  check('a v1.38 backup keeps saved loops', await ev(`DB.profiles[0].music.slots[1].g===MU_IDEAS[1].rows.join('')`));
  await ev(`closeModal();P().easy=true;show('room');goRoom(2)`); await sleep(300); await shot('M08-loft-keyboard-easy');
  check('Easy mode shows the 🎹 Music sign', await ev(`[...document.querySelectorAll('#roomSvg .sign')].some(s=>s.textContent.includes('Music'))`));
  await ev(`P().easy=false;goRoom(1);show('room')`);

  console.log('Room depth (v1.39): front to back by floor position');
  await ev(`window.dIx=el=>[...roomSvg.children].indexOf(el&&el.closest('#roomSvg > *'));window.dU=u=>roomSvg.querySelector('.deco[data-uid="'+u+'"]');window.dH=h=>roomSvg.querySelector('[data-hot="'+h+'"]');`);
  await ev(`(()=>{const p=P();closeModal();P().easy=false;show('room');goRoom(2);p.room2.items=p.room2.items.filter(i=>!/^dp/.test(i.uid));
    p.room2.items.push({uid:'dpFront',type:'plant',x:200,y:660,placed:true},{uid:'dpBack',type:'lava',x:200,y:540,placed:true},{uid:'dpMid',type:'plant',x:520,y:598,placed:true});renderRoom();})()`); await sleep(150);
  check('the Loft keyboard is drawn in front of a thing placed behind it (higher up the floor)', await ev(`dIx(dU('dpBack'))<dIx(dH('music'))`));
  check('…and behind a thing placed in front of it (lower on the floor), even if that one was placed first', await ev(`dIx(dU('dpFront'))>dIx(dH('music'))`));
  check('the buddy joins the same order: in front of things behind, behind things in front', await ev(`dIx(dU('dpMid'))<dIx(document.querySelector('#mascotG'))&&dIx(document.querySelector('#mascotG'))<dIx(dU('dpFront'))`));
  check('the code desk is in the order too', await ev(`dIx(dU('dpBack'))<dIx(dH('code'))&&dIx(dH('code'))<dIx(dU('dpFront'))`));
  await shot('N01-depth-loft');
  await ev(`P().room2.items.push(P().room2.items.splice(P().room2.items.findIndex(i=>i.uid==='dpBack'),1)[0]);renderRoom()`); await sleep(100);
  check('touching a thing no longer pulls it in front of things lower on the floor', await ev(`dIx(dU('dpBack'))<dIx(dH('music'))&&dIx(dU('dpBack'))<dIx(dU('dpFront'))`));
  check('wall things (the round window, the Stage sign) stay behind everything standing', await ev(`dIx(roomSvg.querySelector('[data-hot=stage]'))<dIx(dU('dpBack'))`));
  // decorating: built-ins, the buddy, the pet and gifts fade and let taps through
  await ev(`enterDecorate()`); await sleep(150);
  check('while decorating, the keyboard, desk and buddy fade', await ev(`[dH('music'),dH('code'),document.querySelector('#mascotG')].every(e=>getComputedStyle(e.closest('.fixed')).opacity==='0.35')`));
  await ev(`(()=>{const it=P().room2.items.find(i=>i.uid==='dpBack');it.x=196;it.y=560;P().room2.items.find(i=>i.uid==='dpFront').x=640;renderRoom();})()`); await sleep(100);
  check('a thing hidden behind the keyboard can still be grabbed while decorating', await ev(`(()=>{const r=dU('dpBack').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height*0.75);return !!e&&!!e.closest('.deco[data-uid="dpBack"]');})()`));
  await shot('N02-depth-decorating');
  await ev(`exitDecorate()`); await sleep(150);
  check('after Done the furniture looks normal again and can be tapped', await ev(`getComputedStyle(dH('music').closest('.fixed')).opacity==='1'&&(()=>{const r=dH('music').querySelector('rect').getBoundingClientRect(),e=document.elementFromPoint(r.left+30,r.top+10);return !!e&&!!e.closest('[data-hot=music]');})()`));
  // her room and the Backyard
  await ev(`(()=>{const p=P();goRoom(1);p.room.items.push({uid:'dpCl',type:'plant',x:860,y:520,placed:true},{uid:'dpCl2',type:'plant',x:860,y:640,placed:true});renderRoom();})()`); await sleep(100);
  check('her room: the closet hides a thing behind it and is hidden by a thing in front', await ev(`dIx(dU('dpCl'))<dIx(dH('closet'))&&dIx(dH('closet'))<dIx(dU('dpCl2'))&&dIx(dH('desk'))>dIx(dU('dpCl'))`));
  await shot('N03-depth-room');
  await ev(`(()=>{const p=P();goRoom(3);p.room3.items.push({uid:'dpY',type:'plant',x:780,y:560,placed:true},{uid:'dpY2',type:'plant',x:780,y:660,placed:true});renderRoom();})()`); await sleep(100);
  check('Backyard: the easel and the tree are in the order too', await ev(`dIx(dU('dpY'))<dIx(dH('brain'))&&dIx(dH('brain'))<dIx(dU('dpY2'))&&dIx(roomSvg.querySelector('[data-tree]'))<dIx(dU('dpY2'))`));
  check('the furniture functions still give the whole picture as text (for checks and snapshots)', await ev(`furniture().includes('data-hot="closet"')&&loftFurniture().includes('data-hot="music"')&&yardFurniture().includes('data-piece="shed"')&&typeof loftFurniture(true).floor[0].y==='number'`));
  await shot('N04-depth-yard');
  await ev(`(()=>{const p=P();[p.room,p.room2,p.room3].forEach(r=>{r.items=r.items.filter(i=>!/^dp/.test(i.uid));});save();goRoom(1);})()`);

  console.log('Studio + getting around (v1.40)');
  await ev(`(()=>{closeModal();exitDecorate(true);stkPaused=true;const p=P();p.easy=false;applyEasy();p.night={};p.coins=100;p.dream='';themePick.shop='all';p.room4={wall:'',floor:'',items:[]};save();show('room');goRoom(1);})()`); await sleep(200);
  const stTabs=()=>ev(`[...document.querySelectorAll('#roomTabs [data-go]')].map(b=>b.className.split('rt-')[1]+':'+b.dataset.go).join('|')`);
  check('her room: ⬆️ Loft, ➡️ Studio, ⬇️ Basement and ⬅️ Kitchen tabs, each with a spoken name', (await stTabs())==='up:2|right:4|down:5|left:6'&&await ev(`[...document.querySelectorAll('#roomTabs .rtab')].every(b=>/^Go to the /.test(b.getAttribute('aria-label')))`), await stTabs());
  check('the tabs are at least 48 px and sit inside the screen', await ev(`[...document.querySelectorAll('#roomTabs .rtab')].every(b=>{const r=b.getBoundingClientRect();return r.width>=48&&r.height>=48&&r.left>=0&&r.right<=innerWidth;})`));
  check('the left tab is clear of the 🌙 and 📷 buttons', await ev(`(()=>{const t=document.querySelector('.rt-left').getBoundingClientRect(),s=document.querySelector('#roomSnapBtn').getBoundingClientRect();return t.top>=s.bottom;})()`));
  await shot('S01-room-tabs');
  await ev(`document.querySelector('#roomTabs [data-go="4"]').click()`); await sleep(250);
  check('➡️ opens the Studio', await ev(`roomNo===4&&cur==='room'&&document.querySelector('#roomTitle').textContent.endsWith("'s Studio")`));
  check('a first visit gives it her room color wall and the wood floor', await ev(`(()=>{const p=P(),r=ROOM_START[p.color];return p.room4.wall===(r&&WALLS[r[0]]?r[0]:'lavender')&&p.room4.floor==='wood'&&(p.owned.includes('wall:'+p.room4.wall)||!WALLS[p.room4.wall].price);})()`));
  check('nothing is built in: no furniture to tap, only the buddy and the pet', await ev(`[...document.querySelectorAll('#roomSvg [data-hot]')].every(e=>['pet','gift','visitor'].includes(e.dataset.hot))&&!!document.querySelector('#mascotG')`));
  check('Fuzzy says hello while the Studio is empty', await ev(`!!document.querySelector('#bubble')&&document.querySelector('#bubble').textContent.includes('Studio')`));
  check('the Studio has one ⬅️ tab back to her room', (await stTabs())==='left:1'&&await ev(`document.querySelector('.rt-left').getAttribute('aria-label')==='Back to my room'`), await stTabs());
  await shot('S02-studio-empty');
  // decorating
  await ev(`enterDecorate()`); await sleep(150);
  check('the tabs hide while decorating', (await stTabs())==='');
  await ev(`document.querySelector('[data-dt=colors]').click()`); await sleep(100);
  check('🎨 Colors says there is nothing built in to color', await ev(`document.querySelector('#decoGrid .empty').textContent.includes('nothing to color')`));
  await ev(`document.querySelector('[data-dt=shop]').click()`); await sleep(150);
  check('the Shop lists the Built-in Shelf first, marked Free', await ev(`(()=>{const t=document.querySelector('#decoGrid [data-buy]');return t.dataset.buy==='builtShelf'&&t.querySelector('.tp').textContent==='Free';})()`));
  await ev(`document.querySelector('#decoGrid [data-buy=builtShelf]').click()`); await sleep(150);
  check('it goes straight into the Studio, with no question and no coins taken', await ev(`document.querySelector('#modal').classList.contains('hidden')&&P().coins===100&&P().room4.items.some(i=>i.type==='builtShelf'&&i.placed)`));
  check('it is also listed first in the other rooms', await ev(`(()=>{goRoom(2);const t=document.querySelector('#decoGrid [data-buy]');goRoom(4);return t.dataset.buy==='builtShelf';})()`));
  check('it has a theme chip (☁️ Cute)', await ev(`themesOf('decor:builtShelf',DECOR.builtShelf).includes('cute')`));
  await ev(`(()=>{const p=P(),s=p.room4.items.find(i=>i.type==='builtShelf');s.x=500;s.y=260;const it={uid:'stP',type:'plant',x:600,y:228,placed:true};p.room4.items.push(it);window._snap=snapToShelf(it);renderRoom();})()`); await sleep(100);
  check('a plant dropped near it sits on it', await ev(`window._snap===true&&P().room4.items.find(i=>i.uid==='stP').y===260-44`));
  check('buying in the Studio leaves the other rooms alone', await ev(`!P().room.items.some(i=>i.type==='builtShelf')&&!P().room2.items.some(i=>i.type==='builtShelf')`));
  await ev(`for(const k of ['lava','plant','disco','eggChair'])P().room4.items.push(Object.assign({uid:'st'+k,type:k,placed:true},spot(k)));exitDecorate()`); await sleep(150);
  await shot('S03-studio-decorated');
  check('5 things in the Studio earn ✨ Studio Star', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='studio5'))&&STICKERS.find(s=>s.id==='studio5').page==='room'`));
  check('allItems and rooms() include the Studio', await ev(`rooms(P()).length>=5&&rooms(P())[3]===P().room4&&allItems(P()).some(i=>i.uid==='stP')`));
  // night mode: the Studio has no window, so no Loft window appears
  await ev(`document.querySelector('#nightBtn').click()`); await sleep(150);
  check('🌙 works in the Studio, without the Loft window', await ev(`P().night['4']===true&&!!document.querySelector('#roomSvg .night')&&!document.querySelector('#roomSvg circle[cx="340"][cy="140"]')`));
  await shot('S04-studio-night');
  await ev(`document.querySelector('#nightBtn').click()`); await sleep(100);
  // night stars: the Big Dipper (7 stars, no lines) in the Backyard sky; no stars on the indoor walls
  for(const n of [1,2,3,4]){
    await ev(`(()=>{const p=P();p.night={};p.night[${n}]=true;goRoom(${n});})()`); await sleep(150); await shot('S04-night-'+n);
    if(n===3){
      check('Backyard at night: the Big Dipper, 7 stars in the sky and no lines', await ev(`document.querySelectorAll('#roomSvg [data-dipper] path').length===7&&dipperPts().every(([x,y])=>x>=300&&x<=820&&y>=10&&y<=300)&&!document.querySelector('#roomSvg .night path[stroke]')`));
    } else {
      check(`room ${n} at night: no stars on the wall`, await ev(`!document.querySelector('#roomSvg [data-dipper]')&&!document.querySelector('#roomSvg [fill="#c8ffb0"]')`));
    }
  }
  await ev(`(()=>{P().night={};save();goRoom(4);})()`); await sleep(100);
  check('the Studio has its own layouts', await ev(`Array.isArray(P().presets[4])&&P().presets[4].length===3&&(()=>{enterDecorate();document.querySelector('[data-dt=layouts]').click();const n=document.querySelectorAll('#decoGrid *').length;exitDecorate();return n>0;})()`));
  // 🗺️ the map
  await ev(`document.querySelector('#mapBtn').click()`); await sleep(150);
  check('🗺️ shows every room, the Studio marked ⭐ Here', await ev(`document.querySelectorAll('#modalBody [data-map]').length===ROOM_MAP.length&&document.querySelector('#modalBody .hm-room.on').dataset.map==='4'&&document.querySelector('#modalBody .hm-room.on').textContent.includes('Here')`));
  check('the map buttons are big enough to tap', await ev(`[...document.querySelectorAll('#modalBody .hm-room')].every(b=>{const r=b.getBoundingClientRect();return r.width>=48&&r.height>=48;})`));
  await shot('S05-map');
  await ev(`document.querySelector('[data-map="3"]').click()`); await sleep(200);
  check('tapping the Backyard on the map goes there and closes the map', await ev(`roomNo===3&&document.querySelector('#modal').classList.contains('hidden')`));
  await ev(`document.querySelector('#mapBtn').click()`); await sleep(100); await ev(`document.querySelector('[data-map="3"]').click()`); await sleep(100);
  check('tapping the room she is in just closes the map', await ev(`roomNo===3&&document.querySelector('#modal').classList.contains('hidden')`));
  check('Android Back from the Backyard goes to her room', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===1`));
  await ev(`goRoom(4)`); await sleep(100);
  check('Android Back from the Studio goes to her room, then the profiles', await ev(`window.androidBack()===true&&roomNo===1&&cur==='room'&&window.androidBack()===true&&cur==='profiles'`));
  await ev(`enterRoom()`); await sleep(200);
  // the window is a shortcut outside
  await ev(`document.querySelector('#roomSvg [data-hot=window]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(200);
  check('her window is a shortcut to the Backyard (Soccer is at the goal)', await ev(`cur==='room'&&roomNo===3`));
  check('Read to me calls the window "Backyard"', await ev(`HOT_WORDS.window==='Backyard'`));
  await ev(`goRoom(1);P().easy=true;applyEasy();renderRoom()`); await sleep(150);
  check('Easy mode: the window sign says Outside, and the tabs get bigger', await ev(`[...document.querySelectorAll('#roomSvg .sign')].some(s=>s.textContent.includes('Outside'))&&document.querySelector('.rtab').getBoundingClientRect().width>=68`));
  await shot('S06-room-tabs-easy');
  await ev(`P().easy=false;applyEasy();renderRoom()`);
  // phone sizes
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  check('phone: the top bar fits, with 🗺️ Map as an icon', await ev(`(()=>{const t=document.querySelector('#scr-room .topbar'),m=document.querySelector('#mapBtn').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&m.right<=innerWidth&&m.width>=48;})()`));
  check('phone: the tabs sit inside the screen', await ev(`[...document.querySelectorAll('#roomTabs .rtab')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})`));
  // upright phone: the picture is a band in the middle; the tabs must sit in the empty space, not on the room
  const offPic=()=>ev(`(()=>{const s=document.querySelector('#roomSvg').getBoundingClientRect(),h=Math.min(s.height,s.width*0.7),top=s.top+(s.height-h)/2,bot=top+h;
    return [...document.querySelectorAll('#roomTabs .rtab')].every(b=>{const r=b.getBoundingClientRect();return r.bottom<=top+1||r.top>=bot-1;});})()`);
  check('phone: the arrow tabs sit above or below the room picture, not on it', await offPic());
  await ev(`goRoom(3)`); await sleep(150);
  check('phone: the Backyard\'s ➡️ tab is off the picture too', await offPic());
  await ev(`goRoom(1);P().easy=true;applyEasy();renderRoom()`); await sleep(150);
  check('phone, Easy mode: the bigger tabs are still off the picture and 48 px or more', await offPic()&&await ev(`[...document.querySelectorAll('#roomTabs .rtab')].every(b=>b.getBoundingClientRect().height>=48)`));
  await ev(`P().easy=false;applyEasy();renderRoom()`); await sleep(150);
  await ev(`document.querySelector('#mascotG')&&document.querySelector('#mascotG').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(150);
  check('phone: the emote bar does not cover the tabs', await ev(`(()=>{const e=document.querySelector('#emoteBar');if(e.classList.contains('hidden'))return true;const a=e.getBoundingClientRect();return [...document.querySelectorAll('#roomTabs .rtab')].every(t=>{const b=t.getBoundingClientRect();return a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top;});})()`));
  await shot('S07-phone-tabs');
  await ev(`emoteBar(false)`);
  await ev(`document.querySelector('#mapBtn').click()`); await sleep(150); await shot('S08-phone-map');
  check('phone: the map fits the screen', await ev(`[...document.querySelectorAll('#modalBody .hm-room')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})`));
  await ev(`closeModal()`);
  await send('Emulation.setDeviceMetricsOverride',{width:860,height:412,deviceScaleFactor:1,mobile:true}); await sleep(300); await shot('S09-phone-landscape-tabs');
  check('phone landscape: the tabs do not cover each other or the 📷 button', await ev(`(()=>{const B=[...document.querySelectorAll('#roomTabs .rtab'),document.querySelector('#roomSnapBtn')].map(b=>b.getBoundingClientRect());return B.every((a,i)=>B.every((b,j)=>i===j||a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));})()`));
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
  // save data
  const v39=await ev(`JSON.stringify(Object.assign({},DB,{version:22,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.room4;q.presets={1:q.presets[1],2:q.presets[2],3:q.presets[3]};return q;})}))`);
  const v40=await ev(`JSON.stringify(DB)`);
  await ev(`doRestore(${JSON.stringify(v39)})`); await sleep(300);
  check('a v1.39 backup restores with an empty Studio (save version 23 or later)', await ev(`DB.version===DB_VERSION&&DB_VERSION>=23&&DB.profiles.every(p=>p.room4&&p.room4.wall===''&&p.room4.items.length===0&&p.presets[4].length===3)`));
  await ev(`doRestore(${JSON.stringify(v40)})`); await sleep(300);
  check('a v1.40 backup keeps the Studio and its things', await ev(`DB.profiles.some(p=>p.room4.wall&&p.room4.items.some(i=>i.type==='builtShelf'))`));
  await ev(`closeModal();{const p=DB.profiles[0];p.room4=['oops'];p.night={'4':true,'9':true};normalize(p);}`);
  check('odd Studio data is made safe', await ev(`(()=>{const p=DB.profiles[0];return !Array.isArray(p.room4)&&p.room4.wall===''&&Array.isArray(p.room4.items)&&p.night['4']===true&&!p.night['9'];})()`));
  await ev(`(()=>{const p=DB.profiles[0];p.night={};DB.activeId=p.id;save();enterRoom();goRoom(4);})()`); await sleep(200);
  check('…and a visit sets it up again', await ev(`!!P().room4.wall&&P().room4.floor==='wood'&&!!document.querySelector('#roomSvg rect')`));
  await ev(`(()=>{const p=P();p.room4.items=p.room4.items.filter(i=>!/^st/.test(i.uid)&&i.type!=='builtShelf');save();goRoom(1);})()`);

  console.log('Visitors & wishes (v1.41)');
  // A helper in the page that makes the room on screen (and her outfit) meet one wish, using only things the Shop sells.
  await ev(`window.vMeet=w=>{const p=P();for(const pt of w.parts){
      if(pt===vYard){goRoom(3);continue;}
      const R=curRoom(p);
      if(pt===vRug)R.items.push({uid:'vt'+uid(),type:'starRug',x:500,y:660,placed:true});
      else if(pt===vPosters){for(let i=0;i<2;i++)R.items.push({uid:'vt'+uid(),type:'poster',art:'none',x:300+i*200,y:220,placed:true});}
      else if(pt===vGlow)R.items.push({uid:'vt'+uid(),type:'lava',x:300,y:600,placed:true});
      else if(pt===vNight)p.night[roomNo]=true;
      else if(pt.wear){let n=0;for(const c of Object.keys(CLOSET)){if(['kind','fur','face'].includes(c)||n>=pt.n)continue;
          const it=CLOSET[c].items.find(i=>i.id!=='none'&&themesOf(c+':'+i.id,i).some(t=>pt.th.includes(t)));if(it){p.look[c]=it.id;n++;}}}
      else {const ks=Object.keys(DECOR).filter(k=>{const d=DECOR[k];return !d.art&&!d.award&&!d.dream&&themesOf('decor:'+k,d).some(t=>pt.th.includes(t));}).slice(0,pt.n);
        ks.forEach((k,i)=>R.items.push({uid:'vt'+uid(),type:k,x:200+i*150,y:DECOR[k].wall?220:600,placed:true}));}
    }};
    window.vClear=()=>{const p=P();rooms(p).forEach(R=>{R.items=R.items.filter(i=>!/^vt/.test(i.uid));});p.night={};p.look=Object.assign({},DEFAULT_LOOK,{kind:p.look.kind,face:p.look.face,fur:p.look.fur});};`);
  await ev(`(()=>{closeModal();exitDecorate(true);stkPaused=true;const p=P();p.easy=false;applyEasy();p.coins=100;p.visit={cur:'',day:'',done:[]};
    window._vKeep=rooms(p).map(R=>R.items);rooms(p).forEach(R=>{R.items=[];});vClear();save();show('room');goRoom(1);})()`); await sleep(500);
  check('18 wishes, 3 for each of the 6 friends, with different ids', await ev(`VISIT_WISHES.length===18&&new Set(VISIT_WISHES.map(w=>w.id)).size===18&&Object.keys(VISIT_FRIENDS).every(f=>VISIT_WISHES.filter(w=>w.who===f).length===3)`));
  check('the first friend knocks straight away (Mochi)', await ev(`P().visit.cur==='mochi1'&&!!document.querySelector('#roomSvg .visitor[data-hot=visitor]')`));
  check('…and the friend is in every room', await ev(`[2,3,4,1].every(n=>{goRoom(n);return !!document.querySelector('#roomSvg .visitor');})`));
  check('the friend is a little picture (no #fuzz filter) and moves in steps', await ev(`!document.querySelector('#roomSvg .visitor [filter]')&&/^steps/.test(getComputedStyle(document.querySelector('#roomSvg .visitor .an-bob')).animationTimingFunction)`));
  check('Read to me knows the visitor', await ev(`speakLabel(document.querySelector('#roomSvg .visitor'))==='A friend is visiting'`));
  await shot('V01-visitor');
  // every wish: not met in an empty room, met once its things are there (all for sale, no big dreams)
  const wishBad=await ev(`(()=>{const out=[];for(const w of VISIT_WISHES){vClear();goRoom(4);
      if(vMet(P(),w)){out.push(w.id+': met with nothing');continue;}
      vMeet(w); if(!vMet(P(),w))out.push(w.id+': not met: '+JSON.stringify(vPartsDone(P(),w).map(x=>x.have)));
      for(const pt of w.parts.filter(x=>x.th&&!x.wear)){const n=Object.keys(DECOR).filter(k=>{const d=DECOR[k];return !d.art&&!d.award&&!d.dream&&themesOf('decor:'+k,d).some(t=>pt.th.includes(t));}).length;if(n<pt.n+1)out.push(w.id+': only '+n+' to pick from');}
      goRoom(1);} vClear();return out;})()`);
  check('every wish needs something, and can be met with things from the Shop or the Closet', wishBad.length===0, wishBad);
  // the card
  await ev(`goRoom(1);document.querySelector('#roomSvg .visitor').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(200);
  check('tapping the friend opens the wish card', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&/Mochi/.test(document.querySelector('#modalTitle').textContent)&&document.querySelectorAll('#modalBody .vs-row').length===2`));
  check('the card\'s lines and buttons are big enough to tap', await ev(`[...document.querySelectorAll('#modalBody .vs-row,#modalBody .vs-x,#modalBtns .btn')].every(b=>{const r=b.getBoundingClientRect();return r.height>=48;})`));
  await shot('V02-wish-card');
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>/Show me/.test(b.textContent)).click()`); await sleep(150);
  check('Show me! before it is done: a kind "Almost!", the card stays open, no coins', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&/Almost!/.test(document.querySelector('.vs-msg').textContent)&&P().coins===100&&P().visit.cur==='mochi1'`));
  // 💡 help from a line: the Shop with the right chip
  await ev(`document.querySelector('#modalBody [data-vs-help="0"]').click()`); await sleep(200);
  check('💡 a "things" line opens the Shop with that theme chip picked', await ev(`decorating&&decoTab==='shop'&&themePick.shop==='cute'&&!!document.querySelector('#decoGrid [data-theme=cute].on')&&document.querySelector('#modal').classList.contains('hidden')`));
  await ev(`exitDecorate()`);
  // meet it and show
  await ev(`vMeet(vWishOf('mochi1'));renderRoom();visitTap()`); await sleep(150);
  check('…the card ticks the lines that are done', await ev(`document.querySelectorAll('#modalBody .vs-row.ok').length===2`));
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>/Show me/.test(b.textContent)).click()`); await sleep(250);
  check('done: +5 coins, the wish is saved, and a thank-you', await ev(`P().coins===105&&P().visit.done.join()==='mochi1'&&P().visit.cur===''&&P().visit.day===fpDay()&&/loves it/.test(document.querySelector('#modalTitle').textContent)`));
  await shot('V03-thank-you');
  await ev(`closeModal();renderRoom()`);
  check('no new friend the same day', await ev(`P().visit.cur===''&&!document.querySelector('#roomSvg .visitor')`));
  await ev(`P().visit.day='Mon Jan 01 2001';renderRoom()`); await sleep(100);
  check('the next day, the next friend knocks (Boo)', await ev(`P().visit.cur==='boo1'&&!!document.querySelector('#roomSvg .visitor')`));
  // 🔄 another wish
  await ev(`visitTap();[...document.querySelectorAll('#modalBtns .btn')].find(b=>/Other/.test(b.textContent)).click()`); await sleep(150);
  check('🔄 Other wish brings the next friend, and keeps Boo\'s wish for later', await ev(`P().visit.cur==='flap1'&&!P().visit.done.includes('boo1')`));
  // 💡 help for clothes: the Closet
  await ev(`P().visit.cur='zip1';save();visitTap();document.querySelector('#modalBody [data-vs-help="0"]').click()`); await sleep(200);
  check('💡 a clothes line opens the Closet with that chip', await ev(`cur==='closet'&&themePick.closet==='sport'&&!!document.querySelector('#closetGrid [data-theme=sport].on')`));
  await ev(`show('room');goRoom(1)`); await sleep(100);
  // 💡 help for going outside
  await ev(`P().visit.cur='hop1';save();renderRoom();visitTap();document.querySelector('#modalBody [data-vs-help="0"]').click()`); await sleep(200);
  check('💡 "Out in the Backyard" takes her there, and the friend comes along', await ev(`roomNo===3&&!!document.querySelector('#roomSvg .visitor')`));
  // the plush after all 3 of a friend's wishes
  await ev(`(()=>{vClear();goRoom(1);const p=P();p.visit.done=['mochi1','mochi2'];p.visit.cur='mochi3';p.coins=100;vMeet(vWishOf('mochi3'));save();renderRoom();visitTap();})()`); await sleep(100);
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>/Show me/.test(b.textContent)).click()`); await sleep(250);
  check('all 3 of Mochi\'s wishes: a Mochi Plush in the room, where Mochi stood', await ev(`P().room.items.some(i=>i.type==='plushMochi'&&i.placed&&i.x===VISIT_SPOT.x)&&!!document.querySelector('#modalBody .vs-plush')&&P().coins===105`));
  check('plushes are prizes: never in the Shop', await ev(`Object.values(VISIT_PLUSH).every(k=>DECOR[k].award)`));
  await ev(`closeModal();renderRoom()`); await sleep(100); await shot('V04-plush');
  // stickers
  await ev(`stkPaused=false;checkStickers();stkPaused=true;closeModal()`);
  check('the 🚪 Friends sticker page: Welcome! after the first wish', await ev(`!!STK_PAGES.friends&&P().stickers.includes('wish1')&&STICKERS.filter(s=>s.page==='friends').length===9`));
  // every wish done: nobody knocks again
  await ev(`(()=>{const p=P();p.visit={cur:'',day:'',done:VISIT_WISHES.map(w=>w.id)};save();renderRoom();})()`);
  check('when every wish has come true, nobody knocks', await ev(`P().visit.cur===''&&!document.querySelector('#roomSvg .visitor')`));
  // phone
  await ev(`P().visit={cur:'bolt2',day:'',done:[]};save();renderRoom()`);
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  await ev(`visitTap()`); await sleep(150); await shot('V05-phone-card');
  check('phone: the wish card fits the screen', await ev(`(()=>{const r=document.querySelector('.modal-card').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&[...document.querySelectorAll('#modalBtns .btn')].every(b=>b.getBoundingClientRect().right<=innerWidth);})()`));
  await ev(`closeModal()`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
  // save data
  const v40b=await ev(`JSON.stringify(Object.assign({},DB,{version:23,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.visit;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v40b)})`); await sleep(300);
  check('a v1.40 backup restores with no wishes done (save version 24 or later)', await ev(`DB.version===DB_VERSION&&DB_VERSION>=24&&DB.profiles.every(p=>p.visit&&p.visit.cur===''&&p.visit.done.length===0)`));
  await ev(`closeModal();{const p=DB.profiles[0];p.visit={cur:7,day:null,done:['zip1',3,'zip1']};normalize(p);}`);
  check('odd visitor data is made safe', await ev(`(()=>{const v=DB.profiles[0].visit;return v.cur===''&&v.day===''&&v.done.join()==='zip1';})()`));
  await ev(`(()=>{const p=DB.profiles[0];DB.activeId=p.id;p.visit.cur='nope';p.visit.done=[];p.visit.day='';save();enterRoom();})()`); await sleep(200);
  check('an unknown wish id is skipped: the first wish not done comes instead', await ev(`P().visit.cur==='mochi1'`));
  await ev(`(()=>{vClear();const p=P();if(window._vKeep&&p===DB.profiles[0])rooms(p).forEach((R,i)=>{R.items=_vKeep[i];});save();closeModal();})()`);

  console.log('Two-player games (v1.42)');
  await ev(`(()=>{closeModal();stkPaused=true;const p=P();window._tgMe=p.id;p.easy=false;applyEasy();p.coins=100;p.duo={day:'',n:0,soccer:0,memory:0,stage:0};
    let q=DB.profiles.find(x=>x.name==='Pal');if(!q){q=newProfile('Pal','white','mint','⭐');DB.profiles.push(q);}q.coins=50;q.duo={day:'',n:0,soccer:0,memory:0,stage:0};
    window._tgPal=q.id;window._tgBest=JSON.stringify([p.soccer.best,p.soccer.keep.best,p.stats.matches,p.stage.best,p.brain.solved]);TG.p2=null;save();show('soccer');})()`); await sleep(300);
  check('Soccer has a 👯 Duel tab', await ev(`!!document.querySelector('#socTabs [data-duo=soccer]')`));
  await ev(`document.querySelector('#socTabs [data-duo=soccer]').click()`); await sleep(150);
  check('👯 asks who is playing: every other room and 👤 Guest, big enough to tap', await ev(`document.querySelectorAll('#modalBody [data-tg-who]').length===DB.profiles.length&&!!document.querySelector('#modalBody [data-tg-who=guest]')&&[...document.querySelectorAll('#modalBody [data-tg-who]')].every(b=>b.getBoundingClientRect().height>=48)`));
  await shot('T01-who-plays');
  await ev(`document.querySelector('#modalBody [data-tg-who="'+_tgPal+'"]').click()`); await sleep(300);
  check('picking Pal starts the duel: both players in the score, the kicker first', await ev(`TGS.on&&document.querySelector('#socTitle').textContent.includes('Duel')&&document.querySelectorAll('#socScore .tg-row').length===2&&tgKicker().id===_tgMe&&tgKeeper().id===_tgPal&&TGS.state==='aim'`));
  // two fingers at once: the kicker swipes while the keeper touches the goal
  const pd=(type,id,x,y)=>ev(`(()=>{const r=socCv.getBoundingClientRect();socCv.dispatchEvent(new PointerEvent('${type}',{pointerId:${id},clientX:r.left+${x},clientY:r.top+${y},bubbles:true}));})()`);
  const G=await ev(`({bx:TGS.g.bx,by:TGS.g.by,cx:TGS.g.cx,gy:TGS.g.gy,GW:TGS.g.GW,GH:TGS.g.GH})`);
  await pd('pointerdown',1,G.bx,G.by); await pd('pointermove',1,G.bx+10,G.by-80);
  await pd('pointerdown',2,G.cx-G.GW*0.3,G.gy-G.GH*0.4); await pd('pointerup',2,G.cx-G.GW*0.3,G.gy-G.GH*0.4);
  check('the keeper can\'t dive before the kick', await ev(`TGS.state==='aim'&&!TGS.tgt`));
  await pd('pointermove',1,G.bx+20,G.by-160); await pd('pointerup',1,G.bx+24,G.by-200);
  check('the kicker\'s swipe up from the ball shoots', await ev(`TGS.state==='fly'&&!!TGS.shot&&TGS.shot.u>0`));
  await pd('pointerdown',3,G.cx+G.GW*0.3,G.gy-G.GH*0.3); await pd('pointerup',3,G.cx+G.GW*0.3,G.gy-G.GH*0.3);
  check('…and the keeper\'s tap in the goal dives that way', await ev(`!!TGS.tgt&&TGS.tgt.x>0.2`));
  await shot('T02-duel');
  await sleep(1800);
  check('the shot ends as a goal or a save, for the right player', await ev(`TGS.shots.length===1&&TGS.shots[0].by===0&&['goal','saved','post','wide','over'].includes(TGS.shot.res)`));
  await sleep(1900);
  check('🔄 then they switch: Pal kicks, the other keeps', await ev(`TGS.state==='aim'&&tgKicker().id===_tgPal&&tgKeeper().id===_tgMe`));
  // jump to the last shot
  await ev(`TGS.shots.push(...Array.from({length:8},(_,i)=>({by:(i+1)%2,goal:i%3===0})));tgSocScore()`);
  const G2=await ev(`({bx:TGS.g.bx,by:TGS.g.by})`);
  await pd('pointerdown',4,G2.bx,G2.by); await pd('pointermove',4,G2.bx-10,G2.by-90); await pd('pointerup',4,G2.bx-14,G2.by-200);
  await sleep(3800);
  check('after 10 shots: both scores and a cheer for both', await ev(`TGS.state==='done'&&document.querySelector('#modalTitle').textContent.includes('Duel')&&document.querySelectorAll('#modalBody .tg-sc').length===2&&/Great game|tie/.test(document.querySelector('#modalBody').textContent)`));
  check('…and +3 coins for each room', await ev(`P().coins===103&&DB.profiles.find(x=>x.id===_tgPal).coins===53&&P().duo.soccer===1&&DB.profiles.find(x=>x.id===_tgPal).duo.soccer===1`));
  await shot('T03-duel-end');
  await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>/Just me/.test(b.textContent)).click()`); await sleep(200);
  check('⚽ Just me goes back to the normal game', await ev(`!TGS.on&&!document.querySelector('#socTitle').textContent.includes('Duel')&&!document.querySelector('#socScore .tg-row')`));
  await ev(`document.querySelector('#socTabs [data-duo=soccer]').click()`); await sleep(100); await ev(`document.querySelector('#modalBody [data-tg-who="'+_tgPal+'"]').click()`); await sleep(150);
  await ev(`document.querySelector('#socTabs [data-mode=kick]').click()`); await sleep(150);
  check('the ⚽ Kick tab also leaves the duel', await ev(`!TGS.on&&P().soccer.mode==='kick'&&document.querySelector('#socTabs [data-mode=kick]').classList.contains('on')`));
  // 🃏 Memory for 2
  await ev(`P().brain.level.memory='easy';show('brain')`); await sleep(200);
  check('Brain Games has 👯 Memory for 2 at the top, on screen without scrolling', await ev(`(()=>{const b=document.querySelector('#brMenu [data-duo=memory]'),g=document.querySelector('#brMenu .br-games');return !!b&&b.getBoundingClientRect().bottom<=innerHeight&&b.getBoundingClientRect().bottom<=g.getBoundingClientRect().top;})()`));
  await ev(`brOpen('memory')`); await sleep(150);
  check('Memory Match itself has a 👯 2 players tab; the other games don\'t', await ev(`!document.querySelector('#brTabs [data-duo=memory]').classList.contains('hidden')&&(brOpen('snack'),document.querySelector('#brTabs [data-duo=memory]').classList.contains('hidden'))`));
  await ev(`brPuzzle('memory','medium',0);document.querySelector('#brTabs [data-duo=memory]').click()`); await sleep(100);
  await ev(`document.querySelector('#modalBody [data-tg-who="'+_tgPal+'"]').click()`); await sleep(200);
  check('…which starts Memory for 2 on the level she was playing', await ev(`BR.view==='duo'&&TGM.lvl==='medium'&&document.querySelectorAll('#brDuo [data-tg-c]').length===12`));
  await ev(`brMenu()`); await sleep(100);
  await ev(`document.querySelector('#brMenu [data-duo=memory]').click()`); await sleep(100);
  await ev(`document.querySelector('#modalBody [data-tg-who="'+_tgPal+'"]').click()`); await sleep(200);
  check('a 6-card board with both players, and whose turn it is', await ev(`BR.view==='duo'&&document.querySelectorAll('#brDuo [data-tg-c]').length===6&&document.querySelectorAll('#tgTurn .tg-sc').length===2&&TGM.turn===0&&/turn/.test(document.querySelector('#tgTurn').textContent)`));
  const memTapC=i=>ev(`document.querySelector('#brDuo [data-tg-c="${i}"]').click()`);
  const pairs=await ev(`(()=>{const m={};TGM.cards.forEach((c,i)=>{(m[c.id]=m[c.id]||[]).push(i);});return Object.values(m);})()`);
  await memTapC(pairs[0][0]); await memTapC(pairs[1][0]); await sleep(1100);
  check('a miss flips back and passes the turn', await ev(`TGM.turn===1&&TGM.pts.join()==='0,0'&&!document.querySelector('#brDuo .mem-card.open')`));
  await memTapC(pairs[0][0]); await memTapC(pairs[0][1]); await sleep(100);
  check('a pair gives a point and another go', await ev(`TGM.turn===1&&TGM.pts.join()==='0,1'&&document.querySelectorAll('#brDuo .mem-card.got').length===2`));
  await shot('T04-memory-duo');
  for(const pr of pairs.slice(1)){await memTapC(pr[0]);await memTapC(pr[1]);await sleep(80);}
  await sleep(900);
  check('all pairs found: both scores and a cheer, +3 coins each, nothing marked solved', await ev(`/Memory for 2/.test(document.querySelector('#modalTitle').textContent)&&TGM.pts.join()==='0,3'&&P().coins===106&&DB.profiles.find(x=>x.id===_tgPal).coins===56&&!P().brain.solved.some(id=>/^memory:/.test(id)&&!JSON.parse(_tgBest)[4].includes(id))`));
  await ev(`closeModal();brBackKey()`); await sleep(100);
  check('Back from Memory for 2 goes to the menu', await ev(`BR.view==='menu'&&document.querySelector('#brDuo').classList.contains('hidden')`));
  // 🎤 Stage together
  await ev(`show('stage')`); await sleep(150);
  await ev(`document.querySelector('#stgTabs [data-duo=stage]').click()`); await sleep(100);
  await ev(`document.querySelector('#modalBody [data-tg-who="'+_tgPal+'"]').click()`); await sleep(150);
  check('Stage 👯 Together: its tab is on and the hint says who has which circle', await ev(`TGT.on&&document.querySelector('#stgTabs [data-duo]').classList.contains('on')&&/Pal/.test(document.querySelector('#stgHint').textContent)`));
  await ev(`document.querySelector('#stgSongs [data-song=starlight]').click()`); await sleep(400);
  check('a song together: 2 pads, notes for both, both buddies dancing, names by the pads', await ev(`STG.lvl==='duo'&&STG.notes.some(n=>n.lane===0)&&STG.notes.some(n=>n.lane===1)&&document.querySelectorAll('#stgMascot svg').length===2&&!document.querySelector('#stgNames').classList.contains('hidden')&&document.querySelector('#stgN2').textContent.includes('Pal')`));
  await shot('T05-stage-together');
  await ev(`(()=>{STG.notes.forEach((n,i)=>{if(n.lane===0||i%2)stTap(n.lane,n.t);});stFinish();})()`); await sleep(200);
  check('the end: a team score, notes for each player, +3 coins each', await ev(`STG.state==='done'&&document.querySelectorAll('#modalBody .tg-sc').length===2&&/Team score/.test(document.querySelector('#modalBody').textContent)&&P().coins===109&&DB.profiles.find(x=>x.id===_tgPal).coins===59`));
  check('two-player games never change her bests, matches, stars or solved puzzles', await ev(`JSON.stringify([P().soccer.best,P().soccer.keep.best,P().stats.matches,P().stage.best,P().brain.solved])===_tgBest&&!Object.values(P().stage.best).some(b=>b.duo)`));
  await ev(`closeModal();stgPickView();document.querySelector('#stgTabs [data-lvl=easy]').click()`); await sleep(100);
  check('a level tab goes back to playing alone', await ev(`!TGT.on&&!document.querySelector('#stgTabs [data-duo]').classList.contains('on')`));
  // the daily limit, and a Guest
  await ev(`(()=>{const p=P();p.duo.n=14;window._tgPay=[tgPay(tgPlayers(),'memory'),tgPay(tgPlayers(),'memory')];})()`);
  check('coins for playing together stop at 15 a day, with a gentle note', await ev(`/\\+1 🪙/.test(_tgPay[0])&&/full today/.test(_tgPay[1])&&P().duo.n===15`));
  await ev(`TG.p2='guest'`);
  check('a Guest plays but gets no coins (and the room still does)', await ev(`(()=>{const pl=tgPlayers();const h=tgPay(pl,'stage');return pl[1].name==='Guest'&&!/Guest/.test(h);})()`));
  await ev(`stkPaused=false;checkStickers();stkPaused=true;closeModal()`);
  check('stickers: Play Date and Game Night (all 3 games together)', await ev(`P().stickers.includes('duo1')&&P().stickers.includes('duo3')`));
  // phone
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  await ev(`show('soccer');tgPick('soccer')`); await sleep(150); await shot('T06-phone-who');
  check('phone: the picker fits the screen', await ev(`[...document.querySelectorAll('#modalBody [data-tg-who]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})`));
  await ev(`TG.p2=_tgPal;closeModal();tgSocStart()`); await sleep(300); await shot('T07-phone-duel');
  check('phone: both score rows fit', await ev(`[...document.querySelectorAll('#socScore .tg-row')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})`));
  await ev(`show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
  // save data
  const v41=await ev(`JSON.stringify(Object.assign({},DB,{version:24,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.duo;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v41)})`); await sleep(300);
  check('a v1.41 backup restores with nothing played together yet (save version 25 or later)', await ev(`DB_VERSION>=25&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.duo&&p.duo.n===0&&p.duo.soccer===0&&p.duo.day==='')`));
  await ev(`closeModal();{const p=DB.profiles[0];p.duo={day:5,n:'x',soccer:-2,memory:3.7};normalize(p);}`);
  check('odd two-player data is made safe', await ev(`(()=>{const d=DB.profiles[0].duo;return d.day===''&&d.n===0&&d.soccer===0&&d.memory===3&&d.stage===0;})()`));
  await ev(`(()=>{DB.profiles=DB.profiles.filter(x=>x.name!=='Pal');DB.activeId=_tgMe;save();enterRoom();})()`); await sleep(200);

  console.log('Free Play + Puzzle of the Day (v1.43)');
  await ev(`(()=>{closeModal();stkPaused=true;const p=P();p.easy=false;applyEasy();p.coins=100;p.free={day:'',n:0};p.potd={day:''};p.stats.free=0;p.stats.potd=0;
    window._fpBest=JSON.stringify([p.brain.solved,p.maze.solved,p.code.solved]);window.FP_TEST_DAY='2026-11-19';save();})()`);
  // the makers: many seeds each, every puzzle checked by the same rules as the fixed ones
  check('9 makers: 7 Brain Games (Word Builder from v1.45, Word Search from v1.90, not Fact Cards), the maze and the Code Lab', await ev(`Object.keys(FP_MAKERS).sort().join()==='bake,code,maze,memory,pop,search,snack,train,word'&&FP_BRAIN.length===7&&FP_BRAIN.includes('word')&&!FP_BRAIN.includes('facts')`));
  const fpAll=await ev(`(()=>{const bad=[];
    FP_BRAIN.forEach(g=>BRAIN_LVLS.forEach(l=>{for(let i=0;i<150;i++){const z=fpMake(g,l,'t'+i);if(!z||!FP_MAKERS[g].ok(z.pz,l))bad.push(g+l+i);}}));
    for(let i=0;i<150;i++){const z=fpMake('maze','easy','t'+i);if(!z)bad.push('maze'+i);}
    ['easy','medium'].forEach(l=>{for(let i=0;i<150;i++){const z=fpMake('code',l,'t'+i);if(!z)bad.push('code'+l+i);}});
    return bad;})()`);
  check('every game and level makes a fair puzzle from 150 different seeds', fpAll.length===0, fpAll.slice(0,10));
  check('the same seed always makes the same puzzle', await ev(`[...FP_BRAIN,'maze','code'].every(g=>['easy','medium','hard'].every(l=>JSON.stringify(fpMake(g,l,'same'))===JSON.stringify(fpMake(g,l,'same'))))`));
  check('…and different seeds make many different puzzles', await ev(`[...FP_BRAIN.map(g=>[g,'medium']),['maze','easy'],['code','easy'],['code','medium']].every(([g,l])=>new Set(Array.from({length:40},(_,i)=>JSON.stringify(fpMake(g,l,'d'+i).pz))).size>=15)`),
    await ev(`[...FP_BRAIN.map(g=>[g,'medium']),['maze','easy'],['code','easy'],['code','medium']].map(([g,l])=>new Set(Array.from({length:40},(_,i)=>JSON.stringify(fpMake(g,l,'d'+i).pz))).size).join()`));
  check('the checks catch broken puzzles (a train whose answer does not fit, a maze with no way through, a board that needs no 🔁)', await ev(`!FP_MAKERS.train.ok({s:'r b r b r ?',a:'r',o:'r b y'},'easy')&&!FP_MAKERS.train.ok({s:'r b r b r ?',a:'b',o:'b r b'},'easy')
    &&!FP_MAKERS.maze.ok({map:['S.#......','..#......','###......','.........','.........','........G']})&&!FP_MAKERS.code.ok({id:'free',map:['F.C'],max:2,sol:'RR'},'medium')`));
  check('the fixed puzzles pass the same checks', await ev(`['train','pop','snack','bake'].every(g=>BRAIN_LVLS.every(l=>BRAIN_GAMES[g].puzzles[l].every(z=>FP_MAKERS[g].ok(z,l))))&&BRAIN_LVLS.every(l=>MEM_SETS[l].every(z=>FP_MAKERS.memory.ok(z,l)))`),
    await ev(`['train','pop','snack','bake'].flatMap(g=>BRAIN_LVLS.flatMap(l=>BRAIN_GAMES[g].puzzles[l].map((z,i)=>FP_MAKERS[g].ok(z,l)?'':g+l+i))).filter(Boolean).join()`));
  check('Snack Stand and Bakery: the answer is always among the choices', await ev(`BRAIN_LVLS.every(l=>Array.from({length:60},(_,i)=>fpMake('snack',l,'o'+i)).every(z=>BRAIN_GAMES.snack.options(z.pz,l,z.idx).includes(BRAIN_GAMES.snack.answer(z.pz,l))))&&Array.from({length:60},(_,i)=>fpMake('bake','hard','o'+i)).every(z=>brOptions(z.pz.a,z.idx,[[-2,0,1,10]]).includes(z.pz.a))`));
  check('Memory: every made board\'s pictures draw', await ev(`BRAIN_LVLS.every(l=>Array.from({length:20},(_,i)=>fpMake('memory',l,'m'+i).pz).every(s=>s.every(id=>memPic(id).length>60)))`));
  check('Code Lab: each made board\'s answer works within its blocks; Medium can\'t be done with arrows only', await ev(`Array.from({length:80},(_,i)=>fpMake('code','medium','c'+i).pz).every(z=>codeSim(z,[...z.sol],null).end==='win'&&z.sol.length<=z.max&&fpCodeWalk(z.map).length>z.max&&/[234]/.test(z.sol))
    &&Array.from({length:80},(_,i)=>fpMake('code','easy','c'+i).pz).every(z=>codeSim(z,[...z.sol],null).end==='win'&&z.max<=12&&!/[234]/.test(z.sol))`));
  // 📅 Puzzle of the Day
  await ev(`window._fpDays=Array.from({length:8},(_,k)=>new Date(Date.UTC(2026,10,19+k)).toISOString().slice(0,10))`);
  check('the daily game turns through the 7 Brain Games, one a day', await ev(`new Set(_fpDays.slice(0,7).map(potdGame)).size===7&&_fpDays.slice(0,7).every(d=>POTD_GAMES.includes(potdGame(d)))&&potdGame(_fpDays[7])===potdGame(_fpDays[0])`));
  await ev(`window.FP_TEST_DAY=_fpDays.find(d=>potdGame(d)==='train');P().brain.level.train='medium';show('brain')`); await sleep(200);
  check('the 📅 card is at the top of the Brain Games menu, next to 👯, and says what today\'s game is', await ev(`(()=>{const c=document.querySelector('#brMenu [data-potd]'),d=document.querySelector('#brMenu [data-duo=memory]'),g=document.querySelector('#brMenu .br-games');
    return !!c&&c.parentElement===d.parentElement&&c.getBoundingClientRect().bottom<=g.getBoundingClientRect().top&&c.getBoundingClientRect().bottom<=innerHeight&&c.textContent.includes('Pattern Train')&&c.textContent.includes('+5')&&c.getBoundingClientRect().height>=48;})()`));
  await shot('U01-brain-daily-card');
  check('no streaks or "missed" words anywhere on the menu', await ev(`!/streak|missed|come back|tomorrow|in a row/i.test(document.querySelector('#brMenu').textContent)`));
  await ev(`document.querySelector('#brMenu [data-potd]').click()`); await sleep(200);
  check('the card opens today\'s puzzle: Pattern Train at her level (Medium)', await ev(`BR.view==='play'&&!!BR.free&&BR.free.daily&&BR.game==='train'&&BR.lvl==='medium'&&document.querySelector('#brTitle').textContent.includes('Puzzle of the Day')`));
  await shot('U02-daily-train');
  const fpDailyPz=await ev(`JSON.stringify(BR.free.pz)`);
  await ev(`brMenu();document.querySelector('#brMenu [data-potd]').click()`); await sleep(150);
  check('it is the same puzzle all day', (await ev(`JSON.stringify(BR.free.pz)`))===fpDailyPz);
  // a helper that solves whatever made-up puzzle is on screen
  await ev(`window._fpSolve=()=>{const g=BR.game,l=BR.lvl,z=BR.free.pz,q=s=>{const b=document.querySelector(s);if(b)b.click();};
    if(g==='train') q('.tr-ch[data-t="'+z.a+'"]');
    else if(g==='snack') q('#brBoard [data-n="'+BRAIN_GAMES.snack.answer(z,l)+'"]');
    else if(g==='memory'){const m={};MEM.cards.forEach((c,i)=>{(m[c.id]=m[c.id]||[]).push(i);});Object.values(m).forEach(([a,b])=>{memTap(a);memTap(b);});}
    else if(g==='pop'){const done=i=>document.querySelector('.nbub[data-b="'+i+'"]').classList.contains('popped');
      if(l==='medium'){z.b.forEach((n,i)=>{if(done(i))return;const j=z.b.findIndex((m,jj)=>jj!==i&&!done(jj)&&m+n===z.t);if(j>=0){popTap(i);popTap(j);}});}
      else z.b.forEach((n,i)=>{if(l==='easy'?n===z.t:z.t%n===0)popTap(i);});}
    else if(g==='search') wsSolveAll();
    else if(g==='word'){q('#wbHide:not(.hidden)');[...z.w].forEach(c=>q('#brBoard .wb-tile[data-c="'+c+'"]:not(.used)'));}
    else if(g==='bake'){if(l==='easy')q('[data-o="'+z.n+'"]');else if(l==='medium'){FB.on=FB.on.map((x,i)=>i<z.a*z.n/z.b);fbCheck(z);}else q('#brBoard [data-n="'+z.a+'"]');}
    return BR.won;}`);
  const fpc0=await ev('P().coins');
  check('solving it wins', await ev('_fpSolve()'));
  await sleep(1100);
  check('📅 +5 coins once, and it never counts as a solved puzzle', await ev(`P().coins===${fpc0}+5&&P().potd.day===FP_TEST_DAY&&P().stats.potd===1&&JSON.stringify([P().brain.solved,P().maze.solved,P().code.solved])===_fpBest&&document.querySelector('#modalTitle').textContent.includes('Puzzle of the Day')`));
  await shot('U03-daily-solved');
  await ev(`closeModal();brMenu()`); await sleep(100);
  check('the card now says ✔ Solved today', await ev(`document.querySelector('#brMenu [data-potd]').textContent.includes('Solved today')&&document.querySelector('#brMenu [data-potd]').classList.contains('done')`));
  await ev(`document.querySelector('#brMenu [data-potd]').click()`); await sleep(150); await ev('_fpSolve()'); await sleep(1100);
  check('playing it again the same day is free practice', await ev(`P().coins===${fpc0}+5&&P().stats.potd===1`));
  await ev(`closeModal();window.FP_TEST_DAY=_fpDays[_fpDays.indexOf(FP_TEST_DAY)+1];brMenu()`); await sleep(100);
  check('the next day: a new game on the card, +5 again, nothing about yesterday', await ev(`(()=>{const c=document.querySelector('#brMenu [data-potd]');return !c.classList.contains('done')&&c.textContent.includes('+5')&&c.textContent.includes(BRAIN_GAMES[potdGame(FP_TEST_DAY)].name)&&potdGame(FP_TEST_DAY)!=='train';})()`));
  await ev(`P().easy=true;applyEasy();brMenu();document.querySelector('#brMenu [data-potd]').click()`); await sleep(150);
  check('Easy mode: the daily puzzle is on Easy', await ev(`BR.free.daily&&BR.lvl==='easy'`));
  await shot('U04-daily-easy');
  await ev(`P().easy=false;applyEasy();closeModal()`);
  // 🎲 Free Play in the Brain Games
  check('🎲 sits after the puzzle numbers in the 7 games, not in Fact Cards', await ev(`FP_BRAIN.every(g=>(brOpen(g),!!document.querySelector('#brDots [data-dice]')&&document.querySelector('#brDots').lastElementChild.matches('[data-dice]')))&&!(brOpen('facts'),document.querySelector('#brDots [data-dice]'))`));
  await ev(`P().brain.level.pop='medium';brOpen('pop');document.querySelector('#brDots [data-dice]').click()`); await sleep(150);
  check('🎲 opens a made-up puzzle: the dice lit, no number lit', await ev(`!!BR.free&&!BR.free.daily&&BR.game==='pop'&&document.querySelector('#brDots [data-dice]').classList.contains('on')&&!document.querySelector('#brDots [data-pz].on')`));
  await shot('U05-free-pop');
  const fpc1=await ev('P().coins');
  await ev('_fpSolve()'); await sleep(1100);
  check('solved: +2 coins (no cap in the thinking games), the box offers 🎲 Another one!, nothing marked solved', await ev(`P().coins===${fpc1}+2&&P().stats.free===1&&P().free.n===0&&/Another one/.test(document.querySelector('#modalBtns').textContent)&&JSON.stringify([P().brain.solved,P().maze.solved,P().code.solved])===_fpBest`));
  const fpKey=await ev('BR.free.key');
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>/Another/.test(b.textContent)).click()`); await sleep(150);
  check('🎲 Another one! makes a new one', await ev(`!!BR.free&&BR.free.key!==${JSON.stringify(fpKey)}&&!BR.won`));
  await ev(`document.querySelector('#brTabs [data-lvl=hard]').click()`); await sleep(150);
  check('a level tab in Free Play makes a new one at that level', await ev(`!!BR.free&&!BR.free.daily&&BR.lvl==='hard'&&BR.free.lvl==='hard'`));
  // every game and level, through the screen (21 puzzles: +2 each in FP_THINK, Memory Match +1 within the 10 a day)
  await ev(`P().free={day:FP_TEST_DAY,n:0};P().stats.free=0`); const fpc2=await ev('P().coins');
  const fpWon=await ev(`(()=>{const out=[];FP_BRAIN.forEach(g=>BRAIN_LVLS.forEach(l=>{fpBrain(g,l);if(!_fpSolve())out.push(g+':'+l);}));return out;})()`);
  check('a made-up puzzle of every game and level can be solved on screen', fpWon.length===0, fpWon);
  await sleep(1100);
  const fpWant=await ev(`(()=>{let c=0,n=0;FP_BRAIN.forEach(g=>BRAIN_LVLS.forEach(l=>{if(FP_THINK.includes(g)&&bandThink(P(),l))c+=FREE_THINK;else if(n<FREE_DAILY){n++;c++;}}));return [c,n];})()`);
  check('Memory Match is the only Brain Game 🎲 on the 10-a-day cap', await ev(`FP_BRAIN.filter(g=>!FP_THINK.includes(g)).join()==='memory'&&FREE_THINK===2`));
  check('21 solved: +2 each in the thinking games at her band (Normal: Medium and Hard), +1 each for the rest, all 21 count for stickers', await ev(`P().coins===${fpc2}+${fpWant[0]}&&P().free.n===${fpWant[1]}&&P().stats.free===21`), await ev(`[P().coins-${fpc2},P().free.n,P().stats.free,${JSON.stringify(fpWant)}]`));
  await ev(`closeModal();P().free={day:FP_TEST_DAY,n:FREE_DAILY}`); const fpCap=await ev('P().coins');
  await ev(`fpBrain('train','medium');_fpSolve()`); await sleep(1100);
  check('with the 10 a day used up, a Medium 🎲 Pattern Train still pays +2', await ev(`P().coins===${fpCap}+2&&/[+]2/.test(document.querySelector('#modalBody').textContent)`));
  await ev(`closeModal();fpToldDay='';fpBrain('memory','easy');_fpSolve()`); await sleep(1100);
  check('…while a 🎲 Memory Match pays nothing more, with the gentle note', await ev(`P().coins===${fpCap}+2&&/full for today/.test(document.querySelector('#modalBody').textContent)`));
  await ev('closeModal()');
  check('the full note is gentle (once, no countdown, no "come back")', await ev(`(()=>{fpToldDay='';const h=fpPay();return /full for today/.test(h)&&!/come back|hours|minutes|tomorrow/i.test(h)&&fpPay()==='';})()`));
  await ev(`closeModal();window.FP_TEST_DAY='2027-01-01'`); const fpc3=await ev('P().coins');
  check('a new day refills the Free Play coins quietly', await ev(`fpPay()==='+1 🪙'&&P().coins===${fpc3}+1&&P().free.n===1&&P().free.day===FP_TEST_DAY`));
  await ev(`BRAIN_GAMES.pop.puzzles.easy.forEach((z,i)=>{if(!P().brain.solved.includes(brId('pop','easy',i)))P().brain.solved.push(brId('pop','easy',i));});brPuzzle('pop','easy',0)`); await sleep(100);
  check('🎲 glows once every fixed puzzle of that level is solved', await ev(`document.querySelector('#brDots [data-dice]').classList.contains('glow')&&!(brPuzzle('pop','hard',0),document.querySelector('#brDots [data-dice]').classList.contains('glow'))`));
  await ev(`P().brain.solved=JSON.parse(_fpBest)[0];save()`);
  // 🎲 in the Marble Maze
  await ev(`closeModal();show('fidget');setFidTab('maze')`); await sleep(300);
  check('the maze bar has 🎲 after the numbered mazes', await ev(`(()=>{const k=[...document.querySelectorAll('#mazeBar > *')];const d=k.findIndex(b=>b.id==='mzDice');return d>0&&k.slice(0,d).filter(b=>b.dataset.mz).length===MAZES.length;})()`));
  await ev(`document.querySelector('#mzDice').click()`); await sleep(200);
  check('🎲 starts a made-up 9 × 6 maze; no numbered maze is lit', await ev(`!!MZ.free&&mzCur().map.length===6&&!document.querySelector('#mazeBar [data-mz].on')&&document.querySelector('#mzDice').classList.contains('on')`));
  await shot('U06-free-maze');
  await ev(`window._mzPathKeep=window.mzPath;window.mzPath=()=>fpMazePath(mzCur().map)`);
  const fpc4=await ev('P().coins'), fpMz0=await ev('P().stats.mazes');
  const fmr=await ev('mzAuto()'); await sleep(300);
  check('a made-up maze can be solved by tilting, never inside a wall', fmr.done&&fmr.bad===0, fmr);
  check('…it pays +1 (Free Play), counts for Marble Marathon and is not saved as a maze', await ev(`P().coins===${fpc4}+1&&P().stats.mazes===${fpMz0}+1&&JSON.stringify(P().maze.solved)===JSON.stringify(JSON.parse(_fpBest)[1])&&/Maze done/.test(document.querySelector('#modalTitle').textContent)`));
  for(let i=0;i<3;i++){await ev(`closeModal();fpMaze()`);const r=await ev('mzAuto()');check(`another made-up maze (${i+2}) solved by tilting, never inside a wall`,r.done&&r.bad===0,r);}
  await ev(`closeModal();window.mzPath=_mzPathKeep;document.querySelector('#mazeBar [data-mz="0"]').click()`); await sleep(100);
  check('a numbered maze button goes back to the fixed mazes', await ev(`!MZ.free&&MZ.i===0`));
  // 🎲 in the Code Lab
  await ev(`P().code.level='easy';show('code')`); await sleep(200);
  check('the Code Lab\'s Easy list ends with a 🎲 New board tile', await ev(`!!document.querySelector('#clList [data-dice]')&&document.querySelector('#clList').lastElementChild.matches('[data-dice]')&&document.querySelector('#clList [data-dice]').getBoundingClientRect().height>=48`));
  await shot('U07-code-list');
  await ev(`P().code.level='hard';clPickView()`);
  check('…on Medium too, but not on Hard, My Move, If or Challenge', await ev(`!document.querySelector('#clList [data-dice]')&&['move','if','challenge'].every(l=>(P().code.level=l,clPickView(),!document.querySelector('#clList [data-dice]')))&&(P().code.level='medium',clPickView(),!!document.querySelector('#clList [data-dice]'))`));
  await ev(`CODE_STEP=40;document.querySelector('#clList [data-dice]').click()`); await sleep(200);
  check('a made-up Medium board with 🔁 in the blocks', await ev(`!!CL.free&&CL.lvl==='medium'&&CL.view==='play'&&!!document.querySelector('#clPal [data-add="4"]')`));
  await shot('U08-free-code');
  const fpc5=await ev('P().coins');
  await ev(`CL.prog=[...CL.free.sol];clProg();clGo()`); await sleep(1500);
  check('its answer runs, pays +1 and offers 🎲 Another one!; not saved as solved', await ev(`CL.state==='win'&&P().coins===${fpc5}+1&&/Board solved/.test(document.querySelector('#modalTitle').textContent)&&/Another/.test(document.querySelector('#modalBtns').textContent)&&JSON.stringify(P().code.solved)===JSON.stringify(JSON.parse(_fpBest)[2])`));
  await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>/Another/.test(b.textContent)).click()`); await sleep(150);
  check('…and Another one! makes a new board', await ev(`!!CL.free&&CL.state==='edit'&&CL.lvl==='medium'`));
  await ev(`clBackKey()`);
  check('Back from a made-up board goes to the list', await ev(`CL.view==='pick'`));
  // stickers
  await ev(`P().stats.free=50;P().stats.potd=5;stkPaused=false;checkStickers();stkPaused=true;closeModal()`);
  check('stickers: Dice Roller, Puzzle Explorer and Daily Thinker (totals, never streaks)', await ev(`['free10','free50','potd5'].every(id=>P().stickers.includes(id))&&STICKERS.filter(s=>/^(free|potd)/.test(s.id)).every(s=>s.page==='code'&&!/streak|in a row/i.test(s.hint))`));
  // phone
  await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true}); await sleep(300);
  await ev(`show('brain')`); await sleep(200); await shot('U09-phone-brain');
  check('phone: the 📅 card and 👯 fit the width', await ev(`[...document.querySelectorAll('#brMenu .br-top > *')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;})`));
  await ev(`brOpen('train')`); await sleep(150);
  check('phone: the 🎲 dot fits with the 8 numbers', await ev(`(()=>{const r=document.querySelector('#brDots [data-dice]').getBoundingClientRect();return r.right<=innerWidth&&r.width>=48;})()`));
  await ev(`show('fidget');setFidTab('maze');fpMaze()`); await sleep(300);
  check('phone: a made-up maze still leaves a big board', await ev('MZ.geo.cs>=36'), await ev('MZ.geo.cs'));
  await ev(`mzStart(0);show('room')`);
  await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
  // save data
  const v42=await ev(`JSON.stringify(Object.assign({},DB,{version:25,profiles:DB.profiles.map(p=>{const q=JSON.parse(JSON.stringify(p));delete q.free;delete q.potd;delete q.stats.free;delete q.stats.potd;return q;})}))`);
  await ev(`doRestore(${JSON.stringify(v42)})`); await sleep(300);
  check('a v1.42 backup restores with no Free Play yet (save version 26 or later)', await ev(`DB_VERSION>=26&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.free&&p.free.n===0&&p.free.day===''&&p.potd.day===''&&p.stats.free===0&&p.stats.potd===0)`));
  await ev(`closeModal();{const p=DB.profiles[0];p.free=[3];p.potd='x';p.stats.free=-4;p.stats.potd='7';normalize(p);}`);
  check('odd Free Play data is made safe', await ev(`(()=>{const p=DB.profiles[0];return p.free.day===''&&p.free.n===0&&p.potd.day===''&&p.stats.free===0&&p.stats.potd===7;})()`));
  await ev(`window.FP_TEST_DAY='';save()`);

  console.log('American spelling (v1.44)');
  {
    // every app file (on-screen text and comments) uses American spelling; saved ids like the season 'autumn' are allowed
    const UK=/\b(colour|favourite|centre|theatre|metre|grey|tyre|cosy|organis(?!m)|realis|recognis|apologis|personalis|customis|travell|cancell|jewellery|pyjama|moustache|honour|humour|behaviour|flavour|neighbour|labour|maths|fringe)\w*/i;
    const appFiles=[...fs.readdirSync(path.join(__dirname,'..','web/js')).map(f=>'web/js/'+f),'index.html','web/app.css','web/about-local.example.js'];
    const ukHits=appFiles.flatMap(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').split('\n').map((l,i)=>UK.test(l)?f+':'+(i+1)+' '+l.trim().slice(0,60):'').filter(Boolean));
    check('no British spellings in the app files (color, favorite, gray, center, tire, cozy …)', ukHits.length===0, ukHits.slice(0,5));
    check('the season is called Fall on screen; its saved id is still autumn', await ev(`SEASONS.autumn&&SEASONS.autumn.name==='Fall'&&!SEASONS.fall&&Object.values(DECOR).filter(d=>d.season==='autumn').length===4`));
    check('no "Autumn" in anything she can see (names, hints, news)', await ev(`![...Object.values(DECOR).map(d=>d.name),...Object.values(WALLS).map(w=>w.name),...Object.values(FLOORS).map(w=>w.name),...Object.values(CLOSET).flatMap(c=>c.items.map(i=>i.name)),
      ...STICKERS.map(s=>s.name+' '+s.hint),...Object.values(SEASONS).map(s=>s.name),...GIFT_TIMELINE.map(t=>t.n+' '+t.why+' '+(t.news||[]).join(' ')),...Object.values(SONGS).map(s=>s.name+' '+(s.desc||''))].some(t=>/autumn|colour|favourite|grey\\b|tyre|cosy/i.test(t))`));
    await ev(`show('room');enterDecorate()`); await sleep(200);
    check('Decorate\'s tab says 🎨 Colors', await ev(`document.querySelector('[data-dt=colors]').textContent.includes('Colors')`));
    await ev(`exitDecorate()`);
  }

  console.log('Word Builder word bank (v1.45)');
  {
    await ev(`closeModal();show('brain')`); await sleep(250);
    check('the word bank: 3 levels, plenty of words, capital letters only, no repeats', await ev(`BRAIN_LVLS.every(l=>WB_BANK[l].length>=120&&WB_BANK[l].every(w=>/^[A-Z]+$/.test(w))&&new Set(WB_BANK[l]).size===WB_BANK[l].length)`),
      await ev(`BRAIN_LVLS.map(l=>WB_BANK[l].length).join()`));
    check('word lengths: Easy 3-5, Medium 3-9, Hard 3-11 (no 1-2 letter words)', await ev(`BRAIN_LVLS.every(l=>WB_BANK[l].every(w=>w.length>=3&&w.length<=WB_MAX[l]))`),
      await ev(`BRAIN_LVLS.flatMap(l=>WB_BANK[l].filter(w=>w.length<3||w.length>WB_MAX[l])).join()`));
    check('the words we agreed to leave out are not there', await ev(`!['HARASS','ILLEGAL','CEMETERY','EXPLOSION','PHOTOSYNTHESIS','INTERNATIONAL','MISUNDERSTAND','HEAR','WHOLE','WEATHER','PRINCIPAL','AFFECT','DESSERT','ALOUD'].some(w=>BRAIN_LVLS.some(l=>WB_BANK[l].includes(w)))`));
    check('the theme words are in (web bat cub / robot rocket slime goal ghost comet / dinosaur volcano galaxy astronaut telescope)', await ev(`['WEB','BAT','CUB'].every(w=>WB_BANK.easy.includes(w))&&['ROBOT','ROCKET','SLIME','GOAL','GHOST','COMET'].every(w=>WB_BANK.medium.includes(w))&&['DINOSAUR','VOLCANO','GALAXY','ASTRONAUT','TELESCOPE'].every(w=>WB_BANK.hard.includes(w))`));
    check('American spelling in the bank (COLOR, FAVORITE, GRAY, CENTER; no COLOUR)', await ev(`['COLOR','FAVORITE','CENTER','THEATER','PAJAMAS'].every(w=>WB_BANK.hard.includes(w))&&WB_BANK.easy.includes('GRAY')&&!BRAIN_LVLS.some(l=>WB_BANK[l].some(w=>/COLOUR|FAVOURITE|GREY|CENTRE|THEATRE/.test(w)))`));
    check('every picture belongs to a word in the bank and draws', await ev(`Object.entries(WB_PICS).every(([w,pic])=>BRAIN_LVLS.some(l=>WB_BANK[l].includes(w))&&(/^[db]:/.test(pic)?memPic(pic).length>60:wbPic(pic).length>0))`),
      await ev(`Object.entries(WB_PICS).filter(([w,pic])=>!BRAIN_LVLS.some(l=>WB_BANK[l].includes(w))||(/^[db]:/.test(pic)&&memPic(pic).length<=60)).map(e=>e[0]).join()`));
    check('a made-up word: extra letters are never in the word (so only one way to spell it)', await ev(`BRAIN_LVLS.every(l=>Array.from({length:120},(_,i)=>fpMake('word',l,'w'+i).pz).every(z=>[...z.x].every(c=>!z.w.includes(c))&&z.x.length>=2))`));
    check('Word Builder has 🎲 and is in the 📅 daily turn (7 games since v1.90)', await ev(`FP_BRAIN.includes('word')&&POTD_GAMES.length===7&&POTD_GAMES.includes('word')`));
    check('the 8 fixed Word Builder puzzles are unchanged and still play the old way', await ev(`BRAIN_LVLS.every(l=>WB_PUZ[l].length===8)&&(brPuzzle('word','medium',0),!document.querySelector('#wbLook')&&!!document.querySelector('#brQ .wb-slot i'))`));
    const _wbBest=await ev(`JSON.stringify(P().brain.solved)`);
    // Easy = trace
    await ev(`P().easy=false;window._said=[];window.AndroidBridge={speak(t){window._said.push(t);}};brPuzzle('word','easy',0,{pz:{bank:1,w:'FOX',x:'AM',pic:'b:fox'},key:'wtest',idx:0,lvl:'easy'})`); await sleep(150);
    await shot('V01-word-easy-trace');
    check('Easy traces: the letters show faintly in the slots, with the picture, and no Hide button', await ev(`[...document.querySelectorAll('#brQ .wb-slot i')].map(i=>i.textContent).join('')==='FOX'&&!!document.querySelector('#brQ .wb-pic svg')&&!document.querySelector('#wbHide')&&!document.querySelector('#brBoard .wb-tiles').classList.contains('hidden')&&document.querySelectorAll('#brBoard .wb-tile').length===5`));
    check('🔊 is there on the tablet and the word is said when it opens', await ev(`!!document.querySelector('#brQ .wb-say')&&_said.includes('fox')`));
    await ev(`_said=[];document.querySelector('#brQ .wb-say').click()`);
    check('tapping 🔊 says the word again', await ev(`_said.join()==='fox'`));
    await ev(`document.querySelector('#brBoard .wb-tile[data-c="O"]').click()`); await sleep(50);
    check('a letter out of order is a gentle "try again" and fills nothing', await ev(`WB.got===0&&!document.querySelector('#brQ .wb-slot.on')`));
    await ev(`['F','O','X'].forEach(c=>document.querySelector('#brBoard .wb-tile[data-c="'+c+'"]:not(.used)').click())`); await sleep(100);
    check('tapping the letters in order spells it and wins', await ev(`BR.won===true&&document.querySelectorAll('#brQ .wb-slot.on').length===3`));
    await sleep(1100); await ev(`closeModal()`);
    // Medium/Hard = look, hide, spell
    await ev(`brPuzzle('word','hard',0,{pz:{bank:1,w:'TEMPERATURE',x:'BDK',pic:''},key:'wtest2',idx:0,lvl:'hard'})`); await sleep(150);
    check('with a voice, Hard starts with the word hidden: the slots, the letters and 👀 Peek show, and the word is said (v1.66)', await ev(`document.querySelector('#wbLook').classList.contains('hidden')&&!document.querySelector('#brQ .wb-slots').classList.contains('hidden')&&!document.querySelector('#brBoard .wb-tiles').classList.contains('hidden')&&!document.querySelector('#wbPeek').classList.contains('hidden')&&document.querySelector('#wbHide').classList.contains('hidden')&&_said.includes('temperature')&&document.querySelector('#wbAsk').textContent.startsWith('Listen')`));
    await ev(`document.querySelector('#wbPeek').click()`); await sleep(100);
    await shot('V02-word-look');
    check('👀 Peek shows the word, with ✋ Hide it; the letters wait', await ev(`document.querySelector('#wbLook').textContent==='TEMPERATURE'&&!document.querySelector('#wbLook').classList.contains('hidden')&&!document.querySelector('#wbHide').classList.contains('hidden')&&document.querySelector('#brQ .wb-slots').classList.contains('hidden')&&document.querySelector('#brBoard .wb-tiles').classList.contains('hidden')&&document.querySelector('#wbPeek').classList.contains('hidden')`));
    check('the slots are empty on Hard (no faint letters)', await ev(`!document.querySelector('#brQ .wb-slot i')`));
    await ev(`document.querySelector('#wbHide').click()`); await sleep(100);
    await shot('V03-word-spell');
    check('✋ hides the word and shows the slots, the letters and 👀 Peek', await ev(`document.querySelector('#wbLook').classList.contains('hidden')&&!document.querySelector('#brQ .wb-slots').classList.contains('hidden')&&!document.querySelector('#brBoard .wb-tiles').classList.contains('hidden')&&!document.querySelector('#wbPeek').classList.contains('hidden')&&document.querySelectorAll('#brBoard .wb-tile').length===14`));
    await ev(`['T','E','M'].forEach(c=>document.querySelector('#brBoard .wb-tile[data-c="'+c+'"]:not(.used)').click())`);
    await ev(`document.querySelector('#wbPeek').click()`); await sleep(50);
    check('👀 Peek shows the word again and keeps what she spelled (no timer)', await ev(`!document.querySelector('#wbLook').classList.contains('hidden')&&WB.got===3&&WB.look===true&&document.querySelectorAll('#brQ .wb-slot.on').length===3`));
    await ev(`document.querySelector('#wbHide').click()`);
    await ev(`[...'PERATURE'].forEach(c=>document.querySelector('#brBoard .wb-tile[data-c="'+c+'"]:not(.used)').click())`); await sleep(100);
    check('…then she finishes the word and wins', await ev(`BR.won===true&&WB.got===11`));
    await sleep(1100); await ev(`closeModal()`);
    check('made-up words never count as solved puzzles', await ev(`JSON.stringify(P().brain.solved)===${JSON.stringify(_wbBest)}`));
    // phone width: the longest word fits
    await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
    await ev(`brPuzzle('word','hard',0,{pz:{bank:1,w:'ACCOMMODATE',x:'BFG',pic:''},key:'wtest3',idx:0,lvl:'hard'})`); await sleep(200);
    await ev(`document.querySelector('#wbPeek').click()`); await sleep(100);
    await shot('V04-phone-word-look');
    check('on a phone the longest word fits on screen', await ev(`cur==='brain'&&document.querySelector('#wbLook').getBoundingClientRect().width>100&&document.querySelector('#wbLook').getBoundingClientRect().right<=innerWidth&&document.documentElement.scrollWidth<=innerWidth`));
    await ev(`document.querySelector('#wbHide').click()`); await sleep(100);
    await shot('V05-phone-word-spell');
    check('…and so do its 11 slots', await ev(`[...document.querySelectorAll('#brQ .wb-slot')].every(s=>s.getBoundingClientRect().right<=innerWidth)&&document.documentElement.scrollWidth<=innerWidth`));
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    // without the tablet: no 🔊
    await ev(`delete window.AndroidBridge;brPuzzle('word','medium',0,{pz:{bank:1,w:'ROBOT',x:'AEK',pic:'d:robotPal'},key:'wtest4',idx:0,lvl:'medium'})`); await sleep(100);
    check('in a browser there is no 🔊 button (it needs the tablet)', await ev(`!document.querySelector('#brQ .wb-say')&&!!document.querySelector('#brQ .wb-pic svg')`));
    check('…and with no voice the word starts on screen, with ✋ Hide it (as before v1.66)', await ev(`!document.querySelector('#wbLook').classList.contains('hidden')&&!document.querySelector('#wbHide').classList.contains('hidden')&&document.querySelector('#brBoard .wb-tiles').classList.contains('hidden')`));
    // Easy mode words
    await ev(`P().easy=true;brPuzzle('word','medium',0,{pz:{bank:1,w:'ROBOT',x:'AEK',pic:'d:robotPal'},key:'wtest4',idx:0,lvl:'medium'})`); await sleep(100);
    check('in Easy mode the question is just 👀, then 🔤', await ev(`document.querySelector('#wbAsk').textContent==='👀'&&(document.querySelector('#wbHide').click(),document.querySelector('#wbAsk').textContent==='🔤')`));
    await ev(`P().easy=false`);
    // 📅 daily Word Builder
    await ev(`window.FP_TEST_DAY=Array.from({length:8},(_,k)=>new Date(Date.UTC(2027,0,1+k)).toISOString().slice(0,10)).find(d=>potdGame(d)==='word');P().brain.level.word='medium';brMenu()`); await sleep(150);
    check('📅 a Word Builder day: the card says Word Builder and opens a bank word', await ev(`document.querySelector('#brMenu [data-potd]').textContent.includes('Word Builder')&&(document.querySelector('#brMenu [data-potd]').click(),BR.game==='word'&&BR.free&&BR.free.daily&&BR.free.pz.bank===1&&!!document.querySelector('#wbLook'))`));
    const wc0=await ev('P().coins'), wd0=await ev('P().stats.potd');
    check('…and solving it pays the daily +5', await ev('_fpSolve()'));
    await sleep(1100);
    check('…+5 coins, once', await ev(`P().coins===${wc0}+5&&P().stats.potd===${wd0}+1`));
    await ev(`closeModal();window.FP_TEST_DAY=''`);
    check('v1.45 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.45')`));
  }

  console.log('Word Search + the bigger word bank (v1.90)');
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;P().easy=false;show('brain')`); await sleep(250);
    // the bank: the owner's second list, with the agreed changes
    check('the second list is in (pal, fuzz, grandma, sunflower, playground, intelligent, shriek)', await ev(`['PAL','FUZZ','THANK','ZEBRA'].every(w=>WB_BANK.easy.includes(w))&&['GRANDMA','PURPLE','SUNFLOWER','FRIGHT','SOCCER'].every(w=>WB_BANK.medium.includes(w))&&['PLAYGROUND','INTELLIGENT','PRONOUNCE','SHRIEK','SUBTLE','SPHERE','OUGHT'].every(w=>WB_BANK.hard.includes(w))`));
    check('the words left out of it are not there (too short, too long, or not right for the app)', await ev(`!['IF','OX','US','DAM','GRIEF','ORPHAN','DEBT','THIEF','SWORD','FIGHT','FOUGHT','IRRESPONSIBLE','NEIGHBORHOOD','CONSCIENTIOUS','INTELLIGENCE','PRONUNCIATION','ORGANIZATION','CIVILIZATION','CONSTITUTION'].some(w=>BRAIN_LVLS.some(l=>WB_BANK[l].includes(w)))`));
    check('no word is in two levels', await ev(`(()=>{const a=BRAIN_LVLS.flatMap(l=>WB_BANK[l]);return new Set(a).size===a.length;})()`));
    check('a word with a sound-alike never gets the extra letters that spell it (RIGHT never offers W or E)', await ev(`BRAIN_LVLS.every(l=>Array.from({length:300},(_,i)=>fpMake('word',l,'al'+i).pz).every(z=>[...z.x].every(c=>!(WB_ALIKE[z.w]||'').includes(c))))&&Object.keys(WB_ALIKE).every(w=>WB_ALIKE[WB_ALIKE[w]]===w||!BRAIN_LVLS.some(l=>WB_BANK[l].includes(WB_ALIKE[w])))&&!FP_MAKERS.word.ok({bank:1,w:'RIGHT',x:'WAB',pic:''},'medium')`));
    await ev(`brPuzzle('word','easy',0,{pz:{bank:1,w:'SIX',x:'AM',pic:'6'},key:'wnum',idx:0,lvl:'easy'})`); await sleep(150);
    check('a number picture is dark on its pale card (it was near-white)', await ev(`getComputedStyle(document.querySelector('#brQ .wb-emo')).color==='rgb(43, 34, 53)'`));
    await shot('V09-word-number');
    // 🔎 Word Search
    await ev(`brMenu()`); await sleep(100);
    check('🔎 Word Search is on the Brain Games menu, 0 / 24', await ev(`!!document.querySelector('#brMenu [data-game="search"]')&&document.querySelector('#brMenu [data-game="search"] .br-n').textContent.includes('0 / 24')`));
    check('every fixed grid builds, and holds each word exactly once, in a way its level allows', await ev(`BRAIN_LVLS.every(l=>WS_PUZ[l].length===8&&WS_PUZ[l].every((pz,i)=>{const g=wsBuild(wsWords(pz),l,brId('search',l,i));return g&&wsCheck(g,wsWords(pz),l);}))`),
      await ev(`BRAIN_LVLS.flatMap(l=>WS_PUZ[l].map((pz,i)=>wsBuild(wsWords(pz),l,brId('search',l,i))?'':l+i)).filter(Boolean).join()`));
    check('a grid is the same every time (built from its id)', await ev(`JSON.stringify(wsBuild(wsWords(WS_PUZ.hard[2]),'hard','search:h3'))===JSON.stringify(wsBuild(wsWords(WS_PUZ.hard[2]),'hard','search:h3'))`));
    check('Easy goes only across and down, and its filler letters are never in a word', await ev(`WS_PUZ.easy.every((pz,i)=>{const w=wsWords(pz),g=wsBuild(w,'easy',brId('search','easy',i));return w.every(x=>{const f=wsFind(g,x)[0];return f.dx+f.dy===1&&f.dx>=0&&f.dy>=0;})&&[...g.join('')].every(c=>w.join('').includes(c)||!w.some(x=>x.includes(c)));})`));
    check('the rude-word check works: filler letters that spell one fail, the same grid without it passes', await ev(`(()=>{const w=['CAT','DOG','PIG'],g=['CATHH','DOGHH','PIGHH','HHHHH','SEXHH'];return !wsCheck(g,w,'easy')&&wsCheck(g.slice(0,4).concat('SUXHH'),w,'easy');})()`));
    check('🎲 made-up grids: 150 per level, all fair, bank words only, the same seed = the same grid', await ev(`BRAIN_LVLS.every(l=>Array.from({length:150},(_,i)=>fpMake('search',l,'ws'+i)).every(z=>z&&FP_MAKERS.search.ok(z.pz,l)))&&JSON.stringify(fpMake('search','hard','x'))===JSON.stringify(fpMake('search','hard','x'))`));
    check('the words mix: never all the same way, and most Medium grids have words crossing (the owner\'s wish)', await ev(`(()=>{let cross=0;const ok=BRAIN_LVLS.every(l=>Array.from({length:100},(_,i)=>fpMake('search',l,'mx'+i).pz).every(z=>{const N=z.g.length,c={},ds=new Set();
      wsWords(z).forEach(w=>{const f=wsFind(z.g,w)[0];ds.add(f.dx+','+f.dy);for(let i=0;i<w.length;i++){const k=(f.y+f.dy*i)*N+f.x+f.dx*i;c[k]=(c[k]||0)+1;}});
      if(l==='medium'&&Object.values(c).some(v=>v>1))cross++;return ds.size>=2;}));return ok&&cross>=70;})()`));
    const ws0=await ev(`(()=>{P().brain.solved=P().brain.solved.filter(x=>!x.startsWith('search:'));P().stats.searched=0;P().brain.level.search='easy';save();return P().coins;})()`);
    await ev(`brOpen('search')`); await sleep(200);
    check('it opens on Easy puzzle 1: 3 words with pictures and a 5 × 5 grid, letters 48 px or more', await ev(`BR.game==='search'&&BR.idx===0&&document.querySelectorAll('#brQ .ws-w').length===3&&document.querySelectorAll('#brQ .ws-pic').length===3&&document.querySelectorAll('#brBoard .ws-cell').length===25&&[...document.querySelectorAll('#brBoard .ws-cell')].every(c=>c.getBoundingClientRect().width>=48)`));
    check('it says what to do (no emoji, 20 words at most)', await ev(`(()=>{const s=speakLine();return !!s&&/hidden words/.test(s.t)&&s.t.split(' ').length<=20&&!/[\\u{1F300}-\\u{1FAFF}]/u.test(s.t);})()`));
    await shot('V10-search-easy');
    const wsPt=async(w,i)=>ev(`(()=>{const f=wsFind(WS.g,'${w}')[0],x=f.x+f.dx*${i},y=f.y+f.dy*${i},r=document.querySelector('#brBoard .ws-cell[data-x="'+x+'"][data-y="'+y+'"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
    const wsA=await wsPt('CAT',0), wsB=await wsPt('CAT',1), wsC=await wsPt('CAT',2);
    await stroke([wsA,wsB,wsC]); await sleep(100);
    check('sliding a finger from C to T finds CAT: its letters and its chip turn its color', await ev(`WS.got.length===1&&WS.words[WS.got[0]]==='CAT'&&document.querySelectorAll('#brBoard .ws-cell.got').length===3&&document.querySelector('#brQ .ws-w[data-i="0"]').classList.contains('got')`));
    const wsD=await wsPt('DOG',2), wsE=await wsPt('DOG',0);
    await stroke([wsD,wsD]); await sleep(50); await stroke([wsE,wsE]); await sleep(100);
    check('tapping the last letter and then the first finds DOG too (backwards counts)', await ev(`WS.got.length===2`));
    await stroke([wsA,wsB]); await sleep(50);
    check('a line that is not a word just clears (nothing found, no score lost)', await ev(`WS.got.length===2&&!document.querySelector('#brBoard .ws-cell.sel')&&!BR.won`));
    check('finding the last word wins', await ev(`wsSolveAll()`));
    await sleep(1100);
    check('the first win pays +2, counts as solved and in stats.searched, and ends on the end box', await ev(`P().coins===${ws0}+2&&P().brain.solved.includes('search:e1')&&P().stats.searched===1&&endBoxOpen()`));
    await ev(`closeModal();P().brain.level.search='hard';brOpen('search')`); await sleep(200);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await sleep(200);
    check('on an iPhone held upright, Hard\'s 7 × 7 grid fits with every letter 48 px or more', await ev(`document.querySelectorAll('#brBoard .ws-cell').length===49&&[...document.querySelectorAll('#brBoard .ws-cell')].every(c=>{const r=c.getBoundingClientRect();return r.width>=48&&r.left>=0&&r.right<=innerWidth;})`));
    await shot('V11-search-hard-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    check('🎲 Free Play makes a Word Search from the word bank, and it can be solved', await ev(`(fpBrain('search','medium'),BR.free&&WS.words.every(w=>WB_BANK.medium.includes(w))&&wsSolveAll())`));
    await sleep(1100);
    check('the 🔎 stickers are there (8 puzzles, 30 searches)', await ev(`['search8','search30'].every(id=>STICKERS.some(s=>s.id===id))`));
    check('v1.90 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.90')`));
    await ev(`closeModal();P().brain.level.search='easy';save()`);
  }

  console.log("Little Ones' Corner (v1.46)");
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;P().easy=false;goRoom(1);show('room')`); await sleep(300);
    check('save version 27; every room has a Little Ones\' Corner record', await ev(`DB_VERSION>=27&&DB.profiles.every(p=>p.little&&typeof p.little.colors==='object'&&typeof p.little.hung==='object'&&typeof p.little.pay.n==='number'&&p.stats.colored>=0&&p.stats.peeks>=0&&p.stats.pads>=0)`));
    check('the 🧸 Play button is in the room bar (48 px+), and Read to me calls it Play', await ev(`(b=>!!b&&b.getBoundingClientRect().width>=48&&speakLabel(b)==='Play')(document.querySelector('#littleBtn'))`));
    check('tablet: the room bar is still one row with 🧸', await ev(`(()=>{const t=document.querySelector('#roomTitle').getBoundingClientRect(),b=document.querySelector('#setBtn').getBoundingClientRect();return Math.abs(t.top+t.height/2-(b.top+b.height/2))<8;})()`));
    await ev(`document.querySelector('#littleBtn').click()`); await sleep(200);
    check('tapping 🧸 opens the Play menu with 3 huge picture buttons', await ev(`cur==='little'&&LT.view==='menu'&&[...document.querySelectorAll('#ltBody .lt-big')].length===3&&[...document.querySelectorAll('#ltBody .lt-big')].every(b=>b.getBoundingClientRect().height>=150)`));
    await shot('L01-little-menu');
    check('the 🧸 button works from the Loft, Backyard and Studio too', await ev(`[2,3,4].every(n=>{goRoom(n);document.querySelector('#littleBtn').click();return cur==='little';})`));
    check('Android Back goes from the menu to the room it came from', await ev(`androidBack()&&cur==='room'&&roomNo===4`));
    await ev(`goRoom(1);document.querySelector('#littleBtn').click()`); await sleep(100);
    // 🖍️ coloring
    await ev(`document.querySelector('[data-lt=color]').click()`); await sleep(200);
    check('🖍️ shows 18 pictures (12 + 6 from Pack 6 since v1.82)', await ev(`LT.view==='colorPick'&&document.querySelectorAll('#ltBody .cb-thumb').length===18&&CB_PICS.length===18`));
    await shot('L02-color-pick');
    check('picture ids are all different; each has 4 to 8 areas to color plus the background', await ev(`new Set(CB_PICS.map(z=>z.id)).size===18&&CB_PICS.every(z=>z.areas.length>=5&&z.areas.length<=9&&z.areas[0]===CB_BG)`), await ev(`CB_PICS.map(z=>z.id+':'+(z.areas.length-1)).join(' ')`));
    check('10 big crayons, all different colors', await ev(`CB_CRAYONS.length===10&&new Set(CB_CRAYONS).size===10&&CB_NAMES.length===10`));
    // every area of every picture can be tapped somewhere (it is on top at that point)
    await ev(`window.cbSpot=i=>{const el=document.querySelector('#cbSvg [data-a="'+i+'"]');const b=el.getBoundingClientRect();
      for(let k=0;k<900;k++){const x=b.left+((k*37)%30+0.5)/30*b.width,y=b.top+(Math.floor(k/30)+0.5)/30*b.height;const t=document.elementFromPoint(x,y);if(t===el)return {x,y};}return null;};
      window.cbTap=i=>{const s=cbSpot(i);if(!s)return false;const el=document.querySelector('#cbSvg [data-a="'+i+'"]');el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,bubbles:true,clientX:s.x,clientY:s.y}));return true;};
      window.crTap=i=>{const el=document.querySelector('#cbCrayons [data-cr="'+i+'"]');el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,bubbles:true}));};`);
    const unreach=await ev(`(()=>{const bad=[];for(const z of CB_PICS){LT.pic=z.id;ltGo('color');z.areas.forEach((_,i)=>{if(!cbSpot(i))bad.push(z.id+':'+i);});}return bad.join(' ');})()`);
    check('every area of all 18 pictures can be tapped', unreach==='', unreach);
    await ev(`P().little.colors={};P().little.pay={day:'',n:0};ltGo('colorPick')`);
    await ev(`document.querySelector('#ltBody [data-pic=dino]').click()`); await sleep(150);
    check('tapping a picture opens it big, with crayons and ↩️ 🎲 🗑️ 🖼️ (all 48 px+)', await ev(`LT.view==='color'&&LT.pic==='dino'&&document.querySelectorAll('#cbCrayons .cb-crayon').length===10&&document.querySelectorAll('#ltBody [data-cbt]').length===4&&[...document.querySelectorAll('#cbCrayons .cb-crayon,#ltBody [data-cbt]')].every(b=>b.getBoundingClientRect().width>=48&&b.getBoundingClientRect().height>=48)`));
    await ev(`crTap(3)`);
    check('tapping a crayon picks it', await ev(`LT.crayon===3&&document.querySelector('#cbCrayons [data-cr="3"]').classList.contains('on')`));
    const lc0=await ev('P().coins');
    await ev(`cbTap(5)`);
    check('tapping an area fills it with that crayon, and it is saved', await ev(`document.querySelector('#cbSvg [data-a="5"]').getAttribute('fill')==='#ffd166'&&P().little.colors.dino[5]==='#ffd166'`));
    await ev(`crTap(5);cbTap(5)`);
    await ev(`document.querySelector('#ltBody [data-cbt=undo]').click()`); await sleep(50);
    check('↩️ takes back the last fill', await ev(`P().little.colors.dino[5]==='#ffd166'&&document.querySelector('#cbSvg [data-a="5"]').getAttribute('fill')==='#ffd166'`));
    check('nothing is finished yet: no coins', await ev(`P().coins===${lc0}&&P().stats.colored===0`));
    await ev(`crTap(4);[1,2,3,4,6,7].forEach(i=>cbTap(i))`); await sleep(100);
    check('coloring every area (not the background) finishes it: 🌟, +1 coin', await ev(`cbDone(P(),cbPic('dino'))&&P().stats.colored===1&&P().coins===${lc0}+1&&!!document.querySelector('.cb-star')`), await ev(`P().coins-${lc0}`));
    await shot('L03-color-dino');
    await ev(`crTap(6);cbTap(0)`);
    check('the background can be colored too (no coin, it was already finished)', await ev(`P().little.colors.dino[0]==='#4d7cff'&&P().coins===${lc0}+1`));
    await ev(`save()`);
    check('the colors are in the saved data', await ev(`JSON.parse(localStorage.getItem('hangoutRoom.v1')).profiles.find(p=>p.id===P().id).little.colors.dino[5]==='#ffd166'`));
    await ev(`ltBackKey()`); await sleep(100);
    check('Back goes to the pictures; the finished one has a ⭐ and shows its colors', await ev(`LT.view==='colorPick'&&document.querySelector('#ltBody [data-pic=dino]').classList.contains('done')&&!!document.querySelector('#ltBody [data-pic=dino] path[fill="#ffd166"]')`));
    await ev(`document.querySelector('#ltBody [data-pic=rocket]').click()`); await sleep(100);
    await ev(`document.querySelector('#ltBody [data-cbt=dice]').click()`); await sleep(100);
    check('🎲 colors every area at once (and finishing that way counts)', await ev(`P().little.colors.rocket.every(c=>CB_CRAYONS.includes(c))&&P().stats.colored===2&&P().coins===${lc0}+2`));
    await ev(`document.querySelector('#ltBody [data-cbt=clear]').click()`); await sleep(100);
    check('🗑️ asks first with picture buttons', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modal .cb-ask svg')&&P().little.colors.rocket.some(Boolean)`));
    await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
    check('✔ starts the picture again', await ev(`P().little.colors.rocket.every(c=>!c)&&[...document.querySelectorAll('#cbSvg [data-a]')].every(e=>e.getAttribute('fill')==='#fff')`));
    // 🖼️ hang it up
    await ev(`LT.pic='dino';ltGo('color');P().artPay={day:'',n:0}`); await sleep(50);
    const hc0=await ev('P().coins'), hd0=await ev('P().stats.drawings');
    check('🖼️ Hang it up puts the picture in the Art Desk Gallery', await ev(`cbHang()`)===true);
    check('…as a new drawing: +5 art coins, counted as a drawing', await ev(`P().coins===${hc0}+5&&P().stats.drawings===${hd0}+1&&P().artPay.n===1`), await ev(`P().coins-${hc0}`));
    check('…the drawing is a real 800 x 560 picture in her Gallery', await ev(`myArt().then(l=>{const r=l.find(x=>x.id===P().little.hung.dino.art);if(!r||!/^data:image/.test(r.ink)||!r.thumb)return false;return new Promise(ok=>{const i=new Image();i.onload=()=>ok(i.width===800&&i.height===560);i.onerror=()=>ok(false);i.src=r.ink;});})`));
    check('hanging it again with the same colors does nothing new', await ev(`cbHang().then(r=>r===false&&P().coins===${hc0}+5&&/in your Gallery/.test(document.querySelector('#toast').textContent))`));
    await ev(`crTap(0);cbTap(1)`);
    const hid=await ev('P().little.hung.dino.art');
    check('after changing a color, it updates the same drawing (no more coins)', await ev(`cbHang().then(r=>r===true&&P().little.hung.dino.art==='${hid}'&&P().coins===${hc0}+5&&P().stats.drawings===${hd0}+1)`));
    check('a blank picture can\'t be hung', await ev(`(LT.pic='robot',P().little.colors.robot=[],cbHang()).then(r=>r===false)`));
    // 🎵 Sound Mat
    await ev(`ltGo('menu')`); await ev(`document.querySelector('[data-lt=mat]').click()`); await sleep(150);
    check('🎵 the Sound Mat: 8 huge pads', await ev(`LT.view==='mat'&&document.querySelectorAll('#ltMat .lt-pad').length===8&&[...document.querySelectorAll('#ltMat .lt-pad')].every(b=>b.getBoundingClientRect().width>=100&&b.getBoundingClientRect().height>=100)`));
    check('the notes are C D E G A only (any taps sound nice together)', await ev(`LT_NOTES.length===8&&LT_NOTES.every(n=>[0,2,4,7,9].includes(n.m%12))`));
    await shot('L04-sound-mat');
    const pd0=await ev('P().stats.pads');
    await ev(`DB.settings.sound=true;['0','5'].forEach((k,j)=>{const el=document.querySelector('#ltMat [data-pad="'+k+'"]');el.dispatchEvent(new PointerEvent('pointerdown',{pointerId:20+j,bubbles:true}));})`);
    check('two fingers play two pads at once (each bounces, both counted)', await ev(`P().stats.pads===${pd0}+2&&document.querySelectorAll('#ltMat .lt-pad.hit').length===2`));
    await ev(`document.querySelector('[data-mat=fun]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))`); await sleep(50);
    check('🥁 Fun sounds: 8 pads, each named for Read to me, and every sound plays', await ev(`LT.mat==='fun'&&document.querySelectorAll('#ltMat .lt-pad').length===8&&[...document.querySelectorAll('#ltMat .lt-pad')].every(b=>speakLabel(b).length>2)&&(LT_FUN.forEach(x=>x.s()),true)`));
    check('the Sound Mat pays nothing', await ev(`P().coins===${hc0}+5`));
    // 👀 Peekaboo
    await ev(`ltGo('menu')`); await ev(`document.querySelector('[data-lt=peek]').click()`); await sleep(200);
    check('👀 Peekaboo: 6 big hiding spots on the tablet, one friend behind one of them', await ev(`LT.view==='peek'&&document.querySelectorAll('#ltPeek [data-spot]').length===6&&LT.peek.friend>=0&&LT.peek.friend<6&&[...document.querySelectorAll('#ltPeek [data-spot]')].every(g=>g.getBoundingClientRect().width>=100)`));
    check('the friends who can hide: 6 visitors and her buddy (and her pet once she has one)', await ev(`(f=>f.length>=7&&f.some(x=>x.k==='buddy')&&f.every(x=>x.art().length>50))(ltFriends(P()))`));
    await shot('L05-peekaboo');
    const pk0=await ev('P().coins'), pp0=await ev('P().stats.peeks');
    await ev(`window.pkTap=i=>document.querySelector('#ltPeek [data-spot="'+i+'"]').dispatchEvent(new PointerEvent('pointerdown',{pointerId:30,bubbles:true}))`);
    await ev(`pkTap((LT.peek.friend+1)%6)`); await sleep(100);
    check('an empty spot shows a surprise, never a "wrong", and the game goes on', await ev(`LT.peek.open.length===1&&!LT.peek.found&&document.querySelector('#ltPeek [data-spot="'+((LT.peek.friend+1)%6)+'"]').classList.contains('open')&&P().coins===${pk0}`));
    await ev(`pkTap(LT.peek.friend)`); await sleep(500);
    check('finding the friend: Peekaboo!, +1 coin, counted', await ev(`LT.peek.found&&!!document.querySelector('#ltPeek .lt-boo')&&P().coins===${pk0}+1&&P().stats.peeks===${pp0}+1`));
    await shot('L06-peekaboo-found');
    await ev(`pkTap((LT.peek.friend+2)%6)`);
    check('taps after finding wait for the next round', await ev(`P().coins===${pk0}+1&&LT.peek.open.length===2`));
    await sleep(2500);
    check('a new round starts by itself (no timer to beat)', await ev(`!LT.peek.found&&LT.peek.open.length===0&&!document.querySelector('#ltPeek .lt-boo')`));
    await ev(`pkTap(LT.peek.friend);ltGo('menu');ltGo('peek')`);
    check('leaving right after finding a friend: coming back starts a fresh round', await ev(`!LT.peek.found&&LT.peek.open.length===0`));
    // coins: 10 a day in all
    await ev(`P().little.pay={day:fpDay(),n:9};LT.noted=''`);
    const cc0=await ev('P().coins');
    await ev(`ltPay();ltPay()`);
    check('+1 coins stop at 10 a day', await ev(`P().coins===${cc0}+1&&P().little.pay.n===10`));
    await sleep(1000);
    check('…with a gentle note that it keeps working for fun', await ev(`/full for today/.test(document.querySelector('#toast').textContent)`));
    await ev(`P().little.pay.day='Mon Jan 01 2001';ltPay()`);
    check('a new day pays again', await ev(`P().coins===${cc0}+2&&P().little.pay.n===1`));
    // stickers
    check('7 stickers on the 🧸 Play page (Sea Artist since v1.82)', await ev(`!!STK_PAGES.little&&STICKERS.filter(s=>s.page==='little').length===7`));
    check('First Colors and On the Wall are earned; Little Artist counts finished pictures', await ev(`(g=>stkDone(P(),g('lt1'))&&stkDone(P(),g('lthang'))&&stkHave(P(),g('lt12'))===1&&!stkDone(P(),g('lt12')))(id=>STICKERS.find(s=>s.id===id))`));
    check('Little Artist needs all 18 pictures', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));CB_PICS.forEach(z=>{q.little.colors[z.id]=z.areas.map(()=>'#ff8cc6');});return stkDone(q,STICKERS.find(s=>s.id==='lt12'));})()`));
    // Back
    await ev(`ltGo('mat')`);
    check('Android Back: a toy → the 🧸 menu → the room', await ev(`androidBack()&&LT.view==='menu'&&cur==='little'&&androidBack()&&cur==='room'`));
    await ev(`show('little');LT.view='color';LT.pic='dino';renderLittle()`);
    check('Back from a picture goes to the pictures', await ev(`androidBack()&&LT.view==='colorPick'`));
    // phones
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:true});
    await ev(`show('room')`); await sleep(200);
    check('phone 360 px: 🧸 fits in the room bar (icon only, 48 px+)', await ev(`(()=>{const t=document.querySelector('#scr-room .topbar'),b=document.querySelector('#littleBtn').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&b.right<=innerWidth&&b.width>=48;})()`));
    await shot('L07-phone-room-bar');
    await send('Emulation.setDeviceMetricsOverride',{width:412,height:860,deviceScaleFactor:1,mobile:true});
    await ev(`show('little');ltGo('menu')`); await sleep(150);
    check('phone: the 3 menu buttons fit', await ev(`[...document.querySelectorAll('#ltBody .lt-big')].every(b=>{const r=b.getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=100;})`));
    await ev(`LT.pic='house';ltGo('color')`); await sleep(200);
    await shot('L08-phone-color');
    check('phone: the picture, the crayons and the tools fit on screen', await ev(`[...document.querySelectorAll('#cbSvg,#cbCrayons .cb-crayon,#ltBody [data-cbt]')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.width>=48;})&&document.querySelector('#cbSvg').getBoundingClientRect().width>=300`));
    await ev(`ltGo('mat')`); await sleep(150);
    check('phone: 8 pads fit (2 across)', await ev(`[...document.querySelectorAll('#ltMat .lt-pad')].every(b=>{const r=b.getBoundingClientRect();return r.right<=innerWidth&&r.bottom<=innerHeight&&r.height>=60;})`));
    await ev(`LT.peek=null;ltGo('peek')`); await sleep(150);
    check('phone: Peekaboo has 4 big spots', await ev(`document.querySelectorAll('#ltPeek [data-spot]').length===4&&[...document.querySelectorAll('#ltPeek [data-spot]')].every(g=>g.getBoundingClientRect().width>=80)`));
    await shot('L09-phone-peekaboo');
    await send('Emulation.setDeviceMetricsOverride',{width:860,height:412,deviceScaleFactor:1,mobile:true});
    await ev(`LT.pic='robot';ltGo('color')`); await sleep(200);
    await shot('L10-landscape-color');
    check('phone landscape: the picture and crayons fit', await ev(`[...document.querySelectorAll('#cbSvg,#cbCrayons .cb-crayon,#ltBody [data-cbt]')].every(e=>{const r=e.getBoundingClientRect();return r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})&&document.querySelector('#cbSvg').getBoundingClientRect().height>=200`));
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    // backups
    const ltB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(ltB)});d.version=26;d.profiles.forEach(p=>{delete p.little;delete p.stats.colored;delete p.stats.peeks;delete p.stats.pads;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.45 backup restores with nothing colored yet', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>Object.keys(p.little.colors).length===0&&p.little.pay.n===0&&p.stats.colored===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(ltB)})`); await sleep(400);
    check('a v1.46 backup keeps the colors and the hung pictures', await ev(`DB.profiles.some(p=>p.little.colors.dino&&p.little.colors.dino[5]==='#ffd166'&&p.little.hung.dino)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(ltB)});d.profiles[0].little={colors:{dino:['red',5,'#12345g','#ABCDEF'],x:'no'},hung:{a:{art:3}},pay:[]};doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd Play data is made safe', await ev(`(l=>l.colors.dino.join()===',,,#ABCDEF'&&!('x' in l.colors)&&Object.keys(l.hung).length===0&&l.pay.n===0)(DB.profiles[0].little)`));
    await ev(`closeModal();stkPaused=false;show('room')`);
    check('v1.46 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.46')`));
  }

  console.log('Dance Maker (v1.47)');
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;P().easy=false;goRoom(1);show('room')`); await sleep(300);
    check('save version 28 or later; every room has an empty dance to start', await ev(`DB_VERSION>=28&&DB.profiles.every(p=>p.dance&&p.dance.cur===DN_EMPTY&&p.dance.slots.length===3&&Array.isArray(p.dance.songs)&&p.dance.pay.n===0)`));
    check('8 moves, one letter each (saved ids), and 3 ideas that use only them', await ev(`DN_CODES.join('')==='hspwbcjo'&&DN_IDEAS.length===3&&DN_IDEAS.every(z=>dnOk(z.g)&&(z.music==='beat'||SONGS[z.music]))`));
    // the Stage sign hangs over the Loft keyboard (v1.47, the owner's request)
    await ev(`goRoom(2)`); await sleep(300);
    check('the Loft: the 🎤 Stage sign hangs on the wall right above the 🎹 keyboard', await ev(`(()=>{const m=document.querySelector('#roomSvg [data-hot=stage] rect').getBoundingClientRect(),k=document.querySelector('#roomSvg [data-hot=music] rect').getBoundingClientRect();return m.bottom<k.top&&Math.abs((m.left+m.right)/2-(k.left+k.right)/2)<k.width*0.2;})()`));
    await ev(`P().easy=true;applyEasy();renderRoom()`); await sleep(150);
    check('Easy mode: the 🎹 Music label does not cover the Stage sign', await ev(`(()=>{const m=document.querySelector('#roomSvg [data-hot=stage] rect').getBoundingClientRect(),s=document.querySelector('#roomSvg [data-hot=music] .sign').getBoundingClientRect();return s.top>=m.bottom;})()`));
    await shot('D01-loft-stage-sign'); await ev(`P().easy=false;applyEasy();goRoom(1);show('room')`);
    // from the Music Maker
    await ev(`P().music.cur=MU_EMPTY;show('music')`); await sleep(150);
    check('the Music Maker has a 💃 Dance button', await ev(`!!document.querySelector('#muDance')&&speakLabel(document.querySelector('#muDance'))==='Dance Maker'`));
    await ev(`document.querySelector('#muDance').click()`); await sleep(200);
    check('💃 opens the Dance Maker: 8 empty beats, 8 big moves, ⬅ Music', await ev(`cur==='dance'&&document.querySelectorAll('#dnSlots .dn-slot').length===8&&!document.querySelector('#dnSlots .full')&&document.querySelectorAll('#dnMoves .dn-move').length===8&&[...document.querySelectorAll('#dnMoves .dn-move,#dnSlots .dn-slot')].every(b=>b.getBoundingClientRect().height>=48)&&document.querySelector('#dnBack').textContent.includes('Music')`));
    check('the buddy is a picture (drawn once), and the music starts on the 🥁 Beat', await ev(`document.querySelector('#dnBuddy').src.startsWith('data:image/svg+xml')&&dnMusic(P()).id==='beat'`));
    check('the main loop rests while nothing plays', await ev('!loopOn'));
    await ev(`['h','s','c'].forEach(c=>document.querySelector('#dnMoves [data-move='+c+']').click())`);
    check('tapping moves fills the beats in order', await ev(`P().dance.cur==='hsc.....'&&document.querySelectorAll('#dnSlots .full').length===3`));
    check('…and the buddy shows the move', await ev(`document.querySelector('#dnDancer').classList.contains('dm-c')`));
    await ev(`document.querySelector('#dnSlots [data-beat="1"]').click()`);
    check('tapping a beat takes its move out (the others stay in place)', await ev(`P().dance.cur==='h.c.....'`));
    await ev(`document.querySelector('#dnMoves [data-move=w]').click()`);
    check('the next move fills the empty beat', await ev(`P().dance.cur==='hwc.....'`));
    await ev(`P().dance.cur='hwcbpjso';renderDance()`);
    await ev(`document.querySelector('#dnMoves [data-move=h]').click()`);
    check('when all 8 are full, a move just shows itself (with a note)', await ev(`P().dance.cur==='hwcbpjso'&&document.querySelector('#toast').textContent.includes('full')`));
    await shot('D02-dance-maker');
    // playing
    await ev(`DB.settings.music=true;document.querySelector('#dnPlay').click()`); await sleep(1300);
    check('▶ Play: the dance plays on the beat (main loop on, a beat lit, a move on)', await ev(`DN.playing&&loopOn&&DN.last>=1&&!!document.querySelector('#dnSlots .dn-slot.now')&&/dm-/.test(document.querySelector('#dnDancer').className)`), await ev(`JSON.stringify({p:DN.playing,l:DN.last,c:document.querySelector('#dnDancer').className})`));
    await ev(`startMusic()`);
    check('the room music stays quiet while she dances', await ev(`musicTimer===null`));
    check('the hint says 🕺 tap a move to dance it now', await ev(`document.querySelector('#dnHint').textContent.includes('dance it now')`));
    await shot('D03-dancing');
    await ev(`document.querySelector('#dnMoves [data-move=o]').click()`);
    check('🕺 free dance: a move tapped while playing waits for the next beat and does not change the dance', await ev(`DN.next==='o'&&P().dance.cur==='hwcbpjso'`));
    await sleep(800);
    check('…and the buddy does it on the beat', await ev(`DN.next===null`));
    await ev(`document.querySelector('#dnPlay').click()`); await sleep(100);
    check('⏹ Stop stops the dance and the main loop', await ev(`!DN.playing&&!loopOn&&!document.querySelector('#dnSlots .now')`));
    await ev(`DB.settings.music=false;stopMusic()`);
    // music choices
    await ev(`P().music.cur=MU_IDEAS[0].rows.join('');P().music.slots=[null,{g:MU_IDEAS[1].rows.join(''),kit:'soft',speed:1},null];document.querySelector('#dnMusic').click()`); await sleep(150);
    check('🎵 lists the Beat, My loop, saved loops and every Stage song', await ev(`[...document.querySelectorAll('#modalBody [data-mus]')].map(b=>b.dataset.mus).join()===['beat','loop','m1',...SONG_IDS].join()`));
    await shot('D04-music-pick');
    await ev(`document.querySelector('#modalBody [data-mus=m1]').click()`); await sleep(100);
    check('picking one saves it and shows it on the button', await ev(`P().dance.music==='m1'&&document.querySelector('#dnMusic').textContent.includes('Loop 2')&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(`dnPlay()`); await sleep(300);
    check('a saved loop plays at its own speed', await ev(`DN.kind==='loop'&&Math.abs(DN.beat-60/MU_SPEEDS[1].bpm)<1e-6`));
    await ev(`dnStop();P().dance.music='bats';dnPlay()`); await sleep(200);
    check('a Stage song plays at its own beat', await ev(`DN.kind==='song'&&DN.song==='bats'&&Math.abs(DN.beat-60/SONGS.bats.bpm)<1e-6`));
    await ev(`dnBeat(P(),8);dnBeat(P(),16)`);
    check('a whole round danced to a song counts it (once)', await ev(`P().dance.songs.join()==='bats'`));
    await ev(`DN.t0-=DN.end+1`); await sleep(200);
    check('the song ends by itself', await ev(`!DN.playing&&!loopOn`));
    await ev(`P().dance.music='nope'`);
    check('an unknown music id falls back to the Beat', await ev(`dnMusic(P()).id==='beat'`));
    // saving and coins
    await ev(`P().dance.pay={day:'',n:0};P().dance.slots=[null,null,null];P().dance.cur='hh......';renderDance();document.querySelector('#dnSaves [data-slot="0"]').click()`); await sleep(100);
    check('a dance with fewer than 3 moves is not saved', await ev(`P().dance.slots[0]===null`));
    const dn0=await ev(`P().coins`);
    await ev(`P().dance.cur='hhc.....';document.querySelector('#dnSaves [data-slot="0"]').click()`); await sleep(100);
    check('saving a new dance pays 3 coins', await ev(`P().dance.slots[0]==='hhc.....'&&P().coins===${dn0}+3&&P().dance.pay.n===1`), await ev(`P().coins-${dn0}`));
    await ev(`document.querySelector('#dnSaves [data-slot="0"]').click()`); await sleep(100);
    check('a full slot asks: Load or Save mine here', await ev(`document.querySelector('#modalTitle').textContent.includes('Dance 1')`));
    await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('saving the same dance again pays nothing', await ev(`P().coins===${dn0}+3`));
    await ev(`P().dance.cur='hhcc....';document.querySelector('#dnSaves [data-slot="1"]').click()`); await sleep(100);
    await ev(`P().dance.cur='hhccc...';document.querySelector('#dnSaves [data-slot="2"]').click()`); await sleep(100);
    await ev(`P().dance.cur='hhcccc..';document.querySelector('#dnSaves [data-slot="2"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('after 3 a day, saving still works but pays nothing (with a gentle note)', await ev(`P().coins===${dn0}+9&&P().dance.slots[2]==='hhcccc..'&&document.querySelector('#toast').textContent.includes('done for today')`), await ev(`P().coins-${dn0}`));
    await ev(`P().dance.pay.day='Mon Jan 01 2001';P().dance.cur='jjj.....';document.querySelector('#dnSaves [data-slot="1"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('a new day pays again', await ev(`P().coins===${dn0}+12&&P().dance.pay.n===1`));
    await ev(`document.querySelector('#dnSaves [data-slot="0"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[0].click()`); await sleep(100);
    check('▶ Load puts a saved dance back', await ev(`P().dance.cur==='hhc.....'`));
    // 🎵 saved dances keep their music (v1.80)
    await ev(`closeModal();P().dance.music='starlight';P().dance.cur='hhj.....';document.querySelector('#dnSaves [data-slot="1"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('saving keeps the song with the dance', await ev(`P().dance.tracks[1]==='starlight'&&P().dance.slots[1]==='hhj.....'`), await ev(`JSON.stringify(P().dance.tracks)`));
    const dnC=await ev(`P().coins`);
    await ev(`P().dance.music='bats';document.querySelector('#dnSaves [data-slot="1"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('the same moves with new music: the music changes, no coins', await ev(`P().dance.tracks[1]==='bats'&&P().coins===${dnC}`));
    await ev(`P().music.cur='1'.repeat(8)+'0'.repeat(64);P().music.kit='chip';P().music.speed=2;P().dance.music='loop';P().dance.cur='sss.....';document.querySelector('#dnSaves [data-slot="2"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('saving with My loop keeps a copy of the loop', await ev(`(t=>t&&t.g==='1'.repeat(8)+'0'.repeat(64)&&t.kit===muKit(P())&&t.speed===muSpeed(P()))(P().dance.tracks[2])`), await ev(`JSON.stringify(P().dance.tracks[2])`));
    await ev(`P().music.cur='0'.repeat(72)`);
    check('changing the loop later leaves the copy alone, and it is a music choice', await ev(`P().dance.tracks[2].g==='1'.repeat(8)+'0'.repeat(64)&&dnChoices(P()).some(c=>c.id==='d2'&&c.name==='Dance 3 music')`));
    await ev(`P().dance.music='beat';P().dance.cur=P().dance.slots[0];document.querySelector('#dnSaves [data-slot="2"]').click()`); await sleep(100);
    check('a saved dance shows its music', await ev(`document.querySelector('#modalBody .dn-track').textContent.includes('Dance 3 music')`));
    await ev(`document.querySelectorAll('#modalBtns button')[0].click()`); await sleep(100);
    check('▶ Load brings back its moves and its music', await ev(`P().dance.cur==='sss.....'&&P().dance.music==='d2'&&dnMusic(P()).id==='d2'`));
    await ev(`dnPlay()`); await sleep(100);
    check('…which plays as the copied loop at its own speed', await ev(`DN.kind==='loop'&&Math.abs(DN.beat-60/MU_SPEEDS[P().dance.tracks[2].speed].bpm)<1e-6`));
    await ev(`dnStop();document.querySelector('#dnSaves [data-slot="1"]').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[0].click()`); await sleep(100);
    check('▶ Load of a song dance picks the song', await ev(`P().dance.cur==='hhj.....'&&P().dance.music==='bats'`));
    await ev(`P().dance.music='beat';P().dance.tracks[0]=null;P().dance.cur=P().dance.slots[0];show('room');RD.n=1;mascotTap();document.querySelector('[data-emote=dance]').click()`); await sleep(120);
    check('in the room, a dance dances to its own song (not the Dance Maker\'s 🥁)', await ev(`document.querySelector('#mascotG').style.getPropertyValue('--bt')===buildSong('bats','easy').beat.toFixed(3)+'s'&&document.querySelector('#bubble').textContent.includes('Dance 2')`));
    await ev(`rdStop();RD.n=0;document.querySelector('[data-emote=dance]').click()`); await sleep(120);
    check('…and a dance saved before v1.80 uses the Dance Maker\'s music', await ev(`document.querySelector('#mascotG').style.getPropertyValue('--bt')===(60/104).toFixed(3)+'s'`));
    await ev(`rdStop();show('dance')`); await sleep(150);
    await ev(`P().dance.cur='pppp....';document.querySelector('#dnIdeas').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('loading an idea over a dance that is not saved asks first', await ev(`document.querySelector('#modalTitle').textContent.includes('not saved')&&P().dance.cur==='pppp....'`));
    await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('…and Load anyway loads the idea with its music', await ev(`P().dance.cur===DN_IDEAS[1].g&&P().dance.music===DN_IDEAS[1].music`));
    await ev(`P().dance.slots[0]=P().dance.cur;document.querySelector('#dnClear').click()`); await sleep(100); await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('🗑️ Clear empties the dance (saved dances stay)', await ev(`P().dance.cur===DN_EMPTY&&P().dance.slots.every(Boolean)`));
    // stickers
    check('3 Dance stickers on the Stage page', await ev(`['dance1','dance8','dance3'].every(id=>(s=>s&&s.page==='stage')(STICKERS.find(s=>s.id===id)))`));
    check('First Dance: a saved dance', await ev(`(s=>stkDone(P(),s)&&!stkDone(Object.assign({},P(),{dance:{cur:DN_EMPTY,slots:[null,null,null],songs:[]}}),s))(STICKERS.find(s=>s.id==='dance1'))`));
    check('All the Moves: all 8 moves in one dance (not spread over two)', await ev(`(s=>stkDone(Object.assign({},P(),{dance:{cur:'hspwbcjo',slots:[null,null,null],songs:[]}}),s)&&!stkDone(Object.assign({},P(),{dance:{cur:'hspw....',slots:['bcjo....',null,null],songs:[]}}),s))(STICKERS.find(s=>s.id==='dance8'))`));
    check('Dance Party: 3 different Stage songs', await ev(`(s=>!stkDone(P(),s)&&stkDone(Object.assign({},P(),{dance:{cur:DN_EMPTY,slots:[null,null,null],songs:['bats','neon','dino']}}),s))(STICKERS.find(s=>s.id==='dance3'))`));
    // getting there and back
    check('Android Back goes from the Dance Maker to the Music Maker', await ev(`androidBack()&&cur==='music'`));
    await ev(`P().dance.music='beat';show('stage')`); await sleep(200);
    check('the Stage has a 💃 Dance tab', await ev(`!!document.querySelector('#stgTabs [data-dance]')`));
    const lvBefore=await ev(`P().stage.level`);
    await ev(`document.querySelector('#stgTabs [data-dance]').click()`); await sleep(200);
    check('💃 on the Stage opens the Dance Maker on a song, ⬅ Stage', await ev(`cur==='dance'&&!!SONGS[P().dance.music]&&document.querySelector('#dnBack').textContent.includes('Stage')`));
    check('the 💃 tab does not change the song level', await ev(`P().stage.level===${JSON.stringify(lvBefore)}`));
    await ev(`document.querySelector('#dnBack').click()`); await sleep(150);
    check('⬅ goes back to the Stage song list', await ev(`cur==='stage'&&STG.state==='pick'`));
    await ev(`dnOpen('stage');dnPlay()`); await sleep(150);
    await ev(`Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))`); await sleep(100);
    check('switching away from the app stops the dance', await ev(`!DN.playing`));
    await ev(`dnPlay();show('room')`); await sleep(100);
    check('leaving the screen stops the dance', await ev(`!DN.playing&&!loopOn`));
    // sizes
    await ev(`P().dance.cur='hspwbcjo';P().easy=true;show('dance')`); await sleep(200);
    check('Easy mode: moves are bigger (76 px)', await ev(`document.querySelector('#dnMoves .dn-move').getBoundingClientRect().height>=76`));
    await shot('D05-easy-dance'); await ev(`P().easy=false;show('dance')`);
    const dnEls=`[...document.querySelectorAll('#dnPlay,#dnMusic,#dnSlots .dn-slot,#dnMoves .dn-move,#dnSaves .dn-save,#dnIdeas,#dnClear,#dnDancer')]`;
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[860,412,'phone landscape'],[1180,820,'tablet'],[820,1180,'tablet upright']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<1000});
      await ev(`show('dance')`); await sleep(250);
      check(name+': the dancer, the beats, the moves and the buttons fit on screen', await ev(`${dnEls}.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0;})`), await ev(`${dnEls}.filter(e=>{const r=e.getBoundingClientRect();return !(r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0);}).map(e=>(e.id||e.className)+':'+JSON.stringify(e.getBoundingClientRect())).join(' ')`));
      check(name+': taps are 44 px or more and the buddy is easy to see', await ev(`[...document.querySelectorAll('#dnSlots .dn-slot,#dnMoves .dn-move')].every(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44;})&&document.querySelector('#dnDancer').getBoundingClientRect().height>=110`), await ev(`JSON.stringify([document.querySelector('#dnSlots .dn-slot').getBoundingClientRect().width,document.querySelector('#dnMoves .dn-move').getBoundingClientRect().height,document.querySelector('#dnDancer').getBoundingClientRect().height])`));
      await shot('D06-'+name.replace(/ /g,'-'));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    // backups
    const dnB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(dnB)});d.version=27;d.profiles.forEach(p=>delete p.dance);doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.46 backup restores with no dances yet', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.dance.cur===DN_EMPTY&&p.dance.slots.every(s=>s===null)&&p.dance.tracks.every(t=>t===null)&&p.dance.music==='beat')`));
    await ev(`closeModal();doRestore(${JSON.stringify(dnB)})`); await sleep(400);
    check('a v1.47 backup keeps the dances', await ev(`DB.profiles.some(p=>p.dance.cur==='hspwbcjo'&&p.dance.slots[0]===DN_IDEAS[1].g)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(dnB)});d.profiles[0].dance={cur:'hhhhhhhx',music:7,slots:['hs......','abc',null,'jjjjjjjj'],songs:['bats','bats',3],pay:'x',
      tracks:[{g:'x'},'neon',{g:'01'.repeat(36),kit:3,speed:9},'bats']};doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd dance data is made safe', await ev(`(d=>d.cur===DN_EMPTY&&d.music==='beat'&&d.slots.length===3&&d.slots[0]==='hs......'&&d.slots[1]===null&&d.songs.join()==='bats'&&d.pay.n===0
      &&d.tracks.length===3&&d.tracks[0]===null&&d.tracks[1]==='neon'&&d.tracks[2].g==='01'.repeat(36)&&d.tracks[2].kit==='soft'&&d.tracks[2].speed===1)(DB.profiles[0].dance)`));
    await ev(`closeModal();stkPaused=false;show('room')`);
    check('v1.47 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.47')`));
  }

  console.log('Backyard Garden (v1.48)');
  {
    const gdDay=n=>{const d=new Date(Date.UTC(2026,10,19+n));return d.toISOString().slice(0,10);};
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;P().easy=false;window.FP_TEST_DAY='${gdDay(0)}';goRoom(1);show('room')`); await sleep(300);
    check('save version 29 or later; every room has an empty garden of 6 plots', await ev(`DB_VERSION>=29&&DB.profiles.every(p=>p.garden&&p.garden.plots.length===6&&p.garden.plots.every(x=>x===null)&&p.garden.grown.length===0&&p.stats.planted===0&&p.stats.harvests===0)`));
    check('12 seeds with different ids: 4 free, the others 5–15 coins', await ev(`GD_SEEDS.length===12&&new Set(GD_SEEDS.map(s=>s.id)).size===12&&GD_SEEDS.filter(s=>!s.price).length===4&&GD_SEEDS.filter(s=>s.price).every(s=>s.price>=5&&s.price<=15)`));
    check('every plant draws at every step (and in a pot)', await ev(`GD_SEEDS.every(s=>[0,1,2,3].every(k=>{const h=gdPlant(s.id,k);return h.length>80&&!/undefined|NaN/.test(h);})&&!/undefined|NaN/.test(gdPlant(s.id,3,true)))`));
    check('every seed has a pot: a prize (never in the Shop) with a theme chip and 🌳 Outdoor', await ev(`GD_SEEDS.every(s=>{const k=gdPotKey(s),d=DECOR[k];return d&&d.award&&!d.price&&themesOf('decor:'+k,d).includes('yard')&&themesOf('decor:'+k,d).includes(s.th)&&!/undefined|NaN/.test(d.d());})`));
    check('the Star Flower and Moon Bell pots glow at night', await ev(`!!NIGHT_GLOW.potStar&&!!NIGHT_GLOW.potMoonbell`));
    // the Backyard shed
    await ev(`goRoom(3)`); await sleep(300);
    check('the Backyard shed is now the 🌱 Garden hotspot (Read to me: Garden)', await ev(`!!document.querySelector('#roomSvg [data-hot=garden][data-piece=shed]')&&HOT_WORDS.garden==='Garden'`));
    await ev(`P().easy=true;applyEasy();renderRoom()`); await sleep(150);
    check('Easy mode: a 🌱 Garden label over the shed, inside the picture', await ev(`(()=>{const s=document.querySelector('#roomSvg [data-hot=garden] .sign'),r=s&&s.getBoundingClientRect(),w=roomSvg.getBoundingClientRect();return !!s&&s.textContent.includes('Garden')&&r.right<=w.right+1&&r.top>=w.top;})()`));
    await shot('G01-yard-shed'); await ev(`P().easy=false;applyEasy();renderRoom()`);
    await ev(`document.querySelector('#roomSvg [data-hot=garden]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(250);
    check('tapping the shed opens the Garden: 6 empty plots, 12 seed packets, ⬅ Yard', await ev(`cur==='garden'&&document.querySelectorAll('#gdBed .gd-plot.gd-empty').length===6&&document.querySelectorAll('#gdSeeds .gd-seed').length===12&&document.querySelector('#gdBack').textContent.includes('Backyard')`));
    check('seeds to buy show a price; free ones do not', await ev(`GD_SEEDS.every(s=>!!document.querySelector('#gdSeeds [data-seed="'+s.id+'"] .tp')===!!s.price)`));
    // planting: plot first
    const gc0=await ev(`P().coins`);
    await ev(`document.querySelector('#gdBed [data-plot="0"]').click()`); await sleep(80);
    check('tapping an empty plot picks it and the seed tray glows', await ev(`GD.plot===0&&document.querySelector('#gdBed [data-plot="0"]').classList.contains('on')&&document.querySelector('#gdTray').classList.contains('pick')&&document.querySelector('#gdHint').textContent.includes('seed')`));
    await ev(`document.querySelector('#gdSeeds [data-seed=sunflower]').click()`); await sleep(80);
    check('…then a seed plants it there (free, no question)', await ev(`(x=>x&&x.seed==='sunflower'&&x.day===FP_TEST_DAY&&x.step===0)(P().garden.plots[0])&&P().coins===${gc0}&&P().stats.planted===1&&document.querySelector('#modal').classList.contains('hidden')&&!document.querySelector('#gdTray').classList.contains('pick')`));
    // planting: seed first, several in a row
    await ev(`GD.sel='';renderGarden();document.querySelector('#gdSeeds [data-seed=tulip]').click()`); await sleep(80);
    check('tapping a seed picks it', await ev(`GD.sel==='tulip'&&document.querySelector('#gdSeeds [data-seed=tulip]').classList.contains('on')`));
    await ev(`document.querySelector('#gdBed [data-plot="1"]').click()`); await sleep(60); await ev(`document.querySelector('#gdBed [data-plot="2"]').click()`); await sleep(60);
    check('…then each empty plot tapped gets one', await ev(`P().garden.plots[1].seed==='tulip'&&P().garden.plots[2].seed==='tulip'&&P().stats.planted===3`));
    // buying a seed
    await ev(`P().coins=50;updateCoins();document.querySelector('#gdSeeds [data-seed=star]').click()`); await sleep(100);
    check('a seed to buy asks first', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&!P().owned.includes('seed:star')`));
    await ev(`document.querySelectorAll('#modalBtns button')[1].click()`); await sleep(100);
    check('…buying it costs its price once, then it is picked', await ev(`P().owned.includes('seed:star')&&P().coins===50-GD_SEEDS.find(s=>s.id==='star').price&&GD.sel==='star'&&!document.querySelector('#gdSeeds [data-seed=star] .tp')`));
    await ev(`document.querySelector('#gdBed [data-plot="3"]').click()`); await sleep(60);
    check('a bought seed plants like a free one', await ev(`P().garden.plots[3].seed==='star'`));
    await shot('G02-garden-planted');
    // growing by the date
    const stepsAt=async n=>{await ev(`FP_TEST_DAY='${gdDay(n)}';renderGarden()`);await sleep(50);return ev(`P().garden.plots.slice(0,4).map(x=>gdStep(x)).join()`);};
    check('the day it is planted: a seed', (await stepsAt(0))==='0,0,0,0');
    check('the next day: a sprout', (await stepsAt(1))==='1,1,1,1');
    check('2 days: a bud', (await stepsAt(2))==='2,2,2,2');
    check('3 days: ready, with a glow and ✨', (await stepsAt(3))==='3,3,3,3'&&await ev(`document.querySelectorAll('#gdBed .gd-plot.ready .gd-tag').length===4&&document.querySelector('#gdBed [data-plot="0"]').getAttribute('aria-label')==='Sunflower, ready to pick'`));
    check('weeks later: still ready, never wilted', (await stepsAt(30))==='3,3,3,3');
    check('if the date goes backwards, plants keep how big they were', (await stepsAt(-5))==='3,3,3,3');
    await shot('G03-garden-ready');
    // watering is just for fun
    await ev(`FP_TEST_DAY='${gdDay(4)}';GD.sel='';renderGarden();document.querySelector('#gdBed [data-plot="4"]').click()`); await sleep(60);
    await ev(`document.querySelector('#gdSeeds [data-seed=strawberry]').click()`); await sleep(60);
    const gdBefore=await ev(`JSON.stringify(P().garden)`);
    await ev(`document.querySelector('#gdBed [data-plot="4"]').click()`); await sleep(60);
    check('tapping a growing plant waters it: a wiggle and a note, nothing saved changes', await ev(`document.querySelector('#gdBed [data-plot="4"]').classList.contains('wet')&&JSON.stringify(P().garden)===${JSON.stringify(gdBefore)}&&/growing/.test(document.querySelector('#toast').textContent)&&!/day|tomorrow/.test(document.querySelector('#toast').textContent)`));
    await ev(`document.querySelector('#gdWater').click()`); await sleep(200);
    check('💧 waters every growing plant, and changes nothing saved', await ev(`JSON.stringify(P().garden)===${JSON.stringify(gdBefore)}`));
    // the shed's flower box
    await ev(`show('room')`); await sleep(200);
    check('the shed\'s flower box shows up to 3 plants ready to pick', await ev(`document.querySelector('#roomSvg [data-gbox]').dataset.gbox==='3'`));
    await ev(`document.querySelector('#roomSvg [data-hot=garden]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(200);
    // picking
    const gc1=await ev(`P().coins`), items0=await ev(`P().room3.items.length`);
    await ev(`document.querySelector('#gdBed [data-plot="0"]').click()`); await sleep(150);
    check('picking a ready plant: +3 coins and the plot is empty again', await ev(`P().coins===${gc1}+3&&P().garden.plots[0]===null&&P().stats.harvests===1&&document.querySelector('#gdBed [data-plot="0"]').classList.contains('gd-empty')`));
    check('the first Sunflower: a 🪴 pot in the Backyard, with a box', await ev(`P().garden.grown.join()==='sunflower'&&P().room3.items.length===${items0}+1&&P().room3.items.some(i=>i.type==='potSunflower'&&i.placed)&&document.querySelector('#modalTitle').textContent.includes('pot')`));
    await shot('G04-new-pot'); await ev(`closeModal()`);
    await ev(`P().garden.plots[0]={seed:'sunflower',day:FP_TEST_DAY,step:3};renderGarden();document.querySelector('#gdBed [data-plot="0"]').click()`); await sleep(150);
    check('another Sunflower: +3 again, but no second pot and no box', await ev(`P().coins===${gc1}+6&&P().room3.items.filter(i=>i.type==='potSunflower').length===1&&document.querySelector('#modal').classList.contains('hidden')&&P().stats.harvests===2`));
    await ev(`document.querySelector('#gdBed [data-plot="1"]').click()`); await sleep(150); await ev(`closeModal()`);
    check('a different kind gives its own pot', await ev(`P().garden.grown.join()==='sunflower,tulip'&&P().room3.items.some(i=>i.type==='potTulip')`));
    await ev(`show('room')`); await sleep(200);
    check('the pots are drawn in the Backyard', await ev(`!!document.querySelector('#roomSvg .deco[data-uid="'+P().room3.items.find(i=>i.type==='potTulip').uid+'"]')`));
    await shot('G05-yard-pots');
    check('pots are not sold in the Shop', await ev(`(()=>{enterDecorate();decoTab='shop';themePick.shop='all';renderDecoGrid();const t=document.querySelector('#decoGrid').innerHTML;exitDecorate();return !GD_SEEDS.some(s=>t.includes('"'+gdPotKey(s)+'"'));})()`));
    // stickers
    check('4 garden stickers on the Room & Style page', await ev(`['sprout1','harvest10','garden6','gardenAll'].every(id=>(s=>s&&s.page==='room')(STICKERS.find(s=>s.id===id)))`));
    check('First Sprout: a seed planted', await ev(`(s=>stkDone(P(),s)&&!stkDone(Object.assign({},P(),{stats:Object.assign({},P().stats,{planted:0})}),s))(STICKERS.find(s=>s.id==='sprout1'))`));
    check('Green Thumb: 10 plants picked', await ev(`(s=>!stkDone(P(),s)&&stkDone(Object.assign({},P(),{stats:Object.assign({},P().stats,{harvests:10})}),s))(STICKERS.find(s=>s.id==='harvest10'))`));
    check('Garden Party: all 6 plots growing at once', await ev(`(s=>!stkDone(P(),s)&&stkDone(Object.assign({},P(),{garden:{plots:Array(6).fill({seed:'tulip',day:FP_TEST_DAY,step:0}),grown:[]}}),s))(STICKERS.find(s=>s.id==='garden6'))`));
    check('Master Gardener: every kind grown once', await ev(`(s=>!stkDone(P(),s)&&stkDone(Object.assign({},P(),{garden:{plots:[],grown:GD_SEEDS.map(x=>x.id)}}),s))(STICKERS.find(s=>s.id==='gardenAll'))`));
    // Back
    await ev(`show('garden')`); await sleep(150);
    check('Android Back goes from the Garden to the Backyard', await ev(`androidBack()&&cur==='room'&&roomNo===3`));
    // layouts
    const gdEls=`[...document.querySelectorAll('#gdBed .gd-plot,#gdSeeds .gd-seed,#gdWater,#gdHint')]`;
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[860,412,'phone landscape'],[1180,820,'tablet'],[820,1180,'tablet upright']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<1000});
      await ev(`show('garden')`); await sleep(250);
      check(name+': the plots, the seeds and the buttons fit on screen', await ev(`${gdEls}.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0;})`), await ev(`${gdEls}.filter(e=>{const r=e.getBoundingClientRect();return !(r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.top>=0);}).map(e=>(e.id||e.className)+':'+JSON.stringify(e.getBoundingClientRect())).join(' ')`));
      check(name+': seed packets are 48 px or more and plots are big', await ev(`[...document.querySelectorAll('#gdSeeds .gd-seed,#gdWater')].every(e=>{const r=e.getBoundingClientRect();return r.width>=47.5&&r.height>=47.5;})&&[...document.querySelectorAll('#gdBed .gd-plot')].every(e=>{const r=e.getBoundingClientRect();return r.width>=96&&r.height>=96;})`), await ev(`JSON.stringify([document.querySelector('#gdSeeds .gd-seed').getBoundingClientRect().width,document.querySelector('#gdBed .gd-plot').getBoundingClientRect().width,document.querySelector('#gdBed .gd-plot').getBoundingClientRect().height])`));
      await shot('G06-'+name.replace(/ /g,'-'));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    // backups
    const gdB=await ev(`JSON.stringify(DB)`);
    await ev(`show('room');(()=>{const d=JSON.parse(${JSON.stringify(gdB)});d.version=28;d.profiles.forEach(p=>{delete p.garden;delete p.stats.planted;delete p.stats.harvests;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.47 backup restores with an empty garden', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.garden.plots.every(x=>x===null)&&p.garden.grown.length===0&&p.stats.harvests===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(gdB)})`); await sleep(400);
    check('a v1.48 backup keeps the plants and what was grown', await ev(`DB.profiles.some(p=>p.garden.plots[3]&&p.garden.plots[3].seed==='star'&&p.garden.grown.includes('tulip'))`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(gdB)});d.profiles[0].garden={plots:[{seed:'tulip',day:'yesterday'},{seed:'nope',day:'2026-11-19',step:9},'x',{seed:4,day:'2026-11-19'}],grown:['tulip','tulip',5]};doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd garden data is made safe (an unknown seed just shows an empty plot)', await ev(`(g=>g.plots.length===6&&g.plots[0]===null&&g.plots[1].step===3&&g.plots[2]===null&&g.plots[3]===null&&g.grown.join()==='tulip'&&gdPlot(DB.profiles[0],1)===null)(DB.profiles[0].garden)`));
    await ev(`closeModal();stkPaused=false;delete window.FP_TEST_DAY;show('room')`);
    check('v1.48 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.48')`));
  }

  console.log('I Spy (v1.49)');
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;P().easy=false;Object.keys(P().night).forEach(k=>delete P().night[k]);window.FP_TEST_DAY='2026-11-19';goRoom(1);show('room')`); await sleep(300);
    check('save version 30 or later; every room starts I Spy on ⭐ with nothing spied', await ev(`DB_VERSION>=30&&DB.profiles.every(p=>p.spy&&p.spy.lvl===1&&p.spy.rooms.length===0&&p.spy.pay.n===0&&p.stats.spied===0&&p.stats.spyRounds===0)`));
    check('the 🔍 button sits on the room picture, right of 🌙, 48 px or more', await ev(`(()=>{const b=document.querySelector('#spyBtn'),n=document.querySelector('#nightBtn'),r=b.getBoundingClientRect(),q=n.getBoundingClientRect();return !b.classList.contains('hidden')&&r.width>=48&&r.height>=48&&r.left>=q.right&&Math.abs(r.top-q.top)<2&&b.getAttribute('aria-label')==='I Spy';})()`));
    // the Studio: 4 known things (2 spooky, 2 cute) and the pet bed
    await ev(`{const p=P();window.spyKeep=JSON.stringify(p.room4.items);p.room4.items=[{uid:'sp1',type:'ghost',x:150,y:560,placed:true},{uid:'sp2',type:'moon',x:330,y:560,placed:true},{uid:'sp3',type:'plant',x:720,y:560,placed:true},{uid:'sp4',type:'starRug',x:500,y:690,placed:true}];goRoom(4);}`); await sleep(250);
    const spyFind=`(()=>{const t=spyThings().find(SPY.clue.ok);const r=t.el.getBoundingClientRect();t.el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));return t.key;})()`;
    await ev(`document.querySelector('#spyBtn').click()`); await sleep(300);
    check('🔍 starts I Spy: the clue card takes the top bar\'s place, the room tabs and 📷 hide', await ev(`SPY.on&&!document.querySelector('#spyCard').classList.contains('hidden')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display==='none'&&getComputedStyle(document.querySelector('#roomTabs')).display==='none'&&getComputedStyle(document.querySelector('#roomSnapBtn')).display==='none'`));
    check('the Studio has 5 things to spy (4 decorations + the pet), with names', await ev(`(a=>a.length===5&&a.every(t=>t.name&&!/undefined/.test(t.name))&&a.some(t=>t.key==='hot:pet'))(spyThings())`), await ev(`spyThings().map(t=>t.key).join()`));
    check('⭐ clue: "Find the …!" with a picture of the thing, and 5 dots', await ev(`/^Find the .+!$/.test(document.querySelector('#spyText').textContent)&&!!document.querySelector('#spyPic svg')&&!document.querySelector('#spyPic').classList.contains('hidden')&&document.querySelectorAll('#spyDots b').length===5`));
    check('every thing draws a clue picture', await ev(`spyThings().every(t=>{const h=spyPic(t.el);return h.startsWith('<svg viewBox=')&&!/NaN|undefined/.test(h);})`));
    await shot('S01-ispy-card');
    // a wrong tap
    const c0=await ev(`P().coins`);
    const wrong=await ev(`(()=>{const ok=spyThings().filter(SPY.clue.ok).map(t=>t.el.getBoundingClientRect());const w=spyThings().find(t=>{if(SPY.clue.ok(t))return false;const r=t.el.getBoundingClientRect();return ok.every(o=>r.right+20<o.left||r.left-20>o.right||r.bottom+20<o.top||r.top-20>o.bottom);});if(!w)return '';const r=w.el.getBoundingClientRect();w.el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));return w.key;})()`);
    check('a wrong tap only says keep looking: nothing found, nothing lost, the same clue', !!wrong&&await ev(`SPY.found===0&&!!SPY.clue&&P().coins===${c0}&&P().stats.spied===0&&[...document.querySelectorAll('.float')].some(f=>f.textContent.includes('Keep looking'))`), wrong);
    await ev(`document.querySelector('#spyHint').click()`); await sleep(100);
    check('💡 rings the right thing', await ev(`(()=>{const g=document.querySelector('#spyRing ellipse'),t=spyThings().find(SPY.clue.ok);if(!g||!t)return false;const b=spyBox(t.el);return Math.abs(+g.getAttribute('cx')-b.cx)<2&&Math.abs(+g.getAttribute('cy')-b.cy)<2;})()`));
    await shot('S02-ispy-hint');
    await ev(`SPY.clue.ok=x=>x.key==='decor:ghost';document.querySelector('#roomSvg [data-hot=pet]').dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:5,clientY:5}))`); await sleep(150);
    check('while spying, tapping the pet doesn\'t open its menu', await ev(`document.querySelector('#modal').classList.contains('hidden')&&cur==='room'&&SPY.found===0`));
    await ev(`SPY.clue=null;SPY.used=[];spyNext()`);
    // a right tap with a real mouse click inside the thing
    const pt=await ev(`(()=>{const t=spyThings().find(SPY.clue.ok),r=t.el.getBoundingClientRect();for(const [a,b] of [[.5,.5],[.3,.3],[.7,.3],[.3,.7],[.7,.7],[.5,.15],[.5,.88]]){const x=r.left+r.width*a,y=r.top+r.height*b,e=document.elementFromPoint(x,y);if(e&&t.el.contains(e))return [x,y];}return null;})()`);
    await mouse('mousePressed',pt[0],pt[1]); await mouse('mouseReleased',pt[0],pt[1]); await sleep(100);
    check('a real tap on the thing finds it: a sparkle, a dot fills, 1 spied', await ev(`SPY.found===1&&P().stats.spied===1&&!!document.querySelector('#roomSvg .spy-spark')&&document.querySelectorAll('#spyDots b.on').length===1&&!document.querySelector('#spyRing')`));
    await sleep(800);
    check('…then the next clue comes, for a different thing', await ev(`!!SPY.clue&&SPY.used.length>=1&&!SPY.used.includes(SPY.clue.key)`));
    for(let i=0;i<3;i++){await ev(spyFind);await sleep(850);}
    check('no coins before the round is done', await ev(`P().coins===${c0}&&SPY.found===4`));
    await ev(spyFind); await sleep(900);
    check('5 finds: a cheer box, +2 coins, the Studio counted', await ev(`document.querySelector('#modalTitle').textContent.includes('Super spy')&&P().coins===${c0}+2&&P().stats.spyRounds===1&&P().stats.spied===5&&P().spy.rooms.join()==='4'&&P().spy.pay.n===2`));
    await shot('S03-ispy-done');
    await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>b.textContent.includes('Again')).click()`); await sleep(300);
    check('🔁 Again: a new round of 5', await ev(`SPY.on&&SPY.found===0&&!!SPY.clue&&document.querySelectorAll('#spyDots b.on').length===0`));
    // the daily limit
    await ev(`P().spy.pay={day:'2026-11-19',n:10}`); const c1=await ev(`P().coins`);
    for(let i=0;i<5;i++){await ev(spyFind);await sleep(850);}
    check('after 10 coins today a round still cheers, with no coins and a gentle note', await ev(`P().coins===${c1}&&document.querySelector('#modalBody').textContent.includes('full for today')&&P().stats.spyRounds===2`));
    check('Back on the cheer box ends I Spy', await ev(`androidBack()&&!SPY.on&&cur==='room'&&document.querySelector('#modal').classList.contains('hidden')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display!=='none'`));
    await ev(`P().spy.pay={day:'2026-11-18',n:10}`); await ev(`document.querySelector('#spyBtn').click()`); await sleep(300); const c2=await ev(`P().coins`);
    for(let i=0;i<5;i++){await ev(spyFind);await sleep(850);}
    check('a new day pays again', await ev(`P().coins===${c2}+2&&P().spy.pay.day==='2026-11-19'&&P().spy.pay.n===2`));
    await ev(`[...document.querySelectorAll('#modalBtns .btn')].find(b=>b.textContent.includes('Again')).click()`); await sleep(300);
    // levels
    await ev(`document.querySelector('#spyLvl').click()`); await sleep(100);
    check('⭐⭐: the name only, no picture (remembered)', await ev(`P().spy.lvl===2&&document.querySelector('#spyLvl').textContent==='⭐⭐'&&document.querySelector('#spyPic').classList.contains('hidden')&&/^Find the .+!$/.test(document.querySelector('#spyText').textContent)`));
    await ev(`document.querySelector('#spyLvl').click()`); await sleep(100);
    check('⭐⭐⭐: a hint like "Find something 🦇 spooky!"', await ev(`P().spy.lvl===3&&!!SPY.clue.theme&&/^Find something .+!$/.test(document.querySelector('#spyText').textContent)&&document.querySelector('#spyText').textContent.includes(SPY_THEME_WORDS[SPY.clue.theme])`));
    const other=await ev(`(()=>{const t=spyThings().find(x=>SPY.clue.ok(x)&&x.key!==SPY.clue.key);if(!t)return '';const r=t.el.getBoundingClientRect();t.el.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));return t.key;})()`);
    check('a hint is met by any thing with that theme', !!other&&await ev(`SPY.found===1`), other);
    await sleep(850);
    check('every theme chip but Dreams has hint words', await ev(`Object.keys(THEMES).filter(t=>t!=='all'&&t!=='dream').every(t=>SPY_THEME_WORDS[t])`));
    await ev(`document.querySelector('#spyLvl').click()`); await sleep(100);
    check('the level button goes round to ⭐ again', await ev(`P().spy.lvl===1`));
    await ev(`P().spy.lvl=3;P().easy=true;applyEasy();spyNext()`); await sleep(100);
    check('Easy mode: always the picture clue, no level button', await ev(`!!document.querySelector('#spyPic svg')&&document.querySelector('#spyLvl').classList.contains('hidden')&&/^Find the/.test(document.querySelector('#spyText').textContent)`));
    await shot('S04-ispy-easy');
    await ev(`P().easy=false;applyEasy();spyNext()`);
    // night: the flashlight
    await ev(`document.querySelector('#nightBtn').click()`); await sleep(200);
    check('🌙 while spying: the room goes dark with a 🔦 light, and I Spy goes on', await ev(`SPY.on&&!!SPY.clue&&!!document.querySelector('#spyDark #spyLight')&&!!document.querySelector('#roomSvg .night')`));
    const lp=await ev(`(()=>{const r=roomSvg.getBoundingClientRect();return [r.left+r.width*0.8,r.top+r.height*0.75];})()`);
    await mouse('mouseMoved',lp[0],lp[1]); await sleep(60);
    check('the light follows the finger (or mouse)', await ev(`(l=>{const q=toSvg({clientX:${lp[0]},clientY:${lp[1]}});return Math.abs(+l.getAttribute('cx')-q.x)<2&&Math.abs(+l.getAttribute('cy')-q.y)<2;})(document.querySelector('#spyLight'))`), await ev(`[document.querySelector('#spyLight').getAttribute('cx'),document.querySelector('#spyLight').getAttribute('cy')]`));
    check('spying still works in the dark', await ev(`spyThings().length===5`));
    await shot('S05-ispy-flashlight');
    await ev(`document.querySelector('#spyX').click()`); await sleep(200);
    check('✖ ends I Spy: the top bar is back and the flashlight is gone (night stays on)', await ev(`!SPY.on&&document.querySelector('#spyCard').classList.contains('hidden')&&!document.querySelector('#spyDark')&&!!document.querySelector('#roomSvg .night')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display!=='none'`));
    await ev(`document.querySelector('#nightBtn').click()`); await sleep(150);
    // too few things
    await ev(`P().room4.items=[{uid:'sp1',type:'ghost',x:150,y:560,placed:true}];renderRoom();document.querySelector('#spyBtn').click()`); await sleep(250);
    check('a room with fewer than 3 things: Fuzzy asks for more, I Spy doesn\'t start', await ev(`!SPY.on&&document.querySelector('#bubble').textContent.includes('few more things')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display!=='none'`));
    await ev(`P().room4.items=JSON.parse(window.spyKeep);save();goRoom(1)`); await sleep(250);
    // the other rooms
    const counts=await ev(`[1,2,3].map(n=>{goRoom(n);SPY.on=true;document.body.classList.add('spying');const k=spyThings().map(t=>t.key);SPY.on=false;document.body.classList.remove('spying');return k;})`);
    check('her Room, the Loft and the Backyard each have 3+ things to spy, furniture too', counts.every(k=>k.length>=3)&&counts[0].includes('hot:closet')&&counts[1].includes('hot:music')&&counts[2].includes('hot:garden'), counts);
    await ev(`goRoom(1);renderRoom();document.querySelector('#spyBtn').click()`); await sleep(250);
    check('Back while spying ends I Spy and stays in the room', await ev(`SPY.on&&androidBack()&&!SPY.on&&cur==='room'&&roomNo===1`));
    await ev(`document.querySelector('#spyBtn').click()`); await sleep(250); await ev(`show('closet')`); await sleep(150);
    check('leaving the room ends I Spy', await ev(`!SPY.on&&!document.body.classList.contains('spying')`));
    await ev(`show('room');enterDecorate()`); await sleep(150);
    check('🔍 hides while decorating', await ev(`document.querySelector('#spyBtn').classList.contains('hidden')`));
    await ev(`exitDecorate()`); await sleep(150);
    // stickers
    check('3 I Spy stickers on the Room & Style page', await ev(`['spy1','spy100','spyAll'].every(id=>(s=>s&&s.page==='room')(STICKERS.find(s=>s.id===id)))`));
    check('Sharp Eyes is done after a round; Spy Everywhere needs all 4 rooms', await ev(`(s=>stkDone(P(),s))(STICKERS.find(s=>s.id==='spy1'))&&(s=>!stkDone(P(),s)&&stkDone(Object.assign({},P(),{spy:{lvl:1,rooms:[1,2,3,4],pay:{day:'',n:0}}}),s))(STICKERS.find(s=>s.id==='spyAll'))`));
    // layouts
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[860,412,'phone landscape'],[1180,820,'tablet'],[820,1180,'tablet upright']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<1000});
      await ev(`spyEnd();goRoom(1);show('room')`); await sleep(250);
      check(name+': the 🔍 button fits', await ev(`(r=>r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&r.width>=48)(document.querySelector('#spyBtn').getBoundingClientRect())`));
      await ev(`document.querySelector('#spyBtn').click()`); await sleep(400);
      const els=`[...document.querySelectorAll('#spyCard .spy-b:not(.hidden),#spyText')]`;
      check(name+': the clue card and its 48 px buttons fit on screen', await ev(`SPY.on&&${els}.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1&&(e.id==='spyText'||(r.width>=48&&r.height>=48));})`), await ev(`${els}.map(e=>e.id+':'+JSON.stringify(e.getBoundingClientRect())).join(' ')`));
      await shot('S06-'+name.replace(/ /g,'-'));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`spyEnd();show('room')`);
    // backups
    const spB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(spB)});d.version=29;d.profiles.forEach(p=>{delete p.spy;delete p.stats.spied;delete p.stats.spyRounds;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.48 backup restores with nothing spied yet', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.spy.lvl===1&&p.spy.rooms.length===0&&p.stats.spied===0&&p.stats.spyRounds===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(spB)})`); await sleep(400);
    check('a v1.49 backup keeps the rounds and rooms', await ev(`DB.profiles.some(p=>p.stats.spyRounds===3&&p.spy.rooms.includes(4))`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(spB)});d.profiles[0].spy={lvl:9,rooms:[4,4,'x',7,2],pay:'no'};d.profiles[0].stats.spied=-3;doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd I Spy data is made safe', await ev(`(s=>s.lvl===1&&s.rooms.join()==='4,2'&&s.pay.n===0&&s.pay.day===''&&DB.profiles[0].stats.spied===0)(DB.profiles[0].spy)`));
    await ev(`closeModal();stkPaused=false;delete window.FP_TEST_DAY;show('room')`);
    check('v1.49 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.49')`));
  }

  console.log('New things to spend coins on (v1.50)');
  {
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;{const p=P();p.easy=false;applyEasy();Object.keys(p.night).forEach(k=>delete p.night[k]);p.coins=1000;}goRoom(1);show('room')`); await sleep(300);
    check('save version 31 or later; every room has the cushion and the Classic backdrop', await ev(`DB_VERSION>=31&&DB.version===DB_VERSION&&DB.profiles.every(p=>p.pet.home===''&&p.stage.backdrop==='classic')`));
    check('save version 31 adds the home and backdrop to older saves', await ev(`(()=>{const d={profiles:[{name:'Old',pet:{kind:'bat'},stage:{level:'easy'}}]};MIGRATIONS[31](d);return d.profiles[0].pet.home===''&&d.profiles[0].stage.backdrop==='classic';})()`));
    // 🏠 pet homes
    await ev(`{const p=P();p.pet.kind='bat';if(!('bat' in p.pet.hearts))p.pet.hearts.bat=0;renderRoom();}`); await sleep(150);
    check('8 pet homes to buy, 12-30 coins, with different ids', await ev(`(e=>e.length===8&&e.every(([k,H])=>H.price>=12&&H.price<=30&&H.name&&H.icon))(Object.entries(PET_HOMES))`));
    check('before buying one, the pet sits on the cushion bed', await ev(`petHomeId(P())===''&&!!document.querySelector('#petG [data-ph=cushion]')`));
    await ev(`petMenu()`); await sleep(150);
    check('the pet menu has a 🛖 Home button', await ev(`!!document.querySelector('#modalBody [data-pa=home]')`));
    await ev(`document.querySelector('#modalBody [data-pa=home]').click()`); await sleep(150);
    check('🛖 Home shows the cushion (picked) and the 8 homes with prices', await ev(`document.querySelectorAll('#modalBody [data-home]').length===9&&document.querySelector('#modalBody [data-home=""]').classList.contains('on')&&document.querySelectorAll('#modalBody [data-home] .tp').length===8`));
    await shot('CS1-pet-homes');
    const homeBad=[];
    for(const id of await ev(`Object.keys(PET_HOMES)`)){
      const before=await ev(`P().coins`);
      await ev(`document.querySelector('#modalBody [data-home=${id}]').click()`); await sleep(80);
      await ev(`${mb('Yes, get it!')}.click()`); await sleep(120);
      const ok=await ev(`(()=>{const p=P();return p.pet.home==='${id}'&&p.owned.includes('pethome:${id}')&&p.coins===${before}-PET_HOMES['${id}'].price&&!!document.querySelector('#petG [data-ph=${id}]')&&!!document.querySelector('#modalBody [data-home=${id}].on');})()`);
      // a home stays in the pet's spot (the screenshots show it stays clear of the buddy)
      const fit=await ev(`(b=>b.x>=-66&&b.x+b.width<=66&&b.y>=-140&&b.y+b.height<=8.5)(document.querySelector('#petG [data-ph=${id}]').getBBox())`);
      if(!ok||!fit) homeBad.push(id+(ok?'':' buy')+(fit?'':' size '+JSON.stringify(await ev(`(b=>[b.x,b.y,b.width,b.height].map(Math.round))(document.querySelector('#petG [data-ph=${id}]').getBBox())`))));
    }
    check('each home can be bought and is drawn under the pet; each fits the pet spot', homeBad.length===0, homeBad);
    await ev(`closeModal()`); await sleep(100); await shot('CS2-room-castle');
    await ev(`petHomes();document.querySelector('#modalBody [data-home=batTent]').click()`); await sleep(120);
    check('an owned home is picked again with no question and no coins', await ev(`P().pet.home==='batTent'&&!!document.querySelector('#modalBody [data-home=batTent].on')`));
    await ev(`document.querySelector('#modalBody [data-home=""]').click()`); await sleep(100);
    check('the cushion is free and can be picked back', await ev(`P().pet.home===''&&!!document.querySelector('#petG [data-ph=cushion]')`));
    await ev(`P().pet.home='cottage';closeModal();renderRoom()`);
    check('the home shows in every room', await ev(`[2,3,4,1].every(n=>{goRoom(n);return !!document.querySelector('#petG [data-ph=cottage]');})`));
    check('a home she does not own (an odd save) draws the cushion', await ev(`(()=>{const p=P();p.pet.home='castle';const o=p.owned;p.owned=o.filter(k=>k!=='pethome:castle');const r=petHomeArt(p).includes('data-ph="cushion"');p.owned=o;p.pet.home='cottage';return r;})()`));
    // 🎨 Stage backdrops
    await ev(`show('stage')`); await sleep(250);
    check('the Stage song list has a 🎨 Backdrop row: Classic (picked) + 7 to buy, 10-20 coins', await ev(`(b=>b.length===8&&document.querySelector('#stgBds [data-bd=classic]').classList.contains('on')&&document.querySelectorAll('#stgBds .tp').length===7&&Object.values(BACKDROPS).every(B=>B.price===0||(B.price>=10&&B.price<=20)))([...document.querySelectorAll('#stgBds [data-bd]')])`));
    check('each backdrop button has a picture and is 48 px or more', await ev(`[...document.querySelectorAll('#stgBds [data-bd]')].every(b=>{const r=b.getBoundingClientRect(),i=b.querySelector('img');return r.width>=48&&r.height>=48&&i&&/^data:image\\/png/.test(i.src);})`));
    await shot('CS3-stage-backdrops');
    const bdBad=[];
    for(const id of await ev(`Object.keys(BACKDROPS).filter(k=>BACKDROPS[k].price)`)){
      const before=await ev(`P().coins`);
      await ev(`document.querySelector('#stgBds [data-bd=${id}]').click()`); await sleep(80);
      await ev(`${mb('Yes, get it!')}.click()`); await sleep(120);
      const ok=await ev(`P().stage.backdrop==='${id}'&&P().owned.includes('backdrop:${id}')&&P().coins===${before}-BACKDROPS['${id}'].price&&document.querySelector('#stgBds [data-bd=${id}]').classList.contains('on')&&!document.querySelector('#stgBds [data-bd=${id}] .tp')`);
      await ev(`stStart('starlight')`); await sleep(500);
      const drawn=await ev(`BD.key.startsWith('${id}|')&&(()=>{const c=document.querySelector('#stgCv'),x=c.getContext('2d').getImageData(4,Math.round(c.height/2),1,1).data;return x[3]===255;})()`);
      await shot('CS4-backdrop-'+id);
      await ev(`stgPickView()`); await sleep(100);
      if(!ok||!drawn) bdBad.push(id+(ok?'':' buy')+(drawn?'':' draw'));
    }
    check('each backdrop can be bought, picked, and is drawn behind a song', bdBad.length===0, bdBad);
    await ev(`stStart('starlight')`); await sleep(300);
    const cv1=await ev(`(window.bdCv=BD.cv,1)`); await sleep(400);
    check('the backdrop is drawn once, not every frame', await ev(`BD.cv===window.bdCv&&STG.state==='play'`));
    await ev(`stgPickView();document.querySelector('#stgBds [data-bd=classic]').click()`); await sleep(100);
    check('Classic is free and can be picked back', await ev(`P().stage.backdrop==='classic'&&stgBdId(P())==='classic'`));
    check('a backdrop she does not own (an odd save) plays as Classic', await ev(`(()=>{const p=P();p.stage.backdrop='neon';const o=p.owned;p.owned=o.filter(k=>k!=='backdrop:neon');const r=stgBdId(p)==='classic';p.owned=o;p.stage.backdrop='galaxy';return r;})()`));
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[820,1180,'tablet upright']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`stgPickView()`); await sleep(200);
      check(name+': the backdrop buttons fit across the screen', await ev(`[...document.querySelectorAll('#stgBds [data-bd]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.width>=48&&r.height>=48;})`));
      await ev(`document.querySelector('#stgBds').scrollIntoView()`); await sleep(100); await shot('CS5-'+name.replace(/ /g,'-'));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    // 🏛️ museum pieces
    await ev(`show('room');goRoom(4)`); await sleep(200);
    check('10 museum pieces, 6-35 coins, all with the 🏛️ Museum chip and none a prize', await ev(`SP_MUSEUM.length===10&&SP_MUSEUM.every(k=>DECOR[k]&&DECOR[k].price>=6&&DECOR[k].price<=35&&!DECOR[k].award&&themesOf('decor:'+k,DECOR[k]).includes('museum'))&&THEMES.museum.icon==='🏛️'`));
    check('🔍 I Spy has words for the Museum chip', await ev(`SPY_THEME_WORDS.museum==='for a museum'`));
    await ev(`enterDecorate();decoTab='shop';renderDecoGrid()`); await sleep(150);
    check('the Shop shows a 🏛️ Museum chip', await ev(`!!document.querySelector('#decoPanel [data-theme=museum]')`));
    await ev(`document.querySelector('#decoPanel [data-theme=museum]').click()`); await sleep(150);
    check('…which lists the 10 museum pieces', await ev(`SP_MUSEUM.every(k=>!!document.querySelector('#decoGrid [data-buy='+k+']'))&&document.querySelectorAll('#decoGrid [data-buy]').length===10`));
    await shot('CS6-shop-museum');
    await ev(`exitDecorate(true)`);
    // a pedestal carries what sits on it, drawn in front of it
    await ev(`{const p=P();window.muKeep=JSON.stringify(p.room4.items);p.room4.items=[{uid:'mu2',type:'plant',x:300,y:500,placed:true},{uid:'mu1',type:'pedestal',x:300,y:600,placed:true},{uid:'mu3',type:'velvetRope',x:620,y:640,placed:true},{uid:'mu4',type:'dinoBones',x:760,y:560,placed:true},{uid:'mu5',type:'wallCase',x:520,y:330,placed:true},{uid:'mu6',type:'spotlight',x:150,y:300,placed:true},{uid:'mu7',type:'goldFrame',x:860,y:300,placed:true},{uid:'mu8',type:'museumPlaque',x:520,y:400,placed:true},{uid:'mu9',type:'tallPedestal',x:120,y:640,placed:true},{uid:'mu10',type:'museumCounter',x:460,y:690,placed:true},{uid:'mu11',type:'museumBench',x:900,y:690,placed:true}];renderRoom();}`); await sleep(150);
    check('a thing dropped near a pedestal\'s top sits on it', await ev(`(()=>{const R=P().room4,t=R.items.find(i=>i.uid==='mu2');return snapToShelf(t)&&t.y===600-DECOR.pedestal.shelf.top;})()`));
    await ev(`renderRoom()`); await sleep(100);
    check('…and is drawn in front of the pedestal (its own y is higher up)', await ev(`(d=>d.indexOf('mu2')>d.indexOf('mu1')&&d.indexOf('mu1')>=0)([...document.querySelectorAll('#roomSvg .deco')].map(g=>g.dataset.uid))`));
    check('moving the pedestal takes it along', await ev(`onShelf(P().room4.items.find(i=>i.uid==='mu1')).map(i=>i.uid).join()==='mu2'`));
    check('a pedestal never sits on another shelf', await ev(`(()=>{const R=P().room4,t=R.items.find(i=>i.uid==='mu9'),y=t.y;t.x=520;t.y=330-44+5;const r=snapToShelf(t);t.x=120;t.y=y;return r===false;})()`));
    check('the spotlight glows at night', await ev(`!!NIGHT_GLOW.spotlight`));
    await shot('CS7-museum');
    // stickers
    check('3 new stickers: Home Sweet Home, Set Designer, Museum Maker', await ev(`[['petHome','room'],['backdrop','stage'],['museum3','room']].every(([id,pg])=>(s=>s&&s.page===pg)(STICKERS.find(s=>s.id===id)))`));
    check('…all done now (a home, a backdrop, 3+ museum pieces placed)', await ev(`['petHome','backdrop','museum3'].every(id=>stkDone(P(),STICKERS.find(s=>s.id===id)))`));
    // backups
    const spendB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(spendB)});d.version=30;d.profiles.forEach(p=>{delete p.pet.home;delete p.stage.backdrop;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.49 backup restores with the cushion and the Classic backdrop', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.pet.home===''&&p.stage.backdrop==='classic')`));
    await ev(`closeModal();doRestore(${JSON.stringify(spendB)})`); await sleep(400);
    check('a v1.50 backup keeps the home, the backdrop and what was bought', await ev(`DB.profiles.some(p=>p.pet.home==='cottage'&&p.stage.backdrop==='galaxy'&&p.owned.includes('pethome:castle')&&p.owned.includes('backdrop:neon'))`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(spendB)});d.profiles[0].pet.home=5;d.profiles[0].stage.backdrop={};doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd home and backdrop data is made safe', await ev(`DB.profiles[0].pet.home===''&&DB.profiles[0].stage.backdrop==='classic'`));
    await ev(`closeModal();doRestore(${JSON.stringify(spendB)})`); await sleep(400);
    await ev(`closeModal();{const p=P();p.room4.items=JSON.parse(window.muKeep);}stkPaused=false;goRoom(1);show('room')`);
    check('v1.50 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.50')`));
  }

  console.log('Runway (v1.51)');
  {
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;window.RW_TEST_FAST=true;{const p=P();p.easy=false;applyEasy();p.coins=500;window.rwOwned=JSON.stringify(p.owned);window.rwLook=JSON.stringify(p.look);}goRoom(1);show('room')`); await sleep(300);
    check('save version 32; every room starts the Runway with nothing walked', await ev(`DB_VERSION>=32&&DB.profiles.every(p=>p.runway&&p.runway.cards.length===0&&p.runway.pay.n===0&&p.stats.walks===0&&p.stats.wows===0)`));
    check('save version 32 adds the Runway to older saves', await ev(`(()=>{const d={profiles:[{name:'Old'}]};MIGRATIONS[32](d);return d.profiles[0].runway.cards.length===0&&d.profiles[0].runway.pay.n===0;})()`));
    check('14 theme cards with different ids, 3 judges each (visitor friends), themes that exist', await ev(`RW_CARDS.length===14&&new Set(RW_CARDS.map(c=>c.id)).size===14&&RW_CARDS.every(c=>c.judges.length===3&&new Set(c.judges).size===3&&c.judges.every(j=>VISIT_FRIENDS[j])&&c.th.every(t=>THEMES[t])&&c.icon&&c.name&&c.say)`));
    const thin=await ev(`RW_CARDS.filter(c=>c.th.length&&RW_CATS.filter(k=>CLOSET[k].items.some(it=>rwFits(c,k,it))).length<3).map(c=>c.id)`);
    check('every themed card has matching clothes in 3 or more closet tabs', thin.length===0, thin);
    const weak=await ev(`RW_CARDS.filter(c=>Array.from({length:25}).some(()=>rwLevel(c,rwSurprise(c,P().look))<3)).map(c=>c.id)`);
    check('🎲 Theme surprise always gives 3+ matching pieces (🤩), for every card', weak.length===0, weak);
    // A picture made from an SVG must be strict XML: a repeated attribute (st() already has stroke-linejoin) shows a broken image
    // on the Runway, in the Dance Maker and in 📷 snapshots, though the same drawing looks fine inside the page (v1.51 fix).
    const xmlBad=await ev(`(async()=>{const bad=[],base=newProfile('x').look,X='xmlns="http://www.w3.org/2000/svg"';
      const xml=(s,t)=>{if(new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'))bad.push(t);};
      const looks=[];Object.keys(BUDDIES).forEach(k=>looks.push(['kind:'+k,{kind:k}]));Object.keys(FACES).forEach(k=>looks.push(['face:'+k,{face:k}]));
      Object.keys(FUR).forEach(k=>looks.push(['fur:'+k,{fur:k}]));Object.keys(HAIR_COLORS).forEach(k=>looks.push(['hc:'+k,{hairColor:k}]));
      Object.keys(CLOSET).forEach(c=>CLOSET[c].items.forEach(it=>looks.push([c+':'+it.id,{[c]:it.id}])));
      looks.forEach(([t,L])=>xml(mascotSVG(Object.assign({},base,L),null,'width="200" height="270"'),t));
      Object.keys(DECOR).forEach(k=>xml('<svg '+X+'>'+DECOR[k].d({})+'</svg>','decor:'+k));
      xml('<svg '+X+'>'+furniture()+loftFurniture()+yardFurniture()+'</svg>','furniture');
      for(const k of ['dino','fox','bunny']){RW.imgKey='';const src=rwArt(Object.assign({},base,{kind:k}));
        if(!await new Promise(r=>{const i=new Image();i.onload=()=>r(true);i.onerror=()=>r(false);i.src=src;}))bad.push('image:'+k);}
      RW.imgKey='';return bad;})()`);
    check('every buddy, face, fur, hair color, closet item, decoration and room piece is strict XML (so its picture never breaks)', xmlBad.length===0, xmlBad);
    check('cheer levels: nothing matching = 💖 (level 0), Anything Goes = 🤩 always', await ev(`(()=>{const L=Object.assign({},P().look);RW_CATS.forEach(k=>L[k]='none');return rwLevel(rwCardOf('farm'),L)===0&&rwLevel(rwCardOf('any'),L)===3&&RW_CHEERS.length===4;})()`));
    // the way in
    await ev(`show('closet')`); await sleep(200);
    check('the Closet has a 👠 Runway button, 48 px or more', await ev(`(r=>r.width>=48&&r.height>=48)(document.querySelector('#runwayBtn').getBoundingClientRect())`));
    await ev(`document.querySelector('#runwayBtn').click()`); await sleep(200);
    check('…which opens 3 theme cards', await ev(`cur==='runway'&&RW.view==='cards'&&document.querySelectorAll('#rwCardList [data-card]').length===3`));
    await shot('RW1-cards');
    const first=await ev(`[...document.querySelectorAll('#rwCardList [data-card]')].map(b=>b.dataset.card).join()`);
    await ev(`document.querySelector('#rwShuffle').click()`); await sleep(100);
    check('🔀 shows 3 other cards', await ev(`[...document.querySelectorAll('#rwCardList [data-card]')].map(b=>b.dataset.card).join()`)!==first);
    // dress
    await ev(`RW.deck=RW_CARDS.map(c=>c.id).sort((a,b)=>(b==='farm')-(a==='farm'));RW.at=0;rwCards();document.querySelector('#rwCardList [data-card=farm]').click()`); await sleep(200);
    check('a card opens the dressing room on her own outfit, with 7 tabs (no Buddy, Fur or Face)', await ev(`RW.view==='dress'&&RW.card.id==='farm'&&RW_CATS.every(k=>RW.look[k]===P().look[k])&&document.querySelectorAll('#rwTabs [data-rcat]').length===7&&document.querySelector('#rwCardChip').textContent.includes('Farm Fair')`));
    check('matching clothes come first, marked ✨', await ev(`(t=>t.length>1&&t.findIndex(x=>!x.classList.contains('rw-fit')&&x.dataset.id!=='none')>t.findLastIndex(x=>x.classList.contains('rw-fit')))([...document.querySelectorAll('#rwGrid .tile')])`));
    const bor=await ev(`(t=>t&&t.dataset.id)(document.querySelector('#rwGrid .tile.rw-fit:has(.rw-borrow)'))`);
    check('clothes she does not own show 👜 (borrow) instead of a price', !!bor&&await ev(`!document.querySelector('#rwGrid .tile .tp:not(.rw-borrow)')`));
    await ev(`document.querySelector('#rwGrid [data-id="${bor}"]').click()`); await sleep(120);
    check('borrowing puts it on for the show only: her outfit, coins and things are unchanged', await ev(`RW.look[RW.cat]==='${bor}'&&JSON.stringify(P().look)===window.rwLook&&JSON.stringify(P().owned)===window.rwOwned&&P().coins===500`));
    check('…and the bag says what is borrowed', await ev(`document.querySelector('#rwBag').textContent.includes('borrowed')`));
    await ev(`document.querySelector('#rwSurprise').click()`); await sleep(150);
    check('🎲 Theme surprise lights all 3 sparkles', await ev(`rwMatches(RW.card,RW.look)>=3&&document.querySelectorAll('#rwSpark i.on').length===3`));
    await shot('RW2-dress');
    // walk
    await ev(`window.RW_TEST_FAST=false;document.querySelector('#rwWalk').click()`); await sleep(1500);
    check('🚶 Walk shows the catwalk, the buddy picture and 3 judges', await ev(`RW.view==='walk'&&RW.walking&&document.querySelector('#rwWalker.go')&&document.querySelector('#rwBuddyImg').src.startsWith('data:image/svg')&&document.querySelectorAll('#rwJudges .rw-judge svg').length===3`));
    await shot('RW3-walk');
    check('the room music rests during the walk', await ev(`musicTimer===null`));
    await ev(`rwBackKey()`); await sleep(100);
    check('Back during the walk stops it (no coins) and goes back to dressing', await ev(`!RW.walking&&RW.view==='dress'&&P().coins===500&&P().stats.walks===0`));
    await ev(`document.querySelector('#rwWalk').click()`); await sleep(4700);
    check('after the walk, the judges hold up 🤩 cheer cards', await ev(`[...document.querySelectorAll('#rwJudges .rw-judge')].every(j=>j.classList.contains('show')&&j.querySelector('.rw-cheer').textContent==='🤩')`));
    await shot('RW4-cheers'); await sleep(1800);
    check('then a cheer box: +3 coins, the walk and card counted, a 🤩 on a themed card', await ev(`/What a show/.test(document.querySelector('#modalTitle').textContent)&&P().coins===503&&P().stats.walks===1&&P().stats.wows===1&&P().runway.cards.join()==='farm'&&P().runway.pay.n===3`));
    check('…with 🔁 Another card and ⬅ 👗 Closet; ✨ Wear it home only when something she owns would change (v1.85)', await ev(`!!(${mb('Another card')}&&${mb('Closet')})&&!!${mb('Wear it home')}===RW_CATS.some(k=>RW.look[k]!==P().look[k]&&rwOwns(P(),k,RW.look[k]))`));
    check('…and her things are unchanged (nothing borrowed was kept)', await ev(`JSON.stringify(P().owned)===window.rwOwned&&JSON.stringify(P().look)===window.rwLook`));
    await shot('RW5-done');
    await ev(`${mb('Another card')}.click()`); await sleep(150);
    check('🔁 Another card goes back to the cards', await ev(`RW.view==='cards'&&document.querySelectorAll('#rwCardList [data-card]').length===3`));
    // the daily limit (fast walks from here)
    await ev(`window.RW_TEST_FAST=true;P().runway.pay.n=12;RW.card=rwCardOf('any');RW.look=Object.assign({},P().look);RW.view='dress';renderRunway();document.querySelector('#rwWalk').click()`); await sleep(400);
    check('Anything Goes gets 🤩 too, pays up to 15 a day, and is not a themed 🤩', await ev(`P().coins===506&&P().runway.pay.n===15&&P().stats.wows===1&&P().stats.walks===2&&P().runway.cards.includes('any')`));
    await ev(`closeModal();RW.view='dress';renderRunway();document.querySelector('#rwWalk').click()`); await sleep(400);
    check('after 15 coins a day it still plays, with a gentle note and no coins', await ev(`P().coins===506&&P().stats.walks===3&&document.querySelector('#modalBody').textContent.includes('full for today')`));
    await ev(`closeModal();P().runway.pay.day='old';RW.view='dress';renderRunway();rwWalk()`); await sleep(400);
    check('a new day pays again', await ev(`P().coins===509&&P().runway.pay.n===3`));
    // 👗 Wear it home: owned pieces only
    await ev(`closeModal()`);
    check('👗 Wear it home puts on the pieces she owns; borrowed ones go back (and are not owned)', await ev(`(()=>{const p=P(),own=CLOSET.top.items.find(i=>i.id!=='none'&&isOwned(p,'top',i)&&i.id!==p.look.top),not=CLOSET.legs.items.find(i=>!isOwned(p,'legs',i));
      RW.card=rwCardOf('any');RW.look=Object.assign({},p.look,{top:own.id,legs:not.id});const legs=p.look.legs;rwWearHome();
      return p.look.top===own.id&&p.look.legs===legs&&!p.owned.includes('legs:'+not.id)&&cur==='closet';})()`));
    await ev(`P().look=JSON.parse(window.rwLook);save()`);
    // Back
    await ev(`rwOpen();document.querySelector('#rwCardList [data-card]').click()`); await sleep(150);
    await ev(`androidBack()`); await sleep(100);
    check('Back: dressing room → cards', await ev(`cur==='runway'&&RW.view==='cards'`));
    await ev(`androidBack()`); await sleep(100);
    check('Back: cards → Closet', await ev(`cur==='closet'`));
    await ev(`rwOpen();document.querySelector('#rwCardList [data-card]').click();window.RW_TEST_FAST=false;rwWalk();show('room')`); await sleep(100);
    check('leaving the screen during a walk stops it', await ev(`!RW.walking&&RW.timers.length===0`));
    await ev(`window.RW_TEST_FAST=true`);
    // Easy mode and small screens
    await ev(`{const p=P();p.easy=true;}rwOpen()`); await sleep(150);
    await shot('RW6-easy-cards');
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[820,1180,'tablet upright'],[860,412,'phone sideways']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`RW.view='cards';renderRunway()`); await sleep(150);
      check(name+': the 3 cards and 🔀 fit on the screen', await ev(`[...document.querySelectorAll('#rwCardList [data-card]'),document.querySelector('#rwShuffle')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})&&document.documentElement.scrollWidth<=innerWidth+1`));
      await shot('RW7-'+name.replace(/ /g,'-')+'-cards');
      await ev(`document.querySelector('#rwCardList [data-card]').click()`); await sleep(150);
      check(name+': 🚶 Walk and 🎲 are on screen in the dressing room', await ev(`['#rwWalk','#rwSurprise'].every(s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&r.height>=40;})`));
      await shot('RW7-'+name.replace(/ /g,'-')+'-dress');
      await ev(`window.RW_TEST_FAST=false;rwWalk()`); await sleep(1700);
      check(name+': the judges fit on the catwalk screen', await ev(`[...document.querySelectorAll('#rwJudges .rw-judge')].every(j=>{const r=j.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&r.height>40;})`));
      await shot('RW7-'+name.replace(/ /g,'-')+'-walk');
      await ev(`rwStop();window.RW_TEST_FAST=true;closeModal()`);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`P().easy=false;applyEasy();show('room')`);
    // stickers
    check('3 new stickers on the 🪞 Room & Style page: First Walk, Theme Hopper, Crowd Favorite', await ev(`['walk1','walk8','wow3'].every(id=>(s=>s&&s.page==='room')(STICKERS.find(s=>s.id===id)))`));
    check('…First Walk is done; Theme Hopper needs 8 cards, Crowd Favorite 3 🤩', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='walk1'))&&!stkDone(P(),STICKERS.find(s=>s.id==='walk8'))&&(P().runway.cards=RW_CARDS.slice(0,8).map(c=>c.id),P().stats.wows=3,stkDone(P(),STICKERS.find(s=>s.id==='walk8'))&&stkDone(P(),STICKERS.find(s=>s.id==='wow3')))`));
    // backups
    const rwB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(rwB)});d.version=31;d.profiles.forEach(p=>{delete p.runway;delete p.stats.walks;delete p.stats.wows;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.50 backup restores with an empty Runway', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.runway.cards.length===0&&p.stats.walks===0&&p.stats.wows===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(rwB)})`); await sleep(400);
    check('a v1.51 backup keeps the cards walked and the counts', await ev(`DB.profiles.some(p=>p.runway.cards.length===8&&p.stats.walks===4&&p.stats.wows===3)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(rwB)});d.profiles[0].runway={pay:'x',cards:[5,'farm','farm']};d.profiles[0].stats.walks='lots';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd Runway data is made safe', await ev(`DB.profiles[0].runway.pay.n===0&&DB.profiles[0].runway.cards.join()==='farm'&&DB.profiles[0].stats.walks===0`));
    await ev(`closeModal();doRestore(${JSON.stringify(rwB)})`); await sleep(400);
    await ev(`closeModal();stkPaused=false;window.RW_TEST_FAST=false;goRoom(1);show('room')`);
    check('v1.51 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.51')`));
  }

  console.log('Stage Jam (v1.52)');
  {
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    const box=`(!document.querySelector('#modal').classList.contains('hidden'))`, boxText=`document.querySelector('#modalBody').textContent`;
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;window.FP_TEST_DAY='2026-12-01';{const p=P();p.easy=false;applyEasy();window.jmMusic=JSON.stringify(p.music);}goRoom(1);show('room')`); await sleep(300);
    check('save version 33; every room starts with the ✨ Sparkle sound and no jams', await ev(`DB_VERSION>=33&&DB.profiles.every(p=>p.jam&&p.jam.sound==='sparkle'&&p.jam.pay.n===0&&p.stats.jams===0&&p.stats.jamOwn===0)`));
    check('save version 33 adds the Jam to older saves', await ev(`(()=>{const d={profiles:[{name:'Old'}]};MIGRATIONS[33](d);return d.profiles[0].jam.sound==='sparkle'&&d.profiles[0].jam.pay.n===0;})()`));
    check('5 pads play the Music Maker notes C D E G A, low to high; 3 jam sounds', await ev(`JAM_PADS.map(x=>MU_ROWS[x.r].l).join('')==='CDEGA'&&JAM_PADS.every((x,i)=>!i||x.m>JAM_PADS[i-1].m)&&Object.keys(JAM_SOUNDS).join()==='sparkle,pluck,toot'`));
    // the way in, from the Stage
    await ev(`{const p=P();p.music.cur=MU_IDEAS[1].rows.join('');p.music.kit='soft';p.music.speed=1;p.music.slots=[null,{g:MU_IDEAS[0].rows.join(''),kit:'chip',speed:2},null];}show('stage')`); await sleep(200);
    check('the Stage has a 🎸 Jam tab (as big as the other tabs) that Read to me calls Jam', await ev(`(b=>!!b&&b.getBoundingClientRect().height>=document.querySelector('#stgTabs [data-dance]').getBoundingClientRect().height-1&&speakLabel(b)==='Jam')(document.querySelector('#stgTabs [data-jam]'))`));
    await ev(`document.querySelector('#stgTabs [data-jam]').click()`); await sleep(200);
    check('🎸 opens the loop picker: my loop now, my saved loop 2 and the 3 ideas', await ev(`JAM.pick&&!document.querySelector('#jamPick').classList.contains('hidden')&&document.querySelector('#stgPick').classList.contains('hidden')&&[...document.querySelectorAll('#jamLoops [data-loop]')].map(b=>b.dataset.loop).join()==='cur,s1,i0,i1,i2'&&document.querySelectorAll('#jamLoops .own').length===2&&document.querySelectorAll('#jamLoops svg').length===5`), await ev(`[...document.querySelectorAll('#jamLoops [data-loop]')].map(b=>b.dataset.loop).join()`));
    check('…with 3 jam sounds, ✨ Sparkle picked', await ev(`document.querySelectorAll('#jamSounds [data-snd]').length===3&&document.querySelector('#jamSounds [data-snd=sparkle]').classList.contains('on')`));
    await shot('J01-jam-pick');
    await ev(`document.querySelector('#jamSounds [data-snd=pluck]').click()`); await sleep(100);
    check('a jam sound is picked and remembered', await ev(`P().jam.sound==='pluck'&&jamSound(P())==='pluck'&&document.querySelector('#jamSounds [data-snd=pluck]').classList.contains('on')`));
    // jamming
    await ev(`window.jmCalls=0;window.jmOrig=muVoice;muVoice=function(){window.jmCalls++;return window.jmOrig.apply(null,arguments);};DB.settings.sound=true;document.querySelector('#jamLoops [data-loop=cur]').click()`); await sleep(200);
    check('a loop card starts the jam: the stage, the pads and ⏹️ Stop', await ev(`STG.state==='jam'&&JAM.on&&JAM.loop.id==='cur'&&!document.querySelector('#stgPlay').classList.contains('hidden')&&!document.querySelector('#jamStop').classList.contains('hidden')&&loopOn`));
    const steps=await ev(`new Promise(res=>{const s=new Set();const iv=setInterval(()=>s.add(JAM.step),40);setTimeout(()=>{clearInterval(iv);res(s.size);},2600);})`);
    check('the band plays the loop round and round (all 8 steps)', steps===8, steps);
    const live=await ev(`JAM.clock==='ac'`);
    check('the loop\'s notes are sent to the speaker'+(live?'':' (no audio clock here, skipped)'), !live||await ev(`window.jmCalls>0`), await ev(`window.jmCalls`));
    await ev(`muVoice=window.jmOrig`);
    const cv=await ev(`(()=>{const r=document.querySelector('#stgCv').getBoundingClientRect();return {x:r.left,y:r.top,xs:JAM.g.xs,yh:JAM.g.yh,pr:JAM.g.pr,w:r.width,h:r.height};})()`);
    for(const x of cv.xs){await mouse('mousePressed',cv.x+x,cv.y+cv.yh);await mouse('mouseReleased',cv.x+x,cv.y+cv.yh);}
    check('tapping the 5 pads plays 5 notes', await ev(`JAM.notes===5`), await ev(`JAM.notes`));
    await stroke(cv.xs.map(x=>[cv.x+x,cv.y+cv.yh]));
    check('sliding across the pads plays a run (one note per pad)', await ev(`JAM.notes===10`), await ev(`JAM.notes`));
    await mouse('mousePressed',cv.x+cv.w/2,cv.y+cv.h*0.15); await mouse('mouseReleased',cv.x+cv.w/2,cv.y+cv.h*0.15);
    check('a tap on her buddy (above the stage) is not a note', await ev(`JAM.notes===10`));
    check('the pads fit on the screen', cv.xs.every(x=>x-cv.pr>=0&&x+cv.pr<=cv.w)&&cv.yh+cv.pr<=cv.h);
    for(const snd of ['sparkle','pluck','toot']) await ev(`(ac()&&jamVoice(0,AC.currentTime+0.01,'${snd}'),1)`);
    check('every jam sound plays without errors', true);
    await ev(`for(let i=0;i<6;i++)jamPlay(i%5)`); await sleep(300);
    check('the crowd cheers every 16 notes', await ev(`JAM.cheers===1&&JAM.fx.some(o=>o.big)`));
    await shot('J02-jam-playing');
    // stop
    const c0=await ev('P().coins');
    await ev(`JAM.notes=12;document.querySelector('#jamStop').click()`); await sleep(200);
    check('⏹️ Stop with fewer than 20 notes: a cheer box, no coins, no jam counted', await ev(`STG.state==='jamdone'&&!JAM.on&&${box}&&P().coins===${c0}&&P().stats.jams===0&&/20 notes/.test(${boxText})`));
    await shot('J03-jam-stop');
    await ev(`${mb('Again')}.click()`); await sleep(150);
    check('🎸 Again starts the same loop', await ev(`STG.state==='jam'&&JAM.loop.id==='cur'&&JAM.notes===0`));
    await ev(`for(let i=0;i<20;i++)jamPlay(i%5);jamEnd(false)`); await sleep(150);
    check('a jam of 20 notes pays +2, counts the jam and her own loop', await ev(`P().coins===${c0}+2&&P().stats.jams===1&&P().stats.jamOwn===1&&P().jam.pay.n===1&&P().jam.pay.day==='2026-12-01'`), await ev(`P().coins-${c0}`));
    await ev(`closeModal();P().jam.pay.n=3;jamStart('i0');for(let i=0;i<25;i++)jamPlay(i%5);jamEnd(false)`); await sleep(150);
    check('after 3 jams a day: no coins, a gentle note, still counted; an idea loop is not her own', await ev(`P().coins===${c0}+2&&P().stats.jams===2&&P().stats.jamOwn===1&&/full for today/.test(${boxText})`));
    await ev(`closeModal();window.FP_TEST_DAY='2026-12-02';jamStart('s1');for(let i=0;i<20;i++)jamPlay(i%5);jamEnd(false)`); await sleep(150);
    check('the next day it pays again (her saved loop counts as her own)', await ev(`P().coins===${c0}+4&&P().jam.pay.n===1&&P().stats.jamOwn===2`));
    await ev(`closeModal()`);
    // Back
    await ev(`jamPickView();jamStart('cur')`); await sleep(100);
    await ev(`androidBack()`); await sleep(100);
    check('Back during a jam stops it with the cheer box', await ev(`STG.state==='jamdone'&&!JAM.on&&${box}`));
    await ev(`androidBack()`); await sleep(100);
    check('Back: the cheer box → the loops', await ev(`JAM.pick&&!${box}&&!document.querySelector('#jamPick').classList.contains('hidden')&&document.querySelector('#stgBack').textContent.includes('Songs')`));
    await ev(`androidBack()`); await sleep(100);
    check('Back: the loops → the songs', await ev(`cur==='stage'&&!JAM.pick&&!document.querySelector('#stgPick').classList.contains('hidden')&&document.querySelector('#jamPick').classList.contains('hidden')&&!document.querySelector('#stgTabs').classList.contains('hidden')`));
    await ev(`stStart('starlight')`); await sleep(400);
    check('a Stage song still plays after a jam', await ev(`STG.state==='play'&&document.querySelector('#jamStop').classList.contains('hidden')`));
    await ev(`stgPickView()`);
    // from the Music Maker
    await ev(`show('music')`); await sleep(150);
    check('the Music Maker has a 🎸 Jam button that Read to me reads', await ev(`!!document.querySelector('#muJam')&&speakLabel(document.querySelector('#muJam'))==='Jam on the Stage'`));
    await ev(`document.querySelector('#muJam').click()`); await sleep(200);
    check('🎸 in the Music Maker starts a jam with the loop on the grid straight away', await ev(`cur==='stage'&&STG.state==='jam'&&JAM.loop.id==='cur'&&JAM.loop.g===P().music.cur`));
    await ev(`androidBack()`); await sleep(100); await ev(`androidBack()`); await sleep(100);
    check('…Back goes to the loops, with ⬅ Music', await ev(`JAM.pick&&document.querySelector('#stgBack').textContent.includes('Music')`));
    await ev(`androidBack()`); await sleep(100);
    check('…and Back again to the Music Maker', await ev(`cur==='music'`));
    await ev(`P().music.cur=MU_EMPTY;renderMusic();document.querySelector('#muJam').click()`); await sleep(200);
    check('with an empty grid, 🎸 opens the loop picker (no "My loop now")', await ev(`cur==='stage'&&JAM.pick&&!document.querySelector('#jamLoops [data-loop=cur]')`));
    // leaving the screen
    await ev(`P().jam.pay.n=0;jamStart('i2');for(let i=0;i<20;i++)jamPlay(i%5);window.jmC=P().coins;show('room')`); await sleep(150);
    check('leaving the screen stops the band and keeps the jam\'s coins', await ev(`!JAM.on&&STG.state==='pick'&&P().coins===window.jmC+2`));
    // Easy mode and small screens
    await ev(`P().easy=true;show('stage');jamOpen('stage')`); await sleep(200);
    await shot('J04-easy-pick');
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[820,1180,'tablet upright'],[860,412,'phone sideways']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`jamPickView()`); await sleep(150);
      check(name+': the loop cards and sounds fit across the screen', await ev(`[...document.querySelectorAll('#jamLoops [data-loop],#jamSounds [data-snd]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})&&document.documentElement.scrollWidth<=innerWidth+1`));
      await shot('J05-'+name.replace(/ /g,'-')+'-pick');
      await ev(`jamStart('i0')`); await sleep(250);
      check(name+': the 5 pads fit and ⏹️ Stop is on screen', await ev(`(()=>{const c=document.querySelector('#stgCv').getBoundingClientRect(),g=JAM.g,s=document.querySelector('#jamStop').getBoundingClientRect();return g.xs.every(x=>x-g.pr>=0&&x+g.pr<=c.width+1)&&g.yh+g.pr<=c.height+1&&g.pr>=24&&s.top>=0&&s.right<=innerWidth+1&&s.height>=48;})()`));
      await ev(`for(let i=0;i<5;i++)jamPlay(i)`); await sleep(150);
      await shot('J05-'+name.replace(/ /g,'-')+'-jam');
      await ev(`jamEnd(true)`);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`P().easy=false;applyEasy();show('room')`);
    // stickers
    check('3 new stickers on the 🎤 Stage page: First Jam, Jam Band, My Own Song', await ev(`['jam1','jam10','jamOwn'].every(id=>(s=>s&&s.page==='stage')(STICKERS.find(s=>s.id===id)))`));
    check('…First Jam and My Own Song are done; Jam Band needs 10 jams', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='jam1'))&&stkDone(P(),STICKERS.find(s=>s.id==='jamOwn'))&&!stkDone(P(),STICKERS.find(s=>s.id==='jam10'))&&(P().stats.jams=10,stkDone(P(),STICKERS.find(s=>s.id==='jam10')))`));
    // backups
    const jmB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(jmB)});d.version=32;d.profiles.forEach(p=>{delete p.jam;delete p.stats.jams;delete p.stats.jamOwn;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.51 backup restores with no jams yet', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.jam.sound==='sparkle'&&p.jam.pay.n===0&&p.stats.jams===0&&p.stats.jamOwn===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(jmB)})`); await sleep(400);
    check('a v1.52 backup keeps the jam sound and the counts', await ev(`DB.profiles.some(p=>p.jam.sound==='pluck'&&p.stats.jams===10&&p.stats.jamOwn>=2)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(jmB)});d.profiles[0].jam={sound:7,pay:'x'};d.profiles[0].stats.jams='lots';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd Jam data is made safe', await ev(`DB.profiles[0].jam.sound==='sparkle'&&DB.profiles[0].jam.pay.n===0&&DB.profiles[0].stats.jams===0`));
    await ev(`DB.profiles[0].jam.sound='banjo'`);
    check('an unknown jam sound plays as ✨ Sparkle', await ev(`jamSound(DB.profiles[0])==='sparkle'`));
    await ev(`closeModal();doRestore(${JSON.stringify(jmB)})`); await sleep(400);
    await ev(`closeModal();{const p=P();p.music=JSON.parse(window.jmMusic);}save();stkPaused=false;window.FP_TEST_DAY=null;goRoom(1);show('room')`);
    check('v1.52 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.52')`));
  }

  console.log('Trick Shots (v1.53)');
  {
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    const box=`(!document.querySelector('#modal').classList.contains('hidden'))`, boxText=`document.querySelector('#modalBody').textContent`;
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;window.FP_TEST_DAY='2026-12-05';{const p=P();p.easy=false;applyEasy();window.trMode=p.soccer.mode;}goRoom(1);show('room')`); await sleep(300);
    check('save version 34; every room starts with no tricks done, on the first trick', await ev(`DB_VERSION>=34&&DB.profiles.every(p=>Array.isArray(p.soccer.tricks)&&p.soccer.tricks.length===0&&p.soccer.trick==='t1'&&p.soccer.trickPay.n===0&&p.stats.tricks===0)`));
    check('save version 34 adds Trick Shots to older saves', await ev(`(()=>{const d={profiles:[{name:'Old',soccer:{level:'easy'}}]};MIGRATIONS[34](d);const s=d.profiles[0].soccer;return s.tricks.length===0&&s.trick==='t1'&&s.trickPay.n===0&&s.level==='easy';})()`));
    check('12 tricks, ids t1-t12 in order, one working shot per target, every target inside the goal', await ev(`TRICKS.length===12&&TRICKS.every((t,i)=>t.id==='t'+(i+1)&&t.icon&&t.name&&t.say&&t.sol.length===t.targets.length&&t.targets.every(x=>Math.abs(x.u)+(x.mu?x.mu.a:0)<0.5&&x.v-(x.mv?x.mv.a:0)>0&&x.v+(x.mv?x.mv.a:0)<1))`));
    // the rules: every trick can be done, with the shots in its recipe
    const unsolved=await ev(`TRICKS.filter(tr=>{const hit=[];return !tr.sol.every((sh,k)=>{const j=trJudge(tr,{u:sh[0],v:sh[1],curve:sh[3]},0,hit);if(j.target!==k)return false;hit[k]=true;return true;});}).map(t=>t.id)`);
    check('every trick can be done: its shots hit every target, in order', unsolved.length===0, unsolved);
    const lazy=await ev(`['t8','t11'].filter(id=>{const tr=TRICKS.find(t=>t.id===id);for(let u=-0.6;u<=0.6;u+=0.01)for(let v=0.03;v<=1.3;v+=0.02)if(trJudge(tr,{u,v,curve:0},0,[]).target>=0)return true;return false;})`);
    check('🌀 Curve It and 🍌 Banana Kick need a curve: no straight shot gets past the wall to the target', lazy.length===0, lazy);
    check('…and their curved shots really go around the wall', await ev(`['t8','t11'].every(id=>{const tr=TRICKS.find(t=>t.id===id),sh=tr.sol[0];return !trWallHit(tr.wall,{u:sh[0],v:sh[1],curve:sh[3]})&&Math.abs(sh[3])<=0.5;})`));
    check('🧱 Over the Wall: a low kick at the star hits the wall, a high one goes over', await ev(`(()=>{const tr=TRICKS[6];return trJudge(tr,{u:0,v:0.55,curve:0},0,[]).res==='wall'&&trJudge(tr,{u:0,v:0.82,curve:0},0,[]).target===0;})()`));
    check('🌈 Rainbow Row: the middle star does not count before the red one', await ev(`(()=>{const tr=TRICKS[11];return trJudge(tr,{u:0,v:0.5,curve:0},0,[]).target===-1&&trJudge(tr,{u:0,v:0.5,curve:0},0,[true]).target===1;})()`));
    check('🎯 Moving Star: where the star is depends on the time', await ev(`(()=>{const tr=TRICKS[8];return trJudge(tr,{u:0,v:0.5,curve:0},0,[]).target===0&&trJudge(tr,{u:0,v:0.5,curve:0},Math.PI/1.6,[]).target===-1&&trJudge(tr,{u:0.3,v:0.5,curve:0},Math.PI/1.6,[]).target===0;})()`));
    check('a shot wide of the goal never counts', await ev(`trJudge(TRICKS[0],{u:0.7,v:0.45,curve:0},0,[]).res==='wide'&&trJudge(TRICKS[0],{u:0.7,v:0.45,curve:0},0,[]).target===-1`));
    // the way in
    await ev(`show('soccer')`); await sleep(300);
    check('Soccer has a 🎯 Tricks tab that Read to me calls Trick Shots', await ev(`(b=>!!b&&speakLabel(b)==='Trick Shots')(document.querySelector('#socTabs [data-mode=trick]'))`));
    await ev(`document.querySelector('#socTabs [data-mode=trick]').click()`); await sleep(300);
    check('🎯 opens Trick Shots: remembered, the level tabs hide, the trick bar shows the first trick', await ev(`P().soccer.mode==='trick'&&socTrick()&&document.querySelector('#socTitle').textContent.includes('Trick')&&[...document.querySelectorAll('#socTabs [data-lvl]')].every(b=>getComputedStyle(b).display==='none')&&!document.querySelector('#trBar').classList.contains('hidden')&&document.querySelector('#trPick').textContent.includes('Star Kick')&&/0\\/12/.test(document.querySelector('#trBar').textContent)`));
    await shot('T01-tricks-star');
    check('the tip says what to do; no keeper match dots', await ev(`document.querySelector('#socTip').textContent===TRICKS[0].say&&!document.querySelector('#socScore .dot')`));
    await ev(`document.querySelector('#trBar [data-tr="1"]').click()`); await sleep(100);
    check('▶ goes to the next trick (remembered)', await ev(`P().soccer.trick==='t2'&&document.querySelector('#trPick').textContent.includes('Top Corner')`));
    await ev(`document.querySelector('#trBar [data-tr="-1"]').click();document.querySelector('#trBar [data-tr="-1"]').click()`); await sleep(100);
    check('◀ goes back, and from the first trick round to the last', await ev(`P().soccer.trick==='t12'`));
    await ev(`document.querySelector('#trPick').click()`); await sleep(150);
    check('tapping the trick name opens a picker with all 12 tricks', await ev(`${box}&&document.querySelectorAll('#modalBody .tr-card').length===12&&document.querySelector('#modalBody .tr-card.on').dataset.pick==='11'`));
    await shot('T02-tricks-picker');
    await ev(`document.querySelector('#modalBody [data-pick="0"]').click()`); await sleep(150);
    check('picking a trick closes the picker and opens it', await ev(`!${box}&&P().soccer.trick==='t1'`));
    // a real tap in the goal does the first trick
    const c0=await ev('P().coins');
    const pt=await ev(`(()=>{const r=socCv.getBoundingClientRect(),q=toScr(TR.g,0,0.45);return [r.left+q.x,r.top+q.y];})()`);
    await mouse('mousePressed',pt[0],pt[1]); await mouse('mouseReleased',pt[0],pt[1]); await sleep(150);
    check('a tap in the goal kicks the ball', await ev(`TR.state==='fly'||TR.state==='result'`));
    await sleep(1900);
    check('⭐ Star Kick done: the trick box, +3 coins, ✅ and 1/12', await ev(`${box}&&/did the trick/.test(${boxText})&&P().coins===${c0}+3&&P().soccer.tricks.join()==='t1'&&P().stats.tricks===1&&/1\\/12/.test(document.querySelector('#trBar').textContent)&&document.querySelector('#trPick').classList.contains('done')`), await ev(`P().coins-${c0}`));
    await shot('T03-trick-done');
    await ev(`${mb('Again')}.click()`); await sleep(100);
    check('🔁 Again: the same trick, ready to kick', await ev(`!${box}&&P().soccer.trick==='t1'&&TR.state==='aim'&&!TR.shot`));
    await ev(`trShoot(0,0.45,1,0)`); await sleep(2100);
    check('doing a trick again pays +1', await ev(`P().coins===${c0}+4&&P().soccer.trickPay.n===1&&P().stats.tricks===2`));
    await ev(`closeModal();trRender();P().soccer.trickPay.n=10;trShoot(0,0.45,1,0)`); await sleep(2100);
    check('after 10 replay coins a day: no coins, a gentle note', await ev(`P().coins===${c0}+4&&/full for today/.test(${boxText})`));
    await ev(`${mb('Next')}.click()`); await sleep(100);
    check('▶ Next trick goes to a trick not done yet', await ev(`!${box}&&P().soccer.trick==='t2'`));
    await ev(`window.FP_TEST_DAY='2026-12-06';trGo(0);trShoot(0,0.45,1,0)`); await sleep(2100);
    check('the next day replays pay again', await ev(`P().coins===${c0}+5&&P().soccer.trickPay.n===1`));
    await ev(`closeModal();trRender()`);
    // misses, the wall and the hint
    await ev(`trGo(6);trShoot(0,0.45,1,0)`); await sleep(400);
    await shot('T04-wall-flying');
    await sleep(900);
    check('🧱 a low kick bounces off the wall: a miss, nothing lost', await ev(`TR.shot&&TR.shot.res==='wall'&&TR.miss===1&&P().soccer.tricks.length===1`));
    await sleep(1000);
    check('after a miss she can kick again', await ev(`TR.state==='aim'`));
    await ev(`TR.miss=3;trScore()`); await sleep(200);
    check('after 3 misses the 💡 dotted hint shows', await ev(`document.querySelector('#socTip').textContent.includes('💡')`));
    await shot('T05-wall-hint');
    await ev(`trShoot(0,0.82,1,0)`); await sleep(2100);
    check('…and following it (a high kick) does 🧱 Over the Wall', await ev(`${box}&&P().soccer.tricks.includes('t7')`));
    await ev(`closeModal()`);
    // more than one target
    await ev(`trGo(4);trShoot(-0.3,0.6,1,0)`); await sleep(1400);
    check('🎈 one balloon popped: 2 more to go (dots show it), not done yet', await ev(`TR.hit[0]&&!TR.hit[1]&&!P().soccer.tricks.includes('t5')&&document.querySelectorAll('#socScore .dot').length===3&&document.querySelectorAll('#socScore .dot.miss').length===2&&!${box}`));
    await shot('T06-balloon-pop');
    await ev(`trGo(4)`);
    check('changing trick starts it fresh', await ev(`TR.hit.length===0&&TR.miss===0`));
    // every trick, drawn
    for(let i=0;i<12;i++){await ev(`trGo(${i})`);await sleep(150);await shot('T07-trick-'+(i+1));}
    check('every trick draws without errors', true);
    // the prize: all 12
    await ev(`{const p=P();p.soccer.tricks=TRICKS.slice(1).map(t=>t.id);p.room3.items=p.room3.items.filter(i=>i.type!==TR_PRIZE);}trGo(0);trShoot(0,0.45,1,0)`); await sleep(2100);
    check('all 12 tricks: the 🏅 Trick Shot Star in the Backyard, at its own spot', await ev(`/Trick Shot Star/.test(${boxText})&&(g=>g.length===1&&g[0].placed&&g[0].x===TROPHY_SPOTS.trickStar.x)(P().room3.items.filter(i=>i.type==='trickStar'))&&!P().room.items.some(i=>i.type==='trickStar')`));
    await shot('T08-trick-prize');
    await ev(`closeModal()`);
    check('…given once, a prize (never in the Shop), clear of the buddy', await ev(`!trGivePrize()&&DECOR.trickStar.award&&!DECOR.trickStar.price&&(s=>s.x-70>580||s.x+70<420||s.y>604)(TROPHY_SPOTS.trickStar)`));
    // the other modes still work
    await ev(`document.querySelector('#socTabs [data-mode=kick]').click()`); await sleep(200);
    check('⚽ Kick: the level tabs and match dots come back, the trick bar hides', await ev(`P().soccer.mode==='kick'&&document.querySelector('#trBar').classList.contains('hidden')&&getComputedStyle(document.querySelector('#socTabs [data-lvl]')).display!=='none'&&document.querySelectorAll('#socScore .dot').length===5&&SOC.state==='aim'`));
    await ev(`socShoot(0.3,0.5,1,0)`); await sleep(200);
    check('…and kicks as before', await ev(`SOC.state==='fly'||SOC.state==='result'`));
    await ev(`document.querySelector('#socTabs [data-mode=keep]').click()`); await sleep(200);
    check('🧤 Keep still works', await ev(`P().soccer.mode==='keep'&&KP.state!=='off'&&document.querySelector('#trBar').classList.contains('hidden')`));
    await ev(`document.querySelector('#socTabs [data-mode=trick]').click()`); await sleep(200);
    check('back to 🎯: the trick she was on', await ev(`socTrick()&&!document.querySelector('#trBar').classList.contains('hidden')&&P().soccer.trick==='t1'`));
    await ev(`androidBack()`); await sleep(150);
    check('Android Back goes to the room', await ev(`cur==='room'`));
    // Easy mode and small screens
    await ev(`P().easy=true;show('soccer')`); await sleep(300);
    check('Easy mode keeps Trick Shots', await ev(`socTrick()&&!document.querySelector('#trBar').classList.contains('hidden')`));
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[820,1180,'tablet upright'],[860,412,'phone sideways']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`trGo(10)`); await sleep(250);
      check(name+': the trick bar fits, its buttons 48 px tall, and the tabs fit', await ev(`[...document.querySelectorAll('#socTabs .tab')].filter(b=>b.offsetWidth).every(b=>b.getBoundingClientRect().right<=innerWidth+1)&&[...document.querySelectorAll('#trBar button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})&&document.documentElement.scrollWidth<=innerWidth+1`));
      await shot('T09-'+name.replace(/ /g,'-'));
      await ev(`document.querySelector('#trPick').click()`); await sleep(150);
      check(name+': the picker fits', await ev(`[...document.querySelectorAll('#modalBody .tr-card')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})`));
      await ev(`closeModal()`);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`P().easy=false;applyEasy();show('room')`);
    // stickers
    check('3 new stickers on the ⚽ Soccer page: First Trick, Banana Kick, Trick Master', await ev(`['trick1','banana','trickAll'].every(id=>(s=>s&&s.page==='soccer')(STICKERS.find(s=>s.id===id)))`));
    check('…all done now; Banana Kick needs a curve trick', await ev(`['trick1','banana','trickAll'].every(id=>stkDone(P(),STICKERS.find(s=>s.id===id)))&&(()=>{const q={soccer:{tricks:['t1','t7']}};return !stkDone(q,STICKERS.find(s=>s.id==='banana'))&&(q.soccer.tricks.push('t11'),stkDone(q,STICKERS.find(s=>s.id==='banana')));})()`));
    // backups
    const trB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(trB)});d.version=33;d.profiles.forEach(p=>{delete p.soccer.tricks;delete p.soccer.trick;delete p.soccer.trickPay;delete p.stats.tricks;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.52 backup restores with no tricks done', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.soccer.tricks.length===0&&p.soccer.trick==='t1'&&p.stats.tricks===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(trB)})`); await sleep(400);
    check('a v1.53 backup keeps the tricks done and the trick mode', await ev(`DB.profiles.some(p=>p.soccer.tricks.length===12&&p.soccer.mode==='trick'&&p.stats.tricks>=5)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(trB)});const s=d.profiles[0].soccer;s.tricks=[3,'t2','t2'];s.trick=9;s.trickPay='x';s.mode='juggle';d.profiles[0].stats.tricks='lots';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd Trick Shots data is made safe (an unknown mode opens ⚽ Kick)', await ev(`(s=>s.tricks.join()==='t2'&&s.trick==='t1'&&s.trickPay.n===0&&s.mode==='kick')(DB.profiles[0].soccer)&&DB.profiles[0].stats.tricks===0`));
    await ev(`DB.profiles[0].soccer.trick='t99'`);
    check('an unknown trick id opens the first trick', await ev(`trIdx(DB.profiles[0])===0`));
    await ev(`closeModal();doRestore(${JSON.stringify(trB)})`); await sleep(400);
    await ev(`closeModal();P().soccer.mode=window.trMode;save();stkPaused=false;window.FP_TEST_DAY=null;goRoom(1);show('room')`);
    check('v1.53 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.53')`));
  }

  console.log('Pet Hide & Seek + Fetch (v1.54)');
  {
    const box=`(!document.querySelector('#modal').classList.contains('hidden'))`;
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||3000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const click=async([x,y])=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;PP_TEST_FAST=true;{const p=P();p.easy=false;applyEasy();p.night={};window.ppSaved={kind:p.pet.kind,hearts:JSON.stringify(p.pet.hearts),coins:p.coins,r4:JSON.stringify(p.room4)};p.pet.kind='';save();}goRoom(1);show('room')`); await sleep(300);
    check('save version 35; every room starts with the ball and no finds or fetches', await ev(`DB_VERSION>=35&&DB.profiles.every(p=>p.pet.toy==='ball'&&p.stats.seeks===0&&p.stats.fetches===0)`));
    check('save version 35 gives older saves the ball', await ev(`(()=>{const d={profiles:[{name:'Old',pet:{kind:'bat'}}]};MIGRATIONS[35](d);return d.profiles[0].pet.toy==='ball'&&d.profiles[0].pet.kind==='bat';})()`));
    check('4 fetch toys, the ball free, the others 6-10 coins, every drawing is strict XML', await ev(`Object.keys(PET_TOYS).join()==='ball,bone,yarn,disc'&&PET_TOYS.ball.price===0&&['bone','yarn','disc'].every(k=>PET_TOYS[k].price>=6&&PET_TOYS[k].price<=10)&&Object.values(PET_TOYS).every(T=>!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+T.d()+'</svg>','image/svg+xml').querySelector('parsererror'))`));
    await ev(`petTap()`); await sleep(150);
    check('before she has a pet: the pet bed asks her to pick one (no games yet)', await ev(`${box}&&!document.querySelector('#modalBody [data-pa=hide]')`));
    await ev(`closeModal();{const p=P();p.pet.kind='bat';p.pet.hearts.bat=0;save();}renderRoom();petTap()`); await sleep(150);
    check('with a pet: 🙈 Hide & Seek and 🎾 Fetch are the first buttons in its menu', await ev(`${box}&&(b=>b.length>=2&&b[0].dataset.pa==='hide'&&b[1].dataset.pa==='fetch')(document.querySelectorAll('#modalBody .pet-play [data-pa]'))`));
    await shot('PP01-pet-menu');
    // 🙈 Hide & Seek
    await ev(`document.querySelector('#modalBody [data-pa=hide]').click()`); await sleep(20);
    check('🙈 starts: the menu closes, the card takes the top bar place, a curtain covers the room', await ev(`!${box}&&PP.on&&PP.mode==='hide'&&document.body.classList.contains('petplay')&&!document.querySelector('#ppCard').classList.contains('hidden')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display==='none'&&getComputedStyle(document.querySelector('#roomTabs')).display==='none'&&!!document.querySelector('#ppCurtain')`));
    await shot('PP02-curtain');
    check('…then the pet hides', await waitFor(`PP.phase==='seek'`));
    const spot=await ev(`(()=>{const pet=$('#ppPet'),n=pet&&pet.nextElementSibling;return {key:PP.spot.key,behind:!!n&&(n.classList.contains('deco')||n.classList.contains('fixed')),share:ppShows(),seen:PP.seen.length,home:getComputedStyle(document.querySelector('#petG .pet-bob')).display};})()`);
    check('the pet is drawn just behind a hiding spot, with only a little of it showing, and not at home', spot.behind&&spot.share>=0.08&&spot.share<=0.45&&spot.seen>=4&&spot.home==='none', spot);
    await shot('PP03-hiding');
    check('the peeking pet wiggles in steps (light on the device)', await ev(`(a=>!!a&&/^steps\\(/.test(getComputedStyle(a.effect.target).animationTimingFunction))(document.getAnimations().find(a=>a.animationName==='ppWig'))`));
    const h0=await ev(`petHearts(P())`), c0=await ev(`P().coins`);
    // a wrong tap: somewhere well away from the hiding spot and the pet
    const fz=await ev(`(()=>{const s=ppSpots().find(x=>x.key===PP.spot.key).el.getBoundingClientRect(),q=document.querySelector('#ppPet').getBoundingClientRect(),R=roomSvg.getBoundingClientRect();
      for(let i=1;i<10;i++)for(let j=1;j<10;j++){const x=R.left+R.width*i/10,y=R.top+R.height*j/10,far=r=>x<r.left-30||x>r.right+30||y<r.top-30||y>r.bottom+30;if(far(s)&&far(q))return [x,y];}return null;})()`);
    await click(fz); await sleep(100);
    check('a wrong tap counts nothing ("Not here!"); the game goes on', await ev(`PP.wrong===1&&!PP.found&&PP.phase==='seek'&&petHearts(P())===${h0}&&!${box}`));
    await click(fz); await click(fz); await sleep(100);
    check('after 3 wrong taps the right spot sparkles', await ev(`!!document.querySelector('#ppRing')&&!!document.querySelector('#roomSvg .spy-spark')`));
    await shot('PP04-hint');
    await ev(`renderRoom()`); await sleep(50);
    check('a redraw of the room keeps the pet in the same spot', await ev(`PP.spot&&PP.spot.key===${JSON.stringify(spot.key)}&&!!document.querySelector('#ppPet')`));
    const seen=await ev(`PP.seen[Math.floor(PP.seen.length/2)]`);
    await click(seen); await sleep(100);
    check('a tap on the peeking pet finds it: +2 hearts, no coins', await ev(`PP.found&&petHearts(P())===${h0}+2&&P().stats.seeks===1&&P().coins===${c0}`));
    await shot('PP05-found');
    check('…and then it is back at home', await waitFor(`!document.querySelector('#ppPet')&&getComputedStyle(document.querySelector('#petG .pet-bob')).display!=='none'`));
    check('…and the end box opens (v1.85): ⬅ 🐾 Pet on the left, 🔁 Hide again on the right', await waitFor(`${box}&&(b=>b.length===2&&b[0].textContent.includes('⬅ 🐾 Pet')&&b[1].textContent.includes('🔁 Hide again')&&b[1].classList.contains('pink'))([...document.querySelectorAll('#modalBtns button')])`));
    await shot('PP05b-found-box');
    await ev(`document.querySelector('#modalBtns .nav-go').click()`);
    check('🔁 Again hides it somewhere else', await waitFor(`PP.phase==='seek'`)&&await ev(`PP.spot.key!==${JSON.stringify(spot.key)}`));
    await ev(`(()=>{const s=ppSpots().find(x=>x.key===PP.spot.key);const r=s.el.getBoundingClientRect();window.__spotPt=[r.left+r.width/2,r.top+r.height/2];})()`);
    await click(await ev(`__spotPt`)); await sleep(100);
    check('a tap on the hiding spot itself finds it too', await ev(`PP.found&&P().stats.seeks===2`));
    // every room
    for(const n of [2,3]){
      await ev(`ppEnd();goRoom(${n});ppStart('hide')`);
      check(`it hides in the ${['','Room','Loft','Backyard'][n]} too`, await waitFor(`PP.phase==='seek'`)&&await ev(`(f=>f>=0.08&&f<=0.45)(ppShows())`), await ev(`[PP.phase,PP.spot&&PP.spot.key]`));
      await shot('PP06-hide-room'+n);
    }
    check('Easy mode: more of the pet peeks out', await ev(`(()=>{ppEnd();P().easy=true;goRoom(1);ppStart('hide');return true;})()`)&&await waitFor(`PP.phase==='seek'`)&&await ev(`(f=>f>=0.16&&f<=0.45)(ppShows())`));
    await shot('PP06-hide-easy');
    await ev(`ppEnd();P().easy=false;P().room4.items=[];save();goRoom(4);ppStart('hide')`);
    check('in a bare room: "Put out a few more things first!" and it goes back to the pet menu (v1.85)', await waitFor(`!PP.on`)&&await ev(`!document.body.classList.contains('petplay')&&(!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody .pet-card'))`));
    await ev(`closeModal()`);
    await ev(`P().room4=JSON.parse(ppSaved.r4);save();goRoom(1)`);
    // night
    await ev(`P().night['1']=true;save();renderRoom();ppStart('hide')`);
    check('at night: two glowing eyes peek out instead', await waitFor(`PP.phase==='seek'`)&&await ev(`!!document.querySelector('#ppEyes')&&document.querySelector('#ppEyes').parentNode===roomSvg&&!document.querySelector('#nightBtn').offsetWidth`));
    await shot('PP07-night-eyes');
    check('Android Back ends the game: the pet menu opens, in the room (v1.85)', await ev(`androidBack()&&!PP.on&&cur==='room'&&!document.body.classList.contains('petplay')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display!=='none'&&(!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody .pet-card'))`));
    await ev(`closeModal()`);
    await ev(`P().night={};save();renderRoom();ppStart('hide')`); await sleep(20);
    await ev(`show('closet')`);
    check('leaving the room ends it too', await ev(`!PP.on&&!document.body.classList.contains('petplay')`));
    await ev(`show('room')`); await sleep(100);
    // 🎾 Fetch
    await ev(`petTap()`); await sleep(100); await ev(`document.querySelector('#modalBody [data-pa=fetch]').click()`); await sleep(100);
    check('🎾 starts: the toy waits by the buddy, the card shows 4 toys with the ball on', await ev(`PP.on&&PP.mode==='fetch'&&PP.phase==='ready'&&!!document.querySelector('#ppToy')&&document.querySelectorAll('#ppCard [data-toy]').length===4&&document.querySelector('#ppCard .pp-toy.on').dataset.toy==='ball'`));
    await shot('PP08-fetch');
    check('a throw always lands on the floor (and bounces off the sides)', await ev(`[[2000,100],[-500,900],[500,300],[980,690]].every(([x,y])=>{const L=ppLand(x,y);return L.x>=PP_FLOOR.x0&&L.x<=PP_FLOOR.x1&&L.y>=PP_FLOOR.y0&&L.y<=PP_FLOOR.y1;})&&ppLand(1000,600).x===880`));
    const h1=await ev(`petHearts(P())`);
    const hand=await ev(`(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector('#ppToy').getBoundingClientRect())`);
    await ev(`PP_TEST_FAST=false`);
    await mouse('mousePressed',hand[0],hand[1]); await mouse('mouseMoved',hand[0]-80,hand[1]+20); await mouse('mouseReleased',hand[0]-160,hand[1]+40); await sleep(30);
    check('a swipe throws the toy and the pet runs after it', await ev(`PP.phase==='fly'&&!!document.querySelector('#ppRun')&&!!document.querySelector('#ppToyFly')&&getComputedStyle(document.querySelector('#petG .pet-bob')).display==='none'`));
    await sleep(300); await shot('PP09-throw'); await ev(`PP_TEST_FAST=true`);
    check('…it brings it back: +1 heart, no coins', await waitFor(`PP.phase==='wag'||PP.phase==='ready'&&P().stats.fetches===1`,4000)&&await ev(`P().stats.fetches===1&&petHearts(P())===${h1}+1&&P().coins===${c0}`));
    await shot('PP10-fetched');
    check('…and the toy is back by the buddy, ready again', await waitFor(`PP.phase==='ready'&&!!document.querySelector('#ppToy')&&!document.querySelector('#ppRun')`));
    await ev(`P().coins=20;save();document.querySelector('#ppCard [data-toy=bone]').click()`); await sleep(100);
    check('a toy to buy asks first', await ev(`${box}&&!P().owned.includes('pettoy:bone')`));
    await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(100);
    check('…buying it puts it to use (20 - 6 coins)', await ev(`P().owned.includes('pettoy:bone')&&P().pet.toy==='bone'&&P().coins===14&&document.querySelector('#ppCard .pp-toy.on').dataset.toy==='bone'`));
    await ev(`{const p=P();p.owned.push('pettoy:yarn','pettoy:disc');p.pet.toy='yarn';save();}ppCard();ppHand();ppThrow(200,520)`); await sleep(80);
    check('the yarn ball leaves a wiggly string', await ev(`!!document.querySelector('#ppTrail')`));
    await shot('PP11-yarn');
    await waitFor(`PP.phase==='ready'`,4000);
    await ev(`P().pet.toy='disc';save();ppCard();ppHand();ppThrow(900,520)`);
    check('the disc flies and comes back too', await waitFor(`PP.phase==='ready'&&P().stats.fetches===3`,4000));
    const floorPt=await ev(`(()=>{const m=roomSvg.getScreenCTM();return [m.a*300+m.e,m.d*640+m.f];})()`);
    await click(floorPt); await sleep(30);
    check('a tap on the floor throws to that spot', await ev(`PP.phase==='fly'&&Math.abs(PP.fly.L.x-300)<3&&Math.abs(PP.fly.L.y-640)<3`));
    await waitFor(`PP.phase==='ready'`,4000);
    check('an unknown or not-owned toy falls back to the ball', await ev(`(()=>{const p=P(),t=p.pet.toy;p.pet.toy='rocket';const a=ppToy(p);p.pet.toy='disc';p.owned=p.owned.filter(k=>k!=='pettoy:disc');const b=ppToy(p);p.owned.push('pettoy:disc');p.pet.toy=t;return a==='ball'&&b==='ball';})()`));
    const petPt=await ev(`(r=>[r.left+r.width/2,r.top+r.height*0.6])(document.querySelector('#petG').getBoundingClientRect())`);
    await click(petPt); await sleep(80);
    check('Fetch: a tap on the pet opens the end box instead of throwing (v1.85)', await ev(`${box}&&PP.phase==='ready'&&!!document.querySelector('#modalBtns .nav-back')&&document.querySelector('#modalBtns .nav-go').textContent.includes('Keep playing')`));
    await ev(`document.querySelector('#modalBtns .nav-go').click()`); await sleep(50);
    check('…🔁 Keep playing closes it, the toy is ready', await ev(`!${box}&&PP.on&&PP.phase==='ready'`));
    await ev(`PP.streak=4;ppFetched()`);
    check('…every 5th fetch offers the end box too', await waitFor(`${box}&&!!document.querySelector('#modalBtns .nav-back')`,3000));
    await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(50);
    check('…⬅ 🐾 Pet stops and opens the pet menu', await ev(`!PP.on&&(!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody .pet-card'))`));
    await ev(`closeModal();ppStart('fetch')`); await sleep(50);
    await ev(`document.querySelector('#ppX').click()`); await sleep(50);
    check('✖ stops: the room is back as before, with the pet menu open (v1.85)', await ev(`!PP.on&&!document.querySelector('#ppToy')&&getComputedStyle(document.querySelector('#scr-room .topbar')).display!=='none'&&(!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody .pet-card'))`));
    await ev(`closeModal()`);
    check('pet play never opens anything in the room (taps go to the game)', await ev(`(()=>{ppStart('fetch');const c=cur;document.querySelector('[data-hot=closet]').dispatchEvent(new MouseEvent('click',{bubbles:true}));const ok=cur===c&&cur==='room';ppEnd();return ok;})()`));
    // Decorating and I Spy still win
    await ev(`enterDecorate();ppStart('hide')`); await sleep(50);
    check('no pet games while decorating', await ev(`!PP.on`));
    await ev(`exitDecorate()`);
    // small screens
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[860,412,'phone sideways']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`ppStart('fetch')`); await sleep(150);
      check(name+': the Fetch card fits, buttons 48 px or more', await ev(`[...document.querySelectorAll('#ppCard button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48&&r.width>=48;})&&document.documentElement.scrollWidth<=innerWidth+1`));
      await shot('PP12-'+name.replace(/ /g,'-'));
      await ev(`ppEnd();petTap()`); await sleep(100);
      check(name+': the pet menu buttons fit', await ev(`[...document.querySelectorAll('#modalBody .pet-play button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})`));
      await ev(`closeModal()`);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`P().easy=true;applyEasy();renderRoom();ppStart('fetch')`); await sleep(100);
    check('Easy mode: Fetch works with a short tip', await ev(`PP.on&&document.querySelector('#ppText').textContent.includes('Swipe')`));
    await shot('PP13-easy');
    await ev(`ppEnd();P().easy=false;applyEasy();renderRoom()`);
    // stickers
    check('4 new stickers on the 🪞 Room & Style page: Found You!, Seek Champ, Good Catch, Fetch Fan', await ev(`['ppFind1','ppFind','ppFetch1','ppFetch'].every(id=>(s=>s&&s.page==='room')(STICKERS.find(s=>s.id===id)))`));
    check('…Found You! and Good Catch are done now', await ev(`['ppFind1','ppFetch1'].every(id=>stkDone(P(),STICKERS.find(s=>s.id===id)))&&!stkDone(P(),STICKERS.find(s=>s.id==='ppFetch'))`));
    // backups
    const ppB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(ppB)});d.version=34;d.profiles.forEach(p=>{delete p.pet.toy;delete p.stats.seeks;delete p.stats.fetches;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.53 backup restores with the ball and no finds', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.pet.toy==='ball'&&p.stats.seeks===0&&p.stats.fetches===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(ppB)})`); await sleep(400);
    check('a v1.54 backup keeps the toy, the toys owned and the totals', await ev(`DB.profiles.some(p=>p.pet.toy==='disc'&&p.owned.includes('pettoy:bone')&&p.stats.seeks===2&&p.stats.fetches>=4)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(ppB)});d.profiles[0].pet.toy=7;d.profiles[0].stats.seeks='lots';d.profiles[0].stats.fetches=-3;doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd pet play data is made safe', await ev(`(p=>p.pet.toy==='ball'&&p.stats.seeks===0&&p.stats.fetches===0)(DB.profiles[0])`));
    await ev(`closeModal();doRestore(${JSON.stringify(ppB)})`); await sleep(400);
    await ev(`closeModal();{const p=P();p.pet.kind=ppSaved.kind;p.pet.hearts=JSON.parse(ppSaved.hearts);p.coins=ppSaved.coins;save();}PP_TEST_FAST=false;stkPaused=false;goRoom(1);show('room')`);
    check('v1.54 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.54')`));
  }

  console.log('Pet Walks (v1.55)');
  {
    const box=`(!document.querySelector('#modal').classList.contains('hidden'))`, boxText=`document.querySelector('#modalBody').textContent`;
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||3000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const center=sel=>ev(`(r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect())`);
    const xml=`(h=>!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+h+'</svg>','image/svg+xml').querySelector('parsererror'))`;
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`closeModal();stkPaused=true;WK_TEST_FAST=true;{const p=P();p.easy=false;applyEasy();window.wkSaved={kind:p.pet.kind,hearts:JSON.stringify(p.pet.hearts),coins:p.coins};p.pet.kind='cloudPup';p.pet.hearts.cloudPup=0;save();}goRoom(1);show('room')`); await sleep(300);
    check('save version 36; every room starts on the meadow with no finds', await ev(`DB_VERSION>=36&&DB.profiles.every(p=>p.walk.path==='meadow'&&p.walk.finds.length===0&&p.stats.petWalks===0&&p.stats.finds===0)`));
    check('save version 36 adds walks to older saves', await ev(`(()=>{const d={profiles:[{name:'Old'}]};MIGRATIONS[36](d);return d.profiles[0].walk.path==='meadow'&&d.profiles[0].walk.finds.length===0;})()`));
    check('4 paths with 8 finds each, 32 different find ids', await ev(`WALK_IDS.join()==='meadow,pond,town,stars'&&WALK_IDS.every(k=>WALK_FINDS[k].length===8)&&new Set(wkAllFinds().map(f=>f.id)).size===32`));
    check('every path picture, sniff spot, find and treasure jar is strict XML', await ev(`WALK_IDS.every(k=>{const W=WALK_PATHS[k];return ['still','far','mid','ground','prop'].every(x=>${xml}(W[x]()))&&${xml}(DECOR[WALK_JARS[k]].d({}));})&&wkAllFinds().every(f=>${xml}(f.d()))`));
    check('the 4 treasure jars are prizes (never in the Shop) with a theme chip', await ev(`Object.values(WALK_JARS).every(k=>DECOR[k].award&&!DECOR[k].price&&themesOf('decor:'+k,DECOR[k]).length>0)`));
    // the way in
    await ev(`petTap()`); await sleep(150);
    check('the pet menu has 🦮 Walk next to 🙈 and 🎾', await ev(`[...document.querySelectorAll('#modalBody .pet-play [data-pa]')].map(b=>b.dataset.pa).join()==='hide,fetch,walk'`));
    await ev(`document.querySelector('#modalBody [data-pa=walk]').click()`); await sleep(200);
    check('🦮 opens the walk screen: 4 path cards, each with its finds count', await ev(`!${box}&&cur==='walk'&&document.querySelector('#scr-walk').dataset.view==='pick'&&document.querySelectorAll('#wkPaths [data-path]').length===4&&[...document.querySelectorAll('#wkPaths .wk-cc')].every(e=>e.textContent.includes('0/8'))`));
    await shot('W01-paths');
    await ev(`document.querySelector('#wkPaths [data-path=meadow]').click()`); await sleep(200);
    check('a path card starts the walk: the scene, 5 paw dots, the 👣 button', await ev(`document.querySelector('#scr-walk').dataset.view==='walk'&&!!document.querySelector('#wkSvg .wk-buddy image')&&document.querySelectorAll('#wkDots b').length===5&&!document.querySelector('#wkGo').disabled`));
    check('standing still: the scenery does not move', await ev(`document.getAnimations().filter(a=>a.animationName==='wkScroll').every(a=>a.playState==='paused')`));
    await shot('W02-walk');
    const h0=await ev(`petHearts(P())`), c0=await ev(`P().coins`);
    await ev(`WK_TEST_FAST=false`);
    const go=await center('#wkGo');
    await mouse('mousePressed',go[0],go[1]); await sleep(150);
    check('holding 👣 walks: the scenery slides', await ev(`WK.walking&&document.querySelector('#wkScene').classList.contains('walking')&&document.getAnimations().filter(a=>a.animationName==='wkScroll').every(a=>a.playState==='running')`));
    await shot('W03-walking');
    await mouse('mouseReleased',go[0],go[1]); await sleep(50);
    check('letting go stops (and keeps how far she walked)', await ev(`!WK.walking&&WK.walked>0&&!WK.sniff`));
    await ev(`WK_TEST_FAST=true`);
    await mouse('mousePressed',go[0],go[1]);
    check('after a while the pet stops and sniffs a bush', await waitFor(`!!WK.sniff`)&&await ev(`!WK.walking&&!document.querySelector('#wkSpot').classList.contains('hidden')&&document.querySelector('#wkGo').disabled&&document.querySelector('#wkTip').textContent.includes('found something')`));
    await mouse('mouseReleased',go[0],go[1]);
    await shot('W04-sniff');
    const first=await ev(`WK.sniff.id`);
    await (async()=>{const pt=await center('#wkSpot .wk-prop');await mouse('mousePressed',pt[0],pt[1]);await mouse('mouseReleased',pt[0],pt[1]);})(); await sleep(150);
    check('a tap on the bush finds something: a card, +1 heart, in the finds, no coins', await ev(`${box}&&P().walk.finds.join()===${JSON.stringify(first)}&&petHearts(P())===${h0}+1&&P().stats.finds===1&&P().coins===${c0}&&WK.spots===1`));
    await shot('W05-find');
    await ev(`${mb('Keep walking')}.click()`); await sleep(50);
    check('👣 Keep walking: ready to walk on, one paw dot on', await ev(`!${box}&&!WK.sniff&&!document.querySelector('#wkGo').disabled&&document.querySelectorAll('#wkDots b.on').length===1&&document.querySelector('#wkSpot').classList.contains('hidden')`));
    for(let i=1;i<5;i++){await ev(`wkWalk(true)`);await waitFor(`!!WK.sniff`);await ev(`wkDig()`);await sleep(50);if(i<4)await ev(`${mb('Keep walking')}.click()`);}
    check('5 sniffs on one walk: 5 different finds, all new', await ev(`WK.got.length===5&&new Set(WK.got).size===5&&P().walk.finds.length===5&&WK.got.every(id=>WALK_FINDS.meadow.some(f=>f.id===id))`));
    check('the 5th find offers 🏡 Head home', await ev(`!!${mb('Head home')}`));
    await ev(`${mb('Head home')}.click()`); await sleep(100);
    check('home: the bench, "What a lovely walk!", +3 hearts (and +1 for each of 5 finds)', await ev(`${box}&&/lovely walk/.test(document.querySelector('#modalTitle').textContent)&&!document.querySelector('#wkBench').classList.contains('hidden')&&P().stats.petWalks===1&&petHearts(P())===${h0}+8&&P().coins===${c0}`));
    await shot('W06-home');
    await ev(`${mb('Another walk')}.click()`); await sleep(100);
    check('🔁 Another walk goes back to the paths; the meadow card says 5/8', await ev(`document.querySelector('#scr-walk').dataset.view==='pick'&&document.querySelector('#wkPaths [data-path=meadow] .wk-cc').textContent.includes('5/8')`));
    // an animal is only seen
    await ev(`wkStart('pond');P().walk.finds=P().walk.finds.concat(WALK_FINDS.pond.filter(f=>f.id!=='frog').map(f=>f.id));save();wkWalk(true)`);
    await waitFor(`!!WK.sniff`);
    check('a new find comes first: the only pond find left (the frog)', await ev(`WK.sniff.id==='frog'`));
    await ev(`wkDig()`); await sleep(100);
    check('an animal is waved goodbye ("Hello, frog!") and still goes in the book', await ev(`/Hello, frog/.test(document.querySelector('#modalTitle').textContent)&&/Bye bye/.test(${boxText})&&P().walk.finds.includes('frog')`));
    check('the 8th pond find puts the 🫙 Pond Jar in My Stuff, once', await ev(`/Pond Jar/.test(${boxText})&&(j=>j.length===1&&!j[0].placed)(allItems(P()).filter(i=>i.type==='jarPond'))&&wkGiveJar(P(),'pond')===''`));
    await shot('W07-jar');
    await ev(`closeModal();wkWalk(true)`); await waitFor(`!!WK.sniff`);
    check('a full path still has finds (seen again)', await ev(`WALK_FINDS.pond.some(f=>f.id===WK.sniff.id)&&!WK.got.includes(WK.sniff.id)`));
    // the book
    await ev(`document.querySelector('#wkBookBtn').click()`); await sleep(150);
    check('🧺 Walk Finds: all 32 shown, the ones not found as gray shapes', await ev(`document.querySelector('#scr-walk').dataset.view==='book'&&document.querySelectorAll('#wkBook [data-find]').length===32&&document.querySelectorAll('#wkBook .wk-no').length===32-P().walk.finds.length`));
    await shot('W08-book');
    await ev(`androidBack()`); await sleep(100);
    check('Back: the finds -> the paths', await ev(`cur==='walk'&&document.querySelector('#scr-walk').dataset.view==='pick'`));
    await ev(`wkStart('stars');wkWalk(true)`); await sleep(30);
    await shot('W09-stars');
    await ev(`androidBack()`); await sleep(100);
    check('Back in the middle of a walk: stops walking, back to the paths', await ev(`!WK.walking&&document.querySelector('#scr-walk').dataset.view==='pick'&&!document.querySelector('#wkScene').classList.contains('walking')`));
    await ev(`androidBack()`); await sleep(100);
    check('Back from the paths: the room', await ev(`cur==='room'`));
    await ev(`wkOpen();wkStart('town');wkWalk(true);show('room')`); await sleep(50);
    check('leaving the screen stops the walk', await ev(`!WK.walking`));
    // every path draws
    await ev(`show('walk')`);
    for(const k of ['meadow','pond','town','stars']){await ev(`wkStart('${k}')`);await sleep(100);await shot('W10-path-'+k);}
    check('every path draws without errors', true);
    // small screens
    for(const [w,h,name] of [[412,860,'phone'],[360,740,'small phone'],[820,1180,'tablet upright'],[860,412,'phone sideways']]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true});
      await ev(`WK.view='pick';renderWalk()`); await sleep(150);
      check(name+': the path cards fit', await ev(`[...document.querySelectorAll('#wkPaths .wk-card')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})&&document.documentElement.scrollWidth<=innerWidth+1`));
      await shot('W11-'+name.replace(/ /g,'-')+'-paths');
      await ev(`wkStart('meadow')`); await sleep(150);
      check(name+': the buddy, the pet and the sniff spot are all on screen; 👣 is big enough', await ev(`(()=>{document.querySelector('#wkSpot').classList.remove('hidden');const s=document.querySelector('#wkScene').getBoundingClientRect(),in_=e=>{const r=e.getBoundingClientRect();return r.left>=s.left-1&&r.right<=s.right+1&&r.top>=s.top-1&&r.bottom<=s.bottom+1;};const g=document.querySelector('#wkGo').getBoundingClientRect();const ok=in_(document.querySelector('.wk-buddy image'))&&in_(document.querySelector('#wkPet'))&&in_(document.querySelector('#wkSpot .wk-prop'))&&g.height>=48&&g.width>=48&&g.right<=innerWidth+1;document.querySelector('#wkSpot').classList.add('hidden');return ok;})()`));
      await shot('W11-'+name.replace(/ /g,'-')+'-walk');
      await ev(`WK.view='book';renderWalk()`); await sleep(100);
      check(name+': the finds book fits', await ev(`[...document.querySelectorAll('#wkBook .wk-bt')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=48;})`));
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`P().easy=true;applyEasy();show('walk');wkStart('meadow')`); await sleep(100);
    check('Easy mode: a short tip, a bigger 👣', await ev(`document.querySelector('#wkTip').textContent==='Hold 👣'&&document.querySelector('#wkGo').getBoundingClientRect().height>=70`));
    await ev(`P().easy=false;applyEasy();show('room')`);
    // stickers
    check('3 new stickers on the 🪞 Room & Style page: Walk Buddy, Collector, Treasure Hunter', await ev(`['petWalk1','petWalkPath','petWalkAll'].every(id=>(s=>s&&s.page==='room')(STICKERS.find(s=>s.id===id)))`));
    check('…Walk Buddy and Collector are done (the pond is full), Treasure Hunter not yet', await ev(`stkDone(P(),STICKERS.find(s=>s.id==='petWalk1'))&&stkDone(P(),STICKERS.find(s=>s.id==='petWalkPath'))&&!stkDone(P(),STICKERS.find(s=>s.id==='petWalkAll'))`));
    // backups
    const wkB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(wkB)});d.version=35;d.profiles.forEach(p=>{delete p.walk;delete p.stats.petWalks;delete p.stats.finds;});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.54 backup restores with no walks', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.walk.finds.length===0&&p.stats.petWalks===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(wkB)})`); await sleep(400);
    check('a v1.55 backup keeps the finds and the jar', await ev(`DB.profiles.some(p=>p.walk.finds.length>=13&&p.stats.petWalks===1&&allItems(p).some(i=>i.type==='jarPond'))`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(wkB)});d.profiles[0].walk={path:5,finds:['daisy',7,'daisy','nope']};d.profiles[0].stats.finds='x';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd walk data is made safe (unknown finds are ignored by the book and stickers)', await ev(`(p=>p.walk.path==='meadow'&&p.walk.finds.join()==='daisy,nope'&&p.stats.finds===0&&wkHave(p,'meadow')===1)(DB.profiles[0])`));
    await ev(`closeModal();doRestore(${JSON.stringify(wkB)})`); await sleep(400);
    await ev(`closeModal();{const p=P();p.pet.kind=wkSaved.kind;p.pet.hearts=JSON.parse(wkSaved.hearts);p.coins=wkSaved.coins;save();}WK_TEST_FAST=false;stkPaused=false;goRoom(1);show('room')`);
    check('v1.55 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.55')`));
  }

  console.log('Curve Balls (v1.56)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||4000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    // Math.random walks through a fixed list, so the keeper's choices are known.
    await ev(`window._rand2=Math.random;window._seq=a=>{let i=0;Math.random=()=>a[i++%a.length];};stkPaused=true`);
    await ev(`(()=>{const p=P();window._cbSaved={level:p.soccer.level,mode:p.soccer.mode,coins:p.coins,best:JSON.stringify(p.soccer.best)};p.soccer.level='hard';p.soccer.mode='kick';show('soccer');})()`); await sleep(400);
    check('the tip says to bend the swipe', await ev(`document.querySelector('#socTip').textContent.includes('curve')&&document.querySelector('#socTip').textContent.includes('Flap')`));
    check('skill: no curve = 0, a big curve = 1; a tap = a little power, a hard flick = 1', await ev(`(n=>(a=>a.fc===0&&n(a.fp,0.25))(socSkill(1,0))&&(a=>a.fc===1&&a.fp===1)(socSkill(1.8,-0.4))&&n(socSkill(1,0.15).fc,0.5))((x,y)=>Math.abs(x-y)<1e-9)`));
    const kick=async(seq,u,curve)=>{await waitFor(`SOC.state==='aim'`);await ev(`_seq(${JSON.stringify(seq)});socShoot(${u},0.5,1,${curve})`);
      await waitFor(`SOC.state==='result'`);return ev(`JSON.stringify({res:SOC.shot.res,fooled:SOC.shot.fooled,dive:SOC.shot.dive,msg:document.querySelector('#socMsg').textContent})`).then(JSON.parse);};
    // roll 0.45: below Flap's read for a straight tap (0.6 × 0.9625), above it for a big curve (0.6 × 0.6625), so Flap stays in the middle
    let k=await kick([0.45],0.3,0);
    check('a straight shot Flap reads is saved', k.res==='saved'&&!k.fooled&&k.dive>0.2, k);
    k=await kick([0.45],0.3,0.3);
    check('the same roll with a big curve: Flap misreads it and the ball goes in', k.res==='goal'&&!k.fooled&&k.dive===0, k);
    // roll 0.99, then 0.1: not read, then fooled by the curve (0.1 < 0.5): dives the wrong way
    k=await kick([0.99,0.1,0.5],0.3,0.3);
    check('a big curve sends Flap the wrong way: "Curve ball!"', k.res==='goal'&&k.fooled&&k.dive===-0.32&&k.msg.includes('Curve ball'), k);
    k=await kick([0.99,0.1,0.5],0.3,0);
    check('a straight shot never fools Flap (it guesses a side as before)', k.res==='saved'&&!k.fooled&&k.dive===0.32, k);
    k=await kick([0.99,0.1,0.5],0.04,-0.3);
    check('a curve down the middle sends Flap away from the bend', k.res==='goal'&&k.fooled&&k.dive===0.32, k);
    await waitFor(`SOC.state==='done'`);
    await ev(`closeModal();Math.random=window._rand2;(()=>{const p=P(),s=window._cbSaved;p.soccer.level=s.level;p.soccer.mode=s.mode;p.coins=s.coins;p.soccer.best=JSON.parse(s.best);save();})();stkPaused=false;show('room')`);
    check('v1.56 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.56')`));
    check('v1.57 (Brain Games Free Play coins) is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.57')`));
  }

  console.log('Content Pack 5 (v1.58): finish the outfits');
  {
    await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();show('room');goRoom(1)`); await sleep(200);
    const p5Saved=await ev(`JSON.stringify({look:P().look,coins:P().coins,owned:P().owned,stickers:P().stickers})`);
    const p5Clothes=JSON.parse(await ev(`JSON.stringify(Object.entries(CLOSET).flatMap(([c,v])=>v.items.filter(i=>i.p5).map(i=>[c,i.id])))`));
    check('26 new clothes (25 + the v1.66 Shark Pants), each with a real theme chip (and no other pack field)', p5Clothes.length===26&&await ev(`Object.values(CLOSET).every(c=>c.items.filter(i=>i.p5).every(i=>THEMES[i.p5]&&!i.p2&&!i.p3&&!i.p4))`), p5Clothes.length);
    check('every new piece draws on every buddy, with no broken numbers, as strict XML', await ev(`${JSON.stringify(p5Clothes)}.every(([c,id])=>Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return s.length>500&&!/NaN|undefined/.test(s)&&!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror');}))`));
    check('nothing says "boy" or "girl", every price is 10–40, every piece is on a photocard row', await ev(`${JSON.stringify(p5Clothes)}.every(([c,id])=>{const i=CLOSET[c].items.find(x=>x.id===id);return !/\\b(boy|girl)s?\\b/i.test(i.name)&&i.price>=10&&i.price<=40&&Object.values(CARD_TAGS).some(t=>t.includes(c+':'+id));})`));
    check('10 outfits; each names real clothes, one piece per tab, and has a Pack 5 piece', await ev(`(()=>{const S=Object.values(P5_SETS);return S.length===10&&S.every(s=>{const its=s.keys.map(k=>{const [c,i]=k.split(':');return CLOSET[c]&&CLOSET[c].items.find(x=>x.id===i);});return its.every(Boolean)&&new Set(s.keys.map(k=>k.split(':')[0])).size===s.keys.length&&its.some(i=>i.p5);});})()`));
    check('every piece of an outfit shares one theme chip, so the chip finds the whole outfit', await ev(`Object.values(P5_SETS).every(s=>{const ts=s.keys.map(k=>{const [c,i]=k.split(':');return themesOf(k,CLOSET[c].items.find(x=>x.id===i));});return ts[0].some(t=>ts.every(l=>l.includes(t)));})`));
    await ev(`themePick.closet='all';show('closet')`); await sleep(150);
    const p5Missing=[];
    for(const [c,i] of p5Clothes){await ev(`document.querySelector('[data-cat=${c}]').click()`); if(!(await ev(`!!document.querySelector('#closetGrid [data-id=${i}] svg')`))) p5Missing.push(c+':'+i);}
    check('the Closet lists all 25 new pieces', p5Missing.length===0, p5Missing);
    const chip=async(cat,th)=>{await ev(`document.querySelector('[data-cat=${cat}]').click()`); await sleep(50); await ev(`document.querySelector('#closetGrid [data-theme=${th}]').click()`); await sleep(80);
      return ev(`[...document.querySelectorAll('#closetGrid .tile')].map(t=>t.dataset.id).sort().join()`);};
    let got=await chip('top','ride'); check('🚗 Ride tops: Fire Rescue Jacket, Racing Jacket, Builder Vest', got==='fireTop,racingJacket,safetyVest', got);
    await shot('P0-pack5-ride-tops');
    got=await chip('shoes','hero'); check('🤖 Hero shoes: Hero Boots, Robot Boots, Shark Slippers', got==='heroBoots,robotBoots,sharkSlippers', got);
    got=await chip('legs','stage'); check('🎤 Stage now has leg warmers', got==='starLegs', got);
    got=await chip('bottom','cozy'); check('🍵 Cozy now has bottoms', got==='pjPants', got);
    got=await chip('shoes','emo'); check('🦇 Emo shoes: Platform Boots and Checker Sneakers', got==='boots,checkKicks', got);
    await ev(`themePick.closet='all';P().coins=200;document.querySelector('[data-cat=top]').click()`); await sleep(80);
    await ev(`document.querySelector('#closetGrid [data-id=racingJacket]').click()`); await ev(`${mbtn('Yes')}.click()`); await sleep(150);
    check('bought and wearing the Racing Jacket (20)', await ev(`P().look.top==='racingJacket'&&P().owned.includes('top:racingJacket')&&P().coins===180`), await ev('P().coins'));
    // each finished outfit on a different buddy
    const kinds=await ev('Object.keys(BUDDIES)'), furs=['white','pink','black','mint','cocoa','sky','ginger','lavender','stone','white'];
    let n=0;
    for(const id of await ev('Object.keys(P5_SETS)')){
      await ev(`(()=>{const L=Object.assign({},DEFAULT_LOOK,{kind:'${kinds[n%kinds.length]}',fur:'${furs[n]}',hair:'none',top:'none',bottom:'none',legs:'none',arms:'none',shoes:'none',acc:'none'});P5_SETS.${id}.keys.forEach(k=>{const [c,i]=k.split(':');L[c]=i;});P().look=L;renderCloset();})()`);
      await sleep(80); await shot(`P${++n}-pack5-${id}`);
    }
    check('👠 Runway: the full race driver outfit fits Road Trip in 4 tabs', await ev(`(()=>{const L=Object.assign({},DEFAULT_LOOK);P5_SETS.racer.keys.forEach(k=>{const [c,i]=k.split(':');L[c]=i;});return rwMatches(rwCardOf('road'),L)>=4;})()`));
    check('👠 Runway: the robot outfit fits Hero Training in 5 tabs', await ev(`(()=>{const L=Object.assign({},DEFAULT_LOOK);P5_SETS.robot.keys.forEach(k=>{const [c,i]=k.split(':');L[c]=i;});return rwMatches(rwCardOf('hero'),L)>=5;})()`));

    console.log('Content Pack 5: stickers');
    check('3 new stickers on the Room & Style page', await ev(`['p5racer','p5fire','p5sets'].every(id=>STICKERS.some(s=>s.id===id&&s.page==='room'))`));
    await ev(`P().owned=P().owned.filter(k=>!Object.values(P5_SETS).some(s=>s.keys.includes(k)))`);
    check('no outfit pieces: 0 sets done', await ev(`p5SetsDone(P())===0&&p5SetHave(P(),'racer')===0`));
    await ev(`P().owned.push('top:racingJacket','bottom:racePants','arms:racingGloves')`);
    check('3 of 4 race driver pieces: not done yet', await ev(`p5SetHave(P(),'racer')===3&&p5SetsDone(P())===0`));
    await ev(`P().owned.push('acc:racingHelmet',...P5_SETS.fire.keys,...P5_SETS.builder.keys)`);
    check('race driver, firefighter and builder done: 3 sets', await ev(`p5SetsDone(P())===3`));
    const p5s0=await ev('P().coins');
    await ev(`stkPaused=false`); const p5Got=await ev(`checkStickers().map(s=>s.id).filter(id=>/^p5/.test(id)).sort().join()`); const p5s1=await ev('P().coins'); await ev(`stkPaused=true;closeModal()`);
    check('Pit Crew, Rescue Ready and Full Outfit arrive', p5Got==='p5fire,p5racer,p5sets', p5Got);
    check('...and they pay +2 each (with any other sticker that came at the same time)', p5s1>=p5s0+6&&(p5s1-p5s0)%2===0, [p5s0,p5s1]);
    await ev(`(()=>{const s=${p5Saved};const p=P();p.look=s.look;p.coins=s.coins;p.owned=s.owned;p.stickers=s.stickers;save();show('room');})()`);
    check('v1.58 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.58')`));
  }

  console.log('iPad + iPhone (v1.59)');
  {
    await ev(`closeModal();show('room');goRoom(1)`); await sleep(150);
    check('this desktop browser is not taken for an iPad or iPhone', await ev(`IS_IOS===false&&iosPicture('x')===false&&iosSaveFile('{}','x.json')===false`));
    check('off iOS, vibrate() is safe and adds no tap switch', await ev(`(vibrate(8),iosTick(8),!document.querySelector('.ios-tick'))`));
    // pretend to be iOS (IOS_FAKE): the tap switch, the share sheet and press-and-hold pictures
    await ev(`IOS_FAKE=true;iosTickAt=0;window._clicks=0;window._ch=()=>window._clicks++;document.addEventListener('click',window._ch)`);
    check('📳 on iOS: one hidden switch, flipped once per buzz (no faster than every 45 ms)', await ev(`(()=>{iosTick(8);iosTick(8);return document.querySelectorAll('.ios-tick').length===1&&document.querySelector('.ios-tick input').checked===true;})()`));
    await sleep(60); await ev(`iosTick(8)`);
    check('…the next buzz flips it back, and the room never sees those taps', await ev(`document.querySelector('.ios-tick input').checked===false&&window._clicks===0`), await ev('window._clicks'));
    await ev(`document.removeEventListener('click',window._ch)`);
    check('the switch is hidden and takes no taps', await ev(`(r=>getComputedStyle(document.querySelector('.ios-tick')).pointerEvents==='none'&&r.right<=0)(document.querySelector('.ios-tick').getBoundingClientRect())`));
    await ev(`window._shared=null;window._realShare=navigator.share;window._realCan=navigator.canShare;navigator.share=d=>{window._shared=d.files[0];return Promise.resolve();};navigator.canShare=()=>true;DB.settings.lastBackup=0;downloadFile('{"a":1}')`); await sleep(100);
    check('💾 on iOS the backup file goes to the share sheet (Save to Files), and counts as a backup', await ev(`!!window._shared&&/^hangout-room-backup-.*\\.json$/.test(window._shared.name)&&DB.settings.lastBackup>0`), await ev(`window._shared&&window._shared.name`));
    await ev(`navigator.share=d=>Promise.reject(Object.assign(new Error('x'),{name:'AbortError'}));DB.settings.lastBackup=0;downloadFile('{}')`); await sleep(80);
    check('closing the share sheet saves nothing and says nothing', await ev(`DB.settings.lastBackup===0`));
    await ev(`navigator.share=window._realShare;navigator.canShare=window._realCan`);
    await ev(`closeModal();snapRoom()`); await sleep(900);
    check('📷 on iOS the picture opens big, with how to save it (press and hold)', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody img.ios-pic')&&/Press and hold/.test(document.querySelector('#modalBody').textContent)`));
    check('…and the picture can be pressed and held (the iOS picture menu is allowed on it)', await ev(`getComputedStyle(document.querySelector('.ios-pic')).webkitTouchCallout!=='none'`), await ev(`getComputedStyle(document.querySelector('.ios-pic')).webkitTouchCallout`));
    await shot('IOS1-picture');
    await ev(`closeModal();IOS_FAKE=false;document.querySelectorAll('.ios-tick').forEach(e=>e.remove());iosTickEl=null`);
    // Read to me with a voice built into the device (speechSynthesis), faked here: the headless browser has no voices
    await ev(`window._spoke=[];window._realSS=window.speechSynthesis;webVoice={lang:'en-US',name:'Test Voice',localService:true};Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{cancel(){},speak(u){window._spoke.push(u.text);},getVoices(){return [];}}});DB.activeId=DB.profiles[0].id;P().speak=true;settingsModal()`); await sleep(100);
    check('🔊 with a built-in voice, Settings has Read to me', await ev(`canSpeak()&&!!document.querySelector('#sSpeak')`));
    await ev(`closeModal();window._spoke=[];document.querySelector('#littleBtn').click()`); await sleep(120);
    check('tapping a button speaks with the device voice (v1.70: 🧸 Play opens a screen that says what to do)', await ev(`window._spoke.join()===spkClean(SPK_FIXED.littleMenu)`), await ev('window._spoke'));
    await ev(`show('room');window._spoke=[];wbSay('FOX')`); await sleep(50);
    check('Word Builder 🔊 says the word with it', await ev(`window._spoke.join()==='fox'`), await ev('window._spoke'));
    check('only a voice that lives on the device is ever picked (never an online one)', await ev(`(()=>{const v=[{lang:'en-US',localService:false,name:'Online'},{lang:'en-GB',localService:true,name:'Local GB'}];Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{getVoices(){return v;}}});findWebVoice();const a=!!webVoice&&webVoice.name==='Local GB';v.length=1;findWebVoice();return a&&webVoice===null;})()`));
    await ev(`Object.defineProperty(window,'speechSynthesis',{configurable:true,value:window._realSS});findWebVoice();P().speak=null`);
    check('…and with no voice it is quiet again (no Read to me switch)', await ev(`!canSpeak()`));
    // Marble maze: iOS asks before the tilt sensor works
    await ev(`window._hadDOE=typeof window.DeviceOrientationEvent==='function';if(!window._hadDOE)window.DeviceOrientationEvent=function(){};window._askN=0;window.DeviceOrientationEvent.requestPermission=()=>{window._askN++;return Promise.resolve('granted');};MZ.tilt.asked='';MZ.tilt.seen=false;show('fidget');setFidTab('maze')`); await sleep(250);
    check('🧭 the maze shows 📱 Tilt (48 px+) when the device must ask first', await ev(`(b=>!!b&&b.getBoundingClientRect().height>=48)(document.querySelector('#mzAsk'))`));
    await shot('IOS2-maze-tilt');
    await ev(`document.querySelector('#mzAsk').click()`); await sleep(80);
    check('tapping it asks once, then the question goes (tilt readings take over)', await ev(`window._askN===1&&MZ.tilt.asked==='granted'&&!document.querySelector('#mzAsk')`));
    await ev(`delete window.DeviceOrientationEvent.requestPermission;if(!window._hadDOE)delete window.DeviceOrientationEvent;MZ.tilt.asked='';mzBar()`);
    check('no 📱 Tilt question where the browser does not ask (Android, desktop)', await ev(`!document.querySelector('#mzAsk')`), await ev(`[window._hadDOE,typeof window.DeviceOrientationEvent,mzAskTilt()]`));
    await ev(`show('room')`); await sleep(100);
    check('v1.59 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.59')`));
  }

  console.log('Ball Field: Batting (v1.60)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||5000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();show('room');goRoom(3)`); await sleep(250);
    const bfSaved=await ev(`JSON.stringify({coins:P().coins,look:P().look,owned:P().owned,ball:P().ball,stats:P().stats,room3:P().room3.items})`);
    check('save version 37; every room starts the Ball Field on ⚾ Bat, Easy, no bests or prizes', await ev(`DB_VERSION>=37&&DB.profiles.every(p=>p.ball.mode==='bat'&&p.ball.bat.level==='easy'&&p.ball.bat.best.hard===0&&p.ball.bat.prizes.length===0&&p.ball.catch.level==='easy'&&p.ball.derby.cur==='d1'&&p.ball.derby.done.length===0&&p.stats.hits===0&&p.stats.homers===0)`));
    check('the Backyard has the ⚾ bat rack (Read to me: Ball field, I Spy: Bat Rack), recolorable', await ev(`!!document.querySelector('#roomSvg [data-hot=ballfield][data-piece=rack]')&&HOT_WORDS.ballfield==='Ball field'&&SPY_FURN.ballfield==='Bat Rack'&&FURN_PIECES.rack.room===3`));
    check('the rack is not hidden behind the buddy or the chalkboard (tapping its middle finds it)', await ev(`(()=>{const r=document.querySelector('#roomSvg [data-hot=ballfield]').getBoundingClientRect();const e=document.elementFromPoint(r.left+r.width/2,r.top+r.height*0.6);return !!e&&!!e.closest('[data-hot=ballfield]');})()`));
    await shot('BF0-backyard-rack');
    await ev(`P().easy=true;applyEasy();renderRoom()`); await sleep(100); await shot('BF0b-backyard-rack-easy-signs'); await ev(`P().easy=false;applyEasy();renderRoom()`);
    await ev(`document.querySelector('#roomSvg [data-hot=ballfield]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(400);
    check('tapping the rack opens the Ball Field; the main loop runs there', await ev(`cur==='ball'&&loopOn&&LOOP_SCREENS.includes('ball')`));
    check('⚾ Bat is on, Pip / Rocco / Hoot on the level tabs, the tip names Pip', await ev(`document.querySelector('#bfTabs [data-mode=bat]').classList.contains('on')&&[...document.querySelectorAll('#bfTabs [data-lvl] i')].map(i=>i.textContent).join('')==='🐧🦝🦉'&&document.querySelector('#bfTip').textContent.includes('Pip')&&BF.state==='ready'`));
    check('6 empty dots and the best score', await ev(`document.querySelectorAll('#bfScore .dot').length===6&&document.querySelector('#bfScore .best').textContent.includes('0/6')`));
    await sleep(300); await shot('BF1-ready');

    console.log('Ball Field: the rules');
    check('right on time = a home run; a bit early goes left, a bit late goes right; then foul; then miss', await ev(`(()=>{const j=d=>bfJudge('easy',d,false);return j(0).res==='homer'&&j(-0.1).res==='hit'&&j(-0.1).ang<0&&j(0.1).ang>0&&j(0.2).res==='foul'&&j(-0.3).res==='miss'&&j(0.3).res==='miss';})()`));
    check('the windows get smaller on harder levels, and Easy mode makes them wider', await ev(`(()=>{const W=['easy','medium','hard'].map(l=>BAT_PITCHERS[l].win);return W.every(w=>w[0]<w[1]&&w[1]<w[2])&&[0,1,2].every(i=>W[0][i]>W[1][i]&&W[1][i]>W[2][i])&&bfJudge('hard',0.08,true).res==='hit'&&bfJudge('hard',0.08,false).res==='foul';})()`));
    check('a hit never goes foul, a foul always does (left or right of the lines)', await ev(`['easy','medium','hard'].every(l=>{const w=BAT_PITCHERS[l].win;for(let d=-w[2];d<=w[2];d+=0.005){const j=bfJudge(l,d,false);if(j.res!=='foul'&&Math.abs(j.ang)>0.9)return false;if(j.res==='foul'&&Math.abs(j.ang)<1.1)return false;}return true;})`));
    check('18 fixed pitches per level; never faster than 0.7 s; Easy is all slow and straight; Hard has floaters and curves', await ev(`['easy','medium','hard'].every(l=>BAT_PITCHES[l].length===18&&BAT_PITCHES[l].every(([T,k,x])=>T>=0.7&&T<=1.6&&[0,1,2].includes(k)&&Math.abs(x)<=0.4))&&BAT_PITCHES.easy.every(([T,k])=>T>=1.5&&k===0)&&BAT_PITCHES.hard.some(p=>p[1]===1)&&BAT_PITCHES.hard.some(p=>p[1]===2)`));
    check('every pitch flies inside the field and reaches her bat at the plate (so every pitch can be hit)', await ev(`(()=>{const g=BF.G;return !!g&&['easy','medium','hard'].every(l=>BAT_PITCHES[l].every(([T,kind,x])=>{const s={T,kind,x};for(let e=0;e<=1;e+=0.05){const b=bfPitchPt(g,s,e);if(!(b.x>0&&b.x<g.W&&b.y>0&&b.y<g.H&&b.r>0))return false;}const c=bfPitchPt(g,s,1);return Math.abs(c.y-g.handY)<1&&Math.abs(c.x-g.cx)<g.bw*0.15;}));})()`));
    check('the bat in her hand reaches the plate (the buddy stands just left of it)', await ev(`(()=>{const g=BF.G,r=document.querySelector('#bfMascot').getBoundingClientRect(),cv=document.querySelector('#bfCv').getBoundingClientRect();const tip=r.left-cv.left+r.width*(166+110)/200;return Math.abs(tip-g.cx)<g.bw*0.25&&r.left>=cv.left;})()`));

    console.log('Ball Field: play');
    // pitch = tap; wait for the throw; then swing at a set moment (d seconds from right on time)
    const pitch=async d=>{await waitFor(`BF.state==='ready'`); await ev(`bfTap()`); await waitFor(`BF.state==='pitch'`);
      if(d===null){await waitFor(`BF.state==='result'`,4000);} else {await ev(`BF.t=BF.pitch.T+(${d});bfTap()`); await waitFor(`BF.state==='result'`,4000);}
      return ev(`JSON.stringify({ang:BF.fly?BF.fly.ang:null,res:BF.res[BF.res.length-1],msg:document.querySelector('#bfMsg').textContent,coins:P().coins})`).then(JSON.parse);};
    const c0=await ev('P().coins');
    check('a tap starts the wind-up (a tap during it does nothing)', await ev(`(bfTap(),BF.state==='wind'&&(bfTap(),BF.state==='wind'))`));
    await waitFor(`BF.state==='pitch'`); await sleep(200); await shot('BF2-pitch');
    await ev(`BF.t=BF.pitch.T;bfTap()`); await sleep(500); await shot('BF3-homer-flying');
    await waitFor(`BF.state==='result'`);
    let k=await ev(`JSON.stringify({res:BF.res[0],msg:document.querySelector('#bfMsg').textContent,coins:P().coins})`).then(JSON.parse);
    check('right on time: ⭐ HOME RUN! +3 (1 a hit on Easy, +2 for a home run)', k.res==='homer'&&k.msg.includes('HOME RUN')&&k.coins===c0+3, [k,c0]);
    check('…counted: 1 hit, 1 home run, a ⭐ dot', await ev(`P().stats.hits===1&&P().stats.homers===1&&document.querySelector('#bfScore .dot').textContent==='⭐'`));
    k=await pitch(-0.1); check('a bit early: a hit to the left (+1)', k.res==='hit'&&k.ang<0&&k.coins===c0+4, k);
    k=await pitch(null); check('no swing: "It went by!", nothing lost', k.res===false&&k.msg.includes('went by')&&k.coins===c0+4, k);
    k=await pitch(0.2); check('late: a foul ball (no coins)', k.res===false&&k.msg.includes('Foul')&&k.coins===c0+4, k);
    k=await pitch(-0.4); check('much too early: a miss, "Too early!"', k.res===false&&k.msg.includes('Too early')&&k.coins===c0+4, k);
    await ev(`P().look.acc='ballCap';P().look.top='ballTee';renderBall()`); await sleep(100);
    check('⚾ team kit (cap + tee): the badge shows, and a new game starts', await ev(`hasBallKit(P())&&!document.querySelector('#bfKit').classList.contains('hidden')&&BF.res.length===0`));
    await ev(`P().ball.bat.pay={day:'',n:0}`); // a fresh daily allowance (v1.67)
    const c1=await ev('P().coins');
    k=await pitch(0.1); check('a hit with the kit on pays +2 (+1 for the kit)', k.res==='hit'&&k.coins===c1+2, [k,c1]);
    for(let i=0;i<5;i++) await pitch(0);
    await waitFor(`BF.state==='done'`);
    check('6/6: Perfect game box, +5, best 6/6 on Easy, the Bronze Bat in the Backyard', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#modalBody').textContent.includes('Bronze Bat')&&P().ball.bat.best.easy===6&&P().ball.bat.prizes.join()==='easy'&&P().room3.items.filter(i=>i.type==='batBronze').length===1`));
    check('…and the coins add up: 6 hits with the kit and 5 home runs (22) stop at the 20 for the day, then +5 for the first perfect (v1.67)', await ev(`P().coins===${c1}+25&&P().ball.bat.pay.n===20`), [await ev('P().coins'),c1]);
    await shot('BF4-perfect');
    await ev(`${mb('Play again')}.click()`); await sleep(100);
    check('Play again: a new game with the next pitches', await ev(`BF.state==='ready'&&BF.res.length===0&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(`P().ball.bat.best.easy=6;giveBats()`);
    check('the Bronze Bat is given only once', await ev(`P().room3.items.filter(i=>i.type==='batBronze').length===1`));
    await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(100);
    check('Hard: Hoot pitches, saved', await ev(`P().ball.bat.level==='hard'&&document.querySelector('#bfTip').textContent.includes('Hoot')&&document.querySelector('#bfTabs [data-lvl=hard]').classList.contains('on')`));
    await ev(`bfTap()`); await waitFor(`BF.state==='pitch'`); await sleep(150); await shot('BF5-hard-pitch'); await waitFor(`BF.state==='result'`,4000);
    await ev(`document.querySelector('#bfTabs [data-lvl=medium]').click()`); await sleep(200); await shot('BF6-medium');
    check('Android Back from the Ball Field goes to the Backyard', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===3`));
    check('leaving stops the game and the loop', await ev(`BF.state==='off'`)&&await waitFor(`!loopOn`,1000));
    await ev(`P().easy=true;show('ball')`); await sleep(200);
    check('Easy mode opens on Easy (Pip)', await ev(`P().ball.bat.level==='easy'&&document.querySelector('#bfTip').textContent.includes('Pip')`));
    await ev(`bfTap()`); await waitFor(`BF.state==='pitch'`); await ev(`BF.t=BF.pitch.T-0.05`); await sleep(40); await shot('BF7-easy-swing-now');
    await waitFor(`BF.state==='result'`,4000);
    await ev(`P().easy=false;show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await ev(`show('ball')`); await sleep(400);
    check('phone: the tabs fit, the buddy is on screen, and the field fits', await ev(`(()=>{const t=document.querySelector('#bfTabs'),m=document.querySelector('#bfMascot').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&m.left>=0&&m.right<=innerWidth&&m.height>60;})()`));
    await shot('BF8-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room')`); await sleep(200);

    console.log('Ball Field: clothes, decorations, prizes, stickers');
    const bfClothes=[['acc','ballCap'],['top','ballTee'],['bottom','ballPants'],['legs','ballSocks']];
    check('4 baseball clothes, each drawn on every buddy as strict XML, 10–40 coins, ⚽ Sport chip and a photocard row', await ev(`${JSON.stringify(bfClothes)}.every(([c,id])=>{const i=CLOSET[c].items.find(x=>x.id===id);return i&&i.price>=10&&i.price<=40&&themesOf(c+':'+id,i).includes('sport')&&CARD_TAGS.sporty.includes(c+':'+id)&&Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return !new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror')&&!/NaN|undefined/.test(s);});})`));
    check('4 decorations for sale (⚽ Sport) and 3 bat prizes (never in the Shop), all strict XML', await ev(`['homePlate','ballBucket','ballScoreboard','ballLamp'].every(k=>DECOR[k]&&!DECOR[k].award&&DECOR[k].price>=10&&DECOR[k].price<=40&&themesOf('decor:'+k,DECOR[k]).includes('sport'))&&Object.values(BATS).every(k=>DECOR[k].award)&&[...Object.values(BATS),'homePlate','ballBucket','ballScoreboard','ballLamp'].every(k=>!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR[k].d()+'</svg>','image/svg+xml').querySelector('parsererror'))&&!!NIGHT_GLOW.ballLamp`));
    check('the bats stand in the Backyard at their own spots', await ev(`Object.values(BATS).every(k=>TROPHY_SPOTS[k]&&TROPHY_SPOTS[k].x>=60&&TROPHY_SPOTS[k].x<=960)`));
    await ev(`(()=>{const p=P();['batSilver','batGold'].forEach(t=>p.room3.items.push(Object.assign({uid:uid(),type:t,placed:true},spot(t))));p.room3.items.push({uid:uid(),type:'ballScoreboard',x:300,y:600,placed:true},{uid:uid(),type:'homePlate',x:500,y:680,placed:true});goRoom(3);renderRoom();})()`); await sleep(150);
    await shot('BF9-backyard-prizes');
    check('3 new stickers on the ⚽ Sports page: First Hit, Home Run!, Perfect Game', await ev(`STK_PAGES.soccer.name==='Sports'&&['hit1','homer1','batPerfect'].every(id=>(s=>s&&s.page==='soccer')(STICKERS.find(s=>s.id===id)))`));
    const s0=await ev('P().coins');
    await ev(`stkPaused=false`); const got=await ev(`checkStickers().map(s=>s.id).filter(id=>['hit1','homer1','batPerfect'].includes(id)).sort().join()`); await ev(`stkPaused=true;closeModal()`);
    check('…and they arrive after the games above', got==='batPerfect,hit1,homer1', got);
    await ev(`P().coins=${s0}`);

    console.log('Ball Field: backups');
    const bfB=await ev(`JSON.stringify(DB)`);
    await ev(`(()=>{const d=JSON.parse(${JSON.stringify(bfB)});d.version=36;d.profiles.forEach(p=>{delete p.ball;['hits','homers','catches','derbies'].forEach(k=>delete p.stats[k]);});doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('a v1.59 backup restores with a fresh Ball Field', await ev(`DB.version===DB_VERSION&&DB.profiles.every(p=>p.ball.mode==='bat'&&p.ball.bat.best.easy===0&&p.stats.hits===0)`));
    await ev(`closeModal();doRestore(${JSON.stringify(bfB)})`); await sleep(400);
    check('a v1.60 backup keeps the bests, the prize and the hits', await ev(`DB.profiles.some(p=>p.ball.bat.best.easy===6&&p.ball.bat.prizes.includes('easy')&&p.stats.hits>=7&&p.stats.homers>=6)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(bfB)});d.profiles[0].ball={mode:'golf',bat:{level:'max',best:{easy:'x',hard:-3},prizes:['easy','easy','gold',4]},catch:7,derby:{cur:5,done:['d1',3,'d1'],pay:'x'}};d.profiles[0].stats.hits='lots';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd Ball Field data is made safe', await ev(`(b=>b.mode==='bat'&&b.bat.level==='easy'&&b.bat.best.easy===0&&b.bat.best.hard===0&&b.bat.prizes.join()==='easy'&&b.catch.level==='easy'&&b.derby.cur==='d1'&&b.derby.done.join()==='d1'&&b.derby.pay.n===0&&DB.profiles[0].stats.hits===0)(DB.profiles[0].ball)`));
    await ev(`closeModal();doRestore(${JSON.stringify(bfB)})`); await sleep(400);
    await ev(`closeModal();(()=>{const s=${bfSaved};const p=P();p.coins=s.coins;p.look=s.look;p.owned=s.owned;p.ball=s.ball;p.stats=s.stats;p.room3.items=s.room3;save();})();stkPaused=false;show('room');goRoom(1)`);
    check('v1.60 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.60')`));
  }

  console.log('Ball Field: 🧤 Catch (v1.61)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||5000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();show('room');goRoom(3)`); await sleep(200);
    const ctSaved=await ev(`JSON.stringify({coins:P().coins,look:P().look,ball:P().ball,stats:P().stats,room3:P().room3.items})`);
    await ev(`P().ball.mode='bat';show('ball')`); await sleep(300);
    check('the Ball Field has ⚾ Bat and 🧤 Catch tabs', await ev(`!!document.querySelector('#bfTabs [data-mode=bat]')&&!!document.querySelector('#bfTabs [data-mode=catch]')`));
    await ev(`document.querySelector('#bfTabs [data-mode=catch]').click()`); await sleep(300);
    check('🧤 Catch: saved, the title changes, Tilly / Momo / Zippy on the tabs, the glove instead of the bat', await ev(`P().ball.mode==='catch'&&document.querySelector('#bfTitle').textContent.includes('Catch')&&[...document.querySelectorAll('#bfTabs [data-lvl] i')].map(i=>i.textContent).join('')==='🐢🐨🦓'&&!!document.querySelector('#bfMascot .ct-glove')&&!document.querySelector('#bfMascot .bf-bat')&&BF.state==='off'&&CT.state==='ready'`));
    check('5 empty dots; the tip names Tilly', await ev(`document.querySelectorAll('#bfScore .dot').length===5&&document.querySelector('#bfTip').textContent.includes('Tilly')`));
    await sleep(200); await shot('CT1-ready');

    console.log('Ball Field: Catch rules');
    check('15 fixed hits per level, all inside the field, every kind used, never faster than 0.9 s', await ev(`['easy','medium','hard'].every(l=>CATCH_HITS[l].length===15&&CATCH_HITS[l].every(([u,T,k])=>Math.abs(u)<=CT_U&&T>=0.9&&T<=2.6&&[0,1,2,3].includes(k)))&&[0,1,2,3].every(k=>CATCH_HITS.hard.some(h=>h[2]===k))`));
    check('every hit can be caught, even running from the farthest corner (Medium and Hard: also from in or back)', await ev(`['easy','medium','hard'].every(l=>CATCH_HITS[l].every(h=>[-CT_U,CT_U].every(fu=>(CATCH_HITTERS[l].depth?[0,1]:[0]).every(fv=>ctCanCatch(l,fu,fv,h)))))`));
    check('since v1.63 Medium and Hard are tight: from the worst corner, every hit leaves 0.1 to 0.55 s to spare (unless it is as slow as its kind allows)', await ev(`['medium','hard'].every(l=>{const c=CATCH_HITTERS[l],m=0.55;return CATCH_HITS[l].every(([u,T,k,v])=>{let w=0;for(const fu of [-CT_U,CT_U])for(const fv of [0,1])w=Math.max(w,Math.max(0,ctDist(u,v,fu,fv)-c.reach)/c.speed+0.25);return T-w>=0.1-1e-9&&(T-w<=m+1e-9||T===[1.2,0.95,1.5,1.2][k]);});})`));
    check('Easy hits stay on her line; Medium and Hard come down near and far (v 0..1, both ends used)', await ev(`CATCH_HITS.easy.every(h=>!h[3])&&!CATCH_HITTERS.easy.depth&&['medium','hard'].every(l=>CATCH_HITTERS[l].depth&&CATCH_HITS[l].every(h=>h[3]>=0&&h[3]<=1)&&CATCH_HITS[l].some(h=>h[3]>=0.8)&&CATCH_HITS[l].some(h=>h[3]<=0.2))`));
    check('harder hitters: faster hits than Easy, a smaller glove; standing still in the middle catches at most 1 of 15 on Medium and Hard', await ev(`(()=>{const avg=l=>CATCH_HITS[l].reduce((a,h)=>a+h[1],0)/15;return avg('easy')>avg('medium')&&avg('easy')>avg('hard')&&CATCH_HITTERS.easy.reach>CATCH_HITTERS.medium.reach&&CATCH_HITTERS.medium.reach>CATCH_HITTERS.hard.reach&&['medium','hard'].every(l=>CATCH_HITS[l].filter(h=>ctCaught(h[0],h[3],0,0.5,CATCH_HITTERS[l].reach)).length<=1);})()`));
    check('every hit flies inside the canvas from home plate to her line', await ev(`(()=>{const g=BF.G;return !!g&&['easy','medium','hard'].every(l=>CATCH_HITS[l].every(([u,T,kind,v])=>{for(let e=0;e<=1;e+=0.05){const b=ctBallPt(g,{u,T,kind,v:v||0},e);if(!(b.x>0&&b.x<g.W&&b.y>0&&b.y<g.H&&b.r>0))return false;}return true;}));})()`));

    console.log('Ball Field: Catch play');
    const cv=await ev(`(()=>{const r=document.querySelector('#bfCv').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
    // touch the canvas at u (where the buddy should run), then hold until the ball comes down
    const at=u=>ev(`BF.G.cx+(${u})*BF.G.k`).then(x=>cv.x+x);
    const c0=await ev('P().coins');
    let x=await at(0); await mouse('mousePressed',x,cv.y+cv.h*0.8); await mouse('mouseReleased',x,cv.y+cv.h*0.8);
    check('a tap starts the hit (Tilly tosses and swings)', await ev(`CT.state==='wind'&&CT.hit.u===CATCH_HITS.easy[0][0]`));
    await waitFor(`CT.state==='fly'`); await sleep(500); await shot('CT2-fly');
    await waitFor(`CT.state==='result'`,4000);
    check('standing on the ring: Great catch! +1, a 🧤 dot, the ball in the glove', await ev(`CT.res[0]===true&&P().coins===${c0}+1&&P().stats.catches===1&&document.querySelector('#bfScore .dot').textContent==='🧤'&&CT.caughtAt!=null`));
    await shot('CT3-caught');
    // hit 2 lands at u=0.4: drag there while it flies
    await waitFor(`CT.state==='ready'`,3000);
    x=await at(0); await mouse('mousePressed',x,cv.y+cv.h*0.8); const x2=await at(0.4);
    for(let i=1;i<=6;i++) await mouse('mouseMoved',x+(x2-x)*i/6,cv.y+cv.h*0.8);
    await waitFor(`CT.state==='result'`,5000); await mouse('mouseReleased',x2,cv.y+cv.h*0.8);
    check('dragging to the right ring: caught (+1)', await ev(`CT.res[1]===true&&P().coins===${c0}+2&&Math.abs(CT.bu-0.4)<0.05`), await ev('CT.bu'));
    // hit 3 lands at u=-0.4: run the other way (too far) and miss
    await waitFor(`CT.state==='ready'`,3000);
    x=await at(0.85); await mouse('mousePressed',x,cv.y+cv.h*0.8);
    await waitFor(`CT.state==='result'`,5000); await mouse('mouseReleased',x,cv.y+cv.h*0.8);
    check('running the wrong way: "Missed it!", a ✖ dot, no coins lost', await ev(`CT.res[2]===false&&P().coins===${c0}+2&&document.querySelector('#bfMsg').textContent.includes('Missed')`));
    await sleep(300); await shot('CT4-missed');
    await ev(`P().look.acc='ballCap';P().look.legs='ballSocks';renderBall()`); await sleep(100);
    check('a new game when the kit goes on; the badge shows', await ev(`CT.state==='ready'&&CT.res.length===0&&!document.querySelector('#bfKit').classList.contains('hidden')`));
    // a perfect game: put the buddy under each hit (the finger follows the hit's ring)
    const c1=await ev('P().coins');
    for(let i=0;i<5;i++){await waitFor(`CT.state==='ready'`,3000); await ev(`(()=>{const e={pointerId:7,clientX:0};ctDown(e);CT.down=null;})()`); await ev(`CT.tx=CT.hit.u`); await waitFor(`CT.state==='result'||CT.state==='done'`,5000);}
    await waitFor(`CT.state==='done'`,4000);
    check('5/5 with the kit: each catch +2, +5 perfect, best 5/5 on Easy, the Bronze Pennant on the fence', await ev(`P().coins===${c1}+5*2+5&&P().ball.catch.best.easy===5&&P().ball.catch.prizes.join()==='easy'&&P().room3.items.filter(i=>i.type==='pennantBronze').length===1&&document.querySelector('#modalBody').textContent.includes('Bronze Pennant')`), [await ev('P().coins'),c1]);
    await shot('CT5-perfect');
    await ev(`${mb('Play again')}.click()`); await sleep(100);
    check('Play again: a new catch game', await ev(`CT.state==='ready'&&CT.res.length===0`));
    check('the pennant is given only once; batting bests and bats are untouched', await ev(`(givePennantPrizes(),P().room3.items.filter(i=>i.type==='pennantBronze').length===1)&&P().ball.bat.prizes.length===JSON.parse(${JSON.stringify(ctSaved)}).ball.bat.prizes.length`));
    await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(100);
    check('Hard: Zippy bats, saved per game (batting keeps its own level)', await ev(`P().ball.catch.level==='hard'&&document.querySelector('#bfTip').textContent.includes('Zippy')`));
    await ev(`ctDown({pointerId:8,clientX:0});CT.down=null`); await waitFor(`CT.state==='fly'`); await sleep(400); await shot('CT6-hard-fly'); await waitFor(`CT.state==='result'`,4000);
    console.log('Ball Field: Catch near and far (v1.63)');
    await waitFor(`CT.state!=='fly'&&CT.state!=='wind'`,4000); await ev(`ctNewGame()`);
    check('Hard: the buddy starts half way in; the tip says to watch the shadow', await ev(`CT.bv===0.5&&CT.tv===0.5&&document.querySelector('#bfTip').textContent.includes('Zippy')`));
    const wBack=await ev(`(CT.state='fly',CT.hit={u:0,T:99,kind:0,v:0},CT.t=0,CT.tx=0,CT.tv=0,CT.bu=0,CT.bv=0,new Promise(r=>setTimeout(()=>r(document.querySelector('#bfMascot').getBoundingClientRect().width),150)))`);
    const hard=await ev(`(()=>{const r=bfCv.getBoundingClientRect(),g=BF.G,q=ctPt(g,0.5,CT_ZMAX,0);ctFinger({clientX:r.left+q.x,clientY:r.top+q.gy});return {tx:CT.tx,tv:CT.tv};})()`);
    check('a finger on the grass far in sends her there (across and in)', Math.abs(hard.tx-0.5)<0.02&&hard.tv>0.98, hard);
    await sleep(1200);
    check('…she runs in: higher up and smaller', await ev(`CT.bv>0.98&&Math.abs(CT.bu-0.5)<0.02&&document.querySelector('#bfMascot').getBoundingClientRect().width<${wBack}*0.8`));
    await shot('CT6b-hard-in');
    await ev(`ctNewGame();CT.bu=0;CT.bv=0;CT.tx=0;CT.tv=0;ctStart();CT.tx=CT.hit.u;CT.tv=CT.hit.v`);
    await waitFor(`CT.state==='fly'`,3000); await sleep(400); await shot('CT6c-hard-no-ring');
    await waitFor(`CT.state==='result'`,4000);
    check('Hard: running to where the ball comes down (across and in) catches it', await ev(`CT.res[0]===true&&ctDist(CT.hit.u,CT.hit.v,CT.bu,CT.bv)<=ctReach()`));
    await waitFor(`CT.state==='ready'`,3000); await ev(`ctStart();CT.tx=CT.hit.u;CT.tv=CT.hit.v>0.5?0:1`); await waitFor(`CT.state==='result'`,4000);
    check('…but the right side at the wrong depth is a miss', await ev(`CT.res[1]===false`));
    await waitFor(`CT.state==='ready'`,3000);
    await ev(`document.querySelector('#bfTabs [data-lvl=medium]').click()`); await sleep(100);
    await ev(`ctDown({pointerId:9,clientX:0});CT.down=null`); await waitFor(`CT.state==='wind'`); await sleep(500); await shot('CT7-medium-swing'); await waitFor(`CT.state==='result'`,4000);
    check('Back to ⚾ Bat: the bat is back and Pip / Rocco / Hoot pitch', await ev(`(document.querySelector('#bfTabs [data-mode=bat]').click(),P().ball.mode==='bat'&&!!document.querySelector('#bfMascot .bf-bat')&&BF.state==='ready'&&CT.state==='off'&&[...document.querySelectorAll('#bfTabs [data-lvl] i')].map(i=>i.textContent).join('')==='🐧🦝🦉')`));
    await ev(`document.querySelector('#bfTabs [data-mode=catch]').click()`); await sleep(100);
    check('Android Back from Catch goes to the Backyard and stops the game', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===3&&CT.state==='off'`));
    await ev(`show('ball')`); await sleep(150);
    check('the Ball Field remembers Catch', await ev(`P().ball.mode==='catch'&&CT.state==='ready'`));
    await ev(`P().easy=true;show('ball')`); await sleep(150);
    check('Easy mode: Catch on Easy (Tilly), a bigger glove', await ev(`P().ball.catch.level==='easy'&&document.querySelector('#bfTip').textContent.includes('Tilly')&&ctReach()>CATCH_HITTERS.easy.reach`));
    await ev(`P().easy=false;show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await ev(`show('ball')`); await sleep(300);
    await ev(`CT.bu=-CT_U;CT.tx=-CT_U;CT.state='fly';CT.hit={u:-CT_U,T:99,kind:0};CT.t=0`); await sleep(150);
    check('phone: the tabs fit, and the buddy stays on screen at the far left and right', await ev(`(()=>{const t=document.querySelector('#bfTabs'),a=document.querySelector('#bfMascot').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&a.left>=0;})()`)&&await ev(`(async()=>{CT.bu=CT_U;CT.tx=CT_U;CT.hit.u=CT_U;await new Promise(r=>setTimeout(r,150));const a=document.querySelector('#bfMascot').getBoundingClientRect();return a.right<=innerWidth;})()`));
    await shot('CT8-phone');
    await ev(`ctNewGame()`);
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room');goRoom(3)`); await sleep(200);
    check('3 pennants (prizes, wall items, strict XML) and their fence spots', await ev(`Object.values(PENNANTS).every(k=>DECOR[k].award&&DECOR[k].wall&&TROPHY_SPOTS[k]&&!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR[k].d()+'</svg>','image/svg+xml').querySelector('parsererror'))`));
    await ev(`(()=>{const p=P();['pennantSilver','pennantGold'].forEach(t=>p.room3.items.push(Object.assign({uid:uid(),type:t,placed:true},spot(t))));renderRoom();})()`); await sleep(150);
    await shot('CT9-backyard-pennants');
    check('Great Catch sticker on the Sports page, and it arrives', await ev(`(s=>s&&s.page==='soccer')(STICKERS.find(s=>s.id==='catch1'))`)&&await ev(`(stkPaused=false,(r=>(stkPaused=true,closeModal(),r))(checkStickers().some(s=>s.id==='catch1')))`));
    const ctB=await ev(`JSON.stringify(DB)`);
    await ev(`closeModal();doRestore(${JSON.stringify(ctB)})`); await sleep(400);
    check('a v1.61 backup keeps Catch mode, the best, the pennant and the catches', await ev(`DB.profiles.some(p=>p.ball.mode==='catch'&&p.ball.catch.best.easy===5&&p.ball.catch.prizes.includes('easy')&&p.stats.catches>=7)`));
    await ev(`closeModal();(()=>{const s=${ctSaved};const p=P();p.coins=s.coins;p.look=s.look;p.ball=s.ball;p.stats=s.stats;p.room3.items=s.room3;save();})();stkPaused=false;show('room');goRoom(1)`);
    check('v1.61 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.61')`));
  }

  console.log('Ball Field: 🎯 Home Run Derby (v1.62)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||5000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();show('room');goRoom(3)`); await sleep(200);
    const hrSaved=await ev(`JSON.stringify({coins:P().coins,ball:P().ball,stats:P().stats,room3:P().room3.items})`);
    await ev(`P().ball.mode='bat';P().ball.derby={cur:'d1',done:[],pay:{day:'',n:0}};show('ball')`); await sleep(300);
    check('the Ball Field has a 🎯 Derby tab', await ev(`!!document.querySelector('#bfTabs [data-mode=derby]')`));
    await ev(`document.querySelector('#bfTabs [data-mode=derby]').click()`); await sleep(300);
    check('🎯 Derby: saved, the title changes, no level tabs, the challenge bar shows Star Hit and 0/12, the bat stays', await ev(`P().ball.mode==='derby'&&document.querySelector('#bfTitle').textContent.includes('Derby')&&[...document.querySelectorAll('#bfTabs [data-lvl]')].every(t=>!t.offsetWidth)&&!document.querySelector('#hrBar').classList.contains('hidden')&&document.querySelector('#hrPick').textContent.includes('Star Hit')&&document.querySelector('#hrBar').textContent.includes('0/12')&&!!document.querySelector('#bfMascot .bf-bat')&&HR.state==='ready'&&BF.state==='off'&&CT.state==='off'`));
    await sleep(200); await shot('HR1-ready');

    console.log('Ball Field: Derby rules');
    check('12 challenges d1…d12, each with a name, a hint line, targets and a working swing', await ev(`DERBY.length===12&&DERBY.every((c,i)=>c.id==='d'+(i+1)&&c.name&&c.say&&c.t.length&&Math.abs(c.sol.a)<=1&&c.sol.l>=0&&c.sol.l<=1)`));
    check("every challenge's swing (sol) hits all its targets, also in Easy mode", await ev(`DERBY.every(c=>hrJudge(c,c.sol.a,c.sol.l).every(Boolean)&&hrJudge(c,c.sol.a,c.sol.l,true).every(Boolean))`));
    check('a plain straight swing only does the first challenge; Easy mode never makes a challenge harder', await ev(`DERBY.filter(c=>hrJudge(c,0,0.5).every(Boolean)).map(c=>c.id).join()==='d1'&&DERBY.every(c=>{for(let a=-1;a<=1;a+=0.1)for(let l=0;l<=1;l+=0.1)if(hrJudge(c,a,l).every(Boolean)&&!hrJudge(c,a,l,true).every(Boolean))return false;return true;})`));
    check('each challenge forgives a little: at least 2% of all swings work (6% for the first five)', await ev(`DERBY.every((c,i)=>{let n=0,t=0;for(let a=-1;a<=1.001;a+=0.05)for(let l=0;l<=1.001;l+=0.05){t++;if(hrJudge(c,a,l).every(Boolean))n++;}return n/t>=(i<5?0.055:0.02);})`));
    check('timing and tap height: right on time = straight, early = left, late = right, too far off = no hit; the hint height gives back the loft', await ev(`hrAim(0)===0&&hrAim(-0.2)<0&&hrAim(0.2)>0&&hrAim(0.5)===null&&hrAim(-0.5)===null&&[0,0.3,0.75,1].every(l=>Math.abs(hrLoft(hrFy(l))-l)<1e-9)&&hrLoft(0.95)===0&&hrLoft(0.1)===1`));
    check('every target and every working swing stays inside the canvas', await ev(`(()=>{const g=BF.G;return !!g&&DERBY.every(c=>c.t.every(t=>t.k==='fence'||(q=>{const s=bfPt(g,q.x,q.z,q.h);return s.x>0&&s.x<g.W&&s.y>0&&s.y<g.H;})(hrTgt(c,t)))&&[0,0.25,0.5,0.75,1].every(e=>(q=>{const s=bfPt(g,q.x,q.z,q.h);return s.x>0&&s.x<g.W&&s.y>0&&s.y<g.H;})(hrPath(c.sol.a,c.sol.l,e))));})()`));

    console.log('Ball Field: Derby play');
    // swing at a (aim) and l (loft): set the pitch's clock to the right moment, then tap at the right height
    const swing=(a,l)=>ev(`(()=>{const r=bfCv.getBoundingClientRect();HR.state='pitch';HR.swung=false;HR.t=HR_T+(${a})*HR_AW;hrDown({clientY:r.top+hrFy(${l})*r.height});return HR.state;})()`);
    const cv=await ev(`(()=>{const r=document.querySelector('#bfCv').getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};})()`);
    await mouse('mousePressed',cv.x+cv.w/2,cv.y+cv.h/2); await mouse('mouseReleased',cv.x+cv.w/2,cv.y+cv.h/2);
    check('a tap starts the pitch (Pip winds up)', await ev(`HR.state==='wind'`));
    await waitFor(`HR.state==='pitch'`,3000); await sleep(800); await shot('HR2-pitch');
    await waitFor(`HR.state==='result'`,3000);
    check('not swinging: a miss, no coins lost', await ev(`HR.miss===1&&HR.fly===null`));
    await waitFor(`HR.state==='ready'`,3000);
    const c0=await ev('P().coins');
    check('swinging far too early: no contact', await swing(-1.6,0.5)==='pitch');
    await waitFor(`HR.state==='result'`,3000);
    check('"Too early!", still no coins', await ev(`document.querySelector('#bfMsg').textContent.includes('Too early')&&P().coins===${c0}&&HR.miss===2`));
    await waitFor(`HR.state==='ready'`,3000);
    check('a late, low swing goes to the right and misses the star', await swing(0.8,0.05)==='fly'&&await ev(`HR.fly.a>0&&!HR.fly.res[0]`));
    await waitFor(`HR.state==='result'`,3000); await waitFor(`HR.state==='ready'`,3000);
    check('after 3 misses: the 💡 hint (the tip says when to swing)', await ev(`HR.miss===3&&document.querySelector('#bfTip').textContent.includes('💡')&&document.querySelector('#bfTip').textContent.includes('right on time')&&document.querySelector('#bfTip').textContent.includes('👆')`));
    await sleep(150); await shot('HR3-hint');
    await swing(0,0.5); await sleep(450); await shot('HR4-fly');
    await waitFor(`!document.querySelector('#modal').classList.contains('hidden')`,4000);
    check('right on time: the star! +3, Star Hit done ✅, 1/12, a box with ▶ Next', await ev(`P().coins===${c0}+3&&P().ball.derby.done.join()==='d1'&&P().stats.derbies===1&&document.querySelector('#hrPick').textContent.includes('✅')&&document.querySelector('#hrBar').textContent.includes('1/12')&&!!${mb('Next')}`));
    await shot('HR5-done');
    await ev(`${mb('Again')}.click()`); await sleep(100);
    check('🔁 Again: the same challenge, ready', await ev(`HR.state==='ready'&&hrCur().id==='d1'&&HR.miss===0`));
    await swing(0,0.5); await waitFor(`HR.state==='result'`,4000);
    check('a replay pays +1 and is not counted twice', await ev(`P().coins===${c0}+4&&P().ball.derby.done.length===1&&P().stats.derbies===2&&P().ball.derby.pay.n===1`));
    await waitFor(`HR.state==='ready'`,3000);
    await ev(`P().ball.derby.pay={day:fpDay(),n:HR_DAILY}`); await swing(0,0.5); await waitFor(`HR.state==='result'`,4000);
    check('after 10 replay coins today, replays still cheer but pay nothing', await ev(`P().coins===${c0}+4&&P().stats.derbies===3`));
    await waitFor(`HR.state==='ready'`,3000);
    await ev(`document.querySelector('#hrBar [data-hr="-1"]').click()`); await sleep(100);
    check("◀ from the first challenge goes round to the last (Hoot's Hoop), saved", await ev(`P().ball.derby.cur==='d12'&&document.querySelector('#hrPick').textContent.includes('Hoot')`));
    await sleep(150); await shot('HR6-hoop');
    await ev(`document.querySelector('#hrPick').click()`); await sleep(150);
    check('the challenge picker: 12 cards, Star Hit ✅, the current one marked', await ev(`document.querySelectorAll('#modalBody .tr-card').length===12&&document.querySelector('#modalBody .tr-card.done').textContent.includes('Star Hit')&&document.querySelector('#modalBody .tr-card.on').textContent.includes('Hoot')`));
    await shot('HR7-picker');
    await ev(`document.querySelector('#modalBody [data-pick="6"]').click()`); await sleep(150);
    check('picking 🔔 Ring the Bell', await ev(`P().ball.derby.cur==='d7'&&document.querySelector('#modal').classList.contains('hidden')&&HR.state==='ready'`));
    await sleep(150); await shot('HR8-bell');
    // every other challenge with its own swing: the last one done wins the Golden Ball
    for(const i of [1,2,3,4,5,6,7,8,9,10]){
      await ev(`closeModal();hrGo(${i})`); const sol=await ev(`hrCur().sol`);
      await swing(sol.a,sol.l); await waitFor(`!document.querySelector('#modal').classList.contains('hidden')`,5000);
      if(i===8) await shot('HR9-pop-drop');
    }
    check('11 done, no Golden Ball yet', await ev(`P().ball.derby.done.length===11&&!allItems(P()).some(i=>i.type==='goldenBall')`));
    await ev(`closeModal();hrGo(11)`); await swing(0.6,0.85); await waitFor(`!document.querySelector('#modal').classList.contains('hidden')`,5000);
    check('all 12: the ⚾ Golden Ball in the Backyard, at its own spot', await ev(`P().ball.derby.done.length===12&&/Golden Ball/.test(document.querySelector('#modalBody').textContent)&&(g=>g.length===1&&g[0].placed&&g[0].x===TROPHY_SPOTS.goldenBall.x)(P().room3.items.filter(i=>i.type==='goldenBall'))&&!P().room.items.some(i=>i.type==='goldenBall')`));
    await shot('HR10-golden');
    await ev(`closeModal();hrGo(0)`); await swing(0,0.5); await waitFor(`HR.state==='result'`,4000); await sleep(1200);
    check('…given once; a prize (never in the Shop, strict XML), clear of the buddy; batting and catch untouched', await ev(`P().room3.items.filter(i=>i.type==='goldenBall').length===1&&DECOR.goldenBall.award&&!DECOR.goldenBall.price&&(s=>s.x-70>580||s.x+70<420||s.y>604)(TROPHY_SPOTS.goldenBall)&&!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR.goldenBall.d()+'</svg>','image/svg+xml').querySelector('parsererror')&&JSON.stringify(P().ball.bat)===JSON.stringify(JSON.parse(${JSON.stringify(hrSaved)}).ball.bat)&&JSON.stringify(P().ball.catch)===JSON.stringify(JSON.parse(${JSON.stringify(hrSaved)}).ball.catch)`));
    await ev(`closeModal()`);
    check('Derby Star sticker on the Sports page, and it arrives', await ev(`(s=>s&&s.page==='soccer')(STICKERS.find(s=>s.id==='derbyAll'))`)&&await ev(`(stkPaused=false,(r=>(stkPaused=true,closeModal(),r))(checkStickers().some(s=>s.id==='derbyAll')))`));
    check('Back to ⚾ Bat: levels come back, the bar hides, Pip / Rocco / Hoot pitch', await ev(`(document.querySelector('#bfTabs [data-mode=bat]').click(),P().ball.mode==='bat'&&document.querySelector('#hrBar').classList.contains('hidden')&&!!document.querySelector('#bfTabs [data-lvl=easy]').offsetWidth&&BF.state==='ready'&&HR.state==='off')`));
    await ev(`document.querySelector('#bfTabs [data-mode=derby]').click()`); await sleep(100);
    check('Android Back from the Derby goes to the Backyard and stops it', await ev(`window.androidBack()===true&&cur==='room'&&roomNo===3&&HR.state==='off'`));
    await ev(`show('ball')`); await sleep(150);
    check('the Ball Field remembers the Derby and the challenge', await ev(`P().ball.mode==='derby'&&HR.state==='ready'&&hrCur().id==='d1'`));
    await ev(`show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await ev(`show('ball')`); await sleep(300);
    check('phone: the tabs and the challenge bar fit', await ev(`(()=>{const t=document.querySelector('#bfTabs'),b=document.querySelector('#hrBar').getBoundingClientRect();return t.scrollWidth<=t.clientWidth&&b.left>=0&&b.right<=innerWidth;})()`));
    await ev(`hrGo(8);HR.miss=3;hrScore()`); await sleep(200); await shot('HR11-phone-hint');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room');goRoom(3)`); await sleep(200);
    await shot('HR12-backyard-golden');
    const hrB=await ev(`JSON.stringify(DB)`);
    await ev(`closeModal();doRestore(${JSON.stringify(hrB)})`); await sleep(400);
    check('a v1.62 backup keeps the Derby, the 12 done and the Golden Ball', await ev(`DB.profiles.some(p=>p.ball.mode==='derby'&&p.ball.derby.done.length===12&&p.stats.derbies>=14&&p.room3.items.some(i=>i.type==='goldenBall'))`));
    await ev(`closeModal();(()=>{const s=${hrSaved};const p=P();p.coins=s.coins;p.ball=s.ball;p.stats=s.stats;p.room3.items=s.room3;save();})();stkPaused=false;show('room');goRoom(1)`);
    check('v1.62 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.62')`));
    check('v1.63 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.63')`));
  }

  console.log('Ball Field: 👯 Batting Duel (v1.64)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||5000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    await ev(`closeModal();stkPaused=true;P().easy=false;applyEasy();show('room');goRoom(3)`); await sleep(200);
    const bdSaved=await ev(`JSON.stringify({coins:P().coins,ball:P().ball,stats:P().stats,duo:P().duo})`);
    await ev(`P().ball.mode='bat';P().duo.day='';show('ball')`); await sleep(300);
    check('the Ball Field has a 👯 Duel tab', await ev(`!!document.querySelector('#bfTabs [data-duo=ball]')`));
    await ev(`document.querySelector('#bfTabs [data-duo=ball]').click()`); await sleep(200);
    check('👯 asks who is playing (other rooms and 👤 Guest)', await ev(`!document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#modalBody [data-tg-who=guest]')`));
    await ev(`document.querySelector('#modalBody [data-tg-who=guest]').click()`); await sleep(300);
    check("the duel starts: the title, the 👯 tab on, Medium, the pitcher's buttons (🐢 ⚡ 🎈), the Guest's buddy on the mound", await ev(`BDL.on&&BF.state==='ready'&&document.querySelector('#bfTitle').textContent.includes('Duel')&&document.querySelector('#bfTabs [data-duo]').classList.contains('on')&&BDL.lvl==='medium'&&[...document.querySelectorAll('#bdBar [data-pitch]')].map(b=>b.dataset.pitch).join()==='slow,fast,floater'&&!document.querySelector('#bdPitcher').classList.contains('hidden')&&!!document.querySelector('#bdPitcher svg')&&document.querySelector('#bdBar').textContent.includes('Guest')`));
    check('two rows of 5 dots; the tip says who pitches and who bats', await ev(`document.querySelectorAll('#bfScore .tg-row').length===2&&document.querySelectorAll('#bfScore .dot').length===10&&/Guest: pick a pitch/.test(document.querySelector('#bfTip').textContent)`));
    await sleep(300); await shot('BD1-pick');
    const c0=await ev('P().coins'), st0=await ev('JSON.stringify([P().stats.hits,P().stats.homers,P().ball.bat])');
    const cv=await ev(`(()=>{const r=document.querySelector('#bfCv').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
    await mouse('mousePressed',cv.x,cv.y); await mouse('mouseReleased',cv.x,cv.y);
    check('tapping the field before a pitch is picked does nothing (a reminder)', await ev(`BF.state==='ready'&&document.querySelector('#bfMsg').textContent.includes('pick a pitch')`));
    await ev(`document.querySelector('#bdBar [data-pitch=slow]').click()`); await sleep(100);
    check('🐢 Slow: thrown at once (Medium speed), the buttons hide', await ev(`BF.state==='wind'&&BF.pitch.T===BD_PITCHES.slow.T.medium&&document.querySelector('#bdBar').classList.contains('hidden')`));
    await waitFor(`BF.state==='pitch'`,3000); await sleep(500); await shot('BD2-pitch');
    await ev(`BF.t=BF.pitch.T;bfSwing()`); await waitFor(`BF.state==='result'`,4000);
    check('a swing right on time: a home run for player 1, no coins and no batting stats', await ev(`BDL.res.length===1&&BDL.res[0].by===0&&BDL.res[0].res==='homer'&&P().coins===${c0}&&JSON.stringify([P().stats.hits,P().stats.homers,P().ball.bat])===${JSON.stringify(st0)}&&document.querySelector('#bfScore .dot').textContent==='⭐'`));
    await waitFor(`BF.state==='ready'`,4000);
    check('switch: the Guest bats, player 1 pitches', await ev(`bdBatter().name==='Guest'&&bdPitcherPl().id===P().id&&/Switch/.test(document.querySelector('#bfMsg').textContent)&&!document.querySelector('#bdBar').classList.contains('hidden')`));
    await ev(`document.querySelector('#bdBar [data-pitch=fast]').click()`); await waitFor(`BF.state==='result'`,5000);
    check('no swing: a miss for the Guest', await ev(`BDL.res[1].by===1&&BDL.res[1].res===false`));
    for(let i=2;i<10;i++){
      await waitFor(`BF.state==='ready'`,5000);
      await ev(`document.querySelector('#bdBar [data-pitch=${i%3===0?'floater':'slow'}]').click()`);
      if(i%2===0){await waitFor(`BF.state==='pitch'`,3000); await ev(`BF.t=BF.pitch.T;bfSwing()`);}
      await waitFor(`BF.state==='result'||BF.state==='done'`,5000);
    }
    await waitFor(`BF.state==='done'`,6000); await sleep(200);
    check('after 10 pitches: the end box with both scores (5 and 0), a cheer for both, and +3 for player 1 only', await ev(`BF.state==='done'&&BDL.res.length===10&&/Batting Duel/.test(document.querySelector('#modalTitle').textContent)&&document.querySelectorAll('#modalBody .tg-sc').length===2&&/⚾ 5/.test(document.querySelector('#modalBody').textContent)&&/⚾ 0/.test(document.querySelector('#modalBody').textContent)&&/Great game/.test(document.querySelector('#modalBody').textContent)&&P().coins===${c0}+3`));
    check('…counted as a game together (duo.ball), and batting bests, bats and hit counts are untouched', await ev(`P().duo.ball===JSON.parse(${JSON.stringify(bdSaved)}).duo.ball+1&&JSON.stringify([P().stats.hits,P().stats.homers,P().ball.bat])===${JSON.stringify(st0)}`));
    await shot('BD3-end');
    await ev(`${mb('Play again')}.click()`); await sleep(200);
    check('👯 Play again: a new duel with the same partner', await ev(`BDL.on&&BDL.res.length===0&&BF.state==='ready'&&BDL.pl[1].name==='Guest'`));
    await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(150);
    check('Hard: faster pitches and 🌀 Curve too', await ev(`BDL.on&&BDL.lvl==='hard'&&[...document.querySelectorAll('#bdBar [data-pitch]')].map(b=>b.dataset.pitch).join()==='slow,fast,floater,curve'&&BD_PITCHES.fast.T.hard<BD_PITCHES.fast.T.medium`));
    await ev(`document.querySelector('#bdBar [data-pitch=curve]').click()`); await waitFor(`BF.state==='pitch'`,3000); await sleep(350); await shot('BD4-hard-curve'); await waitFor(`BF.state==='result'`,4000);
    await ev(`document.querySelector('#bfTabs [data-lvl=easy]').click()`); await sleep(150);
    check('Easy: only 🐢 Slow and ⚡ Fast', await ev(`BDL.lvl==='easy'&&[...document.querySelectorAll('#bdBar [data-pitch]')].map(b=>b.dataset.pitch).join()==='slow,fast'`));
    await ev(`document.querySelector('#bfTabs [data-mode=bat]').click()`); await sleep(150);
    check('⚾ Bat leaves the duel: her own game, Pip / Rocco / Hoot again, no mound buddy', await ev(`!BDL.on&&P().ball.mode==='bat'&&BF.state==='ready'&&document.querySelector('#bfTitle').textContent.includes('Batting')&&document.querySelector('#bdBar').classList.contains('hidden')&&document.querySelector('#bdPitcher').classList.contains('hidden')&&[...document.querySelectorAll('#bfTabs [data-lvl] i')].map(i=>i.textContent).join('')==='🐧🦝🦉'&&document.querySelectorAll('#bfScore .dot').length===BF_PITCHES`));
    await ev(`document.querySelector('#bfTabs [data-duo=ball]').click()`); await sleep(150); await ev(`document.querySelector('#modalBody [data-tg-who=guest]').click()`); await sleep(200);
    // v1.65: a duel started from 🧤 Catch or 🎯 Derby (on the owner's phone it kept the Catch view, the levels did nothing and the
    // pitcher's buddy filled the screen)
    for(const from of ['catch','derby']){
      await ev(`bdOff();P().ball.mode='${from}';renderBall()`); await sleep(200);
      await ev(`document.querySelector('#bfTabs [data-duo=ball]').click()`); await sleep(150); await ev(`document.querySelector('#modalBody [data-tg-who=guest]').click()`); await sleep(300);
      check(`a duel started from ${from}: the batting view (not ${from}), its game stopped, the pitcher's buddy small and on the mound`, await ev(`(()=>{const st=document.querySelector('#bfStage').getBoundingClientRect(),r=document.querySelector('#bdPitcher').getBoundingClientRect(),m=bfPt(BF.G,0,BF_MOUND,0);return BDL.on&&bfMode()==='bat'&&CT.state==='off'&&HR.state==='off'&&!document.querySelector('#bfStage').classList.contains('derby')&&document.querySelector('#hrBar').classList.contains('hidden')&&r.height<st.height*0.3&&r.height>20&&Math.abs(r.left+r.width/2-st.left-m.x)<4;})()`));
      await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(150);
      check(`…the level tabs work (Hard: 4 pitches)`, await ev(`BDL.lvl==='hard'&&document.querySelectorAll('#bdBar [data-pitch]').length===4&&document.querySelector('#bfTabs [data-lvl=hard]').classList.contains('on')`));
      await ev(`document.querySelector('#bdBar [data-pitch=slow]').click()`); await waitFor(`BF.state==='pitch'`,3000);
      const c=await ev(`(()=>{const r=document.querySelector('#bfCv').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
      await mouse('mousePressed',c.x,c.y); await mouse('mouseReleased',c.x,c.y);
      check(`…and a tap on the field swings the bat`, await ev(`BF.swung===true&&CT.state==='off'`));
      if(from==='catch') await shot('BD6-from-catch');
      await waitFor(`BF.state==='ready'`,5000);
      await ev(`document.querySelector('#bfTabs [data-mode=${from}]').click()`); await sleep(200);
      check(`leaving the duel by the ${from} tab: back to ${from}`, await ev(`!BDL.on&&P().ball.mode==='${from}'&&bfMode()==='${from}'&&(${from==='catch'?"CT.state==='ready'":"HR.state==='ready'"})&&document.querySelector('#bdPitcher').classList.contains('hidden')&&!document.querySelector('#bfTabs [data-duo]').classList.contains('on')&&document.querySelector('#bfTabs [data-mode='+'${from}'+']').classList.contains('on')`));
    }
    await ev(`P().ball.mode='bat';renderBall()`); await sleep(150);
    await ev(`document.querySelector('#bfTabs [data-duo=ball]').click()`); await sleep(150); await ev(`document.querySelector('#modalBody [data-tg-who=guest]').click()`); await sleep(200);
    check('Android Back from a duel goes to the Backyard and ends it', await ev(`BDL.on&&window.androidBack()===true&&cur==='room'&&roomNo===3&&!BDL.on`));
    await ev(`show('ball')`); await sleep(150);
    check('back on the Ball Field: her own batting game, not the duel', await ev(`!BDL.on&&BF.state==='ready'`));
    await ev(`show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await ev(`show('ball');document.querySelector('#bfTabs [data-duo=ball]').click()`); await sleep(150);
    await ev(`document.querySelector('#modalBody [data-tg-who=guest]').click();document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(300);
    check('phone: the tabs (48 px or more) and the 4 pitch buttons fit', await ev(`(()=>{const t=document.querySelector('#bfTabs'),b=document.querySelector('#bdBar').getBoundingClientRect();return [...t.querySelectorAll('.tab')].every(x=>x.getBoundingClientRect().width>=48&&x.getBoundingClientRect().height>=48)&&t.scrollWidth<=t.clientWidth&&b.left>=0&&b.right<=innerWidth;})()`));
    await shot('BD5-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await ev(`show('room');goRoom(3)`); await sleep(200);
    const bdB=await ev(`JSON.stringify(DB)`);
    await ev(`closeModal();doRestore(${JSON.stringify(bdB)})`); await sleep(400);
    check('a v1.64 backup keeps duo.ball', await ev(`DB.profiles.some(p=>p.duo.ball>=1)`));
    await ev(`closeModal();(()=>{const d=JSON.parse(${JSON.stringify(bdB)});d.profiles[0].duo.ball='lots';doRestore(JSON.stringify(d));})()`); await sleep(400);
    check('odd duo.ball is made safe (0), and an older backup without it gets 0', await ev(`DB.profiles[0].duo.ball===0`)&&await ev(`(()=>{const d=JSON.parse(${JSON.stringify(bdB)});d.profiles.forEach(p=>delete p.duo.ball);closeModal();doRestore(JSON.stringify(d));return DB.profiles.every(p=>p.duo.ball===0);})()`));
    await ev(`closeModal();doRestore(${JSON.stringify(bdB)})`); await sleep(400);
    await ev(`closeModal();(()=>{const s=${bdSaved};const p=P();p.coins=s.coins;p.ball=s.ball;p.stats=s.stats;p.duo=s.duo;save();})();stkPaused=false;show('room');goRoom(1)`);
    check('v1.64 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.64')`));
    check('v1.65 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.65')`));
    // v1.66: Shark Pants finish the shark outfit; their white belly ends above the gap between the legs (y 206)
    check('v1.66: Shark Pants are a bottom in the shark outfit, with the hero chip and a white belly', await ev(`(()=>{const i=CLOSET.bottom.items.find(x=>x.id==='sharkPants');return !!i&&i.under&&P5_SETS.shark.keys.includes('bottom:sharkPants')&&themesOf('bottom:sharkPants',i).includes('hero')&&/Q78 208 100 208[^>]*fill="#fff"/.test(i.d());})()`));
    check('v1.66 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.66')`));
  }

  console.log('Fair daily coins (v1.67): one allowance per game');
  {
    const fcSaved=await ev(`JSON.stringify(P())`), fcDay=await ev(`window.FP_TEST_DAY||''`), fcSound=await ev(`DB.settings.sound`);
    const fresh=`(()=>{const p=P();Object.keys(GAME_PAY).forEach(k=>{const o=GAME_PAY[k].pay(p);o.day='';o.n=0;});})()`;
    const full=`(()=>{const p=P();Object.keys(GAME_PAY).forEach(k=>{const o=GAME_PAY[k].pay(p);o.day=fpDay();o.n=GAME_PAY[k].cap;});})()`;
    const toastT=`document.querySelector('#toast').textContent`;
    await ev(`closeModal();show('room');goRoom(1);stkPaused=true;window.FP_TEST_DAY='2031-03-01';gameTold.clear();P().coins=100;P().bonusGot=BONUS.map(b=>b.id);${fresh}`); await sleep(100);
    check('7 allowances: 20 for Soccer, Keeper, Batting, Catch, the Stage and the Kitchen (since v1.91), 10 for maze replays', await ev(`['soccer','keep','bat','catch','stage','kitchen'].every(k=>GAME_PAY[k].cap===20)&&GAME_PAY.maze.cap===10&&Object.keys(GAME_PAY).length===7`));
    for(const k of ['soccer','keep','bat','catch','stage','maze']){
      await ev(`P().coins=100;${toastT}='';for(let i=0;i<9;i++)gameEarn('${k}',3)`); await sleep(1500);
      const cap=await ev(`GAME_PAY['${k}'].cap`);
      check(`${k}: pays ${cap} today, the last bit only part of a payment, then nothing`, await ev(`P().coins===100+${cap}&&GAME_PAY['${k}'].pay(P()).n===${cap}&&GAME_PAY['${k}'].pay(P()).day==='2031-03-01'&&gameEarn('${k}',3)===0&&P().coins===100+${cap}`), await ev(`[P().coins,GAME_PAY['${k}'].pay(P()).n]`));
      check(`${k}: a gentle note suggests somewhere else that still pays (never itself, always Brain Games)`, await ev(`(()=>{const t=${toastT};return /coins are full for today! Try .*🧠 Brain Games/.test(t)&&!t.slice(t.indexOf('Try')).includes(GAME_PAY['${k}'].name)&&!/tomorrow|hours|minutes/i.test(t);})()`), await ev(toastT));
      await ev(`${toastT}='';gameEarn('${k}',3)`); await sleep(1500);
      check(`${k}: …and only once a day`, await ev(`${toastT}===''`));
    }
    await ev(`window.FP_TEST_DAY='2031-03-02';P().coins=100;gameEarn('bat',4)`); await sleep(100);
    check('a new day refills it quietly', await ev(`P().coins===104&&P().ball.bat.pay.n===4&&P().ball.bat.pay.day==='2031-03-02'`));
    // the sports games: per goal / save / hit / catch from the allowance; the first perfect on a level (with its prize) outside it
    const games=[
      ['Soccer Kick','soccer',`P().soccer.mode='kick';P().soccer.level='easy';P().soccer.trophies=P().soccer.trophies.filter(l=>l!=='easy');P().soccer.best.easy=0;show('soccer')`,`SOC.kicks=[1,1,1,1,1].map(Boolean);endMatch()`,`P().soccer.trophies.includes('easy')`],
      ['Be the Keeper','keep',`P().soccer.mode='keep';P().soccer.keep.level='easy';P().soccer.keep.gloves=P().soccer.keep.gloves.filter(l=>l!=='easy');P().soccer.keep.best.easy=0;show('soccer')`,`KP.saves=[1,1,1,1,1].map(Boolean);kpEnd()`,`P().soccer.keep.gloves.includes('easy')`],
      ['Batting','bat',`P().ball.mode='bat';P().ball.bat.level='easy';P().ball.bat.prizes=P().ball.bat.prizes.filter(l=>l!=='easy');P().ball.bat.best.easy=0;show('ball')`,`BF.res=Array(6).fill('hit');bfEnd()`,`P().ball.bat.prizes.includes('easy')`],
      ['Catch','catch',`P().ball.mode='catch';P().ball.catch.level='easy';P().ball.catch.prizes=P().ball.catch.prizes.filter(l=>l!=='easy');P().ball.catch.best.easy=0;show('ball')`,`CT.res=[1,1,1,1,1].map(Boolean);ctEnd()`,`P().ball.catch.prizes.includes('easy')`]];
    for(const [name,k,setup,win,prize] of games){
      await ev(`closeModal();P().easy=false;${setup};${full};P().coins=100`); await sleep(250);
      await ev(win); await sleep(200);
      check(`${name}: the first perfect on a level pays +5 even with today's allowance used up, and wins the prize`, await ev(`P().coins===105&&${prize}`), await ev('P().coins'));
      await ev(`closeModal();${win}`); await sleep(200);
      check(`${name}: a repeat perfect comes out of the allowance (nothing left today)`, await ev(`P().coins===105`), await ev('P().coins'));
      await ev(`closeModal();${fresh};${win}`); await sleep(200);
      check(`${name}: …and is paid from it when there is room`, await ev(`P().coins===110&&GAME_PAY['${k}'].pay(P()).n===5`), await ev(`[P().coins,GAME_PAY['${k}'].pay(P()).n]`));
    }
    check('goals, saves, hits and catches pay through the allowance', await ev(`/gameEarn\\('soccer'/.test(String(resolveShot))&&/gameEarn\\('keep'/.test(String(kpResolve))&&/gameEarn\\('bat'/.test(String(bfResult))&&/gameEarn\\('catch'/.test(String(ctLand))&&!/[^.e]earn\\(L\\.coins/.test(String(resolveShot)+String(kpResolve)+String(bfResult)+String(ctLand))`));
    // the Stage: new stars outside the allowance, the rest from it
    const song=await ev(`SONG_IDS[0]`);
    const stWin=`P().stage.level='easy';stStart('${song}');STG.counts=[STG.notes.length,0,0,0];STG.score=100*STG.notes.length;stFinish()`;
    await ev(`closeModal();show('stage');delete P().stage.best['${song}'];${full};P().coins=100`); await sleep(200);
    await ev(stWin); await sleep(200);
    check('Stage: 3 new stars on Easy pay 6 even with the allowance used up', await ev(`P().coins===106`), await ev('P().coins'));
    await ev(`closeModal();${stWin}`); await sleep(200);
    check('Stage: the same stars again pay nothing with the allowance used up', await ev(`P().coins===106`), await ev('P().coins'));
    await ev(`closeModal();${fresh};${stWin}`); await sleep(200);
    check('Stage: …and 6 from the allowance when there is room', await ev(`P().coins===112&&P().stage.pay.n===6`), await ev(`[P().coins,P().stage.pay.n]`));
    await ev(`closeModal();P().stage.best['${song}']={easy:{stars:1,score:100}};${full}`); await sleep(100);
    await ev(`P().stage.level='easy';stStart('${song}');STG.counts=[STG.notes.length,0,0,0];STG.score=70*STG.notes.length;stFinish()`); await sleep(200);
    check('Stage: going from 1 to 2 stars pays only the new star (2) when the allowance is used up', await ev(`P().coins===114`), await ev('P().coins'));
    await ev(`closeModal();stgPickView()`);
    // the marble maze: a new maze +3 always, a replay +1 from the allowance
    await ev(`closeModal();show('fidget');setFidTab('maze');P().maze.solved=[];${full};P().coins=100;MZ.i=0;MZ.free=false;mzWin()`); await sleep(200);
    check('Marble Maze: a new maze pays +3 even with the allowance used up', await ev(`P().coins===103`), await ev('P().coins'));
    await ev(`closeModal();mzWin()`); await sleep(200);
    check('Marble Maze: a replay pays nothing then, and the box shows 🌟 instead of +0', await ev(`P().coins===103&&document.querySelector('#modalBody').textContent.includes('🌟')&&!document.querySelector('#modalBody').textContent.includes('+0')`));
    await ev(`closeModal();${fresh};mzWin()`); await sleep(200);
    check('Marble Maze: …and +1 when there is room', await ev(`P().coins===104&&P().maze.pay.n===1`));
    // "not enough coins" names somewhere that still pays
    await ev(`closeModal();show('room');${full};P().fidPay={day:fpDay(),n:FID_DAILY}`);
    check('with every allowance used up, the only tip is 🧠 Brain Games', await ev(`payTips(P()).words==='🧠 Brain Games'`));
    await ev(`P().soccer.pay.n=0`);
    check('…with Soccer open: "⚽ Soccer or 🧠 Brain Games"', await ev(`payTips(P()).words==='⚽ Soccer or 🧠 Brain Games'&&payTips(P()).icons==='⚽ 🧠'`));
    await ev(`P().coins=10;needMore(P(),17)`);
    check('the not-enough-coins message names a place that pays (not always the Fidget Shelf)', await ev(`${toastT}==='You need 7 more 🪙. Try ⚽ Soccer or 🧠 Brain Games!'`), await ev(toastT));
    await ev(`P().easy=true;needMore(P(),17)`);
    check('…Easy mode keeps the short one', await ev(`${toastT}==='🔒 Need 7 more 🪙'`));
    await ev(`P().easy=false`);
    // the 🔊/🔇 button
    await ev(`closeModal();setSound(true);DB.settings.music=true;startMusic();show('room')`); await sleep(200);
    check('🔊 button in the room, 48 px or more, says what a tap does', await ev(`(()=>{const b=document.querySelector('#soundBtn'),r=b.getBoundingClientRect();return !b.classList.contains('hidden')&&r.width>=48&&r.height>=48&&b.textContent==='🔊'&&b.getAttribute('aria-label')==='Sound off';})()`));
    check('…it does not cover 🌙 📷 🔍', await ev(`(()=>{const a=document.querySelector('#soundBtn').getBoundingClientRect();return ['#nightBtn','#roomSnapBtn','#spyBtn'].every(s=>{const b=document.querySelector(s).getBoundingClientRect();return a.right<=b.left||a.left>=b.right||a.bottom<=b.top||a.top>=b.bottom;});})()`));
    await ev(`document.querySelector('#soundBtn').click()`); await sleep(100);
    check('a tap turns every sound off, the music too', await ev(`DB.settings.sound===false&&musicTimer===null&&document.querySelector('#soundBtn').textContent==='🔇'&&document.querySelector('#soundBtn').getAttribute('aria-label')==='Sound on'`));
    await ev(`startMusic()`);
    check('…and the music stays off while sound is off', await ev(`musicTimer===null`));
    await shot('FC1-sound-off');
    await ev(`document.querySelector('#soundBtn').click()`); await sleep(100);
    check('another tap turns it back on (and the music, which was on)', await ev(`DB.settings.sound===true&&musicTimer!==null&&document.querySelector('#soundBtn').textContent==='🔊'`));
    await ev(`settingsModal();document.querySelector('#sSound').click()`); await sleep(100);
    check('the Settings switch and the button agree', await ev(`DB.settings.sound===false&&document.querySelector('#soundBtn').textContent==='🔇'&&/OFF/.test(document.querySelector('#sSound').textContent)`));
    await ev(`closeModal();setSound(true);document.querySelector('#decoBtn').click()`); await sleep(150);
    check('the button hides while decorating', await ev(`document.querySelector('#soundBtn').classList.contains('hidden')`));
    await ev(`exitDecorate()`); await sleep(100);
    check('…and comes back after', await ev(`!document.querySelector('#soundBtn').classList.contains('hidden')`));
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await ev(`show('room')`); await sleep(250);
    check('phone: the button sits on the room picture', await ev(`(()=>{const a=document.querySelector('#soundBtn').getBoundingClientRect(),s=document.querySelector('#scr-room .room-stage').getBoundingClientRect();return a.top>=s.top&&a.bottom<=s.bottom&&a.left>=s.left;})()`));
    await shot('FC2-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    // saves
    check('odd or missing allowances are made safe', await ev(`(()=>{const p=JSON.parse(JSON.stringify(P()));delete p.soccer.pay;p.soccer.keep.pay='x';p.ball.bat.pay={day:5,n:-3};delete p.ball.catch.pay;p.stage.pay=null;p.maze.pay=[1];normalize(p);return [p.soccer.pay,p.soccer.keep.pay,p.ball.bat.pay,p.ball.catch.pay,p.stage.pay,p.maze.pay].every(o=>o.day===''&&o.n===0);})()`));
    check('a saved allowance survives normalize', await ev(`(()=>{const p=JSON.parse(JSON.stringify(P()));p.ball.catch.pay={day:'2031-03-02',n:7};normalize(p);return p.ball.catch.pay.day==='2031-03-02'&&p.ball.catch.pay.n===7;})()`));
    await ev(`closeModal();(()=>{const s=JSON.parse(${JSON.stringify(fcSaved)}),q=P();Object.keys(q).forEach(k=>delete q[k]);Object.assign(q,s);})();DB.settings.music=false;stopMusic();setSound(${fcSound});window.FP_TEST_DAY=${JSON.stringify(fcDay)}||undefined;stkPaused=false;save();show('room')`);
    check('v1.67 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.67')`));
  }

  console.log('Catch you can read (v1.68)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||5000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const cSaved=await ev(`JSON.stringify(P().ball)`), cSound=await ev(`DB.settings.sound`);
    await ev(`closeModal();P().easy=false;show('room');goRoom(3);P().ball.mode='catch';P().ball.catch.level='hard';show('ball')`); await sleep(400);
    check('the hit rules (ctHitOk) pass all 45 fixed hits', await ev(`['easy','medium','hard'].every(l=>CATCH_HITS[l].length===15&&CATCH_HITS[l].every(h=>ctHitOk(l,h)))`));
    check('…and turn down hits that break them (too fast, outside, not catchable, too much spare time on Hard)', await ev(`!ctHitOk('hard',[0.2,0.8,1,0.5])&&!ctHitOk('hard',[0.95,1.5,0,0.5])&&!ctHitOk('hard',[0.85,1.0,1,1])&&!ctHitOk('hard',[0,2.4,0,0.5])&&!ctHitOk('easy',[0,2.4,0,0.5])`));
    check('Medium a little harder again: glove 0.19 (was 0.2), the ring from 55% of the flight (was 45%)', await ev(`CATCH_HITTERS.medium.reach===0.19&&CATCH_HITTERS.medium.speed===1.75&&/k-0\\.55/.test(String(ctDraw))`));
    const mk=await ev(`(()=>{for(let i=0;i<300;i++){const g=ctMakeGame('t'+i);
      if(g.length!==5||!g.every(h=>ctHitOk('hard',h)))return 'a hit breaks the rules: '+i;
      if(new Set(g.map(h=>h[2])).size<3||!g.some(h=>h[0]<0)||!g.some(h=>h[0]>0))return 'not mixed: '+i;
      if(g.filter(h=>ctCaught(h[0],h[3],0,0.5,CATCH_HITTERS.hard.reach)).length>1)return 'too many without moving: '+i;
      if(JSON.stringify(g)===JSON.stringify(CATCH_HITS.hard.slice(0,5)))return 'fell back to the fixed list: '+i;}return 'ok';})()`);
    check('300 made-up Hard games: every hit passes the rules, 3+ kinds, both sides, at most 1 catchable without moving', mk==='ok', mk);
    check('the same seed makes the same game; another seed another game', await ev(`JSON.stringify(ctMakeGame('a'))===JSON.stringify(ctMakeGame('a'))&&JSON.stringify(ctMakeGame('a'))!==JSON.stringify(ctMakeGame('b'))`));
    check('across games, made-up hits use deep and short balls, every kind, and the spare time stays in range', await ev(`(()=>{const all=[];for(let i=0;i<60;i++)all.push(...ctMakeGame('s'+i));const sp=all.map(h=>h[1]-ctNeed('hard',h));return all.some(h=>h[3]<0.2)&&all.some(h=>h[3]>0.8)&&[0,1,2,3].every(k=>all.some(h=>h[2]===k))&&sp.every((x,i)=>x>=0.1-1e-9&&(x<=0.55+1e-9||all[i][1]===CT_KIND_MIN[all[i][2]]));})()`));
    check('every made-up hit flies inside the canvas', await ev(`(()=>{const g=BF.G;if(!g)return false;for(let i=0;i<40;i++)for(const [u,T,kind,v] of ctMakeGame('c'+i))for(let e=0;e<=1;e+=0.05){const b=ctBallPt(g,{u,T,kind,v},e);if(!(b.x>0&&b.x<g.W&&b.y>0&&b.y<g.H&&b.r>0))return false;}return true;})()`));
    await ev(`ctNewGame()`);
    check('a new Hard game makes 5 fresh hits, and the first ball is the first of them', await ev(`CT.game&&CT.game.length===5&&(ctStart(),CT.hit.u===CT.game[0][0]&&CT.hit.T===CT.game[0][1]&&CT.hit.v===CT.game[0][3])`));
    check('…and the next game is different (nothing to memorize)', await ev(`(()=>{const a=JSON.stringify(CT.game);ctNewGame();return JSON.stringify(CT.game)!==a;})()`));
    await ev(`document.querySelector('#bfTabs [data-lvl=medium]').click()`); await sleep(150);
    check('Medium keeps its fixed 15 (no made-up game)', await ev(`CT.game===null&&ctLvl()==='medium'`));
    check('the tip says what the bat means', await ev(`(ctStart(),CT.state='wind',ctScore(),document.querySelector('#bfTip').textContent.includes('CRACK! = stay back, tok = run in'))`));
    await ev(`ctNewGame()`);
    // the crack of the bat: sound and word by depth, the word also with the sound off
    check('the bat tells how far: deep = CRACK!, middle = WHACK, short = tok', await ev(`ctTier(0)===0&&ctTier(0.33)===0&&ctTier(0.5)===1&&ctTier(0.67)===1&&ctTier(0.68)===2&&ctTier(1)===2&&CT_CRACKS.map(c=>c.w).join()==='CRACK!,WHACK,tok'`));
    await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(150);
    await ev(`setSound(false);CT.game[0]=[0.3,1.5,0,0.9];CT.bu=0;CT.tx=0;ctStart()`); await waitFor(`CT.state==='fly'`,3000); await sleep(120);
    check('Hard, a short ball, sound off: the word "tok" pops up by the hitter', await ev(`!!CT.word&&CT.word.i===2&&BF.time-CT.word.at<0.7`));
    await shot('CR1-hard-tok-trail');
    await waitFor(`CT.state==='result'`,4000); await sleep(800);
    check('…and is gone after a moment', await ev(`BF.time-CT.word.at>=0.7`));
    await ev(`setSound(true)`);
    await waitFor(`CT.state==='ready'`,3000);
    await ev(`CT.game[1]=[-0.4,1.5,0,0];ctStart()`); await waitFor(`CT.state==='fly'`,3000); await sleep(100);
    check('a deep ball: CRACK!', await ev(`CT.word.i===0`));
    await shot('CR2-hard-crack');
    check('the shadow trail is drawn on Medium and Hard (not Easy, which has the ring)', await ev(`/e-j\\*0\\.04/.test(String(ctDraw))&&/if\\(!help&&CT\\.state==='fly'\\)\\{ \\/\\/ a short fading trail/.test(String(ctDraw))`));
    // the mowed grass, drawn once into the background
    check('mowed lanes fan out across the outfield (light and dark across a row of grass)', await ev(`(()=>{const g=BF.G,c=CT.bg;if(!c)return false;const d=c.width/g.W,y=Math.round(ctPt(g,0,0.3,0).gy*d),row=c.getContext('2d').getImageData(0,y,c.width,1).data;let ch=0,prev=null;for(let i=0;i<c.width;i+=2){const v=row[i*4+1];if(prev!==null&&Math.abs(v-prev)>3)ch++;prev=v;}return ch>=4;})()`));
    check('…and 3 bands near her line (half way in is lighter)', await ev(`(()=>{const g=BF.G,c=CT.bg,d=c.width/g.W,px=z=>c.getContext('2d').getImageData(2,Math.round(ctPt(g,0,z,0).gy*d),1,1).data[1];return px(ctZ(0.5))>px(ctZ(0.15))&&px(ctZ(0.5))>px(ctZ(0.85));})()`));
    await waitFor(`CT.state==='ready'`,4000);
    for(const l of ['easy','medium']){
      await ev(`document.querySelector('#bfTabs [data-lvl=${l}]').click()`); await sleep(150); await ev(`ctStart()`); await waitFor(`CT.state==='fly'`,3000); await sleep(350);
      if(l==='easy') check('Easy balls all land on her line, so the bat always says CRACK!', await ev(`CT.word&&CT.word.i===0&&CATCH_HITS.easy.every(h=>ctTier(h[3])===0)`));
      await shot('CR3-'+l); await waitFor(`CT.state==='ready'`,5000);
    }
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(200);
    await ev(`document.querySelector('#bfTabs [data-lvl=hard]').click()`); await sleep(150); await ev(`CT.game[0]=[0.8,1.5,0,0];ctStart()`); await waitFor(`CT.state==='fly'`,3000); await sleep(100);
    check('phone: the CRACK! word stays inside the field', await ev(`(()=>{const g=BF.G,hp=bfPt(g,0,1,0),hs=g.H*0.15*Math.pow(hp.s,0.3),fs=Math.max(16,Math.round(hs*0.5*1.15));return Math.min(g.W-fs*2,hp.x+hs*0.7)+fs*1.8<=g.W&&Math.max(fs,hp.gy-hs*1.15)-fs>=-2;})()`));
    await shot('CR4-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    await waitFor(`CT.state==='ready'`,5000);
    await ev(`closeModal();P().ball=JSON.parse(${JSON.stringify(cSaved)});setSound(${cSound});save();show('room');goRoom(1)`);
    check('v1.68 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.68')`));
  }

  console.log('Level bands + first-time setup (v1.69)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||3000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const ttl=()=>ev(`document.querySelector('#modal').classList.contains('hidden')?'':document.querySelector('#modalTitle').textContent`);
    const body=()=>ev(`document.querySelector('#modalBody').textContent`);
    const tap=t=>ev(`(b=>{if(b)b.click();return !!b;})(${mbtn(t)})`);
    await ev(`closeModal();stkPaused=true;show('room');goRoom(1)`); await sleep(200);
    await ev(`window._bdDB=JSON.stringify(DB);window._bdWv=webVoice`);
    // the bands
    check('4 level bands: Little, Easy, Normal, Challenge', await ev(`BAND_IDS.join()==='little,easy,normal,challenge'&&BAND_IDS.every(k=>BANDS[k].icon&&BANDS[k].name&&BANDS[k].say)`));
    check('old rooms get the band that matches their Easy switch; a mixed-up band follows Easy mode', await ev(`(()=>{const mk=(x)=>{const q=JSON.parse(JSON.stringify(P()));delete q.band;Object.assign(q,x);normalize(q);return q;};
      const a=mk({easy:true}),b=mk({easy:false}),c=mk({band:'little',easy:true}),d=mk({band:'challenge',easy:true}),e=mk({band:'zzz',easy:false}),f=mk({band:'normal',easy:true});
      return a.band==='easy'&&b.band==='normal'&&c.band==='little'&&c.easy&&d.band==='easy'&&e.band==='normal'&&!e.easy&&f.band==='easy';})()`));
    check('setBand keeps Easy mode in step, and Read to me follows it (on for Little and Easy)', await ev(`(()=>{const q=newProfile('Zed','white','pink','⭐');const r=[];
      for(const b of BAND_IDS){setBand(q,b);r.push(q.band===b&&q.easy===(b==='little'||b==='easy')&&readOn(q)===q.easy&&bandOf(q)===b);}return r.every(x=>x);})()`));
    check('a new Challenge room starts every game on Medium (I Spy on 2 stars)', await ev(`(()=>{const q=newProfile('Zed','white','pink','⭐');setBand(q,'challenge');
      return q.soccer.level==='medium'&&q.soccer.keep.level==='medium'&&q.ball.bat.level==='medium'&&q.ball.catch.level==='medium'&&q.stage.level==='medium'&&q.code.level==='medium'
        &&Object.values(q.brain.level).every(l=>l==='medium')&&q.spy.lvl===2;})()`));
    check('…but a game that already has progress keeps its level', await ev(`(()=>{const q=newProfile('Zed','white','pink','⭐');q.soccer.best.easy=3;q.brain.solved=['snack:e1'];q.ball.bat.prizes=['easy'];
      setBand(q,'challenge');return q.soccer.level==='easy'&&q.brain.level.snack==='easy'&&q.brain.level.memory==='medium'&&q.ball.bat.level==='easy'&&q.ball.catch.level==='medium';})()`));
    check('…and only when it becomes Challenge (a level picked later is left alone)', await ev(`(()=>{const q=newProfile('Zed','white','pink','⭐');setBand(q,'challenge');q.soccer.level='easy';setBand(q,'challenge');return q.soccer.level==='easy';})()`));
    check('Free Play +2 by band: Little/Easy any level, Normal Medium+, Challenge Hard only', await ev(`(()=>{const q=newProfile('Zed','white','pink','⭐'),t=b=>{setBand(q,b);return BRAIN_LVLS.map(l=>bandThink(q,l)?1:0).join('');};
      return BRAIN_LVLS.join()==='easy,medium,hard'&&t('little')==='111'&&t('easy')==='111'&&t('normal')==='011'&&t('challenge')==='001';})()`));
    // Free Play through the screen, in a Challenge room
    await ev(`setBand(P(),'challenge');P().free={day:FP_TEST_DAY,n:0};fpToldDay=''`); const bc0=await ev('P().coins');
    await ev(`show('brain');fpBrain('snack','medium');_fpSolve()`); await sleep(1100);
    check('Challenge: a Medium 🎲 Snack Stand pays +1 from the daily 10', await ev(`P().coins===${bc0}+1&&P().free.n===1`), await ev(`[P().coins-${bc0},P().free.n]`));
    await ev(`closeModal();fpBrain('snack','hard');_fpSolve()`); await sleep(1100);
    check('…and a Hard one pays +2, outside the daily 10', await ev(`P().coins===${bc0}+3&&P().free.n===1&&/[+]2/.test(document.querySelector('#modalBody').textContent)`));
    await ev(`closeModal();show('room')`); await sleep(150);
    // Settings
    await ev(`settingsModal()`);
    check('Settings shows the room\'s level (no Easy mode switch any more)', await ev(`!document.querySelector('#sEasy')&&document.querySelector('#sBand').textContent.includes('🔥 Level: Challenge')&&!!document.querySelector('#sSetup')`));
    await ev(`document.querySelector('#sBand').click()`); await sleep(100);
    check('the Level box: 4 big buttons, icons and names only (no ages), Challenge picked', await ev(`(()=>{const b=[...document.querySelectorAll('#stBand button')];return b.length===4&&b.every(x=>x.getBoundingClientRect().height>=48)
      &&!/[0-9]/.test(document.querySelector('#stBand').textContent+document.querySelector('#stBandSay').textContent)&&document.querySelector('#stBand .on').dataset.band==='challenge';})()`));
    await shot('SU1-level-box');
    await ev(`document.querySelector('#stBand [data-band=easy]').click()`);
    check('picking a band says what it does', (await ev(`document.querySelector('#stBandSay').textContent`))===await ev(`BANDS.easy.say`));
    await tap('Save'); await sleep(150);
    check('Save: the room is Easy (Easy mode on) and Settings says so', await ev(`P().band==='easy'&&P().easy&&document.body.classList.contains('easy')&&document.querySelector('#sBand').textContent.includes('Easy')`));
    await ev(`DB.settings.pin='4321';settingsModal();document.querySelector('#sBand').click()`); await sleep(100);
    check('with a grown-up PIN, changing the level asks for it', await ev(`!!document.querySelector('#pinPad')&&!document.querySelector('#stBand')`));
    await ev(`settingsModal();document.querySelector('#sSetup').click()`); await sleep(100);
    check('…and so does 🧰 Grown-up setup', await ev(`!!document.querySelector('#pinPad')`));
    await ev(`setupPin(true)`); await sleep(50);
    check('setup again with a PIN on: it just says the PIN is on', (await ttl()).includes('Grown-up PIN')&&(await body()).includes('PIN is on'));
    await ev(`closeModal();DB.settings.pin='';setBand(P(),'normal');applyEasy()`);
    // New Room box
    await ev(`show('profiles');document.querySelector('#newProfBtn').click()`); await sleep(150);
    check('the New Room box has a Level row, Normal picked', await ev(`document.querySelectorAll('#npBand button').length===4&&document.querySelector('#npBand .on').dataset.band==='normal'`));
    await ev(`document.querySelector('#npName').value='Rowan';document.querySelector('#npBand [data-band=challenge]').click();document.querySelector('#npBand').scrollIntoView({block:'center'})`);
    await shot('SU2-new-room-level');
    await ev(`[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(400);
    check('a new Challenge room: band saved, games start on Medium, Easy mode off', await ev(`P().name==='Rowan'&&P().band==='challenge'&&!P().easy&&P().soccer.level==='medium'&&P().stage.level==='medium'`));
    await ev(`closeModal();show('profiles')`); await sleep(150);
    check('its room card shows 🔥 Challenge', await ev(`[...document.querySelectorAll('.pcard')].some(c=>c.textContent.includes('Rowan')&&c.textContent.includes('🔥 Challenge'))`));
    await ev(`(()=>{const p=DB.profiles.find(x=>x.name==='Rowan');document.querySelector('.pcard[data-id="'+p.id+'"] [data-act=edit]').click();})()`); await sleep(150);
    check('✏️ Change Room shows the level too', await ev(`document.querySelector('#npBand .on').dataset.band==='challenge'`));
    await ev(`document.querySelector('#npBand [data-band=little]').click();[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(150);
    check('…and changing it there saves it (🧸 Little = Easy mode on)', await ev(`(p=>p.band==='little'&&p.easy)(DB.profiles.find(x=>x.name==='Rowan'))`));
    // 👋 the first-time setup on a brand-new device
    await ev(`DB=fixDB(null);setupSkipped=false;show('profiles');setupCheck()`); await sleep(100);
    check('a brand-new device: the setup opens, for any grown-up', (await ttl()).includes('Hi, grown-up')&&(await body()).includes('no internet use'));
    await shot('SU3-welcome');
    await ev(`webVoice=null`); await tap('Start'); await sleep(100);
    check('step 2: the grown-up PIN (Skip or Set a PIN)', (await ttl()).includes('Grown-up PIN')&&!!(await ev(`${mbtn('Skip')}`))&&!!(await ev(`${mbtn('Set a PIN')}`)));
    await shot('SU4-pin');
    await tap('Set a PIN'); await sleep(100);
    await pinType('2468'); await pinType('2468'); await sleep(200);
    check('…setting a PIN goes on to step 3: the New Room box with its Level row', await ev(`DB.settings.pin==="2468"`)&&(await ttl()).includes('New Room')&&await ev(`!!document.querySelector('#npBand')`));
    await ev(`document.querySelector('#npName').value='Juniper';document.querySelector('#npBand [data-band=little]').click();[...document.querySelectorAll('#modalBtns button')].pop().click()`); await sleep(400);
    check('the room is made (🧸 Little), it opens, and setup counts as done', await ev(`cur==='room'&&P().name==='Juniper'&&P().band==='little'&&P().easy&&DB.settings.setupDone>0`));
    check('step 4 with no voice on the device: how to add one (iPad and Android)', (await ttl()).includes('Read to me')&&/Spoken Content/.test(await body())&&/Text-to-speech/.test(await body()));
    await shot('SU5-no-voice');
    await tap('Next'); await sleep(100);
    check('step 5: backups', (await ttl()).includes('Keep the room safe')&&/Backup/.test(await body())&&!/Home Screen/.test(await body()));
    await shot('SU6-backup');
    await tap('Later'); await sleep(200);
    check('Later: setup ends in the room, the buddy says all set', await ev(`document.querySelector('#modal').classList.contains('hidden')&&cur==='room'`)&&/All set/.test(await ev(`document.body.textContent`)));
    // again from Settings, with a voice, on an iPad in Safari
    await ev(`DB.settings.pin='';webVoice={lang:'en-US',name:'Test voice'};IOS_FAKE=true;settingsModal();document.querySelector('#sSetup').click()`); await sleep(100);
    check('🧰 Grown-up setup from Settings starts at the PIN', (await ttl()).includes('Grown-up PIN'));
    await tap('Skip'); await sleep(100);
    check('with a voice: Can you hear me? (Nothing / Again / I heard it)', (await ttl()).includes('Can you hear me')&&!!(await ev(`${mbtn('Nothing')}`))&&!!(await ev(`${mbtn('Again')}`))&&!!(await ev(`${mbtn('I heard it')}`)));
    await shot('SU7-voice');
    await tap('Again'); await sleep(50);
    check('🔁 Again keeps the box open', (await ttl()).includes('Can you hear me'));
    await tap('Nothing'); await sleep(100);
    check('✖ Nothing: check the volume, and how to add a voice', (await ttl()).includes('No voice')&&/volume/.test(await body())&&/Spoken Content/.test(await body()));
    await tap('Next'); await sleep(100);
    check('an iPad in Safari (not from the Home Screen): the backup step says Add to Home Screen', /Add to Home Screen/.test(await body()));
    await tap('Back up now'); await sleep(400);
    check('💾 Back up now opens Backup & Restore', (await ttl()).includes('Backup'));
    await ev(`closeModal();IOS_FAKE=false;webVoice=window._bdWv`);
    // Skip, and I have a backup
    await ev(`DB=fixDB(null);setupSkipped=false;show('profiles');setupCheck()`); await sleep(100);
    await tap('Skip'); await sleep(100);
    check('Skip: just the rooms screen, and the setup stays away until the app opens again', await ev(`document.querySelector('#modal').classList.contains('hidden')&&cur==='profiles'&&(setupCheck(),document.querySelector('#modal').classList.contains('hidden'))&&!DB.settings.setupDone`));
    await ev(`setupSkipped=false;setupCheck()`); await sleep(50); await tap('I have a backup'); await sleep(100);
    check('📂 I have a backup opens Restore', (await ttl()).includes('Restore'));
    await ev(`doRestore(window._bdDB)`); await sleep(300);
    check('restoring on a new device counts as set up (no setup again)', await ev(`DB.profiles.length>0&&DB.settings.setupDone>0&&!needSetup()`));
    check('a device that had rooms before v1.69 never sees the setup; one with none does', await ev(`fixDB({version:37,profiles:[{name:'A'}],settings:{}}).settings.setupDone>0&&fixDB({version:37,profiles:[],settings:{}}).settings.setupDone===0&&fixDB({version:37,profiles:[{name:'A'}],settings:{setupDone:0}}).settings.setupDone===0`));
    // 💾 the backup line on the rooms screen
    await ev(`DB.settings.lastBackup=Date.now()-31*86400000;DB.settings.setupDone=Date.now()-40*86400000;show('profiles')`); await sleep(100);
    check('no backup for 30+ days: a small grown-up line on the rooms screen', await ev(`!document.querySelector('#bkNag').classList.contains('hidden')&&document.querySelector('#bkNag').getBoundingClientRect().height>=48`));
    await shot('SU8-backup-line');
    await ev(`document.querySelector('#bkNag').click()`); await sleep(400);
    check('tapping it opens Backup', (await ttl()).includes('Backup'));
    await ev(`closeModal();backupSaved()`);
    check('a backup hides it', await ev(`document.querySelector('#bkNag').classList.contains('hidden')`));
    check('…and it never shows inside a room', await ev(`(DB.settings.lastBackup=1,show('room'),getComputedStyle(document.querySelector('#scr-profiles')).display==='none')`));
    await ev(`DB.settings.lastBackup=0;DB.settings.setupDone=Date.now();show('profiles')`);
    check('a device set up today with no backup yet: no line yet', await ev(`document.querySelector('#bkNag').classList.contains('hidden')`));
    // phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(200);
    await ev(`setupStart()`); await sleep(100); await shot('SU9-phone-welcome');
    await ev(`roomModal(null)`); await sleep(100);
    check('phone: the Level buttons fit across', await ev(`[...document.querySelectorAll('#npBand button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=48;})`));
    await shot('SU10-phone-new-room');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    await ev(`closeModal();DB=fixDB(JSON.parse(window._bdDB));DB.profiles.forEach(normalize);DB.settings.pin='';save();show('profiles')`); await sleep(150);
    check('v1.69 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.69')`));
  }

  console.log('Spoken instructions (v1.70)');
  {
    const said=()=>ev(`window._said.slice()`);
    const last=()=>ev(`window._said[window._said.length-1]||''`);
    const clean=t=>ev(`spkClean(${JSON.stringify(t)})`);
    await ev(`closeModal();stkPaused=true;window._spSaved=JSON.stringify(P());window._spSound=DB.settings.sound;window._said=[];window.AndroidBridge={speak(t){window._said.push(t);}};
      DB.settings.sound=true;P().speak=null;setBand(P(),'easy');show('room');goRoom(1);applyEasy()`); await sleep(200);
    const lineOk=`(t,max)=>{const c=spkClean(t);return !!c&&!/[\\p{Extended_Pictographic}]/u.test(c)&&c.split(' ').length<=(max||20);}`;
    // every place has a line
    const places=await ev(`(()=>{const ok=${lineOk},bad=[],at=(name,fn)=>{try{fn();const L=speakLine();if(!L||!ok(L.t))bad.push(name+': '+(L&&L.t));}catch(e){bad.push(name+' ✖ '+e.message);}};
      at('closet',()=>show('closet'));at('art',()=>show('art'));at('photocards',()=>{show('cards');setCardView('make');});at('binder',()=>setCardView('binder'));
      at('stickers',()=>openStickers('room'));
      ['popit','squish','spin','slime','cube','maze'].forEach(t=>at('fidget '+t,()=>{show('fidget');setFidTab(t);}));
      ['kick','keep','trick'].forEach(m=>at('soccer '+m,()=>{P().soccer.mode=m;show('soccer');}));
      ['bat','catch','derby'].forEach(m=>at('ball '+m,()=>{P().ball.mode=m;show('ball');}));
      at('stage',()=>show('stage'));at('code list',()=>show('code'));at('code puzzle',()=>clOpen('easy',0));
      at('brain menu',()=>show('brain'));at('brain puzzle',()=>brPuzzle('snack','easy',0));at('fact cards',()=>factBinder());
      at('music',()=>show('music'));at('dance',()=>show('dance'));at('garden',()=>show('garden'));at('walk',()=>wkOpen());
      at('runway',()=>{show('closet');rwOpen();});at('little',()=>show('little'));at('little coloring',()=>ltGo('colorPick'));at('sound mat',()=>ltGo('mat'));
      show('room');return bad;})()`);
    check('every screen, tab and mode has a spoken line (short, no emoji)', places.length===0, places);
    const brBad=await ev(`(()=>{const ok=${lineOk},bad=[];Object.keys(BRAIN_GAMES).forEach(g=>['easy','medium','hard'].forEach(l=>(BRAIN_GAMES[g].puzzles[l]||[]).forEach((pz,i)=>{
      if(!BR_SPEAK[g]||!ok(BR_SPEAK[g](pz,l),30))bad.push(g+':'+l+i+' '+(BR_SPEAK[g]&&BR_SPEAK[g](pz,l)));})));return bad;})()`);
    check('every fixed Brain Games puzzle has a spoken question (no emoji, 30 words at most)', brBad.length===0, brBad.slice(0,6));
    check('…and Word Builder bank words: trace, look and listen', await ev(`(()=>{const ok=${lineOk},pz={bank:1,w:'CAT'},r=[];['easy','medium','hard'].forEach(l=>{WB.look=true;r.push(BR_SPEAK.word(pz,l));WB.look=false;r.push(BR_SPEAK.word(pz,l));});
      return r.every(t=>ok(t)&&t.includes('cat'))&&r[0].startsWith('Copy')&&r[2].startsWith('Look')&&r[3].startsWith('Listen');})()`));
    check('every Code Lab puzzle has a spoken line, and its oops lines say no emoji', await ev(`(()=>{const ok=${lineOk};return Object.keys(CODE_PUZZLES).every(l=>CODE_PUZZLES[l].every(pz=>ok(clSpeak(l,pz))))&&Object.values(CL_OOPS).every(o=>ok(o[1],25));})()`));
    check('fractions and coins are said as words', (await clean('Put 1/2 and 3/4 on it. 5 🪙'))==='Put one half and 3 fourths on it. 5 coins', await clean('Put 1/2 and 3/4 on it. 5 🪙'));
    // by itself, in an Easy room
    await ev(`window._said=[];spkLast='';document.querySelector('#roomSvg [data-hot=shelf]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
    check('tapping the shelf in an Easy room: it says what to do there, not just "Fidget shelf"', await ev(`cur==='fidget'&&window._said.length===1&&window._said[0]===spkClean(speakLine().t)`), await said());
    await ev(`window._said=[];setFidTab('spin');spkCheck()`);
    check('a new fidget tab says its own line', (await last())===await clean(await ev(`document.querySelector('#fid-spin .fid-tip').textContent`)));
    await ev(`window._said=[];spkCheck()`);
    check('…and staying in the same place says nothing again', (await said()).length===0);
    await ev(`show('brain');brPuzzle('train','easy',0);window._said=[];spkCheck()`);
    check('Easy mode: the screen shows only "🚂 ❓", but it says the question', await ev(`document.querySelector('#brQ .br-ask').textContent.includes('❓')`)&&(await last())==='Which wagon goes in the empty spot?', await last());
    await ev(`window._said=[];brOops(document.querySelector('#brQ'))`);
    check('a wrong answer says "Not quite. Try again!"', (await last())==='Not quite. Try again!');
    await ev(`window._said=[];brHint('A little more! You need 3/4. 💪')`);
    check('a Fraction Bakery hint is said in words (and only said in Easy mode)', (await last())==='A little more! You need 3 fourths.'&&await ev(`!document.querySelector('#brMsg').textContent.includes('3/4')`), await last());
    await ev(`show('room');window._said=[];say('Hi there! ✨')`);
    check('the buddy\'s speech bubble is read aloud', (await last())==='Hi there!');
    await ev(`(()=>{const p=P();if(!p.visit.cur)p.visit.cur=VISIT_WISHES[0].id;window._said=[];visitTap();})()`); await sleep(100);
    check('a visitor\'s wish is read aloud', /is visiting!/.test(await last()), await last());
    await ev(`closeModal()`);
    check('slower in Little and Easy rooms (0.8), the usual speed otherwise', await ev(`(()=>{const a=spkRate();setBand(P(),'normal');const b=spkRate();setBand(P(),'little');const c=spkRate();setBand(P(),'easy');return a===0.8&&b===0.95&&c===0.8;})()`));
    // when it stays quiet
    await ev(`P().speak=false;window._said=[];spkLast='';show('closet')`); await sleep(100);
    check('with Read to me off, nothing is said by itself', (await said()).length===0);
    await ev(`document.querySelector('#scr-closet .say-btn').click()`); await sleep(50);
    check('…but 🔊 says it again when she asks', (await last())===await clean(await ev(`SPK_FIXED.closet`)));
    await ev(`P().speak=null;DB.settings.sound=false;window._said=[];spkLast='';show('art')`); await sleep(100);
    check('🔇 sound off: nothing by itself (not even a button\'s name)', (await said()).length===0&&await ev(`(document.querySelector('#scr-art .say-btn').click(),window._said.length===1)`));
    await ev(`DB.settings.sound=true;show('room')`);
    check('never during a Stage song', await ev(`(()=>{cur='stage';STG.state='play';window._said=[];tell('Hello there');const n=window._said.length;STG.state='pick';cur='room';return n===0;})()`));
    // the 🔊 buttons
    check('a 🔊 button in every screen\'s top bar (not the rooms, the room or About), 48 px, labeled', await ev(`(()=>{const b=[...document.querySelectorAll('.say-btn')];return b.length===17&&b.every(x=>x.getAttribute('aria-label')==='Say it again'&&!x.classList.contains('hidden'))
      &&!document.querySelector('#scr-room .say-btn,#scr-profiles .say-btn,#scr-about .say-btn');})()`), await ev(`document.querySelectorAll('.say-btn').length`));
    await ev(`show('closet')`); await sleep(50);
    check('…48 px', await ev(`(r=>r.width>=48&&r.height>=48)(document.querySelector('#scr-closet .say-btn').getBoundingClientRect())`));
    await shot('SP1-closet-say');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(200);
    const tight=await ev(`(()=>{const bad=[];['closet','fidget','art','cards','soccer','ball','stage','code','music','dance','runway','garden','little','brain','stickers'].forEach(n=>{try{show(n);}catch(e){}
      const s=document.querySelector('#scr-'+n),b=s&&s.querySelector('.say-btn'),bar=s&&s.querySelector('.topbar');if(!b)return;const r=b.getBoundingClientRect();
      if(r.right>innerWidth+0.5||r.width<48||bar.scrollWidth>bar.clientWidth+1)bad.push(n);});show('room');return bad;})()`);
    check('phone: every 🔊 fits in its top bar', tight.length===0, tight);
    await ev(`show('cards')`); await sleep(100); await shot('SP2-phone-cards-say');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    await ev(`delete window.AndroidBridge;window._spWv=webVoice;webVoice=null;sayBtns()`);
    check('no voice on the device: no 🔊 buttons', await ev(`[...document.querySelectorAll('.say-btn')].every(b=>b.classList.contains('hidden'))`));
    await ev(`webVoice=window._spWv;sayBtns();closeModal();{const q=JSON.parse(window._spSaved),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);}DB.settings.sound=window._spSound;save();show('room');goRoom(1);applyEasy()`);
    check('v1.70 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.70')`));
  }

  console.log('Little mode (v1.71)');
  {
    const vis=sel=>ev(`(e=>!!e&&e.offsetParent!==null&&getComputedStyle(e).display!=='none')(document.querySelector(${JSON.stringify(sel)}))`);
    const press=async(ms)=>{await ev(`document.querySelector('#lockBtn').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}))`);await sleep(ms);
      await ev(`(b=>{b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}));b.dispatchEvent(new MouseEvent('click',{bubbles:true}));})(document.querySelector('#lockBtn'))`);await sleep(150);};
    await ev(`closeModal();stkPaused=true;window._lkSaved=JSON.stringify(P());window._lkSound=DB.settings.sound;window._lkPin=DB.settings.pin;DB.settings.pin='';
      window._said=[];window.AndroidBridge={speak(t){window._said.push(t);}};DB.settings.sound=true;show('room');goRoom(1)`); await sleep(150);
    // save data
    check('saved: Little mode is on for Little rooms and off for the others (older saves too)', await ev(`(()=>{const mk=o=>{const q=JSON.parse(JSON.stringify(P()));Object.assign(q,o);delete q.little.lock;normalize(q);return q;};
      return mk({band:'little',easy:true}).little.lock===true&&mk({band:'easy',easy:true}).little.lock===false&&mk({band:'normal',easy:false}).little.lock===false
        &&(q=>{q.little.lock=true;q.band='normal';q.easy=false;normalize(q);return q.little.lock===true;})(JSON.parse(JSON.stringify(P())));})()`));
    check('changing the level to Little turns it on, and away from Little turns it off', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.band='normal';q.easy=false;const r=[];
      setBand(q,'little');r.push(q.little.lock);setBand(q,'easy');r.push(!q.little.lock);q.little.lock=true;setBand(q,'normal');r.push(q.little.lock);return r.every(x=>x);})()`));
    // locked
    await ev(`setBand(P(),'little');LOCK.open='';show('room');goRoom(1)`); await sleep(150);
    check('a Little room is locked: only 🧸 Play and 🔒 in the top bar', await ev(`document.body.classList.contains('locked')&&lockOn()`)&&await vis('#littleBtn')&&await vis('#lockBtn')
      &&!(await vis('#mapBtn'))&&!(await vis('#decoBtn'))&&!(await vis('#setBtn'))&&!(await vis('#stkBtn'))&&!(await vis('#spyBtn'))&&!(await vis('#roomSnapBtn')));
    check('…🌙 and 🔊 stay', await vis('#nightBtn')&&await vis('#soundBtn'));
    check('…the 🔒 is 48 px', await ev(`(r=>r.width>=48&&r.height>=48)(document.querySelector('#lockBtn').getBoundingClientRect())`));
    await shot('LK1-locked-room');
    check('only one room arrow: the Kitchen (the Backyard is past it, since v1.91)', await ev(`(a=>a.length===1&&a[0]==='6')([...document.querySelectorAll('#roomTabs [data-go]')].map(b=>b.dataset.go))`));
    check('the Loft and the Studio stay shut (goRoom), the Backyard opens', await ev(`(()=>{goRoom(2);const a=roomNo;goRoom(4);const b=roomNo;goRoom(3);const c=roomNo;goRoom(1);return a===1&&b===1&&c===3;})()`));
    const out=await ev(`(()=>{const bad=[];['art','cards','stage','code','music','dance','runway','stickers','about','profiles'].forEach(n=>{show(n);if(cur!=='room')bad.push(n);});return bad;})()`);
    check('every other screen sends her back to the room (rooms list, Art, Stage, Code Lab, Music, About…)', out.length===0, out);
    const ins=await ev(`(()=>{const bad=[];LOCK_SCREENS.forEach(n=>{show(n);if(cur!==n)bad.push(n);});show('room');return bad;})()`);
    check('…and the safe ones open: Play, fidgets, Closet, sports, Brain Games, Garden, Walks', ins.length===0, ins);
    check('the desk sign says 🧸 Play, and the corkboard has no sign', await ev(`document.querySelector('#roomSvg [data-hot=desk]').textContent.includes('Play')&&!document.querySelector('#roomSvg [data-hot=desk]').textContent.includes('Art')&&!document.querySelector('#roomSvg [data-hot=photo]').textContent.includes('Photocards')`));
    await ev(`P().speak=true;window._said=[];document.querySelector('#roomSvg [data-hot=photo]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
    check('the corkboard only wiggles: nothing opens and nothing is said', await ev(`cur==='room'&&document.querySelector('#roomSvg [data-hot=photo]').classList.contains('lk-wig')&&window._said.length===0`), await ev(`JSON.stringify(window._said)`));
    await ev(`window._said=[];document.querySelector('#roomSvg [data-hot=desk]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
    check('the desk opens 🧸 Play (Coloring, Sound Mat, Peekaboo) and says its line', await ev(`cur==='little'&&LT.view==='menu'&&window._said.length===1&&window._said[0]===spkClean(SPK_FIXED.littleMenu)`), await ev(`JSON.stringify(window._said)`));
    await ev(`show('room')`); await sleep(100);
    await ev(`document.querySelector('#roomSvg [data-hot=shelf]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
    check('the shelf opens the Fidget Shelf', await ev(`cur==='fidget'`));
    await ev(`window._said=[];show('room')`); await sleep(100);
    check('back in the room it says what she can tap (short, no emoji)', await ev(`window._said.length===1&&window._said[0]===lockLine()&&!/[\\p{Extended_Pictographic}]/u.test(lockLine())&&lockLine().split(' ').length<=20`), await ev(`JSON.stringify(window._said)`));
    await ev(`window._said=[];document.querySelector('#lockBtn').dispatchEvent(new MouseEvent('click',{bubbles:true}))`); await sleep(100);
    check('tapping 🔒 never tells her to press and hold', await ev(`!window._said.some(t=>/hold/i.test(t))`));
    await ev(`P().speak=null`);
    check('no visitors while locked', await ev(`visitG(P())===''`));
    check('Android Back never leaves the room', await ev(`androidBack()&&cur==='room'&&androidBack()&&cur==='room'`));
    check('…but still goes back inside a game (Fidget Shelf → room)', await ev(`(show('fidget'),androidBack())&&cur==='room'`));
    check('closing and opening the app: straight back into the locked room', await ev(`(()=>{show('room');cur='profiles';lockStart();return cur==='room'&&lockOn();})()`));
    // the games
    await ev(`P().soccer.mode='trick';P().soccer.level='hard';P().soccer.keep.level='medium';show('soccer')`); await sleep(150);
    check('Soccer: Tricks becomes Kick, on Easy', await ev(`P().soccer.mode==='kick'&&P().soccer.level==='easy'&&P().soccer.keep.level==='easy'`));
    check('…only ⚽ Kick, 🧤 Keep and Easy show (no Tricks, Duel, Medium, Hard)', await vis('#socTabs [data-mode=kick]')&&await vis('#socTabs [data-mode=keep]')&&await vis('#socTabs [data-lvl=easy]')
      &&!(await vis('#socTabs [data-mode=trick]'))&&!(await vis('#socTabs [data-duo]'))&&!(await vis('#socTabs [data-lvl=medium]'))&&!(await vis('#socTabs [data-lvl=hard]')));
    await shot('LK2-soccer');
    await ev(`P().ball.mode='derby';P().ball.bat.level='hard';show('ball')`); await sleep(150);
    check('Ball Field: Derby becomes Bat, on Easy; only Bat, Catch and Easy show', await ev(`P().ball.mode==='bat'&&P().ball.bat.level==='easy'`)&&await vis('#bfTabs [data-mode=catch]')
      &&!(await vis('#bfTabs [data-mode=derby]'))&&!(await vis('#bfTabs [data-duo]'))&&!(await vis('#bfTabs [data-lvl=medium]')));
    await ev(`P().brain.level.snack='hard';show('brain')`); await sleep(150);
    check('Brain Games: every game on Easy, no 📅 Puzzle of the Day or 👯 Memory for 2', await ev(`Object.values(P().brain.level).every(l=>l==='easy')`)&&!(await vis('#brMenu [data-potd]'))&&!(await vis('#brMenu .tg-mem-btn')));
    await ev(`brOpen('memory')`); await sleep(150);
    check('…inside a game only the Easy tab shows', await vis('#brTabs [data-lvl=easy]')&&!(await vis('#brTabs [data-lvl=medium]'))&&!(await vis('#brTabs [data-lvl=hard]'))&&!(await vis('#brTabs [data-duo]')));
    await ev(`show('closet')`); await sleep(150);
    check('Closet: dress-up stays (🎲 Surprise me, 🎨 Dress like…); no ✏️ rename or 👠 Runway', await vis('#randomBtn')&&await vis('#dressBtn')&&await vis('#closetGrid')&&!(await vis('#mascotNameBtn'))&&!(await vis('#runwayBtn')));
    await shot('LK3-closet');
    await ev(`show('room');if(!petKind(P()))P().pet.kind='bat';petMenu()`); await sleep(150);
    check('the pet menu: no ✏️ Name or 🔄 Change', !(await vis('#modalBody [data-pa=name]'))&&!(await vis('#modalBody [data-pa=change]'))&&await vis('#modalBody [data-pa=pat]'));
    await ev(`closeModal()`);
    // 🔒 press and hold
    await press(400);
    check('a quick press only shakes: still locked', await ev(`lockOn()&&document.querySelector('#lockBtn').classList.contains('shake')`));
    const padType=async c=>{for(const k of c){await ev(`document.querySelector('#pinPad [data-k="${k}"]').click()`);await sleep(30);}await sleep(250);};
    await press(3300);
    check('press and hold 3 seconds (no PIN): asks for 4 numbers written as words (v1.88)', await ev(`(t=>/^Type \\w+ · \\w+ · \\w+ · \\w+$/.test(t)&&!/\\d/.test(t))(document.querySelector('.lk-ask').textContent)&&lockOn()`));
    await shot('LK3b-words');
    await padType(await ev(`lockCheck.want==='0000'?'1111':'0000'`));
    check('…a wrong code closes the box and stays locked', await ev(`lockOn()&&document.querySelector('#modal').classList.contains('hidden')`));
    await press(3300); await padType(await ev(`lockCheck.want`));
    check('…the right one: unlocked, and the full room is back', await ev(`!lockOn()&&!document.body.classList.contains('locked')`)&&await vis('#setBtn')&&await vis('#decoBtn'));
    check('…the 🔒 is now "Lock", and other screens open', await ev(`document.querySelector('#lockBtn').textContent.includes('Lock')&&(show('art'),cur==='art')`));
    await ev(`show('room')`); await sleep(100); await shot('LK4-unlocked');
    await ev(`document.querySelector('#lockBtn').click()`); await sleep(150);
    check('tapping 🔒 Lock locks it again', await ev(`lockOn()&&document.body.classList.contains('locked')`));
    await ev(`DB.settings.pin='1357'`); await press(3300);
    check('with a PIN: the hold asks for it', (await title()).includes('PIN')&&await ev(`lockOn()`));
    await pinType('1357');
    check('…and the right PIN unlocks it', await ev(`!lockOn()&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(`DB.settings.pin=''`);
    // ⚙️ Settings → Level
    await ev(`bandModal()`); await sleep(100);
    check('⚙️ Settings → Level has the 🧸 Little mode switch (On here)', await ev(`!!document.querySelector('#stLock')&&document.querySelector('#stLock').textContent.includes('On')`));
    await shot('LK5-level-switch');
    await ev(`document.querySelector('#stBand [data-band=easy]').click()`);
    check('…picking 🐣 Easy turns it Off', await ev(`document.querySelector('#stLock').textContent.includes('Off')`));
    await ev(`document.querySelector('#stLock').click();${mbtn('Save')}.click()`); await sleep(200);
    check('…the switch can turn it on for an Easy room; saving keeps the grown-up in until they tap 🔒 Lock', await ev(`P().band==='easy'&&P().little.lock===true&&!lockOn()`));
    await ev(`closeModal();bandModal();document.querySelector('#stLock').click();${mbtn('Save')}.click()`); await sleep(200);
    check('…and Off saves Off', await ev(`P().little.lock===false&&!lockOn()`));
    await ev(`closeModal()`);
    // 🎨 Dress like…
    await ev(`(()=>{const p=P();['top:jersey','bottom:shorts','legs:soccer','shoes:cleats'].forEach(k=>{if(!p.owned.includes(k))p.owned.push(k);});p.look.top='tee';show('closet');})()`); await sleep(150);
    await ev(`document.querySelector('#dressBtn').click()`); await sleep(150);
    check('🎨 Dress like… shows the themes she has clothes for', await ev(`!!document.querySelector('#modalBody [data-dress=sport]')&&[...document.querySelectorAll('#modalBody [data-dress]')].every(b=>dressThemes(P())[b.dataset.dress])`));
    await shot('LK6-dress-like');
    const before=await ev(`JSON.stringify({kind:P().look.kind,face:P().look.face,fur:P().look.fur})`);
    await ev(`document.querySelector('#modalBody [data-dress=sport]').click()`); await sleep(150);
    check('…tapping ⚽ Sport puts on her sport clothes and keeps the buddy, fur and face', await ev(`(()=>{const l=P().look,th=k=>themesOf(k,itemOf(k.split(':')[0],k.split(':')[1])).includes('sport');
      return document.querySelector('#modal').classList.contains('hidden')&&th('top:'+l.top)&&th('bottom:'+l.bottom)&&th('shoes:'+l.shoes);})()`)
      &&before===await ev(`JSON.stringify({kind:P().look.kind,face:P().look.face,fur:P().look.fur})`));
    check('…it only ever uses clothes she owns', await ev(`Object.values(dressThemes(P())).every(l=>l.every(([c,id])=>isOwned(P(),c,itemOf(c,id))))`));
    // phone
    await ev(`P().little.lock=true;LOCK.open='';show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(200);
    check('phone: the locked room\'s top bar fits', await ev(`(b=>b.scrollWidth<=b.clientWidth+1)(document.querySelector('#scr-room .topbar'))`)&&await vis('#lockBtn'));
    await shot('LK7-phone-locked');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    await ev(`LOCK.open='';delete window.AndroidBridge;closeModal();{const q=JSON.parse(window._lkSaved),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);}
      DB.settings.sound=window._lkSound;DB.settings.pin=window._lkPin;save();show('room');goRoom(1);applyEasy()`);
    check('back to normal afterwards', await ev(`!lockOn()&&!document.body.classList.contains('locked')`));
    check('v1.71 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.71')`));
  }

  console.log('Holiday greetings (v1.72)');
  {
    const want={newYear:['2026-01-01','2027-01-01','2028-01-01','2029-01-01','2030-01-01'],valentine:['2026-02-14','2027-02-14','2028-02-14','2029-02-14','2030-02-14'],
      stPatrick:['2026-03-17','2027-03-17','2028-03-17','2029-03-17','2030-03-17'],easter:['2026-04-05','2027-03-28','2028-04-16','2029-04-01','2030-04-21'],
      mother:['2026-05-10','2027-05-09','2028-05-14','2029-05-13','2030-05-12'],father:['2026-06-21','2027-06-20','2028-06-18','2029-06-17','2030-06-16'],
      july4:['2026-07-04','2027-07-04','2028-07-04','2029-07-04','2030-07-04'],halloween:['2026-10-31','2027-10-31','2028-10-31','2029-10-31','2030-10-31'],
      thanksgiving:['2026-11-26','2027-11-25','2028-11-23','2029-11-22','2030-11-28'],xmasEve:['2026-12-24','2027-12-24','2028-12-24','2029-12-24','2030-12-24'],
      christmas:['2026-12-25','2027-12-25','2028-12-25','2029-12-25','2030-12-25'],newYearsEve:['2026-12-31','2027-12-31','2028-12-31','2029-12-31','2030-12-31']};
    const got=await ev(`JSON.stringify(Object.fromEntries(HOLIDAYS.map(h=>[h.id,[2026,2027,2028,2029,2030].map(y=>h.date(y))])))`);
    check('the 12 holidays fall on the right dates, 2026–2030', got===JSON.stringify(want), got);
    check('…and holidayToday() finds each one (and nothing on an ordinary day)', await ev(`HOLIDAYS.every(h=>holidayToday(h.date(2027)).id===h.id)&&!holidayToday('2026-11-24')&&!holidayToday('2027-07-05')`));
    check('every greeting is short and has no money or time pressure in it', await ev(`HOLIDAYS.every(h=>h.words.split(' ').length<=5&&!/coin|today only|hurry/i.test(h.words)&&h.cols.length>=3)`));
    await ev(`closeModal();stkPaused=true;window._hdSaved=JSON.stringify({tip:P().seenTip,daily:P().lastDaily,coins:P().coins,sound:DB.settings.sound,speak:P().speak});
      window._said=[];window.AndroidBridge={speak(t){window._said.push(t);}};DB.settings.sound=true;P().speak=true;P().seenTip=true;P().lastDaily='2026-11-26';
      window.FP_TEST_DAY='2026-11-26';show('profiles');enterRoom()`); await sleep(1300);
    check('on Thanksgiving, opening the room: the buddy says "Happy Thanksgiving, <name>! 🦃"', await ev(`(b=>!!b&&b.textContent===('Happy Thanksgiving, '+P().name+'! 🦃'))(document.querySelector('#bubble'))`), await ev(`(b=>b&&b.textContent)(document.querySelector('#bubble'))`));
    check('…with confetti in the holiday colors, and the voice says it without the emoji', await ev(`!!document.querySelector('.confetti i')&&HOLIDAYS.find(h=>h.id==='thanksgiving').cols.some(c=>document.querySelector('.confetti i').getAttribute('style').includes(c))&&window._said.includes('Happy Thanksgiving, '+P().name+'!')`), await ev(`JSON.stringify(window._said)`));
    await shot('HD1-thanksgiving');
    check('…and no coins for it', await ev(`P().coins===JSON.parse(window._hdSaved).coins`));
    await ev(`goRoom(2)`); await sleep(1300);
    check('moving to another room does not greet again', await ev(`!document.querySelector('#bubble')`));
    await ev(`document.querySelectorAll('.confetti').forEach(c=>c.remove());P().seenTip=false;show('profiles');enterRoom()`); await sleep(1500);
    check('on a first visit the "Hi!" tip comes first…', await ev(`(b=>!!b&&b.textContent.startsWith('Hi '))(document.querySelector('#bubble'))`));
    await sleep(3000);
    check('…and the greeting follows', await ev(`(b=>!!b&&b.textContent.startsWith('Happy Thanksgiving'))(document.querySelector('#bubble'))`));
    await ev(`show('profiles');enterRoom();show('fidget')`); await sleep(1300);
    check('leaving the room before it comes: no greeting anywhere', await ev(`cur==='fidget'&&!document.querySelector('#bubble')`));
    await ev(`window.FP_TEST_DAY='2026-12-25';show('profiles');P().little.lock=true;LOCK.open='';enterRoom()`); await sleep(1300);
    check('it works in a 🧸 Little-mode room too ("Merry Christmas")', await ev(`lockOn()&&(b=>!!b&&b.textContent.startsWith('Merry Christmas, '))(document.querySelector('#bubble'))`));
    await ev(`P().little.lock=false;window.FP_TEST_DAY='2026-11-24';show('profiles');enterRoom()`); await sleep(1300);
    check('on an ordinary day: no greeting', await ev(`!document.querySelector('#bubble')`));
    await ev(`window.FP_TEST_DAY='';delete window.AndroidBridge;{const o=JSON.parse(window._hdSaved),p=P();p.seenTip=o.tip;p.lastDaily=o.daily;p.coins=o.coins;p.speak=o.speak;DB.settings.sound=o.sound;}
      document.querySelectorAll('.confetti').forEach(c=>c.remove());save();show('room');goRoom(1)`);
    check('v1.72 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.72')`));
  }

  console.log('Shared helpers (v1.73): one "today", one daily allowance');
  {
    const jsFiles=fs.readdirSync(path.join(__dirname,'..','web','js')).filter(n=>n.endsWith('.js'));
    const oldDay=jsFiles.filter(n=>/\.toDateString\(\)|\b(lt|rw|spy|jam|tr|hr|v)Today\b/.test(fs.readFileSync(path.join(__dirname,'..','web','js',n),'utf8')));
    check('no file keeps its own "today" any more (everything uses fpDay)', oldDay.length===0, oldDay);
    const resets=jsFiles.filter(n=>n!=='08-ui.js'&&/\.day!==[\w.()]+?\)\s*(\{\s*)?[\w.]+(=\{day[^}]*n:0|\.day=[^}]*\.n=0)/.test(fs.readFileSync(path.join(__dirname,'..','web','js',n),'utf8')));
    check('no copied "new day, start at 0" resets are left (dailyPay does it)', resets.length===0, resets);
    check('dayIso turns the old saved days into 2026-11-24 and leaves the rest alone', await ev(`dayIso('Tue Nov 24 2026')==='2026-11-24'&&dayIso('Wed Mar 03 2027')==='2027-03-03'&&dayIso('Sat Jan 1 2028')==='2028-01-01'
      &&dayIso('2026-11-24')==='2026-11-24'&&dayIso('')===''&&dayIso('hello')==='hello'&&dayIso(undefined)===undefined`));
    check('dailyPay: pays up to the limit, counts it, and a new day starts again at 0', await ev(`(()=>{const o={day:'2000-01-01',n:9};
      const a=dailyPay(o,10,3),b=dailyPay(o,10,9),c=dailyPay(o,10,1);return a===3&&b===7&&c===0&&o.n===10&&o.day===fpDay();})()`));
    check('…the day comes from fpDay(), so FP_TEST_DAY moves it', await ev(`(()=>{const o={day:'',n:0};window.FP_TEST_DAY='2031-05-05';dailyPay(o,5,2);const d=o.day;window.FP_TEST_DAY='';return d==='2031-05-05';})()`));
    check('an older save: every old-style day becomes today\'s date, and the counts stay', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P())),old=new Date().toDateString();
      q.lastDaily=old;[q.artPay,q.fidPay,q.music.pay,q.dance.pay,q.little.pay,q.runway.pay,q.visit,q.duo].forEach(o=>{o.day=old;o.n=2;});normalize(q);
      return q.lastDaily===fpDay()&&[q.artPay,q.fidPay,q.music.pay,q.dance.pay,q.little.pay,q.runway.pay,q.duo].every(o=>o.day===fpDay()&&o.n===2)&&q.visit.day===fpDay();})()`));
    await ev(`closeModal();stkPaused=true;window._shSaved=JSON.stringify({daily:P().lastDaily,fid:P().fidPay,coins:P().coins});P().lastDaily=new Date().toDateString();P().fidPay={day:new Date().toDateString(),n:30};
      normalize(P());window._shC=P().coins;show('profiles');enterRoom()`); await sleep(900);
    check('…so a daily gift already opened today (before the update) is not given again', await ev(`P().coins===window._shC&&P().lastDaily===fpDay()`));
    await ev(`fidEarn(3)`);
    check('…and full fidget coins stay full', await ev(`P().coins===window._shC&&P().fidPay.n===30`));
    await ev(`{const o=JSON.parse(window._shSaved),p=P();p.lastDaily=o.daily;p.fidPay=o.fid;p.coins=o.coins;}save();show('room')`);
    check('v1.73 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.73')`));
  }

  console.log('Stage pause + Undo (v1.74)');
  {
    const vis=sel=>ev(`(e=>!!e&&e.offsetParent!==null&&getComputedStyle(e).display!=='none')(document.querySelector(${JSON.stringify(sel)}))`);
    const hide=h=>ev(`Object.defineProperty(document,'hidden',{value:${h},configurable:true});document.dispatchEvent(new Event('visibilitychange'))`);
    const yes=`[...document.querySelectorAll('#modalBtns button')].pop().click()`;
    await ev(`closeModal();stkPaused=true;window._v74=JSON.stringify(P());P().stage.level='easy';show('stage');stgPickView();stStart('starlight')`); await sleep(2500);
    // ⏸️ Stage pause
    await hide(true); await sleep(100);
    check('leaving the app mid-song pauses it (it does not end)', await ev(`STG.state==='play'&&STG.paused==='wait'&&STG.pT>0`));
    const pT=await ev('STG.pT');
    await sleep(1500); await hide(false); await sleep(300);
    check('coming back: ⏸️ Paused with ▶ Keep going, and the song is still frozen', await vis('#stgPause')&&await vis('#stgGo')&&await ev(`STG.paused==='wait'&&STG.pT===${pT}`));
    check('…a tap on the notes does nothing while paused', await ev(`stTap(0,STG.pT)===-1`));
    check('…the 🔊 line says it is paused', await ev(`speakLine().k==='stage:paused'&&speakLine().t.length>0`));
    await shot('UN1-stage-paused');
    await ev(`document.querySelector('#stgGo').click()`); await sleep(1200);
    check('▶ counts 3-2-1 (still frozen while it counts)', await ev(`STG.paused==='count'&&!document.querySelector('#stgPause').offsetParent`));
    await shot('UN2-stage-count');
    await sleep(2300);
    check('…then the song carries on from where it stopped', await ev(`STG.state==='play'&&STG.paused===''`)&&Math.abs(await ev('stSongT()')-pT)<1.2, [pT, await ev('stSongT()')]);
    await hide(true); await sleep(100); await hide(false); await sleep(100);
    await ev(`document.querySelector('#stgBack').click()`); await sleep(150);
    check('⬅ Songs while paused goes back to the song list and lets the sound go again', await ev(`STG.state==='pick'&&!STG.paused`)&&!(await vis('#stgPause')));
    await ev(`delete document.hidden`);
    // ↩ Undo after buying
    await ev(`(()=>{const p=P();p.coins=200;const it=CLOSET.top.items.find(i=>i.price>0&&!p.owned.includes('top:'+i.id));window._uk=it.id;window._wasTop=p.look.top;
      show('closet');tryBuy('top:'+it.id,it.price,it.name,()=>{p.look.top=it.id;save();renderCloset();});})()`); await sleep(100);
    await ev(yes); await sleep(150);
    check('after buying: the ↩ Undo button shows', await ev(`P().owned.includes('top:'+_uk)&&P().look.top===_uk&&P().coins<200`)&&await vis('#undoBtn')&&await ev(`document.querySelector('#undoBar').classList.contains('on')`));
    await shot('UN3-undo');
    await ev(`document.querySelector('#undoBtn').click()`); await sleep(150);
    check('↩ Undo: the coins are back, it is not owned, and the old top is back on', await ev(`P().coins===200&&!P().owned.includes('top:'+_uk)&&P().look.top===_wasTop&&!document.querySelector('#undoBar').classList.contains('on')`));
    await ev(`(()=>{const p=P(),it=CLOSET.top.items.find(i=>i.id===_uk);tryBuy('top:'+it.id,it.price,it.name,()=>{p.look.top=it.id;save();});})()`); await sleep(100);
    await ev(yes); await sleep(100); await ev(`show('fidget')`); await sleep(100);
    check('going to another screen ends it, and the purchase stays', await ev(`!document.querySelector('#undoBar').classList.contains('on')&&P().owned.includes('top:'+_uk)`));
    await ev(`show('room');P().coins=200;window._n=curRoom(P()).items.length;buyConsumable(DECOR.plant.price||5,'Plant',()=>{curRoom(P()).items.push(Object.assign({uid:uid(),type:'plant',placed:true},spot('plant')));save();renderRoom();})`); await sleep(100);
    await ev(yes); await sleep(150);
    check('a decoration bought in the room…', await ev(`curRoom(P()).items.length===_n+1&&P().coins<200`));
    await ev(`document.querySelector('#undoBtn').click()`); await sleep(150);
    check('…is taken away again by ↩ Undo, coins back', await ev(`curRoom(P()).items.length===_n&&P().coins===200`));
    await ev(`P().coins=200;buyConsumable(5,'Plant',()=>{})`); await sleep(100); await ev(yes); await sleep(10600);
    check('after 10 seconds the button goes away by itself', await ev(`!document.querySelector('#undoBar').classList.contains('on')&&P().coins===195`));
    // ↩ Undo after giving
    await ev(`if(DB.profiles.length<2){const q=newProfile('Pal');normalize(q);DB.profiles.push(q);}window._q=DB.profiles.find(x=>x.id!==P().id);window._qg=_q.gifts.length;P().coins=50;
      sendGift(P(),_q,{kind:'coins',n:5})`); await sleep(100);
    check('giving 5 coins: the gift waits in the other room, with ↩ Undo', await ev(`P().coins===45&&_q.gifts.length===_qg+1`)&&await vis('#undoBtn'));
    await ev(`document.querySelector('#undoBtn').click()`); await sleep(100);
    check('↩ Undo takes the unopened gift back', await ev(`P().coins===50&&_q.gifts.length===_qg`));
    await ev(`sendGift(P(),_q,{kind:'coins',n:5});_q.gifts.pop()`); await sleep(100);
    await ev(`document.querySelector('#undoBtn').click()`); await sleep(100);
    check('…but not once it has been opened', await ev(`P().coins===45`));
    await ev(`(()=>{const q=JSON.parse(window._v74),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);})();undoOff();save();show('room')`);
    check('v1.74 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.74')`));
  }

  console.log('Gift codes between iPads (v1.75)');
  {
    const vis=sel=>ev(`(e=>!!e&&e.offsetParent!==null&&getComputedStyle(e).display!=='none')(document.querySelector(${JSON.stringify(sel)}))`);
    const mb=t=>`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)}))`;
    // no network anywhere
    const net=['index.html'].concat(fs.readdirSync(path.join(__dirname,'..','web','js')).filter(n=>n.endsWith('.js')).map(n=>'web/js/'+n))
      .filter(n=>/\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource/.test(fs.readFileSync(path.join(__dirname,'..',n),'utf8')));
    check('no app file uses fetch, XHR, WebSocket or sendBeacon (gift codes are read out, never sent)', net.length===0, net);
    // the code itself
    check('every decoration that can be given has its own fingerprint (no two share one)', await ev(`(()=>{const k=Object.keys(DECOR).filter(gcSendable),w=k.map(gcWhatOf);
      return k.length>50&&new Set(w).size===k.length&&w.every(x=>x>=3&&x<65536)&&k.every(x=>gcKeyOf(gcWhatOf(x))===x);})()`));
    check('every room has its own mailbox number (4 characters, a check letter that works)', await ev(`DB.profiles.every(q=>gcMailboxOk(gcMailbox(q)))&&new Set(DB.profiles.map(gcMailbox)).size===DB.profiles.length&&!gcMailboxOk('2222'.slice(0,3)+'3')`));
    check('a code made for any gift reads back to the same gift, mailbox and id', await ev(`(()=>{const ks=Object.keys(DECOR).filter(gcSendable);
      const ws=[0,1,2].concat(ks.map(gcWhatOf));return ws.every((w,i)=>{const m=gcMailbox(DB.profiles[i%DB.profiles.length]),gid=(i*37)%4096,c=gcMake(w,m,gid),r=gcRead(c);
        return /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(c)&&r.what===w&&r.mb===m&&r.gid===gid&&r.ver===GC_VER;});})()`));
    check('every one-character typo and every swap of two neighbors is caught', await ev(`(()=>{const c=gcClean(gcMake(gcWhatOf('plant'),gcMailbox(P()),1234));
      for(let i=0;i<12;i++){for(const ch of GC_ABC){if(ch===c[i])continue;const t=c.slice(0,i)+ch+c.slice(i+1);if(!gcRead(t).bad)return 'typo '+t;}
        if(i<11&&c[i]!==c[i+1]){const t=c.slice(0,i)+c[i+1]+c[i]+c.slice(i+2);if(!gcRead(t).bad)return 'swap '+t;}}return true;})()`)===true);
    check('…and spaces, dashes and small letters are fine; 0, O, 1 and I are explained', await ev(`(()=>{const c=gcMake(0,gcMailbox(P()),7);return gcRead(' '+c.toLowerCase().replace(/-/g,' ')+' ').what===0
      &&gcRead(c.replace(/^./,'O')).bad==='letters'&&gcRead(c.slice(0,10)).bad==='length';})()`));
    // sending
    await ev(`closeModal();stkPaused=true;if(DB.profiles.length<2){const q=newProfile('Pal');normalize(q);DB.profiles.push(q);}window._v75=JSON.stringify(DB.profiles);window._v75a=DB.activeId;DB.settings.pin='';
      {const q=P();q.coins=100;q.giftCodes={sent:[],opened:[],made:{day:'',n:0}};}show('room');giveModal()`); await sleep(150);
    check('🎁 Give has 📥 Type a gift code and 📮 Sent at the top', await vis('#gcTypeBtn')&&await vis('#gcSentBtn'));
    await ev(`document.querySelector('[data-gk="coins:10"]').click()`); await sleep(150);
    check('"Who is it for?" has 📮 Another iPad', await vis('#gvWho [data-gc]'));
    await ev(`document.querySelector('#gvWho [data-gc]').click()`); await sleep(150);
    const otherMb=await ev(`(()=>{const q=DB.profiles.find(x=>x.id!==P().id);return gcMailbox(q);})()`);
    await ev(`document.querySelector('#gcMb').value=gcMailbox(P());${mb('Next')}.click()`); await sleep(100);
    check('typing her own mailbox is refused', await ev(`/own mailbox/.test(document.querySelector('#gcMsg').textContent)`));
    await ev(`document.querySelector('#gcMb').value='${otherMb.slice(0,3)}'+(GC_ABC[(GC_ABC.indexOf('${otherMb[3]}')+1)%32]);${mb('Next')}.click()`); await sleep(100);
    check('a mailbox number with a typo is refused', await ev(`/look right/.test(document.querySelector('#gcMsg').textContent)&&P().coins===100`));
    await ev(`document.querySelector('#gcMb').value='${otherMb.toLowerCase()}';${mb('Next')}.click()`); await sleep(150);
    await ev(`${mb('Make it')}.click()`); await sleep(150);
    const code=await ev(`(document.querySelector('#gcCode')||{}).textContent||''`);
    check('the code shows big: 10 coins leave, it is in 📮 Sent, and today\'s count went up', /^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(code)
      &&await ev(`P().coins===90&&P().giftCodes.sent[0].code==='${code}'&&P().giftCodes.sent[0].mb==='${otherMb}'&&P().giftCodes.made.n===1&&P().giftCodes.made.day===fpDay()`), code);
    check('…with no Copy or Share button, and no ↩ Undo', await ev(`![...document.querySelectorAll('#modal button')].some(b=>/copy|share/i.test(b.textContent))&&!document.querySelector('#undoBar').classList.contains('on')`));
    await shot('GC1-code');
    check('tablet: the code fits on one line', await ev(`(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height<100)(document.querySelector('#gcCode'))`));
    await ev(`closeModal();gcSentModal()`); await sleep(100);
    check('📮 Sent lists it, and tapping shows it again', await ev(`document.querySelector('#gcList b').textContent==='${code}'`)&&await ev(`(document.querySelector('#gcList [data-gs]').click(),document.querySelector('#gcCode').textContent==='${code}')`));
    // decorations, and the daily limit
    await ev(`closeModal();{const p=P();p.room.items.push({uid:'gcPlant',type:'plant',placed:false,x:500,y:600});
      gcSend(p,{kind:'decor',uid:'gcPlant',type:'plant'},'${otherMb}');}`); await sleep(100);
    const code2=await ev(`document.querySelector('#gcCode').textContent`);
    check('a decoration from My Stuff can be sent: it leaves her room', await ev(`!allItems(P()).some(i=>i.uid==='gcPlant')&&P().giftCodes.made.n===2&&gcRead('${code2}').what===gcWhatOf('plant')`));
    await ev(`closeModal();gcSend(P(),{kind:'coins',n:5},'${otherMb}');closeModal();gcAsk({kind:'coins',n:5})`); await sleep(100);
    check('3 codes a day: then it says "More tomorrow!" and takes nothing', await ev(`/More tomorrow/.test(document.querySelector('#modalBody').textContent)&&P().coins===85&&P().giftCodes.made.n===3`));
    await ev(`closeModal();window.FP_TEST_DAY='2031-01-02'`);
    check('…and the next day there are 3 again', await ev(`gcLeft(P())===3`));
    await ev(`window.FP_TEST_DAY=''`);
    // receiving, in the other room
    await ev(`closeModal();DB.activeId=DB.profiles.find(x=>x.id!==P().id).id;{const q=P();q.giftCodes={sent:[],opened:[],made:{day:'',n:0}};q.gifts=[];window._rc=q.coins;window._rg=q.gifts.length;}show('room');gcTypeModal()`); await sleep(150);
    check('📥 Type a gift code shows her mailbox number', await ev(`document.querySelector('.gc-mb b').textContent===gcMailbox(P())`));
    await shot('GC2-type');
    const typo=code.slice(0,2)+(code[2]==='A'?'B':'A')+code.slice(3);
    await ev(`document.querySelector('#gcIn').value='${typo}';${mb('Open')}.click()`); await sleep(100);
    check('a typo: "Check each letter", nothing opens', await ev(`/Check each letter/.test(document.querySelector('#gcMsg').textContent)&&P().gifts.length===_rg`));
    await ev(`document.querySelector('#gcIn').value='${code}'.toLowerCase();${mb('Open')}.click()`); await sleep(400);
    check('the right code opens with the usual gift box: +10 coins', await ev(`P().coins===_rc+10&&P().giftCodes.opened.length===1&&/another iPad/.test(document.querySelector('#modalTitle').textContent)`));
    await shot('GC3-opened');
    await ev(`closeModal();gcTypeModal();document.querySelector('#gcIn').value='${code}';${mb('Open')}.click()`); await sleep(100);
    check('the same code again: "You already opened this one!"', await ev(`/already opened/.test(document.querySelector('#gcMsg').textContent)&&P().coins===_rc+10`));
    await ev(`document.querySelector('#gcIn').value='${code2}';${mb('Open')}.click()`); await sleep(400);
    check('the decoration code puts the decoration in her room', await ev(`curRoom(P()).items.some(i=>i.type==='plant'&&i.placed)`));
    await ev(`closeModal();gcTypeModal();document.querySelector('#gcIn').value=gcMake(0,gcMailbox(DB.profiles.find(x=>x.id!==P().id)),9);${mb('Open')}.click()`); await sleep(100);
    check('a code for another mailbox is refused (and says whose it is)', await ev(`/is for mailbox/.test(document.querySelector('#gcMsg').textContent)`));
    await ev(`document.querySelector('#gcIn').value=gcMake(65535-(Object.keys(DECOR).filter(gcSendable).map(gcWhatOf).includes(65535)?1:0),gcMailbox(P()),9);${mb('Open')}.click()`); await sleep(100);
    check('a decoration this app does not know yet: "update the app first", and it is not used up', await ev(`/update the app/.test(document.querySelector('#gcMsg').textContent)&&P().giftCodes.opened.length===2`));
    check('saved: older rooms get empty gift codes, and bad entries are dropped', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.giftCodes;normalize(q);const ok1=q.giftCodes.sent.length===0&&q.giftCodes.made.n===0;
      q.giftCodes={sent:[{code:'bad'},{code:'2345-6789-ABCD',what:1,mb:'AB3K',at:1}],opened:['x','23456789ABCD'],made:{day:5,n:-2}};normalize(q);
      return ok1&&q.giftCodes.sent.length===1&&q.giftCodes.opened.join()==='23456789ABCD'&&q.giftCodes.made.day===''&&q.giftCodes.made.n===0;})()`));
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(150);
    await ev(`closeModal();gcShow('${code}',1,'${otherMb}',true)`); await sleep(150);
    check('phone: the code fits on one line', await ev(`(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().height<120)(document.querySelector('#gcCode'))`));
    await shot('GC4-phone');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(150);
    await ev(`closeModal();{const o=JSON.parse(window._v75);DB.profiles.forEach(p=>{const q=o.find(x=>x.id===p.id);if(q){Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);}});DB.activeId=window._v75a;}save();show('room')`);
    check('v1.75 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.75')`));
  }

  console.log('The pet notices (v1.76)');
  {
    const settle=async()=>{await sleep(300);await ev('closeModal()');await sleep(900);};
    const bub=()=>ev(`(b=>b?b.textContent:'')(document.querySelector('#bubble'))`);
    await ev(`closeModal();stkPaused=true;window._v76=JSON.stringify(P());{const p=P();p.pet.kind='bat';p.pet.day='';}show('room');goRoom(1)`); await sleep(900);
    const h0=await ev('petHearts(P())');
    await ev(`show('soccer');P().stats.goals+=3;P().stats.matches++;show('room')`); await settle();
    const t1=await bub();
    check('back from Soccer with 3 goals: the pet says so in the bubble', await ev(`!!NT.last&&NT.last.i===4&&NT.last.n===3`)&&t1===await ev('NT.last.text')
      &&t1.startsWith('🐾 '+await ev('petName(P())')+': ')&&(await ev(`NT_LINES[4][2](3)`)).some(l=>t1.endsWith(l)), t1);
    check('…and the first play of the day gives the pet +1 heart', await ev(`P().pet.day===fpDay()&&petHearts(P())===${h0}+1`));
    await shot('PN1-goals');
    const h=await ev('petHearts(P())');
    await ev(`show('brain');P().brain.solved.push('test:x1','test:x2');show('room')`); await settle();
    check('back from Brain Games: "You solved 2 puzzles" (or another way to say it)', await ev(`NT_LINES[NT.last.i][2](2).some(l=>NT.last.text.endsWith(l))&&NT.last.n===2&&/puzzle|brain/i.test(NT.last.text)`));
    check('…but no second heart the same day', await ev(`petHearts(P())===${h}`));
    await ev(`show('fidget');show('room')`); await settle();
    check('back after doing nothing: no line', !(await bub()));
    await ev(`show('fidget');P().stats.pops+=3;show('room')`); await settle();
    check('a few pops is not worth a line (10 or more is)', !(await bub()));
    await ev(`show('fidget');P().stats.pops+=12;show('room')`); await settle();
    check('12 pops: "Pop pop pop!"', /pop/i.test(await bub()));
    await ev(`show('ball');P().stats.homers+=1;P().stats.hits+=4;show('room')`); await settle();
    check('the most notable thing wins: a home run beats 4 hits', /home run|park/i.test(await bub()));
    await ev(`show('stage');show('room');goRoom(2)`); await settle();
    check('moving between rooms says nothing', !(await bub()));
    await ev(`goRoom(1);P().pet.kind='';P().pet.day='';show('soccer');P().stats.saves+=2;show('room')`); await settle();
    const t2=await bub();
    check('no pet yet: the buddy says it (no name), and no heart', /save|hands/i.test(t2)&&!t2.startsWith('🐾')&&await ev(`P().pet.day===''`), t2);
    await ev(`show('soccer');P().stats.saves+=1;show('room');modal('Test','box',[{text:'OK'}])`); await sleep(1300);
    check('a box on top (like a bonus card): the line waits…', !(await bub()));
    await ev(`closeModal()`); await sleep(800);
    check('…and comes once it is closed', /save|hands/i.test(await bub()));
    await ev(`show('soccer');P().stats.goals+=1;show('profiles');enterRoom()`); await settle();
    check('going out to the rooms list forgets it (no line on the way back in)', !/goal|kick/i.test(await bub()));
    check('every line is short, cheerful and has no coin talk', await ev(`NT_LINES.every(([f,m,l])=>[1,2,5,12].every(n=>l(n).every(t=>t.length<=40&&!/coin|🪙|sad|lost|miss/i.test(t))))`));
    check('saved: older rooms get pet.day = ""', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.pet.day;normalize(q);return q.pet.day==='';})()`));
    await ev(`(()=>{const q=JSON.parse(window._v76),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);})();save();show('room')`);
    check('v1.76 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.76')`));
  }

  console.log('Creations in the room (v1.77)');
  {
    const title=()=>ev(`document.querySelector('#modal').classList.contains('hidden')?'':document.querySelector('#modalTitle').textContent`);
    await ev(`closeModal();stkPaused=true;window._v77=JSON.stringify(P());{const p=P();p.code.solved=[];p.code.prizes=[];p.brain.solved=[];p.brain.shelf=false;
      p.music.slots=[null,null,null];p.music.box=false;rooms(p).forEach(r=>{r.items=r.items.filter(i=>!/^codeBot|^brainShelf$|^boombox$/.test(i.type));});}show('room');goRoom(1)`); await sleep(200);
    check('the 8 new prizes: never in the Shop, never given away, each with a theme chip', await ev(`CR_BOTS.concat('brainShelf','boombox').every(k=>DECOR[k]&&DECOR[k].award&&!giftable({type:k,placed:false})&&themesOf('decor:'+k,DECOR[k]).length>0&&!gcSendable(k))`));
    check('their drawings are strict XML', await ev(`CR_BOTS.concat('brainShelf','boombox').every(k=>!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR[k].d({})+'</svg>','image/svg+xml').querySelector('parsererror'))`));
    check('nothing is given before anything is done', await ev(`crCheck().length===0`));
    // 🤖 Code Lab robots
    await ev(`P().code.solved=CODE_PUZZLES.easy.map(q=>q.id);show('code')`); await sleep(700);
    check('every Easy Code Lab puzzle solved: Beep the Robot, in the Loft by the computer, with a box', await ev(`P().code.prizes.join()==='easy'&&P().room2.items.some(i=>i.type==='codeBotEasy'&&i.placed&&i.x>=700)`)&&/prize/i.test(await title()));
    await shot('CR1-robot');
    await ev(`closeModal();show('room');show('code')`); await sleep(700);
    check('…only once', await ev(`allItems(P()).filter(i=>i.type==='codeBotEasy').length===1&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(`P().code.solved=Object.values(CODE_PUZZLES).flat().map(q=>q.id);show('room')`); await sleep(700);
    if(/bonus/i.test(await title())){await ev(`closeModal()`); await sleep(800);} // the prize box waits behind a bonus card
    check('all 6 levels: all 6 robots (one box for the 5 new ones, after any bonus card)', await ev(`CR_BOTS.every(k=>P().room2.items.filter(i=>i.type===k).length===1)&&P().code.prizes.length===6`)&&/prizes/i.test(await title()));
    await ev(`closeModal();goRoom(2)`); await sleep(200); await shot('CR2-robots-loft');
    // 📚 Brain Shelf
    await ev(`goRoom(1);P().brain.solved=BRAIN_GAMES.snack.puzzles.easy.map((z,i)=>brId('snack','easy',i));show('brain')`); await sleep(700);
    check('a Brain Games level finished: the Brain Shelf, in the Backyard', await ev(`P().brain.shelf===true&&P().room3.items.filter(i=>i.type==='brainShelf'&&i.placed).length===1`)&&/prize/i.test(await title()));
    const ribbons=()=>ev(`(()=>{const d=document.createElement('div');d.innerHTML='<svg>'+DECOR.brainShelf.d({})+'</svg>';return [...d.querySelectorAll('path[opacity="1"]')].length;})()`);
    check('…its spots fill in as levels are finished (1 now)', await ribbons()===1);
    await ev(`closeModal();P().brain.solved=P().brain.solved.concat(BRAIN_GAMES.snack.puzzles.medium.map((z,i)=>brId('snack','medium',i)),BRAIN_GAMES.pop.puzzles.easy.map((z,i)=>brId('pop','easy',i)))`);
    check('…3 after two more levels, and still just one shelf', await ribbons()===3&&await ev(`(crCheck(),allItems(P()).filter(i=>i.type==='brainShelf').length===1)`));
    await ev(`closeModal();show('room');goRoom(3)`); await sleep(300); await shot('CR3-brain-shelf');
    // 📻 Boombox
    await ev(`goRoom(1);show('music');MU.g.forEach((r,i)=>r.fill(0));MU.g[0][0]=MU.g[1][2]=MU.g[2][4]=MU.g[3][6]=1;muSaveSlot(0)`); await sleep(300);
    check('the first saved loop: a Boombox in My Stuff', await ev(`P().music.box===true&&allItems(P()).filter(i=>i.type==='boombox'&&!i.placed).length===1`)&&/prize/i.test(await title()));
    await ev(`closeModal();muSaveSlot(1)`); await sleep(200);
    check('…only once', await ev(`allItems(P()).filter(i=>i.type==='boombox').length===1`));
    await ev(`closeModal();show('room');{const it=allItems(P()).find(i=>i.type==='boombox');rooms(P()).forEach(r=>{r.items=r.items.filter(i=>i!==it);});it.placed=true;it.x=300;it.y=650;curRoom(P()).items=[it];}
      P().gifts=[];closeModal();emoteBar(false);DB.settings.sound=true;CR.until=0;CR.boom=0;renderRoom()`); await sleep(200); // a clear room: no gift pile (GIFT_SPOT) in front (the profile is put back after this section)
    // a real tap: whatever is on top at the boombox's middle gets the click (decorations let taps through, so this must be the boombox)
    const boomHit=await ev(`(()=>{const g=document.querySelector('#roomSvg .deco[data-uid="'+allItems(P()).find(i=>i.type==='boombox').uid+'"] .bb'),b=g.getBoundingClientRect();
      const e=document.elementFromPoint(b.left+b.width/2,b.top+b.height*0.75); if(e) e.dispatchEvent(new MouseEvent('click',{bubbles:true}));
      return e?e.tagName+'#'+e.id+'.'+(e.getAttribute('class')||'')+' in .'+(e.parentNode.getAttribute&&e.parentNode.getAttribute('class')||''):'nothing';})()`); await sleep(150);
    if(!/in \.bb/.test(boomHit)) console.log('    (the boombox tap hit '+boomHit+')');
    check('tapping it plays her loop twice through (nothing else opens)', await ev(`CR.notes===8&&CR.boom===1&&cur==='room'&&document.querySelector('#modal').classList.contains('hidden')&&!!document.querySelector('#roomSvg .boom-play')`), await ev('CR.notes'));
    await shot('CR4-boombox');
    await ev(`CR.until=0;crBoomTap(document.querySelector('#roomSvg .boom-play')||document.createElementNS('http://www.w3.org/2000/svg','g'))`);
    check('the next tap plays her next saved loop', await ev(`CR.boom===2&&/💾 2/.test(document.querySelector('#toast').textContent)`));
    await ev(`P().music.slots=[null,null,null];CR.until=0;crBoomTap(document.createElementNS('http://www.w3.org/2000/svg','g'))`);
    check('with no saved loops it plays a little tune', await ev(`CR.notes>0&&/little tune/.test(document.querySelector('#toast').textContent)`));
    await ev(`decorating=true;CR.until=0;CR.boom=5`);
    await ev(`document.querySelector('#roomSvg .deco[data-uid="'+allItems(P()).find(i=>i.type==='boombox').uid+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
    check('while decorating a tap does not play it', await ev(`CR.boom===5`));
    await ev(`decorating=false`);
    check('saved: older rooms get the new fields (code.prizes, brain.shelf, music.box)', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.code.prizes;delete q.brain.shelf;delete q.music.box;normalize(q);
      return Array.isArray(q.code.prizes)&&q.code.prizes.length===0&&q.brain.shelf===false&&q.music.box===false;})()`));
    await ev(`closeModal();(()=>{const q=JSON.parse(window._v77),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);})();save();show('room');goRoom(1)`);
    check('v1.77 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.77')`));
  }

  console.log('Code Lab level maker (v1.78)');
  {
    const title=()=>ev(`document.querySelector('#modal').classList.contains('hidden')?'':document.querySelector('#modalTitle').textContent`);
    const btn=t=>ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes(${JSON.stringify(t)})).click()`);
    // a tap (or a drag through several squares) on the editor's board, like a finger
    await ev(`window._lmAt=(cells)=>{const sv=document.querySelector('#lmBoard'),m=sv.getScreenCTM();
      const at=(c)=>{const pt=sv.createSVGPoint();pt.x=c[0]*100+50;pt.y=c[1]*100+50;return pt.matrixTransform(m);};
      cells.forEach((c,i)=>{const q=at(c);sv.dispatchEvent(new PointerEvent(i?'pointermove':'pointerdown',{clientX:q.x,clientY:q.y,pointerId:7,bubbles:true}));});
      sv.dispatchEvent(new PointerEvent('pointerup',{pointerId:7,bubbles:true}));};`);
    const rows=()=>ev(`lmRows(LM.d).join('/')`);
    await ev(`closeModal();stkPaused=true;window._v78=JSON.stringify(P());CODE_STEP=40;LM.drafts={};
      {const p=P();p.code.mine=[null,null,null];p.code.makePay={day:'',n:0};p.stats.made=0;p.easy=false;}applyEasy();show('code')`); await sleep(700); await ev(`closeModal()`);
    await ev(`document.querySelector('#clTabs [data-make]').click()`); await sleep(150);
    check('a 🛠️ Make tab after the 6 levels: it lists 3 empty slots', await ev(`CL.view==='make'&&document.querySelector('#clTabs [data-make]').classList.contains('on')&&document.querySelectorAll('#clList [data-mine]').length===3&&!document.querySelector('#clList .done')`));
    check('…and the level tabs are still the same 6', await ev(`[...document.querySelectorAll('#clTabs [data-lvl]')].map(b=>b.dataset.lvl).join()==='easy,medium,hard,move,if,challenge'&&P().code.level!=='make'`));
    check('…it has a spoken line', await ev(`speakLine().k==='code:make'&&speakLine().t.length>10`));
    await shot('LM1-list');
    await ev(`document.querySelector('#clList [data-mine="0"]').click()`); await sleep(200);
    check('a slot opens the editor: 5×5 with the buddy and the carrot', await ev(`CL.view==='edit'&&!document.querySelector('#clMake').classList.contains('hidden')&&LM.d.map.length===5`)&&await rows()==='....C/...../...../...../F....');
    check('…the editor has a spoken line', await ev(`speakLine().k==='code:edit'`));
    await ev(`LM.tool='#';_lmAt([[2,2]])`);
    check('tapping a square paints a toy block', await rows()==='....C/...../..#../...../F....');
    await ev(`_lmAt([[2,2]])`);
    check('…tapping it again clears it', await rows()==='....C/...../...../...../F....');
    await ev(`_lmAt([[1,1],[2,1],[3,1]])`);
    check('dragging paints a row', await rows()==='....C/.###./...../...../F....');
    await ev(`LM.tool='*';_lmAt([[0,0],[1,0],[2,0],[3,0],[0,2],[1,2]])`);
    check('5 stars at most', await ev(`LM.d.map.flat().filter(c=>c==='*').length===5&&/5/.test(document.querySelector('#lmMsg').textContent)`));
    await ev(`LM.tool='#';_lmAt([[0,4],[4,0]])`);
    check('the buddy and the carrot are never painted over', await ev(`LM.d.map[4][0]==='F'&&LM.d.map[0][4]==='C'`));
    await ev(`LM.tool='F';_lmAt([[2,4]])`);
    check('the start tool moves the buddy (only one)', await ev(`LM.d.map[4][2]==='F'&&LM.d.map.flat().filter(c=>c==='F').length===1`));
    await ev(`LM.tool='~';_lmAt([[3,3]])`);
    check('the blocks follow the map: 🌟 for stars, ❓ for puddles', await ev(`lmBlocks(lmRows(LM.d),LM.d.mv)==='ULRD234SQ'`));
    await ev(`document.querySelector('#lmLimits [data-mv]').click()`); await sleep(50);
    check('✨ My Move adds ✨ and its own limit', await ev(`LM.d.mv===4&&lmBlocks(lmRows(LM.d),LM.d.mv)==='ULRD234SMQ'&&!!document.querySelector('#lmLimits [data-step^="mv"]')`));
    await shot('LM2-editor');
    await ev(`document.querySelector('#lmSize [data-size="4"]').click()`); await sleep(50);
    check('a smaller map keeps the buddy and the carrot inside', await ev(`LM.d.map.length===4&&LM.d.map.flat().filter(c=>c==='F').length===1&&LM.d.map.flat().filter(c=>c==='C').length===1`));
    await ev(`document.querySelector('#lmSize [data-size="6"]').click()`); await sleep(50);
    check('…and a bigger one too', await ev(`LM.d.map.length===6&&LM.d.map.every(r=>r.length===6)&&LM.d.map.flat().filter(c=>c==='F').length===1`));
    await ev(`for(let i=0;i<20;i++)document.querySelector('#lmLimits [data-step="max:1"]').click()`);
    check('the block limit stops at 16', await ev(`LM.d.max===16`));
    // a level she knows: up 3, right 3
    await ev(`LM.d={map:['...C','.#..','....','F...'].map(r=>[...r]),max:6,mv:0};lmRender();document.querySelector('#lmTest').click()`); await sleep(200);
    check('▶️ Test it plays it with just the blocks it needs and its limit', await ev(`CL.view==='play'&&CL.lvl==='make'&&[...document.querySelectorAll('#clPal [data-add]')].map(b=>b.dataset.add).join('')==='ULRD234'&&document.querySelectorAll('#clProg .clslot').length===6`));
    check('…and says solve it to save it', await ev(`/save/i.test(document.querySelector('#clMsg').textContent)&&speakLine().t.length>0`));
    await ev(`CL.prog=['R','R','R'];clGo()`); await sleep(600);
    check('not solved: nothing saved', await ev(`CL.state==='oops'&&P().code.mine[0]===null`));
    const c0=await ev('P().coins');
    await ev(`CL.prog=['3','U','3','R'];clEdited();clGo()`); await sleep(1300);
    check('solved: saved in slot 1 with her answer, +3 coins', await ev(`(m=>m&&m.sol==='3U3R'&&m.move===''&&m.max===6&&lmOk(m))(P().code.mine[0])&&P().stats.made===1`)&&await ev('P().coins')===c0+3&&/saved/i.test(await title()));
    check('…a made level never counts as a Code Lab puzzle', await ev(`!P().code.solved.some(x=>/^mk|^u/.test(x))&&!LM.drafts[0]`));
    await shot('LM3-saved');
    await btn('Edit'); await sleep(150);
    check('✏️ Edit goes back to the editor with the saved level', await ev(`CL.view==='edit'&&lmRows(LM.d).join('/')==='...C/.#../..../F...'`));
    await ev(`document.querySelector('#lmTest').click()`); await sleep(100); await ev(`CL.prog=['3','U','3','R'];clGo()`); await sleep(1300);
    check('saving the same level again pays nothing', await ev('P().coins')===c0+3&&await ev(`P().stats.made===1`));
    await ev(`closeModal()`);
    // slots 2 and 3, then a 4th new level the same day: 3 a day
    for(const [i,m] of [[1,['C...','....','....','F...']],[2,['....','C...','....','F...']]]){
      await ev(`lmEdit(${i});LM.d={map:${JSON.stringify(m)}.map(r=>[...r]),max:6,mv:0};document.querySelector('#lmTest').click()`); await sleep(100);
      await ev(`CL.prog=['U','U','U'].slice(0,${i===1?3:2});clGo()`); await sleep(900); await ev(`closeModal()`);
    }
    await ev(`lmEdit(0);LM.d.max=5;document.querySelector('#lmTest').click()`); await sleep(100); await ev(`CL.prog=['3','U','3','R'];clGo()`); await sleep(1300);
    check('3 new levels a day pay (+9), the 4th saves without coins', await ev('P().coins')===c0+9&&await ev(`P().code.makePay.n===9&&P().stats.made===4&&P().code.mine.every(Boolean)&&P().code.mine[0].max===5`)&&/full/i.test(await ev(`document.querySelector('#modalBody').textContent`)));
    await ev(`closeModal()`);
    // My Move + stars + puddles in a saved level
    await ev(`lmEdit(1);LM.d={map:['F~*~*C'].concat(['......','......','......','......','......']).map(r=>[...r]),max:2,mv:3};document.querySelector('#lmTest').click()`); await sleep(100);
    check('a My Move level shows the ✨ row and all its blocks', await ev(`clHasMove()&&!document.querySelector('#clMove').classList.contains('hidden')&&clBlocks()==='ULRD234SMQ'`));
    await ev(`CL.prog=['3','M'];CL.move=['Q','R','S'];clEdited();clGo()`); await sleep(1400);
    check('…solving it saves the ✨ row too', await ev(`(m=>m.sol==='3M'&&m.move==='QRS'&&m.moveMax===3&&lmOk(m))(P().code.mine[1])`));
    await ev(`closeModal();lmEdit(1);document.querySelector('#lmTest').click()`); await sleep(100);
    await ev(`window.androidBack()`); await sleep(100);
    check('Back: test → editor → levels → room', await ev(`CL.view==='edit'`)&&await ev(`window.androidBack()&&CL.view==='make'&&document.querySelectorAll('#clList .done').length===3`)&&await ev(`window.androidBack()&&cur==='room'`));
    // another room on this device
    await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.id='lmTestRoom';q.name='Pip';q.code.mine=[{id:'x1',map:['F..C','....','....','....'],max:4,moveMax:0,sol:'3R',move:'',at:1},
      {id:'x2',map:['F..C','....','....','....'],max:4,moveMax:0,sol:'R',move:'',at:1},null];DB.profiles.push(q);})();show('code')`); await sleep(600); await ev(`closeModal()`);
    check('levels from the other rooms show (only ones that can be solved)', await ev(`CL.view==='make'&&document.querySelectorAll('#clList .lm-other').length===1&&/Pip/.test(document.querySelector('#clList .lm-other').textContent)`));
    await shot('LM4-other-rooms');
    const f0=await ev('P().free.n'), solved0=await ev('P().code.solved.length');
    await ev(`document.querySelector('#clList .lm-other').click()`); await sleep(150);
    check('tapping one plays it', await ev(`CL.view==='play'&&CL.made&&CL.made.from==='lmTestRoom'`));
    await ev(`CL.prog=['3','R'];clGo()`); await sleep(900);
    check('…solving it pays through Free Play and saves nothing', await ev('P().free.n')===f0+(await ev('P().free.n')>f0?1:0)&&await ev(`P().code.solved.length===${solved0}&&DB.profiles.find(q=>q.id==='lmTestRoom').code.mine[0].sol==='3R'`)&&/solved/i.test(await title()));
    await btn('Levels'); await sleep(100);
    check('…then back to the levels', await ev(`CL.view==='make'`));
    // removing a level
    await ev(`lmEdit(2);document.querySelector('#lmDel').click()`); await sleep(100);
    check('🗑️ asks first', /remove/i.test(await title())&&await ev(`P().code.mine[2]!==null`));
    await btn('Remove'); await sleep(100);
    check('…then the slot is empty again', await ev(`P().code.mine[2]===null&&CL.view==='make'`));
    check('the pet notices a new level, and there are 2 new stickers', await ev(`NT_LINES.some(l=>/level/.test(l[2](1).join()))&&STICKERS.filter(s=>s.id==='make1'||s.id==='make3').length===2`));
    check('saved: older rooms get the new fields, and broken levels are dropped', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.code.mine;delete q.code.makePay;delete q.stats.made;normalize(q);
      const r=JSON.parse(JSON.stringify(P()));r.code.mine=[{id:'z',map:['F.C'],max:4,moveMax:0,sol:'RR',move:''},'x',P().code.mine[0]];normalize(r);
      return q.code.mine.join()===',,'&&q.code.makePay.n===0&&q.stats.made===0&&r.code.mine[0]===null&&r.code.mine[1]===null&&!!r.code.mine[2];})()`));
    await ev(`closeModal();DB.profiles=DB.profiles.filter(q=>q.id!=='lmTestRoom');(()=>{const q=JSON.parse(window._v78),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);})();CL.mk=false;LM.drafts={};save();show('room')`);
    check('v1.78 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.78')`));
  }

  console.log('Basement (v1.79)');
  {
    const tabs=()=>ev(`[...document.querySelectorAll('#roomTabs [data-go]')].map(b=>b.className.split('rt-')[1]+':'+b.dataset.go).join('|')`);
    await ev(`closeModal();stkPaused=true;window._v79=JSON.stringify(P());{const p=P();p.room5={wall:'',floor:'',items:[]};p.easy=false;p.night={};p.little.lock=false;}applyEasy();show('room');goRoom(1)`); await sleep(200);
    check('her room has a ⬇️ tab to the Basement, inside the screen, with a spoken name', await ev(`(b=>!!b&&b.getAttribute('aria-label')==='Go to the Basement'&&(r=>r.bottom<=innerHeight&&r.right<=innerWidth&&r.width>=48)(b.getBoundingClientRect()))(document.querySelector('#roomTabs .rt-down[data-go="5"]'))`));
    await shot('BS1-room-tabs');
    await ev(`document.querySelector('#roomTabs [data-go="5"]').click()`); await sleep(250);
    check('the first visit: the Basement with a Cozy Brick wall and Gray Carpet, nothing built in', await ev(`roomNo===5&&document.querySelector('#roomTitle').textContent.endsWith("'s Basement")&&P().room5.wall==='brick'&&P().room5.floor==='grayCarpet'&&!document.querySelector('#roomSvg [data-piece]')`));
    check('…with a friendly nudge to fill it', await ev(`/Basement/.test((document.querySelector('#bubble')||{}).textContent||'')`));
    check('the Basement has one ⬆️ tab back to her room', (await tabs())==='up:1', await tabs());
    await shot('BS2-first-visit');
    await ev(`document.querySelector('#mapBtn').click()`); await sleep(150);
    check('🗺️ shows every room, the Basement under her room, marked ⭐ Here', await ev(`document.querySelectorAll('#modalBody [data-map]').length===ROOM_MAP.length&&(b=>b.classList.contains('on')&&b.style.gridRow.startsWith('3')&&b.style.gridColumn===document.querySelector('#modalBody [data-map="1"]').style.gridColumn)(document.querySelector('#modalBody [data-map="5"]'))`));
    await shot('BS3-map'); await ev(`closeModal()`);
    check('Android Back from the Basement goes to her room', await ev(`window.androidBack()===true&&roomNo===1`));
    await ev(`goRoom(5)`); await sleep(100);
    check('the brick wall and gray carpet are free in every indoor room, not in the Backyard', await ev(`WALLS.brick.price===0&&FLOORS.grayCarpet.price===0&&!WALLS.brick.yard&&!FLOORS.grayCarpet.yard`));
    // free display pieces
    await ev(`themePick.shop='all';enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(150);
    check('the Shop lists the free Trophy Case and Prize Podium first', await ev(`(t=>t.slice(0,4).includes('prizeCase')&&t.slice(0,4).includes('prizePodium'))([...document.querySelectorAll('#decoGrid [data-buy]')].map(b=>b.dataset.buy))&&DECOR.prizeCase.price===0&&DECOR.prizePodium.price===0`));
    check('…their drawings are strict XML', await ev(`['prizeCase','prizePodium'].every(k=>!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR[k].d({})+'</svg>','image/svg+xml').querySelector('parsererror'))`));
    await ev(`document.querySelector('#decoGrid [data-buy=prizeCase]').click()`); await sleep(150); await ev(`closeModal()`);
    check('getting the Trophy Case puts it in the Basement, at the side (clear of the buddy)', await ev(`P().room5.items.filter(i=>i.type==='prizeCase'&&i.placed&&i.x+140<420).length===1`));
    // 🏆 Prizes
    await ev(`(()=>{const p=P();p.room.items.push({uid:'bsT1',type:'trophyGold',placed:true,x:850,y:660},{uid:'bsT2',type:'gloveSilver',placed:false,x:0,y:0});p.room3.items.push({uid:'bsT3',type:'potStar',placed:true,x:300,y:640});save();})();
      document.querySelector('[data-dt=mine]').click()`); await sleep(150);
    check('📦 My Stuff has 📦 All / 🏆 Prizes chips', await ev(`!!document.querySelector('#decoGrid [data-mine-view=all].on')&&!!document.querySelector('#decoGrid [data-mine-view=prizes]')`));
    await ev(`document.querySelector('#decoGrid [data-mine-view=prizes]').click()`); await sleep(150);
    check('🏆 Prizes lists every prize, wherever it is, with where it is', await ev(`(()=>{const t=id=>document.querySelector('#decoGrid [data-prize="'+id+'"]');return MINE.prizes&&!!t('bsT1')&&!!t('bsT2')&&(DECOR.potStar?!!t('bsT3'):true)
      &&t('bsT1').textContent.includes('🏠')&&t('bsT2').textContent.includes('📦')&&!document.querySelector('#decoGrid [data-prize] ~ [data-buy]')&&[...document.querySelectorAll('#decoGrid [data-prize]')].every(b=>DECOR[allItems(P()).find(i=>i.uid===b.dataset.prize).type].award);})()`));
    await shot('BS4-prizes');
    await ev(`document.querySelector('#decoGrid [data-prize=bsT1]').click()`); await sleep(150);
    check('tapping one brings it into the Basement (out of her room)', await ev(`P().room5.items.some(i=>i.uid==='bsT1'&&i.placed)&&!P().room.items.some(i=>i.uid==='bsT1')&&document.querySelector('#decoGrid [data-prize=bsT1]').textContent.includes('✔')`));
    await ev(`document.querySelector('#decoGrid [data-prize=bsT2]').click()`); await sleep(100);
    check('…a stored one too', await ev(`P().room5.items.some(i=>i.uid==='bsT2'&&i.placed)`));
    // the Trophy Case's 3 shelves
    await ev(`(()=>{const p=P(),c=p.room5.items.find(i=>i.type==='prizeCase');c.x=190;c.y=660;
      const t=p.room5.items.find(i=>i.uid==='bsT1'),g=p.room5.items.find(i=>i.uid==='bsT2');t.x=130;t.y=660-165+12;g.x=250;g.y=660-310-20;
      window._snap=[snapToShelf(t),snapToShelf(g)];renderRoom();})()`); await sleep(100);
    check('the Trophy Case has 3 shelves: dropped near one, a prize sits on it', await ev(`(()=>{const p=P(),t=p.room5.items.find(i=>i.uid==='bsT1'),g=p.room5.items.find(i=>i.uid==='bsT2');return _snap.every(Boolean)&&t.y===495&&g.y===350;})()`));
    check('…they move with the case, and are drawn in front of it', await ev(`(()=>{const p=P(),c=p.room5.items.find(i=>i.type==='prizeCase'),r=onShelf(c).map(i=>i.uid).sort().join();return r==='bsT1,bsT2'&&rideY(p.room5.items.find(i=>i.uid==='bsT1'),p.room5.items)>c.y;})()`));
    check('…and plain one-top shelves still work', await ev(`shelfTops(DECOR.shelfL.shelf).join()==='44'&&shelfTops(DECOR.prizeCase.shelf).join()==='20,165,310'`));
    await ev(`exitDecorate()`); await sleep(150); await shot('BS5-trophy-case');
    await ev(`document.querySelector('#nightBtn').click()`); await sleep(150);
    check('🌙 works in the Basement', await ev(`P().night['5']===true&&!!document.querySelector('#roomSvg .night')`));
    await ev(`document.querySelector('#nightBtn').click()`); await sleep(100);
    check('the Basement has its own layouts', await ev(`Array.isArray(P().presets[5])&&P().presets[5].length===3`));
    // 🧸 Little mode keeps out
    await ev(`P().little.lock=true;LOCK.open='';goRoom(1)`); await sleep(100);
    check('🧸 Little mode: no Basement tab, and it can\'t be opened', await ev(`!document.querySelector('#roomTabs [data-go="5"]')&&(goRoom(5),roomNo===1)`));
    await ev(`P().little.lock=false;renderRoom()`);
    check('a Basement Builder sticker; Spy Everywhere still needs 4 rooms', await ev(`!!STICKERS.find(s=>s.id==='basement5')&&(s=>s.need===4&&/4 rooms/.test(s.hint))(STICKERS.find(s=>s.id==='spyAll'))`));
    check('saved: save version 38; older rooms and backups get an empty Basement; night and layouts take room 5', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.room5;q.night={'5':true,'9':true};delete q.presets[5];normalize(q);
      const d={version:37,profiles:[{name:'x'}]};MIGRATIONS[38](d);
      return DB_VERSION>=38&&q.room5.wall===''&&q.room5.items.length===0&&JSON.stringify(q.night)==='{"5":true}'&&q.presets[5].length===3&&d.profiles[0].room5.items.length===0;})()`));
    await ev(`closeModal();(()=>{const q=JSON.parse(window._v79),p=P();Object.keys(p).forEach(k=>delete p[k]);Object.assign(p,q);})();MINE.prizes=false;save();goRoom(1)`);
    // 🐾 the pet's own speech bubble
    const bub=()=>ev(`(b=>b?{who:b.dataset.who,tip:(m=>m&&[+m[1],+m[2]])(b.querySelector('path').getAttribute('d').match(/L(-?[\\d.]+) (-?[\\d.]+)/)),box:(r=>[+r.getAttribute('x'),+r.getAttribute('y'),+r.getAttribute('width')])(b.querySelector('rect'))}:null)(document.querySelector('#bubble'))`);
    await ev(`window._pk=P().pet.kind;P().pet.kind='bat';show('room');goRoom(1);petSay('Yay, a pat! 💜')`); await sleep(100);
    let b=await bub();
    check('🐾 a pet line: the bubble points down at the pet, not the buddy', !!b&&b.who==='pet'&&b.tip[0]===await ev('PET_SPOT.x')&&b.tip[1]<await ev('PET_SPOT.y')-80&&b.tip[1]>await ev('PET_SPOT.y')-120, JSON.stringify(b));
    await shot('BS6-pet-bubble');
    await ev(`say('🐾 Nibbles: You scored 3 goals and saved 2 penalties! What a match! ⚽','pet')`); b=await bub();
    check('…a long line stays inside the picture', b.box[0]>=0&&b.box[0]+b.box[2]<=1000&&b.tip[0]>b.box[0]+10&&b.tip[0]<b.box[0]+b.box[2]-10, JSON.stringify(b));
    await ev(`say('Hi! 💜')`); b=await bub();
    check('the buddy still talks in its own bubble', b.who==='buddy'&&b.tip[0]===500&&b.tip[1]===392, JSON.stringify(b));
    await ev(`P().pet.kind='';renderRoom();say('🐾 hello','pet')`); b=await bub();
    await ev(`P().pet.kind=window._pk;save();renderRoom()`);
    check('no pet yet: the line goes in the buddy bubble', b.who==='buddy', JSON.stringify(b));
    check('v1.79 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.79')`));
    check('v1.80 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.80')`));
  }

  // 📱 room arrows on phones (v1.81): on an upright phone her room's ⬇️ Basement tab used to sit on the ➡️ Studio tab
  console.log('Room arrows on phones (v1.81)');
  {
    await ev(`show('room');goRoom(1)`); await sleep(200);
    const tabs=()=>ev(`[...document.querySelectorAll('#roomTabs .rtab')].map(b=>{const r=b.getBoundingClientRect();return [b.className.split(' ')[1],r.left,r.top,r.right,r.bottom]})`);
    const apart=t=>t.length===4&&t.every((a,i)=>t.every((b,j)=>i===j||a[3]<=b[1]||b[3]<=a[1]||a[4]<=b[2]||b[4]<=a[2])&&a[1]>=0&&a[3]<=innerW);
    let innerW;
    for(const [w,h] of [[360,780],[412,915],[844,390]]){
      await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:true}); innerW=w;
      for(const easy of [false,true]){
        await ev(`document.body.classList.toggle('easy',${easy})`); await sleep(150);
        const t=await tabs();
        check(`${w}×${h}${easy?' (Easy)':''}: her room's 4 arrow tabs don't overlap and stay on screen`, apart(t), JSON.stringify(t));
      }
      if(w===360) await shot('Z90-phone-room-tabs');
    }
    await ev(`applyEasy()`);
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('v1.81 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.81')`));
  }

  // 💜 Content Pack 6 (v1.82): the children's first requests: coloring pages, two plushes, more purple
  console.log('Content Pack 6 (v1.82): purple things + sea friends');
  {
    const xml=h=>`!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+${h}+'</svg>','image/svg+xml').querySelector('parsererror')`;
    check('6 new coloring pages at the end of the list, in order', await ev(`CB_PICS.slice(12).map(z=>z.id).join()==='axolotl,whaleShark,dinoPup,jelly,turtle,starPony'&&CB_PICS.slice(0,12).map(z=>z.id).join()==='dino,rocket,truck,train,shark,robot,buddy,kitten,flower,cupcake,butterfly,house'`));
    check('every new picture is strict XML with no broken numbers', await ev(`CB_PICS.slice(12).every(z=>{const s=cbSVG(z,[]);return !/NaN|undefined/.test(s)&&!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror');})`));
    const dec=['axolotlPlush','dinoPup','amethystLamp','heartPouf','butterflyGarland'];
    check('5 new decorations for sale (10–40 coins, not prizes), each with a theme chip, all strict XML', await ev(`${JSON.stringify(dec)}.every(k=>DECOR[k]&&!DECOR[k].award&&DECOR[k].price>=10&&DECOR[k].price<=40&&themesOf('decor:'+k,DECOR[k]).length&&${xml('DECOR[k].d()')}&&!/NaN|undefined/.test(DECOR[k].d()))`));
    check('the Axolotl Plush is Cute + Ocean, the Dino Pup is Dino + Cute, the Crystal Lamp glows', await ev(`(t=>t('axolotlPlush').includes('cute')&&t('axolotlPlush').includes('ocean')&&t('dinoPup').includes('dino')&&t('dinoPup').includes('cute'))(k=>themesOf('decor:'+k,DECOR[k]))&&!!NIGHT_GLOW.amethystLamp`));
    const cl=[['top','violetHoodie'],['legs','violetFuzz'],['shoes','violetKicks'],['acc','violetBow']];
    check('4 purple clothes, drawn on every buddy as strict XML, with a theme chip and a photocard tag', await ev(`${JSON.stringify(cl)}.every(([c,id])=>{const i=CLOSET[c].items.find(x=>x.id===id);return i&&i.price>=10&&i.price<=40&&themesOf(c+':'+id,i).length&&CARD_TAGS.cute.includes(c+':'+id)&&Object.keys(BUDDIES).every(k=>{const s=mascotSVG(Object.assign({},DEFAULT_LOOK,{kind:k,[c]:id}));return !/NaN|undefined/.test(s)&&!new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror');});})`));
    check('purple fidgets: 2 pop-its with 6 colors, the axolotl board, a squishy, a spinner, a slime, a cube, a wall and a floor', await ev(`POP_THEMES.purple.cols.length===6&&POP_THEMES.ube.cols.length===6&&!!POP_SHAPES.axolotl.path&&!!SQUISHIES.ube&&!!SPINS.amethyst&&!!SLIMES.plum&&!!CUBES.violet&&!!WALLS.violetStripe&&!!FLOORS.plumFluff`));
    await ev(`show('fidget');setFidTab('popit');P().fid.pop='purple';P().fid.popShape='axolotl';renderPop()`); await sleep(150);
    check('the Purple Dream pop-it on the axolotl board has bubbles to pop', await ev(`document.querySelector('#popBoard').classList.contains('shaped')&&document.querySelectorAll('#popBoard .bub').length>=12`), await ev(`document.querySelectorAll('#popBoard .bub').length`));
    await shot('P6a-pop-axolotl');
    await ev(`P().fid.pop='ube';P().fid.popShape='classic';renderPop()`); await sleep(100); await shot('P6b-pop-ube');
    await ev(`P().fid.pop='rainbow';P().fid.popShape='classic';renderPop();setFidTab('slime');P().fid.slime='plum'`);
    await sleep(400); await shot('P6f-slime-plum');
    check('the Berry Starlight slime looks different from the free Glitter Grape one', await ev(`SLIMES.plum.a!==SLIMES.grape.a&&SLIMES.plum.deco!==SLIMES.grape.deco`));
    await ev(`P().fid.slime='grape';show('room')`);
    // the stickers
    check('3 new stickers: Axolotl Friend, Purple Power, Sea Artist', await ev(`['p6axo','p6purple','p6sea'].every(id=>STICKERS.some(s=>s.id===id))`));
    check('Purple Power and Axolotl Friend count what she has', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.owned=q.owned.filter(k=>!P6_PURPLE.includes(k));rooms(q).forEach(R=>{R.items=R.items.filter(i=>!P6_PURPLE_DECOR.includes(i.type));});const g=id=>STICKERS.find(s=>s.id===id);
      const before=stkDone(q,g('p6purple'))||stkDone(q,g('p6axo'));q.owned=q.owned.concat(['pop:purple','spin:amethyst','slime:plum','legs:violetFuzz']);q.room.items.push({uid:'p6t',type:'axolotlPlush',x:500,y:600,placed:true});return !before&&stkDone(q,g('p6purple'))&&stkDone(q,g('p6axo'));})()`));
    check('Sea Artist needs the 4 sea pictures colored', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.little.colors={};const g=STICKERS.find(s=>s.id==='p6sea');const a=stkDone(q,g);
      ['axolotl','whaleShark','jelly','turtle'].forEach(id=>{q.little.colors[id]=cbPic(id).areas.map(()=>'#a97cff');});return !a&&stkDone(q,g);})()`));
    // pictures of the new things
    await ev(`(()=>{const R=curRoom(P());${JSON.stringify(dec)}.forEach((k,i)=>R.items.push({uid:'p6s'+i,type:k,x:[200,330,700,820,500][i],y:[640,640,640,650,230][i],placed:true}));renderRoom();})()`); await sleep(150);
    await shot('P6c-pack6-room');
    await ev(`(()=>{const R=curRoom(P());R.items=R.items.filter(i=>!/^p6s/.test(i.uid));save();renderRoom();})()`);
    await ev(`show('little');LT.view='colorPick';renderLittle()`); await sleep(150); await shot('P6d-color-pick');
    for(const id of ['axolotl','whaleShark','dinoPup','jelly','turtle','starPony']){await ev(`LT.pic='${id}';ltGo('color')`); await sleep(80); await shot('P6e-color-'+id);}
    await ev(`show('room')`);
    check('v1.82 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.82')`));
  }

  // ↻ Turn decorations (v1.83): tap a thing in Decorate, then ↺ ↻ turn it 15° a tap, at most 45° each way
  console.log('Turn decorations (v1.83)');
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`show('room');goRoom(1);(()=>{const R=curRoom(P());R.items=R.items.filter(i=>!/^tn/.test(i.uid));
      R.items.push({uid:'tnA',type:'axolotlPlush',x:300,y:640,placed:true},{uid:'tnW',type:'disco',x:700,y:300,placed:true},{uid:'tnS',type:'shelfL',x:760,y:180,placed:true});save();})();enterDecorate()`); await sleep(200);
    const bar=()=>ev(`(()=>{const b=document.querySelector('#turnBar'),S=b.parentNode.getBoundingClientRect(),r=b.getBoundingClientRect();return {on:!b.classList.contains('hidden'),inside:r.left>=S.left&&r.right<=S.right&&r.top>=S.top&&r.bottom<=S.bottom,big:[...b.querySelectorAll('button')].every(x=>x.getBoundingClientRect().width>=48&&x.getBoundingClientRect().height>=48)};})()`);
    const tap=async uid=>{const c=await ev(`(()=>{const r=document.querySelector('#roomSvg .deco[data-uid="${uid}"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);await mouse('mousePressed',c[0],c[1]);await mouse('mouseReleased',c[0],c[1]);await sleep(120);};
    const turn=async(d,n)=>{for(let k=0;k<n;k++){await ev(`document.querySelector('#turnBar [data-turn="${d}"]').click()`);}await sleep(80);};
    const it=uid=>`curRoom(P()).items.find(i=>i.uid==='${uid}')`;
    check('Decorate starts with nothing picked: no turn buttons', !(await bar()).on);
    await tap('tnA');
    let b=await bar();
    check('tapping the Axolotl Plush picks it: it glows and ↺ ↻ show just above it, inside the picture, 48 px+', b.on&&b.inside&&b.big&&await ev(`document.querySelector('#roomSvg .deco[data-uid="tnA"]').classList.contains('picked')`), b);
    await shot('T1-turn-picked');
    await turn(1,1);
    check('↻ turns it 15° around its feet', await ev(`${it('tnA')}.rot===15&&/translate\\(300 640\\) rotate\\(15\\)$/.test(document.querySelector('#roomSvg .deco[data-uid="tnA"]').getAttribute('transform'))`), await ev(`document.querySelector('#roomSvg .deco[data-uid="tnA"]').getAttribute('transform')`));
    await turn(1,5);
    check('it stops at 45°, and ↻ dims', await ev(`${it('tnA')}.rot===45&&document.querySelector('#turnBar [data-turn="1"]').classList.contains('off')&&!document.querySelector('#turnBar [data-turn="-1"]').classList.contains('off')`));
    await shot('T2-turn-45');
    await turn(-1,7);
    check('↺ goes the other way and stops at −45°', await ev(`${it('tnA')}.rot===-45&&document.querySelector('#turnBar [data-turn="-1"]').classList.contains('off')`));
    await turn(1,3);
    check('back to straight: rot is left out of the save, no rotate()', await ev(`!('rot' in ${it('tnA')})&&!/rotate/.test(document.querySelector('#roomSvg .deco[data-uid="tnA"]').getAttribute('transform'))`));
    await turn(1,2); await ev(`save()`);
    check('a turn is saved', await ev(`JSON.parse(localStorage.getItem('hangoutRoom.v1')).profiles.find(q=>q.id===P().id).room.items.find(i=>i.uid==='tnA').rot===30`));
    // dragging keeps the turn; the bar hides while it moves
    const c=await ev(`(()=>{const r=document.querySelector('#roomSvg .deco[data-uid="tnA"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
    await mouse('mousePressed',c[0],c[1]); await mouse('mouseMoved',c[0]+40,c[1]); await sleep(50);
    const mid=await bar();
    await mouse('mouseMoved',c[0]+80,c[1]); await mouse('mouseReleased',c[0]+80,c[1]); await sleep(150);
    check('dragging hides ↺ ↻ until it is let go; it keeps its turn', !mid.on&&(await bar()).on&&await ev(`${it('tnA')}.rot===30&&/rotate\\(30\\)/.test(document.querySelector('#roomSvg .deco[data-uid="tnA"]').getAttribute('transform'))`));
    // a wall thing turns around its middle; a shelf doesn't turn
    await tap('tnW'); await turn(1,1);
    check('a wall thing (Disco Ball) turns around the middle of its picture', await ev(`/rotate\\(15 0 -100\\)/.test(document.querySelector('#roomSvg .deco[data-uid="tnW"]').getAttribute('transform'))`), await ev(`document.querySelector('#roomSvg .deco[data-uid="tnW"]').getAttribute('transform')`));
    await tap('tnS');
    check('a shelf has no turn buttons (what sits on it would float)', !(await bar()).on);
    // tapping the empty room lets go
    await tap('tnA');
    await mouse('mousePressed',600,140); await mouse('mouseReleased',600,140); await sleep(100);
    check('tapping the empty room lets go: no buttons, no glow', !(await bar()).on&&await ev(`!document.querySelector('#roomSvg .deco.picked')`));
    // saved layouts keep turns
    await ev(`layoutSave(P(),0);delete ${it('tnA')}.rot;layoutLoad(P(),0)`); await sleep(100);
    check('a saved 🏠 layout keeps the turn', await ev(`P().presets[1][0].items.find(i=>i.uid==='tnA').rot===30&&${it('tnA')}.rot===30`));
    // the save rules
    check('odd turns are made safe: 99 → 45, 20 → 15, "x" dropped, 0 dropped', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.room.items.push({uid:'z1',type:'plant',x:1,y:1,placed:true,rot:99},{uid:'z2',type:'plant',x:1,y:1,placed:true,rot:'x'},{uid:'z3',type:'plant',x:1,y:1,placed:true,rot:20},{uid:'z4',type:'plant',x:1,y:1,placed:true,rot:0});normalize(q);const g=u=>q.room.items.find(i=>i.uid===u);return g('z1').rot===45&&!('rot' in g('z2'))&&g('z3').rot===15&&!('rot' in g('z4'));})()`));
    // leaving Decorate
    await tap('tnA'); await ev(`exitDecorate()`); await sleep(100);
    check('✔ Done hides the buttons and the glow; the plush stays turned', !(await bar()).on&&await ev(`!document.querySelector('#roomSvg .deco.picked')&&/rotate\\(30\\)/.test(document.querySelector('#roomSvg .deco[data-uid="tnA"]').getAttribute('transform'))`));
    await shot('T3-turned-room');
    await ev(`(()=>{const R=curRoom(P());R.items=R.items.filter(i=>!/^tn/.test(i.uid));save();renderRoom();})()`);
    check('v1.83 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.83')`));
  }

  // ◀ ▶ Face left or right (v1.84): a standing decoration turns in 3D (squash + lean + a darker edge), no new drawings
  console.log('Face left or right (v1.84)');
  {
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`show('room');goRoom(1);(()=>{const R=curRoom(P());R.items=R.items.filter(i=>!/^fc/.test(i.uid));
      R.items.push({uid:'fcA',type:'axolotlPlush',x:130,y:650,placed:true},{uid:'fcL',type:'dinoPup',x:300,y:640,placed:true,yaw:-1},{uid:'fcR',type:'dinoPup',x:700,y:640,placed:true,yaw:1},{uid:'fcF',type:'dinoPup',x:500,y:470,placed:true},
        {uid:'fcV',type:'lava',x:850,y:640,placed:true},{uid:'fcW',type:'disco',x:700,y:300,placed:true},{uid:'fcS',type:'shelfL',x:220,y:200,placed:true});save();})();enterDecorate()`); await sleep(200);
    const tap=async uid=>{const c=await ev(`(()=>{const r=document.querySelector('#roomSvg .deco[data-uid="${uid}"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);await mouse('mousePressed',c[0],c[1]);await mouse('mouseReleased',c[0],c[1]);await sleep(120);};
    const face=async(d,n)=>{for(let k=0;k<n;k++){await ev(`document.querySelector('#turnBar [data-face="${d}"]').click()`);await sleep(40);}await sleep(60);};
    const it=uid=>`curRoom(P()).items.find(i=>i.uid==='${uid}')`;
    const inner=uid=>`document.querySelector('#roomSvg .deco[data-uid="${uid}"]>g')`;
    const bar=()=>ev(`(()=>{const b=document.querySelector('#turnBar'),S=b.parentNode.getBoundingClientRect(),r=b.getBoundingClientRect(),v=[...b.querySelectorAll('button')].filter(x=>!x.classList.contains('gone'));return {on:!b.classList.contains('hidden'),n:v.length,inside:r.left>=S.left&&r.right<=S.right&&r.top>=S.top&&r.bottom<=S.bottom,big:v.every(x=>x.getBoundingClientRect().width>=48&&x.getBoundingClientRect().height>=48)};})()`);
    await tap('fcA');
    let b=await bar();
    check('a standing thing shows 4 buttons ◀ ↺ ↻ ▶, inside the picture, 48 px+', b.on&&b.n===4&&b.inside&&b.big, b);
    check('the buttons have names for 🔊 Read to me', await ev(`[...document.querySelectorAll('#turnBar button')].map(x=>x.getAttribute('aria-label')).join()==='Face left,Tilt left,Tilt right,Face right'`));
    await face(1,1);
    check('▶ makes it face right: yaw 1, squashed and leaning, with the right-hand edge filter', await ev(`${it('fcA')}.yaw===1&&${inner('fcA')}.getAttribute('transform')==='matrix('+YAW_SQUASH+' '+(-YAW_LEAN)+' 0 1 0 0)'&&YAW_SQUASH<1&&YAW_LEAN>0&&${inner('fcA')}.getAttribute('filter')==='url(#depthR)'`), await ev(`${inner('fcA')}&&${inner('fcA')}.outerHTML.slice(0,90)`));
    check('it stays picked after the redraw, and ▶ dims', await ev(`document.querySelector('#roomSvg .deco[data-uid="fcA"]').classList.contains('picked')&&document.querySelector('#turnBar [data-face="1"]').classList.contains('off')&&!document.querySelector('#turnBar [data-face="-1"]').classList.contains('off')`));
    await face(1,2);
    check('another ▶ stays facing right', await ev(`${it('fcA')}.yaw===1`));
    await face(-1,3);
    check('◀ goes back through the front to facing left, and stops there', await ev(`${it('fcA')}.yaw===-1&&${inner('fcA')}.getAttribute('filter')==='url(#depthL)'&&document.querySelector('#turnBar [data-face="-1"]').classList.contains('off')`));
    await ev(`document.querySelector('#turnBar [data-turn="1"]').click()`); await sleep(60);
    check('tilt and facing together: both kept', await ev(`${it('fcA')}.yaw===-1&&${it('fcA')}.rot===15&&/rotate\\(15\\)/.test(document.querySelector('#roomSvg .deco[data-uid="fcA"]').getAttribute('transform'))&&/^matrix/.test(${inner('fcA')}.getAttribute('transform'))`));
    await ev(`save()`);
    check('facing is saved', await ev(`JSON.parse(localStorage.getItem('hangoutRoom.v1')).profiles.find(q=>q.id===P().id).room.items.find(i=>i.uid==='fcA').yaw===-1`));
    await face(1,1);
    check('back to the front: yaw left out, no wrapper', await ev(`!('yaw' in ${it('fcA')})&&!/depth|matrix/.test(document.querySelector('#roomSvg .deco[data-uid="fcA"]').innerHTML)`));
    await face(1,1);
    // dragging a turned thing keeps it turned
    const c=await ev(`(()=>{const r=document.querySelector('#roomSvg .deco[data-uid="fcA"]').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
    await mouse('mousePressed',c[0],c[1]); await mouse('mouseMoved',c[0]+30,c[1]); await mouse('mouseMoved',c[0]+60,c[1]); await mouse('mouseReleased',c[0]+60,c[1]); await sleep(150);
    check('dragging keeps it facing right', await ev(`${it('fcA')}.yaw===1&&${inner('fcA')}.getAttribute('filter')==='url(#depthR)'`));
    // an animated drawing turns but gets no edge; wall things and shelves can't face
    await ev(`picked='fcV';turnShow()`); await face(1,1); // picked straight away: a visitor may stand in front of it
    check('an animated decoration (Lava Lamp) faces right with no filter (nothing redrawn 5× a second)', await ev(`${it('fcV')}.yaw===1&&/^matrix/.test(${inner('fcV')}.getAttribute('transform'))&&!${inner('fcV')}.hasAttribute('filter')`));
    await tap('fcW');
    b=await bar();
    check('a wall thing (Disco Ball) shows only ↺ ↻', b.on&&b.n===2, b);
    await ev(`document.querySelector('#turnBar [data-face="1"]').click()`);
    check('…and can not face', await ev(`!('yaw' in ${it('fcW')})`));
    await tap('fcS');
    check('a shelf shows no buttons', !(await bar()).on);
    check('a facing drawing is strict XML', await ev(`!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+decoIn({type:'dinoPup',yaw:1},DECOR.dinoPup.d())+'</svg>','image/svg+xml').querySelector('parsererror')`));
    check('the edge filters are in the page defs', await ev(`!!document.querySelector('#depthL')&&!!document.querySelector('#depthR')`));
    // layouts + the save rules
    await ev(`layoutSave(P(),1);delete ${it('fcA')}.yaw;layoutLoad(P(),1)`); await sleep(100);
    check('a saved 🏠 layout keeps which way things face', await ev(`P().presets[1][1].items.find(i=>i.uid==='fcA').yaw===1&&${it('fcA')}.yaw===1`));
    check('odd facings are made safe: 2 and "x" dropped, -1 kept', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));q.room.items.push({uid:'y1',type:'plant',x:1,y:1,placed:true,yaw:2},{uid:'y2',type:'plant',x:1,y:1,placed:true,yaw:'x'},{uid:'y3',type:'plant',x:1,y:1,placed:true,yaw:-1});normalize(q);const g=u=>q.room.items.find(i=>i.uid===u);return !('yaw' in g('y1'))&&!('yaw' in g('y2'))&&g('y3').yaw===-1;})()`));
    await ev(`exitDecorate()`); await sleep(150);
    await shot('T4-face-left-front-right');
    // phone size: the 4 buttons still fit
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await ev(`renderRoom();enterDecorate()`); await sleep(200); await tap('fcF');
    b=await bar();
    check('on a phone the 4 buttons fit inside the picture, 48 px+', b.on&&b.n===4&&b.inside&&b.big, b);
    await shot('T5-face-phone');
    await ev(`exitDecorate();(()=>{const R=curRoom(P());R.items=R.items.filter(i=>!/^fc/.test(i.uid));save();renderRoom();})()`);
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    check('v1.84 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.84')`));
  }

  console.log('Clear ways back (v1.85)');
  {
    const waitFor=async(cond,ms)=>{for(let i=0;i<(ms||3000)/50;i++){if(await ev(cond))return true;await sleep(50);}return false;};
    const click=async([x,y])=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const box=`(!document.querySelector('#modal').classList.contains('hidden'))`, btns=`[...document.querySelectorAll('#modalBtns button')]`;
    // every game's end box goes through endBox (section 76): no "again / next / another" button is made the old way
    const GAME_FILES=['13-soccer','14-stage','18-codelab','19-fidgets2','27-keeper','28-brain','43-together','44-freeplay','50-ispy','52-runway','53-jam','54-tricks','55-petplay','56-walk','59-ballfield','61-catch','62-derby','63-ballduel','72-levelmaker'];
    const oldWay=GAME_FILES.flatMap(n=>{const t=fs.readFileSync(path.join(__dirname,'..','web','js',n+'.js'),'utf8');
      return (t.match(/\{text:'[^']*(Again|again|Next|Another|🏠)[^']*',cls:/g)||[]).map(m=>n+': '+m).concat(t.includes('endBox(')?[]:[n+': no endBox']);});
    check('every game ends its rounds with endBox, not an old-style box', !oldWay.length, oldWay);
    check('the 🏠 icon is never a way out of a game box', !GAME_FILES.some(n=>/text:'🏠/.test(fs.readFileSync(path.join(__dirname,'..','web','js',n+'.js'),'utf8'))));
    // a real end box: Soccer in the Backyard
    await ev(`show('room');goRoom(3);show('soccer')`); await sleep(100);
    await ev(`endBox({title:'⚽ Test',body:'x',back:{to:'room',on:()=>show('room')},mid:[{text:'⚽ Just me',on:()=>{}}],go:{text:'🔁 Play again',on:()=>{}}})`);
    check('the end box: ⬅ + the room it came from on the left, extras in the middle, 🔁 on the right in pink', await ev(`(b=>b.length===3&&b[0].textContent==='⬅ 🌳 Backyard'&&b[0].classList.contains('ghost')&&b[1].textContent.includes('Just me')&&b[2].textContent.includes('🔁')&&b[2].classList.contains('pink'))(${btns})`), await ev(`${btns}.map(b=>b.textContent)`));
    check('…its buttons wait a moment before they take a tap', await ev(`document.querySelector('#modalBtns').classList.contains('nav-wait')&&getComputedStyle(${btns}[0]).pointerEvents==='none'`));
    const hit=await ev(`(r=>[r.left+r.width/2,r.top+r.height/2])(${btns}[0].getBoundingClientRect())`);
    await click(hit); await sleep(30);
    check('…so a quick tap from the game does nothing', await ev(`${box}&&cur==='soccer'`));
    await sleep(600);
    check('…then they work: ⬅ goes back to the Backyard', await ev(`!document.querySelector('#modalBtns').classList.contains('nav-wait')`)&&(await click(hit),await sleep(100),await ev(`!${box}&&cur==='room'&&roomNo===3`)));
    await ev(`modal('Plain','x',[{text:'OK'}])`);
    check('a plain box (not an end box) has no wait', await ev(`!document.querySelector('#modalBtns').classList.contains('nav-wait')`));
    await ev(`closeModal();goRoom(1)`);
    check('every NAV_PLACES place has an icon and a name', await ev(`Object.keys(NAV_PLACES).every(k=>{const v=navPlace(k);return v.icon&&v.name;})`));
    // the real end boxes, one per kind of game
    await ev(`show('brain');brPuzzle('snack','easy',0)`); await sleep(100);
    await ev(`brWin()`); await waitFor(box,2000);
    check('Brain Games: ⬅ 📚 Games on the left, ▶ Next on the right', await ev(`(b=>b[0].textContent.includes('⬅ 📚 Games')&&b[b.length-1].textContent.includes('▶ Next'))(${btns})`), await ev(`${btns}.map(b=>b.textContent)`));
    await shot('NAV1-brain-end');
    await ev(`closeModal();show('room')`);
    // the pet walk goes back to the pet menu
    await ev(`if(!petKind(P())){P().pet.kind='bat';save();}wkStop();WK.view='pick';show('walk')`); await sleep(80);
    check('🦮 Walk: Back on the paths says ⬅ 🐾 Pet…', await ev(`document.querySelector('#wkBack').textContent.includes('🐾')`));
    await ev(`document.querySelector('#wkBack').click()`); await sleep(100);
    check('…and goes back to the pet menu in the room', await ev(`cur==='room'&&${box}&&!!document.querySelector('#modalBody .pet-card')`));
    await ev(`closeModal()`);
    check('v1.85 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.85')`));
  }
  console.log('Back shows the way (v1.86)');
  {
    const btn=s=>`document.querySelector('${s}')`;
    const bk=n=>`(b=>!!b&&b.textContent.trim().startsWith('⬅')&&!!b.querySelector('.nb-ic')&&b.querySelector('.nb-ic').textContent.trim().length>0&&(r=>r.width>=48&&r.height>=48)(b.getBoundingClientRect()))(document.querySelector('#scr-${n} .topbar .nav-bk'))`;
    // every screen with a top bar: one ⬅ with a picture of where it goes, 48 px or more, in every band
    if(!(await ev('petKind(P())'))) await ev(`P().pet.kind='bat';save()`);
    const OPEN={runway:`show('closet');rwOpen()`,walk:`show('room');wkOpen()`,dance:`show('music');document.querySelector('#muDance').click()`}; // opened the way the app does
    const SCREENS=['about','stickers','fidget','closet','art','cards','soccer','ball','stage','code','music','dance','walk','runway','garden','little','brain'];
    for(const band of ['normal','easy']){
      await ev(`setBand(P(),'${band}');P().little.lock=false;save();applyEasy();show('room');goRoom(3)`); await sleep(50);
      const bad=[]; for(const n of SCREENS){await ev(OPEN[n]||`show('${n}')`); await sleep(60); if(!(await ev(bk(n)))) bad.push(n);}
      check(`${band}: every top bar has ⬅ + a place picture, 48 px or more`, !bad.length, bad);
    }
    await ev(`setBand(P(),'normal');save();applyEasy()`);
    await ev(`show('room');goRoom(3);show('soccer')`); await sleep(60);
    check('opened from the Backyard, Soccer\'s Back says ⬅ 🌳 Backyard', await ev(`${btn('#scr-soccer .nav-bk')}.textContent.includes('🌳')&&${btn('#scr-soccer .nav-bk')}.textContent.includes('Backyard')`));
    await shot('NB1-soccer-back');
    await ev(`show('room');goRoom(2);show('stage')`); await sleep(60);
    check('…and the Stage, opened from the Loft, says ⬅ 🪜 Loft', await ev(`${btn('#stgBack')}.textContent.includes('🪜')`));
    check('Read to me names where Back goes', await ev(`${btn('#stgBack')}.getAttribute('aria-label')==='Back to Loft'`));
    await ev(`show('room');goRoom(1)`);
    // phones: the name hides, the button stays 48 px
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:true});
    await ev(`goRoom(3);show('ball')`); await sleep(100);
    check('small phone: Back shows ⬅ + the picture only, still 48 px', await ev(`getComputedStyle(document.querySelector('#scr-ball .nb-t')).display==='none'&&${bk('ball')}`));
    await shot('NB2-phone-back');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false});
    await ev(`show('room');goRoom(1)`);
    // 🧱 the Basement has its own picture; every room's is different
    check('🧱 the Basement has its own picture, and no two rooms share one', await ev(`roomInfo(5).icon==='🧱'&&new Set(ROOM_MAP.map(r=>r.icon)).size===ROOM_MAP.length`));
    // ✖ / ✔: no box button is a bare "Close" or "Done"
    const bare=fs.readdirSync(path.join(__dirname,'..','web','js')).filter(f=>f.endsWith('.js')).flatMap(f=>(fs.readFileSync(path.join(__dirname,'..','web','js',f),'utf8').match(/text:'(Close|Done[^']*)'/g)||[]).map(m=>f+': '+m));
    check('every box closes with ✖ Close and finishes with ✔ Done (no bare words)', !bare.length, bare);
    // 🏠 only ever opens her room
    if(!(await ev('petKind(P())'))) await ev(`P().pet.kind='bat';save()`);
    await ev(`renderRoom();petMenu()`); await sleep(60);
    const homes=await ev(`[...document.querySelectorAll('button')].filter(b=>b.textContent.includes('🏠')&&!(b.dataset.map==='1'||b.dataset.go==='1'||(b.classList.contains('nav-bk')&&b.dataset.place==='room'))).map(b=>b.id||b.dataset.pa||b.dataset.dt||b.textContent.trim().slice(0,20))`);
    check('🏠 is only on buttons that open her room (Layouts are 📐, pet homes 🛖)', !homes.length, homes);
    await ev(`closeModal()`);
    // boxes opened from ⚙️ go back to it
    await ev(`settingsModal();document.querySelector('#sBackup').click()`); await sleep(80);
    check('💾 Backup & Restore: ⬅ ⚙️ Settings on the left goes back to Settings', await ev(`(b=>b.textContent.includes('⚙️ Settings')&&(b.click(),!!document.querySelector('#sSwitch')))(document.querySelector('#modalBtns button'))`));
    check('⚙️ Settings closes with ✖ Close (gray)', await ev(`(b=>b.textContent==='✖ Close'&&b.classList.contains('ghost'))([...document.querySelectorAll('#modalBtns button')].pop())`));
    await ev(`closeModal()`);
    check('v1.86 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.86')`));
  }
  console.log('Ask before leaving a round (v1.87)');
  {
    const box=`navLeaveOpen()`;
    const backTop=n=>`document.querySelector('#scr-${n} .topbar .nav-bk').click()`;
    await ev(`closeModal();setBand(P(),'normal');P().little.lock=false;save();applyEasy();show('room');goRoom(3)`); await sleep(50);
    // ⚽ Soccer: between rounds Back leaves at once; mid-match it pauses and asks
    await ev(`show('soccer');P().soccer.mode='kick';renderSoccer();newMatch()`); await sleep(150);
    await ev(backTop('soccer')); await sleep(80);
    check('Soccer, no kick yet: ⬅ leaves at once, to the Backyard', await ev(`cur==='room'&&roomNo===3&&!${box}`));
    await ev(`show('soccer');newMatch();SOC.kicks=[true,false]`); await sleep(150);
    await ev(backTop('soccer')); await sleep(80);
    check('Soccer, 2 kicks in: ⬅ opens ⏸️ Paused and stays on the field', await ev(`${box}&&cur==='soccer'&&NAV_HOLD.on`));
    check('…⬅ 🌳 Backyard on the left (gray), a big pink ▶ Keep playing on the right', await ev(`(b=>b.length===2&&b[0].classList.contains('nl-leave')&&b[0].classList.contains('ghost')&&b[0].textContent.includes('🌳')&&b[1].textContent==='▶ Keep playing'&&b[1].classList.contains('pink'))([...document.querySelectorAll('#modalBtns button')])`));
    check('…and its buttons wait a moment before they take a tap', await ev(`document.querySelector('#modalBtns').classList.contains('nav-wait')`));
    await shot('NL1-soccer-paused');
    await sleep(650); await ev(`document.querySelector('#modalBtns .nl-stay').click()`); await sleep(80);
    check('▶ Keep playing: back in the same match, same score', await ev(`cur==='soccer'&&!NAV_HOLD.on&&SOC.kicks.length===2&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(backTop('soccer')); await sleep(650); await ev(`document.querySelector('#modalBtns .nl-leave').click()`); await sleep(80);
    check('⬅ 🌳 Backyard in the box leaves to the Backyard', await ev(`cur==='room'&&roomNo===3&&!NAV_HOLD.on`));
    // ⚾ Batting: the pitch stands still while the box is open; Android Back twice leaves
    await ev(`show('ball');P().ball.mode='bat';renderBall();bfNewGame();BF.res=[true]`); await sleep(200);
    check('Android Back mid-game opens ⏸️ Paused', await ev(`window.androidBack()===true&&${box}&&cur==='ball'`));
    const t0=await ev(`BF.time`); await sleep(400);
    check('…and the game stands still behind it', await ev(`BF.time===${t0}`));
    check('…Android Back again leaves (its ⬅)', await ev(`window.androidBack()===true&&cur==='room'&&!${box}`));
    await ev(`show('ball');bfNewGame()`); await sleep(100);
    check('Batting before the first pitch: Back leaves at once', await ev(`window.androidBack()===true&&cur==='room'&&!${box}`));
    // any other box ends the pause, so nothing can stay frozen
    await ev(`show('ball');bfNewGame();BF.res=[true];window.androidBack();modal('x','',[{text:'✖ Close',cls:'ghost'}])`); await sleep(50);
    check('a box that opens over ⏸️ ends the pause', await ev(`!NAV_HOLD.on`));
    await ev(`closeModal();show('room')`);
    // 🎤 a Stage song uses its own ⏸️ (the music stops too), with ⬅ 🎵 Songs
    await ev(`goRoom(2);show('stage');stStart('starlight')`); await sleep(1500);
    await ev(`document.querySelector('#stgBack').click()`); await sleep(100);
    check('Stage mid-song: ⬅ shows ⏸️ Paused with ▶ Keep going and ⬅ 🎵 Songs', await ev(`STG.state==='play'&&STG.paused==='wait'&&!document.querySelector('#stgPause').classList.contains('hidden')&&document.querySelector('#stgLeave').textContent.includes('🎵')&&cur==='stage'`));
    await shot('NL2-stage-paused');
    check('…⬅ 🎵 Songs leaves the song for the song list', await ev(`document.querySelector('#stgLeave').click(),STG.state==='pick'&&document.querySelector('#stgPause').classList.contains('hidden')`));
    await ev(`document.querySelector('#stgBack').click()`); await sleep(80);
    check('…and Back from the song list goes straight to the Loft', await ev(`cur==='room'&&roomNo===2`));
    // 👠 a Runway walk waits too (its walk, cheer and coins)
    await ev(`goRoom(1);window.RW_TEST_FAST=false;show('closet');rwOpen();document.querySelector('#rwCardList [data-card]').click();rwWalk()`); await sleep(300);
    await ev(backTop('runway')); await sleep(100);
    check('Runway mid-walk: ⏸️ Paused, and the walk stands still', await ev(`${box}&&RW.walking&&RW.held&&RW.held.length>0&&getComputedStyle(document.querySelector('#rwWalker')).animationPlayState==='paused'`));
    await sleep(5000);
    check('…still waiting after longer than the whole walk (no show box yet)', await ev(`${box}&&RW.walking`));
    await ev(`document.querySelector('#modalBtns .nl-stay').click()`); await sleep(6500);
    check('…▶ Keep playing finishes the show (its end box)', await ev(`!RW.walking&&endBoxOpen()&&cur==='runway'`));
    await ev(`closeModal();show('room')`);
    // 👯 Memory for 2: asks once a pair is found
    check('👯 Memory for 2 asks once a pair is found, not before', await ev(`(()=>{const v=BR.view,c=TGM.cards,d=TGM.done;show('brain');BR.view='duo';TGM.done=false;TGM.cards=[{got:-1},{got:-1}];const a=navMid();TGM.cards=[{got:0},{got:0}];const b=navMid();BR.view=v;TGM.cards=c;TGM.done=d;show('room');return a===false&&b===true;})()`));
    // nothing lost = no question
    const free=[]; for(const n of ['music','dance','fidget','closet','art','code','little','garden','stickers']){
      await ev(`show('room');${n==='dance'?`show('music');document.querySelector('#muDance').click()`:`show('${n}')`}`); await sleep(60);
      if(await ev(`navMid()`)) free.push(n);
    }
    check('the makers, fidgets, Closet, Code Lab, 🧸 Play, Garden and Stickers never ask', !free.length, free);
    await ev(`show('room')`);
    check('v1.87 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.87')`));
  }
  console.log('Whose room + shortcuts (v1.88)');
  {
    const vis=sel=>ev(`(e=>!!e&&e.offsetParent!==null&&getComputedStyle(e).display!=='none')(document.querySelector(${JSON.stringify(sel)}))`);
    await ev(`closeModal();setBand(P(),'normal');P().little.lock=false;LOCK.open='';save();applyEasy();show('room');goRoom(1)`); await sleep(100);
    const chipOk=`(p=>[...document.querySelectorAll('.coinsDisp')].every(e=>{const c=e.querySelector('.who'),i=c&&c.querySelector('img');
      return c&&i&&i.getAttribute('src').startsWith('data:image/svg+xml')&&c.dataset.k.startsWith(p.id+'|')&&c.textContent===p.badge
        &&e.getAttribute('aria-label')===whoSay(p)&&e.textContent.endsWith('🪙 '+p.coins);}))(P())`;
    check('👤 every coin pill starts with her buddy and badge, and still shows her coins', await ev(chipOk), await ev(`document.querySelectorAll('.coinsDisp').length`));
    const shown=[];
    for(const n of ['room','soccer','ball','closet','fidget','brain','music','code','stage','cards']){
      await ev(`show('${n}')`); await sleep(80);
      const ok=await ev(`(e=>!!e&&e.offsetWidth>0&&(i=>i.complete&&i.naturalWidth>0)(e.querySelector('.who img')))(document.querySelector('#scr-${n} .coinsDisp'))`);
      if(!ok) shown.push(n);
    }
    check('…and it shows (a drawn picture) on every screen with coins', !shown.length, shown);
    await ev(`show('soccer')`); await sleep(100); await shot('WR1-soccer-chip');
    check('…in the room color', await ev(`document.querySelector('#scr-soccer .coinsDisp .who').style.borderColor!==''`));
    // the picture follows her look, and switching rooms changes it
    const k0=await ev(`document.querySelector('#scr-soccer .coinsDisp .who').dataset.k`);
    await ev(`window._wrFur=P().look.fur;P().look.fur=P().look.fur==='black'?'white':'black';show('closet')`); await sleep(80);
    check('a new look redraws the picture', await ev(`document.querySelector('#scr-closet .coinsDisp .who').dataset.k!==${JSON.stringify(k0)}`));
    await ev(`P().look.fur=window._wrFur;show('room')`);
    await ev(`window._wrMe=P().id;if(DB.profiles.length<2){const q=newProfile('Testa');DB.profiles.push(q);window._wrNew=q.id;}`);
    await ev(`DB.activeId=DB.profiles.find(q=>q.id!==window._wrMe).id;enterRoom()`); await sleep(200);
    check('switching rooms shows the other room\'s buddy and name', await ev(chipOk)&&await ev(`P().id!==window._wrMe`));
    await ev(`DB.activeId=window._wrMe;if(window._wrNew)DB.profiles=DB.profiles.filter(q=>q.id!==window._wrNew);enterRoom()`); await sleep(200);
    check('…and back again', await ev(`P().id===window._wrMe&&${chipOk}`));
    // tapping it only says whose room it is
    await ev(`show('soccer')`); await sleep(80);
    await ev(`document.querySelector('#scr-soccer .coinsDisp').click()`); await sleep(80);
    check('tapping it says whose room it is and stays put', await ev(`cur==='soccer'&&document.querySelector('#modal').classList.contains('hidden')&&document.querySelector('#scr-soccer .coinsDisp .who').classList.contains('who-hi')`));
    // 🎁 one tap from the room
    await ev(`show('room')`); await sleep(100);
    check('🎁 on the room picture', await vis('#giveBtn'));
    await ev(`document.querySelector('#giveBtn').click()`); await sleep(100);
    check('…opens 🎁 What to give?', await ev(`document.querySelector('#modalTitle').textContent.includes('What to give')`));
    await ev(`closeModal();P().little.lock=true;LOCK.open='';show('room')`); await sleep(100);
    check('…hidden in 🧸 Little mode', !(await vis('#giveBtn')));
    await ev(`P().little.lock=false;show('room');enterDecorate()`); await sleep(100);
    check('…and while decorating', !(await vis('#giveBtn')));
    await ev(`exitDecorate(true);show('room')`); await sleep(80);
    // phone: the room bar and the game bars still fit
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:740,deviceScaleFactor:1,mobile:true}); await sleep(300);
    const tight=[];
    for(const n of ['room','soccer','ball','closet','stage','music']){
      await ev(`show('${n}')`); await sleep(120);
      if(!(await ev(`(b=>b.scrollWidth<=b.clientWidth+1)(document.querySelector('#scr-${n} .topbar'))`))) tight.push(n);
    }
    check('360 px phone: every top bar with the picture still fits', !tight.length, tight);
    await ev(`show('room')`); await sleep(150); await shot('WR2-phone-room');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    // the grown-up setup's voice step
    check('the setup says Read to me helps any child who can\'t read yet', await ev(`String(setupVoice).includes('any child who can')`));
    check('v1.88 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.88')`));
    await ev(`show('room')`);
  }

  console.log('Little rooms: half prices + a bigger daily gift (v1.89)');
  {
    await ev(`closeModal();stkPaused=true;window._lcSaved=JSON.stringify({band:P().band,lock:P().little.lock,coins:P().coins,daily:P().lastDaily,owned:P().owned.slice(),top:P().look.top,tip:P().seenTip});
      P().seenTip=true;setBand(P(),'little');P().little.lock=true;LOCK.open='';save();applyEasy();show('room')`); await sleep(100);
    check('🧸 costOf: half, rounded up; 1 stays 1, free stays free', await ev(`costOf(P(),30)===15&&costOf(P(),25)===13&&costOf(P(),1)===1&&costOf(P(),0)===0`));
    check('…and the price tags say so', await ev(`priceTag(P(),30).includes('🪙 15')&&priceTag(P(),0).includes('Free')`));
    await ev(`(()=>{const p=P();p.coins=100;const it=CLOSET.top.items.find(i=>i.price>1&&!p.owned.includes('top:'+i.id));window._lk=it;
      show('closet');tryBuy('top:'+it.id,it.price,it.name,()=>{p.look.top=it.id;save();renderCloset();});})()`); await sleep(100);
    check('the buy box shows the Little price', await ev(`document.querySelector('#modalBody').textContent.includes('🪙 '+Math.ceil(_lk.price/2))`));
    await ev(`${mbtn('✔ Yes')}.click()`); await sleep(150);
    check('…buying takes half the coins', await ev(`P().owned.includes('top:'+_lk.id)&&P().coins===100-Math.ceil(_lk.price/2)`), await ev('P().coins'));
    check('…the Closet tiles show half prices', await ev(`(()=>{const p=P(),it=CLOSET[closetCat].items.find(i=>i.price>1&&!isOwned(p,closetCat,i));
      if(!it)return true;const b=document.querySelector('#closetGrid [data-id="'+it.id+'"] .tp');return !!b&&b.textContent.includes('🪙 '+Math.ceil(it.price/2));})()`));
    await ev(`document.querySelector('#undoBtn').click()`); await sleep(150);
    check('…↩ Undo gives the coins back', await ev(`P().coins===100&&!P().owned.includes('top:'+_lk.id)`));
    await ev(`show('room');P().lastDaily='';save();enterRoom()`); await sleep(900);
    check('🎁 a Little room\'s daily gift is +20', await ev(`P().coins===120`), await ev('P().coins'));
    await ev(`closeModal();setBand(P(),'normal');P().little.lock=false;P().lastDaily='';save();applyEasy();enterRoom()`); await sleep(900);
    check('…a Normal room\'s is still +10, and prices are full again', await ev(`P().coins===130&&costOf(P(),30)===30&&priceTag(P(),30).includes('🪙 30')`), await ev('P().coins'));
    check('v1.89 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.89')`));
    await ev(`closeModal();{const o=JSON.parse(window._lcSaved),p=P();setBand(p,o.band);p.little.lock=o.lock;p.coins=o.coins;p.lastDaily=o.daily;p.owned=o.owned;p.look.top=o.top;p.seenTip=o.tip;}
      LOCK.open='';save();applyEasy();show('room')`);
  }

  console.log('Kitchen: the sixth room + Rainbow Fruit Salad (v1.91)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,easy:P().easy,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';save();applyEasy();roomNo=1;show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,t:r.top,b:r.bottom};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=async()=>ev(`(L=>!!L&&!!L.t&&L.t.split(/\\s+/).length<=20&&!/\\p{Extended_Pictographic}/u.test(L.t))(speakLine())`);
    const lines=[];
    // the screen points along peel strip k (down = top to bottom), following the banana's real shape
    const stripPts=async(k,down)=>ev(`(()=>{const N=document.querySelectorAll('#kcStage .kc-strip').length,mid=-1+(2*${k}+1)/N,s=document.querySelector('#kcStage svg'),m=s.getScreenCTM(),out=[];for(let i=0;i<=8;i++){const y=-130+260*i/8,p=new DOMPoint(400+kcBanX(y)+mid*kcBanW(y),262+y).matrixTransform(m);out.push([p.x,p.y]);}return ${down}?out:out.reverse();})()`);
    async function wash(){
      for(let n=0;n<60&&await step()==='wash';n++){
        if(await at('#kcStage [data-spot]')){const c=await at('#kcStage [data-spot]');for(let k=0;k<3;k++){await tap(c.x,c.y);await sleep(30);}}
        else if(await at('#kcTurn')){await tapSel('#kcTurn');await sleep(450);} else await sleep(200);
        await sleep(60);
      }
    }
    async function peel(swipe){
      for(let n=0;n<20&&await step()==='peel';n++){
        const k=await ev(`[...document.querySelectorAll('#kcStage .kc-strip')].findIndex(x=>!x.classList.contains('off'))`);
        if(k<0){await sleep(300);continue;}
        const pts=await stripPts(k,true);
        if(swipe) await stroke(pts); else await tap(pts[4][0],pts[4][1]);
        await sleep(120);
      }
    }
    async function chop(){
      const N=await ev('KC.run.st.n'), [A,B,Y]=await ev('[KC_CH_A,KC_CH_B,KC_CH_Y]');
      for(let i=1;i<N;i++){const p=await svgAt(A+(B-A)*i/N,Y);await tap(p.x,p.y);await sleep(80);}
      return N;
    }
    async function bowl(){
      const need=await ev('KC.run.st.need()');
      for(const nd of need){
        for(let k=0;k<nd.n;k++){
          const i=await ev(`(()=>{const nd=${JSON.stringify(nd)};const t=KC.run.st.tray().find(t=>!t.out&&(nd.col?KC_FOOD[t.id].col===nd.col:t.id===nd.key));return t?t.i:-1;})()`);
          if(i<0) break; await tapSel(`#kcStage [data-ti="${i}"]`); await sleep(60);
        }
      }
      if(await at('#kcBowlDone')) await tapSel('#kcBowlDone');
      return need;
    }
    async function plate(lvl){
      if(lvl==='easy'){await tapSel('#kcTools [data-top="heart"]');await sleep(60);}
      if(lvl==='medium'){const o=await ev('KC.run.st.order()');for(const x of o)for(let k=0;k<x.n;k++){await tapSel(`#kcTools [data-top="${x.k}"]`);await sleep(40);}}
      if(lvl==='hard'){const rim=await ev('KC.run.st.rim()');for(let i=await ev('KC.run.dish.rim.length');i<rim.length;i++){await tapSel(`#kcTools [data-top="${rim[i]}"]`);await sleep(40);}}
      await sleep(80); await tapSel('#kcPlateDone');
    }
    async function play(lvl,o){
      o=o||{};
      await ev(`KC_TEST_SEED='kitchen-test-${lvl}';kcStart('fruit','${lvl}')`); await sleep(200);
      const seen=[];
      for(let n=0;n<12;n++){
        const s=await step(); if(!s) break; seen.push(s);
        lines.push([lvl+':'+s,await lineOk(),await ev('speakLine()&&speakLine().t')]);
        if(s==='wash') await wash();
        else if(s==='peel'){if(o.upFirst){await stroke(await stripPts(1,false));await sleep(150);o.upMiss=await ev('KC.run.miss');o.upFirst=false;}
          await peel(lvl!=='easy');}
        else if(s==='chop') o.N=await chop();
        else if(s==='bowl'){if(o.veg){const vi=await ev(`(KC.run.st.tray().find(t=>KC_FOOD[t.id].kind==='veg')||{i:-1}).i`);if(vi>=0){await tapSel(`#kcStage [data-ti="${vi}"]`);await sleep(120);}o.vegMiss=await ev('KC.run.miss');}
          o.need=await bowl();}
        else if(s==='plate'){if(o.shot)await shot('KC8-'+lvl+'-plate-start');await plate(lvl);if(o.shot){await sleep(300);await shot('KC9-'+lvl+'-end');}}
        await sleep(1050);
      }
      o.seen=seen; return o;
    }

    // the room and getting around
    check('6 rooms: rooms() has the Kitchen (room6), save version 39', await ev(`rooms(P()).length===6&&rooms(P())[5]===P().room6&&DB_VERSION===39&&DB.version===39`));
    check('🗺️ the Kitchen is left of her room, and the Backyard left of the Kitchen', await ev(`(k=>k.from===1&&k.dir==='left'&&roomInfo(3).from===6&&roomInfo(3).dir==='left'&&roomInfo(3).col<k.col&&k.col<roomInfo(1).col)(roomInfo(6))`));
    check('her room\'s ⬅️ tab goes to the Kitchen; her window still goes straight to the Backyard', await ev(`!!document.querySelector('#roomTabs .rt-left[data-go="6"]')&&!document.querySelector('#roomTabs [data-go="3"]')`));
    await ev(`handleHot('window')`); await sleep(150);
    check('…the window: one tap to the Backyard, whose ➡️ tab now goes to the Kitchen', await ev(`roomNo===3&&!!document.querySelector('#roomTabs .rt-right[data-go="6"]')`));
    await ev(`document.querySelector('#roomTabs [data-go="6"]').click()`); await sleep(150);
    check('the Kitchen: free tile wall + checks floor, tabs ⬅️ Backyard and ➡️ My Room', await ev(`roomNo===6&&P().room6.wall==='kitchenTile'&&P().room6.floor==='kitchenCheck'&&!!document.querySelector('#roomTabs .rt-left[data-go="3"]')&&!!document.querySelector('#roomTabs .rt-right[data-go="1"]')&&document.querySelector('#roomTitle').textContent.includes('Kitchen')`));
    await shot('KC0-room');
    check('…its recipe book, sink, fridge, order window and stove are hotspots (named for Read to me and I Spy)', await ev(`['recipes','sink','fridge','order','messy'].every(h=>!!document.querySelector('#roomSvg [data-hot='+h+']')&&HOT_WORDS[h]&&SPY_FURN[h])`));
    check('…the fridge, counter and cabinets can be recolored', await ev(`['fridge','counter','cabinets'].every(k=>FURN_PIECES[k]&&FURN_PIECES[k].room===6)`));
    await ev(`handleHot('fridge')`); await sleep(150);
    check('the fridge opens 🧊 Chef\'s Choice (since v1.96; it said "coming in a future update" before)', await ev(`cur==='kitchen'&&KC.view==='choice'`));
    await ev(`kcStop();show('room')`); await sleep(100);
    check('4 kitchen things in the Shop with the 🧁 Cafe chip; a dish is never in the Shop', await ev(`['hangingPots','fruitMagnets','herbPots','cupcakeRug'].every(k=>DECOR[k]&&DECOR[k].price>0&&themesOf('decor:'+k,DECOR[k]).includes('cafe'))&&DECOR.dish.dish===1`));
    check('Android Back in the Kitchen goes to her room', await ev(`androidBack()&&roomNo===1`));
    await ev(`goRoom(6)`); await sleep(100);

    // the recipe book
    await ev(`handleHot('recipes')`); await sleep(200);
    check('📖 opens the recipe book: 8 pages, the ones not built yet 🔜 Soon, #1 says ⭐ Start here, ⬅ Kitchen', await ev(`cur==='kitchen'&&KC.view==='book'&&document.querySelectorAll('#kcBook .kc-rcp').length===8&&document.querySelectorAll('#kcBook .kc-rcp.soon').length===KC_RECIPES.filter(r=>r.soon).length&&!!document.querySelector('#kcBook .kc-first')&&document.querySelector('#kcBack').textContent.includes('Kitchen')`));
    check('…3 level tabs 🐣 🌟 🧠, and the book has its spoken line', await ev(`document.querySelectorAll('#kcTabs [data-lvl]').length===3`)&&await lineOk());
    check('every page is built since v1.94: none says 🔜 coming soon', await ev(`KC_RECIPES.every(r=>!r.soon)&&!document.querySelector('#kcBook .kc-rcp.soon')`));
    check('KC_RECIPES: 8 recipes, unique ids, Fruit Salad has Easy 4 / Medium 5 / Hard 5 steps, all built', await ev(`KC_RECIPES.length===8&&new Set(KC_RECIPES.map(r=>r.id)).size===8&&(s=>s.easy.length===4&&s.medium.length===5&&s.hard.length===5&&[].concat(s.easy,s.medium,s.hard).every(k=>KC_STATIONS[k]))(kcRecipe('fruit').steps)`));

    // ⏸️ Back: nothing lost yet → straight back; something done → it asks
    await ev(`kcStart('fruit','easy')`); await sleep(150);
    await ev(`document.querySelector('#kcBack').click()`); await sleep(120);
    check('Back before touching anything goes straight to the book', await ev(`KC.view==='book'&&document.querySelector('#modal').classList.contains('hidden')`));
    await ev(`KC_TEST_SEED='kitchen-test-back';kcStart('fruit','easy')`); await sleep(150);
    { const c=await at('#kcStage [data-spot]'); await tap(c.x,c.y); await sleep(80); }
    check('the recipe screen: ⬅ 📖 Recipes, the step dots and 💡', await ev(`document.querySelector('#kcBack').textContent.includes('Recipes')&&document.querySelectorAll('#kcSteps i').length===4&&!!document.querySelector('#kcHint')`));
    await ev(`document.querySelector('#kcBack').click()`); await sleep(120);
    check('…Back mid-recipe pauses and asks (⬅ 📖 Recipes, ▶ Keep playing)', await ev(`navLeaveOpen()&&document.querySelector('#modalBtns .nl-leave').textContent.includes('Recipes')`));
    await sleep(550); await ev(`document.querySelector('#modalBtns .nl-stay').click()`); await sleep(100);
    check('…▶ Keep playing keeps the recipe', await ev(`KC.view==='play'&&KC.run&&KC.run.i===0`));
    await ev(`androidBack()`); await sleep(100); await sleep(550); await ev(`document.querySelector('#modalBtns .nl-leave').click()`); await sleep(120);
    check('…Android Back asks too, and ⬅ goes to the book', await ev(`KC.view==='book'&&!KC.run`));

    // 🫧 rubbing works as well as tapping
    await ev(`KC_TEST_SEED='kitchen-test-rub';kcStart('fruit','easy')`); await sleep(150);
    { const c=await at('#kcStage [data-spot]'), op0=await ev(`+document.querySelector('#kcStage [data-spot]').getAttribute('opacity')`);
      const pts=[];for(let i=0;i<=24;i++)pts.push([c.x+Math.sin(i)*22,c.y+Math.cos(i*1.3)*14]); await stroke(pts); await sleep(80);
      check('🫧 rubbing a dirt spot washes it away (or fades it)', await ev(`(e=>!e||+e.getAttribute('opacity')<${op0})(document.querySelector('#kcStage [data-spot="0"]'))`)); }
    await ev(`kcBook()`); await sleep(80);

    // 🐣 Easy end to end
    const c0=await ev('P().coins');
    const E=await play('easy');
    check('🐣 Easy: Wash → Peel → Into the bowl → Decorate', JSON.stringify(E.seen)==='["wash","peel","bowl","plate"]', E.seen);
    check('…ends on the end box: ⬅ 📖 Recipes, 🍽️ Put it out, 🔁 Again', await ev(`endBoxOpen()&&document.querySelector('#modalTitle').textContent.includes('Yum')&&document.querySelector('#modalBtns .nav-back').textContent.includes('Recipes')&&[...document.querySelectorAll('#modalBtns button')].some(b=>b.textContent.includes('Put it out'))&&document.querySelector('#modalBtns .nav-go').textContent.includes('Again')`));
    check('…finishing on Easy is ⭐⭐⭐, and the 3 new stars pay 3 × 2', await ev(`P().kitchen.stars.fruit.easy===3&&document.querySelectorAll('#modalBody .kc-endst i.on').length===3`)&&await ev('P().coins')===c0+6, [c0,await ev('P().coins')]);
    check('…the dish is in the Dish Book: washed fruit, banana and the counted fruit, plus a topping', await ev(`(d=>d&&d.r==='fruit'&&d.lv==='easy'&&d.f.includes('banana')&&d.f.length>=2+3+${E.need[0].n}&&d.c.length===1)(P().kitchen.dishes.slice(-1)[0])`));
    await sleep(550); await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Put it out')).click()`); await sleep(150);
    check('🍽️ Put it out: a dish decoration (its own drawing) in the Kitchen, valid XML', await ev(`(it=>!!it&&!!it.dish&&it.dish.f.length>0&&new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+DECOR.dish.d(it)+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0)(P().room6.items.find(i=>i.type==='dish'))`)&&await ev(`KC.view==='book'`));
    check('…a dish can\'t be given as a gift yet', await ev(`!giftable(Object.assign({},P().room6.items.find(i=>i.type==='dish'),{placed:false}))`));

    // 🌟 Medium
    const c1=await ev('P().coins');
    const M=await play('medium');
    check('🌟 Medium: Wash → Peel → Chop → Into the bowl → Decorate', JSON.stringify(M.seen)==='["wash","peel","chop","bowl","plate"]', M.seen);
    check('…the bowl asked for two colors; no misses = ⭐⭐⭐, +9', M.need.length===2&&M.need.every(n=>n.col)&&await ev(`P().kitchen.stars.fruit.medium===3`)&&await ev('P().coins')===c1+9, [M.need,c1,await ev('P().coins')]);
    check('…the chopped banana pieces are in the dish', await ev(`P().kitchen.dishes.slice(-1)[0].f.filter(k=>k==='banana').length===${M.N}`));
    await sleep(550); await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(100);

    // 🧠 Hard, with two misses: an upward peel and a carrot
    const c2=await ev('P().coins');
    const H=await play('hard',{upFirst:true,veg:true,shot:true});
    check('🧠 Hard: 5 steps; peeling upward is a miss', JSON.stringify(H.seen)==='["wash","peel","chop","bowl","plate"]'&&H.upMiss===1, [H.seen,H.upMiss]);
    check('…a vegetable in the fruit salad is a silly miss (it stays out)', H.vegMiss===2&&await ev(`!P().kitchen.dishes.slice(-1)[0].f.some(k=>KC_FOOD[k].kind==='veg')`), H.vegMiss);
    check('…2 misses on Hard = ⭐⭐, paying 2 × 4', await ev(`P().kitchen.stars.fruit.hard===2`)&&await ev('P().coins')===c2+8, [c2,await ev('P().coins')]);
    check('…the rim pattern is finished in the dish', await ev(`(d=>d.rim.length===KC_RIM_N&&d.rim.every(Boolean))(P().kitchen.dishes.slice(-1)[0])`));
    await sleep(550); await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(100);
    check('every station prompt has a spoken line: no emoji, 20 words at most', lines.every(l=>l[1]), lines.filter(l=>!l[1]));

    // a replay with no new star pays +2 from the 🍳 allowance
    const c3=await ev('P().coins'); await play('easy'); await sleep(300);
    check('a replay with no new stars pays +2 (the 🍳 Kitchen allowance, 20 a day)', await ev('P().coins')===c3+2&&await ev(`P().kitchen.pay.n===2&&GAME_PAY.kitchen.cap===20`), [c3,await ev('P().coins')]);
    await sleep(550); await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(100);
    await ev(`kcDishes()`); await sleep(100);
    check('🍽️ My Dishes shows every dish made, newest first, ⬅ 📖 Recipes', await ev(`document.querySelectorAll('#kcDishes .kc-dish').length===P().kitchen.dishes.length&&P().kitchen.dishes.length===4&&document.querySelector('#kcBack').textContent.includes('Recipes')`)&&await lineOk());
    await ev(`androidBack()`); await sleep(80);
    check('…Back goes to the book, and the book\'s stamps show the levels played', await ev(`KC.view==='book'&&document.querySelectorAll('#kcBook [data-rcp="fruit"] .kc-stamps i.on').length===3`));
    await ev(`kcBackKey()`); await sleep(100);
    check('…and Back from the book is the Kitchen', await ev(`cur==='room'&&roomNo===6`));

    // 🫧 the sink
    await ev(`handleHot('sink')`); await sleep(200);
    check('🫧 the sink: a washing toy with no steps, ⬅ Kitchen, its own line', await ev(`cur==='kitchen'&&KC.view==='sink'&&!document.querySelector('#kcSteps i')&&!!document.querySelector('#kcStage [data-spot]')&&document.querySelector('#kcBack').textContent.includes('Kitchen')`)&&await lineOk());
    const cs=await ev('P().coins');
    for(let n=0;n<40&&await at('#kcStage [data-spot]');n++){const c=await at('#kcStage [data-spot]');for(let k=0;k<3;k++){await tap(c.x,c.y);await sleep(25);}await sleep(40);}
    if(await at('#kcTurn')){await tapSel('#kcTurn');await sleep(450);for(let n=0;n<20&&await at('#kcStage [data-spot]');n++){const c=await at('#kcStage [data-spot]');for(let k=0;k<3;k++){await tap(c.x,c.y);await sleep(25);}await sleep(40);}}
    await sleep(1500);
    check('…once clean, the next thing to wash comes; the sink pays nothing', await ev(`!!document.querySelector('#kcStage [data-spot]')`)&&await ev('P().coins')===cs);
    await ev(`androidBack()`); await sleep(100);
    check('…Back goes to the Kitchen', await ev(`cur==='room'&&roomNo===6`));

    // 🧸 Little mode + Easy mode
    await ev(`setBand(P(),'little');P().little.lock=true;LOCK.open='';save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    check('🧸 Little mode lets the Kitchen in: recipe book, sink, 🛎️ orders (v1.95), 🧊 fridge and 🎨 stove (v1.96)', await ev(`roomNo===6&&LOCK_ROOMS.includes(6)&&LOCK_SCREENS.includes('kitchen')&&['recipes','sink','order','fridge','messy'].every(h=>LOCK_HOTS.includes(h))`));
    await ev(`P().kitchen.level='hard';handleHot('recipes')`); await sleep(200);
    check('…the book opens on Easy and shows only the 🐣 tab', await ev(`cur==='kitchen'&&P().kitchen.level==='easy'&&[...document.querySelectorAll('#kcTabs [data-lvl]')].filter(b=>getComputedStyle(b).display!=='none').length===1`));
    await shot('KC1-book-little');
    await ev(`setBand(P(),'normal');P().little.lock=false;LOCK.open='';save();applyEasy();kcBook()`); await sleep(100);
    check('🔥 Challenge starts a new room\'s Kitchen on Medium (bandFresh)', await ev(`(q=>{q.kitchen.stars={};q.kitchen.level='easy';bandFresh(q);return q.kitchen.level==='medium';})(JSON.parse(JSON.stringify(P())))`));

    // saves: old saves and backups get the Kitchen, and keep it
    check('an old save (version 38) gets room6 + kitchen; normalize keeps good data and drops bad', await ev(`(()=>{const d={version:38,profiles:[{name:'Old',room5:{wall:'',floor:'',items:[]}}],settings:{}};fixDB(d);const p=d.profiles[0];normalize(p);
      const q=JSON.parse(JSON.stringify(P()));q.kitchen.stars.fruit.easy=9;q.kitchen.dishes.push({bad:1});q.kitchen.level='zzz';normalize(q);
      return p.room6&&Array.isArray(p.room6.items)&&p.kitchen.level==='easy'&&Array.isArray(p.kitchen.dishes)&&q.kitchen.stars.fruit.easy===3&&q.kitchen.dishes.every(x=>x.id)&&q.kitchen.level==='easy';})()`));
    check('the Kitchen\'s 🌙, layouts and I Spy keys are kept for room 6', await ev(`(q=>{q.night={'6':true};q.spy.rooms=[6];normalize(q);return q.night['6']===true&&q.spy.rooms.includes(6)&&Array.isArray(q.presets[6]);})(JSON.parse(JSON.stringify(P())))`));
    check('stickers: Little Chef (a recipe made) and Star Chef (3 stars on every level)', await ev(`(a=>stkDone(P(),a)&&!stkDone(P(),STICKERS.find(s=>s.id==='chefStars')))(STICKERS.find(s=>s.id==='chef1'))`));
    check('v1.91 is in the Gift Story', await ev(`GIFT_TIMELINE.some(t=>t.v==='1.91')`));
    await ev(`show('kitchen');kcBook()`); await sleep(100); await shot('KC2-book');
    await ev(`KC_TEST_SEED='kitchen-shot';kcStart('fruit','medium')`); await sleep(200); await shot('KC3-wash');
    await ev(`KC.run.i=0;kcNext()`); await sleep(150); await shot('KC4-peel');
    await ev(`kcNext()`); await sleep(150); await shot('KC5-chop');
    await ev(`kcNext()`); await sleep(150); await shot('KC6-bowl');
    await ev(`kcNext()`); await sleep(150); await shot('KC7-plate');
    await ev(`kcBook();show('room')`);
    // 📱 an upright phone: the book and a station fit, and every button is 48 px or more
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    await ev(`show('kitchen');kcBook()`); await sleep(150); await shot('KC10-phone-book');
    await ev(`KC_TEST_SEED='kitchen-phone';kcStart('fruit','hard');kcNext();kcNext();kcNext();kcNext()`); await sleep(200); await shot('KC11-phone-plate');
    check('📱 390 px phone: the Decorate buttons are 48 px or more and stay on screen', await ev(`[...document.querySelectorAll('#kcTools button,#kcHint,#kcBack')].every(b=>{const r=b.getBoundingClientRect();return r.height>=48&&r.width>=48&&r.right<=391&&r.bottom<=845;})`));
    check('…the picture keeps a usable size (at least 300 px tall)', await ev(`document.querySelector('#kcStage').getBoundingClientRect().height>=300`), await ev(`document.querySelector('#kcStage').getBoundingClientRect().height`));
    await ev(`kcBook();show('room')`);
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    await ev(`closeModal();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }


  console.log('Kitchen challenge makers (v1.92)');
  {
    await ev(`closeModal();show('room')`);
    check('17 challenge makers (+ pot, icecream and candles since v1.94), each with a name, its levels, make() and ok()', await ev(`(()=>{const ids=Object.keys(KC_MAKERS);return ids.length===17&&ids.join(' ')==='count order pattern grow tops scoop parts scale words sequence time sort spell money pot icecream candles'
      &&ids.every(id=>{const M=KC_MAKERS[id];return M.name&&M.lvls.length&&M.lvls.every(l=>['easy','medium','hard'].includes(l))&&typeof M.make==='function'&&typeof M.ok==='function';});})()`));
    // every maker at every level, 300 seeds each: a puzzle that passes its rules, the same puzzle for the same seed, clean lines,
    // the answer among the choices, no "undefined" or "NaN" anywhere, and plenty of different puzzles
    const sweep=await ev(`(()=>{const bad=[],kinds={};
      const lineOk=(t,max)=>{const c=spkClean(t);return !!c&&!/\\p{Extended_Pictographic}/u.test(c)&&c.split(' ').length<=max;};
      for(const id of Object.keys(KC_MAKERS)) for(const L of KC_MAKERS[id].lvls){const seen=new Set();
        for(let i=0;i<300;i++){const seed='kc-'+id+'-'+L+'-'+i, pz=kcMake(id,L,brRand(seed));
          if(!pz){bad.push([id,L,i,'none']);continue;}
          const js=JSON.stringify(pz); seen.add(js);
          if(js!==JSON.stringify(kcMake(id,L,brRand(seed)))) bad.push([id,L,i,'not the same for one seed']);
          if(!KC_MAKERS[id].ok(pz,L)) bad.push([id,L,i,'ok']);
          if(pz.k!==id||pz.lvl!==L) bad.push([id,L,i,'k/lvl']);
          if(/undefined|NaN|\\[object/.test(js)) bad.push([id,L,i,'undefined: '+js.slice(0,120)]);
          if(!lineOk(pz.say,30)||!lineOk(pz.hint,20)) bad.push([id,L,i,'lines: '+pz.say+' / '+pz.hint]);
          if(pz.choices&&(!pz.choices.includes(pz.answer)||new Set(pz.choices).size!==pz.choices.length)) bad.push([id,L,i,'choices']);
        }
        kinds[id+':'+L]=seen.size;}
      return {bad:bad.slice(0,8),n:bad.length,kinds};})()`);
    check('every maker at every level: 300 seeds make good puzzles (rules, same seed = same puzzle, clean spoken lines, answer in the choices)', sweep.n===0, sweep.bad);
    const few=Object.entries(sweep.kinds).filter(([k,n])=>n<(k==='parts:easy'||k==='candles:hard'?3:/^(time:easy|spell:easy|words:easy|tops:easy|money:easy|parts:medium|candles:easy|candles:medium|icecream:easy)$/.test(k)?6:20));
    check('…and they really vary (dozens of different puzzles for most)', few.length===0, [few,sweep.kinds]);
    // the answers really are right (worked out again here, a different way)
    check('🥄 cups read right: 1 cup, ½ cup, 1½ cups, 2¾ cups; said as words', await ev(`kcCups(4)==='1 cup'&&kcCups(2)==='½ cup'&&kcCups(6)==='1½ cups'&&kcCups(11)==='2¾ cups'&&kcCups(8)==='2 cups'
      &&kcCupsSay(3)==='three quarters of a cup'&&kcCupsSay(6)==='1 and a half cups'&&kcCupsSay(8)==='2 cups'&&kcCupsSay(4)==='1 cup'`));
    const answers=await ev(`(()=>{const bad=[],R=i=>brRand('kc-ans-'+i);
      for(let i=0;i<200;i++){
        for(const L of ['easy','medium','hard']){
          const sc=kcMake('scoop',L,R(i)); if(Object.entries(sc.answer).reduce((s,[k,n])=>s+k*n,0)!==sc.q||!kcScoopOk(sc,sc.answer)||kcScoopOk(sc,{[sc.scoops[0]]:Math.floor(sc.q/sc.scoops[0])+1})) bad.push(['scoop',L,i]);
          const c=kcMake('count',L,R(i)); if((L==='hard')!==c.tray.some(id=>KC_FOOD[id].kind==='veg')) bad.push(['count veg',L,i]);
          const g=kcMake('grow',L,R(i)); if(+g.answer<=g.seq[g.seq.length-1]) bad.push(['grow',L,i]);
          const sq=kcMake('sequence',L,R(i)); if(!(L==='easy'?sq.order.length===3:L==='hard'?sq.order.length===6&&sq.cards.length===7:[4,5].includes(sq.order.length))) bad.push(['sequence',L,i]);
          const so=kcMake('sort',L,R(i)); if(!so.bins.every(b=>so.items.some(it=>it.bin===b.id))) bad.push(['sort',L,i]);
          const sp=kcMake('spell',L,R(i));
          if(L==='hard'&&(sp.tiles.join('')===sp.answer||[...sp.tiles].sort().join('')!==[...sp.answer].sort().join(''))) bad.push(['unscramble',i]);
          if(L!=='easy'&&kcRude(sp.tiles.join(''))) bad.push(['rude',L,i]);
        }
        const t=kcMake('time','hard',R(i)), [h,m]=t.start.split(':').map(Number), e=(h%12)*60+m+t.minutes, hh=Math.floor(e/60)%12||12;
        if(t.answer!==hh+':'+String(e%60).padStart(2,'0')) bad.push(['time',i,t.start,t.minutes,t.answer]);
        const pa=kcMake('parts','hard',R(i)); if(+pa.answer*pa.friends!==pa.N) bad.push(['share',i]);
        const sd=kcMake('scale','medium',R(i)); if(+sd.answer!==2*sd.from) bad.push(['double',i]);
        const sh=kcMake('scale','hard',R(i)); if(sh.answer!==kcCups(sh.q/2)) bad.push(['half',i]);
        const mo=kcMake('money','medium',R(i)); if(!kcMoneyOk(mo,mo.answer)||kcMoneyOk(mo,{10:mo.price/10+1})) bad.push(['money pay',i]);
        const mh=kcMake('money','hard',R(i)); if(parseInt(mh.answer)!==100-mh.price) bad.push(['change',i]);
        const tp=kcMake('tops','hard',R(i)); if(tp.parts.some(p=>p.slices!==tp.slices/p.of)) bad.push(['pizza',i]);
        const pt=kcMake('pattern','hard',R(i)); if(!pt.rim.every((k,j)=>k===pt.rim[j%pt.size])) bad.push(['pattern',i]);
        const wh=kcMake('words','hard',R(i)); if(!KC_HOMO.some(h=>h.s.replace('___',h.o)===wh.answer)) bad.push(['silly line',i]);
      }
      return bad.slice(0,8);})()`);
    check('…every answer checks out when worked out again (scoops, clocks, sharing, halves, change, pizza, patterns, the silly line)', answers.length===0, answers);
    check('🌸 the sound-alike bank: each line has one blank, the two words differ, and a 🐣 question never says either word', await ev(`KC_HOMO.length>=16&&KC_HOMO.every(h=>h.s.split('___').length===2&&h.w!==h.o&&(!h.wp||!!h.op&&!h.q.toLowerCase().includes(h.w.toLowerCase())&&!h.q.toLowerCase().includes(h.o.toLowerCase())))`));
    check('🔢 every set of steps has 6 different steps and a silly one', await ev(`KC_SEQ.every(S=>S.steps.length===6&&new Set(S.steps.map(s=>s[1])).size===6&&!!S.silly&&!S.steps.some(s=>s[1]===S.silly[1]))`));
    check('a level a maker does not have falls back to its first (✖️ scaling has no 🐣 Easy)', await ev(`kcMake('scale','easy',brRand('x')).lvl==='medium'&&kcMake('nope','easy',brRand('x'))===null`));
    // the 🥗 Fruit Salad takes its bowl and plate puzzles from the makers
    for(const L of ['easy','medium','hard']){
      await ev(`KC_TEST_SEED='kc-maker-${L}';show('kitchen');kcStart('fruit','${L}');while(KC.run.steps[KC.run.i]!=='bowl')kcNext();`); await sleep(100);
      check(`${L}: the 🥣 bowl's puzzle is a count puzzle (its need fits the tray)`, await ev(`(()=>{const n=KC.run.st.need(),t=KC.run.st.tray();return n.length>=1&&n.every(nd=>t.filter(x=>nd.col?KC_FOOD[x.id].col===nd.col:x.id===nd.key).length>nd.n);})()`));
      await ev(`kcNext()`); await sleep(100);
      check(`${L}: the ✨ plate ${L==='medium'?'has an order card':L==='hard'?'has a pattern that repeats':'is free'}`, await ev(`(()=>{const o=KC.run.st.order(),r=KC.run.st.rim();return ${L==='medium'}?!!o&&o.length>=2&&!r:${L==='hard'}?!!r&&r.length===KC_RIM_N&&!o:!o&&!r;})()`));
    }
    await ev(`KC_TEST_SEED=null;kcBook();show('room')`);
    check('Gift Story: v1.92 Kitchen puzzles', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.92'))`));
  }

  console.log('Kitchen: 🥞 Pancake Stack (v1.93)');
  {
    await ev(`closeModal();stkPaused=true;window._pcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=async()=>ev(`(L=>!!L&&!!L.t&&L.t.split(/\\s+/).length<=20&&!/\\p{Extended_Pictographic}/u.test(L.t))(speakLine())`);
    const lines=[];
    async function crack(o){
      const ask=await ev('KC.run.st.ask()');
      if(ask){o.ask=ask;await tapSel(`#kcTools [data-ans="${ask}"]`);await sleep(150);}
      const need=await ev('KC.run.st.need()'); o.eggs=need;
      for(let k=0;k<need&&await step()==='crack';k++){
        for(let t=0;t<3;t++){await tapSvg(400,118);await sleep(120);}
        await sleep(750);
        for(let n=0;n<4&&await ev('KC.run.st&&KC.run.st.bits?KC.run.st.bits():0');n++){o.bits=(o.bits||0)+1;await tapSel('#kcStage [data-bit]');await sleep(150);}
        await sleep(150);
      }
    }
    async function scoop(lvl,o){
      const ans=await ev('KC.run.st.answer');
      if(o.emptyDone){await tapSel('#pcScoopDone');await sleep(150);o.emptyMiss=await ev('KC.run.miss');}
      for(const [s,n] of Object.entries(ans)) for(let i=0;i<n;i++){await tapSel(`#kcStage [data-sc="${s}"]`);await sleep(520);}
      o.used=await ev('KC.run.st&&KC.run.st.used?KC.run.st.used():null');
      if(lvl!=='easy') await tapSel('#pcScoopDone');
    }
    async function pour(o){
      const t=await ev('KC.run.st.t'); o.t=t;
      for(let i=0;i<t;i++){await tapSvg(300,300);await sleep(120);}
      o.lvl=await ev('KC.run.st.lvl()'); await tapSel('#pcPourDone');
    }
    async function stir(){const T=await ev('KC.run.st.turns');for(let i=0;i<T*4&&await step()==='stir';i++){await tapSvg(400,258);await sleep(60);}}
    async function flip(o){
      const [z0,z1]=await ev('KC.run.st.zone'); let flips=0;
      for(let n=0;n<600&&await step()==='flip';n++){
        const c=await ev(`(()=>{if(!KC.run||!KC.run.st||!KC.run.st.zone)return null;const z=KC.run.st.zone;return ((KC.run&&KC.run.st&&KC.run.st.cakes)?KC.run.st.cakes():[]).find(c=>c.on&&c.v>=z[0]+0.03&&c.v<=Math.min(z[1],1.1)-0.03)||null;})()`);
        if(c){await tapSvg(c.x,c.y-4);flips++;await sleep(120);} else await sleep(50);
      }
      o.flips=flips;
    }
    async function tops(lvl,o){
      const pz=await ev('KC.run.st.pz'), spots=await ev('PC_SPOTS'); o.tops=pz;
      let want;
      if(lvl==='easy') want=spots.slice(0,pz.n);
      else {const c0=Math.floor((5-pz.cols)/2);want=spots.filter(s=>s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols);}
      for(const s of want){await tapSvg(s.x,s.y);await sleep(70);}
      if(lvl!=='easy') await tapSel('#pcTopsDone');
    }
    async function play(lvl,o){
      o=o||{};
      await ev(`KC_TEST_SEED='pancake-test-${lvl}';show('kitchen');kcStart('pancakes','${lvl}')`); await sleep(250);
      const seen=[];
      for(let n=0;n<12;n++){
        const s=await step(); if(!s) break; seen.push(s);
        lines.push([lvl+':'+s,await lineOk(),await ev('speakLine()&&speakLine().t')]);
        if(o.shot) await shot(`PC-${lvl}-${seen.length}-${s}`);
        if(s==='crack') await crack(o); else if(s==='scoop') await scoop(lvl,o); else if(s==='pour') await pour(o);
        else if(s==='stir') await stir(); else if(s==='flip') await flip(o); else if(s==='tops') await tops(lvl,o);
        await sleep(1050);
        if(await step()===s){o.stuck=s;break;}
      }
      o.seen=seen; return o;
    }

    check('🥞 Pancake Stack is built: Easy 4 / Medium 5 / Hard 6 steps, every station there', await ev(`(r=>!r.soon&&r.steps.easy.join()==='crack,scoop,flip,tops'&&r.steps.medium.join()==='crack,scoop,stir,flip,tops'&&r.steps.hard.join()==='crack,scoop,pour,stir,flip,tops'&&[].concat(r.steps.easy,r.steps.medium,r.steps.hard).every(k=>KC_STATIONS[k]&&KC_ICON[k])&&r.facts.length>=4)(kcRecipe('pancakes'))`));
    await ev(`show('kitchen');kcBook()`); await sleep(150);
    check('…the book: page 2 is open, drawn as a stack', await ev(`document.querySelectorAll('#kcBook .kc-rcp.soon').length===KC_RECIPES.filter(r=>r.soon).length&&!document.querySelector('#kcBook [data-rcp="pancakes"]').classList.contains('soon')&&!!document.querySelector('#kcBook [data-rcp="pancakes"] svg ellipse')`));
    check('the 🫐 makers take a recipe\'s own things: flour, eggs (up to 2), toppings in equal rows on 🧠 Hard', await ev(`(()=>{for(let i=0;i<300;i++){const R=()=>brRand('pc-opt-'+i);
      const s=kcMake('scoop',['easy','medium','hard'][i%3],R(),{ing:'flour'}), e=kcMake('scale','medium',R(),{thing:['egg','eggs'],max:2}), t=kcMake('tops','hard',R(),{rows:1});
      if(!s||s.ing!=='flour'||!KC_MAKERS.scoop.ok(s)) return 'scoop '+i;
      if(!e||e.from>2||+e.answer!==2*e.from||!/egg/.test(e.say)||!KC_MAKERS.scale.ok(e)) return 'eggs '+i;
      if(!t||t.kind!=='rows'||t.n!==t.rows*t.cols||t.cols>5||t.rows>3||!KC_MAKERS.tops.ok(t,'hard')||/\\d+ rows of \\d+/.test(t.say)) return 'rows '+i;}
      return 'ok';})()`)==='ok');
    check('🥄 🐣 the biggest Easy scoop (5 cups) fits in the bowl', await ev(`(()=>{for(let i=0;i<400;i++){const s=kcMake('scoop','easy',brRand('big-'+i),{ing:'flour'});if(s.q>16)return s.q;}return 0;})()`)>16);
    check('…and without them they are just as before (the same puzzle from the same seed)', await ev(`JSON.stringify(kcMake('scoop','hard',brRand('same')))===JSON.stringify(kcMake('scoop','hard',brRand('same'),undefined))&&kcMake('tops','hard',brRand('same')).kind==='frac'`));
    check('🍳 🐣 Easy can never burn; 🌟 and 🧠 have a narrower ⭐ zone and cook faster', await ev(`PC_FLIP.easy.cap<PC_BURN&&PC_FLIP.medium.z1-PC_FLIP.medium.z0>PC_FLIP.hard.z1-PC_FLIP.hard.z0&&PC_FLIP.hard.rate>PC_FLIP.medium.rate`));

    // 🐣 Easy end to end
    const c0=await ev('P().coins');
    const E=await play('easy',{shot:true});
    check('🐣 Easy: Crack → Scoop → Flip → Toppings', JSON.stringify(E.seen)==='["crack","scoop","flip","tops"]'&&!E.stuck, [E.seen,E.stuck]);
    check('…one egg; the 1-cup scoop stops when it is right; one pancake flipped twice', E.eggs===1&&E.flips===2, [E.eggs,E.flips]);
    check('…⭐⭐⭐ and 3 × 2 coins; the dish is a stack with its toppings', await ev(`P().kitchen.stars.pancakes.easy===3`)&&await ev('P().coins')===c0+6
      &&await ev(`(d=>d.r==='pancakes'&&d.f.length===1&&d.f[0]==='pancake'&&d.c.length===${E.tops.n}&&d.c.every(t=>t.k===${JSON.stringify(E.tops.k)}))(P().kitchen.dishes.slice(-1)[0])`), [c0,await ev('P().coins')]);
    await shot('PC-easy-end');
    check('…the pancake dish draws as valid XML (Dish Book, end box and the room decoration)', await ev(`(d=>['<svg xmlns="http://www.w3.org/2000/svg">'+kcDishG(d)+'</svg>','<svg xmlns="http://www.w3.org/2000/svg">'+DECOR.dish.d({dish:d})+'</svg>','<svg xmlns="http://www.w3.org/2000/svg">'+kcDishG(kcRecipe('pancakes').sample)+'</svg>'].every(x=>new DOMParser().parseFromString(x,'image/svg+xml').getElementsByTagName('parsererror').length===0)&&kcDishG(d)!==kcDishG(null))(P().kitchen.dishes.slice(-1)[0])`));
    await sleep(550); await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>b.textContent.includes('Put it out')).click()`); await sleep(150);
    check('🍽️ Put it out: the stack is a decoration in the Kitchen', await ev(`P().room6.items.some(i=>i.type==='dish'&&i.dish.r==='pancakes')`));

    // 🌟 Medium
    const c1=await ev('P().coins');
    const M=await play('medium');
    check('🌟 Medium: Crack → Scoop → Stir → Flip → Toppings', JSON.stringify(M.seen)==='["crack","scoop","stir","flip","tops"]'&&!M.stuck, [M.seen,M.stuck]);
    check('…2 eggs, ½-cup scoops that add up, 2 pancakes (4 flips), rows of toppings', M.eggs===2&&M.flips===4&&!!M.used&&Object.keys(M.used).join()==='2'&&M.tops.kind==='rows', [M.eggs,M.flips,M.used,M.tops]);
    check('…no misses = ⭐⭐⭐, +9', await ev(`P().kitchen.stars.pancakes.medium===3&&KC.run.miss===0`)&&await ev('P().coins')===c1+9, [c1,await ev('P().coins'),await ev('KC.run.miss')]);
    check('…the dish has 2 pancakes and the rows of toppings', await ev(`(d=>d.f.length===2&&d.c.length===${M.tops.n})(P().kitchen.dishes.slice(-1)[0])`));
    await sleep(550); await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(100);

    // 🧠 Hard, with one miss (✔ on an empty bowl)
    const c2=await ev('P().coins');
    const H=await play('hard',{emptyDone:true,shot:true});
    check('🧠 Hard: Crack → Scoop → Pour → Stir → Flip → Toppings', JSON.stringify(H.seen)==='["crack","scoop","pour","stir","flip","tops"]'&&!H.stuck, [H.seen,H.stuck]);
    check('…a double batch first: the eggs cracked = the answer', !!H.ask&&H.eggs===+H.ask&&H.eggs%2===0, [H.ask,H.eggs]);
    check('…½ + ¼ scoops; ✔ on an empty bowl is a miss', H.emptyMiss===1&&Object.keys(H.used).sort().join()==='1,2', [H.emptyMiss,H.used]);
    check('…the milk: a tap pours ¼ cup, and the cup has no target line on Hard', H.lvl===H.t, [H.t,H.lvl]);
    check('…3 pancakes at once (6 flips), toppings in equal rows', H.flips===6&&H.tops.kind==='rows', [H.flips,H.tops]);
    check('…1 miss on Hard = ⭐⭐, paying 2 × 4', await ev(`P().kitchen.stars.pancakes.hard===2`)&&await ev('P().coins')===c2+8, [c2,await ev('P().coins')]);
    await sleep(550); await ev(`document.querySelector('#modalBtns .nav-back').click()`); await sleep(100);
    check('every pancake prompt has a spoken line: no emoji, 20 words at most', lines.every(l=>l[1]), lines.filter(l=>!l[1]));

    // 🍳 too late = extra crispy (a miss on 🌟), and it still lands on the plate
    await ev(`KC_TEST_SEED='pancake-crispy';kcStart('pancakes','medium');while(KC.run.steps[KC.run.i]!=='flip')kcNext();`); await sleep(6800);
    check('🍳 waiting too long: "Extra crispy!" flips it by itself and counts a miss', await ev(`KC.run.miss===1&&KC.run.st.cakes()[0].side===2`), await ev(`[KC.run.miss,JSON.stringify(KC.run.st.cakes())]`));
    // ⏸️ the pause box stops the heat
    await ev(`kcStart('pancakes','easy');while(KC.run.steps[KC.run.i]!=='flip')kcNext();`); await sleep(900);
    await ev(`kcBackKey()`); await sleep(200);
    const v0=await ev(`KC.run.st.cakes()[0].v`); await sleep(800);
    check('⏸️ Back mid-recipe asks first, and the pancake does not cook meanwhile', await ev(`navLeaveOpen()`)&&await ev(`KC.run.st.cakes()[0].v`)===v0, [v0,await ev(`KC.run.st.cakes()[0].v`)]);
    await sleep(300); await ev(`document.querySelector('#modalBtns .nl-leave').click()`); await sleep(150);
    check('…⬅ goes to the book', await ev(`KC.view==='book'&&!KC.run`));
    // 🌀 circles work as well as taps
    await ev(`KC_TEST_SEED='pancake-stir';kcStart('pancakes','medium');while(KC.run.steps[KC.run.i]!=='stir')kcNext();`); await sleep(200);
    { const pts=[];for(let i=0;i<=40;i++){const a=i/40*2*Math.PI;pts.push(await svgAt(400+120*Math.cos(a),258+28*Math.sin(a)));}
      await stroke(pts.map(p=>[p.x,p.y])); await sleep(100);
      check('🌀 one circle in the bowl is one turn of the stir', await ev(`(f=>f>0.25&&f<0.45)(KC.run.st.frac())`), await ev(`KC.run.st.frac()`)); }
    // 🥛 holding pours more than a tap
    await ev(`KC_TEST_SEED='pancake-pour';kcStart('pancakes','hard');while(KC.run.steps[KC.run.i]!=='pour')kcNext();`); await sleep(200);
    { const p=await svgAt(300,300); await mouse('mousePressed',p.x,p.y); await sleep(1500); await mouse('mouseReleased',p.x,p.y); await sleep(100);
      check('🥛 press and hold pours (about 1 cup in 1.5 s)', await ev(`(l=>l>0.6&&l<2)(KC.run.st.lvl())`), await ev(`KC.run.st.lvl()`)); }
    await shot('PC-pour-hold');
    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    await ev(`kcBook();KC_TEST_SEED='pancake-phone';kcStart('pancakes','hard');kcNext();`); await sleep(200); await shot('PC-phone-scoop');
    check('📱 390 px phone: the scoop step\'s buttons are 48 px or more and on screen', await ev(`[...document.querySelectorAll('#kcTools button,#kcHint,#kcBack')].every(b=>{const r=b.getBoundingClientRect();return r.height>=48&&r.width>=48&&r.right<=391&&r.bottom<=845;})`));
    await ev(`kcNext();kcNext();kcNext();`); await sleep(300); await shot('PC-phone-flip');
    check('…the three pans fit across the screen', await ev(`(s=>{const b=s.getBoundingClientRect();return b.width<=391&&b.height>=250;})(document.querySelector('#kcStage svg'))`));
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    await ev(`kcBook();show('room')`);
    check('Gift Story: v1.93 Pancake Stack', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.93'))`));
    await ev(`closeModal();{const o=JSON.parse(window._pcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: the other six recipes (v1.94)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const strokeSvg=async pts=>{const q=[];for(const [x,y] of pts){const p=await svgAt(x,y);q.push([p.x,p.y]);}await stroke(q);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=async()=>ev(`(L=>!!L&&!!L.t&&L.t.split(/\\s+/).length<=20&&!/\\p{Extended_Pictographic}/u.test(L.t))(speakLine())`);
    const goTo=async(rid,lvl,st,seed)=>{await ev(`closeModal();KC_TEST_SEED=${JSON.stringify(seed||'v194-'+rid+'-'+lvl)};show('kitchen');kcStart('${rid}','${lvl}');while(KC.run.steps[KC.run.i]!=='${st}')kcNext();`);await sleep(200);};
    const xmlOk=x=>`new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+(${x})+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0`;
    const lines=[], said=[];
    const SIX=['sandwich','pizza','soup','cookies','sundae','cake'];

    check('all 8 recipes are built now: no 🔜 pages, every step a station with an icon, 4+ facts and a sample dish each', await ev(`KC_RECIPES.every(r=>!r.soon&&r.say&&r.facts.length>=4&&['easy','medium','hard'].every(L=>r.steps[L].length>=3&&r.steps[L].every(k=>KC_STATIONS[k]&&KC_ICON[k])))&&${JSON.stringify(SIX)}.every(id=>(r=>!!r&&!!r.sample&&r.sample.r===id)(kcRecipe(id)))`));
    check('…harder levels never have fewer steps', await ev(`KC_RECIPES.every(r=>r.steps.easy.length<=r.steps.medium.length&&r.steps.medium.length<=r.steps.hard.length)`));
    { const noAuto=await ev(`(()=>{const ids=[...new Set(KC_RECIPES.flatMap(r=>[].concat(r.steps.easy,r.steps.medium,r.steps.hard)))];return ids.filter(k=>!/auto\\(\\)|kcQuiz/.test(KC_STATIONS[k].start.toString()));})().join()`);
      check('every station but 🍳 flip can play itself (auto) for the play-throughs', noAuto==='flip', noAuto); }
    await ev(`show('kitchen');kcBook()`); await sleep(150);
    check('📖 the book draws every recipe\'s own sample dish, all valid XML', await ev(`document.querySelectorAll('#kcBook .kc-rcp.soon').length===0&&KC_RECIPES.every(r=>${xmlOk('kcDishG(r.sample||null)')})&&${JSON.stringify(SIX)}.every(id=>kcDishG(kcRecipe(id).sample)!==kcDishG(null)||id==='sundae')`));
    await shot('KC6-book');

    // every recipe at every level, each station played by its auto() (the same code a tap runs)
    const runs={};
    for(const rid of SIX) for(const lvl of ['easy','medium','hard']){
      const c0=await ev('P().coins');
      await ev(`KC_TEST_SEED='v194-${rid}-${lvl}';show('kitchen');kcStart('${rid}','${lvl}')`); await sleep(250);
      const o={seen:[]};
      for(let n=0;n<10;n++){
        const s=await step(); if(!s) break; o.seen.push(s);
        lines.push([rid+':'+lvl+':'+s,await lineOk(),await ev('speakLine()&&speakLine().t')]);
        said.push([rid,s,await ev(`document.querySelector('#kcSay').textContent+' | '+(speakLine()&&speakLine().t)`)]);
        if(lvl==='hard') await shot(`KC6-${rid}-${o.seen.length}-${s}`);
        const i0=await ev('KC.run.i');
        await ev(`KC.run.st.auto()`);
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
        if(await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)){o.stuck=s;break;}
      }
      await sleep(300);
      o.miss=await ev('KC.run?KC.run.miss:-1'); o.stars=await ev(`(P().kitchen.stars['${rid}']||{})['${lvl}']||0`);
      o.coins=await ev('P().coins')-c0; o.dish=await ev(`(d=>d&&d.r==='${rid}'&&d.lv==='${lvl}'?d:null)(P().kitchen.dishes.slice(-1)[0])`);
      o.end=await ev(`endBoxOpen()`);
      o.xml=!!o.dish&&await ev(`(d=>${xmlOk('kcDishG(d)')}&&${xmlOk('DECOR.dish.d({dish:d})')})(P().kitchen.dishes.slice(-1)[0])`);
      runs[rid+':'+lvl]=o;
      if(lvl==='medium') await shot(`KC6-${rid}-end`);
      await sleep(400); await ev(`(b=>b&&b.click())(document.querySelector('#modalBtns .nav-back'))`); await sleep(120);
    }
    for(const rid of SIX){
      const want=await ev(`kcRecipe('${rid}').steps`);
      const all=['easy','medium','hard'].map(L=>runs[rid+':'+L]);
      check(`${rid}: Easy, Medium and Hard play right through (${['easy','medium','hard'].map(L=>want[L].length).join(' / ')} steps), ⭐⭐⭐ with no misses, +6 / +9 / +12`,
        all.every((o,j)=>JSON.stringify(o.seen)===JSON.stringify(want[['easy','medium','hard'][j]])&&!o.stuck&&o.miss===0&&o.stars===3&&o.end&&o.coins===[6,9,12][j]),
        all.map(o=>[o.seen.join(),o.stuck,o.miss,o.stars,o.coins]));
      check(`…its 3 dishes are saved and draw as valid XML`, all.every(o=>!!o.dish&&o.xml), all.map(o=>!!o.dish&&o.xml));
    }
    // what the dishes hold: what she really made
    const D=k=>(runs[k]&&runs[k].dish)||{f:[],c:[]};
    check('🥪 the sandwich: its fillings, cut in half / 4 squares / 4 triangles', await ev(`${JSON.stringify(['easy','medium','hard'].map(L=>D('sandwich:'+L).f))}.every((f,j)=>f.includes(['cut2','cut4','cutX'][j])&&f.some(k=>KC_FILLINGS.includes(k)))`), ['easy','medium','hard'].map(L=>D('sandwich:'+L).f));
    check('🍕 the pizza: toppings on it, and cut into slices on 🌟 and 🧠 (🧠: 8 slices)', ['easy','medium','hard'].every(L=>D('pizza:'+L).c.length>0)&&D('pizza:medium').f.some(k=>/^cut[34]$/.test(k))&&D('pizza:hard').f.includes('cut8'), ['easy','medium','hard'].map(L=>[D('pizza:'+L).f,D('pizza:'+L).c.length]));
    check('🍲 the soup: only vegetables in it', await ev(`${JSON.stringify(['easy','medium','hard'].map(L=>D('soup:'+L).f))}.every(f=>f.length>0&&f.every(k=>KC_FOOD[k]&&KC_FOOD[k].kind==='veg'))`));
    check('🍪 the cookies: the shapes she cut', await ev(`${JSON.stringify(['easy','medium','hard'].map(L=>D('cookies:'+L).f))}.every(f=>f.length>0&&f.every(k=>KC_COOKIES[k]))`));
    check('🍨 the sundae: the scoops she put in, with toppings', await ev(`${JSON.stringify(['easy','medium','hard'].map(L=>D('sundae:'+L)))}.every(d=>d.f.length>=2&&d.f.every(k=>KC_FOOD[k]&&KC_FOOD[k].kind==='ice')&&d.c.length>0)`));
    check('🎂 the cake: candles on top (layers she stacked on 🌟 and 🧠)', await ev(`${JSON.stringify(['easy','medium','hard'].map(L=>D('cake:'+L).f))}.every((f,j)=>f.includes('candle')&&(j===0||f.filter(k=>KC_CAKES[k]).length>=2))`));
    check('every prompt in the six recipes has a spoken line: no emoji, 20 words at most', lines.every(l=>l[1]), lines.filter(l=>!l[1]));
    // each station talks about the recipe it is in (the soup's timer never says how long cookies bake)
    const OWN={sandwich:/^sandwich(es)?$/,pizza:/^pizzas?$/,soup:/^soups?$/,cookies:/^cookies?$/,sundae:/^(sundaes?|smoothies?)$/,cake:/^cakes?$/};
    const wrongFood=said.filter(([rid,s,txt])=>(txt.toLowerCase().match(/pancakes?|pizzas?|soups?|salads?|cookies?|sundaes?|smoothies?|cakes?|sandwich(es)?|muffins?/g)||[]).some(w=>!OWN[rid].test(w)));
    check('…and every station names only the food of its own recipe',wrongFood.length===0, wrongFood);
    check('⏲️ the timer and 🤝 sharing puzzles name the food of the recipe, every seed', await ev(`(()=>{for(let i=0;i<200;i++){for(const [id,f] of Object.entries(KC_TIME_FOOD))for(const L of ['medium','hard']){const z=kcMake('time',L,brRand('tf'+i),{food:f});if(!z.say.toLowerCase().includes(f[0].replace('the ','')))return id+L+i;}
      if(!/cookies/.test(kcMake('parts','hard',brRand('sh'+i),{share:['cookie','cookies']}).say))return 'share'+i;
      const w=kcMake('words','hard',brRand('w'+i),{w:'thyme',not:KC_DISH_WORDS});if(w.card.filter(l=>KC_DISH_WORDS.test(l)).length!==1)return 'words'+i;}return 'ok';})()`)==='ok');

    // the new gestures with real touches
    await goTo('sandwich','easy','spread');
    { const pts=[];for(let y=120;y<=380;y+=40){pts.push([240,y],[560,y+20]);} await strokeSvg(pts); await sleep(100);
      check('🖌️ rubbing the bread spreads the jam (a quarter covered in one rub)', await ev(`!!KC.run.st.cov&&KC.run.st.cov()>0.25`), await ev(`KC.run.st.cov&&KC.run.st.cov()`)); }
    await goTo('sandwich','easy','slice');
    { await strokeSvg([[400,90],[400,250],[400,410]]); await sleep(1100);
      check('🔪 one swipe down the middle cuts the sandwich in half', await ev(`KC.run.dish.f.includes('cut2')&&KC.run.steps[KC.run.i]!=='slice'`)); }
    await goTo('sandwich','hard','slice');
    { await strokeSvg([[260,250],[400,250],[540,250]]); await sleep(150);
      check('🔪 🧠 a straight cut when it asks for triangles is a miss', await ev(`KC.run.miss===1`)); }
    await goTo('pizza','easy','roll');
    { const pts=[];for(let i=0;i<6;i++)pts.push([200,250],[600,250]); await strokeSvg(pts); await sleep(100);
      check('📏 rolling back and forth flattens the dough', await ev(`(p=>p>0.3)(KC.run.st.p())`), await ev(`KC.run.st.p()`)); }
    await goTo('pizza','easy','oven');
    { const m=await ev('KC.run.st.pz.minutes'); await tapSel(`#kcStage [data-num="${m}"]`); await sleep(200);
      check('⏲️ 🐣 tapping the right number on the dial starts the oven', await ev(`!!document.querySelector('#kcStage .kc-glow')`)); await shot('KC6-oven'); }
    await goTo('pizza','medium','oven');
    { const m=await ev('KC.run.st.pz.minutes');
      let left=m; for(const n of [10,5,1]) while(left>=n){await tapSel(`#kcTools [data-add="${n}"]`);left-=n;await sleep(40);}
      await tapSel('#kcStartT'); await sleep(200);
      check('⏲️ 🌟 the digital timer: +10 +5 +1 up to the minutes, then ▶', await ev(`!!document.querySelector('#kcStage .kc-glow')&&KC.run.miss===0`)); }
    await goTo('pizza','hard','tops');
    { const pz=await ev('KC.run.st.pz');
      check('🍕 🧠 the pizza toppings: a half and a quarter of the slices', pz.kind==='frac'&&pz.parts.length===2&&pz.parts.every(n=>n===pz.slices/2||n===pz.slices/4), pz);
      await tapSel('#kcFracDone'); await sleep(100);
      check('…✔ with no toppings is a miss', await ev('KC.run.miss')===1); }
    await goTo('soup','hard','pot');
    { const need=await ev('KC.run.st.need()'), fr=await ev("KC.run.st.tray().find(t=>KC_FOOD[t.id].kind==='fruit')");
      await shot('KC6-pot');
      check('🍲 🧠 the recipe card is words only, and asks for vegetables (with fruit on the tray)', await ev(`!document.querySelector('#kcTools .kc-pc svg')&&${JSON.stringify(need)}.every(n=>KC_FOOD[n.key].kind==='veg')`)&&!!fr);
      await tapSel(`#kcStage [data-ti="${fr.i}"]`); await sleep(120);
      check('…fruit in the soup is a miss', await ev('KC.run.miss')===1); }
    await goTo('soup','easy','pot');
    { const need=await ev('KC.run.st.need()'), tr=await ev('KC.run.st.tray()');
      for(const t of tr.filter(t=>t.id===need[0].key).slice(0,need[0].n)){await tapSel(`#kcStage [data-ti="${t.i}"]`);await sleep(120);}
      await sleep(1000);
      check('🍲 🐣 tapping the vegetables on the card puts them in the pot', await ev(`KC.run.steps[KC.run.i]!=='pot'&&KC.run.dish.f.filter(k=>k===${JSON.stringify(need[0].key)}).length===${need[0].n}`), [need, await ev('KC.run.dish.f')]); }
    await goTo('sundae','easy','blend');
    { const p=await svgAt(400,200); await mouse('mousePressed',p.x,p.y); await sleep(1200); await mouse('mouseReleased',p.x,p.y); await sleep(100);
      check('🥤 press and hold blends (about half in 1.2 s on 🐣)', await ev(`(f=>f>0.3&&f<0.8)(KC.run.st.p())`), await ev(`KC.run.st.p()`)); }
    await goTo('sundae','easy','sort');
    { const wrong=await ev(`[...document.querySelectorAll('#kcTools [data-bin]')].map(x=>x.dataset.bin)`);
      check('🗂️ sorting shows one food at a time and a button per group', wrong.length===2&&await ev(`!!document.querySelector('#kcStage .kc-pop')`)); }
    await goTo('sundae','easy','icecream');
    { const need=await ev('KC.run.st.need()'); await tapSel(`#kcStage [data-tub="${need[0].key}"]`); await sleep(120);
      check('🍨 tapping a tub puts a scoop in the bowl', await ev(`document.querySelectorAll('#kcStage [data-bi]').length===1`));
      const other=await ev(`KC_ICE.find(k=>k!==${JSON.stringify(need[0].key)})`); await tapSel(`#kcStage [data-tub="${other}"]`); await sleep(120);
      check('…the wrong flavor is a miss', await ev('KC.run.miss')===1); }
    await goTo('cookies','easy','cutters');
    { const n=await ev('KC.run.st.n'); for(let i=0;i<n;i++){await tapSvg(160+i*80,150);await sleep(80);} await sleep(1000);
      check('⭐ tapping the dough cuts the cookies (and moves on when there are enough)', await ev(`KC.run.steps[KC.run.i]!=='cutters'&&KC.run.dish.f.filter(k=>KC_COOKIES[k]).length===${Math.min(7,n)}`)); }
    await goTo('cookies','medium','tray');
    { const pz=await ev('KC.run.st.pz'); const spots=await ev('PC_SPOTS'), c0=Math.floor((5-pz.cols)/2);
      for(const s of spots.filter(s=>s.rw<pz.rows&&s.c>=c0&&s.c<c0+pz.cols)){await tapSvg(s.x,s.y+10);await sleep(60);}
      await tapSel('#kcTrayDone'); await sleep(1000);
      check('🍪 the tray: the cookies in rows of the same size, then ✔', await ev(`KC.run.steps[KC.run.i]!=='tray'&&KC.run.miss===0`)); await shot('KC6-tray'); }
    await goTo('cake','easy','candles');
    { const n=await ev('KC.run.st.n'); for(let i=0;i<n;i++){await tapSel(`#kcStage [data-cs="${i}"]`);await sleep(80);}
      await shot('KC6-candles');
      check('🕯️ the candles go on, then they light up', await ev(`document.querySelectorAll('#kcStage [data-fl]').length===${2*n}`));
      for(let i=0;i<n;i++){await tapSel(`#kcStage circle[data-fl="${i}"]`);await sleep(80);} await sleep(1000);
      check('…tapping each flame blows it out, and the cake is done', await ev(`!KC.run||KC.run.done||KC.run.steps[KC.run.i]!=='candles'`)); }
    await goTo('cake','medium','stack');
    { await shot('KC6-cake-stack'); check('🎂 stacking the cake: one button per layer', await ev(`document.querySelectorAll('#kcTools [data-lay]').length>=2`)); }
    await goTo('sandwich','medium','steps');
    {
      check('🔢 steps: the cards to put in order are buttons', await ev(`document.querySelectorAll('#kcStage [data-c]').length>=3`)); }

    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    const phone=[];
    for(const [rid,lvl,st] of [['sandwich','hard','stack'],['pizza','medium','oven'],['cookies','hard','share'],['sundae','hard','sort'],['cake','hard','candles'],['soup','hard','words']]){
      await goTo(rid,lvl,st,'v194-phone-'+rid); await shot(`KC6-phone-${rid}-${st}`);
      phone.push([rid+':'+st,await ev(`[...document.querySelectorAll('#kcTools button,#kcStage button,#kcHint,#kcBack')].every(b=>{const r=b.getBoundingClientRect();return r.height>=48&&r.width>=48&&r.right<=391&&r.left>=-1&&r.bottom<=845;})`)]);
    }
    check('📱 390 px phone: every new station\'s buttons are 48 px or more and on screen', phone.every(p=>p[1]), phone.filter(p=>!p[1]));
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    await ev(`KC_TEST_SEED=null;kcBook();show('room')`);
    check('Gift Story: v1.94 the other six recipes', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.94'))`));
    await ev(`closeModal();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: 🛎️ orders + 📅 Daily Special (v1.95)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';P().kitchen.level='easy';save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=t=>!!t&&t.split(/\s+/).length<=20&&!/\p{Extended_Pictographic}/u.test(t);
    const xmlOk=x=>`new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+(${x})+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0`;
    // plays the recipe on screen to the end: auto() for each station, real taps for 🍳 flip (it has no auto)
    const playAll=async o=>{
      for(let n=0;n<12;n++){
        const s=await step(); if(!s) break; o.seen.push(s);
        if(s==='flip'){
          for(let k=0;k<600&&await step()==='flip';k++){
            const c=await ev(`(()=>{if(!KC.run||!KC.run.st||!KC.run.st.zone)return null;const z=KC.run.st.zone;return ((KC.run&&KC.run.st&&KC.run.st.cakes)?KC.run.st.cakes():[]).find(c=>c.on&&c.v>=z[0]+0.03&&c.v<=Math.min(z[1],1.1)-0.03)||null;})()`);
            if(c){await tapSvg(c.x,c.y-4);await sleep(120);} else await sleep(50);
          }
          continue;
        }
        const i0=await ev('KC.run.i');
        await ev(`KC.run.st.auto()`);
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
        if(await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)){o.stuck=s;break;}
      }
      await sleep(300);
    };

    check('🛎️ the order window is open now (not locked) and 8 customers can come: the 6 friends, a bear and a dragon', await ev(`!LOCKED.order&&KC_CUST_IDS.length===8&&new Set(KC_CUST_IDS).size===8&&['honey','ember'].every(k=>KC_NEW_CUST[k])&&KC_CUST_IDS.every(k=>(c=>!!c&&!!c.icon&&!!c.name)(kcCust(k))&&KC_CUST_YUM[k].length>=3)`));
    check('…every customer and every wanted thing draws as valid XML', await ev(`KC_CUST_IDS.every(k=>${xmlOk('kcCust(k).d()')})&&KC_RECIPES.every(r=>['easy','medium','hard'].every(L=>KC_WANT[r.id].of(L).length>=3&&KC_WANT[r.id].of(L).every(w=>${xmlOk('KC_WANT[r.id].pic(w)')})))`));
    { const bad=await ev(`(()=>{const out=[];for(const r of KC_RECIPES)for(const L of ['easy','medium','hard'])for(const w of KC_WANT[r.id].of(L))for(const who of KC_CUST_IDS)for(const s of [false,true]){const t=kcOrderLine({rid:r.id,lvl:L,who,want:w,special:s});if(t.split(/\\s+/).length>20||/\\p{Extended_Pictographic}/u.test(t))out.push(t);}
        for(const k of KC_CUST_IDS)for(const y of KC_CUST_YUM[k].concat(['Extra crispy! My favorite! Roar!'])){const t=kcCust(k).name+' says: '+y;if(t.split(/\\s+/).length>20||/\\p{Extended_Pictographic}/u.test(t))out.push(t);}return out;})()`);
      check('…every order line and every thank-you is spoken cleanly (no emoji, 20 words at most)', bad.length===0, bad.slice(0,5)); }

    await ev(`handleHot('order')`); await sleep(250);
    const o1=await ev('KC.order');
    check('tapping the 🛎️ window opens the order: a customer, the dish, what they want, ▶ Cook it and 🔄 Someone else', await ev(`cur==='kitchen'&&KC.view==='order'&&!!document.querySelector('#kcBook .kc-window svg')&&!!document.querySelector('#kcCook')&&!!document.querySelector('#kcSkip')&&!document.querySelector('#kcBook .kc-rcp')`));
    { const t=await ev('speakLine()&&speakLine().t');
      check('…its title says Orders, Back goes to the room, and it reads the order aloud', await ev(`document.querySelector('#kcTitle').textContent.includes('Orders')&&document.querySelector('#kcBack').dataset.place==='room'`)&&lineOk(t)&&t.includes(await ev(`kcCust(KC.order.who).name`)), t); }
    await shot('KC7-order');
    await tapSel('#kcSkip'); await sleep(150);
    check('🔄 Someone else brings a different order', await ev('KC.order.seed')!==o1.seed);
    await tapSel('#kcTabs [data-lvl="medium"]'); await sleep(150);
    check('…the level tabs change the order level and stay on the order', await ev(`KC.view==='order'&&KC.order.lvl==='medium'&&P().kitchen.level==='medium'`));
    await ev(`P().kitchen.level='easy';save();kcOrderView(false)`); await sleep(100);

    // what each order asks for ends up in the dish: every recipe × level
    await ev(`P().kitchen.orders={day:'',n:0};save()`);
    const ord0=await ev('P().stats.orders||0'), CUST=await ev('KC_CUST_IDS');
    const runs=[]; let wi=0;
    for(const r of await ev('KC_RECIPES.map(r=>r.id)')) for(const lvl of ['easy','medium','hard']){
      const wants=await ev(`KC_WANT['${r}'].of('${lvl}')`), want=wants[wi%wants.length]; wi++;
      const O={seed:'t95-'+r+lvl,rid:r,lvl,who:CUST[wi%8],want,special:false};
      await ev(`closeModal();KC_TEST_SEED='v195-${r}-${lvl}';show('kitchen');kcStart('${r}','${lvl}',${JSON.stringify(O)})`); await sleep(250);
      const o={id:r+':'+lvl,want,seen:[]};
      await playAll(o);
      o.dish=await ev(`(d=>d&&d.r==='${r}'&&d.lv==='${lvl}'?d:null)(P().kitchen.dishes.slice(-1)[0])`);
      o.end=await ev(`endBoxOpen()&&document.querySelector('#modalBtns').textContent`);
      o.said=await ev('KC.line');
      runs.push(o);
      if(r==='pizza'&&lvl==='medium') await shot('KC7-served');
    }
    const has=o=>{const d=o.dish,w=o.want;if(!d)return false;const all=[].concat(d.f,d.c,d.rim||[]).map(x=>x&&x.k||x);
      if(w.candles) return all.filter(k=>k==='candle').length===w.candles;
      return all.includes(Object.values(w)[0]);};
    check('every recipe × level plays right through as an order (24 play-throughs)', runs.every(o=>!o.stuck&&!!o.dish&&!!o.end), runs.filter(o=>o.stuck||!o.dish||!o.end).map(o=>[o.id,o.seen.join(),o.stuck]));
    check('…and what the customer asked for is in the dish (fruit, topping, filling, vegetable, cookie shape, flavor, candles)', runs.every(has), runs.filter(o=>!has(o)).map(o=>[o.id,o.want,o.dish&&[o.dish.f,o.dish.c]]));
    check('…each dish remembers who ate it, and the end box has 🛎️ Next order', runs.every(o=>!!o.dish&&!!o.dish.who&&/Next order/.test(o.end)), runs.map(o=>[o.id,o.dish&&o.dish.who,o.end]).slice(0,3));
    check('…the customer says thank you by name (the spoken end line)', runs.every(o=>/ says: /.test(o.said)&&lineOk(o.said)), runs.map(o=>o.said).slice(0,4));
    check('🪙 orders pay +3 each, up to 15 a day', await ev(`P().kitchen.orders.n===15&&P().kitchen.orders.day===fpDay()&&(P().stats.orders||0)===${ord0}+24`), await ev('[P().kitchen.orders,P().stats.orders]'));
    await sleep(600); await tapSel('#modalBtns .nav-go'); await sleep(200);
    check('🛎️ Next order opens the next customer', await ev(`KC.view==='order'&&!endBoxOpen()`));
    check('…when order coins are done for today it says so kindly (stars still pay)', await ev(`/done for today/.test(document.querySelector('.kc-onote').textContent)`));
    await ev(`closeModal();kcDishes()`); await sleep(100);
    check('the 🍽️ Dish Book shows the customer icon on their dish', await ev(`document.querySelector('#kcDishes').textContent.includes(kcCust(P().kitchen.dishes.slice(-1)[0].who).icon)`));

    // the pay rules, straight through kcServe
    check('kcServe: +3 +3 +3 +3 +3 then 0 (15 a day), and 🐉 Ember loves extra crispy', await ev(`(()=>{const p=P(),R=o=>({order:o,rnd:brRand('s')}),O={rid:'pancakes',lvl:'easy',who:'mochi',want:{top:'chip'},special:false};p.kitchen.orders={day:'',n:0};
      const c=[0,1,2,3,4,5].map(()=>kcServe(p,R(O),{f:[],c:[]}).c);const e=kcServe(p,R(Object.assign({},O,{who:'ember'})),{f:['crispy'],c:[]});return c.join()==='3,3,3,3,3,0'&&/crispy/.test(e.line);})()`));
    check('…📅 the Daily Special pays +5 once a day, then cooks again just for fun', await ev(`(()=>{const p=P(),R={order:{rid:'cake',lvl:'easy',who:'honey',want:{candles:3},special:true},rnd:brRand('s')};p.kitchen.special='';const s0=p.stats.specials||0;
      const a=kcServe(p,R,{f:[],c:[]}).c,b=kcServe(p,R,{f:[],c:[]}).c;return a===5&&b===0&&p.kitchen.special===fpDay()&&p.stats.specials===s0+2;})()`));
    await ev(`P().kitchen.special='';save()`);

    // 📅 the special in the recipe book
    await ev(`show('kitchen');kcBook()`); await sleep(150);
    check('📖 the recipe book has a 📅 Today\'s Special card at the top, the same all day', await ev(`!!document.querySelector('#kcBook .kc-special')&&kcOrderMake(P(),true).seed===kcOrderMake(P(),true).seed&&kcOrderMake(P(),true).seed==='special:'+fpDay()`));
    await shot('KC7-book');
    await tapSel('#kcBook .kc-special'); await sleep(150);
    check('…tapping it opens the special: no level tabs, no 🔄, Back goes to the recipe book', await ev(`KC.view==='order'&&KC.order.special&&!document.querySelector('#kcSkip')&&!document.querySelector('#kcTabs')&&document.querySelector('#kcBack').dataset.place==='recipes'&&/Special/.test(document.querySelector('#kcTitle').textContent)`));
    check('…its level follows the room band (⭐ = Medium)', await ev(`KC.order.lvl==='medium'`));
    const sp=await ev('KC.order'), c0=await ev('P().coins');
    await tapSel('#kcCook'); await sleep(250);
    check('▶ Cook it starts the recipe, with Back to the special', await ev(`KC.view==='play'&&!!KC.run.order&&KC.run.order.special&&KC.run.r.id===${JSON.stringify(sp.rid)}&&document.querySelector('#kcBack').dataset.place==='recipes'`));
    await playAll({seen:[]});
    check('…finishing the special pays its +5 (and marks today done), the end box offers 🔁 Again', await ev(`P().kitchen.special===fpDay()&&endBoxOpen()&&/Again/.test(document.querySelector('#modalBtns').textContent)&&P().coins-${c0}>=5`));
    await ev(`closeModal();kcBook()`); await sleep(100);
    check('…then the 📅 card shows ✔', await ev(`!!document.querySelector('#kcBook .kc-special.done')&&document.querySelector('#kcBook .kc-special b').textContent.includes('✔')`));

    // Back from an order
    await ev(`kcOrderView(false)`); await sleep(100);
    await tapSel('#kcCook'); await sleep(250);
    check('in an order, Back shows the 🛎️ Orders place', await ev(`document.querySelector('#kcBack').dataset.place==='order'`));
    await ev(`kcBackKey()`); await sleep(150);
    if(await ev('endBoxOpen()')){await sleep(600);await ev(`(b=>b&&b.click())(document.querySelector('#modalBtns .nav-back'))`);await sleep(150);}
    check('…and goes back to the order window', await ev(`KC.view==='order'&&!KC.run`));
    await ev(`kcBackKey()`); await sleep(150);
    check('…where Back goes to the room', await ev(`cur==='room'&&roomNo===6`));

    // 🍪 the order's cookie shape
    { const O={seed:'t95-cut',rid:'cookies',lvl:'easy',who:'zip',want:{shape:'heart'},special:false};
      await ev(`closeModal();KC_TEST_SEED='v195-cut';show('kitchen');kcStart('cookies','easy',${JSON.stringify(O)});while(KC.run.steps[KC.run.i]!=='cutters')kcNext();`); await sleep(200);
      check('🍪 an order for heart cookies starts with the heart cutter and says so', await ev(`/heart/i.test(document.querySelector('#kcSay').textContent)`));
      const other=await ev(`Object.keys(KC_COOKIES).find(k=>k!=='heart')`);
      await tapSel(`#kcTools [data-cut="${other}"]`); await sleep(80);
      await tapSvg(200,150); await sleep(120);
      check('…cutting another shape is a gentle miss', await ev('KC.run.miss')===1); }

    // 🧸 Little mode
    await ev(`closeModal();kcStop();KC.run=null;P().little.lock=true;LOCK.open='';save();applyLock();goRoom(6);show('room')`); await sleep(150);
    await ev(`handleHot('order')`); await sleep(200);
    check('🧸 Little mode can use the 🛎️ window, on Easy', await ev(`LOCK_HOTS.includes('order')&&cur==='kitchen'&&KC.view==='order'&&KC.order.lvl==='easy'`));
    await ev(`P().little.lock=false;save();applyLock()`);

    // saved data
    check('an old save with no order data gets the defaults', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.kitchen.orders;delete q.kitchen.special;normalize(q);return q.kitchen.orders.n===0&&q.kitchen.orders.day===''&&q.kitchen.special==='';})()`));

    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    await ev(`show('kitchen');kcOrderView(false)`); await sleep(200); await shot('KC7-phone-order');
    { const bad=await ev(`[...document.querySelectorAll('#kcBook button,#kcBack')].filter(b=>{const r=b.getBoundingClientRect();return !(r.height>=48&&r.width>=48&&r.right<=391&&r.left>=-1);}).map(b=>b.id||b.className)`);
      check('📱 390 px phone: the order buttons are 48 px or more and on screen', bad.length===0, bad); }
    await ev(`kcBook()`); await sleep(150); await shot('KC7-phone-book');
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('stickers: 🛎️ Happy Customer and 📅 Special of the Day', await ev(`['chefOrder','chefSpecial'].every(id=>(s=>!!s&&s.have(P())>=1)(STICKERS.find(s=>s.id===id)))`));
    await ev(`KC_TEST_SEED=null;closeModal();kcBook();show('room')`);
    // 🧾 every recipe-card line fits on the card (the owner saw "Add a cherry on top of the Sunday." cut off)
    { await ev(`closeModal();KC_TEST_SEED='v195-fit';show('kitchen');kcStart('soup','hard');while(KC.run.steps[KC.run.i]!=='words')kcNext();`); await sleep(200);
      const over=await ev(`(()=>{const svg=document.querySelector('#kcStage svg'),out=[];for(const h of KC_HOMO)for(const w of [h.w,h.o]){const t=h.s.replace('___',w);
        const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.innerHTML=kcCardG([t]);svg.appendChild(g);const card=g.querySelector('rect').getBBox(),tx=g.querySelector('text:last-of-type').getBBox();
        if(tx.x+tx.width>card.x+card.width-8)out.push(t+' '+Math.round(tx.x+tx.width));g.remove();}return out;})()`);
      check('🧾 every recipe-card line fits inside the card (long lines get smaller letters)', over.length===0, over); }
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    { const cut=[];
      for(const rid of ['soup','sundae','pizza']){
        await ev(`closeModal();KC_TEST_SEED='v195-fitb-${rid}';show('kitchen');kcStart('${rid}','hard');while(KC.run.steps[KC.run.i]!=='words')kcNext();`); await sleep(200);
        cut.push(...await ev(`[...document.querySelectorAll('#kcTools [data-ch]')].filter(b=>b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().right>391).map(b=>b.textContent)`));
        await shot('KC7-phone-card-'+rid); }
      check('📱 …and on a phone the 🧠 answer buttons show their whole line', cut.length===0, cut); }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('Gift Story: v1.95 kitchen customers', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.95'))`));
    await ev(`closeModal();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: 🧊 Chef\'s Choice + 🎨 Messy Kitchen (v1.96)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';P().kitchen.level='easy';save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=t=>!!t&&t.split(/\s+/).length<=20&&!/\p{Extended_Pictographic}/u.test(t);
    const xmlOk=x=>`new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+(${x})+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0`;
    const playAll=async o=>{
      for(let n=0;n<14;n++){
        const s=await step(); if(!s) break; o.seen.push(s);
        if(s==='flip'){
          for(let k=0;k<600&&await step()==='flip';k++){
            const c=await ev(`(()=>{if(!KC.run||!KC.run.st||!KC.run.st.zone)return null;const z=KC.run.st.zone;return ((KC.run&&KC.run.st&&KC.run.st.cakes)?KC.run.st.cakes():[]).find(c=>c.on&&c.v>=z[0]+0.03&&c.v<=Math.min(z[1],1.1)-0.03)||null;})()`);
            if(c){await tapSvg(c.x,c.y-4);await sleep(120);} else await sleep(50);
          }
          continue;
        }
        const i0=await ev('KC.run.i');
        await ev(`KC.run.st.auto()`);
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
        if(await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)){o.stuck=s;break;}
      }
      await sleep(300);
    };

    // 🧊 the fridge
    check('🧊 the fridge is open now (not locked), with 3 twists and 8 silly foods that draw as valid XML', await ev(`!LOCKED.fridge&&KC_TWIST_IDS.join()==='silly,speed,mystery'&&KC_SILLY_IDS.length===8&&KC_SILLY_IDS.every(k=>${xmlOk('kcSilly(k,0,0,1)')}&&KC_SILLY[k].name&&KC_SILLY[k].icon)`));
    await ev(`handleHot('fridge')`); await sleep(250);
    check('tapping the fridge opens Chef\'s Choice: a recipe, its level, a twist, ▶ Cook it and 🎲 Roll again', await ev(`cur==='kitchen'&&KC.view==='choice'&&!!KC.choice&&!!document.querySelector('#kcBook .kc-ccard svg')&&!!document.querySelector('#kcBook .kc-twist')&&!!document.querySelector('#kcChCook')&&!!document.querySelector('#kcChRoll')`));
    { const t=await ev('speakLine()&&speakLine().t');
      check('…its title says Chef\'s Choice, Back goes to the room, and it reads the choice aloud', await ev(`/Chef/.test(document.querySelector('#kcTitle').textContent)&&document.querySelector('#kcBack').dataset.place==='room'`)&&lineOk(t), t); }
    await shot('KC8-choice');
    const c1=await ev('KC.choice'); await tapSel('#kcChRoll'); await sleep(150);
    check('🎲 Roll again picks another recipe', await ev('KC.choice.rid')!==c1.rid);
    { const r=await ev(`(()=>{const p=P(),tw=new Set(),lv={},out=[];let last='';KC.choice=null;for(let i=0;i<80;i++){const c=kcChoiceMake(p);if(c.rid===last)out.push('same');last=c.rid;KC.choice=c;tw.add(c.twist);lv[c.lvl]=(lv[c.lvl]||0)+1;
        const t=kcChoiceLine(c);if(t.split(/\\s+/).length>20||/\\p{Extended_Pictographic}/u.test(t))out.push(t);}
        setBand(p,'challenge');const hard=[...Array(40)].map(()=>kcChoiceMake(p).lvl);setBand(p,'normal');
        return {tw:[...tw].sort().join(),lv,out,hard:hard.includes('easy')};})()`);
      check('…80 rolls: all 3 twists, never the same recipe twice in a row, mostly the band level (⭐ = Medium) with Easy and Hard sometimes, lines clean', r.tw==='mystery,silly,speed'&&r.out.length===0&&r.lv.medium>r.lv.easy&&r.lv.medium>r.lv.hard&&r.lv.easy>0&&r.lv.hard>0&&!r.hard, r); }
    check('…every recipe line for the choice is spoken cleanly', await ev(`KC_RECIPES.every(r=>KC_LVLS.every(l=>KC_TWIST_IDS.every(t=>(x=>x.split(/\\s+/).length<=20&&!/\\p{Extended_Pictographic}/u.test(x))(kcChoiceLine({rid:r.id,lvl:l,twist:t})))))`));

    // 🌈 silly
    const ch0=await ev('P().stats.choice||0');
    await ev(`closeModal();KC_TEST_SEED='v196-silly';KC.choice={rid:'fruit',lvl:'medium',twist:'silly'};kcChoiceView(false)`); await sleep(100);
    await tapSel('#kcChCook'); await sleep(250);
    check('🌈 Silly Colors: the recipe plays with the food in funny colors, Back shows the fridge', await ev(`KC.view==='play'&&KC.run.twist==='silly'&&document.querySelector('#kcPlay').classList.contains('silly')&&/hue-rotate/.test(getComputedStyle(document.querySelector('#kcStage svg')).filter)&&document.querySelector('#kcBack').dataset.place==='fridge'`));
    await shot('KC8-silly');
    { const o={seen:[]}; await playAll(o);
      check('…it plays right through, ⭐⭐⭐ with no misses, the end box says 🌈 and offers 🎲 Another', !o.stuck&&await ev(`KC.run.miss===0&&(P().kitchen.stars.fruit||{}).medium===3&&endBoxOpen()&&/Another/.test(document.querySelector('#modalBtns').textContent)&&/Silly/.test(document.querySelector('#modal').textContent)`), o); }
    await sleep(600); await tapSel('#modalBtns .nav-go'); await sleep(200);
    check('🎲 Another rolls a new choice', await ev(`KC.view==='choice'&&!endBoxOpen()`));
    await ev(`kcBook()`); await sleep(100);
    check('…the recipe book is plain again (no silly colors)', await ev(`!document.querySelector('#kcPlay').classList.contains('silly')`));

    // ⏱️ speed
    await ev(`closeModal();P().kitchen.fast={};KC_TEST_SEED='v196-speed';KC.choice={rid:'fruit',lvl:'easy',twist:'speed'};kcChoiceView(false)`); await sleep(100);
    await tapSel('#kcChCook'); await sleep(1300);
    check('⏱️ Speed Round: a stopwatch counts up', await ev(`!!document.querySelector('#kcClock')&&KC.run.ms>=1000`), await ev('KC.run.ms'));
    { await ev(`NAV_HOLD.on=true`); const m0=await ev('KC.run.ms'); await sleep(700); const m1=await ev('KC.run.ms'); await ev(`NAV_HOLD.on=false`);
      check('…and waits while ⏸️ paused', m0===m1, [m0,m1]); }
    { const o={seen:[]}; await playAll(o);
      check('…the end box shows the time and saves her best', !o.stuck&&await ev(`endBoxOpen()&&/⏱️/.test(document.querySelector('#modal').textContent)&&P().kitchen.fast.fruit.easy>=1000`), [o, await ev('P().kitchen.fast')]); }
    await ev(`closeModal();KC.choice={rid:'fruit',lvl:'easy',twist:'speed'};kcStart('fruit','easy',null,'speed')`); await sleep(200);
    { const o={seen:[]}; await playAll(o);
      check('…a second time it compares with her best', await ev(`/best/i.test(document.querySelector('#modal').textContent)`)); }
    await ev(`closeModal()`);

    // 🤫 mystery
    await ev(`KC_TEST_SEED='v196-myst';KC.choice={rid:'fruit',lvl:'medium',twist:'mystery'};kcChoiceView(false)`); await sleep(100);
    await tapSel('#kcChCook'); await sleep(250);
    check('🤫 Mystery: the recipe starts with 🤫 pick a secret and ends with 🤔 a guess', await ev(`KC.run.steps[0]==='secret'&&KC.run.steps[KC.run.steps.length-1]==='guess'&&JSON.stringify(KC.run.steps.slice(1,-1))===JSON.stringify(kcRecipe('fruit').steps.medium)&&document.querySelectorAll('#kcTools [data-sec]').length===4`));
    await shot('KC8-secret');
    { const k=await ev(`document.querySelectorAll('#kcTools [data-sec]')[2].dataset.sec`); await tapSel('#kcTools [data-sec]:nth-child(3)'); await sleep(1100);
      check('…tapping a silly food keeps it as the secret', await ev(`KC.run.secret===${JSON.stringify(k)}&&KC.run.steps[KC.run.i]!=='secret'`)); }
    { const o={seen:[]};
      for(let n=0;n<10;n++){const s=await step();if(!s||s==='guess')break;const i0=await ev('KC.run.i');await ev('KC.run.st.auto()');let k=0;while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`))await sleep(100);}
      await sleep(200); await shot('KC8-guess');
      const sp=await ev('speakLine()&&speakLine().t');
      check('…then a customer tastes and asks: is it this? (👍 / 👎, read aloud)', await step()==='guess'&&await ev(`document.querySelectorAll('#kcTools [data-yes]').length===2`)&&lineOk(sp), sp);
      for(let i=0;i<4&&await step()==='guess';i++){await tapSel('#kcTools [data-yes="0"]');await sleep(1000);}
      await sleep(300);
      check('…saying 👎 every time fools them ("You fooled me!"), and the recipe ends with no misses', await ev(`endBoxOpen()&&KC.run.miss===0&&(P().kitchen.stars.fruit||{}).medium===3`)); }
    check('Chef\'s Choice recipes count for the sticker (stats.choice)', await ev(`(P().stats.choice||0)>=${ch0}+4`), await ev('P().stats.choice'));
    await ev(`closeModal();KC_TEST_SEED='v196-myst2';kcStart('pancakes','hard',null,'mystery')`); await sleep(200);
    { const o={seen:[]}; await playAll(o);
      check('🥞 a 🧠 mystery recipe with 🍳 flip plays right through (the guess answered truthfully)', !o.stuck&&o.seen[0]==='secret'&&o.seen.slice(-1)[0]==='guess'&&await ev('endBoxOpen()'), o); }

    // Back from a Chef's Choice recipe
    await ev(`closeModal();KC_TEST_SEED='v196-back';KC.choice={rid:'soup',lvl:'easy',twist:'silly'};kcChoiceView(false)`); await sleep(100);
    await tapSel('#kcChCook'); await sleep(250);
    await ev(`kcBackKey()`); await sleep(150);
    if(await ev('endBoxOpen()')){await sleep(600);await ev(`(b=>b&&b.click())(document.querySelector('#modalBtns .nav-back'))`);await sleep(150);}
    check('Back from the recipe goes to the fridge, with the same choice', await ev(`KC.view==='choice'&&KC.choice.rid==='soup'&&!KC.run`));
    await ev(`kcBackKey()`); await sleep(150);
    check('…and Back again goes to the room', await ev(`cur==='room'&&roomNo===6`));

    // 🎨 Messy Kitchen
    check('🎨 every base and every tray thing draws as valid XML (40+ things to add)', await ev(`MX_BASE_IDS.length===6&&MX_BASE_IDS.every(b=>${xmlOk('MX_BASES[b].b()+MX_BASES[b].f()')})&&mxTray().length>=40&&mxTray().every(k=>${xmlOk('mxG(k,0,0,1)')})&&new Set(mxTray().map(mxName)).size===mxTray().length`));
    { const bad=await ev(`(()=>{const out=[];for(const k of mxTray())for(const b of MX_BASE_IDS)for(const c of [0,2]){const n=kcCap((c===2?'extra crispy ':'')+mxName(k)+' '+MX_BASES[b].dish);
        for(const f of MX_YUM){const t='Honey says: '+f(n);if(t.split(/\\s+/).length>20||/\\p{Extended_Pictographic}/u.test(t))out.push(t);}}return out;})()`);
      check('…every customer line for any invention is spoken cleanly (20 words at most)', bad.length===0, bad.slice(0,4)); }
    const coins0=await ev('P().coins'), mess0=await ev('P().stats.messy||0');
    await ev(`handleHot('messy')`); await sleep(250);
    check('tapping the stove opens 🎨 Messy Kitchen: pick something to cook on (6 big buttons), the 💡 stays', await ev(`cur==='kitchen'&&KC.view==='messy'&&document.querySelectorAll('#kcTools [data-base]').length===6&&getComputedStyle(document.querySelector('#kcHint')).display!=='none'&&document.querySelector('#kcBack').dataset.place==='room'&&/Messy/.test(document.querySelector('#kcTitle').textContent)`));
    check('…and says what to do', lineOk(await ev('speakLine()&&speakLine().t')));
    await tapSel('#kcTools [data-base="pancake"]'); await sleep(150);
    check('🥞 pancakes to cook on, a tray of food and ✔ Serve', await ev(`MX.base==='pancake'&&document.querySelectorAll('#kcTools [data-mx]').length>=40&&!!document.querySelector('#mxServe')`));
    await tapSel('#mxServe'); await sleep(150);
    check('…✔ with nothing on it only says to put food on', await ev(`!endBoxOpen()&&!MX.served`));
    await tapSel('#kcTools [data-mx="s:pickle"]'); await sleep(80); await tapSel('#kcTools [data-mx="s:pickle"]'); await sleep(80);
    await tapSvg(400,240); await sleep(80); await tapSvg(700,100); await sleep(80);
    check('tapping a food drops it on; with a food picked, tapping the picture puts one there (inside the pancake)', await ev(`MX.items.length===4&&MX.items.every(o=>o.k==='s:pickle'&&Math.hypot((o.x-400)/150,(o.y-238)/36)<=1.01)`), await ev('MX.items'));
    await tapSel('#kcTools [data-mx="f:strawberry"]'); await sleep(80);
    await tapSel('#mxMix'); await sleep(100);
    check('🌀 Mix moves things around but keeps them all', await ev(`MX.items.length===5`));
    await tapSel('#mxCook'); await sleep(80); await tapSel('#mxCook'); await sleep(80);
    check('🔥 Cook twice: extra crispy', await ev(`MX.cooked===2&&!!document.querySelector('#kcStage .mx-c2')`));
    await tapSel('#mxUndo'); await sleep(80);
    check('↩ takes the last thing off', await ev(`MX.items.length===4`));
    await shot('KC8-messy');
    await ev(`kcBackKey()`); await sleep(200);
    check('Back with an unserved dish asks first (⏸️)', await ev(`endBoxOpen()&&!!document.querySelector('#modalBtns .nl-stay')`));
    await sleep(600); await tapSel('#modalBtns .nl-stay'); await sleep(150);
    check('…▶ Keep playing keeps the dish', await ev(`KC.view==='messy'&&MX.items.length===4`));
    await tapSel('#mxServe'); await sleep(300);
    { const t=await ev(`document.querySelector('#modal').textContent`);
      check('✔ Serve: a customer tastes "Extra crispy pickle pancakes" on the end box (⬅ room, 🔁 Again)', /Extra crispy pickle pancakes/.test(t)&&await ev(`endBoxOpen()&&/Again/.test(document.querySelector('#modalBtns').textContent)&&!!document.querySelector('#modal .kc-served svg')&&!!document.querySelector('#modal .mx-endpic')`), t.slice(0,200));
      check('…the thank-you is read aloud', lineOk(await ev('KC.line'))&&/ says: /.test(await ev('KC.line'))); }
    check('…no coins (a sandbox), but it counts for the sticker and the pet', await ev(`P().coins===${coins0}&&P().stats.messy===${mess0}+1`));
    await shot('KC8-messy-served');
    await sleep(600); await tapSel('#modalBtns .nav-go'); await sleep(200);
    check('🔁 Again starts a new dish', await ev(`KC.view==='messy'&&!MX.base&&MX.items.length===0`));
    await ev(`kcBackKey()`); await sleep(150);
    check('…Back with nothing made goes straight to the room', await ev(`cur==='room'&&!endBoxOpen()`));

    // 🧸 Little mode
    await ev(`closeModal();P().little.lock=true;LOCK.open='';save();applyLock();goRoom(6);show('room')`); await sleep(150);
    await ev(`handleHot('fridge')`); await sleep(200);
    { const r=await ev(`(()=>{const p=P(),a=[...Array(40)].map(()=>kcChoiceMake(p));return {lv:[...new Set(a.map(c=>c.lvl))].join(),tw:[...new Set(a.map(c=>c.twist))].sort().join()};})()`);
      check('🧸 Little mode: the fridge opens, always 🐣 Easy, and never the ⏱️ stopwatch', await ev(`cur==='kitchen'&&KC.view==='choice'`)&&r.lv==='easy'&&r.tw==='mystery,silly', r); }
    await ev(`kcStop();show('room')`); await sleep(100); await ev(`handleHot('messy')`); await sleep(200);
    check('🧸 …and 🎨 Messy Kitchen opens too', await ev(`cur==='kitchen'&&KC.view==='messy'`));
    await ev(`kcStop();P().little.lock=false;save();applyLock();show('room')`); await sleep(100);

    check('an old save with no ⏱️ bests gets the defaults', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.kitchen.fast;normalize(q);const z=JSON.parse(JSON.stringify(P()));z.kitchen.fast={fruit:{easy:'12000',medium:-5}};normalize(z);return JSON.stringify(q.kitchen.fast)==='{}'&&z.kitchen.fast.fruit.easy===12000&&z.kitchen.fast.fruit.medium===0&&z.kitchen.fast.fruit.hard===0;})()`));

    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    const onPhone=sel=>ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter(b=>{const r=b.getBoundingClientRect();return !(r.height>=48&&r.width>=48&&r.right<=391&&r.left>=-1&&r.bottom<=845);}).map(b=>b.id||b.dataset.base||b.className)`);
    await ev(`show('kitchen');KC.choice={rid:'cake',lvl:'hard',twist:'mystery'};kcChoiceView(false)`); await sleep(200); await shot('KC8-phone-choice');
    { const bad=await onPhone('#kcBook button,#kcBack'); check('📱 390 px phone: the fridge buttons are 48 px or more and on screen', bad.length===0, bad); }
    await ev(`KC.view='messy';kcMessyStart()`); await sleep(200);
    { const bad=await onPhone('#kcTools button,#kcBack,#kcHint'); check('📱 …the 6 things to cook on too', bad.length===0, bad); }
    await ev(`mxBase('pizza')`); await sleep(200); await shot('KC8-phone-messy');
    { const bad=await onPhone('#mxMix,#mxCook,#mxUndo,#mxNew,#mxServe,#kcBack,#kcHint');
      const tray=await ev(`(()=>{const t=document.querySelector('.mx-tray').getBoundingClientRect(),b=document.querySelector('.mx-food').getBoundingClientRect();return t.right<=391&&b.height>=48&&b.width>=48&&document.querySelector('.mx-tray').scrollWidth>t.width;})()`);
      check('📱 …and in Messy Kitchen: the 5 tool buttons fit, the food tray scrolls sideways', bad.length===0&&tray, [bad,tray]); }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('stickers: 🧊 Chef\'s Choice and 🎨 Messy Chef', await ev(`['chefChoice','chefMessy'].every(id=>(s=>!!s&&s.have(P())>=1)(STICKERS.find(s=>s.id===id)))`));
    await ev(`KC_TEST_SEED=null;closeModal();kcStop();show('room')`);
    // 🗂️ the sorting counter stops at the total (the owner saw "7 / 6" for a moment after the last one)
    { const bad=[];
      for(const L of ['easy','medium','hard']){
        await ev(`closeModal();KC_TEST_SEED='v196-sort-${L}';show('kitchen');kcStart('sundae','${L}');while(KC.run.steps[KC.run.i]!=='sort')kcNext();`); await sleep(150);
        const t=await ev(`KC.run.st.auto(),[...document.querySelectorAll('#kcStage text')].map(t=>t.textContent).find(x=>/^\\d+ \\/ \\d+$/.test(x))||''`);
        const m=/^(\d+) \/ (\d+)$/.exec(t); if(!m||+m[1]!==+m[2]) bad.push(L+': '+t);
      }
      check('🗂️ sorting: after the last one the counter says N / N (never one more)', bad.length===0, bad); }
    await ev(`closeModal();kcStop();show('room')`);
    check('Gift Story: v1.96 Chef\'s Choice', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.96'))`));
    await ev(`closeModal();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: 👯 together, 🏆 prizes, 🎁 dish gifts (v1.97)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock});setBand(P(),'normal');P().little.lock=false;LOCK.open='';P().kitchen.level='easy';
      let q=DB.profiles.find(x=>x.name==='Chef Pal');if(!q){q=newProfile('Chef Pal','white','mint','⭐');normalize(q);DB.profiles.push(q);}q.coins=20;q.duo={day:'',n:0,soccer:0,memory:0,stage:0,ball:0,kitchen:0};q.gifts=[];
      P().duo.day='';P().duo.n=0;window._kcPal=q.id;TG.p2=null;save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=t=>!!t&&t.split(/\s+/).length<=20&&!/\p{Extended_Pictographic}/u.test(t);
    const xmlOk=x=>`new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+(${x})+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0`;
    const playAll=async o=>{
      for(let n=0;n<14;n++){
        const s=await step(); if(!s) break; o.seen.push(s);
        o.turns=(o.turns||[]).concat([await ev(`(e=>e?e.textContent:'')(document.querySelector('#kcTurn'))`)]);
        o.lines=(o.lines||[]).concat([await ev('KC.line')]);
        if(s==='flip'){
          for(let k=0;k<600&&await step()==='flip';k++){
            const c=await ev(`(()=>{if(!KC.run||!KC.run.st||!KC.run.st.zone)return null;const z=KC.run.st.zone;return ((KC.run&&KC.run.st&&KC.run.st.cakes)?KC.run.st.cakes():[]).find(c=>c.on&&c.v>=z[0]+0.03&&c.v<=Math.min(z[1],1.1)-0.03)||null;})()`);
            if(c){await tapSvg(c.x,c.y-4);await sleep(120);} else await sleep(50);
          }
          continue;
        }
        const i0=await ev('KC.run.i');
        await ev(`KC.run.st.auto()`);
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
        if(await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)){o.stuck=s;break;}
      }
      await sleep(300);
    };
    const me=await ev('P().name'), pal='Chef Pal';
    const snap=()=>ev(`JSON.stringify([P().kitchen.stars,P().kitchen.dishes.length,P().stats.cooked||0])`);

    // 👯 picking a partner and a way to cook
    await ev(`show('kitchen');kcBook()`); await sleep(150);
    check('👯 the recipe book has a Cook together button', await ev(`!!document.querySelector('#kcDuoBtn')`));
    await tapSel('#kcDuoBtn'); await sleep(200);
    check('…it asks who is playing (the other rooms and 👤 Guest)', await ev(`!!document.querySelector('#modal [data-tg-who="${await ev('_kcPal')}"]')&&!!document.querySelector('#modal [data-tg-who="guest"]')`));
    await tapSel(`#modal [data-tg-who="${await ev('_kcPal')}"]`); await sleep(200);
    check('…then how: 🤝 take turns or 🏁 cook-off', await ev(`document.querySelectorAll('#modal [data-duom]').length===2`));
    await shot('KC9-mode');
    await tapSel('#modal [data-duom="coop"]'); await sleep(200);
    check('🤝 the book shows a banner with both buddies (and ✖), and says to pick a recipe together', await ev(`KC.duo&&KC.duo.mode==='coop'&&!!document.querySelector('#kcBook .kc-duob')&&!!document.querySelector('#kcDuoOff')&&!document.querySelector('#kcBook .kc-special')&&!document.querySelector('#kcDuoBtn')&&/together/.test(speakLine().t)`));
    await shot('KC9-book-duo');

    // 🤝 take turns
    const s0=await snap(), c0=await ev('P().coins'), q0=await ev(`DB.profiles.find(x=>x.id===_kcPal).coins`);
    await ev(`KC_TEST_SEED='v197-coop';P().kitchen.level='medium';kcBook()`); await sleep(100);
    await tapSel('#kcBook [data-rcp="fruit"]'); await sleep(250); await ev(`(b=>b&&b.click())(document.querySelector('#modal [data-var="fruit:"]'))`); await sleep(250); // ⭐ Classic if the 🍽️ picker opens (v1.98)
    await shot('KC9-turn');
    { const o={seen:[]}; await playAll(o);
      const want=o.seen.map((s,i)=>i%2?pal:me);
      check('🤝 the turns go player 1, player 2, player 1… (the chip shows whose turn)', !o.stuck&&o.turns.every((t,i)=>t.includes(want[i])), [o.seen,o.turns]);
      check('…the spoken line starts with the name (when it fits in 20 words)', o.lines.every((l,i)=>lineOk(l))&&o.lines.filter((l,i)=>l.startsWith(want[i]+'!')).length>=Math.ceil(o.lines.length/2), o.lines); }
    check('…the end box cheers both, pays +3 to each room (two-player coins), and offers 🍽️ Put it out and 🔁 Again', await ev(`endBoxOpen()&&/teamwork/i.test(document.querySelector('#modal').textContent)&&/Again/.test(document.querySelector('#modalBtns').textContent)&&/Put it out/.test(document.querySelector('#modalBtns').textContent)`)
      &&await ev('P().coins')===c0+3&&await ev(`DB.profiles.find(x=>x.id===_kcPal).coins`)===q0+3, [await ev('P().coins')-c0]);
    check('…and never changes stars, the Dish Book or the cooked count', await snap()===s0);
    await shot('KC9-coop-end');

    // 🏁 cook-off
    await ev(`closeModal();kcBook()`); await sleep(100);
    await tapSel('#kcDuoOff'); await sleep(150);
    check('✖ on the banner stops cooking together', await ev(`!KC.duo&&!!document.querySelector('#kcDuoBtn')&&!!document.querySelector('#kcBook .kc-special')`));
    await ev(`TG.p2=_kcPal;kcDuoMode()`); await sleep(150); await tapSel('#modal [data-duom="off"]'); await sleep(150);
    await ev(`KC_TEST_SEED='v197-off';P().kitchen.level='easy';kcBook()`); await sleep(100);
    await tapSel('#kcBook [data-rcp="pancakes"]'); await sleep(250); await ev(`(b=>b&&b.click())(document.querySelector('#modal [data-var="pancakes:"]'))`); await sleep(250); // ⭐ Classic if the 🍽️ picker opens (v1.98)
    { const o={seen:[]}; await playAll(o);
      check(`🏁 cook-off: ${me} cooks the whole recipe first (every step is theirs)`, !o.stuck&&o.turns.every(t=>t.includes(me)), o.turns);
      check('…then the box says it is the other player\'s turn, with ▶ and their name', await ev(`endBoxOpen()&&/is done/.test(document.querySelector('#modal').textContent)&&document.querySelector('#modalBtns .nav-go').textContent.includes(${JSON.stringify(pal)})`)); }
    await sleep(600); await tapSel('#modalBtns .nav-go'); await sleep(250);
    { const o={seen:[]}; await playAll(o);
      check(`…${pal} cooks the same recipe next`, !o.stuck&&o.seen[0]==='crack'&&o.turns.every(t=>t.includes(pal)), o.turns); }
    { const r=await ev(`(()=>{const c=[...document.querySelectorAll('#modal .kc-offc')],rib=c.map(x=>x.querySelector('.kc-ribbon').textContent);return {n:c.length,rib,cust:!!document.querySelector('#modal .kc-served svg'),again:/Again/.test(document.querySelector('#modalBtns').textContent)};})()`);
      check('…the cook-off box: both dishes with stars, a customer tastes, and each gets a different ribbon (both win)', r.n===2&&r.rib[0]!==r.rib[1]&&r.cust&&r.again, r);
      check('…the line is spoken cleanly and names both', lineOk(await ev('KC.line'))&&(await ev('KC.line')).includes(pal)); }
    await shot('KC9-cookoff');
    check('…and stars, dishes and the cooked count are still the same', await snap()===s0);
    await ev(`closeModal();kcBook()`); await sleep(100);

    // 🧸 Little mode hides 👯
    await ev(`KC.duo=null;P().little.lock=true;LOCK.open='';save();applyLock();kcBook()`); await sleep(100);
    check('🧸 Little mode hides 👯 Cook together', await ev(`getComputedStyle(document.querySelector('#kcDuoBtn')).display==='none'`));
    await ev(`P().little.lock=false;save();applyLock()`);

    // 🏆 prizes
    check('🏆 12 prizes: each a prize (award, never in the Shop), valid XML, with a spot in the Kitchen', await ev(`KC_PRIZES.length===12&&new Set(KC_PRIZES).size===12&&KC_PRIZES.every(k=>DECOR[k]&&DECOR[k].award===1&&${xmlOk('DECOR[k].d()')}&&TROPHY_SPOTS[k]&&TROPHY_SPOTS[k].x>0&&TROPHY_SPOTS[k].x<1000&&(DECOR[k].wall?TROPHY_SPOTS[k].y<470:TROPHY_SPOTS[k].y<=700))`));
    await ev(`(()=>{const p=P();p.kitchen.prizes=[];p.room6.items=p.room6.items.filter(i=>!KC_PRIZES.includes(i.type));
      p.kitchen.stars={fruit:{easy:3,medium:3,hard:3},pancakes:{easy:3,medium:1,hard:0}};save();})()`);
    await ev(`kcBook()`); await sleep(150);
    check('13 stars (from before): opening the book gives the 6- and 12-star prizes into the Kitchen, once', await ev(`P().kitchen.prizes.join()==='kpWhisk,kpHat'&&P().room6.items.filter(i=>KC_PRIZES.includes(i.type)).length===2&&(kcPrizeCheck(P()).length===0)&&P().room6.items.filter(i=>KC_PRIZES.includes(i.type)).length===2`));
    check('…the book shows the stars so far and the next prize (at 18)', await ev(`/13 \\/ 72/.test(document.querySelector('.kc-pbar').textContent)&&/18/.test(document.querySelector('.kc-pnext').textContent)`));
    await shot('KC9-book-prizes');
    await ev(`P().kitchen.stars.sandwich={easy:0,medium:0,hard:0};P().kitchen.stars.pancakes.medium=3;save();closeModal();KC_TEST_SEED='v197-prize';kcStart('sandwich','easy')`); await sleep(250);
    { const o={seen:[]}; await playAll(o);
      check('…finishing a recipe that reaches 18 stars shows the new prize on its end box', !o.stuck&&await ev(`endBoxOpen()&&!!document.querySelector('#modal .kc-prize')&&/Pancake Rug/.test(document.querySelector('#modal .kc-prize').textContent)&&P().kitchen.prizes.length===3`)); }
    await shot('KC9-prize');
    await ev(`closeModal()`);

    // 🎁 dish gifts
    const pg0=await ev('P().stats.dishGifts||0'), nd=await ev('P().kitchen.dishes.length');
    await ev(`kcDishes()`); await sleep(150);
    await tapSel('#kcDishes [data-dish]'); await sleep(200);
    check('🎁 a dish in My Dishes has a Give button', await ev(`[...document.querySelectorAll('#modalBtns button')].some(b=>/Give/.test(b.textContent))`));
    await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>/Give/.test(b.textContent)).click()`); await sleep(200);
    await tapSel(`#kcGiveWho [data-to="${await ev('_kcPal')}"]`); await sleep(200);
    check('…pick a room, see the dish, then ✔ Give it', await ev(`!!document.querySelector('#modal .gv-ask svg')&&/Give it/.test(document.querySelector('#modalBtns').textContent)`));
    await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>/Give it/.test(b.textContent)).click()`); await sleep(200);
    check('…it goes to their gift box as a copy (yours stays in My Dishes)', await ev(`(q=>q.gifts.length===1&&q.gifts[0].type==='dish'&&q.gifts[0].dish&&q.gifts[0].dish.r===P().kitchen.dishes.slice(-1)[0].r)(DB.profiles.find(x=>x.id===_kcPal))&&P().kitchen.dishes.length===${nd}&&P().stats.dishGifts===${pg0}+1`));
    check('…a saved dish gift survives a reload (normalize keeps the dish)', await ev(`(()=>{const q=JSON.parse(JSON.stringify(DB.profiles.find(x=>x.id===_kcPal)));normalize(q);return q.gifts.length===1&&!!q.gifts[0].dish&&Array.isArray(q.gifts[0].dish.f);})()`));
    { const r=await ev(`(()=>{const meId=DB.activeId;DB.activeId=_kcPal;const q=P();const n=q.room.items.length;roomNo=1;giftOpen();const it=q.room.items[q.room.items.length-1];
        const ok=q.room.items.length===n+1&&it.type==='dish'&&!!it.dish&&${xmlOk('DECOR.dish.d(it)')}&&!!document.querySelector('#modal .gv-ask svg')&&/Chef|from/.test(document.querySelector('#modal').textContent);
        closeModal();DB.activeId=meId;roomNo=6;save();return ok;})()`);
      check('…opening it in their room puts the dish out there, drawn as it was made', r); }
    await ev(`show('room')`); await sleep(100);

    check('an old save: no prizes yet, and no two-player kitchen count', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.kitchen.prizes;delete q.duo.kitchen;normalize(q);return Array.isArray(q.kitchen.prizes)&&q.kitchen.prizes.length===0&&q.duo.kitchen===0;})()`));

    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    await ev(`show('kitchen');TG.p2=_kcPal;KC.duo={mode:'coop',players:tgPlayers(),round:0,res:[]};kcBook()`); await sleep(200); await shot('KC9-phone-book');
    { const bad=await ev(`[...document.querySelectorAll('#kcDuoOff,#kcDishBtn,#kcBack')].filter(b=>{const r=b.getBoundingClientRect();return !(r.height>=48&&r.width>=48&&r.right<=391&&r.left>=-1);}).map(b=>b.id)`);
      check('📱 390 px phone: the 👯 banner and buttons fit, 48 px or more', bad.length===0&&await ev(`document.querySelector('.kc-duob').getBoundingClientRect().right<=391&&document.querySelector('.kc-pbar').getBoundingClientRect().right<=391`), bad); }
    await ev(`KC_TEST_SEED='v197-phone';kcStart('cake','hard')`); await sleep(250); await shot('KC9-phone-turn');
    check('📱 …while cooking, the turn chip, the step dots and 💡 stay on screen', await ev(`[...document.querySelectorAll('#kcTurn,#kcSteps i,#kcHint')].every(e=>{const r=e.getBoundingClientRect();return r.right<=391&&r.left>=-1&&r.width>0;})`));
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('stickers: 👯 Kitchen Team, 🎁 Sharing Chef, 🏆 Prize Chef', await ev(`['chefDuo','chefGift','chefPrize'].every(id=>(s=>!!s&&s.have(P())>=1)(STICKERS.find(s=>s.id===id)))`));
    await ev(`KC_TEST_SEED=null;KC.duo=null;closeModal();kcStop();show('room')`);
    check('Gift Story: v1.97 cooking together', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.97'))`));
    await ev(`closeModal();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;}LOCK.open='';TG.p2=null;save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: 🍽️ recipe variants (v1.98)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock,stars:P().kitchen.stars});setBand(P(),'normal');P().little.lock=false;LOCK.open='';P().kitchen.level='easy';KC.duo=null;TG.p2=null;
      P().kitchen.stars={};P().kitchen.vars=[];save();applyEasy();goRoom(6);show('room')`); await sleep(150);
    const at=async sel=>ev(`(e=>{if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})(document.querySelector(${JSON.stringify(sel)}))`);
    const tap=async(x,y)=>{await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y);};
    const tapSel=async sel=>{const c=await at(sel);if(c)await tap(c.x,c.y);return c;};
    const svgAt=async(x,y)=>ev(`(()=>{const s=document.querySelector('#kcStage svg'),p=new DOMPoint(${x},${y}).matrixTransform(s.getScreenCTM());return {x:p.x,y:p.y};})()`);
    const tapSvg=async(x,y)=>{const p=await svgAt(x,y);await tap(p.x,p.y);};
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=t=>!!t&&t.split(/\s+/).length<=20&&!/\p{Extended_Pictographic}/u.test(t);
    const xmlOk=x=>`new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+(${x})+'</svg>','image/svg+xml').getElementsByTagName('parsererror').length===0`;
    const playAll=async o=>{
      for(let n=0;n<14;n++){
        const s=await step(); if(!s) break; o.seen.push(s);
        if(s==='flip'){
          for(let k=0;k<600&&await step()==='flip';k++){
            const c=await ev(`(()=>{if(!KC.run||!KC.run.st||!KC.run.st.zone)return null;const z=KC.run.st.zone;return ((KC.run&&KC.run.st&&KC.run.st.cakes)?KC.run.st.cakes():[]).find(c=>c.on&&c.v>=z[0]+0.03&&c.v<=Math.min(z[1],1.1)-0.03)||null;})()`);
            if(c){await tapSvg(c.x,c.y-4);await sleep(120);} else await sleep(50);
          }
          continue;
        }
        o.lines.push(await ev('KC.line'));
        const i0=await ev('KC.run.i');
        await ev(`KC.run.st.auto()`);
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
        if(await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)){o.stuck=s;break;}
      }
      await sleep(300);
    };

    check('🍽️ 24 variants: 3 for each of the 8 recipes, ids all different, each with its own drawing', await ev(`KC_RECIPES.every(r=>KC_VARIANTS[r.id]&&KC_VARIANTS[r.id].length===3)&&KC_VAR_IDS.length===24&&new Set(KC_VAR_IDS).size===24&&KC_VAR_IDS.every(v=>KC_VAR_ART[v])`));
    check('…names and spoken names: no emoji in what is said, a picture for each', await ev(`KC_VAR_IDS.map(v=>KC_VAR_OF[v]).every(V=>V.icon&&V.name&&!/\\p{Extended_Pictographic}/u.test(V.say)&&(V.a===''||V.a==='a ')&&(!V.ves||KC_VES[V.ves]))`));
    check('…every sample dish draws as valid XML (in the book, the room and a gift)', await ev(`KC_VAR_IDS.every(v=>{const d=kcVarSample(KC_VAR_OF[v]);return ${xmlOk('kcDishG(d)')}&&${xmlOk('DECOR.dish.d({dish:d})')};})&&Object.keys(KC_VES).every(k=>${xmlOk('KC_VES[k].back()+KC_VES[k].front()')})`));
    check('…a dish with no food or an unknown variant still draws (the classic picture)', await ev(`${xmlOk("KC_VAR_IDS.map(v=>kcDishG({id:'z',r:KC_VAR_OF[v].rid,v,f:[],c:[],rim:[]})).join('')")}&&kcDishG({id:'z',r:'pizza',v:'nope',f:[],c:[],rim:[]})===kcDishG({id:'z',r:'pizza',f:[],c:[],rim:[]})`));
    check('…the new foods never show up in the 🗂️ sorting game (300 seeds × 3 levels)', await ev(`(()=>{for(let i=0;i<300;i++)for(const L of KC_LVLS){const z=kcMake('sort',L,brRand('vs'+i));if(z.items.some(t=>KC_FOOD[t.id]&&KC_FOOD[t.id].noSort))return false;}return true;})()`));
    check('…a variant\'s fruit: the 🥣 count puzzle uses only its fruit, and passes its rules (300 seeds × 3 levels × 3 bowls)', await ev(`(()=>{for(const V of KC_VARIANTS.fruit)for(const L of KC_LVLS)for(let i=0;i<300;i++){const z=kcMake('count',L,brRand('vp'+i),{pool:V.want.pool});
      if(!z||!KC_MAKERS.count.ok(z,L)||!z.need.every(n=>n.by==='id'&&V.want.pool.includes(n.key))||!z.tray.every(k=>V.want.pool.includes(k)||KC_FOOD[k].kind==='veg'))return V.id+L+i;}return true;})()`)===true);

    // 🔒 before any stars: a recipe starts at once, the strip on each card is faded
    await ev(`show('kitchen');kcBook()`); await sleep(150);
    check('📖 every recipe card shows its 3 new ways, faded while locked', await ev(`document.querySelectorAll('#kcBook .kc-rcp .kc-vars').length===8&&document.querySelectorAll('#kcBook .kc-vars i.on').length===0`));
    await tapSel('#kcBook [data-rcp="fruit"]'); await sleep(250);
    check('…with no stars, tapping a recipe starts it straight away (no picker)', await ev(`KC.view==='play'&&KC.run&&KC.run.v===null&&$('#modal').classList.contains('hidden')`));
    await ev(`kcStop();kcBook()`); await sleep(100);
    // 3 stars on a recipe: the first one opens
    await ev(`P().kitchen.stars={pancakes:{easy:3,medium:0,hard:0}};save();kcBook()`); await sleep(150);
    check('⭐ 3 stars on 🥞: its first new way lights up on the card', await ev(`[...document.querySelectorAll('#kcBook [data-rcp="pancakes"] .kc-vars i')].map(i=>i.classList.contains('on')).join()==='true,false,false'`));
    await tapSel('#kcBook [data-rcp="pancakes"]'); await sleep(250);
    { const r=await ev(`({open:[...document.querySelectorAll('#modal .kc-vbtn.on')].map(b=>b.dataset.var),lock:[...document.querySelectorAll('#modal .kc-vbtn.lock')].map(b=>b.querySelector('.kc-vneed').textContent),line:KC.line})`);
      check('…tapping 🥞 opens the picker: ⭐ Classic and 🫐 Blueberry, the other two 🔒 with stars to go (3 / 6, 3 / 9)', JSON.stringify(r.open)===JSON.stringify(['pancakes:','pancakes:pcBlue'])&&r.lock.join('|')==='⭐ 3 / 6|⭐ 3 / 9', r); }
    check('…big buttons (48 px or more), and it says what to do', await ev(`[...document.querySelectorAll('#modal .kc-vbtn')].every(b=>b.getBoundingClientRect().height>=48&&b.getBoundingClientRect().width>=48)`)&&lineOk(await ev('SPK_FIXED.kcVarPick')));
    await shot('KC10-picker');
    await tapSel('#modal .kc-vbtn.lock'); await sleep(150);
    check('…a locked one does nothing but say "more stars"', await ev(`!$('#modal').classList.contains('hidden')&&!KC.run`));
    await tapSel('#modal [data-var="pancakes:pcBlue"]'); await sleep(250);
    check('…🫐 Blueberry Pancakes starts: its own title, and the toppings are blueberries', await ev(`KC.view==='play'&&KC.run.v==='pcBlue'&&/Blueberry Pancakes/.test(document.querySelector('#kcTitle').textContent)&&kcWant({run:KC.run}).top==='blueberry'`));
    await ev(`kcStop();kcBook()`); await sleep(100);
    check('🧸 a Little room unlocks at 1 / 2 / 3 stars (it plays Easy only)', await ev(`(()=>{const p=P();setBand(p,'little');const V=KC_VARIANTS.cake;p.kitchen.stars.cake={easy:2,medium:0,hard:0};const a=V.map(v=>kcVarOpen(p,v)).join();setBand(p,'normal');p.little.lock=false;const b=V.map(v=>kcVarOpen(p,v)).join();delete p.kitchen.stars.cake;return a==='true,true,false'&&b==='false,false,false';})()`));

    // play every variant (each at one level, so every recipe's three are played on 🐣, 🌟 and 🧠)
    await ev(`(()=>{const p=P();KC_RECIPES.forEach(r=>{p.kitchen.stars[r.id]={easy:3,medium:3,hard:3};});save();})()`);
    const runs={}, said=[], KC_LVLS_T=['easy','medium','hard'];
    for(const v of await ev('KC_VAR_IDS')){
      const V=await ev(`(V=>({rid:V.rid,i:V.i,want:V.want}))(KC_VAR_OF['${v}'])`), lvl=KC_LVLS_T[V.i];
      await ev(`closeModal();KC_TEST_SEED='v198-${v}';kcStart('${V.rid}','${lvl}',null,null,'${v}')`); await sleep(250);
      const o={seen:[],lines:[]}; await playAll(o);
      o.dish=await ev(`(d=>d&&d.v==='${v}'&&d.lv==='${lvl}'?d:null)(P().kitchen.dishes.slice(-1)[0])`);
      o.xml=!!o.dish&&await ev(`(d=>${xmlOk('kcDishG(d)')}&&${xmlOk('DECOR.dish.d({dish:d})')})(P().kitchen.dishes.slice(-1)[0])`);
      o.end=await ev(`endBoxOpen()&&document.querySelector('#modal').textContent.includes(KC_VAR_OF['${v}'].name)`);
      o.miss=await ev('KC.run?KC.run.miss:-1'); o.want=V.want; o.lvl=lvl;
      o.lines.forEach(l=>said.push([v,l]));
      runs[v]=o;
      if(V.i===1) await shot(`KC10-${v}-end`);
      await sleep(400); await ev(`(b=>b&&b.click())(document.querySelector('#modalBtns .nav-back'))`); await sleep(120);
    }
    const R=Object.entries(runs);
    check('every variant plays right through (24 recipes, no misses), with its name on the end box', R.every(([v,o])=>!o.stuck&&o.miss===0&&o.end&&o.seen.length>0), R.filter(([v,o])=>o.stuck||o.miss||!o.end).map(([v,o])=>[v,o.lvl,o.stuck,o.miss,o.end]));
    check('…each dish remembers its variant and draws as valid XML', R.every(([v,o])=>o.dish&&o.xml), R.filter(([v,o])=>!o.dish||!o.xml).map(([v])=>v));
    check('…every prompt is spoken cleanly (no emoji, 20 words at most)', said.every(([v,l])=>lineOk(l)), said.filter(([v,l])=>!lineOk(l)));
    const D=v=>(runs[v]&&runs[v].dish)||{f:[],c:[]}, prep=['apple','pear','peach','banana'];
    check('🥗 the fruit variants: only their own fruit goes in the bowl', ['berryBowl','tropical','melonBasket'].every(v=>{const p=runs[v].want.pool, f=D(v).f;return f.some(k=>p.includes(k))&&f.every(k=>p.includes(k)||prep.includes(k));}), ['berryBowl','tropical','melonBasket'].map(v=>D(v).f));
    check('🥞 the pancakes: their own topping on top', ['pcBlue','pcChip','pcSmile'].every(v=>D(v).c.length&&D(v).c.every(t=>t.k===runs[v].want.top)), ['pcBlue','pcChip','pcSmile'].map(v=>D(v).c.map(t=>t.k)));
    check('🥪 the sandwiches: their own filling inside', ['grilled','club','bear'].every(v=>D(v).f.includes(runs[v].want.fill)), ['grilled','club','bear'].map(v=>D(v).f));
    check('🍕 the pizzas: their own topping on it', ['heartPizza','veggiePizza','sunPizza'].every(v=>D(v).c.some(t=>t.k===runs[v].want.top)), ['heartPizza','veggiePizza','sunPizza'].map(v=>D(v).c.map(t=>t.k)));
    check('🍲 the soups: their own vegetable in the pot', ['tomatoSoup','pumpkinSoup','noodleSoup'].every(v=>D(v).f.includes(runs[v].want.veg)), ['tomatoSoup','pumpkinSoup','noodleSoup'].map(v=>D(v).f));
    check('🍪 the gingerbread friends are all gingerbread friends', D('gingerFriends').f.length>0&&D('gingerFriends').f.every(k=>k==='ginger'), D('gingerFriends').f);
    check('🍨 the sundae bar: their own flavor in it', ['shake','rainbowSundae','pops'].every(v=>D(v).f.includes(runs[v].want.ice)), ['shake','rainbowSundae','pops'].map(v=>D(v).f));
    check('🎂 the cakes: candles on top (the Tall Tower 🌟 has 4 layers with chocolate)', ['berryCake','tower','topper'].every(v=>D(v).f.includes('candle'))&&D('tower').f.filter(k=>['vanilla','choc','berry','lemon'].includes(k)).length===4&&D('tower').f.includes('choc'), ['berryCake','tower','topper'].map(v=>D(v).f));
    check('🖌️ the spreads say their own word (butter, honey, pesto)', Object.entries({grilled:'butter',bear:'honey',veggiePizza:'pesto'}).every(([v,w0])=>said.some(([w,l])=>w===v&&l.toLowerCase().includes(w0))), said.filter(([v,l])=>/spread/i.test(l)).map(x=>x.join(': ')));
    check('…and the variants list grows as she makes them (all 24)', await ev(`P().kitchen.vars.length===24&&KC_VAR_IDS.every(v=>P().kitchen.vars.includes(v))`));

    // ⭐ unlocking on the end box
    await ev(`P().kitchen.stars.soup={easy:3,medium:2,hard:0};save();KC_TEST_SEED='v198-unlock';kcStart('soup','medium')`); await sleep(250);
    { const o={seen:[],lines:[]}; await playAll(o);
      check('🔓 the star that reaches 6 shows "New way to make it" with 🎃 Pumpkin Soup on the end box', !o.stuck&&await ev(`endBoxOpen()&&/Pumpkin Soup/.test((document.querySelector('#modal .kc-vunlock')||{}).textContent||'')`)); }
    await shot('KC10-unlock');
    await ev(`closeModal()`);
    // 🔁 Again keeps the variant; 🍽️ My Dishes and the room show it
    await ev(`KC_TEST_SEED='v198-again';kcStart('cookies','easy',null,null,'sprinkleCookies')`); await sleep(250);
    { const o={seen:[],lines:[]}; await playAll(o); }
    await sleep(600); await ev(`[...document.querySelectorAll('#modalBtns button')].find(b=>/Again/.test(b.textContent)).click()`); await sleep(250);
    check('🔁 Again makes the same new way again', await ev(`KC.run&&KC.run.v==='sprinkleCookies'`));
    await ev(`kcStop();kcDishes()`); await sleep(150);
    check('🍽️ My Dishes shows each dish with its own icon and name', await ev(`(b=>!!b&&b.getAttribute('aria-label')==='Sprinkle Cookies'&&b.textContent.includes('🎊'))(document.querySelector('#kcDishes [data-dish]'))`));
    await shot('KC10-dishes');
    { const r=await ev(`(()=>{const p=P(),d=p.kitchen.dishes.slice(-1)[0],n=curRoom(p).items.length;kcPutOut(d);const it=curRoom(p).items.slice(-1)[0];const ok=it.dish.v===d.v&&${xmlOk('DECOR.dish.d(it)')};curRoom(p).items.pop();save();closeModal();return ok;})()`);
      check('…🍽️ Put it out keeps the variant in the room', r); }
    // 🧊 Chef's Choice
    { const r=await ev(`(()=>{const p=P(),got=new Set();let classic=0;KC.rolls=0;KC.choice=null;for(let i=0;i<120;i++){const c=kcChoiceMake(p);KC.choice=c;if(c.v){if(!kcVarGet(c.rid,c.v)||!kcVarOpen(p,KC_VAR_OF[c.v]))return 'bad';got.add(c.v);}else classic++;}
        const sv=p.kitchen.stars;p.kitchen.stars={};let none=true;for(let i=0;i<40;i++){if(kcChoiceMake(p).v)none=false;}p.kitchen.stars=sv;return {n:got.size,classic,none};})()`);
      check('🧊 Chef\'s Choice sometimes rolls one of her unlocked new ways (and never a locked one)', r&&r.n>=8&&r.classic>=20&&r.none, r); }
    await ev(`KC.choice={rid:'pizza',lvl:'easy',twist:'silly',v:'heartPizza'};kcChoiceView(false)`); await sleep(150);
    check('…its card shows the new way\'s name and picture, and says it', await ev(`/Heart Pizza/.test(document.querySelector('#kcBook .kc-oname').textContent)&&/heart pizza/i.test(kcChoiceLine(KC.choice))`)&&lineOk(await ev('kcChoiceLine(KC.choice)')));
    await tapSel('#kcChCook'); await sleep(250);
    check('…▶ Cook it plays it with the twist', await ev(`KC.run&&KC.run.v==='heartPizza'&&KC.run.twist==='silly'`));
    await ev(`kcStop();KC.choice=null`);
    // 🛎️ orders stay classic
    check('🛎️ an order is always the classic recipe', await ev(`(()=>{kcStart('pancakes','easy',kcOrderMake(P(),false),null,'pcChip');const ok=KC.run.v===null;kcStop();return ok;})()`));
    check('an old save: no variants made yet; a dish with a variant survives a reload', await ev(`(()=>{const q=JSON.parse(JSON.stringify(P()));delete q.kitchen.vars;q.kitchen.dishes=[{id:'a',r:'cake',v:'tower',lv:'easy',f:['choc'],c:[],rim:[],at:1}];normalize(q);return Array.isArray(q.kitchen.vars)&&q.kitchen.vars.length===0&&q.kitchen.dishes[0].v==='tower';})()`));

    // 📱 an upright phone
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true}); await sleep(250);
    await ev(`closeModal();show('kitchen');kcBook()`); await sleep(200); await shot('KC10-phone-book');
    await ev(`kcVarPick(P(),kcRecipe('sundae'))`); await sleep(200); await shot('KC10-phone-picker');
    { const bad=await ev(`[...document.querySelectorAll('#modal .kc-vbtn,#modalBtns button')].filter(b=>{const r=b.getBoundingClientRect();return !(r.height>=48&&r.width>=48&&r.right<=391&&r.left>=-1&&r.bottom<=845);}).map(b=>b.dataset.var||b.textContent)`);
      check('📱 390 px phone: the picker\'s 4 buttons fit, 48 px or more', bad.length===0, bad); }
    await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
    check('stickers: 🫐 New Way Chef and 📚 Recipe Explorer (all 24)', await ev(`['chefVar','chefVarAll'].every(id=>(s=>!!s&&s.have(P())>=s.need)(STICKERS.find(s=>s.id===id)))`));
    check('Gift Story: v1.98 new ways to cook', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.98'))`));
    await ev(`KC_TEST_SEED=null;closeModal();kcStop();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;p.kitchen.stars=o.stars;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  console.log('Kitchen: ✨ polish + 🧤 Oven Mitts (v1.99)');
  {
    await ev(`closeModal();stkPaused=true;window._kcSaved=JSON.stringify({band:P().band,coins:P().coins,lock:P().little.lock,stars:P().kitchen.stars,look:P().look});setBand(P(),'normal');P().little.lock=false;LOCK.open='';KC.duo=null;TG.p2=null;
      save();applyEasy();goRoom(6);show('kitchen')`); await sleep(200);
    const step=()=>ev(`KC.run&&!KC.run.done?KC.run.steps[KC.run.i]:''`);
    const lineOk=t=>!!t&&t.split(/\s+/).length<=20&&!/\p{Extended_Pictographic}/u.test(t);
    const playAll=async()=>{
      for(let n=0;n<14;n++){
        const s=await step(); if(!s) break;
        if(s==='flip'){await ev('kcNext()');await sleep(200);continue;}
        const i0=await ev('KC.run.i'); await ev('KC.run.st.auto()');
        let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
      }
      await sleep(400);
    };
    // 🧤 the Oven Mitts
    check('🧤 Oven Mitts are in the Closet under Arm Warmers, 15 coins, 🧁 Cafe theme, with photocard tags', await ev(`(i=>!!i&&i.price===15&&themesOf('arms:ovenMitts',i).includes('cafe')&&CARD_TAGS.cute.includes('arms:ovenMitts'))(CLOSET.arms.items.find(i=>i.id==='ovenMitts'))`));
    check('…they draw as strict XML on the buddy (and show on the paws)', await ev(`(()=>{const s=mascotSVG(Object.assign({},P().look,{arms:'ovenMitts'}));return !new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror')&&s.includes('#ff7a8a');})()`));
    await ev(`P().owned.includes('arms:ovenMitts')||P().owned.push('arms:ovenMitts');P().look.arms='ovenMitts';save()`);
    const ovenRid=await ev(`KC_RECIPES.find(r=>!r.soon&&r.steps.easy.includes('oven')).id`), noOven=await ev(`KC_RECIPES.find(r=>!r.soon&&!r.steps.easy.includes('oven')).id`);
    await ev(`closeModal();KC_TEST_SEED='mitts1';kcStart('${ovenRid}','easy')`); await sleep(300); await playAll();
    check(`…wearing them for a recipe with an oven (${ovenRid}) adds "Safe hands!" to the end box`, await ev(`endBoxOpen()&&!!document.querySelector('#modal .kc-mitts')`));
    { const c=await ev(`(()=>{const e=document.querySelector('#modal .kc-mitts');if(!e)return null;const rgb=s=>s.match(/[\\d.]+/g).slice(0,3).map(Number);
        const lum=a=>{const v=a.map(x=>{x/=255;return x<=0.03928?x/12.92:Math.pow((x+0.055)/1.055,2.4);});return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];};
        let b=e,bg='rgba(0, 0, 0, 0)';while(b&&/rgba\\(0, 0, 0, 0\\)|transparent/.test(bg)){bg=getComputedStyle(b).backgroundColor;b=b.parentElement;}
        const a=lum(rgb(getComputedStyle(e).color)),z=lum(rgb(bg));return Math.round((Math.max(a,z)+0.05)/(Math.min(a,z)+0.05)*10)/10;})()`);
      check('…and its line is easy to read (contrast 4.5 or more against the box)', c>=4.5, c); }
    await ev(`closeModal();KC_TEST_SEED='mitts2';kcStart('${noOven}','easy')`); await sleep(300); await playAll();
    check(`…but not for a recipe with no oven (${noOven})`, await ev(`endBoxOpen()&&!document.querySelector('#modal .kc-mitts')`));
    await ev(`closeModal();kcStop();P().look.arms='';save()`);
    await ev(`KC_TEST_SEED='mitts3';kcStart('${ovenRid}','easy')`); await sleep(300); await playAll();
    check('…and not without the mitts on', await ev(`endBoxOpen()&&!document.querySelector('#modal .kc-mitts')`));
    await ev(`closeModal();kcStop()`);
    // 🗣️ a new way says its name first
    await ev(`KC_TEST_SEED='intro1';kcStart('pancakes','easy',null,null,'pcBlue')`); await sleep(300);
    { const l=await ev('KC.line'); check('🗣️ a new way says its name before the first prompt ("Blueberry pancakes! …", 20 words at most)', /^Blueberry pancakes! /.test(l)&&lineOk(l), l); }
    await ev('KC.run.st.auto()'); { let k=0; while(k++<60&&await ev('KC.run.i===0')) await sleep(100); } await sleep(200);
    { const l=await ev('KC.line'); check('…only once (the next prompt is plain)', !!l&&!/^Blueberry/.test(l), l); }
    await ev(`kcStop();KC_TEST_SEED='intro2';kcStart('pancakes','easy')`); await sleep(300);
    { const l=await ev('KC.line'); check('…and the classic recipe starts as before', !!l&&!/pancakes!/i.test(l.split(' ').slice(0,2).join(' ')), l); }
    check('…a line that would pass 20 words stays as it was', await ev(`(()=>{const R={v:'pcBlue'},long=Array(19).fill('word').join(' ');return kcVarIntro(R,long)===long&&R.vSaid===true;})()`));
    await ev('kcStop()');
    // 🐢 Reduce Motion follows the iPad
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]}); await sleep(150);
    { const r=await ev(`(()=>{const d=document.createElement('div');d.innerHTML='<i class="kc-ti kc-no"></i><i class="kc-slot kc-pulse"></i><svg><rect class="kc-strip"/><rect class="pc-carton"/><rect class="kc-flip kc-turning"/><rect class="kc-bubble"/></svg>';document.body.appendChild(d);
        const cs=s=>getComputedStyle(d.querySelector(s));const o={shake:cs('.kc-no').animationName,pulse:cs('.kc-pulse').animationName,strip:parseFloat(cs('.kc-strip').transitionDuration),carton:parseFloat(cs('.pc-carton').transitionDuration),turn:parseFloat(cs('.kc-turning').animationDuration),bub:parseFloat(cs('.kc-bubble').animationDuration)};d.remove();return o;})()`);
      check('🐢 with the iPad\'s Reduce Motion on, the Kitchen\'s shakes stop and its turns, lifts and bubbles are quick', r.shake==='none'&&r.pulse==='none'&&r.strip<=0.1&&r.carton<=0.1&&r.turn<=0.05&&r.bub<=0.05, r); }
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]}); await sleep(100);
    { const r=await ev(`(()=>{const d=document.createElement('div');d.innerHTML='<i class="kc-ti kc-no"></i>';document.body.appendChild(d);const n=getComputedStyle(d.firstChild).animationName;d.remove();return n;})()`);
      check('…and they still move with it off', r==='kc-no', r); }
    // ♿ every station: buttons 48 px with a name, on screen; text 14 px+; every hint 20 words, no emoji
    {
      const probe=()=>ev(`(()=>{const out=[];const W=innerWidth;
        document.querySelectorAll('#kcTools button,#kcTools [role=button],#kcStage button,#kcHint,#kcBack').forEach(b=>{const r=b.getBoundingClientRect();if(!r.width)return;
          const nm=(b.getAttribute('aria-label')||b.textContent||'').trim();
          if(r.width<48||r.height<48) out.push('small '+(b.id||b.className)+' '+Math.round(r.width)+'x'+Math.round(r.height)+' '+nm.slice(0,20));
          if(!nm) out.push('noname '+(b.id||b.className));
          if(r.right>W+1||r.left<-1) out.push('offscreen '+(b.id||b.className)+' '+nm.slice(0,20));});
        document.querySelectorAll('#kcTools *,#kcSay').forEach(e=>{if(e.children.length&&e.id!=='kcSay')return;const t=(e.textContent||'').trim();if(!t||e.closest('svg'))return;const fs=parseFloat(getComputedStyle(e).fontSize);if(fs<14)out.push('tiny '+fs+' '+t.slice(0,20));});
        document.querySelectorAll('#kcStage svg text').forEach(e=>{const t=(e.textContent||'').trim();if(!t)return;const h=e.getBoundingClientRect().height;if(h&&h<13)out.push('svgtiny '+Math.round(h)+' '+t.slice(0,20));});
        return out;})()`);
      const hints=()=>ev('(()=>{const o=[];const t0=window.tell;window.tell=x=>o.push(String(x));try{KC.run.st.hint&&KC.run.st.hint();}catch(e){o.push("ERR "+e.message);}window.tell=t0;return o;})()');
      const bad=[], seen=new Set(); const LV=['easy','medium','hard'];
      const rids=await ev('KC_RECIPES.filter(r=>!r.soon).map(r=>r.id)');
      for(const [w,h,m,sh] of [[1180,820,false,0],[390,844,true,1]]){
        await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:m}); await sleep(250);
        for(let i=0;i<rids.length;i++){ const L=LV[(i+sh)%3];
          await ev(`closeModal();KC_TEST_SEED='a11y-${rids[i]}-${L}';kcStart('${rids[i]}','${L}')`); await sleep(300);
          for(let n=0;n<14;n++){
            const s=await step(); if(!s) break; seen.add(s);
            const hs=await hints(); if(!hs.length) bad.push(`${w} ${rids[i]}/${L} ${s}: no hint`); hs.forEach(t=>{if(!lineOk(t)||/^ERR/.test(t))bad.push(`${w} ${rids[i]}/${L} ${s} hint: ${t}`);});
            (await probe()).forEach(x=>bad.push(`${w} ${rids[i]}/${L} ${s}: ${x}`));
            if(s==='flip'){await ev('kcNext()');await sleep(200);continue;}
            const i0=await ev('KC.run.i'); await ev('KC.run.st.auto()');
            let k=0; while(k++<90&&await ev(`!!KC.run&&!KC.run.done&&KC.run.i===${i0}`)) await sleep(100);
          }
          await sleep(300); await ev('closeModal();kcStop()');
        }
      }
      await send('Emulation.setDeviceMetricsOverride',{width:1180,height:820,deviceScaleFactor:1,mobile:false}); await sleep(200);
      const all=await ev('Object.keys(KC_STATIONS).filter(k=>!["secret","guess"].includes(k))');
      check(`♿ every station on a tablet and a phone (${seen.size} kinds): 48 px buttons with names, on screen, 14 px text, and a short hint with no emoji`, bad.length===0, bad.slice(0,8));
      check('…the play-through above reached every station', all.every(k=>seen.has(k)), all.filter(k=>!seen.has(k)));
    }
    check('Gift Story: v1.99 Oven Mitts', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.99'))`));
    await ev(`KC_TEST_SEED=null;closeModal();kcStop();{const o=JSON.parse(window._kcSaved),p=P();setBand(p,o.band);p.coins=o.coins;p.little.lock=o.lock;p.kitchen.stars=o.stars;p.look=o.look;}LOCK.open='';save();applyEasy();roomNo=1;show('room')`);
  }
  // 🐶 Content Pack 7 (v1.100): the Dino Pup squishy + two free framed photos of the family's dogs
  console.log('Content Pack 7: 🐶 Dog Friends (v1.100)');
  {
    await ev(`closeModal();stkPaused=true;window._p7=JSON.stringify({coins:P().coins,squish:P().fid.squish,easy:P().easy,lock:P().little.lock});P().little.lock=false;P().easy=false;P().coins=0;save();applyEasy();goRoom(1);show('room')`); await sleep(200);
    const ph=['photoHusky','photoDogs'];
    check('two photos: free, for the wall, a theme chip, not prizes, strict XML', await ev(`${JSON.stringify(ph)}.every(k=>{const d=DECOR[k];return d&&d.price===0&&d.wall&&!d.award&&themesOf('decor:'+k,d).length&&!/NaN|undefined/.test(d.d())&&!new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg">'+d.d()+'</svg>','image/svg+xml').querySelector('parsererror');})`));
    const jpg=await ev(`Object.values(PHOTOS)`);
    check('the photos are small JPEGs kept in the code (under 30 KB each)', jpg.length===2&&jpg.every(u=>/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(u)&&Buffer.from(u.split(',')[1],'base64').length<30000));
    // walk the JPEG's parts: no APP1-APP15 (camera, place, thumbnail) and no comment
    const parts=u=>{const b=Buffer.from(u.split(',')[1],'base64'),out=[];let i=2;while(i<b.length&&b[i]===0xFF){out.push(b[i+1]);if(b[i+1]===0xDA)break;i+=2+b.readUInt16BE(i+2);}return out;};
    check('…with no camera or place details inside', jpg.every(u=>{const m=parts(u);return m.includes(0xDA)&&!m.some(x=>(x>=0xE1&&x<=0xEF)||x===0xFE);}), jpg.map(parts));
    check('…and they really load as pictures', await ev(`Promise.all(Object.values(PHOTOS).map(u=>new Promise(r=>{const i=new Image();i.onload=()=>r(i.naturalWidth>=300);i.onerror=()=>r(false);i.src=u;}))).then(a=>a.every(Boolean))`));
    await ev(`enterDecorate();document.querySelector('[data-dt=shop]').click()`); await sleep(200);
    check('both are near the front of the Shop, marked Free', await ev(`(t=>${JSON.stringify(ph)}.every(k=>{const b=t.find(x=>x.dataset.buy===k);return b&&t.indexOf(b)<8&&b.querySelector('.tp').textContent==='Free';}))([...document.querySelectorAll('#decoGrid [data-buy]')])`));
    await shot('P7a-shop');
    for(const k of ph){await ev(`document.querySelector('#decoGrid [data-buy=${k}]').click()`); await sleep(120);}
    check('with 0 coins, a tap hangs each one on the wall (no question, no coins)', await ev(`document.querySelector('#modal').classList.contains('hidden')&&P().coins===0&&${JSON.stringify(ph)}.every(k=>P().room.items.some(i=>i.type===k&&i.placed)&&!!document.querySelector('#roomSvg .deco image[href^="data:image/jpeg"]'))`));
    await ev(`(()=>{const R=P().room.items;R.find(i=>i.type==='photoHusky').x=360;R.find(i=>i.type==='photoHusky').y=300;R.find(i=>i.type==='photoDogs').x=560;R.find(i=>i.type==='photoDogs').y=290;exitDecorate();renderRoom();})()`); await sleep(200); await shot('P7b-room');
    check('📷 a picture made from the room keeps the photo (its colors reach the canvas)', await ev(`new Promise(r=>{const d=DECOR.photoDogs,[x,y,w,h]=d.box.split(' ').map(Number);const i=new Image();i.onload=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(i,0,0,w,h);const q=g.getImageData(w/2-60,h/2-30,120,60).data,s=new Set();for(let k=0;k<q.length;k+=4)s.add(q[k]+','+q[k+1]+','+q[k+2]);r(s.size>200);};i.onerror=()=>r(false);
      i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+d.box+'" width="'+w+'" height="'+h+'">'+d.d()+'</svg>');})`));
    // the squishy
    check('the Dino Pup squishy costs 20 and is in the squishy list', await ev(`SQUISHIES.dinoPup.price===20&&FID.squish.list.dinoPup===SQUISHIES.dinoPup`));
    await ev(`window.sq=(t,id,u,v)=>{const r=sqc.getBoundingClientRect(),g=SQ.geo;sqc.dispatchEvent(new PointerEvent(t,{pointerId:id,bubbles:true,clientX:r.left+g.cx+u*g.R*g.sx,clientY:r.top+g.cy+v*g.R*g.sy}));};
      show('fidget');setFidTab('squish');P().fid.squish='dinoPup';SQ.dents=[]`); await sleep(500); await shot('P7c-squish');
    const px=()=>ev(`(()=>{const g=SQ.geo,k=sqc.width/sqc.getBoundingClientRect().width;return [...sqc.getContext('2d').getImageData(Math.round((g.cx+0.3*g.R*g.sx)*k),Math.round((g.cy+0.42*g.R*g.sy)*k),1,1).data];})()`);
    const flat=await px();
    check('its puppy face is tan, inside the green hood', flat[0]>flat[1]&&flat[1]>flat[2]&&flat[0]>200, flat);
    await ev(`sq('pointerdown',71,0.3,0.42)`); await sleep(700); const dent=await px(); await shot('P7d-squish-dent');
    check('pressing the face shows a dent on top of it, warm brown and not green', flat[0]-dent[0]>25&&dent[0]>dent[1]+15, [flat,dent]);
    await ev(`sq('pointerup',71,0.3,0.42)`); await ev(`sq('pointerdown',72,0,-0.6)`); await sleep(600); await shot('P7e-squish-top'); await ev(`sq('pointerup',72,0,-0.6)`);
    await ev(`(()=>{const p=P(),o=JSON.parse(window._p7);p.coins=o.coins;p.fid.squish=o.squish;p.easy=o.easy;p.little.lock=o.lock;p.room.items=p.room.items.filter(i=>!/^photo/.test(i.type));SQ.dents=[];save();applyEasy();show('room');goRoom(1);})()`);
    check('Gift Story: v1.100 Dog Friends', await ev(`(g=>!!g&&g.news.length>=2)(GIFT_TIMELINE.find(g=>g.v==='1.100'))`));
  }
  console.log(`\n${ok} passed, ${bad} failed`);
  console.log(errors.length?'CONSOLE ERRORS:\n'+errors.join('\n'):'No console errors');
  ws.close(); ch.kill(); setTimeout(()=>{try{fs.rmSync(prof,{recursive:true,force:true});}catch(e){} process.exit(bad||errors.length?1:0);},800);
})().catch(e=>{console.error('TEST CRASHED',e);console.log(errors.join('\n'));ch.kill();process.exit(2);});
