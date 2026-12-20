const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { db, DATA_DIR } = require('./db');

// Segredo da sessão: SESSION_SECRET, ou derivado do endereço secreto do banco
// (que já existe na Vercel), ou um arquivo gerado localmente.
function loadSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (dbUrl) return crypto.createHmac('sha256', 'britania-sessao').update(dbUrl).digest('hex');
  if (process.env.VERCEL) throw new Error('Defina a variável SESSION_SECRET no projeto da Vercel.');
  const f = path.join(DATA_DIR, 'secret.key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}
const SECRET = loadSecret();
const COOKIE = 'britania_sess';

async function userFromToken(token) {
  if (!token) return null;
  try {
    const { uid, v } = jwt.verify(token, SECRET);
    const user = await db.get('SELECT id, username, sessao FROM users WHERE id = ?', [uid]);
    // Login feito antes da última troca de senha não vale mais.
    if (!user || Number(v || 0) !== Number(user.sessao || 0)) return null;
    return { id: user.id, username: user.username };
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  res.cookie(COOKIE, jwt.sign({ uid: user.id, v: Number(user.sessao || 0) }, SECRET, { expiresIn: '30d' }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: !!process.env.VERCEL || process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 3600 * 1000,
  });
}

async function requireAuth(req, res, next) {
  const user = await userFromToken(req.cookies[COOKIE]);
  if (!user) return res.status(401).json({ error: 'Faça login para continuar.' });
  req.user = user;
  next();
}

function parseCookieHeader(header = '') {
  const out = {};
  header.split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

module.exports = { COOKIE, setSessionCookie, requireAuth, userFromToken, parseCookieHeader };
