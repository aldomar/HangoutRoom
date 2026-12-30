# CLAUDE.md

Guidance for Claude Code in this repo. **Keep this file short**: it is loaded at the start of every session, so it holds
only the rules needed every time. Details live in `docs/` (see "Where things live" below).

**Starting a new conversation? Read `docs/STATUS.md` first.** It records the current phase,
open branches/PRs, the next step, and the owner's working preferences.
Update it at the end of each phase (or whenever something important changes).

## Project
Hangout Room: a personal gift app for the owner's 11-year-old niece and her younger sister (8), and since v1.20 also
their younger brothers (5 and 3).
It's a cozy virtual bedroom with an original fuzzy emo bunny mascot, a fidget shelf (pop-it, squishy,
spinner), a closet for dress-up, coins and room decorating.

- The app is **one web page**: `index.html` at the repo root plus the `web/` folder (CSS and code). It runs offline in any browser.
- `android/` is a thin WebView wrapper that builds a **sideloaded APK**. It is never published.
- **iPads and iPhones (since v1.59)**: the children's devices are iPads (and one iPhone). The same files are hosted on GitHub Pages
  (from `main`) and added to the Home Screen; `sw.js` keeps them offline after the first visit. Steps in `docs/IOS.md`.
- **Family only.** It is never sold, published to an app store, or shared beyond the family.

Her interests (use these for themes): K-pop (currently ILLIT and Hearts2Hearts), soccer, Roblox, art,
anime (Demon Slayer, Hatsune Miku, Cinnamoroll), an emo style drift (fuzzy leg warmers, arm warmers,
stripes, stars, bats), and fidget and squishy toys. For the brothers (since v1.20): dinosaurs, space and rockets, trucks/trains/cars, robots,
sharks and (original) heroes. Every item stays open to every child: no "boy"/"girl" labels anywhere.

## Rules
- **Never commit to `main`.** Work on a feature branch and open a pull request on `aldomar/HangoutRoom`.
- **Never approve or merge pull requests.** The repo owner always does that.
- **Plan first** for any major change (a new room area or mini-game, any change to save data,
  anything touching more than a few sections). Get the plan agreed before writing code.
- **Ask before resource-heavy work**: Gradle builds, emulator runs, installing Playwright or browsers,
  large downloads. The owner builds the APK in Android Studio.
- **Free only.** The owner's Claude subscription is the only paid thing. Every tool, library, font and
  asset must be free (open source wherever practical). No Play Store or Apple developer fees.
  If anything would cost money (a paid plan, a card, a trial that ends), stop and ask.
- **Original content only.** Themes are *inspired by* her interests, never the real thing:
  - No real K-pop members, names, songs, lyrics or logos.
  - No Demon Slayer, Hatsune Miku, Sanrio/Hello Kitty/Cinnamoroll or Roblox characters, logos, art or music.
  - No other copyrighted characters either, even restyled or recoloured.
  - Art is drawn in code (SVG / canvas). Sounds and music are generated with the Web Audio API.
  - Third-party assets only if CC0/public domain *and* approved by the owner; record them in `docs/STATUS.md`.
- **Kid-safe and private.**
  - No internet use: the APK has no `INTERNET` permission. Don't add it. The hosted iPad/iPhone copy (since v1.59) only loads
    its own files (first visit and updates, through `sw.js`); the app never sends or fetches anything else.
  - No accounts, chat, sharing, ads, analytics, crash reporting or telemetry.
  - No external links and no real-money purchases. Coins are earned only by playing.
- **No pressure mechanics.** No punishing timers, streaks she can lose, "come back or lose it" messages,
  or random paid-style loot boxes. The daily gift is a bonus only.
- **Age-appropriate.** Spooky-cute is fine (bats, ghosts, stripes, stars).
  Nothing scary, gory, sad or edgy.
- **Usable by a younger child too.** Icons plus short words, big buttons, simple paths (1–2 taps to anything).
- **Update docs with every major change:** `README.md`, `PLAN.md` (tick the roadmap), `docs/STATUS.md`,
  `android/README.md` if the build changes, and the matching file in `docs/` (`FEATURES`, `CODE-MAP`, `SAVE-DATA`, `COINS`,
  `NAVIGATION`, `DECISIONS`). Write them for readers with limited technical experience.
