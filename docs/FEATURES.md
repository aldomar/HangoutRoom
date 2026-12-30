# Feature notes

How each feature works, its hooks, and its own rules (saved ids, what the smoke test checks). Moved out of `CLAUDE.md`
on 2026-12-03 (text unchanged). **Read the entry for a feature before changing it, and update it after.** Search for the
feature's name or its file number.

- Drawings live in IndexedDB (`hangoutRoomArt`, through `ArtStore` in section 1), with a localStorage fallback
  (`hangoutRoom.art`). A poster is a room item `{type:'poster', art:<drawing id>}`. Backups carry drawings in an `artwork` list.
- A photocard is a small recipe `{id, no, at, look, stage, frame, title, name, s, bonus?}` in `profile.cards`, drawn by `cardSVG()`.
  Stage, frame and bonus ids are saved (`owned` uses `stage:id` / `frame:id`): never rename them. Small cards are drawn
  with `flat` (no `#fuzz` filter).
- Soccer: one canvas drawn by the main loop only while `cur==='soccer'`. Goal coordinates are `u` (-0.5..0.5 across)
  and `v` (0..1 up). Each level has its own original keeper: Easy = Mochi (cat), Medium = Boo (ghost), Hard = Flap (bat).
  The keeper picks its dive once, when she kicks (`socShoot`): one roll for guess right (`read`), stay in the middle (`stay`) or a side.
  Since v1.56 a curve and a hard flick lower `read` (`CURVE_SKILL`, `socSkill`), and a curve can send it the wrong way (`shot.fooled`,
  "Curve ball! 🌀"); tuned so a 5/5 against Flap is about 1 in 20–60 with great curved shots (straight shots stay as they were).
  Level ids `easy/medium/hard` are saved: never rename them. A perfect 5/5 gives that level's trophy once
  (`TROPHIES`, `giveTrophies()`): a room item `trophyBronze` / `trophySilver` / `trophyGold`. Decorations with
  `award:1` are prizes and never appear in the Shop.
- Be the Keeper (since v1.24, `27-keeper.js`): the Soccer screen's ⚽ Kick / 🧤 Keep buttons set `soccer.mode` (remembered).
  `drawSoccer()` hands over to `drawKeep()` in Keep mode, and the canvas pointer handlers to `kpDown/kpUp`; both modes share
  `socField`, `socNet`, `socPosts` and `ballPos` (section 13). Strikers: Easy = Hop (frog), Medium = Bolt (robot), Hard = Zip (fox).
  Shots come from fixed lists (`KEEP_SHOTS`, 15 per level, 5 per match, taken in turn; the smoke test proves each is
  saveable). The match runs from the main loop only (no timers). Her buddy is drawn once into a small canvas (`kpArt`),
  so the `#fuzz` filter isn't redrawn every frame. A 5/5 gives that level's glove once (`giveGloves()`): `gloveBronze` /
  `gloveSilver` / `gloveGold` (`award:1`), placed in the **Backyard** (`p.room3`) at their `TROPHY_SPOTS`. Glove ids are saved.
- Brain Games (since v1.25, `28-brain.js` + `29-brain2.js`): the Backyard chalkboard (`data-hot="brain"`) opens `scr-brain`.
  A game is one `BRAIN_GAMES` entry `{icon, name, desc, color, puzzles{easy,medium,hard}, start(pz, lvl, idx)}`; `start` fills
  `#brQ` and `#brBoard` and calls `brWin()` when solved (`brOops(el)` for a wrong try). Puzzle ids are `<game>:<e|m|h><n>`
  (`brId`), made from the place in the list, and saved in `brain.solved`: never reorder or remove puzzles, add new ones at
  the end of a level. All puzzles are fixed (Memory boards use a shuffle seeded by the id). The smoke test checks every
  answer, choice list, pair set and picture. Number Pop's bubbles are `.nbub` (`.bub` is the pop-it's).
  Since v1.33 there are 5 games (+ `train`, `word` in `35-brain3.js`), since v1.34 7 (+ `bake`, `facts` in `36-brain4.js`), since v1.90 8 (+ `search` in `77-wordsearch.js`);
  a new game id must also go in `normalize()`'s list (`brG` in 06). A fact card is unlocked by its puzzle id in
  `brain.solved`. `BR_MENU_EXTRA` adds HTML under the menu's games; a game's optional `winExtra()` adds to its win box. Brain Champ counts only the first 3 games. Bonus photocards (`c.bonus`) can't be deleted.
