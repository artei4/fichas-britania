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
  if (!res.ok) throw new Error(data?.error || 'Erro ' + res.status);
  return data;
}

export async function uploadImage(file) {
  const form = new FormData();
  form.append('image', file);
  return api('/upload', { method: 'POST', form });
}

let socket = null;
export function getSocket() {
  if (!socket) socket = io({ withCredentials: true });
  return socket;
}
export function closeSocket() {
  socket?.disconnect();
  socket = null;
}