- **Light on the device.** Assume a modest Android tablet:
  - Keep animated SVG filters (the `#fuzz` filter) to a minimal number of elements.
  - Run animation loops only while their screen is visible. The main loop (`99-startup.js`) only runs on
    `LOOP_SCREENS` (`soccer stage fidget`); a new screen that draws every frame must be added there (since v1.32).
    A screen that only needs it sometimes adds a condition to `loopWanted()` instead (the Music Maker and the Dance Maker, while playing).
  - Endless idle animations (the buddy breathing, pet, lava lamp…) move in `steps()` every 0.2 s, all on the same
    grid, so the room is redrawn 5 times a second instead of 60. No SVG `<animate>` (SMIL): use a CSS class under
    `#roomSvg` instead (see `.an-*` in `app.css`). The smoke test's ⚡ Speed check checks both (since v1.32).
  - No large asset files.

## Architecture rules
- `index.html` + `web/` (repo root) are the **single source of truth**. The Android build copies both into the APK
  (`CopyWebApp` task in `android/app/build.gradle.kts`). Never edit or commit a copy inside `android/`.
- **It must run from `file://` with no server:**
  - Classic `<script src>` only: no ES modules, no `import`. Every file starts with `'use strict';`.
  - No `fetch()`/XHR of local files, no CDNs, no downloaded web fonts.
  - No npm/build step needed to run it.
  - **Every file the page loads must be in `sw.js`'s `FILES` list** (the iPad/iPhone offline copy, since v1.59), in the same
    order, and `sw.js`'s `VERSION` must equal `APP_VERSION`. The smoke test checks both. A new `web/js` file goes in both places.
  - The service worker and the manifest link only start over `https` (`58-ios.js`), so `file://` and the APK never use them.
- **Files (since v1.9):** `index.html` holds only the page shell and screen markup; CSS is `web/app.css`; code is
  `web/js/NN-name.js`, one file per numbered section, listed in order by `<script src>` tags at the bottom of `index.html`.
  - All files share one global scope, but code that **runs while a file loads** (top-level statements, `x.onclick=fn`)
    may only use things from the same or earlier files. Functions called later (on taps, in the loop) can use anything.
  - A new game or content pack gets a **new numbered file** (e.g. `18-codelab.js`) and a new `<script src>` tag
    just above `99-startup.js` (which always loads last), rather than growing an old file. Keep each file under ~40 KB.
  - Keep the numbered section banner at the top of each file. The smoke test checks every `web/js` file is loaded, in order.
- **Touch first.** Use pointer events, which also work with a mouse. Interactive canvases and boards need `touch-action:none`.
- Tap targets of 48 px or more; text at least 14 px (16 px or more for body text).

## Navigation rules (agreed 2026-11-27)
The players are 3 to 11, and many can't read, so getting around must work from icons, places and sounds. **The iPads and
iPhone have no Back button or swipe-back in this app: on-screen buttons are the only way out of anything.** The map of every
screen and every way in and out is `docs/NAVIGATION.md`: **update its map and table whenever a screen, mode, game or way out
changes.** The shared helpers live in `76-nav.js`: `endBox` and `NAV_PLACES` since v1.85, `backBtn` since v1.86, `navBack`/`navLeave` since v1.87; the
whose-room chip `whoChips` and the Little mode check `lockCheck` since v1.88. New code must use these helpers; where none exists, follow the
rule by hand.
1. **Every round ends on the same end box** (`endBox`): ⬅ + the place's icon on the left (gray), 🔁 Again or ▶ Next on the right
   (pink), extra choices in the middle. Every button has an icon. The buttons ignore taps for about 0.5 s, so a quick tap from the
   game can't press one by accident.
2. **Back is always top-left, at least 48 px in every band, and shows where it goes** (⬅ + that place's icon from `NAV_PLACES`,
   plus its name when there is room). It goes exactly one step back, to where she came from (the room it was opened from, the
   Closet, the pet menu, a list), never further.
