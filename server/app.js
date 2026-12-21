// Aplicação (API + tempo real). Usada tanto no computador (server/index.js) quanto na Vercel (api/index.js).
const express = require('express');
const http = require('http');
const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const { Server } = require('socket.io');
const { db, insert } = require('./db');
const { COOKIE, setSessionCookie, requireAuth, userFromToken, parseCookieHeader } = require('./auth');
const { rollExpression } = require('./dice');
const { saveImage, removeImage, readImage, isOurImage, UPLOADS, BLOB } = require('./storage');
const presence = require('./presence');
const { sendMail, resetEmail } = require('./mailer');
const { excedeu, limpar, ipDe } = require('./limite');

const SOCKET_PATH = '/api/socket.io';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { path: SOCKET_PATH, transports: ['websocket'] });
presence.attachAdapter(io);

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
// Instância recém-ligada: espera o Redis conectar, senão os avisos ao vivo deste pedido não chegam às outras instâncias.
app.use('/api', async (_req, _res, next) => {
  await presence.pronto();
  next();
});
if (!BLOB) app.use('/uploads', express.static(UPLOADS, { maxAge: '7d' }));

// Imagens da loja privada do Vercel Blob, entregues pelo próprio site (só para quem está logado).
app.get(/^\/api\/img\/(uploads\/[a-f0-9]+\.[a-z]+)$/, requireAuth, async (req, res, next) => {
  try {
    const r = await readImage(req.params[0]);
    if (!r) return res.status(404).end();
    res.set('Content-Type', r.blob.contentType || 'application/octet-stream');
    res.set('Cache-Control', 'private, max-age=604800, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
    const { Readable } = require('stream');
    Readable.fromWeb(r.stream).pipe(res);
  } catch (e) {
    next(e);
  }
});

// Imagens ficam na memória e depois vão para o disco ou para o Vercel Blob.
// Limite de 4 MB por causa do limite de corpo de requisição das funções da Vercel (4,5 MB).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype)),
});
const uploadImage = (field) => (req, res, next) =>
  upload.single(field)(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Imagem muito grande (máximo 4 MB).' });
    if (err) return next(err);
    next();
  });

// ---------- Autenticação ----------
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;

const SENHA_MIN = 8;
const MUITAS = { error: 'Muitas tentativas. Espere alguns minutos e tente de novo.' };

app.post('/api/auth/register', async (req, res) => {
  if (await excedeu('cadastro:' + ipDe(req), 10, 3600)) return res.status(429).json(MUITAS);
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!/^[\p{L}\p{N}_. -]{3,30}$/u.test(username))
    return res.status(400).json({ error: 'Nome de usuário deve ter de 3 a 30 caracteres (letras, números, espaço, _ . -).' });
  if (!EMAIL_RE.test(email) || email.length > 254) return res.status(400).json({ error: 'Digite um e-mail válido.' });
  if (password.length < SENHA_MIN) return res.status(400).json({ error: `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.` });
  if (await nomeParecido(username))
    return res.status(409).json({ error: 'Esse nome de usuário já existe ou é parecido demais com outro.' });
  if (await db.get('SELECT 1 AS x FROM users WHERE lower(email) = ?', [email]))
    return res.status(409).json({ error: 'Já existe uma conta com esse e-mail.' });
  const id = await insert('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)', [username, email, bcrypt.hashSync(password, 10)]);
  const user = { id, username };
  setSessionCookie(res, user);
  res.json({ user: { id: user.id, username: user.username } });
});

// Entra com o nome de usuário ou com o e-mail.
app.post('/api/auth/login', async (req, res) => {
  const login = String(req.body.username || '').trim();
  // Até 30 tentativas por IP e 10 por conta a cada 15 minutos.
  const chaveConta = 'login:' + login.toLowerCase();
  const muitasIp = await excedeu('login-ip:' + ipDe(req), 30, 900);
  const muitasConta = await excedeu(chaveConta, 10, 900);
  if (muitasIp || muitasConta) return res.status(429).json(MUITAS);
  const row = await db.get('SELECT * FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)', [login, login]);
  if (!row || !(await bcrypt.compare(String(req.body.password || ''), row.password_hash)))
    return res.status(401).json({ error: 'Usuário, e-mail ou senha incorretos.' });
  await limpar(chaveConta);
  const user = { id: row.id, username: row.username, sessao: row.sessao };
  setSessionCookie(res, user);
  res.json({ user: { id: user.id, username: user.username } });
});

// Esqueci minha senha: manda um link de uso único (1 hora) para o e-mail da conta.
// A resposta é sempre a mesma, para não revelar quais e-mails têm conta.
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');
function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || (process.env.VERCEL ? 'https' : 'http');
  return `${proto}://${host}`;
}

app.post('/api/auth/forgot', async (req, res) => {
  if (await excedeu('esqueci:' + ipDe(req), 10, 3600)) return res.status(429).json(MUITAS);
  const email = String(req.body.email || '').trim().toLowerCase();
  const ok = { ok: true, message: 'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.' };
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Digite um e-mail válido.' });
  const user = await db.get('SELECT id, username, email FROM users WHERE lower(email) = ?', [email]);
  if (!user) return res.json(ok);
  // No máximo um e-mail por minuto para a mesma conta.
  const recent = await db.get('SELECT expires_at FROM password_resets WHERE user_id = ? ORDER BY id DESC LIMIT 1', [user.id]);
  if (recent && new Date(recent.expires_at).getTime() - 3600_000 + 60_000 > Date.now()) return res.json(ok);
  const token = crypto.randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 3600_000).toISOString();
  await db.run('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0', [user.id]);
  await insert('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)', [user.id, sha256(token), expires]);
  const link = `${appUrl(req)}/redefinir-senha?token=${token}`;
  try {
    await sendMail({ to: user.email, ...resetEmail(user.username, link) });
  } catch (e) {
    console.error('Falha ao enviar e-mail:', e.message);
    return res.status(502).json({ error: 'Não foi possível enviar o e-mail agora. Tente de novo em alguns minutos.' });
  }
  res.json(ok);
});

