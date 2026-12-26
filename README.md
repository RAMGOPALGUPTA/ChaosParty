<p align="center"><img width="400" alt="Chaos Party" src="public/logo.webp"></p>

# Chaos Party · playable alpha 0.2

A browser party game for eight racers. Play against bots, share a keyboard in split screen, or run a WebSocket server for friends. The logo and sky are original generated art. All six pilots, their animations, the podium, hazards and courses are built from 3D geometry in the project.

## Run the complete game

Use Node.js 22.13+ (Node 24 recommended) and npm. From the folder with package.json run

```sh
npm ci
npm start
```

Open **http://localhost:3000**. The start script builds the assets and launches both the game and the multiplayer server. On Windows, **Start-Chaos-Party.cmd** handles first-time installation and startup from the extracted project folder. Keep its terminal open while playing.

- **Play** starts the last selected map with seven AI pilots. First launch defaults to Sky Sprint.
- **Modes** starts a specific event, a random map, or a three-round Chaos Cup. The cup draws a race, a scoring event and a survival or knockout final. Select Easy, Normal or Hard for local events. Map ratings describe the base challenge. Difficulty adjusts bot skill, obstacle speed, ice travel, race geometry and tile lifetime where applicable. Each round awards 8 points for first through 1 for eighth. Unfinished racers get zero cup points.
- **Party** lets you cycle the map, start split screen, create a room, enter a five-character code or queue for matchmaking. Online modes appear when the multiplayer server is available. The host chooses map, difficulty, 2–8 slots, bot fill, chaos events, round length and (in Punch Pier) 1–5 lives. Rooms without bots require at least two players. Only the host starts the round. A public queue starts after eight seconds or when full.
- **Shop** offers a crown, halo and rocket fins. Get one free spin per day and one more for every three completed rounds. The eight slices have equal odds. Earned coins and free spins stay in this browser.
- **Locker** selects characters and trades earned coins for cosmetic trails. **Quests** refreshes at midnight UTC. Select the profile in the top left to edit the display name. Drag a pilot in the lobby to rotate it.

## Controls

| Action                    | Player one      | Player two           |
| ------------------------- | --------------- | -------------------- |
| Move                      | W A S D         | Arrow keys           |
| Jump                      | Space           | Enter                |
| Dash and bump             | Left Shift or E | Right Shift or slash |
| Punch on Pier and Circuit | F               | Period               |
| Pause or leave            | Esc or P        | Esc or P             |

Solo play also accepts the second key set. On a touchscreen use the left stick and the right Jump, Dash and Punch buttons. A standard gamepad uses the left stick, A, B and X. Split screen needs a keyboard or controllers. Online matches continue when the menu is open.

## Maps and rules

| Map              | Objective                                       | Hazards                                           |
| ---------------- | ----------------------------------------------- | ------------------------------------------------- |
| Sky Sprint       | Cross the checkered line first                  | Gaps, sweepers and bumpers                        |
| Magma Switchback | Navigate bends and narrow landings              | Timed spike gates and paired crushers             |
| Tile Tumble      | Stay on the arena                               | Stepped tiles drop after warning colors           |
| Spark Rush       | Collect the most stars in 45 seconds            | Four rotating beams and rival dashes              |
| Spin Cycle       | Be the last survivor                            | Shrinking ring and an accelerating beam           |
| Glacier Drift    | Race over sliding ice floes                     | Slippery acceleration and moving landings         |
| Punch Pier       | Knock opponents off the dock                    | Punch cooldown, dash attacks and limited lives    |
| Crown Circuit    | Score a point per second inside the gold circle | The zone moves between islands every five seconds |

The yellow marker tracks your pilot. Run over cyan arrows for a speed boost. In races a gold star shields you against the next hit. Fallen racers reappear on the last platform they reached. The chaos director draws a seeded order of temporary low gravity, speed, dash cooldown and jump effects. A warning precedes each change. The shield absorbs damage once. Moving obstacles and raised spike gates remain solid during hit recovery. Jump high enough to clear them or wait for a gap.

## Play with friends

On a trusted LAN, run the full server on one computer. Open the host's LAN address with port 3000 on each device, then use **Party → Create room** and **Party → Join room**. Other devices cannot use the host's localhost address. Multiple tabs on one computer also work.

For internet play, use one long-running Node process or the included Docker image on a host that forwards WebSocket upgrades at `/game` and serves HTTPS. The server binds to `0.0.0.0` and respects `PORT`. Point health checks to `/api/chaos`. A Render blueprint is included. Check the service price before deploying. No third-party server is provisioned by this repository.

