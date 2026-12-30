import productos from '../data/productos-completo.json' with { type: 'json' };

const normalizar = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const unicos = lista => new Set(lista.filter(Boolean).map(normalizar).filter(Boolean)).size;

const totales = {
  productos: productos.length,
  laboratorios: unicos(productos.map(p => p.laboratorio)),
  // Las combinaciones ("a+b") se cuentan por cada componente
  moleculas: unicos(productos.flatMap(p => (p.droga || '').split('+'))),
  acciones: unicos(productos.map(p => p.accion))
};

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', 'https://vademecum.vizta.lat');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  return res.status(200).json(totales);
}
