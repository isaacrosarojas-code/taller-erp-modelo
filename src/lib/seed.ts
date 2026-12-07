import type { Db, Orden } from '../types'
import { CHECKLIST_CALIDAD, CHECKLIST_INGRESO } from './calc'
import * as A from './acciones'
import { sumarDias } from './format'

const FIRMA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><path d="M20 70 C40 20, 60 90, 80 50 S120 30, 140 60 S190 80, 210 40 S260 50, 280 45" stroke="#1d2733" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  )

/** Fecha de hace `dias` días a la hora indicada. */
const hace = (dias: number, hora = 9, min = 0) => {
  const d = new Date()
  d.setDate(d.getDate() - dias)
  d.setHours(hora, min, 0, 0)
  return d.toISOString()
}

const checklistCompleto = (lista: string[], faltan: string[] = []) =>
  Object.fromEntries(lista.map((p) => [p, !faltan.includes(p)]))

export function crearDatosEjemplo(): Db {
  const d: Db = {
    version: 1,
    taller: {
      nombre: 'Taller de demostración',
      ruc: '20000000001',
      direccion: 'Av. Industrial 123, Arequipa',
      telefono: '054 000 000',
      serieFactura: 'F001',
      igv: 18,
      tarifaHora: 65,
    },
    empresas: [
      { id: 'e1', razonSocial: 'Minera Cerro Azul S.A.C.', ruc: '20601234561', contacto: 'Ing. Carla Mendoza Quispe', telefono: '959 111 222', email: 'flota@cerroazul.example', creditoDias: 45, limiteCredito: 25000 },
      { id: 'e2', razonSocial: 'Compañía Minera Huaylla S.A.', ruc: '20498765433', contacto: 'Jorge Paredes', telefono: '959 333 444', email: 'logistica@huaylla.example', creditoDias: 60, limiteCredito: 40000 },
      { id: 'e3', razonSocial: 'Transportes Ruta Sur E.I.R.L.', ruc: '20512345672', contacto: 'Rosa Ccama', telefono: '959 555 666', email: 'rutasur@example.com', creditoDias: 30, limiteCredito: 8000 },
      { id: 'e4', razonSocial: 'Servicios Generales Kallpa S.A.C.', ruc: '20587654324', contacto: 'Luis Huamán', telefono: '959 777 888', email: 'kallpa@example.com', creditoDias: 0, limiteCredito: 0 },
    ],
    vehiculos: [
      { id: 'v1', empresaId: 'e1', placa: 'V4Z-812', vin: 'MR0HA3CD100412345', marca: 'Toyota', modelo: 'Hilux 4x4', anio: 2022, km: 82050 },
      { id: 'v2', empresaId: 'e1', placa: 'V4Z-907', vin: 'MR0HA3CD100498765', marca: 'Toyota', modelo: 'Hilux 4x4', anio: 2023, km: 51300 },
      { id: 'v3', empresaId: 'e2', placa: 'AXK-341', vin: '8AFAR22L8MJ123456', marca: 'Ford', modelo: 'Ranger XLT', anio: 2021, km: 112480 },
      { id: 'v4', empresaId: 'e2', placa: 'AXK-355', vin: 'MMBJNKL30MH054321', marca: 'Mitsubishi', modelo: 'L200 Katana', anio: 2021, km: 98750 },
      { id: 'v5', empresaId: 'e2', placa: 'BCD-120', vin: 'VSKCVND40U0112233', marca: 'Nissan', modelo: 'Frontier', anio: 2024, km: 23100 },
      { id: 'v6', empresaId: 'e3', placa: 'C8M-604', vin: 'MR0HA3CD100433221', marca: 'Toyota', modelo: 'Hilux 4x2', anio: 2019, km: 187380 },
      { id: 'v7', empresaId: 'e4', placa: 'D2P-777', vin: '8AFAR22L8MJ998877', marca: 'Ford', modelo: 'Ranger Raptor', anio: 2023, km: 41020 },
    ],
    mecanicos: [
      { id: 'm1', nombre: 'Edwin Quispe Huanca', especialidad: 'Motor y transmisión', costoHora: 28, activo: true },
      { id: 'm2', nombre: 'Milagros Apaza', especialidad: 'Electricidad y escáner', costoHora: 30, activo: true },
      { id: 'm3', nombre: 'Renzo Choque', especialidad: 'Suspensión y frenos', costoHora: 25, activo: true },
      { id: 'm4', nombre: 'Julio Mamani', especialidad: 'Planchado y pintura', costoHora: 22, activo: true },
    ],
    repuestos: [
      { id: 'r1', codigo: 'ACE-15W40', nombre: 'Aceite de motor 15W-40', unidad: 'gal', costo: 62, precio: 95, stock: 38, stockMinimo: 10 },
      { id: 'r2', codigo: 'FIL-ACE-HLX', nombre: 'Filtro de aceite Hilux', unidad: 'und', costo: 28, precio: 45, stock: 14, stockMinimo: 6 },
      { id: 'r3', codigo: 'FIL-AIR-HLX', nombre: 'Filtro de aire Hilux', unidad: 'und', costo: 55, precio: 89, stock: 6, stockMinimo: 4 },
      { id: 'r4', codigo: 'FIL-PET-HLX', nombre: 'Filtro de petróleo Hilux', unidad: 'und', costo: 48, precio: 79, stock: 3, stockMinimo: 4 },
      { id: 'r5', codigo: 'PAS-DEL-HLX', nombre: 'Pastillas de freno delanteras Hilux', unidad: 'jgo', costo: 145, precio: 230, stock: 8, stockMinimo: 3 },
      { id: 'r6', codigo: 'DIS-DEL-HLX', nombre: 'Disco de freno delantero Hilux', unidad: 'und', costo: 210, precio: 330, stock: 4, stockMinimo: 2 },
      { id: 'r7', codigo: 'AMO-DEL-RGR', nombre: 'Amortiguador delantero Ranger', unidad: 'und', costo: 320, precio: 495, stock: 4, stockMinimo: 2 },
      { id: 'r8', codigo: 'LIQ-FRE-DOT4', nombre: 'Líquido de frenos DOT 4', unidad: 'lt', costo: 32, precio: 52, stock: 12, stockMinimo: 4 },
      { id: 'r9', codigo: 'REF-COOL-50', nombre: 'Refrigerante 50/50', unidad: 'gal', costo: 38, precio: 60, stock: 16, stockMinimo: 6 },
      { id: 'r10', codigo: 'BAT-12V-90', nombre: 'Batería 12V 90Ah', unidad: 'und', costo: 420, precio: 620, stock: 2, stockMinimo: 2 },
      { id: 'r11', codigo: 'EMB-KIT-L200', nombre: 'Kit de embrague L200', unidad: 'kit', costo: 980, precio: 1450, stock: 1, stockMinimo: 1 },
      { id: 'r12', codigo: 'ALA-RET', nombre: 'Alarma de retroceso 12V', unidad: 'und', costo: 45, precio: 85, stock: 9, stockMinimo: 3 },
    ],
    movimientos: [],
    ordenes: [],
    comprobantes: [],
    pagos: [],
  }

  // Inventario inicial
  for (const r of d.repuestos) {
    d.movimientos.push({ id: `mi-${r.id}`, repuestoId: r.id, tipo: 'ingreso', cantidad: r.stock, costoUnit: r.costo, fecha: hace(40), nota: 'Inventario inicial' })
  }

  const nueva = (empresaId: string, vehiculoId: string, km: number, motivo: string, conductor: string, dias: number, faltan: string[] = [], danos = '') =>
    A.crearOrden(
      d,
      {
        empresaId,
        vehiculoId,
        conductor,
        telefonoConductor: '9' + String(10000000 + dias * 7919).slice(0, 8),
        kmIngreso: km,
        motivo,
        danos,
        checklist: checklistCompleto(CHECKLIST_INGRESO, faltan),
        fotosIngreso: [],
        firmaRecepcion: FIRMA,
        firmanteRecepcion: conductor,
      },
      hace(dias, 8, 15),
    )

  const diagnosticar = (o: Orden, tecnico: string, hallazgos: string, items: { tipo: 'mano_obra' | 'repuesto'; descripcion: string; cantidad: number; precioUnit: number; repuestoId?: string }[]) => {
    A.guardarDiagnostico(d, o.id, tecnico, hallazgos, [])
    for (const it of items) A.agregarItem(d, o.id, o.cotizaciones[0].id, it)
    A.cerrarDiagnostico(d, o.id)
  }

  const aprobar = (o: Orden, cotId: string, por: string) => {
    A.enviarCotizacion(d, o.id, cotId, por)
    A.responderCotizacion(d, o.id, cotId, true, por, 'Conforme, proceder')
  }

  /** Simula el trabajo hecho: asigna, registra horas en el pasado y saca repuestos. */
  const trabajar = (o: Orden, dias: number, asignaciones: string[], horasPorTarea: number[]) => {
    o.tareas.forEach((t, i) => {
      t.mecanicoId = asignaciones[i % asignaciones.length]
      const h = horasPorTarea[i % horasPorTarea.length]
      const inicio = hace(dias, 9 + i, 0)
      t.registros = [{ inicio, fin: new Date(new Date(inicio).getTime() + h * 3_600_000).toISOString() }]
      t.terminada = true
    })
    for (const it of o.items.filter((x) => x.tipo === 'repuesto' && x.repuestoId)) {
      A.moverRepuesto(d, it.repuestoId!, 'salida', it.cantidad, 'Consumo de la OT', o.id)
    }
  }

  const PM: Parameters<typeof diagnosticar>[3] = [
    { tipo: 'mano_obra', descripcion: 'Mantenimiento preventivo 10 000 km', cantidad: 3, precioUnit: 65 },
    { tipo: 'repuesto', descripcion: 'Aceite de motor 15W-40', repuestoId: 'r1', cantidad: 2, precioUnit: 95 },
    { tipo: 'repuesto', descripcion: 'Filtro de aceite Hilux', repuestoId: 'r2', cantidad: 1, precioUnit: 45 },
    { tipo: 'repuesto', descripcion: 'Filtro de aire Hilux', repuestoId: 'r3', cantidad: 1, precioUnit: 89 },
  ]

  // OT 1 · cerrada y pagada
  const o1 = nueva('e1', 'v1', 82050, 'Mantenimiento preventivo programado', 'Pedro Condori', 24)
  diagnosticar(o1, 'Edwin Quispe Huanca', 'Unidad en buen estado. Corresponde mantenimiento de 80 000 km.', PM)
  aprobar(o1, o1.cotizaciones[0].id, 'Ing. Carla Mendoza Quispe')
  trabajar(o1, 23, ['m1'], [3.5])
  A.pasarACalidad(d, o1.id)
  A.registrarRevision(d, o1.id, { responsable: 'Jefe de taller', puntos: checklistCompleto(CHECKLIST_CALIDAD), observacion: '' })
  A.registrarEntrega(d, o1.id, { kmSalida: 82062, recibe: 'Pedro Condori', dni: '45123456', observaciones: '', fotos: [], firma: FIRMA })
  A.emitirComprobante(d, o1.id)
  A.registrarPago(d, { ordenId: o1.id, tipo: 'pago', monto: d.comprobantes[0].total, medio: 'Transferencia', referencia: 'BCP op. 778812', fecha: hace(3) })
  A.cerrarOrden(d, o1.id)

  // OT 2 · por cobrar con factura vencida y pago parcial
  const o2 = nueva('e3', 'v6', 187380, 'Ruido en frenos delanteros y vibración', 'Mario Ccama', 52, ['Extintor'], 'Parachoques delantero rayado')
  diagnosticar(o2, 'Renzo Choque', 'Discos cristalizados y pastillas al 10 %. Líquido contaminado.', [
    { tipo: 'mano_obra', descripcion: 'Cambio de discos y pastillas delanteras', cantidad: 2.5, precioUnit: 65 },
    { tipo: 'mano_obra', descripcion: 'Purga de sistema de frenos', cantidad: 1, precioUnit: 65 },
    { tipo: 'repuesto', descripcion: 'Disco de freno delantero Hilux', repuestoId: 'r6', cantidad: 2, precioUnit: 330 },
    { tipo: 'repuesto', descripcion: 'Pastillas de freno delanteras Hilux', repuestoId: 'r5', cantidad: 1, precioUnit: 230 },
    { tipo: 'repuesto', descripcion: 'Líquido de frenos DOT 4', repuestoId: 'r8', cantidad: 2, precioUnit: 52 },
  ])
  aprobar(o2, o2.cotizaciones[0].id, 'Rosa Ccama')
  trabajar(o2, 51, ['m3'], [3, 1.25])
  A.pasarACalidad(d, o2.id)
  A.registrarRevision(d, o2.id, { responsable: 'Jefe de taller', puntos: checklistCompleto(CHECKLIST_CALIDAD), observacion: '' })
  A.registrarEntrega(d, o2.id, { kmSalida: 187395, recibe: 'Mario Ccama', dni: '29654321', observaciones: 'Cliente informado del parachoques rayado', fotos: [], firma: FIRMA })
  const f2 = A.emitirComprobante(d, o2.id)
  f2.fecha = hace(50)
  f2.vence = sumarDias(f2.fecha, 30)
  A.registrarPago(d, { ordenId: o2.id, tipo: 'pago', monto: 600, medio: 'Yape', referencia: '', fecha: hace(20) })

  // OT 3 · lista para entregar
  const o3 = nueva('e2', 'v3', 112480, 'Amortiguadores delanteros con fuga', 'Wilber Huanca', 4)
  diagnosticar(o3, 'Renzo Choque', 'Fuga de aceite en ambos amortiguadores delanteros. Bujes en buen estado.', [
    { tipo: 'mano_obra', descripcion: 'Cambio de amortiguadores delanteros', cantidad: 2, precioUnit: 65 },
    { tipo: 'repuesto', descripcion: 'Amortiguador delantero Ranger', repuestoId: 'r7', cantidad: 2, precioUnit: 495 },
  ])
  aprobar(o3, o3.cotizaciones[0].id, 'Jorge Paredes')
  trabajar(o3, 2, ['m3'], [2.2])
  A.pasarACalidad(d, o3.id)
  A.registrarRevision(d, o3.id, { responsable: 'Jefe de taller', puntos: checklistCompleto(CHECKLIST_CALIDAD), observacion: '' })

  // OT 4 · control de calidad (venía de una corrección)
  const o4 = nueva('e1', 'v2', 51300, 'Alarma de retroceso no suena', 'Hugo Arapa', 3)
  diagnosticar(o4, 'Milagros Apaza', 'Alarma de retroceso quemada y conector sulfatado.', [
    { tipo: 'mano_obra', descripcion: 'Cambio de alarma de retroceso y conector', cantidad: 1, precioUnit: 70 },
    { tipo: 'repuesto', descripcion: 'Alarma de retroceso 12V', repuestoId: 'r12', cantidad: 1, precioUnit: 85 },
  ])
  aprobar(o4, o4.cotizaciones[0].id, 'Ing. Carla Mendoza Quispe')
  trabajar(o4, 1, ['m2'], [1.1])
  A.pasarACalidad(d, o4.id)

  // OT 5 · en ejecución, con un adicional esperando respuesta
  const o5 = nueva('e2', 'v4', 98750, 'Embrague patina en subida', 'Freddy Llerena', 2, ['Tarjeta de combustible'])
  diagnosticar(o5, 'Edwin Quispe Huanca', 'Disco de embrague desgastado, collarín con ruido.', [
    { tipo: 'mano_obra', descripcion: 'Desmontaje de caja y cambio de embrague', cantidad: 6, precioUnit: 70 },
    { tipo: 'repuesto', descripcion: 'Kit de embrague L200', repuestoId: 'r11', cantidad: 1, precioUnit: 1450 },
  ])
  aprobar(o5, o5.cotizaciones[0].id, 'Jorge Paredes')
  o5.tareas[0].mecanicoId = 'm1'
  o5.tareas[0].registros = [{ inicio: hace(1, 9, 0), fin: hace(1, 13, 0) }, { inicio: new Date(Date.now() - 45 * 60_000).toISOString() }]
  A.moverRepuesto(d, 'r11', 'salida', 1, 'Consumo de la OT', o5.id)
  const ad = A.solicitarAdicional(d, o5.id, 'Volante bimasa con juego excesivo al desmontar la caja')
  A.agregarItem(d, o5.id, ad.id, { tipo: 'mano_obra', descripcion: 'Rectificado de volante', cantidad: 1.5, precioUnit: 70 })
  A.enviarCotizacion(d, o5.id, ad.id, 'Jorge Paredes')

  // OT 6 · cotización enviada, esperando autorización
  const o6 = nueva('e2', 'v5', 23100, 'Testigo de check engine encendido', 'Elvis Pari', 1)
  diagnosticar(o6, 'Milagros Apaza', 'Código P0401 (EGR). Válvula EGR con carbonilla.', [
    { tipo: 'mano_obra', descripcion: 'Diagnóstico con escáner', cantidad: 1, precioUnit: 80 },
    { tipo: 'mano_obra', descripcion: 'Limpieza de válvula EGR y múltiple', cantidad: 2.5, precioUnit: 70 },
    { tipo: 'repuesto', descripcion: 'Refrigerante 50/50', repuestoId: 'r9', cantidad: 1, precioUnit: 60 },
  ])
  A.enviarCotizacion(d, o6.id, o6.cotizaciones[0].id, 'Jorge Paredes')

  // OT 7 · presupuesto no aprobado
  const o7 = nueva('e4', 'v7', 41020, 'Cambio de batería y revisión eléctrica', 'Luis Huamán', 2)
  diagnosticar(o7, 'Milagros Apaza', 'Batería al 40 % de capacidad. Alternador carga correctamente.', [
    { tipo: 'mano_obra', descripcion: 'Revisión del sistema de carga', cantidad: 1, precioUnit: 80 },
    { tipo: 'repuesto', descripcion: 'Batería 12V 90Ah', repuestoId: 'r10', cantidad: 1, precioUnit: 620 },
  ])
  A.enviarCotizacion(d, o7.id, o7.cotizaciones[0].id, 'Luis Huamán')
  A.responderCotizacion(d, o7.id, o7.cotizaciones[0].id, false, 'Luis Huamán', 'Pide cotizar una batería de otra marca más económica')

  // OT 8 · recién recibida, en diagnóstico
  nueva('e1', 'v1', 84210, 'Ruido en tren delantero al girar', 'Pedro Condori', 0, [], 'Faro izquierdo rajado')

  // Las fechas de historial de las OT de ejemplo se alinean a su ingreso
  for (const o of d.ordenes) {
    const base = new Date(o.fechaIngreso).getTime()
    const n = o.historial.length
    o.historial.forEach((e, i) => {
      const t = Math.min(Date.now(), base + (n - 1 - i) * 3 * 3_600_000)
      if (new Date(e.fecha).getTime() > t) e.fecha = new Date(t).toISOString()
    })
  }
  return d
}
