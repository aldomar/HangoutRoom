# Coins and prices

Every way to earn coins, the daily allowances and the price rules. Moved out of `CLAUDE.md` on 2026-12-03 (text unchanged).
A new way to earn or spend coins gets a line here.

- **Fidget allowance (since v1.36):** pop-it, squishy, spinner, slime and clicker coins go through `fidEarn()` (section 10) and
  share `FID_DAILY` = 30 coins a day (`p.fidPay`, like the Art Desk's `artPay`). After that the fidgets still work and count
  for stickers, with one gentle note, and it refills quietly the next day. A new fidget must pay through `fidEarn()`, not `earn()`.
  The marble maze (a puzzle) and the games are not part of it.
- Coins: 1 per 10 pops, +5 per pop-it flip, 1 per 5 squishes, 1 per 25 spinner turns (fidget coins: 30 a day in all, since v1.36), +10 daily gift, 25 to start,
  +5 per new drawing (3+ strokes, first 5 a day), +10 per bonus photocard (each milestone once). Making a photocard is free.
  Soccer: +1 / +2 / +3 per goal (Easy / Medium / Hard), +1 more per goal with 2+ soccer clothes on, +5 for 5/5.
  Be the Keeper (v1.24): the same per save (+1 / +2 / +3, +1 with the kit), +5 for 5/5 saves.
  Brain Games (v1.25): +2 per puzzle the first time it is solved, +5 when every puzzle of a level is solved.
  Stage: 2 / 3 / 4 coins per star (Easy / Medium / Hard), 1–3 stars per song; no stars (and no coins) without a hit.
  Code Lab: +3 per puzzle the first time it is solved, +5 when every puzzle of a level is solved (Challenge: +5 and +10).
  Fidgets (v1.16): 1 per 5 slime stretches, 1 per 25 clicker clicks, Marble Maze +3 per new maze, +1 per replay, +5 once for all.
  Sticker Book (v1.18): +2 per sticker, once each. Pet (v1.19): earns nothing; a treat costs 2. Music Maker (v1.38): +3 per saved new loop, 3 a day.
  Two-player (v1.42): +3 per finished game to each player's room (not a Guest), 15 a day (`TG_DAILY`).
  Free Play (v1.43): +1 per made-up puzzle, 10 a day (`FREE_DAILY`); since v1.57 the Brain Games in `FP_THINK` (all but Memory Match,
  + word) pay +2 (`FREE_THINK`, `fpThinkPay`) with no cap and leave `p.free.n` alone (since v1.69 only at the room's band level or above, `bandThink`); 📅 Puzzle of the Day +5 once a day (no streak).
  🧸 Play (v1.46): +1 per finished picture or Peekaboo friend found, 10 a day (`LITTLE_DAILY`); the Sound Mat pays nothing;
  🖼️ Hang it up goes through the drawing rules (+5, first 5 a day).
  Dance Maker (v1.47): +3 per saved new dance, 3 a day (`DN_DAILY`). Garden (v1.48): +3 per plant picked (each plant takes 3 days).
  I Spy (v1.49): +2 per round of 5 finds, 10 a day (`SPY_DAILY`). Runway (v1.51): +3 per show, 15 a day (`RW_DAILY`).
  Stage Jam (v1.52): +2 per jam of 20+ notes, 3 jams a day (`JAM_DAILY`). Trick Shots (v1.53): +3 per trick the first time, +1 a replay, 10 a day (`TR_DAILY`). Pet play (v1.54): hearts only (+2 a find, +1 a fetch), no coins. Pet walks (v1.55): hearts only (+1 a find, +3 a walk), no coins.
  Ball Field Batting (v1.60): +1 / +2 / +3 per hit (Easy / Medium / Hard), +2 more for a home run, +1 more with 2+ baseball kit pieces on, +5 for 6/6.
  Ball Field Catch (v1.61): +1 / +2 / +3 per catch, +1 more with the kit, +5 for 5/5.
  **Daily allowances (v1.67):** Soccer Kick, Be the Keeper, Batting, Catch and the Stage pay per play through `gameEarn(key, …)`/`gameTake`
  (section 8), 20 coins a day each; Marble Maze replays 10. Outside the allowance (plain `earn()`): the first perfect on a level
  (the one that wins its trophy, glove, bat or pennant; a repeat perfect comes out of the allowance), Stage coins for new stars
  (above her best on that song and level), a new maze, and every other first. When one is full, one note a day names a place that
  still pays (`payTips`, also used by `needMore`). A new game that pays per play gets a `GAME_PAY` entry.
  Home Run Derby (v1.62): +3 per challenge the first time, +1 a replay, 10 a day (`HR_DAILY`).
  🧊 Chef's Choice (v1.96) pays like any recipe (the twist changes nothing); 🎨 Messy Kitchen pays nothing.
  👯 Cooking together (v1.97) pays through `tgPay` (+3 each room, 15 a day); 🏆 prizes and 🎁 dish gifts pay nothing.
  🛎️ Kitchen orders (v1.95): +3 per order served, 15 a day (`KC_ORDER_DAILY`), on top of the recipe's own coins; 📅 Daily Special +5 once a day (no streak).
  🍳 Kitchen (v1.91): +2 / +3 / +4 per new star (Easy / Medium / Hard, above the best on that recipe and level), outside any cap;
  a replay with no new star +2 from `GAME_PAY.kitchen` (20 a day). The 🫧 sink pays nothing.
  Visitors (v1.41): +5 per wish that comes true (one new friend a day), and a plush after a friend's 3 wishes.
  Item prices are 0–40, except ⭐ big dreams (`dream:1`, 60–100, since v1.29). Keep earning steady and fair.
  🧸 Little rooms (since v1.89, by `bandOf(p)==='little'`, not the lock): everything costs half, rounded up (`costOf(p, price)`, section 8),
  and the daily gift is +20 (`dailyGift(p)`). **A new shop must buy through `tryBuy`/`buyConsumable` and show prices through
  `priceTag` or `costOf`**, never a raw `item.price`.
