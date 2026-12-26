<p align="center"><img width="400" alt="Chaos Party" src="public/logo.webp"></p>

# Chaos Party · playable alpha

A browser party game for eight racers. Play against bots, share a keyboard in split screen, or run a WebSocket server for friends. The logo and sky are original generated art. All six pilots, their animations, the podium, hazards and courses are built from 3D geometry in the project.

## Run the complete game

Use Node.js 22.13+ (Node 24 recommended) and npm. From the folder with package.json run

```sh
npm ci
npm start
```

Open **http://localhost:3000**. The start script builds the assets and launches both the game and the multiplayer server. On Windows, **Start-Chaos-Party.cmd** handles first-time installation and startup from the extracted project folder. Keep its terminal open while playing.

- **Play** starts the last selected map with seven AI pilots. First launch defaults to Sky Sprint.
- **Modes** starts a specific event, a random map, or a three-round Chaos Cup. Race, collect stars and survive a final arena. Each round awards 8 points for first through 1 for eighth. Unfinished racers get zero cup points.
- **Party** lets you cycle the map, start split screen, create a room, enter a five-character code or queue for matchmaking. Online modes appear when the multiplayer server is available. The host starts the round. Open slots fill with bots. A public queue starts after eight seconds or when full.
- **Locker** selects characters and trades earned coins for cosmetic trails. **Quests** refreshes at midnight UTC. Select the profile in the top left to edit the display name. Drag a pilot in the lobby to rotate it.

## Controls

| Action | Player one | Player two |
| --- | --- | --- |
| Move | W A S D | Arrow keys |
| Jump | Space | Enter |
| Dash and bump | Left Shift or E | Right Shift or slash |
| Pause or leave | Esc or P | Esc or P |

Solo play also accepts the second key set. On a touchscreen use the left stick and the right Jump and Dash buttons. A standard gamepad uses the left stick and the first two face buttons. Split screen needs a keyboard or controllers. Online matches continue when the menu is open.

## Maps and rules

| Map | Objective | Hazards |
| --- | --- | --- |
| Sky Sprint | Cross the checkered line first | Gaps, sweepers and bumpers |
| Magma Run | Finish a longer seeded race | Faster sweepers and rolling obstacles |
| Tile Tumble | Stay on the arena | Stepped tiles drop after warning colors |
| Spark Rush | Collect the most stars in 45 seconds | Four rotating beams and rival dashes |
| Spin Cycle | Be the last survivor | Shrinking ring and an accelerating beam |

The yellow marker tracks your pilot. Run over cyan arrows for a speed boost. In races a gold star shields you against the next hit. Fallen racers reappear on the last platform they reached. The chaos director draws a seeded order of temporary low gravity, speed, dash cooldown and jump effects. A warning precedes each change.

## Play with friends

On a trusted LAN, run the full server on one computer. Open the host's LAN address with port 3000 on each device, then use **Party → Create room** and **Party → Join room**. Other devices cannot use the host's localhost address. Multiple tabs on one computer also work.

For internet play, use one long-running Node process or the included Docker image on a host that forwards WebSocket upgrades at `/game` and serves HTTPS. The server binds to `0.0.0.0` and respects `PORT`. Point health checks to `/api/chaos`. A Render blueprint is included. Check the service price before deploying. No third-party server is provisioned by this repository.

```sh
docker build -t chaos-party .
docker run --rm -p 3000:3000 chaos-party
```

The server also serves the browser game, so the easiest setup is to share that single HTTPS address with friends. A separately hosted static client can connect to your server via **Settings → Multiplayer server**. Use only a trusted server running this same version. The static client alone supports solo play and local split screen. A static host such as GitHub Pages cannot run server.js.

## Engineering

- `npm test` runs deterministic simulation and real local WebSocket integration tests. Tests use ephemeral ports.
- `npm run dev` starts Vite for client development. For full multiplayer use `npm start`. After client changes rebuild the production bundle before running the Node server.
- `src/world.js` contains fixed-step 60 Hz simulation, deterministic courses, bot navigation, collisions and score rules. The server accepts bounded directional input and button events, simulates the match and broadcasts snapshots at 20 Hz. The client smooths remote positions.
- `src/art.js` and `src/view.js` build the Three.js scene, rig pilots, batch rigid parts and track each player. `src/software.js` provides a slower depth-buffer renderer for devices without WebGL 2. Enable browser hardware acceleration for smoother play.
- `src/main.js`, `src/ui.js`, `src/input.js` and `src/network.js` manage the match lifecycle, menus, keyboard, touch, gamepad, synthesized sound effects and reconnection.
- `src/profile.js` persists local stats, XP, daily progress and cosmetics. Room state and recent winners are in server memory. A disconnected pilot is steered by a bot during automatic in-match reconnection.

## Alpha boundaries

This build has guest identities. Clearing browser storage resets progression. Display names are unverified. Cosmetic choices and local records are client-controlled. Split-screen rewards go to the first player's profile. The cup is local. Online parties play one map at a time. There are no paid items or ads.

Before a competitive or commercial launch, add authenticated accounts, durable inventory and rankings, moderation, abuse controls, production monitoring, regional load tests and real-device QA. Restarting the server clears active rooms. Multiple independent replicas need shared room routing.

Three.js, ws, Lucide, Lilita One and Nunito are distributed under their respective upstream licenses. See the bundled third-party notices.
