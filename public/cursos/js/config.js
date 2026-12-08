// =====================================================================
// Izicode Dev — tudo o que muda sem mexer no resto do site fica aqui.
// Campo vazio ("" ou null) = o site esconde aquela informação.
// =====================================================================
export const CONFIG = {
  marca: "Izicode Dev",
  assinatura: "Aprenda a programar publicando de verdade.",
  site: "https://www.rberlanda.com.br/cursos/", // endereço final, ex.: "https://dev.izicode.com.br"

  // --- Dia e horário das aulas (aparece no site e na área do aluno) ---
  horario: "Todas as quintas, das 19h30 às 21h",
  horarioCurto: "quintas, 19h30 às 21h",
  // E-mail da conta Google do professor: é quem entra no painel (painel.html).
  // Precisa ser o mesmo que está em firestore.rules.
  professorEmail: "",

  // --- Contato -------------------------------------------------------
  // Número com DDI e DDD, só dígitos, ex.: "5547999999999".
  whatsappNumero: "",
  // Link do grupo ou da comunidade que o inscrito recebe na página de obrigado.
  whatsappGrupo: "",
  email: "",
  instagram: "", // ex.: "https://instagram.com/izicode.dev"

  // --- Aula de apresentação gratuita ---------------------------------
  aulaGratuita: {
    titulo: "Do problema ao aplicativo no ar",
    data: "", // ex.: "2027-02-10T19:30:00-03:00". Vazio = "data a confirmar".
    duracao: "60 minutos",
    onde: "Ao vivo, online",
  },

  // --- Para onde vão as inscrições -----------------------------------
  // Preencha com o firebaseConfig do projeto (console do Firebase) para gravar
  // as inscrições na coleção "leads". Sem isso, o formulário abre o WhatsApp
  // (whatsappNumero) com a mensagem pronta.
  firebase: null,
  // firebase: { apiKey: "...", authDomain: "...", projectId: "..." },

  // --- Campanhas ------------------------------------------------------
  // ID do Pixel da Meta. Só é carregado depois que a pessoa aceita os cookies.
  metaPixelId: "",

  // --- Respostas que dependem de decisão sua (vazio = pergunta escondida) ---
  respostas: {
    preco: "", // ex.: "Cada curso custa R$ 000, em até 0x no cartão ou à vista no Pix."
    certificado: "", // ex.: "Sim, certificado de 9 horas para quem entregar o projeto final."
    gravacoes: "As aulas são ao vivo e ficam gravadas para a turma.",
    reembolso: "", // ex.: "Você pode cancelar em até 7 dias após a compra."
  },

  // --- Cursos ----------------------------------------------------------
  // "pagamento": link do Mercado Pago da turma. Vazio = curso em lista de espera.
  // "turma": texto livre com a data, ex.: "Turma 1 começa em 3 de março".
  cursos: [
    {
      id: "primeiro-site",
      numero: 1,
      nome: "Primeiro site no ar",
      endereco: "seunome.com.br",
      paraQuem: "Para quem nunca programou.",
      resultado: "Um site seu publicado na internet.",
      nivel: "Do zero",
      ferramentas: ["HTML5", "CSS", "JavaScript", "GitHub", "Vercel", "Firebase Hosting"],
      aulas: [
        "Como a web funciona e as ferramentas de quem cria sites",
        "HTML5: a estrutura e o conteúdo da página",
        "CSS: cores, letras e um layout que funciona no celular",
        "JavaScript essencial: interação e conteúdo vindo de um arquivo de dados",
        "Git e GitHub: guardar o trabalho e voltar no tempo",
        "Publicar na internet com Vercel e Firebase Hosting, e usar IA como copiloto",
      ],
      projeto: "Página pessoal ou de um pequeno negócio, que funciona no celular e está publicada.",
      casos: ["Gota de Nankin", "Elementar"],
      pagamento: "",
      turma: "",
    },
    {
      id: "ia-educadores",
      numero: 2,
      nome: "IA na prática para educadores",
      endereco: "minha-aula.app",
      paraQuem: "Para professores e coordenadores, sem programação.",
      resultado: "Uma sequência de aulas e um miniaplicativo feitos com IA.",
      nivel: "Sem código",
      ferramentas: ["Claude", "Gemini", "NotebookLM", "Google AI Studio", "Lovable", "Canva"],
      aulas: [
        "O que a IA generativa faz, o que não faz e os cuidados na escola",
        "Bons pedidos: planos de aula e sequências didáticas com Claude e Gemini",
        "NotebookLM: estudar e preparar material a partir das suas próprias fontes",
        "Materiais visuais, atividades e avaliações com Canva e IA",
        "Um miniaplicativo sem programar com Google AI Studio e Lovable",
        "IA com os alunos: uso ético, autoria e um plano de adoção para a escola",
      ],
      projeto: "Sequência didática de quatro aulas alinhada à BNCC, com rubrica, e um miniaplicativo testado com colegas.",
      casos: ["Izicode Edu"],
      pagamento: "",
      turma: "",
    },
    {
      id: "react",
      numero: 3,
      nome: "Front-end moderno com React",
      endereco: "meu-app.vercel.app",
      paraQuem: "Para quem já fez um site simples.",
      resultado: "Uma aplicação React com várias telas, testada e publicada.",
      nivel: "Iniciante na área",
      ferramentas: ["Node.js", "Vite", "React", "TypeScript", "TailwindCSS", "shadcn/ui", "React Router", "Vitest"],
      aulas: [
        "O ambiente: Node.js, Vite e o essencial de TypeScript",
        "Componentes, props e JSX",
        "Estado, eventos e formulários",
        "Estilo com TailwindCSS e componentes prontos com shadcn/ui",
        "Várias telas com React Router e dados que vêm de fora",
        "Testes com Vitest, build e publicação",
      ],
      projeto: "Miniaplicativo de orçamentos com três telas, um teste automático e publicado.",
      casos: ["Q3 Orça", "PixelMox"],
      pagamento: "",
      turma: "",
    },
    {
      id: "firebase",
      numero: 4,
      nome: "Do app ao produto com Firebase",
      endereco: "meuproduto.com.br",
      paraQuem: "Para quem já programa interfaces.",
      resultado: "Um produto com login, dados protegidos, pagamento de teste e testes.",
      nivel: "Intermediário",
      ferramentas: ["Firebase", "Node.js", "Express", "Mercado Pago", "PWA", "Playwright", "Docker", "Google Cloud"],
      aulas: [
        "A arquitetura de um produto e a modelagem de dados no Firestore",
        "Login e regras de segurança, com teste das regras",
        "Lógica no servidor com Cloud Functions, Node.js e Express",
        "Pagamentos com Mercado Pago: Pix, webhooks e idempotência",
        "PWA: aplicativo instalável, offline e rápido",
        "Testes e entrega: Vitest, Playwright, Docker, Cloud Run e Vercel",
      ],
      projeto: "Produto pequeno com login, dados por usuário, pagamento de teste confirmado e instalável no celular.",
      casos: ["Q3 Orça", "Beerlanda"],
      pagamento: "",
      turma: "",
    },
    {
      id: "ia-visao",
      numero: 5,
      nome: "IA e visão computacional",
      endereco: "gestos.web.app",
      paraQuem: "Para quem programa e quer criar com IA.",
      resultado: "Um modelo que reconhece gestos das mãos rodando no navegador.",
      nivel: "Avançado",
      ferramentas: ["API do Claude", "API do Gemini", "MediaPipe", "OpenCV", "PyTorch", "ONNX", "Hugging Face"],
      aulas: [
        "Panorama: usar um modelo pronto por API ou treinar o seu",
        "Modelos de linguagem por API, com segurança, custo e avaliação",
        "Visão no navegador: mãos com MediaPipe e imagens com OpenCV",
        "Dados e treino: coleta, rotulagem e um classificador em PyTorch",
        "Exportar e rodar: ONNX, ONNX Runtime Web, Hugging Face Hub e NVIDIA TAO",
        "Do protótipo ao produto: latência, privacidade, viés e acessibilidade",
      ],
      projeto: "Reconhecedor de pelo menos cinco gestos no navegador, com uma página que explica limites e cuidados.",
      casos: ["WiW Speak"],
      pagamento: "",
      turma: "",
    },
  ],

  // --- Pontos de partida (o seletor "Eu…" indica um curso) -------------
  perfis: [
    { rotulo: "nunca programei", curso: "primeiro-site" },
    { rotulo: "dou aula", curso: "ia-educadores" },
    { rotulo: "já fiz um site", curso: "react" },
    { rotulo: "já programo interfaces", curso: "firebase" },
    { rotulo: "quero criar com IA", curso: "ia-visao" },
  ],

  // --- Projetos reais usados nas aulas ---------------------------------
  projetos: [
    { nome: "Izicode Edu", logo: "/assets/logos/izicode-animada.svg", tipo: "educação", texto: "Robótica e cultura maker para escolas, com planos de aula por IA.", url: "https://izicode.com.br" },
    { nome: "Q3 Orça", logo: "/assets/logos/q3orca-animada.svg", tipo: "serviços", texto: "Orçamentos para prestadores de serviço, com envio por WhatsApp e Pix.", url: "https://www.q3orca.com.br" },
    { nome: "Beerlanda", logo: "/assets/logos/beerlanda-voando.svg", tipo: "loja", texto: "Sabonetes, bálsamos e velas artesanais, com catálogo online.", url: "https://beerlanda.com.br" },
    { nome: "6VIU", logo: "/assets/logos/6viu-simbolo.svg", tipo: "conteúdo com IA", texto: "Cortes verticais legendados das lives de jogos, publicados por agentes de IA com curadoria.", url: "https://6viu.com" },
    { nome: "WiW Speak", logo: "/assets/logos/wiwspeak-animada.svg", tipo: "acessibilidade", texto: "Tradutor de Libras com IA, nascido como projeto de alunos.", url: "https://freehands.com.br" },
    { nome: "PixelMox", logo: "/assets/logos/pixelmox-animada.svg", tipo: "educação", texto: "Pixel art para aprender pensamento computacional.", url: "https://pixelmox.web.app" },
    { nome: "Gota de Nankin", logo: "/assets/logos/gotadenankin-animada.svg", tipo: "jogo", texto: "Jogo desenhado à mão que abre no celular, sem instalar.", url: "https://gota-de-nankin.web.app" },
    { nome: "Elementar", logo: "/assets/logos/elementar-animada.svg", tipo: "bem-estar", texto: "Respiração guiada pelos quatro elementos.", url: "https://mindelements-ba67e.web.app" },
  ],

  professor: {
    foto: "/assets/logos/logo.png",
    nome: "Rogério Berlanda",
    texto:
      "Professor há mais de 13 anos e desenvolvedor dos aplicativos que aparecem nas aulas. Trabalha com robótica, cultura maker e IA na educação, e orienta estudantes em olimpíadas científicas e projetos que viraram startup.",
    url: "https://www.rberlanda.com.br",
  },
};
