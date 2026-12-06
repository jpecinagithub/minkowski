/* Intermediario (proxy) para el chatbot de Kervyn.
 *
 * Por qué existe: la API de Kervyn (https://api.kervyn.ai/v1) no envía
 * cabeceras CORS, así que ningún navegador puede llamarla directamente.
 * Este intermediario recibe la petición del navegador, la reenvía a Kervyn
 * con la clave guardada EN EL SERVIDOR (variable de entorno
 * KERVYN_API_KEY) y devuelve la respuesta con las cabeceras CORS puestas.
 * La clave nunca viaja al navegador ni aparece en el código público.
 *
 * Despliegue previsto: función serverless de Vercel (carpeta /api).
 * En Vercel: Settings → Environment Variables → KERVYN_API_KEY = <tu clave>.
 */

const ORIGENES_PERMITIDOS = [
  "https://jpecinagithub.github.io",
];

function origenPermitido(origin) {
  if (!origin) return false;
  if (ORIGENES_PERMITIDOS.includes(origin)) return true;
  if (origin.endsWith(".vercel.app")) return true;
  if (origin.startsWith("http://localhost") || origin.startsWith("http://127.0.0.1")) return true;
  return false;
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || "";
  if (origenPermitido(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido: usa POST." });
  }

  const clave = process.env.KERVYN_API_KEY;
  if (!clave) {
    return res.status(500).json({
      error: "El intermediario no tiene clave: falta la variable de entorno KERVYN_API_KEY en el servidor.",
    });
  }

  const cuerpo = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
  const mensajes = cuerpo.messages;
  if (!Array.isArray(mensajes) || mensajes.length === 0) {
    return res.status(400).json({ error: "Falta el campo messages (un array no vacío)." });
  }
  const modelo = ["Kervyn-Nano", "Kervyn-Pro", "Kervyn-Max"].includes(cuerpo.model)
    ? cuerpo.model
    : "Kervyn-Pro";

  try {
    const r = await fetch("https://api.kervyn.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${clave}`,
      },
      body: JSON.stringify({
        model: modelo,
        messages: mensajes,
        max_tokens: 700,
        temperature: 0.6,
      }),
    });
    const datos = await r.json().catch(() => ({}));
    return res.status(r.status).json(datos);
  } catch (e) {
    return res.status(502).json({ error: "El intermediario no pudo contactar con Kervyn." });
  }
};
