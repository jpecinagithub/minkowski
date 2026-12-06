# La geometría de Minkowski — laboratorio interactivo

Web app educativa, sencilla y sin dependencias, para entender los **diagramas de Minkowski** y la geometría del espaciotiempo de la relatividad especial.

**[▶ Abrir la app en vivo (GitHub Pages)](https://jpecinagithub.github.io/minkowski/)**

## Qué contiene

- **Sandbox interactivo**: un diagrama de Minkowski en el que puedes arrastrar sucesos, cambiar de observador (β = v/c), ver la rejilla inclinada de S′, el cono de luz, las líneas de simultaneidad y la hipérbola del intervalo constante.
- **Cuatro escenas guiadas**: dos sucesos libres, el cono de luz, la simultaneidad y la paradoja de los gemelos (con las marcas de tiempo propio de cada camino: 10 años frente a 6).
- **Seis ideas fundamentales**, en orden, cada una con su escena cargable en el diagrama:
  1. Un suceso es un punto
  2. Líneas de mundo: la pendiente mide lentitud
  3. El cono de luz: la frontera de lo posible
  4. El intervalo: Pitágoras con resta (Δs² = Δt² − Δx²)
  5. La simultaneidad se inclina
  6. Los gemelos: contar marcas, no medir papel
- **Seis ejercicios prácticos con autocorrección** sobre el propio diagrama (cazar un intervalo, ponerse en el marco del viajero, colocarse sobre el cono, pares tipo espacio, los gemelos con números y la simultaneidad que se rompe).
- **Test final** de cinco preguntas con explicación.
- **Chatbot «Pregúntale a Kervyn»**: tutor socrático del propio laboratorio que responde en directo con Kervyn-Pro.

## El chatbot y su intermediario

La API de Kervyn (https://api.kervyn.ai/v1) no admite llamadas directas desde el navegador (no envía cabeceras CORS), así que el chat llama a un **intermediario** — `api/kervyn.js`, una función serverless de Vercel — que guarda la clave en el servidor (variable de entorno `KERVYN_API_KEY`), nunca en el código público.

Para activarlo, una sola vez:

1. Importa este repo en Vercel (vercel.com/new → minkowski).
2. En el proyecto de Vercel: Settings → Environment Variables → `KERVYN_API_KEY` = tu clave de Kervyn → Redeploy.
3. Si la app se visita desde GitHub Pages, abre en el chat ⚙ Ajustes y pon la dirección del intermediario (p. ej. `https://minkowski.vercel.app/api/kervyn`); queda guardada en el navegador. Desde el propio despliegue de Vercel no hace falta: usa `/api/kervyn` por defecto.

## Cómo ejecutarla

No necesita instalación ni servidor: abre `index.html` en cualquier navegador moderno.

Si prefieres servirla en local:

```bash
python3 -m http.server 8000
# y visita http://localhost:8000
```

## Ficha técnica

- HTML + CSS + JavaScript puros, sin librerías ni proceso de construcción.
- Todo el dibujo se hace con un único `<canvas>`; la física (transformación de Lorentz, intervalo, tiempo propio) se calcula en el navegador.
- Unidades: c = 1 (años y años luz), para que la luz viaje a 45° y las cuentas sean las del papel.

## Licencia

MIT.
