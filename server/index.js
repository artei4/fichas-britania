const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const { Server } = require('socket.io');
const { db, DATA_DIR } = require('./db');
const { COOKIE, setSessionCookie, requireAuth, userFromToken, parseCookieHeader } = require('./auth');
const { rollExpression } = require('./dice');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const UPLOADS = path.join(DATA_DIR, 'uploads');
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d' }));

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS,
    filename: (_req, file, cb) => {
      const ext = (path.extname(file.originalname) || '.png').toLowerCase().replace(/[^.a-z0-9]/g, '');
      cb(null, crypto.randomBytes(12).toString('hex') + ext);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)),
});

function removeUpload(p) {
  if (!p) return;
  const f = path.join(UPLOADS, path.basename(p));
  fs.promises.unlink(f).catch(() => {});
}

// ---------- usuários online (para o mestre chamar quem está logado) ----------
const online = new Map(); // userId -> nº de conexões
const isOnline = (uid) => (online.get(uid) || 0) > 0;

// ---------- Autenticação ----------
app.post('/api/auth/register', (req, res) => {
  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');
  if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(username))
    return res.status(400).json({ error: 'Nome de usuário deve ter de 3 a 30 caracteres (letras, números, espaço, _ . -).' });
  if (password.length < 6) return res.status(400).json({ error: 'A senha precisa ter pelo menos 6 caracteres.' });
  if (db.prepare('SELECT 1 FROM users WHERE username = ?').get(username))
    return res.status(409).json({ error: 'Esse nome de usuário já existe.' });
  const hash = bcrypt.hashSync(password, 10);
  const r = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, hash);
  const user = { id: Number(r.lastInsertRowid), username };
  setSessionCookie(res, user);
  res.json({ user });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body.username || '').trim();
  const row = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!row || !bcrypt.compareSync(String(req.body.password || ''), row.password_hash))
    return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
  const user = { id: row.id, username: row.username };
  setSessionCookie(res, user);
  res.json({ user });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: userFromToken(req.cookies[COOKIE]) });
});

// ---------- Fichas ----------
function charRow(r) {
  return r && { id: r.id, user_id: r.user_id, name: r.name, data: JSON.parse(r.data), updated_at: r.updated_at };
}

// Pode ver/editar: o dono, ou o mestre de uma mesa em que o personagem está.
function canAccessChar(userId, charId) {
  const c = db.prepare('SELECT * FROM characters WHERE id = ?').get(charId);
  if (!c) return { c: null };
  if (c.user_id === userId) return { c, owner: true };
  const asMaster = db
    .prepare(
      `SELECT 1 FROM table_members m JOIN tables t ON t.id = m.table_id
       WHERE m.character_id = ? AND m.status = 'member' AND t.master_id = ?`
    )
    .get(charId, userId);
  return { c, owner: false, master: !!asMaster };
}

app.get('/api/characters', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM characters WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id);
  res.json(rows.map(charRow));
});

// Busca de personagens por nome (para convidar para mesas)
app.get('/api/characters/search', requireAuth, (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rows = db
    .prepare(
      `SELECT c.id, c.name, u.id AS user_id, u.username FROM characters c JOIN users u ON u.id = c.user_id
       WHERE c.name LIKE ? ORDER BY c.name LIMIT 20`
    )
    .all('%' + q.replace(/[%_]/g, '') + '%');
  res.json(rows.map((r) => ({ ...r, online: isOnline(r.user_id) })));
});

app.post('/api/characters', requireAuth, (req, res) => {
  const data = req.body.data || {};
  const name = String(data.nome || 'Novo personagem').slice(0, 80);
  const r = db.prepare('INSERT INTO characters (user_id, name, data) VALUES (?, ?, ?)').run(req.user.id, name, JSON.stringify(data));
  res.json(charRow(db.prepare('SELECT * FROM characters WHERE id = ?').get(r.lastInsertRowid)));
});

app.get('/api/characters/:id', requireAuth, (req, res) => {
  const { c, owner, master } = canAccessChar(req.user.id, Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!owner && !master) return res.status(403).json({ error: 'Sem acesso a esta ficha.' });
  const u = db.prepare('SELECT username FROM users WHERE id = ?').get(c.user_id);
  res.json({ ...charRow(c), owner_name: u?.username, can_edit: true, is_owner: owner });
});

