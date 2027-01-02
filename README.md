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

## Atualizações por dia
Resumo do que foi feito em cada dia, do mais recente para o mais antigo.

### 02/01/2027
- **Livro completo:** tudo o que faltava no site foi adicionado.
  - **13 condições** no quadro de combate (Queimado, Atordoado, Insanidade e outras), com as penalidades somadas e os testes para sair.
  - **Variações de classe:** Lutador de Dragão, Mago Dracônico e Mago Feérico, com 12 habilidades cada. A habilidade base entra sozinha.
  - **Evoluções dos Estilos de Combate:** Aniquilação, Hawks, Fantasma, Inquebrável, Campeão e Ultra-Veloz.
  - **Forma Bestial:** vida temporária (Xd6) e Garras de Dragão (Xd10 + nível).
  - **Magias Integradas**, por 2 slots ou 3 upgrades, e **Proporção de Poder** contra um oponente.
  - **Testes:** virar mestre ao vencer um mestre, rolar de novo um dos dados iguais e dupla desvantagem.
  - **Alcance físico pela altura** (novo campo na ficha). O mágico continua pela classe, calculado em cima do físico.
  - **Nível de Poder:** CA, RD e CD dadas por itens não contam mais, só o valor base e o que magias e características aumentam.
  - **Bafos:** um novo a cada 3 níveis e 1 + modificador mental usos por descanso curto.
  - **Escudos:** 4 modelos novos com PV, RD própria, Defesa Passiva e Completa, quebra e proficiência. O calculador de dano já divide o golpe com o escudo.
  - **Guerreiro Arcano:** níveis mínimos e Julgamento Celestial do livro. Lembrete nas habilidades cujo pré-requisito está em revisão.
  - **Características Mágicas:** no máximo 2 na ficha e só 1 ligada por vez.
  - **Página Regras:** ações, dados, diferença de poder, terrenos difíceis, bestiário e história das raças. Pedra de Maldição no catálogo de itens.
- **20 características novas no catálogo restrito**, nenhuma ligada a uma raça do site (Análise, 8 Patas, Honra Gordrak, Super Regeneração, Escamas de Réptil, Armadura Corporal, Mimetismo e outras).
- **Aba Transformações:** quem tem Mimetismo cria formas com raça, classe, atributos e características próprias. PV e PE mantêm a proporção na troca, e cada forma tem o seu Nível de Poder.

### 28/12/2026
- **Símbolos das abas:** as abas da ficha usam os símbolos feitos à mão.

### 21/12/2026
- **Magias com upgrade:** cada magia mostra quantos upgrades recebeu, e os espaços de magia listam quais já foram melhoradas.
- **Ficha ao vivo:** as mudanças aparecem sem recarregar para todos que estão com a ficha aberta, e duas pessoas podem editar ao mesmo tempo.
- **Dano:** blocos de dano físico, parcialmente mágico e mágico, cada um com seu dado para rolar, e um bloco de dados somados.
- **Armas:** margem crítica e multiplicador, já mostrando o valor final com os bônus.
- **Magias:** cada bônus pode ser ligado ou desligado separadamente, inclusive pelo quadro de combate.
- **Seta de cálculo:** PV, PE, CA, RD, CD, Atenção, Iniciativa e perícias mostram o que soma em cada um. A Iniciativa pode ser automática ou manual.
- **O Escolhido e as características de Rei Herói** no catálogo restrito, com Sab + Int em tudo que soma Sab ou Int.
- **Predestinado pelo Sangue:** perícias de Destreza usam Força com o dobro do modificador.
- **Domador de Magia:** até 2 magias gastam 2 PE a menos, e o bônus de ⅓ do PE máximo fica fixo no nível em que foi pego.
- **Mesclado:** a metade do modificador mental no PE por nível tem mínimo de +1. Com O Escolhido, soma metade de Sab e metade de Int.

### 20/12/2026
- **Segurança:** limite de tentativas no login, no cadastro e na troca de senha, senha mínima de 8 caracteres e permissões mais rígidas em mesas e imagens. Redefinir a senha desconecta as sessões antigas.
- **Mesa:** o mestre pode retirar o mapa, os tokens ou limpar tudo.
- **Governante da Noite (Única):** regeneração 50% maior e RD de Nível + Con só à noite.

### 17/12/2026
- **Alcance físico e mágico** na ficha, automático pela raça, classe e arma equipada, ou digitado à mão.
- **Magias acima do custo máximo** podem usar ações extras.

### 09/12/2026
- **Catálogo restrito:** o administrador libera características para todos ou para pessoas específicas e pode adicionar outras à mão.
- **Novas características:** Autoridade da Ira, Poder do Ódio, Vampiro Primordial, Dragão Original e Mesclado Dracônico (Maré Dracônica, com 12 habilidades).
- **Calculador de dano:** Resistência Superior e soma de várias resistências.
- **CA:** a base soma o nível do personagem, e o bônus de armaduras e escudos não conta no Nível de Poder.
- **Raças:** as evoluções entram sozinhas e as escolhas abrem uma janela com as opções.
- **Bafos:** limite de usos e botão de descanso curto.
- **Anel da Solidão Eterna:** a lua cheia é uma caixinha, e o PE temporário entra no PE máximo e no Nível de Poder.
- **Dança da Terra:** só a maior evolução vale, com o limite de acertos visível.
- **Mestre** em Vontade, Reflexo e Fortitude, e tipos mágicos ligados à inata.

### 02/12/2026
- **Compartilhar fichas** com o mestre ou outros jogadores, só para ver ou também para editar.
- **Resistências** no calculador de dano, uma por tipo de dano.
- **Dragônico:** Forma Humanoide ou Bestial, e cada bafo com elemento vai para Magias.
- **Vampiro:** Forma Original, Sede de Sangue e Filhos da Noite com botões de cura.
- **Magias ativas** somam bônus na ficha e podem ter stacks.
- **Características em abas** por escala, e itens equipados somam bônus.

### 01/12/2026
- **Primeira versão do site:** login, fichas com cálculo de poder automático, perícias com treino e maestria, mesas livres e fechadas, mapa com tokens e rolagens.
- **Publicação na Vercel**, com banco de dados, imagens e tempo real.
- **Visual de Britânia** em todas as telas, com cores e cenários por raça.
- **Contas:** e-mail no cadastro e redefinição de senha por e-mail.
- **Criação guiada do nível 1**, slots de magia, catálogo de características do livro e aba de Itens.
- **Efeitos das características** entram nos cálculos da ficha, com botão para ativar.
- **Calculador de dano recebido** e ajustes pessoais no Nível de Poder.
- **Bênçãos** visíveis só para o administrador e quem ele autorizar.
