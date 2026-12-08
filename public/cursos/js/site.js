// Página de venda do Izicode Dev: monta as seções a partir do config.js,
// indica o curso pelo ponto de partida e envia a inscrição na lista de espera.
import { CONFIG } from "./config.js";
import { iniciarMedicao, lerOrigem } from "./medir.js";

const $ = (id) => document.getElementById(id);

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

// Só aceita endereços http(s); qualquer outra coisa vira "".
function linkSeguro(url) {
  if (!url) return "";
  try {
    const u = new URL(url, location.href);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : "";
  } catch {
    return "";
  }
}

const cursoPorId = (id) => CONFIG.cursos.find((c) => c.id === id);
const temTurma = (curso) => Boolean(linkSeguro(curso.pagamento));

/* ---------------- Abertura ---------------- */
function montarAbertura() {
  const lista = $("faixa-projetos");
  CONFIG.projetos.forEach((p) => lista.appendChild(el("li", null, p.nome)));
  const abertas = CONFIG.cursos.filter(temTurma);
  const atalhos = $("abertura-cursos");
  CONFIG.cursos.forEach((c) => {
    const a = el("a");
    a.href = `#curso-${c.id}`;
    a.append(el("span", null, String(c.numero).padStart(2, "0")), document.createTextNode(c.nome), el("small", null, c.nivel));
    a.addEventListener("click", (e) => {
      e.preventDefault();
      abrirDetalhe(c);
    });
    atalhos.appendChild(a);
  });
  $("abertura-nota").textContent = abertas.length
    ? `Inscrições abertas: ${abertas.map((c) => c.nome).join(" · ")}.`
    : "Turmas em formação. Quem entra na lista de espera é avisado primeiro.";
}

/* ---------------- Ponto de partida ---------------- */
function montarPerfis() {
  const grupo = $("perfis");
  const caixa = $("indicacao");
  CONFIG.perfis.forEach((perfil) => {
    const b = el("button", "perfil", perfil.rotulo);
    b.type = "button";
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      grupo.querySelectorAll(".perfil").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      const curso = cursoPorId(perfil.curso);
      caixa.replaceChildren();
      const p = el("p");
      p.appendChild(el("span", null, "Seu ponto de partida:"));
      p.appendChild(el("strong", null, `Curso ${curso.numero} · ${curso.nome}`));
      p.appendChild(el("span", null, `Você termina com: ${curso.resultado.toLowerCase()}`));
      caixa.appendChild(p);
      const ver = el("button", "botao botao-pequeno", "Ver as aulas");
      ver.type = "button";
      ver.addEventListener("click", () => abrirDetalhe(curso));
      caixa.appendChild(ver);
      caixa.hidden = false;
      document.querySelectorAll(".curso").forEach((c) => c.classList.toggle("destaque", c.dataset.id === curso.id));
      $("f-curso").value = curso.id;
    });
    grupo.appendChild(b);
  });
}

/* ---------------- Cursos ---------------- */
function montarCursos() {
  const lista = $("lista-cursos");
  const select = $("f-curso");
  select.appendChild(new Option("Escolha um curso", ""));
  CONFIG.cursos.forEach((curso) => {
    const li = el("li");
    const b = el("button", "curso janela");
    b.type = "button";
    b.dataset.id = curso.id;

    const barra = el("span", "janela-barra");
    const bolas = el("span", "janela-bolas");
    bolas.append(el("i"), el("i"), el("i"));
    const status = el("span", "janela-status");
    status.append(el("span", "ponto"), document.createTextNode(" no ar"));
    barra.append(bolas, el("span", "janela-endereco", curso.endereco), status);

    const corpo = el("span", "janela-corpo");
    corpo.appendChild(el("span", "curso-numero", `curso ${String(curso.numero).padStart(2, "0")} · ${curso.nivel.toLowerCase()}`));
    corpo.appendChild(el("span", "curso-nome", curso.nome));
    corpo.appendChild(el("span", "curso-para", curso.paraQuem));
    const resultado = el("span", "curso-resultado");
    resultado.append(el("small", null, "Você termina com"), document.createTextNode(curso.resultado));
    corpo.appendChild(resultado);
    const pe = el("span", "curso-pe");
    pe.appendChild(el("span", temTurma(curso) ? "selo selo-aberta" : "selo", temTurma(curso) ? "inscrições abertas" : "lista de espera"));
    pe.appendChild(el("span", "curso-ver", "Ver as aulas →"));
    corpo.appendChild(pe);

    b.append(barra, corpo);
    b.addEventListener("click", () => abrirDetalhe(curso));
    li.appendChild(b);
    lista.appendChild(li);
    select.appendChild(new Option(`${curso.numero} · ${curso.nome}`, curso.id));
  });
  select.appendChild(new Option("Ainda não sei", "nao-sei"));
}