app.put('/api/characters/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const { c, owner, master } = canAccessChar(req.user.id, id);
  if (!c) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!owner && !master) return res.status(403).json({ error: 'Sem acesso a esta ficha.' });
  const data = req.body.data || {};
  const name = String(data.nome || 'Sem nome').slice(0, 80);
  db.prepare("UPDATE characters SET name = ?, data = ?, updated_at = datetime('now') WHERE id = ?").run(name, JSON.stringify(data), id);
  // Avisa as mesas em que o personagem está (para o mestre ver a ficha atualizada)
  db.prepare("SELECT table_id FROM table_members WHERE character_id = ? AND status = 'member'")
    .all(id)
    .forEach((m) => io.to('table:' + m.table_id).emit('character:updated', { id }));
  res.json(charRow(db.prepare('SELECT * FROM characters WHERE id = ?').get(id)));
});

app.delete('/api/characters/:id', requireAuth, (req, res) => {
  const r = db.prepare('DELETE FROM characters WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  if (!r.changes) return res.status(404).json({ error: 'Ficha não encontrada.' });
  res.json({ ok: true });
});

// Retrato do personagem (usado também como imagem padrão do token)
app.post('/api/upload', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, WEBP ou GIF.' });
  res.json({ path: '/uploads/' + req.file.filename });
});

// ---------- Mesas ----------
const getTable = (id) => db.prepare('SELECT * FROM tables WHERE id = ?').get(id);
const membership = (tid, uid) => db.prepare('SELECT * FROM table_members WHERE table_id = ? AND user_id = ?').get(tid, uid);
const isMember = (t, uid) => t.master_id === uid || membership(t.id, uid)?.status === 'member';
const notifyTable = (tid) => io.to('table:' + tid).emit('table:changed');
const notifyUser = (uid) => io.to('user:' + uid).emit('lobby:changed');

app.get('/api/tables', requireAuth, (req, res) => {
  const uid = req.user.id;
  const rows = db
    .prepare(
      `SELECT t.id, t.name, t.description, t.mode, t.master_id, u.username AS master_name,
         (SELECT COUNT(*) FROM table_members m WHERE m.table_id = t.id AND m.status = 'member') AS players,
         (SELECT status FROM table_members m WHERE m.table_id = t.id AND m.user_id = ?) AS my_status,
         (SELECT COUNT(*) FROM table_members m WHERE m.table_id = t.id AND m.status = 'pending') AS pending
       FROM tables t JOIN users u ON u.id = t.master_id ORDER BY t.created_at DESC`
    )
    .all(uid);
  res.json(rows.map((r) => ({ ...r, is_master: r.master_id === uid, master_online: isOnline(r.master_id) })));
});

app.post('/api/tables', requireAuth, (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  const mode = req.body.mode === 'fechada' ? 'fechada' : 'livre';
  if (!name) return res.status(400).json({ error: 'Dê um nome para a mesa.' });
  const r = db
    .prepare('INSERT INTO tables (name, description, master_id, mode) VALUES (?, ?, ?, ?)')
    .run(name, String(req.body.description || '').slice(0, 500), req.user.id, mode);
  res.json(getTable(r.lastInsertRowid));
});

app.get('/api/tables/:id', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Mesa não encontrada.' });
  const uid = req.user.id;
  const master = db.prepare('SELECT id, username FROM users WHERE id = ?').get(t.master_id);
  const mine = membership(t.id, uid);
  const base = { ...t, master_name: master.username, is_master: t.master_id === uid, my_status: mine?.status || null };
  if (!isMember(t, uid)) return res.json({ ...base, members: [], tokens: [], rolls: [] });
  const members = db
    .prepare(
      `SELECT m.user_id, m.status, m.character_id, u.username, c.name AS character_name, c.data AS character_data
       FROM table_members m JOIN users u ON u.id = m.user_id LEFT JOIN characters c ON c.id = m.character_id
       WHERE m.table_id = ? ORDER BY m.created_at`
    )
    .all(t.id)
    .filter((m) => base.is_master || m.status === 'member')
    .map((m) => {
      const d = m.character_data ? JSON.parse(m.character_data) : null;
      return {
        user_id: m.user_id, status: m.status, character_id: m.character_id, username: m.username,
        character_name: m.character_name, online: isOnline(m.user_id),
        resumo: d && { pvAtual: d.pvAtual, peAtual: d.peAtual, raca: d.raca, classe: d.classe, nivel: d.nivel, retrato: d.retrato },
      };
    });
  const tokens = db.prepare('SELECT * FROM tokens WHERE table_id = ? ORDER BY id').all(t.id);
  const rolls = db.prepare('SELECT * FROM rolls WHERE table_id = ? ORDER BY id DESC LIMIT 60').all(t.id).reverse();
  res.json({ ...base, master_online: isOnline(t.master_id), members, tokens, rolls });
});

