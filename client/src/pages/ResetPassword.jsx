import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../App';
import { Emblem } from '../theme';

// Página aberta pelo link do e-mail: /redefinir-senha?token=...
export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { setUser } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (password !== confirm) return setError('As duas senhas não são iguais.');
    setBusy(true);
    try {
      const d = await api('/auth/reset', { method: 'POST', body: { token, password } });
      setUser(d.user);
      nav('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <form className="card auth-card stack reset-card" onSubmit={submit}>
        <div className="center"><Emblem size="lg" /></div>
        <h2 className="center">Criar nova senha</h2>
        {!token ? (
          <div className="error">Link inválido. Peça um novo em “Esqueci minha senha”.</div>
        ) : (
          <>
            <label>
              Nova senha
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required />
            </label>
            <label>
              Repita a nova senha
              <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={6} required />
            </label>
            {error && <div className="error">{error}</div>}
            <button className="btn primary" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
          </>
        )}
        <a className="link-btn center" href="/">Voltar para entrar</a>
      </form>
    </div>
  );
}
