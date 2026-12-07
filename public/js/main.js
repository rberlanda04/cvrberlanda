// Renderiza o currículo a partir de data/profile.json.
// Trocar esse arquivo JSON é o suficiente para reaproveitar a estrutura
// para outra pessoa/escola.
//
// Ideia da página: as marcas aparecem como logos; o texto de cada uma só
// abre quando a pessoa toca na logo (janela de detalhe).
//
// Firebase: grava as mensagens do formulário de contato, conta os acessos e
// lê os projetos aprovados e os eventos cadastrados no painel /admin.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  setDoc,
  increment,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCKzvn8KwLZz0oo0o_FP0NmMndIjuTjS8g",
  authDomain: "rberlanda-f53b5.firebaseapp.com",
  projectId: "rberlanda-f53b5",
  storageBucket: "rberlanda-f53b5.firebasestorage.app",
  messagingSenderId: "305440619750",
  appId: "1:305440619750:web:47d0b4c542b998ab1f0f27",
};
const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

const EM_TESTE_LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

/* ---------------------------------------------------------
   Utilitários
   --------------------------------------------------------- */
// Cria um elemento. O texto entra sempre como texto (nunca como HTML), então
// nada que venha do Firestore ou do JSON consegue injetar marcação na página.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function byId(id) {
  return document.getElementById(id);
}

function setText(id, value) {
  const node = byId(id);
  if (node && value !== undefined && value !== null) node.textContent = value;
}

