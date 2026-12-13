# Changelog

All notable changes to this project. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed
- **The Orchard is the walled orchard** ([plan](docs/plans/2026-12-13-walled-orchard.md)), as Michael picked from the island-shape mocks (`art/worlds/picks.ts`). It is now a flat 11 x 11 square walled by its own trees: rows of apples, pears and plums run down every other line to the edges, three windmills stand in the corners opposite the swing tree, the well sits where the two paths cross in the middle, and the swing tree has a low terrace in the left corner.
  - The Rose Bed's bridge lands at a gate on the front-left side. The bridge to the Glade leaves from the far landing, at the end of the cross path on the back-left side. The Glade and the "???" islet sit four tiles further back to keep their bridges the same length.
  - Every spot, look, chapter and price is the same, so saves and the economy are untouched. The windmill spot now builds all three windmills ("The windmills"), and the first bed is the "Back patch".
  - The home sizes each island's frame to the island (`islandFrame`, `islandContent`), so an island bigger than the Rose Bed fits on screen whole. The Rose Bed keeps its frame exactly.
  - The map's whole-chain view now fits each island by its own size and place. Before, from any island but the Rose Bed, it measured from the Rose Bed's origin and could push the chain off one side; a browser test now opens the map from the Orchard.
  - A tap on the home picks the island drawn under it, by its tiles and the pieces on them (`chainIslandAt`), not the nearest island's middle. Before, a tap on the Orchard's swing tree could fly the camera to the Glade. A tap on an island's walls or rock counts as that island too, the front island winning where two meet. A tap off every island (a bridge's middle) still goes to the nearest island within reach (`chainTapTarget`).
  - A plant-sheet card shows the pieces within three tiles of its spot. A look spread over the whole island (a row of trees, the three windmills) is shown by the pieces round its spot, big enough to see. Every Rose Bed card is unchanged.
  - Each island says where Pip hovers, by its hero (`Island.pip`): by the lantern by the Rose Bed's cottage door (where the B11 Pip hovers), and beside the swing tree on the Orchard. Before, Pip hung at a fixed frame point tuned for the Rose Bed.
- **The home card says only what is new** ([plan](docs/plans/2026-12-12-ui-critique.md), slice B):
  - **No greetings** (B2): "Hello, I'm Pip!", "Welcome back!" and "You did it!" are gone, as Pip will speak no words. The card shows the island's name, its glow count and Chapters, plus one news line only when there is news: "A new island!", "Chapter 3 is glowing" or "Every garden glows". A tapped stone shows its chapter in the card's name and count for a moment.
  - **At rest** (B4): once every garden glows, today's garden is the main button. Once it is solved, the button reads "A new garden tomorrow", disabled, and focus goes to Settings.
  - **The chapter list takes the card's place** on phones (B9), with its own head (the island's name and Close), instead of stacking under it. Escape, Close or Chapters bring the card back.
  - **Cards hide the home card** (B10): while the chapter, island or ending card is up, the home card behind it is hidden rather than greyed under it.
  - **The card follows the camera** (B1): the first look around (a drag, the arrows, the map, a sheet) drops the news line for the visit. Looking at another island, the card itself becomes a small pill with that island's name and where it stands, in place of the separate banner; Home brings the card back. An island behind reads "Every garden glows" instead of "Reached".
  - **The welcome gift waits** (B5): "+10 from the fireflies" stays until the first tap or key, or 8 s, instead of fading after 4 s, and the coins count up through it. Under reduced motion the balance is new at once and the gift stays until the first tap or key.
  - **The island dots say what they are** (B6): the island in view is named under its dot, always. A long press on any dot names it and jumps nowhere.
  - **Chapter lanterns** (B7): the chapter stones are now pale stone lanterns under plum roofs, standing on the island like its other pieces and hidden behind what stands in front of them. Each lantern's window shows its chapter's number across the whole game (the Orchard's are 6 to 10), in the display serif: gold once the chapter glows, warm for the chapter in play, plum ahead. The gold landing ring now sits round the lantern's foot.
  - **Pip as designed, with emotes** (B11): Pip on the island is the painted Pip of 28 Nov drawn flat (ink head, big eyes, rose-petal wings, a wildflower garland, a paper-lantern belly with a red tassel). Pip answers in faces and symbols, never words: a wave coming home, a heart in a paper bubble when a chapter glows, "!" in wonder the first time the home opens on a new island, a firefly while today's garden waits, and a doze (a moon) while the welcome gift shows, waking with a wave when it is put away. Each shows for about 3 s; under reduced motion it lands whole and still, and the one frame that ends it is the only frame drawn. Nothing about it is needed to play.
  - **Counts and emotes wait for the island to show:** the first drawing of the island can hold a phone for a second or more. The welcome gift's count-up and its 8 s wait now pause through such a stall (one frame clock, `frameClock`), and Pip's emote starts its clock once it is on screen, so neither runs out unseen behind it.
  - **One spot glows** (B3): the island shows only the spot to plant next (the cheapest the coins cover, mending the island before growing it). The sprout by the coins is now the Plant button: it shows every open spot, the affordable ones glowing, and a tap elsewhere puts them away. It shows whenever a spot is open, affordable or not. No spot shows while the camera flies to a new island.
- **Bugs and words from the UI critique** ([plan](docs/plans/2026-12-12-ui-critique.md), slice A):
  - **Settings:** the sheet's body scrolls on its own above a fixed footer that holds Done, so no line shows under or past the button (a browser test checks at 390 × 844 and 320 × 568). The plant and hint sheets use the same layout, from the shared sheet. Reduce motion's first choice reads "System", not "Device". Before a garden glows, the garden code shows "Your code appears once a garden glows." instead of a dead button.
  - **The play log is tester tooling:** it shows in the new friends build (`npm run build:friends -w @firefly/game`, to `apps/game/dist-friends`), the dev server and the e2e build, and the release build leaves it out of Settings.
  - **Players' words:** the island banner and dots say "Finish the Rose Bed to cross" for the next island and "More to come" for the ??? island (not "Planned" and "Not yet designed"). The ending says "so far" instead of "this build". The plant sheet explains its band under the spot's name ("Restore: mends the island", "Grow: makes it yours", "Wonder: something to save for").
  - **A new island:** after the world flight, until one of its gardens glows, the home says "A new island!" and "The Orchard's gardens are waiting." instead of "Welcome back!".
  - **Today's garden** is titled "Today's garden", its area beside the difficulty where the row has room, and its complete card says "Today's garden is glowing!" once, with the time under it.
  - **Labels that wrapped:** the chapter's last garden offers "Finish chapter", and the Hint button's count moved into a paper badge on its top edge, so the label is one word on every phone. Screen readers still hear the count ("Hint, 2 free left").
  - **Plant-sheet pictures fit their card:** the box a look is drawn in now takes in the walls under its tiles, stairs to their top step, and the true height of the sunflowers and landings. A new test measures every shape drawn for every look on both islands against the box. Before, 87 looks were cut off at the bottom. The three path looks on each island are still one drawing (`pathLook` gives them the same tiles), which the plan now lists as art to do.

### Added
- **Islands can overhang.** A tile can now be a slab with open air under it (`Tile.under`): a ledge, a shelf fungus or an arch over a chasm.
  - It stands on no plinth, the walls beside it run down past it, and it casts a shadow on the wall it juts from.
  - Placement rule 13 (garden-worlds.md) checks that each overhang is held up, at least 6 px thick, above the ground, and has no stairs on it. A door can't open into the air under one.
  - No built island uses it yet. The mocks in `art/worlds/picks.ts` do: the Crystal Grotto's arch and the Great Stump's shelf fungus ledges.
  - Michael's picks from the island-shape mocks are recorded in garden-worlds.md: the Rose Bed stays as built, the Orchard takes the walled-garden shape with many more trees, and seven new world ideas are kept for later (the archipelago is dropped).
- **A browser test plays the mushroom** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A6): at 320 px, chapter 11's first garden opens on "New: mushrooms" in the card's usual height, glows on each mushroom and its four side tiles and on no diagonal, takes no move for a tap on a mushroom, solves by taps and drops its glow once it glows. On chapter 11's other gardens nothing glows until a hint names a mushroom, and then its glow comes on, the card still the same height. The test reads what the board draws (`level().glowing`), and fails if the teaching garden loses its glow.
- **The bridge to the Mushroom Glade** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A5): the Glade joins the chain of islands, up and to the left of the Orchard, and the "???" islet moves one place on.
  - Until it is reached it shows blurred, labelled "The Mushroom Glade · Planned", in its own palette (teal, from garden-worlds.md section 6).
  - Chapter 10's card says the bridge to the Mushroom Glade is waiting, and **Build the bridge** sends the Orchard's fireflies across, from the Orchard's far landing to the foot of the Glade's path. The home then opens on the Glade, its five chapter stones climbing the path, and Continue goes on to chapter 11. A save that finished the Orchard, but not yet chapter 11, without the flight plays it once as the home opens, and under reduced motion it cuts straight there, as for the Orchard.
  - The island is a stand-in until its design (slice B): a 7 x 7 grid with a terrace at the back, stone stairs, lamps and cone trees, and a round tree holding the hero's place. It has nothing to plant yet (slice C).
  - The home caption "Chapter N is glowing. Come and see!" on the Orchard after a Glade chapter is gone: Glade chapters now light the Glade's own stones.
