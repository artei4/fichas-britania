import { useEffect, useState } from 'react';
import { api, esqueceBencaos } from '../api';
import { TIPOS_CARACTERISTICA } from '../rules';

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
    <div className="stack">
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
    {conta.admin && <AcessoBencaos />}
    {conta.admin && <CatalogoRestrito />}
    </div>
  );
}

// Só o administrador vê: escolhe quem pode ver as Bênçãos no catálogo das fichas.
function AcessoBencaos() {
  const [lista, setLista] = useState(null);
  const [nome, setNome] = useState('');
  const [error, setError] = useState('');
  const [sugestoes, setSugestoes] = useState([]);
  // Sugestões de contas enquanto digita (mesma busca do Compartilhar).
  useEffect(() => {
    const q = nome.trim();
    if (q.length < 2) return setSugestoes([]);
    const h = setTimeout(() => api('/users/search?q=' + encodeURIComponent(q)).then(setSugestoes).catch(() => setSugestoes([])), 200);
    return () => clearTimeout(h);
  }, [nome]);
  const carrega = () => api('/admin/bencaos').then(setLista).catch((e) => setError(e.message));
  useEffect(() => {
    carrega();
  }, []);

  async function muda(username, permitir) {
    setError('');
    try {
      await api('/admin/bencaos', { method: 'PUT', body: { username, permitir } });
      setNome('');
      carrega();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card stack narrow-card">
      <span className="eyebrow">CATÁLOGO RESTRITO</span>
      <h3>Quem pode ver as características restritas</h3>
      <p className="small muted">Você sempre vê. As pessoas desta lista também veem no catálogo as características restritas (Bênçãos, Autoridade da Ira, Poder do Ódio e as que você adicionar abaixo). Quem já tem uma delas na ficha continua vendo a sua.</p>
      {lista && lista.length === 0 && <p className="small">Ninguém autorizado ainda.</p>}
      {lista && lista.length > 0 && (
        <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {lista.map((u) => (
            <li key={u.id} className="field-row" style={{ justifyContent: 'space-between' }}>
              <strong>{u.username}</strong>
              <button type="button" className="btn ghost small" onClick={() => muda(u.username, false)}>Tirar acesso</button>
            </li>
          ))}
        </ul>
      )}
      <form className="field-row" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) muda(nome.trim(), true); }}>
        <input aria-label="Nome de usuário" placeholder="Nome de usuário" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        <button className="btn primary" disabled={!nome.trim()}>Autorizar</button>
      </form>
      {(() => {
        const opcoes = sugestoes.filter((u) => u.username.toLowerCase() !== nome.trim().toLowerCase() && !(lista || []).some((x) => x.id === u.id));
        return opcoes.length > 0 && (
          <div className="user-suggest" role="listbox" aria-label="Contas encontradas">
            {opcoes.map((u) => (
              <button key={u.id} type="button" role="option" className="btn ghost small" onClick={() => setNome(u.username)}>{u.username}</button>
            ))}
          </div>
        );
      })()}
      {error && <div className="error">{error}</div>}
    </section>
  );
}

// Só o administrador vê: adiciona à mão características que só ele e os autorizados enxergam no catálogo.
const VAZIA = { nome: '', tipo: 'especial', categoria: '', descricao: '' };
function CatalogoRestrito() {
  const [dados, setDados] = useState(null);
  const [form, setForm] = useState(VAZIA);
  const [editando, setEditando] = useState(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const carrega = () => api('/admin/catalogo-restrito').then(setDados).catch((e) => setError(e.message));
  useEffect(() => {
    carrega();
  }, []);
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  async function salvar(e) {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      const num = editando && editando.replace('restrita-', '');
      await api(editando ? `/admin/catalogo-restrito/${num}` : '/admin/catalogo-restrito', { method: editando ? 'PUT' : 'POST', body: form });
      setMsg(editando ? `“${form.nome}” atualizada.` : `“${form.nome}” adicionada ao catálogo restrito.`);
      setForm(VAZIA);
      setEditando(null);
      esqueceBencaos();
      carrega();
    } catch (err) {
      setError(err.message);
    }
  }
  async function apagar(x) {
    if (!window.confirm(`Apagar “${x.nome}” do catálogo restrito? Fichas que já têm a característica continuam com ela.`)) return;
    await api(`/admin/catalogo-restrito/${x.id.replace('restrita-', '')}`, { method: 'DELETE' });
    esqueceBencaos();
    carrega();
  }

  return (
    <section className="card stack narrow-card">
      <span className="eyebrow">CATÁLOGO RESTRITO</span>
      <h3>Adicionar característica restrita</h3>
      <p className="small muted">O que você adicionar aqui aparece no catálogo das fichas só para você e para quem estiver autorizado acima. Nome começando com “Bênção” sempre conta como Especial (+60).</p>
      <form className="stack" onSubmit={salvar}>
        <div className="field-row">
          <label className="tiny" style={{ flex: 2 }}>Nome<input required maxLength={120} {...campo('nome')} /></label>
          <label className="tiny">Tipo
            <select {...campo('tipo')}>
              {Object.entries(TIPOS_CARACTERISTICA).map(([k, t]) => <option key={k} value={k}>{t.nome} (+{t.bonus})</option>)}
            </select>
          </label>
        </div>
        <label className="tiny">Categoria (opcional, ex.: Bênção, Autoridade, Fator)<input maxLength={120} {...campo('categoria')} /></label>
        <label className="tiny">Descrição<textarea rows={4} maxLength={8000} {...campo('descricao')} /></label>
        <div className="field-row">
          <button className="btn primary" disabled={!form.nome.trim()}>{editando ? 'Salvar alterações' : 'Adicionar'}</button>
          {editando && <button type="button" className="btn ghost" onClick={() => { setEditando(null); setForm(VAZIA); }}>Cancelar</button>}
        </div>
      </form>
      {msg && <div className="small">{msg}</div>}
      {error && <div className="error">{error}</div>}
      {dados && (
        <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {dados.manuais.map((x) => (
            <li key={x.id} className="field-row" style={{ justifyContent: 'space-between' }}>
              <span><strong>{x.nome}</strong> <span className="muted">· {TIPOS_CARACTERISTICA[x.tipo]?.nome} · {x.categoria}</span></span>
              <span className="field-row">
                <button type="button" className="btn ghost small" onClick={() => { setEditando(x.id); setForm({ nome: x.nome, tipo: x.tipo, categoria: x.categoria === 'Restrita' ? '' : x.categoria, descricao: x.descricao }); }}>Editar</button>
                <button type="button" className="btn ghost small" onClick={() => apagar(x)}>Apagar</button>
              </span>
            </li>
          ))}
          {dados.fixas.map((x) => (
            <li key={x.id} className="field-row muted">
              <span><strong>{x.nome}</strong> · {TIPOS_CARACTERISTICA[x.tipo]?.nome} · {x.categoria} (do livro, fixa)</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
