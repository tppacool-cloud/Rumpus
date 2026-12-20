# RUMPUS! (working name)

A 3D party minigame pack for 2 to 12 players. The TV shows the game, phones are the controllers.
21 minigames, each about a minute. Points for your place in every game, and the last game of a match pays double.

## Run it on a laptop
1. Install Node.js from https://nodejs.org (once).
2. Double-click `start-windows.bat` (or `start-mac.command`). The TV page opens at http://localhost:3000/host
3. Phones on the same Wi-Fi scan the QR code. If phones cannot connect, run `allow-phones-windows-firewall.bat` once.

No phones handy? Press **+ Add a bot** on the TV, or open http://localhost:3000/host?demo=8 to watch eight bots play.

## Put it on Render
Upload every file in this folder to a GitHub repository (all at the top level), then create a Render web service from it. `render.yaml` has the settings.

## Controls
Phone: drag the left side to move, the big button on the right does the game's action (the button says what it does).
The first player in is the captain and gets START, the match length (4, 6, 8, 12 or all 21 games), add or remove a bot, and back to lobby.
TV: the same buttons, plus **Pick one game** to play a single game of your choice.
TV keys: Enter = start, B = add a bot, F = full screen, Esc = close the game picker.

## The games
Last one standing: Tile Drop, Sumo Island, Jump the Beam, Hot Potato, Coconut Rain, Last Pad, Colour Call, Thin Ice, Wobble Deck
Most points: Star Catch, Paint Dash, Crown Keeper, Fruit Dash, Ghost Tag, Goal Rush (two teams)
Races, memory and timing: Paddle Panic, Sneaky Steps, Stepping Stones, Copy Cat, Quick Draw, Sky Shot

## Files
- `server.js` room codes, QR, passes phone input to the TV
- `host.html`, `host.js` the TV: lobby, match flow, scores
- `world.js` light, sky, sea, props, particles; `chars.js` the twelve animals
- `kit.js` shared parts for the minigames (movement, bumping, bots, arenas)
- `game-tiledrop.js`, `games-a.js`, `games-b.js`, `games-c.js` the minigames
- `play.html`, `play.js` the phone controller; `sfx.js` sound effects (no music)
- `three.bundle.js` the 3D library (three.js, MIT licence)

To add a minigame: write it like the ones in `games-c.js`, add it to `GAMES` in `host.js`, and if it is a new file add the file name to `PUBLIC` in `server.js`.
For testing, the TV page takes `?demo=8` (bots, auto start), `?only=sumo,goal` (just those games) and `?speed=3`.