- Stage: the marquee (`stageMarquee()` in 04) hangs on the Cozy Loft's wall since v1.12 (it was above the closet), right above the 🎹 keyboard since v1.47. Songs are generated from small text recipes in `SONGS` (scale, chords, melody, drum patterns). `buildSong(id, level)`
  turns a recipe into audio events and a fixed note chart (no randomness). Song time comes from the audio clock
  (`stSongT()`), so taps line up with what she hears. Song ids `starlight/bats/sugar` (and since v1.26 `neon/clap/dino/rocket/lullaby`, in `30-songs2.js`) and level ids are saved: never rename them.
  `SONG_IDS` is made when 14 loads, so a song file must push its new ids onto it. A new song must pass the smoke test's chart rules
  (55–75 s long, Easy < Medium < Hard notes, so keep 3–4 melody notes in most bars). Encore! is pinned to the first 3 songs.
  Leaving the app mid-song pauses it (since v1.74): `stPause` → `#stgPause` ▶ `stGo` → a 3-2-1 → `stCountDone`; `STG.paused` keeps the audio
  clock suspended (`ac()` checks it) and `stUnpause()` drops the queued notes when she leaves instead.
  3 stars on Hard gives the Golden Mic (`goldenMic`, `award:1`) once (`stage.mic`). Background music pauses during a song.
- Level bands (since v1.69, section 64): each room has `p.band` 🧸 little / 🐣 easy / ⭐ normal / 🔥 challenge, picked by a grown-up in the New Room box,
  ✏️ Change Room and ⚙️ Settings → Level (behind `askPin`), shown as icons and names only (no ages). `p.easy` stays saved and follows it
  (on for little and easy), so code keeps reading `p.easy`; always read the band through `bandOf(p)` (Easy mode wins if they disagree) and change
  it through `setBand`. Becoming Challenge sets every game with no progress yet to Medium (`bandFresh`). Brain Games 🎲 Free Play's +2 only pays
  at the band's level or above (`bandThink`), otherwise `fpPay`. Band ids are saved: never rename them. The first-time setup shows only when
  `!settings.setupDone` and there are no rooms; `roomModal(p, then, back)` takes the setup's next step. Restoring counts as set up.
- 🧸 Little mode (since v1.71, section 66): `p.little.lock` (on for Little rooms; `setBand` turns it on going to Little and off leaving it;
  a switch in Settings → Level). While `lockOn()`, `show()` sends any screen not in `LOCK_SCREENS` to the room (the rooms list too,
  so Back never leaves and `lockStart()` reopens into it), `goRoom`/the room tabs keep to `LOCK_ROOMS`, `handleHot` wiggles anything not in
  `LOCK_HOTS` (the desk opens 🧸 Play instead of the Art Desk, with a Play sign; the corkboard has no sign), games open on Easy, and CSS under `body.locked` hides the rest (non-Easy level tabs, duels, Tricks, Derby, 📅, rename, Runway).
  **A new screen or hotspot is locked out by default**; add it to `LOCK_SCREENS`/`LOCK_HOTS` only if it's right for a 3-year-old, and hide its
  harder tabs under `body.locked`. Unlocking (hold 🔒 3 s, then `lockCheck`: the PIN, or with no PIN 4 numbers written as words, v1.88) lasts until 🔒 Lock or the app reopens (`LOCK.open`, never saved).
- Spoken instructions (since v1.70, section 65): `speakLine()` names where she is (screen + tab/mode/view/puzzle) and its line. `spkCheck()` runs
  after every tap (the Read to me click listener in 34, which now says a button's name just after the tap, unless a place's line was said) and
  after `show()`; it speaks when the place changed and `spkAuto()` (Read to me on, sound on, no song or loop). `tell(t)` says one-off lines the
  same way (`say()`, a visitor's wish, `brOops`, `brHint`, Code Lab's oops). The 🔊 button always speaks. **A new screen, tab, mode or Brain game
  needs a line in `speakLine`/`BR_SPEAK`** (the smoke test checks every one: no emoji, 20 words at most, 30 for a puzzle). Speech is slower
  (`spkRate`, 0.8) in Little and Easy rooms.
- Easy mode (per profile, `p.easy`): `applyEasy()` puts `easy` on `<body>` while that room is open; CSS under `body.easy`
  makes things bigger and hides tips. The pink room labels (`sign()`, class `sign`) only show under `body.easy` (since v1.12). Shop grids go through `easySort()`, `poorCls()` and `priceTag()`; buying goes through
  `tryBuy`/`buyConsumable`, which switch to the short Easy buy box. New shops should use the same helpers.
- Grown-up PIN: wrap a guarded action in `askPin(fn)` (it runs `fn` straight away when no PIN is set).
  Room colours (`ROOM_COLORS`) and badges (`ROOM_BADGES`) are saved ids: never rename or remove them.
- Hair (since v1.11) is a style (`CLOSET.hair` item, `hair:<id>`) plus a colour (`HAIR_COLORS`, owned as `hairc:<id>`,
  bought once for all styles). Hair items take `d(f, line, H)` and an optional back layer `b(f, line, H)`, where `H` is the colour.
  Old swoop ids (`swoopPurple` …) live on in `LEGACY_HAIR`; always read hair through `hairIds(look)`.
