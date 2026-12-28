// Agrega a data/productos.json los productos nuevos de AlfaBeta.
// Ejecutar desde la carpeta Pantalla:  node scripts\actualizar-productos.js
const fs = require("fs");

const INICIO = "https://www.alfabeta.net/precio/lista_productos.jsp"; // si tu lista está en otra dirección, cambiala acá
const ARCHIVO = "./data/productos.json";

const texto = h => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

(async () => {
    const actuales = JSON.parse(fs.readFileSync(ARCHIVO, "utf8"));
    const conocidos = new Set(actuales.map(p => p.slug));
    const encontrados = new Map();
    const pendientes = [INICIO];
    const visitadas = new Set();

    while (pendientes.length && visitadas.size < 500) {
        const url = pendientes.shift();
        if (visitadas.has(url)) continue;
        visitadas.add(url);

        const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
        if (!res.ok) throw new Error(`${url} respondió ${res.status}. No se modificó nada.`);
        const html = new TextDecoder("iso-8859-1")
            .decode(await res.arrayBuffer())
            .replace(/<!--[\s\S]*?-->/g, "");

        for (const [, href, contenido] of html.matchAll(/<a\s[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
            const link = new URL(href.replace(/&amp;/g, "&"), url);
            if (!link.hostname.endsWith("alfabeta.net")) continue;
            link.protocol = "https:";
            link.hash = "";

            // Otras páginas de la misma lista (letras, paginado)
            if (link.pathname.endsWith("lista_productos.jsp")) {
                pendientes.push(link.href);
                continue;
            }
            const m = link.pathname.match(/^\/precio\/([^\/]+)\.html$/);
            const nombre = texto(contenido);
            if (m && nombre) encontrados.set(m[1], { nombre, slug: m[1] });
        }

        console.log(`Página ${visitadas.size}: ${encontrados.size} productos`);
        await new Promise(r => setTimeout(r, 1000));
    }

    const nuevos = [...encontrados.values()].filter(p => !conocidos.has(p.slug));

    // Si casi no se reconoce la lista, no tocar el archivo
    if (encontrados.size < actuales.length * 0.8) {
        console.log(`Solo reconocí ${encontrados.size} de unos ${actuales.length}. No se modificó nada.`);
        return;
    }
    if (!nuevos.length) return console.log("No hay productos nuevos.");

    fs.copyFileSync(ARCHIVO, "./data/productos-respaldo.json");
    fs.writeFileSync(ARCHIVO, JSON.stringify([...actuales, ...nuevos], null, 2), "utf8");

    console.log(`Agregados: ${nuevos.length}`);
    console.log(nuevos.slice(0, 20).map(p => " - " + p.nombre).join("\n"));
})().catch(e => console.error("Error:", e.message));
