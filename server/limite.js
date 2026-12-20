// Limite de tentativas (login, cadastro, esqueci a senha).
// Com Redis (REDIS_URL), o limite vale para todas as instâncias da Vercel; sem Redis, fica na memória.
const presence = require('./presence');

const local = new Map();

// Conta mais uma tentativa e diz se passou do limite na janela (em segundos).
async function excedeu(chave, max, janela) {
  const key = 'britania:limite:' + chave;
  const pub = presence.redis();
  if (pub?.isReady) {
    try {
      const [n] = await pub.multi().incr(key).expire(key, janela, 'NX').exec();
      return Number(n) > max;
    } catch {
      /* cai para a memória */
    }
  }
  const agora = Date.now();
  let r = local.get(key);
  if (!r || r.fim < agora) local.set(key, (r = { n: 0, fim: agora + janela * 1000 }));
  r.n += 1;
  if (local.size > 10000) for (const [k, v] of local) if (v.fim < agora) local.delete(k);
  return r.n > max;
}

async function limpar(chave) {
  const key = 'britania:limite:' + chave;
  local.delete(key);
  const pub = presence.redis();
  if (pub?.isReady) await pub.del(key).catch(() => {});
}

// IP de quem fez o pedido (na Vercel vem em x-real-ip / x-forwarded-for).
const ipDe = (req) =>
  String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket?.remoteAddress || '?').trim();

module.exports = { excedeu, limpar, ipDe };