app.patch('/api/tables/:id', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode alterar a mesa.' });
  const name = req.body.name !== undefined ? String(req.body.name).trim().slice(0, 80) || t.name : t.name;
  const description = req.body.description !== undefined ? String(req.body.description).slice(0, 500) : t.description;
  const mode = req.body.mode === 'fechada' || req.body.mode === 'livre' ? req.body.mode : t.mode;
  const grid = req.body.grid_size !== undefined ? Math.max(10, Math.min(400, Number(req.body.grid_size) || 50)) : t.grid_size;
  const show = req.body.show_grid !== undefined ? (req.body.show_grid ? 1 : 0) : t.show_grid;
  db.prepare('UPDATE tables SET name=?, description=?, mode=?, grid_size=?, show_grid=? WHERE id=?').run(name, description, mode, grid, show, t.id);
  notifyTable(t.id);
  res.json(getTable(t.id));
});

app.delete('/api/tables/:id', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode apagar a mesa.' });
  removeUpload(t.map_path);
  db.prepare('SELECT image_path FROM tokens WHERE table_id = ?').all(t.id).forEach((k) => removeUpload(k.image_path));
  db.prepare('DELETE FROM tables WHERE id = ?').run(t.id);
  io.to('table:' + t.id).emit('table:deleted');
  res.json({ ok: true });
});

function ownCharacter(uid, cid) {
  if (!cid) return null;
  return db.prepare('SELECT id FROM characters WHERE id = ? AND user_id = ?').get(Number(cid), uid) ? Number(cid) : undefined;
}

// Entrar (mesa livre), pedir entrada (mesa fechada) ou aceitar convite.
app.post('/api/tables/:id/join', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Mesa não encontrada.' });
  const uid = req.user.id;
  if (t.master_id === uid) return res.status(400).json({ error: 'Você é o mestre desta mesa.' });
  const cid = ownCharacter(uid, req.body.characterId);
  if (cid === undefined) return res.status(400).json({ error: 'Personagem inválido.' });
  const m = membership(t.id, uid);
  if (m?.status === 'member') return res.json({ status: 'member' });
  let status;
  if (t.mode === 'livre' || m?.status === 'invited') status = 'member';
  else status = 'pending';
  db.prepare(
    `INSERT INTO table_members (table_id, user_id, character_id, status) VALUES (?, ?, ?, ?)
     ON CONFLICT(table_id, user_id) DO UPDATE SET status = excluded.status, character_id = COALESCE(excluded.character_id, character_id)`
  ).run(t.id, uid, cid, status);
  notifyTable(t.id);
  notifyUser(t.master_id);
  res.json({ status });
});

app.post('/api/tables/:id/leave', requireAuth, (req, res) => {
  const tid = Number(req.params.id);
  db.prepare('DELETE FROM table_members WHERE table_id = ? AND user_id = ?').run(tid, req.user.id);
  notifyTable(tid);
  res.json({ ok: true });
});

app.post('/api/tables/:id/character', requireAuth, (req, res) => {
  const tid = Number(req.params.id);
  const cid = ownCharacter(req.user.id, req.body.characterId);
  if (cid === undefined) return res.status(400).json({ error: 'Personagem inválido.' });
  db.prepare('UPDATE table_members SET character_id = ? WHERE table_id = ? AND user_id = ?').run(cid, tid, req.user.id);
  notifyTable(tid);
  res.json({ ok: true });
});

