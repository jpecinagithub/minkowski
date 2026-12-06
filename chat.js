"use strict";
/* ============================================================
   Chatbot «Pregúntale a Kervyn» — tutor del laboratorio.
   La web NO llama a Kervyn directamente (su API no admite CORS):
   llama a un intermediario (api/kervyn.js) que guarda la clave
   en el servidor. La dirección del intermediario se puede ajustar
   en los ajustes del propio chat y queda guardada en el navegador.
   ============================================================ */

const SISTEMA = {
  role: "system",
  content:
    "Eres el tutor del laboratorio web «La geometría de Minkowski», un sitio para aprender relatividad especial despacio. " +
    "Hablas en español llano, sin jerga sin explicar, y con el método socrático: respuestas breves (unas 120 palabras como máximo), " +
    "una idea cada vez, y cuando ayude, un ejemplo con números redondos. El ejemplo canónico del laboratorio: los gemelos a 0,8 c, " +
    "con γ = 5/3, estrella a 4 años luz; la Tierra acumula 10 años y el viajero 6 (3 por tramo, porque √(5² − 4²) = 3). " +
    "Ideas clave que defiendes: un suceso es un punto; el intervalo Δs² = Δt² − Δx² es lo invariante, las coordenadas no; " +
    "en el espaciotiempo desviarse resta (el camino recto acumula más tiempo propio); la simultaneidad depende del observador; " +
    "c es el límite de la causalidad. Si te preguntan algo fuera de la relatividad y la geometría, responde con brevedad y " +
    "reconduce con amabilidad al tema. No inventes datos ni citas: si algo no lo sabes, dilo."
};

const chatEstado = {
  historial: [],           // mensajes {role, content} enviados a la API (sin el sistema)
  enviando: false,
  endpoint: "/api/kervyn"
};
try {
  const guardado = localStorage.getItem("minkowski-kervyn-endpoint");
  if (guardado) chatEstado.endpoint = guardado;
} catch (e) {}

const chatPanel = document.getElementById("chatPanel");
const chatMensajes = document.getElementById("chatMensajes");
const chatEntrada = document.getElementById("chatEntrada");
const chatEndpoint = document.getElementById("chatEndpoint");
chatEndpoint.value = chatEstado.endpoint;

function chatEscapar(s) {
  return s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function chatPintar(texto, quien) {
  const div = document.createElement("div");
  div.className = "chat-msg " + quien;
  div.innerHTML = chatEscapar(texto).replace(/\n/g, "<br>");
  chatMensajes.appendChild(div);
  chatMensajes.scrollTop = chatMensajes.scrollHeight;
  return div;
}
function chatSaludo() {
  if (chatMensajes.childElementCount === 0) {
    chatPintar("Hola. Soy el tutor de este laboratorio y respondo con Kervyn, el modelo de Logroño. Pregúntame por el intervalo, el cono de luz, la simultaneidad o los gemelos… y lo vemos despacio, con números.", "bot");
  }
}

document.getElementById("chatFab").addEventListener("click", () => {
  chatPanel.classList.toggle("abierto");
  if (chatPanel.classList.contains("abierto")) {
    chatSaludo();
    chatEntrada.focus();
  }
});
document.getElementById("chatCerrar").addEventListener("click", () => {
  chatPanel.classList.remove("abierto");
});
chatEndpoint.addEventListener("change", () => {
  chatEstado.endpoint = chatEndpoint.value.trim() || "/api/kervyn";
  try { localStorage.setItem("minkowski-kervyn-endpoint", chatEstado.endpoint); } catch (e) {}
});
document.querySelectorAll(".chat-chip").forEach(chip => {
  chip.addEventListener("click", () => {
    chatEntrada.value = chip.textContent.trim();
    document.getElementById("chatForm").requestSubmit();
  });
});

document.getElementById("chatForm").addEventListener("submit", async e => {
  e.preventDefault();
  const texto = chatEntrada.value.trim();
  if (!texto || chatEstado.enviando) return;
  chatEstado.enviando = true;
  chatEntrada.value = "";
  chatPintar(texto, "user");
  chatEstado.historial.push({ role: "user", content: texto });
  const esperando = chatPintar("Kervyn está pensando…", "bot pensando");

  try {
    const r = await fetch(chatEstado.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "Kervyn-Pro",
        messages: [SISTEMA, ...chatEstado.historial.slice(-10)]
      })
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) {
      throw new Error(datos.error || `El intermediario respondió ${r.status}`);
    }
    const respuesta = datos.choices && datos.choices[0] && datos.choices[0].message
      ? datos.choices[0].message.content
      : null;
    if (!respuesta) throw new Error("Kervyn no devolvió texto.");
    esperando.remove();
    chatPintar(respuesta, "bot");
    chatEstado.historial.push({ role: "assistant", content: respuesta });
  } catch (err) {
    esperando.remove();
    chatEstado.historial.pop(); // el turno fallido no entra en la conversación
    chatPintar(
      "No he podido contactar con Kervyn. Este chat necesita el intermediario en marcha " +
      "(la API de Kervyn no admite llamadas directas desde el navegador). " +
      "Detalle: " + err.message +
      " Si el laboratorio está desplegado también en Vercel, abre los ajustes (⚙) y pon la dirección del intermediario, por ejemplo https://minkowski.vercel.app/api/kervyn.",
      "bot error"
    );
  } finally {
    chatEstado.enviando = false;
    chatEntrada.focus();
  }
});
