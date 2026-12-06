"use strict";
/* ============================================================
   La geometría de Minkowski — laboratorio interactivo
   Unidades: c = 1 (t en años, x en años luz).
   Intervalo: Δs² = Δt² − Δx². Lorentz: t' = γ(t − βx), x' = γ(x − βt).
   ============================================================ */

const lienzo = document.getElementById("lienzo");
const ctx = lienzo.getContext("2d");

/* ---------- Vista: qué trozo de espaciotiempo se ve ---------- */
const VISTA = { xMin: -9, xMax: 9, tMin: -1.6, tMax: 12.4 };
const MARGEN = { izq: 46, der: 16, arr: 14, aba: 34 };

function anchoUtil() { return lienzo.width - MARGEN.izq - MARGEN.der; }
function altoUtil() { return lienzo.height - MARGEN.arr - MARGEN.aba; }
function px(x) { return MARGEN.izq + (x - VISTA.xMin) / (VISTA.xMax - VISTA.xMin) * anchoUtil(); }
function py(t) { return lienzo.height - MARGEN.aba - (t - VISTA.tMin) / (VISTA.tMax - VISTA.tMin) * altoUtil(); }
function datoX(pix) { return VISTA.xMin + (pix - MARGEN.izq) / anchoUtil() * (VISTA.xMax - VISTA.xMin); }
function datoT(piy) { return VISTA.tMin + (lienzo.height - MARGEN.aba - piy) / altoUtil() * (VISTA.tMax - VISTA.tMin); }

/* ---------- Estado ---------- */
const COLORES = ["#2563eb", "#dc2626", "#16a34a", "#7c3aed", "#ca8a04", "#0891b2", "#db2777", "#4d7c0f"];
let estado = {
  beta: 0,
  sucesos: [],          // {nombre, t, x}
  sel: [0, 1],          // índices de la pareja analizada
  caminos: [],          // {nombre, color, puntos:[[t,x],...]}
  capaEjes: true, capaCono: true, capaSimult: true, capaHiper: true, capaAcot: true,
  offCotaX: null, offCotaT: null, offCotaXp: null, offCotaTp: null,
  modoAnadir: false
};
let siguienteLetra = 0;
const LETRAS = "ABCDEFGH";

/* ---------- Tema día / noche ---------- */
const PALETAS = {
  dia:   { fondo: "#fffef9", rejilla: "#eee7d2", eje: "#9aa7ba", conoGuia: "#f0d98c",
           conoFill: "rgba(202,138,4,.10)", cono: "#ca8a04", texto: "#1a2332",
           suave: "#5b6b82", anillo: "#1a2332", tick: "#ffffff", simultS: "#2563eb",
           ejeS: "#20304a", ejeP: "#ea580c" },
  noche: { fondo: "#12161f", rejilla: "#232b3a", eje: "#5b6b82", conoGuia: "#8a6d2f",
           conoFill: "rgba(224,169,46,.14)", cono: "#e0a92e", texto: "#e8ecf3",
           suave: "#9aa7ba", anillo: "#e8ecf3", tick: "#12161f", simultS: "#6ea8ff",
           ejeS: "#d7e0ee", ejeP: "#ffa04d" }
};
let tema = "dia";
try { if (localStorage.getItem("minkowski-tema") === "noche") tema = "noche"; } catch (e) {}
let PAL = PALETAS[tema];

function gamma() { const b = estado.beta; return 1 / Math.sqrt(1 - b * b); }
function lorentz(t, x) {
  const g = gamma(), b = estado.beta;
  return { t: g * (t - b * x), x: g * (x - b * t) };
}
function intervalo(a, b) {
  const dt = b.t - a.t, dx = b.x - a.x;
  return { dt, dx, s2: dt * dt - dx * dx };
}
function fmt(n, dec = 2) {
  return n.toFixed(dec).replace(".", ",");
}
function claseDe(s2) {
  if (Math.abs(s2) < 0.05) return { txt: "tipo luz", clase: "luz" };
  return s2 > 0 ? { txt: "tipo tiempo", clase: "tiempo" } : { txt: "tipo espacio", clase: "espacio" };
}

/* ---------- Escenas ---------- */
function ponerEscena(nombre) {
  estado.caminos = [];
  estado.offCotaX = estado.offCotaT = estado.offCotaXp = estado.offCotaTp = null;
  if (nombre === "libre") {
    estado.sucesos = [
      { nombre: "A", t: 0, x: 0 },
      { nombre: "B", t: 5, x: 4 }
    ];
    estado.beta = 0;
  } else if (nombre === "cono") {
    estado.sucesos = [
      { nombre: "A", t: 0, x: 0 },
      { nombre: "B", t: 4, x: 1 },
      { nombre: "C", t: 4, x: 4 },
      { nombre: "D", t: 2, x: 5 }
    ];
    estado.beta = 0;
  } else if (nombre === "simultaneidad") {
    estado.sucesos = [
      { nombre: "A", t: 0, x: 0 },
      { nombre: "P", t: 4, x: -3 },
      { nombre: "Q", t: 4, x: 3 }
    ];
    estado.beta = 0;
  } else if (nombre === "gemelos") {
    estado.sucesos = [
      { nombre: "A", t: 0, x: 0 },
      { nombre: "B", t: 5, x: 4 },
      { nombre: "D", t: 10, x: 0 }
    ];
    estado.beta = 0;
    estado.caminos = [
      { nombre: "Tierra (recto)", color: "#16a34a", puntos: [[0, 0], [10, 0]] },
      { nombre: "Viajero (quebrado)", color: "#dc2626", puntos: [[0, 0], [5, 4], [10, 0]] }
    ];
  }
  estado.sel = [0, Math.min(1, estado.sucesos.length - 1)];
  siguienteLetra = estado.sucesos.length;
  sincronizarControles();
  dibujar();
}

/* ---------- Dibujo ---------- */
function linea(x1, t1, x2, t2) {
  ctx.beginPath(); ctx.moveTo(px(x1), py(t1)); ctx.lineTo(px(x2), py(t2)); ctx.stroke();
}
function recortar() {
  ctx.beginPath();
  ctx.rect(MARGEN.izq, MARGEN.arr, anchoUtil(), altoUtil());
  ctx.clip();
}
/* Punta de flecha en el extremo (x, t) de un eje, apuntando en la dirección (dx, dt) */
function puntaFlecha(x, t, dx, dt, color) {
  const sx = anchoUtil() / (VISTA.xMax - VISTA.xMin);
  const sy = altoUtil() / (VISTA.tMax - VISTA.tMin);
  let vx = dx * sx, vy = -dt * sy;
  const m = Math.hypot(vx, vy); vx /= m; vy /= m;
  const L = 16, W = 7, cx = px(x), cy = py(t);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - vx * L - vy * W, cy - vy * L + vx * W);
  ctx.lineTo(cx - vx * L + vy * W, cy - vy * L - vx * W);
  ctx.closePath(); ctx.fill();
}

