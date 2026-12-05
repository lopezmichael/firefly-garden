# Playtest fixes: navigation, hints, haptics, desktop, garden numbers

Michael (2026-11-28) asked for a simulated playtest of the friends build: how players feel about
taps, hints, getting home and seeing their gardens. Claude played the e2e build in headless
Chromium at 390×844 (touch), 1440×900 and 1024×768 and wrote up what a newcomer would hit. Michael
then asked to fix all of it, navigation first, and to add a garden number everywhere so players
can see how far they've come.

Each section is a slice; tick items as they land. "Evidence" means a test that fails without the
change, plus a screenshot where the change is visual.

## 1. Navigation (first)

Findings: the home screen is shown only at launch; the map has no way out but Continue and
ignores Escape; the browser or Android back gesture leaves the game; the map icon (two dots on a
dotted line) doesn't read as a map; solved gardens can't be replayed (map stops and journal
squares aren't buttons); the settings sheet's Done sits below the fold on a phone.

- [x] The map gets a Home button (top left) that opens the home screen; the home screen's button
      carries on from wherever the player is (a board left waiting behind the map included).
- [x] Escape on the map does what Continue does (never while the chapter card or a sheet is open).
- [x] Back gesture: one history entry guards the game. Back closes the open sheet or journal, takes
      a garden to the map, the map to home; on home, back leaves as before.
- [x] The map icon becomes a folded paper map.
- [x] A chapter stop on the map that has been opened is a button: it opens the journal on that
      chapter.
- [x] A grown garden in the journal is a button: it replays that garden (reason `replay`). A replay
      earns no coins, never counts towards the free-hint allowance of the main path's history, and
      never triggers a breather or a chapter card. A board in progress is parked first, so a replay
      never costs the player their place.
- [x] The settings sheet's Done stays on screen (sticky at the sheet's foot).

## 2. Garden numbers and lifetime progress

- [x] Every garden screen is headed with its running number ("Garden 23"; it used to repeat "The
      Rose Bed" on all 50). The row beside the difficulty gives "Chapter 3 · 3 of 10" where it has
      room and "3 of 10" on phones under 400 px; screen readers hear both. No total on the garden
      screen; the map keeps "N of 50".
- [x] The complete card ("Garden 23 is glowing!", "Chapter 3, garden 3 of 10."), the home button
      ("Back to garden 23", "Light garden 23") and the map's Continue ("Garden 23 · Chapter 3") use it.
- [x] The journal shows a lifetime line under its title, over every chapter: gardens grown, time in
      the garden (left out once old plays are trimmed), seals stamped. A line, not a page: it is seen
      every time the journal opens.

## 3. Hints

- [x] A hint that lifts a wrong firefly reads as help: "That one flew home" (was "That firefly
      can't stay"). Undo going grey afterwards is right (undo must never bring a wrong firefly back,
      rules.md); only the wording was harsh. Moves made after a hint undo as before.
- [x] Pressing Hint again on the same position says so: "Same hint, a closer look", with a more
      concrete line per technique (`POINT_AGAIN`), a soft buzz, still free. It does not ring the
      firefly's own tile: hints never place a firefly or give its tile away (rules.md, a deliberate
      design rule). Revealing the tile on a second press would need Michael's call.
- [x] Hint copy says diagonals count ("…on every open tile around it, diagonals too"); the closer
      look says "Count its open tiles, diagonals too".
- [x] The first garden's opening line says the eight-tile rule: "A bush counts all 8 tiles around it."
- [x] The X tip shows by the fourth firefly placed in an opening garden, as well as after a hint first
      crosses tiles, and names right-click (which already marked an X; the playtest missed it).
- [x] The Hint button reads "3 free" while free hints remain (it read "· 3").

## 4. Haptics

- [x] The web platform implements `haptic` with `navigator.vibrate` where it exists (Android;
      `platform/haptics.ts`); iOS web has none, Capacitor's Haptics comes with the iOS app.
- [x] A clash gets its own buzz (a double knock); a hint a soft one; place and X a tick; solve a
      flourish. A new pattern replaces the running one, so a clash or a solve wins over the tick.
- [x] A Vibration setting (on by default, older saves too), saved with the others and carried by the
      garden code. Its row only shows where the device can buzz; turning it on buzzes once.

## 5. Desktop and tablet

- [x] On a desktop or big tablet on its side (at least 1000 × 600), the message card and the
      buttons stay together under the side panel, right beside the board; the board's column is
      capped at the screen height and the pair is centred. A phone on its side keeps its three
      columns.
- [x] Path tiles show a soft ring under a resting mouse (never for touch, never once solved).
- [ ] **Not started:** a wide version of the home painting (it shows as a phone-width column between
      colour bands on a desktop). It is new art: a wider composition painted in `art/home/` and
      re-baked by `npm run art:home`, with `homeFit` taught to use it. It wants Michael's eye on
      the composition first. The map and journal stay as centred columns until then.

## Notes

- Poki runs the game in an iframe: the back-gesture guard adds one entry to the joint session
  history, which is what a player pressing back there expects too.
- Replays are logged (`level_end` with reason `replay`) so the play log shows them, and are kept
  out of the play history that drives breathers and journal totals.
