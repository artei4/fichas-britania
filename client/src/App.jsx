import { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, closeSocket, getSocket } from './api';
import Login from './pages/Login';
import Home from './pages/Home';
import Sheet from './pages/Sheet';
import Table from './pages/Table';
import Regras from './pages/Regras';
import ResetPassword from './pages/ResetPassword';
import Conta from './pages/Conta';
import { Emblem, Icon } from './theme';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function App() {
  const [user, setUser] = useState(undefined);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    if (user) getSocket();
  }, [user]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    closeSocket();
    setUser(null);
    nav('/');
  }

  if (user === undefined) return <div className="loading">Carregando…</div>;

  return (
    <AuthCtx.Provider value={{ user, setUser }}>
      <header className="topbar">
        <div className="topbar-in">
          <Link to="/" className="brand">
            <Emblem />
            <span>
              <span className="brand-title">Fichas de Britânia</span>
              <span className="brand-tag">CADA PERSONAGEM, UMA LENDA</span>
            </span>
          </Link>
          {user && (
            <nav className="topnav">
              <Link to="/"><Icon name="book" className="sm" /><span className="hide-sm">Minhas fichas</span></Link>
              <Link to="/regras"><Icon name="shield" className="sm" /><span className="hide-sm">Regras</span></Link>
              <span className="divider" />
              <Link to="/conta" className="user-badge" title={'Minha conta: ' + user.username}>{user.username[0]?.toUpperCase()}</Link>
              <button className="btn ghost small on-dark" onClick={logout}>Sair</button>
            </nav>
          )}
        </div>
      </header>
      <main className="page">
        {loc.pathname === '/redefinir-senha' ? (
          <ResetPassword />
        ) : !user ? (
          <Login />
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ficha/:id" element={<Sheet />} />
            <Route path="/mesa/:id" element={<Table />} />
            <Route path="/regras" element={<Regras />} />
            <Route path="/conta" element={<Conta />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        )}
      </main>
      <footer className="footer">
        <span className="footer-brand"><Emblem size="sm" /> Fichas de Britânia</span>
        <span className="tiny">Sistema de Britânia</span>
      </footer>
    </AuthCtx.Provider>
  );
}
