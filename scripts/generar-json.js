const fs = require("fs");

async function obtenerProducto(slug) {
    const url = `https://www.alfabeta.net/precio/${slug}.html`;

    const response = await fetch(url, {
        headers: {
            "User-Agent": "Mozilla/5.0"
        }
    });

    if (!response.ok) return null;

    const buffer = await response.arrayBuffer();
    return arreglarTildes(new TextDecoder("iso-8859-1").decode(buffer));
}

function limpiarComentarios(html) {
    return html.replace(/<!--[\s\S]*?-->/g, "");
}

function extraerDatos(htmlOriginal) {
    const html = limpiarComentarios(htmlOriginal);

    let laboratorio = "";
    let droga = "";
    let accion = "";

    const ldMatch = htmlOriginal.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/
    );

    if (ldMatch) {
        try {
            const json = JSON.parse(ldMatch[1]);

            laboratorio = json.brand?.name || "";

            if (json.additionalProperty) {
                const mono = json.additionalProperty.find(
                    p => p.name === "Monodroga"
                );

                const acc = json.additionalProperty.find(
                    p => p.name === "Accion terapeutica"
                );

                droga = mono?.value || "";
                accion = acc?.value || "";
            }
        } catch (e) {}
    }

    return {
        laboratorio,
        droga,
        accion
    };
}

// Actualiza productos-completo.json de a tandas, sin borrar nada
const SALIDA = "./data/productos-completo.json";
const leer = a => JSON.parse(fs.readFileSync(a, "utf8"));
const tieneDatos = p => p && (p.laboratorio || p.droga || p.accion);

const productos = leer("./data/productos.json");
const indice = new Map((fs.existsSync(SALIDA) ? leer(SALIDA) : []).map(p => [p.slug, p]));

// Los nuevos entran enseguida con su nombre, así ya se pueden buscar
for (const p of productos) {
    if (!indice.has(p.slug)) {
        indice.set(p.slug, { nombre: p.nombre, slug: p.slug, laboratorio: "", droga: "", accion: "" });
    }
}
const guardar = () => fs.writeFileSync(SALIDA, JSON.stringify([...indice.values()], null, 2), "utf8");
guardar();

const pendientes = [...indice.values()].filter(p => !tieneDatos(p));
console.log(`Total: ${indice.size}. Sin datos todavía: ${pendientes.length}`);

(async () => {
    let completados = 0;

    for (const p of pendientes) {
        await new Promise(r => setTimeout(r, 2000));
        try {
            const html = await obtenerProducto(p.slug);
            if (!html) continue;

            if (/superado el l(&iacute;|í)mite/i.test(html)) {
                console.log("AlfaBeta: límite diario alcanzado. Seguí mañana.");
                break;
            }

            const datos = extraerDatos(html);
            if (!tieneDatos(datos)) continue;

            indice.set(p.slug, { nombre: p.nombre, slug: p.slug, ...datos });
            guardar();
            console.log(`${++completados} - ${p.nombre}`);
        } catch (e) {
            console.log("Error:", p.nombre);
        }
    }

    console.log(`Listo. Completados hoy: ${completados}`);
})();

// Repara tildes mal leídas (ej: "AntibiÃ³tico" -> "Antibiótico")
function arreglarTildes(texto) {
    const especiales = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";
    return texto.replace(/([ÂÃ])([\u0080-\u00BF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ])/g, (todo, a, b) => {
        const i = especiales.indexOf(b);
        const byte = i >= 0 ? 0x80 + i : b.charCodeAt(0);
        return Buffer.from([a.charCodeAt(0), byte]).toString("utf8");
    });
}
