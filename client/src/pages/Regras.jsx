import { CLASSES, RACAS, TIPOS_CARACTERISTICA } from '../rules';
import { CONDICOES } from '../condicoes';
import { CARACTERISTICAS } from '../catalogo';
import { BESTIARIO, HISTORIAS, TERRENOS } from '../mundo';

const AFINIDADES = CARACTERISTICAS.filter((c) => c.categoria === 'Afinidade Mágica');

export default function Regras() {
  return (
    <div className="stack-lg regras">
      <section className="card">
        <h2>Resumo das regras usadas pelo site</h2>
        <h3>Perícias</h3>
        <ul>
          <li>Sem treino: soma só o modificador do atributo.</li>
          <li>Treinado: +5 fixo. Vem de características, do mestre ou da criação (depende da classe).</li>
          <li>Mestre: treinar 3 vezes e tirar 18 ou mais em 1d20 (18 aprendeu, 19 tão bem quanto quem ensinou, 20 melhor que ele; 17 deixa “no caminho” e o próximo teste precisa de 17+), ou treinar 3 vezes e vencer alguém que já é mestre na perícia. Bônus vira +8, soma o dobro do modificador e o nível desde que virou mestre (Nv4 → +0, Nv5 → +1…).</li>
          <li>Mestre em Vontade: soma o nível ×3 na CD (no lugar de ×2). Mestre em Reflexo: ganha uma Reação adicional. Mestre em Fortitude: soma o mod. de Constituição ×2 na CA.</li>
          <li>Perícias exclusivas podem ser criadas em cada ficha.</li>
          <li>Atributos: Fortitude Con; Atletismo Con/Des; Acrobacia, Furtividade e Reflexo Des; Luta Des/For; Feitiçaria Sab/Int; História, Direção e Percepção Sab; Investigação, Intuição e Ferreiro Int; Vontade Sab/Car; Persuasão, Enganação e Intimidação Car; Ofício Int/Car/For.</li>
        </ul>
        <h3>Ações</h3>
        <ul>
          <li>São 4 tipos: comum, bônus, reação e movimento. As 4 juntas formam uma ação completa.</li>
          <li>Comum: ataques e magias mais poderosas. Uma ação bônus mais uma de movimento valem uma comum.</li>
          <li>Bônus: ações auxiliares (cura, proteção, fortalecimento), em geral no começo ou no fim do turno.</li>
          <li>Reação: defesa, para esquivar ou resistir a efeitos mágicos ou mundanos.</li>
          <li>Movimento: para se deslocar.</li>
        </ul>
        <h3>Dados</h3>
        <ul>
          <li>Testes de perícia, de Morte e de Maestria usam 1d20 (o de perícia soma o bônus dela).</li>
          <li>Dados iguais: ao rolar o mesmo teste duas ou mais vezes juntas e tirar o mesmo valor, você pode rolar 1 dos dados de novo e fica com o novo resultado. O site oferece isso nas rolagens com vantagem.</li>
          <li>Dados de dano vão de d6 a d12. Com uma característica ou Tesouro Sagrado que permita, chegam a d15.</li>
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
        <h3>Diferença de Poder</h3>
        <ul>
          <li>Oponente com mais que o dobro do seu Poder Total: −2 em acerto. Com 4× ou mais: −4 em acerto e Reflexo.</li>
          <li>Você com mais que o dobro do dele: vantagem nos ataques e +1 de CD por inimigo. Com 4× ou mais: dupla vantagem e +2 de CD e RD por inimigo.</li>
          <li>Proporção de Poder, em magias com teste contra a CD: compare o nível ligado ao atributo do teste (Força para Con e For, Magia para Int e Sab, Espírito para Des e Car). Se o do alvo for 2× o seu, ele não é afetado. Se for mais de 4×, você faz o mesmo teste para ver se a própria magia te atinge.</li>
        </ul>
        <h3>Características</h3>
        <ul>
          <li>De Raça: origem biológica ou ancestral. Extra: vem de algo externo, como afinidades e resistências. Única: nasce da essência do personagem; todo jogador tem ao menos uma. Especial: junta dois ou mais tipos, ou não se encaixa em nenhum.</li>
          <li>Evolução: com treino ou pré-requisitos, uma característica sobe de patamar (Afinidade → Afinidade Superior; Resistência → Resistência Superior → Imunidade).</li>
          <li>Fusão: duas ou mais características parecidas viram uma nova. Do mesmo tipo, mantém o tipo; de tipos diferentes, vale o maior (Raça, Extra, Única). Se abranger várias naturezas ao mesmo tempo, vira Especial. Também dá para sacrificar características para forçar a evolução de uma Especial.</li>
          <li>Definitiva: nunca é obtida direto. Exige unir ou sacrificar várias características e cumprir pré-requisitos rigorosos.</li>
          <li>Mágica: no máximo 2 na ficha, com só 1 ligada à inata por vez. Só uma pessoa viva no mundo usa cada uma. Se outra já usa, a sua ocupa espaço, mas fica selada até ela abrir mão ou ser eliminada. Dá para desligar a qualquer momento, e os efeitos das Magias Integradas saem na hora.</li>
          <li>Magias Integradas: ao ligar uma Característica Mágica, você recebe a Magia Integrada Base. Cada nova custa 2 slots de Magia Derivada ou 3 upgrades já feitos, e vale na inata e em todas as derivadas.</li>
        </ul>
        <h3>Afinidades Mágicas</h3>
        <ul>
          {AFINIDADES.map((a) => <li key={a.id}><strong>{a.nome}</strong>: {a.descricao}</li>)}
          <li>Uma magia só pode ser imbuída com uma afinidade por vez. Luz, Trevas e Natureza são opostas e, em situações normais, não ficam na mesma pessoa.</li>
        </ul>
        <h3>Condições e penalidades</h3>
        <ul>
          {CONDICOES.map((c) => <li key={c.id}><strong>{c.nome}</strong>: {c.texto}</li>)}
          <li>As penalidades mudam os valores de combate da ficha, mas não o Nível de Poder.</li>
        </ul>
        <h3>Escudos</h3>
        <ul>
          <li>Defesa Passiva: vale sempre que o escudo está na mão. Dá a CA e a RD dele e leva 20% do dano de ataques de contato (cada um aplica a própria RD).</li>
          <li>Defesa Completa: gasta uma ação comum e a de movimento. A CA e a RD do escudo entram de novo, ele leva o golpe inteiro e você não ataca no turno.</li>
          <li>Com 0 PV o escudo quebra, e o dano que sobra não passa para você. Quebrado, não protege até ser reparado na forja.</li>
          <li>Madeira Reforçada, Ferro e Pesado pedem proficiência; sem ela, não dá para usar magias. Ferro pede 18 de Con e Pesado mais de 20; abaixo disso, metade do deslocamento e do alcance físico. O Estilo Defensivo conta como proficiência e tira as penalidades.</li>
        </ul>
        <h3>Classes</h3>
        <ul>
          {Object.values(CLASSES).map((c) => (
            <li key={c.nome}>{c.nome}: {c.pericias} perícias, {c.vidaBase} de vida base + Con, {c.pePorNivel} PE por nível.</li>
          ))}
        </ul>
        <h3>Raças</h3>
        <ul>
          {Object.entries(RACAS).map(([k, r]) => (
            <li key={k}><strong>{r.nome}</strong>: {r.notas}{HISTORIAS[k] && <details><summary>História</summary><p>{HISTORIAS[k]}</p></details>}</li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h2>Terrenos e áreas difíceis</h2>
        {TERRENOS.map((t) => (
          <details key={t.nome}>
            <summary><strong>{t.nome}</strong>: {t.resumo}</summary>
            <ul>{t.regras.map((r) => <li key={r}>{r}</li>)}</ul>
          </details>
        ))}
      </section>
      <section className="card">
        <h2>Bestiário</h2>
        {BESTIARIO.map((b) => (
          <details key={b.nome}>
            <summary><strong>{b.nome}</strong></summary>
            <p><span className="muted">Habitat:</span> {b.habitat}</p>
            <p>{b.descricao}</p>
          </details>
        ))}
      </section>
      <section className="card">
        <h2>Regras de cálculo e suposições</h2>
        <ul>
          <li>Modificador de atributo: 10 → 0, 11–12 → +1, 13–14 → +2, e assim por diante. Limite 30 (pode ser aumentado na ficha).</li>
          <li>PV = vida base da classe (uma vez) + (vida da raça + mod. Con) × nível. Lutador soma também o nível.</li>
          <li>CA base = 8 + Nível + mod. Con + mod. Des (Mestre em Fortitude: Con ×2) (Gigante: For no lugar de Des). Modificadores negativos não a deixam abaixo de 8 + Nível. No Nível de Poder, CA, RD e CD contam o valor base mais o que magias e características aumentam. O que vem de itens (armaduras, escudos ou qualquer outro) não conta nesses três, nem os bônus de Fortitude, Reflexo e Vontade de armaduras e escudos.</li>
          <li>CD base = 10 + 2×Nível (3× com Mestre em Vontade) + mod. Des + mod. For (os dois atributos podem ser trocados na ficha) + bônus da classe.</li>
          <li>Alcance físico: pela altura. Até 0,45 m de altura são 0,3 m, e cada 0,36 m a mais soma 0,3 m (1,70 m = 1,5 m; 12 m = 10,2 m), metade para a frente e metade para trás, + o alcance da arma equipada. Sem altura na ficha, vale o valor antigo: 3 m; Fada 1 m; Gigante 5,5 m. O mágico é calculado em cima do físico. Alcance mágico: Lutador e Desbravador = físico + metade; Mesclado = 2× o físico; Mago = 4× o físico. Mesclado e Mago no nível 4: +50% no mágico. Fada sempre soma +2 m no mágico.</li>
          <li>RD: calculada pela classe e raça, com campo de bônus para qualquer RD extra.</li>
          <li>No Poder, cada magia soma o PE que ela gasta (custo × 2): uma magia de custo 2 soma 4.</li>
        </ul>
        <p className="small muted">Todos esses valores podem ser corrigidos na aba “Ajustes” da ficha.</p>
      </section>
    </div>
  );
}
