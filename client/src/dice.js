// Rolagem local (fora das mesas). Dentro de uma mesa quem rola é o servidor.
export function rollLocal(expr) {
  const clean = String(expr).toLowerCase().replace(/\s+/g, '');
  const terms = clean.match(/[+-]?[^+-]+/g) || [];
  let total = 0;
  const parts = [];
  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1;
    const t = raw.replace(/^[+-]/, '');
    const m = t.match(/^(\d*)d(\d+)(?:k([hl])(\d+))?$/);
    if (m) {
      const n = Math.min(100, Number(m[1] || 1));
      const sides = Number(m[2]);
      const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * sides));
      let kept = rolls;
      if (m[3]) kept = [...rolls].sort((a, b) => (m[3] === 'h' ? b - a : a - b)).slice(0, Number(m[4]));
      total += sign * kept.reduce((a, b) => a + b, 0);
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}[${rolls.join(',')}${m[3] ? '→' + kept.join(',') : ''}]`);
    } else if (/^\d+$/.test(t)) {
      total += sign * Number(t);
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}`);
    } else return { error: 'Expressão inválida' };
  }
  return { total, detail: parts.join(' ') };
}

// Monta "1d20+X" respeitando vantagem/desvantagem.
export function d20Expr(bonus, modo = 'normal') {
  const base = modo === 'vantagem' ? '2d20kh1' : modo === 'desvantagem' ? '2d20kl1' : modo === 'dupla' ? '3d20kh1' : '1d20';
  return base + (bonus ? (bonus > 0 ? '+' + bonus : String(bonus)) : '');
}