function initialsFrom(label) {
  const words = (label || "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

// Só aceita links http(s) e mailto: um projeto enviado pelo formulário
// público não consegue colocar um link "javascript:" no currículo.
function linkSeguro(url) {
  if (!url) return null;
  try {
    const u = new URL(url, location.href);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

// Quadro de logo com reserva em 2 níveis: logo -> fallbackLogo -> iniciais.
function logoBadge({ logo, fallbackLogo, label, alt = "" }) {
  const wrap = el("span", "logo-badge");
  const showInitials = () => {
    wrap.classList.add("logo-badge-initials");
    wrap.appendChild(el("span", null, initialsFrom(label)));
  };
  if (!logo) {
    showInitials();
    return wrap;
  }
  const img = document.createElement("img");
  img.alt = alt;
  img.loading = "lazy";
  img.decoding = "async";
  img.src = logo;
  img.addEventListener("error", () => {
    if (fallbackLogo && !img.dataset.triedFallback) {
      img.dataset.triedFallback = "1";
      img.src = fallbackLogo;
    } else {
      img.remove();
      showInitials();
    }
  });
  wrap.appendChild(img);
  return wrap;
}

// Avatar do topo e marca do menu: mostra a imagem e, se ela falhar, volta
// para as iniciais que já estavam no HTML.
function setImageWithFallback(containerId, src) {
  const container = byId(containerId);
  if (!container || !src) return;
  const fallback = container.querySelector("span");
  const img = document.createElement("img");
  img.alt = "";
  img.src = src;
  if (fallback) fallback.hidden = true;
  img.addEventListener("error", () => {
    img.remove();
    if (fallback) fallback.hidden = false;
  });
  container.prepend(img);
}

// "410+" -> { n: 410, mais: true }
function lerNumero(raw) {
  const match = String(raw).match(/^(\d+)(.*)$/);
  if (!match) return { n: 0, mais: false };
  return { n: parseInt(match[1], 10), mais: match[2].includes("+") };
}

const formatar = (n) => new Intl.NumberFormat("pt-BR").format(n);

// Grupo de botões em que só um fica marcado (filtros e anos).
function pills(container, opcoes, aoEscolher) {
  container.replaceChildren();
  const botoes = opcoes.map((opcao, index) => {
    const btn = el("button", "pill", opcao.rotulo);
    btn.type = "button";
    if (opcao.contagem !== undefined) btn.appendChild(el("span", "pill-count", String(opcao.contagem)));
    btn.setAttribute("aria-pressed", String(index === 0));
    btn.addEventListener("click", () => {
      botoes.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      aoEscolher(opcao.valor);
    });
    container.appendChild(btn);
    return btn;
  });
  if (opcoes.length) aoEscolher(opcoes[0].valor);
}

/* ---------------------------------------------------------
   Janela de detalhe (abre ao tocar em uma logo)
   --------------------------------------------------------- */
const detalhe = byId("detail");

function abrirDetalhe({ title, type, org, description, url, logo, fallbackLogo }) {
  setText("detail-title", title || "");
  setText("detail-type", type || "");
  setText("detail-org", org || "");
  setText("detail-desc", description || "");
  byId("detail-type").hidden = !type;
  byId("detail-org").hidden = !org;
  byId("detail-desc").hidden = !description;
  byId("detail-logo").replaceChildren(logoBadge({ logo, fallbackLogo, label: title }));
  const link = byId("detail-link");
  const destino = linkSeguro(url);
  link.hidden = !destino;
  if (destino) link.href = destino;
  if (typeof detalhe.showModal === "function") detalhe.showModal();
  else if (destino) window.open(destino, "_blank", "noopener");
}

function setupDetalhe() {
  byId("detail-close").addEventListener("click", () => detalhe.close());
  // Clique fora da janela (no fundo escurecido) fecha.
  detalhe.addEventListener("click", (event) => {
    if (event.target === detalhe) detalhe.close();
  });
}

// Uma logo clicável com o nome embaixo.
function logoTile(item, nome) {
  const li = el("li");
  const btn = el("button", "logo-tile");
  btn.type = "button";
  btn.appendChild(logoBadge({ logo: item.logo, fallbackLogo: item.fallbackLogo, label: nome }));
  btn.appendChild(el("span", "logo-tile-name", nome));
  btn.addEventListener("click", () => abrirDetalhe({ ...item, title: nome }));
  li.appendChild(btn);
  return li;
}

/* ---------------------------------------------------------
   Topo
   --------------------------------------------------------- */
function socialLinks(data) {
  const links = [];
  (data.profile.emails || []).forEach((email) => {
    links.push({
      href: `mailto:${email.address}`,
      rotulo: `E-mail (${email.address})`,
      logo: email.logo,
      nome: "E-mail",
      externo: false,
    });
  });
  (data.profile.social || []).forEach((social) => {
    const href = linkSeguro(social.url);
    if (href) links.push({ href, rotulo: `Abrir ${social.label}`, logo: social.logo, nome: social.label, externo: true });
  });
  return links;
}

function renderSocial(containerId, links, comNome = false) {
  const lista = byId(containerId);
  lista.replaceChildren();
  links.forEach((item) => {
    const li = el("li");
    const a = el("a", "social-link");
    a.href = item.href;
    a.title = item.rotulo;
    a.setAttribute("aria-label", item.rotulo);
    if (item.externo) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    a.appendChild(logoBadge({ logo: item.logo, label: item.nome }));
    if (comNome) a.appendChild(el("span", null, item.nome));
    li.appendChild(a);
    lista.appendChild(li);
  });
}

function renderProfile(data) {
  const p = data.profile;
  setText("nav-name", p.name);
  setText("hero-role", p.role);
  // Nome com a última palavra em destaque (cor da marca).
  const partes = String(p.name || "").trim().split(/\s+/);
  const ultimo = partes.pop() || "";
  byId("hero-name").replaceChildren(document.createTextNode(partes.length ? `${partes.join(" ")} ` : ""), el("span", "acento", ultimo));
  setText("hero-tagline", p.tagline);
  setText("hero-location", p.location);
  setText("hero-initials", p.initials);
  setText("brand-initials", p.initials);
  setText("footer-name", `© ${new Date().getFullYear()} ${p.name}`);
  document.title = `${p.name} — Currículo & Portfólio`;

  const foco = byId("hero-focus");
  foco.replaceChildren();
  (p.focus || []).forEach((item) => foco.appendChild(el("li", null, item)));
  foco.hidden = !(p.focus || []).length;

  setImageWithFallback("hero-avatar", p.photo);
  setImageWithFallback("brand-mark", p.brandLogo);

  const links = socialLinks(data);
  renderSocial("hero-social", links);
  renderSocial("contact-icons", links, true);
}

// Faixa de números do topo: soma dos anos + alcance em olimpíadas e eventos.
function renderHud(data) {
  const hud = byId("hero-hud");
  hud.replaceChildren();
  const anos = data.impactStats?.statsByYear || [];
  const itens = [];

  (data.impactStats?.featuredLabels || []).forEach((label) => {
    let total = 0;
    let mais = false;
    anos.forEach((ano) => {
      const stat = ano.stats.find((s) => s.label === label);
      if (!stat) return;
      const { n, mais: temMais } = lerNumero(stat.count);
      total += n;
      mais = mais || temMais;
    });
    if (total) itens.push({ valor: `${formatar(total)}${mais ? "+" : ""}`, rotulo: label });
  });

  const competicoes = Object.keys(data.competitions?.catalog || {}).length;
  if (competicoes) itens.push({ valor: String(competicoes), rotulo: "Olimpíadas e eventos" });

  // Tempo de sala de aula: vem de profile.teachingYears (ex.: "13+"), porque
  // os números por ano só cobrem os anos mais recentes.
  if (data.profile.teachingYears) itens.push({ valor: data.profile.teachingYears, rotulo: "Anos em sala de aula" });

  itens.forEach((item) => {
    const bloco = el("div", "hud-item");
    bloco.appendChild(el("dt", null, item.rotulo));
    bloco.appendChild(el("dd", null, item.valor));
    hud.appendChild(bloco);
  });
  hud.hidden = itens.length === 0;
}

/* ---------------------------------------------------------
   Onde atuo
   --------------------------------------------------------- */
function renderRoles(data) {
  setText("roles-heading", data.currentRoles.heading);
  const grid = byId("roles-grid");
  grid.replaceChildren();
  data.currentRoles.items.forEach((role) => {
    const li = el("li", "role-card");
    li.appendChild(logoBadge({ logo: role.logo, fallbackLogo: role.fallbackLogo, label: role.org, alt: role.org }));
    const texto = el("div");
    texto.appendChild(el("p", "role-title", role.title));
    texto.appendChild(el("p", "role-org", role.org));
    li.appendChild(texto);
    grid.appendChild(li);
  });
}

/* ---------------------------------------------------------
   Projetos (linha do tempo do portfólio), com filtro por fase
   --------------------------------------------------------- */
function renderTimeline(data) {
  setText("timeline-heading", data.timeline.heading);
  setText("timeline-intro", data.timeline.intro);
  const itens = data.timeline.items || [];
  const lista = byId("timeline-list");

  const fases = [...new Set(itens.map((i) => i.era))];
  const mostrar = (fase) => {
    lista.replaceChildren();
    itens.filter((i) => i.era === fase).forEach((item) => lista.appendChild(logoTile(item, item.title)));
  };
  pills(
    byId("timeline-filters"),
    fases.map((fase) => ({ rotulo: fase, valor: fase, contagem: itens.filter((i) => i.era === fase).length })),
    mostrar
  );
}

/* ---------------------------------------------------------
   Impacto por ano
   --------------------------------------------------------- */
function renderImpact(data) {
  const impacto = data.impactStats;
  setText("impact-heading", impacto.heading);
  setText("impact-intro", impacto.intro);
  const grid = byId("impact-stats");
  const anos = impacto.statsByYear || [];

  const mostrar = (ano) => {
    grid.replaceChildren();
    const entrada = anos.find((a) => a.year === ano);
    (entrada?.stats || []).forEach((stat) => {
      const bloco = el("div", "stat-tile");
      bloco.appendChild(el("dt", null, stat.label));
      bloco.appendChild(el("dd", null, stat.count));
      grid.appendChild(bloco);
    });
  };
  pills(byId("impact-years"), anos.map((a) => ({ rotulo: a.year, valor: a.year })), mostrar);
}

/* ---------------------------------------------------------
   Olimpíadas e eventos: uma logo por competição, com os anos em que
   houve participação marcados embaixo.
   --------------------------------------------------------- */
function renderCompetitions(data) {
  const comp = data.competitions;
  setText("competitions-heading", comp.heading);
  setText("competitions-intro", comp.intro);
  const grid = byId("competitions-grid");
  grid.replaceChildren();

  const catalogo = comp.catalog || {};
  const porAno = comp.byYear || [];
  const anos = porAno.map((a) => a.year).sort();
  const siglas = [...new Set(porAno.flatMap((a) => a.items))];

  siglas.forEach((sigla) => {
    const entrada = catalogo[sigla] || {};
    const participou = anos.filter((ano) => porAno.find((a) => a.year === ano)?.items.includes(sigla));
    const li = el("li", "comp-tile");
    if (entrada.description) li.title = entrada.description;
    li.appendChild(logoBadge({ logo: entrada.logo, label: sigla }));
    li.appendChild(el("span", "logo-tile-name", sigla));
    const linha = el("span", "year-dots");
    anos.forEach((ano) => {
      const marca = el("span", participou.includes(ano) ? "year-dot is-on" : "year-dot", ano.slice(2));
      marca.setAttribute("aria-hidden", "true");
      linha.appendChild(marca);
    });
    li.appendChild(linha);
    li.appendChild(el("span", "sr-only", `${entrada.description || sigla}: ${participou.join(", ")}`));
    grid.appendChild(li);
  });
}

/* ---------------------------------------------------------
   Ferramentas (e alinhamento: BNCC, ODS...)
   --------------------------------------------------------- */
function renderTools(data) {
  setText("tech-heading", data.techStack.heading);
  const intro = byId("tech-intro");
  intro.textContent = data.techStack.intro || "";
  intro.hidden = !data.techStack.intro;

  const container = byId("tech-groups");
  container.replaceChildren();
  const grupos = [...data.techStack.groups];
  if (data.partners?.items?.length) grupos.push({ title: data.partners.heading, items: data.partners.items });

  grupos.forEach((grupo) => {
    const bloco = el("section", "tool-group");
    bloco.appendChild(el("h3", null, grupo.title));
    const lista = el("ul", "tool-list");
    grupo.items.forEach((tool) => {
      const li = el("li");
      const destino = linkSeguro(tool.url);
      const item = el(destino ? "a" : "span", "tool");
      if (destino) {
        item.href = destino;
        item.target = "_blank";
        item.rel = "noopener noreferrer";
      }
      item.appendChild(logoBadge({ logo: tool.logo, label: tool.label }));
      item.appendChild(el("span", "tool-name", tool.label));
      li.appendChild(item);
      lista.appendChild(li);
    });
    bloco.appendChild(lista);
    container.appendChild(bloco);
  });
}

/* ---------------------------------------------------------
   Projetos de estudantes: os fixos do JSON + os aprovados no painel /admin
   (enviados pelo formulário de cadastro), em ordem de nota.
   --------------------------------------------------------- */
function renderMentored(data) {
  setText("mentored-heading", data.mentoredProjects.heading);
  setText("mentored-intro", data.mentoredProjects.intro);
  const grid = byId("mentored-grid");
  grid.replaceChildren();
  (data.mentoredProjects.items || []).forEach((project) => {
    grid.appendChild(logoTile({ ...project, type: project.event }, project.title));
  });
  loadApprovedProjects(grid);
}

async function loadApprovedProjects(grid) {
  try {
    const snapshot = await getDocs(query(collection(db, "projectSubmissions"), where("status", "==", "approved")));
    snapshot.docs
      .map((docSnap) => docSnap.data())
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .forEach((envio) => {
        const ods = Array.isArray(envio.ods) && envio.ods.length ? `ODS ${envio.ods.map((o) => o.split(" ")[0]).join(", ")}` : "";
        grid.appendChild(
          logoTile(
            { logo: envio.logo, description: envio.description, url: envio.link, type: "Projeto de estudantes", org: ods },
            envio.name || "Projeto"
          )
        );
      });
  } catch (err) {
    console.error("Falha ao carregar projetos aprovados", err);
  }
  byId("mentorados").hidden = grid.children.length === 0;
}

/* ---------------------------------------------------------
   Agenda (eventos cadastrados no painel /admin)
   --------------------------------------------------------- */
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

async function loadEvents() {
  const section = byId("eventos");
  const lista = byId("events-grid");
  try {
    const snapshot = await getDocs(query(collection(db, "events"), orderBy("date", "desc")));
    if (snapshot.empty) return;
    snapshot.forEach((docSnap) => lista.appendChild(eventItem(docSnap.data())));
    section.hidden = false;
  } catch (err) {
    console.error("Falha ao carregar eventos", err);
  }
}

function eventItem(evento) {
  const li = el("li", "event");
  const data = new Date(`${evento.date}T12:00:00`);
  const quadro = el("span", "event-date");
  if (Number.isNaN(data.getTime())) {
    quadro.textContent = evento.date || "";
  } else {
    quadro.appendChild(el("strong", null, String(data.getDate()).padStart(2, "0")));
    quadro.appendChild(el("span", null, `${MESES[data.getMonth()]} ${data.getFullYear()}`));
  }
  li.appendChild(quadro);

  const corpo = el("div", "event-body");
  const destino = linkSeguro(evento.link);
  const titulo = el(destino ? "a" : "p", "event-title", evento.title || "");
  if (destino) {
    titulo.href = destino;
    titulo.target = "_blank";
    titulo.rel = "noopener noreferrer";
  }
  corpo.appendChild(titulo);
  if (evento.location) corpo.appendChild(el("p", "event-place", evento.location));
  if (evento.description) corpo.appendChild(el("p", "event-desc", evento.description));
  li.appendChild(corpo);
  return li;
}

/* ---------------------------------------------------------
   Contato: formulário de uma tela só, gravado no Firestore
   (coleção "contactMessages"). Se a gravação falhar, abre o e-mail.
   --------------------------------------------------------- */
function setupContactForm(data) {
  setText("contact-heading", data.contact.heading);
  const form = byId("contact-form");
  const enviar = byId("contact-submit");
  const erroGeral = byId("contact-form-error");
  const destinatario = data.profile.emails?.[0]?.address || "";

  const campos = [
    { input: byId("contact-name"), erro: byId("error-name"), ok: (v) => v.length >= 2, msg: "Digite seu nome." },
    {
      input: byId("contact-email"),
      erro: byId("error-email"),
      ok: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      msg: "Digite um e-mail válido, como nome@email.com.",
    },
    { input: byId("contact-subject"), erro: byId("error-subject"), ok: (v) => v.length >= 3, msg: "Diga o assunto em poucas palavras." },
    { input: byId("contact-message"), erro: byId("error-message"), ok: (v) => v.length >= 10, msg: "Escreva pelo menos 10 caracteres." },
  ];

  const marcar = (campo, comErro) => {
    campo.erro.textContent = comErro ? campo.msg : "";
    campo.input.setAttribute("aria-invalid", String(comErro));
  };
  campos.forEach((campo) => campo.input.addEventListener("input", () => marcar(campo, false)));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    erroGeral.textContent = "";
    const invalidos = campos.filter((campo) => {
      const invalido = !campo.ok(campo.input.value.trim());
      marcar(campo, invalido);
      return invalido;
    });
    if (invalidos.length) {
      invalidos[0].input.focus();
      return;
    }

    const [name, email, subject, message] = campos.map((campo) => campo.input.value.trim());
    enviar.disabled = true;
    enviar.textContent = "Enviando…";
    try {
      await addDoc(collection(db, "contactMessages"), { name, email, subject, message, createdAt: serverTimestamp() });
      byId("contact-fields").hidden = true;
      byId("contact-success").hidden = false;
      byId("contact-success-title").focus();
    } catch (err) {
      console.error("Falha ao gravar a mensagem; abrindo o e-mail como alternativa", err);
      enviar.disabled = false;
      enviar.textContent = "Enviar mensagem";
      if (destinatario) {
        erroGeral.textContent = "Não foi possível enviar por aqui. Abrimos seu aplicativo de e-mail com a mensagem pronta.";
        const corpo = `${message}\n\n${name} (${email})`;
        window.location.href = `mailto:${destinatario}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(corpo)}`;
      } else {
        erroGeral.textContent = "Não foi possível enviar agora. Tente de novo em instantes.";
      }
    }
  });
}

/* ---------------------------------------------------------
   Tema e contador de acessos
   --------------------------------------------------------- */
function setupThemeToggle() {
  const root = document.documentElement;
  byId("theme-toggle").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });
}

