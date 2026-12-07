// Área do aluno: recebe a pessoa pelo nome, mostra o que vem agora,
// a aula ao vivo, as gravações, o material e a tarefa da turma.
import { CONFIG } from "./config.js";
import { dados, disponivel, modoDemo, ehProfessor, el, linkSeguro, videoEmbutido, estadoDaAula, dataPorExtenso } from "./dados.js";

const $ = (id) => document.getElementById(id);
const telas = ["tela-entrada", "tela-sem-turma", "tela-sala"];
const mostrar = (id) => telas.forEach((t) => ($(t).hidden = t !== id));

let usuario = null;
let turmas = [];
let turma = null;
let aulaAtual = -1;

function aviso(texto, erro) {
  const a = $("entrada-aviso");
  a.textContent = texto;
  a.className = erro ? "aviso aviso-erro" : "aviso";
  a.hidden = !texto;
}

/* ---------------- O que a pessoa já fez (guardado no navegador) ---------------- */
const chaveFeito = () => `izidev:feito:${usuario.email}:${turma.id}`;
function lerFeito() {
  try {
    return JSON.parse(localStorage.getItem(chaveFeito())) || {};
  } catch {
    return {};
  }
}
function marcar(tipo, i, valor) {
  const f = lerFeito();
  f[`${tipo}${i}`] = valor;
  localStorage.setItem(chaveFeito(), JSON.stringify(f));
  desenharCaminho();
}

/* ---------------- Datas em linguagem de gente ---------------- */
function quandoFalta(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(d).replace(":", "h");
  const dia = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dias = Math.round((dia(d) - dia(new Date())) / 86400000);
  const data = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(d);
  if (dias === 0) return `É hoje, às ${hora}`;
  if (dias === 1) return `É amanhã, às ${hora}`;
  if (dias > 1) return `${data}, às ${hora} · faltam ${dias} dias`;
  return `${data}, às ${hora}`;
}

const rotulos = {
  futura: (a) => dataPorExtenso(a.data),
  "ao-vivo": () => "ao vivo agora",
  gravada: () => "gravação disponível",
  encerrada: () => "gravação em breve",
  "sem-data": () => "data a confirmar",
};

/* ---------------- Faixa "o que vem agora" ---------------- */
function desenharProxima() {
  const estados = turma.aulas.map((a) => estadoDaAula(a));
  const vivo = estados.indexOf("ao-vivo");
  const futura = estados.indexOf("futura");
  const caixa = $("proxima");
  const botao = $("proxima-botao");
  caixa.classList.toggle("proxima-vivo", vivo >= 0);
  const i = vivo >= 0 ? vivo : futura;
  if (i < 0) {
    $("proxima-rotulo").textContent = "Curso concluído";
    $("proxima-titulo").textContent = "Todas as aulas já aconteceram. Parabéns por chegar até aqui!";
    $("proxima-quando").textContent = "As gravações continuam disponíveis no seu caminho.";
    botao.hidden = true;
    return;
  }
  const aula = turma.aulas[i];
  $("proxima-rotulo").textContent = vivo >= 0 ? "Estamos ao vivo" : "Sua próxima aula";
  $("proxima-titulo").textContent = `Aula ${i + 1} · ${aula.titulo}`;
  $("proxima-quando").textContent = vivo >= 0 ? "A turma já está na sala. Vem!" : quandoFalta(aula.data);
  botao.hidden = false;
  botao.textContent = vivo >= 0 ? "Entrar na aula" : "Ver esta aula";
  botao.onclick = () => {
    mostrarAula(i);
    $("tela-video").scrollIntoView({ block: "center" });
  };
}

