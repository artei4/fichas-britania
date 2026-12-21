// Quem está online e o adaptador do Socket.IO.
// Com REDIS_URL (Upstash na Vercel): várias instâncias da função compartilham salas e presença pelo Redis.
// Sem Redis: tudo fica na memória do próprio servidor.
const REDIS_URL = process.env.REDIS_URL || process.env.KV_URL;

const local = new Map();
let pub = null;
let pronto = Promise.resolve();

if (REDIS_URL) {
  const { createClient } = require('redis');
  pub = createClient({ url: REDIS_URL });
  pub.on('error', (e) => console.error('redis', e.message));
}

function attachAdapter(io) {
  if (!pub) return;
  const { createAdapter } = require('@socket.io/redis-adapter');
  const sub = pub.duplicate();
  sub.on('error', (e) => console.error('redis sub', e.message));
  const ligado = Promise.all([pub.connect(), sub.connect()])
    .then(() => io.adapter(createAdapter(pub, sub)))
    .catch((e) => console.error('Falha ao conectar no Redis:', e.message));
  // Trocar o adaptador esvazia as salas: quem conecta antes disso pararia de receber as novidades.
  // Por isso as conexões esperam o Redis (no máximo 5 s, para o site não travar se ele estiver fora do ar).
  pronto = Promise.race([ligado, new Promise((r) => setTimeout(r, 5000).unref())]);
}

const key = (uid) => 'britania:online:' + uid;

async function connect(uid) {
  local.set(uid, (local.get(uid) || 0) + 1);
  if (pub?.isReady) await pub.multi().incr(key(uid)).expire(key(uid), 6 * 3600).exec().catch(() => {});
}

async function disconnect(uid) {
  local.set(uid, Math.max(0, (local.get(uid) || 1) - 1));
  if (pub?.isReady) await pub.decr(key(uid)).catch(() => {});
}

async function onlineMany(uids) {
  const ids = [...new Set(uids)];
  if (pub?.isReady && ids.length) {
    try {
      const vals = await pub.mGet(ids.map(key));
      return new Set(ids.filter((_, i) => Number(vals[i]) > 0));
    } catch {
      /* cai para a memória */
    }
  }
  return new Set(ids.filter((id) => (local.get(id) || 0) > 0));
}

module.exports = { attachAdapter, pronto: () => pronto, connect, disconnect, onlineMany, redis: () => pub };
