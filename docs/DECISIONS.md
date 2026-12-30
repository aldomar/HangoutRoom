# Decisions

What was agreed with the owner, and why. Moved out of `docs/STATUS.md` on 2026-12-03 (text unchanged).
Add new decisions at the end, with the date.

- Main idea: the "hangout room" (chosen because it can grow, and the younger sister can have her own profile).
- One web page (works offline, no server) plus a WebView APK wrapper. The same code serves both.
  Since v1.9 it is `index.html` + `web/app.css` + `web/js/` (one file per section), split because it passed 210 KB.
- No SQLite; localStorage is enough for v1. IndexedDB comes later for drawings.
- Mascot: original fuzzy emo bunny, default name "Fuzzy" (renamable). Since v1.20 it can also be a Bear Cub, Puppy,
  Little Dino or Fox, with a choice of 3 faces (see Buddies below). Starter look: emo swoop bangs,
  band tee, plaid skirt, black/purple striped leg warmers, platform boots, star clips.
- Locked room areas became updates: Art Desk (v1.3), Photocard Wall (v1.4), Soccer Field (v1.5). Every area is now open.
- Android: AGP 9.5.1 with built-in Kotlin, Gradle 9.6.0 (Android Studio's Upgrade Assistant raised them from
  9.3.3 / 9.5.0 at the first build; that build worked), SDK 36, min SDK 26, package `com.family.hangoutroom`.
  No AndroidX, no `INTERNET`. Debug-signed APK, sideloaded.