app.post('/api/auth/reset', async (req, res) => {
  const token = String(req.body.token || '');
  const password = String(req.body.password || '');
  if (await excedeu('reset:' + ipDe(req), 20, 3600)) return res.status(429).json(MUITAS);
  if (password.length < SENHA_MIN) return res.status(400).json({ error: `A senha precisa ter pelo menos ${SENHA_MIN} caracteres.` });
  const r = await db.get('SELECT * FROM password_resets WHERE token_hash = ? AND used = 0', [sha256(token)]);
  if (!r || new Date(r.expires_at).getTime() < Date.now())
    return res.status(400).json({ error: 'Este link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".' });
  await db.run('UPDATE password_resets SET used = 1 WHERE id = ?', [r.id]);
  // Trocar a senha desconecta todos os aparelhos que estavam logados.
  await db.run('UPDATE users SET password_hash = ?, sessao = sessao + 1 WHERE id = ?', [await bcrypt.hash(password, 10), r.user_id]);
  const user = await db.get('SELECT id, username, sessao FROM users WHERE id = ?', [r.user_id]);
  setSessionCookie(res, user);
  res.json({ user: { id: user.id, username: user.username } });
});

// Conta: ver e trocar o e-mail (para contas antigas que não tinham e-mail).
app.get('/api/account', requireAuth, async (req, res) => {
  const conta = await db.get('SELECT id, username, email FROM users WHERE id = ?', [req.user.id]);
  res.json({ ...conta, admin: await ehAdmin(req.user) });
});
app.put('/api/account/email', requireAuth, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Digite um e-mail válido.' });
  const other = await db.get('SELECT id FROM users WHERE lower(email) = ? AND id <> ?', [email, req.user.id]);
  if (other) return res.status(409).json({ error: 'Já existe uma conta com esse e-mail.' });
  await db.run('UPDATE users SET email = ? WHERE id = ?', [email, req.user.id]);
  res.json({ ok: true, email });
});

// ---------- Bênçãos (catálogo restrito) ----------
// Administrador: os nomes em ADMIN_USERNAMES (separados por vírgula) ou, sem essa variável, a primeira conta criada.
async function ehAdmin(user) {
  if (!user) return false;
  const lista = String(process.env.ADMIN_USERNAMES || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  if (lista.length) return lista.includes(String(user.username).toLowerCase());
  const r = await db.get('SELECT MIN(id) AS m FROM users');
  return Number(r?.m) === Number(user.id);
}
// Contas que sempre veem todo o catálogo restrito (pedido do Arthur), sem precisar de autorização.
const VE_TUDO = ['mestre original'];
// Ignora maiúsculas, acentos e separadores ("Mestre_Original", "mestre.original"...).
const nomeSimples = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[\s_.-]+/g, ' ');
// A comparação é exata (só ignora maiúsculas): "mestre_original" ou "Mestre.Original" não ganham o acesso.
const veTudo = (user) => VE_TUDO.includes(String(user?.username || '').trim().toLowerCase());
// Nome reservado ou parecido demais com uma conta que já existe (acentos, _ . - e espaços não contam).
async function nomeParecido(username) {
  const alvo = nomeSimples(username);
  const reservados = [...VE_TUDO, ...String(process.env.ADMIN_USERNAMES || '').split(',')].map((r) => r.trim().toLowerCase()).filter(Boolean);
  const exato = String(username).trim().toLowerCase();
  if (reservados.some((r) => nomeSimples(r) === alvo && r !== exato)) return true;
  const todos = await db.all('SELECT username FROM users');
  return todos.some((u) => nomeSimples(u.username) === alvo);
}
async function podeVerBencaos(user) {
  if (veTudo(user) || (await ehAdmin(user))) return true;
  const r = await db.get('SELECT ve_bencaos FROM users WHERE id = ?', [user.id]);
  return !!Number(r?.ve_bencaos);
}
const requireAdmin = async (req, res, next) => {
  if (!(await ehAdmin(req.user))) return res.status(403).json({ error: 'Só o administrador pode fazer isso.' });
  next();
};
const BENCAOS = require('./bencaos');
// Quem vê o quê no catálogo restrito:
// - o administrador vê tudo;
// - uma característica liberada para pessoas específicas fica exclusiva delas (ex.: a Única de um jogador);
// - quem tem acesso geral vê todas as outras.
app.get('/api/catalogo/bencaos', requireAuth, async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const todas = [...BENCAOS, ...(await restritasDoBanco())];
  if (veTudo(req.user) || (await ehAdmin(req.user))) return res.json(todas);
  const acessos = await db.all('SELECT carac_id, user_id FROM catalogo_acesso');
  const minhas = new Set(acessos.filter((a) => Number(a.user_id) === Number(req.user.id)).map((a) => a.carac_id));
  const exclusivas = new Set(acessos.map((a) => a.carac_id));
  const geral = await podeVerBencaos(req.user);
  const ve = (c) => minhas.has(c.id) || (geral && !exclusivas.has(c.id));
  // As ligadas (ex.: as de Rei Herói) não têm permissão própria: seguem a característica a que estão ligadas.
  const visiveis = new Set(todas.filter((c) => !c.ligadaA && ve(c)).map((c) => c.id));
  res.json(todas.filter((c) => (c.ligadaA ? visiveis.has(c.ligadaA) : visiveis.has(c.id))));
});
app.get('/api/admin/catalogo-acesso', requireAuth, requireAdmin, async (_req, res) => {
  res.json(await db.all('SELECT a.carac_id, u.id AS user_id, u.username FROM catalogo_acesso a JOIN users u ON u.id = a.user_id ORDER BY lower(u.username)'));
});
app.put('/api/admin/catalogo-acesso', requireAuth, requireAdmin, async (req, res) => {
  const caracId = String(req.body.caracId || '');
  const existe = BENCAOS.some((c) => c.id === caracId) || (await restritasDoBanco()).some((c) => c.id === caracId);
  if (!existe) return res.status(404).json({ error: 'Característica não encontrada.' });
  const ligada = BENCAOS.find((c) => c.id === caracId)?.ligadaA;
  if (ligada) {
    const mae = BENCAOS.find((c) => c.id === ligada)?.nome || ligada;
    return res.status(400).json({ error: `Essa característica segue a permissão de “${mae}”: libere “${mae}” para a pessoa.` });
  }
  const nome = String(req.body.username || '').trim().toLowerCase();
  const u = await db.get('SELECT id, username FROM users WHERE lower(username) = ?', [nome]);
  if (!u) return res.status(404).json({ error: 'Não achei nenhuma conta com esse nome de usuário.' });
  await db.run('DELETE FROM catalogo_acesso WHERE carac_id = ? AND user_id = ?', [caracId, u.id]);
  if (req.body.permitir) await db.run('INSERT INTO catalogo_acesso (carac_id, user_id) VALUES (?, ?)', [caracId, u.id]);
  res.json({ ok: true, username: u.username });
});
// Características restritas que o administrador adiciona pelo site (ficam no banco, fora do código).
const TIPOS_RESTRITA = ['raca', 'extra', 'unica', 'especial', 'magica', 'definitiva', 'habilidade'];
const restritasDoBanco = async () =>
  (await db.all('SELECT id, nome, tipo, categoria, descricao FROM catalogo_restrito ORDER BY lower(nome)')).map((r) => ({
    id: 'restrita-' + r.id, nome: r.nome, tipo: r.tipo, categoria: r.categoria || 'Restrita', descricao: r.descricao, manual: true,
  }));