function abrirDetalhe(curso) {
  $("detalhe-numero").textContent = `Curso ${String(curso.numero).padStart(2, "0")} · ${curso.nivel}`;
  $("detalhe-nome").textContent = curso.nome;
  $("detalhe-para").textContent = `${curso.paraQuem} Você termina com: ${curso.resultado.toLowerCase()}`;
  const turma = $("detalhe-turma");
  turma.hidden = !curso.turma;
  turma.textContent = curso.turma || "";
  $("detalhe-aulas").replaceChildren(...curso.aulas.map((a) => el("li", null, a)));
  $("detalhe-projeto").textContent = curso.projeto;
  $("detalhe-ferramentas").replaceChildren(...curso.ferramentas.map((f) => el("li", null, f)));

  const comprar = $("detalhe-comprar");
  const pagamento = linkSeguro(curso.pagamento);
  comprar.hidden = !pagamento;
  if (pagamento) comprar.href = pagamento;
  const lista = $("detalhe-lista");
  lista.className = pagamento ? "botao botao-linha" : "botao";
  lista.textContent = pagamento ? "Só quero ser avisado" : "Entrar na lista deste curso";
  lista.onclick = () => {
    $("f-curso").value = curso.id;
    $("detalhe").close();
    $("lista").scrollIntoView();
    $("f-nome").focus({ preventScroll: true });
  };
  $("detalhe").showModal();
}

function prepararDetalhe() {
  const d = $("detalhe");
  $("detalhe-fechar").addEventListener("click", () => d.close());
  d.addEventListener("click", (e) => {
    if (e.target === d) d.close(); // clique fora da janela
  });
}

/* ---------------- Projetos e professor ---------------- */
function montarProjetos() {
  const lista = $("lista-projetos");
  CONFIG.projetos.forEach((p) => {
    const li = el("li");
    const a = el("a", "projeto");
    const href = linkSeguro(p.url);
    if (href) {
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
    }
    if (p.logo) {
      const img = el("img", "projeto-logo");
      img.src = p.logo;
      img.alt = "";
      img.width = 56;
      img.height = 56;
      img.loading = "lazy";
      a.appendChild(img);
    }
    a.append(el("span", "projeto-tipo", p.tipo), el("span", "projeto-nome", p.nome), el("span", "projeto-texto", p.texto));
    li.appendChild(a);
    lista.appendChild(li);
  });
}

function montarProfessor() {
  $("professor-nome").textContent = CONFIG.professor.nome;
  if (CONFIG.professor.foto) {
    const img = el("img");
    img.src = CONFIG.professor.foto;
    img.alt = `Avatar de ${CONFIG.professor.nome}`;
    $("professor-selo").replaceChildren(img);
    $("professor-selo").classList.add("professor-foto");
  }
  $("professor-texto").textContent = CONFIG.professor.texto;
  const link = $("professor-link");
  const href = linkSeguro(CONFIG.professor.url);
  if (href) link.href = href;
  else link.hidden = true;
}

