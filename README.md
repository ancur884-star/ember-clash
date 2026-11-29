# ember-clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ancur884-star/ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ancur884-star/ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH — a two-player fighting game.** Kira, the Ember Knight, faces Bram,
the Storm Brawler, on a dusk rooftop arena. Best of 3 rounds, first to 2, with a
60-second timer. Jab, kick, heavy, and a meter-burning special energy wave — with
block, jump attacks, hitstop, KO slow-mo, and a match winner at the end. The
fighters, stage, sounds, and music are all original, drawn and synthesised by hand
for this game (no library, no borrowed art).

Bounty: [https://make.fun/bounty/best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). Pick 2 PLAYERS or VS CPU on the title screen, then
START FIGHT.

- **P1** — A/D move, W jump, S block (hold), F jab, G kick, H heavy, T special
- **P2** — Arrow keys move/jump/block, J jab, K kick, L heavy, U special
- **Mouse** — title buttons (2 PLAYERS / VS CPU / START FIGHT) and match-end
  buttons (REMATCH / MENU). Enter confirms, P pauses, M mutes.
- **Goal** — drain the other fighter's health bar. Block to take chip damage
  only; specials cost half a meter and fire an energy wave across the stage.
  First to 2 rounds takes the match.

## Run it

```sh
node serve.ts --port 8080   # play at http://localhost:8080
```

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand the entry in
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=8k4ydjf8&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
