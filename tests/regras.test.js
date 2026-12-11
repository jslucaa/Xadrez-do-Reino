// Confere o gerador de lances contra contagens conhecidas ("perft"). Uso: npm test
const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js')();

const perft = (s, d) => d === 0 ? 1 : E.legal(s).reduce((n, m) => n + perft(E.make(s, m), d - 1), 0);

function fen(texto) {
  const [pecas, vez, roque, ep] = texto.split(' ');
  const b = new Array(64).fill(0), cod = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 };
  pecas.split('/').forEach((linha, i) => {
    let x = 0;
    for (const c of linha) {
      if (/\d/.test(c)) x += +c;
      else b[(7 - i) * 8 + x++] = (c === c.toUpperCase() ? 1 : -1) * cod[c.toLowerCase()];
    }
  });
  let castle = 0;
  'KQkq'.split('').forEach((k, i) => { if (roque.includes(k)) castle |= 1 << i; });
  return { b, turn: vez === 'w' ? 1 : -1, castle, ep: ep === '-' ? -1 : ep.charCodeAt(0) - 97 + 8 * (ep[1] - 1), half: 0 };
}

test('posição inicial', () => assert.strictEqual(perft(E.start(), 4), 197281));
test('roque, capturas e promoções', () => assert.strictEqual(perft(fen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -'), 3), 97862));
test('en passant e cravadas', () => assert.strictEqual(perft(fen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'), 4), 43238));
