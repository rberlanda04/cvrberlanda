// Painel do professor: turmas, link do vídeo de cada aula, matrículas
// e a lista de espera. Só entra o e-mail de CONFIG.professorEmail
// (a regra de verdade está em firestore.rules).
import { CONFIG } from "./config.js";
import { dados, disponivel, modoDemo, ehProfessor, el, limparEmail, recado } from "./dados.js";

const $ = (id) => document.getElementById(id);
const AULAS = 6;
let turmas = [];
let turmaAberta = null; // id da turma no formulário ("" = nova)
let leads = [];

const cursoPorId = (id) => CONFIG.cursos.find((c) => c.id === id);

function aviso(texto, erro) {
  const a = $("entrada-aviso");
  a.textContent = texto;
  a.className = erro ? "aviso aviso-erro" : "aviso";
  a.hidden = !texto;
}
function erroEm(id, texto) {
  $(id).textContent = texto || "";
  $(id).hidden = !texto;
}

/* ---------------- Turmas e aulas ---------------- */
function campo(rotulo, id, tipo, valor, larga) {
  const c = el("div", larga ? "campo campo-larga" : "campo");
  const l = el("label", null, rotulo);
  l.htmlFor = id;
  const i = el(tipo === "textarea" ? "textarea" : "input");
  if (tipo !== "textarea") i.type = tipo;
  i.id = id;
  i.value = valor || "";
  c.append(l, i);
  return c;
}

function desenharLinhas(aulas) {
  const caixa = $("linhas-aulas");
  caixa.replaceChildren();
  aulas.forEach((a, n) => {
    const linha = el("div", "linha-aula");
    linha.append(
      el("span", null, String(n + 1).padStart(2, "0")),
      campo("Título", `a-titulo-${n}`, "text", a.titulo),
      campo("Data e hora", `a-data-${n}`, "datetime-local", a.data),
      campo("Link do vídeo (ao vivo ou gravação)", `a-video-${n}`, "url", a.video, true),
      campo("Link do material", `a-material-${n}`, "url", a.material, true),
      campo("Tarefa da semana", `a-tarefa-${n}`, "textarea", a.tarefa, true)
    );
    caixa.appendChild(linha);
  });
}

function aulasDoCurso(cursoId) {
  const curso = cursoPorId(cursoId) || CONFIG.cursos[0];
  return curso.aulas.slice(0, AULAS).map((titulo) => ({ titulo, data: "", video: "", material: "", tarefa: "" }));
}

function abrirTurma(t) {
  turmaAberta = t ? t.id : "";
  $("form-turma").hidden = false;
  $("form-turma-titulo").textContent = t ? t.nome : "Nova turma";
  $("t-curso").value = t ? t.curso : CONFIG.cursos[0].id;
  $("t-nome").value = t ? t.nome : "";
  $("t-inicio").value = "";
  $("apagar-turma").hidden = !t;
  erroEm("turma-erro");
  desenharLinhas(t ? t.aulas : aulasDoCurso($("t-curso").value));
  document.querySelectorAll("#lista-turmas .item").forEach((b) => b.setAttribute("aria-current", String(b.dataset.id === turmaAberta)));
}

function desenharTurmas() {
  const lista = $("lista-turmas");
  lista.replaceChildren();
  if (!turmas.length) lista.appendChild(el("p", "vazio", "Nenhuma turma ainda."));
  turmas.forEach((t) => {
    const b = el("button", "item");
    b.type = "button";
    b.dataset.id = t.id;
    const texto = el("span");
    texto.append(el("b", null, t.nome), el("small", null, cursoPorId(t.curso)?.nome || t.curso));
    b.appendChild(texto);
    b.addEventListener("click", () => abrirTurma(t));
    lista.appendChild(b);
  });
  const escolha = $("m-turma");
  const atual = escolha.value;
  escolha.replaceChildren(...turmas.map((t) => new Option(t.nome, t.id)));
  if (turmas.some((t) => t.id === atual)) escolha.value = atual;
}

async function recarregarTurmas() {
  turmas = await dados.todasTurmas();
  turmas.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  desenharTurmas();
}