/* ---------------- Caminho (lista de aulas e progresso) ---------------- */
function desenharCaminho() {
  const feito = lerFeito();
  const lista = $("lista-aulas");
  lista.replaceChildren();
  let assistidas = 0;
  turma.aulas.forEach((aula, i) => {
    const estado = estadoDaAula(aula);
    const ok = Boolean(feito[`aula${i}`]);
    if (ok) assistidas++;
    const li = el("li");
    const b = el("button", ok ? "aula aula-feita" : "aula");
    b.type = "button";
    b.setAttribute("aria-current", String(i === aulaAtual));
    const texto = el("span");
    texto.append(el("span", "aula-titulo", aula.titulo), el("span", estado === "ao-vivo" ? "aula-estado aula-estado-vivo" : "aula-estado", ok ? "assistida" : rotulos[estado](aula)));
    b.append(el("span", "aula-num", ok ? "✓" : String(i + 1)), texto);
    b.addEventListener("click", () => mostrarAula(i));
    li.appendChild(b);
    lista.appendChild(li);
  });
  const total = turma.aulas.length;
  $("progresso-barra").style.width = `${total ? (assistidas / total) * 100 : 0}%`;
  $("progresso-texto").textContent =
    assistidas === 0 ? `${total} aulas pela frente. Bora começar!` : assistidas === total ? "Você assistiu a todas as aulas. Parabéns!" : `${assistidas} de ${total} aulas assistidas. Continue assim!`;
}

/* ---------------- Aula escolhida ---------------- */
function mostrarAula(i) {
  aulaAtual = i;
  const aula = turma.aulas[i];
  const estado = estadoDaAula(aula);
  const feito = lerFeito();
  $("aula-titulo").textContent = `Aula ${i + 1} · ${aula.titulo}`;
  $("aula-quando").textContent = estado === "futura" ? quandoFalta(aula.data) : dataPorExtenso(aula.data);
  $("aula-vivo").hidden = estado !== "ao-vivo";

  const tela = $("tela-video");
  const embutido = videoEmbutido(aula.video);
  const link = linkSeguro(aula.video);
  tela.replaceChildren();
  if (embutido && estado !== "futura") {
    const f = el("iframe");
    f.src = embutido;
    f.title = `Vídeo da aula ${i + 1}`;
    f.allow = "accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen";
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    tela.appendChild(f);
  } else {
    const vazio = el("div", "tela-vazia");
    const textos = {
      futura: ["Esta aula ainda vai acontecer", `${quandoFalta(aula.data)}. A sala abre 15 minutos antes, é só voltar aqui.`],
      "ao-vivo": link ? ["A aula é agora!", "A transmissão abre em outra janela."] : ["A aula já vai começar", "O professor está abrindo a transmissão. A página atualiza sozinha em instantes."],
      encerrada: ["Esta aula já aconteceu", "A gravação aparece aqui assim que for publicada. Enquanto isso, confira a tarefa logo abaixo."],
      gravada: ["A gravação está pronta", "Ela abre em outra janela."],
      "sem-data": ["Data a confirmar", "Assim que a data for marcada, você recebe o aviso por e-mail."],
    }[estado];
    vazio.append(el("span", "tela-icone", estado === "futura" ? "⏰" : estado === "ao-vivo" ? "🎬" : "▶"), el("h3", null, textos[0]), el("p", null, textos[1]));
    vazio.firstChild.setAttribute("aria-hidden", "true");
    if (link && !embutido && estado !== "futura") {
      const a = el("a", "botao", estado === "ao-vivo" ? "Entrar na aula" : "Assistir à gravação");
      a.href = link;
      a.target = "_blank";
      a.rel = "noopener";
      vazio.appendChild(a);
    }
    tela.appendChild(vazio);
  }

  // "Já assisti" só faz sentido para aula que já começou.
  const passou = estado !== "futura" && estado !== "sem-data";
  $("marcar-assistida").hidden = !passou;
  $("check-assistida").checked = Boolean(feito[`aula${i}`]);

  $("bloco-tarefa").hidden = !aula.tarefa;
  $("aula-tarefa").textContent = aula.tarefa || "";
  $("check-tarefa").checked = Boolean(feito[`tarefa${i}`]);
  const material = linkSeguro(aula.material);
  $("bloco-material").hidden = !material;
  if (material) $("aula-material").href = material;

  document.querySelectorAll(".aula").forEach((b, n) => b.setAttribute("aria-current", String(n === i)));
}