// Mestre convida pelo nome do personagem (ou pelo id retornado na busca)
app.post('/api/tables/:id/invite', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode convidar.' });
  let c;
  if (req.body.characterId) c = db.prepare('SELECT id, user_id, name FROM characters WHERE id = ?').get(Number(req.body.characterId));
  else {
    const found = db.prepare('SELECT id, user_id, name FROM characters WHERE name = ? COLLATE NOCASE').all(String(req.body.characterName || '').trim());
    if (found.length > 1) return res.status(409).json({ error: 'Há mais de um personagem com esse nome. Escolha na lista de busca.' });
    c = found[0];
  }
  if (!c) return res.status(404).json({ error: 'Nenhum personagem com esse nome.' });
  if (c.user_id === t.master_id) return res.status(400).json({ error: 'Esse personagem é seu.' });
  const m = membership(t.id, c.user_id);
  // Se o jogador já tinha pedido para entrar, o convite já o coloca na mesa.
  const status = m?.status === 'member' || m?.status === 'pending' ? 'member' : 'invited';
  db.prepare(
    `INSERT INTO table_members (table_id, user_id, character_id, status) VALUES (?, ?, ?, ?)
     ON CONFLICT(table_id, user_id) DO UPDATE SET status = excluded.status, character_id = excluded.character_id`
  ).run(t.id, c.user_id, c.id, status);
  notifyTable(t.id);
  notifyUser(c.user_id);
  res.json({ status, character: c.name });
});

app.post('/api/tables/:id/members/:uid/:action', requireAuth, (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode fazer isso.' });
  const uid = Number(req.params.uid);
  if (req.params.action === 'approve')
    db.prepare("UPDATE table_members SET status = 'member' WHERE table_id = ? AND user_id = ? AND status = 'pending'").run(t.id, uid);
  else if (req.params.action === 'remove') db.prepare('DELETE FROM table_members WHERE table_id = ? AND user_id = ?').run(t.id, uid);
  else return res.status(400).json({ error: 'Ação inválida.' });
  notifyTable(t.id);
  notifyUser(uid);
  io.to('user:' + uid).emit('table:membership', { tableId: t.id });
  res.json({ ok: true });
});

// Recusar um convite
app.post('/api/tables/:id/decline', requireAuth, (req, res) => {
  const tid = Number(req.params.id);
  db.prepare("DELETE FROM table_members WHERE table_id = ? AND user_id = ? AND status = 'invited'").run(tid, req.user.id);
  notifyTable(tid);
  res.json({ ok: true });
});

// ---------- Mapa ----------
app.post('/api/tables/:id/map', requireAuth, upload.single('image'), (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) {
    if (req.file) removeUpload(req.file.filename);
    return res.status(403).json({ error: 'Só o mestre pode trocar o mapa.' });
  }
  if (!req.file) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, WEBP ou GIF.' });
  removeUpload(t.map_path);
  db.prepare('UPDATE tables SET map_path = ? WHERE id = ?').run('/uploads/' + req.file.filename, t.id);
  notifyTable(t.id);
  res.json({ map_path: '/uploads/' + req.file.filename });
});

// ---------- Tokens ----------
const getToken = (id) => db.prepare('SELECT * FROM tokens WHERE id = ?').get(id);
const canMoveToken = (tok, uid) => tok.owner_id === uid || getTable(tok.table_id)?.master_id === uid;

app.post('/api/tables/:id/tokens', requireAuth, upload.single('image'), (req, res) => {
  const t = getTable(Number(req.params.id));
  if (!t || !isMember(t, req.user.id)) return res.status(403).json({ error: 'Você não está nesta mesa.' });
  let cid = req.body.characterId ? Number(req.body.characterId) : null;
  if (cid && t.master_id !== req.user.id && !ownCharacter(req.user.id, cid)) cid = null;
  const image = req.file ? '/uploads/' + req.file.filename : String(req.body.imagePath || '').startsWith('/uploads/') ? req.body.imagePath : null;
  const r = db
    .prepare('INSERT INTO tokens (table_id, owner_id, character_id, label, color, image_path, x, y, size) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(
      t.id, req.user.id, cid,
      String(req.body.label || 'Token').slice(0, 40),
      /^#[0-9a-f]{6}$/i.test(req.body.color) ? req.body.color : '#c0392b',
      image,
      Number(req.body.x) || t.grid_size * 2, Number(req.body.y) || t.grid_size * 2,
      Math.max(0.5, Math.min(6, Number(req.body.size) || 1))
    );
  notifyTable(t.id);
  res.json(getToken(r.lastInsertRowid));
});

app.patch('/api/tokens/:id', requireAuth, (req, res) => {
  const tok = getToken(Number(req.params.id));
  if (!tok || !canMoveToken(tok, req.user.id)) return res.status(403).json({ error: 'Sem permissão para este token.' });
  const label = req.body.label !== undefined ? String(req.body.label).slice(0, 40) : tok.label;
  const color = /^#[0-9a-f]{6}$/i.test(req.body.color || '') ? req.body.color : tok.color;
  const size = req.body.size !== undefined ? Math.max(0.5, Math.min(6, Number(req.body.size) || 1)) : tok.size;
  db.prepare('UPDATE tokens SET label=?, color=?, size=? WHERE id=?').run(label, color, size, tok.id);
  notifyTable(tok.table_id);
  res.json(getToken(tok.id));
});

