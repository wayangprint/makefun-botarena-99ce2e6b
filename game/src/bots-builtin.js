// Built-in deterministic bots. Bot interface: botDecideBid(visibleState)
// receives {orderSize, priceCeiling, cost, ownCapacityLeft, ordersLeft, random, ...}
// and returns a whole-number bid, or null to pass.
export function clampBid(bid, state) {
  if (state.ownCapacityLeft < state.orderSize) return null;
  const lo = state.cost + 1;
  if (lo > state.priceCeiling) return null;
  return Math.max(lo, Math.min(state.priceCeiling, Math.round(bid)));
}
export const sprintBot = { id: 'sprint', name: 'Sprint', tagline: 'Bids cost+1, wins volume, skips big orders',
  botDecideBid(state) { return state.orderSize > 3 ? null : clampBid(state.cost + 1, state); } };
export const margeBot = { id: 'marge', name: 'Marge', tagline: 'Bids near the ceiling, margin over volume',
  botDecideBid(state) { return clampBid(state.priceCeiling - 1, state); } };
export function makeTaktikBot(id, name, reservePerOrder, aggression) {
  return { id, name, tagline: 'Adapts to capacity left vs orders left',
    botDecideBid(state) {
      const slack = state.ownCapacityLeft - reservePerOrder * state.ordersLeft;
      const room = state.priceCeiling - state.cost;
      if (room <= 0) return null;
      // Tight capacity -> demand more margin; late game with slack -> bid low to spend it.
      const share = slack < 0 ? 0.75 : (state.ordersLeft <= 6 ? 0.15 : aggression);
      return clampBid(state.cost + Math.max(1, Math.round(room * share)), state);
    } };
}
export const taktikBot = makeTaktikBot('taktik', 'Taktik', 0.8, 0.4);
export const zufallFixBot = { id: 'zufall-fix', name: 'Zufall-fix', tagline: 'Seeded pseudo-random bids, fully replayable',
  botDecideBid(state) {
    if (state.random < 0.15) return null;
    const room = state.priceCeiling - state.cost;
    return clampBid(state.cost + 1 + Math.floor(state.random * Math.max(1, room)), state);
  } };
export const BUILTIN_BOTS = [sprintBot, margeBot, taktikBot, zufallFixBot];
// Versioned variants for the version-comparison screen.
export const BOT_VERSIONS = [
  makeTaktikBot('taktik-v1', 'Taktik v1', 0.8, 0.55),
  makeTaktikBot('taktik-v2', 'Taktik v2', 0.55, 0.3),
  { id: 'sprint-v1', name: 'Sprint v1', tagline: 'cost+2, takes every size',
    botDecideBid(state) { return clampBid(state.cost + 2, state); } },
  { id: 'sprint-v2', name: 'Sprint v2', tagline: 'cost+1, skips size 5',
    botDecideBid(state) { return state.orderSize > 4 ? null : clampBid(state.cost + 1, state); } },
  { id: 'marge-v1', name: 'Marge v1', tagline: 'ceiling-2',
    botDecideBid(state) { return clampBid(state.priceCeiling - 2, state); } },
  { id: 'marge-v2', name: 'Marge v2', tagline: 'ceiling-4, passes thin orders',
    botDecideBid(state) { return state.priceCeiling - state.cost < 5 ? null : clampBid(state.priceCeiling - 4, state); } },
];
export function findBotById(id) {
  return [...BUILTIN_BOTS, ...BOT_VERSIONS].find(b => b.id === id) || BUILTIN_BOTS[0];
}
