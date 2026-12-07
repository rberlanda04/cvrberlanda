// Painel /admin: entrada com Google e acesso ao Firestore.
// Só a conta de ALLOWED_EMAIL entra (e as firestore.rules repetem essa
// checagem no servidor). A interface fica em admin-ui.js, que recebe daqui
// um objeto "api" com as operações de dados.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { renderDashboard } from "./admin-dashboard.js";
import { iniciarPainel } from "./admin-ui.js";

const firebaseConfig = {
  apiKey: "AIzaSyCKzvn8KwLZz0oo0o_FP0NmMndIjuTjS8g",
  authDomain: "rberlanda-f53b5.firebaseapp.com",
  projectId: "rberlanda-f53b5",
  storageBucket: "rberlanda-f53b5.firebasestorage.app",
  messagingSenderId: "305440619750",
  appId: "1:305440619750:web:47d0b4c542b998ab1f0f27",
};
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

const ALLOWED_EMAIL = "r.berlanda04@gmail.com";

const api = {
  // Lê uma coleção inteira: [{ id, ...campos }]. Lança erro se as regras negarem.
  async listar(colecao) {
    const snapshot = await getDocs(collection(db, colecao));
    return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
  },
  criar: (colecao, dados) => addDoc(collection(db, colecao), { ...dados, createdAt: serverTimestamp() }),
  atualizar: (colecao, id, dados) => updateDoc(doc(db, colecao, id), dados),
  excluir: (colecao, id) => deleteDoc(doc(db, colecao, id)),
  renderNumeros: () => renderDashboard(db),
  sair: () => signOut(auth),
};

const telaEntrada = document.getElementById("admin-login-wrap");
const painel = document.getElementById("admin-dashboard");
const erroEntrada = document.getElementById("admin-login-error");
const botaoGoogle = document.getElementById("admin-google-btn");
let painelIniciado = false;

onAuthStateChanged(auth, (user) => {
  if (user && user.email === ALLOWED_EMAIL) {
    telaEntrada.hidden = true;
    painel.hidden = false;
    if (!painelIniciado) {
      painelIniciado = true;
      iniciarPainel({ api, nome: (user.displayName || "").split(" ")[0] });
    }
  } else if (user) {
    erroEntrada.textContent = "Essa conta Google não tem acesso ao painel.";
    signOut(auth);
  } else {
    telaEntrada.hidden = false;
    painel.hidden = true;
  }
});

botaoGoogle.addEventListener("click", async () => {
  erroEntrada.textContent = "";
  botaoGoogle.disabled = true;
  botaoGoogle.textContent = "Entrando…";
  try {
    await signInWithPopup(auth, new GoogleAuthProvider());
  } catch (err) {
    const fechou = err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request";
    erroEntrada.textContent = fechou
      ? "A janela do Google foi fechada antes de concluir. Tente de novo."
      : `Não foi possível entrar com o Google. (${err.code || err.message})`;
  } finally {
    botaoGoogle.disabled = false;
    botaoGoogle.textContent = "Entrar com Google";
  }
});
