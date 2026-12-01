# Fichas de Britânia

Site para criar fichas do RPG **Nanatsu (Britânia)** e jogar em mesas com mapa e tokens. Funciona no celular e no computador.

## O que tem
- Login por usuário (mestre e jogador usam a mesma conta).
- Fichas: raça (com subtipos/cores de Demônio e tipos de Espírito), classe, nível, 24 pontos de atributo,
  18 perícias base + perícias exclusivas, treinado/mestre com contador de 3 treinos, características
  (com bônus de Espírito), magias, PV/PE, CA/RD/CD, Atenção e **Cálculo de Poder automático**.
- Mesas **livres** (qualquer um entra) e **fechadas** (o mestre convida pelo nome do personagem ou aprova pedidos).
- Mapa: o mestre envia a imagem, cada jogador coloca e arrasta o próprio token, tudo ao vivo.
- Rolagens pela ficha (perícias, atributos, magias) ou livres (`2d6+3`, `2d20kh1+5`), visíveis para a mesa, com opção secreta.

## Rodar no computador
Precisa do Node.js 22.13 ou mais novo.

```bash
npm install
npm run install:client
npm run build
npm start          # abre em http://localhost:3000
```

Os dados ficam na pasta `data/` (banco SQLite e imagens enviadas). Para outros jogadores acessarem,
o site precisa estar num servidor (Render, Railway, Fly.io, VPS…) com a pasta `data/` persistente.
Variáveis opcionais: `PORT`, `DATA_DIR`, `SESSION_SECRET`, `NODE_ENV=production` (exige HTTPS para o cookie).

## Desenvolvimento
`npm run dev` (servidor) e `npm --prefix client run dev` (site com recarga automática em http://localhost:5173).

## Regras
Todas as regras e suposições estão em `client/src/rules.js` e na página **Regras** do site.
