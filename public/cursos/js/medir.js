// Medição das campanhas: guarda de onde a pessoa veio (UTM) e só carrega o
// Pixel da Meta depois que ela aceita os cookies.
import { CONFIG } from "./config.js";

const CHAVE_ORIGEM = "izidev:origem";
const CHAVE_COOKIES = "izidev:cookies";

export function guardarOrigem() {
  const p = new URLSearchParams(location.search);
  const origem = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = p.get(k);
    if (v) origem[k] = v.slice(0, 80);
  }
  if (Object.keys(origem).length) sessionStorage.setItem(CHAVE_ORIGEM, JSON.stringify(origem));
}

export function lerOrigem() {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE_ORIGEM)) || {};
  } catch {
    return {};
  }
}

function carregarPixel() {
  if (window.fbq || !/^\d+$/.test(CONFIG.metaPixelId)) return;
  const fbq = (window.fbq = function () {
    fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
  });
  fbq.queue = [];
  fbq.loaded = true;
  fbq.version = "2.0";
  const s = document.createElement("script");
  s.async = true;
  s.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(s);
  fbq("init", CONFIG.metaPixelId);
  fbq("track", "PageView");
}

// Registra um evento (ex.: "Lead") se o Pixel estiver ativo.
export function evento(nome, dados) {
  if (window.fbq) window.fbq("track", nome, dados || {});
}

// Mostra o aviso de cookies quando há Pixel configurado e a pessoa ainda não escolheu.
export function iniciarMedicao() {
  guardarOrigem();
  if (!CONFIG.metaPixelId) return;
  const escolha = localStorage.getItem(CHAVE_COOKIES);
  if (escolha === "sim") return carregarPixel();
  if (escolha === "nao") return;
  const aviso = document.getElementById("cookies");
  if (!aviso) return;
  aviso.hidden = false;
  const decidir = (valor) => {
    localStorage.setItem(CHAVE_COOKIES, valor);
    aviso.hidden = true;
    if (valor === "sim") carregarPixel();
  };
  document.getElementById("cookies-aceitar").addEventListener("click", () => decidir("sim"));
  document.getElementById("cookies-recusar").addEventListener("click", () => decidir("nao"));
}