```sh
docker build -t chaos-party .
docker run --rm -p 3000:3000 -v chaos-data:/game/data chaos-party
```

The server also serves the browser game, so the easiest setup is to share that single HTTPS address with friends. A separately hosted static client can connect to your server via **Settings → Multiplayer server**. Use only a trusted server running this same version. The static client alone supports solo play and local split screen. A static host such as GitHub Pages cannot run server.js.

## Hosted rooms

The worker build serves the assets and runs the same simulation behind `/api/party`. It needs a D1 binding named `DB` and the migration in `drizzle/`. The browser detects this transport via `/api/chaos`. Each client polls with its inputs, using a private slot token. Revision checks prevent concurrent requests from overwriting one another. Active clients drive simulation ticks. Empty rooms are cleaned up on new room creation after 15 minutes without activity. Polling adds latency and database writes. Use the WebSocket host for larger groups and sustained play.

A private deployment requires permission to open the game before entering a room code. Use two tabs to test using a single account. A room code cannot grant site access.

## Shop and payments

All gameplay and headgear can be earned for free. The optional Razorpay Payment Links integration sells fixed amounts of cosmetic coins. Prices in `src/catalog.js` are suggested test prices of ₹29, ₹69 and ₹149. Pack coins are separate from earned coins. They only unlock specified headgear. Spins are free, award earned coins and have no cash value.

1. Use persistent database storage. The Node server uses SQLite at `data/game.sqlite` by default. Set `CHAOS_DB` to change the file. For Docker, mount a writable volume at `/game/data`.
2. In the **server's secret manager**, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` to a matching Razorpay **test** pair. Restart the server. Keep credentials out of client code, Git and Vite-prefixed variables. Without valid configuration the checkout buttons remain unavailable.
3. Open **Shop → Coin packs**, choose a pack and open test checkout. Return to the same browser and use **Verify payment**. Pending orders can be checked again through the packs screen. The server re-fetches the provider record and checks the reference, link ID, paid status, INR currency and full amount before crediting the order once. A client-supplied price or payment result cannot award coins.
4. Use a test payment and verify repeat checks keep the balance unchanged. Automated tests simulate Razorpay responses. They do not validate a merchant account or charge a card.

Test and live balances are separate. A live key pair also needs the explicit server flag `ALLOW_LIVE_PAYMENTS=true`. Keep this off for the alpha. Purchased items are recorded against an HttpOnly guest cookie. Clearing it loses access. Before accepting money, add recoverable accounts, receipt and refund handling, provider reconciliation, rate limits, production monitoring and abuse protection. Local currency and avatar selection are editable in the browser.

## Engineering

- `npm test` runs deterministic physics, software rendering, HTTP room and wallet tests plus real local WebSocket integration tests. Tests use ephemeral ports.
- `npm run dev` starts Vite with a local SQLite implementation of the worker APIs. For WebSocket matches use `npm start`. After client changes rebuild the production bundle before running the Node server.
- `src/world.js` contains fixed-step 60 Hz simulation, deterministic courses, bot navigation, collisions and score rules. The server accepts bounded directional input and button events, simulates the match and broadcasts snapshots at 20 Hz. The client predicts short intervals between snapshots using the same collision rules. Only the server decides online results.
- `src/art.js` and `src/view.js` build the Three.js scene, rig pilots, batch rigid parts and track each player. `src/software.js` provides a slower depth-buffer renderer for devices without WebGL 2. Enable browser hardware acceleration for smoother play.
- `src/main.js`, `src/ui.js`, `src/input.js` and `src/network.js` manage the match lifecycle, menus, keyboard, touch, gamepad, synthesized sound effects and reconnection.
- `src/profile.js` persists local stats, XP, daily progress and cosmetics. WebSocket rooms and their recent winners are in server memory. A disconnected pilot is steered by a bot during automatic in-match reconnection.

## Alpha boundaries

This build has guest identities. Clearing browser storage resets progression. Display names are unverified. Cosmetic choices and local records are client-controlled. Split-screen rewards go to the first player's profile. The cup is local. Online parties play one map at a time. No ads are included. Checkout is disabled by default.

Before a competitive or commercial launch, add authenticated accounts, durable inventory and rankings, moderation, abuse controls, production monitoring, regional load tests and real-device QA. Restarting the Node server clears active WebSocket rooms. Multiple independent replicas need shared room routing.

Three.js, ws, Lucide, Lilita One and Nunito are distributed under their respective upstream licenses. See the bundled third-party notices.
