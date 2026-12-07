import type { Db, Estado, Orden, Tarea, Comprobante } from '../types'
import { round2 } from './format'

export const PASOS: { estado: Estado; titulo: string; corto: string }[] = [
  { estado: 'recepcion', titulo: 'Recepción y OT', corto: 'Recepción' },
  { estado: 'diagnostico', titulo: 'Diagnóstico', corto: 'Diagnóstico' },
  { estado: 'cotizacion', titulo: 'Cotización', corto: 'Cotización' },
  { estado: 'ejecucion', titulo: 'Planificación y ejecución', corto: 'Ejecución' },
  { estado: 'calidad', titulo: 'Control de calidad', corto: 'Calidad' },
  { estado: 'entrega', titulo: 'Entrega documentada', corto: 'Entrega' },
  { estado: 'cobranza', titulo: 'Facturación y cobranza', corto: 'Cobranza' },
  { estado: 'cerrada', titulo: 'Cierre de OT', corto: 'Cierre' },
]

export const ETIQUETA: Record<Estado, string> = {
  recepcion: 'Recepción',
  diagnostico: 'Diagnóstico',
  cotizacion: 'Cotización',
  espera: 'Presupuesto no aprobado',
  ejecucion: 'En ejecución',
  calidad: 'Control de calidad',
  entrega: 'Lista para entregar',
  cobranza: 'Por cobrar',
  cerrada: 'Cerrada',
  anulada: 'Anulada',
}

export const indicePaso = (estado: Estado) => {
  if (estado === 'espera') return 2
  if (estado === 'anulada') return -1
  return PASOS.findIndex((p) => p.estado === estado)
}

export const CHECKLIST_INGRESO = [
  'Llanta de repuesto',
  'Gata y llave de ruedas',
  'Triángulo y botiquín',
  'Extintor',
  'Radio / pantalla',
  'Documentos del vehículo',
  'Circulina / pértiga minera',
  'Tarjeta de combustible',
]

export const CHECKLIST_CALIDAD = [
  'Prueba de ruta realizada',
  'Sin fugas de aceite ni refrigerante',
  'Frenos y dirección revisados',
  'Luces y alarma de retroceso',
  'Niveles completos',
  'Vehículo limpio y sin herramientas olvidadas',
]

export const cotizacionDe = (o: Orden, cotId: string) => o.cotizaciones.find((c) => c.id === cotId)

export const itemsAprobados = (o: Orden) =>
  o.items.filter((i) => cotizacionDe(o, i.cotizacionId)?.estado === 'aprobada')

export const subtotalItems = (items: Orden['items']) =>
  round2(items.reduce((s, i) => s + i.cantidad * i.precioUnit, 0))

export const totalesConIgv = (subtotal: number, igvPct: number) => {
  const igv = round2(subtotal * (igvPct / 100))
  return { subtotal: round2(subtotal), igv, total: round2(subtotal + igv) }
}

export const totalesCotizacion = (o: Orden, cotId: string, igvPct: number) =>
  totalesConIgv(subtotalItems(o.items.filter((i) => i.cotizacionId === cotId)), igvPct)

export const totalesOrden = (o: Orden, igvPct: number) => totalesConIgv(subtotalItems(itemsAprobados(o)), igvPct)

export const horasTarea = (t: Tarea, ahora = Date.now()) =>
  t.registros.reduce((s, r) => {
    const fin = r.fin ? new Date(r.fin).getTime() : ahora
    return s + Math.max(0, fin - new Date(r.inicio).getTime()) / 3_600_000
  }, 0)

export const tareaCorriendo = (t: Tarea) => t.registros.some((r) => !r.fin)

/** Cantidad neta de un repuesto sacada del almacén para una OT. */
export const consumoRepuesto = (db: Db, ordenId: string, repuestoId: string) =>
  db.movimientos
    .filter((m) => m.otId === ordenId && m.repuestoId === repuestoId)
    .reduce((s, m) => s + (m.tipo === 'salida' ? m.cantidad : m.tipo === 'devolucion' ? -m.cantidad : 0), 0)

export const costosOrden = (db: Db, o: Orden) => {
  const repuestos = db.movimientos
    .filter((m) => m.otId === o.id)
    .reduce((s, m) => s + (m.tipo === 'salida' ? 1 : m.tipo === 'devolucion' ? -1 : 0) * m.cantidad * m.costoUnit, 0)
  let horasReales = 0
  let manoObra = 0
  let horasEstimadas = 0
  for (const t of o.tareas) {
    const h = horasTarea(t)
    horasReales += h
    horasEstimadas += t.horasEstimadas
    const mec = db.mecanicos.find((m) => m.id === t.mecanicoId)
    manoObra += h * (mec?.costoHora ?? 0)
  }
  const venta = subtotalItems(itemsAprobados(o))
  const costo = round2(repuestos + manoObra)
  return {
    repuestos: round2(repuestos),
    manoObra: round2(manoObra),
    costo,
    venta,
    margen: round2(venta - costo),
    margenPct: venta > 0 ? ((venta - costo) / venta) * 100 : 0,
    horasReales,
    horasEstimadas,
  }
}

export const pagadoOrden = (db: Db, ordenId: string) =>
  round2(db.pagos.filter((p) => p.ordenId === ordenId).reduce((s, p) => s + p.monto, 0))

export const comprobanteDe = (db: Db, o: Orden) => db.comprobantes.find((c) => c.id === o.comprobanteId)

export const saldoComprobante = (db: Db, c: Comprobante) => round2(c.total - pagadoOrden(db, c.ordenId))

export const vencido = (db: Db, c: Comprobante, ahora = Date.now()) =>
  saldoComprobante(db, c) > 0.004 && new Date(c.vence).getTime() < ahora

/** Lo que la empresa debe en facturas emitidas, más lo aprobado que aún no se factura. */
export const exposicionEmpresa = (db: Db, empresaId: string) => {
  const facturado = db.comprobantes
    .filter((c) => c.empresaId === empresaId)
    .reduce((s, c) => s + Math.max(0, saldoComprobante(db, c)), 0)
  const enCurso = db.ordenes
    .filter((o) => o.empresaId === empresaId && !o.comprobanteId && !['anulada', 'cerrada'].includes(o.estado))
    .reduce((s, o) => s + totalesOrden(o, db.taller.igv).total - pagadoOrden(db, o.id), 0)
  const vencidoMonto = db.comprobantes
    .filter((c) => c.empresaId === empresaId && vencido(db, c))
    .reduce((s, c) => s + saldoComprobante(db, c), 0)
  return {
    facturado: round2(facturado),
    enCurso: round2(Math.max(0, enCurso)),
    total: round2(facturado + Math.max(0, enCurso)),
    vencido: round2(vencidoMonto),
  }
}
