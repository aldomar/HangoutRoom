# Code map

Every file the page loads, in load order, and what is in it. Moved out of `CLAUDE.md` on 2026-12-03 (text unchanged).
Add a line here for every new `web/js` file.

- `index.html` (markup) + `web/app.css` + `web/js/`, one file per section, in order:
  1. `01-save.js` Helpers + save data (`DB`, `save`, `saveSoon`, `P()`; since v1.73 `fpDay()`, the one "today", and `dayIso`)
  2. `02-art-helpers.js` Art helpers (`st`, `starPath`, `heartPath`, `buildDefs` shared patterns and `#fuzz`/`#glow` filters)
  3. `03-mascot.js` Mascot + closet items (`FUR`, `CLOSET` by category, `mascotSVG`; mascot box is 200×270)
  4. `04-room.js` Room (`WALLS`, `FLOORS`, `DECOR` drawn bottom-centre at 0,0; `furniture()` hotspots; room box is 1000×700)
  5. `05-fidget-data.js` Fidget data (`POP_THEMES`, `SQUISHIES`, `SPINS`)
  6. `06-profiles.js` Profiles (`newProfile`, `normalize`)
  7. `07-sound.js` Sound (`SFX`, generated music, spinner hum)
  8. `08-ui.js` UI basics (`toast`, `modal`, `earn`, `tryBuy`, `buyConsumable`; since v1.67 the daily allowances `GAME_PAY`, `dayLeft`, `gameTake`, `gameEarn`, `payTips`; since v1.73 `dailyPay`)
  9. `09-screens.js` Screens (profiles, room + decorate, settings/backup, closet)
  10. `10-fidget-shelf.js` Fidget shelf (pop-it, squishy physics, spinner physics)
  11. `11-art-desk.js` Art Desk (drawing pad, stamps, gallery, posters)
  12. `12-photocards.js` Photocard Wall (`STAGES`, `FRAMES`, `CARD_TAGS`, `BONUS`, `cardSVG`, card maker, binder, pins)
  13. `13-soccer.js` Soccer Field (`KEEPERS` by level, `socShoot`, `resolveShot`, `drawSoccer`, `drawKeeper`)
  14. `14-stage.js` Stage (`SONGS`, `buildSong`, `stStart`, `stTap`, `stFinish`, `drawStage`, `giveMic`)
  16. `16-room2.js` Cozy Loft, the second room (`loftFurniture`, the `attic` wall)
  17. `17-pack1.js` Content Pack 1 (only adds entries to `CLOSET`, `DECOR`, `WALLS`, `FLOORS`, `SQUISHIES`, `SPINS`, `POP_SHAPES`, `CARD_TAGS`)
  18. `18-codelab.js` Code Lab (`CODE_PUZZLES`, `CODE_LEVELS`, `codeSim`, `clOpen`, `clGo`)
  19. `19-fidgets2.js` New fidgets: slime (`SLIMES`, `drawSlime`), clicker cube (`CUBES`, `renderCube`), marble maze (`MAZES`, `MARBLES`, `drawMaze`, `mzSensor`)
  20. `20-seasons.js` Seasons (`SEASONS`, `seasonNow()`, seasonal `DECOR`/`WALLS` with `season:'autumn'…`, `seasonWindow()`, `seasonGrid()` for the 🍂 Seasons tab)
  21. `21-stickers.js` Sticker Book (`STICKERS`, `STK_PAGES`, `stickerSVG`, `checkStickers`, `renderStickers`)
  22. `22-pet.js` Pet (`PETS`, `PET_ACC`, `PET_TRICKS`, `petG` drawn by `renderRoom`, `petTap`, `petMenu`, `petPat`, `petTreat`)
  23. `23-buddies.js` Buddies (`STARTERS` for New Room, `starterRow`, `giveStarter`; room colour tints `TINTS`, `applyTint`;
      furniture colours `FURN_COLORS`, `FURN_PIECES`, `furnC`, `furnGrid`; `ROOM_START` for a new room's wall and colours)
  24. `24-pack2.js` Content Pack 2 (dinosaurs, space, vehicles, robots/sharks/heroes; only adds entries, each with `p2:<theme>`;
      `p2Have` counts a theme for its 4 stickers)
  25. `25-about.js` About & Gift Story (`ABOUT_DEFAULT`, `GIFT_TIMELINE`, `aboutData`, `renderAbout`, `whatsNew`)
  26. `26-backyard.js` Backyard, the third room (`YARD_FENCES`, `yardBack`, `yardFurniture`, `yardSeason`, outdoor `DECOR`)
  27. `27-keeper.js` Be the Keeper, Soccer's 🧤 Keep mode (`STRIKERS`, `KEEP_SHOTS`, `KP`, `kpDive`, `drawKeep`, `drawStriker`, `GLOVES`)
  28. `28-brain.js` Brain Games: menu and puzzle screen (`BRAIN_GAMES`, `brId`, `brOpen`, `brPuzzle`, `brWin`, `brChoices`) + 🧁 Snack Stand
  29. `29-brain2.js` Brain Games: 🃏 Memory Match (`MEM_SETS`, `memPic`, `memDeck`, `memTap`) and 🫧 Number Pop (`POP_SETS`, `popNeed`, `popTap`)
  30. `30-songs2.js` Stage song pack (5 more `SONGS` recipes, pushed onto `SONG_IDS`; 4 song stickers)
  31. `31-looks.js` Looks, emotes + night mode (`renderLooks`, `wearLook`, `EMOTES`, `playEmote`, `emoteBar`, `NIGHT_GLOW`, `nightLayer`, `nightBtn`)
  32. `32-gifts.js` Gifts + room layouts (`giveModal`, `sendGift`, `giftG`, `giftOpen`, `GIFT_SPOT`, `layoutGrid`, `layoutSave`, `layoutLoad`)
  33. `33-shopplus.js` Shop filters + big dreams (`THEMES`, `THEME_IDS`, `themesOf`, `themeFilter`, the 5 `dream:1` decorations, `dreamBar`, `dreamTap`)
  34. `34-helpers.js` Grown-up helpers (`backupSaved`, `lastBackupText`, `readOn`, `canSpeak`, `speakText` (Android or a device voice), `speakLabel`, `svgPng`, `snapRoom`, `snapCard`; since v1.67 the room's 🔊/🔇 button `#soundBtn`: `setSound`, `soundBtn`)
  35. `35-brain3.js` Brain Games 3: 🚂 Pattern Train (`TR_PUZ`, `trTrain`, `trWagon`) and 🔤 Word Builder (`WB_PUZ`, `wbTiles`, `wbTap`)
  36. `36-brain4.js` Brain Games 4: 🍕 Fraction Bakery (`FB_PUZ`, `fbTreat`, `fbCheck`) and 🪐 Fact Cards (`FACT_PUZ`, `factCard`, the 📇 binder `factBinder`)
  37. `37-pack3.js` Content Pack 3 (stage, cozy, cafe, ocean; only adds entries, each with `p3:<theme>`; `P3_THEMES`, `p3Have`,
      the squishy extras `frosting tentacles nori`, the 🍵 Cozy / 🧁 Cafe / 🐚 Ocean theme chips)
  38. `38-pack4.js` Content Pack 4 (sport, farm, trucks, space, the 🦖 dino nugget; only adds entries, each with `p4:<theme>`;
      `P4_THEMES`, `p4Nug` (the nugget drawing), `p4Have`, `p4Nuggets`, the squishy extras `nugget chick seams`, the 🐮 Farm chip)
  39. `39-extras.js` Extras (only pushes Challenge puzzles `c9`–`c14`, marble mazes `m7`–`m12` and 3 stickers; `exCodeAll`, `exCodeGot`)
  40. `40-music.js` Music Maker on the Loft's 🎹 keyboard (`MU_ROWS`, `MU_KITS`, `MU_SPEEDS`, `MU_IDEAS`, `MU`, `muPlay`, `muTick`, `muStop`, `renderMusic`)
  41. `41-studio.js` Studio + getting around (`ROOM_MAP`, `roomLinks`, `roomTabs`, `mapOpen`, `studioFurniture`, `studioStart`, the free `builtShelf`)
  42. `42-visitors.js` Visitors & wishes (`VISIT_FRIENDS` front-view SVG friends, `VISIT_WISHES`, `VISIT_SPOT`, `visitG`, `visitTap`, `visitCheck`, `VISIT_PLUSH`)
  43. `43-together.js` Two-player games (`TG` partner, `tgPick`, `tgPay`; Soccer Duel `TGS`, `tgDraw`; Memory for 2 `TGM`; Stage Together `TGT`)
  44. `44-freeplay.js` 🎲 Free Play + 📅 Puzzle of the Day (`FP_MAKERS` per game: `make(r, lvl)` + `ok(pz, lvl)`, `fpMake`, `fpPay`,
      `fpBrain`, `fpMaze`, `fpCode`, `POTD_GAMES`, `potdGame`, `potdOpen`)
  45. `45-words.js` Word Builder word bank (`WB_BANK` by level, `WB_PICS`, `FP_MAKERS.word`, `wbBankStart` for trace or
      👀 look, ✋ hide, spell, `wbLookView`, `wbBankTap`)
  46. `46-little.js` 🧸 Little Ones' Corner: `#littleBtn` in the room bar opens `scr-little` (`LT.view`: menu, colorPick, color,
      mat, peek; `renderLittle`, `ltGo`, `ltBackKey`), `ltPay` (`LITTLE_DAILY`), 🎵 Sound Mat (`LT_NOTES`, `LT_FUN`),
      👀 Peekaboo (`LT_HIDES`, `LT_SURPRISES`, `ltFriends`, `ltPeekTap`), the 🧸 Play sticker page
  47. `47-colorbook.js` 🖍️ Tap-to-Color (`CB_PICS` pictures as area paths, area 0 = background; `CB_CRAYONS`, `cbSVG`,
      `cbCols`, `cbDone`, `cbSet`, `cbHang` into the Art Desk Gallery)
  48. `48-dance.js` 💃 Dance Maker, opened from the Music Maker's `#muDance` and the Stage's `data-dance` tab (`DN_MOVES`,
      `DN_IDEAS`, `DN`, `dnChoices`, `dnPlay`, `dnTick`, `dnBeat`, `dnMove`, `renderDance`, `dnSaveSlot`)
  49. `49-garden.js` 🌱 Garden, opened from the Backyard's shed (`data-hot="garden"`): `GD_SEEDS` (12 seeds, a `d()` drawing each), `gdPlant`,
      `gdStep` (one step a day by `fpDay()`, never less than `plot.step`), `gdTouch`, `renderGarden`, `gdPick`, the pots `pot<Name>`, `gdShedBox`
  50. `50-ispy.js` 🔍 I Spy, started by `#spyBtn` on the room picture (`SPY`, `SPY_FURN`, `SPY_THEME_WORDS`, `spyThings`, `spySeen`,
      `spyPic`, `spyStart`, `spyNext`, `spyTap`, `spyHint`, `spyRoundDone`, `spyDark` for the 🔦 night flashlight, `spyEnd`)
  51. `51-spend.js` New things to buy (v1.50): 🏠 pet homes (`PET_HOMES`, `petHomeArt` drawn by `petG`, `petHomes`), 🎨 Stage
      backdrops (`BACKDROPS`, `stgBackdrop` called by `drawStage`, `stgBdRow` called by `stgPickView`), 🏛️ museum pieces (`SP_MUSEUM`)
  52. `52-runway.js` 👠 Runway, opened by `#runwayBtn` in the Closet (`RW_CARDS`, `RW_CATS`, `RW`, `rwFits`, `rwMatches`, `rwLevel`,
      `rwSurprise`, `rwWalk`, `rwCheer`, `rwDone`, `rwWearHome`, `rwStop`, `rwBackKey`; `RW_TEST_FAST` for the smoke test)
  53. `53-jam.js` 🎸 Stage Jam, opened by the Stage's `data-jam` tab and the Music Maker's `#muJam` (`JAM_SOUNDS`, `JAM_PADS`, `JAM`, `jamLoops`,
      `jamOpen`, `jamPickView`, `jamStart`, `jamTick`, `jamVoice`, `jamPlay`, `jamEnd`, `jamBackKey`, `drawJam`)
  54. `54-tricks.js` 🎯 Trick Shots, Soccer's third mode (`TRICKS`, `trTargets`, `trWallHit`, `trJudge`, `trRender`, `trShoot`, `trResolve`,
      `trWin`, `trGivePrize`, `drawTrick`, the 🏅 `trickStar` prize)
  55. `55-petplay.js` 🙈 Hide & Seek + 🎾 Fetch with the pet (`PP`, `PET_TOYS`, `ppStart`, `ppEnd`, `ppRedraw`, `ppSpots`, `ppCands`,
      `ppHide`, `ppShows`, `ppSeekTap`, `ppFound`, `ppThrow`, `ppLand`, `ppStep`, `ppFetched`; `PP_TEST_FAST` for the smoke test)
  56. `56-walk.js` 🦮 Pet walks, opened from the pet menu (`WALK_PATHS`, `WALK_IDS`, `WALK_FINDS`, `WALK_JARS`, `WK`, `wkOpen`, `renderWalk`,
      `wkStart`, `wkWalk`, `wkSniff`, `wkDig`, `wkHome`, `wkGiveJar`, `wkBook`, `wkStop`, `wkBackKey`; `WK_TEST_FAST` for the smoke test)
  57. `57-pack5.js` Content Pack 5: Finish the Outfits (only adds clothes, each with `p5:<any THEMES key>`; `P5_SETS` = the 10 finished
      outfits, `p5SetHave`, `p5SetsDone` for its 3 stickers)
  58. `58-ios.js` iPad + iPhone (v1.59): `IS_IOS`, `onIOS()` (`IOS_FAKE` for the smoke test), the https-only manifest link + `sw.js`
      registration, `iosTick` (iPhone haptics through a hidden `<input switch>`), `iosSaveFile` (share sheet), `iosPicture` (press and hold)
  59. `59-ballfield.js` ⚾ Ball Field (v1.60), opened by the Backyard's bat rack (`data-hot="ballfield"`): `scr-ball`, Batting (`BAT_PITCHERS`,
      `BAT_PITCHES`, `bfJudge`, `bfTap`, `bfSwing`, `bfResult`, `bfEnd`, `giveBats`, `drawBallField`, `bfPt`, `bfDrawPitcher`, `BATS` prizes, `BF_KIT`)
  60. `60-ballpack.js` Ball Field pack (only adds 4 baseball clothes, 4 decorations, theme chips through `bpTheme`, `CARD_TAGS`)
  61. `61-catch.js` 🧤 Catch, the Ball Field's second game (`CATCH_HITTERS`, `CATCH_HITS`, `ctCanCatch`, `ctCaught`, `ctDown/ctMove/ctUp`,
      `ctLand`, `ctEnd`, `givePennantPrizes`, `ctDraw`, `ctBallPt`, `ctDrawHitter`, `PENNANTS` prizes)
  62. `62-derby.js` 🎯 Home Run Derby, the Ball Field's third game (`DERBY`, `HR`, `hrPath`, `hrJudge`, `hrAim`, `hrLoft`, `hrFy`,
      `hrRender`, `hrBar`, `hrDown`, `hrResult`, `hrWin`, `hrPicker`, `hrDraw`, `hrTarget`, the ⚾ `goldenBall` prize)
  63. `63-ballduel.js` 👯 Batting Duel, the Ball Field's two-player game (`BD_PITCHES`, `BDL`, `bdStart`, `bdTurn`, `bdScore`,
      `bdResult`, `bdNext`, `bdEnd`, `bdOff`, `bdLevel`, `bdLayout`, `bdBatter`, `bdPitcherPl`)
  64. `64-setup.js` 👋 First-time setup + level bands (v1.69): `BANDS`, `BAND_IDS`, `bandOf`, `setBand`, `bandFresh`, `bandThink`, `bandPick`/`bandWire`,
      `bandModal`, `needSetup`, `setupCheck`, `setupStart`, `setupPin`, `setupVoice`, `setupBackup`, the 💾 `#bkNag` line (`bkNagDue`, `bkNag`)
  65. `65-speak.js` 🗣️ Spoken instructions (v1.70): `SPK_FIXED`, `BR_SPEAK` (per Brain game), `CL_SPEAK`/`clSpeak`, `speakLine` (where she is → `{k, t}`),
      `spkClean` (emoji out, fractions and 🪙 as words), `spkAuto`, `tell`, `spkCheck`, `spkAgain`, the 🔊 `.say-btn` in each top bar (`sayBtns`)
  66. `66-littlemode.js` 🧸 Little mode (v1.71): `LOCK_SCREENS`, `LOCK_ROOMS`, `LOCK_HOTS`, `lockOn`, `lockGuard` (called first by `show()`), `applyLock`
      (`body.locked`), `lockWiggle`, `lockLine`, the 🔒 `#lockBtn` hold (`LOCK_HOLD`, `lockUnlock`, `lockRelock`), `lockStart`, `lockRow` (Settings → Level);
      🎨 Dress like… (`dressThemes`, `dressLike`, `dressModal`, `#dressBtn`)
  67. `67-holidays.js` 🎉 Holiday greetings (v1.72): `HOLIDAYS` (`{id, icon, words, cols, date(year)}`; `hdFixed`, `hdNth` for "the Nth weekday",
      `hdEaster`), `holidayToday(day)` (by `fpDay()`), `holidayGreet(p, wait)` called by `enterRoom()` (09); confetti through `giftConfetti(cols)` (32).
      Nothing saved, no coins. Holiday ids aren't saved, so they can change.
  69. `69-giftcodes.js` 🎁 Gift codes between iPads (v1.75): `GC_ABC`, `gcMake`/`gcRead` (the 12-character code with 2 check characters),
      `gcWhatOf`/`gcKeyOf` (a `DECOR` key's 16-bit fingerprint), `gcMailbox`, `gcAsk` → `gcSend` → `gcShow`, `gcSentModal`, `gcTypeModal` → `gcOpen`;
      hooked into `giveModal` (`gcTop`, `gcWire`) and `giveTo` (`gcWhoBtn`). **Never change `GC_ABC`, `GC_KEY`, the bit layout or `gcHash`**:
      codes already made must keep opening (a new layout = a new `GC_VER`). A new decoration must not share a fingerprint (the smoke test checks).
  70. `70-petnotice.js` 🐾 The pet notices (v1.76): `petNotice(from, to)` (called by `show()`), `ntSnap`, `ntPick`, `NT_LINES`
      (`[change(p, snap), minimum, n -> lines]`, first one wins). **A new game should count what she does in `p.stats`** (or add an
      `NT_LINES` entry reading its own data), so the pet can cheer for it.
  71. `71-creations.js` 📻 Creations in the room (v1.77): the 🤖 Code Lab robots (`CR_BOTS`, one per `CR_BOT_LVLS` level, in the Loft),
      the 📚 `brainShelf` (Backyard; `crShelf()` draws each game's level spots from her progress), the 📻 `boombox` (My Stuff; `crBoomTap`
      plays her saved loops, `crRoomTap` called by the room's click handler). `crCheck()` (called by `show()` for room/code/brain/music and by
      `muSaveSlot`) gives what's due, once; `crShow` waits for an open box. Prize keys are saved: never rename them. A new Code Lab level needs a robot.
  72. `72-levelmaker.js` 🛠️ Code Lab level maker (v1.78): the `#clTabs [data-make]` tab (`CL.mk`), `CL.view` `make` (`lmList`, `lmListTap`,
      `lmOthers`) and `edit` (`#clMake`: `lmEdit`, `lmRender`, `lmDraw` with `clArt` from 18, `lmPaint`, `lmResize`), `lmBlocks(map, mv)`,
      `lmPz`, `lmOk` (shape by `codeMineOk` in 06 + its own answer through `codeSim`). A made level plays as level `make` (not in `CODE_LEVELS`;
      the puzzle carries `max`, `moveMax`, `blocks`, read through `clBlocks()`) with `CL.made` = `{own: slot}` or `{from, name}`; `clWin` hands it to `lmWin`.
  73. `73-basement.js` 🪜 Basement, the fifth room (v1.79): one `ROOM_MAP` entry (down from her room), `ROOM_NAMES[5]`, drawn with
      `studioFurniture` (nothing built in); `baseStart` (free `brick` wall + `grayCarpet` floor on the first visit), `baseHi`; the free
      `prizeCase` (`shelf.tops`, 3 shelves) and `prizePodium`; Decorate's 📦 All / 🏆 Prizes chips (`MINE.prizes`, `prizeChips`,
      `prizeGrid`: every `award:1` item in any room, tap = bring it here). Locked out in 🧸 Little mode (not in `LOCK_ROOMS`).
  74. `74-pack6.js` Content Pack 6 (v1.82, the children's first requests; only adds entries): 6 coloring pages pushed onto `CB_PICS`
      (`axolotl whaleShark dinoPup jelly turtle starPony`), the `axolotlPlush` and `dinoPup` plushes, purple things (`P6_PURPLE`, `P6_PURPLE_DECOR`,
      the `axolotl` pop-it board); themes through `p6Th` (adds to `THEME_OF`), no new chip.
  75. `75-turn.js` ↻ Turn decorations (v1.83): `decoT(it)` (every decoration's transform: spot + turn; standing things turn on their feet,
      wall/flat ones around their box's middle), `picked` (set by the room's pointerdown in 09), `turnable` (not shelves), `turnShow` (the
      `#turnBar` ↺ ↻ over the picked thing, called by `renderRoom`); `ROT_STEP`, `ROT_MAX` and `rotOk` live in 06. New code that draws a
      room item must use `decoT` for its `<g>` and `decoIn(it, svg)` around its drawing.
      ◀ ▶ Face left/right (v1.84): `decoIn` squashes and leans a standing item with `yaw` (`YAW_SQUASH`, `YAW_LEAN`) and adds the static
      `#depthL`/`#depthR` filter (a darker copy behind it as its side; not on drawings with an `an-*` animation); `faceable` (not wall,
      flat or shelf); `yawOk` lives in 06.
  76. `76-nav.js` 🧭 Getting around (v1.85, the navigation rules): `endBox({title, body, back:{to, on}, mid[], go})` (every game's end box:
      ⬅ + place on the left, extras in the middle, 🔁/▶/🎲 on the right in pink; `#modalBtns.nav-wait` blocks taps for `NAV_WAIT` ms; `modal()`
      clears it), `NAV_PLACES`/`navPlace`/`navBackText` (`'room'` = the room on screen, from `ROOM_MAP`), `endBoxOpen()`. The smoke test fails
      on a game file that makes an again/next button the old way. Pet games: `ppQuit` (55) and `wkToPet` (56) go back to the pet menu.
      ⬅ Back buttons (v1.86): a top-bar Back is `<button class="btn small nav-bk" data-place="…">`; `backBtn(el, place)` draws ⬅ + the place's
      icon + name (`.nb-t`, hidden under 520 px) and its `aria-label`; `show()` calls `navBacks(n)`, so `room` always shows the room the screen
      was opened from. Screens with steps call `backBtn` at each step. Boxes close with `✖ Close` (gray, last) and finish with `✔ Done`.
      ⏸️ Ask before leaving (v1.87): every Back that can leave a round calls `navBack(leave)`; `navMid()` says whether a round is under way
      (a new game that can lose a round adds a line there). Mid-round, `navLeave` opens ⏸️ Paused (⬅ + place gray, big pink ▶ Keep playing)
      and `NAV_HOLD.on` (08) makes the main loop pass `dt` 0; `modal()`/`closeModal()` turn it off. The Stage uses its own ⏸️ (`#stgLeave`), the
      Runway walk holds its timers (`rwHold`/`rwResume`). Android Back on the box = its ⬅.
      👤 Whose room (v1.88): `whoChips` (called by `updateCoins`, 08) puts the room's buddy (drawn once per look into an `<img>`, `whoArt`)
      and badge, in the room color, at the start of every `.coinsDisp`; tapping it only says whose room it is. A new screen with coins
      gets it for free. 🔒 `lockCheck(then)`: the PIN, or with no PIN 4 numbers written as words (`LOCK_WORDS`). 🎁 `#giveBtn` on the room picture.
  77. `77-wordsearch.js` 🔎 Word Search (v1.90), a Brain game: `WS_PUZ` (8 word lists per level; the grid is built from the id by `wsBuild`),
      `WS_SIZE` 5/6/7 (7 keeps letters 48 px on an iPhone), `WS_DIRS`, `wsPlace` (scores every spot: crossing a word `WS_CROSS`, a new direction `WS_NEWDIR`; never all one way), `wsFind`, `wsCheck` (each word exactly once in an allowed way,
      no palindromes, and `WS_NO`: filler letters never make a rude word), `wsTry`, `wsSolveAll`, `FP_MAKERS.search` (words from `WB_BANK`).
      Section 45 has `WB_ALIKE` since v1.90: sound-alikes of the same length, whose letters the extra tiles leave out.
  78. `78-kitchen.js` 🍳 Kitchen, the sixth room (v1.91): its `ROOM_MAP` entry (⬅️ of her room; the Backyard hangs off the Kitchen since v1.91),
      `kitchenFurniture` (`order` opens section 87 since v1.95, `fridge` section 88 and the stove `messy` section 89 since v1.96; `recipes` and `sink` open
      section 79), `kitchenStart` (free `kitchenTile` wall + `kitchenCheck` floor), `FURN_PIECES` `fridge counter cabinets`, 4 Cafe decorations.
  79. `79-kitchen-play.js` 🍳 Kitchen play: `scr-kitchen` (`KC.view` book / play / dishes / sink), `kcOpen`, `kcBook`, `kcStart` → `kcNext` (the
      step runner; `kcCtx` gives a station `say`, `miss`, `help`, `done`), `kcFinish` (stars `kcStarsFor`, `KC_STAR_COINS`, `GAME_PAY.kitchen`),
      `kcPutOut`, `kcDishes`, `kcSinkStart`, `kcMid` (for `navMid`), `kcBackKey`, `kcSpeak` (called by `speakLine`). `KC_TEST_SEED` for the smoke test.
  80. `80-kitchen-food.js` `KC_RECIPES` (8 pages; `soon:1` = not built yet; a recipe's `steps{easy,medium,hard}` are station ids), `KC_FOOD`
      (ids saved in dishes), `KC_WASH`, `KC_TOPS`, `kcPile`, `kcDishG` (a dish drawn from its recipe), `DECOR.dish` (`dish:1`: not in the Shop, not giftable yet).
  81. `81-kitchen-stations.js` `KC_STATIONS`: `wash peel chop bowl plate`, each `{start(ctx)}` → `{stop(), hint()}`; every gesture also works with taps.
      A new station draws with `kcSvgIn` (its `focus` box zooms in on upright phones) and handles touches with `kcPointer`.
      **Recipe, food and topping ids are saved (in dishes): never rename them.** Every prompt goes through `ctx.say` (20 words, no emoji spoken),
      and each recipe level needs a play-through in the smoke test.
  82. `82-kitchen-challenges.js` (v1.92) the learning puzzles: `KC_MAKERS[id] = {name, lvls, make(r, lvl), ok(pz, lvl)}` (`count order pattern grow tops
      scoop parts scale words sequence time sort spell money`; since v1.94 `pot icecream candles`), `kcMake(id, lvl, r)` (rolls until `ok`; a missing level falls back to the first).
      A puzzle is plain data: `k, lvl, shown, say` (30 words, no emoji), `hint` (20 words), and `choices[]` + `answer` (+ `pics[]`) when she picks.
      Cups are counted in quarters (`kcCups`, `kcCupsSay`). Banks: `KC_HOMO` (sound-alikes; a 🐣 question never says the word), `KC_SEQ`, `KC_SPELL`
      (scrambles never make a `WS_NO` word), `KC_STORE`, `KC_SHOP`. A station asks `kcMake` for its puzzle; a new kind of puzzle is a new maker
      (the smoke test runs every maker at every level over 300 seeds). Since v1.93 `kcMake(id, lvl, r, o)`: `o` asks for a recipe's own things
      (scoop `{ing}`, scale `{thing, max}`/`{ing}`, tops `{rows:1}`); without it a maker makes exactly what it did before.
  83. `83-kitchen-pancakes.js` (v1.93) 🥞 Pancake Stack: the stations `crack` (🧠 a double batch first), `scoop` (`kcScoopOk`), `pour` (🧠 only,
      `PC_CUP`), `stir`, `flip` (`PC_FLIP` per level, `PC_BURN`; requestAnimationFrame only while on screen, paused by `NAV_HOLD`) and `tops`
      (`PC_SPOTS`, a 5 × 3 grid, so rows are rows). Pancake toppings join `KC_TOPS` after `KC_TOP_IDS` is made (so the ✨ plate doesn't
      show them). A dish is `f` = 'pancake'/'crispy' per pancake + `c` toppings, drawn by `KC_DISH_ART.pancakes` (80 has `KC_DISH_ART`
      and each recipe's `sample` for the book). With pointer capture a release's target is the svg: read what was touched on pointerdown.
  84. `84-kitchen-pantry.js` (v1.94) the food of recipes 3-8: ice cream scoops in `KC_FOOD`, pizza `KC_TOPS` (+ `KC_PIZZA_TOP_THINGS`),
      sandwich `KC_LAYERS`/`KC_FILLINGS`/`kcLayer`, `KC_CAKES`, `KC_COOKIES`/`kcCookie`, more `KC_ICON`s, and `KC_DISH_ART` for sandwich, pizza,
      soup, cookies and cake (the sundae uses the bowl). **Their ids are saved in dishes: never rename them.**
  85. `85-kitchen-stations3.js` (v1.94) stations `spread stack slice roll oven words share steps`, `kcQuiz` (a picked answer), `kcClockG`;
      `kcRid(ctx)` = the recipe on screen. A station that differs per recipe keys a table by it (`KC_SPREAD`, `KC_TIME_FOOD`, `KC_WORD_OF`,
      `KC_SEQ_OF`), and must only name its own recipe's food (the smoke test checks every prompt).
  86. `86-kitchen-stations4.js` (v1.94) stations `pot sort blend icecream cutters tray candles` and `kcFracTops` (🍕 🧠 toppings, called by
      83's tops). The cookies' puzzle is shared by cutters and tray through `ctx.run.cookiePz`. **Every station returns `auto()`** (plays it right
      through the same code a tap runs; only 🍳 flip has none), used by the smoke test's play-through of every recipe and level.
      A recipe can give a step its own dot icon (`icons:{peel:'🥕'}`).
  87. `87-kitchen-orders.js` (v1.95) 🛎️ customers + 📅 Daily Special: the 8 customers `KC_CUST_IDS` (the 6 `VISIT_FRIENDS` + `KC_NEW_CUST`
      🐻 honey and 🐉 ember; `kcCust`, `kcCustSVG`, `KC_CUST_YUM`), `KC_WANT[recipeId] = {of(lvl), say(w), pic(w)}` (what an order can ask for),
      `kcOrderMake(p, special)` (seeded by the day + `stats.orders` + `KC.skip`; the special by the day only, at the band's level, `kcSpecialLvl`),
      `kcOrderView` (`KC.view` `order`, drawn in `#kcBook`), `kcSpecialCard` (top of the book), `kcServe` (called by `kcFinish`: +3 an order,
      `KC_ORDER_DAILY` 15, the special +5 once a day). An order rides in `KC.run.order`; stations read what it wants through `kcWant(ctx)` (79)
      and pass it to their maker (count `{fruit}`, pot `{veg}`, icecream `{ice}`, candles `{n}`, tops `{things}`/`{first}`), so a new recipe
      needs a `KC_WANT` entry whose every want its stations really make (the smoke test plays every recipe × level as an order).
  88. `88-kitchen-choice.js` (v1.96) 🧊 Chef's Choice at the fridge: `KC.view` `choice` (in `#kcBook`; `kcChoiceOpen`, `kcChoiceView(roll)`,
      `kcChoiceMake`: a random recipe, a level near the band (`kcChoiceLvl`; 🧸 always Easy) and a twist from `KC_TWISTS` (`kcTwistsFor`: no ⏱️
      in 🧸 Little rooms). `kcStart(rid, lvl, order, twist)` keeps it in `KC.run.twist`: 🌈 `silly` (`#kcPlay.silly`, a CSS hue per station,
      `kcTwistStep`), ⏱️ `speed` (`kcClockStart`/`kcClockStop`, a stopwatch that counts up and waits while paused; bests in `kitchen.fast`),
      🤫 `mystery` (two extra stations `secret` and `guess` that can't be missed). `kcTwistEnd` adds the end box line. Twists never change
      stars or coins. `KC_SILLY` = silly foods drawn in code (`kcSilly`), shared with section 89.
  89. `89-kitchen-messy.js` (v1.96) 🎨 Messy Kitchen at the stove: `KC.view` `messy` (in `#kcPlay`, class `messy`), `MX` (base, items,
      cooked), `MX_BASES` (bowl plate pancake pizza toast cake: `b()`/`f()` drawings around the food, food area `a`), `mxTray` (every
      `KC_SILLY`, `KC_FOOD` and `KC_TOPS` thing, keys `s:`/`f:`/`t:`), `mxAdd`, `mxMix`, `mxCook`, `mxUndo`, `mxServe` (a customer's
      reaction on the `endBox`, `mxDishName`). No coins, nothing saved but `stats.messy`; `kcMessyMid` (for `kcMid`) asks before leaving
      an unserved dish. A new food in `KC_FOOD`/`KC_TOPS` shows up on the tray by itself.
  90. `90-kitchen-together.js` (v1.97) 👯 cooking together: the book's `#kcDuoBtn` → `tgPick('kitchen')` (43) → `kcDuoMode` (🤝 `coop` / 🏁 `off`)
      → `KC.duo = {mode, players, round, res}` while the book is open (the banner `kcDuoBanner`, ✖ `#kcDuoOff`; leaving the Kitchen ends it).
      `kcStart` copies it into `KC.run.duo` (not for orders or twists); `kcDuoOf(R, i)` = whose step, `kcDuoStep` the `#kcTurn` chip, `kcDuoSay`
      the name before the line (only if it stays 20 words). `kcFinish` hands over to `kcDuoFinish`: `tgPay` only, never stars, dishes or
      `stats.cooked`; a cook-off ends with `KC_DUO_TITLES` ribbons (always two different ones). 🎁 `kcDishGive`/`kcDishSend` (a copy of a
      dish into another room's `gifts[]`; not through gift codes). Hidden under `body.locked`.
  91. `91-kitchen-prizes.js` (v1.97) 🏆 star prizes: `KC_PRIZE_STEP` 6, `kcTotalStars`, the 12 `KC_PRIZES` (`award:1` DECOR, keys saved in
      `kitchen.prizes`: never rename them, new ones go at the end), `KC_PRIZE_SPOT` (merged into `TROPHY_SPOTS`), `kcPrizeCheck(p)` (gives
      what's due into `p.room6`, returns the new keys; called by `kcBook` and `kcFinish`), `kcPrizeHtml`, `kcPrizeBar` (the book's bar).
  92. `92-kitchen-variants.js` (v1.98) 🍽️ recipe variants: `KC_VARIANTS[rid]` = 3 × `{id, icon, name, say, a, want, spread?, ves?, sample}`
      (`KC_VAR_IDS`, `KC_VAR_OF`), unlocked by `kcRecStars` ≥ `kcVarNeed(p, i)` (3/6/9, 🧸 Little 1/2/3; `kcVarOpen`). `kcStart(rid, lvl, order,
      twist, v)` keeps it in `KC.run.v` and its wants in `KC.run.vw`, which `kcWant` (79) merges before an order's: the orders' keys plus
      `pool` (82's count maker), `things` (83's tops), `shapes` (86's cutters), `cake`/`layers` (85's stack). `kcVarSpread` (85's spread),
      `kcVes` (the bowl, KC_VES in 93). `kcVarPick` (the picker, only once one is unlocked), `kcVarStrip` (the book card), `kcVarRoll`
      (🧊), `kcVarNewHtml` (the end box), `kcRunName/Icon/Say`, `kcDishName/Icon`. Orders never take a variant. 7 new `KC_FOOD` (`noSort:1`:
      the 🗂️ sorting maker skips them) and the `ginger` cookie (`KC_GINGER`, `kcCookieName`; not in `KC_COOKIES`). **Variant ids are saved:
      never rename them.** A new variant needs a `KC_VAR_ART` drawing and must pass the smoke test's play-through.
  93. `93-kitchen-variants-art.js` (v1.98) `KC_VES` (berry boat melon glass rainbow mold: `{back(), front()}` for `kcBowlBack(ves)`/
      `kcBowlFront(ves)`) and `KC_VAR_ART[v]` (read first by `kcDishG` when a dish has a `v`; an unknown `v` draws the classic picture).
  94. `94-kitchen-polish.js` (v1.99) Kitchen polish: the 🧤 `ovenMitts` arms item (`p5Arms`, 🧁 Cafe through `THEME_OF`), `kcMittsHtml(p, R)` (a "Safe hands!"
      line on the end box of a recipe with an `oven` step while wearing them), `kcVarIntro(R, spoken)` (a variant's first prompt starts with
      its name, if it stays 20 words). Reduce Motion follows only the device setting (`prefers-reduced-motion` in `app.css`); a new Kitchen
      animation needs a calm version there. The smoke test checks every station's buttons, text and hints on a tablet and a phone.
  95. `95-pack7.js` Content Pack 7, 🐶 Dog Friends (v1.100): the `dinoPup` squishy (`SQ_EXTRAS.dinoPup` with a `skin`, and `dentAt`), `PHOTOS`
      (name → a `data:` JPEG), `p7Frame`, and the free wall photos `photoHusky` and `photoDogs` (`first:1`).
  96. `96-photo-husky.js` and 97. `97-photo-dogs.js` (v1.100) One photo each, as text. Nothing else goes in them.
  68. `68-undo.js` ↩ Undo (v1.74): `undoArm()` (a copy of the profile just before), `undoShow(u, back)`, `undoDo`, `undoOff`, `undoLeave`
      (called by `show()`), `#undoBar`. Hooked into `tryBuy`, `buyConsumable` (08) and `sendGift` (32). **A new shop must buy through
      `tryBuy`/`buyConsumable`** so it gets Undo; a new way to spend or give coins outside them should call `undoArm`/`undoShow` itself.
  99. `99-startup.js` (always last) Main loop + startup (`LOOP_SCREENS`, `wakeLoop` called by `show()`, `androidBack` hook)

- `PLAN.md`: roadmap. `docs/STATUS.md`: handover / current state.
