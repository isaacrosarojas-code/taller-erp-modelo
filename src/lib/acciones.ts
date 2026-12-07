import type { Db, Orden, Item, Cotizacion, Revision, Entrega, Pago, TipoMovimiento } from '../types'
import { CHECKLIST_CALIDAD, consumoRepuesto, cotizacionDe, horasTarea, pagadoOrden, tareaCorriendo, totalesOrden } from './calc'
import { codigoComprobante, hoyISO, money, round2, sumarDias, uid } from './format'

export class ErrorNegocio extends Error {
  faltan: string[]
  constructor(faltan: string[]) {
    super(faltan.join('. '))
    this.faltan = faltan
  }
}

const exigir = (faltan: (string | false)[]) => {
  const lista = faltan.filter((f): f is string => Boolean(f))
  if (lista.length) throw new ErrorNegocio(lista)
}

export const orden = (d: Db, id: string) => {
  const o = d.ordenes.find((x) => x.id === id)
  if (!o) throw new ErrorNegocio(['La orden no existe'])
  return o
}

export const log = (o: Orden, texto: string, fechaISO = hoyISO()) => o.historial.unshift({ fecha: fechaISO, texto })

/* ---------- 1. Recepción ---------- */

export type DatosRecepcion = Pick<
  Orden,
  'empresaId' | 'vehiculoId' | 'conductor' | 'telefonoConductor' | 'kmIngreso' | 'motivo' | 'danos' | 'checklist' | 'fotosIngreso' | 'firmaRecepcion' | 'firmanteRecepcion'
>

export const validarRecepcion = (d: Db, r: DatosRecepcion) => {
  const v = d.vehiculos.find((x) => x.id === r.vehiculoId)
  exigir([
    !r.empresaId && 'Elige la empresa',
    !r.vehiculoId && 'Elige el vehículo',
    !r.conductor.trim() && 'Escribe el nombre del conductor',
    !(r.kmIngreso > 0) && 'Escribe el kilometraje de ingreso',
    !!v && r.kmIngreso < v.km && `El km de ingreso no puede ser menor al último registrado (${v.km})`,
    !r.motivo.trim() && 'Escribe el motivo de ingreso',
    !r.firmaRecepcion && 'Falta la firma de constancia de recepción',
    !r.firmanteRecepcion.trim() && 'Escribe quién firma la recepción',
  ])
}

export const crearOrden = (d: Db, r: DatosRecepcion, fechaISO = hoyISO()) => {
  validarRecepcion(d, r)
  const numero = d.ordenes.reduce((m, o) => Math.max(m, o.numero), 0) + 1
  const o: Orden = {
    ...r,
    id: uid(),
    numero,
    fechaIngreso: fechaISO,
    tecnicoDiagnostico: '',
    hallazgos: '',
    fotosDiagnostico: [],
    estado: 'diagnostico',
    items: [],
    cotizaciones: [{ id: uid(), numero: 1, tipo: 'principal', motivo: 'Presupuesto inicial', estado: 'borrador' }],
    tareas: [],
    revisiones: [],
    historial: [],
  }
  const v = d.vehiculos.find((x) => x.id === r.vehiculoId)
  if (v) v.km = r.kmIngreso
  log(o, `Vehículo recibido con ${r.kmIngreso} km. Firma: ${r.firmanteRecepcion}`, fechaISO)
  d.ordenes.push(o)
  return o
}

export const actualizarRecepcion = (d: Db, id: string, r: DatosRecepcion) => {
  validarRecepcion(d, r)
  const o = orden(d, id)
  Object.assign(o, r)
  log(o, 'Datos de recepción corregidos')
}

/* ---------- 2. Diagnóstico e ítems ---------- */

export const guardarDiagnostico = (d: Db, id: string, tecnico: string, hallazgos: string, fotos: string[]) => {
  const o = orden(d, id)
  o.tecnicoDiagnostico = tecnico
  o.hallazgos = hallazgos
  o.fotosDiagnostico = fotos
}

export const cotizacionAbierta = (o: Orden) =>
  [...o.cotizaciones].reverse().find((c) => c.estado === 'borrador')

