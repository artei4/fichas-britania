const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { db, DATA_DIR } = require('./db');

// Segredo da sessão: variável de ambiente ou um arquivo gerado na primeira execução.
function loadSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const f = path.join(DATA_DIR, 'secret.key');
  if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  return fs.readFileSync(f, 'utf8').trim();
}
const SECRET = loadSecret();
const COOKIE = 'nanatsu_sess';

function signSession(user) {
  return jwt.sign({ uid: user.id }, SECRET, { expiresIn: '30d' });
}

function userFromToken(token) {
  if (!token) return null;
  try {
    const { uid } = jwt.verify(token, SECRET);
    return db.prepare('SELECT id, username FROM users WHERE id = ?').get(uid) || null;
  } catch {
    return null;
  }
}

function setSessionCookie(res, user) {
  res.cookie(COOKIE, signSession(user), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 3600 * 1000,
  });
}

function requireAuth(req, res, next) {
  const user = userFromToken(req.cookies[COOKIE]);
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
