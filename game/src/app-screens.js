// BotArena screens: arena live duel, replay, leaderboard, version compare, developer.
import { runDuel, runRoundRobinLeaderboard, compareBotVersions, SEAT_PRIORITY } from './duel-engine.js';
import { BUILTIN_BOTS, BOT_VERSIONS, findBotById } from './bots-builtin.js';
import { exportDuelLogJson, downloadDuelLogJson, importDuelLogJson } from './duel-log-export-import.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const params = new URLSearchParams(location.search);
const state = {
  botA: params.get('a') || 'taktik', botB: params.get('b') || 'zufall-fix',
  seed: params.get('seed') || 'arena-42', log: null, step: 0, timer: null,
  replayStep: 12, versionX: 'taktik-v2', versionY: 'taktik-v1', compareSeed: 'compare-7',
};
state.log = runDuel(findBotById(state.botA), findBotById(state.botB), state.seed);

function botOptions(selected, bots = BUILTIN_BOTS) {
  return bots.map(b => `<option value="${b.id}"${b.id === selected ? ' selected' : ''}>${esc(b.name)}</option>`).join('');
}
function roundAt(log, step) { // step 1..60 -> {playing, round}
  const p = step <= 30 ? 0 : 1;
  return { playing: p, round: log.playings[p].rounds[(step - 1) % 30] };
}
function stageHtml(log, step) {
  const { playing, round } = step === 0
    ? { playing: 0, round: null } : roundAt(log, step);
  const seats = log.playings[playing].seats.map(findBotById);
  const cap = round ? round.capacityAfter : [24, 24];
  const score = round ? round.scoreAfter : [0, 0];
  const card = seat => {
    const bot = seats[seat], bid = round ? round.bids[seat] : null;
    const won = round && round.winnerSeat === seat + 1;
    return `<div class="botcard ${seat === 0 ? 'a' : 'b'}${won ? ' winner' : ''}">
      <div class="seat">SEAT ${seat + 1}${seat === 0 ? ' · TIE PRIORITY' : ''}</div>
      <div class="botname">${esc(bot.name)}</div><div class="tagline">${esc(bot.tagline)}</div>
      <div class="bigscore">${score[seat]}</div><div class="scorelabel">points this playing</div>
      <div class="capbar"><div class="capfill" style="width:${cap[seat] / 24 * 100}%"></div></div>
      <div class="captext">Capacity left: <b>${cap[seat]} / 24</b></div>
      <div class="bidchip${won ? ' win' : ''}"><small>HIDDEN BID REVEALED</small>${round ? (bid === null ? 'PASS' : bid + ' pts' + (round.valid[seat] ? '' : ' · invalid')) : '—'}</div>
    </div>`;
  };
  const order = round || log.orders[0];
  const verdict = !round ? 'Press play — both bots bid in secret, lowest valid bid wins.'
    : round.winnerSeat ? `${esc(seats[round.winnerSeat - 1].name)} wins order ${round.order} (+${round.earned} pts)`
    : `Order ${round.order}: no valid bid — nobody wins`;
  const pips = log.playings[playing].rounds.map((r, i) => {
    const done = step > playing * 30 + i;
    const cls = done ? (r.winnerSeat === 1 ? 'a' : r.winnerSeat === 2 ? 'b' : '') : '';
    const now = step === playing * 30 + i + 1 ? ' now' : '';
    return `<div class="pip ${cls}${now}">${r.order}</div>`;
  }).join('');
  const totalA = log.playings[0].totals[0] + log.playings[1].totals[1];
  const totalB = log.playings[0].totals[1] + log.playings[1].totals[0];
  return `<div class="stage">${card(0)}
    <div class="ordercard"><div class="num">PLAYING ${playing + 1} OF 2 · ORDER ${order.order} / 30</div>
      <div class="size">${order.size} unit${order.size === 1 ? '' : 's'}</div>
      <div class="ceil">price ceiling ${order.ceiling} pts</div>
      <div class="cost">cost ${3 * order.size} pts (3/unit) · valid bid: ${3 * order.size + 1}–${order.ceiling}</div>
      <div class="verdict${round && !round.winnerSeat ? ' none' : ''}">${esc(verdict)}</div>
      <div class="cost">${round ? esc(round.reason) : esc(SEAT_PRIORITY)}</div>
    </div>${card(1)}</div>
    <div class="pips">${pips}</div>
    <div class="meta"><span>Seed <b>${esc(log.seed)}</b></span><span>Log hash <b>${log.logHash}</b></span>
    <span>Same 30 orders twice, seats swapped, capacity resets to 24</span>
    <span>Final total: <b>${esc(log.botA.name)} ${totalA} — ${totalB} ${esc(log.botB.name)}</b>${log.result === 'draw' ? ' · draw' : ''}</span></div>`;
}

