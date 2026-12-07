// Interface do painel /admin. Não fala com o Firebase diretamente: recebe um
// objeto "api" (ver admin.js) com listar / criar / atualizar / excluir.
//
// Áreas: Início (o que precisa de atenção), Projetos, Agenda, Mensagens e
// Números (gráficos de admin-dashboard.js, carregados só quando abertos).
import { imagemParaDataUrl } from "./imagem.js";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const CHAVE_MENSAGENS_VISTAS = "painel:mensagensVistasAte";
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const STATUS = {
  pending: { rotulo: "Pendente", plural: "Pendentes" },
  approved: { rotulo: "Aprovado", plural: "Aprovados" },
  rejected: { rotulo: "Reprovado", plural: "Reprovados" },
};

const ODS_LIST = [
  { n: 1, name: "Erradicação da Pobreza" },
  { n: 2, name: "Fome Zero e Agricultura Sustentável" },
  { n: 3, name: "Saúde e Bem-Estar" },
  { n: 4, name: "Educação de Qualidade" },
  { n: 5, name: "Igualdade de Gênero" },
  { n: 6, name: "Água Potável e Saneamento" },
  { n: 7, name: "Energia Limpa e Acessível" },
  { n: 8, name: "Trabalho Decente e Crescimento Econômico" },
  { n: 9, name: "Indústria, Inovação e Infraestrutura" },
  { n: 10, name: "Redução das Desigualdades" },
  { n: 11, name: "Cidades e Comunidades Sustentáveis" },
  { n: 12, name: "Consumo e Produção Responsáveis" },
  { n: 13, name: "Ação Contra a Mudança Global do Clima" },
  { n: 14, name: "Vida na Água" },
  { n: 15, name: "Vida Terrestre" },
  { n: 16, name: "Paz, Justiça e Instituições Eficazes" },
  { n: 17, name: "Parcerias e Meios de Implementação" },
  { n: 18, name: "Igualdade Étnico-Racial" },
];

/* ---------------------------------------------------------
   Utilitários
   --------------------------------------------------------- */
const $ = (id) => document.getElementById(id);

// Todo texto que vem do Firestore passa por aqui antes de entrar em HTML:
// os projetos e as mensagens são enviados por qualquer visitante.
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Só deixa passar links http(s) e imagens em data URL ou do próprio site.
function linkSeguro(url) {
  if (!url) return "";
  try {
    const u = new URL(url, location.href);
    return ["http:", "https:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}
function imagemSegura(src) {
  if (!src) return "";
  return /^data:image\//.test(src) ? src : linkSeguro(src);
}

const num = (v) => new Intl.NumberFormat("pt-BR").format(v);
const hojeISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

function paraData(ts) {
  if (!ts) return null;
  if (ts.toDate) return ts.toDate();
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? null : d;
}
function dataCurta(ts) {
  const d = paraData(ts);
  return d ? d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
}
function dataEvento(iso) {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return { dia: "", mes: iso || "", longa: iso || "" };
  return {
    dia: String(d.getDate()).padStart(2, "0"),
    mes: `${MESES[d.getMonth()]} ${d.getFullYear()}`,
    longa: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }),
  };
}
const numerosOds = (ods) => (Array.isArray(ods) && ods.length ? `ODS ${ods.map((o) => String(o).split(" ")[0]).join(", ")}` : "");

function vazio(titulo, texto) {
  return `<div class="empty"><p class="empty-title">${esc(titulo)}</p>${texto ? `<p>${esc(texto)}</p>` : ""}</div>`;
}

let toastTimer;
function avisar(texto) {
  const toast = $("toast");
  toast.textContent = texto;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 3500);
}

/* ---------------------------------------------------------
   Estado
   --------------------------------------------------------- */
let api;
const estado = {
  projetos: null, // null = não foi possível ler
  eventos: null,
  mensagens: null,
  stats: null,
  filtroProjetos: "todos",
  busca: "",
  numerosCarregados: false,
};

async function ler(colecao) {
  try {
    return await api.listar(colecao);
  } catch (err) {
    console.error(`Painel: não foi possível ler ${colecao}`, err);
    return null;
  }
}