function mostrarTurma(t) {
  turma = t;
  $("sala-turma").textContent = `${t.nome} · ${CONFIG.horario}`;
  // Abre na aula que está acontecendo; senão na próxima; senão na última.
  const estados = t.aulas.map((a) => estadoDaAula(a));
  let i = estados.indexOf("ao-vivo");
  if (i < 0) i = estados.indexOf("futura");
  if (i < 0) i = t.aulas.length - 1;
  aulaAtual = i;
  desenharProxima();
  desenharCaminho();
  if (i >= 0) mostrarAula(i);
}

/* ---------------- Ajuda ---------------- */
function contatos() {
  const lista = [];
  if (/^\d{10,15}$/.test(CONFIG.whatsappNumero)) lista.push(["WhatsApp", `https://wa.me/${CONFIG.whatsappNumero}`]);
  if (CONFIG.email) lista.push(["E-mail", `mailto:${CONFIG.email}`]);
  return lista;
}
function montarAjuda() {
  const lista = contatos();
  $("ajuda").hidden = !lista.length;
  $("ajuda-links").replaceChildren(
    ...lista.map(([nome, href]) => {
      const a = el("a", "botao botao-pequeno botao-linha", nome);
      a.href = href;
      a.target = "_blank";
      a.rel = "noopener";
      return a;
    })
  );
  const pedir = $("sem-turma-ajuda");
  pedir.hidden = !lista.length;
  if (lista.length) pedir.href = lista[0][1];
}

/* ---------------- Entrada ---------------- */
async function aoEntrar(u) {
  usuario = u;
  $("usuario").hidden = !u;
  if (!u) {
    mostrar("tela-entrada");
    return;
  }
  $("usuario-nome").textContent = u.email;
  $("ir-painel").hidden = !ehProfessor(u);
  try {
    turmas = await dados.minhasTurmas(u.email);
  } catch (falha) {
    console.error(falha);
    mostrar("tela-entrada");
    aviso("Não conseguimos carregar suas turmas agora. Tente de novo em instantes.", true);
    return;
  }
  if (!turmas.length) {
    $("sem-turma-email").textContent = u.email;
    mostrar("tela-sem-turma");
    return;
  }
  const primeiroNome = String(u.nome || "").split(/[\s@]/)[0];
  $("sala-ola").textContent = primeiroNome ? `Olá, ${primeiroNome}! 👋` : "Olá! 👋";
  const escolha = $("sala-escolha");
  escolha.replaceChildren(...turmas.map((t) => new Option(t.nome, t.id)));
  escolha.hidden = turmas.length < 2;
  mostrarTurma(turmas[0]);
  mostrar("tela-sala");
}

function iniciar() {
  montarAjuda();
  if (!disponivel) {
    mostrar("tela-entrada");
    $("entrar").hidden = true;
    aviso("A área do aluno abre junto com a primeira turma. Até lá!");
    return;
  }
  if (modoDemo) {
    $("entrar").textContent = "Entrar como aluna de demonstração";
    aviso("Modo demonstração (só em localhost): os dados ficam neste navegador. Com o Firebase configurado em js/config.js, a entrada passa a ser pela conta Google.");
  }
  $("entrar").addEventListener("click", async () => {
    try {
      await dados.entrar(false);
    } catch (falha) {
      console.error(falha);
      aviso("Não foi possível entrar. Confira se o navegador bloqueou a janela do Google e tente de novo.", true);
    }
  });
  $("sair").addEventListener("click", () => dados.sair());
  $("trocar-conta").addEventListener("click", () => dados.sair());
  $("sala-escolha").addEventListener("change", (e) => mostrarTurma(turmas.find((t) => t.id === e.target.value)));
  $("check-assistida").addEventListener("change", (e) => marcar("aula", aulaAtual, e.target.checked));
  $("check-tarefa").addEventListener("change", (e) => marcar("tarefa", aulaAtual, e.target.checked));
  dados.aoMudarUsuario(aoEntrar);
  // A cada minuto, confere se a aula entrou no ar (sem recarregar o vídeo à toa).
  setInterval(() => {
    if (!turma || aulaAtual < 0) return;
    const vivo = estadoDaAula(turma.aulas[aulaAtual]) === "ao-vivo";
    if (vivo !== !$("aula-vivo").hidden) {
      desenharProxima();
      desenharCaminho();
      mostrarAula(aulaAtual);
    }
  }, 60000);
}

iniciar();