- Shelves (since v1.11): a wall decoration with `shelf:{w, top}`. Dropped items snap onto a shelf top, and dragging a
  shelf carries its riders (`onShelf`, `snapToShelf` in 09). Since v1.79 a shelf can have several tops (`shelf.tops`, read through
  `shelfTops(S)`; keep `top` too), like the Basement's Trophy Case. The room draws the wall and wall furniture, then flat items,
  then wall items (both in `R.items` order; touching one moves it to the end with `toFront(R, it)`, v1.31), then one
  layer sorted by floor position `y` (since v1.39): standing items, the room's own floor furniture, the buddy (y 604),
  the pet bed and gifts. Equal `y` keeps list order, so the last touched wins a tie.
- Room depth (since v1.39): `furniture(split)`, `loftFurniture(split)` and `yardFurniture(split)` return `{wall, floor:[{y, h}]}`
  with `split` (and the whole picture as text without it). A new built-in piece that stands on the floor goes in `floor`
  with the `y` of its feet; wall pieces stay in `wall`. Floor pieces, the buddy, pet and gifts are wrapped in `.fixed`,
  which fades and lets taps through while decorating.
- Six rooms (Loft since v1.10, Backyard since v1.23, Studio since v1.40, Basement since v1.79, Kitchen since v1.91): `roomNo` (1 = `p.room`, 2 = `p.room2`, 3 = `p.room3`,
  4 = `p.room4`, 5 = `p.room5`, 6 = `p.room6`), `curRoom(p)` for the room on screen, `rooms(p)` for all six and `allItems(p)` for every item. My Stuff (items with `placed:false`) is shared
  between rooms; placing a stored item moves it into the room on screen. New code that adds or finds room items must use
  these, not `p.room` directly (prizes like trophies still go to `p.room`). Back goes any other room → room → profiles.
