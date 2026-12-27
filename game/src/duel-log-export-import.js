// JSON export / import of a full duel log (developer page + replay from file).
import { duelLogHash, ORDER_COUNT } from './duel-engine.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 2);
}
export function downloadDuelLogJson(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'botarena-duel-' + log.seed + '-' + log.logHash + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
export function importDuelLogJson(text) {
  let log;
  try { log = JSON.parse(text); } catch { throw new Error('Not valid JSON.'); }
  if (!log || log.format !== 'botarena-duel-log/1') throw new Error('Missing format "botarena-duel-log/1".');
  if (!Array.isArray(log.orders) || log.orders.length !== ORDER_COUNT) throw new Error('Log must hold exactly 30 orders.');
  if (!Array.isArray(log.playings) || log.playings.length !== 2) throw new Error('Log must hold 2 playings (seat swap).');
  for (const p of log.playings) {
    if (!Array.isArray(p.rounds) || p.rounds.length !== ORDER_COUNT) throw new Error('Each playing must hold 30 rounds.');
  }
  if (duelLogHash(log) !== log.logHash) throw new Error('Log hash mismatch — file was changed after export.');
  return log;
}