app.get('/api/admin/catalogo-restrito', requireAuth, requireAdmin, async (_req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json({ fixas: BENCAOS.map(({ id, nome, tipo, categoria, ligadaA }) => ({ id, nome, tipo, categoria, ligadaA: ligadaA && (BENCAOS.find((c) => c.id === ligadaA)?.nome || ligadaA) })), manuais: await restritasDoBanco() });
});
app.post('/api/admin/catalogo-restrito', requireAuth, requireAdmin, async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 120);
  const tipo = String(req.body.tipo || '');
  const categoria = String(req.body.categoria || '').trim().slice(0, 120);
  const descricao = String(req.body.descricao || '').trim().slice(0, 8000);
  if (!nome) return res.status(400).json({ error: 'Dê um nome para a característica.' });
  if (!TIPOS_RESTRITA.includes(tipo)) return res.status(400).json({ error: 'Escolha o tipo da característica.' });
  await db.run('INSERT INTO catalogo_restrito (nome, tipo, categoria, descricao) VALUES (?, ?, ?, ?)', [nome, tipo, categoria, descricao]);
  res.json({ ok: true });
});
app.put('/api/admin/catalogo-restrito/:id', requireAuth, requireAdmin, async (req, res) => {
  const nome = String(req.body.nome || '').trim().slice(0, 120);
  const tipo = String(req.body.tipo || '');
  if (!nome || !TIPOS_RESTRITA.includes(tipo)) return res.status(400).json({ error: 'Nome e tipo são obrigatórios.' });
  await db.run('UPDATE catalogo_restrito SET nome = ?, tipo = ?, categoria = ?, descricao = ? WHERE id = ?',
    [nome, tipo, String(req.body.categoria || '').trim().slice(0, 120), String(req.body.descricao || '').trim().slice(0, 8000), Number(req.params.id) || 0]);
  res.json({ ok: true });
});
app.delete('/api/admin/catalogo-restrito/:id', requireAuth, requireAdmin, async (req, res) => {
  await db.run('DELETE FROM catalogo_restrito WHERE id = ?', [Number(req.params.id) || 0]);
  await db.run('DELETE FROM catalogo_acesso WHERE carac_id = ?', ['restrita-' + (Number(req.params.id) || 0)]);
  res.json({ ok: true });
});
app.get('/api/admin/bencaos', requireAuth, requireAdmin, async (_req, res) => {
  const lista = (await db.all('SELECT id, username, ve_bencaos FROM users ORDER BY lower(username)')).filter((u) => Number(u.ve_bencaos) === 1 || veTudo(u));
  res.json(lista.map((u) => ({ id: u.id, username: u.username, fixo: veTudo(u) })));
});
app.put('/api/admin/bencaos', requireAuth, requireAdmin, async (req, res) => {
  const nome = String(req.body.username || '').trim().toLowerCase();
  const u = await db.get('SELECT id, username FROM users WHERE lower(username) = ?', [nome]);
  if (!u) return res.status(404).json({ error: 'Não achei nenhuma conta com esse nome de usuário.' });
  if (veTudo(u) && !req.body.permitir) return res.status(400).json({ error: `${u.username} sempre tem acesso ao catálogo restrito.` });
  await db.run('UPDATE users SET ve_bencaos = ? WHERE id = ?', [req.body.permitir ? 1 : 0, u.id]);
  res.json({ ok: true, username: u.username });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  res.json({ user: await userFromToken(req.cookies[COOKIE]) });
});