function renderArena() {
  $('#screen-arena').innerHTML = `
    <div class="controls">
      <div><label>Bot A</label><select id="selA">${botOptions(state.botA)}</select></div>
      <div><label>Bot B</label><select id="selB">${botOptions(state.botB)}</select></div>
      <div><label>Seed</label><input type="text" id="seedIn" value="${esc(state.seed)}" size="12"></div>
      <button class="btn" id="btnPlay">${state.timer ? 'Pause' : 'Play'}</button>
      <button class="btn ghost" id="btnBack">◀ Step back</button>
      <button class="btn ghost" id="btnFwd">Step forward ▶</button>
      <button class="btn ghost" id="btnRestart">Restart duel</button>
    </div><div id="stage">${stageHtml(state.log, state.step)}</div>`;
  const rebuild = () => {
    state.botA = $('#selA').value; state.botB = $('#selB').value; state.seed = $('#seedIn').value || 'arena-42';
    state.log = runDuel(findBotById(state.botA), findBotById(state.botB), state.seed);
    state.step = 0; stopTimer(); renderArena(); renderReplay(); renderDeveloper();
  };
  $('#selA').onchange = rebuild; $('#selB').onchange = rebuild; $('#seedIn').onchange = rebuild;
  $('#btnRestart').onclick = rebuild;
  $('#btnFwd').onclick = () => { state.step = Math.min(60, state.step + 1); renderArena(); };
  $('#btnBack').onclick = () => { state.step = Math.max(0, state.step - 1); renderArena(); };
  $('#btnPlay').onclick = () => {
    if (state.timer) { stopTimer(); renderArena(); return; }
    if (state.step >= 60) state.step = 0;
    state.timer = setInterval(() => {
      state.step = Math.min(60, state.step + 1);
      if (state.step >= 60) stopTimer();
      renderArena();
    }, 650);
    renderArena();
  };
}
function stopTimer() { if (state.timer) clearInterval(state.timer); state.timer = null; }

function renderReplay() {
  const log = state.log, step = Math.max(1, Math.min(60, state.replayStep));
  const { playing, round } = roundAt(log, step);
  const seats = log.playings[playing].seats.map(findBotById);
  const why = round.winnerSeat
    ? `${seats[round.winnerSeat - 1].name} won because: ${round.reason}. Earned ${round.bids[round.winnerSeat - 1]} − cost ${round.cost} = +${round.earned} pts, spent ${round.size} capacity.`
    : `Nobody won: ${round.reason}. Seat 1 ${round.bidNotes[0]}, Seat 2 ${round.bidNotes[1]}.`;
  $('#screen-replay').innerHTML = `
    <div class="seedhash"><small>REPLAY · SEED + DUEL-LOG HASH (same seed + bots = same log)</small>
      seed ${esc(log.seed)} · #${log.logHash}</div>
    <div class="controls">
      <button class="btn ghost" id="repBack">◀ Previous order</button>
      <button class="btn" id="repFwd">Next order ▶</button>
      <span class="sub" style="margin:0">Playing ${playing + 1} of 2 (seats ${playing ? 'swapped' : 'as drawn'}) · order ${round.order} of 30 · ${esc(log.botA.name)} vs ${esc(log.botB.name)}</span>
    </div>
    <div id="stage">${stageHtml(log, step)}</div>
    <div class="devstrip"><b>Why this order ended this way:</b> ${esc(why)}</div>`;
  $('#repBack').onclick = () => { state.replayStep = Math.max(1, step - 1); renderReplay(); };
  $('#repFwd').onclick = () => { state.replayStep = Math.min(60, step + 1); renderReplay(); };
}