/* ---------------- Aula gratuita ---------------- */
function montarAula() {
  const a = CONFIG.aulaGratuita;
  $("aula-titulo").textContent = a.titulo;
  $("aula-horario").textContent = CONFIG.horario;
  $("sinal-horario").textContent = `aulas online ao vivo · ${CONFIG.horarioCurto}`;
  $("cursos-texto").textContent = `Seis aulas ao vivo, online. ${CONFIG.horario}. Toque em um curso para ver as aulas.`;
  $("aula-onde").textContent = a.onde;
  const data = a.data ? new Date(a.data) : null;
  $("aula-data").textContent =
    data && !Number.isNaN(data.getTime())
      ? new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(data)
      : "Data a confirmar. Avisamos quem está na lista.";
  if (CONFIG.respostas.gravacoes) {
    const li = $("inclui-gravacoes");
    li.append(el("b", null, "Gravações"), document.createTextNode(" disponíveis para a turma."));
    li.hidden = false;
  }
}

/* ---------------- Dúvidas ---------------- */
function montarDuvidas() {
  const r = CONFIG.respostas;
  const itens = [
    ["Preciso saber programar?", "Depende do curso. O Curso 1 e o Curso 2 começam do zero. Os outros dizem o que você precisa saber antes, e o seletor “Por onde você começa?” indica o caminho."],
    ["Como são as aulas?", `Ao vivo, online. ${CONFIG.horario}. Em 90 minutos: um caso real, o conceito, prática junto com a turma e a tarefa da semana. Cada curso tem seis aulas, uma por semana.`],
    ["As aulas ficam gravadas?", r.gravacoes],
    ["Quanto custa?", r.preco],
    ["Tem certificado?", r.certificado],
    ["Posso cancelar?", r.reembolso],
    ["O que eu preciso ter?", "Um computador com internet e navegador. Cada curso avisa, na primeira aula, o que instalar. Nada pago é obrigatório."],
    ["Por que entrar na lista de espera?", "As turmas abrem conforme a procura por cada curso. Quem está na lista recebe o convite da aula de apresentação e sabe primeiro quando a turma abre. A lista não é uma compra e você pode sair quando quiser."],
    ["Os aplicativos das aulas existem mesmo?", "Sim. Todos estão publicados e os endereços estão na seção de projetos. As aulas mostram como cada um resolve um problema real."],
  ];
  const lista = $("lista-duvidas");
  itens
    .filter(([, resposta]) => resposta)
    .forEach(([pergunta, resposta]) => {
      const d = el("details");
      d.append(el("summary", null, pergunta), el("p", null, resposta));
      lista.appendChild(d);
    });
}

function montarRodape() {
  const links = $("rodape-links");
  const novos = [
    [CONFIG.instagram, "Instagram"],
    [CONFIG.whatsappNumero && `https://wa.me/${CONFIG.whatsappNumero}`, "WhatsApp"],
  ];
  novos.forEach(([url, nome]) => {
    const href = linkSeguro(url);
    if (!href) return;
    const li = el("li");
    const a = el("a", null, nome);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    li.appendChild(a);
    links.appendChild(li);
  });
  if (CONFIG.email) {
    const li = el("li");
    const a = el("a", null, CONFIG.email);
    a.href = `mailto:${CONFIG.email}`;
    li.appendChild(a);
    links.appendChild(li);
  }
}

/* ---------------- Formulário da lista de espera ---------------- */
const temFirebase = () => Boolean(CONFIG.firebase && CONFIG.firebase.projectId);
const temWhats = () => /^\d{10,15}$/.test(CONFIG.whatsappNumero);

async function gravarNoFirebase(inscricao) {
  const base = "https://www.gstatic.com/firebasejs/10.14.1/";
  const [{ initializeApp }, { getFirestore, collection, addDoc, serverTimestamp }] = await Promise.all([
    import(`${base}firebase-app.js`),
    import(`${base}firebase-firestore.js`),
  ]);
  const db = getFirestore(initializeApp(CONFIG.firebase));
  await addDoc(collection(db, "leads"), { ...inscricao, criadoEm: serverTimestamp() });
}

function mensagemWhats(inscricao, nomeCurso) {
  return `Olá! Quero entrar na lista de espera do ${CONFIG.marca}.\nNome: ${inscricao.nome}\nE-mail: ${inscricao.email}\nCurso: ${nomeCurso}`;
}