// ---------- Fichas ----------
const charRow = (r) => r && { id: r.id, user_id: r.user_id, name: r.name, data: JSON.parse(r.data), versao: Number(r.versao) || 0, updated_at: r.updated_at };
const getChar = (id) => db.get('SELECT * FROM characters WHERE id = ?', [id]);

// Pode ver/editar: o dono, ou o mestre de uma mesa em que o personagem está.
async function canAccessChar(userId, charId) {
  const c = await getChar(charId);
  if (!c) return { c: null };
  if (c.user_id === userId) return { c, owner: true };
  const asMaster = await db.get(
    `SELECT 1 AS x FROM table_members m JOIN tables t ON t.id = m.table_id
     WHERE m.character_id = ? AND m.status = 'member' AND t.master_id = ?`,
    [charId, userId]
  );
  const shared = await db.get('SELECT pode_editar FROM character_shares WHERE character_id = ? AND user_id = ?', [charId, userId]);
  return { c, owner: false, master: !!asMaster, shared: !!shared, sharedEdit: !!Number(shared?.pode_editar) };
}

// Avisa na hora quem pode estar com a ficha aberta: o dono, com quem ela foi compartilhada e as mesas em que ela está.
// Vai só o id e a versão; cada tela busca a ficha de novo, e aí a permissão é conferida.
async function salasDaFicha(c) {
  const shares = await db.all('SELECT user_id FROM character_shares WHERE character_id = ?', [c.id]);
  const mesas = await db.all(
    "SELECT t.id, t.master_id FROM table_members m JOIN tables t ON t.id = m.table_id WHERE m.character_id = ? AND m.status = 'member'",
    [c.id]
  );
  const pessoas = [c.user_id, ...shares.map((s) => s.user_id), ...mesas.map((m) => m.master_id)];
  return [...new Set([...pessoas.map((u) => 'user:' + u), ...mesas.map((m) => 'table:' + m.id)])];
}
// Uma emissão só para todas as salas: quem está em mais de uma recebe uma vez.
const emiteFicha = (c, salas) => io.to(salas).emit('character:updated', { id: c.id, versao: Number(c.versao) || 0 });
const avisaFicha = async (c, extras = []) => emiteFicha(c, [...(await salasDaFicha(c)), ...extras.map((u) => 'user:' + u)]);

// ---------- Compartilhar fichas (só para ver) ----------
app.get('/api/characters/shared', requireAuth, async (req, res) => {
  const rows = await db.all(
    `SELECT c.*, u.username AS owner_name, s.pode_editar FROM character_shares s
     JOIN characters c ON c.id = s.character_id JOIN users u ON u.id = c.user_id
     WHERE s.user_id = ? ORDER BY c.updated_at DESC`,
    [req.user.id]
  );
  res.json(rows.map((r) => ({ ...charRow(r), owner_name: r.owner_name, pode_editar: !!Number(r.pode_editar) })));
});
const donoDaFicha = async (req, res) => {
  const c = await getChar(Number(req.params.id));
  if (!c || c.user_id !== req.user.id) {
    res.status(404).json({ error: 'Ficha não encontrada.' });
    return null;
  }
  return c;
};
// Sugestões de nomes de usuário enquanto digita (começo do nome), para compartilhar fichas.
app.get('/api/users/search', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().replace(/[%_\\]/g, '');
  if (q.length < 2) return res.json([]);
  res.json(await db.all('SELECT id, username FROM users WHERE lower(username) LIKE ? AND id <> ? ORDER BY lower(username) LIMIT 8', [q + '%', req.user.id]));
});
app.get('/api/characters/:id/shares', requireAuth, async (req, res) => {
  const c = await donoDaFicha(req, res);
  if (!c) return;
  res.json(await db.all('SELECT u.id, u.username, s.pode_editar FROM character_shares s JOIN users u ON u.id = s.user_id WHERE s.character_id = ? ORDER BY lower(u.username)', [c.id]));
});
app.post('/api/characters/:id/shares', requireAuth, async (req, res) => {
  const c = await donoDaFicha(req, res);
  if (!c) return;
  const nome = String(req.body.username || '').trim().toLowerCase();
  const u = await db.get('SELECT id, username FROM users WHERE lower(username) = ?', [nome]);
  if (!u) return res.status(404).json({ error: 'Não achei nenhuma conta com esse nome de usuário.' });
  if (u.id === req.user.id) return res.status(400).json({ error: 'Essa ficha já é sua.' });
  const editar = req.body.podeEditar ? 1 : 0;
  const ja = await db.get('SELECT 1 AS x FROM character_shares WHERE character_id = ? AND user_id = ?', [c.id, u.id]);
  if (ja) await db.run('UPDATE character_shares SET pode_editar = ? WHERE character_id = ? AND user_id = ?', [editar, c.id, u.id]);
  else await db.run('INSERT INTO character_shares (character_id, user_id, pode_editar) VALUES (?, ?, ?)', [c.id, u.id, editar]);
  io.to('user:' + u.id).emit('lobby:changed');
  await avisaFicha(c);
  res.json({ ok: true, id: u.id, username: u.username });
});
app.delete('/api/characters/:id/shares/:userId', requireAuth, async (req, res) => {
  const c = await donoDaFicha(req, res);
  if (!c) return;
  await db.run('DELETE FROM character_shares WHERE character_id = ? AND user_id = ?', [c.id, Number(req.params.userId)]);
  io.to('user:' + Number(req.params.userId)).emit('lobby:changed');
  await avisaFicha(c, [Number(req.params.userId)]);
  res.json({ ok: true });
});

