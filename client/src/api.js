import { io } from 'socket.io-client';

export async function api(path, { method = 'GET', body, form } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (form) opts.body = form;
  else if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch('/api' + path, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* sem corpo */
  }
  if (!res.ok) throw Object.assign(new Error(data?.error || 'Erro ' + res.status), { status: res.status, data });
  return data;
}

// Reduz a imagem no navegador antes de enviar: no máximo `max` px no maior lado, em WebP.
// Retratos ficam leves (o Lighthouse reclamava de PNG de 2 MB mostrado em 192 px).
export async function reduzImagem(file, max = 512, qualidade = 0.85) {
  if (!file || !/^image\/(png|jpe?g|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * escala);
    const h = Math.round(bmp.height * escala);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/webp', qualidade));
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch {
    return file;
  }
}

export async function uploadImage(file, max = 512) {
  const form = new FormData();
  form.append('image', await reduzImagem(file, max));
  return api('/upload', { method: 'POST', form });
}

let socket = null;
export function getSocket() {
  // Só WebSocket (exigido pela Vercel); o caminho fica dentro de /api.
  if (!socket) socket = io({ path: '/api/socket.io', transports: ['websocket'], withCredentials: true });
  return socket;
}
export function closeSocket() {
  socket?.disconnect();
  socket = null;
}

// Bênçãos: catálogo restrito que vem do servidor (só para quem tem acesso; senão fica vazio).
let bencaos = null;
// Busca de novo a cada ficha aberta, para quem acabou de ganhar acesso ver na hora (sem recarregar a página).
// Enquanto isso, usa a última lista que deu certo.
export function carregaBencaos() {
  const nova = api('/catalogo/bencaos')
    .then((l) => (Array.isArray(l) ? l : []))
    .catch(() => bencaos || []);
  return nova.then((l) => (bencaos = l));
}
export function esqueceBencaos() {
  bencaos = null;
}
