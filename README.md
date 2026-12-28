<p align="center"><img width="400" alt="Chaos Party" src="public/brand.webp"></p>

# Chaos Party · v0.6 · Carnival beta

A browser party game for eight racers. Play against bots, share a keyboard in split screen, or run a WebSocket server for friends. The lobby uses original generated artwork and 13 animated 3D pilots. Choose from 14 maps.

[Play Chaos Party](https://chaos-party-rg-2462.ivorygoldfish512.chatgpt.site/)

**Try Candy Carnival.** Pick Race Day and press Play. Jump the gaps or line up a mint spring pad to bounce over them and refresh your dash. Dive onto a pad to go higher and earn a shield. Tap a side character to swap, drag to rotate or open Locker for the full cast.

**Claim rewards.** The free Season 1 Chaos Pass gives coins and spins at ten XP milestones. Pick Pass to collect rewards. Purchases are disabled on the public site.

**Save progress.** On the public site, choose the profile in the top right, then Sign in or sign up. The hosted ChatGPT sign-in flow supports Google or email. A first save copies the guest profile. Returning players load their existing account. If devices disagree, choose which save to keep. Guest progress, audio, graphics and ghost replays stay on the device. Standalone Node, local development and portal builds use browser saves only.

**Invite a friend.** Select Friends, create a room, then select Invite link. Send the link to a friend and start after they join. The link includes only the room code. Players on a custom server can use the code with the same server instead.

**Challenge a friend.** Finish a solo Canyon Rally or score points in Midnight Rush. Choose Challenge a friend on the results screen to send the same course, difficulty and target. Recipients can race it in their own time. Targets are friendly challenges and can be edited. No wallet or competitive ranking relies on them.

## Run the complete game

Use Node.js 22.13+ (Node 24 recommended) and npm. From the folder with package.json run

```sh
npm ci
npm start
```

Open **http://localhost:3000**. The start script builds the assets and launches both the game and the multiplayer server. On Windows, **Start-Chaos-Party.cmd** handles first-time installation and startup from the extracted project folder. Keep its terminal open while playing.

- **The yellow Play button** starts the selected event. The first launch defaults to Candy Carnival with seven AI pilots. Existing profiles keep their selection.
- **Play in the top bar** starts a specific event, a random map, or a three-round Chaos Cup. The cup draws a race, a scoring event and a survival or knockout final. Select Easy, Normal or Hard for local events. Map ratings describe the base challenge. Difficulty adjusts bot skill, obstacle speed, ice travel, race geometry and tile lifetime where applicable. Each round awards 8 points for first through 1 for eighth. Unfinished racers get zero cup points.
- **Events** offers a five-round Grand Tour, a three-round Knockout and a Daily Tour. Grand Tour keeps everyone in play. Finishes earn 12, 9, 7, 5, 4, 3, 2 or 1 point, with double points in the final. Unfinished races score zero. A tie goes to the higher final placement. Knockout starts with eight pilots, advances six and ends with four. The last round decides the winner. Custom smaller fields keep at least two finalists.
- **Daily Tour** uses the same normal-difficulty seed for everyone that UTC day. Beat your best score and earn 90 extra coins for the first daily completion. Six career milestones track throws, KOs, bomb passes, tour finishes, titles and map wins. Watch a short highlight from the results screen, or start a rematch.
- **Friends** lets you cycle the map, start split screen, create a room, enter a five-character code or queue for matchmaking. Online modes appear when the multiplayer server is available. A private room can run a single round, Grand Tour or Knockout. The host chooses the opening map, difficulty, 2–8 slots, bot fill, chaos events, round length and 1–5 lives on stock maps. Rooms without bots require at least two players. Only the host starts the round. A public queue starts after eight seconds or when full.
- **Shop** offers a crown, halo and rocket fins. Get one free spin per day and one more for every three completed rounds. The eight slices have equal odds.
- **Locker** selects characters and trades earned coins for cosmetic trails. **Missions** refreshes at midnight UTC. Select the profile in the top right to edit the display name. Drag a pilot in the lobby to rotate it.

## Controls

| Action            | Player one      | Player two              |
| ----------------- | --------------- | ----------------------- |
| Move              | W A S D         | Arrow keys              |
| Jump              | Space           | Enter                   |
| Dash and bump     | Left Shift or E | Right Shift or slash    |
| Dive in midair    | Q or Jump again | Semicolon or Jump again |
| Punch             | F               | Period                  |
| Grab or throw     | G               | Comma                   |
| Escape while held | Tap Jump twice  | Tap Jump twice          |
| Pause or leave    | Esc or P        | Esc or P                |

Solo play also accepts the second key set. On a touchscreen use the left stick and the right Jump, Dash, Punch and Grab buttons. Tap Jump again in midair to dive. A standard gamepad uses the left stick, A, B, X and Y. The left bumper also dives. Split screen needs a keyboard or controllers. Online matches continue when the menu is open.

## Maps and rules

| Map              | Objective                                       | Hazards                                                    |
| ---------------- | ----------------------------------------------- | ---------------------------------------------------------- |
| Candy Carnival   | Bounce across the cake islands and finish first | Mint springs, rolling sweets and spinning arms             |
| Sky Sprint       | Cross the checkered line first                  | Gaps, sweepers and bumpers                                 |
| Magma Switchback | Navigate bends and narrow landings              | Timed spike gates and paired crushers                      |
| Tile Tumble      | Stay on the arena                               | Stepped tiles drop after warning colors                    |
| Spark Rush       | Collect the most stars in 45 seconds            | Four rotating beams and rival dashes                       |
| Spin Cycle       | Be the last survivor                            | Shrinking ring and an accelerating beam                    |
| Glacier Drift    | Race over sliding ice floes                     | Slippery acceleration and moving landings                  |
| Punch Pier       | Knock opponents off the dock                    | Punch cooldown, dash attacks and limited lives             |
| Crown Circuit    | Score a point per second inside the gold circle | The zone moves between islands every five seconds          |
| Fuse Factory     | Pass the bomb before it detonates               | Spring rails, a shortening timer and a brief tag-back lock |
| Convoy Clash     | Score the most KOs in two minutes               | Three moving trucks, striped gates and gaps                |
| Lava Lock        | Get to a mint platform and defend it            | Islands sink in waves and safe spots become scarce         |
| Canyon Rally     | Finish the 2,160 m course first                 | Rolling balls, shield forks and low hurdles                |
| Midnight Rush    | Bank the highest ring score in 150 seconds      | Twin gates, rollers and rival zaps                         |

**Combat.** On Punch Pier, Crown Circuit, Fuse Factory, Convoy Clash and Lava Lock, grab a nearby opponent, turn and tap Grab or Punch to throw. After 1.5 seconds the carrier automatically throws. Tap Jump twice to break free. Dash immediately after being launched to recover if your dash is ready. Hits build heat outside Fuse Factory, making repeat hits stronger. Heat begins to fade after four seconds free of hits. Crates on the pier, in the factory and on trucks cycle through shields, power fists and dash boosts.

**Scoring.** On stock maps the last survivor wins. At time, remaining lives take priority, then KOs, tags and hits. Convoy Clash respawns everyone until time runs out. Hits and fewer falls help break KO ties.

The yellow marker tracks your pilot. Run over cyan arrows for a speed boost. In races a gold star shields you against the next hit. Fallen racers reappear on the last platform they reached. The chaos director tracks recent falls, race gaps and crowding. It can ease gravity, boost speed or jumps, shorten dash cooldowns, increase punch force or mark incoming meteors. Watch the two-second warning before each change. The shield absorbs damage once. Moving obstacles and raised spike gates remain solid during hit recovery. Jump high enough to clear them or wait for a gap.

## Rally

Open **Rally Rush** in the lobby. The courses use seeded noise for bends and road width. Gate sequences and lanes vary by seed. The same room gets the same route.

- **Canyon Rally** has 72 sectors and a 210-second limit by default. Custom room timers scale the course length. Green lanes grant a shield. Jump the red bar on the other side of a fork to earn a double ring. Clearing a full-width bar resets your boost.
- **Midnight Rush** rewards chains up to 5×, gold at twin gates and double points for the last 25 seconds. Each arch banks your points every 180 m. A crash costs half of your unbanked points and breaks your chain. The remaining points bank at time.
- **Daily Canyon** runs at normal difficulty on one course per UTC day. Finish once and select **Race the ghost** to chase a replay of your fastest local time. The ghost has no collision body. The record stays in this browser until a new daily run replaces it or storage is cleared.

Pilots move forward automatically. Steer with **A/D**, accelerate with **W** and brake with **S**. Use **Space** to jump, **Q** to dive, **Shift** to boost and **F** to zap a rival ahead. Draft close behind another racer for speed. When you see a zap warning, jump or boost just before impact. Every two rings replenish a zap. Every three consecutive rings grant a shield. On touch and gamepad use the usual movement, jump, dash and punch controls.

Music starts on a menu action. The lobby, race and arena loops crossfade. **Settings** controls master sound, music level and effects. High resolution on WebGL 2 adds procedural HDR rally skies, noise-based road textures, roughness and bump maps, soft shadows and a wrap-light approximation of scattering on the pilots. Boost blur applies in single view and respects reduced motion. Disable it separately in Settings.

## Play with friends

On a trusted LAN, run the full server on one computer. Open the host's LAN address with port 3000 on each device, then use **Friends → Create room** and **Friends → Join room**. Other devices cannot use the host's localhost address. Multiple tabs on one computer also work.

For internet play, use one long-running Node process or the included Docker image on a host that forwards WebSocket upgrades at `/game` and serves HTTPS. The server binds to `0.0.0.0` and respects `PORT`. Use `/healthz` for the release version and `/api/chaos` for multiplayer capabilities. A Render blueprint is included. Check the service price before deploying. No third-party server is provisioned by this repository.

```sh
docker build -t chaos-party .
docker run --rm -p 3000:3000 -v chaos-data:/game/data chaos-party
```

The server also serves the browser game, so the easiest setup is to share that single HTTPS address with friends. A separately hosted static client can connect to your server via **Settings → Multiplayer server**. Use only a trusted server running this same version. The static client alone supports solo play and local split screen. A static host such as GitHub Pages cannot run server.js.

## Hosted rooms

The worker build serves the assets and runs the same simulation behind `/api/party`. It needs a D1 binding named `DB` and the migration in `drizzle/`. The browser detects this transport via `/api/chaos`. When the host supports WebSocketPair, each client tries a persistent channel at `/api/live`. On unsupported hosts or a lost channel, the client exchanges input and snapshots over HTTP at `/api/party`. Both use a private slot token. Revision checks prevent concurrent requests from overwriting one another. Active clients drive simulation ticks. Empty rooms are cleaned up on new room creation after 15 minutes without activity. Both hosted transports depend on database latency and write capacity. Use the dedicated Node server for sustained play.

A private deployment requires permission to open the game before entering a room code. Use two tabs to test using a single account. A room code cannot grant site access.

## Distribution builds

The hosted game runs multiplayer on the same origin. The standalone portal editions are separate browser builds with all 14 maps, local multiplayer and solo play. They use relative assets, skip room discovery and do not use a checkout service.

- Run `npm run build:portal`. Zip **the contents** of `builds/portal` with `index.html` at the root. Test the archive in the [CrazyGames developer portal](https://developer.crazygames.com/) for Basic Launch. No advertising SDK or paid checkout is active in this archive.
- After selection for Full Launch, `npm run build:portal-full` creates a separate SDK-enabled build in `builds/portal-full`. It reports active gameplay and allows a midgame request only at results transitions after at least two matches and 180 seconds of active play. Disabled ads, errors and missing SDK callbacks have fallback paths. Check the [publisher requirements](https://docs.crazygames.com/requirements/intro/) and validate SDK events, audio, saving, account requirements and ads in publisher QA before submission. The build alone does not grant approval or generate revenue.
- Use `npm run build` for the regular site. The server module includes the site assets. Keep external portal builds outside `dist`. A hosting account, advertiser approval and payout onboarding are separate from deploying the game.

## Shop and payments

All gameplay and headgear can be earned for free. The optional Razorpay Payment Links integration sells fixed amounts of cosmetic coins. Prices in `src/catalog.js` are suggested test prices of ₹29, ₹69 and ₹149. Pack coins are separate from earned coins. They only unlock specified headgear. Spins are free, award earned coins and have no cash value.

1. Use persistent database storage. The Node server uses SQLite at `data/game.sqlite` by default. Set `CHAOS_DB` to change the file. For Docker, mount a writable volume at `/game/data`.
2. In the **server's secret manager**, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to a matching Razorpay **test** pair. Restart the server. Keep credentials out of client code, Git and Vite-prefixed variables. Without valid configuration, the game hides the pack store and players can still spend earned coins.
3. Open **Shop → Coin packs**, choose a pack and open test checkout. Return to the same browser and use **Verify payment**. Pending orders can be checked again through the packs screen. The server re-fetches the provider record and checks the reference, link ID, paid status, INR currency and full amount before crediting the order once. A client-supplied price or payment result cannot award coins.
4. Use a test payment and verify repeat checks keep the balance unchanged. Automated tests simulate Razorpay responses. They do not validate a merchant account or charge a card.

Test and live balances are separate. Live checkout requires approved merchant configuration and both explicit server settings `ALLOW_LIVE_PAYMENTS` and `MERCHANT_APPROVAL`. Leave both unset for this beta. Purchased items are recorded against an HttpOnly guest cookie. Clearing it loses access. Before accepting money, connect purchases to recoverable accounts and add receipt and refund handling, provider reconciliation, rate limits, production monitoring and abuse protection. Earned currency and avatar selection are client-controlled. Never use these for purchases.

## Engineering

- `npm test` runs deterministic physics, software rendering, HTTP room and wallet tests plus real local WebSocket integration tests. Tests use ephemeral ports.
- `npm run dev` starts Vite with a local SQLite implementation of the worker APIs. For WebSocket matches use `npm start`. After client changes rebuild the production bundle before running the Node server.
- `src/world.js` contains fixed-step 60 Hz simulation, deterministic courses, bot navigation, collisions and score rules. The server accepts bounded directional input and button events, simulates the match and broadcasts snapshots at 20 Hz. The client predicts short intervals between snapshots using the same collision rules. Only the server decides online results.
- `src/combat.js` simulates knockback, grabs, escapes, throws and angular impulses. The lightweight ragdoll has a single collision body with spring-driven limbs. `src/arenas.js` supplies arena rules and bot decisions. `src/stages.js` draws the three combat stages.
- `src/rally.js` handles rally routes, bot navigation and scoring. `src/rallyView.js` streams the road, `src/surface.js` creates the materials and lighting, and `src/ghost.js` records daily runs. `src/soundtrack.js` mixes the three original tracks and finish cheer.
- `src/art.js` and `src/view.js` build the Three.js scene, rig pilots, batch rigid parts and track each player. `src/software.js` provides a slower depth-buffer renderer for devices without WebGL 2. Enable browser hardware acceleration for smoother play.
- `src/main.js`, `src/ui.js`, `src/input.js` and `src/network.js` manage the match lifecycle, menus, keyboard, touch, gamepad, synthesized sound effects and reconnection.
- `src/profile.js` tracks stats, XP, daily progress and cosmetics. On the public site, `src/cloud.js` and `backend/progress.js` synchronize an allowlist of profile fields to D1 by platform user ID with revision checks. WebSocket rooms and their recent winners are in server memory. A disconnected pilot is steered by a bot during automatic in-match reconnection.

## Beta boundaries

Clearing browser storage resets guest progression. A signed-in player can recover the last synchronized profile. Display names are unverified. Cosmetic choices and local records are client-controlled. Split-screen rewards go to the first player's profile. The original Chaos Cup and Daily Tour are local. Custom online rooms also support Grand Tour and Knockout. Matchmaking pairs single-map rounds. Highlights live only in memory. The public site and Basic Launch build run without ads. Checkout is disabled by default.

Before a competitive or commercial launch, add authenticated accounts, durable inventory and rankings, moderation, abuse controls, production monitoring, regional load tests and real-device QA. Restarting the Node server clears active WebSocket rooms. Multiple independent replicas need shared room routing.

Three.js, ws, Lucide, Lilita One and Nunito are distributed under their respective upstream licenses. See the bundled third-party notices.

## Copyright

© 2026 Ram Gopal Gupta. All rights reserved. See [LICENSE](LICENSE) and [third-party notices](public/third-party.txt).
