# Currículo Web & Portfólio — Estrutura

Estrutura de site (HTML + CSS + JS puro, sem build) para um currículo web integrado a um portfólio de projetos e uma linha do tempo. Pensada para ser publicada no **Firebase Hosting** e para ser **replicada como produto**: todo o conteúdo pessoal fica em um único arquivo de dados, então uma nova pessoa/escola pode reaproveitar a mesma estrutura só trocando esse arquivo.

## Estrutura de pastas

```
cvrberlanda/
├── firebase.json / vercel.json   # hospedagem
├── firestore.rules               # quem pode ler e gravar cada coleção
└── public/                       # pasta publicada (raiz do site)
    ├── index.html                 # currículo (página pública)
    ├── admin.html                 # painel do dono (entrada com Google)
    ├── cadastro-projeto.html      # formulário dos estudantes
    ├── css/
    │   ├── styles.css              # cores, tema claro/escuro, página pública e peças compartilhadas
    │   ├── formulario.css          # formulário em etapas, upload e grade de ODS
    │   ├── admin.css               # painel
    │   └── admin-dashboard.css     # gráficos da área "Números"
    ├── js/
    │   ├── main.js                 # lê data/profile.json e monta o currículo
    │   ├── admin.js                # entrada com Google e acesso ao Firestore
    │   ├── admin-ui.js             # telas do painel (Início, Projetos, Agenda, Mensagens)
    │   ├── admin-dashboard.js      # gráficos da área "Números"
    │   ├── cadastro-projeto.js     # formulário dos estudantes
    │   └── imagem.js               # comprime a imagem antes de gravar
    └── data/
        └── profile.json            # TODO o conteúdo fixo do currículo
```

## Como a página funciona

A ideia é mostrar **só as logos**: cada marca aparece como uma logo com o nome embaixo, e o texto
(o que é, tipo, link) abre numa janela quando a pessoa toca na logo.

Seções, na ordem: topo (nome, cargo, frase, áreas, contatos e números somados), Onde atuo, Projetos
(com filtro por fase), Impacto por ano, Olimpíadas e eventos (com os anos de participação), Ferramentas,
Projetos de estudantes, Agenda (só aparece se houver evento) e Contato.

## Como o conteúdo está organizado

O arquivo `public/data/profile.json` é a única fonte do conteúdo fixo:

- `profile` — nome, cargo, frase, `focus` (áreas mostradas no topo), `teachingYears` (anos em sala de aula, mostrado nos números do topo), localização, e-mails e redes.
- `currentRoles` — onde atuo (logo, cargo, escola).
- `timeline` — os projetos. O campo `era` de cada item vira um filtro ("Atuais", "Materiais didáticos",
  "Trajetória"). Para incluir um projeto, adicione um item com `era`, `title`, `org`, `type`,
  `description`, `url` e `logo` (arquivo em `public/assets/logos/`). Sem `logo`, aparecem as iniciais.
- `impactStats` — números por ano. O topo soma os rótulos de `featuredLabels`.
- `competitions` — `catalog` (sigla, nome, logo) e `byYear` (quais siglas em cada ano).
- `techStack` e `partners` — logos das ferramentas e do alinhamento (BNCC, ODS...).
- `mentoredProjects` — projetos de estudantes fixos. Os aprovados no painel entram sozinhos.
- `about`, `skills` e `githubAccounts` — não aparecem na página; `skills` ainda alimenta um gráfico do painel.

O que vem do Firestore: mensagens de contato, projetos enviados pelos estudantes, eventos da agenda
e o contador de acessos (que não conta os testes em `localhost`).

## Painel (`/admin`)

- **Início**: acessos, projetos para revisar, mensagens novas e próximo evento, com os projetos
  pendentes prontos para aprovar ou reprovar.
- **Projetos**: filtro por situação, busca, criar, editar e excluir. A nota (1 a 10) define a ordem no currículo.
- **Agenda**: próximos eventos e os que já aconteceram.
- **Mensagens**: leitura e botão para responder por e-mail. "Nova" é marcada no próprio navegador.
- **Números**: gráficos de acessos, impacto, competições e portfólio.

## Rodando localmente

O site usa `fetch()` para carregar o JSON, então **precisa ser servido por HTTP** — abrir `index.html` direto com duplo clique (`file://`) não funciona: o navegador bloqueia por CORS e a página fica com "Carregando…" para sempre.

### Opção mais simples: `start-local.bat`

Dê duplo clique em [`start-local.bat`](start-local.bat), na raiz do projeto. Ele sobe um servidor local na porta 8080 (usa o Python já instalado na máquina) e abre o site automaticamente no navegador. Para parar, feche a janela "Servidor local - Curriculo".

### Outras opções

```powershell
# usando o próprio Firebase CLI
firebase emulators:start --only hosting

# ou qualquer servidor estático, por exemplo com Node instalado
npx serve public
```

## Publicando no Firebase Hosting

1. Instalar o Firebase CLI (uma vez): `npm install -g firebase-tools`
2. Login: `firebase login`
3. Criar um projeto no [console do Firebase](https://console.firebase.google.com/) (ou reaproveitar um existente).
4. Editar `.firebaserc` e trocar `"SEU-PROJECT-ID-AQUI"` pelo ID real do projeto.
5. Deploy: `firebase deploy --only hosting`

O link gerado (algo como `https://SEU-PROJECT-ID.web.app`) passa a ser o portal público do currículo/portfólio.

## Replicando como produto para outra pessoa

1. Duplicar a pasta do projeto.
2. Substituir todo o conteúdo de `public/data/profile.json` pelos dados da nova pessoa e trocar as logos em `public/assets/logos/`.
3. Se quiser uma identidade visual diferente, ajustar só as variáveis no topo de `public/css/styles.css` (`--color-primary`, `--color-accent`, etc.) — o resto do layout se adapta automaticamente.
4. Trocar a configuração do Firebase (`firebaseConfig` em `main.js`, `admin.js` e `cadastro-projeto.js`), o e-mail do dono em `admin.js` e `firestore.rules`, e o `.firebaserc`; depois fazer o deploy.