app.get('/api/characters', requireAuth, async (req, res) => {
  const rows = await db.all('SELECT * FROM characters WHERE user_id = ? ORDER BY updated_at DESC', [req.user.id]);
  res.json(rows.map(charRow));
});

app.get('/api/characters/search', requireAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const rows = await db.all(
    `SELECT c.id, c.name, u.id AS user_id, u.username FROM characters c JOIN users u ON u.id = c.user_id
     WHERE lower(c.name) LIKE lower(?) ORDER BY c.name LIMIT 20`,
    ['%' + q.replace(/[%_]/g, '') + '%']
  );
  const online = await presence.onlineMany(rows.map((r) => r.user_id));
  res.json(rows.map((r) => ({ ...r, online: online.has(r.user_id) })));
});

app.post('/api/characters', requireAuth, async (req, res) => {
  const data = req.body.data || {};
  const id = await insert('INSERT INTO characters (user_id, name, data) VALUES (?, ?, ?)', [
    req.user.id, String(data.nome || 'Novo personagem').slice(0, 80), JSON.stringify(data),
  ]);
  res.json(charRow(await getChar(id)));
});

app.get('/api/characters/:id', requireAuth, async (req, res) => {
  const { c, owner, master, shared, sharedEdit } = await canAccessChar(req.user.id, Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!owner && !master && !shared) return res.status(403).json({ error: 'Sem acesso a esta ficha.' });
  const u = await db.get('SELECT username FROM users WHERE id = ?', [c.user_id]);
  res.json({ ...charRow(c), owner_name: u?.username, can_edit: !!(owner || master || sharedEdit), is_owner: !!owner });
});

// Checagem leve para a ficha aberta: diz se há versão nova sem mandar a ficha inteira.
// Na Vercel sem Redis, o aviso ao vivo não passa de uma instância para outra, então a tela confere a cada 4 s.
app.get('/api/characters/:id/versao', requireAuth, async (req, res) => {
  const { c, owner, master, shared, sharedEdit } = await canAccessChar(req.user.id, Number(req.params.id));
  if (!c) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!owner && !master && !shared) return res.status(403).json({ error: 'Sem acesso a esta ficha.' });
  res.set('Cache-Control', 'private, no-store');
  const avisoChega = !process.env.VERCEL || presence.redis()?.isReady;
  res.json({ versao: Number(c.versao) || 0, can_edit: !!(owner || master || sharedEdit), proxima: avisoChega ? 30000 : 4000 });
});

app.put('/api/characters/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const { c, owner, master, sharedEdit } = await canAccessChar(req.user.id, id);
  if (!c) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!owner && !master && !sharedEdit) return res.status(403).json({ error: 'Sem permissão para editar esta ficha.' });
  const data = req.body.data || {};
  // O navegador diz em cima de qual versão editou. Se alguém salvou no meio do caminho, devolve a versão atual
  // para ele juntar as duas mudanças e tentar de novo. Sem versão (página antiga ainda aberta), grava direto.
  const versao = Number.isInteger(req.body.versao) ? req.body.versao : null;
  const r = await db.run(
    `UPDATE characters SET name = ?, data = ?, versao = versao + 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?${versao === null ? '' : ' AND versao = ?'}`,
    [String(data.nome || 'Sem nome').slice(0, 80), JSON.stringify(data), id, ...(versao === null ? [] : [versao])]
  );
  const atual = await getChar(id);
  if (!atual) return res.status(404).json({ error: 'Ficha não encontrada.' });
  if (!r.changes) return res.status(409).json({ error: 'A ficha mudou enquanto você editava.', atual: charRow(atual) });
  await avisaFicha(atual);
  res.json(charRow(atual));
});

app.delete('/api/characters/:id', requireAuth, async (req, res) => {
  const c = await donoDaFicha(req, res);
  if (!c) return;
  const salas = await salasDaFicha(c);
  await db.run('DELETE FROM characters WHERE id = ? AND user_id = ?', [c.id, req.user.id]);
  emiteFicha(c, salas);
  res.json({ ok: true });
});

app.post('/api/upload', requireAuth, uploadImage('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, WEBP ou GIF.' });
  res.json({ path: await saveImage(req.file) });
});

// Apaga a imagem só se nenhuma mesa, token ou ficha ainda usa o mesmo arquivo.
async function removerSeSemUso(p) {
  if (!p) return;
  const token = await db.get('SELECT 1 AS x FROM tokens WHERE image_path = ? LIMIT 1', [p]);
  const mapa = await db.get('SELECT 1 AS x FROM tables WHERE map_path = ? LIMIT 1', [p]);
  const ficha = await db.get('SELECT 1 AS x FROM characters WHERE data LIKE ? LIMIT 1', ['%' + p + '%']);
  if (!token && !mapa && !ficha) await removeImage(p);
}

// ---------- Mesas ----------
const getTable = (id) => db.get('SELECT * FROM tables WHERE id = ?', [id]);
const membership = (tid, uid) => db.get('SELECT * FROM table_members WHERE table_id = ? AND user_id = ?', [tid, uid]);
const isMember = async (t, uid) => t.master_id === uid || (await membership(t.id, uid))?.status === 'member';
const notifyTable = (tid) => io.to('table:' + tid).emit('table:changed');
const notifyUser = (uid) => io.to('user:' + uid).emit('lobby:changed');

