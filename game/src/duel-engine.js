// BotArena duel engine: 30 delivery orders, hidden bids, seat-swap replay.
// A bot is a function botDecideBid(visibleState) -> integer bid | null (pass).
export const COST_PER_UNIT = 3;
export const START_CAPACITY = 24;
export const ORDER_COUNT = 30;
export const SEAT_PRIORITY = 'Seat 1 (left) wins ties';

export function hashSeedString(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function seededRandom(seedText) {
  let a = hashSeedString(seedText) || 1;
  return function nextRandom() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function generateOrderSequence(seed) {
  const rnd = seededRandom('orders:' + seed);
  const orders = [];
  for (let i = 0; i < ORDER_COUNT; i++) {
    orders.push({ order: i + 1, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21) });
  }
  return orders;
}
export function isValidBid(bid, order, capacityLeft) {
  return Number.isInteger(bid) && bid > COST_PER_UNIT * order.size
    && bid <= order.ceiling && capacityLeft >= order.size;
}
function invalidReason(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return 'passed';
  if (!Number.isInteger(bid)) return 'bid not a whole number';
  if (capacityLeft < order.size) return 'not enough capacity';
  if (bid <= COST_PER_UNIT * order.size) return 'bid not above cost ' + COST_PER_UNIT * order.size;
  if (bid > order.ceiling) return 'bid above ceiling ' + order.ceiling;
  return '';
}

// One playing: seats[0] holds tie priority. Capacity resets to 24 for both.
export function playOnePlaying(botSeat1, botSeat2, orders, seed, playingIndex) {
  const bots = [botSeat1, botSeat2];
  const capacity = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const rounds = [];
  for (const order of orders) {
    const bids = bots.map((bot, seat) => {
      const visibleState = {
        orderIndex: order.order - 1, ordersLeft: ORDER_COUNT - order.order + 1,
        orderSize: order.size, priceCeiling: order.ceiling, costPerUnit: COST_PER_UNIT,
        cost: COST_PER_UNIT * order.size, ownCapacityLeft: capacity[seat],
        ownScore: score[seat], seat: seat + 1,
        random: seededRandom(seed + ':' + playingIndex + ':' + order.order + ':' + bot.id)(),
      };
      const bid = bot.botDecideBid(visibleState);
      return bid === undefined ? null : bid;
    });
    const valid = bids.map((bid, seat) => isValidBid(bid, order, capacity[seat]));
    let winnerSeat = null, reason;
    if (valid[0] && valid[1]) {
      if (bids[0] < bids[1]) { winnerSeat = 0; reason = 'lower valid bid wins (' + bids[0] + ' < ' + bids[1] + ')'; }
      else if (bids[1] < bids[0]) { winnerSeat = 1; reason = 'lower valid bid wins (' + bids[1] + ' < ' + bids[0] + ')'; }
      else { winnerSeat = 0; reason = 'equal bids ' + bids[0] + ' — ' + SEAT_PRIORITY; }
    } else if (valid[0] || valid[1]) {
      winnerSeat = valid[0] ? 0 : 1;
      const loser = 1 - winnerSeat;
      reason = 'only valid bid — rival ' + invalidReason(bids[loser], order, capacity[loser]);
    } else {
      reason = 'no valid bid — order goes to nobody';
    }
    let earned = 0;
    if (winnerSeat !== null) {
      earned = bids[winnerSeat] - COST_PER_UNIT * order.size;
      capacity[winnerSeat] -= order.size;
      score[winnerSeat] += earned;
    }
    rounds.push({
      order: order.order, size: order.size, ceiling: order.ceiling,
      cost: COST_PER_UNIT * order.size, bids, valid,
      bidNotes: bids.map((bid, seat) => valid[seat] ? 'valid' : invalidReason(bid, order, capacity[seat] + (winnerSeat === seat ? order.size : 0))),
      winnerSeat: winnerSeat === null ? null : winnerSeat + 1, earned, reason,
      capacityAfter: [...capacity], scoreAfter: [...score],
    });
  }
  return { seats: bots.map(b => b.id), seatNames: bots.map(b => b.name), rounds, totals: [...score] };
}

// Full duel: same order sequence played twice, seats swapped, capacity reset each playing.
export function runDuel(botA, botB, seed) {
  const orders = generateOrderSequence(seed);
  const playings = [
    playOnePlaying(botA, botB, orders, seed, 1),
    playOnePlaying(botB, botA, orders, seed, 2),
  ];
  const totalA = playings[0].totals[0] + playings[1].totals[1];
  const totalB = playings[0].totals[1] + playings[1].totals[0];
  const log = {
    format: 'botarena-duel-log/1', seed: String(seed),
    botA: { id: botA.id, name: botA.name }, botB: { id: botB.id, name: botB.name },
    rules: { orders: ORDER_COUNT, startCapacity: START_CAPACITY, costPerUnit: COST_PER_UNIT, seatPriority: SEAT_PRIORITY },
    orders, playings,
    totalScore: botA.id === botB.id ? { [botA.id]: totalA + totalB } : { [botA.id]: totalA, [botB.id]: totalB },
    result: totalA === totalB ? 'draw' : (totalA > totalB ? botA.id : botB.id),
  };
  log.logHash = duelLogHash(log);
  return log;
}
export function duelLogHash(log) {
  const { logHash, ...rest } = log;
  const text = JSON.stringify(rest);
  let h1 = 2166136261 >>> 0, h2 = 4242424242 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619);
    h2 = Math.imul(h2 ^ text.charCodeAt(i), 2246822519);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

// Round-robin: every pair, both seat orders, league points 3/1/0.
export function runRoundRobinLeaderboard(bots, seedBase) {
  const table = new Map(bots.map(b => [b.id, { id: b.id, name: b.name, played: 0, wins: 0, draws: 0, losses: 0, leaguePoints: 0, scoreSum: 0 }]));
  const duels = [];
  for (let i = 0; i < bots.length; i++) for (let j = 0; j < bots.length; j++) {
    if (i === j) continue;
    const log = runDuel(bots[i], bots[j], seedBase + '-' + bots[i].id + '-vs-' + bots[j].id);
    duels.push(log);
    for (const bot of [bots[i], bots[j]]) {
      const row = table.get(bot.id);
      row.played++; row.scoreSum += log.totalScore[bot.id];
      if (log.result === 'draw') { row.draws++; row.leaguePoints += 1; }
      else if (log.result === bot.id) { row.wins++; row.leaguePoints += 3; }
      else row.losses++;
    }
  }
  const rows = [...table.values()].map(r => ({ ...r, averageScore: +(r.scoreSum / r.played).toFixed(1) }))
    .sort((a, b) => b.leaguePoints - a.leaguePoints || b.averageScore - a.averageScore || a.name.localeCompare(b.name));
  return { rows, duels };
}

// Version X vs Y against the same opponents on the same seeds; list changed orders.
export function compareBotVersions(versionX, versionY, opponents, seedBase) {
  const matches = opponents.map(opp => {
    const seed = seedBase + '-vs-' + opp.id;
    const logX = runDuel(versionX, opp, seed);
    const logY = runDuel(versionY, opp, seed);
    const changedOrders = [];
    for (let p = 0; p < 2; p++) for (let r = 0; r < ORDER_COUNT; r++) {
      const rx = logX.playings[p].rounds[r], ry = logY.playings[p].rounds[r];
      const seatX = p === 0 ? 1 : 2; // version bot seat in its duel (A in playing 1, B in playing 2)
      const wonX = rx.winnerSeat === seatX, wonY = ry.winnerSeat === seatX;
      const earnX = wonX ? rx.earned : 0, earnY = wonY ? ry.earned : 0;
      if (wonX !== wonY || earnX !== earnY) {
        changedOrders.push({ opponent: opp.name, playing: p + 1, order: rx.order, size: rx.size, ceiling: rx.ceiling,
          xOutcome: wonX ? 'won +' + earnX : 'lost', yOutcome: wonY ? 'won +' + earnY : 'lost' });
      }
    }
    return { opponent: opp, seed, logX, logY,
      scoreX: logX.totalScore[versionX.id], scoreY: logY.totalScore[versionY.id],
      oppScoreX: logX.totalScore[opp.id], oppScoreY: logY.totalScore[opp.id], changedOrders };
  });
  const totalX = matches.reduce((s, m) => s + m.scoreX, 0);
  const totalY = matches.reduce((s, m) => s + m.scoreY, 0);
  return { versionX, versionY, matches, totalX, totalY, difference: totalY - totalX,
    changedOrders: matches.flatMap(m => m.changedOrders) };
}
