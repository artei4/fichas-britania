// Rola expressões como "1d20+7", "2d6+1d4-2", "d20".
// "1d20min12" nunca fica abaixo de 12 (dado igual rolado de novo: o outro dado continua valendo).
// Também aceita vantagem/desvantagem: "2d20kh1+5" (mantém o maior) e "2d20kl1" (mantém o menor).
const crypto = require('crypto');

function die(sides) {
  return crypto.randomInt(1, sides + 1);
}

function rollExpression(expr) {
  const clean = String(expr).toLowerCase().replace(/\s+/g, '');
  if (!clean || clean.length > 60) return { error: 'Expressão inválida.' };
  const terms = clean.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join('') !== clean) return { error: 'Expressão inválida.' };
  let total = 0;
  const parts = [];
  let dice = 0;
  for (const raw of terms) {
    const sign = raw.startsWith('-') ? -1 : 1;
    const t = raw.replace(/^[+-]/, '');
    const m = t.match(/^(\d*)d(\d+)(?:k([hl])(\d+)|min(\d+))?$/);
    if (m) {
      const n = Number(m[1] || 1);
      const sides = Number(m[2]);
      dice += n;
      if (n < 1 || n > 100 || sides < 2 || sides > 1000 || dice > 200) return { error: 'Dados demais ou lados inválidos.' };
      const rolls = Array.from({ length: n }, () => die(sides));
      let kept = rolls;
      if (m[3]) {
        const k = Math.min(n, Number(m[4]));
        const sorted = [...rolls].sort((a, b) => (m[3] === 'h' ? b - a : a - b));
        kept = sorted.slice(0, k);
      }
      if (m[5]) kept = rolls.map((v) => Math.max(v, Number(m[5])));
      const sum = kept.reduce((a, b) => a + b, 0);
      total += sign * sum;
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}[${rolls.join(',')}${m[3] || m[5] ? '→' + kept.join(',') : ''}]`);
    } else if (/^\d+$/.test(t)) {
      total += sign * Number(t);
      parts.push(`${sign < 0 ? '-' : parts.length ? '+' : ''}${t}`);
    } else return { error: 'Expressão inválida.' };
  }
  return { total, detail: parts.join(' ') };
}

module.exports = { rollExpression };
