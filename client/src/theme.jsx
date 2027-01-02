// Visual de Britânia: ícones, emblema, cenário e cores de cada raça (vindos do protótipo do Arthur).
import { useState } from 'react';
import { DADO_PERICIAS, SIMBOLOS_ABAS } from './simbolosAbas';

// Cores por raça. accent = cor principal, pale = fundo claro, canvas = fundo da página, dark = texto/realces.
export const TEMAS_RACA = {
  fada: { nome: 'Fadas', color: '#446947', pale: '#e4edda', canvas: '#edf1e5', dark: '#233e2a', motif: 'forest', title: 'O chamado da floresta', desc: 'Entre raízes ancestrais e magia viva, seu poder floresce.' },
  gigante: { nome: 'Gigante', color: '#925022', pale: '#f1dfc7', canvas: '#f3eadc', dark: '#58361f', motif: 'earth', title: 'A força da terra', desc: 'A memória das montanhas vive em cada um dos seus passos.' },
  vampiro: { nome: 'Vampiro', color: '#993d49', pale: '#f2dfe2', canvas: '#f4e9e9', dark: '#51242f', motif: 'blood', title: 'O sussurro da noite', desc: 'Sob o véu carmesim, uma linhagem que desafia o tempo.' },
  dragonico: { nome: 'Dragões', color: '#356983', pale: '#ddebf1', canvas: '#e8f0f3', dark: '#203f55', motif: 'dragon', title: 'O despertar dos dragões', desc: 'Escamas ancestrais. Um coração que carrega a tempestade.' },
  deusa: { nome: 'Deusas', color: '#74613b', pale: '#faf7e9', canvas: '#f6f4ea', dark: '#5d5138', motif: 'divine', title: 'A luz da divindade', desc: 'Entre o céu e a terra, sua presença ilumina o destino.' },
  demonio: { nome: 'Demônios', color: '#454049', pale: '#dfdce2', canvas: '#eae7ec', dark: '#2a2632', motif: 'demon', title: 'A marca do abismo', desc: 'Das sombras mais antigas, um poder que não se curva.' },
  espirito: { nome: 'Espírito', color: '#76568d', pale: '#eae0f2', canvas: '#f0eaf5', dark: '#443050', motif: 'spirit', title: 'Além do mundo visível', desc: 'Ecos de outro plano, entrelaçados à sua essência.' },
  humano: { nome: 'Humano', color: '#5f6863', pale: '#e1e5df', canvas: '#edf0e9', dark: '#35423c', motif: 'human', title: 'Um destino a ser escrito', desc: 'Não é sua origem, mas suas escolhas que fazem uma lenda.' },
};
export const TEMA_PADRAO = { color: '#446947', pale: '#e4edda', canvas: '#f3f1e8', dark: '#233e2a' };

// Variáveis CSS da raça, para usar em style={...}
export function varsDaRaca(raca) {
  const t = TEMAS_RACA[raca] || TEMA_PADRAO;
  return { '--accent': t.color, '--pale': t.pale, '--dark': t.dark, '--canvas': t.canvas };
}