// Contador simples de acessos, mostrado no painel /admin. As firestore.rules
// só permitem somar de 1 em 1. Não conta os testes feitos no próprio computador.
function trackVisit() {
  if (EM_TESTE_LOCAL) return;
  setDoc(doc(db, "stats", "siteVisits"), { count: increment(1) }, { merge: true }).catch(() => {});
  // Contador por dia (fuso de São Paulo), para o gráfico de acessos do painel.
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()).replaceAll("-", "");
  setDoc(doc(db, "stats", `d-${dia}`), { count: increment(1) }, { merge: true }).catch(() => {});
}

/* ---------------------------------------------------------
   Cursos: a ponte entre o currículo e o portal de aulas
   --------------------------------------------------------- */
function renderCourses(data) {
  const c = data.courses;
  const secao = byId("cursos");
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  // Enquanto o portal não tem endereço público, a seção só aparece na máquina do dono.
  const base = linkSeguro(c && c.url) || (local && c ? c.localUrl || "" : "");
  const botaoTopo = byId("hero-cursos");
  if (!c || !base || !(c.items || []).length) {
    if (secao) secao.hidden = true;
    if (botaoTopo) botaoTopo.hidden = true;
    // Sem a seção, o link "Cursos" do menu levaria a lugar nenhum.
    document.querySelectorAll('.nav-links a[href="#cursos"]').forEach((a) => (a.hidden = true));
    return;
  }
  const destino = (extra = "") => `${base}${base.includes("?") ? "&" : "?"}utm_source=curriculo&utm_medium=site&utm_campaign=cursos${extra}`;
  setText("courses-heading", c.heading);
  setText("courses-intro", c.intro);
  const lista = byId("courses-list");
  lista.replaceChildren();
  c.items.forEach((item, i) => {
    const li = el("li");
    const a = el("a", "passo");
    a.href = destino(`&curso=${encodeURIComponent(item.id)}`);
    a.append(el("span", "passo-num", String(i + 1).padStart(2, "0")), el("span", "passo-titulo", item.title), el("span", "passo-texto", item.text));
    li.appendChild(a);
    lista.appendChild(li);
  });
  byId("courses-link").href = destino("#cursos");
  byId("courses-free").href = destino("#lista");
  if (botaoTopo) botaoTopo.href = destino("#cursos");
  secao.hidden = false;
}

async function init() {
  let data;
  try {
    const res = await fetch("data/profile.json", { cache: "no-store" });
    data = await res.json();
  } catch (err) {
    console.error("Falha ao carregar data/profile.json", err);
    setText("hero-tagline", "Não foi possível carregar o conteúdo. Recarregue a página em instantes.");
    return;
  }
  renderProfile(data);
  renderHud(data);
  renderRoles(data);
  renderCourses(data);
  renderTimeline(data);
  renderImpact(data);
  renderCompetitions(data);
  renderTools(data);
  renderMentored(data);
  setupContactForm(data);
  loadEvents();
}

setupThemeToggle();
setupDetalhe();
trackVisit();
init();
