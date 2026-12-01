import { useEffect, useState } from 'react';
import { api } from '../api';

// Minha conta: mostra o usuário e permite cadastrar/trocar o e-mail (usado para redefinir a senha).
export default function Conta() {
  const [conta, setConta] = useState(null);
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/account').then((c) => {
      setConta(c);
      setEmail(c.email || '');
    });
  }, []);

  async function salvar(e) {
    e.preventDefault();
    setMsg('');
    setError('');
    try {
      await api('/account/email', { method: 'PUT', body: { email } });
      setMsg('E-mail salvo.');
    } catch (err) {
      setError(err.message);
    }
  }

  if (!conta) return <div className="loading">Carregando…</div>;
  return (
    <form className="card stack narrow-card" onSubmit={salvar}>
      <span className="eyebrow">MINHA CONTA</span>
      <h2>{conta.username}</h2>
      {!conta.email && <div className="info">Sua conta ainda não tem e-mail. Cadastre um para poder redefinir a senha.</div>}
      <label>
        E-mail
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
      {error && <div className="error">{error}</div>}
      {msg && <div className="info">{msg}</div>}
      <button className="btn primary">Salvar e-mail</button>
    </form>
  );
}
