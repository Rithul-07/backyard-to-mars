# Backyard to Mars

**Play: https://rithul-07.github.io/backyard-to-mars/**

A tiny 3D rocket tycoon that runs in the browser, on desktop or phone. Build a rocket company in your
garage, fix your supply chain's bottleneck, and beat three rival companies to a colony on Mars.
Your score is the time it took. The end screen has a **Post it on X** button that fills in a post
with your time.

## How it plays

- **Chain:** Scrapyard → metal → Machine Shop → parts; Fuel Refinery → fuel. Later you unlock the
  Avionics Lab, Mini Reactor and Hab Factory. Solar and reactors supply power.
- **Bottleneck:** the HUD names what's holding your next launch back, and the hotbar flashes the
  building that would fix it.
- **Founder boost:** whatever you stand next to runs at double speed, so you keep walking to the
  bottleneck.
- **Neighbours:** buildings placed beside the right partner work faster (Shop by Scrapyards, Refinery
  by Solar, Avionics by Shops, Habs by Avionics, Solar by Solar), up to +75%. The ghost turns blue
  on a bonus tile.
- **Research:** 8 permanent upgrades, such as Bulk Smelting, Better Welds and Reusable Boosters.
- **Contracts:** clients offer cash for resources against a timer. Selling slows your launch, so you
  have to choose.
- **Launches:** six missions, from Sounding Rocket to Mars Colony Ship. Each shows its risk, and test
  fire burns fuel to halve it. A failure explodes, and you salvage 40%.
- **Race and events:** rivals advance on their own, and news events give you two-option choices.
- **Daily challenge:** the same events, rival luck and launch rolls for everyone, plus a twist of the
  day. Shared posts say "Daily #N".
- **A living town:** roads, houses, walkers and trucks around the plot. The town grows with your company.
- **Coin bubbles:** they float up on empty tiles. Walk into one or click it to collect the cash.
- **While you were away:** come back to a saved run and your crew has sold spare stock for up to 30
  minutes (never in the daily).
- **Market headlines** scroll along the bottom. Some of them change prices for a minute: cheaper
  buildings, bigger payouts, busier refineries.
- **15 achievements**, a five-minute day/night cycle, music, and a cinematic camera that follows
  each launch.
- **Bright cartoon look** on the web with Kenney's 3D models. In Game Vibes it follows your desktop
  theme and draws its own shapes.

## Controls

| Keyboard | Touch | Action |
|---|---|---|
| WASD / arrows (Shift runs) | joystick | walk |
| 1–7, then Space / click | tap the bar, then tap a tile | build |
| E / click | tap a building twice | upgrade |
| L | Launch | launch |
| U · T · C · R · K | buttons | pad upgrade · test fire · mission · research · deliver contract |
| Esc | Pause | pause |

## Files

| Path | What it is |
|---|---|
| `~/Games/vibes/backyard-to-mars/index.html` | The game (source of truth). Also plays in Omarchy's Game Vibes |
| `build_web.py` | Builds `docs/` from the game: three.js and its GLTF loader from jsDelivr, the models, the font, share-card and SEO tags |
| `assets/models/` | Kenney 3D models (CC0), from Kenney's starter kits on GitHub |
| `assets/fonts/` | Fredoka (SIL Open Font License, see `OFL.txt`) |
| `docs/` | The hosted site (GitHub Pages serves this folder) |
| `assets/og.png` | The 1200×630 share card shown when the link is posted on X |
| `tests/test_build_web.py` | Tests for the build step |

Update the live site after editing the game:

```bash
python3 build_web.py && git add -A && git commit -m "Update game" && git push
```

Run the tests with `uv run --with pytest pytest -q tests`.

Make the itch.io upload (a zip with `index.html` at the top; the cover and screenshots are in `itch/`):

```bash
python3 build_web.py && rm -f itch/backyard-to-mars-itch.zip && (cd docs && zip -qr ../itch/backyard-to-mars-itch.zip . -x .nojekyll)
```

## The plot, the pad and the founder

The plot is 18×18 tiles. Saves from the old 14×14 plot (save `v` 1) move into it on load: tile (i, j) becomes
(i + 2, j + 4), so the HQ stays put and nothing lands on the bigger 3×3 launch pad.
The pad picks up kit as it's upgraded: fuel tanks (Lv 2), a water tower (3), more floodlights (4),
lightning masts (5) and the company flag (6).
The founder is an original chibi character (hoodie in the founder colour, headset, mini jetpack), drawn in code.

## Online leaderboard

Wins post their time to a free Cloudflare Worker with a D1 (SQLite) database, in `leaderboard/`.
There are two boards: today's daily challenge and all-time. Each browser gets a random player id, with no accounts.
Test runs (`#seed`, `#debug`) never post. A free-play run that collected offline earnings stays off all-time.
The Game Vibes copy never talks to a server: only the web build sets `LEADERBOARD_URL` (in `build_web.py`).
`#lb=<url>` points any copy at another leaderboard, for testing.

```bash
cd leaderboard
npm test                                                         # unit tests for the rules
npx wrangler d1 execute backyard-to-mars --local --file=schema.sql && npm run dev   # local copy on :8787
npx wrangler deploy                                              # ship a change to the Worker
```

## Balance

A scripted bot that never uses the founder boost or contracts reaches Mars in about 10–11.5 minutes.
The leading rival finishes at about 14, so the race is close.

## Debug

`#debug` shows FPS and exposes `window.__g` (state, `step(seconds)`, build and launch helpers).
`#debug&stress`, `&stress=launch`, `&stress=fail` and `&night` jump to a full late-game base.
`#seed=1` replays the same run and never touches your save or achievements.

## Credits

3D models: [Kenney](https://kenney.nl) (CC0), from the City Builder, 3D Platformer and Racing starter
kits. Font: [Fredoka](https://github.com/google/fonts/tree/main/ofl/fredoka) (SIL OFL 1.1).
