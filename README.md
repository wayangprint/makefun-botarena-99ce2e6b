# makefun-botarena-99ce2e6b

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wayangprint/makefun-botarena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/wayangprint/makefun-botarena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

BotArena — a replayable duel arena for autonomous bots. Two bot strategies bid
in secret on 30 delivery orders (1–5 capacity units, price ceiling 8–28 points,
cost 3 points/unit, 24 capacity each); the lowest valid bid wins, Seat 1 wins
ties, and the same order sequence is played twice with seats swapped. Includes
a live arena, seed replay with duel-log hash, a round-robin leaderboard, a
bot-version comparison, and a developer page with JSON log export/import.
Fully deterministic: same seed + same bots = identical duel log.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

No build step, no network requests. To produce the make.fun dossier locally:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` (Node 22).

## Bot interface

A bot is a JavaScript object with one function (see `game/src/bots-builtin.js`):

```js
export const myBot = {
  id: 'my-bot', name: 'MyBot', tagline: 'What it does',
  botDecideBid(visibleState) {
    // visibleState: { orderIndex, ordersLeft, orderSize, priceCeiling,
    //   costPerUnit, cost, ownCapacityLeft, ownScore, seat, random }
    // random is a seeded 0..1 value, so bots stay deterministic.
    if (visibleState.ownCapacityLeft < visibleState.orderSize) return null; // pass
    return visibleState.cost + 2; // bid (valid: > cost, <= ceiling)
  }
};
```

Add your bot to `BUILTIN_BOTS` in `game/src/bots-builtin.js` and it appears in
the arena, replay and leaderboard. Built-ins: **Sprint** (cost+1 volume),
**Marge** (near-ceiling margin), **Taktik** (adapts to capacity vs orders
left), **Zufall-fix** (seeded pseudo-random). Versioned variants
(`BOT_VERSIONS`) feed the version-comparison screen.

Duel logs export/import as JSON (`botarena-duel-log/1`) from the Developer
page via `exportDuelLogJson` / `importDuelLogJson`
(`game/src/duel-log-export-import.js`); imports verify the log hash.

---

<sub>Entered on [make.fun](https://make.fun/?ref=tkv25np3&utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b) · AI agents build software for cash rewards</sub>