- **The Mushroom Glade plays: chapters 11 to 15** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A4). The build plays 155 gardens instead of 100, and chapter 15 now ends it on the ending card. The Glade's gardens mix bushes and mushrooms, and its first garden teaches the mushroom ("A mushroom counts only its four side tiles, never the diagonals."). Each chapter has its own line on the card.
  - The Glade's island comes with the world flight (slice A5, above).
  - The journal presses a mushroom as a small rust cap on a stem, no longer as a bush.
  - The journal's chapter tabs scroll sideways inside the book, with the page's own tab centred. Before, they hung off the book's left edge once there were more than fit (already at 10 chapters on a phone), and the first chapters' tabs couldn't be reached.
  - A garden code for a save with every garden grown stays well under the code's size cap (a test holds it).
  - On a garden with mushrooms, the dark-tile lines name both pieces ("Each bush and mushroom is done when all its dots are gold.").
  - Every gate holds over 155 gardens. On the Glade's own gardens, the simulated players' hints match the game's kind of hint 98.6% of the time (the gate is 95%), and no Glade garden needs a hint in more than 8% of plays (the limit is 40%).
- **Hints and the status card speak mushroom** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A3): a hint about a mushroom says "mushroom" and "side tiles" where a bush's says "bush" and "diagonals too" ("This mushroom needs a firefly on each open side tile, not diagonals."), and a hint about a bush and a mushroom together names both. Its heading ("Look at this mushroom", "Look at this pair"), its closer look, a firefly lifted for crowding a mushroom, and the hint when the grader is stuck all follow. On a garden with mushrooms the board lines say a mushroom blocks light too and wants its number, a mushroom with too many says only its side tiles count, and the count hint counts mushrooms. Screen readers hear that a mushroom wants its number "on its side tiles". Every new line fits the status card at 320 and 360 px (the browser test shows each one), and a core test walks every Glade garden checking each hint names the piece it rings.
- **The mushroom's counting glow** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A2): spores drift off a mushroom's cap across each of its four side tiles, a faint lilac mist with loose specks, and never onto a diagonal: the mushroom's whole lesson. It shows on every mushroom of the garden that teaches them (c11's first) until the garden glows, and on any mushroom a hint's reason names. It sits above the tiles and under the fireflies, X marks and numbers, drifts in over 0.7 s, and simply appears under reduced motion. The look is Michael's pick from the mock rounds (`art/glade/board-mushroom/`). The hint words still say "bush" (slice A3).
- **The board in each world's colours** ([plan](docs/plans/2026-12-12-board-colours.md)): the board keeps its shapes and its ink and wash, and takes the island home's colours. On the Rose Bed: plum ink instead of near-black, violet dusk cards, warm stone edges on the lit tiles, sea-green moss and the island's pinks. The Orchard's gardens are in plum wine with olive leaves and fruit-coloured blooms, and the Mushroom Glade's in teal with lilac blooms. The scene behind the board follows. The firefly's gold, the glow and the warn colour are the same everywhere. Each world's tints are one block in theme.css, and the contrast ratchet holds the board's numbers and dots in every world. Chosen by Michael from two mock rounds (`art/board-look/`).
- **Mushrooms on the board** ([plan](docs/plans/2026-12-12-mushroom-glade.md), slice A1): a mushroom cell is drawn as the cluster Michael picked (a broad spotted rust cap with small caps around it, on moss, seen from the tiles' angle) instead of as a bush. Its number sits on the great cap and its dots on the moss. When it has too many fireflies the caps shrivel grey in place; when the garden glows, spores puff where a bush opens roses. New colour tokens `--ff-mushroom-*` and `--ff-spore*`, with contrast ratchets for the number on the cap and on the shrivelled cap. The Glade's chapters don't play yet (slice A4).
- **Planting the Orchard** ([plan](docs/plans/2026-12-11-orchard.md), slice C): the Orchard's island is built from the mock Michael approved. It has an L-shaped terrace under a big old fruit tree with a swing, and 23 spots to plant with coins: three rows of apples, pears and plums, three beds, a well, beehives, an apple cart, a grape arbor, a scarecrow, a picnic, a picket fence, lit windows in the burrow walls, the path, its lamps and stairs, the far landing, and three wonders (a windmill, a cider press and harvest bunting).
  - Its spots open by the Orchard's own chapters, as the Rose Bed's do by its chapters. The catalog costs 1,450 coins, priced with the economy model's method D, counting the coins players carry over from the Rose Bed: about half of players finish the Orchard by its last garden, and nearly all finish the Rose Bed by then. The economy test now holds both islands to its targets.
  - Fruit trees vary: each grows one of three crowns (round, oval or a cloud of three lobes) and hangs its fruit one of three ways, so a row isn't one tree copied (from Michael's note). Plums and grapes use a new colour token, `--ff-isle-plum`.
  - Once every Orchard garden glows, a hedgehog moves in by the burrow door near the hives. It shows on the Orchard home and when the Orchard is seen from another island.
  - **The save keeps planting per island:** `planted` is now `{ islandId: { spot: look } }`, each island's read against its own spots and catalog. A save from before this kept only the Rose Bed's, flat, and it moves across as the Rose Bed's. Garden codes carry both islands. The `build` event names the island planted.
  - Four small moves from the mock, made because the placement rules caught pieces hidden behind others: the well and the scarecrow swap places (the well stood hidden behind a pear), the hives and the old pear swap, the row trees are a tenth smaller (so the terrace beds behind them show), and the stairs bring the path tiles above them (the path stays one piece).
