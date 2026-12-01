// Onde as imagens (mapas, tokens, retratos) ficam:
// - Vercel Blob conectado (BLOB_STORE_ID com OIDC, ou BLOB_READ_WRITE_TOKEN):
//   loja privada -> o site serve a imagem em /api/img/...; loja pública -> URL pública.
// - Senão: na pasta data/uploads, servida em /uploads.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DATA_DIR } = require('./db');

const BLOB = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const UPLOADS = path.join(DATA_DIR, 'uploads');
const PROXY = '/api/img/';

const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

// Tipo da loja: BLOB_ACCESS, ou descoberto no primeiro envio (privada primeiro).
let access = process.env.BLOB_ACCESS || null;

async function saveImage(file) {
  const name = crypto.randomBytes(12).toString('hex') + (EXT[file.mimetype] || '.png');
  if (BLOB) {
    const { put } = require('@vercel/blob');
    const tentativas = access ? [access] : ['private', 'public'];
    let erro;
    for (const a of tentativas) {
      try {
        const r = await put('uploads/' + name, file.buffer, { access: a, contentType: file.mimetype });
        access = a;
        return a === 'private' ? PROXY + r.pathname : r.url;
      } catch (e) {
        erro = e;
      }
    }
    throw erro;
  }
  if (process.env.VERCEL) {
    const e = new Error('Para enviar imagens, conecte um Vercel Blob ao projeto e faça Redeploy.');
    e.status = 400;
    throw e;
  }
  await fs.promises.writeFile(path.join(UPLOADS, name), file.buffer);
  return '/uploads/' + name;
}

// Lê uma imagem da loja privada (para a rota /api/img/...).
async function readImage(pathname) {
  const { get } = require('@vercel/blob');
  const r = await get(pathname, { access: 'private' });
  return r && r.statusCode === 200 ? r : null;
}

async function removeImage(p) {
  if (!p) return;
  try {
    if (/^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(p)) {
      if (BLOB) await require('@vercel/blob').del(p);
    } else if (p.startsWith(PROXY)) {
      if (BLOB) await require('@vercel/blob').del(p.slice(PROXY.length));
    } else if (p.startsWith('/uploads/')) {
      await fs.promises.unlink(path.join(UPLOADS, path.basename(p)));
    }
  } catch {
    /* já removida */
  }
}

// Aceita só imagens que vieram deste site (pasta local ou Vercel Blob).
const isOurImage = (p) =>
  typeof p === 'string' &&
  (p.startsWith('/uploads/') || /^\/api\/img\/uploads\/[a-f0-9]+\.[a-z]+$/.test(p) || /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(p));

module.exports = { saveImage, removeImage, readImage, isOurImage, UPLOADS, BLOB };