export const agregarItem = (d: Db, id: string, cotId: string, item: Omit<Item, 'id' | 'cotizacionId'>) => {
  const o = orden(d, id)
  const c = cotizacionDe(o, cotId)
  exigir([
    (!c || c.estado !== 'borrador') && 'Solo se agregan ítems a un presupuesto en borrador',
    !item.descripcion.trim() && 'Escribe la descripción',
    !(item.cantidad > 0) && 'La cantidad debe ser mayor a 0',
    !(item.precioUnit >= 0) && 'Revisa el precio',
  ])
  o.items.push({ ...item, id: uid(), cotizacionId: cotId })
}

export const quitarItem = (d: Db, id: string, itemId: string) => {
  const o = orden(d, id)
  const it = o.items.find((i) => i.id === itemId)
  exigir([cotizacionDe(o, it?.cotizacionId ?? '')?.estado !== 'borrador' && 'Ese ítem ya fue enviado al cliente'])
  o.items = o.items.filter((i) => i.id !== itemId)
}

export const cerrarDiagnostico = (d: Db, id: string) => {
  const o = orden(d, id)
  const c = o.cotizaciones[0]
  exigir([
    !o.tecnicoDiagnostico.trim() && 'Escribe qué técnico hizo la inspección',
    !o.hallazgos.trim() && 'Describe los hallazgos',
    !o.items.some((i) => i.cotizacionId === c.id) && 'Agrega al menos una tarea o repuesto requerido',
  ])
  o.estado = 'cotizacion'
  log(o, `Diagnóstico cerrado por ${o.tecnicoDiagnostico}`)
}

/* ---------- 3. Cotización y autorización ---------- */

export const enviarCotizacion = (d: Db, id: string, cotId: string, contacto: string) => {
  const o = orden(d, id)
  const c = cotizacionDe(o, cotId)!
  exigir([
    !o.items.some((i) => i.cotizacionId === cotId) && 'El presupuesto no tiene ítems',
    !contacto.trim() && 'Escribe a qué contacto autorizado se envió',
  ])
  c.estado = 'enviada'
  c.enviadaA = contacto
  c.fechaEnvio = hoyISO()
  log(o, `Presupuesto ${c.numero} enviado a ${contacto}`)
}

export const responderCotizacion = (d: Db, id: string, cotId: string, aprobada: boolean, por: string, nota: string) => {
  const o = orden(d, id)
  const c = cotizacionDe(o, cotId)!
  exigir([
    c.estado !== 'enviada' && 'Primero registra el envío del presupuesto',
    !por.trim() && 'Escribe quién respondió por la empresa',
    !aprobada && !nota.trim() && 'Registra el motivo del rechazo o la consulta',
  ])
  c.estado = aprobada ? 'aprobada' : 'rechazada'
  c.respuestaPor = por
  c.fechaRespuesta = hoyISO()
  c.nota = nota
  if (c.tipo === 'principal') {
    o.estado = aprobada ? 'ejecucion' : 'espera'
    if (aprobada && o.tareas.length === 0) {
      o.tareas = o.items
        .filter((i) => i.cotizacionId === cotId && i.tipo === 'mano_obra')
        .map((i) => ({ id: uid(), descripcion: i.descripcion, horasEstimadas: i.cantidad, registros: [], terminada: false, nota: '' }))
    }
  } else if (aprobada) {
    for (const i of o.items.filter((x) => x.cotizacionId === cotId && x.tipo === 'mano_obra')) {
      o.tareas.push({ id: uid(), descripcion: i.descripcion, horasEstimadas: i.cantidad, registros: [], terminada: false, nota: '' })
    }
  }
  log(o, `Presupuesto ${c.numero} ${aprobada ? 'APROBADO' : 'NO APROBADO'} por ${por}${nota ? `: ${nota}` : ''}`)
}