function renderLeaderboard() {
  const { rows, duels } = runRoundRobinLeaderboard(BUILTIN_BOTS, 'league-2026');
  const cell = (x, y) => x === y ? '—' : (() => { const d = duels.find(d => d.botA.id === x && d.botB.id === y); return d.totalScore[x] + '–' + d.totalScore[y]; })();
  $('#screen-leaderboard').innerHTML = `
    <h2>Leaderboard — round-robin league</h2>
    <div class="sub">Every pair plays both seat orders (each duel = same 30 orders twice, seats swapped).
      League points: 3 per win, 1 per draw. Seed base “league-2026” — fully deterministic.</div>
    <table><tr><th>#</th><th>Bot</th><th>Style</th><th class="num">Played</th><th class="num">W</th>
      <th class="num">D</th><th class="num">L</th><th class="num">League pts</th><th class="num">Avg score</th></tr>
    ${rows.map((r, i) => `<tr><td class="${i === 0 ? 'rank1' : ''}">${i + 1}</td><td><b>${esc(r.name)}</b></td>
      <td>${esc(findBotById(r.id).tagline)}</td><td class="num">${r.played}</td><td class="num">${r.wins}</td>
      <td class="num">${r.draws}</td><td class="num">${r.losses}</td><td class="num"><b>${r.leaguePoints}</b></td>
      <td class="num">${r.averageScore}</td></tr>`).join('')}</table>
    <h2 style="margin-top:16px;font-size:22px">Head-to-head (row bot total – column bot total, both seat orders)</h2>
    <table><tr><th></th>${BUILTIN_BOTS.map(b => `<th class="num">vs ${esc(b.name)}</th>`).join('')}</tr>
    ${BUILTIN_BOTS.map(x => `<tr><td><b>${esc(x.name)}</b></td>${BUILTIN_BOTS.map(y => `<td class="num">${cell(x.id, y.id)}</td>`).join('')}</tr>`).join('')}</table>
    <div class="devstrip">Add your own bot on the <b>Developer</b> page: implement
      <code>botDecideBid(visibleState)</code> returning a bid or <code>null</code> to pass,
      then export/import full duel logs as JSON.</div>`;
}

function renderCompare() {
  const opponents = BUILTIN_BOTS.filter(b => !state.versionX.startsWith(b.id)).slice(0, 3);
  const cmp = compareBotVersions(findBotById(state.versionX), findBotById(state.versionY), opponents, state.compareSeed);
  $('#screen-compare').innerHTML = `
    <h2>Version comparison — same opponents, same seeds</h2>
    <div class="sub">Version X and Y each face the same three opponents on identical seeds;
      every order whose outcome changed is listed below.</div>
    <div class="controls">
      <div><label>Version X</label><select id="selX">${botOptions(state.versionX, BOT_VERSIONS)}</select></div>
      <div><label>Version Y</label><select id="selY">${botOptions(state.versionY, BOT_VERSIONS)}</select></div>
      <div><label>Seed base</label><input type="text" id="cmpSeed" value="${esc(state.compareSeed)}" size="12"></div>
    </div>
    <div class="diffbanner">
      <div class="diffcard"><div class="l">${esc(cmp.versionX.name)} total</div><div class="v" style="color:var(--amber)">${cmp.totalX}</div></div>
      <div class="diffcard"><div class="l">Difference Y − X</div><div class="v" style="color:${cmp.difference >= 0 ? 'var(--green)' : 'var(--red)'}">${cmp.difference >= 0 ? '+' : ''}${cmp.difference}</div></div>
      <div class="diffcard"><div class="l">${esc(cmp.versionY.name)} total</div><div class="v" style="color:var(--cyan)">${cmp.totalY}</div></div>
    </div>
    <table><tr><th>Opponent</th><th>Seed</th><th class="num">X score</th><th class="num">Y score</th><th class="num">Δ</th><th class="num">Changed orders</th></tr>
    ${cmp.matches.map(m => `<tr><td><b>${esc(m.opponent.name)}</b></td><td>${esc(m.seed)}</td>
      <td class="num">${m.scoreX}</td><td class="num">${m.scoreY}</td><td class="num">${m.scoreY - m.scoreX >= 0 ? '+' : ''}${m.scoreY - m.scoreX}</td>
      <td class="num">${m.changedOrders.length}</td></tr>`).join('')}</table>
    <h2 style="margin-top:16px;font-size:22px">Orders where the result changed (${cmp.changedOrders.length})</h2>
    <div class="changed"><table><tr><th>Opponent</th><th>Playing</th><th>Order</th><th>Size / ceiling</th><th>X outcome</th><th>Y outcome</th></tr>
    ${cmp.changedOrders.slice(0, 3).map(c => `<tr><td>${esc(c.opponent)}</td><td>${c.playing}</td><td>#${c.order}</td>
      <td>${c.size} units / ${c.ceiling} pts</td><td>${esc(c.xOutcome)}</td><td>${esc(c.yOutcome)}</td></tr>`).join('') ||
      '<tr><td colspan="6">No order changed outcome.</td></tr>'}</table></div>
    <div class="devstrip">Developer: a bot is <code>botDecideBid(visibleState) → bid | null</code> in
      <code>src/bots-builtin.js</code>; full duel logs export/import as JSON via
      <code>exportDuelLogJson</code> / <code>importDuelLogJson</code> on the Developer page.</div>`;
  $('#selX').onchange = e => { state.versionX = e.target.value; renderCompare(); };
  $('#selY').onchange = e => { state.versionY = e.target.value; renderCompare(); };
  $('#cmpSeed').onchange = e => { state.compareSeed = e.target.value || 'compare-7'; renderCompare(); };
}