function prepararFormulario() {
  const form = $("form-lista");
  const erro = $("form-erro");
  const botao = $("form-enviar");

  const mostrarErro = (texto, campo) => {
    erro.textContent = texto;
    erro.hidden = false;
    if (campo) {
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
    }
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    erro.hidden = true;
    form.querySelectorAll("[aria-invalid]").forEach((c) => c.removeAttribute("aria-invalid"));
    const dados = new FormData(form);
    if (dados.get("site")) return; // campo-isca preenchido: é robô

    const nome = String(dados.get("nome") || "").trim();
    const email = String(dados.get("email") || "").trim().toLowerCase();
    const whatsapp = String(dados.get("whatsapp") || "").replace(/\D/g, "");
    const curso = String(dados.get("curso") || "");

    if (nome.length < 2) return mostrarErro("Escreva seu nome.", $("f-nome"));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return mostrarErro("Confira o e-mail: parece incompleto.", $("f-email"));
    if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 13)) return mostrarErro("Confira o WhatsApp: inclua o DDD.", $("f-whats"));
    if (!curso) return mostrarErro("Escolha o curso que mais interessa (ou “Ainda não sei”).", $("f-curso"));
    if (!dados.get("aceite")) return mostrarErro("Marque o aceite para receber o convite.", $("f-aceite"));

    const inscricao = { nome: nome.slice(0, 80), email: email.slice(0, 120), whatsapp, curso, origem: lerOrigem(), aceite: true };
    const nomeCurso = cursoPorId(curso)?.nome || "Ainda não sei";
    const obrigado = `/cursos/obrigado.html?curso=${encodeURIComponent(curso)}`;

    botao.disabled = true;
    botao.textContent = "Enviando…";
    try {
      if (temFirebase()) {
        await gravarNoFirebase(inscricao);
        location.href = obrigado;
      } else if (temWhats()) {
        location.href = `https://wa.me/${CONFIG.whatsappNumero}?text=${encodeURIComponent(mensagemWhats(inscricao, nomeCurso))}`;
      } else {
        mostrarErro("A lista de espera ainda não está recebendo inscrições. Volte em breve.");
      }
    } catch (falha) {
      console.error(falha);
      mostrarErro(
        temWhats()
          ? "Não conseguimos registrar agora. Tente de novo ou fale com a gente pelo WhatsApp do rodapé."
          : "Não conseguimos registrar agora. Tente de novo em alguns minutos."
      );
    } finally {
      botao.disabled = false;
      botao.textContent = "Quero meu convite";
    }
  });
}

// Quem chega do currículo (ou de um anúncio) com ?curso=<id> já encontra
// aquele curso aberto e escolhido no formulário.
function chegadaPorLink() {
  const curso = cursoPorId(new URLSearchParams(location.search).get("curso"));
  if (!curso) return;
  $("f-curso").value = curso.id;
  document.querySelectorAll(".curso").forEach((c) => c.classList.toggle("destaque", c.dataset.id === curso.id));
  $("cursos").scrollIntoView();
  abrirDetalhe(curso);
}

// Só na sua máquina: avisa o que falta configurar antes de publicar.
function avisoDeConfiguracao() {
  if (!["localhost", "127.0.0.1"].includes(location.hostname)) return;
  const faltam = [];
  if (!temFirebase() && !temWhats()) faltam.push("destino das inscrições (firebase ou whatsappNumero)");
  if (!CONFIG.aulaGratuita.data) faltam.push("data da aula de apresentação");
  if (!CONFIG.respostas.preco) faltam.push("preço");
  if (!faltam.length) return;
  const aviso = el("div", "aviso-config", `Só você vê este aviso (localhost). Falta em js/config.js: ${faltam.join(" · ")}`);
  document.body.prepend(aviso);
}

montarAbertura();
montarCursos();
montarPerfis();
prepararDetalhe();
montarProjetos();
montarProfessor();
montarAula();
montarDuvidas();
montarRodape();
prepararFormulario();
iniciarMedicao();
chegadaPorLink();
avisoDeConfiguracao();