- Music is off by default. Sounds are on.
- Backup: a copy/paste code or a `.json` file (Android save picker in the APK).
- Art Desk (agreed 2026-11-15):
  - **Backups include drawings**, with a switch in the backup screen (on by default) to leave them out.
    Restoring a backup with drawings replaces the drawings on the device. Restoring one without drawings keeps them.
  - **Coins:** +5 per new drawing (needs 3+ strokes), for the first 5 new drawings a day. Updating a saved
    drawing pays nothing.
  - **Posters** are free, up to 4 per room. Deleting a drawing takes its poster down.
  - Drawings are stored in IndexedDB as WebP images (PNG/JPEG if WebP isn't available), with a localStorage fallback.
- Photocard Wall (agreed 2026-11-15):
  - **Making a card is free** and pays no coins (so it can't be used to farm coins). Up to 60 made cards per room.
  - **Bonus cards** for 8 fixed milestones (not random), +10 coins each, given once. Milestones reached before
    v1.4 are given the first time she opens her room after the update. Deleting a bonus card doesn't bring it back.
  - **Shop:** 3 stages and 3 frames are free; the others cost 10–25 coins.
  - **Stats** on a card are Cute / Spooky / Sporty, worked out from the outfit (no randomness).
  - Cards are saved as small "recipes" in the normal save (not as pictures), so they are always in backups.
  - Pinning a 4th card on the corkboard sends the oldest pin back to the binder (simpler for a young child than
    asking which one to swap).
- Soccer Field (agreed 2026-11-15):
  - **A different original keeper on each level** (the owner's idea): Easy = Mochi the sleepy cat,
    Medium = Boo the fluffy ghost, Hard = Flap the chubby bat.
  - **All levels open** from the start. No unlocking.
  - **Coins:** +1 / +2 / +3 per goal by level, +5 for a perfect 5/5, +1 more per goal with 2+ soccer clothes on.
  - **Controls:** swipe up from the ball (aim, power, curve) **or** tap a spot in the goal (for the younger sister).
  - Matches are 5 kicks. No timer, nothing lost on a miss, leaving mid-match just starts a fresh match next time.
  - **Trophies** (the owner's idea, added after the first device test): a perfect 5/5 wins Bronze (Easy),
    Silver (Medium) or Gold (Hard), once each. The trophy is put straight into her room as a decoration (she can move
    it or store it with Decorate). Not sold in the Shop. A perfect game from before is rewarded the next time she opens
    the room or the Soccer Field. Saved in `soccer.trophies` so it is never given twice.
    Each trophy has its own clear spot on the floor (`TROPHY_SPOTS`: Bronze left of Fuzzy, Silver right, Gold by the
    closet). At first they landed at random and could hide behind Fuzzy.
  - **Swipe power (fixed after the first device test):** it was measured over the whole touch, so touching the ball,
    pausing, then flicking gave a weak, slow roll. Power now comes from the speed of the last 0.12 s of the flick.
    Even a gentle swipe is about as strong as a tap, and full power rises to the top corners without going over the bar.
    To tune it, change the numbers in `power=` and `v=` in `socRelease()`.

- Squishy upgrade (2026-11-15): the owner found the squishy dull because only pokes near the edge did anything.
  Now a dent forms anywhere under each finger (multi-touch), deepens while held, follows the finger, and slowly rises
  back after release (memory foam). A quick poke (under 0.25 s) jiggles and doesn't count as a squish. No save changes.
  After the first try: squeezing the sides now makes it narrower and taller (it used to get shorter), and pressing the
  top makes it flatter and wider. The scene sits lower so the ears stay in view when it stretches tall.
- Stage (agreed 2026-11-15):
  - **Where:** a glowing "🎤 Stage" marquee above the closet (moved to the Cozy Loft's wall in v1.12). (The plan said a mic stand on the floor between the
    shelf and the closet, but every new room starts with a plant on that spot.)
  - **3 original songs** made by code: Starlight Pop (120 BPM), Midnight Bats (100 BPM), Sugar Clouds (88 BPM).
    Each song is a short text recipe (scale, chords, melody, drums) in `SONGS`. Note charts are fixed, not random.
  - **Levels, all open:** Easy = 1 pad (tap anywhere), Medium = 2 pads, Hard = 3 pads (hearts, stars, bats).
  - **Can't fail:** the song always plays to the end; a tap between notes costs nothing; leaving mid-song is fine.
  - **Coins:** 2 / 3 / 4 per star (Easy / Medium / Hard), 1–3 stars per song (1 for taking part, 2 at 60%, 3 at 85%).
    A song with no hits gives no stars and no coins, so leaving the music running earns nothing.
  - **No outfit bonus** (owner's choice). Fuzzy still performs in today's outfit.
  - **Golden Mic** (owner's choice): 3 stars on Hard on any song puts it in her room once (`stage.mic`). Not in the Shop.
  - **Bonus cards:** First Show!, Full Combo, Encore! (all 3 songs), Superstar (3 stars on Hard). Free Concert photocard stage.
  - **Timing:** song time comes from the audio clock, minus the speaker delay the browser reports, minus
    "⏱️ Sound late?" (`settings.stageOffset`, -100 to +400 ms, saved per device). Switching away from the app stops the song.

- Little-sister polish (agreed 2026-11-15):
  - **Easy mode is per room**, switched in ⚙️ Settings (not behind the PIN). Bigger buttons/tiles, no tips or long
    descriptions, games open on Easy.
  - **Easy shops:** show everything, owned first then cheapest first; too-dear items dimmed with a 🔒 (owner's choice
    over hiding them, so she can see what to save up for).
  - **Room look:** a colour (`ROOM_COLORS`, 6) and an emoji badge (`ROOM_BADGES`, 8) per room. A new room gets the first
    colour no other room uses.
  - **Grown-up PIN** (optional, off by default) guards: deleting a room, restoring a backup, making a room, and changing
    a room (✏️). It does **not** guard the Easy mode switch (owner's choice). Forgot PIN = a 2-digit × 2-digit sum.
    The PIN is saved in `settings.pin` and stays with the device: restoring a backup never changes it.

- Cozy Loft + Content Pack 1 (agreed 2026-11-15):
  - **The second room is a Cozy Loft** (slanted roof, round night-sky window, a pendant lamp and a computer desk),
    **free from the start** for every room. Switched with the 🪜 Loft / 🏠 Room button in the top bar (one tap).
  - Her first room stays `p.room`; the Loft is `p.room2`. Each has its own wall, floor and decorations.
    **My Stuff is shared**: put something away in one room and place it in the other. Up to 4 posters per room
    ("Hang in room" uses her room first, then the Loft). Trophies and the Golden Mic are given to her first room.
  - **The computer desk is plain furniture** (owner's choice: no "coming soon" sign). It becomes the Code Lab later.
  - **Content Pack 1:** 8 clothes (Cotton Candy hair, Bat Sweater, Galaxy Skirt, Mint Fluff leg warmers, Rainbow Fluff
    arm warmers, Bunny Slippers, Flower Crown, Heart Shades), 8 decorations (Book Nook, Disco Ball, Floor Cushions,
    Bat Garland, Egg Chair, Cloud Shelf, Star Mirror, Checker Rug), 2 walls (Peachy Stripes, Sky Clouds) plus the free
    Attic Boards wall, 2 floors (Mint Tiles, Cloud Carpet), the Ghosty squishy, the Batwing spinner, and heart / star
    pop-it boards (15 coins each). Prices 15–40.
  - **Pop-it shapes** are picked next to the colour themes. Bubbles that don't fit the shape are left out (heart 28,
    star 22). Popping all of them still flips the board for the same +5 coins.
- Shelves + Hair Styles (agreed 2026-11-15):
  - **Two wall shelves** in the Shop: Little Shelf (10) and Long Shelf (15), one cozy style (white wood, pink brackets).
    Something dropped near a shelf's top **snaps** onto it, and moving the shelf **carries** what's on it.
  - **Hair is now style + colour.** The old coloured swoops became one **Emo Swoop** style. Colours are bought
    **once** and work on every style: Black and Brown free; Purple, Pink, Blonde, Mint, Sky, Snow 10; Black + Pink
    Streak and Cotton Candy 20.
  - **New styles:** Short Bob, Pigtails (15), Long Waves, Emo Spikes (20), and **Starry Twin Tails** (25): long,
    gravity-defying twin tails with star clips. The owner asked for "anime style" hair; it is kept original (star clips,
    heart-dip fringe, no teal default) so it doesn't look like any real character.
  - Old saves: anyone wearing or owning an old swoop gets Emo Swoop plus that colour, free. The old ids stay readable.
- Stage in the Loft + labels (owner's request, 2026-11-15):
  - **The Stage marquee moved to the Cozy Loft's wall** (between the round window and the computer desk), because her
    first room was cramped. Songs, scores, the Golden Mic and its place in her first room are unchanged.
  - **The pink room labels (⚽ Soccer, 👗 Closet …) only show in Easy mode.** Without Easy mode she finds what can be
    tapped by exploring; a younger child in Easy mode still gets the labels.
- Code Lab (plan agreed 2026-11-15, built as v1.13):
  - Tap the Loft's computer desk. A small grid with Fuzzy and a goal; she lines up big arrow blocks, taps ▶️ Run and
    watches Fuzzy follow them. A bump is a gentle "oops, try again": nothing is lost.
  - Easy = arrows only; Medium adds a 🔁 repeat block; Hard adds walls and a 🌟 pick-up block.
  - Coins: about 3 per new puzzle solved plus a small level bonus, each puzzle paying once. No timers.
  - Puzzles are short text recipes in a new `18-codelab.js`, so more puzzles and levels are easy to add.
  - Save: `code{level, solved[]}` per room, with defaults for old saves (save version 9).
  - As built: 6 puzzles per level (18). The goal is a carrot 🥕 (Fuzzy is a bunny); walls are pink toy blocks.
    🔁 comes as ×2, ×3 and ×4 blocks and repeats the block right after it. Medium puzzles have a block limit (shown
    as empty slots) so 🔁 is needed. Reaching the carrot with every ⭐ wins straight away, even if blocks are left.
    Tapping a block in the program takes it out; ↩️ removes the last one, 🗑️ clears all.
  - Coins: 3 per new puzzle, +5 when every puzzle of a level is solved. If puzzles are added to a level later, finishing
    the new ones pays that level bonus again (a small, fair extra).
  - Added a **"First Program!" bonus photocard** (+10, once), like the other games have. Easy to remove if not wanted.
- Code Lab: My Move + If (agreed 2026-11-15, built as v1.14):
  - **Two new levels**, after Hard and open from the start: ✨ My Move and ❓ If, 6 hand-made puzzles each (ids `f1`–`f6`,
    `i1`–`i6`; level ids `move` and `if`). No extra puzzles for the old levels and no new bonus card (owner's choice).
  - **✨ My Move:** a second row (up to 4 blocks) above the program. She taps a row to pick where blocks go; a My Move
    puzzle starts with the ✨ row picked. Tapping ✨ always puts it in the program and picks the program row, so My Move
    can never run itself. The program has room for only 2–4 blocks, so My Move is needed.
  - **❓ If:** puddles 💧 on the board. Stepping into one is a gentle "Splash!" oops. ❓ goes in front of an arrow: hop over
    a puddle (2 squares) if one is next, otherwise a normal step. A hop can't land on a toy block, a puddle or off the board.
  - Same coins as the other levels (3 per new puzzle, +5 per finished level). No save shape change (`DB_VERSION` stays 9);
    `normalize()` now also accepts `move` and `if` as `code.level`. On a phone the level tabs show only their icons.
- Code Lab: Challenge (agreed 2026-11-16, built as v1.15): the owner found the levels straightforward once the idea is
  learned and asked for a harder layer that mixes everything.
  - **🧠 Challenge**, a 6th tab, open from the start, with **8 puzzles** (ids `c1`–`c8`, level id `challenge`) and every
    block. The key ideas: 🌟 inside ✨ My Move, ❓ inside My Move, both together, and finding a pattern (c4 has two answers).
  - Puzzles were designed with a search through every possible program, so none has an easy shortcut.
  - **Coins: 5 per puzzle, +10 for the whole level** (owner's choice; other levels stay 3 / +5). Levels can now set their
    own `coins` and `bonus` in `CODE_LEVELS`. No save shape change. Level tabs show only icons below 760 px wide.
- New fidgets (agreed 2026-11-16, built as v1.16): all three in one PR, as three more Fidget Shelf tabs (in the new
  `19-fidgets2.js`). On a phone the 6 tabs show only their icons.
  - **🧪 Slime:** pull to stretch (one or two fingers), snaps back with a wobble; a quick poke leaves a dent.
    1 coin per 5 stretches (a pull counts once, however many fingers). Glitter Grape free; Mint Cloud 10, Galaxy Goo 15,
    Bat Goo 20.
  - **🎛️ Clicker cube:** 3 buttons, a flip switch, a roller, a joystick and a spinning ball, made of plain buttons
    (no animation loop). 1 coin per 25 clicks; the roller and ball "tick", and 4 ticks count as 1 click, so fast rolling
    doesn't earn faster than tapping. Pastel free; Emo Night 10, Soccer 15, Starry 20.
  - **🔮 Marble Maze:** 6 hand-made mazes (ids `m1`–`m6`), with no traps or timers. Tilt the device (no permission needed);
    the way it's held when a maze starts counts as flat. A finger held on the board always works too (and is the only
    way on a computer). The **📱 Tilt ON/OFF** button appears once a tilt sensor is found. +3 per new maze, +1 per replay,
    +5 once for all 6. Moon Pearl free; Candy Swirl 10, Galaxy 15, Soccer Ball 15.
  - Save version 10: `maze{solved[]}`, `fid.slime/cube/marble`, `stats.stretches/clicks/mazes`.

- Seasons, Sticker Book, Pet (plan agreed 2026-11-16): **three PRs** (owner's choice), Seasons v1.17 → Sticker Book
  v1.18 → Pet v1.19.
  - **Seasons:** 🍂 Autumn (Sep–Nov), ❄️ Winter (Dec–Feb), 🌸 Spring (Mar–May), ☀️ Summer (Jun–Aug), from the device date.
    16 decorations (4 per season, 10–30 coins) and 4 walls (20 each) in a new **Seasons tab** in Decorate (the tab's icon
    is the current season). **No limited-time pressure:** everything can be bought all year; the current season is only
    listed first. **The windows change by themselves** (owner's choice): leaves, snow, blossoms or sun in her room's
    window; leaves, snow, petals or fireflies in the Loft's night window. Plain drawings, no animation loop.
    Winter has a Snowflake Garland, because Fairy Lights were already in the Shop. No save change.
  - **Sticker Book (built as v1.18):** a 📒 button in the room's top bar. **45 stickers** on 6 themed pages
    (Fidgets 10, Art & Cards 8, Soccer 6, Stage 6, Code Lab 7, Room & Style 8). Fixed milestones, many in steps (1–3 little stars). **+2 coins per sticker**
    (owner's choice), given once; ones already earned arrive in one message the first time she opens her room.
    Unearned = grey shape + short hint. A new sticker shows a toast and a dot on 📒 (no popup during games).
    Bonus photocards are unchanged. Save version 11: `p.stickers[]`, `p.stickerNew[]` (not seen yet, for the dot),
    `stats.dailies` (a plain count, not a streak). Tapping a sticker shows the numbers ("340 / 1,000").
    Several stickers at once in the room get one box; otherwise a toast. On a phone 🛋️ Decorate shows only its icon.
    "Best Friend" (renaming the bunny) points to ✏️ in the Closet, where the rename button is.
  - **Pet (built as v1.19):** a pet bed next to Fuzzy; "Pick a pet!" with 4 original pets (tiny fluffy bat,
    ghost kitten, cloud puppy, star hamster), **all free and switchable any time** (owner's choice; hearts kept per pet).
    Tap the pet: 🤚 Pet, 🍪 Treat (2 coins), 🎀 Dress-up (5 accessories, 5–15 coins, `petacc:<id>`), ✏️ Name, 🔄 Change.
    Friendship hearts only go up (no hunger, nothing sad); tricks at 10 / 30 / 60 / 100 hearts. The pet never earns
    coins. Save version 12: `p.pet{kind, acc, names{}, hearts{}}`.
    As built: the bed sits in front, by Fuzzy's right foot (x 566, y 694). It was first next to Fuzzy's side, but the
    Silver Trophy's fixed spot hid it. Pets: Nibbles (Tiny Bat), Misty (Ghost Kitten), Puff (Cloud Puppy), Twinkle (Star
    Hamster). One heart per pat, at most every 2.5 s (so fast tapping doesn't count). A treat = 2 coins, 3 hearts.
    Accessories, one worn at a time by any pet: Pink Bow 5, Star Collar 8, Cozy Scarf 10, Tiny Witch Hat 12, Little Crown 15.
    Tricks: Wiggle (from the start), Spin 10, Hop 30, Flip 60, Dance 100. Pet messages appear in Fuzzy's speech bubble.
    4 pet stickers on the Room & Style page (49 stickers in all).
- **Buddies + Content Pack 2 (agreed 2026-11-16, the owner's request):** the nieces have two younger brothers (5 and 3).
  Add options boys might like, while every option stays open to everyone. Two PRs:
  - **Buddies (built as v1.20):** one shared body, so every outfit fits every buddy. `look.kind`: Bunny, Bear Cub, Puppy,
    Little Dino, Fox (ears and a tail change). `look.face`: Sparkly (the old face, with lashes), Bright Smile, Cheeky Grin.
    All free, in the Closet's new 🐾 Buddy and 😊 Face tabs. A boy bunny = the bunny with a Bright or Cheeky face and
    short hair (new: Buzz Cut free, Messy Mop 10, Side Part 15). New free basics: Sky Stripe Tee, Cargo Shorts,
    High-tops, Backwards Cap. Three more free furs: Sky, Ginger, Stone.
    New Room shows 6 starter looks as **pictures only** (no "boy"/"girl" words): classic emo bunny, sporty bunny, dino,
    bear, fox, soccer puppy. The starter's priced clothes are given free. Surprise me never changes buddy, face or fur.
  - **Room colour tints (v1.20):** `p.tint`. The room's colour (plus new Green and Blue) replaces the pink and purple of
    the buttons, tabs and bars, and the dark panels take a hint of it (`TINTS` in section 23). On for new rooms, off for
    rooms made before v1.20 (so the girls' rooms look the same); switch with ✏️ under the room. Pink and purple rooms
    always look classic. The profile screen is never tinted. The Easy-mode room labels take the room colour too
    (the owner found them still pink in a green room on the first try).
  - **Furniture colours + matching new rooms (v1.20, the owner's request after trying it):** `p.furn {piece: colour}`.
    Decorate's 🎨 Colours tab: Art Desk, Wardrobe, Shelf, Curtains (her room) and Computer Desk, Roof Beams, Round Window,
    Lamp (the Loft), each with Classic + 10 free swatches (`FURN_COLORS`). Nothing saved = the classic colours, so
    older rooms look the same. A new room starts in its colour: a matching wall (given free; new Lemon Dots, Leafy Green
    and Blue Dots walls) and furniture in both rooms, except the Loft's beams. Changing a room's colour later with ✏️
    doesn't repaint anything she chose.
  - **Content Pack 2 (built as v1.21):** themes dinosaurs, space and rockets, trucks/trains/cars, robots/sharks/heroes,
    in the new `24-pack2.js`. 16 clothes, 12 decorations, 4 walls, 3 floors, 17 fidget designs, photocard tags, prices
    10–30. Each entry has `p2:` its theme. 4 stickers (Dino Fan, Space Cadet, Road Trip, Hero Squad) for owning 3 things
    of a theme (a decoration counts while it is in either room or in My Stuff). No save changes (save version stays 13).
    To let a pack add new squishy shapes and spinner/slime pictures, sections 5, 10 and 19 got two small hooks:
    `SQ_EXTRAS` (a squishy's `extra` drawn behind/in front of its body) and `FID_ICONS` (a spinner or slime `deco`).

- **Phase 8 and beyond (agreed 2026-11-16):** the owner's ideas (an About with a personal message, a Goalie mode, more
  songs, math and learning games, more items) plus the backlog and Claude's suggestions, all accepted: Read to me, backup
  reminder, shop theme filters, a speed check, a coin review with "big dream" items, room snapshots, a third room.
  - **About privacy:** the repo is **public**, so the personal About words use **nicknames only** and live in the
    git-ignored `web/about-local.js`. A generic About in git fills in anything missing. The APK built on the owner's PC
    includes the local file.
  - **The third room (Backyard) comes early** (owner's choice), right after About, to give later games room to grow.
    Brain Games live at its chalkboard.
- **About & Gift Story (agreed 2026-11-16, built as v1.22):**
  - **⚙️ Settings → 💌 About** opens its own screen (`scr-about`, ⬅ Room / Back go to the room): a gold "Edition 1 of 1"
    certificate with the room's buddy, the nicknames, the signature, "Started 14 Nov 2026" and the version; the letter;
    and "🎁 The story so far" (`GIFT_TIMELINE`, one entry per version with date, icon, name and a "why" line).
  - **Personal words:** the four children's nicknames and the owner's signature are only in the git-ignored
    `web/about-local.js` (with a letter Claude drafted for the owner to edit), never in git or on GitHub. `index.html`
    loads it right after `25-about.js`; when it is missing the browser logs one "file not found" line, which the
    smoke test ignores for that file only. Each field falls back to `ABOUT_DEFAULT` on its own.
  - **Family secret:** built (tap the buddy on the certificate 5 times) but **tabled** by the owner, so it is off
    (`secret:''`). Nothing happens on the taps until a secret is written in.
  - **✨ What's New:** shown once per device on the profile screen after an update, from the `news` list of the newer
    timeline entries (at most 3). `settings.seenNew` remembers the version; like the PIN, it belongs to the device, so
    restoring a backup keeps it. A brand-new device (no rooms yet) just notes the version. No save-shape change
    (`DB_VERSION` stays 13: the new setting is filled in by `DEFAULT_SETTINGS`).
  - **Every PR from now on adds its own `GIFT_TIMELINE` entry with `news`** (the smoke test checks the last entry is
    `APP_VERSION`).
  - Fixed in v1.23: deciding "brand-new device" now happens straight away at startup (only the box waits 0.6 s). With a
    timer, a slow start could show the box to a brand-new device after a room had just been made.
- **Backyard (agreed 2026-11-16, built as v1.23):** a third free room for every profile (`p.room3`, `roomNo` 3,
  `26-backyard.js`).
  - The single 🪜/🏠 button became **two buttons, one for each other room** ("🌳 Yard", "🪜 Loft", "🏠 Room"; icons only on
    a phone, where the room bar is a little tighter). Back from the Loft or the Backyard goes to her room.
  - Sky with clouds and a sun, and the season in the air, on the tree and on the ground (no animation loop). A tree with a
    rope swing, a garden shed (both plain, spots for later games), a **soccer goal that opens Soccer**, and a chalkboard
    easel (plain until Brain Games).
  - **Fences and grounds only outside, indoor walls and floors only inside** (owner's choice). Fences: White Picket (free),
    Garden Hedge 15, Stone Wall 15, Rainbow Fence 20, Bat Night Fence 20. Grounds: Grass (free), Flower Meadow 15, Sandy
    Beach 15, Stepping Stones 15, Soccer Stripes 20. The Seasons tab shows no walls in the Backyard.
  - **8 outdoor decorations** (`yard:1`), allowed in any room and listed first in the Backyard's Shop: Trampoline 30,
    Slide 30, Sandbox 20, Kiddie Pool 20 (a flat rug-like item), Camping Tent 25, Picnic Blanket 10 (flat), Birdhouse 15,
    String Lights 15 (hang on the fence).
  - 🎨 Colours: the Garden Shed and the Chalkboard (`shed`, `easel`); a new room starts with them in its colour too.
  - Stickers: 🌳 Yard Life (5 things in the Backyard) and 🏕️ Happy Camper (3 different outdoor things). 55 in all.
  - Save version 14: `room3 {wall:'picket', floor:'grass', items:[]}`, filled in for old saves and old backups.
- **Phase 9 plan (agreed 2026-11-16):** three PRs, stacked (each branch on top of the one before).
  - **🧤 Be the Keeper (v1.24, built):** ⚽ Kick / 🧤 Keep buttons on the Soccer screen; **it remembers the last mode**
    (owner's choice, saved per room). Her own buddy and outfit stand in goal, with mint keeper gloves. Strikers: Hop the
    bouncy frog (Easy: slow glowing shots; tapping the ball catches it; she can change her dive), Bolt the robot (Medium: a
    dotted arrow hints the side) and Zip the speedy fox (Hard: fast, some curve, sometimes leans the wrong way). One dive per
    shot on Medium and Hard. 15 fixed shots per level, 5 per match, taken in turn (the turn isn't saved; it starts again
    when the app opens). Coins like Kick: +1/+2/+3 per save, +1 with the team kit, +5 for 5/5. Bronze / Silver / Gold
    **Gloves** (awards) stand in the **Backyard**, by the goal, because her first room's floor is full. Keeper matches count
    as matches (Team Player sticker) and a 5/5 counts as a perfect. Stickers: First Save, Safe Hands (25), Glove Case.
    Save version 15.
  - **📚 Brain Games part 1 (v1.25):** the Backyard chalkboard opens a menu of 3 games, each with Easy / Medium / Hard
    and **8 fixed puzzles per level** (owner's choice; ids saved like the Code Lab). +2 coins per puzzle the first time,
    +5 when a level is done; replays are free practice. No timers; a wrong answer is a gentle "Try again!". 🧁 Snack Stand
    (count cupcakes → add up an order → change from 20 and times tables), 🃏 Memory Match (6 → 12 → 20 cards with their
    buddies and items, drawn without the fuzz filter), 🫧 Number Pop (pop the 4s → pairs that make 10 → factors). Easy works
    without reading. Stickers: one per game + Brain Champ. Save `brain{game, level{}, solved[]}`, version 16. Files
    `28-brain.js` (menu + Snack Stand) and `29-brain2.js` (Memory + Number Pop).
  - **🎤 Stage song pack (v1.26):** 5 new generated songs in `30-songs2.js`: Neon Hearts (K-pop-style dance, original),
    Stadium Clap, Dino Stomp (slow, sparse notes), Rocket Launch, Moon Lullaby. The song list becomes a grid that fits 8.
    Golden Mic and Encore! rules unchanged; new song ids only, so no save version change. Stickers: Dino Stomper, Lift-off,
    Sweet Dreams, Whole Setlist (all 8).
- **Phase 10 plan (agreed 2026-11-16):** five PRs in the order of `PLAN.md`, stacked. Owner's answers: the order is fine
  and the speed check stays last (the app is fast today; it's there to catch slowness the new features might add);
  gifts are **decorations and coins only, with no PIN check**; 5 big-dream items at 60–100 coins are fine (more can be
  added later); 🔊 Read to me is **on by default in Easy mode**, off otherwise.
- **Grown-up helpers (built as v1.30, `34-helpers.js`, the only Phase 10 PR that changes `android/`):**
  - 💾 `settings.lastBackup` (ms, belongs to the device: `doRestore()` keeps it) is set when a backup file is saved or
    the code is copied. On Android, the wrapper calls `backupSaved()` only after the save picker really wrote the file.
    ⚙️ Settings shows "💾 Last backup: never / today / yesterday / N days ago" in small text under the version.
  - 🔊 Read to me: a capture-phase click listener speaks the tapped button's `aria-label`, its `.tn` text or its text
    (emoji stripped, max 60 letters), or a hotspot's name (`HOT_WORDS`), through `AndroidBridge.speak`. Never during a
    Stage song; the same words twice within 0.8 s are said once. `p.speak` is null (follow Easy mode) until someone
    uses the ⚙️ switch, which only shows when the wrapper can speak (the browser has no switch and stays quiet).
  - 📷 A round button under 🌙 (hidden while decorating, id `roomSnapBtn`: the card maker already has `snapBtn`)
    saves the room at 1500 × 1050; "📷 Save picture" in a photocard's box saves the card at 3× size. The SVG is copied
    with the shared `#gdefs` (patterns, fuzz), without the speech bubble, emotes and Easy-mode labels (they use CSS
    colours), drawn into a canvas and saved via `AndroidBridge.saveImage` (save picker) or a download.
  - Android: `TextToSpeech` started in `onCreate` and shut down in `onDestroy`; `saveImage` (request 43); a
    `<queries>` entry for `TTS_SERVICE` in the manifest (needed on Android 11+, not a permission). No new permissions.
  - Sticker: 📷 Say Cheese! (Art & Cards page). 72 in all.
  - Save version 20: `speak`, `stats.snaps`.
- **Shop filters & big dreams (built as v1.29, `33-shopplus.js`):**
  - Theme chips are the first row inside the Closet grid and the Decorate Shop grid (`themeFilter(where, list)`).
    An item's themes: `THEME_IDS` (older items, by `category:id` or `decor:<key>`), plus `p2`, `yard:1` → Outdoor and
    `dream:1` → Dreams. Only themes present in the list on screen get a chip; a chip with nothing in a new tab falls
    back to All. The choice is remembered while the app is open (not saved). Icons only on a phone and in Easy mode.
  - **No 🍂 Season chip** (it was in the plan): seasonal things aren't in the Shop or the Closet (they have their own
    tab), so it would always be empty. A ⭐ Dreams chip took its place.
  - Big dreams (`dream:1`, the only items above 40): Canopy Bed 100, Arcade Cabinet 80, Castle Bunk Bed 90, Rocket
    Playhouse 80, Aquarium 60, all original art. Gold border and ⭐ in the Shop. Tapping one she can't afford asks
    "⭐ Save up for it?" and sets `p.dream`; tapping it again says how many more. A "Saving for…" bar (picture,
    progress, ✖) sits at the top of the Shop. With enough coins it's a normal buy, which clears the goal.
    The Arcade and the Aquarium have `NIGHT_GLOW` entries.
  - Sticker: 🌈 Dream Come True. 71 in all.
  - Save version 19: `dream` ('' or a DECOR key).

- **Gifts & room layouts (built as v1.28, `32-gifts.js`):**
  - 🎁 Give opens from ⚙️ Settings and from a 🎁 tile at the start of My Stuff (only when there is another room on the
    tablet). Three steps, each a modal: what (🪙 5 / 10 / 20, or one tile per kind of decoration in My Stuff; no posters
    or `award` prizes) → who (every other room, as big buttons with its badge and colour) → ✔ / ✖. **No PIN** (owner's
    choice). The giver's coins or the item leave at once; the gift goes into the other room's `gifts[]` inbox as
    `{id, from, badge, kind:'coins', n}` or `{…, kind:'decor', type}` (a new item uid is made when it's opened).
  - The inbox shows as a wrapped gift pile (`data-hot="gift"`, with a count) at `GIFT_SPOT` (262, 690) in every room,
    clear of the trophies, the pet and the buddy. Tapping it opens the oldest gift: confetti, "A gift from …", coins
    added or the decoration placed in the room on screen. A gift of a decoration this app doesn't know (from a newer
    backup) waits unopened and isn't drawn.
  - 🏠 Layouts: a 7th Decorate tab. 3 slots per room (`presets['1'|'2'|'3']`), each `{wall, floor, items:[{uid,type,x,y}],
    at}` with a small picture. Saving over a slot and loading both ask first. Loading puts what's in the room now into
    My Stuff, then moves each saved item (found by uid in My Stuff or any room) back to its spot; items gone since
    (given away) are skipped and she's told how many. The wall and floor come back only if still owned and of the right
    kind (fence/ground in the Backyard).
  - On a phone, Decorate's ✔ Done shows just ✔ so the 7 tabs fit.
  - Stickers: 🎁 Kind Heart (`stats.gifts`), 🏠 Interior Designer (a layout saved). 70 in all.
  - Save version 18: `gifts[]`, `presets{}`, `stats.gifts`.

- **Looks, emotes & night mode (built as v1.27, `31-looks.js`):**
  - ⭐ My Looks: a row under the buddy in the Closet with 4 slots and 💾. Empty slot = keep the outfit there; full slot =
    wear it; 💾 then a full slot = replace it (a ✔/✖ box with before and after pictures). A look is every `look` key except
    `kind`, `face` and `fur`; wearing it only puts on things she owns (and ignores unknown ids).
  - Emotes: tapping the buddy still hops and says a line, and also shows a bar of 4 big buttons at the bottom of the room
    (👋 Wave, 💃 Dance, 😂 Laugh, 💤 Nap). It hides after 6 s, when the room redraws, and while decorating. Each emote
    is one CSS animation class on `#mascotG` (1.5–3.2 s), floating emoji, a generated sound and a speech bubble.
  - 🌙 Night: a round button in the room's top-left corner (hidden while decorating), saved per room in `p.night`.
    `nightLayer()` (called by `renderRoom`) adds one dark rectangle with an SVG mask that has soft holes around the buddy,
    the Loft's pendant lamp and every placed `NIGHT_GLOW` decoration, plus a coloured halo for each lamp. Windows get a
    night sky and moon; indoor walls get glow-in-the-dark stars; the Backyard gets a moon over the sun and stars. It has
    `pointer-events:none`, so every hotspot still works in the dark. No animation.
  - Stickers: ⭐ Fashionista (4 looks kept), 🌙 Night Owl (`stats.nights`, lights turned off at least once). 68 in all.
  - Save version 17: `looks` (4 × null or an outfit), `night {'1'|'2'|'3': true}`, `stats.nights`.
- **Song pack (built as v1.26):** the song list is a grid (4 across on the tablet, 2 on a phone, descriptions hidden on a
  phone). Encore! is pinned to `starlight/bats/sugar`; the Every Song sticker now needs all 8 (stickers already earned stay).
- **Brain Games (built as v1.25):** a game opens straight on its first unsolved puzzle (one tap from the menu), with level
  tabs and 8 numbered puzzle buttons to jump around; the level is remembered per game. Answers are big buttons (Snack
  Stand), cards (Memory) or floating bubbles (Number Pop). Medium Number Pop does pairs that make 10, then 20. Memory
  pictures: her buddy, the 5 buddies in her outfit, the 4 pets and room things. The Sticker Book's Code Lab page is now
  called "Code & Brain" and holds the 4 new stickers (Brain Champ needs all 9 levels).
- **Phase 11 plan (agreed 2026-11-17):** six PRs in the order of `PLAN.md`, stacked. Owner's answers: games first
  (Brain 2a → 2b → Pack 3 → Pack 4 → Extras → Music Maker); include the Music Maker, last; Fact Cards get their own 🪐 binder.
- **Phase 12 (Playability), talked through 2026-11-17.** The owner liked all the ideas (see `PLAN.md`) and may not do them
  all at once. Owner's answers for the fourth room: keep it **bare** (nothing built in), with a free **Built-in Shelf** in
  the Shop as an option; the main room's **window leads to the Backyard** and Soccer is opened from the Backyard goal only;
  the top bar's room buttons become a **🗺️ house map**, so more rooms can be added later. Arrow tabs at the screen edges
  (not drawn doors) were chosen so decorations can never cover the way between rooms. The owner named the room ✨ Studio,
  and agreed her room also gets a ⬅️ Backyard arrow (the same kind of arrow everywhere for the younger ones), with the
  window as a secret shortcut.
- **Studio + getting around (built as v1.40, `41-studio.js`):** `ROOM_MAP` (room, icon, name, `from`, `dir`, map `col`/`row`)
  drives both the edge tabs (`#roomTabs`, HTML over the picture, hidden while decorating) and the 🗺️ map popup. The Studio is
  `p.room4` (save version 23, `MIGRATIONS[23]` + `normalize`); its wall and floor are `''` until the first visit, when
  `studioStart()` gives it her room colour's wall (`ROOM_START`) and wood. `nightBack()` only draws the Loft window in the Loft
  (it used to draw it in any room but her first one). The Built-in Shelf (`builtShelf`, free, `first:1`, 440 wide) is first in
  every room's Shop; free things skip the buy question and show "Free". Her window's Easy label is now 🌳 Outside (it said
  ⚽ Soccer), and Read to me calls it Backyard. Sticker ✨ Studio Star (89 stickers).
- **Night stars (v1.40, the owner's request 2026-11-17):** the glow-in-the-dark stars on the indoor walls are gone (the owner
  didn't want stars showing inside), and the Backyard's 9 scattered sky stars now form the **Big Dipper** (7 stars, no
  connecting lines; a first try with lines and wall stars in every room was turned down). It sits between the tree and the
  moon. The window skies (her room, the Loft) keep their own few stars.
- **Arrow tabs on an upright phone (v1.40, the owner's request 2026-11-18):** on a tall screen (`max-aspect-ratio:4/5`) the
  room picture is a band in the middle, and the tall side tabs covered a big part of it. There the ⬅️/➡️ tabs become wide,
  short pills in the empty strip under the picture (the ⬆️ tab was already in the strip above), and the emote bar moves up
  so it doesn't cover them. Tablets, landscape phones and Easy mode's bigger tabs elsewhere are unchanged.
- **Curve Balls (built as v1.56, in `13-soccer.js`), agreed 2026-11-20.** The owner asked how Flap decides where to dive, then asked for
  more skill (like the Trick Shots' curves) so a perfect game is nearer 1 in 50. How the keeper picks: when she kicks, one roll picks
  "guess right" (`read`), "stay in the middle" (`stay`) or "guess a side". Since v1.56 the read chance is lowered by up to 30% for a big
  curve and 15% for a hard flick (`CURVE_SKILL`, `socSkill`), and a curved shot that isn't read sends the keeper the wrong way up to half
  the time (`shot.fooled`, "Curve ball! 🌀"). Applies to all three keepers. Taps and straight shots are nearly unchanged. Simulated odds
  of a 5/5 against Flap: tap near a post 1 in 120 (was 155), big curve + hard flick to a corner 1 in 22 (was 800). No save changes.
- **Pet Walks (built as v1.55, `56-walk.js`), agreed 2026-11-20** (the owner said "start on walk pr"). Built as planned: 4 free paths, hold 👣 to
  walk, 5 sniffs a walk, 32 finds (animals only said hello to), +1 heart a find and +3 a walk, a 🫙 treasure jar per full path into My Stuff.
  The first sticker is called Walk Buddy (Runway already has "First Walk", id `walk1`, so these ids start with `petWalk`). Save version 36.
  3 stickers (136 in all).
- **Pet Hide & Seek + Fetch (built as v1.54, `55-petplay.js`), agreed 2026-11-20.** Owner's answers: Hide & Seek, Fetch and Walks, hearts and
  stickers only (no coins), a walk on its own path scene; plans agreed ("go for it"), two PRs. Built as planned, except: a room needs 2 hiding
  spots (not 3), the pet may also hide higher up behind a solid part (desks and keyboard stands have open legs), at least 8% peeks out (16% in
  Easy mode), and 🌙 hides during a game. Toys: ball (free), bone 6, yarn 8, disc 10. Save version 35. 4 stickers (133 in all).
- **Trick Shots (built as v1.53, `54-tricks.js`), agreed 2026-11-20.** Picked with Stage Jam from the Phase 12 "Later" list. Owner's answer:
  **a fixed trick list** (not endless targets). 12 tricks, unlimited tries, a 💡 dotted path after 3 misses, +3 the first time, +1 a replay
  (10 a day), the 🏅 Trick Shot Star in the Backyard for all 12 (at `TROPHY_SPOTS.trickStar`, 745/695). No keeper: Mochi, Boo and Flap
  cheer at the side or stand as the wall. The bell hangs under the crossbar (a swipe can't reach the bar). Save version 34. 3 stickers
  (129 in all). On a phone the 🎯 tab shows its icon only.
- **Stage Jam (built as v1.52, `53-jam.js`), agreed 2026-11-20.** Picked by the owner from the Phase 12 "Later" list ("Stage freestyle").
  Owner's answers: **jam over her loop** (her 🎹 loop is the band, she taps 5 pads on top; not a tap-along chart made from the loop);
  Jam and 🎯 Trick Shots are **two PRs**. 5 pads = the Music Maker's C D E G A (✨ Sparkle an octave up); 3 free jam sounds
  (✨ Sparkle, 🎸 Pluck, 🎺 Toot). +2 coins per jam of 20+ notes, 3 a day. No new screen: it lives on `scr-stage` (`STG.state` `jam`/`jamdone`),
  sharing `stgScene()`/`stgBounce()` with songs. Save version 33: `jam{sound, pay}`, `stats.jams/jamOwn`. 3 stickers (126 in all).
  The loop on the grid counts as her own for 🎹 My Own Song, like her saved loops.
- **Runway (built as v1.51, `52-runway.js`), agreed 2026-11-20.** Picked by the owner from the Phase 12 "Later" list. Owner's
  answers: her own clothes **plus a 👜 Borrow rack** (any closet item for one show, free, never owned); the judges (3 visitor
  friends) hold up **cheer cards** (💖 / 🌟 / 🤩, every walk gets cheers, no score); **+3 coins a show, 15 a day**; a **👠 button
  in the Closet**. 14 theme cards tied to theme chips (✨ Anything Goes has none and always gets 🤩). Her outfit changes only with
  👗 Wear it home (owned pieces only). Save version 32: `runway{pay, cards[]}`, `stats.walks/wows`. 3 stickers (123 in all);
  Crowd Favorite counts 🤩 on themed cards only. No visitor wish (each friend has exactly 3).
  **Bug found by the owner (2026-11-20), fixed in the same PR:** a second room's buddy showed as a broken image on the Runway.
  The 🦕 Little Dino and 🦊 Fox buddies and the Messy Mop hair repeated `stroke-linejoin` (already in `st()`), which a page
  forgives but a picture made from the SVG does not. The 💃 Dance Maker and 📷 snapshots had the same problem with those looks,
  and so did 🏛️ Dino Bones (a repeated `fill`). All fixed; the smoke test now parses every look and decoration as strict XML.
- **Backyard Garden (built as v1.48, `49-garden.js`), agreed 2026-11-19.** Picked by the owner from the Phase 12 "Later" list.
  Owner's answers: plants **grow by themselves** (one step a day by the device date, ready in 3 days, never wilt); picking gives
  **+3 coins and, the first time, a pot**; **4 free seeds + 8 to buy** (8–15 coins, once); **6 plots**. The shed (the old "spot for a
  future game") opens it. Watering is only for fun, so forgetting it costs nothing. A plot remembers the biggest step it reached,
  so moving the date back never shrinks a plant. A new pot goes straight into the Backyard, like a visitor's plush.
- **Dance Maker (built as v1.47, `48-dance.js`), agreed 2026-11-19.** Picked by the owner from the Phase 12 "Later" list.
  Owner's answers: opened from **the Music Maker and the Stage**; **8 free moves**; **8 beats**. The buddy can't move its arms
  or legs on its own (sleeves and arm warmers are drawn on top of the body), so moves are whole-body CSS animations on a picture
  of the buddy drawn once. Save version 28: `dance{cur, music, slots[3], songs[], pay{day,n}}`. +3 coins per saved new dance,
  3 a day. 3 stickers on the Stage page (110 in all). Also the owner's request (2026-11-19): the Loft's 🎤 Stage sign now hangs
  right above the 🎹 keyboard (it was between the window and the desk), so the music things are together.
- **Little Ones' Corner (built as v1.46, `46-little.js` + `47-colorbook.js`), agreed 2026-11-19.** Picked by the owner from the
  Phase 12 "Later" list. Owner's answers: a **🧸 Play button in the top bar** of every room; **+1 coin** per finished picture or
  Peekaboo friend, **10 a day**; **🖼️ Hang it up** saves a colored picture into the Art Desk Gallery (drawing coin rules); the
  12 pictures (dino, rocket, dump truck, train, shark, robot, buddy, kitten, flower, cupcake, butterfly, house). Save version 27:
  `little{colors, hung, pay}`, `stats.colored/peeks/pads`. A new 🧸 Play sticker page with 6 stickers (107 in all; a page
  needs 6 or more). On a phone the room bar's button row has 5 columns.
- **Word Bank (built as v1.45, `45-words.js`), agreed 2026-11-19.** From the owner's SpellingWords.txt (the words are typed into
  `WB_BANK`; the file itself is not in the repo). Owner's answers: 🎲 **and** the 📅 daily turn (6 games now); Easy = **trace**
  (faint letters in the slots, a picture where there is one), Medium/Hard = **👀 look, ✋ hide, spell** (👀 Peek any time, no timer,
  progress kept); 🔊 on every level (the tablet's voice, even with Read to me off). Left out: 1–2 letter words, the homophones
  section, harass, illegal, cemetery, explosion, and photosynthesis, international, misunderstand (over 11 letters). Added: web, bat,
  cub / robot, rocket, slime, goal, ghost, comet / dinosaur, volcano, galaxy, astronaut, telescope. Pictures (`WB_PICS`) only for
  words with a clear one. Extra letters are never letters of the word, so there is only one way to spell it. A bank word is
  `{bank:1, w, x, pic}` and is played by `wbBankStart`; the fixed puzzles still use the old `start`. No save change.
- **American spelling (built as v1.44), agreed 2026-11-19.** The children learn American English. Owner's answers: the season
  label is **Fall** (the saved id stays `autumn`); **on-screen text and code comments** switch (the smoke test too); the docs
  stay as written, and new doc text is American. Changed on screen: Room color, Color the buttons too, 🎨 Colors, nothing to
  color, the Art Desk's spoken "Color", the Tire spinner, "favorite" in 3 Gift Story lines, "Calm and cozy" (Moon Lullaby).
  No saved id changed (none contained these words). `web/about-local.js` (personal, not in git) was not touched: the owner can
  check it by hand.
- **Free Play + Puzzle of the Day (built as v1.43, `44-freeplay.js`), plan agreed 2026-11-19.** Owner's answers: 🎲 is **always open**
  (it glows once a level's fixed puzzles are done); **+1 coin each, 10 a day**; the 📅 card is on the **Brain Games menu**; it pays **+5**.
  The daily game turns through **5 Brain Games only** (Pattern Train, Number Pop, Snack Stand, Memory Match, Fraction Bakery), because
  the Maze and Code Lab live on other screens; those 5 get 🎲 too, as do the Maze and Code Lab (Easy/Medium). Word Builder and Fact
  Cards are left out: words and facts can't be made up. **The owner will think about a word bank for Word Builder later.**
  Each game has a maker (`FP_MAKERS[g].make`) and a check (`ok`) that uses the same rules as the fixed puzzles; the dice roll again
  until the check passes. Seeds use `brRand`, so the daily puzzle (seeded with the date) is the same all day. Made-up puzzles are
  never saved and never change solved lists, ticks, level bonuses or Brain Champ. Save version 26: `free{day, n}`, `potd{day}`,
  `stats.free`, `stats.potd`. 3 stickers on the Code & Brain page (101 in all).
- **Two-player games (built as v1.42, `43-together.js`), plan agreed 2026-11-19.** Owner's answers: player 2 **picks their room or
  👤 Guest**; **+3 coins** per finished game for each room (not a Guest), **15 a day**; **gentle scores** (both scores shown, the end box
  cheers both, a tie is "you're both stars"); a **👯 button in each game**. Soccer Duel is real-time on one screen: the kicker swipes
  below the goal (`socAim`, the Kick swipe, moved out of `socRelease`), the keeper may dive only once the ball flies; Easy/Medium/Hard
  set the ball speed from `STRIKERS`; 10 shots, alternating. Memory for 2: classic rule (a pair = another go). Stage Together: the
  `duo` level (Medium's 2-lane chart with Easy's fall time and timing windows). Nothing personal (bests, stars, trophies, solved
  puzzles, matches) changes. Save version 25: `duo{day, n, soccer, memory, stage}`. 3 stickers on the 🚪 Friends page (98 in all).
- **Visitors (built as v1.41, `42-visitors.js`), plan agreed 2026-11-18.** Owner's answers: **one new friend a day** (the first
  right away; after a wish comes true the next knocks the next day; a friend never leaves); thank-you = **+5 coins** per wish and,
  after a friend's 3 wishes, **a plush of them** (`plushMochi` … `award:1`, placed where the friend stood); the friend stands
  **in every room** (`VISIT_SPOT` x 880, y 676, in the floor layer like the gifts); when she lacks things, **💡 Help + 🔄 swap**
  (a line on the card opens the Shop or Closet with that theme chip, the Art Desk, or the Backyard; 🔄 picks the next wish not done).
  The strikers are only drawn from behind in Keep mode, so all six friends got new front-view SVG drawings (same colours).
  18 wishes, checked with the theme chips (`themesOf`), so new themed items count. Not done yet: a kind "Almost!" line, no coins.
  Save version 24: `visit{cur, day, done[]}` + `stats.wishes`. 6 stickers on a new 🚪 Friends page (95 stickers, 7 pages).
- **Bonus photocards can't be deleted (v1.33, owner's request):** they are won once (`bonusGot`), so a deleted one was
  gone for good. `cardModal` leaves out 🗑️ Delete for a card with `bonus`, and `delCard` refuses one.
- **Pattern Train & Word Builder (built as v1.33, `35-brain3.js`):** game ids `train` and `word` (puzzle ids `train:e1`…,
  `word:e1`…); `normalize()` knows the 5 game ids. Wagons are short codes (Easy colour `r`, Medium shape+colour `Sy`,
  Hard numbers); the train is drawn once in SVG (no loop) and the engine is at the front. Word pictures are an emoji or one
  of their own room things/buddies (`memPic`); emoji newer than Android 8 were avoided. Medium shows faint letters in the
  slots; Hard does not. Brain Champ was changed to count only `snack memory pop`, so it keeps meaning "all 3 games".
  No save version change.
- **Fidget allowance (v1.36, owner's request, agreed 2026-11-17):** a pop-it swipe earned about 8 coins every couple of
  seconds with no limit. Owner picked a shared daily allowance of **30 fidget coins** (pop-it pops and flips, squishy,
  spinner, slime, clicker), like the Art Desk's daily art coins. `fidEarn()` in section 10 pays up to what is left (a
  flip near the limit pays only the rest); after that the fidgets still work and count for stickers, and one gentle
  toast says "Fidget coins are full for today! Keep playing for fun ✨ Games still give coins." (once per room per day,
  no countdown, no "come back" message). It refills quietly when the date changes. The marble maze and games are
  not included. Save version 21: `fidPay{day,n}` per profile (normalize + MIGRATIONS[21]). The flip bonus stays +5.
- **Room depth (built as v1.39), agreed 2026-11-17 (the owner's request).** History: the first rooms drew standing things,
  the buddy, pet and gifts sorted by floor `y`. In v1.28 that sort was commented out by mistake, and v1.31 then made list
  order ("last touched in front") the rule on purpose. Built-in furniture was never sorted: it was drawn first, so any
  decoration covered it, which hid the new Loft keyboard. Owner's answers: bring the floor sort back; the buddy, pet bed and
  gifts join it (as originally); built-ins (and the buddy, pet, gifts) fade to 35% and let taps through while decorating;
  a separate PR from the Music Maker. Floor positions: closet 564, art desk 582, keyboard 590, code desk 594, shed 470,
  goal 492, tree 572, easel 612, buddy 604, gifts 690, pet 694. Wall pieces (windows, corkboard, the fidget shelf, the
  Stage sign, lamps, the yard ground) stay behind everything. Posters on the wall are now behind the closet where they
  overlap it (before, they were drawn on top). Rugs and wall things keep `toFront`. No save change.
- **Music Maker (built as v1.38, `40-music.js`), plan agreed 2026-11-17.** Owner's answers: a free built-in 🎹 keyboard in the
  Cozy Loft opens it (not the bought Music Speaker); +3 coins per saved new loop, 3 a day (`MU_DAILY`, like the Art Desk);
  the melody uses only C D E G A (a pentatonic scale), so any pattern sounds nice. The grid is 9 rows (A G E D C, then
  🔔 bell, 🥚 shaker, 👏 clap, 🥁 drum) x 8 steps; a finger can slide to paint a row. 3 sound kits (`soft chip dreamy`,
  saved ids), 3 speeds (84 / 104 / 126 beats a minute, saved as 0-2), 3 💾 slots with a little picture, 🎁 3 ready-made
  loops (Bat Bop, Bunny Hop, Sleepy Stars), 🗑️ Clear (asks first). Loading over a loop that isn't saved anywhere asks first.
  A loop pays only when it is new for that slot and has 3+ notes; after 3 a day saving still works, with one gentle note.
  Sound: the Stage's voices (`sTone`, `sKick`, `sSnare`, `sNoise`) are scheduled 0.15 s ahead on the audio clock; the
  light on the step uses the same "Sound late?" setting as the Stage. The room music rests while a loop plays
  (`startMusic` checks `MU.playing`). Speed: the main loop runs on the Music Maker only while a loop plays
  (`loopWanted()` in 99), not just because the screen is open; leaving the screen or the app stops the loop.
  Save version 22: `music{kit, speed, cur, slots[3], pay{day,n}}`; a loop is 72 characters of 0/1. normalize() checks
  the types, and backups from before v1.38 restore with an empty Music Maker. Sticker: 🎹 Beat Maker (Stage page).
  On a phone held upright the squares are about 40 px (9 columns must fit); on a tablet they are 64 px.
- **Extras (built as v1.37, `39-extras.js`):** the new file only pushes onto `CODE_PUZZLES.challenge` (c9–c14),
  `MAZES` (m7–m12) and `STICKERS`. Each Challenge puzzle was checked by a full search (no answer without ✨, or
  without ❓ when it has puddles); two first drafts had shortcuts and got extra puddles and blocks. New ideas:
  ⬅️/⬇️ in My Move (c9, c12), 🔁 + ❓ inside My Move (c10, c14), a 5-block My Move (c11, c14) and ✨ mixed with
  other blocks in the program (c13). The level bonus (Challenge +10, all mazes +5) is paid once more when the bigger
  list is finished: it was always "when every puzzle is solved", and keeping it that way was simpler and fair.
  Stickers: Marble Marathon (`stats.mazes` 25, replays count), Level Collector (3 Code Lab levels done) and Code
  Master (all 44 Code Lab puzzles; it counts only known ids). With 12 maze buttons, a short screen (phone sideways)
  squashed the board, so under 500 px tall the bar is one row that scrolls and keeps the current maze in view.
  No save version change.
- **Content Pack 4 (built as v1.36, `38-pack4.js`):** themes are a new field `p4` ('sport' 'farm' 'ride' 'space' 'dino');
  only 🐮 Farm is a new chip, the rest reuse ⚽ Sport, 🚗 Ride, 🚀 Space and 🦕 Dino. The dino nugget is an original chunky
  long-neck dinosaur in golden crumbs (no brand or packaging), drawn once by `p4Nug()` and reused by the plush, the tee
  and (in canvas) the squishy. The plush needed no new shelf code: any standing decoration snaps onto a shelf, and it is
  about 125 wide, so it fits the Little Shelf (160). Big Adventures needs 5 (ride + space), a step up from Pack 2's 3.
  Also (owner's request): the 🚀 rocket picture used by Rocket Goo and the Rocket spinner (`FID_ICONS.rocket`, section 24)
  was redrawn: a rounder nose, slanted fins, a porthole and an orange flame under a narrow nozzle, in place of the flat
  bottom that looked odd. The 🚀 Rocket pop-it board shape was not changed.
  The pack itself changes no save data; the fidget allowance (above) is save version 21.
- **Content Pack 3 (built as v1.35, `37-pack3.js`):** themes are a new field `p3` ('stage' 'cozy' 'cafe' 'ocean'), not `p2`,
  so Pack 2's checks and stickers stay the same; `themesOf()` reads it. 🎤 Stage reuses the existing chip; 🍵 Cozy,
  🧁 Cafe and 🐚 Ocean are new chips, put before 🌳 Outdoor and ⭐ Dreams. `p3Have()` counts clothes and decorations by
  their chip (so older stage things count for Stage Star) and walls/floors/fidgets by `p3`. The decorations come in
  4 matching sets (same colours). "Cozy anime-style" means generic looks only (big sweater, sailor collar, kitty beret,
  a blanket table, a paper lantern); nothing from a real show. No save version change.
- **Fraction Bakery & Fact Cards (built as v1.34, `36-brain4.js`):** game ids `bake` and `facts`. Fact cards are unlocked by
  `brain.solved` (no `facts[]` field, unlike the plan: simpler, and backups can't get out of step). The binder is a
  view of the Brain Games screen (`BR.view='facts'`, `factBinder()`), opened by a button that section 28 adds through
  `BR_MENU_EXTRA`; a game may give `winExtra(pz,l,idx,first)` for extra HTML in its win box. Facts were checked for
  accuracy and kept simple; the topics are 5 dinosaur, 9 space and 10 ocean cards. No save version change.

- **Phase 15 order (agreed 2026-11-24).** The owner agreed the order for the rest of the design review and added a
  🎉 holiday greeting, which goes first (v1.72) so it works on Thanksgiving. The v1.72 answers: 12 holidays (New Year's Day,
  Valentine's Day, St. Patrick's Day, Easter, Mother's Day, Father's Day, the Fourth of July, Halloween, Thanksgiving, Christmas
  Eve, Christmas Day, New Year's Eve; no federal days or other celebrations) and confetti with each greeting. No coins and nothing
  for a limited time (the no-pressure rule). Ideas 13 and 14 are parked.

- **Photos of the family's dogs (2026-12-30).** The children asked for their own dogs in the app. The owner supplied two photos to be free,
  framed wall decorations. This is the one exception to "art is drawn in code"; the photos are the family's own, not third-party.
  The owner asked for a slight cartoon look, to clear the streaks on the window and make them a little less exact.
  The two-dog picture is the owner's own edit: the window is gone and there is a plain sky behind the dogs.
  The owner is fine with these two being public (the repo and the hosted copy are), because nothing in them identifies anyone.