/** Presupuesto no aprobado: se crea una nueva versión editable con los mismos ítems. */
export const ajustarCotizacion = (d: Db, id: string) => {
  const o = orden(d, id)
  const rechazada = [...o.cotizaciones].reverse().find((c) => c.estado === 'rechazada' && c.tipo === 'principal')
  exigir([!rechazada && 'No hay un presupuesto rechazado para ajustar'])
  const nueva: Cotizacion = {
    id: uid(),
    numero: o.cotizaciones.length + 1,
    tipo: 'principal',
    motivo: `Ajuste del presupuesto ${rechazada!.numero}`,
    estado: 'borrador',
  }
  o.cotizaciones.push(nueva)
  o.items.push(...o.items.filter((i) => i.cotizacionId === rechazada!.id).map((i) => ({ ...i, id: uid(), cotizacionId: nueva.id })))
  o.estado = 'cotizacion'
  log(o, `Se abrió el presupuesto ${nueva.numero} para ajustar`)
}

export const solicitarAdicional = (d: Db, id: string, motivo: string) => {
  const o = orden(d, id)
  exigir([
    o.estado !== 'ejecucion' && 'Solo se piden adicionales durante la ejecución',
    !motivo.trim() && 'Explica por qué hace falta el trabajo adicional',
    !!cotizacionAbierta(o) && 'Ya hay un adicional en borrador: complétalo primero',
  ])
  const c: Cotizacion = { id: uid(), numero: o.cotizaciones.length + 1, tipo: 'adicional', motivo, estado: 'borrador' }
  o.cotizaciones.push(c)
  log(o, `Trabajo adicional detectado: ${motivo}`)
  return c
}

/* ---------- 4. Planificación y ejecución ---------- */

export const asignarTarea = (d: Db, id: string, tareaId: string, mecanicoId: string) => {
  const t = orden(d, id).tareas.find((x) => x.id === tareaId)!
  exigir([tareaCorriendo(t) && 'Pausa la tarea antes de cambiar de mecánico'])
  t.mecanicoId = mecanicoId || undefined
}

export const agregarTarea = (d: Db, id: string, descripcion: string, horasEstimadas: number) => {
  const o = orden(d, id)
  exigir([!descripcion.trim() && 'Escribe la tarea', !(horasEstimadas > 0) && 'Indica las horas estimadas'])
  o.tareas.push({ id: uid(), descripcion, horasEstimadas, registros: [], terminada: false, nota: '' })
}

export const iniciarTarea = (d: Db, id: string, tareaId: string) => {
  const o = orden(d, id)
  const t = o.tareas.find((x) => x.id === tareaId)!
  exigir([
    o.estado !== 'ejecucion' && 'La OT no está en ejecución',
    !t.mecanicoId && 'Asigna un mecánico antes de iniciar',
    tareaCorriendo(t) && 'La tarea ya está en curso',
  ])
  const mecId = t.mecanicoId
  const ocupado = d.ordenes.some((x) => x.tareas.some((y) => y.mecanicoId === mecId && y.id !== t.id && tareaCorriendo(y)))
  exigir([ocupado && 'Ese mecánico tiene otra tarea en curso: páusala primero'])
  t.terminada = false
  t.registros.push({ inicio: hoyISO() })
}

export const pausarTarea = (d: Db, id: string, tareaId: string, terminar: boolean) => {
  const o = orden(d, id)
  const t = o.tareas.find((x) => x.id === tareaId)!
  const r = t.registros.find((x) => !x.fin)
  if (r) r.fin = hoyISO()
  exigir([terminar && t.registros.length === 0 && 'No se puede terminar una tarea que nunca se inició'])
  if (terminar) {
    t.terminada = true
    const mec = d.mecanicos.find((m) => m.id === t.mecanicoId)
    log(o, `Tarea terminada: ${t.descripcion} (${mec?.nombre ?? 'sin mecánico'}, ${horasTarea(t).toFixed(1)} h)`)
  }
}