app.get('/api/tables', requireAuth, async (req, res) => {
  const uid = req.user.id;
  const rows = await db.all(
    `SELECT t.id, t.name, t.description, t.mode, t.master_id, u.username AS master_name,
       (SELECT COUNT(*) FROM table_members m WHERE m.table_id = t.id AND m.status = 'member') AS players,
       (SELECT status FROM table_members m WHERE m.table_id = t.id AND m.user_id = ?) AS my_status,
       (SELECT COUNT(*) FROM table_members m WHERE m.table_id = t.id AND m.status = 'pending') AS pending
     FROM tables t JOIN users u ON u.id = t.master_id ORDER BY t.created_at DESC, t.id DESC`,
    [uid]
  );
  const online = await presence.onlineMany(rows.map((r) => r.master_id));
  res.json(rows.map((r) => ({ ...r, is_master: r.master_id === uid, master_online: online.has(r.master_id) })));
});

app.post('/api/tables', requireAuth, async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 80);
  if (!name) return res.status(400).json({ error: 'Dê um nome para a mesa.' });
  const id = await insert('INSERT INTO tables (name, description, master_id, mode) VALUES (?, ?, ?, ?)', [
    name, String(req.body.description || '').slice(0, 500), req.user.id, req.body.mode === 'fechada' ? 'fechada' : 'livre',
  ]);
  res.json(await getTable(id));
});

app.get('/api/tables/:id', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Mesa não encontrada.' });
  const uid = req.user.id;
  const master = await db.get('SELECT id, username FROM users WHERE id = ?', [t.master_id]);
  const mine = await membership(t.id, uid);
  const base = { ...t, master_name: master.username, is_master: t.master_id === uid, my_status: mine?.status || null };
  if (!(await isMember(t, uid))) return res.json({ ...base, map_path: null, members: [], tokens: [], rolls: [] });
  const rows = await db.all(
    `SELECT m.user_id, m.status, m.character_id, u.username, c.name AS character_name, c.data AS character_data
     FROM table_members m JOIN users u ON u.id = m.user_id LEFT JOIN characters c ON c.id = m.character_id
     WHERE m.table_id = ? ORDER BY m.created_at`,
    [t.id]
  );
  const online = await presence.onlineMany([t.master_id, ...rows.map((m) => m.user_id)]);
  const members = rows
    .filter((m) => base.is_master || m.status === 'member')
    .map((m) => {
      const d = m.character_data ? JSON.parse(m.character_data) : null;
      return {
        user_id: m.user_id, status: m.status, character_id: m.character_id, username: m.username,
        character_name: m.character_name, online: online.has(m.user_id),
        resumo: d && { pvAtual: d.pvAtual, peAtual: d.peAtual, raca: d.raca, classe: d.classe, nivel: d.nivel, retrato: d.retrato },
      };
    });
  const tokens = await db.all('SELECT * FROM tokens WHERE table_id = ? ORDER BY id', [t.id]);
  const rolls = (await db.all('SELECT * FROM rolls WHERE table_id = ? ORDER BY id DESC LIMIT 60', [t.id])).reverse();
  res.json({ ...base, master_online: online.has(t.master_id), members, tokens, rolls });
});

app.patch('/api/tables/:id', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode alterar a mesa.' });
  const b = req.body;
  const name = b.name !== undefined ? String(b.name).trim().slice(0, 80) || t.name : t.name;
  const description = b.description !== undefined ? String(b.description).slice(0, 500) : t.description;
  const mode = b.mode === 'fechada' || b.mode === 'livre' ? b.mode : t.mode;
  const grid = b.grid_size !== undefined ? Math.max(10, Math.min(400, Number(b.grid_size) || 50)) : t.grid_size;
  const show = b.show_grid !== undefined ? (b.show_grid ? 1 : 0) : t.show_grid;
  await db.run('UPDATE tables SET name=?, description=?, mode=?, grid_size=?, show_grid=? WHERE id=?', [name, description, mode, grid, show, t.id]);
  notifyTable(t.id);
  res.json(await getTable(t.id));
});

app.delete('/api/tables/:id', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode apagar a mesa.' });
  const toks = await db.all('SELECT DISTINCT image_path FROM tokens WHERE table_id = ? AND image_path IS NOT NULL', [t.id]);
  await db.run('DELETE FROM tables WHERE id = ?', [t.id]);
  for (const p of [t.map_path, ...toks.map((k) => k.image_path)]) await removerSeSemUso(p);
  io.to('table:' + t.id).emit('table:deleted');
  res.json({ ok: true });
});

// Mestre limpa o histórico de rolagens da mesa.
app.delete('/api/tables/:id/rolls', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode limpar as rolagens.' });
  await db.run('DELETE FROM rolls WHERE table_id = ?', [t.id]);
  io.to('table:' + t.id).emit('rolls:cleared', { table_id: t.id });
  res.json({ ok: true });
});

async function ownCharacter(uid, cid) {
  if (!cid) return null;
  return (await db.get('SELECT id FROM characters WHERE id = ? AND user_id = ?', [Number(cid), uid])) ? Number(cid) : undefined;
}

app.post('/api/tables/:id/join', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t) return res.status(404).json({ error: 'Mesa não encontrada.' });
  const uid = req.user.id;
  if (t.master_id === uid) return res.status(400).json({ error: 'Você é o mestre desta mesa.' });
  const cid = await ownCharacter(uid, req.body.characterId);
  if (cid === undefined) return res.status(400).json({ error: 'Personagem inválido.' });
  const m = await membership(t.id, uid);
  if (m?.status === 'member') return res.json({ status: 'member' });
  const status = t.mode === 'livre' || m?.status === 'invited' ? 'member' : 'pending';
  await db.run(
    `INSERT INTO table_members (table_id, user_id, character_id, status) VALUES (?, ?, ?, ?)
     ON CONFLICT (table_id, user_id) DO UPDATE SET status = excluded.status,
       character_id = COALESCE(excluded.character_id, table_members.character_id)`,
    [t.id, uid, cid, status]
  );
  notifyTable(t.id);
  notifyUser(t.master_id);
  res.json({ status });
});