function renderDeveloper() {
  $('#screen-developer').innerHTML = `
    <h2>Developer — write a bot, export &amp; import duel logs</h2>
    <div class="sub">A bot is one JavaScript function. It sees only the visible state and returns a
      whole-number bid or <code>null</code> to pass. Valid: bid &gt; cost (3/unit), ≤ ceiling, capacity enough.</div>
    <div class="cols"><div>
      <pre>// src/bots-builtin.js — the bot interface
export const myBot = {
  id: 'my-bot', name: 'MyBot',
  botDecideBid(visibleState) {
    // visibleState: { orderSize, priceCeiling, cost,
    //   ownCapacityLeft, ordersLeft, ownScore,
    //   seat, random }  // random: seeded 0..1
    if (visibleState.ownCapacityLeft
        &lt; visibleState.orderSize) return null; // pass
    return visibleState.cost + 2; // bid cost+2
  }
};
// Register it in BUILTIN_BOTS and it appears
// in the arena, replay and leaderboard.</pre>
      <div class="controls" style="margin-top:14px">
        <button class="btn" id="btnExport">Export duel log JSON</button>
        <button class="btn ghost" id="btnCopy">Copy to box</button>
      </div>
      <div class="sub">Current duel: ${esc(state.log.botA.name)} vs ${esc(state.log.botB.name)},
        seed ${esc(state.log.seed)}, hash #${state.log.logHash}</div>
    </div><div>
      <label style="font-weight:800;color:var(--mut)">IMPORT A DUEL LOG (paste JSON, hash is verified)</label>
      <textarea id="importBox" placeholder='{"format":"botarena-duel-log/1", ...}'></textarea>
      <div class="controls" style="margin-top:10px"><button class="btn" id="btnImport">Import &amp; open in replay</button></div>
      <div id="importMsg"></div>
    </div></div>`;
  $('#btnExport').onclick = () => downloadDuelLogJson(state.log);
  $('#btnCopy').onclick = () => { $('#importBox').value = exportDuelLogJson(state.log); };
  $('#btnImport').onclick = () => {
    try {
      state.log = importDuelLogJson($('#importBox').value);
      state.replayStep = 1; renderArena(); renderReplay(); showScreen('replay');
    } catch (err) { $('#importMsg').innerHTML = `<div class="err">${esc(err.message)}</div>`; }
  };
}

function showScreen(name) {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.screen === name));
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === 'screen-' + name));
}
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => showScreen(b.dataset.screen));
renderArena(); renderReplay(); renderLeaderboard(); renderCompare(); renderDeveloper();

// Screenshot / deep-link states: ?shot=arena|replay|leaderboard|compare
const shot = params.get('shot');
if (shot === 'arena') { state.step = 10; renderArena(); showScreen('arena'); }
else if (shot === 'replay') { state.replayStep = 12; renderReplay(); showScreen('replay'); }
else if (shot === 'leaderboard') showScreen('leaderboard');
else if (shot === 'compare') showScreen('compare');
else if (shot === 'developer') showScreen('developer');