export const moverRepuesto = (
  d: Db,
  repuestoId: string,
  tipo: TipoMovimiento,
  cantidad: number,
  nota: string,
  otId?: string,
  costoUnit?: number,
) => {
  const r = d.repuestos.find((x) => x.id === repuestoId)
  exigir([!r && 'Elige un repuesto', !(cantidad !== 0) && 'La cantidad no puede ser 0'])
  const rep = r!
  if (tipo === 'salida') {
    exigir([cantidad > rep.stock && `Stock insuficiente: quedan ${rep.stock} ${rep.unidad}`])
    rep.stock -= cantidad
  } else if (tipo === 'devolucion') {
    exigir([!!otId && cantidad > consumoRepuesto(d, otId, repuestoId) && 'No puedes devolver más de lo que salió para esta OT'])
    rep.stock += cantidad
  } else if (tipo === 'ingreso') {
    exigir([cantidad < 0 && 'Un ingreso debe ser positivo'])
    if (costoUnit && costoUnit > 0) {
      // costo promedio ponderado
      rep.costo = round2((rep.costo * rep.stock + costoUnit * cantidad) / (rep.stock + cantidad))
    }
    rep.stock += cantidad
  } else {
    exigir([rep.stock + cantidad < 0 && 'El ajuste dejaría el stock en negativo', !nota.trim() && 'Explica el motivo del ajuste'])
    rep.stock += cantidad
  }
  d.movimientos.unshift({
    id: uid(),
    repuestoId,
    tipo,
    cantidad: tipo === 'ajuste' ? cantidad : Math.abs(cantidad),
    costoUnit: tipo === 'ingreso' && costoUnit ? costoUnit : rep.costo,
    otId,
    fecha: hoyISO(),
    nota,
  })
  if (otId) {
    const o = orden(d, otId)
    log(o, `${tipo === 'salida' ? 'Salida' : 'Devolución'} de almacén: ${Math.abs(cantidad)} ${rep.unidad} de ${rep.nombre}`)
  }
}

export const pasarACalidad = (d: Db, id: string) => {
  const o = orden(d, id)
  const pend = o.tareas.filter((t) => !t.terminada)
  const adicional = o.cotizaciones.find((c) => c.tipo === 'adicional' && (c.estado === 'borrador' || c.estado === 'enviada'))
  exigir([
    o.tareas.length === 0 && 'No hay tareas registradas',
    pend.length > 0 && `Faltan terminar: ${pend.map((t) => t.descripcion).join(', ')}`,
    !!adicional && `El adicional ${adicional.numero} sigue sin respuesta de la empresa`,
  ])
  o.estado = 'calidad'
  log(o, 'Trabajo terminado, pasa a control de calidad')
}

/* ---------- 5. Control de calidad ---------- */

export const registrarRevision = (d: Db, id: string, r: Omit<Revision, 'id' | 'fecha' | 'conforme'>) => {
  const o = orden(d, id)
  const conforme = CHECKLIST_CALIDAD.every((p) => r.puntos[p])
  exigir([
    !r.responsable.trim() && 'Escribe quién hizo la revisión',
    !conforme && !r.observacion.trim() && 'Si no está conforme, describe qué se debe corregir',
  ])
  o.revisiones.unshift({ ...r, id: uid(), fecha: hoyISO(), conforme })
  if (conforme) {
    o.estado = 'entrega'
    log(o, `Calidad CONFORME (${r.responsable})`)
  } else {
    o.estado = 'ejecucion'
    o.tareas.push({ id: uid(), descripcion: `Corrección: ${r.observacion}`, horasEstimadas: 1, registros: [], terminada: false, nota: '' })
    log(o, `Calidad NO conforme: ${r.observacion}. Vuelve a corrección`)
  }
}

/* ---------- 6. Entrega ---------- */

export const registrarEntrega = (d: Db, id: string, e: Omit<Entrega, 'fecha'>) => {
  const o = orden(d, id)
  exigir([
    o.estado !== 'entrega' && 'La OT aún no pasó el control de calidad',
    !(e.kmSalida >= o.kmIngreso) && `El km de salida debe ser igual o mayor a ${o.kmIngreso}`,
    !e.recibe.trim() && 'Escribe quién recibe el vehículo',
    !e.firma && 'Falta la firma de quien recibe',
  ])
  o.entrega = { ...e, fecha: hoyISO() }
  const v = d.vehiculos.find((x) => x.id === o.vehiculoId)
  if (v) v.km = Math.max(v.km, e.kmSalida)
  o.estado = 'cobranza'
  log(o, `Vehículo entregado a ${e.recibe} con ${e.kmSalida} km`)
}

/* ---------- 7. SUNAT y cobranza ---------- */