app.post('/api/tables/:id/leave', requireAuth, async (req, res) => {
  const tid = Number(req.params.id);
  await db.run('DELETE FROM table_members WHERE table_id = ? AND user_id = ?', [tid, req.user.id]);
  notifyTable(tid);
  res.json({ ok: true });
});

app.post('/api/tables/:id/character', requireAuth, async (req, res) => {
  const tid = Number(req.params.id);
  const cid = await ownCharacter(req.user.id, req.body.characterId);
  if (cid === undefined) return res.status(400).json({ error: 'Personagem inválido.' });
  await db.run('UPDATE table_members SET character_id = ? WHERE table_id = ? AND user_id = ?', [cid, tid, req.user.id]);
  notifyTable(tid);
  res.json({ ok: true });
});

// Mestre convida pelo nome do personagem (ou pelo id da busca).
app.post('/api/tables/:id/invite', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode convidar.' });
  let c;
  if (req.body.characterId) c = await db.get('SELECT id, user_id, name FROM characters WHERE id = ?', [Number(req.body.characterId)]);
  else {
    const found = await db.all('SELECT id, user_id, name FROM characters WHERE lower(name) = lower(?)', [String(req.body.characterName || '').trim()]);
    if (found.length > 1) return res.status(409).json({ error: 'Há mais de um personagem com esse nome. Escolha na lista de busca.' });
    c = found[0];
  }
  if (!c) return res.status(404).json({ error: 'Nenhum personagem com esse nome.' });
  if (c.user_id === t.master_id) return res.status(400).json({ error: 'Esse personagem é seu.' });
  const m = await membership(t.id, c.user_id);
  // Quem já está na mesa (ou pediu para entrar) continua com o personagem que escolheu:
  // o convite não pode trocar a ficha, senão o mestre ganharia acesso a outra ficha do jogador.
  const status = m?.status === 'member' || m?.status === 'pending' ? 'member' : 'invited';
  if (m) await db.run('UPDATE table_members SET status = ? WHERE table_id = ? AND user_id = ?', [status, t.id, c.user_id]);
  else await db.run('INSERT INTO table_members (table_id, user_id, character_id, status) VALUES (?, ?, ?, ?)', [t.id, c.user_id, c.id, status]);
  notifyTable(t.id);
  notifyUser(c.user_id);
  res.json({ status, character: c.name });
});

app.post('/api/tables/:id/members/:uid/:action', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode fazer isso.' });
  const uid = Number(req.params.uid);
  if (req.params.action === 'approve')
    await db.run("UPDATE table_members SET status = 'member' WHERE table_id = ? AND user_id = ? AND status = 'pending'", [t.id, uid]);
  else if (req.params.action === 'remove') await db.run('DELETE FROM table_members WHERE table_id = ? AND user_id = ?', [t.id, uid]);
  else return res.status(400).json({ error: 'Ação inválida.' });
  notifyTable(t.id);
  notifyUser(uid);
  io.to('user:' + uid).emit('table:membership', { tableId: t.id });
  res.json({ ok: true });
});

app.post('/api/tables/:id/decline', requireAuth, async (req, res) => {
  const tid = Number(req.params.id);
  await db.run("DELETE FROM table_members WHERE table_id = ? AND user_id = ? AND status = 'invited'", [tid, req.user.id]);
  notifyTable(tid);
  res.json({ ok: true });
});

// ---------- Mapa ----------
app.post('/api/tables/:id/map', requireAuth, uploadImage('image'), async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode trocar o mapa.' });
  if (!req.file) return res.status(400).json({ error: 'Envie uma imagem PNG, JPG, WEBP ou GIF.' });
  const url = await saveImage(req.file);
  await db.run('UPDATE tables SET map_path = ? WHERE id = ?', [url, t.id]);
  await removerSeSemUso(t.map_path);
  notifyTable(t.id);
  res.json({ map_path: url });
});

// Limpa a mesa entre cenas: tira o mapa, os tokens ou os dois.
app.post('/api/tables/:id/clear', requireAuth, async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || t.master_id !== req.user.id) return res.status(403).json({ error: 'Só o mestre pode limpar a mesa.' });
  const mapa = !!req.body.mapa;
  const tokens = !!req.body.tokens;
  if (!mapa && !tokens) return res.status(400).json({ error: 'Escolha o que retirar da mesa.' });
  const imagens = [];
  if (mapa && t.map_path) {
    await db.run('UPDATE tables SET map_path = NULL WHERE id = ?', [t.id]);
    imagens.push(t.map_path);
  }
  if (tokens) {
    const toks = await db.all('SELECT DISTINCT image_path FROM tokens WHERE table_id = ? AND image_path IS NOT NULL', [t.id]);
    await db.run('DELETE FROM tokens WHERE table_id = ?', [t.id]);
    imagens.push(...toks.map((k) => k.image_path));
  }
  for (const p of new Set(imagens)) await removerSeSemUso(p);
  notifyTable(t.id);
  res.json({ ok: true });
});

// ---------- Tokens ----------
const getToken = (id) => db.get('SELECT * FROM tokens WHERE id = ?', [id]);
const canMoveToken = async (tok, uid) => tok.owner_id === uid || (await getTable(tok.table_id))?.master_id === uid;