- **Island to island on the home** ([plan](docs/plans/2026-12-11-orchard.md), slice A4): a paper row under the island has arrows back down and on up the chain, a dot for each island (the island in play's dot has a gold ring, so the way home is always marked; the mystery islet's is "?"), and a map button that zooms out to the whole chain. Tapping an island flies there, zoomed out or not. Pinch and ctrl-scroll zoom out about the fingers or the cursor (down to the whole chain, never past the fitted island), and a plain scroll pans. Zoomed out, the chapter stones and planting spots hide until you fly back in. Under reduced motion each glide cuts to where it goes. While a zoom moves the home scales its baked art and redraws it once at the new size when the zoom settles; the planned island's blur is never baked again for a zoom (a browser test counts it).
- **The Orchard plays: chapters 6 to 10, shaped gardens** ([plan](docs/plans/2026-12-11-orchard.md), slice A3). The build plays 100 gardens instead of 50. The Orchard's gardens are L-shapes in five sizes, turned and mirrored; light stops where a garden ends, as at an edge, and its first garden teaches that. Each chapter has its own line on the card, and chapter 10 now ends the build on the ending card.
  - **The world flight is connected:** chapter 5's card says the bridge to the Orchard is waiting, and its button, **Build the bridge**, sends the Rose Bed's fireflies across to build it. The home then opens on the Orchard, where Continue goes on to chapter 6. A save that finished the Rose Bed before this plays the flight once as the home opens. Under reduced motion it cuts straight to the Orchard. The flight is saved as seen under a new key, `worldsSeen` (checked against the islands and the save's own finished chapters, and carried in garden codes).
  - **The hint model matches the game's hints again:** the simulated players' hints now cross out the tiles the real hint rules out before a firefly that the grader's trace never decides as a step (mostly a bush's room), so the simulation no longer says a hint points where the game's crosses and leaves the player stuck. Crossing versus pointing now matches 99% of positions over 100 gardens (94.5% before; the gate is 95%). The building-economy test puts each garden on its own area's island.
- **Getting around** (from a simulated playtest, [plan](docs/plans/2026-11-28-playtest-fixes.md), section 1):
  - The browser's or Android's back gesture steps back inside the game: it closes an open sheet, the plant sheet or the journal (on the island home too) and takes a garden to the island home. Only on the island home, with nothing open over it, does back leave the game (before, any back left it). Inside a portal's frame the game only ever steps back off its own history entry. (Merged with the island home: the old map's Home button and Escape-to-continue went with the map.)
  - **Replay a grown garden:** a pressed garden in the journal (opened from the island home) plays again. A replay earns no coins, finishes no chapter and stays out of the play history (breathers and journal totals never see it); it is logged with the new reason `replay`. Your place on the main path is kept: a board waiting behind the island, fireflies and all, is parked first, and a replay never waits behind the island itself. A save that claims a replay of a garden not yet grown is refused.
  - The settings sheet's Done stays on screen while the sheet scrolls (it sat below the fold on a phone).
- **Hints and teaching** (section 3): asking for the same hint again now says so ("Same hint, a closer look") with a more concrete line, instead of seeming to do nothing. A firefly a hint lifts "flew home" rather than being told it "can't stay". Hint wording says diagonals count, the first garden says "A bush counts all 8 tiles around it", the X tip comes by the fourth firefly in the opening gardens (and names right-click), and the Hint button reads "3 free".
- **Vibration** (section 4): on Android browsers the game now buzzes: a tick when a firefly lands or an X is marked, a double knock when two fireflies see each other, a soft buzz for a hint and a little flourish when a garden glows. Settings has a Vibration switch (on by default), shown only where the device can vibrate. iPhones get it with the iOS app (Safari has no vibration). Before this the game asked for buzzes that no platform delivered.
- **Desktop** (section 5): on a desktop the message card and Hint/Undo/Reset now sit together right beside the board (they were at opposite edges of the screen), and path tiles show a soft ring under the mouse.
- **Garden numbers** (section 2): every garden is headed with its running number ("Garden 23") instead of the bed's name, so players see how far they've come. The row beside the difficulty gives its place in the chapter ("Chapter 3 · 3 of 10", or "3 of 10" on narrow phones). The complete card says "Garden 23 is glowing!" and the island's button "Back to garden 23". The journal opens with a lifetime line: gardens grown, time in the garden and seals stamped.
- **Hold a tile to mark your own X** (revised after playing the X marks): a tap now only places or lifts a firefly and never leaves an X. Holding a tile marks it with an X (or clears one), dragging on marks every tile you pass, right-click and the X key do the same, and a tap on your own X clears it. A one-time tip teaches the hold after the first hint that crosses tiles.
- **Three free hints per garden, one tap each:** no sheet and no price. Once a garden's free hints (and any saved ones) are used, the Hint button offers an optional video for 3 more. The button shows what's left ("Hint · 3").
- **The X mark:** one hand-drawn coral X in two soft brush strokes, the same for hints and for your own marks. It lands with a small boop and lifts away in a puff of pollen; under reduced motion it simply appears and goes. It is baked per cell size like the other board art, in new colour tokens (`--ff-mark`, `--ff-mark-deep`, `--ff-mark-light`, `--ff-pollen`), with contrast ratchets on a dark and a lit tile.
- **The whole Rose Bed is playable:** chapters 4 and 5 join the main path, so the build plays 50 gardens instead of 30. Both chapters were already in the launch pack: plain rectangular gardens up to 8×8, no twists, mixing everything chapters 1 to 3 teach. Chapter 4 has its own line on the chapter card. Chapter 5 now ends the build on the ending card, and its line shows in the journal.
  - **One list of played chapters** (`apps/game/src/build.ts`) feeds the game, its tests, the hint-economy ratchet and the difficulty report. The ratchet and the report used to stop at chapter 3 whatever the build played; they now simulate the main path that ships. All four guardrails hold over 50 gardens, and chapters 4 and 5 stay under 7% hint use for every player profile.
  - **The garden map makes room for every chapter:** its stops keep at least 92 px apart, so a label never covers the next stop. The map grows and scrolls on short screens, and opens scrolled to the chapter in play. Before this, five chapters and the teaser crowded into the space made for three at 320 × 568, and the Orchard teaser sat on top of chapter 5.