export const emitirComprobante = (d: Db, id: string) => {
  const o = orden(d, id)
  exigir([
    !!o.comprobanteId && 'Esta OT ya tiene comprobante',
    !['entrega', 'cobranza'].includes(o.estado) && 'Solo se factura después del control de calidad',
  ])
  const emp = d.empresas.find((e) => e.id === o.empresaId)!
  const t = totalesOrden(o, d.taller.igv)
  exigir([t.total <= 0 && 'La OT no tiene montos aprobados'])
  const serie = d.taller.serieFactura
  const numero = d.comprobantes.filter((c) => c.serie === serie).reduce((m, c) => Math.max(m, c.numero), 0) + 1
  const fecha = hoyISO()
  const c = { id: uid(), serie, numero, ordenId: o.id, empresaId: o.empresaId, fecha, vence: sumarDias(fecha, emp.creditoDias), ...t, envioSunat: 'pendiente' as const }
  d.comprobantes.push(c)
  o.comprobanteId = c.id
  log(o, `Factura ${codigoComprobante(serie, numero)} emitida por ${money(t.total)} (${emp.creditoDias ? `crédito ${emp.creditoDias} días` : 'contado'})`)
  return c
}

export const registrarPago = (d: Db, p: Omit<Pago, 'id' | 'empresaId' | 'fecha'> & { fecha?: string }) => {
  const o = orden(d, p.ordenId)
  const total = totalesOrden(o, d.taller.igv).total
  const saldo = round2(total - pagadoOrden(d, o.id))
  exigir([
    !(p.monto > 0) && 'El monto debe ser mayor a 0',
    p.monto - saldo > 0.004 && `El monto supera el saldo pendiente (${money(saldo)})`,
    p.tipo === 'pago' && !o.comprobanteId && 'Registra este dinero como anticipo: aún no hay factura',
    !p.medio && 'Elige el medio de pago',
  ])
  d.pagos.push({ ...p, id: uid(), empresaId: o.empresaId, fecha: p.fecha ?? hoyISO() })
  log(o, `${p.tipo === 'anticipo' ? 'Anticipo' : 'Pago'} recibido: ${money(p.monto)} (${p.medio}${p.referencia ? ` ${p.referencia}` : ''})`)
}

export const marcarEnviadoSunat = (d: Db, comprobanteId: string) => {
  const c = d.comprobantes.find((x) => x.id === comprobanteId)!
  c.envioSunat = 'enviado'
  log(orden(d, c.ordenId), `Comprobante ${codigoComprobante(c.serie, c.numero)} marcado como enviado a SUNAT`)
}

/* ---------- 8. Cierre ---------- */

export const cerrarOrden = (d: Db, id: string) => {
  const o = orden(d, id)
  const saldo = round2(totalesOrden(o, d.taller.igv).total - pagadoOrden(d, o.id))
  exigir([
    o.estado !== 'cobranza' && 'Solo se cierra una OT entregada y facturada',
    !o.comprobanteId && 'Falta emitir el comprobante',
    saldo > 0.004 && `Queda un saldo de ${money(saldo)}`,
    o.tareas.some(tareaCorriendo) && 'Hay una tarea con el reloj corriendo',
  ])
  o.estado = 'cerrada'
  o.fechaCierre = hoyISO()
  log(o, 'OT cerrada')
}

export const anularOrden = (d: Db, id: string, motivo: string) => {
  const o = orden(d, id)
  exigir([
    !motivo.trim() && 'Escribe el motivo de la anulación',
    !!o.comprobanteId && 'La OT ya tiene factura: emite una nota de crédito en tu sistema de facturación',
    d.movimientos.some((m) => m.otId === id) && consumoNetoOrden(d, id) > 0 && 'Devuelve al almacén los repuestos que salieron para esta OT',
  ])
  for (const t of o.tareas) {
    const r = t.registros.find((x) => !x.fin)
    if (r) r.fin = hoyISO()
  }
  o.estado = 'anulada'
  log(o, `OT anulada: ${motivo}`)
}

const consumoNetoOrden = (d: Db, id: string) =>
  d.movimientos.filter((m) => m.otId === id).reduce((s, m) => s + (m.tipo === 'salida' ? m.cantidad : m.tipo === 'devolucion' ? -m.cantidad : 0), 0)
