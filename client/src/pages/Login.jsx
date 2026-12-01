import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../App';
import { Emblem, Scenery } from '../theme';

export default function Login() {
  const { setUser } = useAuth();
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const d = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body: { username, password } });
      setUser(d.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <div className="auth-hero">
          <Scenery motif="forest" />
          <Emblem size="lg" />
          <h1>Fichas de Britânia</h1>
          <p className="brand-tag dark">CADA PERSONAGEM, UMA LENDA</p>
        </div>
        <p className="muted small center">Crie suas fichas do sistema Nanatsu e jogue nas mesas com seu grupo.</p>
        <div className="tabs">
          <button className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => setMode('login')}>Entrar</button>
          <button className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => setMode('register')}>Criar conta</button>
        </div>
        <form onSubmit={submit} className="stack">
          <label>
            Nome de usuário
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
          </label>
          <label>
            Senha
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary" disabled={busy}>
            {mode === 'login' ? 'Entrar' : 'Criar conta'}
          </button>
        </form>
      </div>
    </div>
  );
}