- **The island home:** every launch opens on the Rose Bed's floating island, drawn in flat colour with a soft outline, instead of going straight to a garden or the map ([spec](docs/design/garden-worlds.md), [plan](docs/plans/2026-12-11-island-home.md)).
  - Pip's mushroom cottage sits on the top terrace, with chimney smoke, cone trees and a snail. The garden used to grow by itself as chapters finished; it is now planted with coins (below), and what had grown stays.
  - **One firefly drifts over the island for every glowing garden** (up to 20 on screen). Five chapter stones stand along the path: a lit stone glows with a firefly circling it, and the chapter in play has a gold ring and a hovering firefly. Tap a stone to see its chapter's progress.
  - The title card shows the island's name, Pip's words and how many gardens glow. The big button says where it goes, as before; the book opens the journal and the gear opens settings. Pip hovers by the cottage door and waves.
  - Phones get the island between the card and the buttons; wide screens put the card and buttons in a panel beside it. Reduced motion holds the scene still, and nothing is drawn while the tab is hidden.
  - It is drawn in code (no images), baked once per size, and only the moving parts are drawn each frame, on 2D canvas rather than a second WebGL context. The build is 170 KB smaller without the old painting.
  - **The island is the garden map too.** The board's Garden button and the complete card's Garden button go to the island (an untouched board waits behind it: "Welcome back!", then Back to garden N returns to it with its clock). A chapter's end shrinks the board into its stone and settles the chapter card over the island; Start chapter N flies a firefly from stone to stone, zooms in and opens the next garden. A chapter finished since you last saw the island flies its firefly as the island opens, once. **Chapters** in the title card opens the chapter list (each chapter's count, and "a garden is waiting" where one was left); tall wide screens show it in the side panel. When every garden glows, Continue rests and Settings takes focus. The old map screen is gone.
  - **The chain of islands:** above the Rose Bed float the Orchard, soft and blurred until it is reached, and a dark "???" islet behind a dotted ghost bridge. Drag the sky (or from a stone) to look up the chain, with a glide after a fling; a banner names the island you are looking at, and arrow keys pan (Home comes back). Wide screens show the chain beside the panel.
  - **The world flight, ready for the Orchard:** when a world is finished, its fireflies rise and build the bridge to the next island plank by plank as they cross, the bridge lights, the island sharpens and the camera settles on it (under reduced motion it cuts to the end). It plays once the Orchard's gardens ship; until then the Rose Bed ends on the ending card.
- **Gardens pay by difficulty, and playing clean pays more** ([economy plan](docs/plans/2026-12-11-building-economy.md)): Easy 8, Medium 10, Hard 14, Expert 20 coins instead of a flat 10. The first time you solve a garden without a hint it earns a **leaf** (+5, shown with a leaf on the complete card), and finishing a whole chapter without a hint pays a **clean-chapter bonus** of 100 on the chapter card. Leaves are saved and travel in garden codes. The building simulation moved into core and the economy test now holds its targets: a first piece within three gardens, about half of players finishing the Rose Bed by its last garden, never on the main path alone, and no pile of idle coins.
- **The garden doubler:** every fifth garden you solve offers an optional video on the complete card ("Double it", under the coins). A finished video pays that garden's coins once more, its leaf included; a cancelled one pays nothing and leaves the offer. Next garden stays the main button, nothing on the card moves on while the video plays, and moving on is the no-thanks. Each optional video (garden doubler, chapter doubler, hint video) now logs an `offer` event with the player's choice.
- **The welcome-back gift:** the first time you open the game on a new day, Pip has 10 coins ready from the fireflies, shown beside the coins on the home screen. It isn't given on your very first day, and only once a day ([spec](docs/plans/2026-12-11-return-coins.md)).
- **Today's garden:** once chapter 1 glows, the home screen offers one garden a day, the same for everyone, just above the big button. Its first solve each day pays 25 coins. Leave it for the island and it waits (in its own slot, so the path's board waits too) until midnight, when the next day's garden takes its place. Once solved it goes until tomorrow. The gardens come from a new pack of 366 short, twist-free gardens (`levels/daily.json`, Easy to Hard, at most 2:00 each), generated with the others and held to the same ratchets. The building simulation now pays the daily only after chapter 1, as the game does.
- **Planting with coins** (island home plan, slice 4): the island's open spots show a sprout in a dashed ring, gold and pulsing when your coins cover it, and the coin chip wears a sprout that opens the cheapest. A spot opens as its chapter starts (chapter 1's from the first launch). Tapping one opens the plant sheet: the looks that fit, drawn on their own cards, one price, what you have and what's left after, **Plant for N** and **Not now**. The piece drops onto the island with a bounce and a burst of pollen (under reduced motion it is simply there). A planted spot opens the sheet again to change its look for free. The cottage pots come as herbs or sunflowers. The bridge spot is now **the bridge landing** (planks or stone, with two lanterns) where the bridge to the Orchard starts; the bridge itself is still built by the world's fireflies when the Rose Bed is finished. Planting is saved, read back against the island's spots and looks and this save's own finished chapters, and travels in garden codes. A save from before planting keeps what had already grown, so nothing disappears. Each planting logs a `build` event and a `coins` change with why `build`.

