// Rolagem local (fora das mesas). Dentro de uma mesa quem rola é o servidor.
export function rollLocal(expr) {
  const clean = String(expr).toLowerCase().replace(/\s+/g, '');
  const terms = clean.match(/[+-]?[^+-]+/g) || [];
  let total = 0;
  const parts = [];
  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1;
    const t = raw.replace(/^[+-]/, '');
    const m = t.match(/^(\d*)d(\d+)(?:k([hl])(\d+)|min(\d+))?$/);
    if (m) {
      const n = Math.min(100, Number(m[1] || 1));
      const sides = Number(m[2]);
      const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * sides));
      let kept = rolls;
      if (m[3]) kept = [...rolls].sort((a, b) => (m[3] === 'h' ? b - a : a - b)).slice(0, Number(m[4]));
      if (m[5]) kept = rolls.map((v) => Math.max(v, Number(m[5]))); // nunca abaixo do dado que ficou
      total += sign * kept.reduce((a, b) => a + b, 0);
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}[${rolls.join(',')}${m[3] || m[5] ? '→' + kept.join(',') : ''}]`);
    } else if (/^\d+$/.test(t)) {
      total += sign * Number(t);
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}`);
    } else return { error: 'Expressão inválida' };
  }
  return { total, detail: parts.join(' ') };
}

// Modos de rolagem: quantos d20 a mais (positivo fica com o maior, negativo com o menor).
const MODOS = { normal: 0, vantagem: 1, dupla: 2, desvantagem: -1, duplaDes: -2 };
// Junta o modo escolhido com a desvantagem das condições: uma vantagem anula uma desvantagem.
export function modoCom(modo, desvantagem = 0) {
  const n = Math.max(-2, Math.min(2, (MODOS[modo] || 0) - desvantagem));
  return Object.keys(MODOS).find((k) => MODOS[k] === n);
}

// Monta "1d20+X" respeitando vantagem/desvantagem.
export function d20Expr(bonus, modo = 'normal') {
  const n = MODOS[modo] || 0;
  const base = n > 0 ? `${n + 1}d20kh1` : n < 0 ? `${1 - n}d20kl1` : '1d20';
  return base + (bonus ? (bonus > 0 ? '+' + bonus : String(bonus)) : '');
}

// Dados Iguais (livro): com vantagem, se dois d20 saírem iguais, dá para rolar 1 deles de novo.
// Devolve { igual, fica } (o valor repetido e o maior dos outros dados) ou null. Com desvantagem não compensa.
export function dadosIguais(detail) {
  const m = String(detail || '').match(/^\d+d20kh1\[([\d,]+)→/);
  const rolls = m ? m[1].split(',').map(Number) : [];
  const igual = rolls.filter((v, i) => rolls.indexOf(v) !== i).sort((a, b) => b - a)[0];
  return igual ? { igual, fica: Math.max(...rolls) } : null;
}