function dibujar() {
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  ctx.fillStyle = PAL.fondo;
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.save();
  recortar();

  /* Rejilla de S */
  ctx.lineWidth = 1;
  for (let x = Math.ceil(VISTA.xMin); x <= VISTA.xMax; x++) {
    ctx.strokeStyle = x === 0 ? PAL.eje : PAL.rejilla;
    linea(x, VISTA.tMin, x, VISTA.tMax);
  }
  for (let t = Math.ceil(VISTA.tMin); t <= VISTA.tMax; t++) {
    ctx.strokeStyle = t === 0 ? PAL.eje : PAL.rejilla;
    linea(VISTA.xMin, t, VISTA.xMax, t);
  }

  /* Cono de luz desde el origen (guía permanente, muy tenue) */
  ctx.strokeStyle = PAL.conoGuia; ctx.lineWidth = 1.5;
  linea(0, 0, VISTA.tMax, VISTA.tMax);
  linea(0, 0, -VISTA.tMax, VISTA.tMax);

  /* Rejilla y ejes de S′ */
  if (estado.capaEjes && estado.beta !== 0) {
    const g = gamma(), b = estado.beta;
    ctx.strokeStyle = "rgba(234,88,12,.28)"; ctx.lineWidth = 1;
    for (let k = -12; k <= 14; k++) {
      // t' = k  →  t = βx + k/γ
      linea(VISTA.xMin, b * VISTA.xMin + k / g, VISTA.xMax, b * VISTA.xMax + k / g);
      // x' = k  →  x = βt + k/γ
      linea(b * VISTA.tMin + k / g, VISTA.tMin, b * VISTA.tMax + k / g, VISTA.tMax);
    }
  }

  const A = estado.sucesos[estado.sel[0]];
  const B = estado.sucesos[estado.sel[1]];

  /* Cono de luz del suceso A seleccionado */
  if (estado.capaCono && A) {
    ctx.fillStyle = PAL.conoFill;
    ctx.beginPath();
    ctx.moveTo(px(A.x), py(A.t));
    ctx.lineTo(px(A.x + (VISTA.tMax - A.t)), py(VISTA.tMax));
    ctx.lineTo(px(A.x - (VISTA.tMax - A.t)), py(VISTA.tMax));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = PAL.cono; ctx.lineWidth = 1.6;
    linea(A.x, A.t, A.x + (VISTA.tMax - A.t), VISTA.tMax);
    linea(A.x, A.t, A.x - (VISTA.tMax - A.t), VISTA.tMax);
    linea(A.x, A.t, A.x - (A.t - VISTA.tMin), VISTA.tMin);
    linea(A.x, A.t, A.x + (A.t - VISTA.tMin), VISTA.tMin);
  }

  /* Hipérbola del intervalo constante (de A a B) */
  if (estado.capaHiper && A && B && A !== B) {
    const { s2 } = intervalo(A, B);
    ctx.strokeStyle = "rgba(124,58,237,.55)"; ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    if (s2 > 0.02) {
      for (const signo of [1, -1]) {
        ctx.beginPath();
        let primero = true;
        for (let x = VISTA.xMin; x <= VISTA.xMax; x += 0.08) {
          const t = A.t + signo * Math.sqrt(s2 + (x - A.x) * (x - A.x));
          if (t < VISTA.tMin || t > VISTA.tMax) { primero = true; continue; }
          if (primero) { ctx.moveTo(px(x), py(t)); primero = false; }
          else ctx.lineTo(px(x), py(t));
        }
        ctx.stroke();
      }
    } else if (s2 < -0.02) {
      for (const signo of [1, -1]) {
        ctx.beginPath();
        let primero = true;
        for (let t = VISTA.tMin; t <= VISTA.tMax; t += 0.08) {
          const x = A.x + signo * Math.sqrt(-s2 + (t - A.t) * (t - A.t));
          if (x < VISTA.xMin || x > VISTA.xMax) { primero = true; continue; }
          if (primero) { ctx.moveTo(px(x), py(t)); primero = false; }
          else ctx.lineTo(px(x), py(t));
        }
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  /* Líneas de simultaneidad por el suceso B */
  if (estado.capaSimult && B) {
    ctx.strokeStyle = "rgba(37,99,235,.6)"; ctx.lineWidth = 1.4; ctx.setLineDash([3, 4]);
    linea(VISTA.xMin, B.t, VISTA.xMax, B.t);
    ctx.strokeStyle = "rgba(234,88,12,.75)";
    const b = estado.beta;
    linea(VISTA.xMin, B.t + b * (VISTA.xMin - B.x), VISTA.xMax, B.t + b * (VISTA.xMax - B.x));
    ctx.setLineDash([]);
    ctx.fillStyle = PAL.simultS; ctx.font = "12px sans-serif";
    ctx.fillText("«ahora» de S en B", px(VISTA.xMin) + 4, py(B.t) - 4);
    if (estado.beta !== 0) {
      ctx.fillStyle = "#ea580c";
      ctx.fillText("«ahora» de S′ en B", px(VISTA.xMin) + 4, py(B.t + b * (VISTA.xMin - B.x)) - 4);
    }
  }

  /* Acotación de la pareja: proyecciones en los ejes y lectura del intervalo */
  if (estado.capaAcot && A && B && A !== B) {
    const { dt, dx, s2 } = intervalo(A, B);
    ctx.strokeStyle = "#8a94a6"; ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]);
    linea(B.x, B.t, B.x, A.t);
    linea(B.x, B.t, A.x, B.t);
    ctx.setLineDash([]);
    ctx.fillStyle = PAL.texto; ctx.font = "bold 12.5px sans-serif";
    if (Math.abs(dx) > 0.05) {
      const offX = estado.offCotaX !== null ? estado.offCotaX : (dt >= 0 ? -0.85 : 0.85);
      const tCota = A.t + offX;
      ctx.strokeStyle = PAL.ejeS; ctx.lineWidth = 1.6;
      linea(A.x, tCota, B.x, tCota);
      puntaFlecha(B.x, tCota, Math.sign(dx), 0, PAL.ejeS);
      puntaFlecha(A.x, tCota, -Math.sign(dx), 0, PAL.ejeS);
      ctx.textAlign = "center";
      ctx.fillText(`Δx = ${fmt(dx)}`, px((A.x + B.x) / 2), py(tCota) + (offX < 0 ? 17 : -8));
      ctx.textAlign = "left";
    }
    if (Math.abs(dt) > 0.05) {
      const offT = estado.offCotaT !== null ? estado.offCotaT : (dx >= 0 ? -0.85 : 0.85);
      const xCota = A.x + offT;
      ctx.strokeStyle = PAL.ejeS; ctx.lineWidth = 1.6;
      linea(xCota, A.t, xCota, B.t);
      puntaFlecha(xCota, B.t, 0, Math.sign(dt), PAL.ejeS);
      puntaFlecha(xCota, A.t, 0, -Math.sign(dt), PAL.ejeS);
      ctx.save();
      ctx.translate(px(xCota) + (offT < 0 ? -7 : 19), py((A.t + B.t) / 2));
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillText(`Δt = ${fmt(dt)}`, 0, 0);
      ctx.restore();
      ctx.textAlign = "left";
    }
    if (s2 > 0.001) {
      const tInt = A.t + Math.sqrt(s2) * (dt >= 0 ? 1 : -1);
      ctx.fillStyle = "#16a34a";
      ctx.beginPath(); ctx.arc(px(A.x), py(tInt), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAL.anillo; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px(A.x), py(tInt), 5.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#16a34a"; ctx.font = "bold 12.5px sans-serif";
      if (Math.abs(dx) < 2.4 && dx !== 0) {
        // B está cerca del eje: el rótulo va al lado contrario para no pisar el de B
        ctx.textAlign = dx > 0 ? "right" : "left";
        ctx.fillText(`√Δs² = ${fmt(Math.sqrt(s2))}`, px(A.x) + (dx > 0 ? -9 : 9), py(tInt) + 4);
        ctx.textAlign = "left";
      } else {
        ctx.fillText(`√Δs² = ${fmt(Math.sqrt(s2))}`, px(A.x) + 9, py(tInt) + 4);
      }
    }
  }

  /* La misma acotación sobre los ejes de S′ (naranja), si S′ se mueve */
  if (estado.capaAcot && A && B && A !== B && Math.abs(estado.beta) > 0.001) {
    const g = gamma(), beta = estado.beta;
    const { dt, dx, s2 } = intervalo(A, B);
    const dtp = g * (dt - beta * dx), dxp = g * (dx - beta * dt);
    const col = PAL.ejeP;
    const aS = (tp, xp) => ({ t: A.t + g * (tp + beta * xp), x: A.x + g * (xp + beta * tp) });
    const Pt = aS(dtp, 0), Px = aS(0, dxp);
    ctx.strokeStyle = "#8a94a6"; ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]);
    linea(B.x, B.t, Pt.x, Pt.t);
    linea(B.x, B.t, Px.x, Px.t);
    ctx.setLineDash([]);
    ctx.fillStyle = col; ctx.font = "bold 12.5px sans-serif";
    if (Math.abs(dxp) > 0.05) {
      const offT = estado.offCotaXp !== null ? estado.offCotaXp : (dtp >= 0 ? -0.85 : 0.85);
      const c0 = aS(offT, 0), c1 = aS(offT, dxp);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      linea(c0.x, c0.t, c1.x, c1.t);
      puntaFlecha(c1.x, c1.t, Math.sign(dxp), Math.sign(dxp) * beta, col);
      puntaFlecha(c0.x, c0.t, -Math.sign(dxp), -Math.sign(dxp) * beta, col);
      const mid = aS(offT + Math.sign(offT || -1) * 0.5, dxp / 2);
      ctx.textAlign = "center";
      ctx.fillText(`Δx′ = ${fmt(dxp)}`, px(mid.x), py(mid.t));
      ctx.textAlign = "left";
    }
    if (Math.abs(dtp) > 0.05) {
      const offX = estado.offCotaTp !== null ? estado.offCotaTp : (dxp >= 0 ? -0.85 : 0.85);
      const d0 = aS(0, offX), d1 = aS(dtp, offX);
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      linea(d0.x, d0.t, d1.x, d1.t);
      puntaFlecha(d1.x, d1.t, Math.sign(dtp) * beta, Math.sign(dtp), col);
      puntaFlecha(d0.x, d0.t, -Math.sign(dtp) * beta, -Math.sign(dtp), col);
      const mid = aS(dtp / 2, offX + Math.sign(offX || -1) * 1.0);
      ctx.textAlign = "center";
      ctx.fillText(`Δt′ = ${fmt(dtp)}`, px(mid.x), py(mid.t));
      ctx.textAlign = "left";
    }
    if (s2 > 0.001) {
      const Pi = aS(Math.sqrt(s2) * (dtp >= 0 ? 1 : -1), 0);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(px(Pi.x), py(Pi.t), 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PAL.anillo; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(px(Pi.x), py(Pi.t), 5.5, 0, Math.PI * 2); ctx.stroke();
      const s = Math.sign(beta);
      ctx.fillStyle = col; ctx.font = "bold 12.5px sans-serif";
      if (Math.abs(dxp) < 0.3) {
        // El punto naranja cae sobre el propio B: el rótulo va abajo a la izquierda, lejos de sus coordenadas
        ctx.textAlign = "right";
        ctx.fillText(`√Δs² = ${fmt(Math.sqrt(s2))}`, px(Pi.x) - 8, py(Pi.t) + 22);
        ctx.textAlign = "left";
      } else {
        ctx.fillText(`√Δs² = ${fmt(Math.sqrt(s2))}`, px(Pi.x) + s * 10, py(Pi.t) + Math.abs(beta) * 10 + 6);
      }
    }
  }

  /* Ejes principales, gruesos y con flecha: primero S′ (naranja), luego S */
  if (estado.capaEjes && estado.beta !== 0) {
    const b = estado.beta;
    ctx.strokeStyle = PAL.ejeP; ctx.lineWidth = 3.5; ctx.setLineDash([]);
    linea(b * VISTA.tMin, VISTA.tMin, b * VISTA.tMax, VISTA.tMax);   // eje t′
    linea(VISTA.xMin, b * VISTA.xMin, VISTA.xMax, b * VISTA.xMax);   // eje x′
    // Extremo visible del eje t′: donde el rayo (β, 1) sale de la vista
    let sT = VISTA.tMax;
    if (b > 0) sT = Math.min(sT, VISTA.xMax / b);
    if (b < 0) sT = Math.min(sT, VISTA.xMin / b);
    sT *= 0.95;
    puntaFlecha(b * sT, sT, b, 1, PAL.ejeP);
    // Extremo visible del eje x′: donde el rayo (1, β) sale de la vista
    let sX = VISTA.xMax;
    if (b > 0) sX = Math.min(sX, VISTA.tMax / b);
    if (b < 0) sX = Math.min(sX, VISTA.tMin / b);
    sX *= 0.96;
    puntaFlecha(sX, b * sX, 1, b, PAL.ejeP);
    ctx.fillStyle = PAL.ejeP; ctx.font = "bold 17px sans-serif";
    const dxT = px(b * sT) + 34 > lienzo.width - MARGEN.der ? -40 : 8;
    ctx.fillText("t′", px(b * sT) + dxT, py(sT) + 22);
    const dyX = py(b * sX) - 26 < MARGEN.arr ? 24 : -10;
    ctx.fillText("x′", px(sX) - 22, py(b * sX) + dyX);
  }
  ctx.strokeStyle = PAL.ejeS; ctx.lineWidth = 3; ctx.setLineDash([]);
  linea(0, VISTA.tMin, 0, VISTA.tMax);
  linea(VISTA.xMin, 0, VISTA.xMax, 0);
  puntaFlecha(0, VISTA.tMax, 0, 1, PAL.ejeS);
  puntaFlecha(VISTA.xMax, 0, 1, 0, PAL.ejeS);
  ctx.fillStyle = PAL.ejeS; ctx.font = "bold 16px sans-serif";
  ctx.fillText("t", px(0) + 9, py(VISTA.tMax) + 18);
  ctx.fillText("x", px(VISTA.xMax) - 20, py(0) - 10);

  /* Caminos (líneas de mundo con marcas de tiempo propio) */
  for (const cam of estado.caminos) {
    ctx.strokeStyle = cam.color; ctx.lineWidth = 2.6;
    ctx.beginPath();
    cam.puntos.forEach(([t, x], i) => {
      if (i === 0) ctx.moveTo(px(x), py(t)); else ctx.lineTo(px(x), py(t));
    });
    ctx.stroke();
    // Marcas: un punto cada 1 año de tiempo propio
    for (let i = 0; i < cam.puntos.length - 1; i++) {
      const [t1, x1] = cam.puntos[i], [t2, x2] = cam.puntos[i + 1];
      const propio = Math.sqrt(Math.max(0, (t2 - t1) ** 2 - (x2 - x1) ** 2));
      const enteros = Math.floor(propio);
      for (let k = 1; k <= enteros; k++) {
        const f = k / propio;
        const t = t1 + (t2 - t1) * f, x = x1 + (x2 - x1) * f;
        ctx.fillStyle = PAL.tick;
        ctx.beginPath(); ctx.arc(px(x), py(t), 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = cam.color; ctx.lineWidth = 2; ctx.stroke();
      }
    }
  }

  /* Sucesos */
  estado.sucesos.forEach((s, i) => {
    const esSel = estado.sel.includes(i);
    ctx.fillStyle = COLORES[i % COLORES.length];
    ctx.beginPath(); ctx.arc(px(s.x), py(s.t), esSel ? 8 : 6.5, 0, Math.PI * 2); ctx.fill();
    if (esSel) {
      ctx.strokeStyle = PAL.anillo; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(s.x), py(s.t), 11.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = PAL.texto; ctx.font = "bold 14px sans-serif";
    ctx.fillText(s.nombre, px(s.x) + 10, py(s.t) - 8);
    ctx.font = "11.5px sans-serif"; ctx.fillStyle = PAL.suave;
    ctx.fillText(`(${fmt(s.t, 1)} , ${fmt(s.x, 1)})`, px(s.x) + 10, py(s.t) + 8);
  });

  ctx.restore();

  /* Etiquetas de ejes */
  ctx.fillStyle = PAL.texto; ctx.font = "bold 14px sans-serif";
  ctx.fillText("t (años)", 8, MARGEN.arr + 4);
  ctx.fillText("x (años luz)", lienzo.width - 108, lienzo.height - 8);
  ctx.font = "11px sans-serif"; ctx.fillStyle = PAL.suave;
  for (let x = -8; x <= 8; x += 2) ctx.fillText(String(x), px(x) - 3, lienzo.height - 18);
  for (let t = 0; t <= 12; t += 2) ctx.fillText(String(t), 22, py(t) + 4);

  actualizarLectura();
}

/* ---------- Lectura ---------- */
function tiempoPropioCamino(cam) {
  let total = 0;
  for (let i = 0; i < cam.puntos.length - 1; i++) {
    const [t1, x1] = cam.puntos[i], [t2, x2] = cam.puntos[i + 1];
    total += Math.sqrt(Math.max(0, (t2 - t1) ** 2 - (x2 - x1) ** 2));
  }
  return total;
}

function actualizarLectura() {
  const caja = document.getElementById("lecturaCuerpo");
  const A = estado.sucesos[estado.sel[0]];
  const B = estado.sucesos[estado.sel[1]];
  if (!A || !B || A === B) {
    caja.innerHTML = "<p>Selecciona dos sucesos distintos para analizar su intervalo.</p>";
    return;
  }
  const { dt, dx, s2 } = intervalo(A, B);
  const Ap = lorentz(A.t, A.x), Bp = lorentz(B.t, B.x);
  const dtp = Bp.t - Ap.t, dxp = Bp.x - Ap.x;
  const s2p = dtp * dtp - dxp * dxp;
  const c = claseDe(s2);
  let extra = "";
  if (c.clase === "tiempo") {
    extra = `<p class="veredicto info"><strong>La clase causal, en detalle — tipo tiempo</strong> (Δs² = ${fmt(s2)} &gt; 0). ${B.nombre} cae <strong>dentro</strong> del cono de luz de ${A.nombre}. Un reloj puede viajar de ${A.nombre} a ${B.nombre} por el camino recto y marcará <strong>${fmt(Math.sqrt(s2))} años</strong> (el tiempo propio); ningún otro camino puede marcar más: desviarse resta. Su orden es el mismo para todo observador — nadie puede hacerlos simultáneos —, pero sí hay un observador, el que se mueve a β = Δx/Δt = ${fmt(dx / dt)}, para el que los dos sucesos ocurren en el mismo sitio.</p>`;
  } else if (c.clase === "espacio") {
    extra = `<p class="veredicto info"><strong>La clase causal, en detalle — tipo espacio</strong> (Δs² = ${fmt(s2)} &lt; 0). ${B.nombre} cae <strong>fuera</strong> del cono de luz de ${A.nombre}: ningún reloj ni ninguna señal puede ir del uno al otro, así que ninguno puede ser causa del otro. Aquí la raíz del intervalo no es un tiempo, es una distancia: la distancia propia, <strong>${fmt(Math.sqrt(-s2))} años luz</strong>. Su orden depende del observador — hay uno, el que se mueve a β = Δt/Δx = ${fmt(dt / dx)}, para el que los dos ocurren a la vez — y ningún observador los verá en el mismo sitio.</p>`;
  } else {
    extra = `<p class="veredicto info"><strong>La clase causal, en detalle — tipo luz</strong> (Δs² = 0). ${B.nombre} cae <strong>justo sobre</strong> el cono de luz de ${A.nombre}: solo un rayo de luz puede unirlos, y el tiempo propio de ese viaje es cero. Están sobre la frontera misma: ni el orden ni nada de esta pareja se puede negociar.</p>`;
  }
  let caminos = "";
  if (estado.caminos.length) {
    caminos = "<h3 style='margin-top:14px'>Tiempo propio de cada camino</h3>" +
      estado.caminos.map(cam =>
        `<p style="margin:3px 0"><span style="color:${cam.color}">●</span> ${cam.nombre}: <strong>${fmt(tiempoPropioCamino(cam))} años</strong> (cuenta las marcas blancas de su línea)</p>`
      ).join("");
  }
  caja.innerHTML = `
    <table>
      <tr><th>Pareja</th><td>${A.nombre} → ${B.nombre}</td></tr>
      <tr><th>En S: Δt , Δx</th><td>${fmt(dt)} años , ${fmt(dx)} años luz</td></tr>
      <tr><th>En S′: Δt′ , Δx′</th><td>${fmt(dtp)} años , ${fmt(dxp)} años luz</td></tr>
      <tr><th>Δs² en S</th><td>Δt² − Δx² = ${fmt(Math.abs(dt))}² − ${fmt(Math.abs(dx))}² = ${fmt(dt * dt)} − ${fmt(dx * dx)} = <strong>${fmt(s2)}</strong></td></tr>
      <tr><th>Δs² en S′</th><td>Δt′² − Δx′² = ${fmt(Math.abs(dtp))}² − ${fmt(Math.abs(dxp))}² = ${fmt(dtp * dtp)} − ${fmt(dxp * dxp)} = <strong>${fmt(s2p)}</strong></td></tr>
      <tr><th>Clase causal</th><td><span class="clase ${c.clase}">${c.txt}</span> <span class="detalle">${c.clase === "tiempo" ? "un reloj puede viajar de A a B; su orden es el mismo para todos" : c.clase === "espacio" ? "ningún reloj ni señal los une; su orden depende del observador" : "solo un rayo de luz los une"}</span></td></tr>
    </table>
    <p class="veredicto ${Math.abs(s2 - s2p) < 0.02 ? "ok" : "info"}">Las coordenadas cambian con el observador. El intervalo, no: eso es la invarianza.</p>
    ${extra}${caminos}`;
}

/* ---------- Interacción con el lienzo ---------- */
let arrastrando = -1;
function posicionEvento(e) {
  const r = lienzo.getBoundingClientRect();
  const sx = lienzo.width / r.width, sy = lienzo.height / r.height;
  return { pxX: (e.clientX - r.left) * sx, pxY: (e.clientY - r.top) * sy };
}
/* Las cotas de la acotación se pueden arrastrar: la proyección no cambia,
   solo se aleja o se acerca la línea de cota para que no choque con otros elementos */
let cotaArrastrada = null;
function segmentosCotas() {
  const segs = [];
  const A = estado.sucesos[estado.sel[0]], B = estado.sucesos[estado.sel[1]];
  if (!estado.capaAcot || !A || !B || A === B) return segs;
  const { dt, dx } = intervalo(A, B);
  if (Math.abs(dx) > 0.05) {
    const off = estado.offCotaX !== null ? estado.offCotaX : (dt >= 0 ? -0.85 : 0.85);
    segs.push({ tipo: "cotaX", x1: A.x, t1: A.t + off, x2: B.x, t2: A.t + off });
    const lt = A.t + off + (off < 0 ? -0.5 : 0.35);
    segs.push({ tipo: "cotaX", x1: (A.x + B.x) / 2, t1: lt, x2: (A.x + B.x) / 2, t2: lt });
  }
  if (Math.abs(dt) > 0.05) {
    const off = estado.offCotaT !== null ? estado.offCotaT : (dx >= 0 ? -0.85 : 0.85);
    segs.push({ tipo: "cotaT", x1: A.x + off, t1: A.t, x2: A.x + off, t2: B.t });
    const lx = A.x + off + (off < 0 ? -0.55 : 0.55);
    segs.push({ tipo: "cotaT", x1: lx, t1: (A.t + B.t) / 2, x2: lx, t2: (A.t + B.t) / 2 });
  }
  if (Math.abs(estado.beta) > 0.001) {
    const g = gamma(), beta = estado.beta;
    const dtp = g * (dt - beta * dx), dxp = g * (dx - beta * dt);
    const aS = (tp, xp) => ({ t: A.t + g * (tp + beta * xp), x: A.x + g * (xp + beta * tp) });
    if (Math.abs(dxp) > 0.05) {
      const off = estado.offCotaXp !== null ? estado.offCotaXp : (dtp >= 0 ? -0.85 : 0.85);
      const c0 = aS(off, 0), c1 = aS(off, dxp);
      segs.push({ tipo: "cotaXp", x1: c0.x, t1: c0.t, x2: c1.x, t2: c1.t });
      const lp = aS(off + Math.sign(off || -1) * 0.5, dxp / 2);
      segs.push({ tipo: "cotaXp", x1: lp.x, t1: lp.t, x2: lp.x, t2: lp.t });
    }
    if (Math.abs(dtp) > 0.05) {
      const off = estado.offCotaTp !== null ? estado.offCotaTp : (dxp >= 0 ? -0.85 : 0.85);
      const d0 = aS(0, off), d1 = aS(dtp, off);
      segs.push({ tipo: "cotaTp", x1: d0.x, t1: d0.t, x2: d1.x, t2: d1.t });
      const lp = aS(dtp / 2, off + Math.sign(off || -1) * 1.0);
      segs.push({ tipo: "cotaTp", x1: lp.x, t1: lp.t, x2: lp.x, t2: lp.t });
    }
  }
  return segs;
}
function distSeg(pxX, pxY, s) {
  const ax = px(s.x1), ay = py(s.t1), bx = px(s.x2), by = py(s.t2);
  const vx = bx - ax, vy = by - ay;
  const w = Math.max(0, Math.min(1, ((pxX - ax) * vx + (pxY - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(pxX - (ax + w * vx), pxY - (ay + w * vy));
}
function limitarCota(v, lo, hi) {
  v = Math.max(lo, Math.min(hi, v));
  if (Math.abs(v) < 0.3) v = 0.3 * (v < 0 ? -1 : 1);
  return Math.round(v * 20) / 20;
}
lienzo.addEventListener("pointerdown", e => {
  const { pxX, pxY } = posicionEvento(e);
  if (estado.modoAnadir) {
    const t = Math.round(datoT(pxY) * 10) / 10, x = Math.round(datoX(pxX) * 10) / 10;
    estado.sucesos.push({ nombre: LETRAS[siguienteLetra % LETRAS.length], t, x });
    siguienteLetra++;
    estado.sel = [estado.sucesos.length - 2, estado.sucesos.length - 1];
    estado.modoAnadir = false;
    lienzo.classList.remove("anadiendo");
    document.getElementById("btnAnadir").classList.remove("activo");
    dibujar();
    return;
  }
  const segCerca = segmentosCotas().find(s => distSeg(pxX, pxY, s) < 16);
  if (segCerca) {
    cotaArrastrada = segCerca.tipo;
    lienzo.setPointerCapture(e.pointerId);
    return;
  }
  let mejor = -1, mejorD = 22;
  estado.sucesos.forEach((s, i) => {
    const d = Math.hypot(px(s.x) - pxX, py(s.t) - pxY);
    if (d < mejorD) { mejorD = d; mejor = i; }
  });
  if (mejor >= 0) {
    arrastrando = mejor;
    if (!estado.sel.includes(mejor)) estado.sel = [estado.sel[1], mejor];
    lienzo.setPointerCapture(e.pointerId);
    dibujar();
  }
});
lienzo.addEventListener("pointermove", e => {
  const { pxX, pxY } = posicionEvento(e);
  if (cotaArrastrada) {
    const A = estado.sucesos[estado.sel[0]];
    const mx = datoX(pxX), mt = datoT(pxY);
    const g = gamma(), beta = estado.beta;
    if (cotaArrastrada === "cotaX") estado.offCotaX = limitarCota(mt - A.t, VISTA.tMin + 0.6 - A.t, VISTA.tMax - 0.35 - A.t);
    else if (cotaArrastrada === "cotaT") estado.offCotaT = limitarCota(mx - A.x, VISTA.xMin + 1.0 - A.x, VISTA.xMax - 1.0 - A.x);
    else if (cotaArrastrada === "cotaXp") estado.offCotaXp = limitarCota(g * ((mt - A.t) - beta * (mx - A.x)), -2.2, 2.2);
    else if (cotaArrastrada === "cotaTp") estado.offCotaTp = limitarCota(g * ((mx - A.x) - beta * (mt - A.t)), -2.2, 2.2);
    dibujar();
    return;
  }
  if (arrastrando < 0) {
    lienzo.style.cursor = segmentosCotas().some(s => distSeg(pxX, pxY, s) < 16) ? "move" : "";
    return;
  }
  const s = estado.sucesos[arrastrando];
  s.t = Math.round(Math.min(12.2, Math.max(-1.4, datoT(pxY))) * 10) / 10;
  s.x = Math.round(Math.min(8.9, Math.max(-8.9, datoX(pxX))) * 10) / 10;
  dibujar();
});
lienzo.addEventListener("pointerup", () => { arrastrando = -1; cotaArrastrada = null; });

/* ---------- Controles ---------- */
const betaInput = document.getElementById("beta");
function sincronizarControles() {
  betaInput.value = estado.beta;
  document.getElementById("betaValor").textContent = fmt(estado.beta);
  document.getElementById("gammaValor").textContent = fmt(gamma(), 3);
}
betaInput.addEventListener("input", () => {
  estado.beta = parseFloat(betaInput.value);
  document.getElementById("betaValor").textContent = fmt(estado.beta);
  document.getElementById("gammaValor").textContent = fmt(gamma(), 3);
  dibujar();
});
document.querySelectorAll("[data-beta]").forEach(b => {
  b.addEventListener("click", () => {
    estado.beta = parseFloat(b.dataset.beta);
    sincronizarControles(); dibujar();
  });
});
document.querySelectorAll("#escenas button").forEach(b => {
  b.addEventListener("click", () => ponerEscena(b.dataset.escena));
});
document.getElementById("capaEjes").addEventListener("change", e => { estado.capaEjes = e.target.checked; dibujar(); });
document.getElementById("capaCono").addEventListener("change", e => { estado.capaCono = e.target.checked; dibujar(); });
document.getElementById("capaSimult").addEventListener("change", e => { estado.capaSimult = e.target.checked; dibujar(); });
document.getElementById("capaHiper").addEventListener("change", e => { estado.capaHiper = e.target.checked; dibujar(); });
document.getElementById("capaAcot").addEventListener("change", e => { estado.capaAcot = e.target.checked; dibujar(); });
document.getElementById("btnAnadir").addEventListener("click", e => {
  estado.modoAnadir = !estado.modoAnadir;
  lienzo.classList.toggle("anadiendo", estado.modoAnadir);
  e.currentTarget.classList.toggle("activo", estado.modoAnadir);
});
document.getElementById("btnBorrar").addEventListener("click", () => {
  if (estado.sucesos.length <= 2) return;
  const idx = estado.sel[1];
  estado.sucesos.splice(idx, 1);
  estado.sel = [0, 1];
  estado.caminos = [];
  dibujar();
});

/* ============================================================
   IDEAS FUNDAMENTALES
   ============================================================ */
const IDEAS = [
  {
    titulo: "1 · Un suceso es un punto",
    escena: "libre",
    cuerpo: `<p>En este papel no se dibujan objetos: se dibujan <strong>sucesos</strong>. Un suceso es un hecho localizado — un destello, un tic de reloj, una salida —: le bastan dos datos, <em>cuándo</em> (t) y <em>dónde</em> (x). El suceso A está en (0, 0): el origen, el «aquí y ahora» desde el que contamos.</p>
    <p>Un objeto que dura es una cadena de sucesos: su <strong>línea de mundo</strong>. Y las coordenadas son solo la etiqueta que cada observador pone al mismo hecho: el hecho es único, la etiqueta cambia. Lo que no cambia entre observadores es otra cosa, y llega en la idea 4.</p>
    <p class="clave">Un suceso es un punto. Las dimensiones son los ejes; el suceso, el hecho.</p>`
  },
  {
    titulo: "2 · Líneas de mundo: la pendiente mide lentitud",
    escena: "gemelos",
    cuerpo: `<p>Si un objeto está quieto, su línea de mundo es <strong>vertical</strong>: pasa el tiempo y no se mueve en x. Si se mueve, la línea se inclina. Y ojo, porque aquí el papel engaña a la intuición del ingeniero: cuanto <em>más inclinada</em>, <em>más rápido</em>… no: cuanto más inclinada hacia la horizontal, más espacio recorre por año, o sea, más rápido va; la línea vertical es la del que no se mueve.</p>
    <p>La luz es el límite: su línea va exactamente a <strong>45°</strong>, porque recorre un año luz por año. Ninguna línea de mundo material puede tumbarse más que la de la luz: eso, dibujado, es el límite de velocidad.</p>
    <p class="clave">Quieto = vertical. Luz = 45°. Nada material se tumba más que la luz.</p>`
  },
  {
    titulo: "3 · El cono de luz: la frontera de lo posible",
    escena: "cono",
    cuerpo: `<p>Desde cualquier suceso salen dos líneas a 45°: su <strong>cono de luz</strong>. Dentro del cono están los sucesos a los que una señal — como muy rápido, luz — puede llegar desde él: su futuro posible. Fuera del cono, ni la luz llega a tiempo: esos sucesos están «en otra parte», desconectados causalmente de él.</p>
    <p>En la escena, B (4, 1) está dentro del cono de A; C (4, 4) está justo sobre el borde — solo un fotón lo une a A —; D (2, 5) está fuera: en 2 años, ni la luz recorre 5 años luz.</p>
    <p class="clave">El cono no es un objeto: es la frontera entre lo que puede influir y lo que no.</p>`
  },
  {
    titulo: "4 · El intervalo: Pitágoras con resta",
    escena: "libre",
    cuerpo: `<p>Entre dos sucesos, cada observador mide un Δt y un Δx distintos. Pero todos calculan lo mismo al hacer esta cuenta: <span class="formula">Δs² = Δt² − Δx²</span>. Fíjate en el signo: donde Pitágoras <em>suma</em> cuadrados, el espaciotiempo <em>resta</em>. Ese menos lo impone la luz: para un rayo, Δx = Δt y la cuenta debe dar cero en todo observador.</p>
    <p>Con A (0,0) y B (5,4): Δs² = 25 − 16 = <strong>9</strong>. Su raíz, 3, es el <strong>tiempo propio</strong>: lo que marca un reloj que viaja de A a B por el camino recto. Mueve a B por el papel y mira la hipérbola morada: todos los puntos de esa curva tienen el mismo intervalo desde A. La hipérbola es el «círculo» de esta geometría: el lugar de lo que está a igual intervalo.</p>
    <p class="clave">Invarianza no es igualdad entre cosas distintas: es la misma cosa medida por observadores distintos.</p>`
  },
  {
    titulo: "5 · La simultaneidad se inclina",
    escena: "simultaneidad",
    cuerpo: `<p>Para el observador quieto, «a la vez» es una línea horizontal: P (4, −3) y Q (4, 3) ocurren a la vez, en t = 4. Pero para un observador que se mueve, su «ahora» es otra línea: la naranja, inclinada. Al subir β en el sandbox verás que en S′ los dos sucesos ya no comparten t′: dejan de ser simultáneos.</p>
    <p>El tiempo relativo tiene dos vertientes: la <strong>cantidad</strong> — el reloj en movimiento atrasa, el factor γ — y el <strong>reparto</strong> — qué cuenta como «a la vez», el término −vx/c² —. Galileo suponía t′ = t sin demostrarlo: la simultaneidad absoluta era una ausencia en su fórmula. Einstein la convirtió en un término visible, y al inclinarla, inclinó el presente entero.</p>
    <p class="clave">No hay un «ahora» universal: cada observador corta el espaciotiempo con su propia línea.</p>`
  },
  {
    titulo: "6 · Los gemelos: contar marcas, no medir papel",
    escena: "gemelos",
    cuerpo: `<p>La Tierra va de A (0,0) a D (10,0) por el camino recto: su reloj marca 10 años. El viajero quiebra su camino en B (5,4): cada tramo tiene intervalo √(25−16) = 3, y en total su reloj marca <strong>6 años</strong>. Al reencontrarse en D, los dos relojes están juntos, en el mismo suceso, y marcan 10 y 6. No es una ilusión óptica: es lo que cada camino ha acumulado.</p>
    <p>La trampa está en el papel: la línea del viajero se ve <em>más larga</em> con la regla de Euclides, y sin embargo acumula <em>menos</em> tiempo. Por eso las marcas blancas: no midas la línea, <strong>cuenta las marcas</strong> de cada reloj. En el espacio, desviarse suma kilómetros; en el espaciotiempo, desviarse resta años. El camino recto es el de <em>más</em> tiempo propio.</p>
    <p class="clave">El reloj es un cuentakilómetros del espaciotiempo, y en esta geometría el rodeo acorta.</p>`
  }
];

const listaIdeas = document.getElementById("listaIdeas");
IDEAS.forEach((idea, i) => {
  const div = document.createElement("div");
  div.className = "idea";
  div.id = "idea-" + (i + 1);
  div.innerHTML = `<h3>${idea.titulo}</h3>${idea.cuerpo}
    <div class="botonera"><button type="button">Verlo en el diagrama</button></div>`;
  div.querySelector("button").addEventListener("click", () => {
    ponerEscena(idea.escena);
    document.getElementById("sandbox").scrollIntoView({ behavior: "smooth" });
  });
  listaIdeas.appendChild(div);
});

/* ============================================================
   EJERCICIOS
   ============================================================ */
function buscar(nombre) { return estado.sucesos.find(s => s.nombre === nombre); }
function fijarBeta(v) { estado.beta = v; sincronizarControles(); dibujar(); }

const EJERCICIOS = [
  {
    titulo: "Ejercicio 1 · Caza el intervalo 9",
    texto: "Con A fijo en el origen, <strong>arrastra B</strong> hasta que el intervalo de la pareja valga Δs² = 9 y sea de tipo tiempo. Hay infinitos sitios válidos: todos están sobre la misma hipérbola morada.",
    cargar() { ponerEscena("libre"); const b = buscar("B"); b.t = 2; b.x = 1; dibujar(); },
    comprobar() {
      const { s2 } = intervalo(buscar("A"), buscar("B"));
      return Math.abs(s2 - 9) < 0.6
        ? [true, `Δs² = ${fmt(s2)} ≈ 9. Estás sobre la hipérbola: todos esos puntos comparten el mismo intervalo desde A.`]
        : [false, `Ahora Δs² = ${fmt(s2)}. Busca 9: necesitas Δt² − Δx² = 9. Prueba con Δt = 5 y Δx = 4, o sigue la hipérbola morada.`];
    }
  },
  {
    titulo: "Ejercicio 2 · Ponte en el marco del viajero",
    texto: "B está en (5, 4): es el giro de los gemelos visto desde la Tierra. <strong>Ajusta β</strong> hasta que, en el marco S′, el suceso B ocurra «aquí»: x′ = 0. Estarás mirando el viaje desde la nave.",
    cargar() { ponerEscena("libre"); fijarBeta(0); },
    comprobar() {
      const Bp = lorentz(buscar("B").t, buscar("B").x);
      return Math.abs(Bp.x) < 0.2
        ? [true, `x′ = ${fmt(Bp.x)} ≈ 0 y t′ = ${fmt(Bp.t)} ≈ 3. Con β = 0,8, para la nave el giro ocurre donde está ella, y su reloj marca 3 años: el tiempo propio del tramo.`]
        : [false, `Ahora x′ = ${fmt(Bp.x)}. Necesitas β = Δx/Δt = 4/5. Sigue subiendo β hasta que la rejilla naranja ponga a B sobre su eje t′.`];
    }
  },
  {
    titulo: "Ejercicio 3 · Sobre el cono",
    texto: "<strong>Arrastra C</strong> hasta colocarlo exactamente sobre el cono de luz de A: que el intervalo valga cero. Solo un rayo de luz podrá unir ambos sucesos.",
    cargar() {
      ponerEscena("libre");
      estado.sucesos.push({ nombre: "C", t: 1, x: 3 });
      estado.sel = [0, 2]; siguienteLetra = 3; dibujar();
    },
    comprobar() {
      const { s2, dt } = intervalo(buscar("A"), buscar("C"));
      return Math.abs(s2) < 0.5 && dt > 0.4
        ? [true, `Δs² = ${fmt(s2)} ≈ 0. C está sobre el cono: Δt = Δx, como manda la luz.`]
        : [false, `Ahora Δs² = ${fmt(s2)}. El cono es la línea a 45°: busca un punto donde Δt y Δx sean iguales.`];
    }
  },
  {
    titulo: "Ejercicio 4 · Tipo espacio, distancia propia 4",
    texto: "<strong>Arrastra C</strong> hasta que la pareja A–C sea de tipo espacio con Δs² = −16, es decir, con distancia propia 4 años luz. Esos sucesos jamás podrá unirlos un reloj.",
    cargar() {
      ponerEscena("libre");
      estado.sucesos.push({ nombre: "C", t: 0, x: 2 });
      estado.sel = [0, 2]; siguienteLetra = 3; dibujar();
    },
    comprobar() {
      const { s2 } = intervalo(buscar("A"), buscar("C"));
      return Math.abs(s2 + 16) < 0.8
        ? [true, `Δs² = ${fmt(s2)} ≈ −16. Distancia propia √16 = 4. Y su orden temporal depende del observador: pruébalo moviendo β.`]
        : [false, `Ahora Δs² = ${fmt(s2)}. Lo más directo: Δt = 0 y Δx = 4 da 0 − 16 = −16.`];
    }
  },
  {
    titulo: "Ejercicio 5 · Los gemelos, con números",
    texto: "Carga la escena de los gemelos y responde: ¿cuánto marca el reloj del viajero al llegar a la estrella (suceso B)? ¿Y al volver a la Tierra (suceso D)? Cuenta las marcas blancas de su línea roja, no midas el papel.",
    cargar() { ponerEscena("gemelos"); },
    inputs: [
      { id: "ex5a", etiqueta: "Reloj del viajero en B (años):" },
      { id: "ex5b", etiqueta: "Reloj del viajero en D (años):" }
    ],
    comprobar(valores) {
      const a = parseFloat(valores.ex5a), b = parseFloat(valores.ex5b);
      return Math.abs(a - 3) < 0.15 && Math.abs(b - 6) < 0.15
        ? [true, "3 al llegar y 6 al volver, frente a los 10 de la Tierra. Cada tramo: √(5² − 4²) = √9 = 3."]
        : [false, "Cuenta otra vez: cada tramo del viaje tiene Δt = 5 y Δx = 4. El tiempo propio de un tramo es √(Δt² − Δx²)."];
    }
  },
  {
    titulo: "Ejercicio 6 · La simultaneidad que se rompe",
    texto: "En la escena de la simultaneidad, P y Q ocurren a la vez en S (t = 4). Toca primero <strong>P</strong> y luego <strong>Q</strong> para analizar esa pareja, pon <strong>β = 0,6</strong> y lee en el panel «En S′: Δt′». Ese número es t′(Q) − t′(P). ¿Cuánto vale?",
    cargar() { ponerEscena("simultaneidad"); },
    inputs: [
      { id: "ex6a", etiqueta: "t′(Q) − t′(P) (años):" }
    ],
    comprobar(valores) {
      const v = parseFloat(valores.ex6a);
      return Math.abs(v + 4.5) < 0.25
        ? [true, "−4,5 años: en S′, Q ocurre 4,5 años <em>antes</em> que P, aunque en S eran simultáneos. El «a la vez» no es un hecho del mundo: es un corte del observador."]
        : [false, "Pista: selecciona la pareja P–Q (toca P y luego Q), pon β = 0,6 y lee «En S′: Δt′» en el panel de lectura. Ese Δt′ es t′(Q) − t′(P)."];
    }
  }
];

const listaEj = document.getElementById("listaEjercicios");
const superados = new Set();
EJERCICIOS.forEach((ej, idx) => {
  const div = document.createElement("div");
  div.className = "ejercicio";
  let inputsHtml = "";
  if (ej.inputs) {
    inputsHtml = "<div>" + ej.inputs.map(inp =>
      `<label>${inp.etiqueta} <input type="number" step="0.1" id="${inp.id}"></label>`
    ).join("") + "</div>";
  }
  div.innerHTML = `<h3>${ej.titulo}</h3><p>${ej.texto}</p>${inputsHtml}
    <div class="botonera">
      <button type="button" class="cargar">Cargar ejercicio</button>
      <button type="button" class="comprobar">Comprobar</button>
    </div>
    <p class="retro" aria-live="polite"></p>`;
  const retro = div.querySelector(".retro");
  div.querySelector(".cargar").addEventListener("click", () => {
    ej.cargar();
    retro.textContent = "";
    retro.className = "retro";
    document.getElementById("sandbox").scrollIntoView({ behavior: "smooth" });
  });
  div.querySelector(".comprobar").addEventListener("click", () => {
    const valores = {};
    if (ej.inputs) ej.inputs.forEach(inp => { valores[inp.id] = document.getElementById(inp.id).value.replace(",", "."); });
    const [ok, msg] = ej.inputs ? ej.comprobar(valores) : ej.comprobar();
    retro.innerHTML = (ok ? "✓ " : "✗ ") + msg;
    retro.className = "retro " + (ok ? "ok" : "mal");
    if (ok) {
      superados.add(idx);
      document.getElementById("marcador").textContent = `${superados.size} / ${EJERCICIOS.length}`;
    }
  });
  listaEj.appendChild(div);
});

/* ============================================================
   TEST FINAL
   ============================================================ */
const TEST = [
  {
    p: "En el diagrama de Minkowski, un objeto que está quieto se dibuja como…",
    ops: ["Una línea horizontal", "Una línea vertical", "Una línea a 45°", "Un punto"],
    bien: 1,
    exp: "Quieto significa que x no cambia mientras t avanza: línea vertical. La horizontal sería un instante, no un objeto. (Idea 2.)"
  },
  {
    p: "El intervalo Δs² entre dos sucesos…",
    ops: ["Depende del observador, como todo lo demás", "Solo lo puede medir el observador quieto", "Vale lo mismo para todos los observadores", "Es la distancia entre los sucesos"],
    bien: 2,
    exp: "Las coordenadas Δt y Δx cambian con el observador; su combinación Δt² − Δx², no. Esa es la invarianza de Minkowski. (Idea 4.)"
  },
  {
    p: "Si Δs² < 0 entre dos sucesos, entonces…",
    ops: ["Uno causó el otro", "Solo la luz puede unirlos", "Ninguna señal ni reloj puede unirlos, y su orden temporal depende del observador", "Están en el mismo sitio"],
    bien: 2,
    exp: "Es un par tipo espacio: están fuera del cono el uno del otro. Sin causalidad posible, ni siquiera hay un «antes» en el que todos estén de acuerdo. (Ideas 3 y 4.)"
  },
  {
    p: "La luz se dibuja exactamente a 45° porque…",
    ops: ["Es un convenio sin importancia", "Los ejes usan unidades casadas: años frente a años luz, así que c = 1", "La luz siempre va en diagonal", "El papel es cuadrado"],
    bien: 1,
    exp: "A igual escala, recorrer un año luz por año es pendiente uno: 45°. Con otras unidades el ángulo cambiaría, pero la pendiente seguiría siendo c. (Idea 2.)"
  },
  {
    p: "El gemelo viajero vuelve más joven porque…",
    ops: ["Su reloj funcionaba mal por la velocidad", "Es una ilusión: en realidad pasa el mismo tiempo", "Su camino quebrado por el espaciotiempo acumula menos tiempo propio que el camino recto", "El tiempo se detiene al acercarse a c"],
    bien: 2,
    exp: "El tiempo propio es la «longitud» del camino en esta geometría, y con el signo menos, el rodeo resta: 3 + 3 = 6 frente a 10. (Idea 6.)"
  }
];

const listaTest = document.getElementById("listaTest");
let aciertos = 0;
TEST.forEach(preg => {
  const div = document.createElement("div");
  div.className = "pregunta";
  div.innerHTML = `<h3>${preg.p}</h3><div class="opciones"></div><p class="explicacion">${preg.exp}</p>`;
  const caja = div.querySelector(".opciones");
  const exp = div.querySelector(".explicacion");
  let respondida = false;
  preg.ops.forEach((op, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = op;
    b.addEventListener("click", () => {
      if (respondida) return;
      respondida = true;
      if (i === preg.bien) {
        b.classList.add("bien");
        aciertos++;
        document.getElementById("marcadorTest").textContent = `${aciertos} / ${TEST.length}`;
      } else {
        b.classList.add("mal");
        caja.children[preg.bien].classList.add("bien");
      }
      exp.style.display = "block";
    });
    caja.appendChild(b);
  });
  listaTest.appendChild(div);
});

/* ---------- Tema: botón día / noche ---------- */
function aplicarTema() {
  PAL = PALETAS[tema];
  if (document.body) document.body.classList.toggle("noche", tema === "noche");
  const b = document.getElementById("btnTema");
  if (b) b.textContent = tema === "noche" ? "☀ Modo día" : "☾ Modo noche";
  try { localStorage.setItem("minkowski-tema", tema); } catch (e) {}
  dibujar();
}
document.getElementById("btnTema").addEventListener("click", () => {
  tema = tema === "noche" ? "dia" : "noche";
  aplicarTema();
});

/* ---------- Menú lateral: resaltar el destino ---------- */
document.querySelectorAll(".menu-item").forEach(a => {
  a.addEventListener("click", () => {
    document.querySelectorAll(".menu-item").forEach(o => o.classList.remove("activo"));
    a.classList.add("activo");
  });
});

/* ---------- Arranque ---------- */
aplicarTema();
ponerEscena("gemelos");