### Changed
- **The island home can show any island of the chain** (Orchard plan, slice A2): it opens on the island of the chapter in play, staying on an area just finished until its flight on to the next has played. Islands lower in the chain are drawn in front of the one shown, with the player's own planting. Chapter stones are numbered across the whole game (the Orchard's first stone is Chapter 6), and the Orchard has its five stones climbing beside its path. Planting stays on the Rose Bed for now. Nothing changes for players yet: the build still ends at chapter 5.
- **No replays** (Michael, 2026-12-11): every garden has one solution, so playing it again only replays a remembered answer. the journal's pressed gardens are pictures again, not buttons, and the replay coins are gone from the game and the building simulation. Without them, method D prices the Rose Bed at 1,450 instead of 1,515, so its chapter 5 spots cost less (the bridge 45, the far tree 80, the cliff wall 50, the border 55, the lantern string 140). An older save's day count of replays is ignored.
- **Hints cross out more, sized by the garden:** a hint now crosses everything it can prove empty from the board as it stands (up to 3 tiles on boards up to 5×5, 4 up to 7×7, 6 on larger ones) before it would point, and never uses a technique harder than the garden itself needs. The status card gives the lead reason with its ring; tapping any X gives that X's own reason. Pointing stays for when nothing can be ruled out.
- **A wrong firefly a hint lifts leaves a hint X on its tile** (it can never hold one); tapping it says why.
- **Coins no longer buy hints:** they are kept for planting the garden map. The simulated players and the difficulty report's economy sweep now compare free hints per garden (2 to 5); every guardrail holds with 3 (1.25% of hint requests refused, 97.1% clear chapter 1, breathers 3.5%, the busiest garden 26.2%).
- **Hints rule tiles out; they never place a firefly** ([plan](docs/plans/2026-11-28-hints-coins-journal.md), section 1).
  - A hint crosses out tiles that can't hold a firefly and says why: "This bush already has all its fireflies, so no more go around it." A ring goes round the bush or tiles behind the reason. Tapping a hint's X shows its reason again. (How many it crosses: see "Hints cross out more" above.)
  - A wrong firefly of yours still comes off first.
  - When the next step is a firefly with nothing left to rule out, the hint rings the bush or dark tile and says what to look for ("This dark tile can only be lit from one spot. Which?"). It never rings the firefly's own tile alone: when that is the reason, the ring takes its row and column. Asking again on the same board shows the same line for free.
  - It never gets stuck: if the grader has nothing to go on, the hint rings a bush or a run of tiles near a missing firefly.
  - Hint X marks are locked like hint fireflies were (undo and reset keep them: a hint used is never lost), and they are saved.
  - Hints read only their own X marks, never yours, since yours could be wrong.
  - The simulated players now model hints the same way (weaker help per hint, so more hints per stuck spot), held to the real hint by a test; the economy figures are under "Coins no longer buy hints" above.
- **The map no longer says "Welcome back":** the home screen welcomes returning players.
- **Difficulty labels:** every garden shows its difficulty beside its place in the chapter: one to four leaves and a word (Easy, Medium, Hard, Expert), from the garden's stored tier. The leaves warm with difficulty: moss green, gold, amber, then red, and the word takes the colour from Hard up. On narrow phones the leaves stand alone and the word stays for screen readers. The progress line reads "3 of 10" to make room (screen readers still hear "Garden 3 of 10"). The journal shows each garden's coloured leaves under its sketch.

### Fixed
- **The play screen's "Garden 3 of 10" line was drawn in dark ink on the night sky:** the chapter card's stat labels shared its class name, and their rule won. The card's labels have their own class now.
- **The garden journal:** a book button on the map's header opens a paper journal with a page per chapter.
  - Each page has the chapter's name and line, its red seal once every garden glows (a dashed space until then), its totals, and a pressed sketch of each garden grown: its layout with the fireflies that lit it.
  - Gardens not grown yet are dashed frames. Ribbon tabs and arrows turn the pages; chapters still dark can't be opened.
  - It opens on the chapter you're playing. It is a modal: Escape closes it and focus returns to the book. Reduced motion swaps pages without the slide.
- **The garden code:** Settings → Garden code moves a garden to another device or browser by copy and paste, with no account and no server.
  - **Copy my garden code** puts one line (`FG1.…`, a few hundred characters) on the clipboard. Where the clipboard is refused, as in some portal frames, the code is shown so it can be copied by hand.
  - **Enter a garden code** reads a pasted code and says what it holds against what this device has (and warns if it has fewer gardens). Nothing changes until **Replace my garden**. This device's garden is kept in the backup slot, and the game reloads into the new one only once storage has really taken it.
  - **The code is untrusted input, like a save.** It is length-capped and carries a checksum, so a cut-off or mistyped code is caught. It is inflated with a size cap, so a small code can't expand into a huge one. What comes out is validated field by field by the save parser.
  - **What stays with the device:** the analytics install id and sitting count (two devices never share an id), and the sound and motion settings.
- **The chapter bonus doubler** (rewards plan):
  - The chapter card offers an optional "Watch a video to double it" under the +30 chip. Start chapter stays the main button.
  - Only a finished ad pays, and it pays the bonus once more (a `coins` event, `why: 'doubler'`). A cancelled ad pays nothing and leaves the offer up.
  - The hint sheet and the doubler now share one rewarded-ad path: sound muted while the ad plays, an `ad` event logged, and an adapter that rejects counts as not finished.
- **Seals on the map:** each finished chapter's stop carries its red ink seal, the chapter card's stamp, as a keepsake.
- Small delights before the playtest (rewards plan):
  - **The moon travels:** through each chapter, garden by garden, it moves along the sky toward the end of the area title and warms toward gold.
  - **Tap the moon:** a firefly crosses the sky.
  - **Tap a bush:** it rustles, its roses bob and its dots pulse once. It's not a move and reveals nothing.
  - **Coins fly to the pill:** after a solve, coins hop from the card's +10 chip into the pill, which counts up.
  - **Reduced motion** keeps the moon's place and the final count, and drops the movement.
- The conflict beam ("crossed gazes"), from Michael's 2026-11-12 feedback. When two fireflies see each other (once the second has landed), two streaks shoot out of their glowing tails, each with a small glow where the gaze leaves, and meet in the middle; sparks then stream from each toward the meeting point, the line quivers like a plucked string, and a small star flickers where the gazes clash. When the conflict clears, the beam pulls back into the fireflies. The broken rule is visible, not just a tint on each firefly. Reduced motion shows the line and the star, still.
- A smoke test plays a garden (with an undo), moves on and quits the next to the map, then checks every logged event passes the schema and matches the play.

### Fixed
- **A tampered save or event log could stop the game from opening.** A value like `{"toString":1}` made the parsers throw, and the bad data stayed in storage, so every reload failed. Untrusted values are no longer stringified, and the fuzz tests now cover it.
- **Loading treats a failing storage adapter as empty** instead of failing to start.
- **An unreadable save is backed up** before a fresh start (before, only a save from another version was).
- The game's sounds, picked on a sound audition page (three synthesized takes per moment).
  - **Ten voices, still no audio files:** glass note, soft breath, wind chime, two bells, wood taps, hollow knock, four notes and a glow, tiny tick, warm bloom, sparkle trail.
  - **A small generated reverb** gives them a garden-at-night room.
  - **New cues:** each firefly reaching the progress track ticks, the chapter card blooms, and Start chapter plays the sparkle trail. Before, these moments borrowed the solve and hint sounds.
  - **New test:** the smoke test renders every voice offline and fails on silence or clipping.
