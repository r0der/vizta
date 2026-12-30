// Ejecutar desde Pantalla:  node scripts\\arreglar-tildes.js
const fs = require("fs");

for (const archivo of ["./data/productos.json", "./data/productos-completo.json"]) {
    const lista = JSON.parse(fs.readFileSync(archivo, "utf8"));
    let cambios = 0;
    for (const p of lista) {
        for (const campo of ["nombre", "laboratorio", "droga", "accion"]) {
            if (!p[campo]) continue;
            const nuevo = arreglarTildes(p[campo]);
            if (nuevo !== p[campo]) { p[campo] = nuevo; cambios++; }
        }
    }
    fs.writeFileSync(archivo, JSON.stringify(lista, null, 2), "utf8");
    console.log(`${archivo}: ${cambios} textos corregidos`);
}

// Repara tildes mal leídas (ej: "AntibiÃ³tico" -> "Antibiótico")
function arreglarTildes(texto) {
    const especiales = "€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008DŽ\u008F\u0090‘’“”•–—˜™š›œ\u009DžŸ";
    return texto.replace(/([ÂÃ])([\u0080-\u00BF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ])/g, (todo, a, b) => {
        const i = especiales.indexOf(b);
        const byte = i >= 0 ? 0x80 + i : b.charCodeAt(0);
        return Buffer.from([a.charCodeAt(0), byte]).toString("utf8");
    });
}