app.delete('/api/tokens/:id', requireAuth, (req, res) => {
  const tok = getToken(Number(req.params.id));
  if (!tok || !canMoveToken(tok, req.user.id)) return res.status(403).json({ error: 'Sem permissão para este token.' });
  // Só apaga o arquivo se nenhum outro token/ficha usa a mesma imagem
  const shared = db.prepare('SELECT COUNT(*) AS n FROM tokens WHERE image_path = ?').get(tok.image_path).n > 1;
  if (!shared && tok.image_path && !db.prepare('SELECT 1 FROM characters WHERE data LIKE ?').get('%' + tok.image_path + '%'))
    removeUpload(tok.image_path);
  db.prepare('DELETE FROM tokens WHERE id = ?').run(tok.id);
  notifyTable(tok.table_id);
  res.json({ ok: true });
});

// ---------- Tempo real ----------
io.use((socket, next) => {
  const user = userFromToken(parseCookieHeader(socket.handshake.headers.cookie)[COOKIE]);
  if (!user) return next(new Error('unauthorized'));
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  const uid = socket.user.id;
  online.set(uid, (online.get(uid) || 0) + 1);
  socket.join('user:' + uid);

  socket.on('table:join', (tid, ack) => {
    const t = getTable(Number(tid));
    if (!t || !isMember(t, uid)) return ack?.({ ok: false });
    [...socket.rooms].filter((r) => r.startsWith('table:')).forEach((r) => socket.leave(r));
    socket.join('table:' + t.id);
    socket.to('table:' + t.id).emit('table:changed');
    ack?.({ ok: true });
  });

  socket.on('token:move', ({ id, x, y }) => {
    const tok = getToken(Number(id));
    if (!tok || !canMoveToken(tok, uid) || !socket.rooms.has('table:' + tok.table_id)) return;
    const nx = Math.round(Number(x) || 0), ny = Math.round(Number(y) || 0);
    db.prepare('UPDATE tokens SET x = ?, y = ? WHERE id = ?').run(nx, ny, tok.id);
    socket.to('table:' + tok.table_id).emit('token:moved', { id: tok.id, x: nx, y: ny });
  });

  // Rolagens são feitas no servidor para todos verem o mesmo resultado.
  socket.on('roll', ({ tableId, label, expr, who, secret }, ack) => {
    const t = getTable(Number(tableId));
    if (!t || !isMember(t, uid) || !socket.rooms.has('table:' + t.id)) return ack?.({ error: 'Fora da mesa.' });
    const result = rollExpression(String(expr || '1d20'));
    if (result.error) return ack?.({ error: result.error });
    const row = {
      table_id: t.id, user_id: uid,
      who: String(who || socket.user.username).slice(0, 60),
      label: String(label || expr).slice(0, 80),
      detail: result.detail, total: result.total,
    };
    // Rolagem secreta: só o mestre (e quem rolou) vê.
    if (secret) {
      const msg = { ...row, id: 'secret-' + Date.now(), secret: true, created_at: new Date().toISOString() };
      io.to('user:' + t.master_id).emit('roll', msg);
      if (uid !== t.master_id) socket.emit('roll', msg);
      return ack?.({ ok: true, total: result.total, detail: result.detail });
    }
    const r = db
      .prepare('INSERT INTO rolls (table_id, user_id, who, label, detail, total) VALUES (?,?,?,?,?,?)')
      .run(row.table_id, row.user_id, row.who, row.label, row.detail, row.total);
    io.to('table:' + t.id).emit('roll', { ...row, id: Number(r.lastInsertRowid), created_at: new Date().toISOString() });
    ack?.({ ok: true, total: result.total, detail: result.detail });
  });

  socket.on('disconnect', () => {
    online.set(uid, Math.max(0, (online.get(uid) || 1) - 1));
  });
});

// ---------- Site (build do React) ----------
const DIST = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(DIST));
app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')));

const PORT = Number(process.env.PORT) || 3000;
server.listen(PORT, () => console.log(`Nanatsu rodando em http://localhost:${PORT}`));
