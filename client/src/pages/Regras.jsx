import { CLASSES, RACAS, TIPOS_CARACTERISTICA } from '../rules';

export default function Regras() {
  return (
    <div className="stack-lg regras">
      <section className="card">
        <h2>Resumo das regras usadas pelo site</h2>
        <h3>Perícias</h3>
        <ul>
          <li>Sem treino: soma só o modificador do atributo.</li>
          <li>Treinado: +5 fixo. Vem de características, do mestre ou da criação (depende da classe).</li>
          <li>Mestre: treinar 3 vezes e tirar 18 ou mais em 1d20 (18 aprendeu, 19 tão bem quanto quem ensinou, 20 melhor que ele; 17 deixa “no caminho” e o próximo teste precisa de 17+). Bônus vira +8, soma o dobro do modificador e o nível desde que virou mestre (Nv4 → +0, Nv5 → +1…).</li>
          <li>Mestre em Vontade: soma o nível ×3 na CD (no lugar de ×2). Mestre em Reflexo: ganha uma Reação adicional. Mestre em Fortitude: soma o mod. de Constituição ×2 na CA.</li>
          <li>Perícias exclusivas podem ser criadas em cada ficha.</li>
          <li>Atributos: Fortitude Con; Atletismo Con/Des; Acrobacia, Furtividade e Reflexo Des; Luta Des/For; Feitiçaria Sab/Int; História, Direção e Percepção Sab; Investigação, Intuição e Ferreiro Int; Vontade Sab/Car; Persuasão, Enganação e Intimidação Car; Ofício Int/Car/For.</li>
        </ul>
        <h3>Cálculo de Poder</h3>
        <ul>
          <li>Força = (PV + pontos de Con e For + CA base + Fortitude) × Nível</li>
          <li>PE = 6 de base (todo ser) + PE da raça + PE por nível da classe</li>
          <li>Magia = (PE + pontos de Int e Sab + PE das Magias (custo × 2) + Feitiçaria) × Nível</li>
          <li>Espírito = CD base + (pontos de Des e Car + nº de perícias treinadas + RD base + Vontade) × Nível + bônus das Características</li>
          <li>Mestre em uma perícia conta como duas no cálculo.</li>
          <li>Bônus das características no Espírito: {Object.values(TIPOS_CARACTERISTICA).map((t) => `${t.nome} +${t.bonus}`).join(', ')}.</li>
        </ul>
        <h3>Classes</h3>
        <ul>
          {Object.values(CLASSES).map((c) => (
            <li key={c.nome}>{c.nome}: {c.pericias} perícias, {c.vidaBase} de vida base + Con, {c.pePorNivel} PE por nível.</li>
          ))}
        </ul>
        <h3>Raças</h3>
        <ul>
          {Object.values(RACAS).map((r) => (
            <li key={r.nome}><strong>{r.nome}</strong>: {r.notas}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Regras de cálculo e suposições</h2>
        <ul>
          <li>Modificador de atributo: 10 → 0, 11–12 → +1, 13–14 → +2, e assim por diante. Limite 30 (pode ser aumentado na ficha).</li>
          <li>PV = vida base da classe (uma vez) + (vida da raça + mod. Con) × nível. Lutador soma também o nível.</li>
          <li>CA base = 8 + Nível + mod. Con + mod. Des (Mestre em Fortitude: Con ×2) (Gigante: For no lugar de Des). Modificadores negativos não a deixam abaixo de 8 + Nível. Armaduras e escudos equipados somam por cima, mas essa CA (e os bônus de Fortitude, Reflexo e Vontade deles) não conta no nível de poder.</li>
          <li>CD base = 10 + 2×Nível (3× com Mestre em Vontade) + mod. Des + mod. For (os dois atributos podem ser trocados na ficha) + bônus da classe.</li>
          <li>Alcance físico: 3 m; Fada 1 m; Gigante 5,5 m; + o alcance da arma equipada (o mágico é calculado em cima dele). Alcance mágico: Lutador e Desbravador = físico + metade; Mesclado = 2× o físico; Mago = 4× o físico. Mesclado e Mago no nível 4: +50% no mágico. Fada sempre soma +2 m no mágico.</li>
          <li>RD: calculada pela classe e raça, com campo de bônus para qualquer RD extra.</li>
          <li>No Poder, cada magia soma o PE que ela gasta (custo × 2): uma magia de custo 2 soma 4.</li>
        </ul>
        <p className="small muted">Todos esses valores podem ser corrigidos na aba “Ajustes” da ficha.</p>
      </section>
    </div>
  );
}
