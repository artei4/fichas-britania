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
    {!conta.admin && <MinhasRestritas />}
    {conta.admin && <AcessoBencaos />}
    {conta.admin && <CatalogoRestrito />}
    </div>
  );
}

// Sugestões de contas enquanto digita (mesma busca do Compartilhar).
function useSugestoes(nome) {
  const [sugestoes, setSugestoes] = useState([]);
  useEffect(() => {
    const q = nome.trim();
    if (q.length < 2) return setSugestoes([]);
    const h = setTimeout(() => api('/users/search?q=' + encodeURIComponent(q)).then(setSugestoes).catch(() => setSugestoes([])), 200);
    return () => clearTimeout(h);
  }, [nome]);
  return sugestoes;
}
function Sugestoes({ nome, excluir = [], onPick }) {
  const sugestoes = useSugestoes(nome);
  const opcoes = sugestoes.filter((u) => u.username.toLowerCase() !== nome.trim().toLowerCase() && !excluir.includes(u.id));
  return opcoes.length > 0 && (
    <div className="user-suggest" role="listbox" aria-label="Contas encontradas">
      {opcoes.map((u) => (
        <button key={u.id} type="button" role="option" className="btn ghost small" onClick={() => onPick(u.username)}>{u.username}</button>
      ))}
    </div>
  );
}

// Só o administrador vê: escolhe quem pode ver as Bênçãos no catálogo das fichas.
function AcessoBencaos() {
  const [lista, setLista] = useState(null);
  const [nome, setNome] = useState('');
  const [error, setError] = useState('');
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
      <p className="small muted">Você sempre vê. As pessoas desta lista também veem no catálogo as características restritas (Bênçãos, Autoridade da Ira, Poder do Ódio e as que você adicionar abaixo). Características liberadas para pessoas específicas (no quadro de baixo) ficam só para essas pessoas, mesmo para quem está nesta lista. Quem já tem uma delas na ficha continua vendo a sua.</p>
      {lista && lista.length === 0 && <p className="small">Ninguém autorizado ainda.</p>}
      {lista && lista.length > 0 && (
        <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {lista.map((u) => (
            <li key={u.id} className="field-row" style={{ justifyContent: 'space-between' }}>
              <strong>{u.username}</strong>
              {u.fixo ? <span className="tiny muted">Sempre tem acesso (vê tudo)</span> : <button type="button" className="btn ghost small" onClick={() => muda(u.username, false)}>Tirar acesso</button>}
            </li>
          ))}
        </ul>
      )}
      <form className="field-row" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) muda(nome.trim(), true); }}>
        <input aria-label="Nome de usuário" placeholder="Nome de usuário" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" />
        <button className="btn primary" disabled={!nome.trim()}>Autorizar</button>
      </form>
      <Sugestoes nome={nome} excluir={(lista || []).map((u) => u.id)} onPick={setNome} />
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
  const [acessos, setAcessos] = useState([]);
  const carrega = () => {
    api('/admin/catalogo-restrito').then(setDados).catch((e) => setError(e.message));
    api('/admin/catalogo-acesso').then(setAcessos).catch(() => {});
  };
  async function mudaAcesso(caracId, username, permitir) {
    setError('');
    try {
      await api('/admin/catalogo-acesso', { method: 'PUT', body: { caracId, username, permitir } });
      carrega();
    } catch (err) {
      setError(err.message);
    }
  }
  const quemVe = (x) => <QuemVe caracId={x.id} users={acessos.filter((a) => a.carac_id === x.id)} onMuda={mudaAcesso} />;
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
    <section className="card stack narrow-card restrito-card">
      <span className="eyebrow">CATÁLOGO RESTRITO</span>
      <h3>Adicionar característica restrita</h3>
      <p className="small muted">O que você adicionar aqui aparece no catálogo das fichas só para você e para quem estiver autorizado acima. Em “Só para” você libera uma característica para pessoas específicas (ex.: a Única de um jogador): aí só elas veem essa característica. Nome começando com “Bênção” sempre conta como Especial (+60).</p>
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
      {dados && (() => {
        // Grupos: a característica "mãe" (ex.: O Escolhido) e as que seguem a permissão dela ficam numa coluna só delas.
        const maes = dados.fixas.filter((m) => dados.fixas.some((x) => x.ligadaA === m.nome));
        const noGrupo = (x) => x.ligadaA || maes.includes(x);
        const fixa = (x) => (
          <li key={x.id} className="restrita-item">
            <span><strong>{x.nome}</strong> <span className="muted">· {TIPOS_CARACTERISTICA[x.tipo]?.nome} · {x.categoria} (fixa)</span></span>
            {!x.ligadaA && quemVe(x)}
          </li>
        );
        return (
          <div className={maes.length ? 'restritas-colunas' : undefined}>
            <div>
              {maes.length > 0 && <h4 className="restritas-titulo">Outras restritas</h4>}
              <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {dados.manuais.map((x) => (
                  <li key={x.id} className="restrita-item">
                    <div className="field-row" style={{ justifyContent: 'space-between' }}>
                      <span><strong>{x.nome}</strong> <span className="muted">· {TIPOS_CARACTERISTICA[x.tipo]?.nome} · {x.categoria}</span></span>
                      <span className="field-row">
                        <button type="button" className="btn ghost small" onClick={() => { setEditando(x.id); setForm({ nome: x.nome, tipo: x.tipo, categoria: x.categoria === 'Restrita' ? '' : x.categoria, descricao: x.descricao }); }}>Editar</button>
                        <button type="button" className="btn ghost small" onClick={() => apagar(x)}>Apagar</button>
                      </span>
                    </div>
                    {quemVe(x)}
                  </li>
                ))}
                {dados.fixas.filter((x) => !noGrupo(x)).map(fixa)}
              </ul>
            </div>
            {maes.map((m) => (
              <div key={m.id} className="restritas-grupo">
                <h4 className="restritas-titulo">{m.nome} e ligadas</h4>
                <p className="tiny muted">Só “{m.nome}” tem permissão própria. Quem vê “{m.nome}” vê todas as desta coluna; quem não vê, não vê nenhuma.</p>
                <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {fixa(m)}
                  {dados.fixas.filter((x) => x.ligadaA === m.nome).map(fixa)}
                </ul>
              </div>
            ))}
          </div>
        );
      })()}
    </section>
  );
}