export function Icon({ name, className = '' }) {
  const paths = {
    book: 'M12 5C8 2 4 3 2 4v16c4-2 7-1 10 1 3-2 6-3 10-1V4c-3-1-6-2-10 1Zm0 0v16',
    leaf: 'M20 3C9 2 2 9 5 16s16 4 15-13ZM4 21 16 8M8 16v-5m0 5h6',
    shield: 'm12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6Zm-4 10 3 3 5-6',
    star: 'm12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
    plus: 'M12 5v14M5 12h14', arrow: 'M19 12H5m6-6-6 6 6 6',
    dice: 'm12 2 10 7-4 12H6L2 9Zm0 0L6 21M12 2l6 19M2 9h20',
    check: 'm5 12 4 4L19 6', close: 'm6 6 12 12M6 18 18 6',
    heart: 'M20 4c-3-2-6 0-8 2-2-2-5-4-8-2-7 5 8 17 8 17S27 9 20 4Z',
    camera: 'M3 7h5l2-3h4l2 3h5v13H3Zm13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 22v-3a8 8 0 0 1 16 0v3',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`icon ${className}`}><path d={paths[name] || paths.star} /></svg>;
}
// Símbolo feito à mão de cada aba da ficha (pericias, atributos, caracteristicas, magias, itens, ajustes, notas).
export function SimboloAba({ aba }) {
  if (!SIMBOLOS_ABAS[aba] && aba !== 'pericias') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icon simbolo-aba"><path d="M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4" /></svg>;
  if (aba === 'pericias') return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="icon simbolo-aba"><path d={DADO_PERICIAS} /></svg>;
  return <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true" className="icon simbolo-aba"><path d={SIMBOLOS_ABAS[aba]} /></svg>;
}
export function Emblem({ size = 'h-12 w-12' }) {
  const [error, setError] = useState(false);
  return <span className={"emblem " + size}>{error ? <Icon name="shield" /> : <img src="/images/simbolo-britania.webp" width="350" height="200" decoding="async" onError={() => setError(true)} alt="Símbolo de Britânia" />}</span>;
}
export function Scenery({ motif }) {
  return <svg viewBox="530 -35 720 420" preserveAspectRatio="xMidYMid meet" aria-hidden="true" className="scenery">
    <defs>
      <linearGradient id="fade"><stop stopColor="currentColor" stopOpacity=".02" /><stop offset="1" stopColor="currentColor" stopOpacity=".18" /></linearGradient>
      <radialGradient id="glow"><stop stopColor="#fffce0" stopOpacity=".9" /><stop offset="1" stopColor="#fffce0" stopOpacity="0" /></radialGradient>
      <radialGradient id="starlight"><stop stopColor="#fffef6" /><stop offset=".24" stopColor="#fff6c5" stopOpacity=".95" /><stop offset="1" stopColor="#c2a15f" stopOpacity="0" /></radialGradient>
      <linearGradient id="soul" x1="0" x2=".7" y2="1"><stop stopColor="#fffaff" stopOpacity=".95" /><stop offset=".4" stopColor="#b094cf" stopOpacity=".6" /><stop offset="1" stopColor="#76568d" stopOpacity=".1" /></linearGradient>
      <mask id="crescent"><circle cx="1040" cy="103" r="65" fill="white" /><circle cx="1068" cy="83" r="63" fill="black" /></mask>
    </defs>
    {motif === 'forest' && <g>
      <ellipse cx="950" cy="130" rx="300" ry="210" fill="url(#glow)" />
      {[620, 755, 890, 1050, 1170].map((x, i) => <g key={x} opacity={.12 + i * .035}>
        <path d={`M${x} 340Q${x - 22} 180 ${x + 12} -30L${x + 29} -30Q${x + 8} 185 ${x + 40} 340Z`} fill="currentColor" />
        <path d={`M${x + 16} 130q-70-25-100-95m100 65q70-20 110-100m-108 210q-45-30-75-85`} fill="none" stroke="currentColor" strokeWidth="9" />
        {[0, 1, 2, 3].map(j => <ellipse key={j} cx={x - 60 + j * 43} cy={24 + j % 2 * 47} rx="58" ry="24" transform={`rotate(${-24 + j * 19} ${x - 60 + j * 43} ${24 + j % 2 * 47})`} fill="currentColor" />)}
      </g>)}
      <path d="M0 330Q300 300 500 323T1200 270V340H0Z" fill="currentColor" opacity=".1" />
      {[650, 800, 930, 1080].map(x => <g key={x} fill="currentColor" opacity=".3"><path d={`M${x} 340q-24-70-8-112 34 32 8 112m0 0q18-55 57-65-5 43-57 65`} /><path d={`M${x} 340q-50-36-70-20 28 28 70 20`} /></g>)}
      {[760, 870, 990, 1090].map((x, i) => <circle key={x} cx={x} cy={135 + i % 2 * 60} r="3" fill="#b39b4b" opacity=".65" />)}
    </g>}
    {motif === 'earth' && <g fill="currentColor"><path d="m480 340 240-230 105 111 122-192 253 311Z" opacity=".12" /><path d="m650 340 159-160 92 81 120-117 179 196Z" opacity=".22" /><path d="m0 325 470-25 170 40Zm810 15 35-86 102-18 55 104Zm204 0 42-58 144-43v101Z" opacity=".35" /><path d="m827 340 22-59 79-15-46 74m176-11 32-39 110-20" fill="none" stroke="#d9b98d" strokeWidth="3" /></g>}
    {motif === 'blood' && <g fill="none" stroke="#a52d43">
      <circle cx="1040" cy="103" r="65" fill="#993d49" stroke="none" mask="url(#crescent)" opacity=".42" />
      {[{ x: 610, length: 105 }, { x: 693, length: 205 }, { x: 780, length: 140 }, { x: 865, length: 265 }, { x: 937, length: 65 }, { x: 1165, length: 175 }].map(({ x, length }, i) => <g key={x}>
        <path d={`M${x - 5} 8Q${x} 18 ${x - 2} 42L${x - 2} ${length - 16}C${x - 2} ${length - 8} ${x - 12} ${length - 2} ${x - 12} ${length + 8}A12 13 0 0 0 ${x + 12} ${length + 8}C${x + 12} ${length - 2} ${x + 2} ${length - 8} ${x + 2} ${length - 16}L${x + 2} 42Q${x} 18 ${x + 5} 8Z`} fill="#a52d43" stroke="none" opacity={.25 + i % 3 * .08} />
        <path d={`M${x - 4} ${length + 3}q-3 5-1 8`} stroke="#f9d4d7" strokeWidth="2" strokeLinecap="round" opacity=".55" />
      </g>)}
      {[{ x: 657, y: 250 }, { x: 817, y: 305 }, { x: 1110, y: 245 }].map(({ x, y }) => <path key={x} d={`M${x} ${y - 15}C${x - 2} ${y - 6} ${x - 9} ${y} ${x - 9} ${y + 6}A9 10 0 0 0 ${x + 9} ${y + 6}C${x + 9} ${y} ${x + 2} ${y - 6} ${x} ${y - 15}Z`} fill="#a52d43" stroke="none" opacity=".35" />)}
    </g>}
    {motif === 'dragon' && <g stroke="currentColor" fill="none" opacity=".23">{Array.from({ length: 6 }, (_, i) => <g key={i}>{Array.from({ length: 6 }, (_, j) => <path key={j} d={`M${620 + j * 110 + i % 2 * 55} ${i * 60 - 25}q55 110 110 0`} strokeWidth="2" />)}</g>)}<path d="m850 300 150-210 30 92 112-57-120 165 5-105Z" fill="currentColor" opacity=".35" /></g>}
    {motif === 'divine' && <g>
      <ellipse cx="1010" cy="150" rx="220" ry="180" fill="url(#glow)" />
      {Array.from({ length: 32 }, (_, i) => {
        const x = 580 + (i * 97) % 610, y = 18 + (i * 71) % 305, size = 10 + i % 4 * 4;
        return <g key={i}><circle cx={x} cy={y} r={size} fill="url(#starlight)" /><circle cx={x} cy={y} r={i % 3 === 0 ? 2.5 : 1.5} fill="#b49651" opacity=".65" />{i % 4 === 0 && <path d={`M${x - 7} ${y}h14m-7-7v14`} stroke="#a88a4a" strokeWidth="1" opacity=".45" />}</g>;
      })}
      <g fill="none" stroke="#8e7540" strokeLinecap="round">
        <path d="M886 154Q1000 44 1114 154Q1000 264 886 154Z" fill="#fffdf3" fillOpacity=".5" strokeWidth="3" opacity=".55" />
        <circle cx="1000" cy="154" r="39" strokeWidth="2" opacity=".55" />
        <circle cx="1000" cy="154" r="17" fill="#9e8347" opacity=".55" />
        <circle cx="1008" cy="145" r="5" fill="#fffef4" stroke="none" />
        {[-2, -1, 0, 1, 2].map(i => <path key={i} d={`M${1000 + i * 35} ${96 + Math.abs(i) * 9}l${i * 8} -24`} strokeWidth="2" opacity=".45" />)}
      </g>
    </g>}
    {motif === 'spirit' && <g>
      <ellipse cx="1000" cy="160" rx="190" ry="170" fill="url(#glow)" opacity=".65" />
      <path d="M1020 25C1100 80 1099 140 1055 194C1021 238 1083 258 1120 251C1077 306 986 331 934 292C891 260 927 217 915 179C881 75 971 67 1020 25Z" fill="url(#soul)" stroke="#9070ad" strokeOpacity=".3" strokeWidth="2" />
      <path d="M1020 49C1035 110 965 132 968 196C970 242 1002 258 1031 267C979 271 947 248 952 205C956 150 1024 120 1020 49Z" fill="#fffcff" opacity=".45" />
      <ellipse cx="976" cy="141" rx="8" ry="13" fill="#76568d" opacity=".45" transform="rotate(15 976 141)" />
      <ellipse cx="1016" cy="141" rx="8" ry="13" fill="#76568d" opacity=".45" transform="rotate(-15 1016 141)" />
      {[0, 1, 2, 3].map(i => <path key={i} d={`M${778 + i * 105} ${270 - i % 2 * 70}q-20-30 3-54 18 23-3 54Z`} fill="#b59acb" opacity=".25" />)}
    </g>}
    {['demon', 'human'].includes(motif) && <g fill="none" stroke="currentColor" opacity=".24">
      {[70, 110, 155, 195].map(r => <circle key={r} cx="1010" cy="160" r={r} strokeWidth={r === 110 ? 5 : 1} />)}
      {motif === 'demon' && <path d="m1010 14 95 276-250-174h310L910 290Z" strokeWidth="3" />}
      {motif === 'human' && <path d="M850 340V190h45v-60h40v60h80v-85h40v85h40v150m-140-65h100m-50-50v115" strokeWidth="8" />}
    </g>}
  </svg>;
}
