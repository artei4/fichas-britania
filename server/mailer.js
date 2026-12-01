// Envio de e-mails (redefinição de senha). Duas opções, escolhidas pelas variáveis de ambiente:
// - SMTP (ex.: Gmail com "senha de app"): SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e MAIL_FROM (opcional).
// - Resend: RESEND_API_KEY e MAIL_FROM (precisa de um domínio verificado no Resend).
// Sem nenhuma delas (rodando no computador), o link aparece no terminal do servidor.

const FROM = process.env.MAIL_FROM || process.env.SMTP_USER || 'Fichas de Britânia <onboarding@resend.dev>';

let transport = null;
function smtp() {
  if (!transport) {
    const nodemailer = require('nodemailer');
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

const configured = () => !!(process.env.RESEND_API_KEY || (process.env.SMTP_HOST && process.env.SMTP_USER));

async function sendMail({ to, subject, text, html }) {
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to: [to], subject, text, html }),
    });
    if (!r.ok) throw new Error('Resend respondeu ' + r.status + ': ' + (await r.text()).slice(0, 200));
    return;
  }
  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    await smtp().sendMail({ from: FROM, to, subject, text, html });
    return;
  }
  console.log(`\n[e-mail não configurado] Para: ${to}\nAssunto: ${subject}\n${text}\n`);
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function resetEmail(username, link) {
  const text = `Olá, ${username}!

Recebemos um pedido para redefinir a senha da sua conta nas Fichas de Britânia.
Para criar uma nova senha, abra o link abaixo (ele vale por 1 hora e só pode ser usado uma vez):

${link}

Se não foi você, ignore este e-mail. Sua senha continua a mesma.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#34432f">
  <div style="background:#20382d;color:#eee9d6;padding:16px 20px;border-radius:10px 10px 0 0;font-family:Georgia,serif;font-size:18px">Fichas de Britânia</div>
  <div style="background:#fffef9;border:1px solid #d4dacb;border-top:none;padding:20px;border-radius:0 0 10px 10px">
    <p>Olá, <b>${esc(username)}</b>!</p>
    <p>Recebemos um pedido para redefinir a senha da sua conta.</p>
    <p style="text-align:center;margin:24px 0"><a href="${esc(link)}" style="background:#446947;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none">Criar nova senha</a></p>
    <p style="font-size:13px;color:#5f6b54">O link vale por 1 hora e só pode ser usado uma vez. Se não foi você, ignore este e-mail.</p>
  </div></div>`;
  return { subject: 'Redefinir sua senha · Fichas de Britânia', text, html };
}

module.exports = { sendMail, resetEmail, configured };
