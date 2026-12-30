# Status / handover

_Last updated: 2026-12-30_

Keep this file short: it is read at the start of every conversation. When a phase is done, move its notes to
`docs/HISTORY.md` and keep only what is current here.

## Where we are
- **🐶 Phase 18: more requests from the children (2026-12-30).**
  - ✅ v1.100 🐶 Dog Friends: PR #105 on branch `feature/dog-friends`, from `main`. The Dino Pup squishy and two free framed photos of the family's
    dogs. New files `95-pack7.js`, `96-photo-husky.js`, `97-photo-dogs.js`. No save change. The same PR carries the docs split
    (`CLAUDE.md` slimmed; details moved to `docs/`). Next: the owner tries it on an iPad and merges.
  - The version after 1.99 is **1.100**, not 2.0 (each PR raises the minor version by one; `versionCode` is 101).
- **🍳 Phase 17: the Kitchen (agreed 2026-11-27, see "Phase 17" in `PLAN.md`).** The owner's design plan (a separate file, not in git)
  has 6 sections. Section 1 (recon) is done; the owner's answers are in `PLAN.md` (the sixth room, ⬅️ of her room with the Backyard
  moved behind it; Little mode lets it in; every recipe open; 2/3/4 coins per new star, +2 a replay, 20 a day).
  - ✅ v1.91 🍳 Kitchen, section 2 (the vertical slice): PR #96 on branch `feature/kitchen` (v1.85–v1.90 are merged). Smoke test 2604 passed, 0 failed; the Shop timing check (CPU slowed 6×) is near its 1.5 s limit late in the run (1448 ms; 1555 ms once).
    New files `78-kitchen.js`, `79-kitchen-play.js`, `80-kitchen-food.js`, `81-kitchen-stations.js`. 🥗 Rainbow Fruit Salad on
    🐣/🌟/🧠, 🍽️ My Dishes, the 🫧 sink toy. Save version 39 (`room6`, `kitchen`, `stats.cooked`). The ROOM_MAP columns moved
    (her room is column 3 now); the Backyard's `from` is 6.
    Next: the owner tries it on an iPad with the children.
  - ✅ v1.92 🧩 Kitchen puzzles, section 3 (the challenge engine): PR #97 on branch `feature/kitchen-challenges`, stacked on `feature/kitchen`
    (the owner asked to go on before the iPad test). New file `82-kitchen-challenges.js`: 14 puzzle makers `KC_MAKERS[id] = {name, lvls,
    make(r, lvl), ok(pz, lvl)}` and `kcMake(id, lvl, r)`; a puzzle is plain data (`shown`, `say`, `hint`, `choices`/`answer`…).
    The bowl uses `count`, the plate `order` (🌟) and `pattern` (🧠, now 6 kinds). No save change.
  - The owner tried the Kitchen on the iPad with the children (2026-11-28): it went well, so section 4 started.
  - ✅ v1.93 🥞 Pancake Stack, section 4's first recipe: PR #98 on branch `feature/kitchen-pancakes`, stacked on `feature/kitchen-challenges`.
    New file `83-kitchen-pancakes.js`: stations `crack scoop pour stir flip tops`, pancake toppings added to `KC_TOPS`
    (`blueberry strawberry chip banana`, saved inside dishes), `KC_DISH_ART.pancakes` (a dish recipe can have its own picture;
    the book uses each recipe's `sample`). `kcMake(id, lvl, r, o)` takes a recipe's own things (flour, eggs, rows). 🍳 Flip runs
    requestAnimationFrame only while it is on screen and stops for ⏸️ (`NAV_HOLD`). No save change.
    Next: 🥪 Sandwich Shop (spread, stack in order, cut shapes, serve).
  - ✅ v1.94 🎂 the other six recipes (owner: "complete the remaining recipes in the next PR"): PR #99 on branch `feature/kitchen-recipes`,
    stacked on `feature/kitchen-pancakes`. New files `84-kitchen-pantry.js`, `85-kitchen-stations3.js`, `86-kitchen-stations4.js`.
    Every station has `auto()` (the smoke test plays all 6 × 3 through it, plus real touches for each new gesture). A station that
    looks or talks differently per recipe reads `kcRid(ctx)`; makers take the recipe's own things (`time {food}`, `parts {share}`,
    `words {w, not}`), and the smoke test checks no station names another recipe's food (the owner spotted the soup timer talking about
    cookies while testing). Fixed the 🐣 5-cup scoop. No save change. Section 4 is done; next is section 5 (orders, Chef's Choice…).
  - The owner tested v1.94 ("testing went well") and agreed section 5 as 3 PRs (answers in `PLAN.md`).
  - ✅ v1.95 🛎️ Customers + 📅 Daily Special: PR #100 on branch `feature/kitchen-orders`, stacked on `feature/kitchen-recipes`. New file
    `87-kitchen-orders.js`. An order (`KC.run.order`) asks for one thing (`KC_WANT`); stations read it with `kcWant(ctx)` and pass it to
    their maker, so it is really in the dish. +3 an order (15 a day), the special +5 once a day. Save: `kitchen.orders`, `kitchen.special`
    (defaults in `normalize()`, no new save version), a dish's `who`. Next: v1.96 🧊 Chef's Choice + 🎨 Messy Kitchen.
  - The owner tested v1.95 ("that worked"; the one thing seen, a recipe-card line cut off, was fixed on #100).
  - ✅ v1.96 🧊 Chef's Choice + 🎨 Messy Kitchen: PR #101 on branch `feature/kitchen-fridge`, stacked on `feature/kitchen-orders`. New files
    `88-kitchen-choice.js` and `89-kitchen-messy.js`. Twists ride in `KC.run.twist`; 🤫 adds the `secret`/`guess` steps; ⏱️ counts up only.
    The stove is a new hotspot (`messy`). Save: `kitchen.fast` (defaults in `normalize()`, no new save version). Next: v1.97 👯 Together + 🏆.
  - The owner tested v1.96 ("that worked"; the sorting counter showing "7 / 6" was fixed on #101) and agreed the rest (answers in `PLAN.md`):
    v1.97 👯 + 🏆 + 🎁 first, then v1.98 the 24 recipe variants, then v1.99 section 6 polish with the 🧤 Oven Mitts.
  - ✅ v1.97 👯 Cooking together + 🏆 prizes + 🎁 dish gifts: PR #102 on branch `feature/kitchen-together`, stacked on `feature/kitchen-fridge`. New files
    `90-kitchen-together.js` (`KC.duo` while the book is open; `KC.run.duo` per recipe; `kcDuoFinish` pays through `tgPay` only) and
    `91-kitchen-prizes.js` (`KC_PRIZES`, `kcPrizeCheck` called by `kcBook` and `kcFinish`). Save: `kitchen.prizes`, `duo.kitchen`,
    `stats.dishGifts` (defaults in `normalize()`, no new save version). Next: v1.98 recipe variants.
  - The owner tested v1.97 ("testing looks good") and agreed the v1.98 plan: the 24 variants as listed in `PLAN.md`, 🧸 Little rooms
    unlock at 1 / 2 / 3 stars (others 3 / 6 / 9), a picker after the card, and 🧊 Chef's Choice may roll one.
  - ✅ v1.98 🫐 recipe variants: PR #103 on branch `feature/kitchen-variants`, stacked on `feature/kitchen-together`. New files `92-kitchen-variants.js`
    and `93-kitchen-variants-art.js`. `kcStart(rid, lvl, order, twist, v)`; `KC.run.v`/`vw`; `kcWant` merges the variant's wants first.
    Save: a dish's `v`, `kitchen.vars` (defaults in `normalize()`, no new save version). Section 5 is done. Next: v1.99 section 6 polish
    (narration, sounds, Reduce Motion from the iPad's setting, a check of every station, playtest fixes) + the 🧤 Oven Mitts.
  - ✅ v1.99 🧤 Oven Mitts + section 6 polish: PR #104 on branch `feature/kitchen-polish`, stacked on `feature/kitchen-variants`.
    New file `94-kitchen-polish.js`: the `ovenMitts` arms item (🧁 Cafe through `THEME_OF`, 15 coins), `kcMittsHtml` (the end box, called by `kcFinish`),
    `kcVarIntro` (called by `ctx.say`). The station check (48 px buttons with names, on screen, 14 px text, every hint 20 words with no emoji,
    on 1180 px and 390 px) found nothing and is now a smoke-test section; the last Kitchen animations follow `prefers-reduced-motion`.
    No save change. **Phase 17 (the Kitchen) is done.** PRs #96–#104 are merged (2026-11-29).
- Earlier phases (16 and before): `docs/HISTORY.md`.

## Git
- Remote: `https://github.com/aldomar/HangoutRoom`.
- Every PR so far is listed in `docs/HISTORY.md` ("Git: every PR").
- Android Studio should open only the `android/` folder. Its generated files (`android/.gradle/`, `android/.idea/`,
  `android/app/build/`, `android/local.properties`, and since v1.30 `android/app/release/`, where Generate Signed APK
  puts the APK) are ignored.

## Owner's working preferences
- Personal gift for family; practice project. Never for sale or public sharing.
- $0 beyond the Claude subscription. Use free tiers and free tools only.
- Original characters/music *inspired by* her interests (no real idols, anime or game characters).
- Same working style as the owner's other projects: feature branches + PRs, the owner merges,
  plan before big changes, ask before heavy builds, docs written in plain language.
- Tools: VS Code for the repo, Android Studio for building `android/`. Windows PC. The children's devices are iPads (and one
  iPhone), found 2026-11-21: they use the Home Screen web app from GitHub Pages (`docs/IOS.md`). The APK still works on Android.

## Third-party assets
- None. All art, sounds and music are generated by code (`web/js/`), except the two photos of the family's dogs (the owner's own, v1.100).

## Open questions for the owner
- Her device model and screen size (to tune layouts).
- ~~Should backups include drawings?~~ Yes, with a switch (decided 2026-11-15).