// Lista de quem vê uma característica restrita específica.
function QuemVe({ caracId, users, onMuda }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState('');
  return (
    <div className="quem-ve small">
      <span className="muted">{users.length ? 'Só para:' : 'Visível para todos os autorizados.'}</span>
      {users.map((u) => (
        <span key={u.user_id} className="badge">
          {u.username}
          <button type="button" className="link-btn" aria-label={'Tirar ' + u.username} onClick={() => onMuda(caracId, u.username, false)}>✕</button>
        </span>
      ))}
      {!aberto ? (
        <button type="button" className="btn ghost small" onClick={() => setAberto(true)}>+ Liberar só para alguém</button>
      ) : (
        <form className="field-row" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) { onMuda(caracId, nome.trim(), true); setNome(''); setAberto(false); } }}>
          <input aria-label="Nome de usuário" placeholder="Nome de usuário" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="off" autoFocus />
          <button className="btn primary small" disabled={!nome.trim()}>Liberar</button>
          <button type="button" className="btn ghost small" onClick={() => { setAberto(false); setNome(''); }}>Cancelar</button>
          <Sugestoes nome={nome} excluir={users.map((u) => u.user_id)} onPick={setNome} />
        </form>
      )}
    </div>
  );
}

// Para quem não é administrador: mostra as características restritas liberadas para a conta.
function MinhasRestritas() {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    api('/catalogo/bencaos').then((l) => setLista(Array.isArray(l) ? l : [])).catch(() => setLista([]));
  }, []);
  if (!lista || lista.length === 0) return null;
  return (
    <section className="card stack narrow-card">
      <span className="eyebrow">CATÁLOGO RESTRITO</span>
      <h3>Características restritas liberadas para você</h3>
      <p className="small muted">Elas aparecem no “Escolher do livro” das suas fichas, de qualquer raça, com a etiqueta “Restrita”. As que já estão na ficha não aparecem de novo na lista.</p>
      <ul className="stack small" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {lista.map((x) => (
          <li key={x.id} className="restrita-item">
            <span><strong>{x.nome}</strong> <span className="muted">· {TIPOS_CARACTERISTICA[x.tipo]?.nome} · {x.categoria}</span></span>
            {x.descricao && <span className="muted">{x.descricao}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
