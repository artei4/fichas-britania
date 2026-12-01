import { createContext, useContext, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api, closeSocket, getSocket } from './api';
import Login from './pages/Login';
import Home from './pages/Home';
import Sheet from './pages/Sheet';
import Table from './pages/Table';
import Regras from './pages/Regras';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export default function App() {
  const [user, setUser] = useState(undefined);
  const nav = useNavigate();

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
        <Link to="/" className="brand">
          <span className="brand-mark">✦</span> Fichas de Britânia
        </Link>
        {user && (
          <nav className="topnav">
            <Link to="/regras">Regras</Link>
            <span className="who">{user.username}</span>
            <button className="btn ghost small" onClick={logout}>Sair</button>
          </nav>
        )}
      </header>
      <main className="page">
        {!user ? (
          <Login />
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ficha/:id" element={<Sheet />} />
            <Route path="/mesa/:id" element={<Table />} />
            <Route path="/regras" element={<Regras />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        )}
      </main>
    </AuthCtx.Provider>
  );
}