async function carregar() {
  const [projetos, eventos, mensagens, stats] = await Promise.all([
    ler("projectSubmissions"),
    ler("events"),
    ler("contactMessages"),
    ler("stats"),
  ]);
  const maisNovoPrimeiro = (a, b) => (paraData(b.createdAt)?.getTime() || 0) - (paraData(a.createdAt)?.getTime() || 0);
  estado.projetos = projetos && projetos.sort(maisNovoPrimeiro);
  estado.mensagens = mensagens && mensagens.sort(maisNovoPrimeiro);
  estado.eventos = eventos;
  estado.stats = stats;
  renderTudo();
}

function renderTudo() {
  renderInicio();
  renderProjetos();
  renderAgenda();
  renderMensagens();
  atualizarSelos();
}

const pendentes = () => (estado.projetos || []).filter((p) => p.status === "pending");
const vistasAte = () => Number(localStorage.getItem(CHAVE_MENSAGENS_VISTAS) || 0);
const ehNova = (m) => (paraData(m.createdAt)?.getTime() || 0) > vistasAte();
const mensagensNovas = () => (estado.mensagens || []).filter(ehNova);

function atualizarSelos() {
  const selo = (id, n) => {
    $(id).hidden = n === 0;
    $(id).textContent = n;
  };
  selo("badge-projetos", pendentes().length);
  selo("badge-mensagens", mensagensNovas().length);
}

/* ---------------------------------------------------------
   Navegação entre as áreas
   --------------------------------------------------------- */