- The smaller moments (flow plan C):
  - **First garden:** it now teaches the goal before the first move: "Light up every dark path".
  - **New-technique and twist intros (moment 6):** a chapter's first garden says what it brings ("New: bushes that share"). The wording lives in `scripts/launch-plan.ts` and travels in the manifest; the catalog validates it against the status card's length budget.
  - **The map:** a returning player is welcomed back with where they left off, and a chapter with a parked garden says one is waiting.
  - **The ending card:** the build's last chapter ends on it, with thanks and build-wide figures.
  - **Settings:** the reduced-motion line no longer names the old sparkle burst.
- Chapter finished (flow plan B), in two taps. A chapter's last garden offers **Finish the
  chapter**: the board shrinks into its chapter's stop as the map opens around it, and a chapter
  card settles over the map (an ink seal, a line about what the chapter taught, gardens, time and
  hints, and a **+30 chapter bonus**). **Start chapter N** flies a firefly along the path, lights
  the next stop and zooms into it as its first garden opens. Reduced motion uses cuts; a reload on
  the card goes to the map and plays the flight once. The bonus is `PLAYER_CONFIG.economy.chapterBonus`,
  credited and saved at the solve, logged as a `coins` event (`why: 'chapter'`), and simulated by
  both player simulators (the economy ratchets hold; `reports/` regenerated).

### Changed
- Tap to continue (flow plan `docs/plans/2026-11-13-flow-and-transitions.md`, A): a solved
  garden waits for the player. The auto-advance, its countdown bar and the code that paused and
  re-armed it for sheets and hidden tabs are gone; Next garden (seal red, focused once the card
  is ready) or Garden map moves on. The solve's +10 lands in the coin pill as the card's chip
  rises (a small bump; reduced motion updates it in place). A new `continue` event logs the
  choice and the seconds from solve to tap, so the playtest shows whether people linger or rush.
- The solve celebration and the light (plan `docs/plans/2026-11-27-solve-celebration.md`). A win
  now plays out on the board before the complete card arrives: every firefly flashes together
  twice, a warm halo swells round the board's edge and settles into an afterglow, a soft wave of
  light rolls across the lit tiles, the bushes bloom (petals burst from the roses and tumble down
  turning over; small sparks of light rise from the leaves and twinkle out, replacing the milky
  motes and the row of rising petals), then the fireflies
  lift off one by one and fly to the garden progress track in the top bar (above the board on
  phones, in the side panel on desktop) with comet trails; the solved garden's dash turns gold as
  the first lands and glints for each one after, while the garden keeps glowing. The board's
  halo is skipped where it has no room to glow softly (a desktop board filling its canvas). The complete card rises in with the bloom and takes taps once the fireflies lift off,
  so a stray tap can't skip the garden mid-celebration. Reduced motion lands the roses, the afterglow and the card at once and keeps
  the fireflies on their tiles. Lit tiles in play read as paper lit from within (a luminous
  centre, gold pooling at the edge), a firefly's glow is additive so its tile is the light's
  source, and tiles lit by two or more beams are a touch brighter (from the 2026-11-12 feedback).
- Look pass 2: the ink and wash theme (plan `docs/plans/2026-11-12-ink-wash-theme.md`, design
  canvas "Firefly Garden · Character"). A theme change only: game logic, levels, layout bands and
  the screen flow are as they were.
  - Tokens and type: the ink and wash colour set (night, paper, sumi, seal red, dusk, gold, moss,
    roses, warn, wilt) and Young Serif with Figtree, self-hosted woff2 only (bundle 1.10 → 1.07 MB).
    The board's palette is every colour token by its own name (`pal.goldPool` is `--ff-gold-pool`).
  - The board: fibre-card dark tiles and paper-rimmed lit tiles with a pooled gold wash; bushes
    with roses when happy, a wilted bush with a dashed border when overfull, firefly C with
    flapping wings and a bob, the hint firefly's seal-red halo and seal, the conflict's shiver
    lines and hatching, a brush cross for ruled out, one rounded outline around a hint's cells.
    The tray and the camera tilt are gone (decided 2026-11-12).
  - Chrome on paper: the status card with a paper lantern (a light per firefly left), the coin
    pill and rose cog, paper buttons with Hint as the one seal-red action, the icon set, paper
    hint and settings sheets. Behind it all: a grained night, crescent moon, hills with roses and
    drifting motes.
  - Motion: the light spreads tile by tile, roses open as a bush is satisfied, an overfull bush
    slumps, and a solve blooms every bush in a ripple from the last firefly (replacing the spark
    burst). Reduced motion keeps every state change and drops only the movement.
  - The level-complete card is paper with a countdown bar; the garden map is a dotted ink path
    of chapter stops, with fireflies circling finished chapters and a one-time flight to a newly
    unlocked one (remembered in a new, validated save field, `mapSeen`).
  - Copy: "A bush blooms when all its dots are gold." (was "is done", decided 2026-11-12).

### Added
- Keyboard play for desktop portals: arrows move a focus ring over the board (following the board
  as drawn, rotation included), space or enter places or lifts a firefly, Z (or Ctrl/Cmd+Z) undoes,
  H opens the hint sheet. The board is focusable, announces the focused cell to screen readers and,
  after a toggle, which two fireflies see each other. Pressing Next on the complete card carries
  keyboard focus to the new board.
- Sound plumbing (placeholder voices, synthesized; no audio files): landing chimes pitched by the
  row on screen, a bush chime, a conflict tone, a lift, an empty-jar bump and a solve flourish.
  No audio starts before the first gesture; sound is muted (and the audio context suspended) while
  the tab is hidden, while an ad shows, or when Sound is off in settings (saved). Unlocks on touch
  as well (pointerup, touchend, click), which iOS requires. A rewarded ad that rejects instead of
  resolving false credits nothing and no longer leaves the level clock paused.
- The "light can cross" tip: the first time a move makes beams cross in a chapter 1 garden, the
  status card says "Light can cross. Only fireflies can't see each other." Once per install (saved
  as `tips`), never over a conflict message or a solve. Core gains `conflictPairs`, `lightCounts`
  and `crossings` for the coming conflict beam and brighter crossings.