- Getting around (since v1.40, `41-studio.js`): her room is the hub. `ROOM_MAP` lists every room with the room it hangs off
  (`from`) and the way (`dir`: up/down/left/right) plus its place on the map (`col`, `row`). That gives the arrow tabs
  (`#roomTabs`, HTML over the room picture, so decorations can't cover them; hidden while decorating) and the 🗺️ house map
  (`#mapBtn` in the top bar). A new room = one `ROOM_MAP` entry + its drawing in `renderRoom`. Her window (`data-hot="window"`)
  is a shortcut to the Backyard; Soccer opens only from the Backyard's goal. Since v1.91 the Kitchen is ⬅️ of her room and the
  Backyard hangs off the Kitchen (`from:6`), so the window keeps every room one tap away; map columns aren't saved and can move.
- Studio (since v1.40): nothing built in (`studioFurniture` is empty). `studioStart()` gives it her room colour's wall on the
  first visit. The free Built-in Shelf (`builtShelf`, `first:1` = listed first in the Shop) is the built-in option;
  `buyConsumable` skips the question for price 0 and `priceTag` says Free.
- Two-player games (since v1.42, `43-together.js`): a 👯 button in Soccer (`data-duo` tab), Memory Match (a `#brTabs` tab) and the top of the Brain Games menu (`BR_MENU_TOP`) and
  the Stage tabs opens `tgPick` (another room or 👤 Guest; `TG.p2` lasts until the app closes). Hooks: `drawSoccer`/the Soccer canvas
  pointer handlers hand over to `tgDraw`/`tgDown`/`tgMove`/`tgUp` while `TGS.on`; the kicker uses `socAim()` (the ⚽ Kick swipe maths,
  shared). The Stage's `duo` level (`STG_LEVELS.duo`: Medium chart, Easy timing; lane 0 = player 1) is used while `TGT.on` and is never
  saved; `stFinish` hands over to `tgStageEnd`. Memory for 2 is the Brain Games view `duo` (`#brDuo`). Two-player games must never
  change bests, trophies, gloves, stars, `brain.solved` or `stats.matches`; they pay through `tgPay` only.
- Free Play + Puzzle of the Day (since v1.43, `44-freeplay.js`): a maker turns a seed into a puzzle in the game's own format
  (`brRand`, so the same seed = the same puzzle) and its `ok()` checks it with the same rules as the fixed puzzles (the dice roll
  again if not). Made-up puzzles are opened through hooks: `brPuzzle(g, l, idx, fz)` with `BR.free` (shuffles use `brKey`),
  `mzStart(i, free)` with `MZ.free`/`mzCur()`, `clOpen(lvl, idx, free)` with `CL.free`/`clPz()`; their wins go to `fpBrainWin`,
  `fpMazeWin`, `fpCodeWin`. They are never saved and never change `brain.solved`, `maze.solved`, `code.solved` or level bonuses.
  🎲 is in `FP_BRAIN` (snack memory pop train bake, + word since v1.45; facts can't be made up), the maze bar and the Code Lab's Easy/Medium
  lists. The 📅 card (`BR_MENU_TOP`) turns through `POTD_GAMES` by the date (`fpDay()`; the smoke test sets `FP_TEST_DAY`) and
  seeds with the date. A new game that can be generated gets a `FP_MAKERS` entry (and its `ok` should also pass its fixed puzzles).
  Word Builder (since v1.45) draws words from `WB_BANK` (the owner's list); a bank word is `{bank:1, w, x, pic}` and plays through
  `wbBankStart` (Easy traces faint letters; Medium/Hard: 👀 look, ✋ hide, spell, 👀 peeks, no timer; since v1.66 the word starts hidden
  when `canSpeak()`, so she listens first). Extra letters are never in the word.
- 🧸 Little Ones' Corner (since v1.46, `46-little.js` + `47-colorbook.js`): no words needed, no scores, no wrong answers. Colors are
  saved per picture as one `'#rrggbb'` or `''` per area, by the area's place in `CB_PICS[i].areas`: picture ids are saved, so never
  rename a picture or reorder, remove or insert its areas (new pictures go at the end). Areas in one region that overlap must wind
  the same way (`cbE`/`cbC` go one way, `cbR` the other), or the overlap shows as a hole. `p.little.hung` maps a picture to its
  Gallery drawing, so hanging again updates it. No main loop: CSS animations only. Peekaboo's next round uses one `setTimeout`.
- Dance Maker (since v1.47, `48-dance.js`): a dance is 8 move codes (`h s p w b c j o`, `.` = empty, an empty beat nods); codes and
  music ids (`beat`, `loop`, `m0`-`m2`, a song id) are saved: never rename them. Moves are whole-body CSS animations (`.dm-*`, one beat
  long through `--bt`) on an `<img>` of the buddy drawn once (`dnArt`), because sleeves and arm warmers are drawn over the arms.
  Music is scheduled on the audio clock (Music Maker voices `muVoice`, or `buildSong(id,'easy').ev`); `dnTick()` runs from the
  main loop only while `DN.playing`. While playing, a tapped move is 🕺 free dance (`DN.next`). Back goes to `DN.from` (music/stage).
  The Loft's 🎤 Stage marquee hangs above the 🎹 keyboard since v1.47.
  Since v1.80 the room's 💃 Dance emote (`playEmote`, 31) dances her saved dances in turn through `rdDance()` (48): one `setTimeout` a beat
  plays its sound (the dance's own music, else the Dance Maker's, through `dnLoopOf`; a song plays its events from `first`, the 8 beats after the 2 intro bars) and puts a `.rm-*` move on `#mascotG`. The `.rm-*`
  moves are 2D and in px (SVG: no `%`, no `rotateX/Y`). `rdStop()` runs on any emote, in `show()` leaving the room, and in `renderRoom()` while
  decorating; a plain redraw keeps it going. No saved dance = the old `em-dance`. No main loop.
  Each saved dance keeps its music in `p.dance.tracks[i]` (`dnTrackNow` on 💾 save; `dnTrackId` for ▶ Load and the room). A loop is kept as a copy,
  chosen as music id `d0`-`d2` (`dnLoopSrc`); those ids are saved in `p.dance.music`: never rename them. A null track = the Dance Maker's music.
- 📻 The boombox (71) is the one decoration that catches taps outside Decorate (`#roomSvg .deco .bb`); `.deco` lets taps through.
- I Spy (since v1.49, `50-ispy.js`): the 🔍 `#spyBtn` (right of 🌙) puts `spying` on `<body>`: the `#spyCard` clue card takes the top
  bar's place and the room tabs, 📷 and emotes hide. While `SPY.on`, the room's click handler hands taps to `spyTap` (nothing opens),
  `show()` to another screen and Back end it, and `renderRoom` adds `spyDark()` at night. Things to spy are found in the drawn room:
  every `.deco` plus the `[data-hot]` pieces named in `SPY_FURN` (a new built-in hotspot that should be spied needs an entry), minus
  anything hidden or under 22 px (`spySeen`, by `elementFromPoint`). ⭐⭐⭐ hints use theme chips through `SPY_THEME_WORDS` (a new
  theme chip needs words there; the smoke test checks). Nothing about a round is saved except the totals and `spy.rooms`. No main loop.
- New things to buy (since v1.50, `51-spend.js`): pet homes are owned as `pethome:<id>` and drawn under the pet where the cushion
  (`petBed()`) was; they stay inside the pet's spot and low on the left, where the buddy's feet are. Stage backdrops are owned as
  `backdrop:<id>` and drawn once into a hidden canvas (`BD`), then copied each frame, so a new backdrop costs nothing per frame.
  Home and backdrop ids are saved: never rename them. A **standing** decoration with `shelf:{w, top}` (a pedestal) carries what sits on
  it like a wall shelf; `rideY()` (09) sorts riders just in front of it, and `snapToShelf` never puts a shelf on a shelf.
- Runway (since v1.51, `52-runway.js`): `scr-runway` has 3 views (`data-view` cards/dress/walk). The outfit for a show is a copy (`RW.look`);
  her `p.look` changes only through 👗 Wear it home (`rwWearHome`, owned pieces only), and 👜 borrowing never touches `p.owned`. A piece
  matches a card when its theme chips (`themesOf`) share one with `card.th`, so new themed clothes count automatically; every themed card
  needs matching clothes in 3+ tabs (the smoke test checks). Card ids are saved in `runway.cards`: never rename them; add new cards at the
  end. The walk is one-time CSS animations on a picture of the buddy drawn once (like the Dance Maker) and a few `setTimeout`s; `show()`
  to another screen and Back call `rwStop()`. Coins +3 a show, `RW_DAILY` 15 a day. No main loop.
- Trick Shots (since v1.53, `54-tricks.js`): `soccer.mode` `trick` (`socTrick()`); `renderSoccer`, `drawSoccer` and the canvas pointer handlers hand
  over like 🧤 Keep. No keeper; the 3 keepers cheer at the side or stand as a wall. A trick is a `TRICKS` recipe: targets `{k, u, v, r, mu/mv}`
  (star, hoop, balloon, bell, bathoop), an optional `wall{e, u0, u1, h}` checked where the ball passes it (`trAtWall`, the same path as
  `ballPos`), `order`, and `sol` (one working shot per target: the smoke test proves them and they draw the 💡 hint). `trJudge()` holds the
  rules with no drawing. Trick ids `t1`… are saved: never rename them; new tricks go at the end. All 12 = `trickStar` (`award:1`) in the Backyard.
- Pet play (since v1.54, `55-petplay.js`): 🙈 and 🎾 at the top of the pet menu. While `PP.on`, `body.petplay` hides the top bar, room tabs,
  🌙 🔍 📷 and emotes; `#ppCard` takes the top bar's place; the room's click handler hands taps to `ppTap`; `show()` to another screen and Back
  call `ppEnd`; `renderRoom` ends with `ppRedraw()` so a redraw keeps the game. Hiding spots are found in the drawn room (standing `.deco`s
  and `.fixed` floor pieces, not the buddy, pet, gift or visitor, at least 60×50); the pet is drawn just before the spot in the SVG and
  `ppShows()` measures what peeks out with `elementFromPoint` (8–45%, Easy 16–45%). Fetch moves the toy and a runner copy of the pet with
  `requestAnimationFrame` only while they move. Toy ids (`ball bone yarn disc`, owned as `pettoy:<id>`) are saved: never rename them.
  Pet play earns hearts only (`petGive`), never coins.
- Pet walks (since v1.55, `56-walk.js`): `scr-walk` has 3 views (`data-view` pick/walk/book). A path is a `WALK_PATHS` entry of SVG strips
  (`still` sky, `far`, `mid`, `ground`, each 1000 wide and drawn twice) that CSS slides only while `.walking` is on the scene (no main loop),
  plus the sniff spot `prop`. A sniff comes after `WK_GAP` ms of walking (one `setTimeout`, cleared on letting go); new finds come first.
  Path ids, find ids (`WALK_FINDS`, `seen:1` = an animal, only said hello to) and jar keys (`jarMeadow` …, `award:1`, put in My Stuff) are
  saved: never rename them; new finds go at the end of their path. Hearts only, never coins.
- Stage Jam (since v1.52, `53-jam.js`): no new screen; `scr-stage` gets `#jamPick` (the loop picker) and `#jamStop`. `STG.state` is `jam` while
  the band plays and `jamdone` behind the cheer box; `drawStage()` hands over to `drawJam()` then, and both share `stgScene()` (backdrop,
  spotlights, beat lights) and `stgBounce()` (14). The loop is scheduled on the audio clock with the Music Maker's `muVoice`. Back goes
  jam → loops → songs (or the Music Maker, `JAM.from`); `stgStop()` (leaving the screen) ends a jam quietly and still pays.
  Sound ids (`sparkle pluck toot`) are saved: never rename them. Song stars and bests never change in a jam.
- Garden (since v1.48, `49-garden.js`): the Backyard shed opens `scr-garden` (6 plots, a seed tray). A plant grows one step a day by
  itself from the device date (`fpDay()`, so the smoke test sets `FP_TEST_DAY`): seed, sprout, bud, ready. It never wilts; `plot.step`
  keeps the biggest step reached, so a date that goes back never shrinks it. Watering is only sparkles (nothing saved). Picking pays
  `GD_COINS` (3); the first of a kind puts its pot (`pot<Name>`, `award:1`, a theme chip + 🌳 Outdoor) in the Backyard. Seeds to buy are
  owned as `seed:<id>`. Seed ids and pot keys are saved: never rename them; new seeds go at the end of `GD_SEEDS`. No main loop.
- Ball Field (since v1.60, `59-ballfield.js`): one canvas `#bfCv` drawn by the main loop only while `cur==='ball'`; the view is from behind
  home plate, field points (x across, z out to the fence = 1) go through `bfPt()`, and the static background is drawn once per size into `BF.bg`.
  Her buddy is an SVG over the canvas (`#bfMascot`, with a CSS-swung bat). Batting: tap = the pitch, tap again = swing; `bfJudge(level, d)`
  holds the timing rules (home run / hit / foul / miss) with no drawing. 6 pitches, no strike-outs, no timer. Pitches are fixed lists
  (`BAT_PITCHES`, taken in turn). `p.ball.mode` is `bat` (later also `catch`, `derby`); mode, level and prize ids are saved: never rename them.
  A 6/6 gives `batBronze/batSilver/batGold` (`award:1`) in the Backyard. The Sticker Book's `soccer` page is named Sports since v1.60.
  🧤 Catch (v1.61, `61-catch.js`): `bfMode()` picks the game; `renderBall`, `drawBallField` and the canvas pointer handlers hand over to
  `ctNewGame`/`ctDraw`/`ctDown`… The view is from the outfield (z = 0 her catch line, z = 1 home), `ctPt` maps `u` (-1..1) through `g.k`,
  which keeps the buddy on screen. Hits are fixed lists (`CATCH_HITS`, 15 per level, 5 a game); `ctCanCatch` must hold for every hit from
  either side (the smoke test checks). A 5/5 gives `pennantBronze/pennantSilver/pennantGold` (`award:1`, `wall:1`) on the Backyard fence.
  🎯 Home Run Derby (v1.62, `62-derby.js`): mode `derby`; the batting view, Pip only, the level tabs hidden (`#bfTabs.derby`) and the
  `#hrBar` challenge bar (Trick Shots' `.tr-*` classes) instead of the scoreboard. A swing is `a` (timing, `hrAim`) and `l` (tap height,
  `hrLoft`); the ball follows `hrPath(a, l, e)`. A `DERBY` challenge is `{id, icon, name, say, sol{a, l}, t:[{k, e}]}`: each target sits
  at place `e` on the `sol` path (`hrTgt`), so `hrJudge(ch, a, l, ease)` always passes `sol` (the smoke test checks every one, and that
  enough nearby swings work). Challenge ids `d1`… are saved in `ball.derby.done`: never rename them; new challenges go at the end.
  All 12 = `goldenBall` (`award:1`) in the Backyard.
  Since v1.63 Medium and Hard are tougher: the help ring (Batting's circle, Catch's landing ring) shows fully only on Easy and in Easy
  mode, fades in late on Medium, and never shows on Hard. Catch on Medium/Hard (`depth:1`, `ctDepth()`) adds `v` (0..1, `CT_ZMAX` in
  toward home) to every hit and to the buddy (`CT.bv`/`CT.tv`; `ctFinger` reads the finger's height on the grass); distances go through
  `ctDist` (a run in costs `CT_VU` of a run across), and `ctCanCatch(lvl, fu, fv, hit)` must hold from all 4 corners.
  Since v1.68 every hit must pass `ctHitOk(lvl, hit)` (inside, `CT_KIND_MIN`, all 4 corners, 0.1–0.55 s spare on Medium/Hard), and Hard
  makes 5 fresh hits each game (`ctMakeGame(seed)`, `brRand`; `CT_SPARE` is the knob if Hard is too hard); Medium and Easy keep their fixed lists.
  Reading the ball, every level: the crack by depth (`ctCrack`, `ctTier`: CRACK!/WHACK/tok, with the word drawn by `ctWord` so it works with
  the sound off), mowed lanes from home and 3 bands near her line (drawn once in `ctBack`), and a shadow trail on Medium and Hard.
  👯 Batting Duel (v1.64, `63-ballduel.js`): the `data-duo="ball"` tab opens `tgPick('ball')`, which calls `bdStart()`. While `BDL.on`
  (`bfDuel()`), section 59 hands over: `bfLvl()` returns `BDL.lvl`, and `bfScore`, `bfResult`, `bfNext` and a tap before a pitch go to
  the `bd*` functions; the mound shows the pitcher's buddy (`#bdPitcher`) instead of Pip/Rocco/Hoot, and the pitcher picks from `#bdBar`.
  `renderBall()` and `bfStop()` end a duel (`bdOff`). The state object is `BDL` because `BD` is the Stage backdrop canvas (section 51).
  Like every two-player game it pays through `tgPay` only and never changes bests, bats or `stats.hits/homers`.
  `bfMode()` returns `bat` while `BDL.on` (v1.65), so a duel started after Catch or Derby still draws and plays as batting.
- Visitors (since v1.41, `42-visitors.js`): one friend at a time stands at `VISIT_SPOT` in whichever room is on screen
  (`visitG`, in the floor layer, `data-hot="visitor"`). A wish is `{id, who, icon, title, say, parts[]}`; a part is one line of the
  card with `have(p, R)` and `n`, built by `vInRoom`/`vWear` (theme chips, so new themed items count automatically) or the fixed
  parts `vRug vPosters vGlow vNight vYard`. `visit.cur` is the wish waiting; a new one comes only when none is waiting and
  `visit.day` (the day the last wish came true) is not today. Wish ids (`mochi1` …) and plush keys (`plushMochi` …) are saved:
  never rename them; add new wishes at the end. The smoke test proves every wish can be met with things for sale.
- Backyard (since v1.23, `26-backyard.js`): `yardBack()` draws the sky, the season and the fence; `yardFurniture()` the
  tree, the `data-hot="goal"` soccer goal (opens Soccer), the shed and the chalkboard easel (Brain Games will use it).
  Fences and grounds are `WALLS`/`FLOORS` entries with `yard:1`: Decorate lists them only in the Backyard and lists
  indoor ones only indoors (the Seasons tab shows no walls there). A fence is drawn by `YARD_FENCES[id]()`, so a new
  fence needs one there too. Outdoor decorations have `yard:1` (allowed in any room, listed first in the Backyard's Shop).
- Code Lab (since v1.13): the Loft's computer desk (`data-hot="code"`). Puzzles are text recipes in `CODE_PUZZLES`
  (map rows: `.` floor, `F` Fuzzy, `C` carrot, `*` star, `#` toy block, `~` puddle; `max` blocks; `sol` = one answer, which the smoke
  test runs; `move` = the ✨ My Move row of that answer). Blocks: arrows `UDLR`, repeats `2 3 4`, `S` pick up a star,
  `M` ✨ run My Move (levels with `M` show the My Move row, `moveMax` blocks; My Move can't hold `M`), `Q` ❓ in front of an
  arrow = hop a puddle if one is next (since v1.14). The smoke test also proves My Move puzzles need ✨ and If puzzles need ❓,
  and every Challenge puzzle (since v1.15, ids `c1`…) needs ✨ (and ❓ when it has puddles). A level may set its own `coins`/`bonus`. `codeSim()` holds the rules with no drawing; the board is SVG moved by CSS transitions (nothing in the main loop).
  Puzzle ids (`e1`, `m1`, `h1`, `f1`, `i1` …) and level ids (`easy medium hard move if challenge`) are saved in `code.solved`: never rename them. Add new puzzles at the end of a level.
- New fidgets (since v1.16): three more Fidget Shelf tabs added through `FID` (designs owned as `slime:<id>`, `cube:<id>`,
  `marble:<id>`). `setFidTab` calls `fid2Open()`. The slime and the maze are drawn by the main loop only on their tab;
  the clicker cube is plain buttons (no loop). The maze listens to `deviceorientation` only while its tab is on screen
  (`mzSensor`), takes how the device is held at the start of a maze as flat, and turns the reading with the screen.
  A finger on the board always works too. Maze ids (`m1`…) are saved in `maze.solved`: never rename them; add new
  mazes at the end (all mazes are 9×6 text maps: `#` wall, `S` start, `G` star hole, `o` bumper).
- Seasons (since v1.17): a decoration or wall with `season:<id>` is listed in Decorate's 🍂 Seasons tab (not the Shop;
  walls show in the Walls tab too). **Seasonal things are for sale all year** (no limited-time pressure); the current
  season (from the device date, `seasonNow()`) is only listed first. `seasonWindow(n, layer)` draws the season into her
  room's window (n=1) and the Loft's window (n=2). The smoke test sets `seasonTest` to try each season.
- Sticker Book (since v1.18): the 📒 button in the room's top bar opens `scr-stickers`. A sticker is one `stk(...)`
  entry in `STICKERS` with a `need` (number, or a function for lists that grow) and `have(p)` (progress). Sticker ids
  are saved in `p.stickers`: never rename or remove them; add new ones at the end of their page. `checkStickers()` runs
  when a screen opens and every 2 s while playing; 3+ at once in the room get one box, otherwise a toast (never a box
  over a game). A new game should add a few stickers. The smoke test pauses stickers (`window.STK_TEST_PAUSE`) until
  their own checks, so other games' exact coin checks still add up.
- Pet (since v1.19): `petG(p)` is drawn by `renderRoom` at `PET_SPOT` (in front, by Fuzzy's right foot, clear of
  `TROPHY_SPOTS`) in both rooms; it's a `data-hot="pet"` hotspot. Pet kinds (`bat ghostCat cloudPup starHam`) and
  accessory ids (owned as `petacc:<id>`) are saved: never rename them. `normalize()` runs while file 06 loads, so it only
  checks types; read the pet through `petKind/petName/petHearts/petAcc`. Hearts only go up; the pet never earns coins.
  In the room, pet messages use the speech bubble (`say`), because a toast would cover the pet; since v1.79 `say(text, 'pet')`
  (`petSay`, the 🐾 pet-notice lines) puts it over the pet with its tail pointing at it (`#bubble[data-who]`), or over the buddy when there is no pet.
- Buddies (since v1.20): `BUDDIES` (`bunny bear puppy dino fox`) and `FACES` (`sparkle bright cheeky`) live in section 3,
  because `mascotSVG` draws them. Every buddy shares one body, so clothes never need a per-buddy version: a buddy only
  adds `back` (ears behind the head), `front` (over the head) and `tail` (behind the body). They are Closet
  categories `kind` and `face` (price 0); "Surprise me" never changes kind, face or fur. Old looks with no kind/face
  draw the bunny with the Sparkly face, exactly as before. Buddy and face ids are saved: never rename them.
  Never label anything "boy" or "girl"; New Room shows `STARTERS` as pictures only.
- Room tints (since v1.20): when `p.tint` is on and the room colour has a `TINTS` entry, `applyTint()` (called by
  `applyEasy()`) sets the CSS variables `--pink --pink-dk --pink-ink --purple --purple-dk --bg --panel --panel2 --line --hi`
  on `<body>`. New CSS should use these variables instead of the raw pink/purple hex values, so it tints too.
- Furniture colours (since v1.20): `furniture()` and `loftFurniture()` take the built-in pieces' colours from
  `furnC(piece)` (classic colours when `p.furn[piece]` is missing or unknown). A new built-in piece that should be
  recolourable gets a `FURN_PIECES` entry. Piece ids (`desk closet shelf curtain desk2 beams window2 lamp shed easel`) and colour ids
  are saved: never rename them.
- About (since v1.22): ⚙️ Settings → 💌 About (`scr-about`). Since v1.59 the owner's generic words ("Kids", the letter, the
  signature) are the built-in `ABOUT_DEFAULT`, so the hosted iPad/iPhone copy shows them. Anything personal (nicknames, secret,
  per-version `why` lines) goes in `web/about-local.js`, which is **git-ignored and must never be committed, read into a PR, or
  quoted on GitHub** (and so is never on GitHub Pages); `index.html` loads it right after `25-about.js`, and each field falls back to `ABOUT_DEFAULT`.
  `web/about-local.example.js` (in git) uses invented names only. **Every PR adds a `GIFT_TIMELINE` entry** for its
  version (date, icon, name, generic `why`, and a short `news` list for the ✨ What's New box). `settings.seenNew` is
  the last version whose What's New was shown; it belongs to the device, so `doRestore()` keeps it (like the PIN).
- Looks & night (since v1.27, `31-looks.js`): ⭐ My Looks in the Closet saves 4 outfits (every `look` key except `kind`, `face`, `fur`).
  Tapping the buddy shows `#emoteBar` (4 CSS emotes on `#mascotG`). 🌙 `#nightBtn` sets `p.night[roomNo]`; `renderRoom` adds
  `nightLayer()`: one masked dark layer (`pointer-events:none`) with soft light at `NIGHT_GLOW` decorations.
  Since v1.40 indoor walls have no night stars (only the windows show a starry sky); the Backyard's sky has the
  Big Dipper (`DIPPER`, 7 stars, no lines). A new lamp-like
  decoration should get a `NIGHT_GLOW` entry. Night is off while decorating.
- Gifts & layouts (since v1.28, `32-gifts.js`): a gift goes into the other profile's `gifts[]` inbox (no network) and is drawn as
  a `data-hot="gift"` pile at `GIFT_SPOT` in every room; opening adds coins or places the decoration. Posters and `award` items
  can't be given. 🏠 Layouts is Decorate's 7th tab; a layout stores item uids, so loading finds items in any room or My Stuff.
- Theme chips + dreams (since v1.29, `33-shopplus.js`): an item's themes come from `p2`, `p3` (since v1.35), `p4` (since v1.36), `p5` (since v1.58), `yard`, `dream` and `THEME_IDS`.
  **A new closet item or decoration should get a theme** (a `p2`-style field or a `THEME_IDS` entry), so the chips find it.
  Big dreams have `dream:1` and are the only items allowed above 40 coins.
- Helpers (since v1.30, `34-helpers.js`): Read to me speaks a tapped button's `aria-label`, `.tn` text or text (emoji
  stripped), or a hotspot's `HOT_WORDS` name; give icon-only buttons an `aria-label`. Snapshots copy an SVG with the
  `#gdefs` patterns into a canvas, so room drawings should not depend on CSS (labels with `.sign` are left out).
- Music Maker (since v1.38, `40-music.js`): the Loft's keyboard (`data-hot="music"`) opens `scr-music`. A loop is 72 characters
  of 0/1 (9 rows x 8 steps). Kit ids (`soft chip dreamy`) and speeds (0-2) are saved: never rename them. Notes are scheduled on the
  audio clock with the Stage's voices; `muTick()` runs from the main loop only while `MU.playing`.
- Family photos (since v1.100, `95-pack7.js`): a photo is a small JPEG kept as text in its own file (`PHOTOS.<name>`, under 30 KB as a
  picture, so its file stays under 40 KB) and shown by a `DECOR` entry through `p7Frame`. It must be a `data:` URL: a linked file would be
  missing from 📷 snapshots. **The repo and the hosted copy are public:** save a new, small copy so the camera and place details are gone
  (the smoke test checks), crop to the pet, give it the same cartoon look (scratches removed, painted patches, soft outlines), never show people, and keep names out. `photoHusky` and `photoDogs` are saved: never rename them.
- Painted squishies (since v1.100): `SQ_EXTRAS[x].skin(ctx,at,cx,cy,R,T,sx,sy)` paints on the body, under the finger dents (`front` would cover
  them); `dentAt(u,v)` on the squishy gives dents there their own colors.
