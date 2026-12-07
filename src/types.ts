export type Id = string

export interface Taller {
  nombre: string
  ruc: string
  direccion: string
  telefono: string
  serieFactura: string
  igv: number
  tarifaHora: number
}

export interface Empresa {
  id: Id
  razonSocial: string
  ruc: string
  contacto: string
  telefono: string
  email: string
  creditoDias: 0 | 30 | 45 | 60
  limiteCredito: number
}

export interface Vehiculo {
  id: Id
  empresaId: Id
  placa: string
  vin: string
  marca: string
  modelo: string
  anio: number
  km: number
}

export interface Mecanico {
  id: Id
  nombre: string
  especialidad: string
  costoHora: number
  activo: boolean
}

export interface Repuesto {
  id: Id
  codigo: string
  nombre: string
  unidad: string
  costo: number
  precio: number
  stock: number
  stockMinimo: number
}

export type TipoMovimiento = 'ingreso' | 'salida' | 'devolucion' | 'ajuste'

export interface Movimiento {
  id: Id
  repuestoId: Id
  tipo: TipoMovimiento
  cantidad: number
  costoUnit: number
  otId?: Id
  fecha: string
  nota: string
}

export type Estado =
  | 'recepcion'
  | 'diagnostico'
  | 'cotizacion'
  | 'espera'
  | 'ejecucion'
  | 'calidad'
  | 'entrega'
  | 'cobranza'
  | 'cerrada'
  | 'anulada'

export type TipoItem = 'mano_obra' | 'repuesto'

export interface Item {
  id: Id
  tipo: TipoItem
  descripcion: string
  repuestoId?: Id
  cantidad: number
  precioUnit: number
  cotizacionId: Id
}

export type EstadoCotizacion = 'borrador' | 'enviada' | 'aprobada' | 'rechazada'

export interface Cotizacion {
  id: Id
  numero: number
  tipo: 'principal' | 'adicional'
  motivo: string
  estado: EstadoCotizacion
  enviadaA?: string
  fechaEnvio?: string
  respuestaPor?: string
  fechaRespuesta?: string
  nota?: string
}

export interface Registro {
  inicio: string
  fin?: string
}

export interface Tarea {
  id: Id
  descripcion: string
  mecanicoId?: Id
  horasEstimadas: number
  registros: Registro[]
  terminada: boolean
  nota: string
}

export interface Revision {
  id: Id
  fecha: string
  responsable: string
  puntos: Record<string, boolean>
  conforme: boolean
  observacion: string
}

export interface Entrega {
  fecha: string
  kmSalida: number
  recibe: string
  dni: string
  observaciones: string
  fotos: string[]
  firma: string
}

export interface Evento {
  fecha: string
  texto: string
}

export interface Orden {
  id: Id
  numero: number
  empresaId: Id
  vehiculoId: Id
  conductor: string
  telefonoConductor: string
  kmIngreso: number
  fechaIngreso: string
  motivo: string
  danos: string
  checklist: Record<string, boolean>
  fotosIngreso: string[]
  firmaRecepcion: string
  firmanteRecepcion: string
  tecnicoDiagnostico: string
  hallazgos: string
  fotosDiagnostico: string[]
  estado: Estado
  items: Item[]
  cotizaciones: Cotizacion[]
  tareas: Tarea[]
  revisiones: Revision[]
  entrega?: Entrega
  comprobanteId?: Id
  fechaCierre?: string
  historial: Evento[]
}

export interface Comprobante {
  id: Id
  serie: string
  numero: number
  ordenId: Id
  empresaId: Id
  fecha: string
  vence: string
  subtotal: number
  igv: number
  total: number
  envioSunat: 'pendiente' | 'enviado'
}

export interface Pago {
  id: Id
  empresaId: Id
  ordenId: Id
  tipo: 'anticipo' | 'pago'
  monto: number
  fecha: string
  medio: string
  referencia: string
}

export interface Db {
  version: number
  taller: Taller
  empresas: Empresa[]
  vehiculos: Vehiculo[]
  mecanicos: Mecanico[]
  repuestos: Repuesto[]
  movimientos: Movimiento[]
  ordenes: Orden[]
  comprobantes: Comprobante[]
  pagos: Pago[]
}
