// Servidor do Xadrez do Reino: hospeda o jogo e arbitra partidas online.
// Uso: npm start   (porta 3000, ou a variável de ambiente PORT). Não precisa instalar nada.
const http = require('http');
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js')();

const RAIZ = path.join(__dirname, '..');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8' };
const salas = new Map();               // as partidas ficam na memória: reiniciar o servidor as apaga
const DIA = 24 * 60 * 60 * 1000;
const LETRA = '.pnbrqk';
const casa = s => 'abcdefgh'[s & 7] + ((s >> 3) + 1);
const uci = m => casa(m.from) + casa(m.to) + (m.promo ? LETRA[m.promo] : '');

function posicao(lances) {
  let s = E.start();
  for (const l of lances) s = E.make(s, E.legal(s).find(m => uci(m) === l));
  return s;
}
function responde(res, status, corpo) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(corpo));
}
function lerJson(req) {
  return new Promise((ok, erro) => {
    let t = '';
    req.on('data', d => { t += d; if (t.length > 20000) req.destroy(); });
    req.on('end', () => { try { ok(JSON.parse(t || '{}')); } catch (e) { erro(e); } });
    req.on('error', erro);
  });
}

http.createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    const arquivo = url === '/' ? '/index.html' : url;
    if (req.method === 'GET' && /^\/(index\.html|(css|js|assets)\/[\w\-/]+\.\w+)$/.test(arquivo)) {
      const caminho = path.join(RAIZ, arquivo);
      if (!fs.existsSync(caminho)) return responde(res, 404, { erro: 'Não encontrado.' });
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(caminho)] || 'application/octet-stream' });
      return fs.createReadStream(caminho).pipe(res);
    }
    if (url === '/api/ping') return responde(res, 200, { xadrez: true });

    if (url === '/api/salas' && req.method === 'POST') {
      const d = await lerJson(req);
      for (const [c, s] of salas) if (Date.now() - s.criado > DIA) salas.delete(c);
      if (salas.size > 500) return responde(res, 503, { erro: 'Servidor cheio. Tente mais tarde.' });
      let codigo;
      do codigo = Math.random().toString(36).slice(2, 7).toUpperCase(); while (salas.has(codigo) || codigo.length < 5);
      salas.set(codigo, { host: String(d.host), guest: null, corHost: d.corHost === 'b' ? 'b' : 'w',
        modo: d.modo === 'profissional' ? 'profissional' : 'iniciante', lances: [], criado: Date.now() });
      return responde(res, 200, { codigo });
    }

    const m = url.match(/^\/api\/salas\/([A-Z0-9]{5})(\/entrar|\/jogar)?$/);
    if (!m) return responde(res, 404, { erro: 'Não encontrado.' });
    const sala = salas.get(m[1]);
    if (!sala) return responde(res, 404, { erro: 'Sala não encontrada. Confira o código.' });
    // quem consulta a sala não recebe os identificadores secretos dos jogadores
    const publica = cid => ({ ...sala, host: sala.host === cid ? cid : 'ocupado', guest: !sala.guest ? null : sala.guest === cid ? cid : 'ocupado' });
    if (!m[2]) return responde(res, 200, publica());

    const d = await lerJson(req);
    const cid = String(d.cid || '');
    if (!cid) return responde(res, 400, { erro: 'Pedido incompleto.' });
    if (m[2] === '/entrar') {
      if (cid !== sala.host) {
        if (sala.guest && sala.guest !== cid) return responde(res, 409, { erro: 'Essa sala já tem dois jogadores.' });
        sala.guest = cid;
      }
      return responde(res, 200, publica(cid));
    }
    if (cid !== sala.host && cid !== sala.guest) return responde(res, 403, { erro: 'Você não está nesta partida.' });
    const cor = cid === sala.host ? sala.corHost : sala.corHost === 'w' ? 'b' : 'w';
    if (d.fim) { sala.fim = { venceu: cor === 'w' ? 'b' : 'w' }; return responde(res, 200, { ok: true }); }
    const lista = Array.isArray(d.lances) ? d.lances : [];
    if (lista.length === sala.lances.length && lista.every((l, i) => l === sala.lances[i])) return responde(res, 200, { ok: true });
    const novo = lista[sala.lances.length];
    const s = posicao(sala.lances);
    const valido = lista.length === sala.lances.length + 1 && sala.lances.every((l, i) => l === lista[i]) &&
      (s.turn === 1 ? 'w' : 'b') === cor && E.legal(s).some(x => uci(x) === novo);
    if (!valido || sala.fim) return responde(res, 409, { erro: 'Lance recusado.' });
    sala.lances.push(novo);
    return responde(res, 200, { ok: true });
  } catch (e) {
    responde(res, 400, { erro: 'Pedido inválido.' });
  }
}).listen(process.env.PORT || 3000, () => console.log('Xadrez do Reino em http://localhost:' + (process.env.PORT || 3000)));