function prepararTurmas() {
  $("t-curso").replaceChildren(...CONFIG.cursos.map((c) => new Option(`${c.numero} · ${c.nome}`, c.id)));
  $("nova-turma").addEventListener("click", () => abrirTurma(null));
  // Em turma nova, trocar o curso troca os títulos das aulas.
  $("t-curso").addEventListener("change", (e) => {
    if (turmaAberta === "") desenharLinhas(aulasDoCurso(e.target.value));
  });
  // A primeira data preenche as outras, de sete em sete dias.
  $("t-inicio").addEventListener("change", (e) => {
    const inicio = new Date(e.target.value);
    if (Number.isNaN(inicio.getTime())) return;
    const p = (n) => String(n).padStart(2, "0");
    for (let n = 0; n < AULAS; n++) {
      const d = new Date(inicio);
      d.setDate(d.getDate() + n * 7);
      const alvo = $(`a-data-${n}`);
      if (alvo) alvo.value = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    }
  });

  $("form-turma").addEventListener("submit", async (e) => {
    e.preventDefault();
    erroEm("turma-erro");
    const nome = $("t-nome").value.trim();
    if (nome.length < 3) return erroEm("turma-erro", "Dê um nome à turma, por exemplo “Primeiro site · Turma 1”.");
    const aulas = [];
    for (let n = 0; n < AULAS; n++) {
      const aula = {
        titulo: $(`a-titulo-${n}`).value.trim().slice(0, 140),
        data: $(`a-data-${n}`).value,
        video: $(`a-video-${n}`).value.trim(),
        material: $(`a-material-${n}`).value.trim(),
        tarefa: $(`a-tarefa-${n}`).value.trim().slice(0, 1500),
      };
      for (const [chave, rotulo] of [["video", "vídeo"], ["material", "material"]]) {
        if (aula[chave] && !/^https:\/\/\S+$/.test(aula[chave])) return erroEm("turma-erro", `Aula ${n + 1}: o link do ${rotulo} precisa começar com https://`);
      }
      if (!aula.titulo) return erroEm("turma-erro", `Aula ${n + 1}: falta o título.`);
      aulas.push(aula);
    }
    try {
      const id = await dados.salvarTurma({ id: turmaAberta || undefined, curso: $("t-curso").value, nome: nome.slice(0, 100), aulas });
      await recarregarTurmas();
      abrirTurma(turmas.find((t) => t.id === id));
      recado("Turma salva.");
    } catch (falha) {
      console.error(falha);
      erroEm("turma-erro", "Não foi possível salvar. Confira a conexão e tente de novo.");
    }
  });

  $("apagar-turma").addEventListener("click", async () => {
    const t = turmas.find((x) => x.id === turmaAberta);
    if (!t || !confirm(`Apagar a turma “${t.nome}” e as matrículas dela? Não dá para desfazer.`)) return;
    try {
      await dados.apagarTurma(t.id);
      $("form-turma").hidden = true;
      await recarregarTurmas();
      recado("Turma apagada.");
    } catch (falha) {
      console.error(falha);
      erroEm("turma-erro", "Não foi possível apagar agora.");
    }
  });
}

/* ---------------- Alunos ---------------- */
async function desenharAlunos() {
  const turmaId = $("m-turma").value;
  const lista = $("lista-alunos");
  lista.replaceChildren();
  const turma = turmas.find((t) => t.id === turmaId);
  $("alunos-titulo").textContent = turma ? `Alunos · ${turma.nome}` : "Alunos da turma";
  if (!turma) {
    lista.appendChild(el("p", "vazio", "Crie uma turma primeiro, na aba “Turmas e aulas”."));
    return;
  }
  const alunos = await dados.matriculas(turmaId);
  if (!alunos.length) lista.appendChild(el("p", "vazio", "Ninguém matriculado nesta turma ainda."));
  alunos
    .sort((a, b) => a.email.localeCompare(b.email))
    .forEach((m) => {
      const item = el("div", "item");
      const texto = el("span");
      texto.append(el("b", null, m.nome || m.email), el("small", null, m.email));
      const tirar = el("button", "botao botao-pequeno botao-perigo", "Remover");
      tirar.type = "button";
      tirar.addEventListener("click", async () => {
        if (!confirm(`Remover o acesso de ${m.email}?`)) return;
        await dados.desmatricular(m.id);
        desenharAlunos();
        recado("Acesso removido.");
      });
      item.append(texto, tirar);
      lista.appendChild(item);
    });
}