3. **One meaning per icon:** ⬅ = back one step; ✖ = close this box or game and stay here; 🏠 = her room and nothing else;
   ✔ = done; an arrow + a place's picture = go to that place (the room tabs and every Back button agree).
4. **Games that play inside the room** (like 🔍 I Spy, 🙈 Hide & Seek, 🎾 Fetch) follow rule 1 too and return to where they were
   started (the pet menu for pet games). The room must never look normal while it ignores taps: while one is on, its card shows
   at the top with a ✖.
5. **Back during a round pauses and asks, but only when leaving would lose something** (a match, a song, a show; `navLeave`): a big
   ▶ Keep playing and a smaller ⬅. If nothing is lost (a maker that keeps its work, a Jam, a fidget), Back leaves at once
   (owner, 2026-11-27). Between rounds it leaves straight away. Anything she made and hasn't saved asks first (like the Art Desk does).
6. **Whose room it is shows on every screen** (her buddy's face and badge next to the coins). Switching rooms stays easy (⚙️ → 👥)
   but never happens from a stray tap in a game.
7. **Every place says where she is:** a title with its icon, the room or game picture, and a line in `speakLine` (section 65).
8. **Three taps at most** from a room to anything played often; deeper things get a shortcut one level up.
- A new screen, mode or game: add it to `docs/NAVIGATION.md` (map and table), give its Back a `NAV_PLACES` place, and end its
  rounds with `endBox`. Remember 🧸 Little mode (`LOCK_SCREENS`) and the Android Back key (`androidBack`, which must do the same
  as the on-screen Back).

## Save data: protect her progress
- localStorage key `hangoutRoom.v1`. Shape: `DB = {version, profiles[], activeId, settings}`. **Every profile and settings field,
  and the version it arrived in, is listed in `docs/SAVE-DATA.md`**: read it before touching save data, and add every new field there.
- **Never rename or remove saved fields or item ids.** `owned` uses `category:id` keys
  (`top:zip`, `legs:pinkFuzz`, `pop:emo`, `squish:bat`, `spin:emo`, `wall:midnight`, `floor:galaxy`).
  Room items reference `DECOR` keys. Prices and names may change; ids may not.
- Add new fields with defaults in `normalize()`. If the shape changes, bump `DB.version` and migrate in code.
- Restore (Settings → Backup & Restore) must keep accepting every older backup.
- Large data (drawings, card images) goes in IndexedDB, not localStorage (~5 MB limit).
- Uninstalling the APK deletes saves. Updates must install over the old app (same signing key).

## Android wrapper (`android/`)
- Minimal on purpose: a plain `Activity` + `WebView`, no AndroidX, no dependencies.
  AGP 9.5.1 (built-in Kotlin, no Kotlin plugin), Gradle 9.6.0, compile/target SDK 36, min SDK 26.
  Android Studio 2026.x runs Gradle on a new Java, so Gradle must stay at 9.1 or newer.
- JS ↔ Android contract (keep both working, and feature-detect so the browser version still works):
  - `window.AndroidBridge.saveBackup(text, fileName)` opens Android's save picker (SAF `ACTION_CREATE_DOCUMENT`); after the
    file is written the wrapper calls `backupSaved()` (since v1.30).
  - `window.AndroidBridge.saveImage(base64Png, fileName)` saves a PNG the same way (📷, since v1.30).
  - `window.AndroidBridge.speak(text)` says text with Android's `TextToSpeech` (🔊 Read to me, since v1.30). The manifest's
    `<queries>` entry for `TTS_SERVICE` is needed on Android 11+ (it is not a permission).
  - `window.androidBack()` returns `true` if the web app handled Back (popup → room → profiles), otherwise the app exits.
  - The wrapper calls `save()` on pause and `toast(msg)` for messages.
- No new permissions without asking. Never add `INTERNET`.
- **Don't run Gradle builds without asking.** The owner builds and installs.

## Versions and pull requests
- Every pull request raises the minor version by one (1.0 → 1.1 → 1.2), committed on the branch before the PR:
  - `versionName` **and** `versionCode` (+1) in `android/app/build.gradle.kts`.
  - `APP_VERSION` in `web/js/01-save.js` (shown in Settings), **and** `VERSION` in `sw.js` (since v1.59).
  - A `GIFT_TIMELINE` entry for the new version in `web/js/25-about.js` (since v1.22).
- Put the version in the PR title, for example "Art Desk (v1.2)".
- When several PRs are open, each takes the next number after the highest already used on any branch.
- The PR description says what to try on the tablet.

## Testing
- **Quick check:** open `index.html` in desktop Chrome and use DevTools device mode (tablet and phone sizes, touch).
- **Automated smoke test:** `node tests/smoke-test.js` (Node 22+ and an installed Chrome or Edge; nothing to install).
  It loads the page in a headless browser with a throwaway profile, makes a test room, opens every screen,
  exercises the Art Desk, Photocards, Soccer, the Stage and backup/restore, fails on any console error, and saves screenshots to `tests/shots/` (ignored by git).
  Run it before every PR, and extend it when you add a feature. Use invented names only.
  **Never compare `APP_VERSION` to a fixed number in a feature's section** (it breaks on the next bump): a section only checks its own
  `GIFT_TIMELINE` entry. The shared checks (section "Every other screen", and the About checks) tie `APP_VERSION` to `sw.js`, `versionName`,
  `versionCode` (= the minor version + 1) and a Gift Story that runs from 1.0 to `APP_VERSION`.
- **On the device:** the owner builds the APK in Android Studio and sideloads it. iPads/iPhones get each merge from GitHub Pages.
- iOS-only code paths are tried in the smoke test with `IOS_FAKE=true` and fakes for `navigator.share`, `speechSynthesis` and
  `DeviceOrientationEvent.requestPermission`. Haptics, the share sheet and Add to Home Screen can only be checked on a real device.

## Checklist: adding something new
Before changing a feature, read its entry in `docs/FEATURES.md` (search for its name or file number): it holds that
feature's own rules (saved ids, hooks, what the smoke test checks).
- **A new `web/js` file:** a new numbered file with its section banner, a `<script src>` tag just above `99-startup.js`, the same
  file in `sw.js`'s `FILES` list in the same order, a unique name prefix, under ~40 KB, and a line in `docs/CODE-MAP.md`.
- **A new screen, mode or game:** `docs/NAVIGATION.md` (map and table); a Back with a `NAV_PLACES` place (`backBtn`); rounds end
  with `endBox`; a `navMid` line if leaving could lose a round; a `speakLine` (or `BR_SPEAK`) line; locked out of 🧸 Little mode
  unless added to `LOCK_SCREENS`/`LOCK_HOTS` (harder tabs hidden under `body.locked`); `androidBack` does the same as the on-screen
  Back; drawing every frame → `LOOP_SCREENS` or `loopWanted()`; count what she does in `p.stats` (pet notices) and add a few
  stickers; extend the smoke test.
- **A game that pays coins:** a `GAME_PAY` entry or `dailyPay` allowance (see `docs/COINS.md`), and add it to that list.
  Two-player games pay through `tgPay` only and never change bests or prizes. A game that can make puzzles gets an `FP_MAKERS` entry.
- **A new item:** see "Conventions" below; give it a theme (`THEME_IDS` or a pack field), clothes get `CARD_TAGS`, lamps a
  `NIGHT_GLOW` entry, a new theme chip `SPY_THEME_WORDS`. Prizes have `award:1` and never appear in the Shop.
- **A new shop:** buy through `tryBuy`/`buyConsumable` (Undo and Easy mode come with them); show prices through `priceTag`/`costOf`.
- **A new room:** one `ROOM_MAP` entry + its drawing in `renderRoom`; find items through `curRoom`, `rooms`, `allItems`; decide `LOCK_ROOMS`.
- **A save change:** `docs/SAVE-DATA.md`, defaults in `normalize()`, and `DB_VERSION` + a `MIGRATIONS` step if the shape changes.

## Where things live
| File | What it holds | When to read it |
|---|---|---|
| `docs/STATUS.md` | Current phase, open PRs, next step, owner preferences | Start of every conversation |
| `docs/CODE-MAP.md` | Every `web/js` file and what is in it | Finding where something is |
| `docs/FEATURES.md` | Rules and hooks for each feature | Before changing that feature |
| `docs/SAVE-DATA.md` | Every saved field, save versions and upgrades | Before touching save data |
| `docs/COINS.md` | Every way to earn coins, allowances, prices | Before changing coins or prices |
| `docs/NAVIGATION.md` | Map of every screen and way out | Adding or changing a screen |
| `docs/DECISIONS.md` | What was agreed with the owner and why | When a question touches an earlier choice |
| `docs/HISTORY.md` | Finished phases, the PR list, past test runs | Rarely |
| `PLAN.md` | Roadmap and phase plans | Planning a new phase |

- Every room area is open. To add a locked area for a future feature, put it in `LOCKED` and `handleHot()`.
- `android/`: Gradle project; `app/src/main/java/com/family/hangoutroom/MainActivity.kt`; `android/README.md` has build/sideload steps.
- **Keep this file small.** New feature notes go in `docs/FEATURES.md`, new files in `docs/CODE-MAP.md`, decisions in
  `docs/DECISIONS.md`, finished work in `docs/HISTORY.md`. Only a rule needed in every session belongs here. When a rule can be
  checked by the smoke test, add the check and keep the rule here to one line.

## Conventions
- **Days and daily allowances (since v1.73):** "today" is always `fpDay()` (section 1, `2026-11-24`; the smoke test sets `FP_TEST_DAY`),
  never `new Date().toDateString()` or a file's own helper. Every saved `{day, n}` allowance is paid through `dailyPay(o, cap, n)` (section 8),
  which starts a new day at 0, pays up to the cap and counts it; never copy the reset. The smoke test checks both.
- **Coins:** every way to earn, the daily allowances and the price ranges are in `docs/COINS.md`. In short: fidget coins go through
  `fidEarn()` (30 a day in all); games that pay per play go through `gameEarn`/`GAME_PAY`; prices are 0–40 except ⭐ big dreams
  (`dream:1`, 60–100); 🧸 Little rooms pay half (`costOf`). Keep earning steady and fair.
- A new closet item = one entry in `CLOSET[cat].items` with `{id, name, price, d()}` (tops use `t()` and `s()` for sleeves).
  A new decoration = one entry in `DECOR` with `{name, price, box, d()}` (plus `flat:1` for rugs, `wall:1` for wall items).
- **A content pack** is a new numbered file (like `17-pack1.js`) that only adds entries. New SVG patterns go in
  `EXTRA_DEFS` (added by `buildDefs`). New clothes should get photocard tags in `CARD_TAGS`. Give pack helpers a unique
  prefix (`p1Bat`, `p1Line`): all files share one global scope, so a repeated name stops the file from loading.
  Pop-it shapes are `POP_SHAPES` entries with a 100×100 outline `path`; owned as `popshape:<id>`.
  A new squishy `extra` goes in `SQ_EXTRAS` (`back`/`front` canvas drawings); a new spinner or slime `deco` picture goes in
  `FID_ICONS` (both in section 5, since v1.21). Pack 2 helpers use the `p2` prefix.
- **American English (since v1.44).** The children learn American spelling, so everything the app shows and every code comment
  uses it (color, favorite, gray, center, cozy, tire; the season is "Fall"). Saved ids never change to match (the season id
  stays `autumn`). The smoke test fails on British spellings in `web/` and `index.html`. New doc text uses American spelling too.
- **Drawings must be strict XML (since v1.51).** Never repeat an attribute on one element: `st()` already writes
  `stroke`, `stroke-width`, `stroke-linejoin` and `stroke-linecap`, so don't add those after `${st(...)}` (or `${HL}`), and don't put a
  `fill` before a shared attribute string that has its own. Inside the page the browser ignores the repeat, but a picture made from the
  SVG (the Runway and Dance Maker buddy, 📷 snapshots) shows as a broken image. The smoke test parses every look and decoration as XML.
- Use the existing palette (`:root` CSS variables; pink `#ff8cc6`, purple `#a97cff`, mint `#8ff0d0`, gold `#ffd166`, dark `#231b2e`).
