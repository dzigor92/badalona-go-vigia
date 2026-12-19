#!/usr/bin/env node
// Vigía de anuncios de Pokémon GO: mira la lista de noticias de pokemongo.com en español y, por cada noticia nueva,
// lanza el flujo «Anuncio nuevo» del repositorio privado del generador, que monta la infografía y la publica.
//
//   node vigia.mjs            # una pasada; dentro de una franja de anuncios (10:00 y 13:00 en California), mira cada
//                             # minuto hasta que acaba la franja
//   node vigia.mjs --franja   # lo mismo, pero fuera de las franjas no hace nada
//   node vigia.mjs --prueba   # dice qué lanzaría, sin lanzar ni guardar nada
//   node vigia.mjs --probar https://pokemongo.com/es/news/<slug>   # lanza el flujo con esa noticia SIN publicar
//                                                                   # (comprueba el token)
//
// Variables: DISPATCH_TOKEN (token de GitHub con permiso de Actions en el repositorio de destino) y DESTINO
// («usuario/repositorio»). Lo ya visto se guarda en vistas.json; la primera vez solo lo apunta, sin lanzar nada.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('./vistas.json', import.meta.url);
const args = process.argv.slice(2);
const prueba = args.includes('--prueba');
// GitHub no garantiza la hora de las ejecuciones programadas: quien llegue dentro de una franja, se queda mirando
const franja = args.includes('--franja') || (!prueba && franjaRestante() > 0);
const DESTINO = process.env.DESTINO ?? '';
const FLUJO = process.env.FLUJO || 'anuncio.yml';
const RAMA = process.env.RAMA || 'main';
const TOKEN = process.env.DISPATCH_TOKEN ?? '';
const NEWS = 'https://pokemongo.com/es/news';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Noticias de la portada, de la más nueva a la más antigua: [{ url, titulo }] */
async function noticias() {
  const res = await fetch(NEWS, { headers: { 'user-agent': 'Mozilla/5.0 (compatible; vigia de anuncios)' } });
  if (!res.ok) throw new Error(`${NEWS}: HTTP ${res.status}`);
  const html = await res.text();
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const d = JSON.parse(m[1]);
      if (d['@type'] === 'ItemList') return d.itemListElement.map((x) => ({ url: x.url, titulo: x.name }));
    } catch { /* otro bloque */ }
  }
  throw new Error('No encuentro la lista de noticias');
}

async function lanzar(n, publicar = true) {
  if (!TOKEN || !DESTINO) throw new Error('Faltan DISPATCH_TOKEN o DESTINO');
  const res = await fetch(`https://api.github.com/repos/${DESTINO}/actions/workflows/${FLUJO}/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
    body: JSON.stringify({ ref: RAMA, inputs: { url: n.url, publicar: String(publicar) } }),
  });
  if (res.status !== 204) throw new Error(`GitHub respondió ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const cargar = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : null);
const guardar = (v) => { if (!prueba) writeFileSync(FILE, `${JSON.stringify({ ...v, urls: v.urls.slice(0, 300) }, null, 2)}\n`); };

/** Una pasada: lanza las nuevas (de la más antigua a la más nueva) y las apunta. Una que falla se reintenta luego */
async function mirar(vistas) {
  const nuevas = (await noticias()).filter((n) => !vistas.urls.includes(n.url)).reverse();
  let fallos = 0;
  for (const n of nuevas) {
    console.log(`${new Date().toISOString()}  nueva: ${n.titulo}  ${n.url}`);
    if (prueba) continue;
    try {
      await lanzar(n);
      vistas.urls.unshift(n.url);
      vistas.actualizado = new Date().toISOString();
    } catch (e) {
      fallos++;
      console.error(`  ✗ no se pudo lanzar: ${e.message}`);
    }
  }
  return fallos;
}

/** Minutos que faltan para que acabe la franja de anuncios (de 9:50 a 10:45 y de 12:50 a 13:45, hora de California) */
function franjaRestante() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  const t = Number(p.hour) * 60 + Number(p.minute);
  const win = [600, 780].find((s) => t >= s - 10 && t < s + 45);
  return win === undefined ? 0 : win + 45 - t;
}

// prueba del token: lanza el flujo con una noticia concreta, sin publicar
const probar = args.includes('--probar') ? args[args.indexOf('--probar') + 1] : '';
if (probar) {
  await lanzar({ url: probar }, false);
  console.log(`✓ Flujo lanzado sin publicar: ${probar}`);
  process.exit(0);
}

let vistas = cargar();
if (!vistas) {
  const lista = await noticias();
  vistas = { urls: lista.map((n) => n.url), actualizado: new Date().toISOString() };
  guardar(vistas);
  console.log(`Primera vez: apuntadas ${lista.length} noticias, sin lanzar nada.`);
  process.exit(0);
}

let fallos = 0;
if (franja) {
  if (!franjaRestante()) { console.log('Fuera de las franjas de anuncios.'); process.exit(0); }
  // cada minuto hasta que acabe la franja; lo visto se guarda en cada pasada por si el trabajo se corta
  while (franjaRestante() > 0) {
    try { fallos += await mirar(vistas); } catch (e) { console.error(`✗ ${e.message}`); }
    guardar(vistas);
    await sleep(60_000);
  }
} else {
  fallos = await mirar(vistas);
  guardar(vistas);
}
process.exit(fallos ? 1 : 0);