function prepararAlunos() {
  $("m-turma").addEventListener("change", desenharAlunos);
  $("form-matricula").addEventListener("submit", async (e) => {
    e.preventDefault();
    erroEm("matricula-erro");
    const email = limparEmail($("m-email").value);
    if (!$("m-turma").value) return erroEm("matricula-erro", "Crie uma turma primeiro.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return erroEm("matricula-erro", "Confira o e-mail: parece incompleto.");
    try {
      await dados.matricular($("m-turma").value, email, $("m-nome").value.trim().slice(0, 80));
      $("m-email").value = "";
      $("m-nome").value = "";
      await desenharAlunos();
      recado("Acesso liberado.");
    } catch (falha) {
      console.error(falha);
      erroEm("matricula-erro", "Não foi possível liberar agora. Tente de novo.");
    }
  });
}

/* ---------------- Lista de espera ---------------- */
const origemTexto = (o) => (o && (o.utm_source || o.utm_campaign) ? [o.utm_source, o.utm_campaign].filter(Boolean).join(" / ") : "direto");
const quando = (iso) => (iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "");

async function desenharLista() {
  try {
    leads = await dados.leads();
  } catch (falha) {
    console.error(falha);
    leads = [];
  }
  const corpo = $("linhas-lista");
  corpo.replaceChildren();
  leads.forEach((l) => {
    const tr = el("tr");
    [l.nome, l.email, l.whatsapp, cursoPorId(l.curso)?.nome || "Ainda não sei", origemTexto(l.origem), quando(l.criadoEm)].forEach((v) => tr.appendChild(el("td", null, v || "")));
    corpo.appendChild(tr);
  });
  $("lista-vazia").hidden = leads.length > 0;
  $("baixar-lista").hidden = !leads.length;
  const resumo = $("resumo-lista");
  resumo.replaceChildren();
  if (!leads.length) return;
  const total = el("li");
  total.append(el("b", null, String(leads.length)), document.createTextNode(" na lista"));
  resumo.appendChild(total);
  CONFIG.cursos.forEach((c) => {
    const n = leads.filter((l) => l.curso === c.id).length;
    if (!n) return;
    const li = el("li");
    li.append(el("b", null, String(n)), document.createTextNode(` · ${c.nome}`));
    resumo.appendChild(li);
  });
}

function baixarLista() {
  // Aspas dobradas e apóstrofo na frente de fórmulas: o arquivo abre em planilha sem executar nada.
  const celula = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const linhas = [["Nome", "E-mail", "WhatsApp", "Curso", "Origem", "Quando"]].concat(
    leads.map((l) => [l.nome, l.email, l.whatsapp, cursoPorId(l.curso)?.nome || l.curso, origemTexto(l.origem), quando(l.criadoEm)])
  );
  const csv = "﻿" + linhas.map((l) => l.map(celula).join(";")).join("\r\n");
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = "lista-de-espera.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------------- Abas e entrada ---------------- */
function prepararAbas() {
  document.querySelectorAll(".aba").forEach((aba) =>
    aba.addEventListener("click", () => {
      document.querySelectorAll(".aba").forEach((x) => x.setAttribute("aria-selected", String(x === aba)));
      ["turmas", "alunos", "lista"].forEach((n) => ($(`aba-${n}`).hidden = n !== aba.dataset.aba));
      if (aba.dataset.aba === "alunos") desenharAlunos();
      if (aba.dataset.aba === "lista") desenharLista();
    })
  );
}

async function aoEntrar(usuario) {
  $("usuario").hidden = !usuario;
  $("tela-painel").hidden = true;
  $("tela-entrada").hidden = false;
  if (!usuario) return;
  $("usuario-nome").textContent = usuario.nome;
  if (!ehProfessor(usuario)) {
    aviso(`A conta ${usuario.email} não é a do professor. Saia e entre com a conta certa.`, true);
    return;
  }
  try {
    await recarregarTurmas();
  } catch (falha) {
    console.error(falha);
    aviso("Não foi possível carregar as turmas. Confira se as regras do Firestore foram publicadas com o seu e-mail.", true);
    return;
  }
  $("tela-entrada").hidden = true;
  $("tela-painel").hidden = false;
  if (turmas.length && turmaAberta === null) abrirTurma(turmas[0]);
}

function iniciar() {
  $("tela-entrada").hidden = false;
  if (!disponivel) {
    $("entrar").hidden = true;
    aviso("O painel precisa do Firebase configurado em js/config.js.");
    return;
  }
  if (modoDemo) {
    $("entrar").textContent = "Entrar como professor de demonstração";
    aviso("Modo demonstração (só em localhost): os dados ficam neste navegador.");
  } else if (!CONFIG.professorEmail) {
    aviso("Falta preencher professorEmail em js/config.js e em firestore.rules.", true);
  }
  $("entrar").addEventListener("click", async () => {
    try {
      await dados.entrar(true);
    } catch (falha) {
      console.error(falha);
      aviso("Não foi possível entrar. Confira se o navegador bloqueou a janela do Google.", true);
    }
  });
  $("sair").addEventListener("click", () => dados.sair());
  $("baixar-lista").addEventListener("click", baixarLista);
  prepararAbas();
  prepararTurmas();
  prepararAlunos();
  dados.aoMudarUsuario(aoEntrar);
}

iniciar();
