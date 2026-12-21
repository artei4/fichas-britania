// Junta as mudanças de duas pessoas na mesma ficha.
// `base` é a última versão que veio do servidor, `minha` é a ficha nesta tela e `deles` é a versão nova do servidor.
// O que só um lado mudou fica com esse lado; se os dois mudaram o mesmo campo, vale o desta tela.
const ehObjeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export function igual(a, b) {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
  if (!ehObjeto(a) || !ehObjeto(b)) return false;
  // Campo ausente e campo undefined são a mesma coisa (o JSON não guarda undefined).
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => igual(a[k], b[k]));
}

// Listas de perícias, características, magias e itens: cada item tem um id único.
const listaComIds = (l) =>
  Array.isArray(l) && l.every((x) => ehObjeto(x) && x.id != null) && new Set(l.map((x) => x.id)).size === l.length;

function mesclaLista(base, minha, deles) {
  const porId = (l) => new Map(l.map((x) => [x.id, x]));
  const [b, m, d] = [base, minha, deles].map(porId);
  const fica = new Map();
  for (const id of new Set([...d.keys(), ...m.keys()])) {
    const [xb, xm, xd] = [b.get(id), m.get(id), d.get(id)];
    if (xm && xd) fica.set(id, mescla(xb, xm, xd));
    // Só um lado tem: é um item novo, ou o outro lado apagou. Apagar só vale se o item não foi mudado aqui ou lá.
    else if (!xb || !igual(xb, xm || xd)) fica.set(id, xm || xd);
  }
  // Mantém a ordem do servidor e encaixa os itens que só existem aqui logo depois do vizinho de cima.
  const ordem = deles.map((x) => x.id).filter((id) => fica.has(id));
  minha.forEach((x, i) => {
    if (!fica.has(x.id) || d.has(x.id)) return;
    const antes = minha.slice(0, i).reverse().find((y) => ordem.includes(y.id));
    ordem.splice(antes ? ordem.indexOf(antes.id) + 1 : 0, 0, x.id);
  });
  return ordem.map((id) => fica.get(id));
}

export function mescla(base, minha, deles) {
  if (igual(minha, base) || igual(minha, deles)) return deles;
  if (igual(deles, base)) return minha;
  if (ehObjeto(minha) && ehObjeto(deles)) {
    const b = ehObjeto(base) ? base : {};
    const out = {};
    for (const k of new Set([...Object.keys(deles), ...Object.keys(minha)])) {
      const v = mescla(b[k], minha[k], deles[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (listaComIds(minha) && listaComIds(deles)) return mesclaLista(listaComIds(base) ? base : [], minha, deles);
  return minha;
}
