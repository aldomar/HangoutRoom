# History

Finished work, kept for reference. Moved out of `docs/STATUS.md` on 2026-12-03 (text unchanged).

## Where we were (phases before 17)
- **🎁 The children have the app (2026-11-26).** Their first requests are **Phase 16** (`PLAN.md`). Two PRs:
  - ✅ v1.82 💜 Content Pack 6: built, PR open (branch `feature/pack6`, from `main`). New file `74-pack6.js`: 6 coloring pages
    (axolotl, whale shark, dino pup, jellyfish, sea turtle, star pony), the purple Axolotl Plush and the Dino Pup Plush, purple pop-its +
    an axolotl board and more purple things, 3 stickers. No save changes. Owner's answers 2026-11-26: those 4 extra pages; no 💜 chip; two PRs.
  - ✅ v1.82 merged (PR #85).
  - ✅ v1.83 ↻ Turn decorations: merged (PR #86, reverted by #87 and put back by #88).
    New file `75-turn.js` (`decoT`, `picked`, `turnShow`, `#turnBar`); `rotOk` in 06. ±45° in 15° steps (owner's answer).
    Save: an optional `rot` on room items (and in saved layouts); no new save version.
  - ✅ v1.84 ◀ ▶ Face left or right: merged (PR #89). The owner wanted the turn to look more 3D
    (2026-11-27): ◀ ▶ make a standing thing face left or right (squash + lean through `decoIn` in 75, and a darker side through the
    `#depthL`/`#depthR` filters); ↺ ↻ stay. No stored pictures. Save: an optional `yaw` (−1/1) on room items and layouts.
  - 📋 🧭 Getting around (2026-11-27): the owner reported that after 🙈 Hide & Seek it isn't clear where you are or how to get
    back. A navigation review (`docs/NAVIGATION.md`: the map, a table of every screen, 17 issues, things to check on a device) led to
    8 navigation rules, now in `CLAUDE.md`, which the owner liked. The build plan is 4 PRs in Phase 16 of `PLAN.md`:
    v1.85 🔚 one end box (+ the Hide & Seek fix), v1.86 ⬅ Back buttons that show where they go, v1.87 ⏸️ ask before leaving a
    round, v1.88 👤 whose room + shortcuts. No save changes. Each PR's owner questions are listed in `PLAN.md`.
  - ✅ v1.85 🔚 One end box: PR open (branch `feature/navigation`, from `main`; the review docs are its first commit).
    New file `76-nav.js` (`endBox`, `NAV_PLACES`, `NAV_WAIT`); every game's end box moved onto it; Hide & Seek, Fetch and Walk go back
    to the pet menu (`ppQuit`, `ppAsk`, `PP_ASK` = 5, `wkToPet`). Owner said "go for it" on the proposed answers (2026-11-27).
  - ✅ v1.85 is PR #90.
  - ✅ v1.86 ⬅ Back shows the way: built (branch `feature/nav-back`, stacked on `feature/navigation`): PR #91.
  - ✅ v1.87 ⏸️ Wait, keep playing?: built (branch `feature/nav-leave`, stacked on `feature/nav-back`): PR #92.
    Owner's answer 2026-11-27: ask only when leaving loses something (rule 5 in `CLAUDE.md` says so now). `navBack`/`navMid`/`navLeave`
    in 76, `NAV_HOLD` in 08; the Stage's ⏸️ gains ⬅ 🎵 Songs; the Runway walk waits. No save changes.
  - ✅ v1.88 👤 Whose room is it?: built (branch `feature/nav-room`, stacked on `feature/nav-leave`): PR #93.
    Owner said "go with your picks" (2026-11-27): 🔒 with no PIN asks for 4 numbers written as words after the hold (`lockCheck`, 76);
    a locked Little room keeps no way out (each child has an iPad); only 🎁 Give a gift gets a shortcut (`#giveBtn` on the room picture);
    the per-room picture lock (idea 13) stays parked. Every coin pill starts with the room's buddy + badge (`whoChips`, 76, called by
    `updateCoins`). The setup's voice step says Read to me helps any child who can't read yet. No save changes.
    Next: try the "Needs checking on a device" list in `docs/NAVIGATION.md` with the children.
  - ✅ v1.89 🧸 Little rooms: half prices + a bigger daily gift (the owner's report: littles can't earn enough to dress up).
    Built on branch `feature/little-coins`, stacked on `feature/nav-room`: PR #94.
    Owner's answers 2026-11-27: Little-room prices + a bigger gift (about 40–50 coins' worth a day).
    `costOf` + `dailyGift` in 08; it follows the band (`bandOf(p)==='little'`), not the lock. No save changes.
  - ✅ v1.90 🔎 Word Search + a bigger word bank (the owner's request + their second word list): built on branch
    `feature/word-search`, stacked on `feature/little-coins`. Owner's answers 2026-11-27 are in `PLAN.md`. New file `77-wordsearch.js`;
    bank edits + `WB_ALIKE` in 45; the near-white number pictures fixed (`.wb-emo` color). `brain.level.search` + `stats.searched`
    (defaults, no version bump). Word Builder bank: 277 Easy / 609 Medium / 459 Hard words. PR #95.
    `backBtn`/`navBacks` in 76; every top-bar Back is ⬅ + place icon, 48 px; About → Settings; ✖ Close / ✔ Done everywhere;
    🧱 Basement, 🛖 pet homes, 📐 Layouts, 🪞 Room & Style stickers. Owner's answers 2026-11-27: 🧱, no door look. No save changes.
- ✅ v1.81 📱 Room arrows on phones: merged (PR #84).
- **Phase 15: 🎉 Holidays + the rest of the design review (order agreed 2026-11-24, see "Phase 15" in `PLAN.md`).** One PR each:
  - ✅ v1.72 🎉 Holiday greetings: built, PR open (branch `feature/holidays`, from `main`). New file `67-holidays.js`; 12 holidays
    with confetti in their colors; no save changes. Must be merged by Wednesday 2026-11-25 to greet on Thanksgiving (2026-11-26).
  - ✅ v1.72 is PR #74.
  - ✅ v1.73 🧰 Shared helpers, part 1: built, PR open (branch `feature/shared`, stacked on `feature/holidays`). One "today" = `fpDay()`
    (moved to 01), one `dailyPay` helper (08). Owner's answer 2026-11-24: old "Tue Nov 24 2026" days in saves are converted
    (`dayIso` in `normalize()`), so nothing pays twice on the update day. No new save fields. (`feature/helpers` was already used by v1.30.)
  - ✅ v1.73 is PR #75.
  - ✅ v1.74 ⏸️ Small fixes: built, PR open (branch `feature/fixes`, stacked on `feature/shared`).
    - The Stage pauses instead of stopping when the app is left (⏸️ Paused, ▶ Keep going, 3-2-1).
    - ↩ Undo for 10 s after buying or giving, in every room; it puts the room back exactly as it was before.
    - Owner's answers 2026-11-24 are in `PLAN.md`. No save changes. New file `68-undo.js`.
  - ✅ v1.74 is PR #76.
  - ✅ v1.75 🎁 Gift codes between iPads: built, PR open (branch `feature/giftcodes`, stacked on `feature/fixes`).
    - Owner's answers 2026-11-24: the mailbox number is required, 3 codes a day, coins or decorations (same as gifts now).
    - New file `69-giftcodes.js`. Save: `giftCodes{sent[], opened[], made{day,n}}` (defaults in `normalize()`, no new save version).
  - ✅ v1.75 is PR #77.
  - ✅ v1.76 🐾 The pet notices: built, PR open (branch `feature/petnotice`, stacked on `feature/giftcodes`).
    - Owner's answers 2026-11-24: every game; with no pet, the buddy says it.
    - New file `70-petnotice.js`. Save: `pet.day` (the daily first-play heart).
  - ✅ v1.76 is PR #78.
  - ✅ v1.77 📻 Creations in the room: built, PR open (branch `feature/creations`, stacked on `feature/petnotice`).
    - Owner's answers 2026-11-24: a prize for every level; the boombox is free with the first saved loop.
    - New file `71-creations.js`. Save: `code.prizes[]`, `brain.shelf`, `music.box`.
  - ✅ v1.77 is PR #79.
  - ✅ v1.78 🛠️ Code Lab level maker: built, PR open (branch `feature/levelmaker`, stacked on `feature/creations`).
    - Owner's answers 2026-11-24: build now; every piece; 4×4 to 6×6; +3 a level, 3 a day; other rooms can play them.
    - New file `72-levelmaker.js`. Save: `code.mine[3]`, `code.makePay`, `stats.made`.
  - ✅ v1.78 is PR #80. Phase 15 is built.
  - ✅ v1.79 🪜 Basement (the owner's request): built, PR #82 open (branch `feature/basement`, based on `main`).
    - Owner's answers 2026-11-24: named Basement; free brick wall and gray carpet; 🏆 Prizes in My Stuff + a free Trophy Case
      and Prize Podium; Little mode keeps out.
    - New file `73-basement.js`. Save: `room5` (save version 38).
    - Folded in at the owner's request: the pet's own speech bubble (`say(text, 'pet')`, section 9).
  - ✅ PRs #74–#80 (v1.72–v1.78) were merged on 2026-11-24 (into `main` through #81). v1.79 (PR #82) is merged too.
  - ✅ v1.80 💃 Dancing Buddy + 📻 boombox fix (the owner's request): merged (PR #83).
    - Owner's answers 2026-11-24: the music is the Dance Maker's choice (a Stage song plays the 8 beats after its intro); the boombox fix in the same PR.
    - In `48-dance.js` (`rdDance`, `rdStop`, `dnLoopOf`) + `.rm-*` moves in `app.css`. Save: `dance.tracks[3]`.
    - Follow-up (same PR): each saved dance keeps its music, a loop as a copy (`dnTrackNow`, `dnTrackId`, music ids `d0`-`d2`).
    - The boombox (v1.77) couldn't be tapped: decorations let taps through. Its drawing (`.bb`) now catches them.
  - ✅ v1.81 📱 Room arrows on phones (the owner's report): built, PR open (branch `fix/room-tabs`, based on `main`).
    - On an upright phone the ⬇️ Basement tab sat on the ➡️ Studio tab. `.rt-down` is now centered at the bottom (`app.css`); Easy-mode
      tabs there are 100 px wide (was 112) so all three fit on a 360 px phone. Measured at 360×780 (normal + Easy), 412×915 and 844×390.
  - ⏸️ Parked: a picture lock for each room (idea 13), a level for each player in duels (idea 14).
- **✅ Phase 14: before the hand-over (done, v1.67–v1.71).** **📋 Design review (2026-11-23): read `docs/DESIGN-REVIEW.md` first.** A whole-app review before the children get the app,
  the owner's answers (each child has their own iPad; the app isn't handed over yet), the ranked ideas and the agreed
  order: v1.67 daily caps → v1.68 🧤 Catch on Hard → v1.69 first-time setup + age bands → v1.70 spoken instructions →
  v1.71 🧸 Little mode.
- **🪙 Fair daily coins: done (v1.67 merged, PR #69)** (branch `feature/caps`, from `main` after #68). Plan agreed 2026-11-23 (`PLAN.md`,
  "v1.67 plan details"). Owner's answers: one allowance per game (20 a day for Soccer Kick, Keeper, Batting, Catch, Stage; 10 for
  maze replays); the first perfect on a level (with its prize) and every other first are paid outside it, repeat perfects come out
  of it; Brain Games Free Play stays uncapped. Also: the "not enough coins" hint names a place that still pays, and a 🔊/🔇 button
  in the room (the iPad audio session stays `playback`). Save: 6 `{day, n}` fields with defaults in `normalize()`, no new save version.
- **🧤 Catch you can read: done (v1.68 merged, PR #70)** (branch `feature/catchhard`). Owner's
  answers 2026-11-23: cues on every level (CRACK!/WHACK/tok by depth, with the word for sound-off play; mowed lanes and bands;
  a shadow trail on Medium/Hard); fresh hits on Hard only (`ctMakeGame`, checked by `ctHitOk`); Medium slightly harder again
  (glove 0.19, ring from 55%). No save changes. Why: the owner found Hard nearly impossible (even for them), because the shadow
  showed where the ball lands too late and the 15 hits came in a fixed order, so it was memory. The owner will judge Hard on their
  phone; `CT_SPARE` (61) widens it if needed.
- **👋 First-time setup + level bands: done (v1.69 merged, PR #71)** (branch `feature/setup`, from `main` after #70). Plan agreed 2026-11-23 (`PLAN.md`,
  "v1.69 plan details"). Owner's answers: Free Play +2 at the band's level or above (Little/Easy any, Normal Medium+, Challenge Hard);
  Challenge also starts new games on Medium; the picker shows icons and names only (no ages); the owner sets up each iPad, but the
  welcome is written for any grown-up. Save: `p.band` (with `p.easy` kept in step) and `settings.setupDone` (device, kept by Restore);
  no new save version. Also the 30-day 💾 backup line on the rooms screen (review idea 6).
- **🗣️ Spoken instructions: done (v1.70 merged, PR #72)** (branch `feature/speak`). Plan agreed
  2026-11-23 (`PLAN.md`, "v1.70 plan details"). Owner's answers: 🔇 also stops the automatic voice (🔊 still speaks when tapped);
  it speaks instructions, questions, try-again hints, the buddy's bubble and visitor wishes; a little slower in Little and Easy rooms;
  Read to me stays in Settings (not in the setup). No save changes. On a 390 px phone the Photocards title gets squeezed by the 🔊.
- **🧸 Little mode: done (v1.71 merged, PR #73)** on branch `feature/littlemode` (from `main` after #72). Plan agreed 2026-11-24 (`PLAN.md`,
  "v1.71 plan details"). Owner's answers: the Little home is her own room, locked down; every sport on Easy (Kick, Keep, Bat,
  Catch), the Brain Games on Easy and the Garden are in; the Closet stays for real dress-up, plus 🎨 Dress like… (a theme dress-up
  from owned clothes, in every room's Closet); on by default for Little rooms with a switch in Settings → Level; relocks when the
  app is reopened and with 🔒 Lock. Unlock = hold 🔒 3 s, then the PIN. Save: `little.lock`; no new save version.
  This finishes the agreed design-review order (v1.67–v1.71).
- **Phase 0 (v1 base): done.** **Phase 1 (ship to the tablet): done** (v1.2 merged).
- **Phase 2 (Art Desk): done** (v1.3 merged). Checked on an Android phone: it works, and drawings survive closing the app.
- **Phase 3 (Photocard Wall): done** (v1.4 merged). The owner checked it on the device: all checks passed (2026-11-15).
- **Phase 4 (Soccer Field): done** (v1.5 merged), with the swipe-power fix and Bronze/Silver/Gold trophies. Checked on the device.
- **Squishy upgrade: done** (v1.6 merged, PR #6).
- **Phase 5 (Stage rhythm game): done** (v1.7 merged, PR #7).
- **Phase 6 (little-sister polish): done** (v1.8 merged, PR #8). The owner checked it on the device: everything works.
- **Phase 7 (content packs): done** (v1.9–v1.21, the last one PR #21 merged 2026-11-16). Order (agreed 2026-11-15): code split (v1.9) → Cozy Loft + Content Pack 1 (v1.10)
  → Code Lab (the owner's intro-to-coding game idea, sketched in `PLAN.md`).
  - **Code split: done** (v1.9 merged, PR #9). Built in Android Studio and checked on the device: everything works.
  - **Cozy Loft + Content Pack 1: done** (v1.10 merged, PR #10). Tried on a device: everything works.
  - **Shelves + Hair Styles: done** (v1.11 merged, PR #11). The owner asked for it before Code Lab.
  - **Stage in the Loft + Easy-only labels: done** (v1.12 merged, PR #12; the owner's request, before Code Lab).
  - **Code Lab: done** (v1.13 merged, PR #13). The owner checked it on the device: it all works.
  - **Code Lab: My Move + If levels: done** (v1.14 merged, PR #14). The owner tried it: it worked great.
  - **Code Lab: 🧠 Challenge level: done** (v1.15 merged, PR #15).
  - **New fidgets (🧪 Slime, 🎛️ Clicker cube, 🔮 Marble Maze): done** (v1.16 merged, PR #16).
  - **Seasons, Sticker Book, Pet** (plan agreed 2026-11-16, three PRs in this order):
    - **🍂 Seasons: done** (v1.17 merged, PR #17). The owner checked it: everything looks good.
    - **📒 Sticker Book: done** (v1.18 merged, PR #18). The owner checked it: all looks good.
    - **🐾 Pet: done** (v1.19 merged, PR #19).
  - **Buddies + Content Pack 2** (plan agreed 2026-11-16, two PRs): options the nieces' younger brothers (5 and 3)
    will like too, while everyone can still use everything.
    - **🐾 Buddies: done** (v1.20 merged, PR #20).
    - **🦕 Content Pack 2: done** (v1.21 merged, PR #21).
- **Phase 8 and beyond: roadmap agreed 2026-11-16** (see `PLAN.md`). Order: 💌 About & Gift Story (v1.22) → 🌳 Backyard,
  a third room (v1.23) → 🧤 Be the Keeper (v1.24) → 📚 Brain Games part 1 (v1.25) → 🎤 song pack (v1.26) → Phase 10
  (backlog + helpers) → Phase 11 (more games and packs). Each still gets its own detailed plan before building.
  - **💌 About & Gift Story: done** (v1.22 merged, PR #22).
  - **🌳 Backyard: done** (v1.23 merged, PR #23).
- **Phase 9 (Games): done** (v1.24–v1.26 merged, PRs #24–#26). See "Phase 9 plan" under Decisions.
  - **🧤 Be the Keeper: done** (v1.24 merged, PR #24).
  - **📚 Brain Games part 1: done** (v1.25 merged, PR #25).
  - **🎤 Stage song pack: done** (v1.26 merged, PR #26).
- **Phase 10 (Backlog + helpers): detailed plan agreed 2026-11-16** (five PRs, stacked; see "Phase 10 plan" under
  Decisions and `PLAN.md`): Looks & night (v1.27) → Gifts & presets (v1.28) → Shop filters + big dreams (v1.29) →
  Grown-up helpers (v1.30) → Room tweaks (v1.31, added at the owner's request) → Speed check (v1.32).
  - **👗 Looks, emotes & night mode: done** (v1.27 merged, PR #27). The owner tested it on the device.
  - **🎁 Gifts & room layouts: done** (v1.28 merged, PR #28).
  - **🔎 Shop filters & big dreams: done** (v1.29 merged, PR #29).
  - **🧑‍🔧 Grown-up helpers: done** (v1.30 merged, PR #30).
  - **🛋️ Room tweaks: done** (v1.31 merged, PR #31). The owner asked for it on 2026-11-17.
  - **⚡ Speed check & tidy-up: built, PR #32 open as v1.32** on branch `feature/speed` (from `main` after #31). This is the last
    Phase 10 PR: once it is merged, Phase 10 is done. The numbers are under "What has been tested".
    It also fixes a night-mode bug the owner found: the 🌙 window sky (and the wall glow stars) were drawn on top of
    everything, hiding the Loft window's bars and covering decorations. They are now drawn by `nightBack()` right after
    the furniture, and the dark layer lets moonlight through the windows. The Backyard's night sky is unchanged.
- **Phase 10: done** (PR #32 merged 2026-11-17).
- **Phase 11 (More games and content): detailed plan agreed 2026-11-17** (six PRs, stacked; see "Phase 11 plan" under
  Decisions and `PLAN.md`): Brain 2a (v1.33) → Brain 2b (v1.34) → Content Pack 3 (v1.35) → Content Pack 4 (v1.36) →
  Extras (v1.37) → Music Maker (v1.38).
  - **🚂 Pattern Train & 🔤 Word Builder: built, PR #33 open as v1.33** on branch `feature/brain2` (from `main` after #32).
    It also makes bonus photocards undeletable (the owner's request, 2026-11-17). **Merged** (PR #33); the owner checked it.
  - **🍕 Fraction Bakery & 🪐 Fact Cards: done** (v1.34 merged, PR #34).
  - **🎀 Content Pack 3: done** (v1.35 merged, PR #35).
  - **🏀 Content Pack 4: done** (v1.36 merged, PR #36).
    It has the owner's 🦖 dino nugget wish: a plush that sits on a Little Shelf, and a matching squishy.
  - **🧩 Extras: done** (v1.37 merged, PR #37). 6 more 🧠 Challenge puzzles, 6 more marble mazes and 3 stickers.
  - **🎹 Music Maker: done** (v1.38 merged, PR #38), built on branch `feature/music` (from `main` after #37). Plan details agreed 2026-11-17
    (see "Music Maker" under Decisions). This is the last Phase 11 PR: once it is merged, Phase 11 is done.
  - **🛋️ Room depth: done** (v1.39 merged, PR #39). The owner's
    request (2026-11-17): the new keyboard was hidden behind decorations, with no way to bring it forward.
  - **Owner wish (2026-11-17):** a 🦖 dino nugget plush (decoration + squishy) in Content Pack 4 (Phase 11, see `PLAN.md`).
- **Phase 12 (Playability): roadmap talked through 2026-11-17** (see "Phase 12" in `PLAN.md` and under Decisions).
  Order: 🗺️ fourth room + getting around (v1.40) → 🚪 Visitors (v1.41) → 👯 Two-player (v1.42) → 🎲 Free Play (v1.43) →
  the rest in any order. The v1.40 plan details are written up; agreed 2026-11-17 on branch
  `feature/room4` (from `feature/depth`; #39 is now merged, so the PR goes straight to `main`).
  - **✨ Studio + 🗺️ getting around: done** (v1.40 merged, PR #40). The owner named the room ✨ Studio.
  - **🚪 Visitors & wishes: done** (v1.41 merged, PR #41).
  - **👯 Two-player games: done** (v1.42 merged, PR #42).
  - **🎲 Free Play + 📅 Puzzle of the Day: done** (v1.43 merged, PR #43). Plan agreed
    2026-11-19 (see "Free Play" under Decisions and `PLAN.md`). Owner's answers 2026-11-19: always open; +1 coin each, 10 a day; the daily
    card on the Brain Games menu; +5 for the Puzzle of the Day; the daily card rotates through 5 Brain Games only (Train,
    Pop, Snack, Memory, Bakery; not Word Builder or Fact Cards), and those 5 get 🎲 Free Play too.
  - **🇺🇸 American spelling (v1.44) and 🔤 Word Builder word bank (v1.45): done** (PRs #44 and #45 merged 2026-11-19).
  - **🧸 Little Ones' Corner: built, PR #46 open as v1.46** on branch `feature/little` (from `main` after #45). Picked from the
    "Later" list and planned 2026-11-19 (see "Little Ones' Corner" under Decisions and `PLAN.md`). **Merged** (PR #46).
  - **💃 Dance Maker: built as v1.47** on branch `feature/dance` (from `main` after #46). Picked from the "Later" list and
    planned 2026-11-19 (see "Dance Maker" under Decisions and `PLAN.md`). Also moves the Loft's 🎤 Stage sign above the keyboard.
  - **🌱 Backyard garden: built, PR #48 open as v1.48** on branch `feature/garden` (from `feature/dance`, as #47 is still open).
    Picked from the "Later" list 2026-11-19. Owner's answers: plants grow by themselves (one step a day, never wilt), picking gives
    +3 coins and the first time a pot, 4 free seeds + 8 to buy, 6 plots. Full plan in `PLAN.md` ("v1.48 plan details"); agreed and built.
    **Merged** (PRs #47 and #48).
  - **🔍 I Spy: built, PR #49 open as v1.49** on branch `feature/ispy` (from `main` after #48). Picked from the "Later" list 2026-11-19
    (the recommended pick). Owner's answers: build the plan as written, and 🌙 night turns it into a 🔦 flashlight game.
    Full plan in `PLAN.md` ("v1.49 plan details"). **Merged** (PR #49).
  - **🪙 New things to spend coins on: built, PR #50 open as v1.50** on branch `feature/spend` (from `main` after #49). Picked 2026-11-19.
    Owner's answers: one PR; the museum is display pieces she arranges (not self-filling cases). Plan agreed ("go for it")
    and built (`PLAN.md`, "v1.50 plan details"). Left out on purpose: the visitor wish (it would give one friend 4 wishes
    and delay that friend's plush). **Merged** (PR #50, 2026-11-20).
  - **👠 Runway: built, PR #51 open as v1.51** on branch `feature/runway` (from `main` after #50). Plan agreed 2026-11-20 ("go for it"). Picked from the
    "Later" list 2026-11-20. Owner's answers: her own clothes plus a 👜 Borrow rack (borrowed for one show, never owned); the
    judges (3 visitor friends) hold up cheer cards, every walk gets cheers; +3 coins a show, 15 a day; a 👠 button in the Closet.
    Full plan in `PLAN.md` ("v1.51 plan details"). **Merged** (PR #51).
  - **🎸 Stage Jam: built, PR #52 open as v1.52** on branch `feature/freestyle` (from `main` after #51). Picked 2026-11-20 together with 🎯 Soccer
    Trick Shots (v1.53, next). Owner's answers: jam over her own loop (no falling notes, no score); two PRs. Plans agreed ("go for it").
    Full plan in `PLAN.md` ("v1.52 plan details"). **Merged** (PR #52).
  - **🎯 Soccer Trick Shots: built, PR #53 open as v1.53** on branch `feature/tricks` (from `feature/freestyle`, as #52 is still open). Owner's answer:
    a fixed list of 12 tricks. Full plan in `PLAN.md` ("v1.53 plan details"). **Merged** (PR #53, 2026-11-20).
  - **🐾 More pet play: plans agreed 2026-11-20 ("go for it"); 🙈 Hide & Seek + 🎾 Fetch built, PR #54 open as v1.54** on branch `feature/petplay` (from `main` after #53);
    **🦮 Walks built, PR #55 open as v1.55** on branch `feature/walks` (on top of #54). The last
    "Later" item. Owner's answers (2026-11-20): 🙈 Hide & Seek, 🎾 Fetch and 🦮 Walks; ❤️ hearts and stickers only (no coins); a walk
    is its own path scene. Two PRs: v1.54 (Hide & Seek + Fetch), v1.55 (Walks). Full plans in `PLAN.md`. **Both merged** (PR #54 and #55,
    2026-11-20), so **Phase 12 is done**.
- **📱 iPad + iPhone: built, PR #59 open as v1.59** on branch `feature/ios` (from `main` after #58). The owner found (2026-11-21) that all the
  children's tablets are iPads, and the oldest also has an iPhone. Plan agreed 2026-11-21: a Home Screen web app on GitHub Pages
  (free, works offline after the first visit, each device keeps its own saves), plus iOS fixes (Read to me, tilt, backup/picture
  saving, sound, iPhone haptics). The owner made the About words generic ("Kids") and moved them into the built-in defaults.
  Set-up steps for the owner are in `docs/IOS.md`. Needs checking on a real iPad and iPhone after merging (see the PR).
- **Phase 13: ⚾ Ball Field (plan agreed 2026-11-21, four stacked PRs; see "Phase 13" in `PLAN.md`).** The owner asked for baseball
  games like the Soccer ones. Owner's answers: all four games (⚾ Batting, 🧤 Catch, 🎯 Home Run Derby, 👯 Duel for 2), opened from a new
  Backyard piece (a bat rack), a small set of baseball clothes + decorations with a team-kit bonus, prizes and stickers, and new original
  animals (pitchers 🐧 Pip, 🦝 Rocco, 🦉 Hoot; hitters 🐢 Tilly, 🐨 Momo, 🦓 Zippy).
  - **⚾ Ball Field + Batting: built, PR #60 open as v1.60** on branch `feature/baseball` (from `feature/ios`; #59 was merged meanwhile, so
    the PR goes to `main`). It also carries the owner's About change (names: "The 4 of You"). Save version 37
    (`ball`, with the fields for all four games, so v1.61–v1.63 need no new save version). The Sticker Book's Soccer page is now "Sports".
  - **🧤 Catch: built, PR #61 open as v1.61** on branch `feature/ballcatch` (#60 was merged meanwhile, so it goes to `main`). No save changes. Pennants hang on the Backyard fence top.
  - **🎯 Home Run Derby: built, PR #62 open as v1.62** on branch `feature/derby` (on top of `feature/ballcatch`; #61 was still open, so the PR goes to
    `feature/ballcatch`). No save changes. 12 challenges, the ⚾ Golden Ball for all 12.
  - **🦓 Tougher Medium and Hard: built, PR #63 open as v1.63** on branch `feature/balltune` (on top of `feature/derby`). The owner found Batting and
    Catch too easy on Medium and Hard (2026-11-21) and chose: a new PR, the ring fading in late on Medium and gone on Hard, near/far
    catching on Medium and Hard only, Easy unchanged. No save changes.
  - #61, #62 and #63 were merged on 2026-11-22; the owner also merged #65 (the first easing of Hard Catch, 1 catch in 15 on the phone).
    The owner then asked for Medium and Hard Catch a little easier again: that commit is carried by the Duel PR.
  - **👯 Batting Duel: built, PR #66 open as v1.64** on branch `feature/ballduel` (from `main`). One pitches with buttons, one bats, swap every pitch,
    10 pitches; `tgPay` only. Save: `duo.ball` (a default in `normalize`, no new save version). This finishes Phase 13.
    Merged 2026-11-22.
  - **🔧 Batting Duel fix: merged as v1.65 (PR #67)** on branch `feature/duelfix` (from `main`). On the owner's phone a duel started after 🧤 Catch kept
    the Catch view: the level tabs did nothing and the pitcher's buddy filled the screen. `bfMode()` now returns `bat` during a duel, and
    `#bdPitcher` has a small default size. The smoke test now starts a duel from Catch and from Derby.
- **🦈 Shark Pants + listen and spell: built, PR #68 open as v1.66** on branch `feature/tweaks` (from `main` after #67). The owner's two small tweaks
  (2026-11-22): the shark outfit had no bottoms, so `sharkPants` (no fin, just pants whose white belly completes the hoodie's circle)
  joins `P5_SETS.shark` (an outfit already counted for the Full Outfit sticker keeps its sticker). Word Builder bank words on Medium and
  Hard now start hidden and are said aloud, because the device voice works well; 👀 Peek shows the word. With no voice
  (`canSpeak()` false) the word still starts on screen. No save changes.
- **🧩 Content Pack 5: Finish the Outfits: merged as v1.58 (PR #58)** on branch `feature/pack5` (from `main` after #57). The owner
  noticed (2026-11-21) that some outfit pieces had nothing to match (the Racing Pants, the Fire Rescue Jacket) and agreed a plan for 25
  clothes: the missing pieces of 10 outfits plus pieces for theme tabs that were empty. New field `p5` (read by `themesOf`), `P5_SETS`
  for 3 stickers. No save changes. No hero cape (would need a new drawing layer; a possible later plan).
- **🎲 Brain Games Free Play coins: built and merged as v1.57 (PR #57)** on branch `feature/brain-coins` (from `main` after #56). The owner
  asked (2026-11-20) for steady coins in Brain Games Free Play so the older children keep coming back to the thinking games: +2 a puzzle,
  no cap, in every Brain Game with 🎲 except Memory Match (farming Easy is accepted). Memory Match, the Maze and the Code Lab keep +1 and
  the shared 10 a day (owner's choice). No save changes.
- **🌀 Curve balls (a Soccer fix, not a new phase): built and merged as v1.56 (PR #56)** on branch `feature/curve` (from `main` after #55).
  The owner noticed Flap was too hard: a perfect 5/5 on Hard (the 🥇 Gold Trophy) was pure luck, about 1 match in 150–400 whatever she did.
  Now a curved swipe (and, a little, a hard flick) makes the keeper worse at guessing, and a curve can send it the wrong way.
  The owner agreed the numbers ("these numbers make sense", 2026-11-20): with great curved shots to the corners about 1 in 20–60.
- The first APK built in Android Studio with no errors (2026-11-14). The owner checked on the device that saves
  survive closing the app and that Back works (popup → room → profiles → exit).
- The app and the Android wrapper were built in a Claude chat session and written into `D:\HangoutRoom`.
  From now on, work continues in VS Code (whole repo) with Claude Code. Android Studio opens only `android/`, to build the APK.

## Git: every PR
- **v1.0 is on `main`** (commit `fd03c3c` "First code v1 commit"). It was committed straight to `main`, not via a PR.
  That commit also picked up a root `.idea/` folder (Android Studio settings from opening the repo root).
- PR #1 "v1 cleanup (v1.1)": merged. Stopped tracking the root `.idea/` and added it to `.gitignore`.
- PR #2 "App version + save upgrades (v1.2)": merged.
- PR #3 "Art Desk (v1.3)": merged.
- PR #4 "Photocard Wall (v1.4)": merged.
- PR #5 "Soccer Field (v1.5)": merged.
- PR #6 "Squishy upgrade (v1.6)": merged.
- PR #7 "Stage (v1.7)": merged.
- PR #8 "Little-sister polish (v1.8)": merged.
- PR #9 "Code split (v1.9)": merged.
- PR #10 "Cozy Loft + Content Pack 1 (v1.10)": merged.
- PR #11 "Shelves + Hair Styles (v1.11)": merged.
- PR #12 "Stage in the Loft (v1.12)": merged.
- PR #13 "Code Lab (v1.13)": merged.
- PR #14 "Code Lab: My Move + If (v1.14)": merged.
- PR #15 "Code Lab: Challenge (v1.15)": merged.
- PR #16 "New fidgets (v1.16)": merged.
- PR #17 "Seasons (v1.17)": merged.
- PR #18 "Sticker Book (v1.18)": merged.
- PR #19 "Pet (v1.19)": merged.
- PR #20 "Buddies (v1.20)": merged.
- PR #21 "Content Pack 2 (v1.21)": merged.
- PR #22 "About & Gift Story (v1.22)": merged.
- PR #23 "Backyard (v1.23)": merged.
- PR #24 "Be the Keeper (v1.24)": merged.
- PR #25 "Brain Games (v1.25)": merged.
- PR #26 "Stage song pack (v1.26)": merged.
- PR #27 "Looks, emotes & night mode (v1.27)": merged.
- PR #28 "Gifts & room layouts (v1.28)": merged.
- PR #29 "Shop filters & big dreams (v1.29)": merged.
- PR #30 "Grown-up helpers (v1.30)": merged.
- PR #31 "Room tweaks (v1.31)": merged.
- PR #32 "Speed check (v1.32)": merged.
- PR #33 "Pattern Train & Word Builder (v1.33)": merged.
- PR #34 "Fraction Bakery & Fact Cards (v1.34)": merged.
- PR #35 "Content Pack 3 (v1.35)": merged.
- PR #36 "Content Pack 4 (v1.36)": merged.
- PR #37 "Extras (v1.37)": merged.
- PR #38 "Music Maker (v1.38)": merged.
- PR #39 "Room depth (v1.39)": merged.
- PR #40 "Studio + getting around (v1.40)": merged.
- PR #41 "Visitors & wishes (v1.41)": merged.
- PR #42 "Play Together (v1.42)": merged.
- PR #43 "Free Play & Puzzle of the Day (v1.43)": merged.
- PR #44 "American spelling (v1.44)": merged.
- PR #45 "Word Builder word bank (v1.45)": merged.
- PR #46 "Little Ones' Corner (v1.46)": merged.
- PR #47 "Dance Maker (v1.47)": merged.
- PR #48 "Backyard Garden (v1.48)": merged.
- PR #49 "I Spy (v1.49)": merged.
- PR #50 "New things to buy (v1.50)": merged.
- PR #51 "Runway (v1.51)": merged.
- PR #52 "Stage Jam (v1.52)": merged.
- PR #53 "Trick Shots (v1.53)": merged.
- PR #54 "Pet Hide & Seek + Fetch (v1.54)": merged.
- PR #55 "Pet Walks (v1.55)": merged.
- PR #56 "Curve Balls (v1.56)": merged.
- PR #57 "Brain Games Free Play coins (v1.57)": merged.
- PR #58 "Content Pack 5: Finish the Outfits (v1.58)": merged.
- PR #59 "iPad + iPhone (v1.59)": merged.
- PRs #60–#104: merged, except #64 (closed). v1.99 "Kitchen polish + Oven Mitts" was PR #104 (2026-11-29).

## What has been tested
- **v1.59 (iPad + iPhone), 2026-11-21:** smoke test 1892 passed, 0 failed, no console errors. New checks: the offline file list in `sw.js`
  matches the page, its version, the manifest, the icon, and the iOS paths faked in desktop Chrome (haptic switch, share-sheet backup, press-and-hold
  picture, device voice, the 📱 Tilt question). The test browser now starts with no voices (this PC has Windows voices). **Not yet tried on a real
  iPad or iPhone** (Add to Home Screen, offline, haptics, share sheet): see the PR.
- `index.html` was tested in headless Chrome at tablet (1180×820) and phone (412×860) sizes:
  every screen, buying, the pop-it flip bonus (+8 coins per full board), squishy and spinner physics,
  decorating, saving across reload, and the Android back/backup hooks with a fake bridge. No console errors.
- The APK builds in Android Studio and runs on the device (see "Where we are").
- **Art Desk (v1.3)** was tested with `tests/smoke-test.js`, which drives the installed desktop Chrome (headless) through its
  DevTools connection, so nothing had to be installed. Run it with `node tests/smoke-test.js`. 40 checks passed with
  no console errors. It covers every screen, plus:
  - every tool, stamp, undo, clear and paper; saving and the coin rules
  - the gallery, and hanging/taking down/deleting posters
  - the "Save your drawing?" prompt on Back, and a draft surviving a reload
  - a backup with drawings, wiping and restoring it, and restoring an old backup without drawings
  - tablet, phone portrait and phone landscape sizes
- **On a device (2026-11-15):** the owner installed v1.3 on an Android phone. The new features worked, and a saved
  drawing was still in the Gallery after swiping the app away and reopening it. So drawing storage (IndexedDB)
  works inside the Android WebView. Not yet tried on her tablet.
- **Photocard Wall (v1.4)**: `tests/smoke-test.js` now has 67 checks, all passing with no console errors. New checks:
  - the corkboard opens the Photocards screen; snapping is free; card stats match the outfit
  - buying a stage, picking a free frame and a title; 10 cards → 3 binder pages; paging
  - bonus cards: the first-drawing card pops up in the room, the flip card gives +10 coins once, the
    "Card Collector" card at 10 cards, and no repeats after a restore
  - pinning (max 3, the oldest pin comes down), the 3 cards drawn on the room corkboard without the fuzz filter,
    and deleting a pinned card unpins it
  - restoring a v1.3 backup (no card fields) and a v1.4 backup with cards and pins
  - Back from Photocards goes to the room; maker and binder at phone portrait and landscape sizes
- **On a device (2026-11-15):** the owner installed v1.4 and all checks from the PR passed.
- **Soccer Field (v1.5)**: `tests/smoke-test.js` now has 99 checks (v1.5), all passing with no console errors. New checks
  (the keeper's guess is fixed in the test so results are repeatable):
  - the window opens the Soccer screen on Easy with Mochi; a goal pays +1 coin; a keeper save; a wide shot
  - tapping a spot in the goal shoots there; a real swipe kicks the ball in the swiped direction
  - the match ends after 5 kicks with the result box; best score saved; "First Goal!" bonus card
  - team kit badge and +1 kit coin; Medium shows Boo, Hard shows Flap; a perfect 5/5 on Hard pays 5×3 + 5
    (+10 for the "Perfect 5/5" bonus card)
  - Back goes to the room; restoring a v1.4 backup (no soccer fields) and a v1.5 one; phone portrait and landscape
  - trophies: Gold for a perfect on Hard, shown in the result box; Silver from an earlier perfect on Medium;
    never given twice (also after a restore); not in the Shop; never placed behind Fuzzy. 99 checks in all.
- **Squishy upgrade (v1.6)**: 114 checks (incl. side squeeze = taller, top press = flatter), all passing, no console errors. New: pressing the middle makes a deep dent
  and squashes the toy; the dent follows the finger; a squeeze counts once; the dent stays and rises back over ~5 s;
  a quick poke jiggles and is not counted; two fingers make two dents and squash more (counted once);
  pressing outside the toy does nothing; every squishy design draws with dents.
- **Stage (v1.7)**: `tests/smoke-test.js` now has 158 checks, all passing with no console errors. New checks:
  - the marquee opens the Stage (Easy, 3 songs); every note chart is the same every time, stays in its lanes, never
    puts notes too close together, gets busier on harder levels; songs are about a minute long
  - "Sound late?" buttons; background music stays off during a song
  - a real tap on time hits a note; a note that goes past is an Oops and ends the combo; a tap between notes does nothing
  - result box, best stars/score, coins per star, First Show!, Full Combo, Superstar and Encore! cards
  - no taps = no stars or coins; half the notes = 1 star; on Hard each pad taps its own lane
  - 3 stars on Hard gives the Golden Mic once (drawn in the room, not in the Shop); the Concert photocard stage is free
  - Back during a song goes to the song list, then the room; restoring a v1.6 backup (no stage fields) and a v1.7 one
  - phone portrait and landscape layouts
  Not tested automatically: how the songs sound and whether taps feel in time on the real tablet (needs ears and fingers).
- **Little-sister polish (v1.8)**: `tests/smoke-test.js` now has 197 checks, all passing with no console errors. New checks:
  - every room gets a colour and a badge; changing them with ✏️; the badge shows on the profile card
  - Easy mode on/off from Settings; it hides tips, makes buttons 52 px or taller, and is off on the profile screen
  - Easy shops (closet, decorate shop, walls, photocard stages) sorted owned-then-cheapest; too-dear items dimmed with 🔒;
    tapping one says "Need N more"; the short ✔ Yes / ✖ No buy box; the normal order comes back when Easy mode is off
  - Soccer and the Stage open on Easy in Easy mode
  - PIN: set (typed twice, a mismatch starts over); delete, make, change and restore ask for it; a wrong PIN does nothing;
    restoring a backup keeps the device's PIN; "Forgot PIN?" needs the right answer to the sum
  - restoring a v1.7 backup (no easy/colour/badge fields)
- **Code split (v1.9)**: 200 checks, all passing, no console errors. The split was done by a script that cut the old
  `index.html` at its section banners and checked the pieces add back up to exactly the old code (no code was retyped).
  New checks: `index.html` loads every `web/js` file in number order, the CSS loaded, the last file ran, and a missing
  file now fails the test (tried by hiding `13-soccer.js`). The owner then built it in Android Studio: it works.
- **Cozy Loft + Content Pack 1 (v1.10)**: 238 checks, all passing, no console errors. New checks:
  - the 🪜 Loft button opens the Loft (own Attic wall, Fuzzy there too); Back goes Loft → room
  - buying and changing walls in the Loft only changes the Loft; My Stuff is shared (something put away in her room
    can be placed in the Loft and moves there); 4 posters per room; trophies and the Golden Mic stay in her room
  - every new closet item draws; buying and wearing one; new clothes count on photocard stats
  - all 8 new decorations in the Shop and drawn in the Loft; new walls and floors
  - heart and star pop-it boards: bought, a sensible number of bubbles, popping them all flips the board and the shape
    stays; back to the square board; Ghosty squishy and Batwing spinner draw
  - restoring a v1.9 backup (empty Loft, square board) and a v1.10 backup; the Loft button fits on a phone
- **Shelves + Hair Styles (v1.11)**: 263 checks, all passing, no console errors. New checks:
  - both shelves are in the Shop and hang on the wall; something dropped near a shelf top snaps onto it; dragging the
    shelf carries what's on it; things off the shelf don't move
  - every hair style draws in every colour; buying a colour once works on all styles; free colours are owned
  - a v1.10-style backup with old swoop hair (e.g. Cotton Candy) restores as Emo Swoop in the matching colour,
    with the colour owned; old photocards still draw
- **Stage in the Loft (v1.12)**: 267 checks, all passing, no console errors. New checks:
  - her first room has no Stage marquee; the Loft has it, fully on its wall, and tapping it opens the Stage;
    Back from the song list goes to the Loft
  - room labels (Soccer, Closet …) show with Easy mode on and are hidden with it off
- **Code Lab (v1.13)**: 301 checks, all passing, no console errors. New checks:
  - the Loft's computer desk opens the Code Lab on Easy with 6 puzzles
  - every one of the 18 puzzles is checked: one Fuzzy and one carrot, only its level's blocks, walls and stars only on
    Hard, Medium can't be done without 🔁, and its stored answer really solves it within the block limit
  - Run with no blocks; a bump (block glows, no coins); tapping a block takes it out and Fuzzy goes back to the start;
    running out of blocks; a 🔁 with nothing after it; 🌟 where there is no star; the carrot without every star
  - solving pays +3 once (not again), the "First Program!" bonus card, all of Easy pays the +5 level bonus, solved puzzles
    get a tick; the block limit stops extra blocks; a Hard maze with 2 stars
  - leaving during a run stops it; Back goes puzzle → list → Loft; Easy mode opens on Easy with bigger blocks and no tips
  - restoring a v1.12 backup (no Code Lab) and a v1.13 one; phone portrait and landscape layouts fit the board and ▶️ Run
- **Code Lab: My Move + If (v1.14)**: 332 checks, all passing, no console errors. New checks:
  - 5 level tabs; every new puzzle is solved by its stored answer within its block limits; a search through every
    shorter program proves each My Move puzzle can't be done without ✨ and each If puzzle can't be done without ❓
  - My Move: the ✨ row is picked first; arrows and 🔁 go into the picked row; ✨ always goes into the program (never
    inside My Move); ↩️ and tapping a block take blocks out; 🗑️ clears both rows; while running, ✨ and the My Move block
    it is doing both light up; ✨ with an empty My Move and a bump inside My Move glow the right block
  - If: walking into a puddle is a "Splash!" oops; ❓ with no arrow after it is an oops; ❓ ➡️ hops over a puddle and
    just walks when there is none; a hop that would land on a toy block is a bump
  - coins: 3 per puzzle and the +5 level bonus on both new levels; a backup keeps the new level and solved puzzles; an
    unknown level falls back to Easy; on a phone the 5 tabs fit (icons only) and both rows, the board and ▶️ Run fit
  - One run had 3 Soccer checks fail by timing (nothing in Soccer changed); the next full run passed everything.
- **Code Lab: Challenge (v1.15)**: 345 checks, all passing, no console errors. New checks:
  - a search through every program and My Move row proves no Challenge puzzle can be solved without ✨, nor without ❓
    when it has puddles; 7 of the 8 answers put 🌟 or ❓ inside My Move; c4's second answer also wins
  - 6 tabs; Challenge shows 8 puzzles and every block; puzzle 1 built by tapping picks up both stars and pays 5;
    all 8 pay 5 each + 10; other levels still pay 3 / 5; backups keep the level; phone portrait and landscape fit
- **New fidgets (v1.16)**: 408 checks, all passing, no console errors. New checks:
  - 6 shelf tabs (icons only on a phone, all fit)
  - Slime: pulling stretches it after the finger and thins the rest; letting go counts one stretch and it snaps back;
    a quick poke leaves a dent that fills in and isn't a stretch; two fingers stretch both sides (counted once);
    5 stretches = 1 coin; touching outside does nothing; every design draws
  - Clicker: buttons go down and up (1 click), the switch flips on and off, the joystick moves and clicks per new
    direction and springs back, one turn of the ball = 3 clicks, the roller ticks; 25 clicks = 1 coin; every colour
  - Maze: every maze is 9×6 with one start and one star hole and can be solved (path search); a finger to the right
    rolls the marble right; the first tilt reading counts as flat; **an autopilot that only sends tilt readings solves
    all 6 mazes without the marble ever entering a wall**; coins 6×3 + 5, a replay pays 1; ⭐ on solved buttons;
    Tilt ON/OFF; the sensor is only listened to while the maze is on screen
  - buying a design of each (owned as `slime:` / `cube:` / `marble:`); a v1.15 backup restores with the new defaults
    (save version 10); a v1.16 backup keeps solved mazes, designs and counts; phone portrait and landscape layouts
  - Not tested automatically: how tilting feels on the real tablet, and whether auto-rotate turns the screen
    while she tilts it (if it does, turn on the tablet's rotation lock, or use 📱 Tilt OFF and a finger).

- **Seasons (v1.17)**: 440 checks, all passing, no console errors. New checks:
  - the season from the date (Sep–Nov autumn, Dec–Feb winter, Mar–May spring, Jun–Aug summer); 4 decorations and a wall
    per season; seasonal things are not in the normal Shop
  - for each season: the Seasons tab lists it first with "✨ In season!" and its icon on the tab; all 16 decorations and
    4 walls are always listed (also in Easy mode)
  - buying the Smiley Pumpkin (15) puts it in the room; buying a seasonal wall in the Seasons tab owns it and puts it up;
    seasonal walls are in the Walls tab too; the Walls and Floors tabs still change the right thing
  - for each season: her room's window and the Loft's window show it; tapping the window still opens Soccer
  - every seasonal decoration draws; a backup keeps them; on a phone the 5 Decorate tabs (icons only) and ✔ Done fit
  - Not checked automatically: how the art looks on her tablet.
- **Sticker Book (v1.18)**: 467 checks, all passing, no console errors. New checks:
  - 45 stickers on 6 pages (6 or more each), all different ids, every one draws and measures progress
  - stickers she had already earned (22 in the test room) all arrive the first time, in one box, +2 coins each;
    never given twice; the dot on 📒; the book's count; earned = colour + name, others = grey + hint + bar; new ones
    sparkle; a page counts as seen once open; tab dots for other pages; the dot goes once every page is seen
  - tapping a grey sticker shows what to do and "have / need"; Back goes to the room
  - the daily gift is counted (`stats.dailies`) and the 7th gives the Gift Box sticker (+10 gift, +2 sticker)
  - a sticker earned while playing (the clicker) is a message, never a box over the game
  - Easy mode: bigger stickers, no hint text on grey ones
  - a v1.17 backup restores with an empty book (save version 11); a v1.18 backup keeps the stickers and gives nothing twice
  - phone: 📒 and ⚙️ fit in the room's top bar (icon-only 🛋️), the 6 page tabs fit, 3 stickers across
  - Test change: stickers pay coins, so the test pauses them (`window.STK_TEST_PAUSE`) until their own checks, so the
    other games' exact coin checks still add up. The test also now waits for the page to finish loading (a cold start
    right after files changed was sometimes slower than its fixed 1.2 s wait).
- **Pet (v1.19)**: 500 checks, all passing, no console errors. New checks:
  - 4 pets, 5 things to wear, 5 tricks; every pet draws with every accessory
  - the empty bed with 🐾 ? by Fuzzy; tapping it opens "Pick a pet!" (4 pets, free); the Ghost Kitten (Misty) appears in
    the bed and says hi in Fuzzy's bubble
  - tapping the pet opens its menu; 🤚 Pet = +1 heart, a floating heart and a trick; patting again at once = a trick but
    no heart; the pet never earns coins; the 10th heart teaches Spin (shown, and said)
  - 🍪 Treat: -2 coins, +3 hearts, a cookie; no treat (and no hearts) without the coins
  - 🎀 Dress: 6 tiles; buying the crown (15) puts it on; off and on again is free; ✏️ Name (Wisp); 🔄 Change to the
    hamster (Twinkle, 0 hearts, still crowned) and back (Wisp kept her 13 hearts)
  - every pet drawn in the room; the pet is in the Loft too; while decorating, tapping it does nothing; Back closes its menu
  - pet stickers: New Friend + Pet Stylist, then Best Buddies + Trick Star at 100 hearts (and Dance)
  - a v1.18 backup restores with no pet (save version 12); odd pet data (unknown pet, negative hearts) is made safe;
    a v1.19 backup keeps the pet, name, hearts and crown; Easy mode: big buttons; phone: the menu and Dress-up fit
  - The sticker count checks now expect 49 stickers (4 new for the pet).
- **Buddies (v1.20)**: 546 checks, all passing, no console errors. New checks:
  - 5 buddies × 3 faces × every fur draw cleanly; every starter look uses real closet items
  - an old look (no buddy or face saved) draws exactly the same picture as before; unknown ids fall back to the bunny
  - the new short hair, Sky Stripe Tee, Cargo Shorts, High-tops and Backwards Cap draw, and hair colours work on them
  - Closet: 🐾 Buddy is the first tab, 😊 Face is there, both free; picking a dino keeps the outfit; Surprise me keeps
    the buddy, face and fur; the room and the pet bed show with every buddy
  - New Room: 6 buddy pictures (no words, each 48 px+), the classic bunny picked; picking the dino picks Mint fur;
    picking Sky fur redraws every picture; the room is made with the dino look in Sky, the starter clothes free
  - tint: a new green room has green buttons and bars; the profile screen is never tinted; ✏️ under a room switches it
    off and on; pink rooms look classic; every room colour has a tint; Easy mode and the tint work together
  - photocards: an old card still draws a bunny, a new one the dino
  - a v1.19 backup restores as bunnies with the tint off (save version 13); odd buddy data is made safe; a v1.20
    backup keeps the dino and the tint; phone: the New Room pictures fit
  - furniture colours: with none saved, both rooms draw their classic colours; a new green room gets the Leafy Green
    wall (free) and green furniture in both rooms (the Loft's beams stay wood); the room labels take the room colour;
    Decorate's 🎨 Colours tab has 4 pieces × 11 swatches (48 px+); Sky paints the desk, free; Classic brings the old
    wardrobe back; the Loft tab lists the Loft's pieces; white beams; backups keep the colours, odd ones are made safe
  - The Closet hair check now expects 11 styles; the phone Decorate check now expects 6 tabs.
- **Content Pack 2 (v1.21)**: 593 checks, all passing, no console errors. New checks:
  - 16 new clothes, each with a theme; each one draws on every buddy with no broken numbers and is in the Closet;
    buying the Dino Spike Hoodie (20) and wearing it; the new clothes count on photocard stats (Sporty 5)
  - nothing in the whole app is named "boy" or "girl"
  - 12 new decorations in the Shop; buying the Dino Plush (20) puts it in her room; 4 new walls and 3 floors (Outer Space
    bought and put up); all 12 decorations drawn in the Loft with the new walls and floors
  - fidgets: 3 pop-it colours and the Rocket and Dino boards (sensible bubble counts; popping them all flips the board);
    every squishy extra, spinner picture and slime picture exists; the new squishies, spinners, slimes, cubes and marbles
    are listed and draw; buying the Rocket spinner
  - stickers: 53 in all; the theme counts include clothes, walls, fidget designs and decorations (also in My Stuff);
    3 dino and 3 space things give Dino Fan and Space Cadet (+2 each), not Road Trip or Hero Squad
  - a backup keeps the pack clothes, wall, spinner, plush and sticker
  - Test changes: the sticker count check now expects 53; the clicker check now uses the last cube in the list.
  - One early run stopped at the Art Desk reload step (a slow page load, nothing to do with this change); the next runs passed.

- **About & Gift Story (v1.22)**: 616 checks, all passing, no console errors, both **with** the owner's
  `web/about-local.js` and **without** it (moved aside for one run). New checks:
  - the personal file's `<script>` sits right after `25-about.js`; a missing file isn't counted as an error
  - Settings → 💌 About opens the About screen; generic words with no local file ("made just for you")
  - the timeline has every version from 1.0 to `APP_VERSION` in order, each with a date, icon, name and why line;
    this version has news and is highlighted; the certificate shows Edition 1 of 1, the version and the start date
  - a local file's nicknames ("Dear Zip, Bean and Moss," / "Zip, Bean & Moss"), letter, signature and one why line
    are used; odd local values fall back to the generic words
  - 5 taps on the buddy show nothing with no secret and show the secret when there is one
  - Back and ⬅ Room go to the room; What's New shows once after an update, not again, only this version's news for an
    old save, and restoring a backup doesn't bring it back; on a phone the certificate and letter fit the width

- **Backyard (v1.23)**: 656 checks, all passing, no console errors. New checks:
  - the room bar's two buttons in each room (Room: Loft + Yard; Loft: Room + Yard; Backyard: Room + Loft); 🌳 Yard opens
    "…'s Backyard" with the White Picket fence and Grass; the tree, goal, shed, easel, Fuzzy and the pet are drawn
  - Back goes Backyard → room; the goal opens Soccer and Back from Soccer returns to the Backyard
  - each season shows in the sky, on the tree and on the ground
  - Walls/Floors tabs: only the 5 fences / 5 grounds outside, none of them inside; buying the Garden Hedge (15) and Sandy
    Beach (15) changes only the Backyard; the Seasons tab has decorations but no walls outside
  - the Shop lists the 8 outdoor things first outside; buying the Trampoline (30); String Lights land on the fence
  - Colours: shed + chalkboard rows; painting the shed Sky is free
  - My Stuff: a trampoline put away outside can be placed in the Loft; all 8 outdoor decorations and all 5 fences draw
  - stickers: 55, the two new ones at the end; 5 things outside and 3 outdoor things earn them
  - a v1.22 backup restores with an empty Backyard (save version 14); a v1.23 backup keeps it; odd Backyard data
    (not an object, an indoor wall, an unknown ground) is made safe; on a phone both room buttons fit (48 px+)
  - Test changes: sticker counts now 55; the Buddies backup check accepts save version 13 and up; the What's New checks
    set `whatsNew.wait=0`.
- **Be the Keeper (v1.24)**: 696 checks, all passing, no console errors. New checks:
  - Soccer still opens in Kick mode; the ⚽ Kick / 🧤 Keep buttons; Keep changes the title and the level tabs (🐸 🤖 🦊)
    and hides the kicker; the buddy in goal is drawn from her own look
  - all 45 shots are inside the goal and each one is saved by diving to it; on Medium and Hard, standing still saves at
    most 2 of 15; Easy shots are much slower than Hard ones
  - Easy: tapping the flying ball dives to it and saves (+1 coin, 🧤 dot, saves count); no dive = a goal, nothing lost;
    tapping the goal dives there and a second tap changes the dive; the result box after 5 shots; the next match uses the
    next 5 shots
  - Medium: one dive per shot; a save with the team kit pays 2 + 1; the Kick level is not changed
  - Hard: a perfect 5/5 pays 5×3 + 5 and wins the Gold Glove, which stands in the Backyard at its own spot; an earlier
    5/5 on Medium gives the Silver Glove; never twice; both draw; not in the Shop
  - Back goes to the room; Soccer remembers Keep; Easy mode opens Keep on Easy; back to Kick shows the kicker and Mochi
  - 3 stickers at the end of the list; First Save earned, Glove Case 2 of 3; on a phone the 5 tabs fit
  - a v1.23 backup restores in Kick mode with no keeper record (save version 15); a v1.24 backup keeps everything;
    odd keeper data is made safe
  - Test changes: sticker counts now 58; the Backyard backup check accepts save version 14 and up.
  Not tested automatically: how diving feels with a finger on the real tablet.
- **Brain Games (v1.25)**: 743 checks, all passing, no console errors. New checks:
  - the Backyard chalkboard is a hotspot and opens the menu (3 games, 0 / 24 each)
  - all 72 puzzles: 8 per level, ids all different; every Snack Stand answer is among its choices (3 on Easy, 4 after,
    whole numbers, the answer not always in the same place, the Hard answers right); every Memory set has 3 / 6 / 10
    different pictures that all draw, never her own buddy next to the other buddies, the same board every time; Number
    Pop: Easy has 3+ to pop, Hard has every factor and nothing bigger, Medium pairs always work out
  - Snack Stand: a wrong answer wobbles (nothing lost), the right one pays +2, turns its button green and shows Next;
    all 8 Easy pay 8 × 2 + 5; a replay pays nothing; the Medium and Hard tabs
  - Memory Match: two different cards turn back over (a third tap waits meanwhile); all pairs solve it (+2); Hard is 20
    cards in 5 columns
  - Number Pop: a wrong bubble wobbles; Easy pops every 2; Medium picks one, a wrong pair shows its sum, right pairs pop;
    Hard says what is left over and pops the factors of 12
  - Back: puzzle → menu → Backyard; Easy mode opens every game on Easy with no reading; 4 stickers at the end (Code &
    Brain page); phone layouts fit (20 cards, 48 px puzzle buttons)
  - a v1.24 backup restores with Brain Games at the start (save version 16); a v1.25 backup keeps solved puzzles and
    levels; odd Brain Games data is made safe
  - Test changes: sticker counts now 62; the keeper backup check accepts save version 15 and up; the What's New check
    allows for the box showing only the last 3 updates; the Hard perfect kick test waits for each kick to finish
    (it could miss a kick on a slow run). Brain Games sits last in `index.html`, so older checks that click the first
    `[data-lvl]` tab still find Soccer's.
- **Stage song pack (v1.26)**: 755 checks, all passing, no console errors. New checks:
  - 8 songs in order (the first 3, then the 5 new ones), each a complete recipe; the older chart checks now cover all 8
    (fixed, in their lanes, never too close, busier on harder levels, 55–75 s long)
  - the song list shows all 8 with no scrolling on the tablet, big buttons; 2 across on a phone, fitting the width
  - Dino Stomp plays and pays 3 × 2 coins for 3 stars; Hard Rocket Launch has 3 lanes and saves 3 stars, with still just
    one Golden Mic; the song list shows the new stars
  - Encore! still means the first 3 songs; 4 song stickers at the end (Stage page); Dino Stomper, Lift-off! and
    Sweet Dreams earned; Whole Setlist needs 3 stars on all 8
  - Test changes: sticker counts now 66; the song-list count check now expects 8.
  Not tested automatically: how the new songs sound on the tablet.
- **Looks, emotes & night mode (v1.27)**: 786 checks, all passing, no console errors. New checks:
  - save version 17; the Closet's ⭐ My Looks row (4 slots + 💾, all 48 px or more); keeping a look (without buddy, face or
    fur); wearing it back (the buddy stays); 💾 + a full slot asks first, ✔ replaces; a look with unknown ids changes nothing
  - Fashionista with 4 looks; the 2 new stickers at the end of the Room & Style page
  - tapping the buddy shows 4 big emote buttons; Dance and Nap play (one at a time) and end by themselves
  - 🌙 turns the lights off in one room only and is saved; the dark layer, the night window and a lamp's glow are drawn;
    taps still go through; Night Owl; the Loft's own setting and its lamp; the Backyard's sky; decorating lifts the dark;
    ☀️ turns it back on; decorating hides 🌙 and the emote buttons
  - a v1.26 backup restores with empty looks and lights on; a v1.27 backup keeps them; odd data is made safe
  - phone: the looks row, the emote buttons and 🌙 fit on the screen
  - Test changes: the sticker count is 68; the "comes before" sticker checks now find their place by sticker id instead of
    counting from the end, so new stickers no longer break them; the Brain Games restore check accepts save version 16 or later.
  Not tested automatically: how the emotes and the night glow look and feel on the real tablet.
- **Gifts & room layouts (v1.28)**: 817 checks, all passing, no console errors. New checks:
  - save version 18; Settings' 🎁 button; 5 / 10 / 20 coins; posters and prizes can't be given; "who" lists every other
    room (not this one) with big buttons; nothing is sent before ✔; ✔ moves 10 coins into the other room's inbox; Kind Heart;
    coins she doesn't have can't be given; the 🎁 tile in My Stuff; giving a decoration takes it out of her stuff
  - the other room shows the gift pile with a 2; tapping opens the first gift (who from, confetti, coins added); the
    decoration gift lands in the room; a gift from a newer app waits unseen
  - 🏠 Layouts: 3 empty slots; saving keeps wall, floor and spots; picture + 📂 Load; Interior Designer; loading asks first,
    puts spots and the wall back and brings a thing back from the Loft; newer things go to My Stuff; a thing given away
    is skipped (she's told); saving over asks first; each room has its own layouts
  - a v1.27 backup restores with no gifts and empty layouts; a v1.28 backup keeps them; odd data is made safe
  - phone: the give box fits; the Layouts tab and slots fit
  - Test changes: sticker count 70; the looks checks accept save version 17 or later; the phone Decorate-tabs check is now
    for 7 tabs.
  - Note: the 🧤 keeper checks are timing-sensitive. They failed twice while Android Studio was busy on the PC, then passed
    with no change to that code.
  Not tested automatically: how the gift opening feels, and passing the tablet between two children.
- **Shop filters & big dreams (v1.29)**: 842 checks, all passing, no console errors. New checks:
  - save version 19; every theme in `THEME_IDS` names a real item; Closet chips (All first, Emo and Dino, no Dreams,
    48 px); 🦇 Emo shows exactly the 3 emo tops; 🦕 Dino the dino hoodie; a tab with nothing of that theme goes back to
    All; ✨ All shows every top again
  - Shop chips with ⭐ Dreams and 🌳 Outdoor; Dreams shows the 5 dreams (60–100, starred); only dreams cost more than
    40; every dream draws; the Arcade and Aquarium glow at night
  - Save up: the offer, the bar (10 / 100, 90 more), the chips not squashed under it, a second tap says how many
    more, ✖ stops it, "get it now" with enough coins, a normal buy that places it, costs 80 and clears the goal;
    Dream Come True
  - Easy mode: icon-only 56 px chips; a v1.28 backup restores with no goal; odd data is made safe; phone: chips and
    bar fit the width
  - Test changes: sticker count 71; the v1.28 checks accept save version 18 or later. The 🧤 keeper Easy-match step now
    waits inside the page and dives on the first frame the ball flies, so a busy PC can't make it miss (that was the
    flaky failure seen in v1.28).
  Not tested automatically: how the dream items look on the tablet.
- **Grown-up helpers (v1.30)**: 872 checks, all passing, no console errors. New checks (with a pretend Android bridge
  that records what it's asked to say and save):
  - save version 20; "Last backup: never", then today after saving a file, "12 days ago", "yesterday"; restoring keeps
    this device's time; on Android the time waits for the wrapper's `backupSaved()`
  - no Read to me switch in the browser; on Android it's off with Easy mode off, on by default in Easy mode, and the
    switch turns it off and on; Decorate says "Decorate" (no emoji), a Shop tile its name, a hotspot "Closet";
    nothing during a song, a double tap once, nothing when off
  - the 📷 button under 🌙 (48 px, hidden while decorating); it saves a real 1500 × 1050 PNG of the room (checked by
    reading pixels back); Say Cheese!; a photocard's 📷 Save picture saves the card and keeps the box open
  - a v1.29 backup restores with Read to me following Easy mode; odd data made safe; phone: 📷 and the backup line fit
  - The saved room picture is written to `tests/shots/I02-room-snapshot.png` so it can be looked at.
  - Test changes: sticker count 72; the v1.29 checks accept save version 19 or later.
  Not tested automatically (needs the tablet): the real voice, the save picker for pictures, and that the PNG opens in
  the Gallery or Files app.
- **Room tweaks (v1.31)**: 881 checks, all passing, no console errors. New checks: touching the back decoration brings
  it to the front (drawn last and saved last), the same for a wall thing (still behind standing things), the buddy
  stays in front, placing from My Stuff puts it in front; on phones (360 px, 360 px Easy, 412 px) the room name shows in
  full and the buttons stay 48 px+ and on screen; on the tablet the bar is still one row. Screenshot
  `tests/shots/J01-phone-room-bar.png`. Also fixed: the y-sort of standing things had been commented out by mistake
  (since v1.28), so they were already drawn in list order; now that order is on purpose.
- **Speed check (v1.32)**: 892 checks, all passing, no console errors. Measured in headless Chrome on the owner's PC with
  the CPU slowed 6× (about a modest tablet), with 30 decorations in each room (including every moving one).
  "Open" times run from the tap to the next drawn frame; "doing nothing" is how much work the page does per second
  while nobody touches it (1000 ms/s = the tablet's main thread is never free).
  | | Before (v1.31) | After (v1.32) |
  | --- | --- | --- |
  | **Room, doing nothing** | **~990 ms/s** | **~15–80 ms/s** |
  | **Closet, doing nothing** | ~430–590 ms/s | ~0–30 ms/s |
  | Wear something you own (Closet) | ~240–330 ms (whole grid) | ~75–120 ms |
  | Move a thing with the Shop open | room + Shop redrawn (~300 ms more) | room only |
  | Open a room / Loft / Backyard | ~175–300 ms | ~185–415 ms (no change, run-to-run noise) |
  | Open the Closet / change tab | ~230–325 ms | ~250–345 ms (no change) |
  | Open Decorate on the Shop | ~550–730 ms | ~455–620 ms |
  | Sticker Book | ~100–115 ms | ~130–250 ms (no change, noise) |
  What was slow, and the fixes:
  - A room doing nothing was the big one. The buddy's breathing, the pet, the gift pile and the lava lamp, fairy lights,
    light stick, speaker and Stage sign (SVG `<animate>`) moved smoothly, so the whole room SVG (with its `#fuzz` and
    `#glow` filters) was laid out and redrawn 60 times a second. Now every endless idle animation is a CSS animation with
    `steps()` on a shared 0.2 s grid; they all start when the room is drawn, so the room is redrawn 5 times a second,
    and Chrome sleeps in between. The moving decorations are `.an-*` classes under `#roomSvg`, so Shop tiles stay still.
  - The gift pile's wiggle used the separate CSS `rotate` property, which made Chrome redraw every frame even when
    stepped. It now wiggles an inner group with `transform`.
  - The main loop asked for a new frame forever, even on screens that draw nothing. It now runs only on
    `LOOP_SCREENS` (Soccer, Stage, Fidget Shelf), and `show()` wakes it (`wakeLoop`).
  - Wearing an owned item redraws only the big buddy, the ✔ outline and My Looks (`closetWear`); buying still redraws all.
  - Dropping a moved thing redraws the Decorate grid only on 📦 My Stuff or when it was put away.
  - Still the slowest: opening Decorate on the Shop (~500 ms slowed 6×, about 80 ms on the PC). It is spread over
    reading, laying out and drawing ~50 tiles (no single hot spot; skipping off-screen tiles and dropping filters did
    not help), so it was left alone. `09-screens.js` is 35 KB, under the 40 KB limit, so it was not split.
  - New ⚡ Speed check in the smoke test: no SVG `<animate>` anywhere; every endless room animation is stepped and uses
    `transform`/`opacity`; the lava lamp still moves; Shop tiles don't move; moving a thing doesn't rebuild the Shop;
    the main loop rests on the room and wakes on Soccer; wearing an owned item keeps the grid. Then it prints the
    timings above and fails only on a big slowdown (any screen over 1.5 s, or a resting room over 500 ms/s).
  - One Keeper check ("no dive: Hop scores") failed once in four full runs and passed in the others; it waits on the
    match timing, so it is a timing flake on a busy PC, not a code fault.
  Not tested automatically: how the stepped movements look on the tablet (the buddy and pet move only 2–6 px, so they
  should look the same; the lava blobs and speaker notes now hop about 4 px at a time, which may look a little less
  smooth) and how warm the tablet gets.
- **Pattern Train & Word Builder (v1.33):** `tests/smoke-test.js` has 914 checks, all passing, no console errors. New checks:
  every wagon code is a known colour/shape/number with one ❓; on Easy and Medium only the answer makes the train repeat
  (the pattern shows at least twice); the Hard answers and hints; Word Builder letters, word lengths, pictures and tiles
  (the same order every time, every letter there); playing Easy/Medium/Hard of both games (wrong tries wobble, right
  ones pay +2); SOCCER with two Cs; phone fit; the 2 stickers; Brain Champ still counts only the first 3 games; saved
  levels for the new games kept and odd ones made safe; a bonus photocard has no Delete and `delCard` refuses it.
  The early Art Desk "draft survives" check crashed once because the page reloaded slower than its 1.5 s wait (busy PC);
  the next full run passed.
  Not tested automatically: Read to me saying the words on the tablet (the browser has no voice), and how small the
  8-wagon trains look on a real phone (they fit; the choice wagons are big).
- **Little Ones' Corner (v1.46):** `tests/smoke-test.js` has 1391 checks, all passing, no console errors. New checks: save version 27;
  the 🧸 button in all four rooms (48 px+, Read to me says Play, one row on the tablet, icon only at 360 px); the menu's 3 big
  buttons; 12 pictures with 4–8 areas each, and **every area of every picture can really be tapped** (a point where it is on top);
  picking a crayon, filling, ↩️ undo, finishing (🌟, +1, counted), the background, saved colors, the ⭐ in the list, 🎲 and 🗑️ (asks
  first); 🖼️ Hang it up makes a real 800 × 560 Gallery drawing (+5, counted), again with the same colors does nothing, after a
  change it updates the same drawing; the Sound Mat's 8 pads (C D E G A notes), two fingers at once, every fun sound, no coins;
  Peekaboo's 6 spots (4 on a phone), an empty spot is never "wrong", finding the friend (+1, counted), a new round by itself, a
  fresh round after leaving; +1 coins stop at 10 a day with a note and come back the next day; the 6 stickers; Back; phone
  portrait and landscape layouts; restoring a v1.45 backup, a v1.46 backup and odd data.
  Older checks changed: the sticker count (107 on 8 pages), the phone sticker tabs (now two rows on a narrow phone), the v1.43
  backup check (save version 26 or later) and the v1.45 Gift Story check (no longer the current version).
  Not tested automatically: how the sounds and "Peekaboo!" voice feel on the tablet, and whether the little ones find 🧸.
- **Word Builder word bank (v1.45):** `tests/smoke-test.js` has 1333 checks; all pass except the old Soccer "a wide shot misses" check, which failed once on a timing hiccup (it passed on the run before; nothing here touches Soccer); no console errors. New checks: the
  bank's size, letters, lengths (Easy 3–5, Medium up to 9, Hard up to 11) and no repeats; the left-out words are gone and the theme
  words are in; American spelling; every picture draws; extra letters never appear in the word; Easy traces faint letters and wins;
  a wrong letter fills nothing; Hard shows the word, ✋ hides it, 👀 peeks and keeps progress, and wins; made-up words never count
  as solved; the longest words fit on a phone; no 🔊 in a browser; Easy mode's short question; a Word Builder 📅 day pays +5 once.
  The v1.43 checks now expect 8 makers, a 6-game daily turn, and 🎲 in Word Builder.
- **American spelling (v1.44):** `tests/smoke-test.js` has 1305 checks, all passing, no console errors. New checks: no British
  spelling in any app file (web/ and index.html), the season shows as Fall with its saved id still autumn, no British word in
  item names, sticker hints, song descriptions or the Gift Story, and Decorate's tab says 🎨 Colors.
- **Free Play + Puzzle of the Day (v1.43):** `tests/smoke-test.js` has 1301 checks, all passing, no console errors. New checks:
  7 makers (not Word Builder or Fact Cards); 150 seeds for every game and level all make a fair puzzle; the same seed makes the
  same puzzle and different seeds make many different ones; the checks catch broken puzzles and pass every fixed puzzle; Snack
  Stand and Bakery answers are among the choices; Memory pictures draw; Code Lab answers fit their blocks and Medium needs 🔁.
  📅: the 5 games turn by date; the card sits next to 👯 above the games; no streak words; it opens today's game at her level
  (Easy in Easy mode); the same puzzle all day; +5 once, then "Solved today" and free practice; a new game the next day.
  🎲: in the 5 games (not Word Builder or Fact Cards), lit while playing; +1 and 🎲 Another one!; a tab makes one at that level;
  a made-up puzzle of every game and level solved on screen; 15 solved = +10 coins (10 a day) and 15 counted; the gentle note once;
  a new day refills; the dice glows when a level is done; 4 made-up mazes solved by tilting, never inside a wall (+1, counts for
  Marble Marathon, not saved); the Code Lab tile on Easy and Medium only, a made-up board solved (+1, not saved); Back; 3 stickers;
  phone layouts; a v1.42 backup restores (save version 26) and odd data is made safe. Older checks updated: 101 stickers, the
  puzzle-number count ignores 🎲, the Bakery sticker check finds its place by id, the v1.41 restore accepts version 25 or later.
  First run: 7 failures. The maze maker gave up on 4 of 150 seeds (it only succeeded 3% of the time), so it was rewritten as a
  corridor maze; the rest were test mistakes (the test's "next day" was the same day, which also broke two coin checks).
- **Content Pack 4 + fidget allowance (v1.36):** `tests/smoke-test.js` has 1064 checks, all passing, no console errors.
  Allowance checks: 30 paid then nothing, the gentle note (no countdown), a flip near the limit pays the rest, a new
  day refills, a full pop-it board still pops and flips but pays nothing, odd `fidPay` made safe, save version 21.
  The Keeper checks still sometimes fail by timing on a busy PC (seen once more); the next run passed.
  Pack 4 checks: New checks: 17 clothes
  draw on every buddy, on a photocard row; no "boy"/"girl" and prices 10–40; the 🐮 Farm chip sits before 🌳 and ⭐;
  ⚽ Sport tops show the old jersey and the new ones; buying the tee and the plush; **the plush snaps onto a Little Shelf,
  rides with it and is narrower than it**; 14 decorations draw in the Loft, the farm set in the Backyard, the UFO Lamp
  at night; walls, floors; the 🏀 and 🦖 pop-it boards (12–35 bubbles, flip); every new fidget draws; sticker counts
  (soccer things count for All-Star) and pay; a backup keeps the plush, its shelf and the squishy. Older checks updated:
  the 🦕 Dino tops now include the Dino Nugget Tee, and there are 10 outdoor decorations.
- **Content Pack 3 (v1.35):** `tests/smoke-test.js` has 998 checks, all passing, no console errors. New checks: 18 clothes
  draw on every buddy with no broken numbers, all on a photocard row; no "boy"/"girl" and prices 10–40; the new chips sit
  before 🌳 and ⭐ and filter right (🍵 Cozy tops, 🎤 Stage old + new, 🐚 Ocean in the Shop); buying a top, the Seashell
  Bed and a wall; 14 decorations draw in the Loft and the 3 lamps glow at night; 4 walls and 4 floors; pop-it boards
  have 12–35 bubbles and flip; every new squishy, spinner, slime, cube and marble draws; sticker counts (fidgets and
  My Stuff count; older stage things count for Stage Star) and pay; backup keeps it all; phone closet fits.
  The test also had two small fixes of its own: the sticker checks for Brain Games 3/4 now look at the Code & Brain page
  (the pack's stickers come later in the list), and a Keeper check that broke when a shot was on the left (`x--0.2`).
  Runs can still stop by timing on a busy PC (seen once at the Art Desk reload and once in Keeper); a stray headless
  Chrome left by a crashed run also caused failures until it was closed. The next run passed everything.
- **Fraction Bakery & Fact Cards (v1.34):** `tests/smoke-test.js` has 941 checks, all passing, no console errors. New checks:
  7 games and the 📇 button on the menu; every Easy treat has the right number of pieces and the uneven cuts really are
  uneven; Medium fractions are whole numbers of pieces; the Hard answers; every fact puzzle has 3 different answers in
  a fixed order, a full card, all 3 topics on every level, and the answer moves around; playing Easy/Medium/Hard of the
  Bakery (wrong tries explain, toppings toggle, the counter, ✔); Fact Cards Easy and Medium, the new card in the win
  box, the binder (24 slots, found cards open, a ❓ offers ▶ Play it), Android Back from the binder; phone fit; stickers;
  saved levels for the new games. One bug found by the test and fixed: the binder slots used the class `empty`, which
  already means "span the whole row" in the app's CSS, so they are `fc-none` now.
  Not tested automatically: tapping pizza slices with a finger on the tablet.

- **Backyard Garden (v1.48)**: 1504 checks, all passing, no console errors. New checks: the shed is the 🌱 Garden hotspot
  (Easy label, Read to me); planting plot-first and seed-first; buying a seed once; growth by test date (0–3 days, weeks later,
  and a date going backwards never shrinks a plant); watering changes nothing saved and never shows a countdown; the shed's
  flower box; picking pays +3 and gives each kind's pot once, drawn in the Backyard and never in the Shop; the 4 stickers;
  Back to the Backyard; 5 screen sizes (plots and 48 px seed packets fit); a v1.47 backup restores with an empty garden,
  and odd garden data is made safe. Not tested automatically: how it feels over real days on the tablet.
- **Dance Maker (v1.47)**: 1453 checks, all passing, no console errors. New checks: the Stage sign hangs right above the
  Loft keyboard (and the Easy label doesn't cover it); 💃 from the Music Maker and the Stage (Back goes to each); filling and
  emptying beats; ▶ Play moves on the beat with the main loop on, room music quiet; 🕺 free dance on the next beat; ⏹ stops the
  loop; the music list (Beat, My loop, saved loops, 8 songs) and each one's speed; a song ends by itself and counts once;
  saving and the 3-a-day coins; Load, Ideas (asks over an unsaved dance), Clear; the 3 stickers; leaving the screen or the app
  stops it; Easy mode; phone, small phone, phone landscape, tablet and upright tablet layouts; restoring v1.46 and v1.47
  backups and odd data. Not tested automatically: how the moves look in time with the music on the real tablet.
- **I Spy (v1.49)**: `tests/smoke-test.js` has 1552 checks, all passing with no console errors (48 new). New checks: the 🔍 button
  and clue card; decorations and built-in furniture can be spied (the owner's browser test found decorations were skipped,
  because they let taps through outside Decorate; fixed with `body.spying #roomSvg .deco{pointer-events:all}`); a wrong tap
  changes nothing; 💡; a real mouse tap finds a thing; a round pays +2, 10 a day, and a new day pays again; ⭐/⭐⭐/⭐⭐⭐ clues
  and theme hints met by any matching thing; Easy mode; the 🔦 flashlight follows the pointer; too few things; ✖, Back and
  leaving the room; hidden while decorating; the 3 stickers; 5 screen sizes; restoring v1.48 and v1.49 backups and odd data.
  Not tested automatically: how the flashlight feels under a finger on the real tablet.
- **Stage Jam (v1.52)**: `tests/smoke-test.js` has 1682 checks, all passing with no console errors (50 new). New checks: the 🎸 tab
  and the loop picker (my loop now, saved loops, ideas), the 3 jam sounds, the band plays all 8 steps, real taps and a slide on the
  5 pads, a tap above the stage is not a note, the crowd cheer, Stop under and over 20 notes, the 3-a-day coins and a new day,
  Back at every step (from the Stage and from the Music Maker), a song still plays after a jam, leaving the screen keeps the coins,
  Easy mode, 4 screen sizes, the 3 stickers, restoring v1.51 and v1.52 backups and odd data. The Music Maker's button row was
  checked on a sideways phone (it wrapped; the side column is now 380 px). Not tested automatically: how in time the pads feel
  with the band on the real tablet's speakers.
- **Trick Shots (v1.53)**: `tests/smoke-test.js` has 1736 checks, all passing with no console errors (58 new + 16 changed). New checks: every
  trick can be done with its recipe shots; 🌀 and 🍌 can't be done with any straight shot (every tap position is tried); 🧱, 🌈 order and
  the 🎯 moving star; a real tap does ⭐; +3 / +1 / 10 a day / a new day; a wall bounce, misses and the 💡 hint; a balloon partly popped;
  every trick drawn; the prize once at its spot; Kick and Keep still work; Back; Easy mode; 4 screen sizes; stickers; backups and odd data.
  The Soccer tabs were measured at 360, 412, 620 and 1180 px in all 3 modes: on phones they are now tighter (44 px tall), and under
  400 px ⚽ and 🧤 show icons only. A first full run failed the ⚡ speed check with every screen ~2× slower (the machine was busy); the
  rerun was normal (Shop 1080 ms). Not tested automatically: how hard a curved swipe feels on the real tablet.
- **Pet Hide & Seek + Fetch (v1.54)**: `tests/smoke-test.js` has 1786 checks (about 55 new). The full run passed 1785 with no console errors; the
  one failure was the v1.53 section still expecting the app to say 1.53, fixed like the older sections (it now only checks the Gift Story).
  New checks: the menu buttons only with a pet; the curtain, then the pet behind a real spot with 8–45% showing (16%+ in Easy mode) and the
  stepped wiggle; wrong taps count nothing; the hint after 3; a redraw keeps the spot; finding by the pet or the spot (+2 hearts, no coins);
  🔁 picks another spot; the Loft and the Backyard; a bare Studio says so; glowing eyes at night; Back and leaving end it; Fetch by swipe and by
  tap (lands on the floor, +1 heart, no coins); buying and switching toys; the yarn string; no games while decorating; 3 screen sizes;
  stickers; backups and odd data. Speed check: Shop 1363 ms (under 1.5 s), the room doing nothing 87 ms/s. Not tested automatically: how easy
  a peeking pet is to spot for the little ones, and how a throw swipe feels on the real tablet.
- **Pet Walks (v1.55)**: `tests/smoke-test.js` has 1833 checks (51 new). The full run passed 1829 with no console errors. Of the 4 failures,
  1 was the v1.54 menu check expecting exactly 2 play buttons (there are 3 now), and 3 were a flaky v1.54 check: its "wrong tap" landed on
  the buddy, which counts as a find when the pet happens to hide right next to the buddy. The wrong tap now picks a point well away from the
  hiding spot and the pet (also fixed on `feature/petplay`). After the fix, the two pet sections passed 3 runs in a row (101 checks each); the
  full test was not run again. New checks: the 🦮 menu button; 4 path cards; standing still the scenery is paused, holding 👣 slides it;
  letting go keeps the distance; the sniff, the find card (+1 heart, no coins), 5 different new finds, home (+3); an animal is waved goodbye;
  new finds first; the 8th find gives the jar once in My Stuff; the book (32, gray when not found); Back at every step; leaving stops the
  walk; every path drawn; 4 screen sizes (the buddy, pet and bush on screen); Easy mode; stickers; backups and odd data; strict XML.
- **Content Pack 5 (v1.58)**: 1866 checks, all passing, no console errors (21 new, in their own section at the end): 25 clothes with real theme chips, every piece
  drawn on every buddy as strict XML, prices and photocard rows, each of the 10 outfits shares a theme chip, the Closet lists every
  piece, chip lists for Ride tops / Hero shoes / Stage legs / Cozy bottoms / Emo shoes, buying the Racing Jacket, Runway matches, the 3
  stickers, a screenshot of each outfit (`P1`–`P10`). The old "Dino has no arm warmers" chip check now uses 🐮 Farm (Dino has Claw Mitts).
- **Brain Games Free Play coins (v1.57)**: 1845 checks (4 new in the Free Play section: +2 a 🎲 puzzle with free.n untouched, the
  18-puzzle run adds up to +2 each in the thinking games and +1 each in Memory Match, Pattern Train still pays +2 after the 10 a day, Memory
  Match then pays nothing with the gentle note; and one v1.57 version check). The full run passed with no console errors, apart from the
  old "app says 1.56" version check, then updated to 1.57.
- **Curve Balls (v1.56)**: `tests/smoke-test.js` has 1841 checks (8 new, in their own section). The full run passed all 1841 with no
  console errors. `Math.random` is set to a fixed list so the keeper's choices are known:
  the tip mentions curving; the skill numbers; a straight shot Flap reads is saved, but the same roll with a big curve goes in; a big
  curve sends Flap the wrong way ("Curve ball! 🌀"); a straight shot never does; a curve down the middle sends Flap away from the bend.
  The older Soccer checks are unchanged (their shots are straight). The odds were worked out with a simulation that copies the keeper's
  movement frame by frame (40,000 kicks per shot type), not in the smoke test. Not tested automatically: how easy a curve is to swipe on
  the real tablet.
  Speed check: Shop 1386 ms (under 1.5 s), a room doing nothing 111 ms/s. Not tested automatically: how holding 👣 feels on the tablet.

## Next steps (Phase 1)
1. ~~Branch, commit, push, open the PR (v1.0).~~ Done: v1.0 is on `main`; cleanup PR is v1.1.
2. ~~Owner: build the APK and sideload.~~ Done, no build errors.
3. ~~Fix whatever the first build or the real tablet shows.~~ Nothing to fix so far.
4. ~~`APP_VERSION`, About line, save-upgrade hook.~~ Done in the v1.2 PR. After merging, install v1.2 **over** the
   current app and check her room is still there and Settings shows "version 1.2". That completes Phase 1.
5. ~~Plan Phase 2 (Art Desk) and get it agreed.~~ Agreed and built (v1.3 PR).

## Next steps (Phase 2)
1. ~~Check on a device that drawings survive closing the app.~~ Done on an Android phone (2026-11-15).
2. ~~Owner: merge v1.2, then the v1.3 PR.~~ Merged. Install **over** the app on her tablet and check that her room is still there.
3. ~~Plan Phase 3 (Photocard Wall) and get it agreed before coding.~~ Agreed and built (v1.4 PR).

## Next steps (Phase 3)
1. ~~Owner: build v1.4, install it over the app, and try the Photocard Wall.~~ Done, all checks passed.
2. ~~Check that cards and pins survive closing the app and installing an update.~~ Done.
3. ~~Merge the v1.4 PR.~~ Merged.
4. ~~Plan Phase 4 (Soccer Field) and get it agreed before coding.~~ Agreed and built (v1.5 PR).

## Next steps (Phase 4)
1. ~~Owner: build v1.5, install it over the app, and play the Soccer Field.~~ Done (swipes fixed, trophies added).
2. ~~Merge the v1.5 PR.~~ Merged.

## Next steps (squishy upgrade, then Phase 5)
1. ~~Owner: build v1.6 and try the squishy (see the PR). Merge the v1.6 PR.~~ Merged.
2. ~~Plan Phase 5 (Stage rhythm game) and get it agreed before coding.~~ Agreed and built (v1.7 PR).

## Next steps (Phase 5)
1. ~~Owner: build v1.7 and play the Stage. Merge the v1.7 PR.~~ Merged.
2. ~~Plan Phase 6 (little-sister polish) and get it agreed before coding.~~ Agreed and built (v1.8 PR).

## Next steps (Phase 6)
1. ~~Owner: build v1.8 and try it. Merge the v1.8 PR.~~ Done, everything works.

## Next steps (Phase 7)
1. ~~Decide which Phase 7 item comes first.~~ Code split, then content pack + second room, then Code Lab.
2. ~~Merge the v1.9 PR.~~ Merged after a device check.
3. ~~Plan the content pack + second room (v1.10).~~ Agreed and built (v1.10 PR).
4. ~~Owner: build v1.10 and try the Loft.~~ Everything works. Merged.
5. ~~Owner: build v1.11 and merge it.~~ Merged.
6. ~~Plan Code Lab and get it agreed.~~ Agreed (see "Decisions made").
7. ~~Owner: build v1.12, try the Stage in the Loft and the labels, and merge it.~~ Merged.
8. ~~Build Code Lab (v1.13) on the Loft's computer desk.~~ Built (v1.13 PR).
9. ~~Owner: build v1.13, try the Code Lab (see the PR), and merge it.~~ Merged; it all works on the device.
10. ~~Pick the next Phase 7 item.~~ Code Lab: My Move + If (v1.14), built (v1.14 PR).
11. ~~Owner: build v1.14, try the ✨ My Move and ❓ If levels (see the PR), and merge it.~~ Merged; worked great.
12. ~~Next: a harder Code Lab layer.~~ 🧠 Challenge level built (v1.15 PR).
13. ~~Owner: build v1.15, try the Challenge puzzles (see the PR), and merge it.~~ Merged.
14. ~~Pick the next Phase 7 item.~~ New fidgets (v1.16), built (v1.16 PR).
15. ~~Owner: build v1.16, try the slime, clicker and tilt maze on the tablet (see the PR), and merge it.~~ Merged.
16. ~~Pick the next Phase 7 item.~~ Seasons + Sticker Book + Pet, planned and agreed as three PRs.
17. ~~Owner: build v1.17, try the Seasons tab and the windows (see the PR), and merge it.~~ Merged; everything looks good.
18. ~~Build the Sticker Book (v1.18).~~ Built (v1.18 PR).
19. ~~Owner: build v1.18, try the Sticker Book (see the PR), and merge it.~~ Merged; all looks good.
20. ~~Build the Pet (v1.19).~~ Built (v1.19 PR).
21. ~~Owner: build v1.19, try the pet (see the PR), and merge it.~~ Merged. That finished Seasons + Sticker Book + Pet.
22. ~~Pick the next item.~~ Buddies + Content Pack 2 (agreed 2026-11-16).
23. ~~Owner: build v1.20, try the buddies and tints (see the PR), and merge it.~~ Merged.
24. ~~Build Content Pack 2 (v1.21) from `main` after v1.20 is merged.~~ Built (v1.21 PR).
25. ~~Owner: build v1.21, try the new things (see the PR), and merge it.~~ Merged. That finished Phase 7.

## Next steps (Phase 8)
1. ~~Plan Phase 8 and beyond.~~ Roadmap agreed 2026-11-16 (in `PLAN.md`).
2. ~~Agree the detailed plan for 💌 About & Gift Story (v1.22), then build it on `feature/about`.~~ Built (v1.22 PR).
3. Owner: read the drafted letter in `web/about-local.js` and change anything; keep a copy of the file somewhere safe.
   Later, if a family secret comes to mind, put it in `secret:` there.
4. ~~Owner: build v1.22, try the About and the What's New box (see the PR), and merge it.~~ Merged.
5. ~~Plan the 🌳 Backyard (v1.23) in detail and get it agreed.~~ Agreed and built (v1.23 PR).
6. ~~Owner: build v1.23, try the Backyard (see the PR), and merge it.~~ Merged.
7. ~~Plan 🧤 Be the Keeper (v1.24) in detail and get it agreed.~~ Phase 9 plan agreed; v1.24 built.

## Next steps (Phase 9)
1. ~~Owner: build v1.24, try 🧤 Keep (see the PR), and merge it.~~ Merged.
2. ~~Build 📚 Brain Games part 1 (v1.25) on `feature/brain` (on top of `feature/keeper`).~~ Merged.
3. ~~Build the 🎤 song pack (v1.26) on `feature/songs` (on top of `feature/brain`).~~ Merged.
4. ~~Plan Phase 10 (backlog + helpers) in detail and get it agreed.~~ Agreed 2026-11-16.

## Next steps (Phase 10)
1. ~~Build 👗 Looks, emotes & night mode (v1.27) on `feature/looks`.~~ Built (PR #27); the owner tested it.
2. ~~Build 🎁 Gifts & room presets (v1.28) on `feature/gifts` (on top of `feature/looks`).~~ Merged (PR #28).
3. ~~Build 🔎 Shop filters + 💰 big dreams (v1.29) on `feature/shop`.~~ Merged (PR #29).
4. ~~Build 🧑‍🔧 Grown-up helpers (v1.30).~~ Merged (PR #30).
5. ~~🛋️ Room tweaks (v1.31).~~ Merged (PR #31).
6. ~~Build ⚡ Speed check & tidy-up (v1.32), the last Phase 10 PR.~~ Built (PR #32).
7. Owner: build v1.32 and check that the room still feels alive (buddy breathing, lava lamp, fairy lights, speaker
   notes, gift wiggle) and that the tablet stays cooler; then merge it. That finishes Phase 10.
8. ~~Plan Phase 11 (more games and content, see `PLAN.md`) in detail and get it agreed before building.~~ Agreed 2026-11-17.

## Next steps (Phase 11)
1. ~~Build 🚂 Pattern Train & 🔤 Word Builder (v1.33) on `feature/brain2`.~~ Built (PR #33).
2. ~~Owner: build v1.33, try the two new games (see the PR), and merge it.~~ Merged.
3. ~~Build 🍕 Fraction Bakery & 🪐 Fact Cards (v1.34) on `feature/brain3`.~~ Built (PR #34).
4. ~~Owner: build v1.34, try the two new games and the 📇 binder (see the PR), and merge it.~~ Merged.
5. ~~Build 🎀 Content Pack 3 (v1.35) on `feature/pack3`.~~ Built (PR #35).
6. ~~Owner: build v1.35, try the new clothes, decorations and fidgets (see the PR), and merge it.~~ Merged.
7. ~~Build 🏀 Content Pack 4 (v1.36), with the 🦖 dino nugget plush.~~ Built (PR #36, on top of #35).
8. ~~Owner: merge #35 first, then build v1.36, try the dino nugget on a shelf and the new things (see the PR), and merge it.~~ Merged.
9. ~~Build 🧩 Extras (v1.37): more 🧠 Challenge puzzles and marble mazes.~~ Built (PR #37, on top of #36).
10. ~~Owner: merge #35 and #36 first, then build v1.37, try the new puzzles and mazes (see the PR), and merge it.~~ Merged.
11. ~~Plan details and build 🎹 Music Maker (v1.38), the last Phase 11 PR.~~ Built (PR #38).
12. Owner: build v1.38, try the Music Maker on the tablet (see the PR; check the sound timing and the speakers), and merge it.
13. ~~Build 🛋️ Room depth (v1.39), the owner's request.~~ Built (PR #39).
14. ~~Owner: build v1.39 and check the rooms (see the PR), and merge it.~~ Merged.
15. ~~Phase 11 is then done. Talk about what comes next (the ideas backlog in `PLAN.md`).~~ Talked through: Phase 12.

## Next steps (Phase 12)
1. ~~Owner: OK the v1.40 plan in `PLAN.md` and pick the new room's name.~~ Agreed: ✨ Studio.
2. ~~Build the fourth room + 🗺️ map (v1.40) on `feature/room4`.~~ Built.
3. ~~Owner: build v1.40 and try it (see the PR), and merge it.~~ Merged.
4. ~~Plan 🚪 Visitors (v1.41) and get it agreed before coding.~~ Agreed 2026-11-18 and built.
5. ~~Owner: build v1.41 and try it (see the PR), and merge it.~~ Merged.
6. ~~Plan 👯 Two-player games (v1.42) and get it agreed before coding.~~ Agreed 2026-11-19 and built.
7. ~~Owner: build v1.42 and try it with two children (see the PR), and merge it.~~ Merged.
8. ~~Plan 🎲 Free Play + Puzzle of the Day (v1.43) and get it agreed before coding.~~ Agreed 2026-11-19 and built.
9. ~~Owner: build v1.43 and try 🎲 and 📅 (see the PR), and merge it.~~ Merged.
10. ~~🇺🇸 American spelling (v1.44, the owner's request 2026-11-19).~~ Built (PR #44). Owner: build it and check the words, then merge.
11. ~~🔤 Word Builder word bank (v1.45).~~ Built (PR #45). Owner: merge #44, then build v1.45 and try a few words, then merge. The list: (Easy 3–5, Medium 6–8, Hard 9–13). Agreed 2026-11-19:
    👀 look, hide (✋), spell, with 👀 to peek again (no timer); a picture where there is one; 🔊 says the word (it works on the
    tablet even with Read to me off); American spelling; drop 1–2 letter words and homophones; Hard at most 11 letters; swap
    harass, illegal, cemetery (explosion borderline); remove repeats; add theme words (web, bat, cub / robot, rocket, slime,
    goal, ghost, comet / dinosaur, volcano, galaxy, astronaut, telescope). The owner's file is SpellingWords.txt (not in the repo yet).
12. ~~Then pick from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 🧸 Little Ones' Corner (v1.46), planned and built.
13. ~~Owner: build v1.46, try 🧸 Play with the little ones (see the PR), and merge it.~~ Merged.
14. ~~Then pick the next item from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 💃 Dance Maker (v1.47), planned and built.
15. ~~Owner: build v1.47, try 💃 Dance (see the PR), and merge it.~~ Merged.
16. ~~Then pick the next item from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 🌱 Backyard garden (v1.48); plan written.
17. ~~Owner: OK the v1.48 garden plan in `PLAN.md`, then build it on `feature/garden`.~~ Agreed and built.
18. ~~Owner: merge #47, then build v1.48, try the 🌱 Garden over a few days (see the PR), and merge it.~~ Merged.
19. ~~Then pick the next item from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 🔍 I Spy (v1.49), planned and built.
20. ~~Owner: build v1.49, try 🔍 I Spy in a few rooms and with the lights off (see the PR), and merge it.~~ Merged.
21. ~~Then pick the next item from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 🪙 new things to spend
    coins on (v1.50), 2026-11-19: pet homes, Stage backdrops, museum display pieces, one PR. Plan written in `PLAN.md`.
22. ~~Owner: OK the v1.50 plan in `PLAN.md`, then build it on `feature/spend`.~~ Agreed and built.
23. ~~Owner: build v1.50, try a 🏠 pet home, a 🎨 Stage backdrop and 🏛️ a trophy on a pedestal (see the PR), and merge it.~~ Merged.
24. ~~Then pick the next item from the "Later, any order" list in `PLAN.md` (Phase 12).~~ Picked 👠 Runway (v1.51), 2026-11-20.
    Plan written in `PLAN.md` ("v1.51 plan details") on branch `feature/runway`.
25. ~~Owner: OK the v1.51 Runway plan in `PLAN.md`, then build it on `feature/runway`.~~ Agreed and built.
26. ~~Owner: build v1.51, try 👠 Runway from the Closet (see PR #51), and merge it.~~ Merged.
27. ~~Then pick the next item from the "Later, any order" list.~~ Picked 🎸 Stage freestyle and 🎯 Soccer trick shots, 2026-11-20.
    Owner's answers: freestyle = **jam over her own loop** (no falling notes, no score); trick shots = **a fixed list of 12
    tricks**; **two PRs** (Jam v1.52, then Trick Shots v1.53). Both plans written in `PLAN.md` on branch `feature/freestyle`.
28. ~~Owner: OK the v1.52 Jam and v1.53 Trick Shots plans in `PLAN.md`, then build Jam on `feature/freestyle`.~~ Agreed and built.
28b. ~~Owner: build v1.52, try 🎸 Jam from the Stage and from the Music Maker (see PR #52), and merge it.~~ Merged.
29. ~~Then build 🎯 Trick Shots (v1.53) on `feature/tricks` (from `feature/freestyle`).~~ Built.
29b. ~~Owner: merge #52 first, then build v1.53, try 🎯 Tricks in Soccer (see PR #53), and merge it.~~ Merged (2026-11-20).
30. ~~Then the last "Later" item: 🐾 more pet play.~~ Picked 2026-11-20. Owner's answers: 🙈 Hide & Seek, 🎾 Fetch and 🦮 Walks;
    ❤️ hearts and stickers only (no coins); a walk is its own path scene. Plans written in `PLAN.md` on branch `feature/petplay`:
    v1.54 (Hide & Seek + Fetch) and v1.55 (Walks), two PRs.
31. ~~Owner: OK the v1.54 and v1.55 plans in `PLAN.md`, then build v1.54 on `feature/petplay`.~~ Agreed ("go for it") and built.
31b. ~~Owner: build v1.54, try 🙈 Hide & Seek and 🎾 Fetch in a few rooms (see PR #54), and merge it.~~ Merged.
32. ~~Then build v1.55 (🦮 Walks) on `feature/walks`.~~ Built (on top of `feature/petplay`).
32b. ~~Owner: merge #54 first, then build v1.55, go for a 🦮 walk on each path (see PR #55), and merge it.~~ Merged. Phase 12 is done.
33. ~~Then talk about what comes next.~~ The owner asked for 🌀 curve balls in Soccer first (v1.56, built on `feature/curve`).
33b. ~~Owner: build v1.56, try curving shots past Flap on Hard (see PR #56), and merge it.~~ Merged.
33c. The owner asked for +2 uncapped Brain Games Free Play coins (v1.57, built on `feature/brain-coins`).
33d. ~~Owner: build v1.57, try a few 🎲 puzzles in Pattern Train (+2 each, past 10 a day) (see PR #57), and merge it.~~ Merged.
33e. The owner asked to finish the half outfits; plan agreed 2026-11-21 and built as 🧩 Content Pack 5 (v1.58, `feature/pack5`).
33f. Owner: build v1.58, dress up the 10 outfits in the Closet (see PR #58), and merge it.
34. ~~Then talk about what comes next (a Phase 13, or a rest).~~ Phase 13 (⚾ Ball Field) and Phase 14 (the design review) are done.

## Next steps (Phase 15)
1. ~~Plan Phase 15 (the rest of `docs/DESIGN-REVIEW.md` + holiday greetings) and get the order agreed.~~ Agreed 2026-11-24.
2. ~~Build v1.72 🎉 Holiday greetings on `feature/holidays`.~~ Built, PR open. Owner: set the phone's date to a holiday (or wait for
   Thanksgiving), open the room, and merge it by Wednesday 2026-11-25.
3. ~~Plan and build v1.73 🧰 Shared helpers, part 1.~~ Built, PR open.
4. ~~Plan and build v1.74 ⏸️ Stage pause + ↩ Undo.~~ Built, PR open.
5. ~~Plan and build v1.75 🎁 Gift codes between iPads.~~ Built, PR open.
6. ~~Plan and build v1.76 🐾 The pet notices.~~ Built, PR open.
7. ~~Plan and build v1.77 📻 Creations in the room.~~ Built, PR open.
8. ~~Plan and build v1.78 🛠️ Code Lab level maker.~~ Built, PR open.
9. ~~Plan and build v1.79 🪜 Basement (the owner's request).~~ Built, PR open.
10. ~~Owner: review and merge PR #82 (v1.79).~~ Merged.
11. ~~Build v1.80 💃 Dancing Buddy + 📻 boombox fix (the owner's request).~~ Built, PR open.
12. ~~Owner: review and merge the v1.80 PR.~~ Merged (PR #83).
13. ~~Owner: review and merge the v1.81 PR (room arrows on phones).~~ Merged (PR #84).
14. ~~Owner: review and merge PR #85 (v1.82 💜 Content Pack 6), then the v1.83 PR.~~ Merged.
15. Owner: try ◀ ▶ (v1.84) on the iPad and merge its PR.