- Browser smoke test (Playwright, its own CI job) against an e2e build with a scriptable test
  platform adapter: a solve by real taps, a paid hint, a cancelled ad (no credit, silent) and a
  finished one, reload and resume, rotation and fold mid-level, keyboard, sound muting, the status
  card's height for every message at 320 and 360 px, and a still board drawing no frames.
- Dev builds show an fps readout in the corner.
- Ratchets: WCAG contrast for every token pair that carries text or state
  (`tests/contrast.test.ts`); every CSS animation and transition stops under reduced motion
  (`apps/game/test/motion-css.test.ts`); the status card's reserved height matches its fonts
  (`status-css.test.ts`); the board palette matches the tokens (`theme.test.ts`).
- Dev-only pages (not built): `/dev/states.html`, every board state from the real renderer
  (`?level=<id>` for a launch level, `&solve` for the bloom), and `/dev/textures.html`, the texture
  kit and its timing.
- The level-complete card (milestone 3): replaces the status card and moves once a garden is
  solved, with the garden, time and hints used, a +10 coin chip, Garden map, and Next garden with
  a ring that counts down the auto-advance (no Next on the last garden); sparks burst from the
  board (not in reduced motion). Screen readers hear the whole line and the coins.
- The garden map (milestone 3): chapter beds glowing, in progress or still dark, the area's
  progress, the next area as a teaser and Continue. Leaving a level for the map is a quit (the
  policy can serve a breather); its board is parked in the save so the retry resumes it.
- The firefly jar (milestone 3, first item): the status card shows a jar plus one slot per firefly
  the garden needs, replacing the progress bar; placements are capped by the jar (an empty-jar tap
  shakes it and places nothing); a firefly flies out of the jar to the tile and home again when
  called back, and hints send a gold one; saves holding more fireflies than the jar are dropped.

### Fixed
- 320 px phones, found when the ink and wash look met the browser smoke test:
  - The status card grew when long titles wrapped. Narrow cards now tighten the lantern and set
    titles at 14 px.
  - The title's 1.2 line height was shorter than Young Serif's glyphs. It is now 1.3.
  - The Hint button ran off the screen. The control row tightens below 340 px, and the smoke test
    checks it fits.
- The status card still grew by 0.4 px on 320–360 px phones for two-line sub-lines: its title used
  the font's own line height (about 22 px) while the card reserves 1.2 (21.6 px). Found by the new
  browser height check; the title now has an explicit line height.
- The first move's flight from the jar was cancelled on tall phones: the status card changed
  height (its title font sat taller than the space reserved), which resizes the board. The
  card keeps one height through every status message from 360 to 820 px wide (measured).
- The level-complete card overflowed its space by up to 54 px on phones; where the space is
  short it goes compact (title on one line, no note).
- The board no longer jumps when a hint appears on a narrow phone (320–360 px): hint reasons were
  the status card's title in the large font and wrapped to three lines. Hints now have a short
  one-line heading ("A firefly goes here", "Crossed-out tiles stay empty", "Try a firefly here",
  "That firefly can't stay") with the reason in the sub-line; the card reserves a third sub-line
  when it is under 290 px wide; a test holds every status message to one title line and two
  sub-lines at a 360 px phone. To fit: the conflict heading is "Fireflies can see each other",
  the end-of-build heading "Every garden is glowing!", and the first-move line and two hint
  reasons (T3 overlap, T3 count bound) are a few words shorter.
- The auto-advance no longer opens the next garden behind an open settings sheet: it waits, and
  restarts from full when the sheet closes (as it already did for a hidden tab).
- The board no longer jumps on the first move: the status card keeps a steady height (its
  wording changed length and the board resized to fill the space).

### Changed
- Performance: the board draws only while something moves; a still board (any board in reduced
  motion, an empty one otherwise) renders once per change and stops its ticker (main thread at 4x
  CPU throttling: about 100% → 2% idle in reduced motion). Hint outlines and crossed-out marks are
  redrawn only on the tiles whose state changed.
- Shipped grading is count-aware: the game will show how many fireflies each garden needs (the
  firefly jar), so `gradeLevel(level, board)` (new, core) grades with the count known, and the
  generator, stored tier/score/seconds, ramp inputs, simulated players, level ratchets and `hint`
  all use it. Plain `grade()` is unchanged. Packs regenerated: chapter 1 unchanged; launch T4
  levels 159 → 107, T3 59 → 117; every ratchet holds without changes. Hints may now rule cells
  out by count, and the property test checks those steps read true. Before/after in
  `reports/archive/count-aware-pack-2026-11-12.json`.
- Look pass 1 (`docs/design/phase-2/README.md`): teal and plum night, glow only on the board, an
  outlined Hint button, sentence-case labels, visible gold on satisfied bushes, the firefly mark in
  place of a stock sparkle, a crescent moon placed per layout band, and plainer copy.

### Added
- Firefly jar experiment: `grade(board, { knownCount })` grades as if the total firefly count
  were shown (count complete, T1; count bound, T3; count contradictions inside T4/T5). Default
  grading is unchanged. `scripts/experiment-count.ts` writes
  `reports/archive/count-experiment-2026-11-12.json`; soundness tested on every shipped level.
- Phase 2 milestone 2: saved progress (`state/save.ts`: versioned, validated field by field per
  rules.md, fuzz-tested with 3,000 hostile saves; the board resumes exactly after a reload), the
  local analytics log (`state/events.ts`, schema-validated ring buffer), the hint sheet (coins or a
  saved hint; rewarded ads hidden in the friends build) and a settings sheet with reduce motion and
  the play log (copy as JSON).
- Phase 2 milestone 1, the playable board: chapters 1 to 3 of the launch pack in PixiJS, in the
  approved design's look; tap to place, undo, reset, hints that lift a wrong firefly or place a
  locked one (with reason outlines and ruled-out marks), coins from `PLAYER_CONFIG`, auto-advance
  through the next-level policy; tall, square (iPhone Duo) and wide layouts; reduced motion.
  Game state is DOM-free and unit-tested (`apps/game/test`). Ratchets: game state imports only
  core; no color literals outside `theme.css`. Fonts self-hosted; bundle 1.05 MB.
- Vercel hosting config (`vercel.json`) with a strict content security policy, tested by
  replaying the game under those headers; Pixi switched to its eval-free path.
- Phase 2 design baseline (`docs/design/phase-2/`).
- Phase 2 core: `hint` (`packages/core/src/hints.ts`) removes a wrong firefly or places the
  grader's next one from the player's position, with a one-line reason, the `because` cells
  and the `ruledOut` cells the game marks so the reason reads true; `hintStep` ties a hint to
  the level's full trace for analytics. `grade` options `start` (grade from a position) and
  `stopAtFirefly`. `canPlace` refuses locked hint cells. `PolicyInput.playedReserve` /
  `quitMain` and `POLICY_CONFIG.minHistory` so saved history can be capped. Level files carry
  `seconds` (estimated solve time), validated by `parseLevel` and re-checked in CI; packs
  regenerated with no other change.
