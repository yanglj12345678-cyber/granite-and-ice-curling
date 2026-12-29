# Granite & Ice — Championship Curling

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yanglj12345678-cyber/granite-and-ice-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yanglj12345678-cyber/granite-and-ice-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

An original top-down curling game that plays offline in a desktop browser.
Draw to the button, guard your shot rock, peel the rival out of the house,
and sweep hard to bend the line when it matters.

## Play

Serve `game/` with any static file server and open `index.html`, or open
`game/index.html` directly in Chrome. No network requests, no build step.

- Mouse aims; hold and release the mouse to set the throw weight
- `Q` / `E` chooses the curl direction; arrow keys fine-tune aim and weight
- Hold `SPACE` or the mouse while the stone slides to sweep: farther, straighter
- `M` mutes the rink sounds; `R` returns to the title screen

Modes: vs the rival skip (Club / League / Championship) or 2-player hotseat.
Four ends (six on Championship), eight stones per team per end, the hammer
throws last and passes to the team scored against; a blank end keeps it.

## Layout

- `game/` — the playable game (`index.html` plus ES modules in `game/src/`)
- `screenshots/` — four real renders of the game
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

Run the hand-in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
(Node 22.18 or later).
