// Onde as imagens (mapas, tokens, retratos) ficam:
// - BLOB_READ_WRITE_TOKEN definido (Vercel Blob): na nuvem, URL pública.
// - Senão: na pasta data/uploads, servida em /uploads.
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { DATA_DIR } = require('./db');

const BLOB = !!process.env.BLOB_READ_WRITE_TOKEN;
const UPLOADS = path.join(DATA_DIR, 'uploads');

const EXT = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/jpg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif' };

async function saveImage(file) {
  const name = crypto.randomBytes(12).toString('hex') + (EXT[file.mimetype] || '.png');
  if (BLOB) {
    const { put } = require('@vercel/blob');
    const r = await put('uploads/' + name, file.buffer, { access: 'public', contentType: file.mimetype });
    return r.url;
  }
  if (process.env.VERCEL) {
    const e = new Error('Para enviar imagens, conecte um Vercel Blob (público) ao projeto e faça Redeploy.');
    e.status = 400;
    throw e;
  }
  await fs.promises.writeFile(path.join(UPLOADS, name), file.buffer);
  return '/uploads/' + name;
}

async function removeImage(p) {
  if (!p) return;
  try {
    if (/^https:\/\/[^/]+\.blob\.vercel-storage\.com\//.test(p)) {
      if (BLOB) await require('@vercel/blob').del(p);
    } else if (p.startsWith('/uploads/')) {
      await fs.promises.unlink(path.join(UPLOADS, path.basename(p)));
    }
  } catch {
    /* já removida */
  }
}

// Aceita só imagens que vieram deste site (pasta local ou Vercel Blob).
const isOurImage = (p) => typeof p === 'string' && (p.startsWith('/uploads/') || /^https:\/\/[^/]+\.public\.blob\.vercel-storage\.com\//.test(p));

module.exports = { saveImage, removeImage, isOurImage, UPLOADS, BLOB };