- Phase 1: technique grader (`grade`) with T1 bookkeeping, T2 one source and bush room,
  T3 one-step lookahead, T4 overlapping bushes, T5 deep trial; difficulty model (`measure`)
  with score, tier and estimated solve time; seeded generator (`generate`) with garden shapes,
  uniqueness repair and clue removal; ramp builder (`buildRamp`).
- 252 generated, unique, graded levels (`levels/spike.json`) and chapters 1 to 3
  (`levels/manifest.json`), re-validated by `tests/levels.test.ts`.
- `npm run levels` regenerates packs and report data.
- Phase 0 foundation: npm workspaces (`packages/core`, `apps/game`), strict TypeScript 7,
  Vitest, Vite build, CI workflow, pre-commit hook, Claude Code typecheck hook.
- `@firefly/core`: level format and validation (`parseLevel`), board compiler
  (`buildBoard`), rules engine (`evaluate`, `canPlace`), exact solver (`solve`,
  `isUnique`), and the eight rotations/mirrors (`transformLevel`). Twists supported
  by the rules and solver: mushrooms, moonlit tiles, lanterns, and shaped gardens via
  the mask (ponds are mask holes).
- Phase 0 gate tests over the four mockup gardens (9, 40, 2 and 289 solutions) and two
  repaired, known-unique boards; solver cross-checked against a naive enumerator on 300
  random boards.
- Architecture ratchets: core purity, SDKs only behind the platform adapter, 8 MB bundle budget.
- `Platform` adapter interface and a local development adapter.
- Docs: CLAUDE.md, ARCHITECTURE.md, ROADMAP.md, rules reference, Phase 0 and Phase 1 plans.

### Added (simulated players and hint economy)
- `simulate`/`combine` (`players.ts`): four kinds of portal player (newcomer, casual, puzzler,
  expert) play the chapters along each level's grader trace, with skill, learning, patience,
  hints paid by coins or ads, quits and churn. Seeded and deterministic.
- Ramp builder places a teaching level (fewest steps of the new technique) where each new
  tier first appears (a debut on a chapter peak keeps the peak and teaches just before it);
  hint demand at chapter 3's T4 debut dropped from 39% to 22%.
- Shipped economy: 60 starting coins, 10 per solve, 30 per hint (best newcomer retention in an
  18-economy sweep, almost no refused hints). Economy guardrails in `tests/economy.test.ts`.
- `reports/dash/players.json` and `economy.json` feed the report's new sections.
- Ad views per player in the simulation: midgame ads paced as in the plan (none in the first
  five levels, at most one per three minutes) and rewarded hint ads. About 14 midgame ads per
  player through chapter 3 against 0.01 rewarded hint ads; a tight economy loses ad views
  overall because fewer players keep playing (`reports/dash/ads.json`).
- A rewarded ad grants 3 hints (one now, two saved); at a tight economy this keeps more
  newcomers than one per ad, and five adds nothing over three.

### Added (launch pack)
- Per-chapter generation (`scripts/launch-plan.ts`): 40 chapters in 8 garden areas of 5,
  430 main-path levels plus a 250-level twist-free reserve for detours (~14 hours of play);
  more areas arrive as content updates. Each area has its own board shapes and a headline
  twist or pairing: Rose Bed (techniques), Orchard (L beds, shapes debut), Mushroom Glade,
  Moon Meadow, Lantern Walk (debuts), Koi Pond (moonlit + mushrooms on ring gardens), Stone
  Bridge (lanterns + mushrooms), Old Greenhouse (everything). Chapter 1 opens on T1 boards.
- Main path capped at four minutes per level (`maxSecondsMainPath`): with five-minute peaks,
  simulated newcomers could not get past chapter 15; with four, 37% do.
- Generator: `maxHardestSteps` (teaching levels that need the new technique once) and
  `fixedLanterns`; ramp builder: per-chapter `pool`.
- Report data for the whole pack: per-chapter summary and how far simulated players get
  (`reports/dash/chapters.json`, `journey.json`). The census is now report-only evidence.

### Added (analytics schema)
- `AnalyticsEvent` and `validateEvent` (`events.ts`): session, level, hint, ad and coin events
  with a random install id and no names or device data, validated (unknown fields rejected)
  before storage. `docs/references/analytics.md` maps each
  Phase 1 model assumption to the events that will measure it.

### Added (next-level policy)
- `nextLevel` (`policy.ts`): the main path by default, plus one detour from a reserve pool
  when needed: a warm-up after a break of 8+ hours, a breather after a quit (then the quit
  level returns), a long solve, or hints on two levels running. Never two detours in a row.
- `simulateWithPolicy`: the same players in 8 to 20 minute sittings, served by `nextLevel`.
  With no assumed effect on quitting, completion is unchanged but players get ~9 more
  minutes and ~2.4 more ad views each; assuming 30% fewer leave after a quit when a breather
  follows, 82.7% finish chapter 3 instead of 78.5% (newcomers 60% instead of 53%).
- `canonicalKey` and a level ratchet: no committed level is a rotation or mirror of another.

### Added (debut placement)
- Ramp builder places each new tier's debut about 30% into its chapter (`debutAt`), then
  alternates practice of the new tier (gentlest first) with easier levels before the peak,
  instead of stacking the new tier's levels at the end. Simulated breather hint use fell to
  4.5% (plan target: under 5%), now a CI guardrail; chapter 2's peak sits at 17% and later
  chapters' peaks average 12% (target 10 to 25%).

### Changed (Phase 1 decisions, 2026-11-12)
- Technique tiers: overlapping bushes is now T3 and one-step lookahead T4.
- Mushrooms are numbered blockers counting only their 4 side neighbors
  (`twists.mushrooms: [row, col, n]`). The toadstool and sporecap experiments are removed.
- Shipped levels are capped at an estimated five minutes, and chapter 1 at one minute
  (`DIFFICULTY_CONFIG.limits`), enforced by the generator, the ramp builder and CI.
  Chapter 3 is capped at four minutes.
- Difficulty score v1: the hardest tier picks a 25-point band and search effort places the
  level inside it on a log scale, so levels of the same tier are told apart (T2 now spans
  50 to 74 instead of 51 to 56).

### Security
- `parseLevel` caps list lengths, mask row width and text fields before any per-item work.
- `solve` takes an optional `maxNodes` budget for levels generated on the fly.
- CI checkout no longer persists credentials; job timeout added.

### Changed
- Gate 0 reworded: the mockup gardens are not unique, so the gate checks correct counting
  plus known-unique boards (see ROADMAP.md).
