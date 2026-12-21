# Fichas de Britânia

Site para criar fichas do RPG de **Britânia** e jogar em mesas com mapa e tokens. Funciona no celular e no computador.

## O que tem
- Login por usuário (mestre e jogador usam a mesma conta).
- Fichas: raça (com subtipos/cores de Demônio e tipos de Espírito), classe, nível, 24 pontos de atributo,
  18 perícias base + perícias exclusivas, treinado/mestre com contador de 3 treinos, características
  (com bônus de Espírito), magias, PV/PE, CA/RD/CD, Atenção e **Cálculo de Poder automático**.
- Mesas **livres** (qualquer um entra) e **fechadas** (o mestre convida pelo nome do personagem ou aprova pedidos).
- Mapa: o mestre envia a imagem, cada jogador coloca e arrasta o próprio token, tudo ao vivo.
- Ficha ao vivo: quem está com a mesma ficha aberta (dono, mestre ou com quem foi compartilhada) vê as mudanças sem recarregar,
  e duas pessoas podem editar ao mesmo tempo.
- Rolagens pela ficha (perícias, atributos, magias) ou livres (`2d6+3`, `2d20kh1+5`), visíveis para a mesa, com opção secreta.

## Publicar na Vercel
1. Importe este repositório na Vercel (Add New → Project). Deixe o **Root Directory vazio** (a raiz do repositório, não `client`) e o Framework Preset como **Other**. O `vercel.json` já define instalação, build e rotas.
2. Na aba **Storage** do projeto, crie e conecte:
   - **Neon** (Postgres): cria a variável `DATABASE_URL`. As tabelas são criadas sozinhas no primeiro acesso.
   - **Blob**: pode ser privado (padrão) ou público; ao conectar, cria `BLOB_STORE_ID` ou `BLOB_READ_WRITE_TOKEN` (mapas, tokens e retratos). Imagens de loja privada são entregues pelo próprio site, só para quem está logado.
   - **Upstash for Redis** (Marketplace): cria `REDIS_URL`/`KV_URL`, usado para o tempo real (tokens, rolagens e fichas) funcionar entre várias instâncias.
     Sem ele, a ficha aberta ainda se atualiza sozinha, conferindo a cada 4 segundos.
3. Em **Settings → Environment Variables**, crie `SESSION_SECRET` com um texto longo e aleatório (ex.: `openssl rand -hex 32`).
   Opcional: `ADMIN_USERNAMES` com o nome de usuário do administrador (separe vários por vírgula). Ele decide em *Minha conta* quem vê as Bênçãos. Sem essa variável, o administrador é a primeira conta criada.
4. Faça um novo deploy (Deployments → Redeploy) para ele pegar as variáveis.

Limites: imagens de até 4 MB (limite das funções da Vercel). A conexão em tempo real reconecta sozinha quando a função reinicia.

## Rodar no computador
Precisa do Node.js 22.13 ou mais novo. Sem as variáveis acima, usa SQLite e a pasta `data/`.

```bash
npm install
npm run install:client
npm run build
npm start          # abre em http://localhost:3000
```

## Desenvolvimento
`npm run dev` (servidor) e `npm --prefix client run dev` (site com recarga automática em http://localhost:5173).

## Regras
Todas as regras e suposições estão em `client/src/rules.js` e na página **Regras** do site.