function irPara(view) {
  document.querySelectorAll(".view").forEach((secao) => (secao.hidden = secao.id !== `view-${view}`));
  document.querySelectorAll("#admin-nav .side-link").forEach((link) => {
    if (link.dataset.view === view) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  window.scrollTo(0, 0);
  $("admin-main").scrollTo?.(0, 0);

  if (view === "mensagens") {
    // Mostra quais são novas nesta visita e só então marca tudo como visto.
    renderMensagens();
    localStorage.setItem(CHAVE_MENSAGENS_VISTAS, String(Date.now()));
    atualizarSelos();
    renderInicio();
  }
  if (view === "numeros" && !estado.numerosCarregados) {
    estado.numerosCarregados = true;
    api.renderNumeros();
  }
}

/* ---------------------------------------------------------
   Início
   --------------------------------------------------------- */
function renderInicio() {
  const hoje = hojeISO();
  const stats = estado.stats || [];
  const total = stats.find((s) => s.id === "siteVisits")?.count;
  const porDia = new Map(stats.filter((s) => s.id.startsWith("d-")).map((s) => [s.id.slice(2), s.count || 0]));
  let semana = 0;
  for (let i = 0; i < 7; i++) {
    const d = new Date(`${hoje}T12:00:00`);
    d.setDate(d.getDate() - i);
    semana += porDia.get(d.toISOString().slice(0, 10).replaceAll("-", "")) || 0;
  }
  const proximo = (estado.eventos || [])
    .filter((e) => e.date && e.date >= hoje)
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  const nPend = pendentes().length;
  const nNovas = mensagensNovas().length;

  const kpi = (view, rotulo, valor, detalhe, destaque = false) => `
    <button type="button" class="kpi ${destaque ? "kpi-alert" : ""}" data-go="${view}">
      <span class="kpi-label">${esc(rotulo)}</span>
      <span class="kpi-value">${esc(valor)}</span>
      <span class="kpi-detail">${esc(detalhe)}</span>
    </button>`;

  $("inicio-kpis").innerHTML = [
    kpi("numeros", "Acessos ao currículo", total === undefined ? "—" : num(total), estado.stats ? `${num(semana)} nos últimos 7 dias` : "Não foi possível ler"),
    kpi(
      "projetos",
      "Projetos para revisar",
      estado.projetos ? num(nPend) : "—",
      estado.projetos ? `${num(estado.projetos.filter((p) => p.status === "approved").length)} já no currículo` : "Não foi possível ler",
      nPend > 0
    ),
    kpi("mensagens", "Mensagens novas", estado.mensagens ? num(nNovas) : "—", estado.mensagens ? `${num(estado.mensagens.length)} no total` : "Não foi possível ler", nNovas > 0),
    kpi("agenda", "Próximo evento", proximo ? `${dataEvento(proximo.date).dia} ${dataEvento(proximo.date).mes.split(" ")[0]}` : "—", proximo ? proximo.title : "Nenhum evento marcado"),
  ].join("");

  const listaPend = $("inicio-pendentes");
  if (!estado.projetos) listaPend.innerHTML = vazio("Não foi possível ler os projetos", "Use o botão Atualizar para tentar de novo.");
  else if (!nPend) listaPend.innerHTML = vazio("Tudo revisado", "Quando um estudante enviar um projeto, ele aparece aqui.");
  else listaPend.innerHTML = pendentes().slice(0, 5).map((p) => linhaProjeto(p, true)).join("");

  const listaMsg = $("inicio-mensagens");
  if (!estado.mensagens) listaMsg.innerHTML = vazio("Não foi possível ler as mensagens", "Use o botão Atualizar para tentar de novo.");
  else if (!estado.mensagens.length) listaMsg.innerHTML = vazio("Nenhuma mensagem ainda", "As mensagens do formulário de contato aparecem aqui.");
  else
    listaMsg.innerHTML = estado.mensagens
      .slice(0, 4)
      .map(
        (m) => `
      <button type="button" class="row row-click" data-go="mensagens">
        <span class="row-main">
          <span class="row-title">${esc(m.subject || "(sem assunto)")}${ehNova(m) ? ' <span class="chip chip-new">Nova</span>' : ""}</span>
          <span class="row-meta">${esc(m.name || "")} · ${esc(dataCurta(m.createdAt))}</span>
        </span>
      </button>`
      )
      .join("");
}

/* ---------------------------------------------------------
   Projetos
   --------------------------------------------------------- */
function linhaProjeto(p, compacta = false) {
  const logo = imagemSegura(p.logo);
  const link = linkSeguro(p.link);
  const meta = [dataCurta(p.createdAt), p.rating ? `Nota ${p.rating}` : "", numerosOds(p.ods)].filter(Boolean).join(" · ");
  const st = STATUS[p.status] || { rotulo: p.status || "" };
  return `
    <article class="row" data-id="${esc(p.id)}">
      ${logo ? `<img class="row-logo" src="${esc(logo)}" alt="" />` : `<span class="row-logo row-logo-empty" aria-hidden="true"></span>`}
      <div class="row-main">
        <p class="row-title">${esc(p.name || "(sem nome)")} <span class="chip chip-${esc(p.status)}">${esc(st.rotulo)}</span></p>
        <p class="row-meta">${esc(meta)}</p>
        ${p.description ? `<p class="row-desc ${compacta ? "row-desc-clamp" : ""}">${esc(p.description)}</p>` : ""}
        ${link && !compacta ? `<a class="row-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Abrir o link do projeto</a>` : ""}
      </div>
      <div class="row-actions">
        ${p.status === "pending" ? `<button type="button" class="btn btn-sm btn-primary" data-acao="aprovar">Aprovar</button><button type="button" class="btn btn-sm btn-ghost" data-acao="reprovar">Reprovar</button>` : ""}
        <button type="button" class="btn btn-sm btn-ghost" data-acao="editar">Editar</button>
        ${compacta ? "" : `<button type="button" class="btn btn-sm btn-ghost btn-sm-danger" data-acao="excluir">Excluir</button>`}
      </div>
    </article>`;
}

function renderProjetos() {
  const lista = $("projects-list");
  const filtros = $("projetos-filtros");
  if (!estado.projetos) {
    filtros.innerHTML = "";
    lista.innerHTML = vazio("Não foi possível ler os projetos", "Confira a conexão e use o botão Atualizar, no Início.");
    return;
  }
  const contar = (s) => estado.projetos.filter((p) => p.status === s).length;
  const opcoes = [
    ["todos", "Todos", estado.projetos.length],
    ["pending", STATUS.pending.plural, contar("pending")],
    ["approved", STATUS.approved.plural, contar("approved")],
    ["rejected", STATUS.rejected.plural, contar("rejected")],
  ];
  filtros.innerHTML = opcoes
    .map(([valor, rotulo, n]) => `<button type="button" class="pill" data-filtro="${valor}" aria-pressed="${estado.filtroProjetos === valor}">${rotulo}<span class="pill-count">${n}</span></button>`)
    .join("");

  const busca = estado.busca.trim().toLowerCase();
  const visiveis = estado.projetos.filter(
    (p) => (estado.filtroProjetos === "todos" || p.status === estado.filtroProjetos) && (!busca || (p.name || "").toLowerCase().includes(busca))
  );
  if (!estado.projetos.length) lista.innerHTML = vazio("Nenhum projeto ainda", "Use o botão Novo projeto ou envie aos estudantes o link do formulário (atalho no Início).");
  else if (!visiveis.length) lista.innerHTML = vazio("Nenhum projeto com esse filtro", "Troque o filtro ou limpe a busca.");
  else lista.innerHTML = visiveis.map((p) => linhaProjeto(p)).join("");
}

async function acaoProjeto(acao, id) {
  const projeto = (estado.projetos || []).find((p) => p.id === id);
  if (!projeto) return;
  if (acao === "editar") return abrirProjeto(projeto);
  if (acao === "aprovar") return abrirProjeto({ ...projeto, status: "approved" }, "Aprovar projeto");
  if (acao === "reprovar") {
    return confirmar({
      titulo: "Reprovar este projeto?",
      texto: `"${projeto.name}" não aparece no currículo. Você pode aprovar depois, editando o projeto.`,
      botao: "Reprovar",
      aoConfirmar: async () => {
        await api.atualizar("projectSubmissions", id, { status: "rejected" });
        avisar("Projeto reprovado.");
      },
    });
  }
  if (acao === "excluir") {
    return confirmar({
      titulo: "Excluir este projeto?",
      texto: `"${projeto.name}" será apagado de vez. Não dá para desfazer.`,
      botao: "Excluir projeto",
      aoConfirmar: async () => {
        await api.excluir("projectSubmissions", id);
        avisar("Projeto excluído.");
      },
    });
  }
}

/* ---------------------------------------------------------
   Agenda
   --------------------------------------------------------- */
function linhaEvento(e) {
  const d = dataEvento(e.date);
  const link = linkSeguro(e.link);
  return `
    <article class="row" data-id="${esc(e.id)}">
      <span class="row-date"><strong>${esc(d.dia)}</strong><span>${esc(d.mes)}</span></span>
      <div class="row-main">
        <p class="row-title">${esc(e.title || "(sem título)")}</p>
        ${e.location ? `<p class="row-meta">${esc(e.location)}</p>` : ""}
        ${e.description ? `<p class="row-desc">${esc(e.description)}</p>` : ""}
        ${link ? `<a class="row-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Abrir o link do evento</a>` : ""}
      </div>
      <div class="row-actions">
        <button type="button" class="btn btn-sm btn-ghost" data-acao="editar">Editar</button>
        <button type="button" class="btn btn-sm btn-ghost btn-sm-danger" data-acao="excluir">Excluir</button>
      </div>
    </article>`;
}

function renderAgenda() {
  const box = $("events-list");
  if (!estado.eventos) return (box.innerHTML = vazio("Não foi possível ler os eventos", "Confira a conexão e use o botão Atualizar, no Início."));
  if (!estado.eventos.length) return (box.innerHTML = vazio("Nenhum evento ainda", "Use o botão Novo evento para publicar o primeiro no currículo."));
  const hoje = hojeISO();
  const proximos = estado.eventos.filter((e) => e.date && e.date >= hoje).sort((a, b) => a.date.localeCompare(b.date));
  const passados = estado.eventos.filter((e) => !e.date || e.date < hoje).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const grupo = (titulo, itens, textoVazio) => `
    <section class="group">
      <h2 class="group-title">${titulo} <span class="pill-count">${itens.length}</span></h2>
      <div class="list">${itens.length ? itens.map(linhaEvento).join("") : vazio(textoVazio)}</div>
    </section>`;
  box.innerHTML = grupo("Próximos", proximos, "Nenhum evento marcado") + (passados.length ? grupo("Já aconteceram", passados, "") : "");
}

async function acaoEvento(acao, id) {
  const evento = (estado.eventos || []).find((e) => e.id === id);
  if (!evento) return;
  if (acao === "editar") return abrirEvento(evento);
  if (acao === "excluir") {
    return confirmar({
      titulo: "Excluir este evento?",
      texto: `"${evento.title}" sai do currículo e é apagado de vez. Não dá para desfazer.`,
      botao: "Excluir evento",
      aoConfirmar: async () => {
        await api.excluir("events", id);
        avisar("Evento excluído.");
      },
    });
  }
}

/* ---------------------------------------------------------
   Mensagens (só leitura; a resposta sai pelo seu e-mail)
   --------------------------------------------------------- */
function renderMensagens() {
  const lista = $("messages-list");
  if (!estado.mensagens) return (lista.innerHTML = vazio("Não foi possível ler as mensagens", "Confira a conexão e use o botão Atualizar, no Início."));
  if (!estado.mensagens.length) return (lista.innerHTML = vazio("Nenhuma mensagem ainda", "Quando alguém escrever pelo formulário de contato, a mensagem aparece aqui."));
  lista.innerHTML = estado.mensagens
    .map((m) => {
      const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email || "") ? m.email : "";
      const responder = email ? `mailto:${email}?subject=${encodeURIComponent(`Re: ${m.subject || "Contato pelo currículo"}`)}` : "";
      return `
      <article class="row row-message">
        <div class="row-main">
          <p class="row-title">${esc(m.subject || "(sem assunto)")}${ehNova(m) ? ' <span class="chip chip-new">Nova</span>' : ""}</p>
          <p class="row-meta">${esc(m.name || "(sem nome)")}${email ? ` · ${esc(email)}` : ""} · ${esc(dataCurta(m.createdAt))}</p>
          <p class="row-desc row-desc-pre">${esc(m.message || "")}</p>
        </div>
        ${responder ? `<div class="row-actions"><a class="btn btn-sm btn-primary" href="${esc(responder)}">Responder por e-mail</a></div>` : ""}
      </article>`;
    })
    .join("");
}

/* ---------------------------------------------------------
   Janela (formulário e confirmação)
   --------------------------------------------------------- */
let aoSalvarModal = null;

function abrirModal({ titulo, corpo, botao = "Salvar", perigo = false, aoSalvar }) {
  $("admin-modal-title").textContent = titulo;
  $("admin-modal-fields").innerHTML = corpo;
  $("admin-modal-error").textContent = "";
  const salvar = $("admin-modal-save");
  salvar.textContent = botao;
  salvar.dataset.rotulo = botao;
  salvar.disabled = false;
  salvar.className = perigo ? "btn btn-danger" : "btn btn-primary";
  aoSalvarModal = aoSalvar;
  $("admin-modal").showModal();
}

function fecharModal() {
  $("admin-modal").close();
  $("admin-modal-fields").innerHTML = "";
  aoSalvarModal = null;
}

function confirmar({ titulo, texto, botao, aoConfirmar }) {
  abrirModal({ titulo, corpo: `<p class="modal-text">${esc(texto)}</p>`, botao, perigo: true, aoSalvar: aoConfirmar });
}

// Lança este erro para mostrar um recado no formulário sem fechar a janela.
class ErroDeCampo extends Error {}

async function enviarModal(event) {
  event.preventDefault();
  if (!aoSalvarModal) return;
  const salvar = $("admin-modal-save");
  const erro = $("admin-modal-error");
  erro.textContent = "";
  salvar.disabled = true;
  salvar.textContent = "Salvando…";
  try {
    await aoSalvarModal();
    fecharModal();
    await carregar();
  } catch (err) {
    if (!(err instanceof ErroDeCampo)) console.error("Painel: falha ao salvar", err);
    erro.textContent = err instanceof ErroDeCampo ? err.message : "Não foi possível salvar. Confira a conexão e tente de novo.";
    salvar.disabled = false;
    salvar.textContent = salvar.dataset.rotulo;
  }
}

/* Upload de imagem dentro da janela */
function campoImagem(rotulo, atual, ajuda) {
  const src = imagemSegura(atual);
  return `
    <div class="field">
      <span class="field-label">${esc(rotulo)}</span>
      <div class="dropzone" id="modal-dropzone" tabindex="0" role="button" aria-label="${esc(rotulo)}: escolher imagem">
        <img class="dropzone-preview" id="modal-dropzone-preview" alt="" ${src ? `src="${esc(src)}"` : "hidden"} />
        <span class="dropzone-text">Arraste uma imagem ou <strong>clique para escolher</strong></span>
        <input type="file" id="modal-dropzone-input" accept="image/*" class="pf-dropzone-input" tabindex="-1" />
      </div>
      <p class="field-help">${esc(src ? "Para manter a imagem atual, não escolha outra." : ajuda)}</p>
    </div>`;
}

function ligarCampoImagem() {
  const zona = $("modal-dropzone");
  const input = $("modal-dropzone-input");
  const previa = $("modal-dropzone-preview");
  const mostrar = () => {
    const file = input.files[0];
    if (!file) return;
    previa.src = URL.createObjectURL(file);
    previa.hidden = false;
  };
  zona.addEventListener("click", () => input.click());
  zona.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      input.click();
    }
  });
  input.addEventListener("click", (event) => event.stopPropagation());
  input.addEventListener("change", mostrar);
  ["dragenter", "dragover"].forEach((nome) =>
    zona.addEventListener(nome, (event) => {
      event.preventDefault();
      zona.classList.add("is-dragover");
    })
  );
  ["dragleave", "dragend"].forEach((nome) => zona.addEventListener(nome, () => zona.classList.remove("is-dragover")));
  zona.addEventListener("drop", (event) => {
    event.preventDefault();
    zona.classList.remove("is-dragover");
    const file = event.dataTransfer.files[0];
    if (!file) return;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    mostrar();
  });
}

// Sem Firebase Storage (exige cobrança ativa): a imagem vai comprimida dentro
// do próprio documento. Logo: 256 px; imagem de evento: 1200 px.
async function imagemEscolhida(atual, tipo) {
  const file = $("modal-dropzone-input").files[0];
  if (!file) return atual || "";
  if (!file.type.startsWith("image/") || file.size > MAX_IMAGE_BYTES) {
    throw new ErroDeCampo("Escolha uma imagem JPG, PNG ou WebP de até 5 MB.");
  }
  try {
    return tipo === "evento" ? await imagemParaDataUrl(file, 1200, 700000) : await imagemParaDataUrl(file, 256, 150000);
  } catch (err) {
    throw new ErroDeCampo(err.message);
  }
}

/* Formulário de projeto */
function abrirProjeto(existente, titulo) {
  const p = existente || { name: "", description: "", link: "", ods: [], rating: "", status: "approved", logo: "" };
  const opcao = (valor) => `<option value="${valor}" ${p.status === valor ? "selected" : ""}>${STATUS[valor].rotulo}</option>`;
  abrirModal({
    titulo: titulo || (existente ? "Editar projeto" : "Novo projeto"),
    corpo: `
      <div class="field">
        <label for="modal-name">Nome do projeto</label>
        <input type="text" id="modal-name" value="${esc(p.name)}" />
      </div>
      ${campoImagem("Logo do projeto", p.logo, "JPG, PNG ou WebP, até 5 MB.")}
      <div class="field">
        <label for="modal-description">Descrição</label>
        <textarea id="modal-description" rows="3">${esc(p.description)}</textarea>
      </div>
      <div class="field">
        <span class="field-label">ODS relacionados</span>
        <div class="ods-grid" id="modal-ods-grid">
          ${ODS_LIST.map((goal) => {
            const rotulo = `${goal.n} — ${goal.name}`;
            return `<button type="button" class="ods-option" data-label="${esc(rotulo)}" aria-pressed="${(p.ods || []).includes(rotulo)}" title="${esc(rotulo)}"><img src="assets/logos/ods/ods-${goal.n}.png" alt="ODS ${esc(rotulo)}" /></button>`;
          }).join("")}
        </div>
      </div>
      <div class="field">
        <label for="modal-link">Link do projeto <span class="field-optional">(opcional)</span></label>
        <input type="url" id="modal-link" value="${esc(p.link || "")}" placeholder="https://" />
      </div>
      <div class="field-row">
        <div class="field">
          <label for="modal-status">Situação</label>
          <select id="modal-status">${opcao("approved")}${opcao("pending")}${opcao("rejected")}</select>
        </div>
        <div class="field">
          <label for="modal-rating">Nota, de 1 a 10</label>
          <input type="number" id="modal-rating" min="1" max="10" step="1" inputmode="numeric" value="${esc(p.rating || "")}" />
        </div>
      </div>
      <p class="field-help">A nota define a ordem no currículo: os projetos com nota maior aparecem primeiro.</p>`,
    aoSalvar: async () => {
      const name = $("modal-name").value.trim();
      const description = $("modal-description").value.trim();
      const link = $("modal-link").value.trim();
      const status = $("modal-status").value;
      const rating = $("modal-rating").value ? Number($("modal-rating").value) : null;
      const ods = [...document.querySelectorAll("#modal-ods-grid .ods-option[aria-pressed='true']")].map((b) => b.dataset.label);

      if (name.length < 3) throw new ErroDeCampo("Digite o nome do projeto (pelo menos 3 letras).");
      if (description.length < 10) throw new ErroDeCampo("Descreva o projeto com pelo menos 10 caracteres.");
      if (link && !linkSeguro(link)) throw new ErroDeCampo("O link precisa começar com https://. Corrija ou deixe em branco.");
      if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 10)) throw new ErroDeCampo("A nota precisa ser um número inteiro de 1 a 10.");
      if (status === "approved" && rating === null) throw new ErroDeCampo("Dê uma nota de 1 a 10 para aprovar o projeto.");

      const logo = await imagemEscolhida(p.logo, "logo");
      if (!logo) throw new ErroDeCampo("Escolha uma imagem para a logo.");

      const dados = { name, logo, description, ods, link: link || null, status };
      if (rating) dados.rating = rating;
      if (existente?.id) await api.atualizar("projectSubmissions", existente.id, dados);
      else await api.criar("projectSubmissions", dados);
      avisar(status === "approved" ? "Projeto salvo. Ele já aparece no currículo." : "Projeto salvo.");
    },
  });
  ligarCampoImagem();
  document.querySelectorAll("#modal-ods-grid .ods-option").forEach((btn) =>
    btn.addEventListener("click", () => btn.setAttribute("aria-pressed", String(btn.getAttribute("aria-pressed") !== "true")))
  );
  // Ao aprovar, o que falta é a nota: o cursor já começa nela.
  $(titulo ? "modal-rating" : "modal-name").focus();
}

/* Formulário de evento */
function abrirEvento(existente) {
  const e = existente || { title: "", date: "", location: "", description: "", link: "", image: "" };
  abrirModal({
    titulo: existente ? "Editar evento" : "Novo evento",
    corpo: `
      <div class="field">
        <label for="modal-name">Título do evento</label>
        <input type="text" id="modal-name" value="${esc(e.title)}" />
      </div>
      <div class="field-row">
        <div class="field">
          <label for="modal-date">Data</label>
          <input type="date" id="modal-date" value="${esc(e.date)}" />
        </div>
        <div class="field">
          <label for="modal-location">Local <span class="field-optional">(opcional)</span></label>
          <input type="text" id="modal-location" value="${esc(e.location || "")}" placeholder="Ex.: Colégio Marista Anjo da Guarda" />
        </div>
      </div>
      <div class="field">
        <label for="modal-description">Descrição <span class="field-optional">(opcional)</span></label>
        <textarea id="modal-description" rows="3">${esc(e.description || "")}</textarea>
      </div>
      ${campoImagem("Imagem (opcional)", e.image, "JPG, PNG ou WebP, até 5 MB.")}
      <div class="field">
        <label for="modal-link">Link <span class="field-optional">(opcional)</span></label>
        <input type="url" id="modal-link" value="${esc(e.link || "")}" placeholder="https://" />
      </div>`,
    aoSalvar: async () => {
      const title = $("modal-name").value.trim();
      const date = $("modal-date").value;
      const location = $("modal-location").value.trim();
      const description = $("modal-description").value.trim();
      const link = $("modal-link").value.trim();

      if (title.length < 3) throw new ErroDeCampo("Digite o título do evento (pelo menos 3 letras).");
      if (!date) throw new ErroDeCampo("Escolha a data do evento.");
      if (link && !linkSeguro(link)) throw new ErroDeCampo("O link precisa começar com https://. Corrija ou deixe em branco.");

      const image = await imagemEscolhida(e.image, "evento");
      const dados = { title, date, location: location || null, description, image: image || null, link: link || null };
      if (existente?.id) await api.atualizar("events", existente.id, dados);
      else await api.criar("events", dados);
      avisar("Evento salvo. Ele já aparece no currículo.");
    },
  });
  ligarCampoImagem();
  $("modal-name").focus();
}

/* ---------------------------------------------------------
   Ligações
   --------------------------------------------------------- */
function ligarEventos() {
  document.querySelectorAll("#admin-nav .side-link").forEach((link) => link.addEventListener("click", () => irPara(link.dataset.view)));

  // Qualquer elemento com data-go leva a uma área (cartões e links do Início).
  $("view-inicio").addEventListener("click", (event) => {
    const alvo = event.target.closest("[data-go]");
    if (!alvo) return;
    if (alvo.dataset.go === "projetos" && alvo.classList.contains("kpi")) {
      estado.filtroProjetos = pendentes().length ? "pending" : "todos";
      renderProjetos();
    }
    irPara(alvo.dataset.go);
  });

  // Botões das linhas de projeto (no Início e em Projetos) e de evento.
  const delegar = (containerId, acao) =>
    $(containerId).addEventListener("click", (event) => {
      const botao = event.target.closest("[data-acao]");
      const linha = event.target.closest("[data-id]");
      if (botao && linha) acao(botao.dataset.acao, linha.dataset.id);
    });
  delegar("inicio-pendentes", acaoProjeto);
  delegar("projects-list", acaoProjeto);
  delegar("events-list", acaoEvento);

  $("projetos-filtros").addEventListener("click", (event) => {
    const pill = event.target.closest("[data-filtro]");
    if (!pill) return;
    estado.filtroProjetos = pill.dataset.filtro;
    renderProjetos();
  });
  $("projetos-busca").addEventListener("input", (event) => {
    estado.busca = event.target.value;
    renderProjetos();
  });

  $("new-project-btn").addEventListener("click", () => abrirProjeto(null));
  $("atalho-projeto").addEventListener("click", () => abrirProjeto(null));
  $("new-event-btn").addEventListener("click", () => abrirEvento(null));
  $("atalho-evento").addEventListener("click", () => abrirEvento(null));
  $("atalho-formulario").addEventListener("click", async () => {
    const link = new URL("cadastro-projeto.html", location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      avisar("Link copiado. Envie aos estudantes para cadastrarem os projetos.");
    } catch {
      window.prompt("Copie o link do formulário:", link);
    }
  });

  const atualizar = async (botao, tarefa) => {
    botao.disabled = true;
    botao.textContent = "Atualizando…";
    await tarefa();
    botao.disabled = false;
    botao.textContent = "Atualizar";
    avisar("Dados atualizados.");
  };
  $("refresh-btn").addEventListener("click", (event) => atualizar(event.currentTarget, carregar));
  $("refresh-numeros-btn").addEventListener("click", (event) => atualizar(event.currentTarget, api.renderNumeros));

  $("admin-modal-form").addEventListener("submit", enviarModal);
  $("admin-modal-close").addEventListener("click", fecharModal);
  $("admin-modal-cancel").addEventListener("click", fecharModal);
  $("admin-modal").addEventListener("click", (event) => {
    if (event.target === $("admin-modal")) fecharModal();
  });

  $("theme-toggle").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  });
  $("admin-logout").addEventListener("click", () => api.sair());
}

export function iniciarPainel({ api: apiRecebida, nome }) {
  api = apiRecebida;
  $("inicio-title").textContent = nome ? `Olá, ${nome}` : "Olá";
  $("inicio-kpis").innerHTML = `<p class="empty">Carregando…</p>`;
  ligarEventos();
  return carregar();
}