app.post('/api/tables/:id/tokens', requireAuth, uploadImage('image'), async (req, res) => {
  const t = await getTable(Number(req.params.id));
  if (!t || !(await isMember(t, req.user.id))) return res.status(403).json({ error: 'Você não está nesta mesa.' });
  let cid = req.body.characterId ? Number(req.body.characterId) : null;
  if (cid && t.master_id !== req.user.id && !(await ownCharacter(req.user.id, cid))) cid = null;
  const image = req.file ? await saveImage(req.file) : isOurImage(req.body.imagePath) ? req.body.imagePath : null;
  const id = await insert(
    'INSERT INTO tokens (table_id, owner_id, character_id, label, color, image_path, x, y, size) VALUES (?,?,?,?,?,?,?,?,?)',
    [
      t.id, req.user.id, cid,
      String(req.body.label || 'Token').slice(0, 40),
      /^#[0-9a-f]{6}$/i.test(req.body.color) ? req.body.color : '#c0392b',
      image,
      Number(req.body.x) || t.grid_size * 2.5, Number(req.body.y) || t.grid_size * 2.5,
      Math.max(0.5, Math.min(6, Number(req.body.size) || 1)),
    ]
  );
  notifyTable(t.id);
  res.json(await getToken(id));
});

app.patch('/api/tokens/:id', requireAuth, async (req, res) => {
  const tok = await getToken(Number(req.params.id));
  if (!tok || !(await canMoveToken(tok, req.user.id))) return res.status(403).json({ error: 'Sem permissão para este token.' });
  const label = req.body.label !== undefined ? String(req.body.label).slice(0, 40) : tok.label;
  const color = /^#[0-9a-f]{6}$/i.test(req.body.color || '') ? req.body.color : tok.color;
  const size = req.body.size !== undefined ? Math.max(0.5, Math.min(6, Number(req.body.size) || 1)) : tok.size;
  await db.run('UPDATE tokens SET label=?, color=?, size=? WHERE id=?', [label, color, size, tok.id]);
  notifyTable(tok.table_id);
  res.json(await getToken(tok.id));
});

app.delete('/api/tokens/:id', requireAuth, async (req, res) => {
  const tok = await getToken(Number(req.params.id));
  if (!tok || !(await canMoveToken(tok, req.user.id))) return res.status(403).json({ error: 'Sem permissão para este token.' });
  await db.run('DELETE FROM tokens WHERE id = ?', [tok.id]);
  await removerSeSemUso(tok.image_path);
  notifyTable(tok.table_id);
  res.json({ ok: true });
});

// Erros inesperados viram JSON
app.use('/api', (err, _req, res, _next) => {
  if (err.status === 400) return res.status(400).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Erro no servidor. Tente de novo.' });
});

// ---------- Tempo real ----------
io.use(async (socket, next) => {
  await presence.pronto();
  const user = await userFromToken(parseCookieHeader(socket.handshake.headers.cookie)[COOKIE]);
  if (!user) return next(new Error('unauthorized'));
  socket.user = user;
  next();
});

io.on('connection', (socket) => {
  const uid = socket.user.id;
  presence.connect(uid);
  socket.join('user:' + uid);

  socket.on('table:join', async (tid, ack) => {
    const t = await getTable(Number(tid));
    if (!t || !(await isMember(t, uid))) return ack?.({ ok: false });
    [...socket.rooms].filter((r) => r.startsWith('table:')).forEach((r) => socket.leave(r));
    socket.join('table:' + t.id);
    socket.to('table:' + t.id).emit('table:changed');
    ack?.({ ok: true });
  });

  socket.on('token:move', async ({ id, x, y }) => {
    const tok = await getToken(Number(id));
    if (!tok || !socket.rooms.has('table:' + tok.table_id) || !(await canMoveToken(tok, uid))) return;
    const nx = Math.round(Number(x) || 0), ny = Math.round(Number(y) || 0);
    socket.to('table:' + tok.table_id).emit('token:moved', { id: tok.id, x: nx, y: ny });
    await db.run('UPDATE tokens SET x = ?, y = ? WHERE id = ?', [nx, ny, tok.id]);
  });

  // Rolagens são feitas no servidor para todos verem o mesmo resultado.
  socket.on('roll', async ({ tableId, label, expr, who, secret }, ack) => {
    const t = await getTable(Number(tableId));
    if (!t || !socket.rooms.has('table:' + t.id) || !(await isMember(t, uid))) return ack?.({ error: 'Fora da mesa.' });
    const result = rollExpression(String(expr || '1d20'));
    if (result.error) return ack?.({ error: result.error });
    const row = {
      table_id: t.id, user_id: uid,
      who: String(who || socket.user.username).slice(0, 60),
      label: String(label || expr).slice(0, 80),
      detail: result.detail, total: result.total,
    };
    const done = { ok: true, total: result.total, detail: result.detail };
    if (secret) {
      const msg = { ...row, id: 'secret-' + Date.now(), secret: true, created_at: new Date().toISOString() };
      io.to('user:' + t.master_id).emit('roll', msg);
      if (uid !== t.master_id) socket.emit('roll', msg);
      return ack?.(done);
    }
    const id = await insert('INSERT INTO rolls (table_id, user_id, who, label, detail, total) VALUES (?,?,?,?,?,?)', [
      row.table_id, row.user_id, row.who, row.label, row.detail, row.total,
    ]);
    io.to('table:' + t.id).emit('roll', { ...row, id, created_at: new Date().toISOString() });
    ack?.(done);
  });

  socket.on('disconnect', () => presence.disconnect(uid));
});

// Site estático (no computador; na Vercel quem serve é a própria CDN).
const DIST = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(DIST));
app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(DIST, 'index.html')));

module.exports = { app, server, io };
