import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../App';
import { Emblem, Scenery } from '../theme';

export default function Login() {
  const { setUser } = useAuth();
  const [mode, setMode] = useState('login'); // login | register | forgot
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  function trocar(m) {
    setMode(m);
    setError('');
    setInfo('');
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const d = await api('/auth/forgot', { method: 'POST', body: { email } });
        setInfo(d.message);
      } else {
        const body = mode === 'login' ? { username, password } : { username, email, password };
        const d = await api(mode === 'login' ? '/auth/login' : '/auth/register', { method: 'POST', body });
        setUser(d.user);
      }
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
        <p className="muted small center">Crie suas fichas do sistema de Britânia e jogue nas mesas com seu grupo.</p>
        {mode !== 'forgot' && (
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => trocar('login')}>Entrar</button>
            <button role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => trocar('register')}>Criar conta</button>
          </div>
        )}
        <form onSubmit={submit} className="stack">
          {mode === 'forgot' ? (
            <>
              <h3>Esqueci minha senha</h3>
              <p className="small muted">Digite o e-mail da sua conta. Vamos mandar um link para você criar uma nova senha.</p>
              <label>
                E-mail
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </label>
            </>
          ) : (
            <>
              <label>
                {mode === 'login' ? 'Nome de usuário ou e-mail' : 'Nome de usuário'}
                <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
              </label>
              {mode === 'register' && (
                <label>
                  E-mail
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
                </label>
              )}
              <label>
                Senha
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={mode === 'register' ? 6 : undefined}
                  required
                />
              </label>
            </>
          )}
          {error && <div className="error">{error}</div>}
          {info && <div className="info">{info}</div>}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : 'Enviar link'}
          </button>
          {mode === 'login' && (
            <button type="button" className="link-btn" onClick={() => trocar('forgot')}>Esqueci minha senha</button>
          )}
          {mode === 'forgot' && (
            <button type="button" className="link-btn" onClick={() => trocar('login')}>← Voltar para entrar</button>
          )}
        </form>
      </div>
    </div>
  );
}
