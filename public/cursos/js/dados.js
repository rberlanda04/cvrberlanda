// Dados da área do aluno e do painel do professor.
// Com CONFIG.firebase preenchido: login com Google e Firestore.
// Sem ele, e só em localhost: modo demonstração, guardado no navegador,
// para ver as telas funcionando antes de configurar qualquer coisa.
import { CONFIG } from "./config.js";

const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
export const temFirebase = Boolean(CONFIG.firebase && CONFIG.firebase.projectId);
export const modoDemo = !temFirebase && LOCAL;
export const disponivel = temFirebase || modoDemo;

export const limparEmail = (e) => String(e || "").trim().toLowerCase();
export const idMatricula = (turmaId, email) => `${turmaId}__${limparEmail(email)}`;
export const ehProfessor = (usuario) =>
  Boolean(usuario) && (modoDemo ? usuario.professor === true : limparEmail(usuario.email) === limparEmail(CONFIG.professorEmail));

/* ------------------------------------------------------------------ */
/* Modo demonstração (localStorage)                                    */
/* ------------------------------------------------------------------ */
const CHAVE = "izidev:demo";
const CHAVE_USUARIO = "izidev:demo-usuario";

function quinta(semanas) {
  // próxima quinta-feira às 19h30, deslocada em semanas
  const d = new Date();
  d.setDate(d.getDate() + ((4 - d.getDay() + 7) % 7) + semanas * 7);
  d.setHours(19, 30, 0, 0);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T19:30`;
}

function dadosIniciais() {
  const curso = CONFIG.cursos[0];
  return {
    turmas: [
      {
        id: "demo-turma-1",
        curso: curso.id,
        nome: `${curso.nome} · Turma de demonstração`,
        aulas: curso.aulas.map((titulo, i) => ({
          titulo,
          data: quinta(i - 2),
          video: "",
          material: "",
          tarefa: i < 2 ? "Exemplo de tarefa: publique o que você fez na aula e traga o endereço." : "",
        })),
      },
    ],
    matriculas: [{ id: idMatricula("demo-turma-1", "aluna@exemplo.com"), turma: "demo-turma-1", email: "aluna@exemplo.com", nome: "Aluna de demonstração" }],
    leads: [],
  };
}

function lerDemo() {
  try {
    return JSON.parse(localStorage.getItem(CHAVE)) || dadosIniciais();
  } catch {
    return dadosIniciais();
  }
}
const gravarDemo = (d) => localStorage.setItem(CHAVE, JSON.stringify(d));

// Atalho para testar: aluno.html?demo=aluno ou painel.html?demo=professor já entra.
if (modoDemo) {
  const quem = new URLSearchParams(location.search).get("demo");
  if (quem === "aluno") sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify({ email: "aluna@exemplo.com", nome: "Aluna de demonstração" }));
  if (quem === "professor") sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify({ email: "professor@exemplo.com", nome: "Professor (demonstração)", professor: true }));
}

const demo = {
  ouvintes: [],
  usuario() {
    try {
      return JSON.parse(sessionStorage.getItem(CHAVE_USUARIO));
    } catch {
      return null;
    }
  },
  aoMudarUsuario(cb) {
    this.ouvintes.push(cb);
    cb(this.usuario());
  },
  async entrar(professor) {
    const u = professor
      ? { email: "professor@exemplo.com", nome: "Professor (demonstração)", professor: true }
      : { email: "aluna@exemplo.com", nome: "Aluna de demonstração" };
    sessionStorage.setItem(CHAVE_USUARIO, JSON.stringify(u));
    this.ouvintes.forEach((cb) => cb(u));
  },
  async sair() {
    sessionStorage.removeItem(CHAVE_USUARIO);
    this.ouvintes.forEach((cb) => cb(null));
  },
  async minhasTurmas(email) {
    const d = lerDemo();
    const ids = d.matriculas.filter((m) => m.email === limparEmail(email)).map((m) => m.turma);
    return d.turmas.filter((t) => ids.includes(t.id));
  },
  async todasTurmas() {
    return lerDemo().turmas;
  },
  async salvarTurma(turma) {
    const d = lerDemo();
    const t = { ...turma, id: turma.id || `turma-${Date.now()}` };
    const i = d.turmas.findIndex((x) => x.id === t.id);
    if (i >= 0) d.turmas[i] = t;
    else d.turmas.push(t);
    gravarDemo(d);
    return t.id;
  },
  async apagarTurma(id) {
    const d = lerDemo();
    d.turmas = d.turmas.filter((t) => t.id !== id);
    d.matriculas = d.matriculas.filter((m) => m.turma !== id);
    gravarDemo(d);
  },
  async matriculas(turmaId) {
    return lerDemo().matriculas.filter((m) => m.turma === turmaId);
  },
  async matricular(turmaId, email, nome) {
    const d = lerDemo();
    const m = { id: idMatricula(turmaId, email), turma: turmaId, email: limparEmail(email), nome };
    d.matriculas = d.matriculas.filter((x) => x.id !== m.id).concat(m);
    gravarDemo(d);
  },
  async desmatricular(id) {
    const d = lerDemo();
    d.matriculas = d.matriculas.filter((m) => m.id !== id);
    gravarDemo(d);
  },
  async leads() {
    return lerDemo().leads;
  },
};

/* ------------------------------------------------------------------ */
/* Firebase                                                            */
/* ------------------------------------------------------------------ */
let fb; // módulos e instâncias, carregados uma vez
async function carregar() {
  if (fb) return fb;
  const base = "https://www.gstatic.com/firebasejs/10.14.1/";
  const [app, auth, fs] = await Promise.all([import(`${base}firebase-app.js`), import(`${base}firebase-auth.js`), import(`${base}firebase-firestore.js`)]);
  const instancia = app.initializeApp(CONFIG.firebase);
  fb = { auth, fs, a: auth.getAuth(instancia), db: fs.getFirestore(instancia) };
  return fb;
}
const deDoc = (d) => ({ id: d.id, ...d.data() });

const nuvem = {
  async aoMudarUsuario(cb) {
    const { auth, a } = await carregar();
    auth.onAuthStateChanged(a, (u) => cb(u ? { email: u.email, nome: u.displayName || u.email } : null));
  },
  async entrar() {
    const { auth, a } = await carregar();
    await auth.signInWithPopup(a, new auth.GoogleAuthProvider());
  },
  async sair() {
    const { auth, a } = await carregar();
    await auth.signOut(a);
  },
  async minhasTurmas(email) {
    const { fs, db } = await carregar();
    const minhas = await fs.getDocs(fs.query(fs.collection(db, "matriculas"), fs.where("email", "==", limparEmail(email))));
    const turmas = await Promise.all(minhas.docs.map((m) => fs.getDoc(fs.doc(db, "turmas", m.data().turma))));
    return turmas.filter((t) => t.exists()).map(deDoc);
  },
  async todasTurmas() {
    const { fs, db } = await carregar();
    return (await fs.getDocs(fs.collection(db, "turmas"))).docs.map(deDoc);
  },
  async salvarTurma(turma) {
    const { fs, db } = await carregar();
    const { id, ...dados } = turma;
    const ref = id ? fs.doc(db, "turmas", id) : fs.doc(fs.collection(db, "turmas"));
    await fs.setDoc(ref, dados);
    return ref.id;
  },
  async apagarTurma(id) {
    const { fs, db } = await carregar();
    const ms = await fs.getDocs(fs.query(fs.collection(db, "matriculas"), fs.where("turma", "==", id)));
    await Promise.all(ms.docs.map((m) => fs.deleteDoc(m.ref)));
    await fs.deleteDoc(fs.doc(db, "turmas", id));
  },
  async matriculas(turmaId) {
    const { fs, db } = await carregar();
    return (await fs.getDocs(fs.query(fs.collection(db, "matriculas"), fs.where("turma", "==", turmaId)))).docs.map(deDoc);
  },
  async matricular(turmaId, email, nome) {
    const { fs, db } = await carregar();
    await fs.setDoc(fs.doc(db, "matriculas", idMatricula(turmaId, email)), { turma: turmaId, email: limparEmail(email), nome });
  },
  async desmatricular(id) {
    const { fs, db } = await carregar();
    await fs.deleteDoc(fs.doc(db, "matriculas", id));
  },
  async leads() {
    const { fs, db } = await carregar();
    const r = await fs.getDocs(fs.query(fs.collection(db, "leads"), fs.orderBy("criadoEm", "desc"), fs.limit(500)));
    return r.docs.map((d) => {
      const x = d.data();
      return { id: d.id, ...x, criadoEm: x.criadoEm?.toDate ? x.criadoEm.toDate().toISOString() : "" };
    });
  },
};

export const dados = temFirebase ? nuvem : demo;

/* ------------------------------------------------------------------ */
/* Ajudas comuns às duas telas                                         */
/* ------------------------------------------------------------------ */
export function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
}

export function linkSeguro(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

// Transforma o link do YouTube ou do Vimeo no endereço que pode ser embutido.
// Qualquer outro link (Meet, Zoom…) devolve "" e vira um botão "Abrir a aula".
export function videoEmbutido(url) {
  const seguro = linkSeguro(url);
  if (!seguro) return "";
  const u = new URL(seguro);
  const host = u.hostname.replace(/^www\.|^m\./, "");
  let id = "";
  if (host === "youtu.be") id = u.pathname.slice(1);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (u.pathname === "/watch") id = u.searchParams.get("v") || "";
    else id = (u.pathname.match(/^\/(?:live|embed|shorts)\/([^/?]+)/) || [])[1] || "";
  }
  if (/^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const v = (u.pathname.match(/(\d{6,12})/) || [])[1];
    if (v) return `https://player.vimeo.com/video/${v}`;
  }
  return "";
}

const DURACAO_MIN = 90;
export function estadoDaAula(aula, agora = new Date()) {
  const inicio = aula.data ? new Date(aula.data) : null;
  if (!inicio || Number.isNaN(inicio.getTime())) return aula.video ? "gravada" : "sem-data";
  const fim = new Date(inicio.getTime() + (DURACAO_MIN + 15) * 60000);
  const abre = new Date(inicio.getTime() - 15 * 60000);
  if (agora < abre) return "futura";
  if (agora <= fim) return "ao-vivo";
  return aula.video ? "gravada" : "encerrada";
}

export function dataPorExtenso(iso) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "Data a confirmar";
  return new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}

export function recado(texto) {
  document.querySelector(".recado")?.remove();
  const r = el("div", "recado", texto);
  r.setAttribute("role", "status");
  document.body.appendChild(r);
  setTimeout(() => r.remove(), 3000);
}
